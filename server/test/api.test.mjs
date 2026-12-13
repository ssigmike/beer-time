// Integration test for the demo server: wallet arithmetic, validation, errors, static files.
// Usage: node server/test/api.test.mjs
import assert from 'node:assert/strict';
import { createServer } from '../server.mjs';

const srv = createServer().listen(0);
await new Promise((r) => srv.once('listening', r));
const base = `http://localhost:${srv.address().port}`;
const post = (p, body) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, body: await r.json() }));
const get = (p) => fetch(base + p).then(async (r) => ({ status: r.status, body: r.headers.get('content-type')?.includes('json') ? await r.json() : await r.text() }));

let ok = 0;
const check = (cond, msg) => { assert.ok(cond, msg); ok++; };

const s = (await post('/api/session', {})).body;
check(s.session && s.balance === 1000000, 'new session with 10,000.00');
let balance = s.balance, cost = 0, won = 0;
for (let i = 0; i < 300; i++) {
  const dd = i % 3 === 0;
  const r = await post('/api/spin', { session: s.session, bet: 100, doubleDraft: dd });
  check(r.status === 200, `spin ${i} ok`);
  check(r.body.cost === (dd ? 200 : 100), 'spin cost');
  check(r.body.win === r.body.round.total * 100 / 100, 'win = total x bet');
  balance += r.body.win - r.body.cost; cost += r.body.cost; won += r.body.win;
  check(r.body.balance === balance, 'balance arithmetic');
}
for (const kind of ['beerTime', 'happyHour']) {
  const r = await post('/api/buy', { session: s.session, bet: 20, kind });
  check(r.status === 200 && r.body.round.kind === 'buy' && r.body.round.freeSpins.spins.length >= 10, `buy ${kind}`);
  check(r.body.cost === (kind === 'beerTime' ? 2000 : 8000), 'buy cost at 0.20');
  balance += r.body.win - r.body.cost; cost += r.body.cost; won += r.body.win;
  check(r.body.balance === balance, 'balance after buy');
}
const st = (await get(`/api/state?session=${s.session}`)).body;
check(st.balance === balance && st.totals.bet === cost && st.totals.won === won && st.totals.net === won - cost, 'state totals');
const h = (await get(`/api/history?session=${s.session}`)).body.history;
check(h.length === 50 && h[0].kind.startsWith('buy:'), 'history keeps the last 50 rounds');

// errors
check((await post('/api/spin', { session: s.session, bet: 123 })).status === 400, 'invalid bet rejected');
check((await post('/api/spin', { session: 'nope', bet: 100 })).status === 404, 'unknown session');
check((await post('/api/buy', { session: s.session, bet: 100, kind: 'free' })).status === 400, 'unknown buy kind');
const poor = (await post('/api/session', {})).body;
check((await post('/api/buy', { session: poor.session, bet: 10000, kind: 'happyHour' })).status === 400, 'insufficient balance (400 x 100.00)');
const bad = await fetch(base + '/api/spin', { method: 'POST', body: '{not json' });
check(bad.status === 400, 'invalid JSON');
check((await get('/src/../../math/config.json')).status === 404 || (await get('/src/%2e%2e/%2e%2e/server/server.mjs')).status === 404, 'no path traversal');
check((await get('/src/..%2f..%2fserver%2fserver.mjs')).status === 404, 'no encoded traversal');
const cfg = await get('/config.json');
check(cfg.status === 200 && cfg.body.maxWin === 10000, 'config served');
const eng = await get('/engine/engine.js');
check(eng.status === 200 && eng.body.includes('createEngine'), 'engine served');

srv.close();
console.log(`server API: ${ok} checks passed`);
