import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { time } from "./engine";
import Intro from "./components/Intro.jsx";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { getExhibits, getRooms } from "./api";
import { usePrefs, useSpeech } from "./hooks";
import Tools from "./components/Tools.jsx";
import Hero from "./components/Hero.jsx";
import Rooms from "./components/Rooms.jsx";
import Tours from "./components/Tours.jsx";
import Letters from "./components/Letters.jsx";
import Starfield from "./components/Starfield.jsx";

const NOTE = "Everything in these rooms is true where I come from. Medicine that reached the last village. Rivers that came back. A Moon shared by everyone. Take your time. Go through it at your own speed.";

/* All scroll animation lives here, created in page order so pinning stays correct. */
function useScrollFx(app, ready, calm) {
  useEffect(() => {
    if (!ready || calm) return;
    const mm = gsap.matchMedia();
    mm.add({ motion: "(prefers-reduced-motion: no-preference)", wide: "(min-width: 900px)" }, (ctx) => {
      if (!ctx.conditions.motion) return;

      // 1. the title lifts away as you leave the opening screen
      gsap.to(".hero-copy", { yPercent: -30, opacity: 0, ease: "none",
        scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });

      // 2. the curator's note pins and reads itself, word by word, as you scroll
      gsap.fromTo(".nw", { opacity: 0.12 }, { opacity: 1, stagger: 0.1, ease: "none",
        scrollTrigger: { trigger: ".note", start: "top top", end: "+=110%", pin: true, scrub: true, refreshPriority: 2 } });

      // 3. the rooms: the page pins and the rooms slide past sideways
      if (ctx.conditions.wide) {
        const rooms = document.querySelector(".rooms");
        const track = document.querySelector(".rooms-track");
        rooms.classList.add("is-pinned");
        const dist = () => track.scrollWidth - window.innerWidth;
        const panels = gsap.utils.toArray(".room-panel");
        const label = rooms.querySelector(".rp-n");
        const slide = gsap.to(track, { x: () => -dist(), ease: "none",
          scrollTrigger: { trigger: rooms, start: "top top", end: () => "+=" + dist(), pin: true, scrub: 0.6,
            invalidateOnRefresh: true, refreshPriority: 1,
            onUpdate: (st) => {
              const n = Math.min(panels.length, Math.floor(st.progress * panels.length * 0.999) + 1);
              if (label) label.textContent = String(n).padStart(2, "0");
            } } });
        gsap.to(".rp-fill", { scaleX: 1, ease: "none",
          scrollTrigger: { trigger: rooms, start: "top top", end: () => "+=" + dist(), scrub: true, invalidateOnRefresh: true } });
        panels.forEach((p) => {
          // the big outline numeral drifts slower than the panel: depth
          gsap.fromTo(p.querySelector(".room-num"), { xPercent: 40 }, { xPercent: -25, ease: "none",
            scrollTrigger: { trigger: p, containerAnimation: slide, start: "left right", end: "right left", scrub: true } });
          // each memory in the room switches on as the room slides into view
          gsap.from(p.querySelectorAll(".room-kind, h3, .room-desc, .catalog li"), { y: 28, opacity: 0, duration: 0.7, stagger: 0.07, ease: "power3.out",
            scrollTrigger: { trigger: p, containerAnimation: slide, start: "left 75%", toggleActions: "play none none reverse" } });
        });
        return () => rooms.classList.remove("is-pinned");
      }

      // 4. the tours: heading rises word-line by line, the booking cards follow (Tours.jsx)
      gsap.from(".tours-head > *", { y: 40, opacity: 0, duration: 0.8, stagger: 0.12, ease: "power3.out",
        scrollTrigger: { trigger: ".tours", start: "top 70%", toggleActions: "play none none reverse" } });

      // 5. the closing line fades in as the page ends
      gsap.from(".letters-head > *", { y: 40, opacity: 0, duration: 0.8, stagger: 0.12, ease: "power3.out",
        scrollTrigger: { trigger: ".letters", start: "top 75%", toggleActions: "play none none reverse" } });

      gsap.from(".foot > *", { y: 24, opacity: 0, duration: 0.8, stagger: 0.12, ease: "power3.out",
        scrollTrigger: { trigger: ".foot", start: "top 95%" } });
    });
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => mm.revert();
  }, [app, ready, calm]);
}

export default function App() {
  const [prefs, setPref] = usePrefs();
  const [data, setData] = useState({ rooms: [], exhibits: [], ready: false, error: "" });
  const [jump, setJump] = useState(null);
  const speech = useSpeech();
  const app = useRef(null);

  useEffect(() => {
    Promise.all([getRooms(), getExhibits()])
      .then(([rooms, exhibits]) => setData({ rooms, exhibits, ready: true, error: "" }))
      .catch((e) => setData((d) => ({ ...d, error: e.message })));
  }, []);

  const roomName = useMemo(() => Object.fromEntries(data.rooms.map((r) => [r.id, r.name])), [data.rooms]);
  const onJump = useCallback((year) => {
    setJump({ year, n: Date.now() });
    window.scrollTo({ top: 0, behavior: prefs.calm ? "auto" : "smooth" });
  }, [prefs.calm]);
  // intro -> leaving (warp + fade) -> in. The museum itself only mounts once the visitor enters.
  const [phase, setPhase] = useState("intro");
  const entered = phase !== "intro";
  const [byKeyboard, setByKeyboard] = useState(false);
  const enter = (ev) => { time.burst = 4; setByKeyboard(ev.detail === 0); setPhase("leaving"); }; // detail 0 = Enter/Space, not a click
  const gone = useCallback(() => setPhase("in"), []);
  useScrollFx(app, data.ready && entered, prefs.calm);

  return (
    <div ref={app} className="app">
      <Starfield calm={prefs.calm} />
      {phase !== "in" && <Intro leaving={phase === "leaving"} onEnter={enter} onGone={gone} />}
      {entered && (
        <>
          <a className="skip" href="#rooms">Skip to the rooms and the full list of memories</a>
          <Tools prefs={prefs} setPref={setPref} onTravel={onJump} />
          <main>
            <Hero exhibits={data.exhibits} rooms={roomName} prefs={prefs} jump={jump} speech={speech} error={data.error} focusRuler={byKeyboard} />
            <section className="note" aria-label="A note from the curator">
              <p className="note-text">
                {NOTE.split(" ").map((w, i) => <span className="nw" key={i}>{w} </span>)}
              </p>
            </section>
            {data.ready && <Rooms rooms={data.rooms} exhibits={data.exhibits} onJump={onJump} />}
            <Tours calm={prefs.calm} />
            <Letters />
          </main>
          <footer className="foot">
            <p>Everything here was brought back from 2046. Memories after 2026 are souvenirs from the future.</p>
            <button type="button" className="btn ghost" onClick={() => onJump(2026)}>↑ Return to 2026</button>
          </footer>
        </>
      )}
    </div>
  );
}
