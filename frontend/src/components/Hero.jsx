import Art from "./Art.jsx";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { MAX, MIN, NOW } from "../constants";
import { time } from "../engine";
import { useI18n } from "../i18n";

const MAX_SPEED = 4.5;   // years per second with the cursor at the very edge
const DEAD = 0.3;        // the middle of the screen does nothing; only the outer edges travel
const clamp = (v) => Math.max(MIN, Math.min(MAX, v));
const YEARS = Array.from({ length: MAX - MIN + 1 }, (_, i) => MIN + i);

/* The opening screen: a title, one memory, and a dial. Everything else is out of the way. */
export default function Hero({ exhibits, rooms, prefs, jump, speech, error, focusRuler }) {
  const { t, locale } = useI18n();
  const root = useRef(null);
  const lever = useRef(null);
  const leverActive = useRef(false); // true while the visitor is dragging the dial
  const calm = useRef(prefs.calm);
  const engine = useRef(time);
  const [year, setYear] = useState(NOW);
  const [status, setStatus] = useState("");

  useEffect(() => { calm.current = prefs.calm; }, [prefs.calm]);

  const years = useMemo(() => [...new Set(exhibits.map((e) => e.year))].sort((a, b) => a - b), [exhibits]);
  const here = exhibits.filter((e) => e.year === year);
  const prevYear = [...years].reverse().find((y) => y < year);
  const nextYear = years.find((y) => y > year);
  const era = year < NOW ? "past" : year === NOW ? "now" : "future";
  const titles = here.map((e) => e.title).join(", ");

  const go = useCallback((y) => {
    const e = engine.current;
    e.dragging = false;
    e.target = clamp(Math.round(y));
  }, []);

  /* ---------- the time engine: one ticker, no React re-render per frame ---------- */
  useEffect(() => {
    const e = engine.current;
    const apply = () => {
      if (lever.current && !leverActive.current) lever.current.value = e.pos;
      const r = Math.round(e.pos);
      if (r !== e.lastYear) { e.lastYear = r; setYear(r); }
      const k = ((e.pos - MIN) / (MAX - MIN)).toFixed(3);
      if (k !== e.lastT) { e.lastT = k; document.documentElement.style.setProperty("--t", k); }
      const spd = Math.min(1, Math.abs(e.speed) / MAX_SPEED).toFixed(2);
      if (spd !== e.lastSpd) { e.lastSpd = spd; root.current?.style.setProperty("--spd", spd); }
    };
    const tick = (_time, deltaMs) => {
      const s = Math.min(deltaMs, 64) / 1000;
      const before = e.pos;
      if (e.target != null) {
        e.pos += (e.target - e.pos) * (1 - Math.pow(0.0005, s));
        e.vel = 0;
        if (Math.abs(e.target - e.pos) < 0.004) { e.pos = e.target; e.target = null; }
      } else if (!e.dragging) {
        const heroVisible = window.scrollY < window.innerHeight * 0.6;
        const want = calm.current || !heroVisible ? 0 : e.velTarget;
        e.vel += (want - e.vel) * (1 - Math.pow(0.03, s));
        e.pos += e.vel * s;
      }
      const c = clamp(e.pos);
      if (c !== e.pos) { e.pos = c; e.vel = 0; }
      e.speed += ((s > 0 ? (e.pos - before) / s : 0) - e.speed) * 0.25;
      apply();
    };
    apply();
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  /* ---------- the cursor: far right = forward in time, far left = backward ---------- */
  useEffect(() => {
    const e = engine.current;
    const move = (ev) => {
      if (ev.pointerType === "touch") return;
      const overUi = ev.target.closest?.("button, a, input, select, textarea, dialog, [role=group]");
      if (overUi || calm.current) { e.velTarget = 0; return; }
      const n = (ev.clientX / window.innerWidth) * 2 - 1;       // -1 (left edge) … 1 (right edge)
      const m = Math.max(0, (Math.abs(n) - DEAD) / (1 - DEAD));  // 0 inside the dead zone, 1 at the edge
      e.velTarget = Math.sign(n) * Math.pow(m, 1.6) * MAX_SPEED;
    };
    const stop = () => { e.velTarget = 0; };
    window.addEventListener("pointermove", move);
    document.documentElement.addEventListener("pointerleave", stop);
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", stop);
      window.removeEventListener("blur", stop);
    };
  }, []);

  useEffect(() => { if (jump) go(jump.year); }, [jump, go]);
  useEffect(() => { if (focusRuler) lever.current?.focus({ preventScroll: true }); }, [focusRuler]);

  /* ---------- entrance animation ---------- */
  useEffect(() => {
    if (prefs.calm) return;
    const ctx = gsap.context(() => {
      gsap.from(".title .w", { yPercent: 115, duration: 1.1, ease: "power4.out", stagger: 0.12 });
      gsap.from(".kicker, .hint", { opacity: 0, y: 12, duration: 0.8, delay: 0.6, stagger: 0.12 });
    }, root);
    return () => ctx.revert();
  }, [prefs.calm]);

  /* ---------- screen-reader announcement, debounced so drifting doesn't spam ---------- */
  useEffect(() => {
    const id = setTimeout(() => setStatus(here.length ? t("status.some", { y: year, titles }) : t("status.none", { y: year })), 600);
    return () => clearTimeout(id);
  }, [year, here, titles, t]);

  const onKeyDown = (ev) => {
    const r = engine.current.target ?? Math.round(engine.current.pos); // chain presses from where we're heading
    const map = { ArrowRight: r + 1, ArrowUp: r + 1, ArrowLeft: r - 1, ArrowDown: r - 1, PageUp: r + 5, PageDown: r - 5, Home: MIN, End: MAX };
    if (ev.key in map) { ev.preventDefault(); go(map[ev.key]); }
  };
  const onLeverDown = () => { leverActive.current = true; engine.current.dragging = true; engine.current.target = null; };
  const onLeverInput = (ev) => { if (leverActive.current) engine.current.pos = clamp(+ev.target.value); };
  const onLeverUp = () => {
    if (!leverActive.current) return;
    leverActive.current = false; engine.current.dragging = false; engine.current.vel = 0;
    go(engine.current.pos); // settle on a whole year
  };
  const surprise = () => {
    const others = years.filter((y) => y !== year);
    if (others.length) go(others[Math.floor(Math.random() * others.length)]);
  };

  const words = (s) => s.split(" ").map((w, i) => <span key={i}><span className="w">{w}</span>{" "}</span>);

  return (
    <section className="hero" id="top" ref={root} aria-labelledby="site-title">
      <div className="hero-mid">
        <div className="hero-copy">
          <p className="kicker">{t("intro.kicker")}</p>
          <h1 className="title" id="site-title">
            <span className="line">{words(t("title.1"))}</span>
            <span className="line"><span className="w"><em>{t("title.2")}</em></span></span>
          </h1>
          <p className="hint">
            {t("hero.curated")}
            <span className="hint-mouse"> {t("hero.mouse")}</span>
            <span className="hint-touch"> {t("hero.touch")}</span>
          </p>
        </div>

        <div className="panel">
          <p className="meta era">{t("era." + era)}</p>
          <div className="panel-top">
            <p className="panel-year" aria-hidden="true">{year}</p>
            <div className="panel-nav">
              <button type="button" className="btn ghost" disabled={prevYear == null} onClick={() => go(prevYear)}>
                ◀ {prevYear ?? "—"}<span className="sr"> {t("panel.prev")}</span>
              </button>
              <button type="button" className="btn ghost" disabled={nextYear == null} onClick={() => go(nextYear)}>
                {nextYear ?? "—"} ▶<span className="sr"> {t("panel.next")}</span>
              </button>
            </div>
          </div>
          {error && <p className="error" role="alert">{t("panel.closed", { e: error })}</p>}
          {here.length > 0 ? (
            here.map((e) => {
              const text = prefs.plain ? e.easy_read : e.summary;
              return (
                <article key={e.id} className="exhibit">
                  <figure className="frame"><Art id={e.id} year={e.year} /></figure>
                  <div className="plaque">
                    <p className="meta">{t("ex.no")}&nbsp;{String(e.id).padStart(3, "0")} · {rooms[e.room_id]}{e.year > NOW ? ` · ${t("ex.future")}` : ""}</p>
                    <h2>{e.title}</h2>
                    <p className={"text" + (prefs.plain ? " plain" : "")}>{text}</p>
                    <p className="imgdesc"><b>{t("ex.imgdesc")}</b> {e.image_alt}</p>
                    <button type="button" className="btn ghost" aria-pressed={speech.speakingId === e.id}
                      onClick={() => speech.toggle(e.id, `${e.title}. ${e.year}. ${text}`, e.audio_url, locale)}>
                      {speech.speakingId === e.id ? `■ ${t("ex.stop")}` : `▶ ${t("ex.read")}`}<span className="sr"> {e.title}</span>
                    </button>
                  </div>
                </article>
              );
            })
          ) : (
            !error && (
              <div className="exhibit quiet">
                <h2>{t("static.title")}</h2>
                <p className="text">{t("static.body", { y: year })}</p>
              </div>
            )
          )}
        </div>
      </div>

      <div className="dial-row">
        <div className="dial">
          <label htmlFor="lever" className="sr">{t("dial.label")}</label>
          <div className="dial-wrap">
            <div className="dial-ticks" aria-hidden="true">
              {YEARS.map((y) => (
                <span key={y} className={"dtick" + (years.includes(y) ? " has" : "") + (y === year ? " here" : "")}
                  style={{ left: `calc(var(--thumb) / 2 + (100% - var(--thumb)) * ${(y - MIN) / (MAX - MIN)})` }} />
              ))}
            </div>
            <input
              id="lever" ref={lever} type="range" min={MIN} max={MAX} step="any" defaultValue={NOW}
              aria-valuetext={here.length ? t("dial.some", { y: year, titles }) : t("dial.none", { y: year })}
              onKeyDown={onKeyDown} onPointerDown={onLeverDown} onInput={onLeverInput}
              onPointerUp={onLeverUp} onPointerCancel={onLeverUp} onBlur={onLeverUp}
            />
          </div>
          <div className="dial-scale" aria-hidden="true"><span>2006</span><span>{t("dial.now")}</span><span>2046</span></div>
        </div>
        <button type="button" className="btn ghost" onClick={surprise}>{t("surprise")}</button>
      </div>
      <div className="sr" role="status" aria-live="polite">{status}</div>
    </section>
  );
}
