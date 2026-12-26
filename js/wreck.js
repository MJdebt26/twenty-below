// What a crash sounds like from the driver's seat, built sample by sample: the blow through the frame, sheet metal folding, plastic and
// glass letting go, the truck dropping back onto its springs, then snow, loose parts and a leaking radiator.
// kind: 'tree', 'truck' or 'animal'. Returns [left, right].
TB.wreck = (sr, kind, seed = 1) => {
  const K = { tree: { metal: 1, blow: 1, glass: 1, wood: 1, snow: 1, scrape: 0, soft: 0 }, truck: { metal: 1.5, blow: 1.15, glass: 1.3, wood: 0, snow: .3, scrape: 1, soft: 0 }, animal: { metal: .45, blow: .8, glass: .7, wood: 0, snow: .25, scrape: 0, soft: 1 } }[kind];
  const r = TB.rng(seed * 7919 + kind.length), n = Math.round(sr * 3.4), L = new Float32Array(n), R = new Float32Array(n), W = 6.283185 / sr, ex = Math.exp, pick = (a, b) => a + (b - a) * r();
  const ss2 = (x, a, b) => TB.ss(a, b, x), out = (p) => [Math.cos((p + 1) * .7854), Math.sin((p + 1) * .7854)];
  // a struck part: a few notes that do not belong to one scale, dying at their own rates
  const ring = (t, f, dec, g, pan, parts = [1, 1.47, 2.09, 2.93]) => { const [gl, gr] = out(pan), i0 = t * sr | 0; for (const q of parts) { const fr = f * q * pick(.96, 1.04); if (fr > sr * .42) continue; const d = dec / Math.sqrt(q), m = Math.min(n - i0, d * 6 * sr | 0), c = 2 * Math.cos(fr * W), k = ex(-1 / (d * sr)), a = 1.9 * g / q ** .6 * pick(.5, 1); let y1 = 0, y2 = -Math.sin(fr * W), e = a; for (let i = 0; i < m; i++) { const y = y1; y1 = c * y1 - y2; y2 = y; const v = y * e * (i < 20 ? i / 20 : 1); e *= k; L[i0 + i] += v * gl; R[i0 + i] += v * gr; } } };
  // a burst of noise between two pitches
  const grit = (t, dec, lo, hi, g, pan, rise = .0006) => { const [gl, gr] = out(pan), i0 = t * sr | 0, m = Math.min(n - i0, (rise * 3 + dec * 6) * sr | 0), a = 1 - ex(-hi * W), b = 1 - ex(-lo * W), up = 1 - ex(-1 / (rise * sr)), dn = ex(-1 / (dec * sr)); let x1 = 0, x2 = 0, h = 0, e = 1, u = 0; const g1 = g * 2.1 / Math.sqrt(Math.max(.02, a - b * .5)); for (let i = 0; i < m; i++) { x1 += ((r() * 2 - 1) - x1) * a; x2 += (x1 - x2) * a; h += (x2 - h) * b; u += (1 - u) * up; e *= dn; const v = (x2 - h) * e * u * g1; L[i0 + i] += v * gl; R[i0 + i] += v * gr; } };
  // the blow itself, felt in the floor: a note that falls as the frame gives way
  const blow = (t, g, top = 82, low = 34, dec = .13) => { const i0 = t * sr | 0; let ph = 0; for (let i = 0; i < dec * 6 * sr && i0 + i < n; i++) { const q = i / sr; ph += W * (low * 1.35 + top * ex(-q / .030)); const v = g * .62 * (1 - ex(-q / .0016)) * ex(-q / dec) * (Math.sin(ph) + .45 * Math.sin(2.03 * ph) * ex(-q / .05) + .22 * Math.sin(3.4 * ph) * ex(-q / .025)); L[i0 + i] += v; R[i0 + i] += v; } };

  const t0 = .004; blow(t0, 1.5 * K.blow, K.soft ? 58 : 84, 33, K.soft ? .15 : .13); grit(t0, .050, 60, 420, 1.5 * K.blow, 0); grit(t0, .020, 300, 1700, .95 * (K.soft ? .5 : 1), -.15); if (!K.soft) grit(t0, .0065, 1500, 7000, .75, .1); else grit(t0 + .006, .035, 140, 700, .9, 0);
  // folding: sheets buckle one after another, fast at first. Each one snaps, then rings for a moment
  { const N = 95 * K.metal | 0; for (let i = 0; i < N; i++) { const t = t0 + .004 - Math.log(1 - r() * .985) * .115, a = ex(-t / .26) * (.10 + .55 * r() ** 3) * (.6 + .4 * K.metal), f = 170 * 2 ** (r() * 3.7), p = pick(-.7, .7); ring(t, f, pick(.010, .042) * (f < 500 ? 1.5 : 1), a * .50, p); grit(t, pick(.004, .018), 500, pick(1800, 5200), a * .62, p); } }
  // the crush underneath it all: a tearing roar whose loudness jumps about
  { const m = .75 * sr | 0, a1 = 1 - ex(-1500 * W), b1 = 1 - ex(-190 * W), c1 = 1 - ex(-3600 * W); for (const [B, o] of [[L, R], [R, L]]) { let x = 0, y = 0, h = 0, z = 0, am = 0, w = 0; const i0 = t0 * sr | 0; for (let i = 0; i < m; i++) { const q = i / sr; if (r() < 210 / sr) w = .25 + r() * r() * 1.5; w *= .9988; am += (w - am) * .02; x = r() * 2 - 1; y += (x - y) * a1; h += (y - h) * b1; z += ((x - y) - z) * c1; const v = ((y - h) * 2.1 + z * .32) * am * (1 - ex(-q / .004)) * ex(-q / (.12 + .05 * K.metal)) * K.metal ** .7 * 3.4; B[i0 + i] += v * .85; o[i0 + i] += v * .3; } } }
  // plastic and lamp glass: short, high, scattered
  for (let i = 0, N = 60 * K.glass | 0; i < N; i++) { const t = t0 + .020 - Math.log(1 - r() * .97) * .19, a = (.05 + .24 * r() ** 2) * ex(-t / .5), p = pick(-.9, .9); grit(t, pick(.0015, .008), 2400, 9000, a, p); if (r() < .6) ring(t, pick(2300, 6400), pick(.005, .022), a * .30, p, [1, 1.38, 1.83]); }
  // the windshield is two sheets with plastic between: it crunches, it does not tinkle
  for (const [t, a] of [[.046, .55], [.071, .34], [.118, .22]]) { grit(t, .010, 1100, 5200, a, .1); grit(t + .003, .040, 700, 2800, a * .45, 0); }
  if (K.wood) { for (const [t, a] of [[.012, .9], [.052, .5], [.19, .30], [.33, .22]]) { grit(t, .009, 500, 3000, a, .2); ring(t, pick(260, 420), .030, a * .40, .2, [1, 2.3, 3.9]); } for (let i = 0; i < 16; i++) { const t = .10 + r() * 1.0, a = .05 + .12 * r(); grit(t, pick(.003, .009), 900, 4200, a, pick(-.8, .8)); } }
  // dragged along the other truck
  if (K.scrape) { for (const [B, s] of [[L, .9], [R, .5]]) { let y = 0, h = 0, k1 = 0, k2 = 0, w = 0, am = 0; const c = 2 * Math.cos(760 * W) * .9965, d = .9965 ** 2; for (let i = .16 * sr | 0; i < 1.15 * sr; i++) { const q = i / sr; if (r() < 120 / sr) w = r(); am += (w - am) * .006; const x = (r() * 2 - 1) * am; y += (x - y) * .32; h += (y - h) * .05; const v = c * k1 - d * k2 + (y - h) * .10; k2 = k1; k1 = v; B[i] += ((y - h) * .9 + v * .35) * s * ss2(q, .16, .28) * ex(-(q - .16) / .30); } } }
  // back down onto the springs, twice
  blow(.31, .62 * K.blow, 38, 36, .10); grit(.31, .040, 70, 520, .50, 0); for (let i = 0; i < 9; i++) ring(.312 + r() * .05, pick(300, 1500), .020, .07, pick(-.6, .6)); blow(.62, .26, 26, 38, .08); grit(.62, .030, 90, 600, .22, .1);
  // snow: thrown up at once, then a branch-load landing on the roof
  grit(.03, .30, 260, 2600, .22 + .14 * K.snow, -.2, .09); if (K.wood) { grit(.86, .070, 60, 480, .55, 0, .012); grit(.86, .22, 300, 2200, .17, 0, .03); grit(1.02, .06, 60, 400, .26, .35, .012); }
  // loose things in the cab, a bumper hanging off, parts dropping on hard snow
  for (let i = 0; i < 7; i++) { const t = .42 + r() * r() * 1.7, a = .22 * ex(-t * .7) + .04, p = pick(-.7, .7); ring(t, pick(420, 1500), pick(.018, .050), a, p, [1, 1.62, 2.41, 3.3]); grit(t, .005, 900, 4200, a * .8, p); if (r() < .6) { ring(t + .09, pick(500, 1500), .02, a * .5, p); grit(t + .09, .004, 900, 4000, a * .4, p); } }
  // bent steel easing: it sticks and lets go, slower and slower
  { let t = 1.15; for (let i = 0; i < 26 * K.metal; i++) { const a = .055 * Math.sin(Math.PI * i / (26 * K.metal)); ring(t, 415 + i * 3.2, .016, a, -.25, [1, 2.17, 3.4]); t += (.021 + .0011 * i) * pick(.85, 1.2); } }
  if (!K.soft) { const a1 = 1 - ex(-6200 * W); for (const B of [L, R]) { let y = 0, h = 0; for (let i = .55 * sr | 0; i < n; i++) { const q = i / sr, x = r() * 2 - 1; y += (x - y) * a1; h += (y - h) * .20; B[i] += (y - h) * .034 * ss2(q, .55, 1.3) * TB.ss(3.4, 2.3, q); } } }
  // overload the ears a little, soften the top as padding does, keep the peak in range
  let pk = 0; for (const B of [L, R]) { let y = 0, z = 0; const a = 1 - ex(-7200 * W); for (let i = 0; i < n; i++) { y += (Math.tanh(B[i] * 1.35) - y) * a; z += (y - z) * a; B[i] = z * .35 + y * .65; pk = Math.max(pk, Math.abs(B[i])); } } for (const B of [L, R]) for (let i = 0; i < n; i++) B[i] *= .97 / pk * Math.min(1, (n - i) / 2000); return [L, R];
};
