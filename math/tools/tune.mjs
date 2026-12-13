// Tunes math/config.json to the Beer Time targets and writes the result back.
//
//   1. Free spin Mini Mug weight      -> Buy Beer Time RTP 96%   (EV 96x for 100x)
//   2. Happy Hour Mini Mug weight     -> Buy Happy Hour RTP 96%  (EV 384x for 400x)
//   3. Base Mini Mug weight           -> base game part 62.4% (65% of the RTP)
//   4. Base scatter weight            -> total RTP 96.0%
//   5. Double Draft scatter weight    -> Double Draft RTP 96.0% (2x bet)
//
// Natural RTP is computed by decomposition: base part (spins, Round On Me, scatter pays)
// + sum over trigger types of P(trigger) * EV(bonus). Each bonus EV comes from its own
// large simulation, which is far more precise than one combined run.
// Common random numbers (fixed seeds) keep the root finding smooth.
//
// Usage: node math/tools/tune.mjs [--quick | --refine]
//   --quick   small runs, does not save (smoke test)
//   --refine  start from the current config with large runs; keeps the base Mini Mug weight
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig, saveConfig, runSim, MATH_DIR } from './simlib.mjs';

const quick = process.argv.includes('--quick');
const refine = process.argv.includes('--refine');
const N = quick
  ? { fs: 4e5, hh: 2e5, fs4: 4e5, base: 1e7, sc: 2e7 }
  : refine
    ? { fs: 2e7, hh: 1e7, fs4: 5e6, base: 3e8, sc: 4e8 }
    : { fs: 4e6, hh: 2e6, fs4: 2e6, base: 4e7, sc: 1.5e8 };
const T = { rtp: 0.96, basePart: 0.624, buyFs: 96, buyHh: 384 };
const TOL = { fs: refine ? 0.03 : 0.05, hh: refine ? 0.12 : 0.2, base: 0.0004, rtp: refine ? 0.00015 : 0.0003 };

const cfg = loadConfig();
const log = [];
const say = (...a) => { console.log(...a); log.push(a.join(' ')); };

// Secant root finding on a monotone noisy function with fixed seeds. Returns x0 if already within tol.
function solve(name, f, x0, x1, tol, lo, hi) {
  let f0 = f(x0);
  if (Math.abs(f0) <= tol) { say(`  ${name}: ${x0.toFixed(1)} unchanged (residual ${f0.toExponential(2)})`); return x0; }
  let f1 = f(x1);
  for (let i = 0; i < 14 && Math.abs(f1) > tol; i++) {
    let x2 = f1 === f0 ? x1 * 1.05 : x1 - (f1 * (x1 - x0)) / (f1 - f0);
    x2 = Math.min(hi, Math.max(lo, x2));
    [x0, f0] = [x1, f1];
    x1 = x2;
    f1 = f(x1);
  }
  say(`  ${name}: ${x1.toFixed(1)} (residual ${f1.toExponential(2)})`);
  return x1;
}

// Memoised simulator calls (same config + mode + size + seed => same result).
const memo = new Map();
const sim = (c, mode, n, seed) => {
  const key = JSON.stringify([c.weights, c.mugValueWeights, c.paytable, c.foamMeter, mode, n, seed]);
  if (!memo.has(key)) memo.set(key, runSim(c, mode, n, { seed }));
  return memo.get(key);
};
const buyFs = (c) => sim(c, 'buy_fs', N.fs, 101).meanWin;
const buyHh = (c) => sim(c, 'buy_hh', N.hh, 202).meanWin;
const fs4 = (c) => sim(c, 'fs4', N.fs4, 303).meanWin;
function natural(c, mode, n, seed, ev) {
  const r = sim(c, mode, n, seed);
  const basePart = (r.baseWin + r.tromWin + r.scatWin) / r.n / r.cost;
  const p = r.trig.map((t) => t / r.n);
  const bonus = (p[0] * ev.fs3 + p[1] * ev.fs4 + p[2] * ev.hh) / r.cost;
  return { basePart, bonus, rtp: basePart + bonus, p, hit: r.hitRate };
}
const step = refine ? 1.02 : 1;

say(`Mode: ${quick ? 'quick' : refine ? 'refine' : 'full'}  N=${JSON.stringify(N)}`);
say('1) Buy Beer Time -> 96x (free spin Mini Mug weight)');
cfg.weights.fs.MM = solve('fs.MM', (x) => { cfg.weights.fs.MM = x; return buyFs(cfg) - T.buyFs; },
  cfg.weights.fs.MM, cfg.weights.fs.MM * (refine ? step : 0.8), TOL.fs, 0, 20000);

say('2) Buy Happy Hour -> 384x (Happy Hour Mini Mug weight)');
cfg.weights.hh.MM = solve('hh.MM', (x) => { cfg.weights.hh.MM = x; return buyHh(cfg) - T.buyHh; },
  cfg.weights.hh.MM, refine ? cfg.weights.hh.MM * 1.05 : cfg.weights.hh.MM * 1.5 + 500, TOL.hh, 0, 30000);

const ev = { fs3: buyFs(cfg), fs4: fs4(cfg), hh: buyHh(cfg) };
say(`   EV: Beer Time(3) ${ev.fs3.toFixed(2)}  Beer Time(4) ${ev.fs4.toFixed(2)}  Happy Hour ${ev.hh.toFixed(2)}`);

for (let round = 1; round <= (refine ? 1 : 2); round++) {
  if (!refine) {
    say(`3.${round}) Base part -> ${T.basePart} (base Mini Mug weight)`);
    const mm = solve('base.MM', (x) => {
      cfg.weights.base.MM = x;
      return natural(cfg, 'basenf', N.base, 404, ev).basePart - T.basePart;
    }, cfg.weights.base.MM, cfg.weights.base.MM * 1.1, TOL.base, 0, 60000);
    cfg.weights.base.MM = mm;
    cfg.weights.hunt.MM = mm;
  }
  say(`4.${round}) Total RTP -> ${T.rtp} (base scatter weight)`);
  cfg.weights.base.SC = solve('base.SC', (x) => {
    cfg.weights.base.SC = x;
    return natural(cfg, 'basenf', N.sc, 505, ev).rtp - T.rtp;
  }, cfg.weights.base.SC, cfg.weights.base.SC * (refine ? 1.005 : 1.03), TOL.rtp, 1000, 40000);
}

say(`5) Double Draft RTP -> ${T.rtp} (hunt scatter weight)`);
cfg.weights.hunt.SC = solve('hunt.SC', (x) => {
  cfg.weights.hunt.SC = x;
  return natural(cfg, 'huntnf', N.sc, 606, ev).rtp - T.rtp;
}, cfg.weights.hunt.SC, cfg.weights.hunt.SC * (refine ? 1.005 : 1.05), TOL.rtp, 1000, 80000);

// Integer weights in the shipped config.
for (const m of Object.keys(cfg.weights))
  for (const s of Object.keys(cfg.weights[m])) cfg.weights[m][s] = Math.round(cfg.weights[m][s]);

let check = null;
if (!refine) {
  check = { ev: { fs3: buyFs(cfg), fs4: fs4(cfg), hh: buyHh(cfg) } };
  check.base = natural(cfg, 'basenf', N.sc, 707, check.ev);
  check.hunt = natural(cfg, 'huntnf', N.sc, 808, check.ev);
  say(`Check: base part ${check.base.basePart.toFixed(4)}  RTP ${check.base.rtp.toFixed(4)}  hit ${check.base.hit.toFixed(4)}`);
  say(`       triggers 1 in ${check.base.p.map((x) => (1 / x).toFixed(0)).join(' / ')}`);
  say(`       Double Draft RTP ${check.hunt.rtp.toFixed(4)}  triggers 1 in ${check.hunt.p.map((x) => (1 / x).toFixed(0)).join(' / ')}`);
  say(`       Buy Beer Time ${(check.ev.fs3 / 100).toFixed(4)}  Buy Happy Hour ${(check.ev.hh / 400).toFixed(4)}`);
}

if (!quick) {
  cfg.mathVersion = '1.0.0';
  saveConfig(cfg);
  mkdirSync(join(MATH_DIR, 'results'), { recursive: true });
  const file = refine ? 'tuning-refine.json' : 'tuning.json';
  writeFileSync(join(MATH_DIR, 'results', file), JSON.stringify({ when: new Date().toISOString(), N, targets: T, check, log }, null, 2) + '\n');
  say('config.json updated. Next: node math/tools/report.mjs');
}
