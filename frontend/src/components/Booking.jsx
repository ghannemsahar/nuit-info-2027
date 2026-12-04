import { useEffect, useRef, useState } from "react";
import { NEED_LABEL } from "../constants";
import { bookTour } from "../api";

export default function Booking({ tour, defaultNeeds, onClose, onBooked }) {
  const ref = useRef(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (tour && !d.open) { setError(""); setDone(null); d.showModal(); }
    if (!tour && d.open) d.close();
  }, [tour]);

  async function submit(ev) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    setBusy(true); setError("");
    try {
      const b = await bookTour(tour.id, {
        name: String(f.get("name")).trim(),
        party_size: Number(f.get("party")),
        needs: f.getAll("need"),
      });
      setDone(b); onBooked();
    } catch (err) { setError(err.message); }
    setBusy(false);
  }

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="book-title">
      {done ? (
        <div>
          <h2 id="book-title">You're booked.</h2>
          <p>Your booking code is</p>
          <p className="code">{done.code}</p>
          <p>{done.party_size} seat{done.party_size > 1 ? "s" : ""} for {done.name} on “{done.tour.title}”. Keep this code: it is your ticket.</p>
          <button type="button" className="btn" onClick={onClose} autoFocus>Close</button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <h2 id="book-title">Book a seat</h2>
          <p className="lead">{tour?.title}</p>
          <label>Your name<input name="name" required maxLength={120} autoComplete="name" /></label>
          <label>How many people?<input name="party" type="number" min="1" max="10" defaultValue="1" required /></label>
          <fieldset className="needs">
            <legend>Needs for this visit</legend>
            {Object.entries(NEED_LABEL).map(([k, v]) => (
              <label key={k} className="check"><input type="checkbox" name="need" value={k} defaultChecked={defaultNeeds.includes(k)} /> {v}</label>
            ))}
          </fieldset>
          <p className="error" role="alert">{error}</p>
          <div className="row">
            <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn" disabled={busy}>{busy ? "Booking…" : "Confirm booking"}</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
