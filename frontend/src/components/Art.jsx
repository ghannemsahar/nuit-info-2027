import { eraRGB, rgb } from "../palette";

/* A little generated landscape for every memory, so the museum has something on its walls.
   Deterministic: the same exhibit always paints the same picture. Colours come from its year. */
function rng(seed) {
  let s = seed * 9301 + 49297;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

export default function Art({ id, year }) {
  const r = rng(id * 7 + year);
  const c = eraRGB(year);
  const mix = (k) => c.map((v) => Math.round(v * k + 20 * (1 - k)));
  const sunX = 25 + r() * 70, sunY = 38 + r() * 38, sunR = 9 + r() * 12;
  const hill = (base, amp) => {
    const pts = []; let d = `M0 150 L0 ${base}`;
    for (let x = 0; x <= 120; x += 20) pts.push([x, base - r() * amp]);
    pts.forEach(([x, y], i) => { const [px, py] = i ? pts[i - 1] : [0, base]; d += ` C${px + 10} ${py} ${x - 10} ${y} ${x} ${y}`; });
    return d + " L120 150 Z";
  };
  const stars = Array.from({ length: 14 }, () => [r() * 120, r() * 70, 0.4 + r() * 0.9]);
  const g = `g${id}`;
  return (
    <svg viewBox="0 0 120 150" className="art" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={rgb(mix(0.28))} />
          <stop offset=".6" stopColor={rgb(mix(0.85))} />
          <stop offset="1" stopColor="#ffd9a0" />
        </linearGradient>
        <radialGradient id={g + "s"}><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor={rgb(c, 0)} /></radialGradient>
      </defs>
      <rect width="120" height="150" fill={`url(#${g})`} />
      {stars.map(([x, y, s], i) => <circle key={i} cx={x} cy={y} r={s} fill="#fff" opacity=".7" />)}
      <circle cx={sunX} cy={sunY} r={sunR * 2.6} fill={`url(#${g}s)`} opacity=".8" />
      <circle cx={sunX} cy={sunY} r={sunR} fill="#fff6e0" />
      <path d={hill(108, 22)} fill={rgb(mix(0.55))} opacity=".85" />
      <path d={hill(124, 16)} fill={rgb(mix(0.32))} />
      <path d={hill(138, 10)} fill={rgb(mix(0.16))} />
    </svg>
  );
}
