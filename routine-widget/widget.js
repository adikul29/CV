// Routine tracker, the whole app on the Home Screen, in the app's own look: the 21-day hero (Day X/21, today's % ring, 1 bar for each day),
// then the app's screens as tabs: Log hours (timers, +15m), Tick (5 daily tasks), Weekly, History (hours and tasks done by day) and Tasks (today's routine).
// The Tasks tab fills itself in: each block takes the times and hours that the timers, +15m and ticks record, and ticks itself when its share is logged.
// Light on purpose, so a tap answers fast: the 21 days are 1 Dots node, each day's score is worked out once, and the timeline holds only the next 3 hours.

// From start.js, as they are
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const streak = (markOf, today) => { if (markOf(today) === false) return 0; let n = 0; for (let day = markOf(today) ? today : today - 1; markOf(day) && n < 3660; day--) n++; return n; };

// The challenge: Dec 13 to Jan 2. Ids are the app's, so the log keeps its values when names change.
const START = dayAt(2026, 12, 13), LENGTH = 21, GOAL = 0.8;
const HABITS = [   // min: minutes to log a day. n: ticks a day. from + secs: a tick that ticks itself once those hours are logged
  { id: "maths", name: "Study maths", min: 60, color: "#ffc9a8", icon: "sigma" },
  { id: "physics", name: "Study physics", min: 60, color: "#ffc9a8", icon: "atom" },
  { id: "study3", name: "Study third subject", min: 60, color: "#ffc9a8", icon: "book-open" },
  { id: "work", name: "Work", min: 180, color: "#b9d7ff", icon: "briefcase" },
  { id: "workout", name: "Workout & sprints", min: 90, color: "#b8f5d0", icon: "barbell" },
  { id: "meditate", name: "Meditate", min: 20, color: "#d4c4ff", icon: "flower-lotus" },
  { id: "journal", name: "Journal", min: 30, color: "#d4c4ff", icon: "pencil-simple" },
  { id: "study2", name: "2 hours of study", n: 1, from: ["maths", "physics", "study3"], secs: 7200, color: "#ffc9a8", icon: "books" },
  { id: "work3", name: "3 hour work", n: 1, from: ["work"], secs: 10800, color: "#b9d7ff", icon: "briefcase" },
  { id: "read", name: "Read a book", n: 1, color: "#d4c4ff", icon: "book-bookmark" },
  { id: "gym", name: "Workout", n: 1, from: ["workout"], secs: 5400, color: "#b8f5d0", icon: "barbell" },
  { id: "meal", name: "2x 60g meal", n: 2, color: "#a8ece6", icon: "bowl-food" },
];
const BY = Object.fromEntries(HABITS.map(h => [h.id, h])), TIMED = HABITS.filter(h => !h.n), TICKS = HABITS.filter(h => h.n);
const BLOCKS = [   // the app's routine, minutes of the day
  { id: "b01-morning", at: 330, to: 390, name: "Wake up, meditate & 1st meal", h: "meditate" },
  { id: "b02-maths", at: 780, to: 840, name: "Study maths", h: "maths" },
  { id: "b03-physics", at: 840, to: 900, name: "Study physics", h: "physics" },
  { id: "b04-study3", at: 900, to: 960, name: "Study third subject", h: "study3" },
  { id: "b05-work1", at: 960, to: 1020, name: "Work session", h: "work" },
  { id: "b06-cook", at: 1020, to: 1080, name: "Meal plan & cook", h: "meal" },
  { id: "b07-work2", at: 1080, to: 1200, name: "Work or rest", h: "work" },
  { id: "b08-workout", at: 1200, to: 1290, name: "Workout & sprints", h: "workout" },
  { id: "b09-journal", at: 1290, to: 1350, name: "Journal", h: "journal" },
];
const PLAN = [{ id: "wake", at: 330, name: "Wake up" }, ...BLOCKS, { id: "wind", at: 1350, name: "Wind down" }];
const OF = {}; for (const b of BLOCKS) (OF[b.h] ??= []).push(b);   // the blocks of each habit, by time
const TABS = [["hours", "Log hours", "timer"], ["tick", "Tick", "check-circle"], ["week", "Weekly", "calendar-dots"], ["hist", "History", "chart-bar"], ["tasks", "Tasks", "list-checks"]];
const MARKS = [...new Set([0, ...BLOCKS.flatMap(b => [b.at, b.to])])];
const RELOAD = 90;   // minutes between reloads; the timeline holds the changes of the next 2 x RELOAD minutes

// The app's look: black, white ink, 1 mint accent, pastel habits
const G = "#09090a", S1 = "#111113", S3 = "#222226", LINE = "#2b2b31", INK = "#f4f4f1", GRAY = "#8d8d94", MUTED = "#f4f4f18c", ACC = "#b8f5d0", MISS = "#593d3f", DARK = "#0a0a0a";
const FAINT = { color: INK, opacity: 0.15 }, INF = "infinity", LEFT = { maxWidth: INF, frameAlign: "leading", textAlign: "leading" };
const ROOT = { containerBackground: { linear: [G, G] }, tint: ACC, color: INK, lineGap: 3, padding: 4, maxWidth: INF, maxHeight: INF };
const T = (s, font, weight = "regular", o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });

const minsOf = (now, zone) => { const p = {}; for (const { type, value } of formatOf("en-US", { timeZone: zone, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date(now))) p[type] = +value; return (p.hour % 24) * 60 + p.minute; };
const clock = (m, h12) => { const h = Math.floor(m / 60) % 24, mm = String(m % 60).padStart(2, "0"); return h12 ? (h % 12 || 12) + ":" + mm + (h < 12 ? " AM" : " PM") : h + ":" + mm; };
const span = (a, b, h12) => b == null ? clock(a, h12) + " – now" : h12 && (a < 720) === (b < 720) ? clock(a, h12).slice(0, -3) + "–" + clock(b, h12) : clock(a, h12) + "–" + clock(b, h12);
const dur = secs => { const m = Math.floor(secs / 60), h = Math.floor(m / 60); return h && m % 60 ? h + "h " + (m % 60) + "m" : h ? h + "h" : m + "m"; };   // the app's: 40m, 1h 30m, 3h

// All that a picture needs, from the state and the clock. Each day's score is worked out once
const view = ctx => {
  const s = ctx.state, now = ctx.now, zone = ctx.timeZone, today = dayOf(now, zone), t = s.timer, start = s.start ?? START, end = start + LENGTH - 1, scores = {}, h12 = ctx.units?.hours !== 24;
  const base = (id, d) => s.log[d]?.s?.[id] ?? 0;
  const auto = (h, d) => !!h.from && h.from.reduce((a, id) => a + base(id, d), 0) >= h.secs;
  const val = (h, d) => (h.n ? (auto(h, d) ? h.n : s.log[d]?.c?.[h.id] ?? 0) : base(h.id, d));   // a running timer counts once it stops: until then its time runs live
  const part = (h, d) => Math.min(1, val(h, d) / (h.n ?? h.min * 60));
  const score = d => (scores[d] ??= s.log[d] ? Math.round(HABITS.reduce((a, h) => a + part(h, d), 0) / HABITS.length * 1e6) / 1e6 : 0);
  const hit = d => score(d) >= GOAL, n = today - start + 1, over = today > end;
  let hits = 0, missed = 0;
  for (let d = start; d <= Math.min(end, today); d++) if (hit(d)) hits++; else if (d < today) missed++;
  const run = streak(d => (d < start ? undefined : hit(d) ? true : d === today ? undefined : false), today);
  // A block's share of its habit's hours: the logged time fills the habit's blocks in order
  const need = b => Math.min(b.to - b.at, BY[b.h].min) * 60;
  const fill = (b, d = today) => { const list = OF[b.h]; let left = base(b.h, d); for (let i = 0; i < list.length; i++) { const x = list[i], f = i === list.length - 1 ? left : Math.min(need(x), left); if (x === b) return f; left -= f; } return 0; };
  const done = (b, d = today) => { const e = s.log[d]; if (!b.h) return !!e?.a?.[b.id]; const f = e?.b?.[b.id]; if (f === false) return false; if (f) return true; const h = BY[b.h]; return h.n ? part(h, d) >= 1 : fill(b, d) >= need(b); };
  const ticked = d => TICKS.filter(h => part(h, d) >= 1).length;
  // The times that were recorded for a block: its timer runs (each goes to the block of its habit nearest in time), the time of a tick
  const at = ms => minsOf(ms, zone), off = (b, m) => (m < b.at ? b.at - m : m > b.to ? m - b.to : 0);
  const timing = b => { const e = s.log[today] ?? {}, h = BY[b.h];
    if (!h) { const x = e.a?.[b.id]; return typeof x === "number" ? clock(at(x), h12) : null; }
    if (h.n) { const x = e.k?.[h.id]; return part(h, today) >= 1 && x ? clock(at(x), h12) : null; }
    const mine = [...(e.p ?? []), ...(t && t.day === today ? [[t.id, t.at, null]] : [])].filter(p => p[0] === h.id)
      .filter(p => { const m = at(p[1]); return OF[h.id].reduce((a, x) => (off(x, m) < off(a, m) ? x : a)) === b; });
    return mine.length ? span(at(mine[0][1]), mine[mine.length - 1][2] == null ? null : at(mine[mine.length - 1][2]), h12) : null; };
  const sc = score(today), tb = s.tab?.[ctx.family];
  return { s, now, today, t, start, end, base, auto, val, part, score, n, over, hits, missed, run, need, fill, done, ticked, timing, mins: at(now), h12, locale: ctx.locale,
    pct: sc >= 1 ? 100 : Math.floor(sc * 100), undo: !!s.last && s.last.day === today, tab: tb === "plan" ? "tasks" : TABS.some(([id]) => id === tb) ? tb : "hours" };
};
// What to do now: the running timer, else the block now, else the next block, else a habit not done yet
const pick = (v, timerOnly) => {
  if (v.t) return { h: BY[v.t.id], say: "Running" };
  const ok = id => !(timerOnly && BY[id].n) && v.part(BY[id], v.today) < 1;
  const b = BLOCKS.find(b => b.at <= v.mins && v.mins < b.to && ok(b.h)) ?? BLOCKS.find(b => b.at > v.mins && ok(b.h));
  if (b) return b.at <= v.mins ? { h: BY[b.h], b, say: "Now", when: clock(b.at, v.h12) + " – " + clock(b.to, v.h12) } : { h: BY[b.h], b, say: "Next", when: clock(b.at, v.h12) + " – " + clock(b.to, v.h12) };
  const h = HABITS.find(h => ok(h.id));
  return h ? { h, say: "To do" } : null;
};

// Parts, in the app's shapes
const ring = (v, d) => ZStack({ width: d, height: d, label: "Today " + v.pct + "%" },
  Circle({ stroke: S3, lineWidth: 4, width: d - 4, height: d - 4 }),
  Circle({ stroke: ACC, lineWidth: 4, lineCap: "round", trim: [0, Math.max(v.pct / 100, 0.001)], rotation: -90, width: d - 4, height: d - 4, hidden: !(v.pct > 0) }),
  T(v.pct + "%", 13, "semibold", { contentTransition: "numericText" }));
// The 21 days as 1 node: mint when hit, dark red when missed, today as strong as its share of 80%, with a ring
const strip = (v, w, h) => Dots({ columns: LENGTH, gap: 0.3, shape: "rounded", color: ACC, empty: S3, width: w, height: h, frameAlign: "leading",
  today: v.today >= v.start && v.today <= v.end ? v.today - v.start : undefined, label: v.hits + " of " + LENGTH + " days hit",
  data: Array.from({ length: LENGTH }, (_, i) => { const d = v.start + i; if (d > v.today) return 0; const sc = v.score(d); return sc >= GOAL ? ACC : d < v.today ? MISS : Math.min(1, sc / GOAL); }) });
const label = v => (v.over ? LENGTH + "-day routine finished" : v.n < 1 ? "Starts " + sayDay(v.start, v.locale, { month: "short", day: "numeric" }) : LENGTH + "-day routine");
const hero = (v, w) => { const rw = v.over ? 92 : 48;
  return HStack({ spacing: 12, height: 48, width: w },
    VStack({ align: "leading", spacing: 4, ...LEFT }, HStack({ spacing: 2, align: "baseline" }, T(v.over ? v.hits : "Day " + Math.max(v.n, 0), 28, "bold", { accentable: true, contentTransition: "numericText" }), T(v.over ? "/" + LENGTH + " days hit" : "/" + LENGTH, 17, "regular", { color: MUTED })),
      strip(v, w - rw - 12, 10)),
    v.over ? restart() : ring(v, 48)); };
const stats = (v, w) => HStack({ spacing: 8, width: w, height: 46 }, [[v.hits, "days hit"], [v.missed, "missed"], [v.run, "streak"], [v.over ? 0 : LENGTH - Math.max(v.n, 0), "to go"]].map(([n, l], i) =>
  VStack({ align: "leading", spacing: 6, ...LEFT }, T(n, 17, "bold", { color: i === 1 && n ? "#ff9c9c" : INK, contentTransition: "numericText" }), T(l, 15, "regular", { color: GRAY }))));
const bar = (h, p, w) => ZStack({ align: "leading", width: w, height: 4 }, Capsule({ fill: FAINT, width: w, height: 4 }), Capsule({ fill: h.color, width: Math.max(4, p * w), height: 4, hidden: !(p > 0) }));
const live = (v, id, font) => Text({ date: v.t.at - v.base(id, v.t.day) * 1000, style: "timer" }, { font, color: ACC, monospacedDigit: true, fixedSize: true });
const undo = (v, d) => Button({ action: "undo" }, Icon("arrow-bend-up-left", { label: "Undo", font: 17, color: GRAY, width: d, height: d, hidden: !v.undo }));
const restart = () => Button({ action: "restart" }, T("Restart", 15, "semibold", { color: DARK, height: 36, padding: { horizontal: 14 }, background: INK, clip: "capsule" }));
const circ = (on, color, label) => ZStack({ width: 32, height: 32, label }, Circle({ stroke: LINE, lineWidth: 1.5, width: 28, height: 28, hidden: on }), Circle({ fill: color, width: 28, height: 28, hidden: !on }), Icon("check", { font: 17, weight: "bold", color: DARK, hidden: !on }));
// The play button of the app: a ring, filled in the habit's color while it runs
const play = (v, h, d) => { const run = v.t?.id === h.id;
  return Button({ action: "tap", args: { id: h.id, run: !run } }, ZStack({ width: d, height: d, label: (run ? "Stop, " : "Start, ") + h.name },
    Circle({ stroke: LINE, lineWidth: 1.5, width: d - 2, height: d - 2, hidden: run }), Circle({ fill: h.color, width: d, height: d, hidden: !run }),
    Icon(run ? "stop" : "play", { font: 17, style: "fill", color: run ? DARK : INK }))); };

// One row for each screen of the app. ht: the row's fixed height
const ROW = ht => ({ height: ht, spacing: 8, maxWidth: INF });
let fs = 13;   // the size of the rows: set by render for each family
const two = (a, b, o = {}, c = null) => VStack({ align: "leading", spacing: fs > 13 ? 6 : 4, ...LEFT }, T(a, fs, "semibold", o), b, c);
const g15 = (s, o = {}) => T(s, fs, "regular", { color: GRAY, ...o });
const rows = {
  hours: (v, ht, w) => TIMED.map(h => { const c = v.val(h, v.today), run = v.t?.id === h.id, of = " of " + dur(h.min * 60), bw = fs > 13 ? 60 : 54, cw = w - 20 - 8 - 8 - bw - 8 - 32 - 4;
    return HStack(ROW(ht), Icon(h.icon, { font: 17, color: h.color, width: 20 }),
      two(h.name, run ? HStack({ spacing: 0 }, live(v, h.id, fs), g15(of)) : g15(dur(c) + of), {}, bar(h, v.part(h, v.today), cw)),
      Button({ action: "add", args: { id: h.id, at: c } }, T("+15m", fs, "semibold", { label: "Add 15 minutes to " + h.name, color: GRAY, width: bw, height: 32, border: { color: LINE, width: 1 }, cornerRadius: 10 })),
      play(v, h, 32)); }),
  // The 5 daily tasks. The study, work and workout ones tick themselves once their hours are logged
  tick: (v, ht) => TICKS.map(h => { const c = v.val(h, v.today), on = c >= h.n, st = streak(d => (v.part(h, d) >= 1 ? true : d === v.today ? undefined : false), v.today);
    const got = h.from ? h.from.reduce((a, id) => a + v.base(id, v.today), 0) : 0;
    return HStack(ROW(ht), Icon(h.icon, { font: 17, color: h.color, width: 20 }),
      two(h.name, g15((on ? "Done today" : h.from ? dur(got) + " of " + dur(h.secs) : h.n > 1 ? c + "/" + h.n + " today" : "Not yet today") + " · Streak " + st)),
      Button({ action: "tap", args: { id: h.id, n: c } }, h.n > 1 && !on ? ZStack({ width: 32, height: 32, label: "Add 1, " + h.name + ", " + c + " of " + h.n }, Circle({ stroke: LINE, lineWidth: 1.5, width: 28, height: 28 }), Icon("plus", { font: 17, weight: "bold", color: INK }))
        : circ(on, h.color, (on ? "Done, " : "Not done, ") + h.name))); }),
  week: (v, ht) => { const mon = v.today - (partsOf(v.today).weekday + 6) % 7, days = Array.from({ length: 7 }, (_, i) => mon + i);
    return HABITS.map(h => { const hits = days.filter(d => d <= v.today && v.part(h, d) >= 1).length, secs = h.n ? 0 : days.reduce((a, d) => a + v.base(h.id, d), 0);
      return HStack(ROW(ht), two(h.name, g15(hits + "/7 days" + (h.n ? "" : " · " + dur(secs)))),
        Dots({ data: days.map(d => (d > v.today ? 0 : v.part(h, d))), columns: 7, gap: 0.3, shape: "rounded", color: h.color, empty: S3, today: v.today - mon, width: 112, label: h.name + ", " + hits + " of 7 days this week" })); }); },
  // Each day: the hours logged, and how many of the 5 daily tasks were done
  hist: (v, ht) => Array.from({ length: 14 }, (_, i) => { const d = v.today - i, tot = TIMED.reduce((a, h) => a + v.base(h.id, d), 0), k = v.ticked(d);
    return HStack(ROW(ht), two(i === 0 ? "Today" : i === 1 ? "Yesterday" : sayDay(d, v.locale), g15(tot ? dur(tot) + " logged" : "Nothing logged")),
      VStack({ align: "trailing", spacing: 5, width: 64 }, T(k + "/" + TICKS.length, fs, "semibold", { color: k === TICKS.length ? ACC : k ? INK : MUTED, monospacedDigit: true }),
        Dots({ data: TICKS.map(h => (v.part(h, d) >= 1 ? 1 : 0)), columns: TICKS.length, gap: 0.3, shape: "rounded", color: ACC, empty: S3, width: 56, label: k + " of " + TICKS.length + " tasks done" }))); }),
  // Today's routine, filled in from what was recorded: the times of the timers and ticks in mint, else the planned time
  tasks: (v, ht) => PLAN.map(b => { const on = v.done(b), h = BY[b.h], when = v.timing(b), now = !on && b.at <= v.mins && v.mins < (b.to ?? b.at + 30);
    const prog = !h ? "" : " · " + (h.n ? v.val(h, v.today) + "/" + h.n : dur(v.fill(b)) + "/" + dur(v.need(b)));
    return HStack(ROW(ht), two(b.name, g15((when ?? (now ? "Now" : clock(b.at, v.h12))) + prog, { color: when || now ? ACC : GRAY }), { color: on ? MUTED : INK }),
      Button({ action: "block", args: { id: b.id, on: !on } }, circ(on, ACC, (on ? "Done, " : "Not done, ") + b.name))); }),
};
// The app's tabs as icons; the one that is open is white
const tabs = (v, w) => { const n = TABS.length, tw = Math.floor((w - 32 - 12 - 4 * (n - 1) - 4) / n);
  return HStack({ spacing: 0, width: w, height: 36 }, HStack({ spacing: 4, width: tw * n + 4 * (n - 1) + 4, height: 36, padding: 2, background: S1, cornerRadius: 12, border: { color: LINE, width: 1 } }, TABS.map(([id, name, icon]) =>
  Button({ action: "tab", args: { tab: id } }, Icon(icon, { font: 17, color: v.tab === id ? DARK : GRAY, label: name + (v.tab === id ? ", open" : ""), width: tw, height: 32, background: v.tab === id ? INK : undefined, cornerRadius: 10 })))), Spacer({ minLength: 0 }), undo(v, 32)); };
const screen = (v, ht, w) => List({ id: v.tab, spacing: 0 }, rows[v.tab](v, ht, w));
// The app's "Now" line: the block now and its button
const now = (v, f, w) => { const h = f?.h, run = f?.say === "Running", tick = h?.n;
  return HStack({ spacing: 12, height: 44, width: w },
    VStack({ align: "leading", spacing: 2, ...LEFT }, T(v.over ? "Challenge over" : run ? h.name : f ? f.say + (f.when ? " · " + f.when : "") : "Routine", 13, "regular", { color: ACC }),
      run ? live(v, h.id, 15) : T(v.over ? "Start a new round" : f ? f.b?.name ?? h.name : "Every block is done", 15, "semibold", { ...LEFT, minScale: 0.75 })),
    v.over ? restart() : Button({ action: "focus", args: { id: h?.id ?? "" } }, ZStack({ width: 44, height: 44, hidden: !h, label: !h ? "All done" : (run ? "Stop " : tick ? "Done, " : "Start ") + h.name },
      Circle({ stroke: LINE, lineWidth: 1.5, width: 42, height: 42, hidden: run }), Circle({ fill: h?.color ?? ACC, width: 44, height: 44, hidden: !run }),
      Icon(run ? "stop" : tick ? (h.n > 1 ? "plus" : "check") : "play", { font: 17, style: "fill", weight: "bold", color: run ? DARK : INK }))),
    undo(v, 32)); };

widget = {
  layout: 2,
  initialState: { start: null, log: {}, timer: null, last: null, tab: {} },   // log: {day: {s: {id: seconds}, c: {id: ticks}, b: {block: done}, a: {wake|wind: time}, k: {id: time ticked}, p: [[id, from, to]]}}. timer: {id, at, day}
  refreshMinutes: RELOAD,
  actions: {
    tap(ctx, a) {
      const s = ctx.state, today = dayOf(ctx.now, ctx.timeZone), h = BY[a.id]; if (!h) return;
      if (h.n) { const v = view(ctx), c = v.val(h, today); if (c !== a.n || v.auto(h, today)) return; keep(s, today); const e = day(s, today); e.c[h.id] = c >= h.n ? 0 : c + 1; if (e.c[h.id] >= h.n) (e.k ??= {})[h.id] = ctx.now; }
      else {
        if ((s.timer?.id === h.id) === a.run) return;   // a tap on an old picture
        keep(s, today, s.timer?.day);
        if (s.timer) { const t = s.timer, e = day(s, t.day); e.s[t.id] = (e.s[t.id] ?? 0) + Math.max(0, Math.round((ctx.now - t.at) / 1000)); (e.p ??= []).push([t.id, t.at, ctx.now]); if (e.p.length > 30) e.p.shift(); s.timer = null; }
        if (a.run) s.timer = { id: h.id, at: ctx.now, day: today };
      }
      for (const k of Object.keys(s.log)) if (+k < today - 60) delete s.log[k];
    },
    add(ctx, a) {   // +15m, as in the app
      const s = ctx.state, today = dayOf(ctx.now, ctx.timeZone), h = BY[a.id]; if (!h || h.n) return;
      const c = s.log[today]?.s?.[h.id] ?? 0; if (c !== a.at) return; keep(s, today); day(s, today).s[h.id] = c + 900;
    },
    block(ctx, a) {   // a block or the wake and wind-down marks, done or not. A block of a tick habit sets the ticks, as in the app
      const s = ctx.state, today = dayOf(ctx.now, ctx.timeZone), b = PLAN.find(x => x.id === a.id), v = view(ctx); if (!b || v.done(b) === a.on) return;
      const h = BY[b.h]; if (h?.n && v.auto(h, today)) return;
      keep(s, today); const e = day(s, today);
      if (!b.h) (e.a ??= {})[b.id] = a.on ? ctx.now : false;
      else if (h.n) { e.c[h.id] = a.on ? h.n : 0; if (a.on) (e.k ??= {})[h.id] = ctx.now; if (e.b) delete e.b[b.id]; }
      else (e.b ??= {})[b.id] = a.on;
    },
    tab(ctx, a) { if (TABS.some(([id]) => id === a.tab)) ctx.state.tab = { ...ctx.state.tab, [ctx.family]: a.tab }; },
    focus(ctx, a = {}) {   // the button of the "Now" line and the control: stop the timer, or start or tick what is now
      const v = view(ctx), f = pick(v, a.timer);
      if (!f || (a.id && a.id !== f.h.id)) return;
      widget.actions.tap(ctx, f.h.n ? { id: f.h.id, n: v.val(f.h, v.today) } : { id: f.h.id, run: !v.t });
    },
    undo(ctx) {
      const s = ctx.state, l = s.last; if (!l || l.day !== dayOf(ctx.now, ctx.timeZone)) return;
      for (const [d, e] of Object.entries(l.log)) { if (e) s.log[d] = e; else delete s.log[d]; }
      Object.assign(s, { timer: l.timer, start: l.start, last: null });
    },
    restart(ctx) {
      const s = ctx.state, today = dayOf(ctx.now, ctx.timeZone); if ((s.start ?? START) + LENGTH - 1 >= today) return;
      s.last = { day: today, start: s.start, timer: s.timer, log: {} }; s.start = today;
    },
  },
  timeline(ctx) {   // a picture at each start and end of a block and at midnight, for the next 2 reloads only: fewer pictures to draw after a tap
    const m = minsOf(ctx.now, ctx.timeZone), zero = ctx.now - (ctx.now % 60000) - m * 60000;
    return [0, 1440].flatMap(o => MARKS.map(x => x + o)).filter(x => x > m && x <= m + 2 * RELOAD).sort((a, b) => a - b).map(x => ({ at: zero + x * 60000 + 1000, state: {} }));
  },
  relevantNow(ctx) { return !!ctx.state.timer; },
  render(ctx) {
    const v = view(ctx), f = pick(v), w = ctx.width - 40, H = ctx.height, fam = ctx.family;
    if (fam === "small") return VStack({ ...ROOT, align: "leading", spacing: 0 },
      T(v.over ? LENGTH + " days done" : "Day " + Math.max(v.n, 0) + " of " + LENGTH, 13, "regular", { color: GRAY }), T(v.pct + "%", 34, "bold", { contentTransition: "numericText", accentable: true }), Spacer({ minLength: 0 }),
      T(v.over ? v.hits + " of " + LENGTH + " days hit" : v.t ? BY[v.t.id].name : f ? f.h.name : "All done today", 13, "semibold",
        { ...LEFT, minScale: 0.75, padding: { bottom: 8 }, color: v.t && !v.over ? ACC : INK }),
      HStack({ spacing: 8, margin: { horizontal: -4, bottom: -4 } }, v.over ? restart() : Button({ action: "focus", args: { id: f?.h.id ?? "" } },
        T(!f ? "Done" : f.say === "Running" ? "Stop" : !f.h.n ? "Start" : f.h.n > 1 ? "Add 1" : "Done", 15, "semibold", { color: DARK, height: 36, maxWidth: INF, background: f?.say === "Running" ? f.h.color : INK, clip: "capsule", hidden: !f })), undo(v, 36)));
    if (fam === "medium") return VStack({ ...ROOT, align: "leading", spacing: 0 }, T(label(v), 15, "regular", { color: GRAY }), Spacer({ minLength: 4 }), hero(v, w), Spacer({ minLength: 8 }), now(v, f, w));
    // large and extra large: the app, its hero on top, then its screens as tabs
    const xl = fam === "extraLarge", top = xl ? 48 + 12 + 46 + 12 + 44 + 12 + 36 + 6 : 48 + 10 + 36 + 6, ht = Math.floor((H - 40 - top - 24) / (xl ? 5 : 4) * 10) / 10;
    fs = xl ? 15 : 13;
    return VStack({ ...ROOT, align: "leading", spacing: 0 }, hero(v, w), Spacer({ minLength: xl ? 12 : 10, maxHeight: xl ? 12 : 10 }),
      xl ? VStack({ spacing: 12 }, stats(v, w), now(v, f, w), Spacer({ minLength: 0, maxHeight: 0 })) : null, tabs(v, w), Spacer({ minLength: 6, maxHeight: 6 }), screen(v, ht, w));
  },
  lockScreen: {
    circular: ctx => { const v = view(ctx); return Gauge({ value: Math.min(v.pct, GOAL * 100), max: GOAL * 100, valueLabel: v.pct + "%", label: v.over ? "Done" : "Day " + Math.max(v.n, 0), style: "circularCapacity" }); },
    rectangular: ctx => { const v = view(ctx); return VStack({ align: "leading", spacing: 0, maxWidth: INF, frameAlign: "leading" },
      Text(v.over ? LENGTH + " days done" : "Day " + Math.max(v.n, 0) + " of " + LENGTH, { font: 15, weight: "semibold", lineLimit: 1 }),
      Text(v.t ? BY[v.t.id].name : v.pct + "% today", { font: 15, lineLimit: 1, minScale: 0.6 }),
      v.t ? Text({ date: v.t.at - v.base(v.t.id, v.t.day) * 1000, style: "timer" }, { font: 15, lineLimit: 1 }) : Progress({ value: Math.min(v.pct, GOAL * 100), total: GOAL * 100 })); },
    inline: ctx => { const v = view(ctx); return Text(v.over ? LENGTH + " days · " + v.hits + " hit" : "Day " + Math.max(v.n, 0) + " of " + LENGTH + " · " + v.pct + "%", { lineLimit: 1 }); },
  },
  control: ctx => { const v = view(ctx); return v.t ? { title: "Stop timer", value: BY[v.t.id].name.slice(0, 14), icon: "stop", action: "focus", args: { timer: true } }
    : { title: "Start timer", value: ("Day " + Math.max(v.n, 0) + " of " + LENGTH).slice(0, 14), icon: "play", action: "focus", args: { timer: true } }; },
  leftOut: { small: ["tap", "add", "block", "tab"], medium: ["tap", "add", "block", "tab"], large: ["focus"] },
};
// The log of a day, made when it is first written; the undo keeps the days that a tap changes
const day = (s, d) => { const e = (s.log[d] ??= { s: {}, c: {} }); e.s ??= {}; e.c ??= {}; return e; };
const keep = (s, ...days) => { s.last = { day: days[0], start: s.start, timer: s.timer, log: Object.fromEntries([...new Set(days.filter(d => d != null))].map(d => [d, s.log[d] ? JSON.parse(JSON.stringify(s.log[d])) : null])) }; };
