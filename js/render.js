// One frame: headlight shadows, mirror, main view, light shafts, fog, snow, windshield, bloom, grade.
TB.Renderer = class {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!TB.debug }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.info.autoReset = false;
    if (TB.debug) { TB.errs = []; r.debug.onShaderError = (gl, p, v, f) => { for (const q of [v, f]) if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) { const l = gl.getShaderInfoLog(q), n = +(/0:(\d+)/.exec(l) || [])[1]; TB.errs.push(l.slice(0, 200) + ' >> ' + gl.getShaderSource(q).split('\n')[n - 1]?.slice(0, 200)); } }; }
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, .04, 900); this.cam.layers.enable(1); this.cam.layers.enable(2); this.cam.matrixAutoUpdate = true;
    this.mcam = new THREE.PerspectiveCamera(26, 2.6, .05, 400); this.mcam.layers.enable(2); this.scam = new THREE.PerspectiveCamera(40, 2, .5, 140); this.scam.layers.set(3);
    const U = TB.U, HF = THREE.HalfFloatType; U.uNz.value = TB.noiseTexture();
    this.sh = new THREE.WebGLRenderTarget(1536, 768, { depthTexture: new THREE.DepthTexture(1536, 768, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); U.uHS.value = this.dummy = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.dummy.needsUpdate = true;
    this.mir = new THREE.WebGLRenderTarget(1152, 442, { type: HF, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.env = new THREE.WebGLRenderTarget(512, 256, { type: HF, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.fs = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.fs.frustumCulled = false; this.fsc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.fss = new THREE.Scene(); this.fss.add(this.fs);
    const cam2 = { value: new THREE.Vector2(.04, 900) }, ip = { value: new THREE.Matrix4() }, cw = { value: new THREE.Matrix4() }, dep = { value: null }, res = this.res = { value: new THREE.Vector2(1, 1) }; this.full = { value: new THREE.Vector2(1, 1) }; this.common = { ip, cw, dep };
    const ray = { uDepth: dep, uIP: ip, uCW: cw, uCam: cam2 };
    this.vol = TB.volumePass(ray); this.fog = TB.fogPass({ ...ray, uSrc: { value: null }, uVol: { value: null }, uVR: { value: new THREE.Vector2() } }); this.copy = TB.copyPass({ uSrc: { value: null } }); this.sharp = TB.sharpPass({ uSrc: { value: null }, uPx: { value: new THREE.Vector2() }, uK: { value: 0 } });
    this.down = TB.downPass({ uSrc: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } }); this.up = TB.upPass({ uSrc: { value: null }, uAdd: { value: null }, uPx: { value: new THREE.Vector2() }, uW: { value: 1 } });
    this.final = TB.finalPass({ uSrc: { value: null }, uBl: { value: null }, uRes: this.full, uExp: { value: 1.35 }, uCrash: { value: 0 }, uFade: { value: 1 }, uBlur: { value: 0 } });
    this.glassScene = new THREE.Scene(); this.glassScene.matrixWorldAutoUpdate = false; this.glass = TB.glassMat(); Object.assign(this.glass.uniforms, { uDepth: dep, uRes: res }); this.flakes = TB.flakeMat(); Object.assign(this.flakes.uniforms, { uDepth: dep, uRes: res });
    this.flakeScene = new THREE.Scene(); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const N = 14000, a = new Float32Array(N * 4), rnd = TB.rng(5); for (let i = 0; i < a.length; i++) a[i] = rnd(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N; const m = new THREE.Mesh(g, this.flakes); m.frustumCulled = false; this.flakeScene.add(m);
    this.scene.add(this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), TB.skyMat())); this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scale = 1; this.rts = []; this.frame = 0;
  }
  setGlass(geo, root) { const m = new THREE.Mesh(geo, this.glass); m.frustumCulled = false; m.matrixAutoUpdate = false; this.glassMesh = m; this.glassRoot = root; this.glassScene.add(m); }
  setCab(cab) { this.cab = cab; const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.sharp); m.frustumCulled = false; m.renderOrder = -100; m.name = 'world'; this.back = m; cab.inside.add(m); }
  size(w, h, dpr) {
    this.css = [w, h, dpr]; const W = Math.max(2, Math.round(w * dpr * this.scale)), H = Math.max(2, Math.round(h * dpr * this.scale)), FW = Math.max(2, Math.round(w * dpr)), FH = Math.max(2, Math.round(h * dpr)); if (this.W === W && this.H === H && this.FW === FW && this.FH === FH) return; this.W = W; this.H = H; if (this.FW !== FW || this.FH !== FH) { this.FW = FW; this.FH = FH; this.r.setPixelRatio(1); this.r.setSize(FW, FH, false); this.full.value.set(FW, FH); } this.rts.forEach((t) => { t.depthTexture?.dispose(); t.dispose(); });
    const HF = THREE.HalfFloatType, mk = (w, h, o = {}) => { const t = new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: HF, depthBuffer: false, ...o }); this.rts.push(t); return t; }; this.rts = [];
    this.main = mk(W, H, { depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); this.a = mk(W, H); this.b = mk(W, H); this.c = mk(FW, FH, { depthBuffer: true, samples: FW * FH > 4.5e6 ? 2 : 4 }); this.v = mk(W >> 1, H >> 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.bl = []; this.bu = []; for (let i = 1; i <= 6; i++) { this.bl.push(mk(FW >> i, FH >> i)); if (i < 6) this.bu.push(mk(FW >> i, FH >> i)); }
    this.common.dep.value = this.main.depthTexture; this.res.value.set(W, H); this.fog.uniforms.uVR.value.set(2 / W, 2 / H);
  }
  pass(m, t) { this.fs.material = m; this.r.setRenderTarget(t); this.r.render(this.fss, this.fsc); }
  render() {
    const { r, scene, cam } = this, U = TB.U; if (!this.main) return; r.info.reset(); this.frame++; scene.updateMatrixWorld(); cam.updateMatrixWorld();
    // headlight shadow
    U.uPass.value = 2; U.uHS.value = this.dummy; const s = this.scam; s.position.copy(U.uHP.value); s.up.copy(U.uHU.value); s.lookAt(s.position.clone().add(U.uHF.value)); s.updateMatrixWorld(); r.setRenderTarget(this.sh); r.setClearColor(0, 1); r.clear(); r.render(scene, s); U.uHM.value.multiplyMatrices(s.projectionMatrix, s.matrixWorldInverse); U.uHS.value = this.sh.depthTexture;
    // mirror, every other frame
    if (this.frame % 2 || this.frame < 4) { U.uPass.value = 1; const e = U.uEye.value.clone(), hi = U.uHI.value; U.uEye.value.copy(this.mcam.position); this.mcam.updateMatrixWorld(); r.setRenderTarget(this.mir); r.clear(); r.render(scene, this.mcam); U.uEye.value.copy(e); U.uHI.value = hi; }
    U.uPass.value = 0; U.uEye.value.copy(cam.position); r.setRenderTarget(this.main); r.clear(); const cab = this.cab; if (cab) { cab.mask(true); this.back.visible = false; cab.cabin.matrixWorldNeedsUpdate = true; r.render(cab.inside, cam); cab.mask(false); this.back.visible = true; } r.render(scene, cam);
    this.common.ip.value.copy(cam.projectionMatrixInverse); this.common.cw.value.copy(cam.matrixWorld);
    this.pass(this.vol, this.v); this.fog.uniforms.uSrc.value = this.main.texture; this.fog.uniforms.uVol.value = this.v.texture; this.pass(this.fog, this.a);
    r.render(this.flakeScene, cam); this.copy.uniforms.uSrc.value = this.a.texture; this.pass(this.copy, this.b);
    if (this.glassMesh) { this.glass.uniforms.uSrc.value = this.a.texture; this.glassMesh.matrixWorld.copy(this.glassRoot.matrixWorld); r.render(this.glassScene, cam); }
    // the world may be drawn smaller; the cab is always drawn at full size on top of it
    this.sharp.uniforms.uSrc.value = this.b.texture; this.sharp.uniforms.uPx.value.set(1 / this.W, 1 / this.H); this.sharp.uniforms.uK.value = this.W < this.FW ? 1 : 0;
    if (cab) { this.copy.uniforms.uSrc.value = this.a.texture; this.pass(this.copy, this.env); cab.uniforms.uEnv.value = this.env.texture; cab.uniforms.uMir.value = this.mir.texture; r.setRenderTarget(this.c); r.clear(); r.render(cab.inside, cam); } else this.pass(this.sharp, this.c);
    let src = this.c; this.bl.forEach((t, i) => { this.down.uniforms.uSrc.value = src.texture; this.down.uniforms.uPx.value.set(1 / src.width, 1 / src.height); this.down.uniforms.uFirst.value = i ? 0 : 1; this.pass(this.down, t); src = t; });
    for (let i = 4; i >= 0; i--) { const u = this.up.uniforms; u.uSrc.value = src.texture; u.uAdd.value = this.bl[i].texture; u.uPx.value.set(1 / src.width, 1 / src.height); u.uW.value = .95; this.pass(this.up, this.bu[i]); src = this.bu[i]; }
    this.final.uniforms.uSrc.value = this.c.texture; this.final.uniforms.uBl.value = src.texture; this.pass(this.final, null);
  }
};
