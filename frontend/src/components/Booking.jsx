import { useEffect, useRef, useState } from "react";
import { NEEDS, useI18n } from "../i18n";
import { bookTour } from "../api";

export default function Booking({ tour, defaultNeeds, onClose, onBooked }) {
  const { t, loc } = useI18n();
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
      const b = await bookTour(tour.id, { name: String(f.get("name")).trim(), party_size: Number(f.get("party")), needs: f.getAll("need") });
      setDone(b); onBooked();
    } catch (err) { setError(err.message); }
    setBusy(false);
  }

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="book-title">
      {done ? (
        <div>
          <h2 id="book-title">{t("book.done")}</h2>
          <p>{t("book.code")}</p>
          <p className="code">{done.code}</p>
          <p>{t("book.recap", { n: done.party_size > 1 ? t("book.seatN", { n: done.party_size }) : t("book.seat1"), name: done.name, tour: loc.tour(done.tour.title) })}</p>
          <button type="button" className="btn" onClick={onClose} autoFocus>{t("book.close")}</button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <h2 id="book-title">{t("book.title")}</h2>
          <p className="lead">{tour && loc.tour(tour.title)}</p>
          <label>{t("book.name")}<input name="name" required maxLength={60} autoComplete="name" /></label>
          <label>{t("book.party")}<input name="party" type="number" min="1" max="10" defaultValue="1" required /></label>
          <fieldset className="needs">
            <legend>{t("book.needs")}</legend>
            {NEEDS.map((k) => (
              <label key={k} className="check"><input type="checkbox" name="need" value={k} defaultChecked={defaultNeeds.includes(k)} /> {t("need." + k)}</label>
            ))}
          </fieldset>
          <p className="error" role="alert">{error}</p>
          <div className="row">
            <button type="button" className="btn ghost" onClick={onClose}>{t("book.cancel")}</button>
            <button type="submit" className="btn" disabled={busy}>{busy ? t("book.busy") : t("book.confirm")}</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
