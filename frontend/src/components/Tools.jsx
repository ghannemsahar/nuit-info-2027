import { useEffect, useRef, useState } from "react";
import { getScreen } from "../api";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => ALPHABET[b % ALPHABET.length]).join("");

/* No bar across the top any more: one small "Aa" tab opens the accessibility settings. */
export default function Tools({ prefs, setPref, onTravel }) {
  const [open, setOpen] = useState(false);
  const [pair, setPair] = useState(false);
  const [code] = useState(newCode);
  const [said, setSaid] = useState("");
  const seq = useRef(null);

  // An AI guide (through the MCP server) can ask this page to travel. Only while the visitor has paired.
  useEffect(() => {
    if (!pair) { seq.current = null; setSaid(""); return; }
    let live = true;
    const poll = () => {
      if (document.hidden) return;
      getScreen(code).then((s) => {
        if (!live) return;
        if (seq.current === null) { seq.current = s.seq; return; }
        if (s.seq !== seq.current && s.year) {
          seq.current = s.seq;
          setSaid(`Your AI guide took you to ${s.year}.`);
          onTravel(s.year);
        }
      }).catch(() => {});
    };
    poll();
    const id = setInterval(poll, 1500);
    return () => { live = false; clearInterval(id); };
  }, [pair, code, onTravel]);

  const root = useRef(null);
  const size = (d) => setPref("size", Math.min(1.8, Math.max(0.85, +(prefs.size + d).toFixed(2))));

  useEffect(() => {
    if (!open) return;
    const esc = (e) => { if (e.key === "Escape") { setOpen(false); root.current?.querySelector(".a11y-toggle")?.focus(); } };
    const away = (e) => { if (root.current && !root.current.contains(e.target)) setOpen(false); };
    document.addEventListener("keydown", esc); document.addEventListener("pointerdown", away);
    return () => { document.removeEventListener("keydown", esc); document.removeEventListener("pointerdown", away); };
  }, [open]);

  return (
    <aside className="a11y" ref={root} aria-label="Accessibility settings">
      <button type="button" className="a11y-toggle" aria-expanded={open} aria-controls="a11y-panel" onClick={() => setOpen(!open)}>
        <span aria-hidden="true">Aa</span><span className="sr">Accessibility settings</span>
      </button>
      {open && (
        <div className="a11y-panel" id="a11y-panel" role="group" aria-label="Accessibility settings">
          <div className="a11y-size">
            <button type="button" onClick={() => size(-0.15)} aria-label="Smaller text">A−</button>
            <button type="button" onClick={() => size(0.15)} aria-label="Larger text">A+</button>
          </div>
          <button type="button" aria-pressed={prefs.hc} onClick={() => setPref("hc", !prefs.hc)}>High contrast</button>
          <button type="button" aria-pressed={prefs.plain} onClick={() => setPref("plain", !prefs.plain)}>Plain language</button>
          <button type="button" aria-pressed={prefs.calm} onClick={() => setPref("calm", !prefs.calm)}>Calm motion</button>
          <button type="button" aria-pressed={pair} onClick={() => setPair(!pair)}>Pair an AI guide</button>
          {pair && (
            <div className="pair">
              <p className="pair-code" aria-label={`Your pairing code is ${code.split("").join(" ")}`}>{code}</p>
              <p className="pair-help">Tell your AI assistant: &ldquo;my museum code is {code}&rdquo;, then ask it to take you to a year.</p>
            </div>
          )}
          <p className="sr" role="status" aria-live="polite">{said}</p>
          {said && <p className="pair-said" aria-hidden="true">{said}</p>}
        </div>
      )}
    </aside>
  );
}
