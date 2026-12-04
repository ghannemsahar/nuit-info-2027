import { useEffect, useRef } from "react";
import { LANGS, useI18n } from "../i18n";

/* The entrance. The starfield is already drifting behind it; "Enter" fires the warp. */
export default function Intro({ leaving, onEnter, onGone }) {
  const { t, lang, setLang } = useI18n();
  const btn = useRef(null);

  useEffect(() => { btn.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    if (!leaving) return;
    const id = setTimeout(onGone, 950);
    return () => clearTimeout(id);
  }, [leaving, onGone]);

  return (
    <section className={"intro" + (leaving ? " leaving" : "")} aria-labelledby="intro-title" aria-hidden={leaving || undefined}>
      <div className="lang-switch" role="group" aria-label={t("tools.lang")}>
        {LANGS.map(([code, name, short]) => (
          <button key={code} type="button" lang={code} aria-label={name} aria-pressed={lang === code} onClick={() => setLang(code)}>{short}</button>
        ))}
      </div>
      <p className="i-kicker intro-line il1">{t("intro.kicker")}</p>
      <h1 id="intro-title" className="intro-line il2">{t("intro.l1")}<br />{t("intro.l2")} <em>2046</em>.</h1>
      <p className="intro-line il3">{t("intro.p")}</p>
      <button ref={btn} type="button" className="btn big intro-line il4" onClick={onEnter} disabled={leaving}>
        {t("intro.enter")}
      </button>
    </section>
  );
}
