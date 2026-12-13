// Converts math/config.json into the flat "key v1 v2 ..." format read by the C simulator.
// Usage: node math/tools/flatten.mjs [config.json] > out.cfg
import { readFileSync } from 'node:fs';

const SYM = ['H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4', 'SC', 'MM', 'GC'];
const MODES = ['base', 'hunt', 'fs', 'hh'];

export function flatten(cfg) {
  const out = [];
  const line = (k, arr) => out.push(`${k} ${arr.join(' ')}`);
  line('pay_tiers', cfg.payTiers);
  SYM.slice(0, 8).forEach((s, i) => line(`pay_${i}`, cfg.paytable[s]));
  line('meter', cfg.foamMeter);
  for (const m of MODES) {
    line(`w_${m}`, SYM.map((s) => cfg.weights[m][s] ?? 0));
    line(`mugw_${m}`, cfg.mugValueWeights[m]);
  }
  line('mugval', cfg.mugValues);
  line('trom_chance', cfg.roundOnMe.chance);
  line('trom_n', cfg.roundOnMe.steins);
  line('trom_nw', cfg.roundOnMe.steinWeights);
  line('scatpay', cfg.scatterPays);
  const t = cfg.freeSpins.trigger;
  const modeIdx = (m) => MODES.indexOf(m);
  line('fs_spins', ['3', '4', '5'].map((k) => t[k].spins));
  line('fs_start', ['3', '4', '5'].map((k) => t[k].startLevel));
  line('fs_mode', ['3', '4', '5'].map((k) => modeIdx(t[k].mode)));
  line('retrig', cfg.freeSpins.retrigger);
  const b = cfg.buy;
  line('buy_fs', [b.beerTime.cost, b.beerTime.spins, b.beerTime.startLevel, modeIdx(b.beerTime.mode)]);
  line('buy_hh', [b.happyHour.cost, b.happyHour.spins, b.happyHour.startLevel, modeIdx(b.happyHour.mode)]);
  line('hunt_cost', [cfg.doubleDraft.cost]);
  line('maxwin', [cfg.maxWin]);
  return out.join('\n') + '\n';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const path = process.argv[2] ?? new URL('../config.json', import.meta.url).pathname;
  process.stdout.write(flatten(JSON.parse(readFileSync(path, 'utf8'))));
}
