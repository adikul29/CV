// Routine tracker: the 21-day challenge. Today's % (a day counts at 80%), 1 bar for each of the 21 days, the routine block now, and each habit with its timer or ticks.
// The routine and the habits are those of the Routine tracker app. The widget keeps its own log by day in ctx.state.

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

// The challenge: Dec 13 to Jan 2. Ids stay, so the log keeps its values when names change.
const START = dayAt(2026, 12, 13), LENGTH = 21, GOAL = 0.8;
const HABITS = [   // in the order of the day. min: minutes to log a day. n: ticks a day
  { id: "meditate", name: "Meditate", min: 20, color: "#d4c4ff" },
  { id: "maths", name: "Maths", min: 60, color: "#ffc9a8" },
  { id: "physics", name: "Physics", min: 60, color: "#ffc9a8" },
  { id: "study3", name: "Third subject", min: 60, color: "#ffc9a8" },
  { id: "work", name: "Work", min: 180, color: "#b9d7ff" },
  { id: "cook", name: "Cook 1 meal", n: 1, color: "#a8ece6" },
  { id: "workout", name: "Workout", min: 90, color: "#b8f5d0" },
  { id: "journal", name: "Journal", min: 30, color: "#d4c4ff" },
  { id: "shake", name: "Protein shakes", n: 2, color: "#a8ece6" },
  { id: "eggs", name: "Eggs", n: 4, color: "#f6e7a1" },
  { id: "mealcheck", name: "Meals on plan", n: 1, color: "#a8ece6" },
  { id: "nophone", name: "No phone till 3 PM", n: 1, color: "#ffc2d6" },
];
const BY = Object.fromEntries(HABITS.map(h => [h.id, h]));
const BLOCKS = [   // minutes of the day
  { at: 330, to: 390, name: "Wake & meditate", id: "meditate" },
  { at: 780, to: 840, name: "Study maths", id: "maths" },
  { at: 840, to: 900, name: "Study physics", id: "physics" },
  { at: 900, to: 960, name: "Third subject", id: "study3" },
  { at: 960, to: 1020, name: "Work session", id: "work" },
  { at: 1020, to: 1080, name: "Meal plan & cook", id: "cook" },
  { at: 1080, to: 1200, name: "Work or rest", id: "work" },
  { at: 1200, to: 1290, name: "Workout & sprints", id: "workout" },
  { at: 1290, to: 1350, name: "Journal", id: "journal" },
];

// The look of the app: black, white ink, 1 mint accent, pastel habits
const G = "#09090a", INK = "#f4f4f1", GRAY = "#f4f4f1b3", MUTED = "#f4f4f18c", TINT = "#b8f5d0", MISS = "#ff9c9c";
const FAINT = { color: INK, opacity: 0.15 }, LATER = { color: INK, opacity: 0.25 }, INF = "infinity";
const LEFT = { maxWidth: INF, frameAlign: "leading", textAlign: "leading" };
const ROOT = { containerBackground: { linear: [G, G] }, tint: TINT, color: INK, lineGap: 3, padding: 4, maxWidth: INF, maxHeight: INF };
const T = (s, font, weight = "regular", o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });

const minsOf = (now, zone) => { const p = {}; for (const { type, value } of formatOf("en-US", { timeZone: zone, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date(now))) p[type] = +value; return (p.hour % 24) * 60 + p.minute; };
const clock = (m, h12) => { const h = Math.floor(m / 60) % 24, mm = m % 60; return h12 ? (h % 12 || 12) + (mm ? ":" + String(mm).padStart(2, "0") : "") + (h < 12 ? " AM" : " PM") : h + ":" + String(mm).padStart(2, "0"); };
const dur = secs => { const m = Math.floor(secs / 60); return m < 60 ? m + "m" : Math.floor(m / 60) + "h" + (m % 60 ? String(m % 60).padStart(2, "0") : ""); };   // 40m, 1h30, 3h

// All that a picture needs, from the state and the clock
const view = ctx => {
  const s = ctx.state, now = ctx.now, today = dayOf(now, ctx.timeZone), t = s.timer, start = s.start ?? START, end = start + LENGTH - 1;
  const base = (id, d) => s.log[d]?.s?.[id] ?? 0;
  const val = (h, d) => (h.n ? s.log[d]?.c?.[h.id] ?? 0 : base(h.id, d));   // a running timer counts once it stops: until then its time runs live
  const part = (h, d) => Math.min(1, val(h, d) / (h.n ?? h.min * 60));
  const score = d => Math.round(HABITS.reduce((a, h) => a + part(h, d), 0) / HABITS.length * 1e6) / 1e6;
  const hit = d => score(d) >= GOAL;
  const sc = score(today), n = today - start + 1, over = today > end;
  const hits = Array.from({ length: LENGTH }, (_, i) => start + i).filter(d => d <= today && hit(d)).length;
  const run = streak(d => (d < start ? undefined : hit(d) ? true : d === today ? undefined : false), today);
  const label = over ? LENGTH + " days done" : n < 1 ? "Starts " + sayDay(start, ctx.locale, { month: "short", day: "numeric" }) : "Day " + n + " of " + LENGTH;
  return { s, now, today, t, start, end, base, val, part, score, n, over, hits, run, label, mins: minsOf(now, ctx.timeZone), h12: ctx.units?.hours === 12, locale: ctx.locale,
    pct: sc >= 1 ? 100 : Math.floor(sc * 100), undo: !!s.last && s.last.day === today };
};
// What to do now: the running timer, else the block now, else the next block, else a habit not done yet
const pick = (v, timerOnly) => {
  if (v.t) return { h: BY[v.t.id], say: "Running" };
  const ok = id => !(timerOnly && BY[id].n) && v.part(BY[id], v.today) < 1;
  const b = BLOCKS.find(b => b.at <= v.mins && v.mins < b.to && ok(b.id)) ?? BLOCKS.find(b => b.at > v.mins && ok(b.id));
  if (b) return b.at <= v.mins ? { h: BY[b.id], b, say: "Now", when: "till " + clock(b.to, v.h12) } : { h: BY[b.id], b, say: "Next", when: "at " + clock(b.at, v.h12) };
  const h = HABITS.find(h => ok(h.id));
  return h ? { h, say: "To do" } : null;
};

// Parts
const strip = (v, w, h) => { const bw = Math.max(3, Math.round(w / LENGTH * 0.6)), gap = (w - LENGTH * bw) / (LENGTH - 1);
  return HStack({ spacing: gap, align: "bottom", width: w, height: h, label: v.hits + " of " + LENGTH + " days hit" }, Array.from({ length: LENGTH }, (_, i) => {
    const d = v.start + i, sc = d > v.today ? 0 : v.score(d), fill = d > v.today ? LATER : sc >= GOAL ? TINT : d === v.today ? INK : MISS;
    return ZStack({ align: "bottom", width: bw, height: h }, Capsule({ fill, width: bw, height: Math.max(bw, Math.min(1, sc / GOAL) * h) })); })); };
const ring = (h, p, icon, label, color, d) => ZStack({ width: d + 3, height: d + 3, label },
  Circle({ stroke: FAINT, lineWidth: 3, width: d, height: d }),
  Circle({ stroke: h.color, lineWidth: 3, lineCap: "round", trim: [0, Math.max(p, 0.001)], rotation: -90, width: d, height: d, hidden: !(p > 0) }),
  icon ? Icon(icon, { font: 17, style: "fill", color }) : null);
const amount = (v, h, font, done) => {
  if (h.n === 1) return null;
  const of = h.n ? " of " + h.n : " / " + dur(h.min * 60), o = { color: done ? MUTED : GRAY, monospacedDigit: true };
  if (v.t?.id === h.id) return HStack({ spacing: 0 }, Text({ date: v.t.at - v.base(h.id, v.t.day) * 1000, style: "timer" }, { font, ...o, color: TINT, fixedSize: true }), T(of, font, "regular", o));
  return T((h.n ? v.val(h, v.today) : dur(v.val(h, v.today))) + of, font, "regular", o);
};
const row = (v, f, h, ht, d) => {
  const run = v.t?.id === h.id, p = v.part(h, v.today), done = p >= 1 && !run, c = v.val(h, v.today);
  const icon = run ? "stop" : !h.n ? "play" : done ? "check" : h.n > 1 ? "plus" : null, say = run ? "Stop, " : !h.n ? "Start, " : done ? "Done, " : h.n > 1 ? "Add 1, " : "Not done, ";
  return Button({ action: "tap", args: h.n ? { id: h.id, n: c } : { id: h.id, run: !run } }, HStack({ height: ht, spacing: 12, maxWidth: INF },
    T(h.name, 15, "semibold", { ...LEFT, color: done ? MUTED : f?.h === h ? TINT : INK }), amount(v, h, 15, done), ring(h, p, icon, say + h.name, run ? TINT : done ? h.color : INK, d)));
};
const undo = (v, d) => Button({ action: "undo" }, Icon("arrow-bend-up-left", { label: "Undo", font: 17, color: GRAY, width: d, height: d, border: { color: FAINT, width: 1 }, clip: "circle", hidden: !v.undo }));
const quiet = (label, action) => Button({ action }, T(label, 15, "semibold", { height: 32, padding: { horizontal: 12 }, border: { color: { color: INK, opacity: 0.25 }, width: 1 }, clip: "capsule" }));
// The main button: it acts on what pick() shows. Small: words. Medium: a filled disc in the ring of that habit
const restart = o => Button({ action: "restart" }, T("Restart", 15, "semibold", { color: G, height: 36, padding: { horizontal: 16 }, background: INK, clip: "capsule", ...o }));
const main = (v, f) => {
  if (v.over) return restart({ maxWidth: INF, padding: { horizontal: 8 } });
  const h = f?.h, run = f?.say === "Running";
  return Button({ action: "focus", args: { id: h?.id ?? "" } }, T(!h ? "Done" : run ? "Stop" : !h.n ? "Start" : h.n > 1 ? "Add 1" : "Done", 15, "semibold",
    { color: G, height: 36, maxWidth: INF, padding: { horizontal: 8 }, minScale: 0.8, background: run ? TINT : INK, clip: "capsule", hidden: !h }));
};
const disc = (v, f) => { const h = f?.h, run = f?.say === "Running", p = h ? v.part(h, v.today) : 1;
  return Button({ action: "focus", args: { id: h?.id ?? "" } }, ZStack({ width: 48, height: 48, hidden: !h },
    Circle({ stroke: FAINT, lineWidth: 4, width: 44, height: 44 }),
    Circle({ stroke: h?.color ?? TINT, lineWidth: 4, lineCap: "round", trim: [0, Math.max(p, 0.001)], rotation: -90, width: 44, height: 44, hidden: !(p > 0) }),
    Circle({ fill: run ? TINT : INK, width: 32, height: 32 }),
    Icon(!h ? "check" : run ? "stop" : !h.n ? "play" : h.n > 1 ? "plus" : "check", { font: 17, style: "fill", color: G, label: !h ? "All done" : (run ? "Stop " : !h.n ? "Start " : h.n > 1 ? "Add 1, " : "Done, ") + h.name }))); };
const hero = (v, w) => { const cw = w - 120;
  return HStack({ spacing: 16, height: 59, align: "top" },
    VStack({ align: "leading", spacing: 0, width: 104 }, T("Today", 15, "regular", { color: GRAY }), T(v.pct + "%", 34, "bold", { contentTransition: "numericText", accentable: true })),
    VStack({ align: "leading", spacing: 4, width: cw }, HStack({ width: cw }, T(v.over ? v.hits + " of " + LENGTH + " days hit" : v.label, 13, "regular", { color: GRAY }), Spacer(),
      T(v.run > 0 ? "Streak " + v.run : "Goal " + GOAL * 100 + "%", 13, "regular", { color: MUTED })), strip(v, cw, 39))); };
// The day from 5:30 AM to 10:30 PM: each block in its habit's color, solid when done. The block now stands taller, in white until it is done
const plan = (v, w) => { const a = BLOCKS[0].at, z = BLOCKS.at(-1).to, x = m => (m - a) / (z - a) * w;
  return ZStack({ align: "topLeading", width: w, height: 16, label: "Today's routine" }, Capsule({ fill: FAINT, width: w, height: 8, offset: { x: 0, y: 4 } }),
    BLOCKS.map(b => { const done = v.part(BY[b.id], v.today) >= 1, now = b.at <= v.mins && v.mins < b.to;
      return Capsule({ fill: done ? BY[b.id].color : now ? INK : { color: BY[b.id].color, opacity: 0.4 }, width: x(b.to) - x(b.at) - 2, height: now ? 16 : 8, offset: { x: x(b.at) + 1, y: now ? 0 : 4 } }); })); };

widget = {
  layout: 2,
  initialState: { start: null, log: {}, timer: null, last: null },   // log: {day: {s: {id: seconds}, c: {id: ticks}}}. timer: {id, at, day}
  refreshMinutes: 360,
  actions: {
    tap(ctx, a) {
      const s = ctx.state, today = dayOf(ctx.now, ctx.timeZone), h = BY[a.id]; if (!h) return;
      const day = d => (s.log[d] ??= { s: {}, c: {} }), keep = days => ({ day: today, start: s.start, timer: s.timer, log: Object.fromEntries([...new Set(days)].map(d => [d, s.log[d] ? JSON.parse(JSON.stringify(s.log[d])) : null])) });
      if (h.n) { const c = s.log[today]?.c?.[h.id] ?? 0; if (c !== a.n) return; s.last = keep([today]); day(today).c[h.id] = c >= h.n ? 0 : c + 1; }
      else {
        if ((s.timer?.id === h.id) === a.run) return;   // a tap on an old picture
        s.last = keep([today, s.timer?.day ?? today]);
        if (s.timer) { const t = s.timer, e = day(t.day); e.s[t.id] = (e.s[t.id] ?? 0) + Math.max(0, Math.round((ctx.now - t.at) / 1000)); s.timer = null; }
        if (a.run) s.timer = { id: h.id, at: ctx.now, day: today };
      }
      for (const k of Object.keys(s.log)) if (+k < today - 60) delete s.log[k];
    },
    focus(ctx, a = {}) {   // the main button and the control: stop the timer, or start or tick what is now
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
  timeline(ctx) {   // a picture at each start and end of a block, and at midnight
    const m = minsOf(ctx.now, ctx.timeZone), zero = ctx.now - (ctx.now % 60000) - m * 60000, marks = [...new Set([0, ...BLOCKS.flatMap(b => [b.at, b.to])])];
    return [0, 1440].flatMap(o => marks.map(x => x + o)).filter(x => x > m && x <= m + 780).sort((a, b) => a - b).map(x => ({ at: zero + x * 60000 + 1000, state: {} }));
  },
  relevantNow(ctx) { return !!ctx.state.timer; },
  render(ctx) {
    const v = view(ctx), f = pick(v), W = ctx.width, H = ctx.height, fam = ctx.family;
    const focusName = f ? f.b?.name ?? f.h.name : v.over ? v.hits + " of " + LENGTH + " days hit" : "Day " + v.n + " counts";
    const focusSay = v.over ? "Challenge over" : f ? f.say + (f.when ? " · " + f.when : "") : "All done today";
    if (fam === "small") return VStack({ ...ROOT, align: "leading", spacing: 0 },
      T(v.label, 13, "regular", { color: GRAY }), T(v.pct + "%", 34, "bold", { contentTransition: "numericText", accentable: true }), Spacer({ minLength: 0 }),
      T(v.over ? v.hits + " of " + LENGTH + " days hit" : v.t ? BY[v.t.id].name : f ? (f.say === "To do" ? "" : f.say + " · ") + f.h.name : "All done today", 13, "semibold",
        { ...LEFT, minScale: 0.75, padding: { bottom: 8 }, color: v.t && !v.over ? TINT : INK }),   // running: its name in mint over the mint Stop button
      HStack({ spacing: 8, margin: { horizontal: -4, bottom: -4 } }, main(v, f), undo(v, 36)));
    // medium: large's top, and under it what is now, with its ring as the button
    if (fam === "medium") { const h = f?.h, of = h && !h.n ? " · " + dur(v.val(h, v.today)) + " / " + dur(h.min * 60) : h?.n > 1 ? " · " + v.val(h, v.today) + " of " + h.n : "";
      return VStack({ ...ROOT, align: "leading", spacing: 0 }, hero(v, W - 40), Spacer({ minLength: 8 }),
        HStack({ spacing: 8, height: 48 },
          VStack({ align: "leading", spacing: 4, maxWidth: INF }, T(v.over || !f || v.t ? focusSay : focusSay + of, 13, "regular", { color: GRAY }),
            v.t && !v.over ? HStack({ spacing: 6 }, T(BY[v.t.id].name, 15, "semibold"), Text({ date: v.t.at - v.base(v.t.id, v.t.day) * 1000, style: "timer" }, { font: 15, color: TINT, monospacedDigit: true, fixedSize: true }))
              : T(v.over ? "Start a new round" : focusName, 15, "semibold", { ...LEFT, minScale: 0.8 })),
          v.over ? restart({ margin: { bottom: -4 } }) : disc(v, f), undo(v, 36), Spacer({ minLength: 0, maxWidth: 0, margin: { trailing: -4 } }))); }
    // large and extra large: the hero and the 21 days on top, then every habit as a row that starts, stops or ticks it
    const xl = fam === "extraLarge", top = 59 + (xl ? 64 : 12), ht = Math.floor((H - 40 - top - (xl ? 0 : 32)) / (xl ? 12 : 6) * 10) / 10;
    const rows = HABITS.map(h => row(v, f, h, ht, Math.min(29, Math.floor(ht - 8.5))));
    if (xl) return VStack({ ...ROOT, align: "leading", spacing: 8 }, hero(v, W - 40),
      VStack({ spacing: 0, height: 48 }, HStack({ height: 32, spacing: 8 }, T(focusSay === "All done today" || v.over ? focusSay : focusSay.replace(/^(\w+)/, "$1 · " + focusName), 15, "semibold", { ...LEFT, minScale: 0.8 }),
        v.over ? quiet("New " + LENGTH + " days", "restart") : null, undo(v, 32)), plan(v, W - 40)),
      List({ id: "habits", spacing: 0 }, rows));
    return VStack({ ...ROOT, align: "leading", spacing: 12 }, hero(v, W - 40),
      ZStack({ align: "topTrailing", maxWidth: INF, maxHeight: INF },
        List({ id: "habits", spacing: 0 }, Header({ height: 32, padding: { trailing: 40 } }, v.over ? quiet("New " + LENGTH + " days", "restart")
          : T(f ? f.say + " · " + focusName : "All done today", 15, "semibold", { ...LEFT, minScale: 0.75 })), rows), undo(v, 32)));
  },
  lockScreen: {
    circular: ctx => { const v = view(ctx); return Gauge({ value: Math.min(v.pct, GOAL * 100), max: GOAL * 100, valueLabel: v.pct + "%", label: v.over ? "Done" : "Day " + Math.max(v.n, 0), style: "circularCapacity" }); },
    rectangular: ctx => { const v = view(ctx); return VStack({ align: "leading", spacing: 0, maxWidth: INF, frameAlign: "leading" },
      Text(v.label, { font: 15, weight: "semibold", lineLimit: 1 }),
      Text(v.t ? BY[v.t.id].name : v.pct + "% today", { font: 15, lineLimit: 1, minScale: 0.6 }),
      v.t ? Text({ date: v.t.at - v.base(v.t.id, v.t.day) * 1000, style: "timer" }, { font: 15, lineLimit: 1 }) : Progress({ value: Math.min(v.pct, GOAL * 100), total: GOAL * 100 })); },
    inline: ctx => { const v = view(ctx); return Text(v.over ? LENGTH + " days · " + v.hits + " hit" : v.label + " · " + v.pct + "%", { lineLimit: 1 }); },
  },
  control: ctx => { const v = view(ctx); return v.t ? { title: "Stop timer", value: BY[v.t.id].name.slice(0, 14), icon: "stop", action: "focus", args: { timer: true } }
    : { title: "Start timer", value: v.label.slice(0, 14), icon: "play", action: "focus", args: { timer: true } }; },
  leftOut: { small: ["tap"], medium: ["tap"], large: ["focus"], extraLarge: ["focus"] },
};
