/* Travel to a year = scroll to that year's stop on the timeline (or the nearest year that has one). */
export function scrollToYear(year, { calm = false, focus = false } = {}) {
  const stops = [...document.querySelectorAll(".stop")];
  if (!stops.length) return;
  let best = stops[0];
  for (const s of stops) {
    if (Math.abs(+s.dataset.year - year) < Math.abs(+best.dataset.year - year)) best = s;
  }
  best.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
  if (focus) best.querySelector(".node")?.focus({ preventScroll: true });
}
