import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { NEED_LABEL } from "../constants";
import { getTours } from "../api";
import Booking from "./Booking.jsx";

export default function Tours({ calm }) {
  const [needs, setNeeds] = useState([]);
  const [tours, setTours] = useState(null);
  const [error, setError] = useState("");
  const [booking, setBooking] = useState(null);
  const list = useRef(null);

  const load = useCallback(() => {
    getTours(needs).then((t) => { setTours(t); setError(""); }).catch((e) => setError(e.message));
  }, [needs]);
  useEffect(load, [load]);

  // scroll-reveal for the cards (re-runs gracefully when the filter changes)
  useEffect(() => {
    if (calm || !tours?.length) return;
    const ctx = gsap.context(() => {
      gsap.from(".tour", { y: 60, opacity: 0, duration: 0.8, stagger: 0.12, ease: "power3.out", scrollTrigger: { trigger: list.current, start: "top 85%" } });
    }, list);
    return () => ctx.revert();
  }, [tours, calm]);

  const toggle = (k) => setNeeds((n) => (n.includes(k) ? n.filter((x) => x !== k) : [...n, k]));

  return (
    <section className="tours" id="tours" aria-labelledby="tours-title">
      <div className="tours-head">
        <p className="kicker">Guided visits</p>
        <h2 id="tours-title">Come with a guide.</h2>
        <p className="lead">Every tour says exactly what it offers. Tell us what you need and we only show the tours that fit.</p>
      </div>
      <fieldset className="needs">
        <legend>I need…</legend>
        {Object.entries(NEED_LABEL).map(([k, v]) => (
          <label key={k} className="check"><input type="checkbox" checked={needs.includes(k)} onChange={() => toggle(k)} /> {v}</label>
        ))}
      </fieldset>

      <div className="tour-list" ref={list} aria-live="polite">
        {error && <p className="error">Could not load tours: {error}</p>}
        {tours?.length === 0 && <p className="lead">No upcoming tour offers all of that at once. Try removing one need, or ask us.</p>}
        {tours?.map((t) => (
          <article className="tour" key={t.id}>
            <p className="meta">
              {new Date(t.starts_at).toLocaleString(undefined, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} · {t.language.toUpperCase()}
            </p>
            <h3>{t.title}</h3>
            <ul className="badges" aria-label="Accessibility offered">
              {t.accessibility.map((a) => <li key={a}>{NEED_LABEL[a] || a}</li>)}
            </ul>
            <p className="seats">{t.seats_left > 0 ? `${t.seats_left} seats left` : "Fully booked"}</p>
            <button type="button" className="btn" disabled={t.seats_left < 1} onClick={() => setBooking(t)}>
              Book a seat<span className="sr">: {t.title}</span>
            </button>
          </article>
        ))}
      </div>

      <Booking tour={booking} defaultNeeds={needs} onClose={() => setBooking(null)} onBooked={load} />
    </section>
  );
}
