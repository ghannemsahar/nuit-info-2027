// Shared "where are we in time" state. Hero writes it every frame; the starfield reads it.
// pos   = current year as a float (2026.4 = a bit past 2026)
// speed = smoothed years per second, signed (+ forward, - backward), whatever the cause:
//         cursor drift, dragging, keyboard jump or "show on the timeline"
export const time = {
  pos: 2026, vel: 0, velTarget: 0, target: null, dragging: false,
  speed: 0, lastYear: 2026, lastT: "", lastSpd: "",
  burst: 0, // one-off warp kick (the entrance sets it); the starfield lets it decay
};
