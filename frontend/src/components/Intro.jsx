import { useEffect, useRef } from "react";

/* The entrance. The starfield is already drifting behind it; "Enter" fires the warp. */
export default function Intro({ leaving, onEnter, onGone }) {
  const btn = useRef(null);

  useEffect(() => { btn.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(onGone, 950);
    return () => clearTimeout(t);
  }, [leaving, onGone]);

  return (
    <section className={"intro" + (leaving ? " leaving" : "")} aria-labelledby="intro-title" aria-hidden={leaving || undefined}>
      <p className="i-kicker intro-line il1">Museum of Humanity · 2006 → 2046</p>
      <h1 id="intro-title" className="intro-line il2">I have just come back<br />from <em>2046</em>.</h1>
      <p className="intro-line il3">Steer with your cursor, your arrow keys or your finger. I'll show you what we did, and what we will do.</p>
      <button ref={btn} type="button" className="btn big intro-line il4" onClick={onEnter} disabled={leaving}>
        Enter the time machine
      </button>
    </section>
  );
}
