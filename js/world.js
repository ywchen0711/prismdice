// The open land: all eight lands joined in one island of blocks (a snake from the Dewy Meadow to the Netherdeep),
// walked freely by the team (the leader in front, the others following its steps). Tap the ground to walk there (or
// use WASD / arrows); wild monsters wander each land and a fight starts when you meet them; each land's guardian waits
// at its shrine in the middle. Nothing is locked: a land far beyond the team just warns you.
import * as THREE from 'three';
import { ZONES, ZONE_IDS, MON, MONSTERS, STAGES } from './data.js';
import { foes } from './game.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const RS = 28;   // (each land: 28 x 28 blocks)
const COLS = 4, ROWS = 2, WW = RS * COLS, WD = RS * ROWS, OX = -WW / 2, OZ = -WD / 2;
// where each land lies: the top row left to right, then the bottom row right to left
export const regionAt = (i) => ({ col: i < 4 ? i : 7 - i, row: i < 4 ? 0 : 1 });
export const centre = (z) => { const { col, row } = regionAt(ZONE_IDS.indexOf(z)); return V(OX + col * RS + RS / 2, 0, OZ + row * RS + RS / 2); };
export function zoneOf(p) { const col = Math.floor((p.x - OX) / RS), row = Math.floor((p.z - OZ) / RS); if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null; const i = row === 0 ? col : 7 - col; return ZONE_IDS[i]; }
const rnd = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const texCache = {};
const tex = (url) => { if (!texCache[url]) { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; texCache[url] = t; } return texCache[url]; };

export class World {
  constructor(st, DECO, artFn) {
    this.st = st; this.art = artFn; this.g = new THREE.Group(); st.scene.add(this.g); this.blocked = new Set(); this.wild = []; this.team = []; this.trail = [];
    this.build(DECO); this.target = null; this.keys = {}; this.paused = true; this.g.visible = false; this.cool = 0;
    // keys by where they are on the keyboard (a Chinese input method or Shift changes what e.key says, and a key let go
    // while that differs would stay held); everything let go whenever the page loses the keyboard
    const KEYMAP = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', ArrowUp: 'arrowup', ArrowDown: 'arrowdown', ArrowLeft: 'arrowleft', ArrowRight: 'arrowright' };
    addEventListener('keydown', (e) => { const k = KEYMAP[e.code]; if (k && !(e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName))) this.keys[k] = true; });
    addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) this.keys[k] = false; });
    this.release = () => { this.keys = {}; };
    addEventListener('blur', this.release); document.addEventListener('visibilitychange', this.release); addEventListener('contextmenu', this.release);
  }
  key(x, z) { return Math.floor(x - OX) + ',' + Math.floor(z - OZ); }
  free(x, z) { return x > OX + 0.6 && x < OX + WW - 0.6 && z > OZ + 0.6 && z < OZ + WD - 0.6 && !this.blocked.has(this.key(x, z)); }
  build(DECO) {
    const r = rnd(4242), box = new THREE.BoxGeometry(1, 1, 1), M = new THREE.Matrix4(), C = new THREE.Color();
    // the ground: one block per cell in its land's colour (a little varied), the island's edge a step down to water
    const top = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial(), WW * WD), side = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial(), WW * WD);
    let k = 0;
    for (let x = 0; x < WW; x++) for (let z = 0; z < WD; z++) {
      const wx = OX + x + 0.5, wz = OZ + z + 0.5, Z = ZONES[zoneOf(V(wx, 0, wz))];
      M.makeTranslation(wx, -0.5, wz); top.setMatrixAt(k, M); C.set(Z.ground[0]).offsetHSL(0, 0, (r() - 0.5) * 0.05); top.setColorAt(k, C);
      M.makeTranslation(wx, -1.5, wz); side.setMatrixAt(k, M); C.set(Z.ground[1]); side.setColorAt(k, C); k++;
    }
    top.receiveShadow = true; this.g.add(top, side);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(WW + 120, WD + 120), new THREE.MeshLambertMaterial({ color: 0x4aa8e8 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -1.6; this.g.add(sea);
    // each land's things (kept off the shrine and the paths), and its shrine
    ZONE_IDS.forEach((z, i) => {
      const Z = ZONES[z], c = centre(z);
      for (let n = 0; n < 46; n++) {
        const x = c.x + (r() - 0.5) * (RS - 2), zz = c.z + (r() - 0.5) * (RS - 2);
        if (Math.hypot(x - c.x, zz - c.z) < 4.5 || Math.abs(zz - c.z) < 1.4 || Math.abs(x - c.x) < 1.4) continue;   // (the shrine and the crossing roads stay clear)
        const o = (n % 3 ? DECO[Z.deco] : DECO.small)(r, Z); o.position.set(Math.floor(x) + 0.5, 0, Math.floor(zz) + 0.5); o.rotation.y = Math.floor(r() * 4) * Math.PI / 2; this.g.add(o);
        if (n % 3) this.blocked.add(this.key(x, zz));
      }
      // the shrine: a raised stone ring with its guardian on it
      const sh = new THREE.Group(), stone = new THREE.MeshLambertMaterial({ color: 0xd8d0c0 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.3, 8), stone); base.position.y = 0.15; base.receiveShadow = true; sh.add(base);
      for (let a = 0; a < 4; a++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.6, 0.4), stone); p.position.set(Math.cos(a * Math.PI / 2 + Math.PI / 4) * 2.2, 0.8, Math.sin(a * Math.PI / 2 + Math.PI / 4) * 2.2); p.castShadow = true; sh.add(p); }
      sh.position.copy(c); this.g.add(sh);
      const boss = foes(z, STAGES).find((f) => f.boss) || foes(z, STAGES)[0];
      const gd = this.sprite(boss.id, 2.4); gd.position.copy(c).add(V(0, 0.3, 0)); this.g.add(gd);
      this.wild.push({ guardian: true, zone: z, id: boss.id, o: gd, home: c.clone(), pos: c.clone(), ph: r() * 6 });
      // the land's name on a stone by the road into it
      const sign = this.label(Z.name, 0xffffff); sign.position.copy(c).add(V(0, 3.6, 0)); this.g.add(sign); this.wild[this.wild.length - 1].sign = sign;
    });
    // the wild monsters: four groups to a land, each led by one you can see
    for (const z of ZONE_IDS) for (let n = 0; n < 4; n++) this.spawn(z);
  }
  // a monster's painting standing on the ground
  sprite(id, size) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(this.art(id)), transparent: true, alphaTest: 0.08 })); sp.center.set(0.5, 0.02);
    const s = size || { N: 1.2, R: 1.35, SR: 1.5, SSR: 1.7, UR: 1.95 }[MON[id].ra]; sp.scale.set(s, s, 1); sp.userData.s = s; return sp;
  }
  label(text, color) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.font = 'bold 54px "Microsoft JhengHei", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 10; x.strokeStyle = 'rgba(40,20,60,0.85)'; x.strokeText(text, 256, 50); x.fillStyle = '#' + new THREE.Color(color).getHexString(); x.fillText(text, 256, 50);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); sp.scale.set(4, 0.75, 1); return sp;
  }
  spawn(z) {
    const c = centre(z); let p;
    for (let t = 0; t < 40; t++) { p = V(c.x + (Math.random() - 0.5) * (RS - 4), 0, c.z + (Math.random() - 0.5) * (RS - 4)); if (this.free(p.x, p.z) && p.distanceTo(c) > 5 && (!this.pos || p.distanceTo(this.pos) > 6)) break; }
    const stage = 1 + Math.floor(Math.random() * (STAGES - 1)), lineup = foes(z, stage), o = this.sprite(lineup[0].id); o.position.copy(p); this.g.add(o);
    const w = { zone: z, stage, lineup, id: lineup[0].id, o, home: p.clone(), pos: p.clone(), ph: Math.random() * 6, aim: null, wait: Math.random() * 3 };
    if (lineup.length > 1) { const b = this.label('×' + lineup.length, 0xffe27a); b.scale.set(1.2, 0.3, 1); b.position.set(0, o.userData.s + 0.25, 0); b.material.depthTest = true; o.add(b); b.scale.set(1.2 / o.userData.s, 0.3 / o.userData.s, 1); b.position.y = 1.08; }
    this.wild.push(w); return w;
  }
  defeat(w) { this.g.remove(w.o); this.wild = this.wild.filter((x) => x !== w); if (!w.guardian) setTimeout(() => { if (this.g.parent) this.spawn(w.zone); }, 30000); }
  // ---------------------------------------------------------------- the team on the land
  setTeam(ids) {
    for (const t of this.team) this.g.remove(t.o); this.team = ids.map((id) => ({ id, o: this.sprite(id) }));
    if (!this.pos) this.pos = centre('meadow').add(V(0, 0, 5));
    this.trail = Array.from({ length: 40 }, () => this.pos.clone()); this.team.forEach((t, i) => { t.o.position.copy(this.trail[Math.min(39, i * 9)]); this.g.add(t.o); });
  }
  warp(z) { this.pos = centre(z).add(V(0, 0, 4.5)); this.trail = this.trail.map(() => this.pos.clone()); this.target = null; this.cool = 1.5; }
  tap(ev) {   // where on the ground the finger (or mouse) touched
    this.release();
    const r = this.st.R.domElement.getBoundingClientRect(), ndc = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.st.cam); const p = new THREE.Vector3(); if (ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), 0), p)) { this.target = p; this.st.burst(p.clone().add(V(0, -0.7, 0)), 'light', { n: 6 }); }
  }
  // each frame while the land is shown: walk, follow, wander, and meet
  update(dt, onMeet, onZone) {
    if (this.paused) { this.keys = {}; return; }
    const t = this.st.t, sp = 4.6;
    let dir = V((this.keys['d'] || this.keys['arrowright'] ? 1 : 0) - (this.keys['a'] || this.keys['arrowleft'] ? 1 : 0), 0, (this.keys['s'] || this.keys['arrowdown'] ? 1 : 0) - (this.keys['w'] || this.keys['arrowup'] ? 1 : 0));
    const keyed = dir.lengthSq() > 0;
    if (keyed) this.target = null; else if (this.target) { dir = this.target.clone().sub(this.pos).setY(0); if (dir.length() < 0.15) { this.target = null; dir.set(0, 0, 0); } }
    let moving = false;
    // around what stands in the way: the straight line first, then turning a little more each way until a step is free
    if (dir.lengthSq()) { dir.normalize().multiplyScalar(sp * dt);
      for (const ang of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.8, -1.8]) { const c = Math.cos(ang + (this.turn || 0)), s2 = Math.sin(ang + (this.turn || 0)), dx = dir.x * c - dir.z * s2, dz = dir.x * s2 + dir.z * c;
        if (this.free(this.pos.x + dx * 4, this.pos.z + dz * 4) || this.free(this.pos.x + dx, this.pos.z + dz)) { if (this.free(this.pos.x + dx, this.pos.z + dz)) { this.pos.x += dx; this.pos.z += dz; moving = true; this.turn = ang ? (this.turn || 0) * 0.9 + ang * 0.1 : (this.turn || 0) * 0.8; break; } } }
      if (!moving && !keyed) { this.stuck = (this.stuck || 0) + dt; if (this.stuck > 1.2) { this.target = null; this.stuck = 0; } } else this.stuck = 0; }
    if (moving) { this.trail.unshift(this.pos.clone()); this.trail.length = 40; }
    this.team.forEach((m, i) => { const p = this.trail[Math.min(39, i * 9)]; m.o.position.set(p.x, moving ? Math.abs(Math.sin(t * 12 + i)) * 0.18 : Math.max(0, Math.sin(t * 3 + i)) * 0.05, p.z); });
    // the camera behind and above the leader
    const want = this.pos.clone().add(V(0, 9.5, 10.5)); this.st.cam.position.lerp(want, Math.min(1, dt * 5)); this.st.camAt = (this.st.camAt || this.pos.clone()).lerp(this.pos.clone().add(V(0, 0.8, 0)), Math.min(1, dt * 6));
    const z = zoneOf(this.pos); if (z && z !== this.zone) { this.zone = z; onZone(z); }
    if (this.cool > 0) this.cool -= dt;
    for (const w of this.wild) {
      if (w.guardian) { w.o.position.y = 0.3 + Math.max(0, Math.sin(t * 2 + w.ph)) * 0.1; }
      else {   // wander about home; drift toward the team when it comes near
        w.wait -= dt; const near = w.pos.distanceTo(this.pos) < 5;
        if (near) w.aim = this.pos.clone(); else if (w.wait <= 0) { w.aim = w.home.clone().add(V((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6)); w.wait = 2 + Math.random() * 3; }
        if (w.aim) { const d = w.aim.clone().sub(w.pos).setY(0), L = d.length(); if (L > 0.1) { d.multiplyScalar(Math.min(L, (near ? 2.2 : 1.2) * dt) / L); if (this.free(w.pos.x + d.x, w.pos.z + d.z)) w.pos.add(d); } }
        w.o.position.set(w.pos.x, Math.abs(Math.sin(t * 6 + w.ph)) * 0.12, w.pos.z);
      }
      if (this.cool <= 0 && w.pos.distanceTo(this.pos) < (w.guardian ? 2.2 : 1.0)) { this.cool = 2; this.target = null; onMeet(w); return; }
    }
  }
}
