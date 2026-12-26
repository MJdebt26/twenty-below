// One frame: headlight shadows, mirror, main view, light shafts, fog, snow, windshield, bloom, grade.
TB.Renderer = class {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!TB.debug }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.info.autoReset = false;
    if (TB.debug) { TB.errs = []; r.debug.onShaderError = (gl, p, v, f) => { for (const q of [v, f]) if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) { const l = gl.getShaderInfoLog(q), n = +(/0:(\d+)/.exec(l) || [])[1]; TB.errs.push(l.slice(0, 200) + ' >> ' + gl.getShaderSource(q).split('\n')[n - 1]?.slice(0, 200)); } }; }
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, .04, 900); this.cam.layers.enable(1); this.cam.layers.enable(2); this.cam.matrixAutoUpdate = true;
    this.mcam = new THREE.PerspectiveCamera(26, 2.6, .05, 900); this.mcam.layers.enable(2); this.scam = new THREE.PerspectiveCamera(40, 2, .5, 140); this.scam.layers.set(3);
    const U = TB.U; U.uNz.value = TB.noiseTexture(); const gl = r.getContext(), di = gl.getExtension('WEBGL_debug_renderer_info'); this.gpu = String(gl.getParameter(di ? di.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); this.level = 0;
    // packed colour: same range as half floats in half the memory
    this.CF = gl.getExtension('EXT_color_buffer_float') ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : { type: THREE.HalfFloatType };
    U.uHS.value = this.dummy = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.dummy.needsUpdate = true;
    this.fixed();
    this.fs = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.fs.frustumCulled = false; this.fsc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.fss = new THREE.Scene(); this.fss.add(this.fs);
    const cam2 = { value: new THREE.Vector2(.04, 900) }, ip = { value: new THREE.Matrix4() }, cw = { value: new THREE.Matrix4() }, dep = { value: null }, res = this.res = { value: new THREE.Vector2(1, 1) }; this.full = { value: new THREE.Vector2(1, 1) }; this.common = { ip, cw, dep };
    const ray = { uDepth: dep, uIP: ip, uCW: cw, uCam: cam2 };
    this.vol = TB.volumePass(ray); this.fog = TB.fogPass({ ...ray, uSrc: { value: null }, uVol: { value: null }, uVR: { value: new THREE.Vector2() } }); this.motion = TB.motionPass({ ...ray }); this.copy = TB.copyPass({ uSrc: { value: null } }); this.sharp = TB.sharpPass({ uSrc: { value: null }, uPx: { value: new THREE.Vector2() }, uK: { value: 0 } });
    this.down = TB.downPass({ uSrc: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } }); this.up = TB.upPass({ uSrc: { value: null }, uAdd: { value: null }, uPx: { value: new THREE.Vector2() }, uW: { value: 1 } });
    this.final = TB.finalPass({ uSrc: { value: null }, uBl: { value: null }, uRes: this.full, uExp: { value: 1.35 }, uCrash: { value: 0 }, uFade: { value: 1 }, uBlur: { value: 0 }, uSh: { value: .3 } });
    this.glassScene = new THREE.Scene(); this.glassScene.matrixWorldAutoUpdate = false; this.glass = TB.glassMat(); Object.assign(this.glass.uniforms, { uDepth: dep, uRes: res }); this.flakes = TB.flakeMat(); Object.assign(this.flakes.uniforms, { uDepth: dep, uRes: res });
    this.flakeScene = new THREE.Scene(); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const N = TB.LEVELS[0].snow, a = new Float32Array(N * 4), rnd = TB.rng(5); for (let i = 0; i < a.length; i++) a[i] = rnd(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N; const m = new THREE.Mesh(g, this.flakes); m.frustumCulled = false; this.flakeScene.add(m); this.snow = g; this.snowMesh = m;
    { const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', g.attributes.position); q.setIndex(g.index); q.setAttribute('aI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: TB.NL + 2 }, (_, i) => i), 1)); q.instanceCount = TB.NL + 2; const M = TB.glareMat(); Object.assign(M.uniforms, { uDepth: dep, uRes: res }); const o = new THREE.Mesh(q, M); o.frustumCulled = false; o.renderOrder = 2; this.flakeScene.add(o); this.glare = o; }
    this.scene.add(this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), TB.skyMat())); this.sky.frustumCulled = false; this.sky.renderOrder = 10; this.scale = 1; this.cabK = 1; this.rts = []; this.frame = 0;
  }
  // targets whose size depends on the level alone
  fixed() {
    const Q = TB.LEVELS[this.level]; for (const t of [this.sh, this.mir, this.env]) { t?.depthTexture?.dispose(); t?.dispose(); }
    this.sh = new THREE.WebGLRenderTarget(Q.sh, Q.sh / 2, { depthTexture: new THREE.DepthTexture(Q.sh, Q.sh / 2, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.mir = new THREE.WebGLRenderTarget(...Q.mir, { ...this.CF, samples: Q.mms, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.env = new THREE.WebGLRenderTarget(Q.tex < 1 ? 256 : 512, Q.tex < 1 ? 128 : 256, { ...this.CF, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.since = 9;
  }
  // switch level: every shader is rebuilt with shorter or longer loops, every buffer with a new size
  setLevel(n) {
    this.level = n; const Q = TB.LEVELS[n]; this.fixed(); this.W = this.FW = 0; this.snow.instanceCount = Q.snow; this.scale = Q.start; this.cabK = 1;
    const seen = new Set(), fix = (m) => { if (!m || seen.has(m) || !m.isShaderMaterial) return; seen.add(m); if (m.defines?.LITE === n) return; m.defines = { ...m.defines, LITE: n }; m.needsUpdate = true; };
    for (const s of [this.scene, this.cab?.inside, this.glassScene, this.flakeScene]) s?.traverse((o) => fix(o.material)); for (const k in TB.shared || {}) fix(TB.shared[k]); for (const m of [this.vol, this.fog, this.motion, this.copy, this.sharp, this.down, this.up, this.final]) fix(m);
  }
  // how fast is this graphics chip? One small, heavy picture drawn a few times: milliseconds, after a short run-up so it is awake
  bench() {
    const gl = this.r.getContext(), m = new THREE.RawShaderMaterial({ vertexShader: 'attribute vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;uniform float k;void main(){vec2 p=gl_FragCoord.xy*.013+k;vec3 c=vec3(0.);for(int i=0;i<60;i++){vec2 q=p*(1.+float(i)*.07);vec2 f=fract(sin(vec2(dot(q,vec2(12.98,78.2)),dot(q,vec2(39.3,11.1))))*437.5);c+=pow(abs(vec3(f,f.x*f.y)),vec3(2.2))*exp(-f.y);}gl_FragColor=vec4(c/60.,1.);}', uniforms: { k: { value: 0 } }, depthTest: false }), t = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false }), b = new Uint8Array(4);
    const go = (n) => { const t0 = performance.now(); for (let i = 0; i < n; i++) { m.uniforms.k.value = i; this.pass(m, t); } this.r.readRenderTargetPixels(t, 0, 0, 1, 1, b); return (performance.now() - t0) / n; }; go(1); const t0 = performance.now(); let best = go(4); while (performance.now() - t0 < 70) best = Math.min(best, go(4)); t.dispose(); m.dispose(); this.r.setRenderTarget(null); return best;
  }
  // hand every shader to the graphics driver at once, so it can prepare them side by side while the page gets on with other things
  kick() {
    const r = this.r, g = this.fs.geometry, all = new THREE.Scene(); for (const m of [this.vol, this.fog, this.motion, this.copy, this.sharp, this.down, this.up, this.final]) all.add(new THREE.Mesh(g, m));
    r.setRenderTarget(this.main); for (const s of [this.scene, this.cab?.inside, this.glassScene, this.flakeScene, all]) if (s) r.compile(s, this.cam); r.setRenderTarget(null);
  }
  // wait for them without freezing the page, draw everything once, then wait for the chip to finish that too. on: progress, 0 to 1
  async warm(draw, on = () => {}) {
    const { r } = this, gl = r.getContext(), P = r.info.programs, nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), t0 = performance.now(); this.kick();
    for (let n = 0; n < P.length && performance.now() - t0 < 40000;) { await nap(16); n = P.filter((p) => p.isReady()).length; on(n / P.length * .6); }
    let t = performance.now(); for (const p of P) { try { p.getUniforms(); p.getAttributes(); } catch {} if (performance.now() - t > 12) { await nap(0); t = performance.now(); } } on(.65);
    draw(); const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let k = 0, t1 = performance.now(); s && performance.now() - t1 < 30000 && gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED; k++) { await nap(16); on(.65 + .35 * (1 - Math.exp(-k / 60))); } gl.deleteSync(s); on(1);
  }
  setGlass(geo, root) { const m = new THREE.Mesh(geo, this.glass); m.frustumCulled = false; m.matrixAutoUpdate = false; this.glassMesh = m; this.glassRoot = root; this.glassScene.add(m); }
  setCab(cab) { this.cab = cab; const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.sharp); m.frustumCulled = false; m.renderOrder = -100; m.name = 'world'; this.back = m; cab.inside.add(m); }
  size(w, h, dpr) {
    const Q = TB.LEVELS[this.level], A = Math.max(1, w * h), wd = Math.min(dpr, Q.wdpr, Math.sqrt(Q.wpx / A)) * this.scale; this.dev = dpr; dpr = Math.min(dpr, Q.dpr, Math.sqrt(Q.px / A)) * this.cabK; this.css = [w, h, dpr]; const FW = Math.max(2, Math.round(w * dpr)), FH = Math.max(2, Math.round(h * dpr)), W = Math.min(FW, Math.max(2, Math.round(w * wd))), H = Math.min(FH, Math.max(2, Math.round(h * wd)));
    // the cab is drawn as sharp as the screen allows; the road behind it has its own, smaller size
    this.final.uniforms.uSh.value = this.dev > dpr * 1.05 ? .55 : .32; if (this.W === W && this.H === H && this.FW === FW && this.FH === FH) return; this.W = W; this.H = H; if (this.FW !== FW || this.FH !== FH) { this.FW = FW; this.FH = FH; this.r.setPixelRatio(1); this.r.setSize(FW, FH, false); this.full.value.set(FW, FH); } this.rts.forEach((t) => { t.depthTexture?.dispose(); t.dispose(); });
    const mk = (w, h, o = {}) => { const t = new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { ...this.CF, depthBuffer: false, ...o }); this.rts.push(t); return t; }; this.rts = [];
    this.main = mk(W, H, { depthBuffer: true, samples: Q.ms, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); this.a = mk(W, H); this.b = mk(W, H); this.c = mk(FW, FH, { depthBuffer: true, samples: Q.cms }); this.v = mk(Math.round(W / Q.vdiv), Math.round(H / Q.vdiv), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.bl = []; this.bu = []; for (let i = 1; i <= 6; i++) { this.bl.push(mk(FW >> i, FH >> i)); if (i < 6) this.bu.push(mk(FW >> i, FH >> i)); }
    this.common.dep.value = this.main.depthTexture; this.res.value.set(W, H); this.fog.uniforms.uVR.value.set(Q.vdiv / W, Q.vdiv / H);
  }
  pass(m, t) { this.fs.material = m; this.r.setRenderTarget(t); this.r.render(this.fss, this.fsc); }
  render() {
    const { r, scene, cam } = this, U = TB.U; if (!this.main) return; r.info.reset(); this.frame++; scene.updateMatrixWorld(); cam.updateMatrixWorld();
    // headlight shadow
    U.uPass.value = 2; U.uHS.value = this.dummy; const s = this.scam; s.position.copy(U.uHP.value); s.up.copy(U.uHU.value); s.lookAt(s.position.clone().add(U.uHF.value)); s.updateMatrixWorld(); r.setRenderTarget(this.sh); r.setClearColor(0, 1); r.clear(); r.render(scene, s); U.uHM.value.multiplyMatrices(s.projectionMatrix, s.matrixWorldInverse); U.uHS.value = this.sh.depthTexture;
    // mirror, every other frame
    if (++this.since >= TB.LEVELS[this.level].mev) { this.since = 0; U.uPass.value = 1; const e = U.uEye.value.clone(), hi = U.uHI.value; U.uEye.value.copy(this.mcam.position); this.mcam.updateMatrixWorld(); r.setRenderTarget(this.mir); r.clear(); r.render(scene, this.mcam); U.uEye.value.copy(e); U.uHI.value = hi; }
    U.uPass.value = 0; U.uEye.value.copy(cam.position); r.setRenderTarget(this.main); r.clear(); const cab = this.cab; if (cab) { cab.mask(true); this.back.visible = false; cab.cabin.matrixWorldNeedsUpdate = true; r.render(cab.inside, cam); cab.mask(false); this.back.visible = true; } r.render(scene, cam);
    this.common.ip.value.copy(cam.projectionMatrixInverse); this.common.cw.value.copy(cam.matrixWorld);
    this.pass(this.vol, this.v); this.fog.uniforms.uSrc.value = this.main.texture; this.fog.uniforms.uVol.value = this.v.texture; const mo = this.motion.uniforms, blur = mo.uShut.value > 0; this.pass(this.fog, blur ? this.b : this.a);
    if (blur) { mo.uSrc.value = this.b.texture; mo.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); mo.uPx.value.set(1 / this.W, 1 / this.H); this.pass(this.motion, this.a); }
    r.render(this.flakeScene, cam); this.copy.uniforms.uSrc.value = this.a.texture; this.pass(this.copy, this.b);
    if (this.glassMesh) { this.glass.uniforms.uSrc.value = this.a.texture; this.glassMesh.matrixWorld.copy(this.glassRoot.matrixWorld); r.render(this.glassScene, cam); }
    // the world may be drawn smaller; the cab is always drawn at full size on top of it
    this.sharp.uniforms.uSrc.value = this.b.texture; this.sharp.uniforms.uPx.value.set(1 / this.W, 1 / this.H); this.sharp.uniforms.uK.value = this.W < this.FW ? TB.clamp(1.9 - this.FW / this.W * .55, .15, .8) : 0;
    if (cab) { this.copy.uniforms.uSrc.value = this.a.texture; this.pass(this.copy, this.env); cab.uniforms.uEnv.value = this.env.texture; cab.uniforms.uMir.value = this.mir.texture; r.setRenderTarget(this.c); r.clear(); r.render(cab.inside, cam); } else this.pass(this.sharp, this.c);
    let src = this.c; this.bl.forEach((t, i) => { this.down.uniforms.uSrc.value = src.texture; this.down.uniforms.uPx.value.set(1 / src.width, 1 / src.height); this.down.uniforms.uFirst.value = i ? 0 : 1; this.pass(this.down, t); src = t; });
    for (let i = 4; i >= 0; i--) { const u = this.up.uniforms; u.uSrc.value = src.texture; u.uAdd.value = this.bl[i].texture; u.uPx.value.set(1 / src.width, 1 / src.height); u.uW.value = .95; this.pass(this.up, this.bu[i]); src = this.bu[i]; }
    this.final.uniforms.uSrc.value = this.c.texture; this.final.uniforms.uBl.value = src.texture; this.pass(this.final, null);
  }
};
