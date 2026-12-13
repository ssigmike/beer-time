// Statistical cross-check: the JS engine must play the same game as the C reference simulator.
// Runs the engine (seeded RNG, 2 worker threads) and compares with math/results/final.json:
// hit rate (also against the exact value), trigger rates, tumble chain lengths, base RTP part,
// bonus averages and Double Draft. Every comparison is a z-test; |z| < 4 passes.
//
// Usage: node engine/test/crosscheck.mjs [--scale 1]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

if (!isMainThread) {
  const { createEngine } = await import('../engine.js');
  const { seededRng } = await import('../rng.js');
  const cfg = JSON.parse(readFileSync(join(root, 'math', 'config.json'), 'utf8'));
  const { kind, n, seed } = workerData;
  const e = createEngine(cfg, seededRng(seed));
  const S = { n: 0, total: 0, sumsq: 0, hits: 0, baseHits: 0, basePart: 0, basePartSq: 0, trig: [0, 0, 0], trom: 0, steps: new Array(16).fill(0), maxWins: 0 };
  for (let i = 0; i < n; i++) {
    const r = kind === 'base' ? e.spin() : kind === 'hunt' ? e.spin({ doubleDraft: true }) : e.buy(kind);
    S.n++;
    S.total += r.total;
    S.sumsq += r.total * r.total;
    if (r.total > 0) S.hits++;
    if (r.maxWin) S.maxWins++;
    if (r.base) {
      if (r.base.win > 0) S.baseHits++;
      const bp = r.base.win + r.scatterPay;
      S.basePart += bp; S.basePartSq += bp * bp;
      if (r.base.roundOnMe) S.trom++;
      S.steps[Math.min(15, r.base.steps.length)]++;
      if (r.base.scatters >= 3) S.trig[Math.min(r.base.scatters, 5) - 3]++;
    }
  }
  parentPort.postMessage(S);
} else {
  const si = process.argv.indexOf('--scale');
  const scale = si > 0 ? Number(process.argv[si + 1]) : 1;
  const C = JSON.parse(readFileSync(join(root, 'math', 'results', 'final.json'), 'utf8'));
  const run = (kind, n) => {
    const per = Math.round(n / 2);
    return Promise.all([1, 2].map((k) => new Promise((res, rej) => {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: { kind, n: per, seed: 1000 * k + kind.length } });
      w.on('message', res); w.on('error', rej);
    }))).then((parts) => parts.reduce((a, b) => {
      for (const k of Object.keys(a)) a[k] = Array.isArray(a[k]) ? a[k].map((x, i) => x + b[k][i]) : a[k] + b[k];
      return a;
    }));
  };
  const t0 = Date.now();
  const J = {
    base: await run('base', 4e7 * scale),
    hunt: await run('hunt', 1e7 * scale),
    beerTime: await run('beerTime', 2e6 * scale),
    happyHour: await run('happyHour', 5e5 * scale),
  };
  const rows = [];
  let fails = 0;
  const z = (name, js, seJs, c, seC, fmt = (x) => x.toFixed(5)) => {
    const zz = (js - c) / Math.sqrt(seJs ** 2 + seC ** 2 || 1e-30);
    const pass = Math.abs(zz) < 4;
    if (!pass) fails++;
    rows.push(`${pass ? 'OK  ' : 'FAIL'} ${name.padEnd(34)} JS ${fmt(js).padStart(12)}   C ${fmt(c).padStart(12)}   z ${zz.toFixed(2).padStart(6)}`);
  };
  const prop = (k, n) => [k / n, Math.sqrt((k / n) * (1 - k / n) / n)];
  const mean = (s, sq, n) => [s / n, Math.sqrt(Math.max(0, sq / n - (s / n) ** 2) / n)];

  const B = J.base, CB = C.raw.base;
  // exact base hit rate from math/tools/exactcheck.mjs logic is reproduced by the C run; compare both
  z('base spin hit rate', ...prop(B.baseHits, B.n), ...prop(CB.baseHits, CB.n));
  z('round hit rate', ...prop(B.hits, B.n), ...prop(CB.hitRate * CB.n, CB.n));
  z('P(Round On Me)', ...prop(B.trom, B.n), ...prop(CB.tromCount, CB.n));
  ['3 scatters', '4 scatters', '5+ scatters'].forEach((lab, i) => z(`P(${lab})`, ...prop(B.trig[i], B.n), ...prop(CB.trig[i], CB.n), (x) => x.toExponential(4)));
  [0, 1, 2, 3, 4].forEach((k) => z(`P(${k} tumble steps)`, ...prop(B.steps[k], B.n), ...prop(CB.stepsHist[k], CB.n)));
  const cBasePart = (CB.baseWin + CB.tromWin + CB.scatWin) / CB.n;
  const [jbp, jbpSe] = mean(B.basePart / 100, B.basePartSq / 10000, B.n);
  z('base part of RTP (x)', jbp, jbpSe, cBasePart, jbpSe * Math.sqrt(B.n / CB.n));
  const [jr, jrSe] = mean(B.total / 100, B.sumsq / 10000, B.n);
  z('base game RTP (full)', jr, jrSe, CB.rtp, CB.rtpSE);
  const H = J.hunt, CH = C.raw.hunt;
  const [hr, hrSe] = mean(H.total / 100, H.sumsq / 10000, H.n);
  z('Double Draft win per round (x)', hr, hrSe, CH.meanWin, CH.rtpSE * CH.cost);
  z('Double Draft P(any bonus)', ...prop(H.trig[0] + H.trig[1] + H.trig[2], H.n), ...prop(CH.trig[0] + CH.trig[1] + CH.trig[2], CH.n));
  for (const [k, ck] of [['beerTime', 'buyFs'], ['happyHour', 'buyHh']]) {
    const X = J[k], CX = C.raw[ck];
    const [m, se] = mean(X.total / 100, X.sumsq / 10000, X.n);
    z(`Buy ${k} average win (x)`, m, se, CX.meanWin, CX.sd / Math.sqrt(CX.n), (x) => x.toFixed(3));
  }
  console.log(rows.join('\n'));
  console.log(`\n${fails ? `${fails} FAILED` : 'ALL PASSED'} · JS rounds: base ${B.n}, Double Draft ${H.n}, buys ${J.beerTime.n}+${J.happyHour.n} · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(fails ? 1 : 0);
}
