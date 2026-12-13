// Replays a round log from the engine and checks every rule of docs/GDD.md §4 against it.
// Throws an Error describing the first inconsistency. Used by the tests and the server's self-check.
import { SYMBOLS, COLS, ROWS } from './engine.js';

const IDX = Object.fromEntries(SYMBOLS.map((s, i) => [s, i]));
const SC = IDX.SC, MM = IDX.MM, GC = IDX.GC, NPAY = 8;

function eq(a, b, what) {
  const x = JSON.stringify(a), y = JSON.stringify(b);
  if (x !== y) throw new Error(`${what}: expected ${y}, got ${x}`);
}
function ok(cond, what) { if (!cond) throw new Error(what); }
const weightOf = (md, s, table) => md[table].cum[s] - (s ? md[table].cum[s - 1] : 0);

function counts(cols) {
  const n = new Array(SYMBOLS.length).fill(0);
  for (const col of cols) for (const c of col) n[c.s]++;
  return n;
}
function toCells(col, md, ctx) {
  return col.map((c) => {
    const s = IDX[c.s];
    ok(s !== undefined, `${ctx}: unknown symbol ${c.s}`);
    if (s === MM) ok(md.mugVals.includes(c.v), `${ctx}: bad Mini Mug value ${c.v}`);
    return s === MM ? { s, v: c.v } : { s };
  });
}
function landing(T, cells, st) {
  const pours = [], caps = [];
  for (const [c, r, cell] of cells) {
    if (cell.s === MM) { st.level = Math.min(T.lmax, st.level + cell.v); pours.push({ c, r, v: cell.v, level: st.level }); }
    else if (cell.s === GC) { st.caps++; caps.push({ c, r, total: st.caps }); }
  }
  return { pours, caps };
}
function checkAllowed(T, md, s, lastcall, colHasSc, ctx) {
  const table = lastcall ? 'lastcall' : colHasSc ? 'noscat' : 'all';
  ok(weightOf(md, s, table) > 0, `${ctx}: symbol ${SYMBOLS[s]} cannot appear here (${table})`);
}

function replaySpin(T, S, md, st, { lastcall, allowRoundOnMe }, ctx) {
  ok(Array.isArray(S.grid) && S.grid.length === COLS && S.grid.every((c) => c.length === ROWS), `${ctx}: grid shape`);
  const cols = S.grid.map((col, c) => toCells(col, md, `${ctx} grid col ${c}`));
  const hasSc = [];
  cols.forEach((col, c) => {
    let sc = false;
    col.forEach((cell, r) => { checkAllowed(T, md, cell.s, lastcall, sc, `${ctx} grid ${c},${r}`); if (cell.s === SC) sc = true; });
    hasSc.push(sc);
  });
  if (lastcall) {
    const n = counts(cols);
    ok(n.slice(0, NPAY).some((x) => x >= 8), `${ctx}: Last Call grid must win`);
  }
  if (S.roundOnMe) {
    ok(allowRoundOnMe, `${ctx}: Round On Me outside the base game`);
    ok(T.trom.steins.includes(S.roundOnMe.length), `${ctx}: Round On Me count ${S.roundOnMe.length}`);
    const seen = new Set();
    for (const [c, r] of S.roundOnMe) {
      ok(c >= 0 && c < COLS && r >= 0 && r < ROWS && !seen.has(`${c},${r}`), `${ctx}: Round On Me position`);
      seen.add(`${c},${r}`);
      ok(cols[c][r].s !== SC, `${ctx}: Round On Me on a scatter`);
      cols[c][r] = { s: IDX.H1 };
    }
  }
  eq([st.level, st.caps], [S.levelStart, S.capsStart], `${ctx}: meter at spin start`);
  const all = [];
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) all.push([c, r, cols[c][r]]);
  eq(landing(T, all, st), S.landing, `${ctx}: landing`);
  let win = 0;
  S.steps.forEach((step, k) => {
    const sc = `${ctx} step ${k}`;
    const n = counts(cols);
    const wins = [];
    let pay = 0;
    for (let s = 0; s < NPAY; s++) if (n[s] >= 8) { wins.push({ s: SYMBOLS[s], n: n[s], pay: T.pay[s][n[s]] }); pay += T.pay[s][n[s]]; }
    ok(pay > 0, `${sc}: logged step without a win`);
    eq(step.wins, wins, `${sc}: wins`);
    eq([step.pay, step.levelBefore, step.mult, step.win], [pay, st.level, T.meter[st.level], pay * T.meter[st.level]], `${sc}: pay x meter`);
    win += step.win;
    const winSet = new Set(wins.map((w) => IDX[w.s]));
    const removed = [];
    for (let c = 0; c < COLS; c++) {
      const keep = [];
      cols[c].forEach((cell, r) => { if (winSet.has(cell.s) || cell.s === MM || cell.s === GC) removed.push([c, r]); else keep.push(cell); });
      cols[c] = keep;
    }
    eq(step.removed, removed, `${sc}: removed cells`);
    if (st.level < T.lmax) st.level++;
    eq(step.levelAfterWin, st.level, `${sc}: level after win`);
    const landed = [];
    for (let c = 0; c < COLS; c++) {
      const add = toCells(step.refill[c] ?? [], md, `${sc} refill col ${c}`);
      ok(cols[c].length + add.length === ROWS, `${sc}: refill size in column ${c}`);
      for (const cell of add) {
        checkAllowed(T, md, cell.s, lastcall, hasSc[c], `${sc} refill col ${c}`);
        if (cell.s === SC) hasSc[c] = true;
        landed.push([c, cols[c].length, cell]);
        cols[c].push(cell);
      }
    }
    eq(landing(T, landed, st), { pours: step.pours, caps: step.caps }, `${sc}: refill landing`);
    eq(step.levelAfter, st.level, `${sc}: level after refill`);
  });
  const n = counts(cols);
  ok(!n.slice(0, NPAY).some((x) => x >= 8), `${ctx}: final grid still has a win`);
  const scPos = [];
  cols.forEach((col, c) => col.forEach((cell, r) => { if (cell.s === SC) scPos.push([c, r]); }));
  eq(S.scatterPos, scPos, `${ctx}: scatter positions`);
  ok(scPos.length === S.scatters && hasSc.filter(Boolean).length === S.scatters, `${ctx}: scatter count`);
  eq([S.win, S.levelEnd, S.capsEnd], [win, st.level, st.caps], `${ctx}: spin totals`);
}

function replayFreeSpins(T, F, def, prior, ctx) {
  eq([F.mode, F.awarded, F.startLevel], [def.mode, def.spins, def.startLevel], `${ctx}: free spin definition`);
  const md = T.modes[def.mode];
  const st = { level: def.startLevel, caps: 0 };
  let remaining = def.spins, total = 0, capped = false;
  F.spins.forEach((s, i) => {
    const sc = `${ctx} spin ${i}`;
    ok(remaining > 0 && !capped, `${sc}: spin after the end`);
    const lastcall = remaining === 1;
    remaining--;
    if (lastcall) {
      eq(s.lastCall, { caps: st.caps, levelBefore: st.level, levelAfter: Math.min(T.lmax, st.level + st.caps) }, `${sc}: Last Call`);
      st.level = Math.min(T.lmax, st.level + st.caps);
      st.caps = 0;
    } else ok(s.lastCall === null, `${sc}: unexpected Last Call`);
    replaySpin(T, s, md, st, { lastcall, allowRoundOnMe: false }, sc);
    const add = lastcall ? 0 : T.retrig[s.scatters];
    eq(s.retrigger, add, `${sc}: retrigger`);
    remaining += add;
    eq(s.remaining, remaining, `${sc}: remaining`);
    total += s.win;
    if (prior + total >= T.maxWin) { total = Math.max(0, T.maxWin - prior); capped = true; }
  });
  ok(capped || remaining === 0, `${ctx}: free spins ended early`);
  eq([F.total, F.capped, F.levelEnd], [total, capped, st.level], `${ctx}: free spin totals`);
  return total;
}

export function validateRound(T, R) {
  ok(R && R.v === 1, 'round version');
  if (R.kind === 'buy') {
    const b = T.buy[R.buy];
    ok(b, `unknown buy ${R.buy}`);
    eq(R.cost, Math.round(b.cost * 100), 'buy cost');
    const t = replayFreeSpins(T, R.freeSpins, { mode: b.mode, spins: b.spins, startLevel: b.startLevel }, 0, 'buy');
    eq([R.total, R.maxWin], [Math.min(t, T.maxWin), t >= T.maxWin], 'buy total');
    return true;
  }
  ok(R.kind === 'spin' || R.kind === 'doubleDraft', `unknown kind ${R.kind}`);
  const md = T.modes[R.kind === 'doubleDraft' ? 'hunt' : 'base'];
  eq(R.cost, R.kind === 'doubleDraft' ? T.huntCost : 100, 'spin cost');
  replaySpin(T, R.base, md, { level: 0, caps: 0 }, { lastcall: false, allowRoundOnMe: true }, 'base');
  eq(R.scatterPay, T.scatPay[R.base.scatters], 'scatter pay');
  let total = R.base.win + R.scatterPay;
  if (R.base.scatters >= 3) {
    const def = T.trig[Math.min(R.base.scatters, 5) - 3];
    ok(R.freeSpins, 'free spins missing');
    total += replayFreeSpins(T, R.freeSpins, def, R.base.win + R.scatterPay, 'free spins');
  } else ok(R.freeSpins === null, 'free spins without 3 scatters');
  eq([R.total, R.maxWin], [Math.min(total, T.maxWin), total >= T.maxWin], 'round total');
  return true;
}
