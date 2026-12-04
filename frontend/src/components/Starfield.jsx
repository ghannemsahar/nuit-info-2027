import { useEffect, useRef } from "react";
import gsap from "gsap";
import { time } from "../engine";
import { MAX, MIN } from "../constants";
import { eraRGB } from "../palette";
const REF_SPEED = 4.5; // the cursor's top speed in years/second = "1" on the warp scale

/* Warp-speed starfield behind the whole page.
   Travelling forward makes the stars rush at you, backward makes them pull away,
   scrolling down streams them too, and the colour follows the era (amber -> cyan). */
export default function Starfield({ calm }) {
  const ref = useRef(null);

  useEffect(() => {
    const cv = ref.current, ctx = cv.getContext("2d");
    const stars = Array.from({ length: 120 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() }));
    let W, H, warp = 0, lastScroll = window.scrollY;

    const color = (a) => {
      const c = eraRGB(time.pos);
      return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
    };
    const draw = (step) => {
      ctx.clearRect(0, 0, W, H);
      const k = Math.min(W, H) * 0.45;
      for (const s of stars) {
        const pz = s.z;
        s.z -= step;
        if (s.z <= 0.02) { s.z = 1; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; }
        if (s.z > 1) { s.z = 0.05; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; }
        const x = W / 2 + (s.x / s.z) * k, y = H / 2 + (s.y / s.z) * k;
        const px = W / 2 + (s.x / pz) * k, py = H / 2 + (s.y / pz) * k;
        ctx.strokeStyle = color(Math.min(1, 1.15 - s.z));
        ctx.lineWidth = (1 - s.z) * 2.2 + 0.4;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
      }
    };
    const resize = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; if (calm) draw(0); };
    resize();
    window.addEventListener("resize", resize);

    let tick;
    if (!calm) {
      tick = (_t, deltaMs) => {
        const dt = Math.max(deltaMs, 1) / 1000;
        const scrolled = (window.scrollY - lastScroll) / dt; lastScroll = window.scrollY;
        time.burst *= 0.95;
        const want = time.speed / REF_SPEED + Math.max(-2, Math.min(2, scrolled / 2200)) + time.burst;
        warp += (Math.max(-3, Math.min(3, want)) - warp) * 0.18;
        draw(0.0012 + warp * 0.03);
      };
      gsap.ticker.add(tick);
    }
    return () => {
      window.removeEventListener("resize", resize);
      if (tick) gsap.ticker.remove(tick);
    };
  }, [calm]);

  return <canvas id="warp" ref={ref} aria-hidden="true" />;
}
