// The little world everything happens on: an island of blocks for each land (grass and dirt, mushrooms, coral, lava,
// ice, crystals, temple pillars, the abyss, kelp on the deep sea floor, the hells' bones and fire), the monsters standing on it as their paintings (bobbing as they breathe,
// lunging to strike, flinching, fainting), bursts of each element, and the dice that tumble onto it.
import * as THREE from 'three';
import { ZONES, MON, ELEMENTS, art } from './data.js?v=31';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (k) => k * k * (3 - 2 * k);
const rnd = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const texCache = {};
function tex(url) { if (!texCache[url]) { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache[url] = t; } return texCache[url]; }

export class Stage {
  constructor(canvas) {
    const R = (this.R = new THREE.WebGLRenderer({ canvas, antialias: true }));
    R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.outputColorSpace = THREE.SRGBColorSpace; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x6a6a8a, 1.25); this.scene.add(this.hemi);
    const sun = (this.sun = new THREE.DirectionalLight(0xfff2dc, 1.7)); sun.position.set(-6, 12, 8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16 }); this.scene.add(sun);
    this.land = new THREE.Group(); this.scene.add(this.land); this.mons = []; this.fx = []; this.tw = []; this.t = 0; this.camT = null;
    this.clock = new THREE.Clock(); addEventListener('resize', () => this.resize()); this.resize();
    const loop = () => { requestAnimationFrame(loop); const dt = Math.min(0.05, this.clock.getDelta()); this.tick(dt); this.R.render(this.scene, this.cam); }; loop();
  }
  resize() { const w = innerWidth, h = innerHeight; this.R.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  // ---------------------------------------------------------------- the land
  // the open land or one land's fighting island: one shown at a time
  show(world) { this.land.visible = !world; if (this.worldG) this.worldG.visible = world; if (world) { const Z = ZONES[this.worldZone || 'meadow']; this.scene.background = new THREE.Color(Z.sky); this.scene.fog = new THREE.Fog(Z.sky, 26, 60); this.zid = null; } }
  setLand(zid) {
    this.land.visible = true; if (this.worldG) this.worldG.visible = false;
    if (this.zid === zid) return; this.zid = zid;
    const Z = ZONES[zid], G = this.land; for (const o of [...G.children]) G.remove(o);
    this.scene.background = new THREE.Color(Z.sky); this.scene.fog = new THREE.Fog(Z.sky, 45, 110);
    const dark = zid === 'mine' || zid === 'abyss' || zid === 'deepsea' || zid === 'inferno'; this.hemi.intensity = dark ? 0.9 : 1.25; this.sun.intensity = dark ? 0.9 : 1.7;
    const r = rnd(zid.length * 977 + zid.charCodeAt(0)), box = new THREE.BoxGeometry(1, 1, 1);
    const top = new THREE.MeshLambertMaterial({ color: Z.ground[0] }), side = new THREE.MeshLambertMaterial({ color: Z.ground[1] });
    const W = 26, D = 17, cells = [];
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
      const dx = (x - W / 2 + 0.5) / (W / 2), dz = (z - D / 2 + 0.5) / (D / 2), rr = dx * dx + dz * dz;
      if (rr > 1.05 + r() * 0.12) continue;
      const edge = rr > 0.7, h = edge ? (r() < 0.5 ? 0 : -1) : 0, deep = 2 + Math.floor((1 - rr) * 3);
      cells.push([x - W / 2 + 0.5, h, z - D / 2 + 0.5, deep]);
    }
    const mTop = new THREE.InstancedMesh(box, top, cells.length), mSide = new THREE.InstancedMesh(box, side, cells.reduce((a, c) => a + c[3], 0)), M = new THREE.Matrix4();
    let k = 0; cells.forEach(([x, h, z, deep], i) => { M.makeTranslation(x, h - 0.5, z); mTop.setMatrixAt(i, M); for (let d = 1; d <= deep; d++) { M.makeTranslation(x, h - 0.5 - d, z); mSide.setMatrixAt(k++, M); } });
    mTop.receiveShadow = true; mSide.receiveShadow = true; G.add(mTop, mSide);
    // the land's own things, kept off the middle where the fight is
    const spots = cells.filter(([x, h, z]) => h === 0 && (Math.abs(x) > 9.6 || z < -5.8) && Math.abs(z) < 7.5);
    const put = (fn, n) => { for (let i = 0; i < n && spots.length; i++) { const [x, , z] = spots.splice(Math.floor(r() * spots.length), 1)[0]; const o = fn(r); o.position.set(x, 0, z); o.rotation.y = Math.floor(r() * 4) * Math.PI / 2; G.add(o); } };
    put((rr) => DECO[Z.deco](rr), 14); put((rr) => DECO.small(rr, Z), 18);
    // motes in the air
    const pg = new THREE.BufferGeometry(), pp = []; for (let i = 0; i < 120; i++) pp.push((r() - 0.5) * 28, r() * 9, (r() - 0.5) * 20);
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: zid === 'inferno' ? 0xff8a3c : zid === 'deepsea' ? 0x9ae8ff : dark ? 0xc8a0ff : 0xffffff, size: 0.08, transparent: true, opacity: 0.7 })); pts.userData.drift = true; G.add(pts);
  }
  // ---------------------------------------------------------------- monsters
  clearMons() { for (const m of this.mons) { this.scene.remove(m.g); } this.mons = []; }
  addMon(id, x, z, { big = 1, side = 0 } = {}) {
    const B = MON[id], g = new THREE.Group(), mat = new THREE.SpriteMaterial({ map: tex(art(id)), transparent: true, alphaTest: 0.08 });
    const sp = new THREE.Sprite(mat), s = { N: 1.35, R: 1.5, SR: 1.7, SSR: 1.95, UR: 2.25 }[B.ra] * big;
    sp.center.set(0.5, 0.02); sp.scale.set(s, s, 1); g.add(sp);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.45 * s * 0.7, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; g.add(sh);
    if (B.ra === 'SSR' || B.ra === 'UR') { const ring = new THREE.Mesh(new THREE.RingGeometry(0.5 * s * 0.6, 0.62 * s * 0.6, 32), new THREE.MeshBasicMaterial({ color: B.ra === 'UR' ? 0xff7ac8 : 0xffd060, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring); g.userData.ring = ring; }
    g.position.set(x, 0, z); this.scene.add(g);
    const o = { id, g, sp, s, home: V(x, 0, z), ph: Math.random() * 6.28, side, alive: true, hit: 0, flashC: null, flashT: 0 };
    // the texture's own shape: the picture's width to height once it has loaded
    const fit = () => { const im = mat.map.image; if (im && im.width) sp.scale.set(s * Math.min(1.4, im.width / im.height), s, 1); else setTimeout(fit, 60); }; fit();
    this.mons.push(o); return o;
  }
  // ---------------------------------------------------------------- motion
  tween(dur, fn) { return new Promise((res) => this.tw.push({ t: 0, dur, fn, res })); }
  async lunge(o, to, { dur = 0.32 } = {}) {
    const from = o.home.clone(), mid = from.clone().lerp(to.home, 0.62); o.busy = true;
    await this.tween(dur * 0.55, (k) => { o.g.position.lerpVectors(from, mid, ease(k)); o.g.position.y = Math.sin(k * Math.PI) * 0.6; });
    return () => this.tween(dur * 0.6, (k) => { o.g.position.lerpVectors(mid, from, ease(k)); }).then(() => { o.busy = false; });
  }
  async hop(o, h = 0.5, dur = 0.35) { o.busy = true; await this.tween(dur, (k) => { o.g.position.y = Math.sin(k * Math.PI) * h; }); o.busy = false; }
  hurt(o, color = 0xffffff) { o.hit = 0.35; o.flashC = new THREE.Color(color); o.flashT = 0.25; }
  async faint(o) { o.alive = false; await this.tween(0.6, (k) => { o.sp.material.opacity = 1 - k; o.sp.position.y = -k * 0.3; o.sp.material.rotation = k * 0.6 * (o.side ? -1 : 1); }); o.g.visible = false; }
  // ---------------------------------------------------------------- bursts: sparks of an element's colour flying out, a ring, a flash
  burst(at, el, { n = 22, big = false } = {}) {
    const col = new THREE.Color(ELEMENTS[el] ? ELEMENTS[el].color : '#ffffff'), base = at.clone().add(V(0, 0.7, 0));
    const shape = { fire: 'up', water: 'splash', grass: 'swirl', bolt: 'zap', ice: 'shard', earth: 'rock', light: 'star', dark: 'smoke' }[el] || 'up';
    for (let i = 0; i < (big ? n * 2 : n); i++) {
      const geo = shape === 'rock' || shape === 'shard' ? new THREE.BoxGeometry(0.12, shape === 'shard' ? 0.3 : 0.12, 0.12) : new THREE.PlaneGeometry(0.16, 0.16);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col.clone().offsetHSL(0, 0, (Math.random() - 0.3) * 0.25), transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, blending: shape === 'smoke' || shape === 'rock' ? THREE.NormalBlending : THREE.AdditiveBlending }));
      const a = Math.random() * Math.PI * 2, sp = (big ? 4 : 2.6) * (0.4 + Math.random());
      const v = shape === 'up' ? V(Math.cos(a) * 0.8, 2.5 + Math.random() * 2, Math.sin(a) * 0.8) : shape === 'splash' ? V(Math.cos(a) * sp, 3 + Math.random() * 2, Math.sin(a) * sp) : shape === 'smoke' ? V(Math.cos(a) * 0.9, 1 + Math.random(), Math.sin(a) * 0.9) : V(Math.cos(a) * sp, (Math.random() - 0.2) * sp, Math.sin(a) * sp);
      m.position.copy(base); this.scene.add(m);
      this.fx.push({ m, v, life: 0.55 + Math.random() * 0.35, t: 0, grav: shape === 'splash' || shape === 'rock' ? 9 : shape === 'up' ? -1 : 0, spin: shape === 'swirl' ? a : null, grow: shape === 'smoke' ? 2.5 : 0 });
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.32, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    ring.position.copy(base); ring.lookAt(this.cam.position); this.scene.add(ring); this.fx.push({ m: ring, v: V(0, 0, 0), life: 0.4, t: 0, ring: big ? 7 : 4 });
    if (shape === 'zap') this.zap(base.clone().add(V(0, 4, 0)), base, col);
  }
  // a bolt from above: a jagged line
  zap(a, b, col) { const pts = []; for (let i = 0; i <= 8; i++) { const p = a.clone().lerp(b, i / 8); if (i % 8) p.add(V((Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.5)); pts.push(p); }
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: col, transparent: true })); this.scene.add(l); this.fx.push({ m: l, v: V(0, 0, 0), life: 0.25, t: 0 }); }
  // a shot from one to another: a glowing ball of the element
  shoot(from, to, el, dur = 0.3) {
    const col = new THREE.Color(ELEMENTS[el].color), m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshBasicMaterial({ color: col, transparent: true, blending: THREE.AdditiveBlending })); this.scene.add(m);
    const a = from.clone().add(V(0, 0.8, 0)), b = to.clone().add(V(0, 0.8, 0));
    return this.tween(dur, (k) => { m.position.lerpVectors(a, b, k); m.position.y += Math.sin(k * Math.PI) * 0.8; if (k >= 1) this.scene.remove(m); });
  }
  // where a point is on the screen (for the numbers that float up)
  screen(p) { const v = p.clone().project(this.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }
  // ---------------------------------------------------------------- the camera: where it is and looks, eased toward a new place
  look(pos, at, dur = 0.8) { this.camT = { from: this.cam.position.clone(), to: pos, a0: this.camAt ? this.camAt.clone() : at.clone(), a1: at, t: 0, dur }; }
  tick(dt) {
    this.t += dt;
    if (this.camT) { const c = this.camT; c.t = Math.min(c.dur, c.t + dt); const k = ease(c.t / c.dur); this.cam.position.lerpVectors(c.from, c.to, k); this.camAt = c.a0.clone().lerp(c.a1, k); if (c.t >= c.dur) this.camT = null; }
    if (this.orbit && !this.camT) { const a = this.t * 0.08; this.cam.position.set(Math.sin(a) * 13, 6.5, Math.cos(a) * 13); this.camAt = V(0, 0.8, 0); }
    if (this.camAt) this.cam.lookAt(this.camAt);
    for (const o of this.mons) {
      if (!o.alive) continue; const b = Math.sin(this.t * 3.2 + o.ph);
      if (!o.busy) o.g.position.y = Math.max(0, b) * 0.06;
      o.sp.scale.y = o.s * (1 + b * 0.035); if (o.hit > 0) { o.hit -= dt; o.sp.position.x = Math.sin(o.hit * 60) * 0.08; } else o.sp.position.x = 0;
      if (o.flashT > 0) { o.flashT -= dt; o.sp.material.color.copy(o.flashC).lerp(new THREE.Color(1, 1, 1), 1 - o.flashT / 0.25); } else o.sp.material.color.set(0xffffff);
      if (o.g.userData.ring) o.g.userData.ring.rotation.z += dt * 0.8;
    }
    for (const f of [...this.fx]) { f.t += dt; const k = f.t / f.life; f.m.position.addScaledVector(f.v, dt); if (f.grav) f.v.y -= f.grav * dt; if (f.spin != null) { f.spin += dt * 6; f.v.set(Math.cos(f.spin) * 2, f.v.y, Math.sin(f.spin) * 2); }
      if (f.ring) f.m.scale.setScalar(1 + k * f.ring); if (f.grow) f.m.scale.setScalar(1 + k * f.grow); if (f.m.material) f.m.material.opacity = Math.max(0, 1 - k); if (f.m.lookAt && !f.ring) f.m.lookAt(this.cam.position);
      if (k >= 1) { this.scene.remove(f.m); this.fx.splice(this.fx.indexOf(f), 1); } }
    for (const w of [...this.tw]) { w.t += dt; const k = Math.min(1, w.t / w.dur); w.fn(k); if (k >= 1) { this.tw.splice(this.tw.indexOf(w), 1); w.res(); } }
    for (const o of this.land.children) if (o.userData.drift) o.rotation.y += dt * 0.02;
    if (this.die) this.die.tick(dt);
    if (this.onTick) this.onTick(dt);
  }
}

// ---------------------------------------------------------------- the lands' things, of blocks
const L = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...o });
function blk(g, w, h, d, x, y, z, m) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y + h / 2, z); b.castShadow = true; b.receiveShadow = true; g.add(b); return b; }
export const DECO = {
  tree: (r) => { const g = new THREE.Group(), h = 1.2 + r() * 1.2; blk(g, 0.4, h, 0.4, 0, 0, 0, L(0x8a5a34)); const c = [0x4ab04a, 0x5ac85a, 0x3a9a44][Math.floor(r() * 3)]; blk(g, 1.6, 1.2, 1.6, 0, h, 0, L(c)); blk(g, 1.0, 0.7, 1.0, 0, h + 1.2, 0, L(c)); return g; },
  mushroom: (r) => { const g = new THREE.Group(), h = 1 + r() * 1.6; blk(g, 0.45, h, 0.45, 0, 0, 0, L(0xf0e6d0)); const c = [0xe04a4a, 0xa060e0, 0xf0a030][Math.floor(r() * 3)]; blk(g, 1.8, 0.5, 1.8, 0, h, 0, L(c)); blk(g, 1.2, 0.35, 1.2, 0, h + 0.5, 0, L(c)); for (let i = 0; i < 3; i++) blk(g, 0.22, 0.06, 0.22, (r() - 0.5) * 1.2, h + 0.5, (r() - 0.5) * 1.2, L(0xffffff)); return g; },
  coral: (r) => { const g = new THREE.Group(), c = [0xff7a9a, 0xff9a5a, 0xc87aff, 0x5ad0d0][Math.floor(r() * 4)]; for (let i = 0; i < 4; i++) blk(g, 0.22, 0.4 + r() * 1.2, 0.22, (r() - 0.5) * 0.8, 0, (r() - 0.5) * 0.8, L(c)); if (r() < 0.4) { blk(g, 0.15, 2.4, 0.15, 0.6, 0, 0.5, L(0x9a6a3a)); blk(g, 1.4, 0.1, 0.4, 0.6, 2.4, 0.5, L(0x4ab04a)); } return g; },
  lava: (r) => { const g = new THREE.Group(); if (r() < 0.5) { blk(g, 1, 0.08, 1, 0, 0, 0, L(0xff6a10, { emissive: 0xff4a00 })); } else { const h = 0.6 + r() * 1.6; blk(g, 0.9, h, 0.9, 0, 0, 0, L(0x3a2a2a)); blk(g, 0.3, 0.2, 0.3, 0, h, 0, L(0xff6a10, { emissive: 0xff4a00 })); } return g; },
  ice: (r) => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const b = blk(g, 0.4, 0.6 + r() * 1.6, 0.4, (r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7, L(0xbfeaff, { transparent: true, opacity: 0.82, emissive: 0x204060 })); b.rotation.z = (r() - 0.5) * 0.4; } return g; },
  crystal: (r) => { const g = new THREE.Group(), c = [0xb07cff, 0x7ad0ff, 0xff7ad0][Math.floor(r() * 3)]; for (let i = 0; i < 3; i++) { const b = blk(g, 0.35, 0.8 + r() * 1.6, 0.35, (r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7, L(c, { emissive: new THREE.Color(c).multiplyScalar(0.45) })); b.rotation.set((r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5); } return g; },
  pillar: (r) => { const g = new THREE.Group(), h = 2 + r() * 2.5; blk(g, 1, 0.3, 1, 0, 0, 0, L(0xe8e0c8)); blk(g, 0.6, h, 0.6, 0, 0.3, 0, L(0xf8f4e8)); if (r() < 0.6) blk(g, 1, 0.3, 1, 0, h + 0.3, 0, L(0xe8c860)); return g; },
  abyss: (r) => { const g = new THREE.Group(); const h = 0.8 + r() * 2.4; blk(g, 0.8, h, 0.8, 0, 0, 0, L(0x2a2038)); if (r() < 0.6) { const b = blk(g, 0.3, 0.3, 0.3, 0, h + 0.4, 0, L(0xb07cff, { emissive: 0x7040c0 })); b.rotation.set(0.6, 0.6, 0); } return g; },
  // the deep sea floor: tall kelp swaying in green ribbons, now and then a glowing pearl in an open clam
  kelp: (r) => { const g = new THREE.Group(); if (r() < 0.75) { for (let i = 0; i < 3; i++) { const h = 1.2 + r() * 2.6, b = blk(g, 0.18, h, 0.18, (r() - 0.5) * 0.8, 0, (r() - 0.5) * 0.8, L([0x2a8a5a, 0x3aa86a, 0x5a9a3a][Math.floor(r() * 3)])); b.rotation.z = (r() - 0.5) * 0.3; } }
    else { blk(g, 0.9, 0.2, 0.9, 0, 0, 0, L(0x6a7aa0)); blk(g, 0.9, 0.12, 0.3, 0, 0.5, -0.35, L(0x6a7aa0)).rotation.x = -0.9; blk(g, 0.28, 0.28, 0.28, 0, 0.2, 0, L(0xf4f0ff, { emissive: 0x6a8aff })); } return g; },
  // the hells: posts of black stone with fire on top, heaps of bones, iron swords standing in the ground
  hell: (r) => { const g = new THREE.Group(), k = r(); if (k < 0.4) { const h = 0.8 + r() * 1.8; blk(g, 0.7, h, 0.7, 0, 0, 0, L(0x2a1a1a)); blk(g, 0.4, 0.35, 0.4, 0, h, 0, L(0xff5a1a, { emissive: 0xff3a00 })); }
    else if (k < 0.7) { for (let i = 0; i < 4; i++) blk(g, 0.5, 0.12, 0.12, (r() - 0.5) * 0.7, i * 0.1, (r() - 0.5) * 0.7, L(0xe8e0d0)).rotation.y = r() * 3; blk(g, 0.32, 0.3, 0.3, 0, 0.35, 0, L(0xf0e8d8)); }
    else { for (let i = 0; i < 3; i++) { const b = blk(g, 0.08, 1 + r() * 0.8, 0.22, (r() - 0.5) * 0.9, 0, (r() - 0.5) * 0.9, L(0x9aa0b0)); b.rotation.z = (r() - 0.5) * 0.4; } } return g; },
  small: (r, Z) => { const g = new THREE.Group(); const k = r(); if (k < 0.4) blk(g, 0.35, 0.25, 0.35, 0, 0, 0, L(0x9a9aa8)); else if (k < 0.75) { for (let i = 0; i < 3; i++) blk(g, 0.06, 0.25 + r() * 0.2, 0.06, (r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4, L(new THREE.Color(Z.ground[0]).offsetHSL(0, 0, 0.08))); } else { blk(g, 0.06, 0.3, 0.06, 0, 0, 0, L(0x4a9a4a)); blk(g, 0.18, 0.12, 0.18, 0, 0.3, 0, L([0xff6a8a, 0xffe060, 0xffffff, 0x8ab0ff][Math.floor(r() * 4)])); } return g; },
};

// ---------------------------------------------------------------- a die: a rounded cube with pips, in its metal, thrown and tumbling to rest
export class Die {
  constructor(stage, D) {
    this.st = stage; const faces = [];
    for (let f = 1; f <= 6; f++) faces.push(new THREE.MeshStandardMaterial({ map: pipTex(f, D), roughness: D.color === 0xb07a44 ? 0.8 : 0.3, metalness: D.color === 0xb07a44 ? 0 : 0.55 }));
    // (three.js box faces: +x -x +y -y +z -z; opposite faces of a die add to seven)
    this.m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [faces[0], faces[5], faces[1], faces[4], faces[2], faces[3]]); this.m.castShadow = true;
    stage.scene.add(this.m); stage.die = this; this.t = 0; this.dur = 1.6;
  }
  // thrown from up high toward the middle; it comes to rest with `face` up
  throw(face) {
    const up = { 1: [0, 0, Math.PI / 2], 6: [0, 0, -Math.PI / 2], 2: [0, 0, 0], 5: [Math.PI, 0, 0], 3: [-Math.PI / 2, 0, 0], 4: [Math.PI / 2, 0, 0] }[face];
    this.end = new THREE.Euler(up[0] + Math.PI * 4, up[1] + Math.PI * 2 * (Math.random() < 0.5 ? 1 : -1), up[2] + Math.PI * 4);
    this.from = V(-4, 5, 3); this.to = V(0, 0.5, 0); this.t = 0; this.done = false;
    return new Promise((res) => (this.res = res));
  }
  tick(dt) {
    if (this.done || !this.end) return; this.t += dt; const k = Math.min(1, this.t / this.dur), e = 1 - Math.pow(1 - k, 3);
    this.m.position.lerpVectors(this.from, this.to, e); this.m.position.y = 0.5 + Math.abs(Math.sin(k * Math.PI * 3)) * 3.2 * (1 - k) * (1 - k);
    this.m.rotation.set(this.end.x * e, this.end.y * e, this.end.z * e);
    if (k >= 1) { this.done = true; this.res && this.res(); }
  }
  remove() { this.st.scene.remove(this.m); if (this.st.die === this) this.st.die = null; }
}
function pipTex(n, D) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const col = '#' + new THREE.Color(D.color).getHexString(), edge = '#' + new THREE.Color(D.edge).getHexString();
  x.fillStyle = col; x.fillRect(0, 0, 128, 128); x.strokeStyle = edge; x.lineWidth = 10; x.strokeRect(5, 5, 118, 118);
  if (D.color === 0xb8f0ff) { const g = x.createLinearGradient(0, 0, 128, 128); ['#ffb8e0', '#b8f0ff', '#c8ffb8', '#fff0a0'].forEach((cc, i) => g.addColorStop(i / 3, cc)); x.fillStyle = g; x.fillRect(10, 10, 108, 108); }
  const P = { 1: [[64, 64]], 2: [[34, 34], [94, 94]], 3: [[30, 30], [64, 64], [98, 98]], 4: [[34, 34], [94, 34], [34, 94], [94, 94]], 5: [[32, 32], [96, 32], [64, 64], [32, 96], [96, 96]], 6: [[34, 28], [94, 28], [34, 64], [94, 64], [34, 100], [94, 100]] }[n];
  for (const [px, py] of P) { x.beginPath(); x.arc(px, py, n === 1 ? 16 : 11, 0, Math.PI * 2); x.fillStyle = n === 1 ? '#d02040' : '#1a1420'; x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
