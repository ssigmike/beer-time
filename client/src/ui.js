// Beer Time – HTML overlays on top of the game canvas: menu, paytable & rules, bonus buy,
// history, reality check, toasts and the screen reader live region.
import { drawSymbol, setArtResolution, getArtResolution } from './art.js';
import { money } from './game.js';

const NAMES = { H1: 'Stein', H2: 'Keg', H3: 'Bottle', H4: 'Tap', L1: 'Pretzel', L2: 'Hop', L3: 'Barley', L4: 'Cap', SC: 'Beer Clock', MM: 'Mini Mug', GC: 'Golden Cap' };

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
function symbolCanvas(id, size = 44, value) {
  const dpr = Math.min(3, devicePixelRatio || 1);
  const c = el('canvas', { width: size * dpr, height: size * dpr, role: 'img', 'aria-label': NAMES[id] });
  c.style.width = `${size}px`; c.style.height = `${size}px`;
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const prev = getArtResolution();
  setArtResolution(dpr);
  drawSymbol(g, id, size / 2, size / 2, size * 0.92, { value });
  setArtResolution(prev);
  return c;
}

export class UI {
  constructor(root, { config, audio, backend }) {
    this.root = root;
    this.cfg = config;
    this.audio = audio;
    this.backend = backend;
    this.settings = { sfx: true, music: true };
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem('beertime.settings') || '{}')); } catch {}
    this.track = 'base';
    this.layer = el('div', { class: 'overlay', hidden: true, role: 'dialog', 'aria-modal': 'true', onclick: (e) => { if (e.target === this.layer && this.dismissable) this.close(); } });
    this.live = el('div', { class: 'sr-only', 'aria-live': 'polite' });
    this.toastEl = el('div', { class: 'toast', role: 'status', hidden: true });
    root.append(this.layer, this.live, this.toastEl);
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.isOpen() && this.dismissable) this.close(); });
    this.onReset = null;
  }
  save() { try { localStorage.setItem('beertime.settings', JSON.stringify(this.settings)); } catch {} }
  isOpen() { return !this.layer.hidden; }
  open(title, body, { dismissable = true, onClose = null } = {}) {
    this.dismissable = dismissable;
    this.onClose = onClose;
    const close = dismissable ? el('button', { class: 'x', 'aria-label': 'Close', onclick: () => this.close() }, '×') : null;
    const panel = el('div', { class: 'panel' }, el('div', { class: 'head' }, el('h2', {}, title), close), el('div', { class: 'body' }, body));
    this.layer.replaceChildren(panel);
    this.layer.hidden = false;
    this.layer.setAttribute('aria-label', title);
    (panel.querySelector('.body button') || close)?.focus();
  }
  close(result) {
    if (!this.isOpen()) return;
    this.layer.hidden = true;
    this.layer.replaceChildren();
    const cb = this.onClose;
    this.onClose = null;
    cb?.(result);
    this.root.querySelector('canvas')?.focus();
  }
  announce(msg) { this.live.textContent = msg; }
  toast(msg) {
    this.toastEl.textContent = msg;
    this.toastEl.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.toastEl.hidden = true; }, 3500);
  }

  // ------------------------------------------------------------------ sound settings
  applySound() {
    if (!this.audio.ready) return;
    this.audio.setSfxVolume(this.settings.sfx ? 0.9 : 0);
    if (this.settings.music) this.audio.playMusic(this.track); else this.audio.stopMusic();
  }
  unlockMusic() { if (!this.unlocked) { this.unlocked = true; this.audio.init(); this.applySound(); } }
  playMusic(name) { this.track = name; if (this.unlocked && this.settings.music) this.audio.playMusic(name); }

  // ------------------------------------------------------------------ panels
  menu() {
    const toggle = (key, label) => el('button', { class: 'row', 'aria-pressed': String(this.settings[key]), onclick: (e) => {
      this.settings[key] = !this.settings[key];
      this.save();
      this.audio.init();
      this.applySound();
      e.currentTarget.setAttribute('aria-pressed', String(this.settings[key]));
      e.currentTarget.lastChild.textContent = this.settings[key] ? 'On' : 'Off';
    } }, el('span', {}, label), el('b', {}, this.settings[key] ? 'On' : 'Off'));
    this.open('Menu', [
      el('button', { class: 'row', onclick: () => this.paytable(this.getBet ? this.getBet() : 100) }, el('span', {}, 'Paytable & rules'), el('b', {}, '›')),
      el('button', { class: 'row', onclick: () => this.history() }, el('span', {}, 'Game history'), el('b', {}, '›')),
      toggle('sfx', 'Sound effects'),
      toggle('music', 'Music'),
      el('button', { class: 'row', onclick: async () => { const s = await this.backend.reset(); this.onReset?.(s); this.close(); this.toast('Demo credits refilled'); } }, el('span', {}, 'Refill demo credits'), el('b', {}, '↻')),
      el('p', { class: 'fine' }, `Demo game · credits have no cash value · ${this.backend.kind === 'server' ? 'outcomes decided by the game server' : 'outcomes decided in this browser (Web Crypto)'}`),
    ]);
  }

  paytable(bet) {
    const C = this.cfg, pay = (v) => money(Math.round(v * bet));
    const tiers = C.payTiers.map((t, i) => (i < C.payTiers.length - 1 ? `${t}–${C.payTiers[i + 1] - 1}` : `${t}+`));
    const table = el('table', { class: 'pays' },
      el('thead', {}, el('tr', {}, el('th', {}, 'Symbol'), tiers.map((t) => el('th', {}, t)))),
      el('tbody', {}, ['H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4'].map((id) =>
        el('tr', {}, el('td', {}, symbolCanvas(id), el('span', {}, NAMES[id])), C.paytable[id].map((v) => el('td', {}, pay(v)))))));
    const meter = el('p', { class: 'meter' }, C.foamMeter.map((m) => el('span', {}, `x${m}`)));
    const sc = C.scatterPays, fs = C.freeSpins.trigger, P = C.published;
    const sec = (title, ...kids) => el('section', {}, el('h3', {}, title), ...kids);
    const withIcon = (id, ...text) => el('p', { class: 'icon' }, symbolCanvas(id, 40, id === 'MM' ? 2 : undefined), el('span', {}, ...text));
    this.open('Paytable & rules', [
      el('p', { class: 'fine' }, `Values for the current bet of ${money(bet)}. 8 or more of the same symbol anywhere on the 6×5 grid pays; wins of different symbols add up.`),
      table,
      sec('Tumble', el('p', {}, 'Winning symbols pop like bubbles, the rest float up and new symbols rise from below. This repeats as long as there are wins.')),
      sec('Foam Meter', el('p', {}, "Petra's mug multiplies every win. After each winning tumble it rises one step:"), meter,
        el('p', {}, 'In the base game it starts at x1 on every spin. In free spins it is kept from spin to spin.')),
      sec('Special symbols',
        withIcon('MM', el('b', {}, 'Mini Mug'), ' pours +1, +2, +3 or +5 steps into the Foam Meter when it lands.'),
        withIcon('SC', el('b', {}, 'Beer Clock'), ` – at most one per column. 3 clocks pay ${sc[3]}x and award ${fs['3'].spins} free spins from x${C.foamMeter[fs['3'].startLevel]}. 4 clocks pay ${sc[4]}x: ${fs['4'].spins} free spins from x${C.foamMeter[fs['4'].startLevel]}. 5 clocks pay ${sc[5]}x, 6 clocks ${sc[6]}x: Happy Hour, ${fs['5'].spins} free spins from x${C.foamMeter[fs['5'].startLevel]}.`),
        withIcon('GC', el('b', {}, 'Golden Cap'), ' – free spins only. Collected when it lands; at Last Call each cap adds +1 step to the Foam Meter.')),
      sec("This Round's On Me", el('p', {}, `About once every ${C.roundOnMe.chance[1] / C.roundOnMe.chance[0]} spins Petra serves ${Math.min(...C.roundOnMe.steins)}–${Math.max(...C.roundOnMe.steins)} Steins onto the grid before it pays: a guaranteed win.`)),
      sec('Free spins', el('p', {}, `During free spins 2 Beer Clocks add +${C.freeSpins.retrigger[2]} spins and 3 or more add +${C.freeSpins.retrigger[3]}. The final spin is the Last Call: all Golden Caps pour into the Foam Meter, no clocks can land and the spin always wins.`)),
      sec('Double Draft', el('p', {}, `Doubles the bet (x${C.doubleDraft.cost}); Beer Clocks land more often, so the bonus comes about 3.8 times as often. Bonus Buy is not available while it is on.`)),
      sec('Bonus Buy', el('p', {}, `Beer Time: ${C.buy.beerTime.spins} free spins from x${C.foamMeter[C.buy.beerTime.startLevel]} for ${C.buy.beerTime.cost}x the bet. Happy Hour: ${C.buy.happyHour.spins} free spins from x${C.foamMeter[C.buy.happyHour.startLevel]} for ${C.buy.happyHour.cost}x the bet.`)),
      sec('Max win and return to player', el('p', {}, `The maximum win is ${C.maxWin.toLocaleString('en-US')}x the bet per round; when it is reached the round ends. Theoretical RTP: base game ${P.rtp.toFixed(2)}%, Double Draft ${P.rtpDoubleDraft.toFixed(2)}%, Beer Time buy ${P.rtpBuyBeerTime.toFixed(2)}%, Happy Hour buy ${P.rtpBuyHappyHour.toFixed(2)}%. Volatility: medium–high.`)),
      el('p', { class: 'fine' }, 'Malfunction voids all pays and plays. This is a demo: credits have no cash value. Play responsibly – take breaks and set limits.'),
    ]);
  }

  buyMenu({ bet, balance, costs }) {
    return new Promise((resolve) => {
      const C = this.cfg;
      const card = (kind, title, desc) => {
        const cost = costs[kind], can = balance >= cost;
        return el('button', { class: `buy ${kind}`, disabled: !can, onclick: () => this.confirmBuy(kind, title, cost, resolve) },
          el('b', {}, title), el('span', {}, desc), el('strong', {}, money(cost)), can ? null : el('em', {}, 'Not enough credits'));
      };
      this.open('Bonus Buy', [
        el('p', { class: 'fine' }, `Bet ${money(bet)} · Balance ${money(balance)}`),
        el('div', { class: 'cards' },
          card('beerTime', 'BEER TIME', `${C.buy.beerTime.spins} free spins · Foam Meter from x${C.foamMeter[C.buy.beerTime.startLevel]}`),
          card('happyHour', 'HAPPY HOUR', `${C.buy.happyHour.spins} free spins · Foam Meter from x${C.foamMeter[C.buy.happyHour.startLevel]}`)),
      ], { onClose: () => resolve(null) });
    });
  }
  confirmBuy(kind, title, cost, resolve) {
    this.open(`Buy ${title}?`, [
      el('p', {}, `This costs ${money(cost)} credits.`),
      el('div', { class: 'actions' },
        el('button', { class: 'primary', onclick: () => { this.onClose = null; this.close(); resolve(kind); } }, `Buy for ${money(cost)}`),
        el('button', { onclick: () => this.close() }, 'Cancel')),
    ], { onClose: () => resolve(null) });
  }

  async history() {
    const list = await this.backend.history();
    const label = { spin: 'Spin', doubleDraft: 'Double Draft', 'buy:beerTime': 'Buy Beer Time', 'buy:happyHour': 'Buy Happy Hour' };
    this.open('Game history', list.length ? el('table', { class: 'hist' },
      el('thead', {}, el('tr', {}, el('th', {}, 'Time'), el('th', {}, 'Game'), el('th', {}, 'Cost'), el('th', {}, 'Win'))),
      el('tbody', {}, list.slice(0, 30).map((h) => el('tr', {},
        el('td', {}, new Date(h.time).toLocaleTimeString()),
        el('td', {}, label[h.kind] ?? h.kind, h.freeSpins ? ` · ${h.freeSpins} FS` : ''),
        el('td', {}, money(h.cost)),
        el('td', { class: h.win > 0 ? 'won' : '' }, money(h.win))))))
      : el('p', {}, 'No rounds played yet.'));
  }

  realityCheck({ minutes, net }) {
    return new Promise((resolve) => {
      this.open('Time for a break?', [
        el('p', {}, `You have been playing for ${minutes} minutes. Your net result this session is ${money(net)} credits.`),
        el('div', { class: 'actions' },
          el('button', { class: 'primary', onclick: () => { this.onClose = null; this.close(); resolve('continue'); } }, 'Keep playing'),
          el('button', { onclick: () => { this.onClose = null; this.close(); this.paused(); resolve('pause'); } }, 'Take a break')),
      ], { dismissable: false });
    });
  }
  paused() {
    this.open('Paused', [el('p', {}, 'The game is paused. Come back whenever you like.'), el('div', { class: 'actions' }, el('button', { class: 'primary', onclick: () => this.close() }, 'Resume'))], { dismissable: false });
  }
}
