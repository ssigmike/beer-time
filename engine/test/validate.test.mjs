// Plays rounds of every kind with the production RNG and replays each log with the validator.
// Usage: node engine/test/validate.test.mjs [rounds per kind]
import { readFileSync } from 'node:fs';
import { createEngine, toCents } from '../engine.js';
import { cryptoRng, seededRng } from '../rng.js';
import { validateRound } from '../validate.js';

const cfg = JSON.parse(readFileSync(new URL('../../math/config.json', import.meta.url), 'utf8'));
const n = Number(process.argv[2] ?? 20000);
const t0 = Date.now();
let rounds = 0, maxWins = 0;
for (const [label, rng] of [['crypto', cryptoRng()], ['seeded', seededRng(42)]]) {
  const e = createEngine(cfg, rng);
  const kinds = [['spin', () => e.spin()], ['doubleDraft', () => e.spin({ doubleDraft: true })], ['beerTime', () => e.buy('beerTime')], ['happyHour', () => e.buy('happyHour')]];
  for (const [kind, play] of kinds) {
    const m = kind.length > 9 || kind === 'beerTime' ? Math.ceil(n / 10) : n;
    for (let i = 0; i < m; i++) {
      const r = play();
      try { validateRound(e.tables, r); } catch (err) { console.error(`${label} ${kind} round ${i}: ${err.message}`); process.exit(1); }
      for (const bet of [20, 100, 10000]) toCents(r.total, bet); // throws if not whole cents
      if (r.maxWin) maxWins++;
      rounds++;
    }
  }
}
// bias check of below(): uniform over 7 buckets
const rng = cryptoRng(), b = new Array(7).fill(0);
for (let i = 0; i < 700000; i++) b[rng.below(7)]++;
const chi = b.reduce((a, x) => a + (x - 100000) ** 2 / 100000, 0);
if (chi > 30) { console.error(`below(7) looks biased: chi2 ${chi.toFixed(1)}`); process.exit(1); }
console.log(`engine: ${rounds} rounds replayed and valid (${maxWins} max wins), RNG chi2(6) = ${chi.toFixed(1)} · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
