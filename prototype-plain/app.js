/* Museum of Humanity: the Time Machine (prototype). Plain JS, no build step. */
const API = "";            // same origin: FastAPI serves this folder
const MIN = 2006, MAX = 2046, NOW = 2026;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const NEED_LABEL = { wheelchair: "Wheelchair access", audio_described: "Audio description", sign_language: "Sign language", easy_read: "Easy-read", quiet: "Quiet visit" };
const GLYPHS = [["milestone", "🏁"], ["medicine", "🩺"], ["space", "🚀"], ["energy", "⚡"], ["water", "💧"], ["nature", "🌱"], ["cities", "🏙️"],
  ["language", "🗣️"], ["network", "📡"], ["robots", "🤖"], ["law", "⚖️"], ["data", "📈"], ["transport", "🎫"], ["access", "🤝"], ["unusual", "✨"]];
const glyphFor = (tags) => (GLYPHS.find(([t]) => tags.includes(t)) || [0, "✦"])[1];

/* ---------- state + preferences (localStorage may be blocked, so always try/catch) ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
};
const state = {
  year: NOW, exhibits: [], rooms: {}, details: {}, token: 0,
  size: store.get("size", 1), hc: store.get("hc", false), plain: store.get("plain", false),
  calm: store.get("calm", matchMedia("(prefers-reduced-motion: reduce)").matches),
};
const years = () => [...new Set(state.exhibits.map((e) => e.year))].sort((a, b) => a - b);

/* ---------- warp-speed starfield ---------- */
const cv = $("#warp"), ctx = cv.getContext("2d");
const PAST = [255, 180, 84], FUTURE = [94, 231, 255];
let W, H, warp = 0, loop = false;
const stars = Array.from({ length: 240 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() }));
function resize() { W = cv.width = innerWidth; H = cv.height = innerHeight; if (state.calm) draw(0); }
function eraColor(a) {
  const t = (state.year - MIN) / (MAX - MIN);
  const c = PAST.map((p, i) => Math.round(p + (FUTURE[i] - p) * t));
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}
function draw(speed) {
  ctx.clearRect(0, 0, W, H);
  const k = Math.min(W, H) * 0.45;
  for (const s of stars) {
    const pz = s.z;
    s.z -= speed;
    if (s.z <= 0.02) { s.z = 1; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; }
    if (s.z > 1) { s.z = 0.05; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; }
    const x = W / 2 + (s.x / s.z) * k, y = H / 2 + (s.y / s.z) * k;
    const px = W / 2 + (s.x / pz) * k, py = H / 2 + (s.y / pz) * k;
    ctx.strokeStyle = eraColor(Math.min(1, 1.1 - s.z));
    ctx.lineWidth = (1 - s.z) * 2.2 + 0.4;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
  }
}
function tick() {
  if (state.calm) { loop = false; draw(0); return; }
  warp *= 0.93; if (Math.abs(warp) < 1e-5) warp = 0;
  draw(0.0012 + warp);
  requestAnimationFrame(tick);
}
function startLoop() { if (!loop && !state.calm) { loop = true; requestAnimationFrame(tick); } }
function kick(delta) { if (!state.calm) warp += Math.sign(delta) * Math.min(0.09, 0.012 + Math.abs(delta) * 0.005); }

/* ---------- speech ---------- */
let audio = null, speakingBtn = null;
function stopAudio() {
  speechSynthesis?.cancel(); audio?.pause(); audio = null;
  if (speakingBtn) { speakingBtn.textContent = speakingBtn.dataset.label; speakingBtn.setAttribute("aria-pressed", "false"); speakingBtn = null; }
}
function listen(btn, e, text) {
  const was = speakingBtn === btn; stopAudio(); if (was) return;
  speakingBtn = btn; btn.dataset.label = btn.textContent; btn.textContent = "■ Stop"; btn.setAttribute("aria-pressed", "true");
  if (e.audio_url) { audio = new Audio(e.audio_url); audio.onended = stopAudio; audio.play().catch(() => speak(btn, text)); }
  else speak(btn, text);
}
function speak(btn, text) {
  if (!("speechSynthesis" in window)) { stopAudio(); return; }
  const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = 0.95; u.onend = stopAudio;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

/* ---------- API ---------- */
async function api(path, opts) {
  const r = await fetch(API + path, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Something went wrong. Please check the form.");
  return data;
}
async function detail(id) { return (state.details[id] ??= await api(`/exhibits/${id}?easy_read=true`)); }

/* ---------- the machine ---------- */
const lever = $("#lever");
function buildTicks() {
  const have = new Set(years());
  $("#ticks").innerHTML = Array.from({ length: MAX - MIN + 1 }, (_, i) => {
    const y = MIN + i, p = i / (MAX - MIN);
    return `<span class="tick${have.has(y) ? " has" : ""}" data-y="${y}" style="left:calc(var(--thumb)/2 + (100% - var(--thumb)) * ${p})"></span>`;
  }).join("");
}
function eraText(y) {
  if (y < NOW) return "The past. What we remember.";
  if (y === NOW) return "Now. Where it all turns.";
  return "A souvenir from the future. I brought this back for you.";
}
function go(y, { force = false } = {}) {
  y = Math.max(MIN, Math.min(MAX, y));
  if (y === state.year && !force) return;
  const delta = y - state.year;
  state.year = y; lever.value = y;
  document.documentElement.style.setProperty("--t", ((y - MIN) / (MAX - MIN)).toFixed(3));
  const big = $("#yearbig"); big.textContent = y; big.classList.remove("pulse"); void big.offsetWidth; big.classList.add("pulse");
  $("#era").textContent = eraText(y);
  document.querySelectorAll(".tick").forEach((t) => t.classList.toggle("here", +t.dataset.y === y));
  if (delta) kick(delta);
  if (state.calm) draw(0);
  renderScene();
}

function memoryCard(e, plainText) {
  const text = plainText ?? e.summary;
  return `<article class="memory" aria-labelledby="m${e.id}">
    <figure class="pic">
      <div class="art" aria-hidden="true">${glyphFor(e.tags)}</div>
      <figcaption><b>Image description:</b> ${esc(e.image_alt)}</figcaption>
    </figure>
    <div class="body">
      <p class="room">${esc(state.rooms[e.room_id] || "")} · ${e.year}${e.year > NOW ? " · from the future" : ""}</p>
      <h3 id="m${e.id}">${esc(e.title)}</h3>
      <p class="text${plainText ? " plain" : ""}">${esc(text)}</p>
      <ul class="tags" aria-label="Topics">${e.tags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
      <div class="actions">
        <button type="button" class="btn ghost listen" data-id="${e.id}" aria-label="Listen to ${esc(e.title)}">🔊 Listen</button>
      </div>
    </div>
  </article>`;
}
function near(y) {
  const ys = years(), prev = ys.filter((v) => v < y).pop(), next = ys.find((v) => v > y);
  return { prev, next };
}
async function renderScene() {
  stopAudio();
  const token = ++state.token, y = state.year;
  const list = state.exhibits.filter((e) => e.year === y);
  const scene = $("#scene");
  let html;
  if (list.length) {
    let plains = list.map(() => null);
    if (state.plain) { try { plains = (await Promise.all(list.map((e) => detail(e.id)))).map((d) => d.easy_read); } catch { /* fall back to normal text */ } }
    if (token !== state.token) return;
    html = list.map((e, i) => memoryCard(e, plains[i])).join("");
  } else {
    const { prev, next } = near(y);
    const btn = (v, label) => (v ? `<button type="button" class="btn ghost jump" data-y="${v}">${label} ${v}</button>` : "");
    html = `<div class="quiet"><h3>Static on the line…</h3>
      <p>Nothing was filed for ${y}. The signal is quiet, but there are memories close by.</p>
      <div class="row">${btn(prev, "◀")}${btn(next, "▶")}</div></div>`;
  }
  scene.className = ""; void scene.offsetWidth; scene.className = "arrive";
  scene.innerHTML = html;
  const titles = list.map((e) => e.title).join(", ");
  speakStatus(list.length ? `Year ${y}. ${list.length} ${list.length > 1 ? "memories" : "memory"}: ${titles}.` : `Year ${y}. No memory filed this year.`);
  lever.setAttribute("aria-valuetext", list.length ? `${y}: ${titles}` : `${y}: no memory`);
}
let statusTimer;
function speakStatus(msg) { clearTimeout(statusTimer); statusTimer = setTimeout(() => ($("#status").textContent = msg), 450); }

/* ---------- tours + booking ---------- */
const needsChecked = () => [...document.querySelectorAll("#tours input[name=need]:checked")].map((i) => i.value);
async function loadTours() {
  const q = needsChecked().map((n) => `need=${n}`).join("&");
  const box = $("#tour-list");
  try {
    const tours = await api("/tours" + (q ? "?" + q : ""));
    box.innerHTML = tours.length ? tours.map((t) => {
      const when = new Date(t.starts_at).toLocaleString(undefined, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
      return `<article class="tour"><h3>${esc(t.title)}</h3>
        <p>${esc(when)} · language: ${esc(t.language.toUpperCase())}</p>
        <ul class="badges" aria-label="Accessibility">${t.accessibility.map((a) => `<li>${esc(NEED_LABEL[a] || a)}</li>`).join("")}</ul>
        <p>${t.seats_left > 0 ? `${t.seats_left} seats left` : "Fully booked"}</p>
        <button type="button" class="btn book" data-id="${t.id}" ${t.seats_left ? "" : "disabled"} aria-label="Book ${esc(t.title)}">Book a seat</button></article>`;
    }).join("") : `<p class="lead">No upcoming tour offers all of that at once. Try removing one need, or ask us.</p>`;
    box._tours = tours;
  } catch (err) { box.innerHTML = `<p class="error">Could not load tours: ${esc(err.message)}</p>`; }
}
const dlg = $("#book");
let bookingTour = null;
function openBooking(t) {
  bookingTour = t;
  $("#book-tour").textContent = `${t.title}`;
  $("#book-needs").innerHTML = Object.entries(NEED_LABEL).map(([k, v]) =>
    `<label><input type="checkbox" name="bneed" value="${k}" ${needsChecked().includes(k) ? "checked" : ""}> ${v}</label>`).join("");
  $("#book-error").textContent = ""; $("#book-form").hidden = false; $("#book-done").hidden = true;
  dlg.showModal();
}
async function submitBooking(ev) {
  ev.preventDefault();
  const f = ev.target;
  try {
    const b = await api(`/tours/${bookingTour.id}/bookings`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: f.name.value.trim(), party_size: +f.party.value, needs: [...f.querySelectorAll("[name=bneed]:checked")].map((i) => i.value) }),
    });
    $("#book-code").textContent = b.code;
    $("#book-summary").textContent = `${b.party_size} seat${b.party_size > 1 ? "s" : ""} for ${b.name} on "${b.tour.title}". Keep this code: it's your ticket.`;
    f.hidden = true; $("#book-done").hidden = false; $("#book-close").focus(); loadTours();
  } catch (err) { $("#book-error").textContent = err.message; }
}

/* ---------- accessibility toolbar ---------- */
function applyPrefs() {
  const root = document.documentElement;
  root.style.fontSize = 16 * state.size + "px";
  root.classList.toggle("hc", state.hc); root.classList.toggle("calm", state.calm);
  $("#t-contrast").setAttribute("aria-pressed", state.hc);
  $("#t-plain").setAttribute("aria-pressed", state.plain);
  $("#t-calm").setAttribute("aria-pressed", state.calm);
  if (state.calm) draw(0); else startLoop();
}
function pref(key, val) { state[key] = val; store.set(key, val); applyPrefs(); }

/* ---------- boot ---------- */
async function boot() {
  applyPrefs(); resize(); addEventListener("resize", resize); startLoop();
  try {
    const [rooms, exhibits] = await Promise.all([api("/rooms"), api("/exhibits")]);
    rooms.forEach((r) => (state.rooms[r.id] = r.name)); state.exhibits = exhibits;
  } catch (err) {
    $("#scene").innerHTML = `<p class="error">The time machine is offline: ${esc(err.message)}. Is the backend running?</p>`;
  }
  buildTicks(); go(NOW, { force: true }); loadTours();
}

lever.addEventListener("input", () => go(+lever.value));
$("#prev").addEventListener("click", () => { const p = near(state.year).prev; if (p) go(p); });
$("#next").addEventListener("click", () => { const n = near(state.year).next; if (n) go(n); });
$("#surprise").addEventListener("click", () => { const ys = years().filter((y) => y !== state.year); if (ys.length) go(ys[Math.floor(Math.random() * ys.length)]); });
$("#scene").addEventListener("click", async (ev) => {
  const j = ev.target.closest(".jump"); if (j) { go(+j.dataset.y); return; }
  const l = ev.target.closest(".listen"); if (!l) return;
  const e = state.exhibits.find((x) => x.id === +l.dataset.id);
  let text = e.summary;
  if (state.plain) { try { text = (await detail(e.id)).easy_read || text; } catch { /* keep summary */ } }
  listen(l, e, `${e.title}. Year ${e.year}. ${text}`);
});
$("#tours").addEventListener("change", (ev) => { if (ev.target.name === "need") loadTours(); });
$("#tour-list").addEventListener("click", (ev) => {
  const b = ev.target.closest(".book"); if (!b) return;
  openBooking($("#tour-list")._tours.find((t) => t.id === +b.dataset.id));
});
$("#book-form").addEventListener("submit", submitBooking);
$("#book-cancel").addEventListener("click", () => dlg.close());
$("#book-close").addEventListener("click", () => dlg.close());
$("#t-smaller").addEventListener("click", () => pref("size", Math.max(0.85, +(state.size - 0.15).toFixed(2))));
$("#t-bigger").addEventListener("click", () => pref("size", Math.min(1.8, +(state.size + 0.15).toFixed(2))));
$("#t-contrast").addEventListener("click", () => pref("hc", !state.hc));
$("#t-calm").addEventListener("click", () => pref("calm", !state.calm));
$("#t-plain").addEventListener("click", () => { pref("plain", !state.plain); renderScene(); });
$("#enter").addEventListener("click", () => {
  $("#intro").hidden = true; $("#app").hidden = false; kick(40); lever.focus({ preventScroll: true }); scrollTo(0, 0);
});
boot();
