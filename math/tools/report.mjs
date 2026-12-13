// Final verification runs + math/REPORT.md (Hungarian) + math/results/final.json
// Usage: node math/tools/report.mjs [--scale 0.1]   (scale shrinks all run sizes for a dry run)
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig, runSim, MATH_DIR } from './simlib.mjs';

const si = process.argv.indexOf('--scale');
const scale = si > 0 ? Number(process.argv[si + 1]) : 1;
const N = {
  base: 1e9 * scale,
  hunt: 3e8 * scale,
  buyFs: 2e7 * scale,
  fs4: 5e6 * scale,
  buyHh: 1e7 * scale,
};
const cfg = loadConfig();
const t0 = Date.now();
const timed = (label, fn) => {
  const t = Date.now();
  const r = fn();
  console.log(`${label}: ${((Date.now() - t) / 1000).toFixed(0)} s`);
  return r;
};

const R = {
  base: timed('base', () => runSim(cfg, 'base', N.base, { seed: 20261213 })),
  hunt: timed('hunt', () => runSim(cfg, 'hunt', N.hunt, { seed: 20261214 })),
  buyFs: timed('buy_fs', () => runSim(cfg, 'buy_fs', N.buyFs, { seed: 20261215 })),
  fs4: timed('fs4', () => runSim(cfg, 'fs4', N.fs4, { seed: 20261216 })),
  buyHh: timed('buy_hh', () => runSim(cfg, 'buy_hh', N.buyHh, { seed: 20261217 })),
};

// ------------------------------------------------------------------ derived numbers
const num = (x, d = 1) => x.toFixed(d).replace('.', ',');
const pct = (x, d = 2) => `${num(100 * x, d)}%`;
const fmtN = (x) => Math.round(x).toLocaleString('hu-HU');
const oneIn = (p) => (p > 0 ? `1 : ${1 / p < 10 ? num(1 / p, 1) : fmtN(1 / p)}` : '–');
const ci95 = (r) => 1.96 * r.rtpSE;
const L = cfg.foamMeter.length - 1;
const levelOf = (x) => cfg.foamMeter.indexOf(x);

function decomp(r, ev) {
  const n = r.n, c = r.cost;
  const p = r.trig.map((t) => t / n);
  const parts = {
    base: r.baseWin / n / c,
    roundOnMe: r.tromWin / n / c,
    scatter: r.scatWin / n / c,
    fs3: (p[0] * ev.fs3.meanWin) / c,
    fs4: (p[1] * ev.fs4.meanWin) / c,
    hh: (p[2] * ev.hh.meanWin) / c,
  };
  parts.total = Object.values(parts).reduce((a, b) => a + b, 0);
  const pMax = p[0] * (ev.fs3.maxWinHits / ev.fs3.n) + p[1] * (ev.fs4.maxWinHits / ev.fs4.n) + p[2] * (ev.hh.maxWinHits / ev.hh.n);
  return { p, parts, pMax };
}
const ev = { fs3: R.buyFs, fs4: R.fs4, hh: R.buyHh };
const D = { base: decomp(R.base, ev), hunt: decomp(R.hunt, ev) };

function bonusStats(r) {
  const n = r.n;
  const tail = (from) => r.histN.slice(from).reduce((a, b) => a + b, 0) / n;
  const reach = (mult) => r.fsFinalLevel.slice(levelOf(mult)).reduce((a, b) => a + b, 0) / n;
  let acc = 0, median = 0;
  for (let i = 0; i <= L; i++) { acc += r.fsFinalLevel[i] / n; if (acc >= 0.5) { median = cfg.foamMeter[i]; break; } }
  return {
    ev: r.meanWin, rtp: r.rtp, ci: ci95(r), sd: r.sd,
    spins: r.fsSpins / r.fsN, retrig: r.fsRetrig / r.fsN, caps: r.fsCaps / r.fsN,
    lcShare: r.fsLastCallWin / r.fsTotal,
    lcMult: cfg.foamMeter[Math.round(r.fsLastCallLvl / r.fsN)],
    medianFinal: median, reach100: reach(100), reach250: reach(250),
    under20: (r.histN[1] + r.histN[2] + r.histN[3] + r.histN[4] + r.histN[5]) / n,
    over100: tail(8), over1000: tail(11), pMax: r.maxWinHits / n, maxHits: r.maxWinHits,
  };
}
const B = { fs3: bonusStats(R.buyFs), fs4: bonusStats(R.fs4), hh: bonusStats(R.buyHh) };

const base = R.base;
const stepsP = (k) => base.stepsHist[k] / base.n;
const sdPerSpin = base.sd;

// ------------------------------------------------------------------ markdown
const buckets = ['0', '0 – 1x', '1 – 2x', '2 – 5x', '5 – 10x', '10 – 20x', '20 – 50x', '50 – 100x', '100 – 250x',
  '250 – 500x', '500 – 1 000x', '1 000 – 2 500x', '2 500 – 5 000x', '5 000 – 10 000x', '10 000x (max)'];
const histTable = (r) =>
  ['| Nyeremény | Esély | Gyakoriság | RTP-hozzájárulás |', '|---|---:|---:|---:|']
    .concat(r.histN.map((c, i) => `| ${buckets[i]} | ${pct(c / r.n, 3)} | ${oneIn(c / r.n)} | ${pct(r.histW[i] / r.n / r.cost, 2)} |`))
    .join('\n');

const P = cfg.paytable;
const syms = cfg.symbols.filter((s) => s.type === 'pay');
const payRows = syms.map((s) => `| ${s.id} ${s.name} (${s.hu}) | ${P[s.id].map((v) => String(v).replace('.', ',')).join(' | ')} |`).join('\n');
const W = cfg.weights;
const wRow = (m) => {
  const tot = Object.values(W[m]).reduce((a, b) => a + b, 0);
  return `| ${m} | ${Object.keys(W[m]).map((k) => num(100 * W[m][k] / tot, 2)).join(' | ')} |`;
};

const md = `# Beer Time – matematikai riport

Matek verzió: **${cfg.mathVersion}** · Generálva: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC ·
Szimulátor: \`math/sim/beer_sim.c\` · Konfiguráció: \`math/config.json\`

Minden összeg az alaptét többszöröse (1x = egy pörgetés tétje). A 95%-os konfidencia-intervallum ±1,96 × standard hiba.

## Összefoglaló

| Mutató | Érték |
|---|---|
| **RTP (alapjáték, teljes szimuláció)** | **${pct(base.rtp, 3)}** ± ${pct(ci95(base), 3)} (${fmtN(base.n)} kör) |
| RTP (felbontásból, pontosabb) | ${pct(D.base.parts.total, 3)} |
| RTP – Double Draft (2x tét) | ${pct(R.hunt.rtp, 3)} ± ${pct(ci95(R.hunt), 3)} · felbontásból ${pct(D.hunt.parts.total, 3)} |
| RTP – Buy Beer Time (100x) | ${pct(B.fs3.rtp, 3)} ± ${pct(B.fs3.ci, 3)} |
| RTP – Buy Happy Hour (400x) | ${pct(B.hh.rtp, 3)} ± ${pct(B.hh.ci, 3)} |
| Alapjáték / bónusz arány | ${pct((D.base.parts.base + D.base.parts.roundOnMe + D.base.parts.scatter) / D.base.parts.total, 1)} / ${pct((D.base.parts.fs3 + D.base.parts.fs4 + D.base.parts.hh) / D.base.parts.total, 1)} |
| Nyerési gyakoriság (hit rate) | ${pct(base.hitRate, 2)} (${oneIn(base.hitRate)}) |
| Szórás pörgetésenként (SD) | ${num(sdPerSpin)}x → közepes–magas volatilitás |
| Max win | ${fmtN(cfg.maxWin)}x · esélye ${oneIn(D.base.pMax)} pörgetés (felbontásból) · ${oneIn(B.hh.pMax)} Happy Hour vásárlás · ${oneIn(B.fs3.pMax)} Beer Time vásárlás |
| Beer Time (3 scatter) | ${oneIn(D.base.p[0])} pörgetés · átlag ${num(B.fs3.ev)}x |
| Beer Time (4 scatter) | ${oneIn(D.base.p[1])} pörgetés · átlag ${num(B.fs4.ev)}x |
| Happy Hour (5+ scatter) | ${oneIn(D.base.p[2])} pörgetés · átlag ${num(B.hh.ev)}x |
| Bármely bónusz | ${oneIn(D.base.p[0] + D.base.p[1] + D.base.p[2])} pörgetés · Double Draft módban ${oneIn(D.hunt.p[0] + D.hunt.p[1] + D.hunt.p[2])} |
| This Round's On Me | ${oneIn(base.tromCount / base.n)} pörgetés · átlag ${num(base.tromWin / base.tromCount)}x |

## RTP-felbontás

| Forrás | Alapjáték | Double Draft (2x tét) |
|---|---:|---:|
| Alap pörgetések (tumble + Foam Meter + Mini Mug) | ${pct(D.base.parts.base, 3)} | ${pct(D.hunt.parts.base, 3)} |
| This Round's On Me | ${pct(D.base.parts.roundOnMe, 3)} | ${pct(D.hunt.parts.roundOnMe, 3)} |
| Scatter-kifizetés | ${pct(D.base.parts.scatter, 3)} | ${pct(D.hunt.parts.scatter, 3)} |
| Beer Time (3 scatter) | ${pct(D.base.parts.fs3, 3)} | ${pct(D.hunt.parts.fs3, 3)} |
| Beer Time (4 scatter) | ${pct(D.base.parts.fs4, 3)} | ${pct(D.hunt.parts.fs4, 3)} |
| Happy Hour (5+ scatter) | ${pct(D.base.parts.hh, 3)} | ${pct(D.hunt.parts.hh, 3)} |
| **Összesen** | **${pct(D.base.parts.total, 3)}** | **${pct(D.hunt.parts.total, 3)}** |

A felbontás a bónuszok átlagát külön, nagy bónusz-szimulációkból veszi, ezért pontosabb, mint egyetlen kevert futás.
A teljes szimuláció (${fmtN(base.n)} kör, a bónuszokkal együtt lejátszva) ugyanezt adja a konfidencia-intervallumon belül.

## Alapjáték

| Mutató | Érték |
|---|---|
| Nyerő pörgetés | ${pct(base.baseHits / base.n, 2)} |
| Tumble lánc hossza (nyerő lépések) | 0: ${pct(stepsP(0), 1)} · 1: ${pct(stepsP(1), 1)} · 2: ${pct(stepsP(2), 1)} · 3: ${pct(stepsP(3), 2)} · 4+: ${pct(1 - stepsP(0) - stepsP(1) - stepsP(2) - stepsP(3), 2)} |
| Átlagos tumble / pörgetés | ${num(base.tumbles / base.n, 3)} |
| Leghosszabb lánc a szimulációban | ${base.stepsHist.reduce((m, c, i) => (c > 0 ? i : m), 0)}${base.stepsHist[15] > 0 ? '+' : ''} lépés |

### Nyerési eloszlás (alapjáték, körönként, bónusszal együtt)

${histTable(base)}

## Bónuszok

| Mutató | Beer Time (3 sc / Buy 100x) | Beer Time (4 sc) | Happy Hour (5+ sc / Buy 400x) |
|---|---:|---:|---:|
| Free spinek / kezdő szorzó | ${cfg.freeSpins.trigger['3'].spins} / x${cfg.foamMeter[cfg.freeSpins.trigger['3'].startLevel]} | ${cfg.freeSpins.trigger['4'].spins} / x${cfg.foamMeter[cfg.freeSpins.trigger['4'].startLevel]} | ${cfg.freeSpins.trigger['5'].spins} / x${cfg.foamMeter[cfg.freeSpins.trigger['5'].startLevel]} |
| Átlagos nyeremény | ${num(B.fs3.ev)}x | ${num(B.fs4.ev)}x | ${num(B.hh.ev)}x |
| Szórás | ${B.fs3.sd.toFixed(0)}x | ${B.fs4.sd.toFixed(0)}x | ${B.hh.sd.toFixed(0)}x |
| Lejátszott pörgetés (retriggerrel) | ${num(B.fs3.spins, 2)} | ${num(B.fs4.spins, 2)} | ${num(B.hh.spins, 2)} |
| Retrigger / bónusz | ${num(B.fs3.retrig, 2)} | ${num(B.fs4.retrig, 2)} | ${num(B.hh.retrig, 2)} |
| Golden Cap / bónusz | ${num(B.fs3.caps, 2)} | ${num(B.fs4.caps, 2)} | ${num(B.hh.caps, 2)} |
| Last Call részesedése a nyereményből | ${pct(B.fs3.lcShare, 1)} | ${pct(B.fs4.lcShare, 1)} | ${pct(B.hh.lcShare, 1)} |
| Foam Meter a Last Callnál (átlag szint) | ~x${B.fs3.lcMult} | ~x${B.fs4.lcMult} | ~x${B.hh.lcMult} |
| Foam Meter a végén (medián) | x${B.fs3.medianFinal} | x${B.fs4.medianFinal} | x${B.hh.medianFinal} |
| Eléri az x100-at | ${pct(B.fs3.reach100, 1)} | ${pct(B.fs4.reach100, 1)} | ${pct(B.hh.reach100, 1)} |
| Eléri az x250-et | ${pct(B.fs3.reach250, 2)} | ${pct(B.fs4.reach250, 2)} | ${pct(B.hh.reach250, 2)} |
| 20x alatti bónusz | ${pct(B.fs3.under20, 1)} | ${pct(B.fs4.under20, 1)} | ${pct(B.hh.under20, 1)} |
| 100x feletti bónusz | ${pct(B.fs3.over100, 1)} | ${pct(B.fs4.over100, 1)} | ${pct(B.hh.over100, 1)} |
| 1 000x feletti bónusz | ${pct(B.fs3.over1000, 3)} | ${pct(B.fs4.over1000, 3)} | ${pct(B.hh.over1000, 3)} |
| Max win (10 000x) | ${oneIn(B.fs3.pMax)} (${B.fs3.maxHits} db) | ${oneIn(B.fs4.pMax)} (${B.fs4.maxHits} db) | ${oneIn(B.hh.pMax)} (${B.hh.maxHits} db) |

A Last Call miatt nincs 0x-es bónusz: az utolsó pörgetés garantáltan nyer.

### Buy Beer Time eloszlás (${fmtN(R.buyFs.n)} vásárlás)

${histTable(R.buyFs)}

### Buy Happy Hour eloszlás (${fmtN(R.buyHh.n)} vásárlás)

${histTable(R.buyHh)}

## Paraméterek

### Kifizetési tábla (tét többszöröse, darabszám szerint)

| Szimbólum | ${cfg.payTiers.map((t, i) => (i < cfg.payTiers.length - 1 ? `${t}–${cfg.payTiers[i + 1] - 1}` : `${t}+`)).join(' | ')} |
|---|${cfg.payTiers.map(() => '---:').join('|')}|
${payRows}

Scatter-kifizetés (kakukkos órák száma → x): ${cfg.scatterPays.map((v, i) => (v ? `${i} → ${v}x` : null)).filter(Boolean).join(' · ')}

Foam Meter: ${cfg.foamMeter.map((x) => `x${x}`).join(' → ')}

### Szimbólum-valószínűségek cellánként (%)

| Mód | ${Object.keys(W.base).join(' | ')} |
|---|${Object.keys(W.base).map(() => '---:').join('|')}|
${['base', 'hunt', 'fs', 'hh'].map(wRow).join('\n')}

Oszloponként legfeljebb 1 scatter: ha egy oszlopban már van, oda nem kerülhet újabb (a többi szimbólum arányai változatlanok).

Mini Mug értékek (+1 / +2 / +3 / +5 szint) súlyai: ${Object.entries(cfg.mugValueWeights).map(([m, w]) => `${m}: ${w.join('/')}`).join(' · ')}

This Round's On Me: esély ${cfg.roundOnMe.chance[0]}/${cfg.roundOnMe.chance[1]}, lerakott korsók: ${cfg.roundOnMe.steins.map((k, i) => `${k} db (${cfg.roundOnMe.steinWeights[i]})`).join(', ')}

## Módszer

- Független cellák, súlyozott húzás módonként (base / hunt / fs / hh), oszloponként max. 1 scatter.
- RNG: xoshiro256** szálanként, torzításmentes egész húzással (Lemire). Seedek a \`math/results/final.json\`-ban.
- A Last Call rácsa feltételes eloszlás: újrahúzás, amíg nincs nyerés (scatter és Golden Cap nélkül).
- A max win (${fmtN(cfg.maxWin)}x) körönként érvényes; a bónusz azonnal véget ér, ha eléri.
- Futásméretek: alapjáték ${fmtN(N.base)} kör, Double Draft ${fmtN(N.hunt)} kör, Buy Beer Time ${fmtN(N.buyFs)}, 4-scatter bónusz ${fmtN(N.fs4)}, Buy Happy Hour ${fmtN(N.buyHh)}.
- Teljes futásidő: ${num((Date.now() - t0) / 60000)} perc, 2 szálon.
`;

writeFileSync(join(MATH_DIR, 'REPORT.md'), md);
mkdirSync(join(MATH_DIR, 'results'), { recursive: true });
writeFileSync(join(MATH_DIR, 'results', 'final.json'), JSON.stringify({ when: new Date().toISOString(), N, decomposition: D, bonus: B, raw: R }, null, 2) + '\n');
console.log(`REPORT.md written (${((Date.now() - t0) / 60000).toFixed(1)} min)`);
