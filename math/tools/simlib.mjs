// Helpers to build and run the C simulator from Node (no dependencies).
import { execFileSync } from 'node:child_process';
import { writeFileSync, readFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { flatten } from './flatten.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const MATH_DIR = join(here, '..');
export const SIM_SRC = join(MATH_DIR, 'sim', 'beer_sim.c');
export const BUILD_DIR = join(MATH_DIR, 'build');
export const SIM_BIN = join(BUILD_DIR, 'beer_sim');

export function loadConfig(path = join(MATH_DIR, 'config.json')) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function buildSim() {
  mkdirSync(BUILD_DIR, { recursive: true });
  const fresh = existsSync(SIM_BIN) && statSync(SIM_BIN).mtimeMs > statSync(SIM_SRC).mtimeMs;
  if (!fresh) {
    execFileSync('gcc', ['-O3', '-march=native', '-pthread', '-o', SIM_BIN, SIM_SRC, '-lm'], { stdio: 'inherit' });
  }
  return SIM_BIN;
}

let tmpCounter = 0;
export function runSim(cfg, mode, n, { seed = 1, threads = 2 } = {}) {
  buildSim();
  const file = join(BUILD_DIR, `tmp_${process.pid}_${tmpCounter++}.cfg`);
  writeFileSync(file, flatten(cfg));
  const out = execFileSync(SIM_BIN, [file, mode, String(n), String(seed), String(threads)], {
    encoding: 'utf8',
    maxBuffer: 1 << 24,
  });
  return JSON.parse(out);
}

export const clone = (o) => JSON.parse(JSON.stringify(o));

// JSON with number arrays and small flat objects kept on one line (readable config diffs).
export function formatConfig(cfg) {
  const inline = (v) =>
    (Array.isArray(v) && v.every((x) => typeof x !== 'object')) ||
    (v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every((x) => typeof x !== 'object'));
  const fmt = (v, ind) => {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (inline(v)) {
      return Array.isArray(v)
        ? `[${v.map((x) => JSON.stringify(x)).join(', ')}]`
        : `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${JSON.stringify(x)}`).join(', ')} }`;
    }
    const pad = '  '.repeat(ind + 1), end = '  '.repeat(ind);
    if (Array.isArray(v)) return `[\n${v.map((x) => pad + fmt(x, ind + 1)).join(',\n')}\n${end}]`;
    return `{\n${Object.entries(v).map(([k, x]) => `${pad}${JSON.stringify(k)}: ${fmt(x, ind + 1)}`).join(',\n')}\n${end}}`;
  };
  return fmt(cfg, 0) + '\n';
}

export function saveConfig(cfg, path = join(MATH_DIR, 'config.json')) {
  writeFileSync(path, formatConfig(cfg));
}

// Multiply every paytable value by k (used while searching for the paytable scale).
export function scalePaytable(cfg, k) {
  for (const s of Object.keys(cfg.paytable)) cfg.paytable[s] = cfg.paytable[s].map((v) => v * k);
  return cfg;
}

// Base-game RTP components from a natural-game result (per unit of bet cost).
export function components(res) {
  const n = res.n, c = res.cost;
  return {
    base: res.baseWin / n / c,
    roundOnMe: res.tromWin / n / c,
    scatter: res.scatWin / n / c,
    fs3: res.fsWin[0] / n / c,
    fs4: res.fsWin[1] / n / c,
    hh: res.fsWin[2] / n / c,
    capLoss: res.capLoss / n / c,
    total: res.rtp,
  };
}
