import { MAX, MIN } from "./constants";

/* The colour of an era: golden hour (2006) -> sunrise (now) -> daylight (2046). Mirrors the CSS vars. */
export const STOPS = [[227, 166, 58], [238, 106, 60], [243, 232, 207]];

export function eraRGB(year) {
  const t = Math.min(1, Math.max(0, (year - MIN) / (MAX - MIN))) * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(t)), f = t - i;
  return STOPS[i].map((v, k) => Math.round(v + (STOPS[i + 1][k] - v) * f));
}
export const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
