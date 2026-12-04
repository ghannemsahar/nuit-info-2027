import Art from "./Art.jsx";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { MAX, MIN, NOW } from "../constants";
import { time } from "../engine";

const PX = 150;          // pixels per year on the ruler
const MAX_SPEED = 4.5;   // years per second with the cursor at the very edge
const DEAD = 0.3;        // middle 30% of the screen on each side of centre does nothing
const LEVELS = [30, 72, 114]; // stem heights so neighbouring labels never overlap
const eraText = (y) => (y < NOW ? "The past. What we remember." : y === NOW ? "Now. Where it all turns." : "A souvenir from the future. I brought this back for you.");
const clamp = (v) => Math.max(MIN, Math.min(MAX, v));
const YEARS = Array.from({ length: MAX - MIN + 1 }, (_, i) => MIN + i);
const DECADES = [2010, 2020, 2030, 2040];

export default function Hero({ exhibits, rooms, prefs, jump, speech, error, focusRuler }) {
  const root = useRef(null);
  const track = useRef(null);
  const far = useRef(null);
  const lever = useRef(null);
  const leverActive = useRef(false); // true while the visitor is dragging the dial thumb
  const calm = useRef(prefs.calm);
  const engine = useRef(time);
  const [year, setYear] = useState(NOW);
  const [status, setStatus] = useState("");

  useEffect(() => { calm.current = prefs.calm; }, [prefs.calm]);

  const years = useMemo(() => [...new Set(exhibits.map((e) => e.year))].sort((a, b) => a - b), [exhibits]);
  const here = exhibits.filter((e) => e.year === year);
  const prevYear = [...years].reverse().find((y) => y < year);
  const nextYear = years.find((y) => y > year);

  const go = useCallback((y) => {
    const e = engine.current;
    e.dragging = false;
    e.target = clamp(Math.round(y));
  }, []);

  /* ---------- the time engine: one ticker, no React re-render per frame ---------- */
  useEffect(() => {
    const e = engine.current;
    const apply = () => {
      const x = -(e.pos - MIN) * PX;
      if (track.current) track.current.style.transform = `translate3d(${x}px,0,0)`;
      if (far.current) far.current.style.transform = `translate3d(${x * 0.45}px,0,0)`;
      if (lever.current && !leverActive.current) lever.current.value = e.pos;
      const r = Math.round(e.pos);
      if (r !== e.lastYear) { e.lastYear = r; setYear(r); }
      const t = ((e.pos - MIN) / (MAX - MIN)).toFixed(3);
      if (t !== e.lastT) { e.lastT = t; document.documentElement.style.setProperty("--t", t); }
      // --spd (0..1) = how fast we're travelling; the CSS splits the colours of the year and title with it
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
    const lean = (v) => root.current?.style.setProperty("--lean", v);
    const move = (ev) => {
      if (ev.pointerType === "touch") return;
      const overUi = ev.target.closest?.("button, a, input, dialog, [role=group]");
      if (overUi || calm.current) { e.velTarget = 0; lean(0); return; }
      const n = (ev.clientX / window.innerWidth) * 2 - 1;       // -1 (left edge) … 1 (right edge)
      const m = Math.max(0, (Math.abs(n) - DEAD) / (1 - DEAD));  // 0 inside the dead zone, 1 at the edge
      e.velTarget = Math.sign(n) * Math.pow(m, 1.6) * MAX_SPEED;
      lean((Math.sign(n) * m).toFixed(3));
    };
    const stopDrift = () => { e.velTarget = 0; lean(0); };
    window.addEventListener("pointermove", move);
    document.documentElement.addEventListener("pointerleave", stopDrift);
    window.addEventListener("blur", stopDrift);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", stopDrift);
      window.removeEventListener("blur", stopDrift);
    };
  }, []);

  /* ---------- jump requests from other sections ---------- */
  useEffect(() => { if (jump) go(jump.year); }, [jump, go]);

  /* Keyboard visitors get the ruler focused straight away. Mouse visitors don't, so no stray focus ring. */
  useEffect(() => { if (focusRuler) lever.current?.focus({ preventScroll: true }); }, [focusRuler]);

  /* ---------- entrance animation ---------- */
  useEffect(() => {
    if (prefs.calm) return;
    const ctx = gsap.context(() => {
      gsap.from(".title .w", { yPercent: 115, duration: 1.2, ease: "power4.out", stagger: 0.14 });
      gsap.from(".kicker, .hint", { opacity: 0, y: 14, duration: 0.9, delay: 0.7, stagger: 0.15 });
      gsap.from(".band", { opacity: 0, y: 50, duration: 1.1, delay: 0.5, ease: "power3.out" });
    }, root);
    return () => ctx.revert();
  }, [prefs.calm]);

  /* ---------- screen-reader announcement, debounced so drifting doesn't spam ---------- */
  useEffect(() => {
    const t = setTimeout(() => {
      setStatus(here.length ? `${year}. ${here.map((e) => e.title).join(", ")}.` : `${year}. Nothing filed this year.`);
    }, 600);
    return () => clearTimeout(t);
  }, [year, here]);

  /* ---------- drag (touch and mouse) on the ruler ---------- */
  const drag = useRef(null);
  const onPointerDown = (ev) => {
    if (ev.button !== 0) return;
    const e = engine.current;
    e.dragging = true; e.target = null;
    drag.current = { x: ev.clientX, pos: e.pos };
    ev.currentTarget.setPointerCapture(ev.pointerId);
  };
  const onPointerMove = (ev) => {
    if (!drag.current) return;
    engine.current.pos = clamp(drag.current.pos - (ev.clientX - drag.current.x) / PX);
  };
  const onPointerUp = () => { drag.current = null; engine.current.dragging = false; engine.current.vel = 0; };

  const onKeyDown = (ev) => {
    const r = engine.current.target ?? Math.round(engine.current.pos); // chain presses from where we're heading
    const map = { ArrowRight: r + 1, ArrowUp: r + 1, ArrowLeft: r - 1, ArrowDown: r - 1, PageUp: r + 5, PageDown: r - 5, Home: MIN, End: MAX };
    if (ev.key in map) { ev.preventDefault(); go(map[ev.key]); }
  };

  /* ---------- the dial (native range input = real slider semantics) ---------- */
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

  const sorted = useMemo(() => [...exhibits].sort((a, b) => a.year - b.year || a.id - b.id), [exhibits]);

  return (
    <section className="hero" id="top" ref={root} aria-labelledby="site-title">
      <div className="hero-mid">
        <div className="hero-copy">
          <p className="kicker">Museum of Humanity · 2006 → 2046</p>
          <h1 className="title" id="site-title">
            <span className="line"><span className="w">What</span> <span className="w">Went</span></span>
            <span className="line"><span className="w"><em>Right</em></span></span>
          </h1>
          <p className="hint">
            Curated by someone who just got back from 2046.
            <span className="hint-mouse"> Move your cursor to the right edge of the screen to travel forward in time, to the left edge to go back.</span>
            <span className="hint-touch"> Drag the ruler or the dial to travel through time.</span>
            {" "}Keyboard: use the arrow keys on the dial.
          </p>
        </div>

        <div className="panel">
          <p className="meta era">{eraText(year)}</p>
          <div className="panel-top">
            <p className="panel-year" aria-hidden="true">{year}</p>
            <div className="panel-nav">
              <button type="button" className="btn ghost" disabled={prevYear == null} onClick={() => go(prevYear)}>
                ◀ {prevYear ?? "—"}<span className="sr"> previous memory</span>
              </button>
              <button type="button" className="btn ghost" disabled={nextYear == null} onClick={() => go(nextYear)}>
                {nextYear ?? "—"} ▶<span className="sr"> next memory</span>
              </button>
            </div>
          </div>
          {error && <p className="error" role="alert">The museum is closed right now: {error}</p>}
          {here.length > 0 ? (
            here.map((e) => (
              <article key={e.id} className="exhibit">
                <figure className="frame"><Art id={e.id} year={e.year} /></figure>
                <div className="plaque">
                <p className="meta">
                  No.&nbsp;{String(e.id).padStart(3, "0")} · {rooms[e.room_id]}{e.year > NOW ? " · from the future" : ""}
                </p>
                <h2>{e.title}</h2>
                <p className={"text" + (prefs.plain ? " plain" : "")}>{prefs.plain ? e.easy_read : e.summary}</p>
                <p className="imgdesc"><b>Image description:</b> {e.image_alt}</p>
                <button
                  type="button" className="btn ghost" aria-pressed={speech.speakingId === e.id}
                  onClick={() => speech.toggle(e.id, `${e.title}. ${e.year}. ${prefs.plain ? e.easy_read : e.summary}`, e.audio_url)}
                >
                  {speech.speakingId === e.id ? "■ Stop reading" : "▶ Read aloud"}<span className="sr"> {e.title}</span>
                </button>
                </div>
              </article>
            ))
          ) : (
            !error && (
              <div className="exhibit quiet">
                <h2>Static on the line…</h2>
                <p className="text">Nothing was filed for {year}. The signal is quiet, but there are memories close by.</p>
              </div>
            )
          )}
        </div>
      </div>

      <div
        className="band" aria-hidden="true"
        onPointerDown={onPointerDown} onPointerMove={onPointerMove}
        onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
      >
        <div className="far" ref={far} aria-hidden="true">
          {DECADES.map((d) => <span key={d} className="decade" style={{ left: (d - MIN) * PX * 0.45 }}>{d}</span>)}
        </div>
        <div className="baseline" aria-hidden="true" />
        <div className="track" ref={track} aria-hidden="true">
          {YEARS.map((y) => {
            const label = y % 5 === 0 || y === MIN || y === MAX;
            return (
              <span key={y} className={"tick" + (label ? " major" : "")} style={{ left: (y - MIN) * PX }}>
                {label && <i>{y}</i>}
              </span>
            );
          })}
          {sorted.map((e, i) => (
            <span key={e.id} className={"marker" + (e.year === year ? " on" : "")} style={{ left: (e.year - MIN) * PX, "--h": LEVELS[i % 3] + "px" }}>
              <button type="button" tabIndex={-1} onClick={() => go(e.year)}>
                <small>{e.year}</small>{e.title}
              </button>
            </span>
          ))}
        </div>
        <div className="playhead" aria-hidden="true"><span /></div>
        <div className="edge edge-l" aria-hidden="true"><b>◀◀</b> the past</div>
        <div className="edge edge-r" aria-hidden="true">the future <b>▶▶</b></div>
      </div>

      <div className="dial-row">
        <div className="dial">
          <label htmlFor="lever" className="sr">Travel to a year. Left and right arrow keys move one year, Page Up and Page Down five. Home and End jump to 2006 and 2046.</label>
          <div className="dial-wrap">
            <div className="dial-ticks" aria-hidden="true">
              {YEARS.map((y) => (
                <span key={y} className={"dtick" + (years.includes(y) ? " has" : "") + (y === year ? " here" : "")}
                  style={{ left: `calc(var(--thumb) / 2 + (100% - var(--thumb)) * ${(y - MIN) / (MAX - MIN)})` }} />
              ))}
            </div>
            <input
              id="lever" ref={lever} type="range" min={MIN} max={MAX} step="any" defaultValue={NOW}
              aria-valuetext={here.length ? `${year}: ${here.map((e) => e.title).join(", ")}` : `${year}: nothing filed`}
              onKeyDown={onKeyDown} onPointerDown={onLeverDown} onInput={onLeverInput}
              onPointerUp={onLeverUp} onPointerCancel={onLeverUp} onBlur={onLeverUp}
            />
          </div>
          <div className="dial-scale" aria-hidden="true"><span>2006</span><span>2026 · now</span><span>2046</span></div>
        </div>
        <button type="button" className="btn ghost" onClick={surprise}>✦ Surprise me</button>
      </div>
      <div className="sr" role="status" aria-live="polite">{status}</div>
    </section>
  );
}
