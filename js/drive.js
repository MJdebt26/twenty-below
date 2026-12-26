// Truck dynamics: 5.3 V8, six-speed, 2WD / Auto 4WD, tyres on packed snow.
{
const { clamp, mix, ss } = TB, R = .405, M = 2430, IZ = 5600, A = 1.70, B = 1.945, HC = .74, WB = A + B, G = 9.81, FD = 3.42;
const GEARS = [4.027, 2.364, 1.532, 1.152, .852, .667], TQ = [[500, 300], [1000, 370], [2000, 440], [3000, 480], [4100, 519], [5000, 495], [5600, 450], [6000, 380], [6300, 0]];
const torque = (n) => { for (let i = 1; i < TQ.length; i++) if (n < TQ[i][0]) { const [a, b] = TQ[i - 1], [c, d] = TQ[i]; return b + (d - b) * clamp((n - a) / (c - a), 0, 1); } return 0; };
// Upshift point in rpm against how hard the driver has lately been asking for power.
const UP = [[0, 1650], [.2, 1800], [.4, 2350], [.6, 3150], [.8, 4300], [1, 5700]], K = FD * 9.549, REDLINE = 5850;
const upAt = (p, g) => { let u = 5700; for (let i = 1; i < UP.length; i++) if (p <= UP[i][0]) { const [a, b] = UP[i - 1], [c, d] = UP[i]; u = b + (d - b) * (p - a) / (c - a); break; } return Math.max(u, 1300 * GEARS[g - 1] / GEARS[g]); };
// Downshift point in the current gear. Always well under where the last upshift landed, so it can't hunt.
const downAt = (p, g, braking) => { const st = GEARS[g - 2] / GEARS[g - 1]; return Math.max(braking ? 1200 : 1030, Math.min(mix(.52, .66, ss(.72, .95, p)) * upAt(p, g - 1), 4300) / st); };
TB.Truck = class {
  constructor() { this.four = 1; this.stab = 1; this.reset({ x: 0, z: 0, a: 0 }, 0, 1.9); }
  reset(p, s, d) { Object.assign(this, { x: p.x + Math.cos(p.a) * d, z: p.z + Math.sin(p.a) * d, yaw: p.a, vx: 0, vy: 0, r: 0, wf: 0, wr: 0, s, d, gear: 1, from: 1, shift: 0, shDur: .3, dem: 0, dwell: 9, lastDir: 0, demAt: 0, wantT: 0, wantDir: 0, man: false, gp: 0, rpm: 620, steer: 0, col: 0, cv: 0, st: 0, thr: 0, brk: 0, hb: 0, ax: 0, ay: 0, slip: 0, y: 0, vyy: 0, pitch: 0, roll: 0, vp: 0, vr: 0, rev: false, revT: 0, load: 0, surf: 0, fresh: true, thump: 0, hit: null, engineOn: 1 }); }
  update(dt, inp, road, hits) {
    const v = Math.hypot(this.vx, this.vy), sp = Math.max(Math.abs(this.vx), .1);
    // steering: keys ease in and out, the front wheels lean into a slide by themselves like a real caster does
    const lim = clamp(Math.atan(WB * .62 * G * 1.35 / Math.max(v * v, 1)) + .045, .07, .56), away = Math.abs(inp.steer) > Math.abs(this.st), rate = inp.analog ? 9 : away ? mix(.80, 2.6, ss(2, 10, v)) : mix(1.5, 4.2, ss(2, 10, v)); this.st += clamp(inp.steer - this.st, -rate * dt, rate * dt);
    const beta = this.vx > 3 ? Math.atan2(this.vy - B * this.r * (1 - ss(5, 12, v)), this.vx) : 0, want = this.st * lim + clamp(beta * (.72 + .20 * this.stab), -.42, .42); this.steer = TB.damp(this.steer, clamp(want, -.58, .58), 14, dt);
    // the steering wheel: a turn and a half each way, quicker near the middle, and no faster than arms (or a freely spinning rim) can go
    const ct = this.steer * (11 + 9.2 * Math.abs(this.steer)), w = 15; /* the wheel has weight: it gathers speed, and an arm can only turn it so fast */ this.cv = clamp((this.cv + (ct - this.col) * w * w * dt) / (1 + 2 * w * dt), -6.9, 6.9); this.want = ct; this.col += this.cv * dt;
    // pedals; holding the brake at a stop selects reverse
    let t = inp.throttle, b = inp.brake; if (this.rev) { if (inp.throttle > .1 && this.vx > -.6) this.rev = false; else { t = inp.brake; b = inp.throttle; } } else if (inp.brake > .1 && this.vx < .4) { this.revT += dt; if (this.revT > .30) { this.rev = true; this.revT = 0; } } else this.revT = 0;
    // a key is all or nothing, so holding it squeezes the pedal down: part way at once, the rest over a second or so
    if (inp.keys) { this.gp = t > 0 ? Math.min(1, Math.max(this.gp, mix(.62, .40, ss(2, 9, this.vx))) + dt * mix(.42, .30, ss(2, 9, this.vx))) : 0; t *= this.gp; }
    this.thr = TB.damp(this.thr, t, t > this.thr ? 9 : 12, dt); this.brk = TB.damp(this.brk, b, 12, dt); this.hb = inp.hand;
    this.transmission(dt, t, b);
    const n = Math.max(1, Math.ceil(dt * 720)), h = dt / n; for (let i = 0; i < n; i++) this.step(h, road);
    const L = road.locate(this.x, this.z, this.s); this.s = L.s; this.d = L.d; this.body(dt, road, L); this.collide(hits, dt);
  }
  // Six-speed automatic. It reads road speed (not wheelspin) and a slow memory of the pedal, wants a shift for a
  // moment before making it, and skips straight to the right gear on a kickdown.
  transmission(dt, t, b) {
    this.dwell += dt; const braking = b > .08, d = this.dem; this.dem += (t - d) * (1 - Math.exp(-dt * (t > d ? (t > .88 ? 7 : 2.2) : braking ? .9 : .32)));
    if (this.rev || !this.engineOn) { this.gear = this.from = 1; this.shift = 0; this.man = false; return; } if (this.shift > 0) return;
    const w = Math.min(Math.abs(this.four ? this.wr * .55 + this.wf * .45 : this.wr), (Math.abs(this.vx) + 1) / R * 1.04), at = (g) => w * GEARS[g - 1] * K, g = this.gear, n = at(g);
    if (this.man) { if (g > 1 && n < 900) this.change(g - 1); return; }
    let to = g; const p = t > .88 ? Math.max(t, this.dem) : this.dem, loose = this.kr > .22 || Math.abs(this.ay) > 3.6;
    if (g < 6 && n > upAt(p, g) && (!(braking || loose) || n > REDLINE - 150)) to = g + 1;
    else while (to > 1 && at(to) < downAt(p, to, braking) && at(to - 1) < 5000) to--;
    const dir = Math.sign(to - g); if (dir !== this.wantDir) { this.wantDir = dir; this.wantT = 0; } if (!dir) return; this.wantT += dt;
    const hard = p > .85, floored = p - this.demAt > .22; let wait, need;
    if (dir > 0) { need = hard ? .04 : .18; wait = n > 5500 ? .30 : this.lastDir < 0 ? 1.5 : t < .05 ? 1.5 : .85; }
    else { need = braking ? .10 : hard ? .12 : .32; wait = this.lastDir > 0 ? (floored || braking ? .5 : 1.4) : .55; }
    if (this.wantT >= need && this.dwell >= wait) this.change(to);
  }
  change(to) { this.from = this.gear; this.lastDir = Math.sign(to - this.gear); this.gear = to; this.shDur = this.shift = this.lastDir > 0 ? mix(.42, .24, this.dem) : mix(.42, .30, this.dem); this.demAt = this.dem; this.dwell = this.wantT = 0; this.wantDir = 0; this.shifted = this.lastDir; }
  // the +/- buttons on the shifter
  tap(dir) { if (this.rev) return false; const to = clamp(this.gear + dir, 1, 6), n = Math.abs(this.vx) / R * GEARS[to - 1] * K; this.man = true; if (to === this.gear || (dir < 0 && n > 5700) || (dir > 0 && to > 2 && n < 800)) return false; this.change(to); return true; }
  step(h, road) {
    const cd = Math.cos(this.steer), sd = Math.sin(this.steer), ad = Math.abs(this.d), off = ss(4.2, 5.6, ad), deep = ss(5.6, 8, ad), sp = Math.hypot(this.vx, this.vy);
    const mu = mix(mix(.66, .50, off), .40, deep), dF = M * HC * this.ax / WB, Nf = Math.max(1500, M * G * B / WB - dF), Nr = Math.max(1500, M * G * A / WB + dF);
    // drivetrain
    this.shift = Math.max(0, this.shift - h); const sk = this.shift > 0 ? ss(.22, 1, 1 - this.shift / this.shDur) : 1, ratio = this.rev ? -3.06 : mix(GEARS[this.from - 1], GEARS[this.gear - 1], sk), wd = this.four ? this.wr * .55 + this.wf * .45 : this.wr, geared = Math.abs(wd * ratio) * K;
    // torque converter: slips and multiplies off the line, locks up once cruising in the higher gears
    const lock = this.gear >= 3 && !this.rev && this.shift === 0 && this.dem < .8 && geared > 1050 ? 1 : 0; this.lock = (this.lock || 0) + (lock - (this.lock || 0)) * Math.min(1, h * 3);
    const stall = (620 + this.thr * 1500) * (1 - .92 * this.lock), target = Math.max(620, Math.pow(geared ** 4 + stall ** 4, .25)); this.rpm += (Math.min(target, 6150) - this.rpm) * Math.min(1, h * 20); if (!this.engineOn) this.rpm *= 1 - h * 3;
    let T = 0; if (this.engineOn) { T = torque(this.rpm) * this.thr * (1 + .85 * clamp(1 - 1.12 * geared / target, 0, 1)) - (1 - this.thr) * 62 * ss(700, 2200, this.rpm); if (this.rpm > REDLINE) T *= ss(6100, REDLINE, this.rpm); if (this.shift > 0) T *= this.lastDir > 0 ? mix(.45, .85, sk) : mix(.35, 1, sk * sk); }
    if (this.stab) { const k = Math.max(this.kr || 0, this.four ? this.kf || 0 : 0); T *= 1 - .80 * ss(.22, .55, k); }
    this.load = T > 0 ? this.thr : 0; const Tw = T * ratio * FD * .86, Tf = this.four ? Tw * .42 : 0, Tr = Tw - Tf;
    this.abs = this.brk * 5200 > .96 * mu * Nf * R && sp > 2.5; const bf = Math.min(this.brk * 5200, .96 * mu * Nf * R), br = Math.min(this.brk * 3000, .90 * mu * Nr * R) + (this.hb ? 9000 : 0);
    // tyres
    const tyre = (vl, vt, w, N) => { const q = Math.max(Math.abs(vl), 4), kx = (w * R - vl) / q, ky = -vt / q, s = Math.hypot(kx, ky) + 1e-6, F = mu * N * Math.sin(1.42 * Math.atan(8.5 * s)); return [F * kx / s, F * ky / s, s, kx]; };
    const vf = this.vy + A * this.r, vrr = this.vy - B * this.r, vlf = this.vx * cd + vf * sd, vtf = -this.vx * sd + vf * cd, f = tyre(vlf, vtf, this.wf, Nf), q = tyre(this.vx, vrr, this.wr, Nr);
    const spin = (w, T, F, br) => { let a = w + (T - F * R) / 7 * h; const d = br / 7 * h; return Math.abs(a) <= d ? 0 : a - Math.sign(a) * d; }; this.wf = spin(this.wf, Tf, f[0], bf); this.wr = spin(this.wr, Tr, q[0], br); this.kf = Math.abs(f[3]); this.kr = Math.abs(q[3]); this.slip = Math.max(f[2], q[2]);
    const sl = Math.min(1, sp / 1.5), g = road.g !== undefined ? (road.y[Math.floor(this.s) + 1] - road.y[Math.floor(this.s)]) || 0 : 0;
    const drag = .48 * sp * this.vx + this.vx * (14 + 420 * off + 900 * deep) + Math.sign(this.vx) * (220 + 1100 * off + 2600 * deep) * sl;
    const X = f[0] * cd - f[1] * sd + q[0] - drag - M * G * g * Math.cos(this.yaw - (road.a[Math.floor(this.s)] || 0)), Y = f[0] * sd + f[1] * cd + q[1] - this.vy * (300 * off + 1500 * deep) - Math.sign(this.d) * M * 1.1 * ss(4.4, 5.6, ad) * ss(.5, 3, sp) * Math.cos(this.yaw - road.a[Math.floor(this.s)]);
    const ax = X / M, ay = Y / M; this.vx += (ax + this.vy * this.r) * h; this.vy += (ay - this.vx * this.r) * h; let yawT = A * (f[1] * cd + f[0] * sd) - B * q[1] - this.r * 900;
    if (this.stab && sp > 6) { const ref = clamp(this.vx * this.st * .11, -.62 * G / sp, .62 * G / sp); yawT -= IZ * 1.5 * (this.r - ref) * ss(.04, .22, Math.abs(Math.atan2(this.vy, Math.max(this.vx, 3)))); }
    this.r += yawT / IZ * h; if (sp < .6 && this.thr < .03) { this.vx *= 1 - h * 4; this.vy *= 1 - h * 8; this.r *= 1 - h * 8; }
    this.ax += (ax - this.ax) * Math.min(1, h * 12); this.ay += (ay - this.ay) * Math.min(1, h * 12);
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw); this.x += (s * this.vx + c * this.vy) * h; this.z += (-c * this.vx + s * this.vy) * h; this.yaw += this.r * h; this.off = off; this.deep = deep;
  }
  body(dt, road, L) {
    const da = this.yaw - L.p.a, c = Math.cos(da), s = Math.sin(da), H = (f, r) => road.at(Math.max(0, L.s + f * c - r * s), this._q || (this._q = {})).y + road.h(Math.max(0, L.s + f * c - r * s), L.d + f * s + r * c);
    const a = H(1.82, -.86), b = H(1.82, .86), e = H(-1.82, -.86), f = H(-1.82, .86), y = (a + b + e + f) / 4, p = Math.atan2((a + b - e - f) / 2, 3.645) + clamp(this.ax * .0085, -.07, .05), ro = Math.atan2((a + e - b - f) / 2, 1.72) + clamp(this.ay * .0105, -.08, .08);
    if (this.fresh) { this.y = y; this.pitch = p; this.roll = ro; this.fresh = false; this.vyy = this.vp = this.vr = 0; }
    const n = 3, h = dt / n; for (let i = 0; i < n; i++) { this.vyy += ((y - this.y) * 150 - this.vyy * 13) * h; this.y += this.vyy * h; this.vp += ((p - this.pitch) * 92 - this.vp * 8.5) * h; this.pitch += this.vp * h; this.vr += ((ro - this.roll) * 78 - this.vr * 7.5) * h; this.roll += this.vr * h; }
    this.bump = Math.abs(this.vyy) + Math.abs(this.vr) * .8;
  }
  collide(hits, dt) {
    this.hit = null; const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    for (const o of hits) { const dx = o[0] - this.x, dz = o[1] - this.z; if (dx * dx + dz * dz > 90) continue; const lf = dx * s - dz * c, lr = dx * c + dz * s, qf = clamp(lf, -2.95, 2.75), qr = clamp(lr, -.98, .98), ex = lf - qf, er = lr - qr, d = Math.hypot(ex, er); if (d >= o[2]) continue;
      let nf = ex, nr = er; if (d < 1e-4) { nf = lf > 0 ? 1 : -1; nr = 0; } else { nf /= d; nr /= d; } const rel = this.vx * nf + this.vy * nr - (o[4] || 0) * (s * nf * 0 + nf), pen = o[2] - d; this.x -= (s * nf + c * nr) * pen; this.z -= (-c * nf + s * nr) * pen; const cl = this.vx * nf + this.vy * nr + (o[5] || 0); if (cl <= 0) continue;
      const soft = o[3] === 1 ? .35 : 1, j = Math.max(0, this.vx * nf + this.vy * nr) * 1.18 * soft; this.vx -= nf * j; this.vy -= nr * j; this.r += (qf * nr - qr * nf) * -j * .16; if (soft === 1) { this.wf = this.wr = this.vx / R; } if (!this.hit || cl * soft > this.hit.v) this.hit = { v: cl * soft, f: qf, r: qr, kind: o[3] }; }
  }
};
}
