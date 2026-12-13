// Beer Time – the playable game scene: layout, input, and the animation of engine round logs.
import {
  drawBackground, drawGridPanel, drawLogo, drawTitle, drawPetra, drawSpinButton, drawIconButton,
  drawPill, drawChip, drawBar, drawStat, setArtResolution, PALETTE,
} from './art.js';
import { GridView, Particles, Shake, drawFoamFlood, drawWinTitle, ease } from './fx.js';

export const W = 720;
export const H = 1280;
const L = {
  grid: { x: 24, y: 360, w: 672, h: 560 },
  petra: { x: 418, y: 22, s: 0.98 },
  logo: { x: 222, y: 138, h: 60 },
  buy: { x: 36, y: 214, w: 250, h: 58 },
  dd: { x: 36, y: 282, w: 250, h: 52 },
  fsChip: { x: 36, y: 214, w: 250, h: 52 },
  capsChip: { x: 36, y: 276, w: 250, h: 52 },
  menu: { x: 44, y: 44, r: 24 },
  sound: { x: 104, y: 44, r: 24 },
  msgY: 958,
  barY: 1000,
  spin: { x: 360, y: 1100, r: 68 },
  minus: { x: 244, y: 1100, r: 32 },
  plus: { x: 476, y: 1100, r: 32 },
  info: { x: 652, y: 1152, r: 26 },
};
// a calm, non-winning grid shown before the first spin (decoration only)
const START_GRID = [
  ['L2', 'H3', 'L4', 'H1', 'L3'], ['L1', 'L4', 'H2', 'L3', 'H4'], ['H4', 'L3', 'L1', 'SC', 'L2'],
  ['L3', 'H1', 'L2', 'L4', 'L1'], ['H2', 'L1', 'H4', 'L2', 'H3'], ['L4', 'L2', 'L3', 'H2', 'L1'],
].map((col) => col.map((id) => ({ id })));

const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const clock = () => performance.now() / 1000;
const reduceMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// decoration-only randomness (bubbles); outcomes never use this
let decorSeed = 12345;
const decor = () => ((decorSeed = (decorSeed * 1664525 + 1013904223) >>> 0) / 4294967296);

export function money(cents) {
  const sign = cents < 0 ? '−' : '';
  return sign + (Math.abs(cents) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export class Game {
  constructor({ canvas, config, backend, state, audio, ui }) {
    this.cv = canvas;
    this.g = canvas.getContext('2d');
    this.cfg = config;
    this.backend = backend;
    this.audio = audio;
    this.ui = ui;
    this.meter = config.foamMeter;
    this.lmax = this.meter.length - 1;
    this.bets = config.economy.betLevels.map((b) => Math.round(b * 100));
    this.betIdx = Math.max(0, this.bets.indexOf(Math.round(config.economy.defaultBet * 100)));
    this.S = {
      balance: state.balance, totals: state.totals, dd: false, phase: 'idle',
      level: 0, shown: 0, roundWin: 0, msg: null, pose: 'idle', poseUntil: 0, banner: null,
      fs: null, panel: null, floodOn: false, floodT: 0, flood: 0, big: null,
      sessionStart: Date.now(), lastCheck: Date.now(), muted: false, pressed: null,
    };
    this.grid = new GridView();
    this.grid.layout(L.grid.x, L.grid.y, L.grid.w, L.grid.h);
    this.grid.setGrid(START_GRID, clock() - 5);
    this.fx = new Particles();
    this.shake = new Shake();
    this.mug = { x: 500, y: 230, size: 147 };
    this.tapWaiters = [];
    this.bindInput();
    this.resize();
    addEventListener('resize', () => this.resize());
    this.last = clock();
    requestAnimationFrame(() => this.frame());
  }

  // ------------------------------------------------------------------ helpers
  get bet() { return this.bets[this.betIdx]; }
  costCents(kind = 'spin') {
    if (kind === 'spin') return this.bet * (this.S.dd ? this.cfg.doubleDraft.cost : 1);
    return Math.round(this.bet * this.cfg.buy[kind].cost);
  }
  cents(x100) { return (x100 * this.bet) / 100; }
  setPose(p, secs) { this.S.pose = p; this.S.poseUntil = clock() + secs; }
  say(text, color = '#ffffff', secs = 2.5) { this.S.msg = { text, color, until: clock() + secs }; }
  banner(text, style = 'gold', secs = 1.6, sub = '') { this.S.banner = { text, style, sub, t0: clock(), until: clock() + secs }; }
  setLevel(lv, sound = true) {
    if (lv > this.S.level && sound) this.audio.sfx('meter', undefined, lv);
    this.S.level = lv;
  }
  waitTap(timeout = 0) {
    return new Promise((res) => {
      const w = { res, timer: timeout ? setTimeout(() => this.resolveTap(w), timeout * 1000) : null };
      this.tapWaiters.push(w);
    });
  }
  resolveTap(w) {
    const i = this.tapWaiters.indexOf(w);
    if (i < 0) return;
    this.tapWaiters.splice(i, 1);
    clearTimeout(w.timer);
    w.res();
  }
  tap() { const w = this.tapWaiters[0]; if (w) { this.resolveTap(w); return true; } return false; }

  // ------------------------------------------------------------------ input
  buttons() {
    const S = this.S, idle = S.phase === 'idle';
    const list = [
      { id: 'menu', ...L.menu, on: true },
      { id: 'sound', ...L.sound, on: true },
      { id: 'info', ...L.info, on: true },
      { id: 'spin', ...L.spin, on: idle && S.balance >= this.costCents('spin') },
      { id: 'minus', ...L.minus, on: idle && this.betIdx > 0 },
      { id: 'plus', ...L.plus, on: idle && this.betIdx < this.bets.length - 1 },
    ];
    if (!S.fs) {
      list.push({ id: 'buy', ...L.buy, on: idle && !S.dd });
      list.push({ id: 'dd', ...L.dd, on: idle });
    }
    return list;
  }
  hit(x, y) {
    for (const b of this.buttons()) {
      const inside = b.r ? (x - b.x) ** 2 + (y - b.y) ** 2 <= (b.r + 8) ** 2 : x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
      if (inside) return b;
    }
    return null;
  }
  toLogical(e) {
    const r = this.cv.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  }
  bindInput() {
    this.cv.addEventListener('pointerdown', (e) => {
      this.audio.init();
      this.ui.unlockMusic?.();
      if (this.ui.isOpen()) return;
      const [x, y] = this.toLogical(e);
      const b = this.hit(x, y);
      if (b && b.on && ['menu', 'sound', 'info'].includes(b.id)) { this.press(b); return; }
      if (this.tap()) return;
      if (b && b.on) this.press(b);
    });
    // Touch pointerdown is not a user activation on mobile browsers: unlock (resume) audio again on release.
    const unlock = () => { this.audio.init(); this.ui.unlockMusic?.(); };
    for (const t of ['pointerup', 'touchend', 'click']) addEventListener(t, unlock, { passive: true });
    addEventListener('keydown', (e) => {
      if (this.ui.isOpen()) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.audio.init();
        this.ui.unlockMusic?.();
        if (!this.tap() && this.S.phase === 'idle') this.spin();
      }
    });
  }
  press(b) {
    this.S.pressed = { id: b.id, until: clock() + 0.15 };
    this.audio.sfx('click');
    const S = this.S;
    switch (b.id) {
      case 'spin': this.spin(); break;
      case 'minus': this.betIdx--; break;
      case 'plus': this.betIdx++; break;
      case 'dd': S.dd = !S.dd; this.say(S.dd ? 'DOUBLE DRAFT ON · BET ×2' : 'DOUBLE DRAFT OFF', PALETTE.amber, 1.8); break;
      case 'buy': this.openBuy(); break;
      case 'info': this.ui.paytable(this.bet); break;
      case 'menu': this.ui.menu(); break;
      case 'sound': S.muted = !S.muted; this.audio.setMuted(S.muted); break;
    }
  }
  async openBuy() {
    const kind = await this.ui.buyMenu({ bet: this.bet, balance: this.S.balance, costs: { beerTime: this.costCents('beerTime'), happyHour: this.costCents('happyHour') } });
    if (kind) this.buy(kind);
  }

  // ------------------------------------------------------------------ rounds
  async spin() { return this.round('spin'); }
  async buy(kind) { return this.round(kind); }
  async round(kind) {
    const S = this.S;
    if (S.phase !== 'idle') return;
    const cost = this.costCents(kind);
    if (S.balance < cost) { this.say('NOT ENOUGH CREDITS', PALETTE.red); return; }
    S.phase = 'round';
    S.balance -= cost;
    S.roundWin = 0;
    S.msg = null;
    let res;
    try {
      res = kind === 'spin' ? await this.backend.spin({ bet: this.bet, doubleDraft: S.dd }) : await this.backend.buy({ bet: this.bet, kind });
    } catch (e) {
      S.balance += cost;
      S.phase = 'idle';
      this.ui.toast(`Round failed: ${e.message}`);
      return;
    }
    try { await this.playRound(res.round, res.win); }
    catch (e) { console.error(e); }
    S.balance = res.balance;
    S.totals = res.totals;
    S.roundWin = res.win;
    S.phase = 'idle';
    this.ui.announce(res.win > 0 ? `Win ${money(res.win)}. Balance ${money(res.balance)}.` : `No win. Balance ${money(res.balance)}.`);
    this.checkReality();
  }

  async playRound(R, winCents) {
    const S = this.S;
    if (R.base) {
      await this.playSpin(R.base, { fs: false });
      if (R.scatterPay) {
        S.roundWin += this.cents(R.scatterPay);
        this.say(`${R.base.scatters} BEER CLOCKS PAY ${money(this.cents(R.scatterPay))}`, PALETTE.amber, 2.2);
      }
    }
    if (R.freeSpins) await this.playFreeSpins(R.freeSpins, R);
    S.roundWin = winCents;
    const x = R.total / 100;
    if (x >= this.cfg.presentation.bigWin || R.maxWin) await this.bigWin(winCents, R.maxWin);
    else if (winCents > 0 && !R.freeSpins) this.say(`WIN ${money(winCents)}`, PALETTE.amber, 2.5);
    S.level = 0;
  }

  // one spin with its whole tumble chain
  async playSpin(sp, { fs }) {
    const S = this.S, G = this.grid;
    this.audio.sfx('spin');
    S.level = sp.levelStart;
    G.setGrid(sp.grid.map((col) => col.map((c) => ({ id: c.s, value: c.v }))), clock());
    this.audio.sfx('land', this.audio.now + 0.25);
    await wait(0.85);
    if (sp.roundOnMe) {
      this.setPose('cheers', 2.4);
      this.banner("THIS ROUND'S ON ME!", 'gold', 1.6);
      this.audio.sfx('cap');
      this.audio.sfx('clink', this.audio.now + 0.2);
      await wait(0.7);
      for (const [c, r] of sp.roundOnMe) {
        const [x, y] = G.cellCenter(c, r);
        this.fx.pour(this.mug.x, this.mug.y - this.mug.size * 0.3, x, y, 8, 90);
        await wait(0.12);
        G.transform(c, r, 'H1', clock());
        this.audio.sfx('pop', undefined, 0.8);
      }
      await wait(0.4);
    }
    await this.playLanding(sp.landing);
    for (const step of sp.steps) {
      G.clearMarks();
      G.markWin(step.wins.map((w) => w.s), clock());
      if (!this.S.fs || step === sp.steps[0]) this.setPose('wink', 1.2);
      this.audio.sfx('clink', undefined, 0.14);
      const pay = this.cents(step.pay), win = this.cents(step.win);
      this.say(step.mult > 1 ? `${money(pay)} × x${step.mult} = ${money(win)}` : `WIN ${money(win)}`, step.mult > 1 ? PALETTE.amber : '#ffffff', 1.6);
      S.roundWin = Math.min(S.roundWin + win, this.cents(this.cfg.maxWin * 100));
      if (S.fs) S.fs.win += win;
      await wait(0.65);
      G.popWinners(clock(), ['MM', 'GC']);
      this.audio.sfx('pops', undefined, Math.min(12, step.wins.reduce((a, w) => a + w.n, 0)));
      this.shake.kick(reduceMotion() ? 0 : 4 + Math.min(10, step.mult / 10));
      await wait(0.3);
      this.setLevel(step.levelAfterWin);
      this.fx.splash(this.mug.x, this.mug.y - this.mug.size * 0.3, 6, 40, PALETTE.foam);
      G.refill(step.refill.map((col) => col.map((c) => ({ id: c.s, value: c.v }))), clock());
      this.audio.sfx('land', undefined, 3);
      await wait(0.55);
      await this.playLanding({ pours: step.pours, caps: step.caps });
    }
    G.clearMarks();
    const need = fs ? 2 : 3;
    if (sp.scatters >= need) {
      sp.scatterPos.forEach(([c, r], i) => {
        G.highlight(c, r, clock());
        const [x, y] = G.cellCenter(c, r);
        this.fx.sparkles(x, y, 18, 60);
        this.audio.sfx('cuckoo', this.audio.now + i * 0.3);
      });
      this.shake.kick(reduceMotion() ? 0 : 6);
      await wait(0.4 + sp.scatters * 0.3);
    }
  }

  async playLanding({ pours, caps }) {
    const S = this.S, G = this.grid;
    for (const p of pours) {
      const k = G.cellAt(p.c, p.r);
      const [x, y] = G.cellCenter(p.c, p.r);
      this.fx.pour(x, y - 30, this.mug.x, this.mug.y - this.mug.size * 0.3, 22, 110);
      this.audio.sfx('pour', undefined, 0.7, 0.25);
      if (k) k.value = 0;
      await wait(0.6);
      this.fx.splash(this.mug.x, this.mug.y - this.mug.size * 0.35, 12, 60, PALETTE.foam);
      this.setLevel(p.level);
      this.setPose('wink', 0.8);
      this.shake.kick(reduceMotion() ? 0 : 3);
      await wait(0.2);
    }
    for (const cp of caps) {
      const k = G.cellAt(cp.c, cp.r);
      const [x, y] = G.cellCenter(cp.c, cp.r);
      this.fx.sparkles(x, y, 14, 50);
      this.fx.pour(x, y, L.capsChip.x + 30, L.capsChip.y + 26, 8, 70);
      this.audio.sfx('ting', undefined, 1 + cp.total * 0.04);
      if (k) k.dim = true;
      await wait(0.3);
      if (S.fs) S.fs.caps = cp.total;
    }
  }

  async playFreeSpins(F, R) {
    const S = this.S;
    const happy = F.mode === 'hh';
    S.fs = { name: happy ? 'HAPPY HOUR' : 'BEER TIME', happy, played: 0, total: F.awarded, caps: 0, win: 0 };
    if (R.kind !== 'buy') { this.audio.beerTime(); this.setPose('cheers', 3); await wait(1.4); }
    else { this.audio.sfx('cap'); this.audio.sfx('pour', this.audio.now + 0.1, 1.2); }
    // intro panel: tap to start
    S.panel = { kind: 'intro', title: happy ? 'HAPPY HOUR!' : 'BEER TIME!', style: happy ? 'blue' : 'gold', lines: [`${F.awarded} FREE SPINS`, `FOAM METER STARTS AT x${this.meter[F.startLevel]}`], hint: 'TAP TO START', t0: clock() };
    await this.waitTap(12);
    S.panel = null;
    this.ui.playMusic?.('bonus');
    S.level = F.startLevel;
    await wait(0.4);
    for (const sp of F.spins) {
      S.fs.played++;
      if (sp.lastCall) await this.lastCall(sp.lastCall);
      await this.playSpin(sp, { fs: true });
      if (sp.retrigger) {
        S.fs.total += sp.retrigger;
        this.banner(`+${sp.retrigger} FREE SPINS`, 'gold', 1.6);
        this.setPose('cheers', 1.5);
        this.audio.sfx('fanfare', undefined, 74);
        await wait(1.5);
      }
      await wait(0.35);
    }
    if (F.capped) { this.banner('MAX WIN!', 'red', 2); await wait(1.5); }
    this.ui.playMusic?.('base');
    const x = R.total / 100;
    if (x < this.cfg.presentation.bigWin && !R.maxWin) {
      S.panel = { kind: 'outro', title: S.fs.name, style: happy ? 'blue' : 'gold', lines: ['TOTAL WIN', money(this.cents(F.total))], hint: 'TAP TO CONTINUE', t0: clock() };
      this.audio.sfx('clink');
      await this.waitTap(6);
      S.panel = null;
    }
    S.fs = null;
    S.level = 0;
  }

  async lastCall(lc) {
    const S = this.S;
    this.setPose('bell', 2.8);
    this.banner('LAST CALL', 'red', 1.8, lc.caps ? `${lc.caps} GOLDEN CAP${lc.caps > 1 ? 'S' : ''} POUR IN` : 'GUARANTEED WIN');
    this.audio.lastCall();
    await wait(1.0);
    for (let i = 0; i < lc.caps; i++) {
      this.fx.pour(L.capsChip.x + 30, L.capsChip.y + 26, this.mug.x, this.mug.y - this.mug.size * 0.3, 10, 80);
      this.fx.sparkles(L.capsChip.x + 30, L.capsChip.y + 26, 10, 40);
      this.audio.sfx('ting', undefined, 1 + i * 0.08);
      await wait(0.35);
      S.fs.caps = lc.caps - i - 1;
      this.setLevel(Math.min(this.lmax, lc.levelBefore + i + 1));
    }
    S.level = lc.levelAfter;
    await wait(0.5);
  }

  async bigWin(winCents, isMax) {
    const S = this.S, pres = this.cfg.presentation;
    const tierOf = (c) => {
      const x = c / this.bet;
      return isMax && c >= winCents ? ['MAX WIN', 'red'] : x >= pres.epicWin ? ['EPIC WIN', 'red'] : x >= pres.megaWin ? ['MEGA WIN', 'blue'] : ['BIG WIN', 'gold'];
    };
    const xFinal = winCents / this.bet;
    const dur = xFinal >= pres.epicWin ? 6 : xFinal >= pres.megaWin ? 4.5 : 3;
    S.floodOn = true; S.floodT = clock();
    this.setPose('cheers', dur + 3);
    this.audio.bigWin();
    this.shake.kick(reduceMotion() ? 0 : 14);
    const t0 = clock();
    let skipped = false;
    this.waitTap().then(() => { skipped = true; });
    while (!skipped && clock() - t0 < dur) {
      const amt = Math.round(winCents * ease.inOut(Math.min(1, (clock() - t0) / dur)));
      S.big = { amount: amt, tier: tierOf(amt) };
      if (!reduceMotion() && decor() < 0.3) this.fx.bubbles(decor() * W, H * (0.5 + decor() * 0.4), 3, 60);
      await wait(0.05);
    }
    if (!skipped) this.tap();
    S.big = { amount: winCents, tier: tierOf(winCents) };
    await this.waitTap(5);
    S.floodOn = false; S.floodT = clock(); S.big = null;
    await wait(0.4);
  }

  checkReality() {
    const mins = this.cfg.presentation.realityCheckMinutes;
    if (Date.now() - this.S.lastCheck < mins * 60000) return;
    this.S.lastCheck = Date.now();
    this.ui.realityCheck({ minutes: Math.round((Date.now() - this.S.sessionStart) / 60000), net: this.S.totals.net });
  }

  // ------------------------------------------------------------------ rendering
  resize() {
    const r = this.cv.getBoundingClientRect();
    const dpr = Math.min(3, devicePixelRatio || 1);
    this.cv.width = Math.round(r.width * dpr);
    this.cv.height = Math.round(r.height * dpr);
    this.scale = (r.width / W) * dpr;
    setArtResolution(this.scale);
    const b = document.createElement('canvas');
    b.width = this.cv.width; b.height = this.cv.height;
    const g = b.getContext('2d');
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    drawBackground(g, W, H);
    drawLogo(g, L.logo.x, L.logo.y, L.logo.h);
    drawGridPanel(g, L.grid.x, L.grid.y, L.grid.w, L.grid.h);
    drawBar(g, 0, L.barY, W, H - L.barY);
    this.bg = b;
  }

  frame() {
    requestAnimationFrame(() => this.frame());
    const t = clock(), dt = Math.min(0.05, t - this.last);
    this.last = t;
    const S = this.S, g = this.g;
    this.grid.update(dt, t);
    this.fx.update(dt);
    this.shake.update(dt);
    S.shown += (S.level - S.shown) * Math.min(1, dt * 6);
    S.flood = S.floodOn ? Math.min(1, (t - S.floodT) / 1.4) : Math.max(0, S.flood - dt * 1.5);
    if (t > S.poseUntil) S.pose = 'idle';

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.cv.width, this.cv.height);
    const [ox, oy] = this.shake.offset();
    g.setTransform(this.scale, 0, 0, this.scale, ox * this.scale, oy * this.scale);
    g.drawImage(this.bg, 0, 0, W, H);
    const pressed = (id) => S.pressed && S.pressed.id === id && t < S.pressed.until;
    const btn = Object.fromEntries(this.buttons().map((b) => [b.id, b]));

    drawIconButton(g, L.menu.x, L.menu.y, L.menu.r, 'menu');
    drawIconButton(g, L.sound.x, L.sound.y, L.sound.r, S.muted ? 'mute' : 'sound', { active: S.muted });
    if (S.fs) {
      const f = S.fs;
      drawChip(g, L.fsChip.x, L.fsChip.y, L.fsChip.w, L.fsChip.h, f.happy ? 'HAPPY HOUR' : 'FREE SPINS', `${f.played} / ${f.total}`);
      drawChip(g, L.capsChip.x, L.capsChip.y, L.capsChip.w, L.capsChip.h, 'GOLDEN CAPS', String(f.caps), 'GC');
    } else {
      g.globalAlpha = btn.buy?.on ? 1 : 0.45;
      drawPill(g, L.buy.x, L.buy.y, L.buy.w, L.buy.h, 'BONUS BUY', { sub: S.dd ? 'off with Double Draft' : `from ${money(this.costCents('beerTime'))}` });
      g.globalAlpha = btn.dd?.on ? 1 : 0.6;
      drawPill(g, L.dd.x, L.dd.y, L.dd.w, L.dd.h, 'DOUBLE DRAFT', { fill: '#2b211b', color: '#ffffff', toggle: S.dd });
      g.globalAlpha = 1;
    }
    const lvl = Math.max(0, Math.min(this.lmax, Math.round(S.shown)));
    this.mug = drawPetra(g, L.petra.x, L.petra.y, L.petra.s, { pose: S.pose, t, level01: (S.shown + 1) / this.meter.length, label: `x${this.meter[lvl]}` });

    this.grid.draw(g, t);
    this.fx.draw(g);

    // message line between the grid and the bar
    if (S.msg && t < S.msg.until) {
      g.globalAlpha = Math.min(1, (S.msg.until - t) * 3);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 32px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = PALETTE.ink;
      g.strokeText(S.msg.text, W / 2, L.msgY);
      g.fillStyle = S.msg.color; g.fillText(S.msg.text, W / 2, L.msgY);
      g.globalAlpha = 1;
    }

    // bottom bar
    drawStat(g, 36, 1050, 'BALANCE', money(S.balance));
    drawStat(g, 36, 1130, S.dd ? 'BET ×2 (DOUBLE DRAFT)' : 'BET', money(this.bet), { color: S.dd ? PALETTE.amber : '#ffffff' });
    drawStat(g, 684, 1050, S.fs ? 'FREE SPINS WIN' : 'WIN', money(S.roundWin), { align: 'right', color: S.roundWin > 0 ? PALETTE.amber : '#ffffff' });
    g.globalAlpha = btn.minus.on ? 1 : 0.35;
    drawIconButton(g, L.minus.x, L.minus.y, L.minus.r, 'minus', { active: pressed('minus') });
    g.globalAlpha = btn.plus.on ? 1 : 0.35;
    drawIconButton(g, L.plus.x, L.plus.y, L.plus.r, 'plus', { active: pressed('plus') });
    g.globalAlpha = 1;
    drawSpinButton(g, L.spin.x, L.spin.y, L.spin.r, { pressed: pressed('spin') || S.phase !== 'idle', disabled: S.phase === 'idle' && !btn.spin.on, t: S.phase !== 'idle' ? t * 5 : 0 });
    drawIconButton(g, L.info.x, L.info.y, L.info.r, 'info');
    const secs = Math.floor((Date.now() - S.sessionStart) / 1000);
    const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    g.fillStyle = '#8c7f73'; g.font = '600 16px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillText(`RTP ${this.cfg.published.rtp.toFixed(2)}%  ·  Max win ${this.cfg.maxWin.toLocaleString('en-US')}x  ·  Session ${time}  ·  Net ${money(S.totals.net)}  ·  DEMO`, W / 2, 1244);

    // banners, panels, big win
    if (S.banner && t < S.banner.until) {
      const u = t - S.banner.t0;
      drawWinTitle(g, W, H * 1.14, S.banner.text, '', t, Math.min(1, u * 5) * 0.85, S.banner.style);
      if (S.banner.sub) {
        g.font = '900 30px system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = 7; g.strokeStyle = PALETTE.ink;
        g.strokeText(S.banner.sub, W / 2, H * 0.53); g.fillStyle = '#ffffff'; g.fillText(S.banner.sub, W / 2, H * 0.53);
      }
    }
    if (S.panel) this.drawPanel(g, S.panel, t);
    drawFoamFlood(g, W, H, S.flood, t);
    if (S.big && S.flood > 0.4) drawWinTitle(g, W, H, S.big.tier[0], money(S.big.amount), t, Math.min(1, (S.flood - 0.4) * 2.5), S.big.tier[1]);
    if (S.big && S.flood > 0.9 && this.tapWaiters.length) {
      g.font = '800 22px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(23,17,13,0.75)';
      g.fillText('TAP TO CONTINUE', W / 2, H * 0.62);
    }
  }

  drawPanel(g, p, t) {
    g.fillStyle = 'rgba(10,7,5,0.78)';
    g.fillRect(0, 0, W, H);
    const k = Math.min(1, (t - p.t0) * 4);
    g.save();
    g.translate(W / 2, H * 0.42);
    g.scale(0.8 + 0.2 * ease.outBack(k), 0.8 + 0.2 * ease.outBack(k));
    drawTitle(g, p.title, 0, -110, 92, p.style, { depth: 12, outline: 14 });
    g.textAlign = 'center'; g.textBaseline = 'middle';
    p.lines.forEach((line, i) => {
      const big = p.kind === 'outro' && i === 1;
      g.font = `900 ${big ? 64 : 34}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      g.lineJoin = 'round'; g.lineWidth = big ? 10 : 7; g.strokeStyle = PALETTE.ink;
      const y = 10 + i * (p.kind === 'outro' ? 80 : 56);
      g.strokeText(line, 0, y);
      g.fillStyle = big ? PALETTE.amber : '#ffffff';
      g.fillText(line, 0, y);
    });
    g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 4);
    g.font = '800 26px system-ui, sans-serif';
    g.fillStyle = '#ffffff';
    g.fillText(p.hint, 0, 230);
    g.globalAlpha = 1;
    g.restore();
  }
}
