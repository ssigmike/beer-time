// Beer Time – game engine: the exact rules of docs/GDD.md §4, driven by math/config.json.
// Pure logic (no rendering, no I/O). The same module runs on the server and in the browser demo.
//
// Units: every amount is an integer in hundredths of the base bet ("x100"): 245 = 2.45x the bet.
// With bets in multiples of 0.20 credits all amounts convert to whole cents (see toCents).
//
// A round result is a complete log of what happened, in the order it happened, so the client can
// animate it step by step and a validator can replay it (engine/validate.js).

export const SYMBOLS = ['H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4', 'SC', 'MM', 'GC'];
const H1 = 0, SC = 8, MM = 9, GC = 10, NPAY = 8;
export const COLS = 6;
export const ROWS = 5;
const MODES = ['base', 'hunt', 'fs', 'hh'];

// ------------------------------------------------------------------ config -> tables
export function compile(cfg) {
  const cum = (w) => {
    const c = [];
    let a = 0;
    for (const x of w) { if (!(x >= 0)) throw new Error('negative weight'); a += x; c.push(a); }
    if (!(a > 0)) throw new Error('empty weight table');
    return { cum: c, tot: a };
  };
  const pay = SYMBOLS.slice(0, NPAY).map((s) => {
    const row = new Array(COLS * ROWS + 1).fill(0);
    for (let k = 0; k <= COLS * ROWS; k++)
      cfg.payTiers.forEach((t, i) => { if (k >= t) row[k] = Math.round(cfg.paytable[s][i] * 100); });
    return row;
  });
  for (const row of pay) for (const p of row) if (p % 5) throw new Error('paytable values must be multiples of 0.05');
  const modes = {};
  for (const m of MODES) {
    const w = SYMBOLS.map((s) => Math.round(cfg.weights[m][s] ?? 0));
    modes[m] = {
      name: m,
      all: cum(w),
      noscat: cum(w.map((x, i) => (i === SC ? 0 : x))),
      lastcall: cum(w.map((x, i) => (i === SC || i === GC ? 0 : x))),
      mug: cum(cfg.mugValueWeights[m]),
      mugVals: cfg.mugValues.slice(),
    };
  }
  const trig = ['3', '4', '5'].map((k) => ({ ...cfg.freeSpins.trigger[k], scatters: +k }));
  const buy = {};
  for (const [k, b] of Object.entries(cfg.buy)) buy[k] = { ...b, name: k };
  if (cfg.foamMeter.length > 32) throw new Error('Foam Meter too long');
  return {
    cfg,
    pay,
    meter: cfg.foamMeter.slice(),
    lmax: cfg.foamMeter.length - 1,
    modes,
    trom: { num: cfg.roundOnMe.chance[0], den: cfg.roundOnMe.chance[1], steins: cfg.roundOnMe.steins, w: cum(cfg.roundOnMe.steinWeights) },
    scatPay: cfg.scatterPays.map((v) => Math.round(v * 100)),
    trig,
    retrig: cfg.freeSpins.retrigger.slice(),
    buy,
    huntCost: Math.round(cfg.doubleDraft.cost * 100),
    maxWin: Math.round(cfg.maxWin * 100),
  };
}

// ------------------------------------------------------------------ helpers
function pick(rng, t) {
  const x = rng.below(t.tot), c = t.cum;
  let i = 0;
  while (x >= c[i]) i++;
  return i;
}
function newCell(rng, md, table) {
  const s = pick(rng, table);
  return s === MM ? { s, v: md.mugVals[pick(rng, md.mug)] } : { s };
}
const tableFor = (md, lastcall, hasSc) => (lastcall ? md.lastcall : hasSc ? md.noscat : md.all);
const outCell = (c) => (c.s === MM ? { s: 'MM', v: c.v } : { s: SYMBOLS[c.s] });
const dump = (cols) => cols.map((col) => col.map(outCell));

function genGrid(rng, md, lastcall) {
  const cols = [], hasSc = [];
  for (let c = 0; c < COLS; c++) {
    const col = [];
    let sc = false;
    for (let r = 0; r < ROWS; r++) {
      const cell = newCell(rng, md, tableFor(md, lastcall, sc));
      if (cell.s === SC) sc = true;
      col.push(cell);
    }
    cols.push(col);
    hasSc.push(sc);
  }
  return { cols, hasSc };
}
function countSyms(cols) {
  const n = new Array(SYMBOLS.length).fill(0);
  for (const col of cols) for (const c of col) n[c.s]++;
  return n;
}
function evalWins(T, n) {
  let pay = 0;
  const wins = [];
  for (let s = 0; s < NPAY; s++) if (n[s] >= 8) { const p = T.pay[s][n[s]]; pay += p; wins.push({ s, n: n[s], pay: p }); }
  return { pay, wins };
}
const hasWin = (n) => { for (let s = 0; s < NPAY; s++) if (n[s] >= 8) return true; return false; };

// Mini Mugs pour (+level), Golden Caps are collected. cells: [[c, r, cell], ...] in landing order.
function land(T, cells, st) {
  const pours = [], caps = [];
  for (const [c, r, cell] of cells) {
    if (cell.s === MM) { st.level = Math.min(T.lmax, st.level + cell.v); pours.push({ c, r, v: cell.v, level: st.level }); }
    else if (cell.s === GC) { st.caps++; caps.push({ c, r, total: st.caps }); }
  }
  return { pours, caps };
}

// "This Round's On Me": k Steins on random non-scatter cells (uniform, without repetition).
function applyRoundOnMe(T, rng, cols) {
  const k0 = T.trom.steins[pick(rng, T.trom.w)];
  const pos = [];
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (cols[c][r].s !== SC) pos.push([c, r]);
  const k = Math.min(k0, pos.length);
  for (let i = 0; i < k; i++) {
    const j = i + rng.below(pos.length - i);
    [pos[i], pos[j]] = [pos[j], pos[i]];
    const [c, r] = pos[i];
    cols[c][r] = { s: H1 };
  }
  return pos.slice(0, k);
}

// ------------------------------------------------------------------ one spin with its whole tumble chain
// st = { level, caps } is updated in place (the Foam Meter persists between free spins).
function playSpin(T, rng, md, st, { roundOnMe = false, lastcall = false } = {}) {
  const L = {};
  let g, draws = 0;
  if (lastcall) {
    do { g = genGrid(rng, md, true); draws++; } while (!hasWin(countSyms(g.cols)));
    L.redraws = draws - 1;
  } else g = genGrid(rng, md, false);
  L.grid = dump(g.cols);
  L.roundOnMe = roundOnMe ? applyRoundOnMe(T, rng, g.cols) : null;
  L.levelStart = st.level;
  L.capsStart = st.caps;
  const all = [];
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) all.push([c, r, g.cols[c][r]]);
  L.landing = land(T, all, st);
  L.steps = [];
  let win = 0;
  for (;;) {
    const ev = evalWins(T, countSyms(g.cols));
    if (!ev.pay) break;
    const levelBefore = st.level, mult = T.meter[st.level], stepWin = ev.pay * mult;
    win += stepWin;
    const winSet = new Set(ev.wins.map((w) => w.s));
    const removed = [];
    for (let c = 0; c < COLS; c++) {
      const keep = [];
      g.cols[c].forEach((cell, r) => {
        if (winSet.has(cell.s) || cell.s === MM || cell.s === GC) removed.push([c, r]);
        else keep.push(cell);
      });
      g.cols[c] = keep;
    }
    if (st.level < T.lmax) st.level++;
    const levelAfterWin = st.level;
    const refill = [], landed = [];
    for (let c = 0; c < COLS; c++) {
      const col = g.cols[c], add = [];
      while (col.length < ROWS) {
        const cell = newCell(rng, md, tableFor(md, lastcall, g.hasSc[c]));
        if (cell.s === SC) g.hasSc[c] = true;
        landed.push([c, col.length, cell]);
        col.push(cell);
        add.push(outCell(cell));
      }
      refill.push(add);
    }
    const ld = land(T, landed, st);
    L.steps.push({
      wins: ev.wins.map((w) => ({ s: SYMBOLS[w.s], n: w.n, pay: w.pay })),
      pay: ev.pay, levelBefore, mult, win: stepWin, removed, levelAfterWin,
      refill, pours: ld.pours, caps: ld.caps, levelAfter: st.level,
    });
  }
  L.win = win;
  L.scatterPos = [];
  for (let c = 0; c < COLS; c++) g.cols[c].forEach((cell, r) => { if (cell.s === SC) L.scatterPos.push([c, r]); });
  L.scatters = L.scatterPos.length;
  L.levelEnd = st.level;
  L.capsEnd = st.caps;
  return L;
}

// ------------------------------------------------------------------ free spins
function runFreeSpins(T, rng, def, prior) {
  const md = T.modes[def.mode];
  const st = { level: def.startLevel, caps: 0 };
  let remaining = def.spins, total = 0, capped = false;
  const spins = [];
  while (remaining > 0) {
    const lastcall = remaining === 1;
    remaining--;
    let lc = null;
    if (lastcall) {
      lc = { caps: st.caps, levelBefore: st.level };
      st.level = Math.min(T.lmax, st.level + st.caps);
      st.caps = 0;
      lc.levelAfter = st.level;
    }
    const s = playSpin(T, rng, md, st, { lastcall });
    s.lastCall = lc;
    s.retrigger = 0;
    if (!lastcall) { const add = T.retrig[s.scatters]; if (add) { remaining += add; s.retrigger = add; } }
    s.remaining = remaining;
    total += s.win;
    spins.push(s);
    if (prior + total >= T.maxWin) { total = Math.max(0, T.maxWin - prior); capped = true; break; }
  }
  return { name: def.name, mode: def.mode, awarded: def.spins, startLevel: def.startLevel, spins, total, capped, levelEnd: st.level };
}

// ------------------------------------------------------------------ rounds
function naturalRound(T, rng, mode) {
  const md = T.modes[mode];
  const st = { level: 0, caps: 0 };
  const roundOnMe = rng.below(T.trom.den) < T.trom.num;
  const base = playSpin(T, rng, md, st, { roundOnMe });
  const scatterPay = T.scatPay[base.scatters];
  let freeSpins = null;
  if (base.scatters >= 3) {
    const def = T.trig[Math.min(base.scatters, 5) - 3];
    freeSpins = runFreeSpins(T, rng, def, base.win + scatterPay);
    freeSpins.trigger = base.scatters;
  }
  let total = base.win + scatterPay + (freeSpins ? freeSpins.total : 0);
  const maxWin = total >= T.maxWin;
  if (maxWin) total = T.maxWin;
  return { v: 1, kind: mode === 'hunt' ? 'doubleDraft' : 'spin', cost: mode === 'hunt' ? T.huntCost : 100, base, scatterPay, freeSpins, total, maxWin };
}

function buyRound(T, rng, kind) {
  const b = T.buy[kind];
  if (!b) throw new Error(`unknown buy ${kind}`);
  const def = { spins: b.spins, startLevel: b.startLevel, mode: b.mode, name: kind === 'happyHour' ? 'Happy Hour' : 'Beer Time' };
  const freeSpins = runFreeSpins(T, rng, def, 0);
  freeSpins.trigger = 0;
  let total = freeSpins.total;
  const maxWin = total >= T.maxWin;
  if (maxWin) total = T.maxWin;
  return { v: 1, kind: 'buy', buy: kind, cost: Math.round(b.cost * 100), base: null, scatterPay: 0, freeSpins, total, maxWin };
}

// ------------------------------------------------------------------ public API
export function createEngine(cfg, rng) {
  const T = compile(cfg);
  return {
    tables: T,
    // a paid spin; doubleDraft doubles the cost and uses the Double Draft weights
    spin({ doubleDraft = false } = {}) { return naturalRound(T, rng, doubleDraft ? 'hunt' : 'base'); },
    // bonus buy: 'beerTime' or 'happyHour'
    buy(kind) { return buyRound(T, rng, kind); },
    // cost of an action in x100 units
    cost(action, opts = {}) {
      if (action === 'spin') return opts.doubleDraft ? T.huntCost : 100;
      if (action === 'buy') return Math.round(T.buy[opts.kind].cost * 100);
      throw new Error(`unknown action ${action}`);
    },
  };
}

// x100 amount -> whole cents for a bet given in cents
export function toCents(x100, betCents) {
  const v = x100 * betCents;
  if (v % 100) throw new Error(`amount ${x100} x100 is not a whole number of cents at bet ${betCents}`);
  return v / 100;
}
