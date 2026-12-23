// Small helpers everything else leans on.
window.TB = {
  rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
  clamp: (v, a, b) => Math.min(b, Math.max(a, v)), mix: (a, b, t) => a + (b - a) * t,
  ss(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); },
  damp: (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt),
};
