// The Road Back to the Cross — procedural canvas animation.
// renderFrame(t) draws the frame at global time t (seconds). Deterministic.
'use strict';
const W = 1920, H = 1080;
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const TM = window.TIMING;
const C = (s, l = 0) => TM[s].start + l;   // scene-local -> global time
const SE = s => TM[s].start + TM[s].dur;   // scene end

// ---------- palette ----------
const GOLD = '#d9b26a', GOLD_HI = '#f3d89a', GOLD_DK = '#8c6a33';
const INK = '#3a2614', PARCH = '#e8d9b5', CREAM = '#f1e6cc', MUTED = '#b8a585';
const RED = '#8e2a22';

// ---------- math ----------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eo = t => 1 - Math.pow(1 - t, 3);
const eob = t => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const prog = (t, a, d) => clamp((t - a) / d);
// alpha window: fades in over fi starting at a; fades out over fo ending at b
const win = (t, a, b, fi = .7, fo = .7) => Math.min(eo(prog(t, a, fi)), 1 - eio(prog(t, b - fo, fo)));
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- precomputed textures ----------
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const grains = [];
(function () {
  for (let k = 0; k < 6; k++) {
    const c = mk(960, 540), g = c.getContext('2d'), im = g.createImageData(960, 540), r = rng(100 + k);
    for (let i = 0; i < im.data.length; i += 4) { const v = r() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0); grains.push(c);
  }
})();
function makeParchment(w, h, seed) {
  const c = mk(w, h), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = PARCH; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { // blotches
    const x = r() * w, y = r() * h, rad = 20 + r() * 160;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() < .55;
    gr.addColorStop(0, dark ? `rgba(120,80,30,${.05 + r() * .07})` : `rgba(255,250,230,${.05 + r() * .08})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  g.strokeStyle = 'rgba(110,80,40,.06)'; g.lineWidth = 1;
  for (let i = 0; i < 500; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 90, y + (r() - .5) * 8); g.stroke(); }
  const im = g.getImageData(0, 0, w, h);
  for (let i = 0; i < im.data.length; i += 4) { const n = (r() - .5) * 22; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n * .8; }
  g.putImageData(im, 0, 0);
  // burnt edges
  const e = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.max(w, h) * .62);
  e.addColorStop(0, 'rgba(90,50,15,0)'); e.addColorStop(.8, 'rgba(90,50,15,.28)'); e.addColorStop(1, 'rgba(40,20,5,.85)');
  g.fillStyle = e; g.fillRect(0, 0, w, h);
  return c;
}
const PARCH_BIG = makeParchment(1640, 880, 7);
const PARCH_CARD = makeParchment(1100, 640, 21);
const PARCH_SM = makeParchment(420, 300, 33);
// irregular parchment outline
function parchPath(g, x, y, w, h, seed) {
  const r = rng(seed); g.beginPath();
  const n = 26, pts = [];
  for (let i = 0; i < n; i++) pts.push([x + w * i / n, y + (r() - .5) * 10]);
  for (let i = 0; i < n * h / w; i++) pts.push([x + w + (r() - .5) * 10, y + h * i / (n * h / w)]);
  for (let i = n; i > 0; i--) pts.push([x + w * i / n, y + h + (r() - .5) * 10]);
  for (let i = Math.ceil(n * h / w); i > 0; i--) pts.push([x + (r() - .5) * 10, y + h * i / (n * h / w)]);
  g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); g.closePath();
}
function drawParch(tex, cx, cy, w, h, alpha, seed = 3, rot = 0) {
  if (alpha <= 0) return;
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(cx, cy); ctx.rotate(rot);
  ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 18;
  parchPath(ctx, -w / 2, -h / 2, w, h, seed); ctx.fillStyle = '#c9b48a'; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip(); ctx.drawImage(tex, -w / 2, -h / 2, w, h);
  ctx.restore();
}

// ---------- background ----------
const DUST = (() => { const r = rng(9), a = []; for (let i = 0; i < 110; i++) a.push({ x: r() * W, y: r() * H, vx: (r() - .5) * 8, vy: -4 - r() * 10, s: .6 + r() * 2.2, ph: r() * 6.28, f: .3 + r() * .9 }); return a; })();
function background(t, warm = 1, center = [960, 520]) {
  const g = ctx.createRadialGradient(center[0], center[1], 50, center[0], center[1], 1250);
  g.addColorStop(0, `rgb(${Math.round(lerp(26, 52, warm))},${Math.round(lerp(22, 34, warm))},${Math.round(lerp(30, 22, warm))})`);
  g.addColorStop(.55, `rgb(${Math.round(lerp(13, 24, warm))},${Math.round(lerp(11, 15, warm))},${Math.round(lerp(18, 12, warm))})`);
  g.addColorStop(1, 'rgb(5,4,6)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function dust(t, a = 1) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const d of DUST) {
    const x = ((d.x + d.vx * t) % W + W) % W, y = ((d.y + d.vy * t) % H + H) % H;
    const al = a * (.10 + .22 * (.5 + .5 * Math.sin(t * d.f + d.ph)));
    ctx.fillStyle = `rgba(240,200,140,${al})`; ctx.beginPath(); ctx.arc(x, y, d.s, 0, 6.283); ctx.fill();
  }
  ctx.restore();
}
function finish(t, fade = 1) {
  // vignette
  const v = ctx.createRadialGradient(960, 540, 420, 960, 540, 1150);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.72)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  // grain
  ctx.save(); ctx.globalAlpha = .055; ctx.globalCompositeOperation = 'overlay';
  ctx.drawImage(grains[Math.floor(t * 24) % grains.length], 0, 0, W, H); ctx.restore();
  // flicker
  const fl = .018 * Math.sin(t * 13.1) * Math.sin(t * 7.3);
  if (fade < 1 || fl) { ctx.fillStyle = `rgba(0,0,0,${clamp(1 - fade + Math.max(0, fl))})`; ctx.fillRect(0, 0, W, H); }
}

// ---------- text ----------
function font(fam, size, w = 400, it = false) { return `${it ? 'italic ' : ''}${w} ${size}px ${fam}`; }
function text(str, x, y, o = {}) {
  const a = o.a === undefined ? 1 : o.a; if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  ctx.font = o.font || font('EBG', 40); ctx.fillStyle = o.color || CREAM;
  ctx.textAlign = o.align || 'center'; ctx.textBaseline = o.base || 'alphabetic';
  ctx.letterSpacing = (o.ls || 0) + 'px';
  if (o.glow) { ctx.shadowColor = o.glowColor || 'rgba(240,190,100,.8)'; ctx.shadowBlur = o.glow; }
  ctx.fillText(str, x, y); ctx.restore();
}
// words revealed one by one between t0 and t1, with wrapping. Returns layout.
const layoutCache = {};
function layoutWords(str, fnt, maxW, lh, ls = 0) {
  const key = str + '|' + fnt + '|' + maxW + '|' + lh;
  if (layoutCache[key]) return layoutCache[key];
  ctx.save(); ctx.font = fnt; ctx.letterSpacing = ls + 'px';
  const words = str.split(' '), sp = ctx.measureText(' ').width, lines = [[]]; let lw = 0;
  for (const w of words) {
    const ww = ctx.measureText(w).width;
    if (lw > 0 && lw + sp + ww > maxW) { lines.push([]); lw = 0; }
    lines[lines.length - 1].push({ w, ww, x: lw }); lw += (lw > 0 ? 0 : 0) + ww + sp;
  }
  const out = lines.map((l, i) => { const width = l.length ? l[l.length - 1].x + l[l.length - 1].ww : 0; return { words: l, width, y: i * lh }; });
  ctx.restore(); layoutCache[key] = out; return out;
}
function wordsReveal(str, x, y, o) {
  const fnt = o.font, lay = layoutWords(str, fnt, o.maxW || 1600, o.lh || 50, o.ls || 0);
  const total = lay.reduce((n, l) => n + l.words.length, 0);
  const t0 = o.t0, t1 = o.t1 === undefined ? o.t0 + total * .12 : o.t1, t = o.t;
  const A = o.a === undefined ? 1 : o.a; if (A <= 0) return lay;
  ctx.save(); ctx.font = fnt; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.letterSpacing = (o.ls || 0) + 'px';
  let k = 0;
  for (const l of lay) {
    const ox = o.align === 'left' ? x : x - l.width / 2;
    for (const w of l.words) {
      const wt = t0 + (t1 - t0) * k / Math.max(1, total); k++;
      const p = eo(prog(t, wt, .45)); if (p <= 0) continue;
      const hl = o.hl ? o.hl(w.w, k - 1) : null;
      ctx.globalAlpha = A * p; ctx.fillStyle = hl ? hl.color : (o.color || CREAM);
      if (hl && hl.glow) { ctx.shadowColor = hl.glowColor || 'rgba(255,200,90,.9)'; ctx.shadowBlur = hl.glow; } else ctx.shadowBlur = 0;
      ctx.fillText(w.w, ox + w.x, y + l.y + (1 - p) * 10);
    }
  }
  ctx.restore(); return lay;
}
function rule(x1, x2, y, p, a = 1, col = GOLD, lw = 2) {
  if (p <= 0 || a <= 0) return; const m = (x1 + x2) / 2, hw = (x2 - x1) / 2 * p;
  ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.moveTo(m - hw, y); ctx.lineTo(m + hw, y); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(m, y, 4 * p, 0, 6.283); ctx.fill();
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(m + s * hw, y - 4); ctx.lineTo(m + s * (hw + 8), y); ctx.lineTo(m + s * hw, y + 4); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

// ---------- icons ----------
function cross(x, y, h, a = 1, glow = 0, col = GOLD) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y);
  const w = h * .13, arm = h * .62, ay = -h * .72;
  if (glow) { ctx.shadowColor = 'rgba(255,205,120,.95)'; ctx.shadowBlur = glow; }
  const g = ctx.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, GOLD_HI); g.addColorStop(1, col);
  ctx.fillStyle = g;
  ctx.fillRect(-w / 2, -h, w, h);
  ctx.fillRect(-arm / 2, ay - w / 2, arm, w);
  ctx.restore();
}
function iconScroll(x, y, s, a) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = PARCH; ctx.strokeStyle = GOLD_DK; ctx.lineWidth = 2;
  ctx.fillRect(-26, -32, 52, 64); ctx.strokeRect(-26, -32, 52, 64);
  ctx.fillStyle = '#c6ab78'; for (const yy of [-36, 32]) { ctx.beginPath(); ctx.ellipse(0, yy, 32, 6, 0, 0, 6.283); ctx.fill(); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(58,38,20,.7)'; ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-18, -20 + i * 8); ctx.lineTo(18 - (i % 3) * 5, -20 + i * 8); ctx.stroke(); }
  ctx.restore();
}
function iconColumns(x, y, s, a, col = GOLD) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(-44, -40); ctx.lineTo(0, -62); ctx.lineTo(44, -40); ctx.closePath(); ctx.fill();
  ctx.fillRect(-44, -38, 88, 6);
  for (let i = 0; i < 4; i++) ctx.fillRect(-38 + i * 24, -30, 9, 56);
  ctx.fillRect(-48, 26, 96, 7); ctx.restore();
}
function iconGate(x, y, s, a, col = GOLD) { // Jerusalem: city wall w/ arch + domes
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = col;
  ctx.beginPath(); ctx.rect(-50, -24, 100, 58);
  for (let i = 0; i < 6; i++) ctx.rect(-50 + i * 18, -34, 10, 10);
  ctx.fill();
  ctx.beginPath(); ctx.arc(-14, -48, 16, Math.PI, 0); ctx.rect(-30, -48, 32, 24); ctx.fill();
  ctx.beginPath(); ctx.arc(24, -40, 10, Math.PI, 0); ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath(); ctx.moveTo(-12, 34); ctx.lineTo(-12, 6); ctx.arc(0, 6, 12, Math.PI, 0); ctx.lineTo(12, 34); ctx.fill();
  ctx.restore();
}
function iconBurst(x, y, s, a, t) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = GOLD_HI; ctx.lineWidth = 3; ctx.shadowColor = 'rgba(255,220,140,.9)'; ctx.shadowBlur = 18;
  for (let i = 0; i < 12; i++) { const an = i / 12 * 6.283 + t * .2, r1 = 14, r2 = i % 2 ? 34 : 46; ctx.beginPath(); ctx.moveTo(Math.cos(an) * r1, Math.sin(an) * r1); ctx.lineTo(Math.cos(an) * r2, Math.sin(an) * r2); ctx.stroke(); }
  ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, 6.283); ctx.fill(); ctx.restore();
}
function seal(x, y, r, a, label = 'CREED', rot = 0) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(rot);
  ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = r * .4; ctx.shadowOffsetY = r * .08;
  ctx.beginPath(); const rr = rng(5);
  for (let i = 0; i <= 40; i++) { const an = i / 40 * 6.283, q = r * (1 + (rr() - .5) * .12); ctx.lineTo(Math.cos(an) * q, Math.sin(an) * q); }
  const g = ctx.createRadialGradient(-r * .3, -r * .3, r * .1, 0, 0, r * 1.1); g.addColorStop(0, '#b8463a'); g.addColorStop(1, '#5e1712');
  ctx.fillStyle = g; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(40,5,5,.55)'; ctx.lineWidth = r * .05; ctx.beginPath(); ctx.arc(0, 0, r * .74, 0, 6.283); ctx.stroke();
  ctx.fillStyle = 'rgba(255,215,190,.85)'; ctx.font = font('Cinzel', r * .3, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.letterSpacing = (r * .02) + 'px'; ctx.fillText(label, 0, r * .02);
  cross(0, -r * .26, r * .22, .8, 0, '#f0c9b0'); ctx.restore();
}
function lamp(x, y, s, t, a = 1) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s);
  const fl = 1 + .08 * Math.sin(t * 11) + .05 * Math.sin(t * 17.3);
  const g = ctx.createRadialGradient(0, -40, 0, 0, -40, 520 * fl); g.addColorStop(0, 'rgba(255,190,110,.42)'); g.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(-560, -600, 1120, 1120); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#5a3a1e'; ctx.beginPath(); ctx.ellipse(0, 0, 70, 24, 0, 0, 6.283); ctx.fill();
  ctx.beginPath(); ctx.moveTo(50, -6); ctx.quadraticCurveTo(95, -14, 100, -22); ctx.lineTo(84, -4); ctx.fill();
  ctx.fillStyle = '#3d2712'; ctx.fillRect(-26, 18, 52, 14);
  ctx.fillStyle = '#ffd890'; ctx.shadowColor = '#ffb050'; ctx.shadowBlur = 30;
  ctx.beginPath(); ctx.moveTo(100, -22); ctx.quadraticCurveTo(84 + 6 * Math.sin(t * 9), -58 * fl, 98, -78 * fl); ctx.quadraticCurveTo(116, -50, 100, -22); ctx.fill();
  ctx.restore();
}

// ---------- the timeline ----------
const TL = { y: 640 };
function camera(t) {
  // keyframes [time, centerYear, pxPerYear, lineY]
  const K = [
    [C('s05_corinth', 0), 55, 150, 600],
    [C('s05_corinth', 2.4), 55, 150, 600],
    [C('s05_corinth', 7.5), 51, 150, 600],
    [C('s06_jerusalem', 0), 51, 150, 600],
    [C('s06_jerusalem', 2.2), 35, 150, 600],
    [C('s07_dates', 0), 35, 150, 600],
    [C('s07_dates', 2.5), 32.5, 260, 600],
    [C('s09_scholars', 0), 32.5, 260, 600],
    [C('s09_scholars', 2.5), 32, 270, 720],
    [C('s10_check', 0), 32, 270, 720],
    [C('s10_check', 2.6), 44, 75, 830],
    [C('s11_chain', 0), 44, 75, 830],
    [C('s11_chain', 1.6), 42.5, 58, 600],
    [C('s11_chain', 13.4), 42.5, 58, 600],
    [C('s11_chain', 16.5), 30.35, 330, 660],
  ];
  if (t <= K[0][0]) return { c: K[0][1], k: K[0][2], y: K[0][3] };
  for (let i = 0; i < K.length - 1; i++) {
    const a = K[i], b = K[i + 1];
    if (t >= a[0] && t <= b[0]) { const p = b[0] > a[0] ? eio((t - a[0]) / (b[0] - a[0])) : 1; return { c: lerp(a[1], b[1], p), k: Math.exp(lerp(Math.log(a[2]), Math.log(b[2]), p)), y: lerp(a[3], b[3], p) }; }
  }
  const z = K[K.length - 1]; return { c: z[1], k: z[2], y: z[3] };
}
const X = (cam, yr) => 960 + (yr - cam.c) * cam.k;
function drawTimeline(t, a) {
  if (a <= 0) return; const cam = camera(t); ctx.save(); ctx.globalAlpha = a;
  const y = cam.y;
  // line with glow
  const lg = ctx.createLinearGradient(0, 0, W, 0); lg.addColorStop(0, 'rgba(217,178,106,0)'); lg.addColorStop(.12, GOLD); lg.addColorStop(.88, GOLD); lg.addColorStop(1, 'rgba(217,178,106,0)');
  ctx.strokeStyle = lg; ctx.lineWidth = 3; ctx.shadowColor = 'rgba(240,190,100,.6)'; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); ctx.shadowBlur = 0;
  // ticks
  const y0 = Math.floor(cam.c - 980 / cam.k), y1 = Math.ceil(cam.c + 980 / cam.k);
  const step = cam.k > 120 ? 1 : (cam.k > 40 ? 1 : 5);
  for (let yr = y0; yr <= y1; yr++) {
    if (yr % step) continue; const x = X(cam, yr); const major = yr % 5 === 0;
    const fe = clamp(1 - Math.abs(x - 960) / 1000) ** .5;
    ctx.globalAlpha = a * fe * (major ? .95 : .5); ctx.strokeStyle = GOLD; ctx.lineWidth = major ? 2.5 : 1.5;
    ctx.beginPath(); ctx.moveTo(x, y - (major ? 16 : 8)); ctx.lineTo(x, y + (major ? 16 : 8)); ctx.stroke();
    if (major || cam.k > 200) { ctx.fillStyle = MUTED; ctx.font = font('Cinzel', major ? 26 : 19, 600); ctx.textAlign = 'center'; ctx.letterSpacing = '2px'; ctx.fillText('AD ' + yr, x, y + (major ? 52 : 44)); }
  }
  ctx.restore();
}
// marker: icon above the line, label below
function marker(t, yr, a, icon, title, sub, o = {}) {
  if (a <= 0) return; const cam = camera(t); const x = X(cam, yr), y = cam.y;
  if (x < -300 || x > W + 300) return;
  const p = eob(clamp(a)); const hi = o.hi || 0;
  ctx.save(); ctx.globalAlpha = clamp(a);
  // node
  ctx.fillStyle = hi ? GOLD_HI : GOLD; ctx.shadowColor = 'rgba(255,210,120,.9)'; ctx.shadowBlur = 10 + hi * 30;
  ctx.beginPath(); ctx.arc(x, y, 9 + hi * 4, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.globalAlpha = clamp(a) * .6;
  const up = o.up || 150;
  ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x, y - up + 70); ctx.stroke(); ctx.globalAlpha = clamp(a);
  ctx.restore();
  const s = (o.s || 1) * (.6 + .4 * p);
  icon(x, y - up, s, clamp(a));
  const ly = y + (o.labelY || 100);
  const zo = clamp((130 - cam.k) / 50), la = clamp(a) * (o.labA === undefined ? 1 : o.labA);
  if (title) text(title, x, ly, { font: font('Corm', o.ts || 32, 600), color: hi ? GOLD_HI : CREAM, a: la * (1 - zo), glow: hi ? 14 : 0 });
  if (sub) text(sub, x, ly + 38, { font: font('Cinzel', 20, 600), color: GOLD, a: la * .9 * (1 - zo), ls: 3 });
  if (o.short) text(o.short, x, y + 92 + (o.alt ? 44 : 0), { font: font('Corm', 28, 600), color: hi ? GOLD_HI : CREAM, a: la * zo, glow: hi ? 14 : 0 });
}

// ---------- scene layers ----------
function sceneOpen(t) {
  // 0 → title end. Hook visuals + title card.
  const s = 's01_hook';
  const A = win(t, 0, C('s02_letter', 0) - .2, 1.5, 1.2);
  if (A <= 0) return;
  const lt = t - C(s, 0);
  const hookA = A * (1 - eio(prog(lt, 14.6, 1.4)));
  const ly = 620;
  // the thread drawing right -> left
  const tp = eio(prog(t, .6, 2.6));
  ctx.save(); ctx.globalAlpha = hookA;
  const xr = 1460, xl = 420;
  const lg = ctx.createLinearGradient(xl - 200, 0, xr, 0); lg.addColorStop(0, 'rgba(217,178,106,0)'); lg.addColorStop(.25, 'rgba(217,178,106,.8)'); lg.addColorStop(1, GOLD);
  ctx.strokeStyle = lg; ctx.lineWidth = 2.5; ctx.shadowColor = 'rgba(240,190,100,.7)'; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.moveTo(xr, ly); ctx.lineTo(lerp(xr, xl - 200, tp), ly); ctx.stroke(); ctx.restore();
  // fragment
  const fa = hookA * eo(prog(lt, .2, 1.2));
  const fs = lerp(.9, 1, eo(prog(lt, .2, 3)));
  drawParch(PARCH_SM, xr + 60, ly - 140, 300 * fs, 210 * fs, fa, 11, -.03);
  if (fa > 0) {
    ctx.save(); ctx.globalAlpha = fa; ctx.translate(xr + 60, ly - 140); ctx.rotate(-.03); ctx.strokeStyle = 'rgba(58,38,20,.65)'; ctx.lineWidth = 3; const r = rng(4);
    for (let i = 0; i < 7; i++) { const w = 200 - r() * 60; ctx.beginPath(); ctx.moveTo(-110, -70 + i * 22); for (let k = 0; k < w; k += 6) ctx.lineTo(-110 + k, -70 + i * 22 + Math.sin(k * .7 + i) * 2.2); ctx.stroke(); }
    ctx.restore();
  }
  text('c. AD 55', xr + 60, ly + 60, { font: font('Cinzel', 30, 600), color: GOLD, a: hookA * eo(prog(lt, 3.2, .8)), ls: 4 });
  text('A letter of Paul', xr + 60, ly + 98, { font: font('Corm', 28, 500, true), color: MUTED, a: hookA * eo(prog(lt, 3.6, .8)) });
  // cross far left
  const ca = hookA * eo(prog(lt, 4.4, 1.5));
  const glow = 20 + 60 * eo(prog(lt, 9.4, 1.4));
  cross(xl, ly - 20, 190, ca * (.55 + .45 * eo(prog(lt, 9.4, 1.4))), glow);
  text('c. AD 30', xl, ly + 60, { font: font('Cinzel', 30, 600), color: GOLD, a: ca, ls: 4 });
  text('The cross', xl, ly + 98, { font: font('Corm', 28, 500, true), color: MUTED, a: ca });
  // ~25 years
  text('≈ 25 years', (xl + xr) / 2, ly - 30, { font: font('Cinzel', 34, 600), color: CREAM, a: hookA * win(lt, 4.6, 9.2, .8, .8), ls: 6 });
  // walking dots along thread
  if (lt > 6.3) {
    for (let i = 0; i < 12; i++) {
      const st = 6.4 + i * .28, p = eo(prog(lt, st, .5));
      if (p <= 0) continue; const x = lerp(xr - 60, xl + 80, i / 11);
      ctx.save(); ctx.globalAlpha = hookA * p * (.5 + .5 * (i / 11)); ctx.fillStyle = GOLD_HI; ctx.shadowColor = '#ffcf80'; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(x, ly + (i % 2 ? -10 : 10), 5, 0, 6.283); ctx.fill(); ctx.restore();
    }
  }
  // Habermas name card
  const na = hookA * win(lt, 11.1, 14.6, .6, .6);
  if (na > 0) {
    rule(760, 1160, 880, eo(prog(lt, 11.1, .8)), na);
    text('GARY HABERMAS', 960, 860, { font: font('Cinzel', 44, 700), color: GOLD_HI, a: na, ls: 8, glow: 12 });
    text('Historian & philosopher of religion', 960, 925, { font: font('Corm', 32, 500, true), color: CREAM, a: na });
  }
  // title card
  const ta = A * win(t, SE(s) + .5, C('s02_letter', 0) + .3, 1.2, 1.0);
  if (ta > 0) {
    const tt = t - SE(s) - .5;
    cross(960, 395, 120, ta * eo(prog(tt, 0, 1.2)), 40);
    text('THE ROAD BACK', 960, 520, { font: font('Cinzel', 40, 600), color: GOLD, a: ta * eo(prog(tt, .3, 1)), ls: lerp(30, 18, eo(prog(tt, .3, 2.5))) });
    text('TO THE CROSS', 960, 620, { font: font('Cinzel', 96, 700), color: CREAM, a: ta * eo(prog(tt, .6, 1.2)), ls: lerp(24, 10, eo(prog(tt, .6, 3))), glow: 24, glowColor: 'rgba(240,190,100,.35)' });
    rule(660, 1260, 668, eo(prog(tt, 1.2, 1.2)), ta);
    text('How one paragraph in 1 Corinthians reaches back to the first days of the church', 960, 728, { font: font('Corm', 34, 500, true), color: MUTED, a: ta * eo(prog(tt, 1.6, 1.2)) });
  }
}

const GREEK = ['Παρέδωκα γὰρ ὑμῖν ἐν πρώτοις, ὃ καὶ παρέλαβον,', 'ὅτι Χριστὸς ἀπέθανεν ὑπὲρ τῶν ἁμαρτιῶν ἡμῶν', 'κατὰ τὰς γραφάς, καὶ ὅτι ἐτάφη, καὶ ὅτι ἐγήγερται', 'τῇ ἡμέρᾳ τῇ τρίτῃ κατὰ τὰς γραφάς,', 'καὶ ὅτι ὤφθη Κηφᾷ, εἶτα τοῖς δώδεκα·'];
function sceneLetter(t) {
  const s = 's02_letter'; const A = win(t, C(s, -.4), C('s03_creed', .6), 1.2, 1.2); if (A <= 0) return;
  const lt = t - C(s, 0);
  // stars
  ctx.save(); const r = rng(77);
  for (let i = 0; i < 140; i++) { const x = r() * W, y = r() * 560, tw = .4 + .6 * Math.abs(Math.sin(t * (.5 + r()) + i)); ctx.globalAlpha = A * tw * .55 * r(); ctx.fillStyle = '#f5ead0'; ctx.fillRect(x, y, 2, 2); }
  ctx.restore();
  // Corinth skyline (columns silhouette)
  ctx.save(); ctx.globalAlpha = A; ctx.fillStyle = '#120d0a';
  ctx.beginPath(); ctx.moveTo(0, 860); ctx.bezierCurveTo(400, 820, 700, 880, 1100, 840); ctx.bezierCurveTo(1400, 810, 1700, 860, 1920, 830); ctx.lineTo(1920, 1080); ctx.lineTo(0, 1080); ctx.fill();
  // Acrocorinth hill
  ctx.beginPath(); ctx.moveTo(1150, 850); ctx.bezierCurveTo(1350, 640, 1560, 600, 1920, 700); ctx.lineTo(1920, 900); ctx.fill();
  for (let i = 0; i < 7; i++) { const x = 220 + i * 58, h = i === 6 ? 120 : 230; ctx.fillRect(x, 850 - h, 30, h); ctx.fillRect(x - 6, 850 - h - 12, 42, 12); }
  ctx.fillRect(210, 610, 330, 18);
  ctx.restore();
  lamp(470, 980, 1, t, A);
  // headline date
  const da = A * eo(prog(lt, .1, 1));
  text('AD 55', 170, 200, { font: font('Cinzel', 92, 700), color: GOLD_HI, a: da, align: 'left', ls: 6, glow: 20 });
  text('CORINTH · GREECE', 176, 252, { font: font('Cinzel', 28, 600), color: CREAM, a: A * eo(prog(lt, 2.6, 1)), align: 'left', ls: 8 });
  // the letter being written
  const pa = A * eo(prog(lt, .8, 1.4));
  const zoom = 1 + .06 * eo(prog(lt, 13.2, 4));
  ctx.save(); ctx.translate(1240, 520); ctx.scale(zoom, zoom); ctx.translate(-1240, -520);
  drawParch(PARCH_CARD, 1240, 520, 980, 560, pa, 2, .015);
  if (pa > 0) {
    ctx.save(); ctx.translate(1240, 520); ctx.rotate(.015);
    for (let i = 0; i < GREEK.length; i++) {
      const lp = prog(lt, 1.4 + i * 2.2, 2.2); if (lp <= 0) continue;
      ctx.save(); ctx.beginPath(); ctx.rect(-440, -200 + i * 84 - 50, 880 * lp + 10, 80); ctx.clip();
      ctx.font = font('EBG', 40, 400, true); ctx.fillStyle = 'rgba(52,32,16,.88)'; ctx.textAlign = 'left'; ctx.globalAlpha = pa;
      ctx.fillText(GREEK[i], -420, -170 + i * 84); ctx.restore();
      if (lp < 1) { // quill tip glow
        ctx.save(); ctx.globalAlpha = pa; ctx.fillStyle = 'rgba(255,220,150,.9)'; ctx.shadowColor = '#ffcf80'; ctx.shadowBlur = 16; ctx.beginPath(); ctx.arc(-430 + 880 * lp, -182 + i * 84, 4, 0, 6.283); ctx.fill(); ctx.restore();
      }
    }
    ctx.restore();
  }
  ctx.restore();
  // undisputed badge
  const ba = A * win(lt, 6.4, 13.0, .8, .6);
  if (ba > 0) {
    ctx.save(); ctx.globalAlpha = ba; ctx.fillStyle = 'rgba(10,7,5,.78)'; ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
    const bx = 1240, by = 880; ctx.beginPath(); ctx.roundRect(bx - 430, by - 62, 860, 124, 14); ctx.fill(); ctx.stroke(); ctx.restore();
    text('ONE OF PAUL’S UNDISPUTED LETTERS', 1240, 862, { font: font('Cinzel', 30, 700), color: GOLD_HI, a: ba, ls: 4 });
    const pill = (x, label, d) => { const q = ba * eo(prog(lt, d, .6)); text('✓  ' + label, x, 910, { font: font('Corm', 32, 600), color: CREAM, a: q }); };
    pill(1080, 'skeptical scholars', 8.6); pill(1400, 'believing scholars', 9.4);
  }
  const ca = A * eo(prog(lt, 13.2, 1));
  text('1 CORINTHIANS 15', 1240, 870, { font: font('Cinzel', 46, 700), color: GOLD_HI, a: ca, ls: 10, glow: 16 });
}

// creed lines (1 Cor 15:3-7, ESV, v6-7 abridged)
const CREED = [
  { s: 'For I delivered to you as of first importance what I also received:', t0: 0.1, t1: 4.6, intro: true },
  { s: 'that Christ died for our sins in accordance with the Scriptures,', t0: 5.6, t1: 9.2 },
  { s: 'that he was buried,', t0: 10.0, t1: 10.8 },
  { s: 'that he was raised on the third day in accordance with the Scriptures,', t0: 11.55, t1: 15.0 },
  { s: 'and that he appeared to Cephas, then to the Twelve.', t0: 15.7, t1: 18.2 },
  { s: '…then to more than five hundred at once… then to James… then to all the apostles.', t0: 19.6, t1: 24.6, tail: true },
];
function creedHL(t) { // highlight function used during clue scene
  const c = 's04_clues', lt = t - C(c, 0);
  return (w, li) => {
    const lw = w.replace(/[,.:…]/g, '');
    const on = (a, b) => win(lt, a, b, .4, .5);
    let g = 0;
    if ((lw === 'delivered' || lw === 'received') && li === 0) g = Math.max(g, on(4.8, 18.6));
    if (lw === 'that' && li > 0 && li < 5) g = Math.max(g, on(22.6 + (li - 1) * .45, 27.0));
    if (li === 4 && lw === 'Cephas') g = Math.max(g, on(32.4, 39.2));
    if (g > 0) return { color: `rgb(${Math.round(lerp(58, 150, g))},${Math.round(lerp(38, 70, g))},${Math.round(lerp(20, 10, g))})`, glow: 0 };
    return null;
  };
}
// phrase underlines for clue III
const UNPAULINE = [[1, 'for our sins'], [3, 'on the third day'], [4, 'he appeared'], [4, 'the Twelve']];
function sceneCreed(t) {
  const s3 = 's03_creed', s4 = 's04_clues';
  const A = win(t, C(s3, -.6), C('s05_corinth', .4), 1.2, 1.4); if (A <= 0) return;
  const lt = t - C(s3, 0), l4 = t - C(s4, 0);
  // parchment transform: centered big → shrinks left in clue scene → seal → shrink to timeline
  const sh = eio(prog(l4, .2, 2.4));
  const out = eio(prog(t, C('s05_corinth', -1.0), 1.6));
  let cx = lerp(960, 530, sh), cy = lerp(540, 560, sh), sc = lerp(1, .58, sh);
  cx = lerp(cx, 960, out); cy = lerp(cy, 470, out); sc = lerp(sc, .12, out);
  const pw = 1560, ph = 820;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
  // camera drift
  ctx.translate(Math.sin(t * .2) * 6, Math.cos(t * .17) * 4);
  drawParch(PARCH_BIG, 0, 0, pw, ph, A * eo(prog(lt, -.6, 1.2)), 9);
  text('1 CORINTHIANS 15:3–7', 0, -ph / 2 + 92, { font: font('Cinzel', 30, 700), color: '#6b4a22', a: A * eo(prog(lt, .2, 1)), ls: 8 });
  rule(-180, 180, -ph / 2 + 118, eo(prog(lt, .4, 1)), A * .8, '#8a6a3a', 1.5);
  const hl = creedHL(t);
  const rows = [-ph / 2 + 200, -ph / 2 + 300, -ph / 2 + 380, -ph / 2 + 460, -ph / 2 + 540, -ph / 2 + 650];
  // fit fonts
  for (let i = 0; i < CREED.length; i++) {
    const L = CREED[i];
    const f = L.intro ? font('EBG', 40, 400) : L.tail ? font('EBG', 36, 400, true) : font('EBG', 44, 400, true);
    const lay = layoutWords(L.s, f, 1400, 50);
    const lay2 = wordsReveal(L.s, 0, rows[i], { font: f, t0: C(s3, L.t0), t1: C(s3, L.t1), t, color: L.tail ? 'rgba(70,46,24,.8)' : INK, a: A, maxW: 1400, lh: 50, hl: (w, k) => hl(w, i) });
    // un-Pauline underlines
    for (const [ri, ph2] of UNPAULINE) {
      if (ri !== i) continue; const k = UNPAULINE.findIndex(u => u[0] === ri && u[1] === ph2);
      const ua = A * win(l4, 27.7 + k * .55, 32.2, .5, .5); if (ua <= 0) continue;
      ctx.save(); ctx.font = f; const full = L.s, idx = full.indexOf(ph2);
      const x0 = -lay2[0].width / 2 + ctx.measureText(full.slice(0, idx)).width, wd = ctx.measureText(ph2).width;
      const p = eo(prog(l4, 27.7 + k * .55, .6));
      ctx.globalAlpha = ua * .35; ctx.fillStyle = '#d99a3a'; ctx.fillRect(x0 - 6, rows[i] - 38, (wd + 12) * p, 50);
      ctx.globalAlpha = ua; ctx.strokeStyle = '#9a4a14'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, rows[i] + 10); ctx.lineTo(x0 + wd * p, rows[i] + 10); ctx.stroke();
      ctx.restore();
    }
  }
  // magnifier sweep while "look closely"
  const ma = A * win(l4, .4, 3.2, .5, .6);
  if (ma > 0) {
    const mx = lerp(-500, 400, eio(prog(l4, .4, 2.8))), my = -100 + Math.sin(l4 * 2) * 60;
    ctx.save(); ctx.globalAlpha = ma; ctx.strokeStyle = GOLD_DK; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(mx, my, 110, 0, 6.283); ctx.stroke();
    ctx.lineWidth = 22; ctx.beginPath(); ctx.moveTo(mx + 80, my + 80); ctx.lineTo(mx + 190, my + 190); ctx.stroke();
    const g = ctx.createRadialGradient(mx - 30, my - 30, 10, mx, my, 110); g.addColorStop(0, 'rgba(255,250,230,.35)'); g.addColorStop(1, 'rgba(255,250,230,.05)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, my, 104, 0, 6.283); ctx.fill(); ctx.restore();
  }
  // wax seal
  const st = C(s4, 41.45);
  if (t > st - .25) {
    const p = prog(t, st - .25, .25); const sc2 = lerp(2.4, 1, eio(p));
    seal(470, 250, 120 * sc2, A * p, 'CREED', -.18);
  }
  ctx.restore();
  // seal impact flash + shake handled by global
}
// clue cards (right side)
const CLUES = [
  { n: 'I', title: 'DELIVERED · RECEIVED', greek: 'παρέδωκα · παρέλαβον', lines: ['Technical terms for handing on', 'sacred tradition, word for word'], a: 3.1, kind: 'relay' },
  { n: 'II', title: 'A MEMORABLE SHAPE', greek: '', lines: ['Short, balanced lines —', 'that… that… that… that…'], a: 19.2, kind: 'shape' },
  { n: 'III', title: 'RARE WORDS FOR PAUL', greek: '', lines: ['Phrases Paul rarely', 'uses anywhere else'], a: 27.5, kind: 'words' },
  { n: 'IV', title: 'CEPHAS', greek: 'Aramaic  Kêpha  ·  “rock”', lines: ['Peter’s Aramaic name — pointing', 'back to the Jerusalem church'], a: 32.4, kind: 'cephas' },
];
function sceneClues(t) {
  const s = 's04_clues'; const lt = t - C(s, 0);
  const A = win(t, C(s, 1.2), C(s, 39.6), .9, .7); if (A > 0) {
    text('FINGERPRINTS OF A CREED', 1440, 170, { font: font('Cinzel', 40, 700), color: GOLD_HI, a: A * eo(prog(lt, 1.2, 1)), ls: 6, glow: 14 });
    rule(1180, 1700, 200, eo(prog(lt, 1.5, 1)), A);
    const gx = [1228, 1668], gy = [400, 735];
    for (let i = 0; i < 4; i++) {
      const c = CLUES[i]; const ca = A * eo(prog(lt, c.a, .8)); if (ca <= 0) continue;
      const next = i < 3 ? CLUES[i + 1].a : 39.4;
      const active = win(lt, c.a, next + .2, .5, .5);
      const x = gx[i % 2], y = gy[Math.floor(i / 2)], w = 410, h = 300;
      const rise = (1 - eo(prog(lt, c.a, .8))) * 30;
      ctx.save(); ctx.globalAlpha = ca; ctx.translate(0, rise);
      ctx.fillStyle = `rgba(14,10,8,${.72 + .15 * active})`; ctx.strokeStyle = active > .05 ? `rgba(243,216,154,${.4 + .6 * active})` : 'rgba(217,178,106,.35)'; ctx.lineWidth = 1.5 + active * 1.5;
      if (active > .05) { ctx.shadowColor = 'rgba(240,190,100,.5)'; ctx.shadowBlur = 30 * active; }
      ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 16); ctx.fill(); ctx.stroke(); ctx.restore();
      const dim = .55 + .45 * active;
      text(c.n, x - w / 2 + 34, y - h / 2 + 56, { font: font('Cinzel', 40, 700), color: GOLD, a: ca * dim, align: 'left' });
      text(c.title, x - w / 2 + 92, y - h / 2 + 50, { font: font('Cinzel', 22, 700), color: CREAM, a: ca * dim, align: 'left', ls: 2 });
      if (c.greek) text(c.greek, x, y - 26, { font: font('EBG', c.kind === 'cephas' ? 30 : 36, 400, true), color: GOLD_HI, a: ca * dim });
      c.lines.forEach((l, k) => text(l, x, y + 70 + k * 36 + (c.greek ? 0 : -20), { font: font('Corm', 29, 500, k === 1 && c.kind === 'shape'), color: CREAM, a: ca * dim }));
      // mini illustrations
      ctx.save(); ctx.globalAlpha = ca * dim;
      if (c.kind === 'relay') { // orb passing between two nodes
        const ph = (lt * .8) % 1, ox = lerp(x - 120, x + 120, eio(ph));
        ctx.strokeStyle = 'rgba(217,178,106,.5)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.moveTo(x - 120, y + 22); ctx.lineTo(x + 120, y + 22); ctx.stroke(); ctx.setLineDash([]);
        for (const xx of [x - 120, x + 120]) { ctx.strokeStyle = GOLD; ctx.beginPath(); ctx.arc(xx, y + 22, 12, 0, 6.283); ctx.stroke(); }
        ctx.fillStyle = GOLD_HI; ctx.shadowColor = '#ffd080'; ctx.shadowBlur = 16; ctx.beginPath(); ctx.arc(ox, y + 22 - Math.sin(ph * Math.PI) * 18, 7, 0, 6.283); ctx.fill();
      } else if (c.kind === 'shape') {
        for (let k = 0; k < 4; k++) { const on = eo(prog(lt, 22.6 + k * .45, .4)); ctx.fillStyle = `rgba(243,216,154,${.25 + .6 * on})`; ctx.fillRect(x - 130, y - 52 + k * 20, 40, 9); ctx.fillStyle = 'rgba(217,178,106,.25)'; ctx.fillRect(x - 80, y - 52 + k * 20, [180, 70, 210, 150][k], 9); }
      } else if (c.kind === 'words') {
        ['for our sins', 'on the third day', 'he appeared', 'the Twelve'].forEach((wd, k) => { const q = eo(prog(lt, 27.7 + k * .55, .5)); text(wd, x + (k % 2 ? 100 : -100), y - 46 + Math.floor(k / 2) * 40, { font: font('EBG', 27, 400, true), color: GOLD_HI, a: ca * dim * q }); });
      }
      ctx.restore();
    }
    // quoting not composing
    const qa = A * win(lt, 14.0, 18.8, .5, .5);
    text('Paul is quoting — not composing.', 1440, 950, { font: font('Corm', 38, 600, true), color: GOLD_HI, a: qa, glow: 12 });
  }
  // "This isn't Paul's composition. It's a creed."
  const fa = win(t, C(s, 39.3), C('s05_corinth', -.6), .4, .8);
  text('Not Paul’s composition.', 1440, 470, { font: font('Corm', 54, 600, true), color: CREAM, a: fa });
  text('A CREED.', 1440, 600, { font: font('Cinzel', 110, 700), color: GOLD_HI, a: fa * eo(prog(t, C(s, 41.45), .3)), ls: 12, glow: 30 });
}

function sceneTimeline(t) {
  const a0 = C('s05_corinth', -.4), a1 = C('s12_close', .5);
  const A = win(t, a0, a1, 1.4, 2.0); if (A <= 0) return;
  // dim during card overlays
  const s6 = t - C('s06_jerusalem', 0), s10 = t - C('s10_check', 0);
  const dim = 1 - .62 * win(s6, 2.1, 28.4, .8, .8) - .55 * win(s10, 2.8, 25.6, .8, .8);
  const TA = A * dim;
  const cam = camera(t);
  const s5 = t - C('s05_corinth', 0), s7 = t - C('s07_dates', 0), s8 = t - C('s08_older', 0), s9 = t - C('s09_scholars', 0), s11 = t - C('s11_chain', 0);
  const fin = 1 - eio(prog(s11, 19.2, 1.4));
  drawTimeline(t, TA * (.35 + .65 * fin));
  const chain = s11; // chain highlight timing
  const hiAt = (st) => win(chain, st, 13.3, .5, 1.0);
  // AD 55 letter
  marker(t, 55, TA * eo(prog(s5, .3, 1)) * fin, (x, y, s, a) => iconScroll(x, y, s * 1.2, a), '1 Corinthians written', 'C. AD 55', { hi: hiAt(1.9), short: 'Letter', labA: fin });
  // AD 51 Corinth
  marker(t, 51, TA * eo(prog(s5, 6.2, 1)) * fin, (x, y, s, a) => iconColumns(x, y, s, a), 'Paul founds the church in Corinth', 'C. AD 51', { hi: hiAt(4.0), short: 'Church', labA: fin });
  // "older" arrow in s05
  const oa = A * win(s5, 9.8, 12.9, .6, .4);
  if (oa > 0) {
    const x = X(cam, 51), y = cam.y - 250;
    seal(x + 10, y - 40, 46, oa, 'CREED');
    ctx.save(); ctx.globalAlpha = oa; ctx.strokeStyle = GOLD_HI; ctx.lineWidth = 3; const p = eo(prog(s5, 10.1, 1.4));
    ctx.beginPath(); ctx.moveTo(x - 60, y - 40); ctx.lineTo(x - 60 - 380 * p, y - 40); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 60 - 380 * p - 16, y - 40); ctx.lineTo(x - 60 - 380 * p + 4, y - 52); ctx.lineTo(x - 60 - 380 * p + 4, y - 28); ctx.closePath(); ctx.fillStyle = GOLD_HI; ctx.fill(); ctx.restore();
    text('already older', x - 250, y - 66, { font: font('Corm', 34, 500, true), color: CREAM, a: oa * p });
  }
  // AD 35 Jerusalem
  const ja = eo(prog(s6, 1.2, 1));
  marker(t, 35, TA * ja * fin, (x, y, s, a) => iconGate(x, y, s, a), 'Paul visits Peter & James', 'JERUSALEM · C. AD 35', { hi: Math.max(win(s6, 32, 34.5, .4, .8), hiAt(6.4)), short: 'Jerusalem', labA: fin });
  // AD 30 cross
  const xa = eo(prog(s7, 1.7, 1.2));
  const crossGlow = win(s11, 18.7, 40, .5, .1);
  marker(t, 30, A * ja * 0 + TA * xa, (x, y, s, a) => cross(x, y + 60, 120 * s, a, 24 + 80 * crossGlow), 'The crucifixion', 'C. AD 30', { hi: crossGlow, up: 170, short: 'Cross' });
  // conversion band 31-33
  const cva = TA * eo(prog(s7, 5.2, 1)) * fin;
  if (cva > 0) {
    const x1 = X(cam, 31), x2 = X(cam, 33), y = cam.y;
    ctx.save(); ctx.globalAlpha = cva * .35; ctx.fillStyle = GOLD; ctx.fillRect(x1, y - 7, x2 - x1, 14); ctx.restore();
    iconBurst((x1 + x2) / 2, y - 130, .8 * (cam.k / 260) ** .3, cva, t);
    const zo = clamp((130 - cam.k) / 50);
    text('Paul’s conversion', (x1 + x2) / 2, y + 100, { font: font('Corm', 32, 600), color: CREAM, a: cva * (1 - zo) });
    text('C. AD 31–33', (x1 + x2) / 2, y + 138, { font: font('Cinzel', 20, 600), color: GOLD, a: cva * .9 * (1 - zo), ls: 3 });
    text('Conversion', (x1 + x2) / 2, y + 136, { font: font('Corm', 28, 600), color: CREAM, a: cva * zo });
  }
  // +3 years arc
  const aa = TA * win(s7, 8.4, 20.5, .6, 1);
  if (aa > 0) {
    const x1 = X(cam, 32), x2 = X(cam, 35), y = cam.y - 40, p = eio(prog(s7, 8.4, 1.6));
    ctx.save(); ctx.globalAlpha = aa; ctx.strokeStyle = GOLD_HI; ctx.lineWidth = 3; ctx.shadowColor = 'rgba(255,210,120,.8)'; ctx.shadowBlur = 10;
    ctx.beginPath(); const steps = 40;
    for (let i = 0; i <= steps * p; i++) { const q = i / steps, x = lerp(x1, x2, q), yy = y - Math.sin(q * Math.PI) * 150; i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); } ctx.stroke(); ctx.restore();
    text('+ 3 years', (x1 + x2) / 2, y - 222, { font: font('Cinzel', 34, 700), color: GOLD_HI, a: aa * eo(prog(s7, 9.2, .8)), ls: 4 });
    text('Galatians 1:18', (x1 + x2) / 2, y - 186, { font: font('Corm', 26, 500, true), color: MUTED, a: aa * eo(prog(s7, 9.6, .8)) });
  }
  // creed seal: lands at 35 in s07, slides back in s08
  const sa = TA * eo(prog(s7, 13.3, .8)) * (1 - eio(prog(s9, 0, 1.0)));
  if (sa > 0) {
    const slide = eio(prog(s8, 5.7, 2.2));
    const yr = lerp(35, 32.2, slide);
    const x = X(cam, yr), y = cam.y - 330 + Math.sin(t * 1.4) * 6;
    // trail
    if (slide > 0) { const xg = X(cam, 35); const g = ctx.createLinearGradient(x, 0, xg, 0); g.addColorStop(0, 'rgba(184,70,58,.55)'); g.addColorStop(1, 'rgba(184,70,58,0)'); ctx.save(); ctx.globalAlpha = sa; ctx.fillStyle = g; ctx.fillRect(x, y - 6, xg - x, 12); ctx.restore(); }
    seal(x, y, 52, sa, 'CREED', Math.sin(t * .8) * .06);
    text('Paul receives the creed', X(cam, 35), cam.y - 410, { font: font('Corm', 32, 600, true), color: CREAM, a: sa * win(s7, 13.6, C('s08_older', 5.6) - C('s07_dates', 0), .6, .5) });
    text('They already had it.', x, y - 82, { font: font('Corm', 36, 600, true), color: GOLD_HI, a: sa * win(s8, 5.8, 11.6, .5, .6), glow: 10 });
  }
  // formulated band 30.x–35 (s08)
  const fa = TA * win(s8, 7.2, C('s09_scholars', 1.0) - C('s08_older', 0), .8, .8);
  if (fa > 0) {
    const left = lerp(32.2, 30.6, eio(prog(s8, 12.0, 2.5)));
    const x1 = X(cam, left), x2 = X(cam, 35), y = cam.y - 230;
    ctx.save(); ctx.globalAlpha = fa; const g = ctx.createLinearGradient(x1, 0, x2, 0); g.addColorStop(0, 'rgba(243,216,154,.75)'); g.addColorStop(1, 'rgba(243,216,154,.15)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x1, y - 22, x2 - x1, 44, 22); ctx.fill(); ctx.restore();
    text('formulated · shaped · taught', (x1 + x2) / 2, y + 10, { font: font('Corm', 30, 600, true), color: '#2a1a0c', a: fa });
    const pa = fa * eo(prog(s8, 12.2, .6));
    if (pa > 0) { for (let i = 0; i < 3; i++) { const xx = x1 - 30 - i * 26 - ((t * 40) % 26); text('‹', xx, y + 14, { font: font('Cinzel', 46, 700), color: GOLD_HI, a: pa * (1 - i / 3) }); } }
  }
  // scholars bars (s09)
  const b1 = TA * win(s9, 4.0, C('s10_check', 1.6) - C('s09_scholars', 0), .8, .8);
  if (b1 > 0) {
    const y = cam.y + 190, p = eio(prog(s9, 4.2, 2.0));
    const x0 = X(cam, 30), x3 = X(cam, 30 + 3 * p), x2 = X(cam, 30 + 2 * p);
    ctx.save(); ctx.globalAlpha = b1; ctx.fillStyle = 'rgba(217,178,106,.25)'; ctx.fillRect(x0, y - 13, x3 - x0, 26); ctx.fillStyle = 'rgba(243,216,154,.6)'; ctx.fillRect(x0, y - 13, x2 - x0, 26); ctx.restore();
    text('Lüdemann: within 2 years · no later than 3', X(cam, 33) + 24, y + 10, { font: font('Corm', 30, 600), color: CREAM, a: b1 * eo(prog(s9, 6.0, .8)), align: 'left' });
    const b2 = TA * eo(prog(s9, 13.4, 1));
    if (b2 > 0) {
      const y2 = cam.y + 250, q = eio(prog(s9, 13.6, 1.4)); const xm = X(cam, 30 + .45 * q);
      ctx.save(); ctx.globalAlpha = b2; ctx.fillStyle = GOLD_HI; ctx.shadowColor = '#ffd080'; ctx.shadowBlur = 24; ctx.fillRect(x0, y2 - 13, xm - x0, 26); ctx.restore();
      text('Dunn: within months', xm + 24, y2 + 10, { font: font('Corm', 30, 600), color: GOLD_HI, a: b2 * eo(prog(s9, 15, .8)), align: 'left' });
    }
  }
  // AD 48 Galatians 2 (s10)
  const ga = TA * eo(prog(s10, 1.5, 1)) * (1 - eio(prog(s11, .2, 1)));
  marker(t, 48, ga + 0, (x, y, s, a) => iconGate(x, y, s * .8, a), 'Paul confirms his gospel', 'C. AD 48', { ts: 26, short: 'Galatians 2' });
  if (ga > 0) {
    const x1 = X(cam, 35), x2 = X(cam, 48), y = cam.y - 46, p = eio(prog(s10, 1.6, 1.6));
    ctx.save(); ctx.globalAlpha = ga; ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(lerp(x1, x2, p), y); ctx.stroke(); ctx.restore();
    text('+ 14 years  ·  Galatians 2:1', (x1 + x2) / 2, y - 18, { font: font('Cinzel', 26, 600), color: GOLD_HI, a: ga * p, ls: 3 });
  }
  // chain links (s11)
  if (s11 > 1.7) {
    const links = [[55, 51, 2.0], [51, 35, 4.0], [35, 30.6, 9.8]];
    for (const [ya, yb, st] of links) {
      const p = eio(prog(s11, st, 1.5)), la = A * fin;
      if (p <= 0 || la <= 0) continue; drawChain(X(cam, ya), X(cam, lerp(ya, yb, p)), cam.y - 4, la, t);
    }
    // creed band in chain
    const cb = A * win(s11, 9.8, 18.6, .6, .8);
    if (cb > 0) { seal(X(cam, 32.6), cam.y - 300, 48, cb, 'CREED'); text('the creed', X(cam, 32.6), cam.y - 365, { font: font('Corm', 30, 600, true), color: CREAM, a: cb }); }
    // months gap glow
    const mg = A * win(s11, 15.4, 22.5, .8, 1) * fin;
    if (mg > 0) {
      const x0 = X(cam, 30), x1 = X(cam, 31.5);
      ctx.save(); ctx.globalAlpha = mg * .9; const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(255,225,160,.9)'); g.addColorStop(1, 'rgba(255,225,160,0)');
      ctx.fillStyle = g; ctx.fillRect(x0, cam.y - 10, x1 - x0, 20); ctx.restore();
      text('a few years — perhaps only months', (x0 + x1) / 2 + 80, cam.y - 34, { font: font('Corm', 32, 600, true), color: GOLD_HI, a: mg * eo(prog(s11, 15.6, .8)) });
    }
  }
}
function s12rel(t) { return t - C('s12_close', 0); }
function drawChain(xa, xb, y, a, t) {
  const dir = xb < xa ? -1 : 1, len = Math.abs(xb - xa), n = Math.floor(len / 34);
  ctx.save(); ctx.globalAlpha = a; ctx.lineWidth = 4; ctx.shadowColor = 'rgba(255,210,120,.7)'; ctx.shadowBlur = 10;
  for (let i = 0; i < n; i++) {
    const x = xa + dir * (i * 34 + 17); ctx.strokeStyle = i % 2 ? GOLD : GOLD_HI;
    ctx.beginPath(); if (i % 2) ctx.ellipse(x, y, 20, 7, 0, 0, 6.283); else ctx.ellipse(x, y, 20, 12, 0, 0, 6.283); ctx.stroke();
  }
  ctx.restore();
}

// card overlay helper
function card(x, y, w, h, a) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(12,9,7,.82)'; ctx.strokeStyle = 'rgba(217,178,106,.6)'; ctx.lineWidth = 2;
  ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 40; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 18); ctx.fill(); ctx.shadowBlur = 0; ctx.stroke();
  ctx.strokeStyle = 'rgba(217,178,106,.25)'; ctx.beginPath(); ctx.roundRect(x - w / 2 + 10, y - h / 2 + 10, w - 20, h - 20, 12); ctx.stroke(); ctx.restore();
}
function sceneJerusalem(t) {
  const s = 's06_jerusalem', lt = t - C(s, 0);
  if (lt < -1 || lt > 36) return;
  // Galatians quote
  const qa = win(lt, 2.2, 18.0, .7, .6);
  if (qa > 0) {
    card(960, 470, 1400, 560, qa);
    text('GALATIANS 1:18–19', 960, 290, { font: font('Cinzel', 30, 700), color: GOLD, a: qa, ls: 8 });
    text('In Paul’s own words', 960, 330, { font: font('Corm', 28, 500, true), color: MUTED, a: qa * eo(prog(lt, 2.6, .8)) });
    const q = '“Then after three years I went up to Jerusalem to visit Cephas and remained with him fifteen days. But I saw none of the other apostles except James the Lord’s brother.”';
    wordsReveal(q, 960, 430, { font: font('EBG', 46, 400, true), t0: C(s, 6.2), t1: C(s, 17.0), t, color: CREAM, a: qa, maxW: 1180, lh: 66,
      hl: (w) => /Cephas|James|fifteen|three/.test(w) ? { color: GOLD_HI, glow: 12 } : null });
  }
  // historesai
  const ha = win(lt, 17.9, 28.3, .7, .6);
  if (ha > 0) {
    card(960, 470, 1200, 520, ha);
    text('ἱστορῆσαι', 960, 470, { font: font('EBG', 150, 400, true), color: GOLD_HI, a: ha * eo(prog(lt, 18.1, 1)), glow: 30 });
    text('historēsai', 960, 300, { font: font('Cinzel', 32, 600), color: MUTED, a: ha * eo(prog(lt, 18.6, .8)), ls: 10 });
    const p = eo(prog(lt, 20.6, 1));
    text('→  “history”', 960, 570, { font: font('Corm', 50, 600), color: CREAM, a: ha * p });
    text('to inquire  ·  to investigate', 960, 650, { font: font('Corm', 44, 500, true), color: GOLD, a: ha * eo(prog(lt, 23.0, 1)) });
  }
  // fifteen days
  const da = win(lt, 25.6, 28.4, .5, .4);
  if (da > 0) {
    for (let i = 0; i < 15; i++) {
      const p = eo(prog(lt, 25.7 + i * .1, .35)); const x = 960 + (i - 7) * 66, y = 820;
      ctx.save(); ctx.globalAlpha = da * p; ctx.fillStyle = GOLD_HI; ctx.shadowColor = '#ffcf80'; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.moveTo(x, y - 22); ctx.quadraticCurveTo(x + 12, y - 2, x, y + 6); ctx.quadraticCurveTo(x - 12, y - 2, x, y - 22); ctx.fill(); ctx.restore();
    }
    text('15 days with Peter', 960, 890, { font: font('Cinzel', 34, 700), color: CREAM, a: da * eo(prog(lt, 26.2, .6)), ls: 4 });
  }
  // names in the creed
  const na = win(lt, 28.4, 35.4, .6, 1.0);
  if (na > 0) {
    const med = (x, name, sub, d, line) => {
      const p = eob(clamp(prog(lt, d, .7))), a = na * clamp(prog(lt, d, .5));
      ctx.save(); ctx.globalAlpha = a; ctx.translate(x, 330); ctx.scale(p, p);
      ctx.fillStyle = 'rgba(14,10,8,.9)'; ctx.strokeStyle = GOLD_HI; ctx.lineWidth = 3; ctx.shadowColor = 'rgba(240,190,100,.7)'; ctx.shadowBlur = 30;
      ctx.beginPath(); ctx.arc(0, 0, 110, 0, 6.283); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.restore();
      text(name, x, 342, { font: font('Cinzel', 38, 700), color: GOLD_HI, a, ls: 4 });
      text(sub, x, 376, { font: font('Corm', 24, 500, true), color: MUTED, a });
      text(line, x, 510, { font: font('EBG', 34, 400, true), color: CREAM, a: a * eo(prog(lt, d + .4, .6)) });
    };
    text('Who is named in the creed?', 960, 170, { font: font('Corm', 44, 600, true), color: CREAM, a: na });
    med(700, 'CEPHAS', 'Peter', 30.1, '“he appeared to Cephas”');
    med(1220, 'JAMES', 'the Lord’s brother', 30.9, '“then he appeared to James”');
  }
}
function sceneScholars(t) {
  const s = 's09_scholars', lt = t - C(s, 0);
  const A = win(t, C(s, -.2), C('s10_check', .4), .8, .9); if (A <= 0) return;
  text('EVEN CRITICAL SCHOLARS DATE IT EARLY', 960, 120, { font: font('Cinzel', 36, 700), color: GOLD_HI, a: A * eo(prog(lt, .2, 1)), ls: 5, glow: 12 });
  const c1 = A * eo(prog(lt, 3.8, .8)), c2 = A * eo(prog(lt, 13.2, .8));
  card(560, 330, 780, 260, c1);
  text('GERD LÜDEMANN', 560, 255, { font: font('Cinzel', 30, 700), color: GOLD, a: c1, ls: 4 });
  text('atheist New Testament scholar', 560, 292, { font: font('Corm', 26, 500, true), color: MUTED, a: c1 });
  wordsReveal('Dates the elements of the tradition to the first two years after the crucifixion — no later than three.', 560, 352, { font: font('EBG', 32, 400, true), t0: C(s, 4.6), t1: C(s, 12.4), t, color: CREAM, a: c1, maxW: 680, lh: 44 });
  card(1360, 330, 780, 260, c2);
  text('JAMES D. G. DUNN', 1360, 255, { font: font('Cinzel', 30, 700), color: GOLD, a: c2, ls: 4 });
  text('Jesus Remembered (2003)', 1360, 292, { font: font('Corm', 26, 500, true), color: MUTED, a: c2 });
  wordsReveal('“This tradition, we can be entirely confident, was formulated as tradition within months of Jesus’ death.”', 1360, 352, { font: font('EBG', 32, 400, true), t0: C(s, 13.6), t1: C(s, 19.4), t, color: CREAM, a: c2, maxW: 680, lh: 44, hl: w => /months/.test(w) ? { color: GOLD_HI, glow: 14 } : null });
}
function sceneCheck(t) {
  const s = 's10_check', lt = t - C(s, 0);
  const A = win(t, C(s, 2.4), SE(s) + .3, .8, .9); if (A <= 0) return;
  const g1 = win(lt, 2.4, 14.4, .7, .6);
  if (g1 > 0) {
    card(960, 392, 1360, 540, g1);
    text('GALATIANS 2:1–10', 960, 190, { font: font('Cinzel', 30, 700), color: GOLD, a: g1, ls: 8 });
    wordsReveal('“I set before them the gospel that I proclaim… in order to make sure I was not running or had not run in vain.”', 960, 270, { font: font('EBG', 42, 400, true), t0: C(s, 3.6), t1: C(s, 9.8), t, color: CREAM, a: g1, maxW: 1160, lh: 60 });
    const names = ['JAMES', 'CEPHAS', 'JOHN'];
    names.forEach((n, i) => { const a = g1 * eo(prog(lt, 4.6 + i * .5, .6)); const x = 960 + (i - 1) * 300; text(n, x, 430, { font: font('Cinzel', 34, 700), color: GOLD_HI, a, ls: 5 }); });
    const ra = g1 * eo(prog(lt, 10.7, .8));
    // clasped rings = right hand of fellowship
    ctx.save(); ctx.globalAlpha = ra; ctx.strokeStyle = GOLD_HI; ctx.lineWidth = 5; ctx.shadowColor = '#ffd080'; ctx.shadowBlur = 16;
    const off = lerp(60, 22, eio(prog(lt, 10.7, 1.4)));
    ctx.beginPath(); ctx.arc(960 - off, 500, 24, 0, 6.283); ctx.stroke(); ctx.beginPath(); ctx.arc(960 + off, 500, 24, 0, 6.283); ctx.stroke(); ctx.restore();
    text('“the right hand of fellowship”', 960, 565, { font: font('Corm', 36, 600, true), color: CREAM, a: ra * eo(prog(lt, 11.4, .6)) });
    text('They added nothing.', 960, 600, { font: font('Corm', 34, 500, true), color: MUTED, a: g1 * eo(prog(lt, 10.7, .6)) });
  }
  const g2 = win(lt, 14.4, 26, .7, .8);
  if (g2 > 0) {
    card(960, 360, 1360, 460, g2);
    text('1 CORINTHIANS 15:11', 960, 200, { font: font('Cinzel', 30, 700), color: GOLD, a: g2, ls: 8 });
    wordsReveal('“Whether then it was I or they, so we preach and so you believed.”', 960, 300, { font: font('EBG', 52, 400, true), t0: C(s, 17.6), t1: C(s, 21.6), t, color: CREAM, a: g2, maxW: 1160, lh: 70 });
    // converging streams
    const p = eio(prog(lt, 22.3, 1.6));
    if (p > 0) {
      ctx.save(); ctx.globalAlpha = g2 * p; ctx.strokeStyle = GOLD_HI; ctx.lineWidth = 3; ctx.shadowColor = '#ffd080'; ctx.shadowBlur = 12;
      for (let i = 0; i < 5; i++) { const sx = 960 + (i - 2) * 140; ctx.beginPath(); ctx.moveTo(sx, 410); ctx.bezierCurveTo(sx, 450, 960, 440, 960, 410 + 70 * p); ctx.stroke(); }
      ctx.restore();
      text('ONE MESSAGE', 960, 540, { font: font('Cinzel', 46, 700), color: GOLD_HI, a: g2 * eo(prog(lt, 22.8, .8)), ls: 10, glow: 18 });
    }
  }
}
function sceneTomb(t) {
  const s = 's11_chain', lt = t - C(s, 0);
  const A = win(t, C(s, 20.2), C('s12_close', 2.6), .8, 1.6); if (A <= 0) return;
  const cam = camera(t); const x = X(cam, 30) + 400, y = cam.y - 4;
  ctx.save(); ctx.globalAlpha = A;
  // rock face
  ctx.fillStyle = '#1e1610'; ctx.beginPath(); ctx.moveTo(x - 170, y); ctx.bezierCurveTo(x - 160, y - 210, x + 140, y - 250, x + 260, y - 120); ctx.lineTo(x + 280, y); ctx.closePath(); ctx.fill();
  // opening with light
  const lp = eo(prog(lt, 20.8, 1.6));
  const g = ctx.createRadialGradient(x, y - 60, 5, x, y - 60, 120); g.addColorStop(0, `rgba(255,240,200,${.9 * lp})`); g.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = '#050403'; ctx.beginPath(); ctx.ellipse(x, y - 55, 52, 62, 0, Math.PI, 0); ctx.lineTo(x + 52, y); ctx.lineTo(x - 52, y); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - 200, y - 220, 400, 260); ctx.globalCompositeOperation = 'source-over';
  // stone rolled aside
  const sx = lerp(x, x + 120, eio(prog(lt, 20.6, 1.8)));
  ctx.fillStyle = '#3b2e22'; ctx.strokeStyle = '#5a4532'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(sx, y - 64, 66, 0, 6.283); ctx.fill(); ctx.stroke();
  ctx.restore();
  text('The tomb was empty', x + 40, y + 100, { font: font('Corm', 34, 600, true), color: GOLD_HI, a: A * eo(prog(lt, 21.0, .8)), glow: 10 });
}
function sceneCrossRays(t) {
  const s = 's11_chain', lt = t - C(s, 0); const A = win(t, C(s, 18.6), C('s12_close', 3), .6, 2.0); if (A <= 0) return;
  const cam = camera(t); const x = X(cam, 30), y = cam.y - 170;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = A * .55;
  for (let i = 0; i < 18; i++) {
    const an = i / 18 * 6.283 + t * .04; const g = ctx.createLinearGradient(x, y, x + Math.cos(an) * 900, y + Math.sin(an) * 900);
    g.addColorStop(0, 'rgba(255,215,140,.35)'); g.addColorStop(1, 'rgba(255,215,140,0)'); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(an - .04) * 1000, y + Math.sin(an - .04) * 1000); ctx.lineTo(x + Math.cos(an + .04) * 1000, y + Math.sin(an + .04) * 1000); ctx.fill();
  }
  ctx.restore();
}
function sceneClose(t) {
  const s = 's12_close', lt = t - C(s, 0);
  const A = win(t, C(s, -.6), TM._total, 1.4, .1); if (A <= 0) return;
  // central cross, quiet
  const e0 = t - SE(s), endA = win(e0, 1.6, 9.2, 1.2, 1.4);
  const ca = A * eo(prog(lt, .2, 2.0)) * (1 - endA);
  cross(960, 520, 170, ca * .85, 40);
  const L = (str, a, b, y, f, col = CREAM) => text(str, 960, y, { font: f, color: col, a: A * win(lt, a, b, .6, .6) });
  L('Not a legend that grew over centuries.', 0, 7.0, 640, font('Corm', 54, 600, true));
  L('What the first eyewitnesses proclaimed — from the very beginning.', 3.1, 7.0, 720, font('Corm', 40, 500, true), MUTED);
  L('The question the creed still asks:', 7.3, 11.0, 660, font('Corm', 46, 500, true), MUTED);
  L('If he was raised…', 11.2, 16.2, 640, font('Corm', 68, 600, true), GOLD_HI);
  L('…what does that mean for you?', 12.95, 16.2, 730, font('Corm', 56, 600, true));
  // end card
  const e = t - SE(s);
  const ea = win(e, 1.6, 9.2, 1.2, 1.4);
  if (ea > 0) {
    ctx.save(); ctx.globalAlpha = ea * .85; ctx.fillStyle = '#060506'; ctx.fillRect(0, 0, W, H); ctx.restore();
    cross(960, 330, 90, ea, 30);
    text('THE ROAD BACK TO THE CROSS', 960, 420, { font: font('Cinzel', 52, 700), color: CREAM, a: ea, ls: 8 });
    rule(700, 1220, 452, eo(prog(e, 1.8, 1.2)), ea);
    text('Based on the historical case presented by Dr. Gary Habermas', 960, 520, { font: font('Corm', 34, 500, true), color: MUTED, a: ea });
    text('1 CORINTHIANS 15:3–11   ·   GALATIANS 1:18–19   ·   GALATIANS 2:1–10', 960, 600, { font: font('Cinzel', 24, 600), color: GOLD, a: ea, ls: 3 });
    text('Scripture quotations from the ESV® Bible. Dates are approximate scholarly estimates.', 960, 660, { font: font('Corm', 24, 500, true), color: 'rgba(184,165,133,.75)', a: ea });
  }
}

// ---------- main ----------
function renderFrame(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0;
  // seal impact shake
  const st = C('s04_clues', 41.45); const sh = Math.max(0, 1 - (t - st) / .4) * (t >= st ? 1 : 0);
  const warm = .6 + .4 * Math.sin(t * .05);
  background(t, warm);
  ctx.save(); if (sh > 0) ctx.translate(Math.sin(t * 90) * 10 * sh, Math.cos(t * 77) * 8 * sh);
  dust(t, .9);
  sceneOpen(t);
  sceneLetter(t);
  sceneTimeline(t);
  sceneCrossRays(t);
  sceneTomb(t);
  sceneCreed(t);
  sceneClues(t);
  sceneJerusalem(t);
  sceneScholars(t);
  sceneCheck(t);
  sceneClose(t);
  ctx.restore();
  if (sh > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,200,150,${.25 * sh})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  const fade = Math.min(eo(prog(t, 0, 2.2)), 1 - eio(prog(t, TM._total - 1.6, 1.6)));
  finish(t, fade);
}
window.renderFrame = renderFrame;
window.ready = (async () => {
  const fams = [font('Cinzel', 40, 400), font('Cinzel', 40, 600), font('Cinzel', 40, 700), font('EBG', 40, 400), font('EBG', 40, 400, true), font('EBG', 40, 500), font('Corm', 40, 500), font('Corm', 40, 600), font('Corm', 40, 500, true)];
  for (const f of fams) { await document.fonts.load(f, 'AaΠαρέδωκα ἱστορῆσαι Ü—“”…'); await document.fonts.load(f, 'ἱστορῆσαι ὑμῖν ἐτάφη τῇ ὤφθη Κηφᾷ'); }
  await document.fonts.ready;
  const q = new URLSearchParams(location.search); if (q.has('t')) renderFrame(parseFloat(q.get('t'))); else renderFrame(0);
  return true;
})();
