// Relative URLs: in dev Vite proxies them to :8000, in production FastAPI serves both.
async function req(path, opts) {
  const r = await fetch(path, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const d = data.detail;
    const msg = typeof d === "string" ? d
      : Array.isArray(d) ? d.map((x) => String(x.msg || "").replace(/^Value error, /, "")).filter(Boolean).join(" ")
      : "";
    throw new Error(msg || "Something went wrong. Please check the form.");
  }
  return data;
}

export const getRooms = () => req("/rooms");
export const getExhibits = () => req("/exhibits?easy_read=true");
export const getTours = (needs) => req("/tours" + (needs.length ? "?" + needs.map((n) => `need=${n}`).join("&") : ""));
export const bookTour = (id, body) =>
  req(`/tours/${id}/bookings`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
export const getScreen = (code) => req(`/screens/${code}`);
export const getLetters = () => req("/letters?limit=12");
export const postLetter = (body) =>
  req("/letters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
export const getPlan = ({ minutes, interest, needs }) => {
  const q = new URLSearchParams({ minutes: String(minutes) });
  if (interest) q.set("interest", interest);
  needs.forEach((n) => q.append("need", n));
  return req("/visit-plan?" + q.toString());
};
