// Where rounds are decided.
//  - ServerBackend: the Node server (server/server.mjs) owns the wallet and the RNG (production-like).
//  - LocalBackend: the same engine runs in the browser with Web Crypto (standalone demo / offline).
// Both return the same response shape: { roundId, time, bet, cost, win, balance, totals, round }.
import { createEngine, toCents } from '../../engine/engine.js';
import { cryptoRng } from '../../engine/rng.js';
import { validateRound } from '../../engine/validate.js';

export class LocalBackend {
  constructor(config) {
    this.config = config;
    this.engine = createEngine(config, cryptoRng());
    this.start = Math.round(config.economy.startBalance * 100);
    this.state = { balance: this.start, bet: 0, won: 0, rounds: 0 };
    this.log = [];
    this.kind = 'local';
  }
  async init() { return this.publicState(); }
  publicState() {
    const s = this.state;
    return { balance: s.balance, totals: { bet: s.bet, won: s.won, net: s.won - s.bet, rounds: s.rounds }, currency: this.config.economy.currency };
  }
  play(bet, costX100, decide, kind) {
    if (!this.config.economy.betLevels.map((b) => Math.round(b * 100)).includes(bet)) throw new Error('invalid bet');
    const cost = toCents(costX100, bet);
    if (this.state.balance < cost) throw new Error('insufficient balance');
    const round = decide();
    validateRound(this.engine.tables, round);
    const win = toCents(round.total, bet);
    const s = this.state;
    s.balance += win - cost; s.bet += cost; s.won += win; s.rounds++;
    const time = new Date().toISOString();
    const roundId = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
    this.log.unshift({ id: roundId, time, kind, bet, cost, win, freeSpins: round.freeSpins ? round.freeSpins.spins.length : 0, maxWin: round.maxWin });
    this.log.length = Math.min(this.log.length, 50);
    return { roundId, time, bet, cost, win, balance: s.balance, totals: this.publicState().totals, round };
  }
  async spin({ bet, doubleDraft }) {
    return this.play(bet, this.engine.cost('spin', { doubleDraft }), () => this.engine.spin({ doubleDraft }), doubleDraft ? 'doubleDraft' : 'spin');
  }
  async buy({ bet, kind }) {
    return this.play(bet, this.engine.cost('buy', { kind }), () => this.engine.buy(kind), `buy:${kind}`);
  }
  async history() { return this.log; }
  async reset() { this.state.balance = this.start; return this.publicState(); }
}

export class ServerBackend {
  constructor(config, base = '') { this.config = config; this.base = base; this.kind = 'server'; }
  async req(path, body) {
    const r = await fetch(this.base + path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
    return data;
  }
  async init() {
    let id = null;
    try { id = sessionStorage.getItem('beertime.session'); } catch {}
    if (id) { try { const s = await this.req(`/api/state?session=${encodeURIComponent(id)}`); this.session = id; return s; } catch {} }
    const s = await this.req('/api/session', {});
    this.session = s.session;
    try { sessionStorage.setItem('beertime.session', s.session); } catch {}
    return s;
  }
  spin({ bet, doubleDraft }) { return this.req('/api/spin', { session: this.session, bet, doubleDraft }); }
  buy({ bet, kind }) { return this.req('/api/buy', { session: this.session, bet, kind }); }
  async history() { return (await this.req(`/api/history?session=${encodeURIComponent(this.session)}`)).history; }
  reset() { return this.req('/api/reset', { session: this.session }); }
}

// Use the server when the page is served by it; otherwise (standalone file, artifact) play locally.
export async function pickBackend(config) {
  if (!globalThis.BEER_STANDALONE) {
    try {
      const b = new ServerBackend(config);
      const state = await b.init();
      return { backend: b, state };
    } catch { /* fall through to local play */ }
  }
  const b = new LocalBackend(config);
  return { backend: b, state: await b.init() };
}
