import { useCallback, useEffect, useState } from "react";
import { NEEDS, useI18n } from "../i18n";
import { getPlan, getTours } from "../api";
import Booking from "./Booking.jsx";

const THEMES = ["health", "climate", "space", "digital", "society", "unusual"];

export default function Tours({ onJump }) {
  const { t, loc, locale } = useI18n();
  const [needs, setNeeds] = useState([]);
  const [tours, setTours] = useState(null);
  const [error, setError] = useState("");
  const [booking, setBooking] = useState(null);
  const [minutes, setMinutes] = useState(45);
  const [interest, setInterest] = useState("");
  const [plan, setPlan] = useState(null);
  const [planErr, setPlanErr] = useState("");
  const [planning, setPlanning] = useState(false);

  const load = useCallback(() => {
    getTours(needs).then((x) => { setTours(x); setError(""); }).catch((e) => setError(e.message));
  }, [needs]);
  useEffect(load, [load]);
  useEffect(() => { // an AI guide booked or cancelled something: refresh
    window.addEventListener("museum:refresh", load);
    return () => window.removeEventListener("museum:refresh", load);
  }, [load]);

  const toggle = (k) => { setNeeds((n) => (n.includes(k) ? n.filter((x) => x !== k) : [...n, k])); setPlan(null); };

  const runPlan = async (e) => {
    e.preventDefault();
    setPlanning(true); setPlanErr("");
    try { setPlan(await getPlan({ minutes, interest, needs })); } catch (err) { setPlanErr(err.message); }
    setPlanning(false);
  };

  const when = (iso) => new Date(iso).toLocaleString(locale, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

  const card = (x) => (
    <article className="tour" key={x.id}>
      <p className="meta">{when(x.starts_at)} · {x.language.toUpperCase()} · {t("tours.min", { n: x.duration_min })}</p>
      <h3>{loc.tour(x.title)}</h3>
      <ul className="badges" aria-label={t("tours.accessibility")}>
        {x.accessibility.map((a) => <li key={a}>{t("need." + a)}</li>)}
      </ul>
      <p className="seats">{x.seats_left > 1 ? t("tours.seats", { n: x.seats_left }) : x.seats_left === 1 ? t("tours.seat1") : t("tours.full")}</p>
      <button type="button" className="btn" disabled={x.seats_left < 1} onClick={() => setBooking(x)}>
        {t("tours.book")}<span className="sr">: {loc.tour(x.title)}</span>
      </button>
    </article>
  );

  return (
    <section className="tours" id="tours" aria-labelledby="tours-title">
      <div className="tours-head reveal">
        <p className="kicker">{t("tours.kicker")}</p>
        <h2 id="tours-title">{t("tours.title")}</h2>
        <p className="lead">{t("tours.lead")}</p>
      </div>

      <fieldset className="needs">
        <legend>{t("tours.legend")}</legend>
        {NEEDS.map((k) => (
          <label key={k} className="check"><input type="checkbox" checked={needs.includes(k)} onChange={() => toggle(k)} /> {t("need." + k)}</label>
        ))}
      </fieldset>

      <form className="plan" onSubmit={runPlan}>
        <h3>{t("plan.title")}</h3>
        <p className="lead">{t("plan.lead")}</p>
        <div className="plan-fields">
          <label>{t("plan.minutes")}
            <select value={minutes} onChange={(e) => { setMinutes(+e.target.value); setPlan(null); }}>
              {[30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{t("tours.min", { n: m })}</option>)}
            </select>
          </label>
          <label>{t("plan.interest")}
            <select value={interest} onChange={(e) => { setInterest(e.target.value); setPlan(null); }}>
              <option value="">{t("plan.any")}</option>
              {THEMES.map((k) => <option key={k} value={k}>{t("theme." + k)}</option>)}
            </select>
          </label>
          <button type="submit" className="btn" disabled={planning}>{planning ? t("plan.loading") : t("plan.go")}</button>
        </div>
        <div className="plan-out" aria-live="polite">
          {planErr && <p className="error">{planErr}</p>}
          {plan && (
            <>
              {plan.needs.length > 0 && <ul className="advice">{plan.needs.map((k) => <li key={k}>{t("advice." + k)}</li>)}</ul>}
              {plan.guided_options.length > 0
                ? <><h4>{t("plan.guided")}</h4><div className="tour-list">{plan.guided_options.map(card)}</div></>
                : <p className="lead">{t("plan.noGuided")}</p>}
              <h4>{t("plan.route")} <span className="meta">{t("plan.summary", { n: plan.self_guided_route.length, m: plan.self_guided_route.reduce((s, r) => s + r.minutes, 0) })}</span></h4>
              <ol className="route">
                {plan.self_guided_route.map((r) => {
                  const e = loc.exhibit(r.exhibit);
                  return (
                    <li key={r.order}>
                      <span className="yr">{e.year}</span>
                      <span className="t">{e.title}</span>
                      <span className="meta">{t("tours.min", { n: r.minutes })}</span>
                      <button type="button" className="link" onClick={() => onJump(e.year)}>{t("rooms.show")}<span className="sr">: {e.title}</span></button>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </div>
      </form>

      <h3 className="all-title">{t("tours.all")}</h3>
      <div className="tour-list" aria-live="polite">
        {error && <p className="error">{t("tours.error", { e: error })}</p>}
        {tours?.length === 0 && <p className="lead">{t("tours.none")}</p>}
        {tours?.map(card)}
      </div>

      <Booking tour={booking} defaultNeeds={needs} onClose={() => setBooking(null)} onBooked={load} />
    </section>
  );
}
