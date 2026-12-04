import { useCallback, useEffect, useState } from "react";
import { getLetters, postLetter } from "../api";

/* The wall of hopes: visitors (and, with their permission, their AI guide) pin a letter to 2046. */
export default function Letters() {
  const [letters, setLetters] = useState(null);
  const [text, setText] = useState("");
  const [author, setAuthor] = useState("");
  const [msg, setMsg] = useState({ kind: "", text: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => { getLetters().then(setLetters).catch(() => setLetters([])); }, []);
  useEffect(load, [load]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg({ kind: "", text: "" });
    try {
      await postLetter({ text, author: author || null });
      setText(""); setMsg({ kind: "ok", text: "Your letter is pinned to the wall. Thank you." }); load();
    } catch (err) {
      setMsg({ kind: "err", text: err.message });
    } finally { setBusy(false); }
  };

  return (
    <section className="letters" id="letters" aria-labelledby="letters-title">
      <div className="letters-head">
        <p className="kicker">The wall of hopes</p>
        <h2 id="letters-title">Write to 2046.</h2>
        <p className="lead">What do you hope we get right? Leave a short letter. It stays on the wall for the next visitor.</p>
      </div>

      <div className="letters-grid">
        <form className="letter-form" onSubmit={submit}>
          <label>
            Your letter <span className="count" aria-hidden="true">{text.length}/280</span>
            <textarea value={text} onChange={(e) => setText(e.target.value)} minLength={10} maxLength={280} rows={5} required
              aria-describedby="letter-help" />
          </label>
          <p id="letter-help" className="hint">10 to 280 characters. No links.</p>
          <label>
            Your first name (optional)
            <input value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={60} autoComplete="given-name" />
          </label>
          <button type="submit" className="btn" disabled={busy}>{busy ? "Pinning…" : "Pin my letter"}</button>
          <p className={"letter-msg " + msg.kind} role="status" aria-live="polite">{msg.text}</p>
        </form>

        <ul className="wall" aria-label="Letters left by visitors">
          {letters?.map((l) => (
            <li key={l.id} className="note-card">
              <p>{l.text}</p>
              <small>{l.author}</small>
            </li>
          ))}
          {letters?.length === 0 && <li className="note-card"><p>The wall is empty. Be the first.</p></li>}
        </ul>
      </div>
    </section>
  );
}
