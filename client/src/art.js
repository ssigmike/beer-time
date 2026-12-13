// Beer Time – art v2. Bold comic look: flat two-tone cel shading, one thick ink outline,
// limited palette, custom block lettering. Everything is drawn with Canvas 2D (no image files).
// Symbols are designed in a 100x100 box; titles use the BLOCK font (cap height 100).

export const PALETTE = {
  ink: '#17110d',
  amber: '#f4a81d', amberShade: '#c97a0c', amberLight: '#ffd76a',
  foam: '#fff4e0', foamShade: '#e5cfa8',
  blue: '#2d6cdf', blueShade: '#1d4aa6', blueLight: '#8fb8ff',
  red: '#e5372a', redShade: '#a8241a', redLight: '#ff7a5e',
  green: '#77c043', greenShade: '#4a8a26', greenLight: '#b5e57e',
  wood: '#b5652e', woodShade: '#7c3e19', woodLight: '#d98a4a',
  pewter: '#c4cfd9', pewterShade: '#8494a6', pewterLight: '#eef3f7',
  brass: '#f0be3e', brassShade: '#b98a1d', brassLight: '#ffe58f',
  stone: '#e9e1cf', stoneShade: '#b9ad94',
  cream: '#fbe9c6',
  skin: '#f6c9a4', skinShade: '#d9987a',
  hair: '#f5c853', hairShade: '#c98f2a', hairLight: '#ffe69a',
};
const P = PALETTE;
const INK = P.ink;
const BIG = 400;

// ---------------------------------------------------------------- core helpers
export function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function rr(x, y, w, h, r) {
  const p = new Path2D();
  r = Math.min(r, w / 2, h / 2);
  p.moveTo(x + r, y);
  p.arcTo(x + w, y, x + w, y + h, r);
  p.arcTo(x + w, y + h, x, y + h, r);
  p.arcTo(x, y + h, x, y, r);
  p.arcTo(x, y, x + w, y, r);
  p.closePath();
  return p;
}
const path = (d) => new Path2D(d);
function ell(x, y, rx, ry, rot = 0) {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  return p;
}
function outside(p, dx, dy) {
  const q = new Path2D();
  q.rect(-BIG, -BIG, BIG * 2, BIG * 2);
  q.addPath(p, new DOMMatrix().translate(dx, dy));
  return q;
}
// Two-tone cel fill: base, a light crescent (top-left) and a hard shadow crescent (bottom-right),
// then one ink outline. Light always comes from the top left.
function cel(ctx, p, base, shade, light, o = {}) {
  const { s = 6, h = 3, lw = 5, rule = 'nonzero', stroke = true } = o;
  ctx.save();
  ctx.clip(p, rule);
  ctx.fillStyle = base;
  ctx.fillRect(-BIG, -BIG, BIG * 2, BIG * 2);
  if (light) { ctx.fillStyle = light; ctx.fill(outside(p, h, h), 'evenodd'); }
  if (shade) { ctx.fillStyle = shade; ctx.fill(outside(p, -s, -s * 1.15), 'evenodd'); }
  ctx.restore();
  if (stroke) ink(ctx, p, lw);
}
function ink(ctx, p, lw = 5) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = lw;
  ctx.strokeStyle = INK;
  ctx.stroke(p);
  ctx.restore();
}
function flat(ctx, p, color, lw = 0) {
  ctx.fillStyle = color;
  ctx.fill(p);
  if (lw) ink(ctx, p, lw);
}
function line(ctx, d, lw = 2.5, color = INK) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = lw;
  ctx.strokeStyle = color;
  ctx.stroke(typeof d === 'string' ? path(d) : d);
  ctx.restore();
}
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
export function makeCanvas(w, h) {
  w = Math.max(1, Math.ceil(w)); h = Math.max(1, Math.ceil(h));
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function star4(x, y, r) {
  const p = new Path2D();
  p.moveTo(x, y - r);
  p.quadraticCurveTo(x + r * 0.18, y - r * 0.18, x + r, y);
  p.quadraticCurveTo(x + r * 0.18, y + r * 0.18, x, y + r);
  p.quadraticCurveTo(x - r * 0.18, y + r * 0.18, x - r, y);
  p.quadraticCurveTo(x - r * 0.18, y - r * 0.18, x, y - r);
  p.closePath();
  return p;
}
function star5(x, y, r1, r2) {
  const p = new Path2D();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? r2 : r1;
    p.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  p.closePath();
  return p;
}

// ---------------------------------------------------------------- BLOCK font (custom lettering)
// Heavy condensed chamfered capitals. Each glyph: width + SVG path; counters are extra subpaths (evenodd).
const G = {
  A: [66, 'M0 100 V22 L20 0 H46 L66 22 V100 H40 V72 H26 V100 Z M26 26 H40 V50 H26 Z'],
  B: [62, 'M0 0 H46 L62 16 V38 L54 48 L62 58 V84 L46 100 H0 Z M26 22 H36 V38 H26 Z M26 60 H36 V78 H26 Z'],
  C: [58, 'M18 0 H58 V24 H28 V76 H58 V100 H18 L0 82 V18 Z'],
  D: [62, 'M0 0 H44 L62 18 V82 L44 100 H0 Z M26 24 H36 V76 H26 Z'],
  E: [54, 'M0 0 H54 V24 H26 V38 H48 V62 H26 V76 H54 V100 H0 Z'],
  F: [52, 'M0 0 H52 V24 H26 V40 H46 V62 H26 V100 H0 Z'],
  G: [62, 'M18 0 H62 V24 H28 V76 H36 V62 H32 V42 H62 V82 L44 100 H18 L0 82 V18 Z'],
  H: [64, 'M0 0 H26 V38 H38 V0 H64 V100 H38 V62 H26 V100 H0 Z'],
  I: [26, 'M0 0 H26 V100 H0 Z'],
  K: [66, 'M0 0 H26 V38 L40 0 H66 L48 50 L66 100 H40 L26 62 V100 H0 Z'],
  L: [50, 'M0 0 H26 V76 H50 V100 H0 Z'],
  M: [86, 'M0 0 H26 L43 40 L60 0 H86 V100 H62 V46 L49 76 H37 L24 46 V100 H0 Z'],
  N: [66, 'M0 0 H24 L44 50 V0 H66 V100 H44 L22 50 V100 H0 Z'],
  O: [62, 'M18 0 H44 L62 18 V82 L44 100 H18 L0 82 V18 Z M26 24 H36 V76 H26 Z'],
  P: [60, 'M0 0 H44 L60 16 V48 L44 64 H26 V100 H0 Z M26 22 H34 V42 H26 Z'],
  R: [62, 'M0 0 H44 L60 16 V44 L50 54 L62 100 H36 L28 64 H26 V100 H0 Z M26 22 H34 V42 H26 Z'],
  S: [58, 'M16 0 H58 V24 H26 V38 H42 L58 54 V84 L42 100 H0 V76 H32 V62 H16 L0 46 V16 Z'],
  T: [60, 'M0 0 H60 V24 H43 V100 H17 V24 H0 Z'],
  U: [62, 'M0 0 H26 V76 H36 V0 H62 V82 L44 100 H18 L0 82 Z'],
  W: [92, 'M0 0 H25 L31 56 L39 20 H53 L61 56 L67 0 H92 L77 100 H55 L46 62 L37 100 H15 Z'],
  X: [66, 'M0 0 H26 L33 30 L40 0 H66 L48 50 L66 100 H40 L33 70 L26 100 H0 L18 50 Z'],
  Y: [64, 'M0 0 H26 L32 30 L38 0 H64 L45 54 V100 H19 V54 Z'],
  0: [58, 'M16 0 H42 L58 16 V84 L42 100 H16 L0 84 V16 Z M24 24 H34 V76 H24 Z'],
  1: [38, 'M10 0 H36 V100 H10 V28 H0 V12 Z'],
  2: [58, 'M0 0 H42 L58 16 V48 L42 62 H26 V76 H58 V100 H0 V54 L16 38 H32 V24 H0 Z'],
  3: [58, 'M0 0 H42 L58 16 V38 L50 50 L58 62 V84 L42 100 H0 V76 H32 V62 H14 V38 H32 V24 H0 Z'],
  4: [60, 'M0 0 H24 V44 H32 V0 H56 V44 H60 V66 H56 V100 H32 V66 H0 Z'],
  5: [58, 'M0 0 H58 V24 H26 V36 H42 L58 52 V84 L42 100 H0 V76 H32 V60 H0 Z'],
  6: [58, 'M16 0 H58 V24 H26 V38 H42 L58 54 V84 L42 100 H16 L0 84 V16 Z M26 60 H34 V78 H26 Z'],
  7: [56, 'M0 0 H56 V22 L36 100 H10 L30 24 H0 Z'],
  8: [60, 'M16 0 H44 L60 16 V38 L52 50 L60 62 V84 L44 100 H16 L0 84 V62 L8 50 L0 38 V16 Z M24 22 H36 V40 H24 Z M24 60 H36 V78 H24 Z'],
  9: [58, 'M0 100 H42 L58 84 V16 L42 0 H16 L0 16 V46 L16 62 H32 V76 H0 Z M24 22 H32 V40 H24 Z'],
  x: [50, 'M0 30 H22 L25 46 L28 30 H50 L36 64 L50 100 H28 L25 82 L22 100 H0 L14 64 Z'],
  '+': [50, 'M17 18 H33 V42 H50 V58 H33 V82 H17 V58 H0 V42 H17 Z'],
  '!': [26, 'M0 0 H26 L22 70 H4 Z M0 78 H26 V100 H0 Z'],
  "'": [18, 'M2 0 H18 L14 34 H4 Z'],
};
const GLYPH = {};
for (const [k, [w, d]] of Object.entries(G)) GLYPH[k] = { w, p: new Path2D(d) };
const TRACK = 8, SPACE = 30;

export function titleWidth(text) {
  let x = 0;
  for (const ch of text) x += ch === ' ' ? SPACE : (GLYPH[ch]?.w ?? 40) + TRACK;
  return x - TRACK;
}
function titlePath(text) {
  const p = new Path2D();
  let x = 0;
  for (const ch of text) {
    if (ch === ' ') { x += SPACE; continue; }
    const g = GLYPH[ch];
    if (g) p.addPath(g.p, new DOMMatrix().translate(x, 0));
    x += (g?.w ?? 40) + TRACK;
  }
  return p;
}

const TITLE_STYLES = {
  gold: [P.amberLight, P.amber, P.amberShade],
  white: ['#ffffff', '#f4efe6', '#cfc3ae'],
  blue: [P.blueLight, P.blue, P.blueShade],
  red: [P.redLight, P.red, P.redShade],
  logo: [P.amberLight, P.amber, P.amberShade],
};
// Text in the BLOCK font, centred on (cx, cy), cap height h. Styles: logo, gold, white, blue, red.
export function drawTitle(ctx, text, cx, cy, h, style = 'gold', o = {}) {
  const { skew = -0.08, depth = 10, outline = 13 } = o;
  const k = h / 100, w = titleWidth(text);
  const p = titlePath(text);
  const [light, base, shade] = TITLE_STYLES[style] || TITLE_STYLES.gold;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(k, k);
  ctx.transform(1, 0, skew, 1, 0, 0);
  ctx.translate(-w / 2 - skew * 50, -50);
  ctx.lineJoin = 'round';
  // extrusion (solid ink block behind the letters)
  ctx.lineWidth = outline;
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  for (let i = depth; i > 0; i -= 2) {
    ctx.save(); ctx.translate(i * 0.45, i); ctx.fill(p, 'evenodd'); ctx.stroke(p); ctx.restore();
  }
  ctx.stroke(p);
  ctx.save();
  ctx.clip(p, 'evenodd');
  ctx.fillStyle = base;
  ctx.fillRect(-BIG, -BIG, w + BIG * 2, BIG * 2);
  ctx.fillStyle = shade;
  ctx.fillRect(-BIG, 66, w + BIG * 2, BIG);
  ctx.fillStyle = light;
  ctx.fillRect(-BIG, -BIG, w + BIG * 2, BIG + 14);
  if (style === 'logo') {
    // foam head with drips, clipped to the letters
    const r = seeded(text.length * 31 + 7);
    const f = new Path2D();
    f.moveTo(-20, -20);
    f.lineTo(w + 20, -20);
    f.lineTo(w + 20, 30);
    let x = w + 20;
    while (x > -20) {
      const dw = 10 + r() * 14, d = r() < 0.35 ? 14 + r() * 16 : 2 + r() * 5;
      f.quadraticCurveTo(x - dw / 2, 30 + d * 2, x - dw, 30);
      x -= dw;
    }
    f.closePath();
    ctx.fillStyle = P.foam;
    ctx.fill(f);
    ctx.save(); ctx.clip(f); ctx.fillStyle = P.foamShade; ctx.fill(outside(f, 0, -5), 'evenodd'); ctx.restore();
    ctx.fillStyle = 'rgba(255,240,200,0.55)';
    for (let i = 0; i < w / 14; i++) { ctx.beginPath(); ctx.arc(r() * w, 50 + r() * 40, 1.5 + r() * 3, 0, 7); ctx.fill(); }
  }
  ctx.restore();
  ctx.restore();
  return w * k;
}

// ---------------------------------------------------------------- symbols (100 x 100)
const SYMBOLS = {
  // H1 – Bavarian stoneware stein with a pewter lid and cobalt band
  H1(c) {
    cel(c, path('M68 40 C96 36 98 84 68 82 L68 70 C84 71 84 51 68 52 Z'), P.stone, P.stoneShade, null);
    const body = path('M22 34 H70 L68 84 Q68 92 60 92 H30 Q22 92 22 84 Z');
    cel(c, body, P.stone, P.stoneShade, '#ffffff', { s: 9 });
    c.save(); c.clip(body);
    flat(c, rr(10, 52, 80, 20, 0), P.blue);
    c.fillStyle = P.blueShade; c.fillRect(58, 52, 30, 20);
    for (const x of [30, 46, 62]) flat(c, path(`M${x} 55 L${x + 7} 62 L${x} 69 L${x - 7} 62 Z`), '#ffffff');
    c.restore();
    line(c, 'M22 52 H69.3 M22 72 H68.5', 3);
    ink(c, body, 5);
    cel(c, path('M15 36 Q16 16 46 14 Q76 16 77 36 Z'), P.pewter, P.pewterShade, P.pewterLight, { s: 7 });
    cel(c, rr(13, 32, 66, 8, 4), P.pewter, P.pewterShade, null, { s: 3 });
    cel(c, path('M70 30 Q82 12 92 18 Q88 30 76 36 Z'), P.pewter, P.pewterShade, P.pewterLight, { s: 3, lw: 4.5 });
    cel(c, ell(46, 13, 6, 4), P.pewter, P.pewterShade, null, { s: 2, lw: 4 });
  },

  // H2 – keg with iron hoops and a brass tap
  H2(c) {
    const body = path('M26 14 C10 32 10 68 26 88 H74 C90 68 90 32 74 14 Z');
    cel(c, body, P.wood, P.woodShade, P.woodLight, { s: 10 });
    c.save(); c.clip(body);
    for (const x of [36, 50, 64]) line(c, `M${x} 14 Q${x + (x - 50) * 0.3} 50 ${x} 88`, 2.4, 'rgba(23,17,13,0.55)');
    for (const y of [26, 74]) {
      c.fillStyle = '#3b3f45'; c.fillRect(0, y - 5, 100, 10);
      c.fillStyle = '#6f757d'; c.fillRect(0, y - 5, 100, 3);
      line(c, `M0 ${y - 5} H100 M0 ${y + 5} H100`, 2.5);
    }
    c.restore();
    ink(c, body, 5);
    cel(c, ell(50, 14, 24, 6), P.woodLight, P.wood, null, { s: 2, lw: 4.5 });
    cel(c, rr(43, 50, 14, 10, 3), P.brass, P.brassShade, P.brassLight, { s: 3, lw: 4 });
    cel(c, path('M46 60 H54 L55 70 H45 Z'), P.brass, P.brassShade, null, { s: 2, lw: 4 });
    cel(c, rr(47, 38, 6, 13, 2), P.red, P.redShade, null, { s: 2, lw: 3.5 });
  },

  // H3 – beer bottle with a Bavarian label
  H3(c) {
    const b = path('M42 14 H58 V32 C58 40 72 42 72 56 V86 Q72 93 65 93 H35 Q28 93 28 86 V56 C28 42 42 40 42 32 Z');
    cel(c, b, '#b4561b', '#7a320c', '#e08a45', { s: 9 });
    c.save(); c.clip(b);
    flat(c, rr(24, 56, 52, 26, 0), P.cream);
    c.fillStyle = P.stoneShade; c.fillRect(60, 56, 20, 26);
    flat(c, rr(24, 56, 52, 7, 0), P.blue);
    for (const x of [30, 42, 54, 66]) flat(c, path(`M${x} 56 L${x + 4} 59.5 L${x} 63 L${x - 4} 59.5 Z`), '#ffffff');
    cel(c, ell(47, 73, 9, 6), P.red, P.redShade, null, { s: 2, lw: 3 });
    c.restore();
    line(c, 'M28 56 H72 M28 82 H72', 3);
    ink(c, b, 5);
    cel(c, rr(41, 22, 18, 8, 2), P.brass, P.brassShade, P.brassLight, { s: 2, lw: 4 });
    cel(c, rr(39, 8, 22, 9, 3), P.red, P.redShade, P.redLight, { s: 3, lw: 4.5 });
    flat(c, rr(33, 44, 4, 10, 2), 'rgba(255,255,255,0.75)');
  },

  // H4 – beer tap: Bavarian-painted handle on a brass faucet
  H4(c) {
    c.translate(50, 52); c.scale(1.16, 1.12); c.translate(-50, -52);
    const handle = path('M38 48 L34 14 Q50 2 66 14 L62 48 Z');
    cel(c, handle, P.blue, P.blueShade, P.blueLight, { s: 8 });
    c.save(); c.clip(handle);
    for (const [x, y] of [[44, 24], [56, 24], [50, 36], [38, 36], [62, 36]]) flat(c, path(`M${x} ${y - 6} L${x + 6} ${y} L${x} ${y + 6} L${x - 6} ${y} Z`), '#ffffff');
    c.restore();
    ink(c, handle, 5);
    cel(c, rr(36, 44, 28, 9, 3), P.brass, P.brassShade, P.brassLight, { s: 3, lw: 4.5 });
    cel(c, rr(18, 52, 64, 16, 8), P.brass, P.brassShade, P.brassLight, { s: 6 });
    cel(c, path('M43 66 H57 L56 80 Q50 85 44 80 Z'), P.brass, P.brassShade, P.brassLight, { s: 4, lw: 4.5 });
    cel(c, path('M50 84 Q58 94 50 97 Q42 94 50 84 Z'), P.amber, P.amberShade, P.amberLight, { s: 3, lw: 3.5 });
  },

  // L1 – pretzel
  L1(c) {
    const p = path('M32 86 C39 72 45 64 50 58 C58 48 88 52 84 30 C81 10 58 10 50 30 C42 10 19 10 16 30 C12 52 42 48 50 58 C55 64 61 72 68 86');
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = INK; c.lineWidth = 24; c.stroke(p);
    c.strokeStyle = '#8a3f12'; c.lineWidth = 15; c.stroke(p);
    c.translate(-2, -2.4);
    c.strokeStyle = '#c86b26'; c.lineWidth = 11; c.stroke(p);
    c.translate(-1.5, -1.5);
    c.strokeStyle = '#eda05a'; c.lineWidth = 3.5; c.stroke(p);
    c.restore();
    for (const [x, y] of [[24, 24], [34, 16], [70, 18], [80, 28], [40, 70], [60, 70], [20, 40], [82, 40]]) flat(c, rr(x - 2, y - 2, 4.4, 4.4, 1.2), '#ffffff');
  },

  // L2 – hop cone
  L2(c) {
    cel(c, path('M54 22 Q70 2 92 8 Q84 30 58 28 Z'), P.green, P.greenShade, P.greenLight, { s: 4, lw: 4.5 });
    line(c, 'M58 26 Q72 16 88 10', 2, 'rgba(23,17,13,0.6)');
    line(c, 'M50 28 Q48 18 54 12', 8);
    line(c, 'M50 28 Q48 18 54 12', 3.5, P.greenShade);
    const rows = [[32, [38, 50, 62], 12], [46, [32, 44, 56, 68], 12.5], [60, [34, 46, 58, 70], 12], [73, [40, 52, 64], 11], [85, [46, 58], 9]];
    for (const [y, xs, s] of rows)
      for (const x of xs) {
        const sc = path(`M${x} ${y - s} C${x + s} ${y - s * 0.6} ${x + s * 0.8} ${y + s * 0.6} ${x} ${y + s} C${x - s * 0.8} ${y + s * 0.6} ${x - s} ${y - s * 0.6} ${x} ${y - s} Z`);
        cel(c, sc, P.green, P.greenShade, P.greenLight, { s: 3.5, h: 2, lw: 4 });
      }
  },

  // L3 – barley ear
  L3(c) {
    line(c, 'M50 96 Q52 70 50 34', 9);
    line(c, 'M50 96 Q52 70 50 34', 4, P.amberShade);
    cel(c, path('M51 82 Q72 66 86 80 Q70 88 51 88 Z'), P.amber, P.amberShade, P.amberLight, { s: 3, lw: 4 });
    for (let i = 0; i < 6; i++) {
      const y = 24 + i * 9, side = i % 2 ? 1 : -1;
      line(c, `M${50 + side * 8} ${y} L${50 + side * 26} ${y - 22}`, 2.2, '#8a5a12');
    }
    line(c, 'M50 16 L50 0', 2.2, '#8a5a12');
    for (let i = 0; i < 6; i++) {
      const y = 22 + i * 9, side = i % 2 ? 1 : -1;
      c.save();
      c.translate(50 + side * 7.5, y + 4);
      c.rotate(side * 0.45);
      cel(c, ell(0, 0, 7.5, 11), P.amber, P.amberShade, P.amberLight, { s: 3, h: 1.8, lw: 4 });
      c.restore();
    }
    cel(c, ell(50, 15, 6, 9), P.amber, P.amberShade, P.amberLight, { s: 3, h: 1.8, lw: 4 });
  },

  // L4 – red crown cork
  L4(c) { crown(c, P.red, P.redShade, P.redLight, '#ffffff'); },

  // SC – Beer Clock scatter (cuckoo clock)
  SC(c) {
    c.fillStyle = 'rgba(244,168,29,0.28)';
    c.beginPath(); c.arc(50, 54, 50, 0, 7); c.fill();
    line(c, 'M36 80 V88 M64 80 V88', 2.2);
    for (const x of [36, 64]) cel(c, ell(x, 92, 4.5, 6.5), P.brass, P.brassShade, null, { s: 2, lw: 3.5 });
    cel(c, rr(20, 34, 60, 48, 5), P.wood, P.woodShade, P.woodLight, { s: 7 });
    cel(c, path('M6 42 L50 6 L94 42 L84 47 L50 19 L16 47 Z'), '#5e2f14', '#3d1d0b', '#8b4a24', { s: 4 });
    for (const [x, y, a] of [[41, 12, -0.7], [59, 12, 0.7]]) { c.save(); c.translate(x, y); c.rotate(a); cel(c, ell(0, 0, 4, 8), P.green, P.greenShade, null, { s: 2, lw: 3.5 }); c.restore(); }
    flat(c, rr(43, 23, 14, 12, 2), INK);
    cel(c, rr(46, 27, 8, 8, 1.5), P.amber, P.amberShade, null, { s: 2, lw: 2.5 });
    flat(c, ell(50, 26.5, 5, 2.6), P.foam, 2);
    cel(c, ell(50, 58, 18, 18), P.cream, P.stoneShade, '#ffffff', { s: 4, lw: 4.5 });
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6, r1 = i % 3 ? 13.5 : 12;
      line(c, `M${50 + Math.cos(a) * r1} ${58 + Math.sin(a) * r1} L${50 + Math.cos(a) * 15.5} ${58 + Math.sin(a) * 15.5}`, i % 3 ? 1.6 : 2.8);
    }
    line(c, 'M50 58 L50 45', 3.6);
    line(c, 'M50 58 L59 62', 3.6);
    flat(c, ell(50, 58, 2.8, 2.8), P.red);
  },

  // MM – mini glass mug; the foam carries the +value
  MM(c, o = {}) {
    cel(c, path('M64 48 C84 46 84 80 64 80 L64 71 C74 71 74 57 64 57 Z'), '#e6f4ff', '#9fc3dc', null, { s: 3, lw: 4.5 });
    const glass = path('M26 40 H66 L64 86 Q64 93 57 93 H35 Q28 93 28 86 Z');
    if (o.value === 0) {
      // poured: an empty glass with a little foam left at the bottom
      flat(c, glass, 'rgba(200,230,250,0.22)');
      c.save(); c.clip(glass);
      flat(c, rr(20, 80, 60, 20, 0), P.amber);
      flat(c, path('M20 82 Q32 76 44 82 Q56 76 68 82 V86 H20 Z'), P.foam);
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(30, 40, 6, 54);
      c.restore();
      ink(c, glass, 5);
      return;
    }
    cel(c, glass, P.amber, P.amberShade, P.amberLight, { s: 8 });
    c.save(); c.clip(glass);
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(30, 40, 6, 54);
    c.restore();
    ink(c, glass, 5);
    cel(c, path('M22 44 C14 40 18 26 30 28 C30 16 46 14 50 22 C56 12 72 16 70 28 C82 28 82 44 70 46 Z'), P.foam, P.foamShade, '#ffffff', { s: 5 });
    const v = o.value ?? 1;
    drawTitle(c, `+${v}`, 46, 68, 28, v >= 5 ? 'red' : v >= 3 ? 'gold' : 'white', { depth: 5, outline: 12, skew: -0.06 });
  },

  // GC – golden crown cork (free spins only)
  GC(c) {
    c.fillStyle = 'rgba(255,215,106,0.28)';
    c.beginPath(); c.arc(50, 52, 50, 0, 7); c.fill();
    crown(c, P.brass, P.brassShade, P.brassLight, '#ffffff');
    flat(c, star4(18, 20, 9), '#ffffff', 3);
    flat(c, star4(84, 78, 7), '#ffffff', 3);
  },
};

function crown(c, base, shade, light, emblem) {
  const n = 21, p = new Path2D();
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2, r = i % 2 ? 37 : 42;
    p.lineTo(50 + Math.cos(a) * r, 52 + Math.sin(a) * r);
  }
  p.closePath();
  cel(c, p, base, shade, light, { s: 7 });
  line(c, ell(50, 52, 28, 28), 3, 'rgba(23,17,13,0.35)');
  cel(c, star5(50, 52, 18, 8), emblem, P.stoneShade, null, { s: 3, lw: 4 });
}

export const SYMBOL_IDS = Object.keys(SYMBOLS);

let RES = 1;
export function setArtResolution(r) { RES = Math.max(0.5, Math.min(4, r)); }
export function getArtResolution() { return RES; }
const cache = new Map();
export function drawSymbol(ctx, id, cx, cy, size, opts = {}) {
  const key = `${id}|${Math.round(size * RES)}|${opts.value ?? ''}`;
  let cv = cache.get(key);
  if (!cv) {
    const px = size * RES, pad = Math.ceil(px * 0.1);
    cv = makeCanvas(px + pad * 2, px + pad * 2);
    const g = cv.getContext('2d');
    g.translate(pad, pad);
    g.scale(px / 100, px / 100);
    SYMBOLS[id](g, opts);
    cache.set(key, cv);
  }
  const w = cv.width / RES, h = cv.height / RES;
  ctx.drawImage(cv, cx - w / 2, cy - h / 2, w, h);
}

// ---------------------------------------------------------------- Foam Meter mug (glass, beer level, label)
export function drawFoamMug(ctx, cx, cy, size, level01, label, t = 0) {
  const k = size / 100;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(k, k);
  cel(ctx, path('M72 34 C98 30 98 82 72 78 L72 66 C86 68 86 44 72 46 Z'), '#e6f4ff', '#9fc3dc', '#ffffff', { s: 4 });
  const glass = path('M20 20 H76 L73 88 Q73 96 65 96 H31 Q23 96 23 88 Z');
  ctx.fillStyle = 'rgba(190,225,250,0.16)';
  ctx.fill(glass);
  ctx.save();
  ctx.clip(glass);
  const lv = Math.max(0, Math.min(1, level01));
  const top = 92 - 70 * lv;
  const beer = new Path2D();
  beer.moveTo(0, 120); beer.lineTo(0, top + 7);
  for (let x = 0; x <= 100; x += 10) beer.lineTo(x, top + 7 + Math.sin(x * 0.2 + t * 3) * 1.2);
  beer.lineTo(100, 120); beer.closePath();
  cel(ctx, beer, P.amber, P.amberShade, null, { s: 10, stroke: false });
  ctx.fillStyle = 'rgba(255,240,200,0.6)';
  for (let i = 0; i < 9; i++) {
    const bx = 30 + ((i * 29) % 40), by = 94 - ((t * 16 + i * 17) % 60);
    if (by > top + 10) { ctx.beginPath(); ctx.arc(bx, by, 1.2 + (i % 3) * 0.5, 0, 7); ctx.fill(); }
  }
  const foam = new Path2D();
  foam.moveTo(0, top + 9);
  for (let x = 0; x <= 100; x += 6) foam.lineTo(x, top + 1 + Math.sin(x * 0.3 + t * 3.5) * 1.8);
  foam.lineTo(100, top + 9);
  for (let x = 100; x >= 0; x -= 8) foam.quadraticCurveTo(x - 4, top + 12, x - 8, top + 9);
  foam.closePath();
  cel(ctx, foam, P.foam, P.foamShade, null, { s: 3, stroke: false });
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(26, 20, 7, 76);
  ctx.restore();
  ink(ctx, glass, 5);
  line(ctx, 'M22 23 H74', 2, 'rgba(255,255,255,0.7)');
  if (lv >= 0.999) cel(ctx, path('M14 24 C6 18 12 4 24 8 C26 -4 44 -6 50 4 C58 -6 76 -2 74 10 C88 8 92 24 80 26 Z'), P.foam, P.foamShade, '#ffffff', { s: 4 });
  drawTitle(ctx, label, 48, 58, 22, 'white', { depth: 5, outline: 14 });
  ctx.restore();
}

// ---------------------------------------------------------------- Petra
// Waitress holding the Foam Meter mug. pose: 'idle' | 'wink' | 'cheers' | 'bell'.
// (x, y) = top-left of her 280 x 330 box. Returns the mug centre and size in canvas units.
// Petra's static body is cached per pose / blink / resolution; the mug, fingers and bell animate per frame.
const PETRA_PAD = 24, PETRA_W = 340, PETRA_H = 370;
const petraCache = new Map();
export function drawPetra(ctx, x, y, scale, { pose = 'idle', t = 0, level01 = 0, label = 'x1' } = {}) {
  const bob = Math.sin(t * 2) * 2;
  const raise = pose === 'cheers' ? -26 : 0;
  const blink = (t % 4.2) > 4.05;
  const k = scale * RES;
  const key = `${pose}|${blink ? 1 : 0}|${Math.round(k * 100)}`;
  let cv = petraCache.get(key);
  if (!cv) {
    cv = makeCanvas(PETRA_W * k, PETRA_H * k);
    const g = cv.getContext('2d');
    g.scale(k, k);
    g.translate(PETRA_PAD, PETRA_PAD);
    g.lineJoin = 'round';
    petraBody(g, pose, blink, raise);
    if (petraCache.size > 24) petraCache.clear();
    petraCache.set(key, cv);
  }
  ctx.save();
  ctx.translate(x, y + bob * scale);
  ctx.scale(scale, scale);
  ctx.drawImage(cv, -PETRA_PAD, -PETRA_PAD, PETRA_W, PETRA_H);
  if (pose === 'bell') {
    ctx.save(); ctx.translate(258, 100); ctx.rotate(Math.sin(t * 14) * 0.35);
    cel(ctx, path('M-18 8 Q-18 -24 0 -26 Q18 -24 18 8 L23 15 H-23 Z'), P.brass, P.brassShade, P.brassLight, { s: 4 });
    cel(ctx, ell(0, 19, 5, 5), P.brassShade, null, null, { lw: 3 });
    cel(ctx, rr(-4, -40, 8, 16, 3), P.wood, P.woodShade, null, { lw: 3.5 });
    ctx.restore();
    cel(ctx, ell(256, 132, 12, 10), P.skin, P.skinShade, null, { s: 2, lw: 4 });
  }
  const mugX = 66, mugY = 214 + raise;
  drawFoamMug(ctx, mugX, mugY, 150, level01, label, t);
  cel(ctx, rr(mugX + 54, mugY - 8, 18, 30, 9), P.skin, P.skinShade, null, { s: 3, lw: 4.5 });
  line(ctx, `M${mugX + 56} ${mugY + 2} H${mugX + 68} M${mugX + 56} ${mugY + 10} H${mugX + 68}`, 2.2);
  ctx.restore();
  return { x: x + mugX * scale, y: y + (mugY + bob) * scale, size: 150 * scale };
}

function petraBody(ctx, pose, blink, raise) {
  // far arm (screen right): down at her side, or raised for the Last Call bell
  if (pose !== 'bell') cel(ctx, path('M236 214 Q258 260 250 330 H222 Q228 270 210 232 Z'), P.skin, P.skinShade, null, { s: 5 });
  braid(ctx, 238, 118, 250, 236, 8);
  // blouse, puffed sleeves, red bodice with lacing
  cel(ctx, path('M120 330 Q118 236 150 210 Q190 196 230 210 Q262 236 260 330 Z'), P.foam, P.foamShade, '#ffffff', { s: 8 });
  cel(ctx, ell(144, 222, 30, 26, -0.4), P.foam, P.foamShade, '#ffffff', { s: 6 });
  cel(ctx, ell(238, 222, 28, 25, 0.4), P.foam, P.foamShade, '#ffffff', { s: 6 });
  cel(ctx, path('M150 330 L156 246 Q190 260 224 246 L232 330 Z'), P.red, P.redShade, P.redLight, { s: 8 });
  line(ctx, 'M178 258 L204 274 M204 258 L178 274 M178 276 L204 292 M204 276 L178 292 M178 294 L204 310 M204 294 L178 310', 2.6, P.cream);
  for (const yy of [258, 276, 294, 312]) { flat(ctx, ell(176, yy, 2.6, 2.6), P.pewter, 1.6); flat(ctx, ell(206, yy, 2.6, 2.6), P.pewter, 1.6); }
  line(ctx, 'M152 246 Q190 262 228 246', 3);
  // neck + choker with a gingerbread heart
  cel(ctx, path('M176 150 H206 V206 Q191 214 176 206 Z'), P.skin, P.skinShade, null, { s: 5 });
  line(ctx, 'M176 186 Q191 194 206 186', 5);
  cel(ctx, path('M191 206 C182 198 180 190 186 188 C189 187 191 190 191 192 C191 190 193 187 196 188 C202 190 200 198 191 206 Z'), '#9b5a2c', '#6e3a17', null, { s: 2, lw: 2.6 });
  line(ctx, 'M187 192 Q191 196 195 192', 1.4, '#ffffff');
  headAndHair(ctx, pose, blink);
  if (pose === 'bell') {
    cel(ctx, path('M238 222 Q272 196 266 136 L246 134 Q248 180 222 204 Z'), P.skin, P.skinShade, null, { s: 4 });
    cel(ctx, ell(246, 216, 26, 22, 0.5), P.foam, P.foamShade, '#ffffff', { s: 5 });
    line(ctx, 'M238 72 Q246 60 240 50 M282 92 Q294 88 298 78 M284 112 Q296 114 302 108', 3, P.amberLight);
  }
  braid(ctx, 146, 122, 136, 250, 8);
  // near arm reaching to the mug handle (screen left)
  const mugX = 66, mugY = 214 + raise;
  cel(ctx, path(`M150 214 Q128 236 ${mugX + 56} ${mugY + 6} L${mugX + 52} ${mugY + 26} Q140 262 168 236 Z`), P.skin, P.skinShade, null, { s: 5 });
}

function braid(ctx, x0, y0, x1, y1, n) {
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u, r = 13 - u * 4;
    cel(ctx, ell(x + (i % 2 ? 3 : -3), y, r, r * 1.05, i % 2 ? 0.5 : -0.5), P.hair, P.hairShade, P.hairLight, { s: 3, h: 2, lw: 4 });
  }
  const yy = y1 + 12;
  cel(ctx, path(`M${x1} ${yy} L${x1 - 14} ${yy - 8} L${x1 - 14} ${yy + 8} Z M${x1} ${yy} L${x1 + 14} ${yy - 8} L${x1 + 14} ${yy + 8} Z`), P.blue, P.blueShade, null, { s: 2, lw: 3.5 });
}

function headAndHair(ctx, pose, blink) {
  cel(ctx, path('M140 118 Q136 52 192 46 Q246 52 242 118 Q240 150 226 162 L156 162 Q142 150 140 118 Z'), P.hair, P.hairShade, P.hairLight, { s: 8 });
  cel(ctx, ell(148, 116, 8, 11), P.skin, P.skinShade, null, { s: 2, lw: 4 });
  cel(ctx, ell(234, 116, 8, 11), P.skin, P.skinShade, null, { s: 2, lw: 4 });
  cel(ctx, path('M150 100 Q150 58 191 58 Q232 58 232 100 Q232 142 204 158 Q191 166 178 158 Q150 142 150 100 Z'), P.skin, P.skinShade, '#ffe0c6', { s: 8 });
  cel(ctx, path('M148 98 Q150 56 192 54 Q236 56 234 98 Q220 76 196 74 Q206 82 204 92 Q184 76 160 84 Q152 90 148 98 Z'), P.hair, P.hairShade, P.hairLight, { s: 5 });
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i / 8) * Math.PI, x = 191 + Math.cos(a) * 46, y = 74 + Math.sin(a) * 32;
    cel(ctx, ell(x, y, 11, 8, a + Math.PI / 2), P.hair, P.hairShade, P.hairLight, { s: 2.5, h: 1.5, lw: 3.8 });
  }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; cel(ctx, ell(150 + Math.cos(a) * 6, 62 + Math.sin(a) * 6, 5, 5), '#ffffff', P.stoneShade, null, { s: 1.5, lw: 2.8 }); }
  flat(ctx, ell(150, 62, 3.4, 3.4), P.amber, 2.5);
  ctx.fillStyle = 'rgba(240,120,110,0.45)';
  ctx.fill(ell(166, 122, 10, 6)); ctx.fill(ell(216, 122, 10, 6));
  ctx.fillStyle = 'rgba(150,80,40,0.55)';
  for (const [fx, fy] of [[162, 116], [168, 119], [172, 114], [210, 116], [216, 119], [220, 114]]) ctx.fill(ell(fx, fy, 1.2, 1.2));
  line(ctx, 'M160 90 Q170 83 180 88', 4.2);
  line(ctx, pose === 'wink' ? 'M202 86 Q213 80 224 88' : 'M202 87 Q213 82 224 89', 4.2);
  eye(ctx, 172, 104, blink, false);
  eye(ctx, 212, 104, blink || pose === 'wink', pose === 'wink');
  line(ctx, 'M193 112 Q197 120 191 122', 2.8);
  if (pose === 'cheers' || pose === 'bell') {
    const m = path('M174 132 Q192 128 210 132 Q206 152 192 152 Q178 152 174 132 Z');
    flat(ctx, m, '#7a1d17');
    ctx.save(); ctx.clip(m);
    flat(ctx, rr(176, 128, 32, 8, 2), '#ffffff');
    flat(ctx, ell(192, 152, 10, 7), '#e8746a');
    ctx.restore();
    ink(ctx, m, 4);
  } else {
    line(ctx, 'M176 135 Q192 144 208 132', 4);
    line(ctx, 'M206 129 Q210 132 207 136', 3);
  }
}

function eye(ctx, x, y, closed, wink) {
  if (closed) {
    line(ctx, wink ? `M${x - 9} ${y + 2} Q${x} ${y - 6} ${x + 9} ${y + 2}` : `M${x - 9} ${y} Q${x} ${y + 6} ${x + 9} ${y}`, 4);
    return;
  }
  const w = path(`M${x - 10} ${y} Q${x} ${y - 12} ${x + 10} ${y} Q${x} ${y + 11} ${x - 10} ${y} Z`);
  flat(ctx, w, '#ffffff');
  ctx.save(); ctx.clip(w);
  flat(ctx, ell(x + 1, y + 1, 6.5, 7), P.blue);
  flat(ctx, ell(x + 1, y + 1, 3.2, 3.6), INK);
  flat(ctx, ell(x - 1.5, y - 2.5, 2, 2), '#ffffff');
  ctx.restore();
  line(ctx, `M${x - 11} ${y + 1} Q${x} ${y - 14} ${x + 11} ${y - 1}`, 4.5);
  line(ctx, `M${x + 9} ${y - 3} L${x + 14} ${y - 7}`, 3);
}

// ---------------------------------------------------------------- background: beer hall at night
export function drawBackground(ctx, w, h) {
  ctx.fillStyle = '#1b130e';
  ctx.fillRect(0, 0, w, h);
  let g = ctx.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.42, Math.max(w, h) * 0.7);
  g.addColorStop(0, '#4a2c18'); g.addColorStop(0.55, '#2a1a10'); g.addColorStop(1, '#140d09');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // vaulted arches
  const aw = w / 3;
  ctx.fillStyle = '#2c1c12';
  for (let i = -1; i < 4; i++) {
    const x = i * aw;
    ctx.beginPath();
    ctx.moveTo(x, h * 0.62);
    ctx.lineTo(x, h * 0.18);
    ctx.quadraticCurveTo(x + aw / 2, h * -0.02, x + aw, h * 0.18);
    ctx.lineTo(x + aw, h * 0.62);
    ctx.lineTo(x + aw * 0.9, h * 0.62);
    ctx.lineTo(x + aw * 0.9, h * 0.21);
    ctx.quadraticCurveTo(x + aw / 2, h * 0.05, x + aw * 0.1, h * 0.21);
    ctx.lineTo(x + aw * 0.1, h * 0.62);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i <= 3; i++) {
    ctx.fillStyle = '#20150d';
    ctx.fillRect(i * aw - aw * 0.1, h * 0.15, aw * 0.2, h * 0.6);
    ctx.fillStyle = 'rgba(255,190,120,0.06)';
    ctx.fillRect(i * aw - aw * 0.1, h * 0.15, aw * 0.05, h * 0.6);
  }
  for (const bx of [w * 0.06, w * 0.94]) banner(ctx, bx, h * 0.12, w * 0.1, h * 0.36);
  // string lights
  for (const [y0, sag, n] of [[h * 0.07, h * 0.06, 9], [h * 0.16, h * 0.05, 11]]) {
    ctx.strokeStyle = '#0d0806';
    ctx.lineWidth = Math.max(1.5, w * 0.003);
    ctx.beginPath();
    for (let i = 0; i <= 30; i++) { const x = (i / 30) * w; ctx.lineTo(x, y0 + Math.sin((i / 30) * Math.PI) * sag); }
    ctx.stroke();
    for (let i = 1; i < n; i++) {
      const x = (i / n) * w, y = y0 + Math.sin((i / n) * Math.PI) * sag + w * 0.012, R = w * 0.06;
      const gl = ctx.createRadialGradient(x, y, 0, x, y, R);
      gl.addColorStop(0, 'rgba(255,200,110,0.5)'); gl.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = gl;
      ctx.fillRect(x - R, y - R, R * 2, R * 2);
      ctx.fillStyle = '#ffe3a3';
      ctx.beginPath(); ctx.arc(x, y, w * 0.009, 0, 7); ctx.fill();
    }
  }
  // long tables with stein silhouettes
  ctx.fillStyle = '#120b07';
  ctx.fillRect(0, h * 0.8, w, h * 0.2);
  ctx.fillStyle = '#1c120b';
  ctx.fillRect(0, h * 0.78, w, h * 0.025);
  ctx.fillStyle = grainPattern(ctx);
  ctx.globalAlpha = 0.07;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
  g = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.45, Math.max(w, h) * 0.8);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.65)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
function banner(ctx, cx, y, w, h) {
  const p = new Path2D();
  p.moveTo(cx - w / 2, y); p.lineTo(cx + w / 2, y); p.lineTo(cx + w / 2, y + h); p.lineTo(cx, y + h - w * 0.35); p.lineTo(cx - w / 2, y + h); p.closePath();
  ctx.save();
  ctx.clip(p);
  ctx.fillStyle = '#d9d4c8';
  ctx.fillRect(cx - w, y, w * 2, h);
  const d = w / 2.5;
  ctx.fillStyle = '#2a58b0';
  for (let row = 0; row < h / (d / 2) + 2; row++)
    for (let col = -1; col < 4; col++) {
      const x = cx - w / 2 + col * d + (row % 2 ? d / 2 : 0), yy = y + row * (d / 2);
      ctx.beginPath(); ctx.moveTo(x, yy - d / 2); ctx.lineTo(x + d / 2, yy); ctx.lineTo(x, yy + d / 2); ctx.lineTo(x - d / 2, yy); ctx.closePath(); ctx.fill();
    }
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(cx - w, y, w * 2, h);
  ctx.restore();
  ctx.lineWidth = Math.max(1.5, w * 0.03); ctx.strokeStyle = '#0d0806'; ctx.stroke(p);
}
let grain = null;
function grainPattern(ctx) {
  if (!grain) {
    const c = makeCanvas(160, 160), g = c.getContext('2d'), img = g.createImageData(160, 160), r = seeded(99);
    for (let i = 0; i < img.data.length; i += 4) { const v = r() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0);
    grain = c;
  }
  return ctx.createPattern(grain, 'repeat');
}

// ---------------------------------------------------------------- grid panel (no ornate frame)
export function drawGridPanel(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, w * 0.03);
  ctx.fillStyle = 'rgba(10,7,5,0.62)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,215,150,0.18)';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,215,150,0.05)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x + (w * i) / 6, y + 10); ctx.lineTo(x + (w * i) / 6, y + h - 10); ctx.stroke(); }
}

// ---------------------------------------------------------------- logo
const logoCache = new Map();
export function drawLogo(ctx, cx, cy, height) {
  const key = Math.round(height * RES);
  let cv = logoCache.get(key);
  if (!cv) {
    const hh = height * RES, k = hh / 100, tw = titleWidth('BEER TIME') * k;
    cv = makeCanvas(tw * 1.12 + hh * 0.6, hh * 1.8);
    const g = cv.getContext('2d');
    const base = hh * 0.95;
    drawTitle(g, 'BEER TIME', cv.width / 2, base, hh, 'logo', { depth: 12, outline: 14 });
    logoCache.set(key, cv);
  }
  const w = cv.width / RES, h = cv.height / RES;
  ctx.drawImage(cv, cx - w / 2, cy - h / 2, w, h);
}

// ---------------------------------------------------------------- UI kit (minimal, flat)
const UI_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const UI = { bar: 'rgba(12,9,7,0.94)', label: '#9c8f82', text: '#ffffff', line: 'rgba(255,255,255,0.14)' };

export function drawBar(ctx, x, y, w, h) {
  ctx.fillStyle = UI.bar;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = UI.line;
  ctx.fillRect(x, y, w, 2);
}
export function drawStat(ctx, x, y, label, value, { align = 'left', size = 26, color = UI.text } = {}) {
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = UI.label;
  ctx.font = `700 ${Math.round(size * 0.55)}px ${UI_FONT}`;
  ctx.fillText(label, x, y);
  ctx.fillStyle = color;
  ctx.font = `800 ${size}px ${UI_FONT}`;
  ctx.fillText(value, x, y + size * 1.15);
}
export function drawSpinButton(ctx, cx, cy, r, { pressed = false, disabled = false, t = 0 } = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  if (pressed) ctx.scale(0.94, 0.94);
  ctx.beginPath(); ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2);
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = disabled ? '#6d655e' : '#f6f1ea';
  ctx.fill();
  ctx.lineWidth = r * 0.07; ctx.strokeStyle = INK; ctx.stroke();
  ctx.rotate(t);
  ctx.strokeStyle = INK; ctx.fillStyle = INK;
  ctx.lineWidth = r * 0.13; ctx.lineCap = 'round';
  for (const a0 of [0.3, Math.PI + 0.3]) {
    const a1 = a0 + Math.PI * 0.62;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.46, a0, a1); ctx.stroke();
    // arrow head pointing along the arc direction
    const ex = Math.cos(a1) * r * 0.46, ey = Math.sin(a1) * r * 0.46;
    const tx = -Math.sin(a1), ty = Math.cos(a1), nx = Math.cos(a1), ny = Math.sin(a1);
    ctx.beginPath();
    ctx.moveTo(ex + tx * r * 0.26, ey + ty * r * 0.26);
    ctx.lineTo(ex + nx * r * 0.19, ey + ny * r * 0.19);
    ctx.lineTo(ex - nx * r * 0.19, ey - ny * r * 0.19);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
export function drawIconButton(ctx, cx, cy, r, icon, { active = false } = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = active ? P.amber : 'rgba(255,255,255,0.06)';
  ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = active ? P.amber : 'rgba(255,255,255,0.45)'; ctx.stroke();
  const c = active ? INK : '#ffffff', s = r * 0.42;
  ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = Math.max(2, r * 0.13); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  if (icon === 'plus' || icon === 'minus') { ctx.moveTo(-s, 0); ctx.lineTo(s, 0); if (icon === 'plus') { ctx.moveTo(0, -s); ctx.lineTo(0, s); } ctx.stroke(); }
  else if (icon === 'menu') { for (const yy of [-s * 0.7, 0, s * 0.7]) { ctx.moveTo(-s, yy); ctx.lineTo(s, yy); } ctx.stroke(); }
  else if (icon === 'info') { ctx.moveTo(0, -s * 0.1); ctx.lineTo(0, s * 0.8); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -s * 0.62, r * 0.09, 0, 7); ctx.fill(); }
  else if (icon === 'mute') { ctx.moveTo(-s, -s * 0.35); ctx.lineTo(-s * 0.45, -s * 0.35); ctx.lineTo(s * 0.15, -s * 0.9); ctx.lineTo(s * 0.15, s * 0.9); ctx.lineTo(-s * 0.45, s * 0.35); ctx.lineTo(-s, s * 0.35); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(s * 0.45, -s * 0.4); ctx.lineTo(s * 1.05, s * 0.4); ctx.moveTo(s * 1.05, -s * 0.4); ctx.lineTo(s * 0.45, s * 0.4); ctx.stroke(); }
  else if (icon === 'sound') { ctx.moveTo(-s, -s * 0.35); ctx.lineTo(-s * 0.45, -s * 0.35); ctx.lineTo(s * 0.15, -s * 0.9); ctx.lineTo(s * 0.15, s * 0.9); ctx.lineTo(-s * 0.45, s * 0.35); ctx.lineTo(-s, s * 0.35); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(s * 0.15, 0, s * 0.75, -0.7, 0.7); ctx.stroke(); }
  ctx.restore();
}
// pill button: BONUS BUY (filled) or DOUBLE DRAFT (toggle)
export function drawPill(ctx, x, y, w, h, text, { fill = P.amber, color = INK, sub = '', toggle = null } = {}) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = toggle === null ? 'center' : 'left';
  ctx.textBaseline = 'middle';
  const tx = toggle === null ? x + w / 2 : x + h * 0.45;
  const room = toggle === null ? w - h * 0.6 : w - h * 0.45 - h * 1.45;
  let fs = Math.round(h * (sub ? 0.3 : 0.36));
  ctx.font = `900 ${fs}px ${UI_FONT}`;
  while (fs > 10 && ctx.measureText(text).width > room) { fs--; ctx.font = `900 ${fs}px ${UI_FONT}`; }
  ctx.fillText(text, tx, y + h * (sub ? 0.38 : 0.52));
  if (sub) { ctx.font = `700 ${Math.round(h * 0.22)}px ${UI_FONT}`; ctx.globalAlpha = 0.75; ctx.fillText(sub, tx, y + h * 0.7); ctx.globalAlpha = 1; }
  if (toggle !== null) {
    const sw = h * 0.95, sh = h * 0.5, sx = x + w - sw - h * 0.3, sy = y + (h - sh) / 2;
    roundRect(ctx, sx, sy, sw, sh, sh / 2);
    ctx.fillStyle = toggle ? P.green : 'rgba(0,0,0,0.35)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(toggle ? sx + sw - sh / 2 : sx + sh / 2, sy + sh / 2, sh * 0.38, 0, 7);
    ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
  }
}
// small chip: FREE SPINS 7 / 10, golden caps
export function drawChip(ctx, x, y, w, h, label, value, icon) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(12,9,7,0.85)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,215,150,0.35)'; ctx.stroke();
  if (icon) drawSymbol(ctx, icon, x + h * 0.55, y + h / 2, h * 0.8);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left'; ctx.fillStyle = UI.label;
  ctx.font = `800 ${Math.round(h * 0.3)}px ${UI_FONT}`;
  ctx.fillText(label, x + (icon ? h * 1.05 : h * 0.4), y + h / 2);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(h * 0.42)}px ${UI_FONT}`;
  ctx.fillText(value, x + w - h * 0.4, y + h / 2 + 1);
}
