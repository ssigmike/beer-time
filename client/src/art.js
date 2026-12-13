// Beer Time – all game art, drawn with Canvas 2D (no image assets).
// Every symbol is drawn in a 100x100 design box and scaled to the requested size.

export const PALETTE = {
  outline: '#3a2210',
  amber: '#f5a623',
  gold: '#ffcf3a',
  foam: '#fffaf0',
  wood: '#8a4b22',
  woodDark: '#5a2e12',
  blue: '#2f6fc0',
  cream: '#fbeccb',
};

const OUT = PALETTE.outline;

// ---------------------------------------------------------------- helpers
function box(ctx, cx, cy, size, fn) {
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 100, size / 100);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  fn(ctx);
  ctx.restore();
}
function lin(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}
function rad(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}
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
// fill current path with a soft drop shadow, then outline it
function fillOut(ctx, fill, lw = 4.5, shadow = true) {
  ctx.save();
  if (shadow) {
    ctx.shadowColor = 'rgba(30,12,0,0.45)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
  }
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = lw;
  ctx.strokeStyle = OUT;
  ctx.stroke();
}
function gloss(ctx, x, y, w, h, a = 0.55) {
  ctx.save();
  ctx.fillStyle = `rgba(255,255,255,${a})`;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}
// thick outlined stroke (outline drawn as a wider dark stroke under the colour)
function tube(ctx, path, color, w) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = w + 9;
  ctx.stroke(path);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke(path);
  ctx.restore();
}
// deterministic pseudo random for stable decorations
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function sparkle(ctx, x, y, r, color = '#fff') {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, rr = i % 2 ? r * 0.28 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
function foamBlob(ctx, circles, fill = PALETTE.foam, lw = 4) {
  // union of circles: outline pass then fill pass
  ctx.save();
  ctx.fillStyle = OUT;
  for (const [x, y, r] of circles) { ctx.beginPath(); ctx.arc(x, y, r + lw / 2, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = fill;
  for (const [x, y, r] of circles) { ctx.beginPath(); ctx.arc(x, y, r - lw / 2, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [x, y, r] of circles) { ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.28, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
function lozenges(ctx, x, y, w, h, n, c1 = PALETTE.blue, c2 = '#ffffff') {
  // Bavarian diamond pattern band: n touching diamonds on a light background
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = c2;
  ctx.fillRect(x, y, w, h);
  const dw = w / n;
  ctx.fillStyle = c1;
  for (let i = 0; i < n; i++) {
    const cx = x + i * dw + dw / 2, cy = y + h / 2;
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(cx + dw / 2, cy);
    ctx.lineTo(cx, y + h);
    ctx.lineTo(cx - dw / 2, cy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- symbols
const SYMBOLS = {
  // H1 – Bavarian stoneware stein with pewter lid
  H1(ctx) {
    // handle
    const h = new Path2D();
    h.moveTo(70, 42);
    h.bezierCurveTo(92, 40, 94, 74, 70, 76);
    tube(ctx, h, '#b8c6d6', 8);
    // body
    ctx.beginPath();
    ctx.moveTo(22, 34);
    ctx.lineTo(74, 34);
    ctx.lineTo(72, 86);
    ctx.quadraticCurveTo(72, 92, 66, 92);
    ctx.lineTo(28, 92);
    ctx.quadraticCurveTo(22, 92, 22, 86);
    ctx.closePath();
    fillOut(ctx, lin(ctx, 22, 0, 74, 0, [[0, '#9fb2c6'], [0.35, '#e3eaf2'], [1, '#7f93aa']]));
    // blue painted band with lozenges
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(22.5, 48); ctx.lineTo(73.4, 48); ctx.lineTo(72.7, 72); ctx.lineTo(23, 72); ctx.closePath();
    ctx.clip();
    lozenges(ctx, 20, 50, 56, 20, 5, '#2a5db0', '#dfe9f6');
    ctx.restore();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1f3f78';
    ctx.beginPath(); ctx.moveTo(23, 48); ctx.lineTo(73.4, 48); ctx.moveTo(23, 72); ctx.lineTo(72.7, 72); ctx.stroke();
    // base ring
    roundRect(ctx, 20, 84, 54, 9, 4);
    fillOut(ctx, lin(ctx, 0, 84, 0, 93, [[0, '#7d8ea2'], [1, '#55667a']]), 4, false);
    // lid
    ctx.beginPath();
    ctx.moveTo(16, 36);
    ctx.quadraticCurveTo(18, 18, 48, 16);
    ctx.quadraticCurveTo(78, 18, 80, 36);
    ctx.closePath();
    fillOut(ctx, lin(ctx, 0, 14, 0, 38, [[0, '#f4f6f8'], [0.6, '#b6c0ca'], [1, '#8794a1']]));
    roundRect(ctx, 14, 32, 68, 7, 3.5);
    fillOut(ctx, lin(ctx, 0, 32, 0, 39, [[0, '#d9dfe5'], [1, '#8b97a3']]), 4, false);
    // lid knob + thumb lift
    ellipse(ctx, 48, 15, 6, 4);
    fillOut(ctx, '#c9d1d9', 3.5, false);
    ctx.beginPath();
    ctx.moveTo(74, 30); ctx.quadraticCurveTo(84, 18, 90, 22); ctx.quadraticCurveTo(86, 30, 78, 34);
    fillOut(ctx, '#aeb8c2', 3.5, false);
    gloss(ctx, 31, 60, 3, 16, 0.5);
    gloss(ctx, 34, 22, 8, 2.5, 0.8);
  },

  // H2 – wooden keg with iron hoops and a brass spigot
  H2(ctx) {
    ctx.beginPath();
    ctx.moveTo(26, 16);
    ctx.bezierCurveTo(12, 34, 12, 66, 26, 86);
    ctx.lineTo(74, 86);
    ctx.bezierCurveTo(88, 66, 88, 34, 74, 16);
    ctx.closePath();
    const body = new Path2D();
    body.moveTo(26, 16); body.bezierCurveTo(12, 34, 12, 66, 26, 86); body.lineTo(74, 86);
    body.bezierCurveTo(88, 66, 88, 34, 74, 16); body.closePath();
    fillOut(ctx, lin(ctx, 15, 0, 85, 0, [[0, '#8a4416'], [0.3, '#d98c45'], [0.55, '#e9a35c'], [1, '#7d3c12']]));
    // staves
    ctx.save();
    ctx.clip(body);
    ctx.strokeStyle = 'rgba(70,30,5,0.55)';
    ctx.lineWidth = 2;
    for (const x of [30, 41, 52, 63, 72]) {
      ctx.beginPath();
      ctx.moveTo(x, 14);
      ctx.quadraticCurveTo(x + (x - 50) * 0.25, 50, x, 88);
      ctx.stroke();
    }
    // hoops
    for (const y of [24, 50, 76]) {
      ctx.fillStyle = lin(ctx, 0, y - 4, 0, y + 4, [[0, '#6b7178'], [0.5, '#3b3f44'], [1, '#25282c']]);
      ctx.fillRect(0, y - 4, 100, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(0, y - 3.5, 100, 1.6);
      ctx.fillStyle = '#c9a24a';
      for (const rx of [24, 76]) { ctx.beginPath(); ctx.arc(rx, y, 1.6, 0, 7); ctx.fill(); }
    }
    ctx.restore();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = OUT;
    ctx.stroke(body);
    // top lid
    ellipse(ctx, 50, 16, 24, 6);
    fillOut(ctx, lin(ctx, 0, 10, 0, 22, [[0, '#f0b46d'], [1, '#b56a2c']]), 4, false);
    // spigot
    roundRect(ctx, 44, 58, 12, 8, 2);
    fillOut(ctx, lin(ctx, 0, 58, 0, 66, [[0, '#ffe38a'], [1, '#b8861b']]), 3.5, false);
    ctx.beginPath();
    ctx.moveTo(47, 66); ctx.lineTo(53, 66); ctx.lineTo(54, 76); ctx.lineTo(46, 76); ctx.closePath();
    fillOut(ctx, lin(ctx, 46, 0, 54, 0, [[0, '#e0aa2a'], [0.5, '#fff0a8'], [1, '#b8861b']]), 3.5, false);
    roundRect(ctx, 47, 50, 6, 10, 2);
    fillOut(ctx, '#7a3a14', 3, false);
    gloss(ctx, 34, 40, 3, 12, 0.35);
  },

  // H3 – brown beer bottle with a cream label
  H3(ctx) {
    const b = new Path2D();
    b.moveTo(43, 14); b.lineTo(57, 14); b.lineTo(57, 34);
    b.bezierCurveTo(57, 42, 70, 44, 70, 56);
    b.lineTo(70, 86); b.quadraticCurveTo(70, 92, 64, 92); b.lineTo(36, 92); b.quadraticCurveTo(30, 92, 30, 86);
    b.lineTo(30, 56); b.bezierCurveTo(30, 44, 43, 42, 43, 34); b.closePath();
    ctx.save();
    ctx.shadowColor = 'rgba(30,12,0,0.45)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    ctx.fillStyle = lin(ctx, 30, 0, 70, 0, [[0, '#4a1d05'], [0.3, '#a5531a'], [0.5, '#c26a25'], [1, '#3e1803']]);
    ctx.fill(b);
    ctx.restore();
    // label
    ctx.save();
    ctx.clip(b);
    roundRect(ctx, 28, 58, 44, 24, 2);
    ctx.fillStyle = lin(ctx, 30, 0, 70, 0, [[0, '#e6cf9e'], [0.4, '#fff5dc'], [1, '#d6bb85']]);
    ctx.fill();
    lozenges(ctx, 28, 58, 44, 6, 6, '#2f6fc0', '#ffffff');
    ctx.fillStyle = '#c8321f';
    ellipse(ctx, 50, 73, 10, 6);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 8px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BT', 50, 73.5);
    ctx.restore();
    ctx.lineWidth = 4.5; ctx.strokeStyle = OUT; ctx.stroke(b);
    // neck foil + cap
    roundRect(ctx, 42, 22, 16, 8, 2);
    fillOut(ctx, lin(ctx, 42, 0, 58, 0, [[0, '#b8861b'], [0.5, '#ffe9a0'], [1, '#a77613']]), 3, false);
    roundRect(ctx, 40, 8, 20, 8, 2.5);
    fillOut(ctx, lin(ctx, 40, 0, 60, 0, [[0, '#a8160f'], [0.5, '#ff5a40'], [1, '#8d120b']]), 3.5, false);
    gloss(ctx, 37, 66, 2.5, 14, 0.45);
    gloss(ctx, 46, 24, 1.5, 4, 0.6);
  },

  // H4 – beer tap with a wooden handle, brass faucet and a drip
  H4(ctx) {
    // handle
    ctx.beginPath();
    ctx.moveTo(42, 46); ctx.lineTo(39, 14); ctx.quadraticCurveTo(50, 4, 61, 14); ctx.lineTo(58, 46); ctx.closePath();
    fillOut(ctx, lin(ctx, 38, 0, 62, 0, [[0, '#6e1e10'], [0.45, '#c2442a'], [1, '#5a170b']]));
    lozenges(ctx, 40.5, 24, 19, 8, 3, '#2f6fc0', '#ffffff');
    ctx.lineWidth = 2.5; ctx.strokeStyle = OUT;
    ctx.strokeRect(40.5, 24, 19, 8);
    roundRect(ctx, 38, 42, 24, 7, 2);
    fillOut(ctx, lin(ctx, 0, 42, 0, 49, [[0, '#ffe58f'], [1, '#b8861b']]), 3.5, false);
    // faucet body
    roundRect(ctx, 22, 50, 56, 14, 6);
    fillOut(ctx, lin(ctx, 0, 50, 0, 64, [[0, '#fff1b5'], [0.45, '#e5b236'], [1, '#9b6f10']]));
    // spout
    ctx.beginPath();
    ctx.moveTo(44, 62); ctx.lineTo(56, 62); ctx.lineTo(55, 78); ctx.quadraticCurveTo(50, 82, 45, 78); ctx.closePath();
    fillOut(ctx, lin(ctx, 44, 0, 56, 0, [[0, '#b8861b'], [0.5, '#fff1b5'], [1, '#9b6f10']]), 4, false);
    // drip
    ctx.beginPath();
    ctx.moveTo(50, 82); ctx.quadraticCurveTo(57, 92, 50, 95); ctx.quadraticCurveTo(43, 92, 50, 82);
    fillOut(ctx, lin(ctx, 0, 82, 0, 95, [[0, '#ffd34d'], [1, '#e08a00']]), 3, false);
    gloss(ctx, 30, 55, 5, 1.8, 0.7);
    gloss(ctx, 45, 20, 1.5, 6, 0.4);
    gloss(ctx, 48.5, 88, 1.2, 2, 0.8);
  },

  // L1 – pretzel with salt
  L1(ctx) {
    const p = new Path2D();
    p.moveTo(33, 84);
    p.bezierCurveTo(39, 72, 45, 64, 50, 58);
    p.bezierCurveTo(58, 48, 87, 52, 83, 30);
    p.bezierCurveTo(80, 11, 58, 11, 50, 30);
    p.bezierCurveTo(42, 11, 20, 11, 17, 30);
    p.bezierCurveTo(13, 52, 42, 48, 50, 58);
    p.bezierCurveTo(55, 64, 61, 72, 67, 84);
    ctx.save();
    ctx.shadowColor = 'rgba(30,12,0,0.45)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    ctx.strokeStyle = OUT; ctx.lineWidth = 21; ctx.stroke(p);
    ctx.restore();
    ctx.strokeStyle = lin(ctx, 0, 10, 0, 90, [[0, '#c9752e'], [0.5, '#9a4b17'], [1, '#7a3510']]);
    ctx.lineWidth = 13; ctx.stroke(p);
    ctx.strokeStyle = 'rgba(255,200,130,0.45)'; ctx.lineWidth = 4;
    ctx.save(); ctx.translate(-1.5, -2); ctx.stroke(p); ctx.restore();
    const r = seeded(7);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 22; i++) {
      const t = r();
      const pts = [[22 + 60 * t, 22 + 8 * Math.sin(t * 9)], [30 + 40 * r(), 60 + 22 * r()]];
      const [x, y] = pts[i % 2];
      if (ctx.isPointInStroke(p, x, y)) { roundRect(ctx, x - 1.4, y - 1.4, 2.8, 2.8, 0.8); ctx.fill(); }
    }
  },

  // L2 – hop cone with a leaf
  L2(ctx) {
    // leaf
    ctx.beginPath();
    ctx.moveTo(52, 20); ctx.quadraticCurveTo(70, 2, 90, 10); ctx.quadraticCurveTo(80, 30, 56, 26); ctx.closePath();
    fillOut(ctx, lin(ctx, 52, 0, 90, 0, [[0, '#3f8a1c'], [1, '#78c23a']]), 3.5);
    ctx.strokeStyle = 'rgba(30,70,10,0.7)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(55, 23); ctx.quadraticCurveTo(70, 14, 86, 11); ctx.stroke();
    // stem
    ctx.beginPath(); ctx.moveTo(50, 26); ctx.quadraticCurveTo(48, 18, 52, 12);
    ctx.lineWidth = 7.5; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#4f8f1f'; ctx.stroke();
    // bracts, top row first so lower rows overlap
    const rows = [[28, [40, 50, 60], 11], [40, [33, 45, 55, 67], 12], [53, [33, 45, 55, 67], 12], [66, [38, 50, 62], 11], [78, [44, 56], 9.5], [88, [50], 7]];
    for (const [y, xs, s] of rows) {
      for (const x of xs) {
        ctx.beginPath();
        ctx.moveTo(x, y - s * 0.9);
        ctx.bezierCurveTo(x + s, y - s * 0.6, x + s * 0.8, y + s * 0.6, x, y + s * 0.95);
        ctx.bezierCurveTo(x - s * 0.8, y + s * 0.6, x - s, y - s * 0.6, x, y - s * 0.9);
        fillOut(ctx, lin(ctx, x - s, y - s, x + s, y + s, [[0, '#c6ec7c'], [0.5, '#8cc63f'], [1, '#4c8a1e']]), 3.2, false);
        ctx.strokeStyle = 'rgba(50,90,15,0.6)'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(x, y - s * 0.5); ctx.lineTo(x, y + s * 0.6); ctx.stroke();
      }
    }
    gloss(ctx, 40, 38, 2.5, 5, 0.5);
  },

  // L3 – golden barley ear
  L3(ctx) {
    // stem + leaf
    ctx.beginPath(); ctx.moveTo(50, 96); ctx.quadraticCurveTo(52, 70, 50, 30);
    ctx.lineWidth = 8; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.lineWidth = 3.8; ctx.strokeStyle = '#d9a63a'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(51, 84); ctx.quadraticCurveTo(70, 70, 82, 82); ctx.quadraticCurveTo(68, 88, 51, 88); ctx.closePath();
    fillOut(ctx, lin(ctx, 51, 0, 82, 0, [[0, '#c99a2f'], [1, '#f2d27a']]), 3, false);
    // awns
    ctx.strokeStyle = '#8a5a12'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 7; i++) {
      const y = 22 + i * 7.5, side = i % 2 ? 1 : -1;
      ctx.beginPath(); ctx.moveTo(50 + side * 8, y); ctx.lineTo(50 + side * 26, y - 22); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(50, 14); ctx.lineTo(50, -2); ctx.stroke();
    // grains
    for (let i = 0; i < 8; i++) {
      const y = 18 + i * 7.5, side = i % 2 ? 1 : -1;
      ctx.save();
      ctx.translate(50 + side * 7, y + 4);
      ctx.rotate(side * 0.45);
      ellipse(ctx, 0, 0, 7, 10.5);
      fillOut(ctx, lin(ctx, -7, -10, 7, 10, [[0, '#ffe9a0'], [0.5, '#f2c14e'], [1, '#c88a1d']]), 3.2, false);
      ctx.strokeStyle = 'rgba(140,90,20,0.6)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, 7); ctx.stroke();
      gloss(ctx, -2.5, -3, 1.5, 3, 0.6);
      ctx.restore();
    }
    ellipse(ctx, 50, 12, 5.5, 8);
    fillOut(ctx, lin(ctx, 45, 4, 55, 20, [[0, '#ffe9a0'], [1, '#d99a26']]), 3.2, false);
  },

  // L4 – red crown cork
  L4(ctx) {
    crown(ctx, ['#ff7a63', '#e23b2c', '#8e1a12'], '#fde9c4');
  },

  // SC – Beer Clock (cuckoo clock) scatter
  SC(ctx) {
    // glow
    ctx.fillStyle = rad(ctx, 50, 55, 10, 52, [[0, 'rgba(255,214,90,0.65)'], [1, 'rgba(255,214,90,0)']]);
    ctx.fillRect(0, 0, 100, 100);
    // pendulum chains + pinecone weights
    ctx.strokeStyle = '#3d2a14'; ctx.lineWidth = 1.6;
    for (const x of [36, 64]) { ctx.beginPath(); ctx.moveTo(x, 80); ctx.lineTo(x, 88); ctx.stroke(); }
    for (const x of [36, 64]) {
      ellipse(ctx, x, 92, 4, 6);
      fillOut(ctx, lin(ctx, 0, 86, 0, 98, [[0, '#e7b44a'], [1, '#8a5a12']]), 2.5, false);
    }
    // body
    roundRect(ctx, 20, 34, 60, 48, 4);
    fillOut(ctx, lin(ctx, 20, 0, 80, 0, [[0, '#6b3412'], [0.5, '#a65d2a'], [1, '#5e2c0e']]));
    // roof
    ctx.beginPath();
    ctx.moveTo(8, 40); ctx.lineTo(50, 8); ctx.lineTo(92, 40); ctx.lineTo(84, 44); ctx.lineTo(50, 18); ctx.lineTo(16, 44); ctx.closePath();
    fillOut(ctx, lin(ctx, 0, 8, 0, 44, [[0, '#4a220a'], [1, '#2e1404']]));
    // carved leaves on the roof top
    for (const [x, y, a] of [[42, 14, -0.7], [58, 14, 0.7], [50, 9, 0]]) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ellipse(ctx, 0, 0, 4, 8);
      fillOut(ctx, '#3f7a22', 2.5, false);
      ctx.restore();
    }
    // cuckoo door with a tiny mug peeking out
    roundRect(ctx, 44, 24, 12, 11, 2);
    fillOut(ctx, '#2a1405', 2.5, false);
    roundRect(ctx, 46.5, 27, 7, 7, 1.5);
    fillOut(ctx, '#ffcf3a', 2, false);
    ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.arc(48.5, 27, 2, 0, 7); ctx.arc(51.5, 26.5, 2.2, 0, 7); ctx.fill();
    // clock face
    ctx.beginPath(); ctx.arc(50, 58, 17, 0, Math.PI * 2);
    fillOut(ctx, rad(ctx, 46, 54, 2, 18, [[0, '#fffdf3'], [1, '#ead6a8']]), 4, false);
    ctx.strokeStyle = OUT;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      ctx.lineWidth = i % 3 ? 1.3 : 2.4;
      ctx.beginPath();
      ctx.moveTo(50 + Math.cos(a) * 13.5, 58 + Math.sin(a) * 13.5);
      ctx.lineTo(50 + Math.cos(a) * (i % 3 ? 15 : 16), 58 + Math.sin(a) * (i % 3 ? 15 : 16));
      ctx.stroke();
    }
    // hands: pointing at beer o'clock (mug at the tip of the hour hand)
    ctx.lineWidth = 3; ctx.strokeStyle = OUT;
    ctx.beginPath(); ctx.moveTo(50, 58); ctx.lineTo(50, 45.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(50, 58); ctx.lineTo(58, 62); ctx.stroke();
    ctx.fillStyle = '#c8321f'; ctx.beginPath(); ctx.arc(50, 58, 2.4, 0, 7); ctx.fill();
    // "BEER TIME" plaque
    roundRect(ctx, 22, 74, 56, 11, 3);
    fillOut(ctx, lin(ctx, 0, 74, 0, 85, [[0, '#ffe58f'], [1, '#d39a1c']]), 3, false);
    ctx.fillStyle = '#5a1f08';
    ctx.font = '900 8px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('BEER TIME', 50, 80);
    gloss(ctx, 27, 46, 2, 6, 0.3);
  },

  // MM – mini glass mug, foam carries the +value
  MM(ctx, opts = {}) {
    // handle
    const h = new Path2D();
    h.moveTo(66, 48); h.bezierCurveTo(84, 46, 84, 78, 66, 78);
    tube(ctx, h, 'rgba(225,245,255,0.95)', 6);
    // glass with beer
    const g = new Path2D();
    g.moveTo(28, 38); g.lineTo(68, 38); g.lineTo(66, 86); g.quadraticCurveTo(66, 92, 60, 92); g.lineTo(36, 92); g.quadraticCurveTo(30, 92, 30, 86); g.closePath();
    ctx.save();
    ctx.shadowColor = 'rgba(30,12,0,0.45)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    ctx.fillStyle = lin(ctx, 28, 0, 68, 0, [[0, '#d97a00'], [0.4, '#ffcf3a'], [0.7, '#ffb21e'], [1, '#c86800']]);
    ctx.fill(g);
    ctx.restore();
    ctx.save();
    ctx.clip(g);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    const r = seeded(3);
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(34 + r() * 28, 50 + r() * 38, 0.8 + r() * 1.4, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(30, 38, 6, 54);
    ctx.restore();
    ctx.lineWidth = 4.5; ctx.strokeStyle = OUT; ctx.stroke(g);
    // foam head
    foamBlob(ctx, [[30, 36, 9], [42, 30, 11], [56, 30, 11], [67, 36, 8.5], [48, 40, 9], [36, 42, 6], [62, 42, 6]]);
    // value badge
    const v = opts.value ?? 1;
    const t = `+${v}`;
    ctx.font = `900 ${v >= 5 ? 26 : 24}px "Arial Black", Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 7; ctx.strokeStyle = OUT; ctx.strokeText(t, 49, 66);
    ctx.fillStyle = v >= 5 ? '#ff4a2e' : v >= 3 ? '#ffe14d' : '#ffffff';
    ctx.fillText(t, 49, 66);
  },

  // GC – golden crown cork (free spins only)
  GC(ctx) {
    ctx.fillStyle = rad(ctx, 50, 50, 15, 50, [[0, 'rgba(255,230,120,0.7)'], [1, 'rgba(255,230,120,0)']]);
    ctx.fillRect(0, 0, 100, 100);
    crown(ctx, ['#fff6c2', '#f5c542', '#a8730b'], '#fff3c4', true);
    sparkle(ctx, 18, 22, 7);
    sparkle(ctx, 84, 74, 6);
    sparkle(ctx, 80, 20, 4);
  },
};

function crown(ctx, cols, emblem, gold = false) {
  const n = 21;
  ctx.beginPath();
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? 36 : 41;
    ctx.lineTo(50 + Math.cos(a) * rr, 52 + Math.sin(a) * rr);
  }
  ctx.closePath();
  fillOut(ctx, rad(ctx, 42, 42, 4, 44, [[0, cols[0]], [0.55, cols[1]], [1, cols[2]]]));
  ctx.beginPath(); ctx.arc(50, 52, 27, 0, Math.PI * 2);
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(60,20,0,0.45)'; ctx.stroke();
  // star emblem
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 7.5 : 17;
    ctx.lineTo(50 + Math.cos(a) * rr, 52 + Math.sin(a) * rr);
  }
  ctx.closePath();
  fillOut(ctx, gold ? lin(ctx, 0, 35, 0, 70, [[0, '#ffffff'], [1, emblem]]) : emblem, 3, false);
  gloss(ctx, 36, 36, 9, 4, gold ? 0.8 : 0.5);
}

export const SYMBOL_IDS = Object.keys(SYMBOLS);

// Symbol renders are cached per size/value on offscreen canvases, at RES x the logical size
// (set RES to devicePixelRatio * canvas scale for crisp results).
let RES = 1;
export function setArtResolution(r) { RES = Math.max(0.5, Math.min(4, r)); }
const cache = new Map();
export function drawSymbol(ctx, id, cx, cy, size, opts = {}) {
  const key = `${id}|${Math.round(size * RES)}|${opts.value ?? ''}`;
  let c = cache.get(key);
  if (!c) {
    const px = size * RES, pad = Math.ceil(px * 0.12);
    c = makeCanvas(Math.ceil(px) + pad * 2, Math.ceil(px) + pad * 2);
    const x = c.getContext('2d');
    box(x, c.width / 2, c.height / 2, px, (g) => SYMBOLS[id](g, opts));
    cache.set(key, c);
  }
  const w = c.width / RES, h = c.height / RES;
  ctx.drawImage(c, cx - w / 2, cy - h / 2, w, h);
}
export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// ---------------------------------------------------------------- big Foam Meter mug (held by Petra)
// level01: 0..1 fill, label: e.g. "x12"
export function drawFoamMug(ctx, cx, cy, size, level01, label, t = 0) {
  box(ctx, cx, cy, size, (c) => {
    const h = new Path2D();
    h.moveTo(70, 34); h.bezierCurveTo(96, 30, 96, 80, 70, 76);
    tube(c, h, 'rgba(225,245,255,0.95)', 7);
    const g = new Path2D();
    g.moveTo(22, 22); g.lineTo(74, 22); g.lineTo(71, 88); g.quadraticCurveTo(71, 94, 64, 94); g.lineTo(32, 94); g.quadraticCurveTo(25, 94, 25, 88); g.closePath();
    c.save();
    c.fillStyle = 'rgba(210,235,250,0.28)';
    c.fill(g);
    c.clip(g);
    const top = 92 - 66 * Math.max(0, Math.min(1, level01));
    // beer
    c.fillStyle = lin(c, 22, 0, 74, 0, [[0, '#d97a00'], [0.45, '#ffcf3a'], [1, '#c86800']]);
    c.fillRect(0, top + 6, 100, 100);
    // bubbles rising
    c.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 12; i++) {
      const bx = 30 + ((i * 37) % 38), by = 92 - (((t * 18 + i * 13) % 60));
      if (by > top + 8) { c.beginPath(); c.arc(bx, by, 1 + (i % 3) * 0.5, 0, 7); c.fill(); }
    }
    // foam layer with wobble
    c.fillStyle = PALETTE.foam;
    c.beginPath();
    c.moveTo(0, top + 9);
    for (let x = 0; x <= 100; x += 5) c.lineTo(x, top + 2 + Math.sin(x * 0.25 + t * 4) * 2);
    c.lineTo(100, top + 9);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.3)';
    c.fillRect(27, 22, 6, 72);
    c.restore();
    c.lineWidth = 4.5; c.strokeStyle = OUT; c.stroke(g);
    // glass rim
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.8)';
    c.beginPath(); c.moveTo(24, 24); c.lineTo(72, 24); c.stroke();
    // overflowing foam crown when full
    if (level01 >= 0.98) foamBlob(c, [[24, 20, 8], [36, 14, 10], [50, 12, 11], [63, 14, 10], [74, 20, 7.5]]);
    // multiplier label
    c.font = '900 22px "Arial Black", Arial, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = OUT; c.strokeText(label, 48, 62);
    c.fillStyle = '#ffffff'; c.fillText(label, 48, 62);
  });
}

// ---------------------------------------------------------------- background: Bavarian beer hall
export function drawBackground(ctx, w, h, { garlands = [0.155, 0.205] } = {}) {
  // wall planks
  ctx.fillStyle = lin(ctx, 0, 0, 0, h, [[0, '#3b1d0b'], [0.35, '#6e3a17'], [0.75, '#5a2e12'], [1, '#2a1406']]);
  ctx.fillRect(0, 0, w, h);
  const pw = w / 9;
  for (let i = 0; i < 10; i++) {
    const x = i * pw;
    ctx.fillStyle = `rgba(255,190,120,${0.04 + (i % 3) * 0.02})`;
    ctx.fillRect(x + 3, 0, pw - 6, h);
    ctx.fillStyle = 'rgba(20,8,0,0.55)';
    ctx.fillRect(x - 2, 0, 4, h);
  }
  // knots / grain
  const r = seeded(11);
  ctx.strokeStyle = 'rgba(30,12,2,0.25)';
  ctx.lineWidth = Math.max(1, w / 500);
  for (let i = 0; i < 60; i++) {
    const x = r() * w, y = r() * h, l = 20 + r() * 80;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 4, y + l / 2, x, y + l); ctx.stroke();
  }
  // ceiling beams
  const bh = h * 0.045;
  for (const y of [0, h * 0.11]) {
    ctx.fillStyle = lin(ctx, 0, y, 0, y + bh, [[0, '#2a1305'], [0.4, '#5a2e12'], [1, '#1d0c02']]);
    ctx.fillRect(0, y, w, bh);
  }
  // lanterns with warm glow
  for (const [fx, fy] of [[0.15, 0.2], [0.85, 0.2], [0.5, 0.06]]) {
    const x = fx * w, y = fy * h, R = w * 0.32;
    ctx.fillStyle = rad(ctx, x, y, 0, R, [[0, 'rgba(255,190,80,0.45)'], [1, 'rgba(255,190,80,0)']]);
    ctx.fillRect(x - R, y - R, R * 2, R * 2);
    ctx.strokeStyle = '#1a0b02'; ctx.lineWidth = Math.max(1, w / 400);
    ctx.beginPath(); ctx.moveTo(x, y - h * 0.08); ctx.lineTo(x, y - w * 0.03); ctx.stroke();
    ctx.fillStyle = rad(ctx, x, y, 0, w * 0.035, [[0, '#fff4c8'], [0.6, '#ffc24a'], [1, '#c66a10']]);
    ctx.beginPath(); ctx.ellipse(x, y, w * 0.028, w * 0.036, 0, 0, Math.PI * 2); ctx.fill();
  }
  // bunting garlands
  const gs = Math.min(h * 0.03, w * 0.05);
  bunting(ctx, w, h * garlands[0], gs, 11);
  bunting(ctx, w, h * garlands[1], gs * 0.87, 13, 0.5);
  // back bar with kegs at the bottom
  const by = h * 0.86;
  ctx.fillStyle = lin(ctx, 0, by, 0, h, [[0, '#3a1a07'], [1, '#160800']]);
  ctx.fillRect(0, by, w, h - by);
  ctx.fillStyle = 'rgba(255,200,120,0.18)';
  ctx.fillRect(0, by, w, Math.max(2, h * 0.004));
  // vignette
  ctx.fillStyle = rad(ctx, w / 2, h * 0.45, Math.min(w, h) * 0.3, Math.max(w, h) * 0.75, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.6)']]);
  ctx.fillRect(0, 0, w, h);
}
function bunting(ctx, w, y, size, n, phase = 0) {
  ctx.strokeStyle = '#e8d6b0';
  ctx.lineWidth = Math.max(1, size / 12);
  const sag = size * 0.9;
  const at = (x) => y + Math.sin((x / w) * Math.PI) * sag;
  ctx.beginPath();
  for (let x = 0; x <= w; x += w / 40) ctx.lineTo(x, at(x));
  ctx.stroke();
  const step = w / n;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5 + phase * 0.5) * step;
    if (x > w) continue;
    const yy = at(x);
    ctx.beginPath();
    ctx.moveTo(x - step * 0.36, yy);
    ctx.lineTo(x + step * 0.36, yy);
    ctx.lineTo(x, yy + size * 1.6);
    ctx.closePath();
    ctx.save();
    ctx.clip();
    if (i % 2) lozenges(ctx, x - step * 0.4, yy, step * 0.8, size * 1.6, 3, '#2f6fc0', '#ffffff');
    else { ctx.fillStyle = '#ffffff'; ctx.fillRect(x - step, yy, step * 2, size * 2); }
    ctx.restore();
    ctx.lineWidth = Math.max(1, size / 10);
    ctx.strokeStyle = 'rgba(40,20,5,0.8)';
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- grid frame
export function drawGridFrame(ctx, x, y, w, h) {
  const b = Math.max(8, w * 0.035);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = b * 1.5; ctx.shadowOffsetY = b * 0.4;
  roundRect(ctx, x - b, y - b, w + b * 2, h + b * 2, b * 1.4);
  ctx.fillStyle = lin(ctx, 0, y - b, 0, y + h + b, [[0, '#b36a2e'], [0.5, '#7d3f16'], [1, '#5a2a0b']]);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = Math.max(2, b * 0.3); ctx.strokeStyle = OUT; ctx.stroke();
  // inner panel
  roundRect(ctx, x, y, w, h, b * 0.7);
  ctx.fillStyle = lin(ctx, 0, y, 0, y + h, [[0, 'rgba(40,18,4,0.88)'], [1, 'rgba(20,8,0,0.92)']]);
  ctx.fill();
  ctx.lineWidth = Math.max(2, b * 0.22); ctx.strokeStyle = '#e5b236'; ctx.stroke();
  // column guides
  ctx.strokeStyle = 'rgba(255,210,140,0.07)';
  ctx.lineWidth = Math.max(1, w / 300);
  for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x + (w * i) / 6, y + b * 0.4); ctx.lineTo(x + (w * i) / 6, y + h - b * 0.4); ctx.stroke(); }
  // brass corner brackets
  for (const [cx, cy] of [[x - b * 0.5, y - b * 0.5], [x + w + b * 0.5, y - b * 0.5], [x - b * 0.5, y + h + b * 0.5], [x + w + b * 0.5, y + h + b * 0.5]]) {
    ctx.beginPath(); ctx.arc(cx, cy, b * 0.75, 0, Math.PI * 2);
    ctx.fillStyle = rad(ctx, cx - b * 0.2, cy - b * 0.2, 1, b * 0.8, [[0, '#fff1b5'], [1, '#a77613']]);
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, b * 0.18); ctx.strokeStyle = OUT; ctx.stroke();
  }
}

// ---------------------------------------------------------------- logo
const logoCache = new Map();
export function drawLogo(ctx, cx, cy, width) {
  const key = Math.round(width * RES);
  let c = logoCache.get(key);
  if (!c) { c = renderLogo(width * RES); logoCache.set(key, c); }
  const w = c.width / RES, h = c.height / RES;
  ctx.drawImage(c, cx - w / 2, cy - h / 2, w, h);
}
const LOGO_FONT = '"Arial Black", "Arial Rounded MT Bold", "Helvetica Neue", Arial, sans-serif';
function renderLogo(width) {
  const W = Math.ceil(width), H = Math.ceil(width * 0.42);
  const c = makeCanvas(W, H), g = c.getContext('2d');
  const fs = width * 0.2;
  g.font = `900 ${fs}px ${LOGO_FONT}`;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  // fit the text into the width
  const tw = g.measureText('BEER TIME').width;
  const k = Math.min(1, (width * 0.9) / tw);
  const f = fs * k;
  g.font = `900 ${f}px ${LOGO_FONT}`;
  const base = H * 0.72, top = base - f * 0.74;
  g.lineJoin = 'round';
  // thick dark outline + drop shadow
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = f * 0.12; g.shadowOffsetY = f * 0.08;
  g.lineWidth = f * 0.2; g.strokeStyle = OUT; g.strokeText('BEER TIME', W / 2, base);
  g.restore();
  // beer fill (drawn on a layer so foam can be clipped to the letters)
  const L = makeCanvas(W, H), lg = L.getContext('2d');
  lg.font = g.font; lg.textAlign = 'center'; lg.textBaseline = 'alphabetic';
  lg.fillStyle = lin(lg, 0, top, 0, base, [[0, '#ffe066'], [0.5, '#ffb21e'], [1, '#d96d00']]);
  lg.fillText('BEER TIME', W / 2, base);
  lg.globalCompositeOperation = 'source-atop';
  // bubbles inside the letters
  const r = seeded(42);
  lg.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 40; i++) { lg.beginPath(); lg.arc(r() * W, top + f * 0.35 + r() * f * 0.4, f * (0.01 + r() * 0.02), 0, 7); lg.fill(); }
  // foam band with drips
  lg.fillStyle = PALETTE.foam;
  lg.beginPath();
  lg.moveTo(0, 0);
  lg.lineTo(W, 0);
  let x = W;
  lg.lineTo(W, top + f * 0.2);
  while (x > 0) {
    const dw = f * (0.12 + r() * 0.16);
    const drip = r() < 0.4 ? f * (0.12 + r() * 0.22) : f * (0.02 + r() * 0.05);
    lg.quadraticCurveTo(x - dw / 2, top + f * 0.2 + drip * 2, x - dw, top + f * 0.2);
    x -= dw;
  }
  lg.closePath();
  lg.fill();
  lg.fillStyle = 'rgba(255,255,255,0.9)';
  lg.fillRect(0, top + f * 0.05, W, f * 0.04);
  g.drawImage(L, 0, 0);
  // inner thin outline
  g.lineWidth = f * 0.035; g.strokeStyle = 'rgba(90,40,5,0.8)'; g.strokeText('BEER TIME', W / 2, base);
  // foam crest running along the top of each word
  const text = 'BEER TIME';
  const full = g.measureText(text).width;
  const x0 = W / 2 - full / 2;
  const blobs = [];
  let start = 0;
  for (const word of text.split(' ')) {
    const a = x0 + g.measureText(text.slice(0, start)).width;
    const b = x0 + g.measureText(text.slice(0, start + word.length)).width;
    const n = Math.max(3, Math.round((b - a) / (f * 0.2)));
    for (let j = 0; j < n; j++) {
      const bx = a + f * 0.1 + ((b - a - f * 0.2) * j) / (n - 1);
      blobs.push([bx, top - f * 0.02 + (r() - 0.5) * f * 0.04, f * (0.11 + r() * 0.04)]);
    }
    for (let j = 0; j < Math.round(n / 3); j++) blobs.push([a + f * 0.15 + r() * (b - a - f * 0.3), top - f * 0.11, f * (0.08 + r() * 0.04)]);
    start += word.length + 1;
  }
  foamBlob(g, blobs, PALETTE.foam, f * 0.045);
  // tagline ribbon
  const ry = base + f * 0.32, rw = W * 0.5, rh = f * 0.34;
  g.beginPath();
  g.moveTo(W / 2 - rw / 2, ry - rh / 2); g.lineTo(W / 2 + rw / 2, ry - rh / 2);
  g.lineTo(W / 2 + rw / 2 + rh * 0.4, ry); g.lineTo(W / 2 + rw / 2, ry + rh / 2);
  g.lineTo(W / 2 - rw / 2, ry + rh / 2); g.lineTo(W / 2 - rw / 2 - rh * 0.4, ry); g.closePath();
  g.fillStyle = lin(g, 0, ry - rh / 2, 0, ry + rh / 2, [[0, '#3f86da'], [1, '#1f4f99']]);
  g.fill();
  g.lineWidth = f * 0.04; g.strokeStyle = OUT; g.stroke();
  g.font = `900 ${rh * 0.62}px ${LOGO_FONT}`;
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.fillText('PROST!', W / 2, ry + rh * 0.04);
  return c;
}

// ---------------------------------------------------------------- UI kit
export function drawSpinButton(ctx, cx, cy, r, { pressed = false, disabled = false, t = 0 } = {}) {
  ctx.save();
  ctx.translate(cx, cy + (pressed ? r * 0.05 : 0));
  // beer coaster disc
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = r * 0.3; ctx.shadowOffsetY = pressed ? r * 0.03 : r * 0.1;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = rad(ctx, -r * 0.3, -r * 0.3, r * 0.1, r * 1.1, disabled ? [[0, '#bbb'], [1, '#666']] : [[0, '#fff1b5'], [0.55, '#f5b324'], [1, '#b06a06']]);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = r * 0.09; ctx.strokeStyle = OUT; ctx.stroke();
  // crenellated coaster edge
  ctx.strokeStyle = 'rgba(90,40,5,0.45)'; ctx.lineWidth = r * 0.04;
  ctx.setLineDash([r * 0.12, r * 0.08]);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // circular arrows
  ctx.rotate(t);
  ctx.lineWidth = r * 0.16; ctx.lineCap = 'round'; ctx.strokeStyle = disabled ? '#555' : '#5a1f08';
  for (const a0 of [0, Math.PI]) {
    ctx.beginPath(); ctx.arc(0, 0, r * 0.45, a0 + 0.35, a0 + Math.PI - 0.35); ctx.stroke();
    const a = a0 + Math.PI - 0.35, ex = Math.cos(a) * r * 0.45, ey = Math.sin(a) * r * 0.45;
    ctx.beginPath();
    ctx.moveTo(ex + Math.cos(a + 1.2) * r * 0.2, ey + Math.sin(a + 1.2) * r * 0.2);
    ctx.lineTo(ex, ey);
    ctx.lineTo(ex + Math.cos(a - 0.4 + Math.PI) * r * 0.22, ey + Math.sin(a - 0.4 + Math.PI) * r * 0.22);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawRoundButton(ctx, cx, cy, r, icon, { active = false } = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = active ? rad(ctx, -r * 0.3, -r * 0.3, 1, r, [[0, '#fff1b5'], [1, '#d18f12']]) : rad(ctx, -r * 0.3, -r * 0.3, 1, r, [[0, '#8a5530'], [1, '#3a1a07']]);
  ctx.fill();
  ctx.lineWidth = r * 0.12; ctx.strokeStyle = '#e5b236'; ctx.stroke();
  ctx.fillStyle = active ? '#5a1f08' : '#ffe9b0';
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = r * 0.16; ctx.lineCap = 'round';
  const s = r * 0.42;
  if (icon === 'plus' || icon === 'minus') {
    ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(s, 0);
    if (icon === 'plus') { ctx.moveTo(0, -s); ctx.lineTo(0, s); }
    ctx.stroke();
  } else if (icon === 'info') {
    ctx.font = `900 ${r * 1.1}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('i', 0, r * 0.06);
  } else if (icon === 'sound') {
    ctx.beginPath(); ctx.moveTo(-s, -s * 0.4); ctx.lineTo(-s * 0.4, -s * 0.4); ctx.lineTo(s * 0.2, -s); ctx.lineTo(s * 0.2, s); ctx.lineTo(-s * 0.4, s * 0.4); ctx.lineTo(-s, s * 0.4); ctx.closePath(); ctx.fill();
    ctx.lineWidth = r * 0.1;
    ctx.beginPath(); ctx.arc(s * 0.2, 0, s * 0.6, -0.8, 0.8); ctx.stroke();
  } else if (icon === 'menu') {
    for (const y of [-s * 0.7, 0, s * 0.7]) { ctx.beginPath(); ctx.moveTo(-s, y); ctx.lineTo(s, y); ctx.stroke(); }
  }
  ctx.restore();
}

// label / value panel (balance, bet, win)
export function drawPanel(ctx, x, y, w, h, label, value, { highlight = false } = {}) {
  roundRect(ctx, x, y, w, h, h * 0.3);
  ctx.fillStyle = lin(ctx, 0, y, 0, y + h, [[0, 'rgba(60,28,8,0.92)'], [1, 'rgba(25,10,2,0.95)']]);
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, h * 0.05); ctx.strokeStyle = highlight ? '#ffd34d' : '#b07a2a'; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e8c27a';
  ctx.font = `800 ${h * 0.24}px "Arial Black", Arial, sans-serif`;
  ctx.fillText(label, x + w / 2, y + h * 0.3);
  ctx.fillStyle = highlight ? '#ffe066' : '#ffffff';
  ctx.font = `900 ${h * 0.36}px "Arial Black", Arial, sans-serif`;
  ctx.fillText(value, x + w / 2, y + h * 0.68);
}

// ribbon button (Buy Feature, Double Draft)
export function drawRibbonButton(ctx, x, y, w, h, text, { color = 'red', sub = '', on = false } = {}) {
  const cols = color === 'blue' ? ['#4f97ea', '#1f4f99'] : color === 'green' ? ['#7fd34e', '#2f7a12'] : ['#ff6a4a', '#a8160f'];
  roundRect(ctx, x, y, w, h, h * 0.25);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = h * 0.2; ctx.shadowOffsetY = h * 0.08;
  ctx.fillStyle = lin(ctx, 0, y, 0, y + h, [[0, cols[0]], [1, cols[1]]]);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = Math.max(2, h * 0.07); ctx.strokeStyle = on ? '#ffe066' : OUT; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, x + h * 0.15, y + h * 0.1, w - h * 0.3, h * 0.25, h * 0.12); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${h * (sub ? 0.3 : 0.38)}px "Arial Black", Arial, sans-serif`;
  ctx.lineWidth = h * 0.08; ctx.strokeStyle = 'rgba(40,10,0,0.7)';
  ctx.strokeText(text, x + w / 2, y + h * (sub ? 0.38 : 0.52));
  ctx.fillStyle = '#ffffff'; ctx.fillText(text, x + w / 2, y + h * (sub ? 0.38 : 0.52));
  if (sub) {
    ctx.font = `800 ${h * 0.22}px Arial, sans-serif`;
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(sub, x + w / 2, y + h * 0.74);
  }
}

// free spin counter / golden cap counter badge
export function drawCounter(ctx, x, y, w, h, label, value, icon) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(20,8,0,0.85)'; ctx.fill();
  ctx.lineWidth = Math.max(1.5, h * 0.06); ctx.strokeStyle = '#e5b236'; ctx.stroke();
  if (icon) drawSymbol(ctx, icon, x + h * 0.55, y + h / 2, h * 0.9);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e8c27a'; ctx.font = `800 ${h * 0.3}px "Arial Black", Arial, sans-serif`;
  ctx.fillText(label, x + (icon ? h * 1.1 : h * 0.4), y + h * 0.5);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff'; ctx.font = `900 ${h * 0.42}px "Arial Black", Arial, sans-serif`;
  ctx.fillText(value, x + w - h * 0.4, y + h * 0.53);
}
