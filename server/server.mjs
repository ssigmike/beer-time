#!/usr/bin/env node
// Beer Time – demo game server (RGS-style). Node built-ins only, no dependencies.
//
//   node server/server.mjs            -> http://localhost:8080
//   PORT=3000 node server/server.mjs
//
// The server owns the wallet and decides every outcome with the shared engine and the platform CSPRNG.
// Every round is replayed by engine/validate.js before the balance is touched.
//
// API (JSON):
//   POST /api/session                       -> new demo session          { session, balance, ... }
//   GET  /api/state?session=ID              -> balance and session totals
//   POST /api/spin   { session, bet, doubleDraft }   bet in cents
//   POST /api/buy    { session, bet, kind }          kind: beerTime | happyHour
//   POST /api/reset  { session }                     demo: refill the balance
//   GET  /api/history?session=ID            -> last 50 rounds
// Static: / (client/index.html), /src/* (client/src), /engine/*, /config.json (math/config.json)

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, normalize, extname, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { createEngine, toCents } from '../engine/engine.js';
import { cryptoRng } from '../engine/rng.js';
import { validateRound } from '../engine/validate.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG = JSON.parse(readFileSync(join(ROOT, 'math', 'config.json'), 'utf8'));
const engine = createEngine(CONFIG, cryptoRng());
const BETS = CONFIG.economy.betLevels.map((b) => Math.round(b * 100));
const START = Math.round(CONFIG.economy.startBalance * 100);
const SESSION_TTL_MS = 6 * 3600 * 1000;
const MAX_BODY = 16 * 1024;
const sessions = new Map();

const STATIC = [
  ['/src/', join(ROOT, 'client', 'src')],
  ['/engine/', join(ROOT, 'engine')],
];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'",
};

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

function send(res, status, body, type = 'application/json; charset=utf-8', extra = {}) {
  const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(data), ...SECURITY, ...extra });
  res.end(data);
}
async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw new HttpError(413, 'body too large');
    chunks.push(c);
  }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new HttpError(400, 'invalid JSON'); }
}

// ------------------------------------------------------------------ sessions / wallet
function newSession() {
  const s = { id: randomUUID(), balance: START, created: Date.now(), lastSeen: Date.now(), bet: 0, won: 0, rounds: 0, history: [] };
  sessions.set(s.id, s);
  return s;
}
function getSession(id) {
  const s = typeof id === 'string' ? sessions.get(id) : null;
  if (!s) throw new HttpError(404, 'unknown session');
  s.lastSeen = Date.now();
  return s;
}
const publicState = (s) => ({ session: s.id, balance: s.balance, totals: { bet: s.bet, won: s.won, net: s.won - s.bet, rounds: s.rounds }, started: s.created, currency: CONFIG.economy.currency });
function checkBet(bet) {
  if (!Number.isInteger(bet) || !BETS.includes(bet)) throw new HttpError(400, `bet must be one of ${BETS.join(', ')} (cents)`);
  return bet;
}
// play: debit, decide, validate, credit – synchronously, so two requests cannot interleave on a session
function play(s, bet, costX100, decide, label) {
  const cost = toCents(costX100, bet);
  if (s.balance < cost) throw new HttpError(400, 'insufficient balance');
  const round = decide();
  validateRound(engine.tables, round);
  const win = toCents(round.total, bet);
  s.balance += win - cost;
  s.bet += cost;
  s.won += win;
  s.rounds++;
  const id = randomUUID();
  const time = new Date().toISOString();
  s.history.unshift({ id, time, kind: label, bet, cost, win, freeSpins: round.freeSpins ? round.freeSpins.spins.length : 0, maxWin: round.maxWin });
  s.history.length = Math.min(s.history.length, 50);
  return { roundId: id, time, bet, cost, win, balance: s.balance, totals: publicState(s).totals, round };
}

// ------------------------------------------------------------------ routing
async function api(req, res, url) {
  const p = url.pathname;
  if (p === '/api/session' && req.method === 'POST') { await readJson(req); return send(res, 200, publicState(newSession()), undefined, { 'Cache-Control': 'no-store' }); }
  if (p === '/api/state' && req.method === 'GET') return send(res, 200, publicState(getSession(url.searchParams.get('session'))), undefined, { 'Cache-Control': 'no-store' });
  if (p === '/api/history' && req.method === 'GET') return send(res, 200, { history: getSession(url.searchParams.get('session')).history }, undefined, { 'Cache-Control': 'no-store' });
  if (p === '/api/spin' && req.method === 'POST') {
    const b = await readJson(req);
    const s = getSession(b.session), bet = checkBet(b.bet), dd = b.doubleDraft === true;
    return send(res, 200, play(s, bet, engine.cost('spin', { doubleDraft: dd }), () => engine.spin({ doubleDraft: dd }), dd ? 'doubleDraft' : 'spin'));
  }
  if (p === '/api/buy' && req.method === 'POST') {
    const b = await readJson(req);
    const s = getSession(b.session), bet = checkBet(b.bet);
    if (b.kind !== 'beerTime' && b.kind !== 'happyHour') throw new HttpError(400, 'kind must be beerTime or happyHour');
    return send(res, 200, play(s, bet, engine.cost('buy', { kind: b.kind }), () => engine.buy(b.kind), `buy:${b.kind}`));
  }
  if (p === '/api/reset' && req.method === 'POST') {
    const b = await readJson(req);
    const s = getSession(b.session);
    s.balance = START;
    return send(res, 200, publicState(s));
  }
  throw new HttpError(p.startsWith('/api/') ? 404 : 405, 'not found');
}

async function serveStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'method not allowed');
  let file = null;
  const p = decodeURIComponent(url.pathname);
  if (p === '/' || p === '/index.html') file = join(ROOT, 'client', 'index.html');
  else if (p === '/config.json') file = join(ROOT, 'math', 'config.json');
  else for (const [prefix, dir] of STATIC) {
    if (!p.startsWith(prefix)) continue;
    const f = normalize(join(dir, p.slice(prefix.length)));
    if (f.startsWith(dir + sep)) file = f;
  }
  if (!file || !MIME[extname(file)]) throw new HttpError(404, 'not found');
  let data;
  try { data = await readFile(file); } catch { throw new HttpError(404, 'not found'); }
  send(res, 200, data, MIME[extname(file)], { 'Cache-Control': 'no-cache' });
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname.startsWith('/api/')) await api(req, res, url);
      else await serveStatic(req, res, url);
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error(e);
      if (!res.headersSent) send(res, status, { error: status === 500 ? 'internal error' : e.message });
    }
  });
}

// drop idle sessions
setInterval(() => { const t = Date.now(); for (const [id, s] of sessions) if (t - s.lastSeen > SESSION_TTL_MS) sessions.delete(id); }, 60_000).unref();

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT) || 8080;
  createServer().listen(port, () => console.log(`Beer Time server: http://localhost:${port}`));
}
