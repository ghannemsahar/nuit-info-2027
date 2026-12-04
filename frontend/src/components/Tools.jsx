import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";

/* One small "Aa" tab opens all settings: language, reading comfort, motion, and pairing an AI guide. */
export default function Tools({ prefs, setPref, pairing }) {
  const { t, lang, setLang } = useI18n();
  const [open, setOpen] = useState(false);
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
    <aside className="a11y" ref={root} aria-label={t("tools.toggle")}>
      <button type="button" className="a11y-toggle" aria-expanded={open} aria-controls="a11y-panel" onClick={() => setOpen(!open)}>
        <span aria-hidden="true">Aa</span><span className="sr">{t("tools.toggle")}</span>
      </button>
      {open && (
        <div className="a11y-panel" id="a11y-panel" role="group" aria-label={t("tools.toggle")}>
          <div className="a11y-row" role="group" aria-label={t("tools.lang")}>
            <button type="button" lang="en" aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
            <button type="button" lang="fr" aria-pressed={lang === "fr"} onClick={() => setLang("fr")}>Français</button>
          </div>
          <div className="a11y-row">
            <button type="button" onClick={() => size(-0.15)} aria-label={t("tools.smaller")}>A−</button>
            <button type="button" onClick={() => size(0.15)} aria-label={t("tools.larger")}>A+</button>
          </div>
          <button type="button" aria-pressed={prefs.hc} onClick={() => setPref("hc", !prefs.hc)}>{t("tools.hc")}</button>
          <button type="button" aria-pressed={prefs.plain} onClick={() => setPref("plain", !prefs.plain)}>{t("tools.plain")}</button>
          <button type="button" aria-pressed={prefs.calm} onClick={() => setPref("calm", !prefs.calm)}>{t("tools.calm")}</button>
          <button type="button" aria-pressed={pairing.on} onClick={() => pairing.setOn(!pairing.on)}>{t("tools.pair")}</button>
          {pairing.on && (
            <div className="pair">
              <p className="pair-code" aria-label={t("pair.aria", { c: pairing.code.split("").join(" ") })}>{pairing.code}</p>
              <p className="pair-help">{t("pair.help", { c: pairing.code })}</p>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
