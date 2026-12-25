// Small helpers everything else leans on.
window.TB = {
  rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
  clamp: (v, a, b) => Math.min(b, Math.max(a, v)), mix: (a, b, t) => a + (b - a) * t,
  ss(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); },
  damp: (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt),
};

// Graphics levels, heaviest first. px: most pixels the cab is drawn at. lo/hi: how far the road's sharpness may move by itself.
TB.LEVELS = [
  { name: 'High', dpr: 3, px: 5.2e6, wdpr: 2, wpx: 3.8e6, lo: .7, hi: 1, start: .85, ms: 4, cms: 4, NL: 8, vol: 22, vdiv: 2, mir: [1536, 590], mms: 4, mev: 2, sh: 1536, snow: 14000, ahead: 260, dens: 1, tex: 1, scr: .12, fps: 60 },
  { name: 'Medium', dpr: 3, px: 2.7e6, wdpr: 1.5, wpx: 1.8e6, lo: .55, hi: 1, start: .68, ms: 4, cms: 4, NL: 6, vol: 14, vdiv: 2, mir: [1024, 393], mms: 2, mev: 2, sh: 1024, snow: 9000, ahead: 260, dens: .85, tex: 1, scr: .16, fps: 60 },
  { name: 'Low', dpr: 2, px: 1.7e6, wdpr: 1.5, wpx: 1.0e6, lo: .5, hi: .85, start: .65, ms: 2, cms: 2, NL: 4, vol: 9, vdiv: 3, mir: [768, 295], mms: 0, mev: 3, sh: 768, snow: 4500, ahead: 220, dens: .6, tex: 1, scr: .3, fps: 60 },
  { name: 'Lite', dpr: 1.5, px: .95e6, wdpr: 1, wpx: .62e6, lo: .45, hi: .8, start: .65, ms: 2, cms: 2, NL: 4, vol: 6, vdiv: 4, mir: [384, 147], mms: 0, mev: 4, sh: 512, snow: 2200, ahead: 180, dens: .4, tex: .5, scr: .5, fps: 30 },
];
// a first guess from what the browser says about the computer; a short speed test then settles it
TB.guessLevel = (gpu) => {
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4, phone = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 900;
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu)) return 3;
  if (mem <= 2 || cores <= 2) return 3;
  if (mem <= 4 || cores <= 4 || phone || /intel.*(hd|uhd|gma)|mali|powervr|adreno.*[2-6]\d\d|radeon.*(r[2-5]|vega [23568]\b)|geforce.*(gt |mx|[4-9]\d\dm)/i.test(gpu)) return 2;
  return 1;
};
// how far each wiper swings, in radians from the foot of the glass: driver's, passenger's
TB.WIPE = ['1.65', '2.12'];
