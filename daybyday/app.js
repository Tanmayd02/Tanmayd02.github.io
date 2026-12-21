/* DAYBYDAY — local-first lifestyle sanctuary. All data stays on this device (localStorage). */
{
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const pad = n => String(n).padStart(2, "0");
const keyOf = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dateOf = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = dateOf(k); d.setDate(d.getDate() + n); return keyOf(d); };
const today = () => keyOf();
const fmt = n => Math.round(n || 0).toLocaleString("en-IN");
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const pct = v => Math.round(clamp(v) * 100);
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const weekStart = k => { const d = dateOf(k); const off = (d.getDay() + 6) % 7; d.setDate(d.getDate() - off); return keyOf(d); };
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const hm = s => { if (!s) return null; const [h, m] = s.split(":").map(Number); return h * 60 + m; };
const t12 = s => { const m = hm(s); if (m == null) return ""; const h = Math.floor(m / 60), mm = m % 60; return `${(h % 12) || 12}:${pad(mm)} ${h < 12 ? "am" : "pm"}`; };

/* ---------- Icons ---------- */
const P = {
  home:'<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  leaf:'<path d="M5 20c0-9 6-15 15-15 0 9-6 15-14 15"/><path d="M5 20l8-8"/>',
  habits:'<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>',
  star:'<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  insights:'<path d="M4 20V12M10 20V5M16 20v-9M21 20H3"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  drop:'<path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"/>',
  flame:'<path d="M12 3c.5 3.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-3 1.7-4.6 2.5-6.5 1.6 1 2.3 2.7 2.3 2.7S12.5 7 12 3z"/>',
  run:'<circle cx="14" cy="4.5" r="1.6"/><path d="M7 21l3.2-6 3 2.8V21M10.2 15l1.3-5.5 3.5 3h4M11.5 9.5L8 8.7 5.5 11.5"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  trash:'<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8L6 18M18 6l1.8-1.8"/>',
  coin:'<circle cx="12" cy="12" r="9"/><path d="M8.5 8h7M8.5 11h7M10.5 8c3 0 3.5 6-1.5 6l4.5 3.5"/>',
  bell:'<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4"/>',
  lotus:'<path d="M12 20c-4.5 0-8.5-2-9.5-6 3.5-1 6.5.5 9.5 3.5 3-3 6-4.5 9.5-3.5-1 4-5 6-9.5 6z"/><path d="M12 17.5c-2.3-3.5-2.3-8 0-12 2.3 4 2.3 8.5 0 12z"/>',
  shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  bed:'<path d="M3 18V7M3 13h18v5M21 13a3 3 0 0 0-3-3h-7v3"/><circle cx="7" cy="10.5" r="1.6"/>',
  steps:'<path d="M8 3c1.6 0 2.5 2 2.5 4.5S9.5 12 8 12s-2.5-2-2.5-4.5S6.4 3 8 3zM16 9c1.6 0 2.5 2 2.5 4.5S17.5 18 16 18s-2.5-2-2.5-4.5S14.4 9 16 9zM6.5 15h3M14.5 21h3"/>',
  gift:'<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-1-3-5-4-5-1.5S12 7 12 7zm0 0c1-3 5-4 5-1.5S12 7 12 7"/>',
  sprout:'<path d="M12 21v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14c0-4 3-6 7-6 0 4-3 6-7 6z"/>',
  back:'<path d="M15 5l-7 7 7 7"/>',
  lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  wave:'<path d="M3 12c3-3 6 3 9 0s6 3 9 0M3 17c3-3 6 3 9 0s6 3 9 0"/>',
};
const ic = (n, cls = "") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;

/* ---------- Storage ---------- */
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { toast("Couldn't save — device storage is full or blocked."); return false; } },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
const SS = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch {} } };
async function hash(s) {
  try { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("daybyday:" + s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
  catch { let h = 0; for (const c of "daybyday:" + s) h = (h * 31 + c.charCodeAt(0)) | 0; return "w" + h; }
}

let profiles = LS.get("dbd.profiles", []);
let current = null, S = null;
const ui = { tab: "home", sub: { health: "food", habits: "today", rewards: "shop", insights: "today" }, edit: false, foodTab: "frequent", foodQuery: "", meal: "Breakfast" };

function defaults(name) {
  const t = (n, s, dl) => ({ id: uid(), name: n, stars: s, deadline: dl || "" });
  const r = (n, tm) => ({ id: uid(), name: n, time: tm || "" });
  return {
    v: 1, name, created: today(),
    settings: { mode: "auto", currency: "₹", notif: false },
    goals: { water: 2500, kcal: 2000, protein: 70, carbs: 250, fat: 65, fibre: 30, iron: 18, calcium: 1000, steps: 8000, sleep: 8, workout: 20 },
    tasks: [t("Make the bed", 5, "09:00"), t("Wash dishes", 5, "22:00"), t("Clean the room", 10), t("Exercise for 20 minutes", 20), t("Read", 10), t("Complete academic work", 15), t("Take a shower", 5), t("Prepare for tomorrow", 5, "22:30")],
    routines: {
      morning: [r("Wake up", "07:00"), r("Drink a glass of water", "07:05"), r("Make the bed", "07:10"), r("Freshen up", "07:15"), r("Exercise or stretch", "07:30"), r("Have breakfast", "08:15"), r("Review daily priorities", "08:45")],
      night: [r("Wash dishes", "21:30"), r("Clean surroundings", "21:45"), r("Prepare clothes for tomorrow", "22:00"), r("Complete skincare", "22:15"), r("Stop unnecessary scrolling", "22:30"), r("Review the day", "22:40"), r("Sleep on time", "23:00")],
    },
    routineRemind: { morning: false, night: false },
    rewards: [{ id: uid(), name: "A sweet treat", cost: 30 }, { id: uid(), name: "Favourite coffee", cost: 50 }, { id: uid(), name: "Watch an episode", cost: 60 }, { id: uid(), name: "Movie night", cost: 150 }, { id: uid(), name: "Buy something special", cost: 400 }],
    redemptions: [],
    badHabits: [
      { id: uid(), name: "Social media scrolling", unit: "min", limit: 60, step: 15, since: today() },
      { id: uid(), name: "Food deliveries", unit: "orders", limit: 0, step: 1, since: today() },
      { id: uid(), name: "Late-night snacking", unit: "times", limit: 0, step: 1, since: today() },
      { id: uid(), name: "Screen time (leisure)", unit: "min", limit: 180, step: 30, since: today() },
    ],
    customFoods: [], savedMeals: [],
    budgets: { "Food delivery": 2000, Restaurants: 2000, Coffee: 800, Snacks: 600, Groceries: 6000, Shopping: 3000, Entertainment: 1500, Other: 2000 },
    reminders: { water: { on: false, every: 60, from: "08:00", to: "21:00" }, move: { on: false, idle: 60, max: 4, quietFrom: "22:00", quietTo: "08:00" } },
    tokens: 1, protected: {}, tokenAwards: {}, plans: {}, achievements: {},
    days: {},
    meta: { lastWaterNudge: 0, lastMoveNudge: 0, moveCount: {}, routineNudged: {}, restUntil: 0 },
  };
}
const save = () => { if (S && current) LS.set("dbd.data." + current.id, S); };
const day = (k = today()) => {
  S.days[k] ||= { water: [], food: [], workouts: [], sleep: null, steps: null, tasks: {}, routine: { morning: {}, night: {} }, bonus: {}, habits: {}, spend: [] };
  return S.days[k];
};
const peek = k => S.days[k];

/* ---------- Calculations ---------- */
const sum = (a, f) => a.reduce((t, x) => t + (f ? f(x) : x), 0);
const waterOf = k => sum(peek(k)?.water || [], w => w.ml);
const nutOf = k => { const f = peek(k)?.food || []; const o = { k: 0, p: 0, c: 0, f: 0, fb: 0, fe: 0, ca: 0 }; for (const x of f) for (const q in o) o[q] += (x[q] || 0) * x.qty; return o; };
const workoutOf = k => sum(peek(k)?.workouts || [], w => w.min);
function bodyParts(k) {
  const g = S.goals, d = peek(k), n = nutOf(k);
  const r = n.k / g.kcal;
  const kcal = n.k === 0 ? 0 : r <= 1.1 ? clamp(r / 0.85) : clamp(1 - (r - 1.1) * 2.5);
  return {
    water: clamp(waterOf(k) / g.water), kcal, protein: clamp(n.p / g.protein),
    workout: clamp(workoutOf(k) / g.workout),
    sleep: d?.sleep == null ? 0 : clamp(d.sleep / g.sleep), steps: d?.steps == null ? 0 : clamp(d.steps / g.steps),
  };
}
const W = { water: .2, kcal: .2, protein: .15, workout: .2, sleep: .15, steps: .1 };
const bodyScore = k => { const b = bodyParts(k); return Math.round(100 * sum(Object.keys(W), q => b[q] * W[q])); };
function discScore(k) {
  const d = peek(k); if (!d) return 0;
  const tDone = S.tasks.filter(t => d.tasks[t.id] != null).length;
  const rTot = S.routines.morning.length + S.routines.night.length;
  const rDone = S.routines.morning.filter(r => d.routine.morning[r.id]).length + S.routines.night.filter(r => d.routine.night[r.id]).length;
  const t = S.tasks.length ? tDone / S.tasks.length : 0, r = rTot ? rDone / rTot : 0;
  return Math.round(100 * (t * .7 + r * .3));
}
const progress = k => Math.round((bodyScore(k) + discScore(k)) / 2);
const qualifies = k => progress(k) >= 50;
function consistency(k = today()) {
  let n = 0, ok = 0;
  for (let i = 0; i < 7; i++) { const d = addDays(k, -i); if (d < S.created) break; if (d === k && !qualifies(d)) continue; n++; if (qualifies(d) || S.protected[d]) ok++; }
  return n ? Math.round(100 * ok / n) : 0;
}
function streak() {
  let s = 0, k = today();
  if (!qualifies(k)) k = addDays(k, -1);
  while (k >= S.created) { if (qualifies(k)) s++; else if (!S.protected[k]) break; k = addDays(k, -1); }
  return s;
}
function bestStreak() {
  let best = 0, run = 0;
  for (let k = S.created; k <= today(); k = addDays(k, 1)) { if (qualifies(k)) { run++; best = Math.max(best, run); } else if (!S.protected[k]) run = 0; }
  return best;
}
function weekStreak() {
  let w = weekStart(today()), s = 0, first = true;
  while (w >= weekStart(S.created)) {
    let c = 0; for (let i = 0; i < 7; i++) { const d = addDays(w, i); if (d <= today() && (qualifies(d) || S.protected[d])) c++; }
    if (c >= 4) s++; else if (!first) break;
    first = false; w = addDays(w, -7);
  }
  return s;
}
function runStreak(test) { let s = 0, k = today(); if (!test(k)) k = addDays(k, -1); while (k >= S.created && test(k)) { s++; k = addDays(k, -1); } return s; }
const workoutStreak = () => runStreak(k => workoutOf(k) >= S.goals.workout);
const waterStreak = () => runStreak(k => waterOf(k) >= S.goals.water);
const habitVal = (h, k) => peek(k)?.habits?.[h.id] || 0;
const habitStreak = h => { let s = 0, k = today(); while (k >= (h.since || S.created) && habitVal(h, k) <= h.limit) { s++; k = addDays(k, -1); } return s; };
const starsEarnedOn = k => { const d = peek(k); return d ? sum(Object.values(d.tasks)) + sum(Object.values(d.bonus || {})) : 0; };
const starsEarned = () => sum(Object.keys(S.days), starsEarnedOn);
const starsRedeemed = () => sum(S.redemptions, r => r.cost);
const starsAvail = () => starsEarned() - starsRedeemed();
const spendIn = (from, to) => { const out = []; for (let k = from; k <= to; k = addDays(k, 1)) for (const e of peek(k)?.spend || []) out.push({ ...e, k }); return out; };
const money = n => `${S.settings.currency}${fmt(n)}`;

function streakHousekeeping() {
  const y = addDays(today(), -1), yy = addDays(y, -1);
  if (y > S.created && !S.protected[y] && !qualifies(y) && yy >= S.created && (qualifies(yy)) && S.tokens > 0) {
    S.protected[y] = true; S.tokens--; save();
    setTimeout(() => toast("A streak token kept yesterday safe. Your progress is intact."), 900);
  }
  const s = streak(), t = today();
  if (s > 0 && s % 7 === 0 && qualifies(t) && !S.tokenAwards[t] && S.tokens < 3) { S.tokenAwards[t] = true; S.tokens++; save(); toast("Seven steady days — you earned a streak token."); }
}

const ACH = [
  ["first-task", "First step", "Complete your first non-negotiable", () => Object.values(S.days).some(d => Object.keys(d.tasks).length)],
  ["stars-100", "Hundred stars", "Earn 100 stars", () => starsEarned() >= 100],
  ["stars-500", "Golden garden", "Earn 500 stars", () => starsEarned() >= 500],
  ["stars-2000", "Villa on the lake", "Earn 2,000 stars", () => starsEarned() >= 2000],
  ["streak-7", "A steady week", "Reach a 7-day streak", () => bestStreak() >= 7],
  ["streak-30", "A month of calm", "Reach a 30-day streak", () => bestStreak() >= 30],
  ["hydrate-7", "Like the lake", "Hit your water goal 7 days", () => Object.keys(S.days).filter(k => waterOf(k) >= S.goals.water).length >= 7],
  ["move-10", "Ten journeys", "Log 10 workouts", () => sum(Object.values(S.days), d => d.workouts.length) >= 10],
  ["reward-1", "Well deserved", "Redeem your first reward", () => S.redemptions.length > 0],
  ["sunday-1", "Sunday ritual", "Complete a Sunday Reset", () => Object.values(S.plans).some(p => p.done)],
  ["routine-1", "Morning light", "Finish a full morning routine", () => Object.values(S.days).some(d => d.bonus?.morning)],
  ["sleep-7", "Rested", "Meet your sleep goal 7 nights", () => Object.values(S.days).filter(d => d.sleep >= S.goals.sleep).length >= 7],
];

/* ---------- Theme ---------- */
function tod() { const h = new Date().getHours(); return h >= 5 && h < 12 ? "morning" : h >= 12 && h < 17 ? "afternoon" : "evening"; }
function applyTheme() {
  const r = document.documentElement; r.dataset.tod = tod();
  const m = S?.settings?.mode || "auto";
  if (m === "auto") delete r.dataset.mode; else r.dataset.mode = m;
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = getComputedStyle(r).getPropertyValue("--bg").trim() || "#F5F1E8";
}
const QUOTES = ["Live better. One small habit at a time.", "Still water, clear mind.", "Tend the garden you are growing.", "Slow mornings make steady days.", "Small things, done with care.", "Begin again, gently.", "The lake does not hurry, yet it is full.", "Do what you can, with what you have, today."];
const greeting = () => { const h = new Date().getHours(); return h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };
const scene = () => {
  const night = document.documentElement.dataset.tod === "evening";
  return `<svg class="scene" viewBox="0 0 400 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <circle cx="318" cy="64" r="${night ? 18 : 30}" style="fill:var(--gold);opacity:${night ? .75 : .45}"/>
  ${night ? '<circle cx="326" cy="58" r="16" style="fill:var(--sky1)"/>' : ""}
  <path d="M0 170 L60 120 L105 150 L160 92 L215 140 L262 108 L320 150 L370 118 L400 135 V200 H0Z" style="fill:var(--hill);opacity:.35"/>
  <path d="M0 190 Q70 150 140 178 T280 170 T400 176 V210 H0Z" style="fill:var(--hill);opacity:.65"/>
  <rect x="0" y="196" width="400" height="64" style="fill:var(--lakec);opacity:.55"/>
  <path d="M40 214h60M150 226h90M270 216h70M90 240h50M300 236h60" style="stroke:var(--sky2);stroke-width:2;stroke-linecap:round;opacity:.7"/>
  <g style="fill:var(--hill2)"><ellipse cx="352" cy="166" rx="7" ry="34"/><ellipse cx="368" cy="174" rx="6" ry="26"/><ellipse cx="338" cy="178" rx="5" ry="20"/><rect x="290" y="170" width="34" height="24" rx="2" style="fill:var(--sky2);opacity:.85"/><path d="M286 172 L307 158 L328 172Z" style="fill:var(--accent);opacity:.7"/></g>
  <g style="stroke:var(--hill2);fill:none;stroke-width:1.4;opacity:.55"><path d="M-6 30 Q40 40 70 76"/></g>
  <g style="fill:var(--hill2);opacity:.45"><ellipse cx="22" cy="38" rx="9" ry="3.5" transform="rotate(30 22 38)"/><ellipse cx="38" cy="50" rx="9" ry="3.5" transform="rotate(-20 38 50)"/><ellipse cx="50" cy="58" rx="9" ry="3.5" transform="rotate(40 50 58)"/><ellipse cx="62" cy="70" rx="8" ry="3" transform="rotate(-10 62 70)"/></g>
</svg>`;
};
const ring = (v, size = 132, label = "of today") => {
  const r = 52, c = 2 * Math.PI * r;
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--line)" stroke-width="7"/><circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--primary)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - clamp(v / 100))}"/></svg><div class="val"><div><b>${v}%</b><span>${label}</span></div></div></div>`;
};
const bars = (vals, labels, max, hi = -1, fmtv) => {
  const m = max || Math.max(1, ...vals);
  return `<div class="chart">${vals.map((v, i) => `<div class="c" title="${esc(labels[i])}: ${fmtv ? fmtv(v) : fmt(v)}"><i class="${i === hi ? "hi" : ""}" style="height:${Math.max(2, 100 * clamp(v / m))}%"></i><span>${esc(labels[i])}</span></div>`).join("")}</div>`;
};
const lastN = (n, end = today()) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
const pbar = (v, cls = "") => `<div class="bar ${cls}"><i style="width:${pct(v)}%"></i></div>`;
const toggle = (id, on, act) => `<label class="toggle"><input type="checkbox" id="${id}" ${on ? "checked" : ""} data-change="${act}"><i></i></label>`;

/* ---------- Toast & sheet ---------- */
let tt;
function toast(m) { const t = $("#toast"); if (!t) return; t.textContent = m; t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 3200); }
function sheet(html) { $("#sheet").innerHTML = `<div class="grab"></div>${html}`; $("#sheet").classList.add("show"); $("#scrim").classList.add("show"); $("#sheet").scrollTop = 0; const f = $("#sheet [autofocus]"); if (f && matchMedia("(pointer:fine)").matches) f.focus(); }
function closeSheet() { $("#sheet").classList.remove("show"); $("#scrim").classList.remove("show"); }

/* ---------- Notifications ---------- */
async function notify(title, body) {
  if (document.visibilityState === "visible") toast(body);
  if (!S.settings.notif || !("Notification" in window) || Notification.permission !== "granted") return;
  try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) reg.showNotification(title, { body, icon: "icon.svg", badge: "icon.svg", tag: title }); else new Notification(title, { body, icon: "icon.svg" }); } catch {}
}
let lastActive = Date.now();
["pointerdown", "keydown", "scroll", "touchstart"].forEach(e => addEventListener(e, () => { lastActive = Date.now(); }, { passive: true, capture: true }));
const inWindow = (from, to, m = nowMin()) => { const a = hm(from), b = hm(to); return a <= b ? m >= a && m < b : m >= a || m < b; };
function tick() {
  if (!S) return;
  applyTheme();
  const now = Date.now(), R = S.reminders, M = S.meta, t = today();
  if (R.water.on && inWindow(R.water.from, R.water.to)) {
    const lastLog = Math.max(0, ...(peek(t)?.water || []).map(w => w.t));
    const gap = R.water.every * 60000;
    if (now - M.lastWaterNudge >= gap && now - lastLog >= gap && waterOf(t) < S.goals.water) { M.lastWaterNudge = now; save(); notify("Time for water", `A glass of water now? You're at ${fmt(waterOf(t))} of ${fmt(S.goals.water)} ml.`); }
  }
  if (R.move.on && !inWindow(R.move.quietFrom, R.move.quietTo)) {
    const idle = R.move.idle * 60000, cnt = M.moveCount[t] || 0;
    const due = (M.restUntil && now >= M.restUntil) || (document.visibilityState === "visible" && now - lastActive >= idle);
    if (due && cnt < R.move.max && now - M.lastMoveNudge >= idle) {
      M.lastMoveNudge = now; M.moveCount = { [t]: cnt + 1 }; M.restUntil = 0; save();
      notify("A gentle nudge", "You've been resting for a while. Take five minutes to move around.");
    }
  }
  for (const w of ["morning", "night"]) if (S.routineRemind[w]) for (const r of S.routines[w]) {
    const key = t + r.id; if (r.time && !M.routineNudged[key] && nowMin() >= hm(r.time) && nowMin() - hm(r.time) < 10 && !peek(t)?.routine?.[w]?.[r.id]) {
      M.routineNudged = { ...Object.fromEntries(Object.entries(M.routineNudged).filter(([k]) => k.startsWith(t))), [key]: 1 }; save();
      notify(w === "morning" ? "Morning routine" : "Night routine", `${r.name} — whenever you're ready.`);
    }
  }
}

/* ---------- Views: Home ---------- */
function vHome() {
  const t = today(), d = day(t), g = S.goals, prog = progress(t), n = nutOf(t), w = waterOf(t), wo = workoutOf(t);
  const isSun = new Date().getDay() === 0, ws = weekStart(t);
  const routineKey = nowMin() < 14 * 60 ? "morning" : "night", rl = S.routines[routineKey], rDone = rl.filter(r => d.routine[routineKey][r.id]).length;
  const afford = S.rewards.filter(r => r.cost <= starsAvail());
  const nd = new Date();
  return `
  <section class="hero fadein">${scene()}<div class="inner"><div><div class="date">${["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][nd.getDay()]}, ${nd.getDate()} ${MON[nd.getMonth()]}</div><h1>${greeting()},<br>${esc(S.name)}</h1><div class="quote">${esc(QUOTES[(nd.getDate() + nd.getMonth()) % QUOTES.length])}</div></div>${ring(prog)}</div></section>
  ${isSun ? `<div class="banner" data-act="go" data-tab="insights" data-sub="reset">${ic("lotus")}<div><b class="serif" style="font-size:20px">Your Sunday Reset is ready</b><div class="small muted">Look back gently, then set three intentions for the week ahead.</div></div></div>` : ""}
  <div class="grid3" style="margin-bottom:14px">
    ${[["Body", bodyScore(t), "health"], ["Discipline", discScore(t), "habits"], ["Consistency", consistency(t), "insights"]].map(([l, v, tab]) => `<button class="score" data-act="go" data-tab="${tab}"><b>${v}</b><span>${l}</span><i><em style="width:${v}%"></em></i></button>`).join("")}
  </div>
  <div class="card"><div class="cardhead"><h3>Today at a glance</h3></div><div class="grid2">
    <div class="stat" data-act="go" data-tab="health" data-sub="water"><div class="mini-water"><i style="height:${pct(w / g.water)}%"></i></div><div><b>${fmt(w)} ml</b><span>of ${fmt(g.water)} ml</span></div></div>
    <div class="stat" data-act="go" data-tab="health" data-sub="food"><div class="ic">${ic("flame")}</div><div><b>${fmt(n.k)}</b><span>of ${fmt(g.kcal)} kcal</span></div></div>
    <div class="stat" data-act="go" data-tab="health" data-sub="move"><div class="ic">${ic("run")}</div><div><b>${wo} min</b><span>${wo >= g.workout ? "target met" : `of ${g.workout} min`}</span></div></div>
    <div class="stat" data-act="go" data-tab="rewards"><div class="ic" style="color:var(--gold)">${ic("star")}</div><div><b>${fmt(starsAvail())}</b><span>${starsEarnedOn(t)} earned today</span></div></div>
  </div>
  <div class="row" style="margin-top:12px;gap:8px">${[250, 500].map(ml => `<button class="btn ghost" style="flex:1" data-act="water" data-ml="${ml}">${ic("drop")} +${ml} ml</button>`).join("")}<button class="btn ghost" style="flex:1" data-act="go" data-tab="health" data-sub="food">${ic("plus")} Food</button></div></div>
  <div class="card"><div class="cardhead"><h3>Non-negotiables</h3><a data-act="go" data-tab="habits" data-sub="today">All ${S.tasks.length}</a></div>${taskList(t, 5)}</div>
  <div class="card"><div class="cardhead"><h3>${routineKey === "morning" ? "Morning" : "Night"} routine</h3><a data-act="go" data-tab="habits" data-sub="routines">Open</a></div>
    <div class="row between small muted"><span>${rDone} of ${rl.length} steps</span><span>${rDone === rl.length && rl.length ? "Complete · +5 ★" : "Finish all for +5 ★"}</span></div><div style="margin-top:8px">${pbar(rl.length ? rDone / rl.length : 0)}</div>
    ${(() => { const nx = rl.find(r => !d.routine[routineKey][r.id]); return nx ? `<div class="item" data-act="routine" data-w="${routineKey}" data-id="${nx.id}" style="cursor:pointer"><div class="check">${ic("check")}</div><div class="grow"><div class="t">Next: ${esc(nx.name)}</div>${nx.time ? `<div class="s">${t12(nx.time)}</div>` : ""}</div></div>` : ""; })()}
  </div>
  <div class="card"><div class="cardhead"><h3>Rewards within reach</h3><a data-act="go" data-tab="rewards">Shop</a></div>
    ${afford.length ? `<div class="chips">${afford.map(r => `<span class="chip">${ic("gift")} ${esc(r.name)} · ${r.cost}★</span>`).join("")}</div>` : `<div class="small muted">${(() => { const nx = [...S.rewards].sort((a, b) => a.cost - b.cost)[0]; return nx ? `${nx.cost - starsAvail()} more stars until “${esc(nx.name)}”.` : "Add a reward to work toward."; })()}</div>`}
  </div>
  <div class="row small muted" style="justify-content:center;gap:16px;padding:6px 0 10px"><span>${ic("sprout", "leaf").replace('class="leaf"', 'class="leaf" style="width:16px;height:16px;vertical-align:-3px"')} ${streak()}-day streak</span><span>${ic("shield").replace("<svg", '<svg style="width:16px;height:16px;vertical-align:-3px"')} ${S.tokens} token${S.tokens === 1 ? "" : "s"}</span></div>`;
}
function taskList(k, limit) {
  const d = day(k), list = limit ? [...S.tasks].sort((a, b) => (d.tasks[a.id] != null) - (d.tasks[b.id] != null)).slice(0, limit) : S.tasks;
  if (!list.length) return `<div class="empty">No non-negotiables yet. Add the few things that make a day feel whole.</div>`;
  return `<div class="list">${list.map(tk => {
    const done = d.tasks[tk.id] != null, late = tk.deadline && !done && nowMin() > hm(tk.deadline) && k === today();
    return `<div class="item ${done ? "done" : ""}"><button class="check" data-act="task" data-id="${tk.id}" aria-label="Mark ${esc(tk.name)}">${ic("check")}</button><div class="grow" data-act="task" data-id="${tk.id}" style="cursor:pointer"><div class="t">${esc(tk.name)}</div>${tk.deadline ? `<div class="s">${late ? "Still worth doing — " : "By "}${t12(tk.deadline)}</div>` : ""}</div><span class="star">${done ? d.tasks[tk.id] : tk.stars} ★</span>${ui.edit && !limit ? `<button class="del" data-act="editTask" data-id="${tk.id}" aria-label="Edit">${ic("edit")}</button>` : ""}</div>`;
  }).join("")}</div>`;
}

/* ---------- Views: Health ---------- */
function seg(tab, opts) { return `<div class="seg" role="tablist">${opts.map(([k, l]) => `<button class="${ui.sub[tab] === k ? "on" : ""}" data-act="sub" data-tab="${tab}" data-sub="${k}">${l}</button>`).join("")}</div>`; }
function vHealth() {
  const t = today(), b = bodyParts(t), bs = bodyScore(t);
  const head = `<div class="card fadein"><div class="row between"><div><div class="small muted">Body Score</div><div class="big">${bs}</div></div><button class="btn soft" data-act="goals">Goals</button></div>
  <div style="margin-top:10px">${[["Water", b.water], ["Calories", b.kcal], ["Protein", b.protein], ["Movement", b.workout], ["Sleep", b.sleep], ["Steps", b.steps]].map(([l, v]) => `<div class="hbar"><span class="muted">${l}</span>${pbar(v)}<span class="small">${pct(v)}%</span></div>`).join("")}</div></div>`;
  const s = ui.sub.health;
  return `<h1 style="margin:8px 0 12px">Health</h1>${seg("health", [["food", "Food"], ["water", "Water"], ["move", "Workouts"], ["rest", "Sleep & steps"]])}${s === "food" ? head + vFood() : s === "water" ? vWater() : s === "move" ? vMove() : head + vRest()}`;
}
const MEALS = ["Breakfast", "Lunch", "Dinner", "Snacks"];
function vFood() {
  const t = today(), d = day(t), n = nutOf(t), g = S.goals;
  const low = n.k > 0 && n.k < g.kcal * .6 && nowMin() > 19 * 60;
  return `<div class="card"><div class="cardhead"><h3>Nourishment</h3><span class="small muted">${fmt(n.k)} / ${fmt(g.kcal)} kcal</span></div>
    ${pbar(n.k / g.kcal, "terra")}
    <div class="grid3" style="margin-top:14px">${[["Protein", n.p, g.protein], ["Carbs", n.c, g.carbs], ["Fat", n.f, g.fat]].map(([l, v, gg]) => `<div><div class="small muted">${l}</div><b>${fmt(v)}g</b><span class="tiny muted"> / ${gg}</span>${pbar(v / gg)}</div>`).join("")}</div>
    <div class="sep"></div><div class="small muted" style="margin-bottom:6px">Micronutrients (estimated)</div>
    <div class="grid3">${[["Fibre", n.fb, g.fibre, "g"], ["Iron", n.fe, g.iron, "mg"], ["Calcium", n.ca, g.calcium, "mg"]].map(([l, v, gg, u]) => `<div><div class="small muted">${l}</div><b>${v < 10 ? v.toFixed(1) : fmt(v)}${u}</b>${pbar(v / gg)}</div>`).join("")}</div>
    ${low ? `<div class="note">You've had a lighter day. Make sure you eat enough to feel well — your body is doing a lot for you.</div>` : ""}
  </div>
  ${MEALS.map(m => { const items = d.food.filter(f => f.meal === m); return `<div class="card"><div class="cardhead"><h3>${m}</h3><span class="small muted">${fmt(sum(items, x => x.k * x.qty))} kcal</span></div>
    ${items.length ? `<div class="list">${items.map(f => `<div class="item"><div class="grow"><div class="t">${esc(f.n)}</div><div class="s">${f.qty} × ${esc(f.s)} · ${fmt(f.k * f.qty)} kcal · ${fmt(f.p * f.qty)}g protein</div></div><button class="del" data-act="delFood" data-id="${f.id}" aria-label="Remove">${ic("trash")}</button></div>`).join("")}</div>` : ""}
    <div class="row" style="gap:8px;margin-top:8px"><button class="btn ghost" style="flex:1" data-act="addFood" data-meal="${m}">${ic("plus")} Add</button>${items.length ? `<button class="btn soft" data-act="saveMeal" data-meal="${m}">Save meal</button>` : ""}</div></div>`; }).join("")}
  ${vUsual()}`;
}
function foodFreq(days = 30) {
  const map = {};
  for (const k of lastN(days)) for (const f of peek(k)?.food || []) { const m = map[f.n] ||= { f, count: 0, kcal: 0 }; m.count++; m.kcal += f.k * f.qty; }
  return Object.values(map).sort((a, b) => b.count - a.count);
}
function vUsual() {
  const fq = foodFreq(30), dense = fq.filter(x => x.f.d || x.f.k >= 350).slice(0, 5);
  const wk = lastN(7), kc = wk.map(k => nutOf(k).k);
  const byMeal = MEALS.map(m => sum(wk, k => sum((peek(k)?.food || []).filter(f => f.meal === m), f => f.k * f.qty)) / 7);
  return `<div class="card"><div class="cardhead"><h3>My Usual Foods</h3><span class="tag">last 30 days</span></div>
    ${fq.length ? `<div class="list">${fq.slice(0, 6).map(x => `<div class="item"><div class="grow"><div class="t">${esc(x.f.n)}</div><div class="s">${x.count}× · about ${fmt(x.kcal / x.count)} kcal each</div></div>${x.f.d || x.f.k >= 350 ? '<span class="tag t">calorie-dense</span>' : ""}</div>`).join("")}</div>` : `<div class="empty">Log a few meals and your usual foods will appear here.</div>`}
    ${dense.length ? `<div class="sep"></div><div class="small muted" style="margin-bottom:6px">Gentle swaps for your calorie-dense favourites</div>${dense.map(x => { const alt = FOODS.find(f => f.n === x.f.alt); return `<div class="small" style="margin:6px 0">${esc(x.f.n)} ${alt ? `→ <b>${esc(alt.n)}</b> <span class="muted">(saves ~${fmt(x.f.k - alt.k)} kcal)</span>` : `<span class="muted">— try a smaller portion or have it less often</span>`}</div>`; }).join("")}` : ""}
  </div>
  <div class="card"><div class="cardhead"><h3>This week's eating pattern</h3><span class="small muted">avg ${fmt(sum(kc) / Math.max(1, kc.filter(Boolean).length))} kcal</span></div>
    ${bars(kc, wk.map(k => DOW[dateOf(k).getDay()][0]), Math.max(S.goals.kcal * 1.2, ...kc), 6)}
    <div class="sep"></div>${MEALS.map((m, i) => `<div class="hbar"><span class="muted">${m}</span>${pbar(byMeal[i] / Math.max(1, ...byMeal))}<span class="small">${fmt(byMeal[i])}</span></div>`).join("")}
  </div>`;
}
function foodSheet(meal) {
  ui.meal = meal; ui.foodQuery = "";
  sheet(`<h2>Add to ${esc(meal)}</h2><input id="foodq" placeholder="Search poha, biryani, chai…" autocomplete="off" autofocus data-input="foodq">
  <div class="seg" style="margin-top:10px">${[["frequent", "Frequent"], ["all", "All foods"], ["saved", "Saved meals"], ["custom", "Custom"]].map(([k, l]) => `<button class="${ui.foodTab === k ? "on" : ""}" data-act="foodTab" data-k="${k}">${l}</button>`).join("")}</div>
  <div id="foodres" class="foodres"></div>`);
  renderFoodRes();
}
function allFoods() { return [...S.customFoods, ...FOODS]; }
function renderFoodRes() {
  const box = $("#foodres"); if (!box) return;
  const q = ui.foodQuery.trim().toLowerCase();
  let html = "";
  if (ui.foodTab === "saved" && !q) {
    html = S.savedMeals.length ? `<div class="list">${S.savedMeals.map(m => `<div class="item"><div class="grow" data-act="addSaved" data-id="${m.id}" style="cursor:pointer"><div class="t">${esc(m.name)}</div><div class="s">${m.items.length} items · ${fmt(sum(m.items, x => x.k * x.qty))} kcal</div></div><button class="btn ghost" data-act="addSaved" data-id="${m.id}">Add</button><button class="del" data-act="delSaved" data-id="${m.id}" aria-label="Delete">${ic("trash")}</button></div>`).join("")}</div>` : `<div class="empty">Log a meal, then tap “Save meal” to reuse it in one tap.</div>`;
  } else if (ui.foodTab === "custom" && !q) {
    html = `<form data-form="customFood"><div class="grid2"><div style="grid-column:1/-1"><label for="cf-n">Food name</label><input id="cf-n" required maxlength="60"></div><div><label for="cf-s">Serving</label><input id="cf-s" placeholder="1 bowl"></div><div><label for="cf-k">Calories</label><input id="cf-k" type="number" inputmode="decimal" min="0" required></div><div><label for="cf-p">Protein g</label><input id="cf-p" type="number" inputmode="decimal" min="0" step="0.1"></div><div><label for="cf-c">Carbs g</label><input id="cf-c" type="number" inputmode="decimal" min="0" step="0.1"></div><div><label for="cf-f">Fat g</label><input id="cf-f" type="number" inputmode="decimal" min="0" step="0.1"></div><div><label for="cf-fb">Fibre g</label><input id="cf-fb" type="number" inputmode="decimal" min="0" step="0.1"></div></div><button class="btn block" style="margin-top:14px">Save & add</button></form>
    ${S.customFoods.length ? `<div class="sep"></div><div class="list">${S.customFoods.map(f => foodRow(f)).join("")}</div>` : ""}`;
  } else {
    let list = allFoods();
    if (q) list = list.filter(f => f.n.toLowerCase().includes(q) || (f.g || "").toLowerCase().includes(q));
    else if (ui.foodTab === "frequent") { const fq = foodFreq(60).map(x => allFoods().find(f => f.n === x.f.n) || x.f); list = fq.length ? fq.slice(0, 20) : FOODS.filter(f => ["Poha", "Phulka roti", "Dal tadka", "Steamed rice", "Masala chai (with sugar)", "Idli", "Curd / dahi", "Banana", "Boiled eggs", "Chicken curry"].includes(f.n)); }
    html = list.length ? `<div class="list">${list.slice(0, 60).map(f => foodRow(f)).join("")}</div>` : `<div class="empty">No match. Add it under “Custom”.</div>`;
  }
  box.innerHTML = html;
}
const foodRow = f => `<div class="item" data-act="pickFood" data-n="${esc(f.n)}" style="cursor:pointer"><div class="grow"><div class="t">${esc(f.n)}</div><div class="s">${esc(f.s)} · ${fmt(f.k)} kcal · P ${f.p}g</div></div>${f.d ? '<span class="tag t">dense</span>' : ""}<span class="iconbtn" style="width:36px;height:36px">${ic("plus")}</span></div>`;
function qtySheet(f) {
  ui.pick = f; ui.qty = 1;
  const alt = f.alt && FOODS.find(x => x.n === f.alt);
  sheet(`<h2>${esc(f.n)}</h2><div class="muted small">${esc(f.s)} · per serving: ${fmt(f.k)} kcal · P ${f.p}g · C ${f.c}g · F ${f.f}g</div>
  <div class="row between" style="margin:18px 0"><span>Servings</span><div class="qty"><button data-act="qty" data-d="-0.5" aria-label="Less">−</button><b id="qtyv">1</b><button data-act="qty" data-d="0.5" aria-label="More">+</button></div></div>
  <div class="row between"><span class="muted">Total</span><b id="qtyk">${fmt(f.k)} kcal</b></div>
  ${alt ? `<div class="note">A lighter idea: <b>${esc(alt.n)}</b> (${esc(alt.s)}, ~${fmt(alt.k)} kcal). <a class="link" data-act="pickFood" data-n="${esc(alt.n)}">Choose this instead</a></div>` : ""}
  <div class="row" style="gap:8px;margin-top:16px"><button class="btn ghost" data-act="addFood" data-meal="${esc(ui.meal)}">Back</button><button class="btn" style="flex:1" data-act="confirmFood">Add to ${esc(ui.meal)}</button></div>`);
}
function vWater() {
  const t = today(), w = waterOf(t), g = S.goals.water, d = day(t), R = S.reminders.water, wk = lastN(7);
  const waveSvg = cls => `<svg class="${cls}" viewBox="0 0 200 16" preserveAspectRatio="none"><path d="M0 8 Q12.5 0 25 8 T50 8 T75 8 T100 8 T125 8 T150 8 T175 8 T200 8 V16 H0Z" style="fill:var(--water);opacity:.85"/></svg>`;
  return `<div class="card fadein" style="text-align:center"><div class="wglass"><div class="fill" style="height:${Math.max(4, pct(w / g))}%">${waveSvg("")}${waveSvg("b")}<div class="body"></div></div><div class="lbl"><div><b>${fmt(w)}</b><span class="small muted">of ${fmt(g)} ml</span></div></div></div>
    <div class="small muted">${w >= g ? "Goal reached — beautifully done." : `${fmt(g - w)} ml to go · about ${Math.ceil((g - w) / 250)} glasses`}</div>
    <div class="grid3" style="margin-top:14px">${[150, 250, 500].map(ml => `<button class="btn ghost" data-act="water" data-ml="${ml}">+${ml}</button>`).join("")}</div>
    <form data-form="water" class="row" style="gap:8px;margin-top:10px"><input id="wcustom" type="number" inputmode="numeric" min="10" max="3000" placeholder="Custom ml"><button class="btn">Add</button></form></div>
  <div class="card"><div class="cardhead"><h3>Today's sips</h3></div>${d.water.length ? `<div class="list">${[...d.water].reverse().map(x => `<div class="item"><div class="ic" style="color:var(--water)">${ic("drop")}</div><div class="grow"><div class="t">${x.ml} ml</div><div class="s">${new Date(x.t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</div></div><button class="del" data-act="delWater" data-t="${x.t}" aria-label="Remove">${ic("trash")}</button></div>`).join("")}</div>` : `<div class="empty">Your first glass is waiting.</div>`}</div>
  <div class="card"><div class="cardhead"><h3>This week</h3><span class="small muted">${waterStreak()}-day streak</span></div>${bars(wk.map(waterOf), wk.map(k => DOW[dateOf(k).getDay()][0]), Math.max(g, ...wk.map(waterOf)), 6, v => fmt(v) + " ml")}
    <div class="small muted" style="margin-top:8px">Average ${fmt(sum(wk, waterOf) / 7)} ml · goal met ${wk.filter(k => waterOf(k) >= g).length} of 7 days</div></div>
  <div class="card"><div class="cardhead"><h3>Hydration reminders</h3>${toggle("rw-on", R.on, "waterOn")}</div>
    <div class="grid3"><div><label for="rw-every">Every</label><select id="rw-every" data-change="waterRem">${[30, 45, 60, 90, 120].map(m => `<option value="${m}" ${R.every == m ? "selected" : ""}>${m} min</option>`).join("")}</select></div><div><label for="rw-from">From</label><input id="rw-from" type="time" value="${R.from}" data-change="waterRem"></div><div><label for="rw-to">Until</label><input id="rw-to" type="time" value="${R.to}" data-change="waterRem"></div></div>
    <div class="note">Reminders skip you if you've just had water. They arrive while DAYBYDAY is open or in a background tab${S.settings.notif ? "" : ` — <a class="link" data-act="notifPerm">turn on notifications</a> to get them outside the app`}.</div></div>`;
}
const WTYPES = ["Walking", "Running", "Gym", "Yoga", "Cycling", "Home workout", "Swimming", "Sport", "Other"];
function vMove() {
  const t = today(), d = day(t), m = workoutOf(t), g = S.goals.workout, wk = lastN(7);
  const now = new Date(), y = now.getFullYear(), mo = now.getMonth(), first = new Date(y, mo, 1), dim = new Date(y, mo + 1, 0).getDate(), off = (first.getDay() + 6) % 7;
  const monthMin = sum(Array.from({ length: dim }, (_, i) => keyOf(new Date(y, mo, i + 1))), workoutOf);
  const hist = Object.keys(S.days).sort().reverse().flatMap(k => (S.days[k].workouts || []).map(w => ({ ...w, k }))).slice(0, 12);
  return `<div class="card fadein"><div class="row between"><div><div class="small muted">Today's movement</div><div class="big">${m}<span class="small muted"> / ${g} min</span></div></div>${ring(Math.round(100 * clamp(m / g)), 96, "target")}</div>
    <button class="btn block" style="margin-top:12px" data-act="logWorkout">${ic("plus")} Log a workout</button>
    ${d.workouts.length ? `<div class="list" style="margin-top:8px">${d.workouts.map(w => `<div class="item"><div class="ic">${ic("run")}</div><div class="grow"><div class="t">${esc(w.type)}</div><div class="s">${w.min} min${w.note ? " · " + esc(w.note) : ""}</div></div><button class="del" data-act="delWorkout" data-id="${w.id}" aria-label="Remove">${ic("trash")}</button></div>`).join("")}</div>` : ""}</div>
  <div class="grid3" style="margin-bottom:14px">${[["Streak", workoutStreak() + "d"], ["This week", sum(wk, workoutOf) + "m"], ["Active days", wk.filter(k => workoutOf(k) >= g).length + "/7"]].map(([l, v]) => `<div class="score"><b>${v}</b><span>${l}</span></div>`).join("")}</div>
  <div class="card"><div class="cardhead"><h3>Weekly minutes</h3></div>${bars(wk.map(workoutOf), wk.map(k => DOW[dateOf(k).getDay()][0]), Math.max(g * 2, ...wk.map(workoutOf)), 6, v => v + " min")}</div>
  <div class="card"><div class="cardhead"><h3>${MON[mo]}</h3><span class="small muted">${fmt(monthMin)} min</span></div>
    <div class="cal">${["M", "T", "W", "T", "F", "S", "S"].map(x => `<div class="h">${x}</div>`).join("")}${"<div class='h'></div>".repeat(off)}${Array.from({ length: dim }, (_, i) => { const k = keyOf(new Date(y, mo, i + 1)), v = workoutOf(k); return `<div class="${v >= g * 2 ? "l3" : v >= g ? "l2" : v > 0 ? "l1" : ""} ${k === t ? "today" : ""}">${i + 1}</div>`; }).join("")}</div></div>
  <div class="card"><div class="cardhead"><h3>History</h3></div>${hist.length ? `<div class="list">${hist.map(w => `<div class="item"><div class="grow"><div class="t">${esc(w.type)}</div><div class="s">${dateOf(w.k).getDate()} ${MON[dateOf(w.k).getMonth()].slice(0, 3)} · ${w.min} min</div></div></div>`).join("")}</div>` : `<div class="empty">Twenty minutes of anything counts. A walk is a wonderful start.</div>`}</div>`;
}
function vRest() {
  const t = today(), d = day(t), wk = lastN(7), g = S.goals;
  return `<div class="card"><div class="cardhead"><h3>Last night's sleep</h3><span class="small muted">goal ${g.sleep} h</span></div>
    <div class="row between"><div class="qty"><button data-act="sleep" data-d="-0.5" aria-label="Less sleep">−</button><b class="big" style="font-size:36px">${d.sleep ?? "–"}</b><button data-act="sleep" data-d="0.5" aria-label="More sleep">+</button></div><span class="muted">hours</span></div>
    <div style="margin-top:14px">${bars(wk.map(k => peek(k)?.sleep || 0), wk.map(k => DOW[dateOf(k).getDay()][0]), Math.max(g.sleep * 1.25, 10), 6, v => v + " h")}</div></div>
  <div class="card"><div class="cardhead"><h3>Steps</h3><span class="small muted">goal ${fmt(g.steps)}</span></div>
    <form data-form="steps" class="row" style="gap:8px"><input id="steps" type="number" inputmode="numeric" min="0" max="100000" placeholder="Steps today" value="${d.steps ?? ""}"><button class="btn">Save</button></form>
    <div style="margin-top:10px">${pbar((d.steps || 0) / g.steps)}</div>
    <div class="note">Copy today's count from your phone's health app or watch. Browsers can't read step data directly, so manual entry keeps it private and simple.</div>
    <div style="margin-top:12px">${bars(wk.map(k => peek(k)?.steps || 0), wk.map(k => DOW[dateOf(k).getDay()][0]), Math.max(g.steps, ...wk.map(k => peek(k)?.steps || 0)), 6)}</div></div>`;
}

/* ---------- Views: Habits ---------- */
function vHabits() {
  const s = ui.sub.habits;
  return `<h1 style="margin:8px 0 12px">Habits</h1>${seg("habits", [["today", "Non-negotiables"], ["routines", "Routines"], ["reduce", "Gently reduce"], ["streaks", "Streaks"]])}${s === "today" ? vTasks() : s === "routines" ? vRoutines() : s === "reduce" ? vReduce() : vStreaks()}`;
}
function vTasks() {
  const t = today(), d = day(t), done = S.tasks.filter(x => d.tasks[x.id] != null).length, days = lastN(14);
  const rate = k => { const dd = peek(k); return S.tasks.length && dd ? S.tasks.filter(x => dd.tasks[x.id] != null).length / S.tasks.length : 0; };
  return `<div class="card fadein"><div class="row between"><div><div class="small muted">Discipline Score</div><div class="big">${discScore(t)}</div></div><div style="text-align:right"><div class="small muted">${done} of ${S.tasks.length} done</div><div class="star" style="font-size:18px">+${starsEarnedOn(t)} ★ today</div></div></div></div>
  <div class="card"><div class="cardhead"><h3>Today</h3><a data-act="editMode">${ui.edit ? "Done" : "Edit"}</a></div>${taskList(t)}
    <button class="btn ghost block" style="margin-top:10px" data-act="newTask">${ic("plus")} Add a non-negotiable</button></div>
  <div class="card"><div class="cardhead"><h3>Completion history</h3><span class="small muted">14 days</span></div>${bars(days.map(k => Math.round(100 * rate(k))), days.map(k => String(dateOf(k).getDate())), 100, 13, v => v + "%")}
    <div class="sep"></div>${S.tasks.map(tk => `<div class="hbar" style="grid-template-columns:minmax(0,1fr) auto"><span class="small">${esc(tk.name)}</span><span style="display:flex;gap:4px">${lastN(7).map(k => `<i style="width:12px;height:12px;border-radius:50%;display:inline-block;background:${peek(k)?.tasks?.[tk.id] != null ? "var(--primary)" : "var(--line)"}"></i>`).join("")}</span></div>`).join("")}</div>`;
}
function taskSheet(tk) {
  sheet(`<h2>${tk ? "Edit" : "New"} non-negotiable</h2><form data-form="task" data-id="${tk?.id || ""}">
  <label for="tk-n">What will you do?</label><input id="tk-n" required maxlength="60" value="${esc(tk?.name || "")}" placeholder="Make the bed" autofocus>
  <div class="grid2"><div><label for="tk-s">Stars</label><select id="tk-s">${[5, 10, 15, 20, 25, 30, 50].map(v => `<option ${(tk?.stars || 10) == v ? "selected" : ""}>${v}</option>`).join("")}</select></div><div><label for="tk-d">Deadline (optional)</label><input id="tk-d" type="time" value="${tk?.deadline || ""}"></div></div>
  <div class="row" style="gap:8px;margin-top:16px">${tk ? `<button type="button" class="btn ghost" data-act="delTask" data-id="${tk.id}">${ic("trash")} Delete</button>` : ""}<button class="btn" style="flex:1">Save</button></div>
  ${tk ? `<div class="note">Stars you've already earned for this stay yours, even if you delete it.</div>` : ""}</form>`);
}
function vRoutines() {
  const t = today(), d = day(t);
  return ["morning", "night"].map(w => {
    const L = S.routines[w], done = L.filter(r => d.routine[w][r.id]).length;
    return `<div class="card fadein"><div class="cardhead"><div class="row">${ic(w === "morning" ? "sun" : "moon").replace("<svg", '<svg style="width:24px;height:24px;color:var(--accent)"')}<h3 style="margin:0">${w === "morning" ? "Morning" : "Night"} routine</h3></div><span class="small muted">${done}/${L.length}</span></div>
    ${pbar(L.length ? done / L.length : 0)}
    <div class="list" style="margin-top:6px">${L.map((r, i) => `<div class="item ${d.routine[w][r.id] ? "done" : ""}"><button class="check" data-act="routine" data-w="${w}" data-id="${r.id}" aria-label="Mark ${esc(r.name)}">${ic("check")}</button><div class="grow" data-act="routine" data-w="${w}" data-id="${r.id}" style="cursor:pointer"><div class="t">${esc(r.name)}</div>${r.time ? `<div class="s">${t12(r.time)}</div>` : ""}</div>${ui.edit ? `<button class="del" data-act="editRoutine" data-w="${w}" data-id="${r.id}" aria-label="Edit">${ic("edit")}</button>` : ""}</div>`).join("")}</div>
    <div class="row between" style="margin-top:10px"><span class="small">Remind me at each step's time</span>${toggle("rr-" + w, S.routineRemind[w], "routineRem")}</div>
    <div class="row" style="gap:8px;margin-top:10px"><button class="btn ghost" style="flex:1" data-act="newRoutine" data-w="${w}">${ic("plus")} Add step</button><button class="btn soft" data-act="editMode">${ui.edit ? "Done" : "Edit"}</button></div></div>`;
  }).join("") + `<div class="note">Finish every step of a routine to earn a 5-star bonus.</div>`;
}
function routineSheet(w, r) {
  sheet(`<h2>${r ? "Edit step" : "New step"}</h2><form data-form="routine" data-w="${w}" data-id="${r?.id || ""}"><label for="ro-n">Step</label><input id="ro-n" required maxlength="60" value="${esc(r?.name || "")}" autofocus><label for="ro-t">Time (optional)</label><input id="ro-t" type="time" value="${r?.time || ""}">
  <div class="row" style="gap:8px;margin-top:16px">${r ? `<button type="button" class="btn ghost" data-act="delRoutine" data-w="${w}" data-id="${r.id}">${ic("trash")} Delete</button>` : ""}<button class="btn" style="flex:1">Save</button></div></form>`);
}
function vReduce() {
  const t = today(), wk = lastN(7);
  return `<div class="note" style="margin:0 0 14px">These aren't failures to track — just patterns to soften. Every day within your limit counts, and an off day doesn't erase the good ones.</div>
  ${S.badHabits.map(h => {
    const v = habitVal(h, t), within = v <= h.limit, st = habitStreak(h), ms = [3, 7, 14, 30, 60, 100];
    return `<div class="card fadein"><div class="cardhead"><h3>${esc(h.name)}</h3><button class="del" data-act="editHabit" data-id="${h.id}" aria-label="Edit">${ic("edit")}</button></div>
    <div class="row between"><div class="qty"><button data-act="habit" data-id="${h.id}" data-d="-1" aria-label="Less">−</button><b class="big" style="font-size:32px">${fmt(v)}</b><button data-act="habit" data-id="${h.id}" data-d="1" aria-label="More">+</button></div><div style="text-align:right"><div class="small muted">${esc(h.unit)} today</div><div class="small">limit ${fmt(h.limit)}</div></div></div>
    <div class="small" style="margin-top:8px;color:${within ? "var(--primary)" : "var(--accent)"}">${within ? (v === 0 ? "Clear so far today." : "Within your limit.") : "A little over today — that's okay. Tomorrow is fresh."}</div>
    <div class="sm" style="margin-top:10px">${bars(wk.map(k => habitVal(h, k)), wk.map(k => DOW[dateOf(k).getDay()][0]), Math.max(h.limit * 1.5, 1, ...wk.map(k => habitVal(h, k))), 6)}</div>
    <div class="row between small muted" style="margin-top:6px"><span>${st}-day streak within limit</span><span>${(() => { const a = wk.filter(k => k >= (h.since || S.created)); return `${a.filter(k => habitVal(h, k) <= h.limit).length}/${a.length} this week`; })()}</span></div>
    <div class="chips" style="margin-top:10px">${ms.map(m => `<span class="chip ${st >= m ? "on" : ""}">${m} days</span>`).join("")}</div></div>`;
  }).join("")}
  <button class="btn ghost block" data-act="newHabit">${ic("plus")} Track a habit to reduce</button>`;
}
function habitSheet(h) {
  sheet(`<h2>${h ? "Edit habit" : "A habit to soften"}</h2><form data-form="habit" data-id="${h?.id || ""}">
  <label for="hb-n">Habit</label><input id="hb-n" required maxlength="60" value="${esc(h?.name || "")}" placeholder="Unnecessary spending" autofocus>
  <div class="grid3"><div><label for="hb-u">Unit</label><select id="hb-u">${["min", "times", "orders", S.settings.currency].map(u => `<option ${h?.unit === u ? "selected" : ""}>${esc(u)}</option>`).join("")}</select></div><div><label for="hb-l">Daily limit</label><input id="hb-l" type="number" inputmode="numeric" min="0" value="${h?.limit ?? 0}" required></div><div><label for="hb-s">+/- step</label><input id="hb-s" type="number" inputmode="numeric" min="1" value="${h?.step ?? 1}" required></div></div>
  <div class="row" style="gap:8px;margin-top:16px">${h ? `<button type="button" class="btn ghost" data-act="delHabit" data-id="${h.id}">${ic("trash")} Remove</button>` : ""}<button class="btn" style="flex:1">Save</button></div></form>`);
}
function vStreaks() {
  const s = streak(), best = bestStreak(), ms = [7, 14, 30, 60, 100, 365];
  return `<div class="card fadein" style="text-align:center"><div class="small muted">Daily streak</div><div class="big" style="font-size:64px">${s}</div><div class="muted">day${s === 1 ? "" : "s"} of showing up</div>
    <div class="grid3" style="margin-top:16px">${[["Best", best + "d"], ["Weekly", weekStreak() + "w"], ["Tokens", S.tokens + "/3"]].map(([l, v]) => `<div class="score"><b>${v}</b><span>${l}</span></div>`).join("")}</div></div>
  <div class="card"><div class="cardhead"><h3>Milestones</h3></div><div class="chips">${ms.map(m => `<span class="chip ${best >= m ? "on" : ""}">${m} days</span>`).join("")}</div></div>
  <div class="card"><div class="cardhead"><h3>Other streaks</h3></div>
    <div class="list"><div class="item"><div class="ic" style="color:var(--water)">${ic("drop")}</div><div class="grow t">Water goal</div><b>${waterStreak()}d</b></div><div class="item"><div class="ic">${ic("run")}</div><div class="grow t">Workout target</div><b>${workoutStreak()}d</b></div>${S.badHabits.map(h => `<div class="item"><div class="ic">${ic("sprout")}</div><div class="grow t">${esc(h.name)}</div><b>${habitStreak(h)}d</b></div>`).join("")}</div></div>
  <div class="card flat"><div class="row">${ic("shield").replace("<svg", '<svg style="width:32px;height:32px;color:var(--primary);flex:none"')}<div class="small">A day counts when your daily progress reaches 50%. If you miss one day, a streak token quietly protects your streak — you earn a new token every 7 days, up to 3. Two missed days in a row start a fresh streak, but your best streak and stars are never taken away.</div></div></div>`;
}

/* ---------- Views: Rewards ---------- */
function vRewards() {
  const av = starsAvail(), s = ui.sub.rewards;
  return `<h1 style="margin:8px 0 12px">Rewards</h1>
  <section class="hero fadein" style="min-height:190px">${scene()}<div class="inner" style="min-height:190px;grid-template-columns:1fr"><div><div class="date">Stars to spend</div><div class="big" style="font-size:60px">${fmt(av)} <span style="color:var(--gold)">★</span></div><div class="small muted">${fmt(starsEarned())} earned · ${fmt(starsRedeemed())} redeemed</div></div></div></section>
  ${seg("rewards", [["shop", "Reward shop"], ["earn", "How to earn"], ["achieve", "Achievements"], ["history", "History"]])}
  ${s === "shop" ? `<div class="card"><div class="cardhead"><h3>Your reward shop</h3><a data-act="editMode">${ui.edit ? "Done" : "Edit"}</a></div><div class="list">${[...S.rewards].sort((a, b) => a.cost - b.cost).map(r => `<div class="item"><div class="ic" style="color:var(--accent)">${ic("gift")}</div><div class="grow"><div class="t">${esc(r.name)}</div><div class="s">${r.cost <= av ? "Ready when you are" : `${r.cost - av} more stars`}</div>${pbar(av / r.cost, "terra")}</div><span class="star">${r.cost} ★</span>${ui.edit ? `<button class="del" data-act="editReward" data-id="${r.id}" aria-label="Edit">${ic("edit")}</button>` : `<button class="btn ${r.cost <= av ? "" : "ghost"}" style="min-height:40px;padding:0 14px" data-act="redeem" data-id="${r.id}" ${r.cost <= av ? "" : "disabled"}>Redeem</button>`}</div>`).join("")}</div>
    <button class="btn ghost block" style="margin-top:10px" data-act="newReward">${ic("plus")} Add a reward</button></div>`
  : s === "earn" ? `<div class="card"><div class="cardhead"><h3>Ways to earn</h3></div><div class="list">${S.tasks.map(t => `<div class="item"><div class="grow t">${esc(t.name)}</div><span class="star">${t.stars} ★</span></div>`).join("")}<div class="item"><div class="grow t">Complete the full morning routine</div><span class="star">5 ★</span></div><div class="item"><div class="grow t">Complete the full night routine</div><span class="star">5 ★</span></div></div><div class="note">Stars are never taken away for missed tasks. They're yours to keep.</div></div>`
  : s === "achieve" ? `<div class="grid2">${ACH.map(([id, n, desc, test]) => { const ok = test(); if (ok && !S.achievements[id]) { S.achievements[id] = today(); save(); } return `<div class="card" style="margin:0;opacity:${ok ? 1 : .55}"><div style="color:${ok ? "var(--gold)" : "var(--soft)"}">${ic(ok ? "star" : "lock").replace("<svg", '<svg style="width:26px;height:26px"')}</div><div class="serif" style="font-size:19px;margin-top:4px">${n}</div><div class="tiny muted">${desc}</div>${ok && S.achievements[id] ? `<div class="tiny muted" style="margin-top:4px">${esc(S.achievements[id])}</div>` : ""}</div>`; }).join("")}</div>`
  : `<div class="card"><div class="cardhead"><h3>Redeemed</h3></div>${S.redemptions.length ? `<div class="list">${[...S.redemptions].reverse().map(r => `<div class="item"><div class="grow"><div class="t">${esc(r.name)}</div><div class="s">${new Date(r.t).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })}</div></div><span class="star">−${r.cost} ★</span></div>`).join("")}</div>` : `<div class="empty">Nothing redeemed yet. Treat yourself when it feels right.</div>`}</div>
    <div class="card"><div class="cardhead"><h3>Stars earned</h3><span class="small muted">14 days</span></div>${(() => { const d = lastN(14); return bars(d.map(starsEarnedOn), d.map(k => String(dateOf(k).getDate())), 0, 13); })()}</div>`}`;
}
function rewardSheet(r) {
  sheet(`<h2>${r ? "Edit reward" : "New reward"}</h2><form data-form="reward" data-id="${r?.id || ""}"><label for="rw-n">Reward</label><input id="rw-n" required maxlength="60" value="${esc(r?.name || "")}" placeholder="Favourite coffee" autofocus><label for="rw-c">Cost in stars</label><input id="rw-c" type="number" inputmode="numeric" min="1" max="100000" value="${r?.cost || 50}" required>
  <div class="row" style="gap:8px;margin-top:16px">${r ? `<button type="button" class="btn ghost" data-act="delReward" data-id="${r.id}">${ic("trash")} Delete</button>` : ""}<button class="btn" style="flex:1">Save</button></div></form>`);
}

/* ---------- Views: Insights ---------- */
const CATS = ["Food delivery", "Restaurants", "Coffee", "Snacks", "Groceries", "Shopping", "Entertainment", "Other"];
function vInsights() {
  const s = ui.sub.insights;
  return `<h1 style="margin:8px 0 12px">Insights</h1>${seg("insights", [["today", "Today"], ["week", "Week"], ["month", "Month"], ["spend", "Spending"], ["reset", "Sunday Reset"]])}${s === "today" ? vDaily() : s === "week" ? vPeriod(7) : s === "month" ? vPeriod(30) : s === "spend" ? vSpend() : vReset()}`;
}
function vDaily() {
  const t = today(), d = day(t), n = nutOf(t), done = S.tasks.filter(x => d.tasks[x.id] != null), missed = S.tasks.filter(x => d.tasks[x.id] == null);
  return `<div class="grid3 fadein" style="margin-bottom:14px">${[["Body", bodyScore(t)], ["Discipline", discScore(t)], ["Consistency", consistency(t)]].map(([l, v]) => `<div class="score"><b>${v}</b><span>${l}</span><i><em style="width:${v}%"></em></i></div>`).join("")}</div>
  <div class="card"><div class="grid2">${[["flame", fmt(n.k) + " kcal", `of ${fmt(S.goals.kcal)}`], ["drop", fmt(waterOf(t)) + " ml", `of ${fmt(S.goals.water)}`], ["run", workoutOf(t) + " min", "exercise"], ["star", starsEarnedOn(t) + " ★", "earned today"]].map(([i, v, l]) => `<div class="stat"><div class="ic">${ic(i)}</div><div><b>${v}</b><span>${l}</span></div></div>`).join("")}</div></div>
  <div class="card"><div class="cardhead"><h3>Completed</h3><span class="small muted">${done.length}</span></div>${done.length ? done.map(x => `<div class="small" style="margin:4px 0">${ic("check").replace("<svg", '<svg style="width:15px;height:15px;color:var(--primary);vertical-align:-2px"')} ${esc(x.name)}</div>`).join("") : `<div class="small muted">Nothing yet — the day is still open.</div>`}
  ${missed.length ? `<div class="sep"></div><div class="cardhead"><h3>Still open</h3><span class="small muted">${missed.length}</span></div>${missed.map(x => `<div class="small muted" style="margin:4px 0">○ ${esc(x.name)}</div>`).join("")}` : ""}</div>`;
}
function periodStats(days) {
  const act = days.filter(k => k >= S.created && k <= today());
  const n = act.length || 1;
  const sp = sum(days.flatMap(k => peek(k)?.spend || []), e => e.amt);
  return {
    prog: sum(act, progress) / n, cons: 100 * act.filter(k => qualifies(k) || S.protected[k]).length / n,
    kcal: sum(act, k => nutOf(k).k) / Math.max(1, act.filter(k => nutOf(k).k > 0).length), protein: sum(act, k => nutOf(k).p) / Math.max(1, act.filter(k => nutOf(k).k > 0).length),
    water: sum(act, waterOf) / n, ex: act.filter(k => workoutOf(k) >= S.goals.workout).length, exMin: sum(act, workoutOf), spend: sp,
    tasks: sum(act, k => Object.keys(peek(k)?.tasks || {}).length), stars: sum(act, starsEarnedOn), days: act.length,
  };
}
function vPeriod(N) {
  const days = lastN(N), prev = lastN(N, addDays(today(), -N)), a = periodStats(days), b = periodStats(prev);
  const delta = (x, y, good = 1) => { if (!b.days || !y) return ""; const d = x - y; if (Math.abs(d) < 0.5) return `<span class="tiny muted"> · steady</span>`; return `<span class="tiny" style="color:${d * good > 0 ? "var(--primary)" : "var(--accent)"}"> ${d > 0 ? "▲" : "▼"} ${fmt(Math.abs(d))}</span>`; };
  const best = [];
  if (b.days) { if (a.prog > b.prog + 2) best.push("Daily progress is up"); if (a.water > b.water + 50) best.push("You're drinking more water"); if (a.ex > b.ex) best.push("More active days"); if (a.spend < b.spend) best.push("Spending is down"); }
  const now = new Date(), y = now.getFullYear(), mo = now.getMonth(), dim = new Date(y, mo + 1, 0).getDate(), off = (new Date(y, mo, 1).getDay() + 6) % 7;
  return `<div class="card fadein"><div class="cardhead"><h3>${N === 7 ? "Last 7 days" : "Last 30 days"}</h3><span class="small muted">vs previous ${N}</span></div>
    ${N === 7 ? bars(days.map(progress), days.map(k => DOW[dateOf(k).getDay()][0]), 100, 6, v => v + "%") : `<div class="cal">${["M", "T", "W", "T", "F", "S", "S"].map(x => `<div class="h">${x}</div>`).join("")}${"<div class='h'></div>".repeat(off)}${Array.from({ length: dim }, (_, i) => { const k = keyOf(new Date(y, mo, i + 1)); const p = k <= today() && k >= S.created ? progress(k) : -1; return `<div class="${p >= 75 ? "l3" : p >= 50 ? "l2" : p > 0 ? "l1" : ""} ${k === today() ? "today" : ""}">${i + 1}</div>`; }).join("")}</div><div class="tiny muted" style="margin-top:8px">${MON[mo]} — darker days had higher progress.</div>`}</div>
  ${best.length ? `<div class="banner" style="cursor:default">${ic("sprout")}<div><b class="serif" style="font-size:19px">Overall improvements</b><div class="small muted">${best.join(" · ")}</div></div></div>` : ""}
  <div class="card"><div class="list">
    ${[["Habit consistency", fmt(a.cons) + "%", delta(a.cons, b.cons)], ["Average daily progress", fmt(a.prog) + "%", delta(a.prog, b.prog)], ["Avg calories (logged days)", fmt(a.kcal) + " kcal", ""], ["Avg protein", fmt(a.protein) + " g", delta(a.protein, b.protein)], ["Avg water", fmt(a.water) + " ml", delta(a.water, b.water)], ["Days at workout target", `${a.ex} of ${a.days}`, delta(a.ex, b.ex)], ["Total exercise", fmt(a.exMin) + " min", delta(a.exMin, b.exMin)], ["Tasks completed", fmt(a.tasks), delta(a.tasks, b.tasks)], ["Stars earned", fmt(a.stars) + " ★", delta(a.stars, b.stars)], ["Money spent", money(a.spend), delta(a.spend, b.spend, -1)], ["Current streak", streak() + " days", ""]].map(([l, v, dl]) => `<div class="item"><div class="grow muted">${l}</div><div><b>${v}</b>${dl}</div></div>`).join("")}
  </div></div>
  <div class="card"><div class="cardhead"><h3>Nutrition trend</h3></div>${(() => { const d = N === 7 ? days : lastN(14); return bars(d.map(k => nutOf(k).k), d.map(k => N === 7 ? DOW[dateOf(k).getDay()][0] : String(dateOf(k).getDate())), Math.max(S.goals.kcal * 1.2, ...d.map(k => nutOf(k).k)), d.length - 1, v => fmt(v) + " kcal"); })()}</div>
  <div class="card"><div class="cardhead"><h3>Spending trend</h3></div>${(() => { const d = N === 7 ? days : lastN(14); const v = d.map(k => sum(peek(k)?.spend || [], e => e.amt)); return bars(v, d.map(k => N === 7 ? DOW[dateOf(k).getDay()][0] : String(dateOf(k).getDate())), 0, d.length - 1, money); })()}</div>`;
}
function vSpend() {
  const t = today(), mStart = keyOf(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const dayE = spendIn(t, t), wkE = spendIn(weekStart(t), t), moE = spendIn(mStart, t);
  const byCat = CATS.map(c => [c, sum(moE.filter(e => e.cat === c), e => e.amt)]);
  const deliv = sum(moE.filter(e => e.cat === "Food delivery"), e => e.amt), impulse = sum(moE.filter(e => !e.need && e.cat !== "Food delivery"), e => e.amt);
  const dom = new Date().getDate(), dim = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate(), proj = x => x / dom * dim;
  const save1 = proj(deliv) / 2 + proj(impulse) / 2;
  return `<div class="grid3 fadein" style="margin-bottom:14px">${[["Today", sum(dayE, e => e.amt)], ["This week", sum(wkE, e => e.amt)], ["This month", sum(moE, e => e.amt)]].map(([l, v]) => `<div class="score"><b style="font-size:24px">${money(v)}</b><span>${l}</span></div>`).join("")}</div>
  <div class="card"><div class="cardhead"><h3>Add an expense</h3></div><form data-form="spend">
    <div class="grid2"><div><label for="sp-a">Amount (${esc(S.settings.currency)})</label><input id="sp-a" type="number" inputmode="decimal" min="1" step="any" required></div><div><label for="sp-c">Category</label><select id="sp-c">${CATS.map(c => `<option>${c}</option>`).join("")}</select></div></div>
    <label for="sp-n">Note</label><input id="sp-n" maxlength="60" placeholder="Optional">
    <div class="row between" style="margin-top:12px"><span class="small">Was this necessary?</span>${toggle("sp-need", true, "")}</div>
    <button class="btn block" style="margin-top:12px">Add expense</button></form></div>
  <div class="card"><div class="cardhead"><h3>This month by category</h3><a data-act="budgets">Budgets</a></div>
    ${byCat.map(([c, v]) => { const b = S.budgets[c] || 0; return `<div class="hbar"><span class="muted small">${c}</span>${pbar(b ? v / b : 0, v > b && b ? "terra" : "")}<span class="small">${money(v)}${b ? `<span class="muted"> / ${fmt(b)}</span>` : ""}</span></div>`; }).join("")}</div>
  <div class="card" style="background:linear-gradient(140deg,color-mix(in srgb,var(--sage) 30%,var(--card)),var(--card))"><div class="cardhead"><h3>What you could keep</h3></div>
    <div class="small muted">Halving food deliveries and unplanned purchases this month could save about</div><div class="big" style="margin:6px 0">${money(save1)}</div>
    <div class="small muted">That's roughly <b style="color:var(--ink)">${money(save1 * 12)}</b> a year.</div>
    <div class="sep"></div><div class="row between small"><span>Food deliveries this month</span><b>${money(deliv)}</b></div><div class="row between small" style="margin-top:6px"><span>Marked not necessary</span><b>${money(impulse)}</b></div></div>
  <div class="card"><div class="cardhead"><h3>Recent</h3></div>${(() => { const r = spendIn(addDays(t, -30), t).reverse().slice(0, 15); return r.length ? `<div class="list">${r.map(e => `<div class="item"><div class="grow"><div class="t">${esc(e.note || e.cat)}</div><div class="s">${e.note ? esc(e.cat) + " · " : ""}${dateOf(e.k).getDate()} ${MON[dateOf(e.k).getMonth()].slice(0, 3)}${e.need ? "" : " · unplanned"}</div></div><b>${money(e.amt)}</b><button class="del" data-act="delSpend" data-k="${e.k}" data-id="${e.id}" aria-label="Remove">${ic("trash")}</button></div>`).join("")}</div>` : `<div class="empty">No expenses yet. Awareness, not judgement.</div>`; })()}</div>`;
}
function vReset() {
  const t = today(), d = new Date(), isSun = d.getDay() === 0;
  const end = isSun ? t : addDays(weekStart(t), -1), start = addDays(end, -6), days = lastN(7, end), a = periodStats(days);
  const next = addDays(end, 1), plan = S.plans[next] ||= { goals: ["", "", ""], reflect: "", done: false };
  const prevPlan = S.plans[start];
  return `<section class="hero fadein" style="min-height:200px">${scene()}<div class="inner" style="min-height:200px;grid-template-columns:1fr"><div><div class="date">${dateOf(start).getDate()} ${MON[dateOf(start).getMonth()].slice(0, 3)} – ${dateOf(end).getDate()} ${MON[dateOf(end).getMonth()].slice(0, 3)}</div><h1>Sunday Reset</h1><div class="quote">Breathe out the week. Breathe in the next.</div></div></div></section>
  <div class="card"><div class="cardhead"><h3>Your week, gently</h3></div><div class="list">
    ${[["Tasks completed", fmt(a.tasks)], ["Habits maintained", `${fmt(a.cons)}% of days`], ["Average water", fmt(a.water) + " ml"], ["Average calories", fmt(a.kcal) + " kcal"], ["Exercise", `${a.ex} active days · ${fmt(a.exMin)} min`], ["Money spent", money(a.spend)], ["Rewards redeemed", String(S.redemptions.filter(r => keyOf(new Date(r.t)) >= start && keyOf(new Date(r.t)) <= end).length)], ["Overall progress", fmt(a.prog) + "%"]].map(([l, v]) => `<div class="item"><div class="grow muted">${l}</div><b>${v}</b></div>`).join("")}</div></div>
  ${prevPlan?.goals?.some(Boolean) ? `<div class="card"><div class="cardhead"><h3>Last week's intentions</h3></div>${prevPlan.goals.filter(Boolean).map((g, i) => `<div class="item ${prevPlan.met?.[i] ? "done" : ""}"><button class="check" data-act="metGoal" data-w="${start}" data-i="${i}">${ic("check")}</button><div class="grow t">${esc(g)}</div></div>`).join("")}</div>` : ""}
  <div class="card"><div class="cardhead"><h3>Intentions for the week ahead</h3></div><form data-form="plan" data-w="${next}">
    ${[0, 1, 2].map(i => `<label for="pg-${i}">Intention ${i + 1}</label><input id="pg-${i}" maxlength="80" value="${esc(plan.goals[i] || "")}" placeholder="${["Walk every morning", "Cook at home 5 nights", "Read before bed"][i]}">`).join("")}
    <label for="pg-r">A reflection</label><textarea id="pg-r" rows="3" maxlength="600" placeholder="What felt good this week? What would you soften?">${esc(plan.reflect || "")}</textarea>
    <button class="btn block" style="margin-top:14px">${plan.done ? "Update my reset" : "Complete Sunday Reset"}</button></form></div>`;
}

/* ---------- Settings ---------- */
function settingsSheet() {
  const g = S.goals, R = S.reminders.move;
  sheet(`<h2>Settings</h2>
  <div class="card flat"><div class="cardhead"><h3>Profile</h3></div><form data-form="profile" class="row" style="gap:8px"><input id="pf-n" value="${esc(S.name)}" maxlength="30" required aria-label="Your name"><button class="btn">Save</button></form></div>
  <div class="card flat"><div class="cardhead"><h3>Appearance</h3></div><div class="seg" style="margin:0">${[["auto", "Time of day"], ["light", "Light"], ["dark", "Dark"]].map(([k, l]) => `<button class="${S.settings.mode === k ? "on" : ""}" data-act="mode" data-k="${k}">${l}</button>`).join("")}</div><div class="tiny muted" style="margin-top:8px">Time of day shifts from morning sunlight to lake-blue afternoons to a deep forest evening.</div></div>
  <div class="card flat"><div class="cardhead"><h3>Goals</h3><a data-act="goals">Edit goals</a></div><div class="small muted">${fmt(g.water)} ml water · ${fmt(g.kcal)} kcal · ${g.protein} g protein · ${g.workout} min movement · ${g.sleep} h sleep · ${fmt(g.steps)} steps</div></div>
  <div class="card flat"><div class="cardhead"><h3>Notifications</h3>${toggle("nf-on", S.settings.notif, "notifOn")}</div><div class="tiny muted">Water, routine and movement reminders. They show while DAYBYDAY is open or in a background tab. Add it to your home screen for the best experience.</div></div>
  <div class="card flat"><div class="cardhead"><h3>Movement reminders</h3>${toggle("mv-on", R.on, "moveOn")}</div>
    <div class="grid3"><div><label for="mv-idle">After idle</label><select id="mv-idle" data-change="moveRem">${[30, 45, 60, 90, 120].map(m => `<option value="${m}" ${R.idle == m ? "selected" : ""}>${m} min</option>`).join("")}</select></div><div><label for="mv-max">Max per day</label><select id="mv-max" data-change="moveRem">${[1, 2, 3, 4, 6, 8].map(m => `<option ${R.max == m ? "selected" : ""}>${m}</option>`).join("")}</select></div><div></div><div><label for="mv-qf">Quiet from</label><input id="mv-qf" type="time" value="${R.quietFrom}" data-change="moveRem"></div><div><label for="mv-qt">Quiet until</label><input id="mv-qt" type="time" value="${R.quietTo}" data-change="moveRem"></div></div>
    <button class="btn ghost block" style="margin-top:12px" data-act="rest">${S.meta.restUntil > Date.now() ? `Resting until ${new Date(S.meta.restUntil).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} — cancel` : "I'm resting — nudge me later"}</button>
    <div class="tiny muted" style="margin-top:6px">Phones don't let websites see when you're inactive, so DAYBYDAY watches for idle time while it's open, or you can start a rest timer.</div></div>
  <div class="card flat"><div class="cardhead"><h3>Currency</h3></div><div class="chips">${["₹", "$", "€", "£"].map(c => `<button class="chip ${S.settings.currency === c ? "on" : ""}" data-act="cur" data-c="${c}">${c}</button>`).join("")}</div></div>
  <div class="card flat"><div class="cardhead"><h3>Privacy & data</h3></div>
    <div class="small muted">Everything you log stays on this device. Nothing is sent to a server.</div>
    <div class="stack" style="margin-top:12px"><button class="btn ghost block" data-act="pin">${ic("lock")} ${current.pin ? "Change or remove PIN" : "Set a PIN lock"}</button>
    <button class="btn ghost block" data-act="export">Copy a backup</button>
    <label class="btn ghost block" style="margin:0;color:var(--ink);font-size:16px">Restore from backup<input type="file" accept="application/json,.json" data-change="import" style="display:none"></label>
    <button class="btn ghost block" data-act="signout">Switch profile</button>
    <button class="btn soft block" data-act="wipe" style="color:var(--accent)">Delete this profile's data</button></div></div>
  <div class="tiny muted" style="text-align:center;padding:6px 0 4px">DAYBYDAY · nutrition values are estimates</div>`);
}
function goalsSheet() {
  const g = S.goals, f = [["water", "Water (ml)", 500, 6000, 50], ["kcal", "Calories (kcal)", 1200, 5000, 50], ["protein", "Protein (g)", 20, 300, 5], ["carbs", "Carbs (g)", 50, 600, 5], ["fat", "Fat (g)", 20, 200, 5], ["fibre", "Fibre (g)", 10, 70, 1], ["iron", "Iron (mg)", 5, 40, 1], ["calcium", "Calcium (mg)", 300, 2000, 50], ["workout", "Workout (min)", 5, 240, 5], ["sleep", "Sleep (hours)", 5, 12, 0.5], ["steps", "Steps", 1000, 30000, 500]];
  sheet(`<h2>Your goals</h2><form data-form="goals"><div class="grid2">${f.map(([k, l, mn, mx, st]) => `<div><label for="g-${k}">${l}</label><input id="g-${k}" type="number" inputmode="decimal" min="${mn}" max="${mx}" step="${st}" value="${g[k]}" required></div>`).join("")}</div>
  <div class="note">Calorie goals start at 1,200. If you're unsure what's right for you, a doctor or dietitian can help you set a target.</div><button class="btn block" style="margin-top:14px">Save goals</button></form>`);
}
function budgetSheet() {
  sheet(`<h2>Monthly budgets</h2><form data-form="budgets"><div class="grid2">${CATS.map((c, i) => `<div><label for="bd-${i}">${c}</label><input id="bd-${i}" type="number" inputmode="numeric" min="0" value="${S.budgets[c] || 0}"></div>`).join("")}</div><button class="btn block" style="margin-top:14px">Save budgets</button></form>`);
}

/* ---------- Gate: onboarding, profiles, lock ---------- */
let pinBuf = "", pinFor = null, pinMode = "unlock", pinFirst = "";
function vGate() {
  if (pinFor) {
    return `<div class="gate fadein"><div style="text-align:center"><div class="brand">DAYBYDAY</div><h2 style="margin-top:16px">${pinMode === "unlock" ? `Welcome back, ${esc(pinFor.name)}` : pinMode === "set" ? "Choose a 4-digit PIN" : "Confirm your PIN"}</h2>
    <div class="pin">${[0, 1, 2, 3].map(i => `<i class="${i < pinBuf.length ? "f" : ""}"></i>`).join("")}</div>
    <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "⌫"].map(k => k === "" ? "<span></span>" : `<button data-act="pinKey" data-k="${k}" aria-label="${k === "⌫" ? "Delete" : k}">${k}</button>`).join("")}</div>
    <button class="btn soft" style="margin-top:20px" data-act="pinCancel">${pinMode === "unlock" ? "Other profile" : "Cancel"}</button></div></div>`;
  }
  if (profiles.length && !ui.newProfile) {
    return `<div class="gate fadein"><section class="hero">${scene()}<div class="inner" style="grid-template-columns:1fr"><div><div class="brand">DAYBYDAY</div><h1 style="margin-top:10px">Live better.<br>One small habit at a time.</h1></div></div></section>
    <h3 style="margin-bottom:10px">Who's here today?</h3>${profiles.map(p => `<button class="card" style="width:100%;text-align:left;display:flex;align-items:center;gap:14px" data-act="pickProfile" data-id="${p.id}"><span class="iconbtn" style="background:var(--sage);color:var(--forest);font-family:var(--serif);font-size:20px">${esc(p.name[0] || "?")}</span><span class="grow" style="flex:1"><b>${esc(p.name)}</b>${p.pin ? `<div class="tiny muted">PIN protected</div>` : ""}</span>${p.pin ? ic("lock").replace("<svg", '<svg style="width:18px;height:18px"') : ""}</button>`).join("")}
    <button class="btn ghost block" data-act="newProfile">${ic("plus")} New profile</button></div>`;
  }
  return `<div class="gate fadein"><section class="hero">${scene()}<div class="inner" style="grid-template-columns:1fr"><div><div class="brand">DAYBYDAY</div><h1 style="margin-top:10px">A quiet place to<br>organise your life.</h1><div class="quote">Live better. One small habit at a time.</div></div></div></section>
  <form data-form="onboard" class="card"><h3>Let's begin</h3>
    <label for="ob-n">What should we call you?</label><input id="ob-n" required maxlength="30" autocomplete="given-name" placeholder="Your name">
    <div class="grid2"><div><label for="ob-w">Daily water (ml)</label><input id="ob-w" type="number" inputmode="numeric" min="500" max="6000" step="50" value="2500"></div><div><label for="ob-k">Daily calories</label><input id="ob-k" type="number" inputmode="numeric" min="1200" max="5000" step="50" value="2000"></div></div>
    <div class="row between" style="margin-top:14px"><span class="small">Protect with a 4-digit PIN</span>${toggle("ob-pin", false, "")}</div>
    <button class="btn block" style="margin-top:16px">Enter DAYBYDAY</button>
    <div class="tiny muted" style="margin-top:10px">Your profile and everything you log stay on this device. You can change all goals later.</div>
    ${profiles.length ? `<button type="button" class="btn soft block" style="margin-top:10px" data-act="cancelNew">Back to profiles</button>` : ""}</form></div>`;
}
function signIn(p) {
  current = p; S = LS.get("dbd.data." + p.id, null) || defaults(p.name);
  // forward-compatible defaults
  const D = defaults(p.name);
  for (const k of Object.keys(D)) if (S[k] === undefined) S[k] = D[k];
  for (const k of Object.keys(D.goals)) if (S.goals[k] === undefined) S.goals[k] = D.goals[k];
  for (const k of Object.keys(D.meta)) if (S.meta[k] === undefined) S.meta[k] = D.meta[k];
  SS.set("dbd.unlocked", p.id); LS.set("dbd.last", p.id);
  streakHousekeeping(); save(); applyTheme();
  const h = location.hash.slice(1); if (["home", "health", "habits", "rewards", "insights"].includes(h)) ui.tab = h;
  render();
}

/* ---------- Render ---------- */
const TABS = [["home", "Home", "home"], ["health", "Health", "leaf"], ["habits", "Habits", "habits"], ["rewards", "Rewards", "star"], ["insights", "Insights", "insights"]];
function render() {
  const app = $("#app"), nav = $("#nav");
  if (!S) { app.innerHTML = vGate(); nav.hidden = true; return; }
  nav.hidden = false;
  nav.innerHTML = `<div>${TABS.map(([k, l, i]) => `<button class="${ui.tab === k ? "on" : ""}" data-act="go" data-tab="${k}" aria-label="${l}">${ic(i)}<span>${l}</span></button>`).join("")}</div>`;
  const body = ui.tab === "home" ? vHome() : ui.tab === "health" ? vHealth() : ui.tab === "habits" ? vHabits() : ui.tab === "rewards" ? vRewards() : vInsights();
  const y = scrollY;
  app.innerHTML = `<header class="top"><span class="brand">DAYBYDAY</span><button class="iconbtn" data-act="settings" aria-label="Settings">${ic("gear")}</button></header><main>${body}</main>`;
  if (ui.keepScroll) scrollTo(0, y); ui.keepScroll = false;
}
const rr = () => { ui.keepScroll = true; render(); };

/* ---------- Actions ---------- */
const A = {
  go(e) { ui.tab = e.tab; if (e.sub) ui.sub[e.tab] = e.sub; ui.edit = false; try { history.replaceState(null, "", "#" + e.tab); } catch {} render(); scrollTo(0, 0); },
  sub(e) { ui.sub[e.tab] = e.sub; ui.edit = false; rr(); },
  settings() { settingsSheet(); },
  editMode() { ui.edit = !ui.edit; rr(); },
  water(e) { day().water.push({ ml: +e.ml, t: Date.now() }); save(); const w = waterOf(today()); toast(w >= S.goals.water ? "Water goal reached. Like the lake — full and calm." : `+${e.ml} ml · ${fmt(w)} ml today`); rr(); },
  delWater(e) { const d = day(); d.water = d.water.filter(w => w.t != e.t); save(); rr(); },
  task(e) {
    const d = day(), tk = S.tasks.find(t => t.id === e.id); if (!tk) return;
    if (d.tasks[tk.id] != null) delete d.tasks[tk.id]; else { d.tasks[tk.id] = tk.stars; toast(`+${tk.stars} ★ — ${tk.name}`); }
    save(); rr();
  },
  newTask() { taskSheet(); }, editTask(e) { taskSheet(S.tasks.find(t => t.id === e.id)); },
  delTask(e) { S.tasks = S.tasks.filter(t => t.id !== e.id); const d = peek(today()); if (d && d.tasks[e.id] != null) { d.bonus ||= {}; d.bonus["t-" + e.id] = d.tasks[e.id]; delete d.tasks[e.id]; } save(); closeSheet(); rr(); },
  routine(e) {
    const d = day(), w = e.w; d.routine[w][e.id] = !d.routine[w][e.id]; if (!d.routine[w][e.id]) delete d.routine[w][e.id];
    const all = S.routines[w].length && S.routines[w].every(r => d.routine[w][r.id]);
    d.bonus ||= {};
    if (all && !d.bonus[w]) { d.bonus[w] = 5; toast(`${w === "morning" ? "Morning" : "Night"} routine complete · +5 ★`); } else if (!all && d.bonus[w]) delete d.bonus[w];
    save(); rr();
  },
  newRoutine(e) { routineSheet(e.w); }, editRoutine(e) { routineSheet(e.w, S.routines[e.w].find(r => r.id === e.id)); },
  delRoutine(e) { S.routines[e.w] = S.routines[e.w].filter(r => r.id !== e.id); save(); closeSheet(); rr(); },
  habit(e) { const h = S.badHabits.find(x => x.id === e.id), d = day(); d.habits[h.id] = Math.max(0, (d.habits[h.id] || 0) + (+e.d) * (h.step || 1)); save(); rr(); },
  newHabit() { habitSheet(); }, editHabit(e) { habitSheet(S.badHabits.find(h => h.id === e.id)); },
  delHabit(e) { S.badHabits = S.badHabits.filter(h => h.id !== e.id); save(); closeSheet(); rr(); },
  addFood(e) { foodSheet(e.meal); },
  foodTab(e) { ui.foodTab = e.k; document.querySelectorAll("#sheet .seg button").forEach(b => b.classList.toggle("on", b.dataset.k === e.k)); renderFoodRes(); },
  pickFood(e) { const f = allFoods().find(x => x.n === e.n); if (f) qtySheet(f); },
  qty(e) { ui.qty = Math.max(0.5, Math.min(10, ui.qty + (+e.d))); $("#qtyv").textContent = ui.qty; $("#qtyk").textContent = fmt(ui.pick.k * ui.qty) + " kcal"; },
  confirmFood() { const f = ui.pick; day().food.push({ id: uid(), meal: ui.meal, qty: ui.qty, n: f.n, s: f.s, k: f.k, p: f.p, c: f.c, f: f.f, fb: f.fb || 0, fe: f.fe || 0, ca: f.ca || 0, d: f.d ? 1 : 0, alt: f.alt || "" }); save(); closeSheet(); toast(`Added ${f.n} to ${ui.meal}`); rr(); },
  delFood(e) { const d = day(); d.food = d.food.filter(f => f.id !== e.id); save(); rr(); },
  saveMeal(e) { const items = day().food.filter(f => f.meal === e.meal).map(({ id, meal, ...x }) => x); S.savedMeals.push({ id: uid(), name: `${e.meal} · ${items.map(i => i.n).slice(0, 2).join(", ")}${items.length > 2 ? "…" : ""}`, items }); save(); toast("Meal saved — find it under Saved meals."); },
  addSaved(e) { const m = S.savedMeals.find(x => x.id === e.id); for (const it of m.items) day().food.push({ ...it, id: uid(), meal: ui.meal }); save(); closeSheet(); toast(`Added ${m.items.length} items`); rr(); },
  delSaved(e) { S.savedMeals = S.savedMeals.filter(x => x.id !== e.id); save(); renderFoodRes(); },
  logWorkout() {
    sheet(`<h2>Log a workout</h2><form data-form="workout"><label>Type</label><div class="chips" id="wtypes">${WTYPES.map((t, i) => `<button type="button" class="chip ${i === 0 ? "on" : ""}" data-act="wtype" data-t="${t}">${t}</button>`).join("")}</div>
    <label for="wo-m">Minutes</label><input id="wo-m" type="number" inputmode="numeric" min="1" max="600" value="${S.goals.workout}" required><div class="chips" style="margin-top:8px">${[10, 20, 30, 45, 60].map(m => `<button type="button" class="chip" data-act="wmin" data-m="${m}">${m}</button>`).join("")}</div>
    <label for="wo-n">Note</label><input id="wo-n" maxlength="60" placeholder="Optional"><button class="btn block" style="margin-top:16px">Save workout</button></form>`);
    ui.wtype = WTYPES[0];
  },
  wtype(e) { ui.wtype = e.t; document.querySelectorAll("#wtypes .chip").forEach(c => c.classList.toggle("on", c.dataset.t === e.t)); },
  wmin(e) { $("#wo-m").value = e.m; },
  delWorkout(e) { const d = day(); d.workouts = d.workouts.filter(w => w.id !== e.id); save(); rr(); },
  sleep(e) { const d = day(); d.sleep = Math.max(0, Math.min(16, (d.sleep ?? S.goals.sleep) + (d.sleep == null ? 0 : +e.d))); save(); rr(); },
  goals() { goalsSheet(); }, budgets() { budgetSheet(); },
  newReward() { rewardSheet(); }, editReward(e) { rewardSheet(S.rewards.find(r => r.id === e.id)); },
  delReward(e) { S.rewards = S.rewards.filter(r => r.id !== e.id); save(); closeSheet(); rr(); },
  redeem(e) { const r = S.rewards.find(x => x.id === e.id); sheet(`<h2>Enjoy “${esc(r.name)}”?</h2><p class="muted">This uses ${r.cost} of your ${fmt(starsAvail())} stars.</p><div class="row" style="gap:8px;margin-top:16px"><button class="btn ghost" data-act="close">Not yet</button><button class="btn" style="flex:1" data-act="confirmRedeem" data-id="${r.id}">Redeem</button></div>`); },
  confirmRedeem(e) { const r = S.rewards.find(x => x.id === e.id); if (!r || r.cost > starsAvail()) return; S.redemptions.push({ id: uid(), rewardId: r.id, name: r.name, cost: r.cost, t: Date.now() }); save(); closeSheet(); toast(`Enjoy your ${r.name.toLowerCase()}. You earned it.`); rr(); },
  delSpend(e) { const d = peek(e.k); if (d) d.spend = d.spend.filter(x => x.id !== e.id); save(); rr(); },
  metGoal(e) { const p = S.plans[e.w]; p.met ||= {}; p.met[e.i] = !p.met[e.i]; save(); rr(); },
  mode(e) { S.settings.mode = e.k; save(); applyTheme(); settingsSheet(); render(); },
  cur(e) { S.settings.currency = e.c; save(); settingsSheet(); rr(); },
  rest() { S.meta.restUntil = S.meta.restUntil > Date.now() ? 0 : Date.now() + S.reminders.move.idle * 60000; if (S.meta.restUntil && !S.reminders.move.on) S.reminders.move.on = true; save(); settingsSheet(); toast(S.meta.restUntil ? `Rest well. We'll nudge you in ${S.reminders.move.idle} minutes.` : "Rest timer cancelled"); },
  async notifPerm() { await enableNotif(); rr(); },
  export() {
    const txt = JSON.stringify({ app: "DAYBYDAY", v: 1, exported: new Date().toISOString(), profile: { name: current.name }, data: S });
    sheet(`<h2>Your backup</h2><p class="small muted">Copy this text and keep it somewhere safe (notes, email to yourself). Restore it from Settings on any device.</p><textarea id="bk" rows="8" readonly style="font-size:12px">${esc(txt)}</textarea><button class="btn block" style="margin-top:12px" data-act="copyBk">Copy backup</button>`);
  },
  async copyBk() { const t = $("#bk"); try { await navigator.clipboard.writeText(t.value); toast("Backup copied"); } catch { t.select(); toast("Select all and copy"); } },
  pin() { pinFor = current; pinMode = "set"; pinBuf = ""; closeSheet(); const keep = S; S = null; ui.resumeAfterPin = keep; render(); },
  signout() { closeSheet(); S = null; current = null; SS.set("dbd.unlocked", ""); LS.del("dbd.last"); render(); },
  wipe() { sheet(`<h2>Delete everything?</h2><p class="muted">This permanently removes ${esc(current.name)}'s profile and all logged data from this device. Type <b>DELETE</b> to confirm.</p><form data-form="wipe"><input id="wp" autocomplete="off" aria-label="Type DELETE"><button class="btn block" style="margin-top:12px;background:var(--accent)">Delete permanently</button></form>`); },
  close() { closeSheet(); },
  pickProfile(e) { const p = profiles.find(x => x.id === e.id); if (p.pin && SS.get("dbd.unlocked") !== p.id) { pinFor = p; pinMode = "unlock"; pinBuf = ""; render(); } else signIn(p); },
  newProfile() { ui.newProfile = true; render(); }, cancelNew() { ui.newProfile = false; render(); },
  async pinKey(e) {
    if (e.k === "⌫") pinBuf = pinBuf.slice(0, -1); else if (pinBuf.length < 4) pinBuf += e.k;
    render(); if (pinBuf.length < 4) return;
    const h = await hash(pinBuf);
    if (pinMode === "unlock") { if (h === pinFor.pin) { const p = pinFor; pinFor = null; pinBuf = ""; signIn(p); } else { pinBuf = ""; render(); toast("That PIN didn't match. Try again."); } }
    else if (pinMode === "set") { pinFirst = h; pinMode = "confirm"; pinBuf = ""; render(); }
    else if (pinMode === "confirm") {
      if (h === pinFirst) { pinFor.pin = h; LS.set("dbd.profiles", profiles); const p = pinFor; pinFor = null; pinBuf = ""; ui.resumeAfterPin = null; signIn(p); toast("PIN set. DAYBYDAY will ask for it each new session."); }
      else { pinMode = "set"; pinBuf = ""; render(); toast("PINs didn't match — let's try again."); }
    }
  },
  pinCancel() {
    if (pinMode === "unlock") { pinFor = null; pinBuf = ""; render(); return; }
    const p = pinFor; pinFor = null; pinBuf = "";
    if (ui.resumeAfterPin) { S = ui.resumeAfterPin; ui.resumeAfterPin = null; if (p.pin) sheet(`<h2>PIN lock</h2><p class="muted">Would you like to remove your PIN?</p><div class="row" style="gap:8px;margin-top:16px"><button class="btn ghost" data-act="close">Keep it</button><button class="btn" style="flex:1" data-act="removePin">Remove PIN</button></div>`); render(); }
    else signIn(p);
  },
  removePin() { current.pin = ""; LS.set("dbd.profiles", profiles); closeSheet(); toast("PIN removed"); },
};
async function enableNotif() {
  if (!("Notification" in window)) { toast("This browser doesn't support notifications. In-app reminders will still appear."); return false; }
  let p = Notification.permission; if (p === "default") { try { p = await Notification.requestPermission(); } catch { p = "denied"; } }
  S.settings.notif = p === "granted"; save();
  toast(p === "granted" ? "Notifications on" : "Notifications are blocked in your browser settings. Reminders will show inside the app.");
  return p === "granted";
}
const C = {
  waterOn(el) { S.reminders.water.on = el.checked; save(); if (el.checked && !S.settings.notif) enableNotif(); },
  waterRem() { const R = S.reminders.water; R.every = +$("#rw-every").value; R.from = $("#rw-from").value || R.from; R.to = $("#rw-to").value || R.to; save(); },
  moveOn(el) { S.reminders.move.on = el.checked; save(); if (el.checked && !S.settings.notif) enableNotif(); },
  moveRem() { const R = S.reminders.move; R.idle = +$("#mv-idle").value; R.max = +$("#mv-max").value; R.quietFrom = $("#mv-qf").value || R.quietFrom; R.quietTo = $("#mv-qt").value || R.quietTo; save(); },
  routineRem(el) { const w = el.id.slice(3); S.routineRemind[w] = el.checked; save(); if (el.checked && !S.settings.notif) enableNotif(); },
  async notifOn(el) { if (el.checked) { el.checked = await enableNotif(); } else { S.settings.notif = false; save(); } },
  import(el) {
    const f = el.files?.[0]; if (!f) return;
    f.text().then(t => { const j = JSON.parse(t); if (j.app !== "DAYBYDAY" || !j.data?.days) throw 0; S = { ...defaults(current.name), ...j.data }; save(); closeSheet(); streakHousekeeping(); render(); toast("Backup restored"); }).catch(() => toast("That file isn't a DAYBYDAY backup."));
  },
};
const F = {
  async onboard(f) {
    const name = $("#ob-n").value.trim(); if (!name) return;
    const p = { id: uid(), name, pin: "", created: Date.now() };
    const data = defaults(name); data.goals.water = +$("#ob-w").value || 2500; data.goals.kcal = Math.max(1200, +$("#ob-k").value || 2000);
    profiles.push(p); LS.set("dbd.profiles", profiles); LS.set("dbd.data." + p.id, data); ui.newProfile = false;
    if ($("#ob-pin").checked) { pinFor = p; pinMode = "set"; pinBuf = ""; render(); } else signIn(p);
  },
  task(f) {
    const v = { name: $("#tk-n").value.trim(), stars: +$("#tk-s").value, deadline: $("#tk-d").value };
    if (f.dataset.id) Object.assign(S.tasks.find(t => t.id === f.dataset.id), v); else S.tasks.push({ id: uid(), ...v });
    save(); closeSheet(); rr();
  },
  routine(f) {
    const w = f.dataset.w, v = { name: $("#ro-n").value.trim(), time: $("#ro-t").value };
    if (f.dataset.id) Object.assign(S.routines[w].find(r => r.id === f.dataset.id), v); else S.routines[w].push({ id: uid(), ...v });
    S.routines[w].sort((a, b) => (a.time || "99") < (b.time || "99") ? -1 : 1); save(); closeSheet(); rr();
  },
  habit(f) {
    const v = { name: $("#hb-n").value.trim(), unit: $("#hb-u").value, limit: Math.max(0, +$("#hb-l").value), step: Math.max(1, +$("#hb-s").value) };
    if (f.dataset.id) Object.assign(S.badHabits.find(h => h.id === f.dataset.id), v); else S.badHabits.push({ id: uid(), since: today(), ...v });
    save(); closeSheet(); rr();
  },
  reward(f) {
    const v = { name: $("#rw-n").value.trim(), cost: Math.max(1, Math.round(+$("#rw-c").value)) };
    if (f.dataset.id) Object.assign(S.rewards.find(r => r.id === f.dataset.id), v); else S.rewards.push({ id: uid(), ...v });
    save(); closeSheet(); rr();
  },
  customFood() {
    const n = x => +($(x).value || 0);
    const f = { n: $("#cf-n").value.trim(), s: $("#cf-s").value.trim() || "1 serving", k: n("#cf-k"), p: n("#cf-p"), c: n("#cf-c"), f: n("#cf-f"), fb: n("#cf-fb"), fe: 0, ca: 0, g: "Custom" };
    S.customFoods = S.customFoods.filter(x => x.n !== f.n); S.customFoods.unshift(f); save(); qtySheet(f);
  },
  water() { const v = +$("#wcustom").value; if (v > 0 && v <= 3000) A.water({ ml: v }); },
  steps() { day().steps = Math.max(0, Math.round(+$("#steps").value || 0)); save(); toast("Steps saved"); rr(); },
  workout() { const m = Math.round(+$("#wo-m").value); if (!(m > 0)) return; day().workouts.push({ id: uid(), type: ui.wtype || "Other", min: m, note: $("#wo-n").value.trim(), t: Date.now() }); save(); closeSheet(); toast(workoutOf(today()) >= S.goals.workout ? "Movement target met. Lovely work." : `${m} minutes logged`); rr(); },
  goals() { for (const k of Object.keys(S.goals)) { const el = $("#g-" + k); if (el && el.value !== "") S.goals[k] = +el.value; } S.goals.kcal = Math.max(1200, S.goals.kcal); save(); closeSheet(); toast("Goals updated"); rr(); },
  budgets() { CATS.forEach((c, i) => S.budgets[c] = Math.max(0, +$("#bd-" + i).value || 0)); save(); closeSheet(); rr(); },
  spend(f) { const amt = +$("#sp-a").value; if (!(amt > 0)) return; day().spend.push({ id: uid(), amt, cat: $("#sp-c").value, note: $("#sp-n").value.trim(), need: $("#sp-need").checked }); save(); toast(`${money(amt)} noted`); rr(); },
  plan(f) { const p = S.plans[f.dataset.w] ||= {}; p.goals = [0, 1, 2].map(i => $("#pg-" + i).value.trim()); p.reflect = $("#pg-r").value.trim(); const first = !p.done; p.done = true; save(); toast(first ? "Sunday Reset complete. A fresh week awaits." : "Reset updated"); rr(); },
  profile() { S.name = current.name = $("#pf-n").value.trim() || S.name; LS.set("dbd.profiles", profiles); save(); closeSheet(); rr(); },
  wipe() { if ($("#wp").value.trim() !== "DELETE") { toast("Type DELETE to confirm"); return; } LS.del("dbd.data." + current.id); profiles = profiles.filter(p => p.id !== current.id); LS.set("dbd.profiles", profiles); LS.del("dbd.last"); closeSheet(); S = null; current = null; render(); toast("Profile deleted"); },
};

/* ---------- Events ---------- */
document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]"); if (!el) return;
  const fn = A[el.dataset.act]; if (!fn) return;
  if (el.tagName === "A" || el.type !== "submit") e.preventDefault();
  fn(el.dataset, el);
});
document.addEventListener("submit", e => { const f = e.target.closest("[data-form]"); if (!f) return; e.preventDefault(); F[f.dataset.form]?.(f); });
document.addEventListener("change", e => { const a = e.target.dataset?.change; if (a && C[a]) C[a](e.target); });
document.addEventListener("input", e => { if (e.target.dataset?.input === "foodq") { ui.foodQuery = e.target.value; renderFoodRes(); } });
$("#scrim").addEventListener("click", closeSheet);
addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });
addEventListener("hashchange", () => { const h = location.hash.slice(1); if (S && TABS.some(t => t[0] === h) && h !== ui.tab) { ui.tab = h; render(); } });
let lastDay = today();
setInterval(() => { tick(); if (S && today() !== lastDay) { lastDay = today(); streakHousekeeping(); render(); } }, 30000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && S) { if (today() !== lastDay) { lastDay = today(); streakHousekeeping(); } applyTheme(); rr(); } });

/* ---------- Boot ---------- */
applyTheme();
const lastId = LS.get("dbd.last", null), lp = profiles.find(p => p.id === lastId);
if (lp && (!lp.pin || SS.get("dbd.unlocked") === lp.id)) signIn(lp);
else if (lp && lp.pin) { pinFor = lp; pinMode = "unlock"; render(); }
else render();
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
window.__dbd = { get S() { return S; } };
}
