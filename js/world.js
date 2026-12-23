// The road goes on for ever: centre line, ground, forest and roadside are made in 48 m pieces ahead of the truck.
{
const { rng, clamp, mix, ss } = TB, L = 48;
const hash = (n, s) => { let h = Math.imul(n | 0, 374761393) + Math.imul(s | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vn = (x, s) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i, s) * (1 - u) + hash(i + 1, s) * u; };
const vn2 = (x, y, s) => { const j = Math.floor(y), f = y - j, u = f * f * (3 - 2 * f); return vn(x, s + j * 57) * (1 - u) + vn(x, s + (j + 1) * 57) * u; };

TB.Road = class {
  constructor(seed) { this.seed = seed; this.r = rng(seed); this.x = [0]; this.z = [0]; this.a = [0]; this.y = [0]; this.k = [0]; this.g = 0; this.tk = 0; this.left = 160; this.gt = 0; this.gl = 80; this.curves = []; }
  need(n) {
    const r = this.r;
    while (this.x.length <= n + 2) {
      const i = this.x.length - 1; let k = this.k[i];
      if (this.left-- <= 0) {
        if (this.tk) { this.tk = 0; this.left = 30 + r() * (r() < .25 ? 220 : 90); }
        else {
          const h = this.a[i], hard = Math.min(1, i / 2500), sgn = r() < clamp(.5 - h * .55, .04, .96) ? 1 : -1, R = mix(320, 66, Math.pow(r(), .75) * (.45 + .55 * hard)), turn = (18 + r() * 62) * Math.PI / 180; this.tk = sgn / R; this.left = Math.max(26, turn * R);
          this.curves.push({ s: i + 10, R, sgn, end: i + this.left + 20 });
        }
      }
      k += clamp(this.tk - k, -.00055, .00055); if (--this.gl <= 0) { this.gt = (r() - .5) * .11; this.gl = 50 + r() * 140; } this.g += clamp(this.gt - this.g, -.0009, .0009);
      const a = this.a[i] + k; this.k.push(k); this.a.push(a); this.x.push(this.x[i] + Math.sin(a)); this.z.push(this.z[i] - Math.cos(a)); this.y.push(this.y[i] + this.g);
    }
  }
  at(s, o = {}) { s = Math.max(0, s); const i = Math.floor(s), f = s - i; this.need(i + 1); for (const q of ['x', 'z', 'a', 'y', 'k']) o[q] = this[q][i] + (this[q][i + 1] - this[q][i]) * f; o.s = s; return o; }
  // on the inside of a bend the ground is squeezed so that it can never fold over itself
  squeeze(d, k) { if (d * k <= 0) return d; const m = .80 / Math.abs(k), a = Math.abs(d); return a < m * .6 ? d : Math.sign(d) * (m * .6 + m * .4 * (1 - Math.exp(-(a - m * .6) / (m * .4)))); }
  pos(s, d, o = {}) { const p = this.at(s, this._t || (this._t = {})); const e = this.squeeze(d, p.k); o.x = p.x + Math.cos(p.a) * e; o.z = p.z + Math.sin(p.a) * e; o.y = p.y + this.h(s, d); o.a = p.a; return o; }
  h(s, d) {
    const a = Math.abs(d), S = this.seed + (d > 0 ? 11 : 29); let h = -.022 * Math.min(a, 4.4) + (vn(s / 3.1, S + 3) - .5) * .018 * (a < 4.4 ? 1 : 0);
    if (a < 4.4) { const t = Math.min(Math.abs(a - .98), Math.abs(a - 2.72)); h -= .022 * Math.exp(-t * t / .05); }
    const bank = .55 + .50 * vn(s / 7.3, S); h += bank * ss(4.25, 5.5, a) * (1 - .38 * ss(5.6, 8.5, a)); h += (vn2(s / 1.7, a / 1.1, S + 5) - .5) * .20 * ss(4.3, 5.2, a);
    if (a > 5.5) { const out = a - 5.5; h += (vn2(s / 9, a / 8, S + 7) - .5) * 1.5 * ss(0, 7, out) + (vn(s / 95, S + 9) - .42) * .42 * Math.min(out, 45) * ss(0, 10, out); }
    return h;
  }
  locate(x, z, s) { let d = 0; const p = {}; for (let i = 0; i < 5; i++) { this.at(s, p); const dx = x - p.x, dz = z - p.z, f = dx * Math.sin(p.a) - dz * Math.cos(p.a); d = dx * Math.cos(p.a) + dz * Math.sin(p.a); s = Math.max(0, s + clamp(f / Math.max(.3, 1 - p.k * d), -20, 20)); } return { s, d, p }; }
  storm(s) { return ss(.30, .72, vn(s / 900 + .35, this.seed + 71) * .75 + vn(s / 260, this.seed + 72) * .25); }
  lit(i) { const v = vn(i / 9, this.seed + 81); return i < 5 || v > .60; }
};

// ---------- geometry builder for props ----------
class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.e = []; this.u = []; this.i = []; }
  quad(a, b, c, d, col, e = [0, 0], uv) { const o = this.p.length / 3, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; for (const q of [a, b, c, d]) { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...col); this.e.push(...e); } this.u.push(...(uv || [0, 0, 1, 0, 1, 1, 0, 1])); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return this; }
  box(x, y, z, w, h, d, col, e, ry = 0, top = 1) { const c = Math.cos(ry), s = Math.sin(ry), P = (a, b, k) => { const px = a * w / 2 * (b > 0 ? top : 1), pz = k * d / 2 * (b > 0 ? top : 1); return [x + px * c + pz * s, y + b * h / 2, z - px * s + pz * c]; }; const q = (a, b, g, f) => this.quad(P(...a), P(...b), P(...g), P(...f), col, e); q([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]); q([1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]); q([1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]); q([-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]); q([-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]); q([-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]); return this; }
  tube(a, b, r0, r1, col, e = [0, 0], n = 8) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), s = new THREE.Vector3(0, 1, 0).cross(d); if (s.length() < .05) s.set(1, 0, 0); s.normalize(); const t = d.clone().cross(s), o = this.p.length / 3; for (const [q, r] of [[a, r0], [b, r1]]) for (let i = 0; i < n; i++) { const g = i / n * 6.2832, nx = s.x * Math.cos(g) + t.x * Math.sin(g), ny = s.y * Math.cos(g) + t.y * Math.sin(g), nz = s.z * Math.cos(g) + t.z * Math.sin(g); this.p.push(q[0] + nx * r, q[1] + ny * r, q[2] + nz * r); this.n.push(nx, ny, nz); this.c.push(...col); this.e.push(...e); this.u.push(0, 0); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.i.push(o + i, o + j, o + n + j, o + i, o + n + j, o + n + i); } return this; }
  ball(x, y, z, rx, ry, rz, col, e = [0, 0], n = 12, m = 8, rot = 0) { const o = this.p.length / 3, c = Math.cos(rot), s = Math.sin(rot); for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, b = j / m * Math.PI, nx = Math.sin(b) * Math.cos(a), ny = Math.cos(b), nz = Math.sin(b) * Math.sin(a); let py = ny * ry, pz = nz * rz; this.p.push(x + nx * rx, y + py * c - pz * s, z + py * s + pz * c); this.n.push(nx, ny * c - nz * s, ny * s + nz * c); this.c.push(...col); this.e.push(...e); this.u.push(0, 0); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = o + j * (n + 1) + i; this.i.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); } return this; }
  build() { const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); f('position', this.p, 3); f('normal', this.n, 3); f('aC', this.c, 3); f('aE', this.e, 2); f('uv', this.u, 2); g.setIndex(this.i); return g; }
}
TB.Geo = Geo;

// ---------- foliage textures, painted once ----------
function branchTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), r = rng(9); g.lineCap = 'round'; g.clearRect(0, 0, 1024, 512);
  const twig = (x, y, a, len, dep) => {
    const n = Math.max(6, len / 7 | 0); let px = x, py = y; const seg = []; for (let i = 0; i <= n; i++) { const t = i / n; seg.push([px, py, a, t]); px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; a += .012 * (Math.PI / 2 - a) * .6 + (r() - .5) * .05; }
    g.strokeStyle = '#241a12'; g.lineWidth = dep ? 2.4 : 7; g.beginPath(); seg.forEach(([X, Y], i) => i ? g.lineTo(X, Y) : g.moveTo(X, Y)); g.stroke();
    if (!dep) for (let i = 1; i < seg.length; i++) for (const sd of [-1, 1]) { const [X, Y, A, t] = seg[i]; if (r() < .12) continue; twig(X, Y, A + sd * (.75 + r() * .35), (1 - t * .82) * 205 * (.75 + r() * .4), 1); }
    for (let i = 0; i < seg.length * (dep ? 5 : 3); i++) { const q = seg[Math.floor(r() * seg.length)], nl = (dep ? 17 : 13) * (.6 + r() * .6), A = q[2] + (r() < .5 ? 1 : -1) * (.45 + r() * .55), k = r(), X = q[0] + (r() - .5) * 6, Y = q[1] + (r() - .5) * 6; g.strokeStyle = `rgb(${24 + k * 34 | 0},${44 + k * 44 | 0},${30 + k * 22 | 0})`; g.lineWidth = 1.7; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(A) * nl, Y + Math.sin(A) * nl); g.stroke(); }
    if (r() < (dep ? .80 : 1)) for (const [X, Y, , t] of seg) { if (r() < .22) continue; const w = (dep ? 9 : 14) * (1 - t * .5) * (.6 + r() * .7); const v = 205 + r() * 45 | 0; g.fillStyle = `rgba(${v - 14},${v - 5},${v + 5},.97)`; g.beginPath(); g.ellipse(X, Y - w * .30, w, w * .50, 0, 0, 7); g.fill(); }
  };
  twig(4, 236, 0, 980, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function brushTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), r = rng(3); g.lineCap = 'round';
  const go = (x, y, a, l, w) => { if (l < 14) return; const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; g.strokeStyle = r() < .3 ? '#4a3a2c' : '#33271d'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); if (r() < .4) { g.strokeStyle = '#ccd6e2'; g.lineWidth = Math.max(1.5, w * .6); g.beginPath(); g.moveTo(x, y - w * .5); g.lineTo(X, Y - w * .5); g.stroke(); } for (let i = 0; i < 3; i++) if (r() < .8) go(X, Y, a + (r() - .5) * 1.1, l * (.55 + r() * .3), w * .66); };
  for (let i = 0; i < 9; i++) go(256 + (r() - .5) * 120, 510, -Math.PI / 2 + (r() - .5) * .9, 90 + r() * 70, 5); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// spruce: a trunk and whorls of drooping cards, one metre tall
function spruce(seed, levels, per, seg, width) {
  const r = rng(seed), p = [], n = [], u = [], o = [], ix = [], v = (P, N, U, O) => { p.push(...P); n.push(...N); u.push(...U); o.push(O); return p.length / 3 - 1; };
  const T = 7; for (let j = 0; j < 2; j++) for (let i = 0; i <= T; i++) { const a = i / T * 6.283, R = j ? .0008 : .0135; v([Math.cos(a) * R, j ? .98 : -.03, Math.sin(a) * R], [Math.cos(a), 0, Math.sin(a)], [.004 + .001 * i, .539], j ? .5 : .75); } for (let i = 0; i < T; i++) ix.push(i, i + T + 1, i + 1, i + 1, i + T + 1, i + T + 2);
  const card = (a, h, len, dr, w, roll) => { const ca = Math.cos(a), sa = Math.sin(a), b = p.length / 3; for (let j = 0; j <= seg; j++) { const t = j / seg, R = t * len, y = h - dr * len * t * (.35 + .75 * t) + (t > .7 ? (t - .7) * len * .28 : 0), W = w * len * .5; for (const s of [-1, 1]) { const sx = s * W * Math.cos(roll), sy = s * W * Math.sin(roll) - Math.abs(s) * W * .16; const N = new THREE.Vector3(ca * .55 * t - sa * s * .35, .62, sa * .55 * t + ca * s * .35).normalize(); v([ca * R - sa * sx, y + sy, sa * R + ca * sx], [N.x, N.y, N.z], [.01 + t * .98, s < 0 ? .04 : .96], .16 + .84 * Math.pow(t, .8)); } } for (let j = 0; j < seg; j++) { const q = b + j * 2; ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } };
  for (let l = 0; l < levels; l++) { const t = l / (levels - 1), h = .10 + .86 * Math.pow(t, .92), R = (.205 * Math.pow(1 - t, .80) + .012) * (.86 + r() * .28), m = Math.max(3, Math.round(per * (1 - t * .45))), a0 = r() * 6.28; for (let i = 0; i < m; i++) { const a = a0 + i / m * 6.283 + (r() - .5) * .5, q = R * (.78 + r() * .42); card(a, h + (r() - .5) * .018, q, mix(.62, .10, t) + (r() - .5) * .18, width, (r() - .5) * .7); if (width < .95 && i % 2 === 0) card(a + .3, h - .012, q * .82, mix(.75, .2, t), width * .9, 1.25 + (r() - .5) * .4); } }
  for (let i = 0; i < 3; i++) card(i * 2.1, .955, .05, -1.1, .8, 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('aO', new THREE.Float32BufferAttribute(o, 1)); g.setIndex(ix); return g;
}
function bush() { const p = [], n = [], u = [], o = [], ix = []; for (let k = 0; k < 3; k++) { const a = k * 1.05, c = Math.cos(a) * .5, s = Math.sin(a) * .5, b = p.length / 3; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(c * x, y - .06, s * x); n.push(-s, .7, c); u.push(x * .5 + .5, y); o.push(.55 + .45 * y); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new THREE.BufferGeometry(); for (const [k, a, z] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['aO', o, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); g.setIndex(ix); return g; }

// ---------- road signs ----------
function signAtlas() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'), F = 'Overpass, "Helvetica Neue", Arial, sans-serif', R = {}; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const put = (k, x, y, w, h, fn) => { R[k] = [x / 2048, 1 - (y + h) / 1024, w / 2048, h / 1024, w / h]; g.save(); g.translate(x, y); fn(w, h); g.restore(); }, rr = (x, y, w, h, r, f, s, lw) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = f; g.fill(); if (s) { g.strokeStyle = s; g.lineWidth = lw; g.stroke(); } };
  const Y = '#ffc20a', K = '#0c0c0c', GR = '#00704a';
  const dia = (k, x, y, fn) => put(k, x, y, 256, 256, () => { g.save(); g.translate(128, 128); g.save(); g.rotate(Math.PI / 4); rr(-88, -88, 176, 176, 14, Y); rr(-80, -80, 160, 160, 10, Y, K, 5); g.restore(); g.strokeStyle = g.fillStyle = K; fn(); g.restore(); });
  const arrow = (m) => { g.lineWidth = 17; g.beginPath(); g.moveTo(-14 * m, 62); g.lineTo(-14 * m, 14); g.quadraticCurveTo(-14 * m, -18, 18 * m, -34); g.stroke(); g.beginPath(); g.moveTo(52 * m, -52); g.lineTo(6 * m, -52); g.lineTo(28 * m, -10); g.closePath(); g.fill(); };
  dia('right', 0, 0, () => arrow(1)); dia('left', 256, 0, () => arrow(-1));
  dia('moose', 512, 0, () => { g.lineWidth = 11; g.beginPath(); g.ellipse(4, -2, 42, 22, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-28, -8); g.lineTo(-52, -26); g.stroke(); g.beginPath(); g.ellipse(-58, -22, 16, 9, .5, 0, 7); g.fill(); g.lineWidth = 7; for (const x of [-26, -12, 28, 40]) { g.beginPath(); g.moveTo(x, 10); g.lineTo(x + (x % 4 ? 5 : -4), 58); g.stroke(); } g.beginPath(); g.moveTo(-46, -34); g.quadraticCurveTo(-40, -64, -14, -62); g.moveTo(-46, -34); g.quadraticCurveTo(-60, -60, -76, -56); g.stroke(); });
  dia('ice', 768, 0, () => { g.fillRect(-26, -34, 52, 26); g.fillRect(-36, -16, 72, 22); g.lineWidth = 8; for (const x of [-22, 22]) { g.beginPath(); g.moveTo(x, 14); g.bezierCurveTo(x - 18, 28, x + 18, 40, x, 58); g.stroke(); } });
  for (let i = 0; i < 6; i++) { const v = 25 + i * 5; put('s' + v, i * 170, 270, 160, 160, () => { rr(3, 3, 154, 154, 12, Y, K, 6); g.fillStyle = K; g.font = `800 78px ${F}`; g.fillText(v, 80, 66); g.font = `800 36px ${F}`; g.fillText('MPH', 80, 122); }); }
  for (const [k, x, m] of [['chevR', 1040, 1], ['chevL', 1230, -1]]) put(k, x, 200, 180, 230, () => { rr(3, 3, 174, 224, 10, Y); g.fillStyle = K; g.translate(90, 115); g.scale(m, 1); g.beginPath(); g.moveTo(-46, -92); g.lineTo(-2, -92); g.lineTo(52, 0); g.lineTo(-2, 92); g.lineTo(-46, 92); g.lineTo(8, 0); g.closePath(); g.fill(); });
  const green = (k, x, y, w, h, lines, s = 74) => put(k, x, y, w, h, () => { rr(3, 3, w - 6, h - 6, 22, GR); rr(13, 13, w - 26, h - 26, 16, GR, '#fff', 7); g.fillStyle = '#fff'; g.font = `700 ${s}px ${F}`; lines.forEach((t, i) => { const q = h / 2 + (i - (lines.length - 1) / 2) * s * 1.18 + 4; if (Array.isArray(t)) { g.textAlign = 'left'; g.fillText(t[0], 46, q); g.textAlign = 'right'; g.fillText(t[1], w - 46, q); g.textAlign = 'center'; } else g.fillText(t, w / 2, q); }); });
  green('town1', 0, 450, 640, 270, [['Coldfoot', '61'], ['Wiseman', '74'], ['Deadhorse', '299']]); green('town2', 660, 450, 640, 270, ['Next services', '240 miles']); green('town3', 0, 740, 640, 270, [['Fairbanks', '88'], ['Livengood', '14']], 84); green('town4', 660, 740, 640, 270, ['Yukon River', 'Elev 298 ft'], 78);
  put('speed', 1440, 20, 240, 300, () => { rr(3, 3, 234, 294, 16, '#f6f6f2', K, 7); g.fillStyle = K; g.font = `800 50px ${F}`; g.fillText('SPEED', 120, 54); g.fillText('LIMIT', 120, 106); g.font = `800 128px ${F}`; g.fillText('50', 120, 212); });
  put('chains', 1330, 450, 660, 270, () => { rr(3, 3, 654, 264, 18, '#f6f6f2', K, 8); g.fillStyle = K; g.font = `800 70px ${F}`; g.fillText('CHAINS OR 4WD', 330, 92); g.fillText('REQUIRED', 330, 178); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { t, R };
}

const mooseGeo = () => { const g = new Geo(), B = [.052, .034, .022], D = [.030, .020, .014], A = [.30, .23, .15]; g.ball(0, 1.55, .15, .36, .44, .92, B).ball(0, 1.82, -.52, .27, .36, .46, B).ball(0, 1.42, .95, .30, .38, .34, B).tube([0, 1.80, -.72], [0, 1.98, -1.28], .24, .15, B, [0, 0], 10).ball(0, 2.02, -1.45, .125, .15, .30, B, [0, 0], 12, 8, -.35).ball(0, 1.90, -1.76, .105, .125, .20, D).ball(0, 1.70, -1.38, .04, .16, .05, D); for (const [x, z] of [[-.19, -.52], [.19, -.44], [-.19, .88], [.20, .98]]) { g.tube([x, 1.40, z], [x * .95, .78, z + (z > 0 ? .12 : 0)], .125, .062, B); g.tube([x * .95, .80, z + (z > 0 ? .12 : 0)], [x * .95, .08, z + .02], .050, .038, [.12, .10, .085]); g.box(x * .95, .05, z - .01, .10, .12, .15, D); } for (const s of [-1, 1]) { g.tube([s * .08, 2.14, -1.34], [s * .46, 2.26, -1.24], .035, .040, A); g.ball(s * .74, 2.36, -1.18, .34, .05, .24, A, [0, 0], 12, 6, .35); for (let i = 0; i < 5; i++) g.tube([s * (.52 + i * .12), 2.40, -1.34 + i * .06], [s * (.54 + i * .15), 2.62 - Math.abs(i - 2) * .02, -1.48 + i * .10], .026, .008, A); g.ball(s * .20, 2.14, -1.22, .10, .05, .06, B); g.ball(s * .105, 2.06, -1.56, .024, .024, .024, [.75, 1, .7], [2.2, 0]); } return g.build(); };
// an 18-wheeler; faces -Z like the player's truck
const semiGeo = () => {
  const g = new Geo(), P = [.10, .13, .20], C = [.55, .57, .6], K = [.015, .015, .017], T = [.62, .64, .66], AM = [1, .42, .05], RD = [1, .03, .02];
  g.box(0, 1.55, -8.4, 2.1, 1.25, 1.9, P, [0, 0], 0, .97).box(0, 2.05, -6.6, 2.45, 2.7, 2.1, P).box(0, 3.55, -6.35, 2.4, .7, 1.7, P, [0, 0], 0, .86).box(0, 1.52, -9.38, 1.25, 1.1, .07, C); for (let i = 0; i < 7; i++) g.box(0, 1.10 + i * .14, -9.43, 1.15, .045, .03, K);
  g.box(0, .70, -9.45, 2.4, .48, .22, C).quad([1.08, 2.42, -7.67], [-1.08, 2.42, -7.67], [-1.02, 3.22, -7.62], [1.02, 3.22, -7.62], [.02, .03, .04]).box(0, 3.24, -7.80, 2.2, .16, .3, P); for (const s of [-1, 1]) { g.box(s * .92, 1.22, -9.34, .36, .26, .12, [1, .95, .84], [0, 34]); g.box(s * 1.14, 1.20, -8.7, .22, .75, 1.5, P); g.tube([s * 1.12, .9, -5.5], [s * 1.12, 4.1, -5.5], .09, .09, C); g.box(s * 1.42, 2.55, -7.5, .10, .55, .26, K); for (const z of [-8.55, -4.9, -3.7, 4.2, 5.4]) g.tube([s * .85, .52, z], [s * 1.22, .52, z], .52, .52, K, [0, 0], 16); g.box(s * 1.24, 1.02, 0, .03, .10, 11.8, [.9, .06, .04], [1.4, 0]); for (let i = 0; i < 6; i++) g.box(s * 1.285, 1.18, -5 + i * 2.2, .03, .07, .14, AM, [0, 7]); g.box(s * .95, 1.0, 6.62, .26, .15, .06, RD, [0, 9]); g.box(s * 1.18, 4.02, 6.62, .12, .08, .06, RD, [0, 6]); }
  for (let i = -2; i <= 2; i++) { g.box(i * .42, 3.96, -7.05, .12, .09, .10, AM, [0, 16]); g.box(i * .20, 4.02, 6.62, .10, .07, .06, RD, [0, 6]); }
  g.box(0, 2.62, .6, 2.55, 2.95, 12, T).box(0, .95, .6, 1.0, .2, 12, K).box(0, .62, 6.6, 2.3, .12, .1, [.9, .06, .04], [1.4, 0]).box(0, 2.6, 6.615, .04, 2.8, .03, K); for (let i = -3; i <= 3; i++) g.box(i * .34, 1.20, 6.62, .30, .07, .02, i & 1 ? [.95, .95, .95] : [.9, .05, .04], [1.6, 0]); g.box(0, .5, -2, 1.6, .3, 9, K); return g.build();
};
const plowGeo = () => { const g = new Geo(), O = [.62, .20, .015], K = [.015, .015, .017]; g.box(0, 1.55, -2.6, 2.35, 1.3, 2.4, O).box(0, 2.6, -1.9, 2.3, 1.1, 1.7, O, [0, 0], 0, .94).box(0, 2.2, 1.6, 2.4, 1.5, 4.2, O).box(0, .9, .5, 1.1, .4, 7, K).box(0, .75, -4.6, 3.5, 1.1, .16, O).quad([-1.0, 2.35, -.98], [1.0, 2.35, -.98], [.95, 3.0, -1.02], [-.95, 3.0, -1.02], [.02, .03, .04]); for (const s of [-1, 1]) { for (const z of [-2.8, 1.6, 2.7]) g.tube([s * .8, .52, z], [s * 1.18, .52, z], .52, .52, K, [0, 0], 16); g.box(s * .98, 1.25, 3.73, .24, .20, .06, [1, .03, .02], [0, 9]); g.box(s * .9, 2.75, 3.73, .20, .16, .06, [1, .45, .04], [0, 95]); g.box(s * .90, 1.55, -3.84, .3, .22, .06, [1, .95, .84], [0, 30]); } for (let i = -3; i <= 3; i++) g.box(i * .33, 1.62, 3.72, .28, .11, .02, i & 1 ? [.95, .95, .95] : [.95, .35, .02], [1.8, 0]); g.box(0, 3.24, -1.9, .30, .18, .3, [1, .45, .04], [0, 120]); return g.build(); };
const lampGeo = () => { const g = new Geo(), W = [.095, .070, .050], M = [.16, .17, .18]; g.tube([0, -1, 0], [0, 9.2, 0], .15, .105, W, [0, 0], 10); g.box(0, 8.5, 0, 2.2, .11, .09, W); for (const x of [-.95, -.4, .95]) g.tube([x, 8.55, 0], [x, 8.72, 0], .035, .028, [.2, .25, .24], [0, 0], 6); return g; };

TB.World = class {
  constructor(scene, seed, o = {}) {
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group); this.chunks = new Map(); this.lamps = []; this.opt = { density: 1, ...o };
    const S = TB.shared || (TB.shared = { ground: TB.terrainMat(), leaf: TB.foliageMat(branchTexture()), brush: TB.foliageMat(brushTexture(), { cut: .35 }), prop: TB.propMat(), sig: signAtlas(), hi: [1, 2, 3].map((k) => spruce(k * 7, 21, 7, 3, .60)), lo: [4, 5].map((k) => spruce(k * 7, 11, 5, 2, 1.05)), bush: bush(), moose: mooseGeo(), semi: semiGeo(), plow: plowGeo() }); this.S = S; S.sign = S.sign || TB.propMat({ map: S.sig.t, side: THREE.DoubleSide }); S.sign.uniforms.map.value = S.sig.t;
    this.reset(seed);
  }
  reset(seed) { for (const c of this.chunks.values()) this.drop(c); this.chunks.clear(); this.road = new TB.Road(seed); this.seed = seed; this.origin = new THREE.Vector3(); }
  drop(c) { this.group.remove(c.g); c.g.traverse((m) => { if (m.userData.own) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); }); }
  update(s, ahead, budget = 1) {
    const i0 = Math.max(0, Math.floor(s / L) - 2), i1 = Math.floor((s + ahead) / L); for (const [i, c] of this.chunks) if (i < i0 || i > i1 + 1) { this.drop(c); this.chunks.delete(i); }
    const near = Math.floor(s / L); let n = 0; for (let i = near; i <= i1 && n < budget; i++) if (!this.chunks.has(i)) { this.chunks.set(i, this.build(i)); n++; } for (let i = near - 1; i >= i0 && n < budget; i--) if (!this.chunks.has(i)) { this.chunks.set(i, this.build(i)); n++; }
    return n;
  }
  build(i) {
    const R = this.road, S = this.S, r = rng(this.seed ^ Math.imul(i + 1, 0x9E3779B1)), s0 = i * L, g = new THREE.Group(), o = {}, q = {}; R.pos(s0, 0, o); const O = new THREE.Vector3(o.x, 0, o.z); g.position.copy(O); const ch = { g, lamps: [], hit: [], i };
    // ground
    const D = []; for (const d of [0, .55, 1.0, 1.45, 1.9, 2.3, 2.72, 3.15, 3.6, 4.0, 4.35, 4.65, 4.95, 5.25, 5.6, 6.0, 6.6, 7.4, 8.6, 10.4, 13, 17, 23, 31, 42, 58, 82]) { D.push(d); if (d) D.unshift(-d); }
    const W = D.length, N = L + 1, p = new Float32Array(W * N * 3), nr = new Float32Array(W * N * 3), ar = new Float32Array(W * N * 3), ix = []; const P = []; for (let a = -1; a <= N; a++) for (const d of D) { const t = {}; R.pos(Math.max(0, s0 + a), d, t); if (s0 + a < 0) t.z += .999; P.push([t.x - O.x, t.y, t.z - O.z]); }
    for (let a = 0; a < N; a++) for (let b = 0; b < W; b++) { const k = a * W + b, c = (a + 1) * W + b, A = P[c], l = P[b ? c - 1 : c], m = P[b < W - 1 ? c + 1 : c], u = P[c + W], v = P[c - W]; p.set(A, k * 3); const x1 = m[0] - l[0], y1 = m[1] - l[1], z1 = m[2] - l[2], x2 = u[0] - v[0], y2 = u[1] - v[1], z2 = u[2] - v[2]; let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const h = Math.sign(ny) / Math.hypot(nx, ny, nz); nr.set([nx * h, ny * h, nz * h], k * 3); ar.set([a, D[b], vn((s0 + a) / 60, this.seed + 91) - .5], k * 3); if (a < N - 1 && b < W - 1) ix.push(k, k + 1, k + W, k + 1, k + W + 1, k + W); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(p, 3)); tg.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); tg.setAttribute('aR', new THREE.BufferAttribute(ar, 3)); tg.setIndex(ix); const tm = new THREE.Mesh(tg, S.ground); tm.userData.own = 1; g.add(tm);
    // forest
    const lists = [[], [], [], [], [], []], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), clearing = ss(.70, .80, vn(i / 5, this.seed + 61)), cabin = i > 6 && i % 29 === 11 + Math.floor(hash(i / 29 | 0, this.seed) * 12), cs = r() < .5 ? -1 : 1;
    const put = (b, s, d, h, w) => { R.pos(s, d, q); Q.setFromAxisAngle(up, r() * 6.283); lists[b].push([M.compose(new THREE.Vector3(q.x - O.x, q.y - .12, q.z - O.z), Q, new THREE.Vector3(h * w, h, h * w)).toArray(), [r(), .35 + .65 * r(), r(), 1]]); };
    for (const sd of [-1, 1]) { const dens = this.opt.density * (1 - clearing * .72);
      for (let k = 0; k < 24 * dens; k++) { const d = 8.2 + 15 * Math.pow(r(), 1.15), s = s0 + r() * L; if (cabin && sd === cs && d < 34) continue; const h = r() < .22 ? 2.2 + r() * 3 : 8 + r() * 10; put(r() * 3 | 0, s, sd * d, h, h < 6 ? 1.5 : 1 + r() * .3); if (d < 15) ch.hit.push([q.x, q.z, h < 6 ? .25 : .42, h < 6 ? 1 : 2]); }
      for (let k = 0; k < 46 * dens; k++) { const d = 22 + 52 * r(); if (cabin && sd === cs && d < 36) continue; put(3 + (r() * 2 | 0), s0 + r() * L, sd * d, 11 + r() * 11, 1.15 + r() * .4); }
      for (let k = 0; k < 11; k++) { const d = 5.6 + 4.5 * r(), h = .5 + r() * 1.0; put(5, s0 + r() * L, sd * d, h, 1.1 + r() * .7); } }
    const geos = [...S.hi, ...S.lo, S.bush]; lists.forEach((l, k) => { if (!l.length) return; const m = new THREE.InstancedMesh(geos[k].clone ? this.withInst(geos[k], l) : geos[k], k === 5 ? S.brush : S.leaf, l.length); l.forEach((e, j) => m.instanceMatrix.array.set(e[0], j * 16)); m.frustumCulled = true; m.computeBoundingSphere(); if (k < 3) m.layers.enable(3); g.add(m); });
    // roadside
    const G = new Geo(), sg = new Geo(); let q0, c0, n0; const at = (s, d) => { R.pos(s, d, q); q0 = { x: q.x - O.x, y: q.y, z: q.z - O.z }; c0 = Math.cos(q.a); n0 = Math.sin(q.a); return (x, y, z) => [q0.x + x * c0 - z * n0, q0.y + y, q0.z + x * n0 + z * c0]; };
    for (let k = 0; k < 2; k++) for (const sd of [-1, 1]) { const s = s0 + k * 24 + 6, T = at(s, sd * 4.75), lean = (r() - .5) * .10; G.tube(T(0, -.5, 0), T(lean, 1.75, 0), .022, .018, [.85, .24, .02], [0, 0], 6); G.quad(T(lean - .045, 1.42, .03), T(lean + .045, 1.42, .03), T(lean + .045, 1.68, .03), T(lean - .045, 1.68, .03), sd > 0 ? [.95, .95, .92] : [1, .55, .04], [2.6, 0]); }
    // poles, wires and lamps
    const side = -1, ps = s0 + 30, lit = R.lit(i); const T = at(ps, side * 7.0), wood = [.095, .070, .050]; ch.hit.push([q.x, q.z, .3, 2]);
    G.tube(T(0, -1, 0), T(0, 9.2, 0), .15, .105, wood, [0, 0], 10); const beam = (a, b, w, col, e) => { G.tube(a, b, w, w, col, e, 6); }; beam(T(-1.1, 8.5, 0), T(1.1, 8.5, 0), .055, wood); for (const x of [-.95, -.4, .95]) beam(T(x, 8.5, 0), T(x, 8.72, 0), .035, [.2, .25, .24]);
    if (lit) { beam(T(0, 7.1, 0), T(2.9, 7.75, 0), .035, [.22, .23, .24]); G.tube(T(2.75, 7.74, 0), T(3.45, 7.80, 0), .10, .13, [.22, .23, .24], [0, 0], 8); const wm = vn(i / 9, this.seed + 83) > .35, col = wm ? [1, .60, .24] : [.80, .90, 1], a = T(2.95, 7.66, -.10), b = T(3.42, 7.70, -.10), c = T(3.42, 7.70, .10), d = T(2.95, 7.66, .10); G.quad(a, b, c, d, col, [0, 60]); G.quad(d, c, b, a, col, [0, 60]); const w = T(3.2, 7.55, 0); ch.lamps.push({ p: new THREE.Vector3(w[0] + O.x, w[1], w[2] + O.z), c: new THREE.Vector3(...col).multiplyScalar(wm ? 30 : 26), down: 1 }); }
    const wv = []; { const a = [-.95, -.4, .95].map((x) => T(x, 8.72, 0)), T2 = at(ps + L, side * 7.0), b = [-.95, -.4, .95].map((x) => T2(x, 8.72, 0)); a.forEach((A, k) => { for (let m = 0; m < 12; m++) for (const t of [m / 12, (m + 1) / 12]) wv.push(A[0] + (b[k][0] - A[0]) * t, A[1] + (b[k][1] - A[1]) * t - 4.4 * t * (1 - t) * .9, A[2] + (b[k][2] - A[2]) * t); }); }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wv, 3)); const wl = new THREE.LineSegments(wg, S.wire || (S.wire = new THREE.LineBasicMaterial({ color: 0x07090c }))); wl.userData.own = 1; g.add(wl);
    // signs
    const sign = (k, s, d, w, y, post = 1, flip = 1) => { const [u, v, a, b, asp] = S.sig.R[k], h = w / asp, T = at(s, d), n = flip; if (post) for (const x of post === 2 ? [-w * .3, w * .3] : [0]) G.tube(T(x, -.8, -.03), T(x, y + h * .5, -.03), .035, .035, [.22, .23, .24], [0, 0], 6); const uv = [u, v, u + a, v, u + a, v + b, u, v + b]; sg.quad(T(-w / 2, y - h / 2, .02), T(w / 2, y - h / 2, .02), T(w / 2, y + h / 2, .02), T(-w / 2, y + h / 2, .02), [1, 1, 1], [1, 0], uv); };
    R.need(s0 + L + 200); for (const c of R.curves) {
      const ws = c.s - 70, adv = clamp(Math.round(Math.sqrt(c.R * 9.81 * .30) * 2.237 / 5) * 5, 25, 50); if (c.R < 190 && ws >= s0 && ws < s0 + L && ws > 20) { sign(c.sgn > 0 ? 'right' : 'left', ws, 6.1, 1.05, 2.9); sign('s' + adv, ws, 6.1, .52, 2.02, 0); }
      if (c.R < 125) for (let s = c.s + 6; s < c.end; s += 16) if (s >= s0 && s < s0 + L) sign(c.sgn > 0 ? 'chevR' : 'chevL', s, -c.sgn * 5.9, .62, 1.75);
    }
    const mile = Math.floor((s0 + L) / 1609.34); if (mile > Math.floor(s0 / 1609.34)) { const k = ['town1', 'town2', 'town3', 'town4'][(mile + this.seed) & 3]; sign(k, mile * 1609.34 - 30 > s0 ? mile * 1609.34 - 30 : s0 + 4, 7.4, 3.5, 2.9, 2); }
    if (i % 17 === 9) sign(['moose', 'ice', 'speed', 'chains'][(i / 17 | 0) + this.seed & 3], s0 + 14, 6.3, (i / 17 | 0) + this.seed & 2 ? ((i / 17 | 0) + this.seed & 1 ? 1.9 : .8) : 1.05, 2.6);
    // a cabin set back in the trees, with holiday lights along the eaves
    if (cabin) { const T = at(s0 + 22, cs * 19), y0 = -.4, lg = [.13, .080, .045], B = (x, y, z, w, h, d, col, e) => { const c = T(x, y, z), k = new Geo(); k.box(0, 0, 0, w, h, d, col, e); const b = G.p.length / 3; for (let n = 0; n < k.p.length; n += 3) { const v = [k.p[n], k.p[n + 1], k.p[n + 2]]; G.p.push(c[0] + v[0] * c0 - v[2] * n0, c[1] + v[1], c[2] + v[0] * n0 + v[2] * c0); G.n.push(k.n[n] * c0 - k.n[n + 2] * n0, k.n[n + 1], k.n[n] * n0 + k.n[n + 2] * c0); } G.c.push(...k.c); G.e.push(...k.e); G.u.push(...k.u); G.i.push(...k.i.map((n) => n + b)); };
      for (let k = 0; k < 9; k++) { B(0, y0 + .2 + k * .32, 0, 7.2 + (k & 1) * .3, .30, 9.2 + (k & 1 ? 0 : .3), lg.map((v) => v * (.8 + r() * .4))); } const f = -cs; for (const [a, b] of [[-1, 0], [0, 1]]) { const h0 = y0 + 2.9, h1 = y0 + 5.0; for (const [t, col] of [[0, [.05, .035, .03]], [.34, [.82, .87, .94]]]) { const A = T(a * 4.4, a ? h0 + t : h1 + t, -5.4), C = T(b * 4.4, b ? h0 + t : h1 + t, -5.4), D2 = T(b * 4.4, b ? h0 + t : h1 + t, 5.4), E = T(a * 4.4, a ? h0 + t : h1 + t, 5.4); G.quad(A, E, D2, C, col); G.quad(A, C, D2, E, col); } } G.quad(T(-3.6, y0 + 2.9, 4.65), T(3.6, y0 + 2.9, 4.65), T(.02, y0 + 4.7, 4.65), T(-.02, y0 + 4.7, 4.65), lg); G.quad(T(3.6, y0 + 2.9, -4.65), T(-3.6, y0 + 2.9, -4.65), T(-.02, y0 + 4.7, -4.65), T(.02, y0 + 4.7, -4.65), lg);
      const win = [1, .56, .20]; for (const z of [-2.8, 2.6]) { B(f * 3.78, y0 + 1.7, z, .06, 1.15, 1.35, win, [0, 3.2]); B(f * 3.82, y0 + 1.7, z, .05, 1.2, .06, [.05, .03, .02]); B(f * 3.82, y0 + 1.7, z, .05, .06, 1.4, [.05, .03, .02]); } for (const x of [-1.5, 1.5]) B(x, y0 + 1.7, 4.78, 1.1, 1.1, .06, win, [0, 3.2]); B(f * 3.78, y0 + 1.25, -.1, .06, 2.0, .95, [.16, .035, .02]); B(1.4, y0 + 4.9, -2, .8, 1.8, .8, [.12, .10, .09]);
      const cols = [[1, .08, .05], [.1, 1, .2], [.15, .35, 1], [1, .6, .08]]; for (let k = 0; k <= 26; k++) { const z = -5.4 + k * .415; B(f * 4.42, y0 + 2.82 - .07 * Math.abs(Math.sin(k * .8)), z, .07, .07, .07, cols[k & 3], [0, 9]); } const w = T(f * 6, 1.6, 0); ch.lamps.push({ p: new THREE.Vector3(w[0] + O.x, w[1], w[2] + O.z), c: new THREE.Vector3(7, 3.7, 1.3), down: 0 }); R.pos(s0 + 22, cs * 19, q); ch.hit.push([q.x, q.z, 5.2, 2]); }
    const gm = new THREE.Mesh(G.build(), S.prop); gm.userData.own = 1; gm.layers.enable(3); g.add(gm); if (sg.p.length) { const m = new THREE.Mesh(sg.build(), S.sign); m.userData.own = 1; m.layers.enable(3); g.add(m); }
    this.group.add(g); return ch;
  }
  withInst(geo, l) { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'uv', 'aO']) g.setAttribute(k, geo.attributes[k]); const a = new Float32Array(l.length * 4); l.forEach((e, j) => a.set(e[1], j * 4)); g.setAttribute('aI', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = Infinity; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .5, 0), .6); return g; }
};
TB.CHUNK = L;
}
