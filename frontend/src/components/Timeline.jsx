import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Plate from "./Plate.jsx";
import { MAX, MIN, NOW } from "../constants";
import { time } from "../engine";
import { useI18n } from "../i18n";

/* The museum is a classic history-book timeline: one line down the middle, a node for every year,
   memories alternating left and right. Scrolling down travels from 2006 to 2046. */
export default function Timeline({ exhibits, rooms, prefs, speech, error, focusStart }) {
  const { t, locale } = useI18n();
  const [active, setActive] = useState(-1);
  const wrap = useRef(null);
  const line = useRef(null);
  const fill = useRef(null);
  const counter = useRef(null);
  const readout = useRef(null);
  const head = useRef(null);
  const activeRef = useRef(-1);

  const byYear = useMemo(() => {
    const m = new Map();
    [...exhibits].sort((a, b) => a.year - b.year || a.id - b.id).forEach((e) => {
      if (!m.has(e.year)) m.set(e.year, []);
      m.get(e.year).push(e);
    });
    return [...m.entries()].map(([year, items]) => ({ year, items }));
  }, [exhibits]);
  const firstFuture = byYear.findIndex((g) => g.year > NOW);

  /* Scroll position -> a (fractional) year, the ink filling the line, and the lit node. No animation library. */
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const stops = [...document.querySelectorAll(".stop")];
      if (!stops.length || !head.current) return;
      const mid = window.innerHeight * 0.5;
      const pts = stops.map((s) => { const r = s.getBoundingClientRect(); return { y: +s.dataset.year, c: r.top + Math.min(r.height / 2, 140) }; });
      let year;
      if (mid <= pts[0].c) year = MIN;
      else if (mid >= pts[pts.length - 1].c) year = pts[pts.length - 1].y;
      else {
        let i = 0;
        while (i < pts.length - 2 && mid > pts[i + 1].c) i++;
        const f = (mid - pts[i].c) / (pts[i + 1].c - pts[i].c || 1);
        year = pts[i].y + f * (pts[i + 1].y - pts[i].y);
      }
      let near = 0;
      pts.forEach((p, i) => { if (Math.abs(p.c - mid) < Math.abs(pts[near].c - mid)) near = i; });
      if (mid < pts[0].c - window.innerHeight * 0.4) near = -1;

      time.pos = year;
      document.documentElement.style.setProperty("--t", ((year - MIN) / (MAX - MIN)).toFixed(3));
      if (readout.current) readout.current.textContent = String(Math.round(year));
      if (near !== activeRef.current) { activeRef.current = near; setActive(near); }

      const l = line.current?.getBoundingClientRect();
      if (l && fill.current) fill.current.style.height = `${Math.max(0, Math.min(l.height, mid - l.top))}px`;
      const w = wrap.current?.getBoundingClientRect();
      counter.current?.classList.toggle("on", !!w && pts[0].c < window.innerHeight * 0.95 && w.bottom > window.innerHeight * 0.4);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(raf); };
  }, [byYear]);

  useEffect(() => { if (focusStart) head.current?.querySelector("h1")?.focus({ preventScroll: true }); }, [focusStart]);

  let side = 0;
  return (
    <div className="tl" ref={wrap}>
      <p className="counter" ref={counter} aria-hidden="true">Anno <span ref={readout}>{MIN}</span></p>

      <header className="tl-head" ref={head}>
        <p className="kicker">{t("intro.kicker")}</p>
        <h1 className="title" id="site-title" tabIndex={-1}>{t("title.1")} <em>{t("title.2")}</em></h1>
        <p className="tl-lead">{t("note.text")}</p>
        <p className="tl-cue"><span aria-hidden="true">↓</span> {t("tl.scroll")}</p>
      </header>

      {error && <p className="error" role="alert">{t("panel.closed", { e: error })}</p>}

      <div className="tl-line-wrap">
        <div className="tl-line" ref={line} aria-hidden="true"><div className="tl-fill" ref={fill} /></div>

        {byYear.map((g, i) => {
          const era = g.year < NOW ? "past" : g.year === NOW ? "now" : "future";
          const decade = Math.floor(g.year / 10) * 10;
          const newDecade = i === 0 || Math.floor(byYear[i - 1].year / 10) * 10 !== decade;
          const dir = side++ % 2 === 0 ? "left" : "right";
          return (
            <Fragment key={g.year}>
              {i === firstFuture && (
                <div className="threshold" role="note">
                  <p className="threshold-title">{t("tl.leaving")}</p>
                  <p>{t("tl.leavingBody")}</p>
                </div>
              )}
              {newDecade && <h2 className="decade"><span>{t("tl.decade", { d: decade })}</span></h2>}
              <section id={`y-${g.year}`} data-year={g.year} className={`stop ${dir}${i === active ? " on" : ""} era-${era}`} aria-labelledby={`yh-${g.year}`}>
                <h3 className="node" id={`yh-${g.year}`} tabIndex={-1}><span>{g.year}</span></h3>
                <div className="cards">
                  {g.items.map((e) => {
                    const text = prefs.plain ? e.easy_read : e.summary;
                    const real = e.tags?.includes("history");
                    return (
                      <article key={e.id} className="card" aria-labelledby={`ex-${e.id}`}>
                        <p className={"stamp stamp-" + era} aria-hidden="true">{t("stamp." + era)}</p>
                        <figure className="card-plate"><Plate id={e.id} year={e.year} canonical={e.canonical} alt={e.image_alt} creditLabel={t("photo.credit")} /></figure>
                        <p className="card-meta">{t("ex.no")}&nbsp;{String(e.id).padStart(3, "0")} · {rooms[e.room_id]}</p>
                        <h4 id={`ex-${e.id}`}>{e.title}</h4>
                        <p className={"badge " + (real ? "badge-real" : "badge-fic")}>{t(real ? "badge.real" : "badge.fic")}</p>
                        <p className={"text" + (prefs.plain ? " plain" : "")}>{text}</p>
                        <p className="imgdesc"><b>{t("ex.imgdesc")}</b> {e.image_alt}</p>
                        <button type="button" className="btn ghost" aria-pressed={speech.speakingId === e.id}
                          onClick={() => speech.toggle(e.id, `${e.title}. ${e.year}. ${text}`, e.audio_url, locale)}>
                          {speech.speakingId === e.id ? `■ ${t("ex.stop")}` : `▶ ${t("ex.read")}`}<span className="sr"> {e.title}</span>
                        </button>
                      </article>
                    );
                  })}
                </div>
              </section>
            </Fragment>
          );
        })}
      </div>

      <p className="tl-end">{t("tl.end")}</p>
    </div>
  );
}
