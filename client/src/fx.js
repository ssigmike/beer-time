// Beer Time – visual effects: particles, bubble tumble, foam flood, shake.
import { drawSymbol, PALETTE, roundRect } from './art.js';

const TAU = Math.PI * 2;
const ease = {
  outBack: (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
  outCubic: (t) => 1 - (1 - t) ** 3,
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
};
export { ease };

// ---------------------------------------------------------------- particles
export class Particles {
  constructor() { this.list = []; }
  // bubbles that pop out of a symbol
  bubbles(x, y, n, size) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = size * (0.6 + Math.random() * 1.6);
      this.list.push({ k: 'b', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - size * 1.2, r: size * (0.05 + Math.random() * 0.1), life: 0.6 + Math.random() * 0.5, t: 0 });
    }
  }
  // beer / foam droplets with gravity
  splash(x, y, n, size, color = '#ffc23a') {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, sp = size * (2 + Math.random() * 3);
      this.list.push({ k: 'd', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: size * (0.04 + Math.random() * 0.06), life: 0.8 + Math.random() * 0.4, t: 0, c: color });
    }
  }
  sparkles(x, y, n, size) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = size * (0.5 + Math.random() * 1.5);
      this.list.push({ k: 's', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: size * (0.06 + Math.random() * 0.08), life: 0.5 + Math.random() * 0.6, t: 0 });
    }
  }
  // a stream of drops flying along a curve (mini mug pouring into the Foam Meter)
  pour(x0, y0, x1, y1, n, size) {
    for (let i = 0; i < n; i++) this.list.push({ k: 'p', x0, y0, x1, y1, delay: i * 0.025, r: size * (0.05 + Math.random() * 0.04), life: 0.55, t: 0, x: x0, y: y0 });
  }
  update(dt) {
    for (const p of this.list) {
      p.t += dt;
      if (p.k === 'p') {
        const u = Math.min(1, Math.max(0, (p.t - p.delay) / p.life));
        p.x = p.x0 + (p.x1 - p.x0) * u;
        p.y = p.y0 + (p.y1 - p.y0) * u - Math.sin(u * Math.PI) * Math.abs(p.x1 - p.x0) * 0.45;
        continue;
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.k === 'd') p.vy += 900 * dt;
      if (p.k === 'b') { p.vy -= 60 * dt; p.vx *= 0.97; }
      if (p.k === 's') { p.vx *= 0.92; p.vy *= 0.92; }
    }
    this.list = this.list.filter((p) => p.t < (p.k === 'p' ? p.life + p.delay : p.life));
  }
  draw(ctx) {
    for (const p of this.list) {
      const u = p.k === 'p' ? 0 : p.t / p.life;
      if (p.k === 'b') {
        ctx.globalAlpha = 1 - u;
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1, p.r * 0.25);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + u), 0, TAU); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill();
      } else if (p.k === 'd' || p.k === 'p') {
        if (p.k === 'p' && p.t < p.delay) continue;
        ctx.globalAlpha = p.k === 'd' ? 1 - u : 1;
        ctx.fillStyle = p.c ?? '#ffc23a';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath(); ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.35, 0, TAU); ctx.fill();
      } else if (p.k === 's') {
        ctx.globalAlpha = 1 - u;
        ctx.fillStyle = '#fff6c2';
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4, rr = i % 2 ? p.r * 0.3 : p.r;
          ctx.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr);
        }
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- screen shake
export class Shake {
  constructor() { this.a = 0; }
  kick(amount) { this.a = Math.max(this.a, amount); }
  update(dt) { this.a *= Math.exp(-dt * 7); if (this.a < 0.3) this.a = 0; }
  offset() { return this.a ? [(Math.random() - 0.5) * this.a * 2, (Math.random() - 0.5) * this.a * 2] : [0, 0]; }
}

// ---------------------------------------------------------------- foam flood (big win)
// p: 0..1 rise progress, t: time for wobble
export function drawFoamFlood(ctx, w, h, p, t) {
  if (p <= 0) return;
  const top = h * (1 - ease.outCubic(Math.min(1, p)) * 1.05);
  ctx.save();
  // beer under the foam
  ctx.fillStyle = 'rgba(245,160,20,0.55)';
  ctx.fillRect(0, top + h * 0.12, w, h);
  // foam body with a bumpy top edge
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, top);
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * w;
    const y = top + Math.sin(i * 1.7 + t * 3) * h * 0.012;
    ctx.quadraticCurveTo(x - w / n / 2, y - h * 0.045 - Math.sin(i * 2.3 + t * 2.4) * h * 0.012, x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,250,240,0.96)';
  ctx.fill();
  ctx.lineWidth = Math.max(2, w * 0.006); ctx.strokeStyle = 'rgba(160,110,60,0.5)'; ctx.stroke();
  // bubbles inside the foam
  ctx.fillStyle = 'rgba(230,215,190,0.55)';
  for (let i = 0; i < 40; i++) {
    const bx = ((i * 97) % 100) / 100 * w, by = top + h * 0.06 + ((i * 53 + t * 20) % 100) / 100 * (h - top);
    ctx.beginPath(); ctx.arc(bx, by, w * (0.006 + (i % 4) * 0.004), 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// "BIG WIN" title with a counting amount
export function drawWinTitle(ctx, w, h, title, amount, t, scale = 1) {
  ctx.save();
  ctx.translate(w / 2, h * 0.42);
  const s = scale * (1 + Math.sin(t * 6) * 0.03);
  ctx.scale(s, s);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const f = w * 0.14;
  ctx.font = `900 ${f}px "Arial Black", Arial, sans-serif`;
  ctx.lineWidth = f * 0.22; ctx.strokeStyle = PALETTE.outline; ctx.strokeText(title, 0, 0);
  const g = ctx.createLinearGradient(0, -f / 2, 0, f / 2);
  g.addColorStop(0, '#fff3a0'); g.addColorStop(0.5, '#ffc21e'); g.addColorStop(1, '#e06a00');
  ctx.fillStyle = g; ctx.fillText(title, 0, 0);
  ctx.font = `900 ${f * 0.62}px "Arial Black", Arial, sans-serif`;
  ctx.lineWidth = f * 0.16; ctx.strokeText(amount, 0, f * 0.95);
  ctx.fillStyle = '#ffffff'; ctx.fillText(amount, 0, f * 0.95);
  ctx.restore();
}

// ---------------------------------------------------------------- tumble grid view
// A purely visual grid: the engine (step 4) will feed it real outcomes.
export class GridView {
  constructor(cols = 6, rows = 5) {
    this.cols = cols; this.rows = rows;
    this.cells = []; // {id, value, col, row, y, vy, scale, alpha, pop, win}
    this.particles = new Particles();
  }
  layout(x, y, w, h) { this.x = x; this.y = y; this.w = w; this.h = h; this.cw = w / this.cols; this.ch = h / this.rows; }
  cellCenter(c, r) { return [this.x + (c + 0.5) * this.cw, this.y + (r + 0.5) * this.ch]; }
  // new grid rises in from below (rising bubbles)
  setGrid(grid, now) {
    // old symbols float up and fade
    for (const cell of this.cells) { cell.leaving = true; cell.t0 = now; }
    for (let c = 0; c < this.cols; c++)
      for (let r = 0; r < this.rows; r++) {
        const g = grid[c][r];
        const [, ty] = this.cellCenter(c, r);
        this.cells.push({ id: g.id, value: g.value, col: c, row: r, y: ty + this.h + (this.rows - r) * this.ch * 0.25, ty, t0: now + c * 0.06 + (this.rows - r) * 0.025, from: null, scale: 1, alpha: 1 });
      }
  }
  // mark winners, then pop them
  markWin(ids, now) { for (const cell of this.cells) if (!cell.leaving && ids.includes(cell.id)) { cell.win = now; } }
  popWinners(now, extraIds = []) {
    for (const cell of this.cells) {
      if (cell.leaving || (!cell.win && !extraIds.includes(cell.id))) continue;
      cell.pop = now;
      const [x, y] = this.cellCenter(cell.col, cell.row);
      this.particles.bubbles(x, y, 10, this.cw);
      this.particles.splash(x, y, 4, this.cw * 0.5, '#fffaf0');
    }
  }
  // remaining symbols float up, new ones rise in from the bottom
  refill(newSymbols, now) {
    this.cells = this.cells.filter((c) => !c.pop && !c.leaving);
    for (let c = 0; c < this.cols; c++) {
      const col = this.cells.filter((k) => k.col === c).sort((a, b) => a.row - b.row);
      col.forEach((k, i) => { if (k.row !== i) { k.from = k.y; k.row = i; k.ty = this.cellCenter(c, i)[1]; k.t0 = now; } });
      const add = newSymbols[c] || [];
      add.forEach((g, j) => {
        const r = col.length + j;
        const [, ty] = this.cellCenter(c, r);
        this.cells.push({ id: g.id, value: g.value, col: c, row: r, y: this.y + this.h + this.ch * (0.6 + j * 0.5), ty, t0: now + 0.12 + j * 0.05, from: null, scale: 1, alpha: 1 });
      });
    }
  }
  counts() {
    const m = {};
    for (const c of this.cells) if (!c.leaving && !c.pop) m[c.id] = (m[c.id] || 0) + 1;
    return m;
  }
  update(dt, now) {
    this.particles.update(dt);
    for (const c of this.cells) {
      if (c.leaving) { const u = Math.max(0, now - c.t0) / 0.35; c.y -= dt * this.ch * 4 * (0.5 + u); c.alpha = Math.max(0, 1 - u); continue; }
      const u = Math.max(0, Math.min(1, (now - c.t0) / 0.4));
      const start = c.from ?? c.startY ?? (c.startY = c.y);
      c.y = start + (c.ty - start) * ease.outBack(u);
      if (u >= 1) { c.from = null; c.startY = c.ty; c.y = c.ty; }
      c.wobble = Math.sin(now * 3 + c.col * 1.3 + c.row) * 0.02;
    }
    this.cells = this.cells.filter((c) => !(c.leaving && c.alpha <= 0) && !(c.pop && now - c.pop > 0.3));
  }
  draw(ctx, now) {
    ctx.save();
    roundRect(ctx, this.x, this.y, this.w, this.h, this.cw * 0.12);
    ctx.clip();
    const size = Math.min(this.cw, this.ch) * 0.9;
    for (const c of this.cells) {
      const x = this.x + (c.col + 0.5) * this.cw;
      let s = 1 + (c.wobble || 0);
      if (c.win && !c.pop) s *= 1 + Math.abs(Math.sin((now - c.win) * 9)) * 0.12;
      if (c.pop) { const u = (now - c.pop) / 0.3; s *= 1 + u * 0.5; ctx.globalAlpha = Math.max(0, 1 - u); }
      else ctx.globalAlpha = c.alpha;
      if (c.win && !c.pop) {
        ctx.fillStyle = 'rgba(255,214,90,0.25)';
        ctx.beginPath(); ctx.arc(x, c.y, size * 0.55, 0, TAU); ctx.fill();
      }
      ctx.save();
      ctx.translate(x, c.y);
      ctx.scale(s, s);
      drawSymbol(ctx, c.id, 0, 0, size, { value: c.value });
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    this.particles.draw(ctx);
  }
}
