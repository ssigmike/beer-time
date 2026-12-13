// Independent exact check of the simulator's base-game hit rate.
//
// Non-scatter cells are i.i.d. from the scatter-free table (with or without a scatter in the column),
// and the number of columns holding a scatter is Binomial(6, q), q = 1 - (1 - pSC)^5.
// So P(initial grid wins) = sum_K P(K) * P(some paying symbol >= 8 among 30 - K i.i.d. cells),
// computed exactly with exponential generating functions. Round On Me spins always win.
//
// Usage: node math/tools/exactcheck.mjs [n]   (n = simulated spins for the comparison, default 2e8)
import { loadConfig, runSim } from './simlib.mjs';

const cfg = loadConfig();
const w = cfg.weights.base;
const PAY = ['H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4'];
const totAll = Object.values(w).reduce((a, b) => a + b, 0);
const totNs = totAll - w.SC;
const pSC = w.SC / totAll;
const q = 1 - (1 - pSC) ** 5;

const fact = [1];
for (let i = 1; i <= 30; i++) fact[i] = fact[i - 1] * i;
const binom = (n, k) => fact[n] / (fact[k] * fact[n - k]);

// P(no paying symbol reaches 8) for m i.i.d. cells from the scatter-free table
function pNoWin(m) {
  let poly = new Array(m + 1).fill(0);
  poly[0] = 1;
  const mul = (term) => {
    const out = new Array(m + 1).fill(0);
    for (let i = 0; i <= m; i++) if (poly[i]) for (let j = 0; i + j <= m; j++) out[i + j] += poly[i] * term[j];
    poly = out;
  };
  let pOther = 1;
  for (const s of PAY) {
    const p = w[s] / totNs;
    pOther -= p;
    mul(Array.from({ length: m + 1 }, (_, k) => (k <= 7 ? p ** k / fact[k] : 0)));
  }
  mul(Array.from({ length: m + 1 }, (_, k) => pOther ** k / fact[k]));
  return poly[m] * fact[m];
}

let pHit = 0;
for (let K = 0; K <= 6; K++) pHit += binom(6, K) * q ** K * (1 - q) ** (6 - K) * (1 - pNoWin(30 - K));
const pTrom = cfg.roundOnMe.chance[0] / cfg.roundOnMe.chance[1];
const expected = pTrom + (1 - pTrom) * pHit;

const n = Number(process.argv[2] ?? 2e8);
const r = runSim(cfg, 'basenf', n, { seed: 99 });
const sim = r.baseHits / r.n;
const se = Math.sqrt((expected * (1 - expected)) / r.n);
console.log(`exact base hit rate : ${(100 * expected).toFixed(5)}%`);
console.log(`simulated (${n.toExponential(0)})  : ${(100 * sim).toFixed(5)}%   z = ${((sim - expected) / se).toFixed(2)}`);
process.exit(Math.abs((sim - expected) / se) < 4 ? 0 : 1);
