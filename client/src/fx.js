// Beer Time – visual effects: particles, bubble tumble, foam flood, shake.
import { drawSymbol, drawTitle, titleWidth, PALETTE, roundRect } from './art.js';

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
// p: 0..1 rise progress, t: time for the wobble. Flat two-tone foam, like the rest of the art.
export function drawFoamFlood(ctx, w, h, p, t) {
  if (p <= 0) return;
  const e = ease.outCubic(Math.min(1, p));
  ctx.save();
  ctx.fillStyle = `rgba(10,7,5,${0.55 * e})`;
  ctx.fillRect(0, 0, w, h);
  const top = h * (1.02 - e * 0.72);
  const edge = (y0) => {
    const q = new Path2D();
    q.moveTo(0, h + 10);
    q.lineTo(0, y0);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const x0 = (i / n) * w, x1 = ((i + 1) / n) * w, bump = h * (0.035 + 0.012 * Math.sin(i * 2.1 + t * 2.6));
      q.bezierCurveTo(x0, y0 - bump, x1, y0 - bump, x1, y0 + Math.sin(i + t * 3) * h * 0.006);
    }
    q.lineTo(w, h + 10);
    q.closePath();
    return q;
  };
  // beer layer behind, foam on top
  const beer = edge(top + h * 0.05);
  ctx.fillStyle = PALETTE.amber; ctx.fill(beer);
  const foam = edge(top);
  ctx.fillStyle = PALETTE.foam; ctx.fill(foam);
  ctx.save(); ctx.clip(foam);
  ctx.fillStyle = PALETTE.foamShade;
  ctx.fillRect(0, top + h * 0.16, w, h);
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(0, top + h * 0.24, w, h);
  ctx.fillStyle = PALETTE.amberShade;
  ctx.fillRect(0, top + h * 0.5, w, h);
  ctx.fillStyle = 'rgba(255,240,200,0.5)';
  for (let i = 0; i < 26; i++) {
    const bx = ((i * 97) % 100) / 100 * w, by = top + h * 0.3 + (((i * 53) - t * 40) % 100 + 100) % 100 / 100 * h * 0.5;
    ctx.beginPath(); ctx.arc(bx, by, w * (0.006 + (i % 4) * 0.004), 0, TAU); ctx.fill();
  }
  ctx.restore();
  ctx.lineWidth = Math.max(3, w * 0.008); ctx.strokeStyle = PALETTE.ink; ctx.stroke(foam);
  ctx.restore();
}

// Win title in the block font with a counting amount below
export function drawWinTitle(ctx, w, h, title, amount, t, scale = 1, style = 'gold') {
  if (scale <= 0) return;
  ctx.save();
  ctx.translate(w / 2, h * 0.4);
  const s = scale * (1 + Math.sin(t * 5) * 0.02);
  ctx.scale(s, s);
  // fit long titles into ~90% of the width
  const th = Math.min(w * 0.13, (w * 0.9) / Math.max(1, (titleWidth(title) / 100) * 1.08));
  drawTitle(ctx, title, 0, 0, th, style, { depth: 12, outline: 14 });
  if (amount) {
    ctx.font = `900 ${Math.round(w * 0.085)}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = w * 0.02; ctx.strokeStyle = PALETTE.ink; ctx.strokeText(amount, 0, w * 0.15);
    ctx.fillStyle = '#ffffff'; ctx.fillText(amount, 0, w * 0.15);
  }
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
      this.particles.splash(x, y, 4, this.cw * 0.5, PALETTE.foam);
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
  // the live cell at a grid position (after the latest refill)
  cellAt(c, r) { return this.cells.find((k) => k.col === c && k.row === r && !k.leaving && !k.pop); }
  // swap a symbol in place with a little pop (Round On Me)
  transform(c, r, id, now) {
    const k = this.cellAt(c, r);
    if (!k) return;
    const [x, y] = this.cellCenter(c, r);
    k.id = id; k.value = undefined; k.flash = now; k.dim = false;
    this.particles.splash(x, y, 6, this.cw * 0.5, PALETTE.foam);
  }
  highlight(c, r, now) { const k = this.cellAt(c, r); if (k) k.win = now; }
  clearMarks() { for (const k of this.cells) { k.win = 0; } }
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
      if (c.flash) { const u = (now - c.flash) / 0.35; if (u < 1) s *= 1 + Math.sin(u * Math.PI) * 0.25; }
      if (c.pop) { const u = (now - c.pop) / 0.3; s *= 1 + u * 0.5; ctx.globalAlpha = Math.max(0, 1 - u); }
      else ctx.globalAlpha = c.alpha * (c.dim ? 0.45 : 1);
      if (c.win && !c.pop) {
        ctx.fillStyle = 'rgba(244,168,29,0.22)';
        ctx.beginPath(); ctx.arc(x, c.y, size * 0.56, 0, TAU); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = PALETTE.amber; ctx.stroke();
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
