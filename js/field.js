// The great land: 晶境漫遊's whole world (1290 x 966 blocks, 64 high: meadows, forests, a marsh, a mushroom grove, a
// lake, the coast, a red mesa, a volcano, an old capital's ruins, grey mountains, a frozen plain, the Prism Spire and
// the isles of the Eastern Sea), built in chunks around the team as it goes. Walk, step up a block, jump, swim the
// lakes and the sea. Wild monsters live everywhere outside the villages, the stronger the farther and the higher;
// now and then a rare one shines (beat it and it joins you). Chests hide in hard places; home stones, once touched,
// let you come back; and on the eight hardest-to-reach spots of the land wait the eight legendary beasts. Past the
// abyss lie two more lands: the Dragon Trench under the Eastern Sea and the Underworld beneath Emberpeak, their kings
// on their thrones (the Underworld's gate opens once the Dragon King is beaten).
import * as THREE from 'three';
import { generate, buildChunk, setAtlas, W, WX, WZ, WY, SEA, CHUNK, get, set, solid, seeThrough, B, regionAt, regionAt3, REGIONS, ground, PARKOUR, GATES, standAt, VAEL, DEEP, NOON, SPIRE, TOWER, SKY, SKYC, TRENCH, HELL } from './pw/world.js?v=31';
import { input, setupInput, pollInput, endInput } from './pw/input.js';
import { ZONES, ZONE_IDS, MON, RARITY, RARITIES, folk } from './data.js?v=31';
import { foes, bondFoes } from './game.js?v=31';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// which band of monsters each region holds (villages and the docks: none)
export const TIER = { meadow: 'meadow', lake: 'meadow', forest: 'forest', mistfen: 'forest', sporewood: 'forest', coast: 'coast', coral: 'coast', eastsea: 'coast', mesa: 'volcano', ember: 'volcano',
  mountain: 'frost', rimefield: 'frost', ruins: 'mine', deepholm: 'mine', deep: 'mine', clock: 'temple', clocktower: 'temple', cloud: 'temple', spire: 'temple', vael: 'abyss', abyss: 'abyss', noonhall: 'abyss', skycity: 'abyss',
  trench: 'deepsea', hell: 'inferno' };
export const tierAt = (x, z) => TIER[regionAt(x, z)] || null;
// the eight legendary beasts and where they wait (the old crystals' places, each hard to reach)
const LEGENDS = ['jianmu', 'leviathan', 'goldcrow', 'leize', 'yellowdragon', 'torchdragon', 'glacierking', 'abyssdragon'];
// and the two kings past the abyss, each on its throne: the Dragon King in his palace, King Yama in his hall
const KINGS = [{ id: 'aoguang', at: TRENCH.throne, tier: 'deepsea' }, { id: 'yama', at: HELL.throne, tier: 'inferno' }];
const texCache = {};
const tex = (url) => { if (!texCache[url]) { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; texCache[url] = t; } return texCache[url]; };
const fluid = (id) => id === B.water || id === B.lava;
// the hidden places: caves under the land, the drowned city under the sea, the isles in the sky
export const PLACES = [
  { id: 'deep', kind: 'cave', icon: '🕳️', at: [DEEP.c[0], DEEP.c[1]], how: ['深岩島中央的大洞，一路往下走', 'the great hole in the middle of Deepholm: go down and down'] },
  { id: 'delvers', kind: 'cave', icon: '🕳️', at: [1150, 116], how: ['幽深地底裡的掘地人村莊', "a village of diggers inside Hollowdeep"] },
  { id: 'noonhall', kind: 'cave', icon: '🕳️', at: [NOON.x, NOON.z], how: ['古都遺跡底下，找通往地下的階梯', 'under Old Lumera: find the stair down'] },
  { id: 'abyss', kind: 'cave', icon: '🕳️', at: [SPIRE.x, SPIRE.z], how: ['稜晶尖塔底下的深淵', 'the depths under the Prism Spire'] },
  { id: 'vael', kind: 'sea', icon: '🐚', at: VAEL.c, how: ['珊瑚群島南邊的海裡，潛水下去', 'in the sea south of the Coral Isles: dive down'] },
  { id: 'cloud', kind: 'sky', icon: '☁️', at: [SKY[0][0], SKY[0][1]], how: ['東方之海的上升氣流，把你吹上雲端', "an updraught in the Eastern Sea blows you up to the clouds"] },
  { id: 'clocktower', kind: 'sky', icon: '⚙️', at: [TOWER.x, TOWER.z], how: ['機關島上的高塔，一層層往上爬', 'the tower on Clockwork Isle: climb floor by floor'] },
  { id: 'skycity', kind: 'sky', icon: '🏰', at: [SKYC.x, SKYC.z], how: ['舊大陸東岸外海上的小島，爬上繞著白塔的長長階梯', "an islet in the sea off the old land's east coast: climb the long stair round the white tower"] },
  { id: 'trench', kind: 'sea', icon: '🐉', at: TRENCH.c, how: ['機關島南方的海溝，從小島潛水下去，龍宮在海底', 'the trench in the sea south of Clockwork Isle: dive from the islet; the palace is on the sea floor'] },
  { id: 'hell', kind: 'cave', icon: '👹', at: [HELL.x, HELL.z], how: ['熔岩峰南坡的鬼門關，打倒東海龍王後才會打開', 'the Gate of Ghosts on the south slope of Emberpeak, opened once the Dragon King is beaten'] },
];
// the body that bumps into things: about as tall as the picture of the leader
const PW = 0.3, PH = 1.1;

export class Field {
  constructor(st, art) { this.st = st; this.art = art; this.g = new THREE.Group(); this.g.visible = false; st.scene.add(this.g); this.chunks = new Map(); this.wild = []; this.team = []; this.trail = []; this.paused = true; this.ready = false; this.cool = 0; this.sweep = 0; this.spawnT = 0; }
  // ---------------------------------------------------------------- the world, once
  async build(say) {
    const info = await (await fetch('assets/tex/blocks.json')).json(), t = await new THREE.TextureLoader().loadAsync('assets/tex/blocks.png');
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false;
    setAtlas(info); say && say(); await new Promise((r) => setTimeout(r, 40));
    generate();
    // the original opened the abyss, the Noon Halls and the tower's floors as its story went: here they are open from the start
    // (all but the Gate of Ghosts, which waits for the Dragon King: openGate)
    for (const g of GATES) { if (g.id === 'hell') continue; for (const [x, y, z] of g.blocks) set(x, y, z, B.air); g.isOpen = true; }
    // the original's models (palms, rocks, lamps, signs) stand on invisible posts; the models are not drawn here, so
    // the posts go too: no invisible walls to walk into, nothing unseen to land on and seem to stand in the air
    { const d = W.data, post = B.post; for (let i = 0; i < d.length; i++) if (d[i] === post) d[i] = 0; }
    this.mat = new THREE.MeshLambertMaterial({ map: t, vertexColors: true });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(WX * 3, WZ * 3).translate(WX / 2, -WZ / 2, 0), new THREE.MeshPhongMaterial({ color: 0x2f7fd8, specular: 0x9fd8ff, shininess: 60, transparent: true, opacity: 0.78 }));
    water.material.side = THREE.DoubleSide; water.rotation.x = -Math.PI / 2; water.position.y = SEA + 0.82; this.g.add(water); this.water = water;
    // chests, home stones, the legends' shrines
    const chestG = new THREE.BoxGeometry(0.8, 0.6, 0.6), lidG = new THREE.BoxGeometry(0.84, 0.18, 0.64), wood = new THREE.MeshLambertMaterial({ color: 0x9a5a2a }), gold = new THREE.MeshLambertMaterial({ color: 0xffcc40, emissive: 0x402800 });
    this.chests = W.chests.map((c) => { const o = new THREE.Group(), b = new THREE.Mesh(chestG, wood), l = new THREE.Mesh(lidG, gold); b.position.y = 0.3; l.position.y = 0.66; o.add(b, l); o.position.set(...c.pos); o.visible = false; this.g.add(o); return { id: c.id, pos: V(...c.pos), o, climb: !!c.pk, tier: TIER[regionAt3(c.pos[0], c.pos[1], c.pos[2])], hard: !!(PARKOUR.find((p) => p.id === c.id) || {}).boots }; });
    // a climb's crown: a pillar of light over its chest, seen from far off (gone once the chest is opened)
    const beamM = new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    for (const c of this.chests) if (c.climb) { const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 40, 10, 1, true), beamM); bm.position.copy(c.pos).add(V(0, 20, 0)); this.g.add(bm); c.beam = bm; }
    this.vents = W.vents.map((v) => ({ pos: V(...v.pos), top: v.top }));
    const stone = new THREE.MeshLambertMaterial({ color: 0xd8e8ff, emissive: 0x204060 });
    this.homes = W.homes.map((h) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.6, 6), stone); o.position.set(h.pos[0], h.pos[1] + 0.8, h.pos[2]); this.g.add(o); const rg = REGIONS[regionAt3(h.pos[0], h.pos[1], h.pos[2])]; return { id: h.id, pos: V(...h.pos), o, name: rg ? rg.name : ['', ''] }; });
    this.legends = W.crystals.slice(0, 8).map((c, i) => ({ id: LEGENDS[i], pos: V(...c.pos), legend: true, tier: tierAt(c.pos[0], c.pos[2]) || 'temple' }))
      .concat(KINGS.map((k) => ({ id: k.id, pos: V(...k.at), legend: true, tier: k.tier })));
    for (const L of this.legends) { L.o = this.sprite(L.id, 1.9); L.o.position.copy(L.pos); this.g.add(L.o); const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 32), new THREE.MeshBasicMaterial({ color: 0xff7ac8, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.copy(L.pos).add(V(0, 0.05, 0)); this.g.add(ring); L.ring = ring; }
    // two (or more) home stones in one region: each named with the side of the region it is on
    const DIRS = [['東', 'East'], ['東南', 'Southeast'], ['南', 'South'], ['西南', 'Southwest'], ['西', 'West'], ['西北', 'Northwest'], ['北', 'North'], ['東北', 'Northeast']];
    for (const nm of new Set(this.homes.map((h) => h.name[0]))) {
      const same = this.homes.filter((h) => h.name[0] === nm); if (same.length < 2 || !nm) continue;
      const cx = same.reduce((a, h) => a + h.pos.x, 0) / same.length, cz = same.reduce((a, h) => a + h.pos.z, 0) / same.length;
      for (const h of same) { const d = DIRS[((Math.round(Math.atan2(h.pos.z - cz, h.pos.x - cx) / (Math.PI / 4)) % 8) + 8) % 8]; h.name = [`${h.name[0]}·${d[0]}`, `${h.name[1]} (${d[1]})`]; }
    }
    // a portal beside every home stone: a ring of light on a free spot a few steps away (step in to travel)
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xb48cff }), discMat = new THREE.MeshBasicMaterial({ color: 0x8a5cff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    this.portals = [];
    for (const h of this.homes) {
      let spot = null;
      for (const [dx, dz] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-4, 2], [4, -2], [2, 4], [-2, -4]]) {
        const x = Math.floor(h.pos.x) + dx, z = Math.floor(h.pos.z) + dz, y = standAt(x, h.pos.y + 2, z, 4);
        if (y > 0 && Math.abs(y - h.pos.y) <= 1.5 && !solid(get(x, y, z)) && !solid(get(x, y + 1, z)) && !solid(get(x, y + 2, z))) { spot = V(x + 0.5, y, z + 0.5); break; }
      }
      if (!spot) continue;
      const g = new THREE.Group(), ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.11, 8, 32), ringMat), disc = new THREE.Mesh(new THREE.CircleGeometry(0.9, 32), discMat.clone());
      g.add(ring, disc); g.position.copy(spot).add(V(0, 1.15, 0)); g.rotation.y = Math.atan2(h.pos.x - spot.x, h.pos.z - spot.z); this.g.add(g);
      this.portals.push({ id: h.id, home: h, pos: spot, g, disc });
    }
    this.start = (() => { const h = W.homes.find((x) => x.id === 'h_hearth'); return V(h.pos[0] + 2, h.pos[1], h.pos[2] + 2); })();
    this.P = { x: this.start.x, y: this.start.y, z: this.start.z, vy: 0, ground: true, yaw: 0, safe: [this.start.x, this.start.y, this.start.z] };
    this.cam = { yaw: Math.PI, pitch: 0.55, dist: 13 };
    setupInput(this.st.R.domElement);
    // diving: C on a keyboard, ⤓ on a touch screen
    this.diving = false;
    addEventListener('keydown', (e) => { if (e.code === 'KeyC' || e.code === 'KeyF') this.diving = true; }); addEventListener('keyup', (e) => { if (e.code === 'KeyC' || e.code === 'KeyF') this.diving = false; }); addEventListener('blur', () => (this.diving = false));
    const db = document.getElementById('tDive');
    if (db) { const on = (v) => (e) => { e.preventDefault(); this.diving = v; }; db.addEventListener('pointerdown', on(true)); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) db.addEventListener(ev, on(false)); }
    // on a touch screen » switches running (and the high jump) on and off: one thumb cannot hold it and press jump too
    const rb = document.getElementById('tRunB'); this.runOn = false;
    if (rb) { rb.removeAttribute('data-k'); rb.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.runOn = !this.runOn; rb.classList.toggle('on', this.runOn); }); }
    this.ready = true;
  }
  get pos() { return V(this.P.x, this.P.y, this.P.z); }
  // a world gate let go (its blocks gone, the chunks round it built again)
  openGate(id) {
    const g = GATES.find((q) => q.id === id); if (!g || g.isOpen) return;
    g.isOpen = true;
    for (const [x, y, z] of g.blocks) { set(x, y, z, B.air); const k = Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK), m = this.chunks.get(k); if (m) { this.g.remove(m); m.geometry.dispose(); this.chunks.delete(k); } }
  }
  get gateShut() { const g = GATES.find((q) => q.id === 'hell'); return !!g && !g.isOpen; }
  sprite(id, size) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(this.art(id)), transparent: true, alphaTest: 0.08 })); sp.center.set(0.5, 0.02);
    // (about a block high, as the land's own scale)
    const s = size || { N: 0.85, R: 0.95, SR: 1.05, SSR: 1.2, UR: 1.35 }[MON[id].ra]; sp.scale.set(s, s, 1); sp.userData.s = s; return sp;
  }
  // ---------------------------------------------------------------- the land in chunks around the team
  updateChunks(budget = 6) {
    const view = matchMedia('(pointer: coarse)').matches ? 64 : 88, CR = Math.ceil(view / CHUNK) + 1, pcx = Math.floor(this.P.x / CHUNK), pcz = Math.floor(this.P.z / CHUNK), t0 = performance.now();
    if (!this.offs || this.offs.cr !== CR) { this.offs = []; for (let dz = -CR; dz <= CR; dz++) for (let dx = -CR; dx <= CR; dx++) if (Math.hypot(dx, dz) <= CR) this.offs.push([dx, dz]); this.offs.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)); this.offs.cr = CR; }
    for (const [dx, dz] of this.offs) {
      const cx = pcx + dx, cz = pcz + dz; if (cx < 0 || cz < 0 || cx * CHUNK >= WX || cz * CHUNK >= WZ) continue;
      const k = cx + ',' + cz; if (this.chunks.has(k)) continue;
      const m = new THREE.Mesh(buildChunk(cx, cz), this.mat); m.userData.c = [cx, cz]; this.g.add(m); this.chunks.set(k, m);
      if (performance.now() - t0 > budget) break;
    }
    if (++this.sweep % 40 === 0) for (const [k, m] of this.chunks) { const [cx, cz] = m.userData.c; if (Math.hypot(cx - pcx, cz - pcz) > CR + 2) { this.g.remove(m); m.geometry.dispose(); this.chunks.delete(k); } }
    // under water: a deep blue all round, the far side lost in it (darker still in the Dragon Trench); in the Underworld a
    // red murk; set again whenever something else (a fight) has changed the sky
    const wet = this.under(), look = wet ? (this.reg === 'trench' ? 'trench' : 'wet') : this.reg === 'hell' ? 'hell' : 'air';
    if (look !== this.camWet || this.st.scene.fog !== this.fog) {
      this.camWet = look; const [c, n, f] = { wet: [0x1a4a8a, 2, 22], trench: [0x08203f, 2, 16], hell: [0x2a0806, 6, 48], air: [0x9adcff, view * 0.55, view * 0.95] }[look];
      this.st.scene.background = new THREE.Color(c); this.st.scene.fog = this.fog = new THREE.Fog(c, n, f);
    }
  }
  // ---------------------------------------------------------------- the team
  // the leader's shadow on whatever is under it: where a jump will come down
  shadow() {
    if (!this.shad) { this.shad = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false })); this.shad.rotation.x = -Math.PI / 2; this.shad.renderOrder = 2; this.g.add(this.shad); }
    const P = this.P, x = Math.floor(P.x), z = Math.floor(P.z); let y = -1;
    for (let yy = Math.floor(P.y + 0.01); yy > Math.floor(P.y) - 24 && yy > 0; yy--) { const id = get(x, yy - 1, z); if (solid(id) || id === B.water) { y = yy; break; } }
    if (y < 0) { this.shad.visible = false; return; }
    const hgt = Math.max(0, P.y - y), k = Math.max(0.35, 1 - hgt / 10); this.shad.visible = true;
    this.shad.position.set(P.x, (get(x, y - 1, z) === B.water ? SEA + 0.84 : y) + 0.03, P.z); this.shad.scale.setScalar(k); this.shad.material.opacity = 0.45 * k;
  }
  setTeam(ids) {
    for (const t of this.team) this.g.remove(t.o); this.team = ids.map((id) => ({ id, o: this.sprite(id) }));
    this.trail = Array.from({ length: 40 }, () => this.pos); this.team.forEach((t) => this.g.add(t.o));
  }
  // a saved place, if it is a real one on this land (an older save's place from the small map is not): stood on the ground there
  safePlace(a) {
    if (!Array.isArray(a) || a.length < 3 || !a.every(Number.isFinite) || a[0] < 2 || a[2] < 2 || a[0] > WX - 3 || a[2] > WZ - 3) return null;
    const y = ground(a[0], a[2]); return V(a[0], Math.max(y, Math.min(WY - 2, a[1])) > y + 3 ? y : Math.max(y, a[1]), a[2]);
  }
  // the nearest place to p where the body fits, standing on something that is not water or lava: rings outward, each
  // column tried a little above and below p's height (a home stone by a wall, a saved place under a tree or a roof)
  freeNear(p) {
    const fits = (x, y, z) => !this.blocked(x, y, z) && solid(get(Math.floor(x), Math.floor(y) - 1, Math.floor(z))) && !fluid(get(Math.floor(x), Math.floor(y) - 1, Math.floor(z)));
    const y0 = Math.floor(p.y);
    for (let r = 0; r <= 8; r++) for (let a = 0, n = Math.max(1, r * 8); a < n; a++) {
      const x = Math.floor(p.x + Math.cos(a / n * Math.PI * 2) * r) + 0.5, z = Math.floor(p.z + Math.sin(a / n * Math.PI * 2) * r) + 0.5;
      for (const dy of [0, 1, -1, 2, -2, 3, -3, 4, 5, 6]) if (fits(x, y0 + dy, z)) return V(x, y0 + dy, z);
    }
    return null;
  }
  place(p) { p = this.freeNear(p) || p; Object.assign(this.P, { x: p.x, y: p.y, z: p.z, vy: 0 }); this.P.safe = [p.x, p.y, p.z]; this.trail = this.trail.map(() => this.pos); this.cool = 1.5; for (const w of this.wild) this.g.remove(w.o); this.wild = []; }
  // the destination set on the map: a beam of light standing over it, seen from far away (null clears it)
  setMark(x, z) {
    if (this.mark) { this.g.remove(this.mark.o); this.mark = null; }
    if (x == null) return;
    const y = ground(x, z) + 1, o = new THREE.Group(), add = THREE.AdditiveBlending;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 90, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd860, transparent: true, opacity: 0.35, blending: add, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 45;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 90, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff6c8, transparent: true, opacity: 0.8, blending: add, depthWrite: false }));
    core.position.y = 45;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.25, 32), new THREE.MeshBasicMaterial({ color: 0xffd860, transparent: true, opacity: 0.85, blending: add, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
    o.add(beam, core, ring); o.position.set(x, y, z); this.g.add(o);
    this.mark = { x, z, o, ring, beam };
  }
  warpHome(id) { const h = this.homes.find((x) => x.id === id); if (h) this.place(V(h.pos.x + 1.2, h.pos.y, h.pos.z + 1.2)); }
  blocked(x, y, z) {
    for (const bx of [Math.floor(x - PW), Math.floor(x + PW)]) for (const bz of [Math.floor(z - PW), Math.floor(z + PW)]) for (let by = Math.floor(y + 0.01); by <= Math.floor(y + PH - 0.01); by++) { const id = get(bx, by, bz); if (solid(id) || id === B.lava) return true; }
    return false;
  }
  inWater() { return get(Math.floor(this.P.x), Math.floor(this.P.y + 0.3), Math.floor(this.P.z)) === B.water; }
  under() { return this.P.y < SEA - 0.6 && this.inWater(); }
  move(dt) {
    // inside a block (somehow): out to the nearest free spot
    if (this.blocked(this.P.x, this.P.y + 0.05, this.P.z)) { const f = this.freeNear(this.P); if (f) Object.assign(this.P, { x: f.x, y: f.y, z: f.z, vy: 0 }); }
    const P = this.P, swim = this.inWater(), run = input.held('run') || this.runOn, sp = (swim ? (run ? 9 : 7) : run ? 8.5 : 5.8) * dt, mx = input.move.x, mz = input.move.z, sin = Math.sin(this.cam.yaw), cos = Math.cos(this.cam.yaw);
    const dx = (-mz * sin - mx * cos) * sp, dz = (-mz * cos + mx * sin) * sp, moving = Math.hypot(dx, dz) > 1e-4;
    if (moving) P.yaw = Math.atan2(dx, dz);
    // standing on something: what the jump goes by
    const footed = P.vy <= 0.01 && this.blocked(P.x, P.y - 0.08, P.z);
    if (footed) P.ground = true;
    for (const [ax, az] of [[dx, 0], [0, dz]]) {
      if (!ax && !az) continue;
      if (!this.blocked(P.x + ax, P.y, P.z + az)) { P.x += ax; P.z += az; continue; }
      // a step of one block is walked up
      if ((P.ground || swim) && !this.blocked(P.x + ax, P.y + 1.01, P.z + az) && !this.blocked(P.x, P.y + 1.01, P.z)) { P.y += 1.01; P.x += ax; P.z += az; continue; }
      // in the air, an edge missed by a little (its top under 0.6 above the feet) is stepped onto
      if (!P.ground && !swim) { const top = Math.floor(P.y) + 1; if (top - P.y < 0.6 && P.vy < 4 && !this.blocked(P.x + ax, top + 0.01, P.z + az) && !this.blocked(P.x, top + 0.01, P.z)) { P.y = top + 0.01; P.x += ax; P.z += az; P.vy = 0; P.ground = true; continue; } }
      // swimming into a bank up to three blocks high: climbed out onto it
      if (swim) {
        const k = 4 / Math.max(1e-6, Math.hypot(ax, az)) * 0.35, tx = P.x + ax * k, tz = P.z + az * k, top = ground(tx, tz);
        if (top - P.y <= 3.6 && top > P.y && !this.blocked(tx, top, tz) && !fluid(get(Math.floor(tx), top - 1, Math.floor(tz)))) { P.x = tx; P.z = tz; P.y = top; P.vy = 0; P.ground = true; break; }
      }
    }
    if (swim) {   // afloat: a gentle bob at the surface; hold dive to go down (to the drowned city), let go to float up; a jump climbs out
      P.vy = 0; const surf = SEA + 0.15;
      if (this.diving) { const ny = P.y - 3.2 * dt; if (!this.blocked(P.x, ny, P.z)) P.y = ny; }
      else if (P.y < surf) { const ny = Math.min(surf, P.y + dt * (P.y < surf - 1 ? 2.6 : 3)); if (!this.blocked(P.x, ny, P.z)) P.y = ny; }
      if (input.pressed('jump') && P.y > surf - 0.6) { P.vy = 11; P.ground = false; }
    }
    P.coyote = P.ground || footed ? 0.18 : (P.coyote || 0) - dt; P.jumpBuf = input.pressed('jump') ? 0.25 : (P.jumpBuf || 0) - dt;
    // a jump: two blocks; with run held, a high jump of three
    if (!swim && P.coyote > 0 && P.jumpBuf > 0 && P.vy <= 0.5) { P.vy = run ? 12.8 : 10.6; P.ground = false; P.coyote = 0; P.jumpBuf = 0; }
    // an updraught carries you up
    for (const v of this.vents) if (Math.abs(P.x - v.pos.x) < 1.4 && Math.abs(P.z - v.pos.z) < 1.4 && P.y >= v.pos.y - 0.6 && P.y < v.top) { P.vy = Math.max(P.vy, 15); P.ground = false; }
    if (!swim || P.vy > 0) {
      P.vy -= 26 * dt; const ny = P.y + P.vy * dt;
      if (this.blocked(P.x, ny, P.z)) { if (P.vy < 0) { P.y = Math.floor(ny) + 1; P.ground = true; } P.vy = 0; } else { P.y = ny; P.ground = false; }
    } else P.ground = false;
    const here = get(Math.floor(P.x), Math.floor(P.y + 0.2), Math.floor(P.z));
    if (here === B.lava || P.y < -2) { [P.x, P.y, P.z] = P.safe; P.vy = 0; this.onToast && this.onToast('lava'); }
    else if (P.ground && !fluid(get(Math.floor(P.x), Math.floor(P.y - 1), Math.floor(P.z)))) P.safe = [P.x, P.y, P.z];
    // the steps the followers walk in: a new one whenever the leader has moved a little, up or down as well as along
    const last = this.trail[0]; if (!last || last.distanceTo(this.pos) > 0.12) { this.trail.unshift(this.pos); this.trail.length = 40; }
    const t = this.st.t;
    this.team.forEach((m, i) => { const p = i === 0 ? this.pos : this.trail[Math.min(39, i * 8)]; m.o.position.set(p.x, p.y + (moving && !swim && (i || P.ground) ? Math.abs(Math.sin(t * 12 + i)) * 0.12 : swim ? Math.sin(t * 3 + i) * 0.08 - 0.25 : 0), p.z); });
    this.shadow();
  }
  camera(dt) {
    const c = this.cam; c.yaw += input.look; c.dist = Math.max(4, Math.min(26, c.dist + input.zoom * 1.2)); c.pitch = Math.max(-0.2, Math.min(1.4, c.pitch + input.lookY));
    const tx = this.P.x, ty = this.P.y + 1.3, tz = this.P.z; let cx, cy, cz;
    const at = (d) => { cx = tx - Math.sin(c.yaw) * Math.cos(c.pitch) * d; cz = tz - Math.cos(c.yaw) * Math.cos(c.pitch) * d; cy = ty + Math.sin(c.pitch) * d; };
    const clear = () => { const a = get(Math.floor(cx), Math.floor(cy), Math.floor(cz)), b = get(Math.floor(cx), Math.floor(cy - 0.3), Math.floor(cz)); return (!solid(a) || seeThrough(a)) && (!solid(b) || seeThrough(b)); };
    let d = 1.2; for (let s = 1.6; s <= c.dist + 1e-6; s += 0.4) { at(s); if (!clear()) break; d = s; } at(d);
    const k = Math.min(1, dt * 8), cam = this.st.cam; cam.position.x += (cx - cam.position.x) * k; cam.position.y += (cy - cam.position.y) * k; cam.position.z += (cz - cam.position.z) * k;
    this.st.camAt = V(tx, ty, tz);
  }
  // ---------------------------------------------------------------- wild monsters: kept around the team, the land's own kind
  spawnNear(luck) {
    const P = this.P, deepDown = P.y < ground(P.x, P.z) - 4, sea = this.under();
    for (let tries = 0; tries < 12; tries++) {
      const a = Math.random() * Math.PI * 2, r = (deepDown || sea ? 8 : 18) + Math.random() * (deepDown || sea ? 18 : 34), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
      if (x < 2 || z < 2 || x > WX - 3 || z > WZ - 3) continue;
      let y;
      if (deepDown) { y = standAt(x, P.y + 2, z, 8); if (y < 0) continue; }   // (in a cave: a floor near the team's own depth)
      else if (sea) { y = -1; for (let yy = Math.floor(P.y) + 3; yy > 1; yy--) if (solid(get(Math.floor(x), yy - 1, Math.floor(z))) && get(Math.floor(x), yy, Math.floor(z)) === B.water) { y = yy; break; } if (y < 0) continue; }   // (the sea floor)
      else { y = ground(x, z); if (fluid(get(Math.floor(x), y - 1, Math.floor(z))) || y <= SEA) continue; }
      const tier = TIER[regionAt3(x, y, z)]; if (!tier) continue;
      // rarer things live higher up
      const Z = ZONES[tier], ti = ZONE_IDS.indexOf(tier), rare = Math.random() < 0.03 * (1 + luck) * (y > 26 ? 3 : y > 18 ? 1.8 : 1);
      const fromStart = this.start ? Math.hypot(x - this.start.x, z - this.start.z) : 99;
      // now and then a boss: a pack led by one rarer and well above the land's level (one at a time, not by the first village)
      const boss = !rare && fromStart > 60 && !this.wild.some((q) => q.boss) && Math.random() < 0.05;
      // and now and then a bonded pack (marked with a turning ring of three arcs)
      const bond = !rare && !boss && fromStart > 40 && Math.random() < 0.1;
      let lineup, id, stage = 9;
      // a pack of the land's kind with a leader in the middle
      const led = (lid, lv, up) => { const f = foes(tier, 9); while (f.length < 6) f.push({ ...f[0], uid: -1 - f.length }); f.forEach((q) => { q.lv += up; q.boss = false; }); f[2] = { uid: -3, id: lid, lv, star: Math.min(RARITY[MON[lid].ra].stars, (Z.star || 0) + (boss ? 1 : 0)), boss: true }; return f; };
      if (rare) {   // a rare one: rarer than its land's kind, shining, with an escort
        const ra = RARITIES[Math.min(4, Math.max(2, Math.floor(ti / 2) + 2 + (Math.random() < 0.2 ? 1 : 0)))], pool = folk(tier).filter((m) => m.ra === ra && Z.els.includes(m.el)), pick = (pool.length ? pool : folk(tier).filter((m) => m.ra === ra));
        id = pick[Math.floor(Math.random() * pick.length)].id; lineup = led(id, Z.lv[1] + 2, 0);
      } else if (boss) {
        const ra = RARITIES[Math.min(4, RARITIES.indexOf(Z.boss) + (Math.random() < 0.25 ? 1 : 0))], pool = folk(tier).filter((m) => m.ra === ra && Z.els.includes(m.el)), pick = (pool.length ? pool : folk(tier).filter((m) => m.ra === ra));
        id = pick[Math.floor(Math.random() * pick.length)].id; lineup = led(id, Z.lv[1] + 5 + Math.floor(Math.random() * 3), 2);
      } else {   // (the meadows: gentle by the first village, harder the farther out)
        const fromHome = this.start ? Math.hypot(x - this.start.x, z - this.start.z) : 99;
        stage = tier === 'meadow' ? Math.max(1, Math.min(9, Math.floor(fromHome / 22))) : 1 + Math.floor(Math.random() * 9);
        if (bond) stage = Math.max(stage, 6);
        lineup = bond ? bondFoes(tier, stage) : foes(tier, stage); id = lineup[0].id; }
      const o = this.sprite(id, boss ? 1.8 : rare ? 1.3 : undefined); o.position.set(x, y, z); this.g.add(o);
      const w = { tier, stage, lineup, id, o, home: V(x, y, z), pos: V(x, y, z), ph: Math.random() * 6, wait: Math.random() * 3, aim: null, rare, boss, bond, low: deepDown || sea };
      if (bond) {
        const spin = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x7cf2ff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
        for (let k = 0; k < 3; k++) spin.add(new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 16, 1, k * Math.PI * 2 / 3, Math.PI * 0.45), mat));
        spin.add(new THREE.Mesh(new THREE.RingGeometry(0.8, 0.86, 32), mat)); spin.rotation.x = -Math.PI / 2; spin.position.y = 0.06; o.add(spin); w.spin = spin;
      }
      if (boss) { const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.85, 28), new THREE.MeshBasicMaterial({ color: 0xff4060, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; o.add(ring); w.glow = ring; if (this.onBoss) this.onBoss(w); }
      if (rare) { const glow = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.6, 24), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.05; o.add(glow); w.glow = glow; }
      this.wild.push(w); return w;
    }
    return null;
  }
  defeat(w) { this.g.remove(w.o); this.wild = this.wild.filter((x) => x !== w); }
  // ---------------------------------------------------------------- other players: their leader and their name, gliding to where they say they are
  other(p) {
    this.others = this.others || new Map(); let o = this.others.get(p.id);
    if (!o || o.mid !== p.m) {
      if (o) { this.g.remove(o.sp); this.g.remove(o.tag); }
      const sp = this.sprite(MON[p.m] ? p.m : 'embling'), tag = this.nameTag(p.n || '?'); this.g.add(sp, tag);
      o = { sp, tag, mid: p.m, pos: V(p.x, p.y, p.z), to: V(p.x, p.y, p.z) }; this.others.set(p.id, o);
    }
    o.to.set(p.x, p.y, p.z); o.seen = performance.now(); o.name = p.n; if (p.t) o.team = p.t;
    if (o.tag.userData.n !== p.n) { this.g.remove(o.tag); o.tag = this.nameTag(p.n || '?'); this.g.add(o.tag); }
  }
  gone(id) { const o = this.others && this.others.get(id); if (o) { this.g.remove(o.sp); this.g.remove(o.tag); if (o.bub) this.g.remove(o.bub); this.others.delete(id); } }
  // a greeting: a big emoji over the head for a few seconds ('me': over my own leader)
  emote(id, e) {
    const holder = id === 'me' ? this : this.others && this.others.get(id); if (!holder) return;
    if (holder.bub) this.g.remove(holder.bub);
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.font = '96px "Segoe UI Emoji", "Apple Color Emoji", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, 64, 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); sp.scale.set(0.9, 0.9, 1); sp.renderOrder = 6;
    holder.bub = sp; holder.bubUntil = performance.now() + 3500; this.g.add(sp);
  }
  nameTag(n) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.font = 'bold 30px "Microsoft JhengHei", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = 'rgba(40,28,74,0.75)'; const w = Math.min(250, x.measureText(n).width + 24); x.beginPath(); x.roundRect(128 - w / 2, 10, w, 44, 14); x.fill(); x.fillStyle = '#ffe27a'; x.fillText(n, 128, 33);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); sp.scale.set(2, 0.5, 1); sp.renderOrder = 5; sp.userData.n = n; return sp;
  }
  moveOthers(dt) {
    const now = performance.now();
    if (this.bub) { if (now > this.bubUntil || !this.team[0]) { this.g.remove(this.bub); this.bub = null; } else { const p = this.team[0].o.position; this.bub.position.set(p.x, p.y + this.team[0].o.userData.s + 0.7, p.z); } }
    if (!this.others) return;
    for (const [id, o] of this.others) {
      if (now - o.seen > 10000) { this.gone(id); continue; }
      o.pos.lerp(o.to, Math.min(1, dt * 8)); o.sp.position.copy(o.pos); o.tag.position.set(o.pos.x, o.pos.y + o.sp.userData.s + 0.45, o.pos.z);
      const far = o.pos.distanceTo(this.pos) > 110; o.sp.visible = o.tag.visible = !far;
      if (o.bub) { if (now > o.bubUntil) { this.g.remove(o.bub); o.bub = null; } else o.bub.position.set(o.pos.x, o.pos.y + o.sp.userData.s + 1.05, o.pos.z); }
    }
  }
  update(dt, cb) {
    if (this.paused || !this.ready) { endInput(); return; }
    pollInput(dt); this.move(dt); this.camera(dt); endInput(); this.updateChunks(); this.moveOthers(dt);
    document.body.classList.toggle('wet', this.inWater()); document.body.classList.toggle('underwater', this.under());
    const P = this.P, t = this.st.t, me = this.pos;
    const reg = regionAt3(P.x, P.y, P.z); if (reg !== this.reg) { this.reg = reg; cb.region(reg); }
    // down in a cave below the sea's height (the Underworld, the abyss, the Noon Halls) the sea's surface is not drawn
    this.water.visible = !(REGIONS[reg] && REGIONS[reg].cave && P.y < SEA + 6);
    // wild ones: some more when there are few, the far ones go
    if ((this.spawnT -= dt) <= 0) { this.spawnT = 0.6; if (this.wild.length < 16) this.spawnNear(cb.luck()); }
    if (this.cool > 0) this.cool -= dt;
    for (const w of [...this.wild]) {
      const d = w.pos.distanceTo(me);
      if (d > 75) { this.defeat(w); continue; }
      w.wait -= dt; const near = d < 7;
      // rare ones keep their distance; the rest come over when the team is near
      if (near && w.rare) { w.aim = w.pos.clone().add(w.pos.clone().sub(me).setY(0).normalize().multiplyScalar(3)); }
      else if (near) w.aim = me.clone(); else if (w.wait <= 0) { w.aim = w.home.clone().add(V((Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8)); w.wait = 2 + Math.random() * 3; }
      if (w.aim) { const v = w.aim.clone().sub(w.pos).setY(0), L = v.length(); if (L > 0.1) { v.multiplyScalar(Math.min(L, (w.rare ? 3.2 : near ? 2.4 : 1.2) * dt) / L); const nx = w.pos.x + v.x, nz = w.pos.z + v.z, ny = ground(nx, nz);
        if (w.low) { const sy = standAt(nx, w.pos.y + 1, nz, 3); if (sy > 0 && Math.abs(sy - w.pos.y) <= 1.2) w.pos.set(nx, sy, nz); else w.aim = null; }
        else if (Math.abs(ny - w.pos.y) <= 1.2 && tierAt(nx, nz) && !fluid(get(Math.floor(nx), ny - 1, Math.floor(nz)))) { w.pos.set(nx, ny, nz); } else w.aim = null; } }
      w.o.position.set(w.pos.x, w.pos.y + Math.abs(Math.sin(t * 6 + w.ph)) * 0.12, w.pos.z); if (w.glow) w.glow.rotation.z += dt * 2;
      if (this.cool <= 0 && d < 1.3) { this.cool = 2; cb.meet(w); return; }
    }
    // chests near by show (and open when touched); home stones and the legends
    for (const c of this.chests) { const d = Math.hypot(c.pos.x - P.x, c.pos.z - P.z); c.o.visible = d < 70 && !cb.opened(c.id); if (c.beam) c.beam.visible = !cb.opened(c.id) && d < 260; if (c.o.visible) { c.o.children[1].position.y = 0.66 + Math.sin(t * 3) * 0.03; if (d < 1.3 && Math.abs(c.pos.y - P.y) < 2) cb.chest(c); } }
    for (const w of this.wild) if (w.spin) w.spin.rotation.z += dt * 2.5;
    if (this.mark) { const k = performance.now() / 1000; this.mark.ring.scale.setScalar(1 + Math.sin(k * 3) * 0.15); this.mark.beam.material.opacity = 0.28 + Math.sin(k * 2) * 0.08; }
    // portals: the disc swirls; stepping in opens the way (once, until the team steps out again)
    let inside = null;
    for (const pt of this.portals || []) { pt.disc.material.opacity = 0.4 + Math.sin(performance.now() / 330 + pt.pos.x) * 0.15; pt.disc.rotation.z += dt * 2; if (Math.hypot(pt.pos.x - P.x, pt.pos.z - P.z) < 0.9 && Math.abs(pt.pos.y - P.y) < 1.6) inside = pt; }
    if (inside && this.inPortal !== inside && cb.portal) cb.portal(inside); this.inPortal = inside;
    for (const h of this.homes) { h.o.rotation.y += dt; if (Math.hypot(h.pos.x - P.x, h.pos.z - P.z) < 1.6 && Math.abs(h.pos.y - P.y) < 2.5) cb.home(h); }
    if (HELL.gate && this.gateShut && cb.sealed && Math.hypot(HELL.gate[0] - P.x, HELL.gate[2] - P.z) < 2.5 && Math.abs(HELL.gate[1] - P.y) < 3 && !(this.sealT > performance.now())) { this.sealT = performance.now() + 6000; cb.sealed(); }
    for (const L of this.legends) { L.o.visible = !cb.beaten(L.id); L.ring.visible = L.o.visible; L.o.position.y = L.pos.y + Math.sin(t * 2) * 0.12; if (L.o.visible && this.cool <= 0 && L.pos.distanceTo(me) < 2.2) { this.cool = 2.5; cb.legend(L); return; } }
  }
  // ---------------------------------------------------------------- the map: the whole land drawn small, with home stones, legends and you
  mapCanvas(size = 640) {
    if (!this.mapImg) {
      const s = 4, w = Math.ceil(WX / s), h = Math.ceil(WZ / s), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), img = x.createImageData(w, h);
      const COL = { [B.grass]: [96, 180, 80], [B.sand]: [230, 214, 150], [B.snow]: [240, 246, 255], [B.ice]: [190, 230, 255], [B.stone]: [140, 140, 150], [B.redsand]: [210, 110, 70], [B.redstone]: [170, 80, 60], [B.leaves]: [50, 130, 60], [B.water]: [60, 130, 220], [B.lava]: [255, 110, 30], [B.dirt]: [140, 100, 70], [B.cobble]: [160, 160, 160] };
      for (let zz = 0; zz < h; zz++) for (let xx = 0; xx < w; xx++) {
        const X = xx * s, Z = zz * s, gy = ground(X, Z), id = get(X, gy - 1, Z), wet = gy <= SEA + 1 && (id === B.water || gy <= SEA);
        let col = wet ? [60, 130, 220] : COL[id] || [120, 160, 100]; const shade = wet ? 1 : 0.75 + Math.min(0.5, gy / 64);
        const i = (zz * w + xx) * 4; img.data[i] = col[0] * shade; img.data[i + 1] = col[1] * shade; img.data[i + 2] = col[2] * shade; img.data[i + 3] = 255;
      }
      x.putImageData(img, 0, 0); this.mapImg = c;
    }
    return this.mapImg;
  }
}
