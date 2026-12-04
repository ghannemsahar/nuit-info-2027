import { useCallback, useEffect, useState } from "react";
import { getLetters, postLetter } from "../api";
import { useI18n } from "../i18n";

/* The wall of hopes: visitors (and, with their permission, their AI guide) pin a letter to 2046. */
export default function Letters() {
  const { t } = useI18n();
  const [letters, setLetters] = useState(null);
  const [text, setText] = useState("");
  const [author, setAuthor] = useState("");
  const [msg, setMsg] = useState({ kind: "", text: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => { getLetters().then(setLetters).catch(() => setLetters([])); }, []);
  useEffect(load, [load]);
  useEffect(() => {
    window.addEventListener("museum:refresh", load);
    return () => window.removeEventListener("museum:refresh", load);
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg({ kind: "", text: "" });
    try {
      await postLetter({ text, author: author || null });
      setText(""); setMsg({ kind: "ok", text: t("letters.ok") }); load();
    } catch (err) {
      setMsg({ kind: "err", text: err.message });
    } finally { setBusy(false); }
  };

  return (
    <section className="letters" id="letters" aria-labelledby="letters-title">
      <div className="letters-head reveal">
        <p className="kicker">{t("letters.kicker")}</p>
        <h2 id="letters-title">{t("letters.title")}</h2>
        <p className="lead">{t("letters.lead")}</p>
      </div>

      <div className="letters-grid">
        <form className="letter-form" onSubmit={submit}>
          <label>
            {t("letters.label")} <span className="count" aria-hidden="true">{text.length}/280</span>
            <textarea value={text} onChange={(e) => setText(e.target.value)} minLength={10} maxLength={280} rows={5} required aria-describedby="letter-help" />
          </label>
          <p id="letter-help" className="hint">{t("letters.help")}</p>
          <label>
            {t("letters.author")}
            <input value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={60} autoComplete="given-name" />
          </label>
          <button type="submit" className="btn" disabled={busy}>{busy ? t("letters.busy") : t("letters.go")}</button>
          <p className={"letter-msg " + msg.kind} role="status" aria-live="polite">{msg.text}</p>
        </form>

        <ul className="wall" aria-label={t("letters.list")}>
          {letters?.map((l) => (
            <li key={l.id} className="note-card">
              <p>{l.text}</p>
              <small>{l.author === "A visitor" ? t("letters.anon") : l.author}</small>
            </li>
          ))}
          {letters?.length === 0 && <li className="note-card"><p>{t("letters.empty")}</p></li>}
        </ul>
      </div>
    </section>
  );
}
