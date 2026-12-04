import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { time } from "./engine";
import { getExhibits, getRooms } from "./api";
import { usePairing, usePrefs, useSpeech } from "./hooks";
import { useI18n } from "./i18n";
import Intro from "./components/Intro.jsx";
import Tools from "./components/Tools.jsx";
import Hero from "./components/Hero.jsx";
import Rooms from "./components/Rooms.jsx";
import Tours from "./components/Tours.jsx";
import Letters from "./components/Letters.jsx";
import Starfield from "./components/Starfield.jsx";

/* Scroll animation, kept to one gentle idea: each section rises into place as it arrives. */
function useScrollFx(ready, calm) {
  useEffect(() => {
    if (!ready || calm) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.set(".reveal", { opacity: 0, y: 28 });
      ScrollTrigger.batch(".reveal", {
        start: "top 90%", once: true,
        onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 0.8, stagger: 0.1, ease: "power3.out", overwrite: true }),
      });
    });
    return () => mm.revert();
  }, [ready, calm]);
}

export default function App() {
  const { t, loc } = useI18n();
  const [prefs, setPref] = usePrefs();
  const [data, setData] = useState({ rooms: [], exhibits: [], ready: false, error: "" });
  const [jump, setJump] = useState(null);
  const [toast, setToast] = useState("");
  const speech = useSpeech();

  useEffect(() => {
    Promise.all([getRooms(), getExhibits()])
      .then(([rooms, exhibits]) => setData({ rooms, exhibits, ready: true, error: "" }))
      .catch((e) => setData((d) => ({ ...d, error: e.message })));
  }, []);

  const exhibits = useMemo(() => data.exhibits.map(loc.exhibit), [data.exhibits, loc]);
  const roomName = useMemo(() => Object.fromEntries(data.rooms.map((r) => [r.id, loc.room(r).name])), [data.rooms, loc]);

  const onJump = useCallback((year) => {
    setJump({ year, n: Date.now() });
    window.scrollTo({ top: 0, behavior: prefs.calm ? "auto" : "smooth" });
  }, [prefs.calm]);

  /* What the visitor's AI guide does through MCP shows up here, in their own words. */
  const onPair = useCallback((ev) => {
    if (ev.type === "travel") { onJump(ev.year); setToast(t("toast.travel", { y: ev.year })); return; }
    const title = ev.title ? loc.tour(ev.title) : "";
    const msg = ev.kind === "booked" ? (ev.n > 1 ? t("toast.bookedN", { n: ev.n, t: title, c: ev.code }) : t("toast.booked1", { t: title, c: ev.code }))
      : ev.kind === "cancelled" ? t("toast.cancelled", { c: ev.code }) : t("toast.letter");
    setToast(msg);
    window.dispatchEvent(new Event("museum:refresh"));
  }, [onJump, t, loc]);
  const pairing = usePairing(onPair);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 8000);
    return () => clearTimeout(id);
  }, [toast]);

  // intro -> leaving (warp + fade) -> in. The museum itself only mounts once the visitor enters.
  const [phase, setPhase] = useState("intro");
  const entered = phase !== "intro";
  const [byKeyboard, setByKeyboard] = useState(false);
  const enter = (ev) => { time.burst = 4; setByKeyboard(ev.detail === 0); setPhase("leaving"); }; // detail 0 = Enter/Space, not a click
  const gone = useCallback(() => setPhase("in"), []);
  useScrollFx(data.ready && entered, prefs.calm);

  return (
    <div className="app">
      <Starfield calm={prefs.calm} />
      {phase !== "in" && <Intro leaving={phase === "leaving"} onEnter={enter} onGone={gone} />}
      {entered && (
        <>
          <a className="skip" href="#rooms">{t("skip")}</a>
          <Tools prefs={prefs} setPref={setPref} pairing={pairing} />
          <main>
            <Hero exhibits={exhibits} rooms={roomName} prefs={prefs} jump={jump} speech={speech} error={data.error} focusRuler={byKeyboard} />
            <section className="note reveal" aria-label={t("note.aria")}>
              <p className="note-text">{t("note.text")}</p>
            </section>
            {data.ready && <Rooms rooms={data.rooms} exhibits={exhibits} onJump={onJump} />}
            <Tours onJump={onJump} />
            <Letters />
          </main>
          <footer className="foot">
            <p>{t("foot.text")}</p>
            <button type="button" className="btn ghost" onClick={() => onJump(2026)}>{t("foot.top")}</button>
          </footer>
          <div className="toast-zone" role="status" aria-live="polite">{toast && <p className="toast">{toast}</p>}</div>
        </>
      )}
    </div>
  );
}
