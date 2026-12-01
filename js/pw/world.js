// The world: one continent of blocks, 966 x 966 columns and 64 high, generated from fixed seeds so it is the
// same for everyone. Regions shape the ground (meadow, forests, a marsh, a mushroom grove, the coast, the lake,
// the mesa, a volcano, the old capital's ruins, mountains, a frozen plain, the spire); villages, ruins and the
// spire are built on top, and the whole thing is turned into chunk meshes for three.js as you walk.
import * as THREE from 'three';

// the land was first laid out on a 432-block map; every place is scaled up by K so the area is five times larger
export const K = 966 / 432;
// the old continent is 966 wide; the Eastern Sea and its islands lie beyond it, out to 1290
export const OLD_W = 966;
export const WX = 1290, WZ = 966, WY = 64, SEA = 6;
export const sc = (v) => Math.round(v * K);
// block ids; the atlas faces are [top, side, bottom]
export const B = { post: 21, air: 0, grass: 1, dirt: 2, stone: 3, sand: 4, snow: 5, ice: 6, wood: 7, leaves: 8, redsand: 9, redstone: 10, brick: 11, gravel: 12, crystal: 13, cobble: 14, orange: 15, birch: 16, plank: 17, lava: 18, mushroom: 19, water: 20, cactus: 22, moss: 23, mud: 24,
  coral: 25, sandstone: 26, skystone: 27, gold: 28, iron: 29, silver: 30, ruby: 31, emerald: 32, plank2: 33, redwood: 34, brass: 35, coal: 36, frame: 37, hedge: 38 };
const FACES = {
  1: ['grass_top', 'dirt_grass', 'dirt'], 2: ['dirt', 'dirt', 'dirt'], 3: ['greystone', 'greystone', 'greystone'], 4: ['sand', 'sand', 'sand'], 5: ['snow', 'dirt_snow', 'dirt'],
  6: ['ice', 'ice', 'ice'], 7: ['trunk_top', 'trunk_side', 'trunk_top'], 8: ['leaves', 'leaves', 'leaves'], 9: ['redsand', 'redsand', 'redsand'], 10: ['redstone', 'redstone', 'redstone'],
  11: ['brick_grey', 'brick_grey', 'brick_grey'], 12: ['gravel_stone', 'gravel_stone', 'gravel_stone'], 13: ['stone_diamond', 'stone_diamond', 'stone_diamond'], 14: ['stone', 'stone', 'stone'],
  15: ['leaves_orange', 'leaves_orange', 'leaves_orange'], 16: ['trunk_top', 'trunk_white_side', 'trunk_top'], 17: ['table', 'brick_red', 'table'], 18: ['lava', 'lava', 'lava'],
  19: ['mushcap', 'mushcap', 'mushcap'], 22: ['cactus_top', 'cactus_side', 'cactus_top'], 23: ['mossstone', 'stone_grass', 'greystone'], 24: ['dirt', 'dirt', 'dirt'],
  25: ['cotton_red', 'cotton_red', 'cotton_red'], 26: ['cotton_tan', 'cotton_tan', 'cotton_tan'], 27: ['cotton_blue', 'cotton_blue', 'cotton_blue'], 28: ['stone_gold', 'stone_gold', 'stone_gold'],
  29: ['stone_iron', 'stone_iron', 'stone_iron'], 30: ['stone_silver', 'stone_silver', 'stone_silver'], 31: ['greystone_ruby', 'greystone_ruby', 'greystone_ruby'], 32: ['redstone_emerald', 'redstone_emerald', 'redstone_emerald'],
  33: ['wood', 'wood', 'wood'], 34: ['wood_red', 'wood_red', 'wood_red'], 35: ['brass', 'brass', 'brass'], 36: ['stone_coal', 'stone_coal', 'stone_coal'], 37: ['window', 'window', 'window'], 38: ['cotton_green', 'cotton_green', 'cotton_green'],
};
// water and lava are not solid: you cannot stand in them, and the player treats both as walls
export const solid = (id) => id !== 0 && id !== B.water && id !== B.lava;
// blocks you see; the post is solid but invisible, standing inside a model's trunk; lava is drawn though not solid
const opaque = (id) => (solid(id) && id !== B.post) || id === B.lava;
// the camera looks through leaves and mushroom caps
export const seeThrough = (id) => id === B.leaves || id === B.orange || id === B.mushroom;

// ---------- noise ----------
function hash2(x, z, s) { let h = (x * 374761393 + z * 668265263 + s * 1442695040) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, z, s) {
  const X = Math.floor(x), Z = Math.floor(z), fx = x - X, fz = z - Z, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(X, Z, s), b = hash2(X + 1, Z, s), c = hash2(X, Z + 1, s), d = hash2(X + 1, Z + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, z, s, o = 4) => { let t = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { t += vnoise(x * f, z * f, s + i * 17) * a; n += a; a *= 0.5; f *= 2; } return t / n; };
export const rand = (x, z, s = 0) => hash2(x, z, s + 99);

// ---------- the regions ----------
// each place has a centre, a radius, a music and a battle backdrop; whichever is nearest (scaled by radius) names the ground
export const REGIONS = {
  meadow:   { name: ['晨風原', 'Dawnbreeze Fields'], c: [216, 330], r: 85, music: 'field', bg: 'grass' },
  hearth:   { name: ['爐心村', 'Hearthvale'], c: [216, 384], r: 14, music: 'village', bg: 'grass', town: true, base: 9 },
  fenside:  { name: ['芬邊村', 'Fenside'], c: [140, 372], r: 10, music: 'village', bg: 'grass', town: true, base: 8 },
  forest:   { name: ['低語林', 'Whisperwood'], c: [88, 286], r: 70, music: 'forest', bg: 'forest' },
  mistfen:  { name: ['霧沼', 'Mistfen'], c: [70, 398], r: 50, music: 'sad', bg: 'marsh' },
  sporewood:{ name: ['孢子林', 'Sporewood'], c: [336, 392], r: 46, music: 'forest', bg: 'spore' },
  lake:     { name: ['鏡湖', 'Mirror Lake'], c: [216, 232], r: 40, music: 'lake', bg: 'grass' },
  coast:    { name: ['白貝海岸', 'Shellshore'], c: [392, 280], r: 52, music: 'coast', bg: 'sand' },
  saltmere: { name: ['鹽灣港', 'Saltmere'], c: [378, 336], r: 10, music: 'village', bg: 'sand', town: true, base: 8 },
  dunewell: { name: ['沙泉鎮', 'Dunewell'], c: [318, 226], r: 10, music: 'village', bg: 'sand', town: true, base: 13 },
  mesa:     { name: ['赤砂台地', 'Redsand Mesa'], c: [332, 138], r: 72, music: 'mesa', bg: 'redsand' },
  ember:    { name: ['熔岩峰', 'Emberpeak'], c: [396, 52], r: 46, music: 'cave', bg: 'ember' },
  ruins:    { name: ['古都遺跡', 'Old Lumera'], c: [218, 132], r: 42, music: 'cave', bg: 'stone' },
  spire:    { name: ['稜晶尖塔', 'The Prism Spire'], c: [218, 40], r: 30, music: 'spire', bg: 'crystal' },
  mountain: { name: ['灰脊山', 'Greyridge'], c: [90, 122], r: 84, music: 'mountain', bg: 'stone' },
  frostgate:{ name: ['霜門村', 'Frostgate'], c: [138, 178], r: 10, music: 'village', bg: 'snow', town: true, base: 14 },
  rimefield:{ name: ['霜原', 'Rimefield'], c: [58, 32], r: 48, music: 'mountain', bg: 'snow' },
};
// the east coast: the shore runs north to south and bends out to sea north of the coast
const shoreX = (z) => 404 * K + Math.sin(z / (23 * K)) * 5 * K + Math.max(0, 196 * K - z) * 1.6;
for (const r of Object.values(REGIONS)) { r.c0 = r.c; r.c = r.c.map(sc); if (!r.town) r.r = Math.round(r.r * K); }
// the port sits right by the water so its pier reaches the sea
REGIONS.saltmere.c[0] = Math.round(shoreX(REGIONS.saltmere.c[1])) - 30;
// the Eastern Sea, laid out straight in world blocks; 'cave' places are found by height as well (see regionAt3)
const EAST_REGIONS = {
  eastsea:  { name: ['東方之海', 'The Eastern Sea'], c: [1130, 520], r: 900, music: 'boat', bg: 'sea' },
  tidehaven:{ name: ['潮汐港', 'Tidehaven'], c: [1040, 640], r: 12, music: 'harbor', bg: 'sand', town: true, base: 9 },
  coral:    { name: ['珊瑚群島', 'The Coral Isles'], c: [1062, 672], r: 70, music: 'coral', bg: 'sand' },
  vael:     { name: ['沉沒之都 薇爾', 'Vael, the Drowned City'], c: [1180, 830], r: 62, music: 'aquatic', bg: 'vael' },
  cogwick:  { name: ['齒輪村', 'Cogwick'], c: [1180, 440], r: 9, music: 'village', bg: 'grass', town: true, base: 12 },
  clock:    { name: ['機關島', 'Clockwork Isle'], c: [1205, 410], r: 62, music: 'temple', bg: 'grass' },
  cloud:    { name: ['雲上群島', 'Cloudreach'], c: [1052, 330], r: 82, music: 'sky', bg: 'sky' },
  deepholm: { name: ['深岩島', 'Deepholm'], c: [1150, 140], r: 92, music: 'mountain', bg: 'grass' },
  deep:     { name: ['幽深地底', 'Hollowdeep'], c: [1150, 140], r: 52, music: 'deep', bg: 'deep', cave: true },
  delvers:  { name: ['掘地人之窟', "Delvers' Hollow"], c: [1150, 116], r: 11, music: 'delve', bg: 'deep', cave: true, town: true },
  clocktower:{ name: ['機關塔', 'The Clockwork Tower'], c: [1215, 405], r: 12, music: 'tension', bg: 'clock', cave: true },
  abyss:    { name: ['稜晶深淵', 'The Prism Abyss'], c: [sc(218), sc(40)], r: 40, music: 'abyss', bg: 'abyss', cave: true },
  noonhall: { name: ['正午宮殿', 'The Noon Halls'], c: [sc(218), sc(132) - 40], r: 24, music: 'noon', bg: 'noon', cave: true },
  skycity:  { name: ['天空之城', 'The Sky Citadel'], c: [1000, 500], r: 24, music: 'sky', bg: 'sky', cave: true },
  trench:   { name: ['龍宮海溝', 'The Dragon Trench'], c: [1228, 616], r: 56, music: 'deep', bg: 'sea' },
  hell:     { name: ['幽冥地府', 'The Underworld'], c: [sc(396), sc(52)], r: 38, music: 'abyss', bg: 'abyss', cave: true },
};
for (const [k, r] of Object.entries(EAST_REGIONS)) { r.c0 = r.c; r.east = true; REGIONS[k] = r; }
// a village is built from its old plan, moved to where its centre is now
export const tw = (town) => { const r = REGIONS[town]; return (x, z) => [x + r.c[0] - r.c0[0], z + r.c[1] - r.c0[1]]; };
const TOWNS = Object.keys(REGIONS).filter((k) => REGIONS[k].town && !REGIONS[k].cave);
const REG_IDS = Object.keys(REGIONS), REG_C = REG_IDS.map((id) => REGIONS[id]);
// the old continent only knows its own places, and the east only its own, so neither changes the other
const OLD_IDX = REG_IDS.map((k, i) => i).filter((i) => !REG_C[i].east), EAST_IDX = REG_IDS.map((k, i) => i).filter((i) => REG_C[i].east && !REG_C[i].cave);
function regionSlow(x, z) {
  let best = 0, bd = Infinity;
  for (const i of x >= OLD_W ? EAST_IDX : OLD_IDX) { const r = REG_C[i]; if (r === EAST_REGIONS.eastsea) continue; const dx = x - r.c[0], dz = z - r.c[1], d = Math.sqrt(dx * dx + dz * dz) / r.r * (r.town ? 0.7 : 1); if (d < bd) { bd = d; best = i; } }
  // out in the east, whatever lies beyond every island's reach is open sea
  if (x >= OLD_W && bd > 1) return REG_IDS.indexOf('eastsea');
  return best;
}
// once the world is made, every column remembers its region
const REG = new Uint8Array(WX * WZ); let regReady = false;
export function regionAt(x, z) {
  x = Math.floor(x); z = Math.floor(z);
  if (regReady && x >= 0 && z >= 0 && x < WX && z < WZ) return REG_IDS[REG[z * WX + x]];
  return REG_IDS[regionSlow(x, z)];
}
const near = (x, z, id) => { const r = REGIONS[id], dx = x - r.c[0], dz = z - r.c[1]; if (dx > r.r || dx < -r.r || dz > r.r || dz < -r.r) return 0; return Math.max(0, 1 - Math.sqrt(dx * dx + dz * dz) / r.r); };

// ---------- the ground ----------
function columnHeight(x, z) {
  if (x >= OLD_W) return eastHeight(x, z);
  let h = 9 + (fbm(x / 110, z / 110, 1) - 0.5) * 10 + (fbm(x / 26, z / 26, 2) - 0.5) * 3;
  // the forests roll a little more
  const fo = near(x, z, 'forest'), sw = near(x, z, 'sporewood');
  if (fo > 0) h += fo * (fbm(x / 20, z / 20, 3) * 4);
  if (sw > 0) h += sw * (fbm(x / 16, z / 16, 6) * 3);
  // mountains: ridges climbing toward snowy peaks
  const m = near(x, z, 'mountain');
  if (m > 0) h += Math.pow(m, 1.3) * 44 * (0.65 + fbm(x / 18, z / 18, 4) * 0.5);
  // the frozen plain: a high flat shelf
  const ri = near(x, z, 'rimefield');
  if (ri > 0) h += (15 + (fbm(x / 12, z / 12, 7) - 0.5) * 2 - h) * Math.min(1, ri * 2.2);
  // the mesa: terraces three blocks tall with sheer sides
  const me = near(x, z, 'mesa');
  if (me > 0.15) { const t = 12 + Math.floor((me - 0.15) * 7 + fbm(x / 22, z / 22, 5) * 2.2) * 3; h = Math.max(h, t); }
  // the volcano: a cone with a crater of lava
  const v = near(x, z, 'ember');
  if (v > 0) { let cone = 9 + Math.pow(v, 1.1) * 40 + (fbm(x / 9, z / 9, 8) - 0.5) * 3; if (v > 0.84) cone -= (v - 0.84) / 0.16 * 9; h = Math.max(h, cone); }
  // the old capital stood on a broad flat terrace
  const ru = near(x, z, 'ruins');
  if (ru > 0) h += (14 - h) * Math.min(1, ru * 2);
  // the spire stands on a high plateau
  const sp = near(x, z, 'spire');
  if (sp > 0) h = Math.max(h, 10 + Math.min(1, sp * 2.2) * 14);
  // the marsh: low, wet ground broken by pools
  const f = near(x, z, 'mistfen');
  if (f > 0) { h += (7.6 - h) * Math.min(1, f * 2.5); if (f > 0.12 && fbm(x / 8, z / 8, 31) > 0.6) h = SEA - 1; }
  // the lake, and the sea along the east coast
  const lk = near(x, z, 'lake');
  if (lk > 0.25) h = Math.min(h, SEA - 1 - Math.floor((lk - 0.25) * 5));
  const shore = x - shoreX(z);
  if (shore > 0) h = Math.min(h, SEA + 1 - shore * 0.6);
  // villages sit on flat ground
  for (const t of TOWNS) { const k = near(x, z, t); if (k > 0) h = h + (REGIONS[t].base - h) * Math.min(1, k * 2.5); }
  // the edge of the world: cliffs, and deep water to the east
  const east = shoreX(z) > OLD_W - 12 ? OLD_W - 1 - x : 99;
  const edge = Math.min(x, z, WZ - 1 - z, east);
  if (edge < 6) h = Math.max(h, 26 - edge * 2);
  if (x > OLD_W - 10 && shoreX(z) < OLD_W - 12) h = Math.min(h, SEA - 3);
  return Math.max(1, Math.min(WY - 6, Math.round(h)));
}
function topBlock(x, z, h, steep) {
  const reg = regionAt(x, z), r = rand(x, z, 5);
  if (x >= OLD_W) return eastTop(x, z, h, steep, reg, r);
  if (h <= SEA + 1 && (reg === 'coast' || reg === 'saltmere' || x > shoreX(z) - 14 || near(x, z, 'lake') > 0.15)) return B.sand;
  if (reg === 'mesa' || reg === 'dunewell') return steep ? B.redstone : B.redsand;
  if (reg === 'ember') return steep ? B.redstone : r < 0.35 ? B.gravel : B.redstone;
  if (reg === 'mountain' || reg === 'frostgate') return h > 34 ? B.snow : steep ? B.stone : h > 26 ? B.gravel : B.grass;
  if (reg === 'rimefield') return steep ? B.stone : B.snow;
  if (reg === 'spire') return B.cobble;
  if (reg === 'ruins') return steep ? B.stone : r < 0.3 ? B.gravel : r < 0.42 ? B.moss : B.grass;
  if (reg === 'mistfen') return steep ? B.moss : r < 0.3 ? B.mud : B.grass;
  return steep ? B.stone : B.grass;
}

// ---------- the world grid ----------
export const W = { data: new Uint8Array(WX * WY * WZ), height: new Int16Array(WX * WZ), ents: [], crystals: [], homes: [], chests: [], spawns: [], decor: [], shards: [], signs: [], herbs: [], fish: [], ein: [], ein2: [], levers: [], valves: [], vents: [], docks: [], ores: [], digs: [], picks: [], echoes: [] };
const idx = (x, y, z) => (z * WX + x) * WY + y;
let OX = 0, OZ = 0;
const building = (town) => { if (town) { const r = REGIONS[town]; OX = r.c[0] - r.c0[0]; OZ = r.c[1] - r.c0[1]; } else OX = OZ = 0; };
export function get(x, y, z) { x += OX; z += OZ; if (x < 0 || z < 0 || x >= WX || z >= WZ || y < 0) return B.stone; if (y >= WY) return B.air; return W.data[idx(x, y, z)]; }
export function set(x, y, z, id) { x += OX; z += OZ; if (x < 0 || z < 0 || x >= WX || z >= WZ || y < 0 || y >= WY) return; W.data[idx(x, y, z)] = id; }
export const ground = (x, z) => { x = Math.max(0, Math.min(WX - 1, Math.floor(x))); z = Math.max(0, Math.min(WZ - 1, Math.floor(z))); for (let y = WY - 1; y > 0; y--) if (solid(get(x, y, z))) return y + 1; return 1; };
// standing ground that is dry: not sea, lake, marsh pool or lava
// the columns under a house's roof: nothing is set down up there
const ROOF = new Uint8Array(WX * WZ);
const underRoof = (x, z) => { x = Math.floor(x) + OX; z = Math.floor(z) + OZ; return x >= 0 && z >= 0 && x < WX && z < WZ && ROOF[z * WX + x] === 1; };
const dry = (x, z) => { if (underRoof(x, z)) return false; const g = ground(x, z), here = get(Math.floor(x), g, Math.floor(z)), top = get(Math.floor(x), g - 1, Math.floor(z)); return g > SEA + 1 && here !== B.water && here !== B.lava && !seeThrough(top) && top !== B.wood && top !== B.birch && top !== B.post && top !== B.cactus; };
// the nearest dry ground to (x0, z0), searching outward in rings
function dryNear(x0, z0, maxR = 70) {
  for (let r = 0; r <= maxR; r++) for (let a = 0; a < Math.max(1, r * 8); a++) {
    const x = Math.round(x0 + Math.cos(a / Math.max(1, r * 8) * Math.PI * 2) * r), z = Math.round(z0 + Math.sin(a / Math.max(1, r * 8) * Math.PI * 2) * r);
    if (x > 6 && z > 6 && x < WX - 7 && z < WZ - 7 && dry(x, z) && !solid(get(x, ground(x, z), z)) && !solid(get(x, ground(x, z) + 1, z))) return [x, z];
  }
  return [x0, z0];
}
const spot = (x, z, dy = 0) => { const [a, b] = dryNear(x, z); return [a + 0.5, ground(a, b) + dy, b + 0.5]; };

function fill(x0, y0, z0, x1, y1, z1, id) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) set(x, y, z, id); }
function tree(x, y, z, kind = 'oak') {
  const h = 4 + Math.floor(rand(x, z, 3) * 3), trunk = kind === 'birch' ? B.birch : B.wood, leaf = kind === 'autumn' ? B.orange : B.leaves;
  for (let k = 0; k < h; k++) set(x, y + k, z, trunk);
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = -1; dy <= 1; dy++) {
    if (Math.abs(dx) + Math.abs(dz) + Math.abs(dy) > 3) continue;
    if (get(x + dx, y + h + dy, z + dz) === B.air) set(x + dx, y + h + dy, z + dz, leaf);
  }
  set(x, y + h + 2, z, leaf);
}
// a giant mushroom: a pale stem and a wide red cap
function mushroom(x, y, z, h = 5 + Math.floor(rand(x, z, 13) * 4)) {
  for (let k = 0; k < h; k++) set(x, y + k, z, B.birch);
  const r = h > 7 ? 3 : 2;
  for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) { const d = Math.hypot(dx, dz); if (d <= r + 0.4 && get(x + dx, y + h, z + dz) === B.air) set(x + dx, y + h, z + dz, B.mushroom); if (d <= r - 0.8 && get(x + dx, y + h + 1, z + dz) === B.air) set(x + dx, y + h + 1, z + dz, B.mushroom); }
  return y + h + 2;
}
// a little house: walls, a door gap, a sloped roof
function house(x, y, z, w = 5, d = 5, wall = B.plank, roof = B.brick) {
  HOUSES.push({ x: x + OX, y, z: z + OZ, w, d });
  fill(x - 1, y - 1, z - 1, x + w, y - 1, z + d, B.cobble);
  fill(x - 1, y, z - 1, x + w, y + 3 + (w >> 1) + 2, z + d, B.air);
  for (let k = 0; k < 3; k++) for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) { if (i === 0 || j === 0 || i === w - 1 || j === d - 1) set(x + i, y + k, z + j, wall); }
  set(x + (w >> 1), y, z + d - 1, B.air); set(x + (w >> 1), y + 1, z + d - 1, B.air);
  for (let r = 0; r <= (w >> 1) + 1; r++) for (let j = -1; j <= d; j++) { set(x - 1 + r, y + 3 + r, z + j, roof); set(x + w - r, y + 3 + r, z + j, roof); }
  for (let i = x - 1; i <= x + w; i++) for (let j = z - 1; j <= z + d; j++) { const ax = i + OX, az = j + OZ; if (ax >= 0 && az >= 0 && ax < WX && az < WZ) ROOF[az * WX + ax] = 1; }
  // a house set on lower ground stands on a stone footing, with steps down from its door to the ground
  for (let i = x - 1; i <= x + w; i++) for (let j = z - 1; j <= z + d; j++) for (let yy = y - 2; yy > 0 && !solid(get(i, yy, j)); yy--) set(i, yy, j, B.cobble);
  const dx = x + (w >> 1);
  for (let k = 1; k <= 10; k++) {
    const j = z + d + k; let low = false;
    for (let i = dx - 1; i <= dx + 1; i++) { let s = y - 1; while (s > 0 && !solid(get(i, s, j))) s--; if (s + 1 < y - k) low = true; }
    if (!low) break;
    for (let i = dx - 1; i <= dx + 1; i++) for (let yy = y - k - 1; yy > 0 && !solid(get(i, yy, j)); yy--) set(i, yy, j, B.cobble);
  }
  return [x + (w >> 1) + 0.5, y, z + d + 0.5];
}
// every house built, for the rooftop climbs
const HOUSES = [];
const npc = (id, model, pos, talk, extra = {}) => W.ents.push({ type: 'npc', id, model: 'chars/' + model, pos: [pos[0] + OX, pos[1], pos[2] + OZ], face: 0, talk, ...extra });
const prop = (...ps) => { for (const p of ps) W.ents.push({ ...p, pos: [p.pos[0] + OX, p.pos[1], p.pos[2] + OZ] }); };

// key places other modules look up: villages' people, crystals, chests, home stones, monster spawns and the rest
export function generate() {
  const { data, height } = W;
  data.fill(0); ROOF.fill(0); HOUSES.length = 0;
  regReady = false; for (let z = 0; z < WZ; z++) for (let x = 0; x < WX; x++) REG[z * WX + x] = regionSlow(x, z); regReady = true;
  for (let z = 0; z < WZ; z++) for (let x = 0; x < WX; x++) height[z * WX + x] = columnHeight(x, z);
  for (let z = 0; z < WZ; z++) for (let x = 0; x < WX; x++) {
    const h = height[z * WX + x];
    let steep = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = height[Math.min(WZ - 1, Math.max(0, z + dz)) * WX + Math.min(WX - 1, Math.max(0, x + dx))]; steep = Math.max(steep, h - n); }
    const top = topBlock(x, z, h, steep >= 3), reg = regionAt(x, z);
    const base = (z * WX + x) * WY, under = top === B.redsand || top === B.redstone ? B.redstone : top === B.sand ? B.sand : top === B.cobble || top === B.gravel ? B.stone : B.dirt;
    for (let y = 0; y < h; y++) {
      let id = y === h - 1 ? top : y > h - 4 ? under : B.stone;
      if (reg === 'mesa' && y < h - 1 && y % 3 === 0) id = B.redsand;
      data[base + y] = id;
    }
    for (let y = h; y <= SEA; y++) data[base + y] = B.water;
    if (top === B.snow && h > 36 && rand(x, z, 9) > 0.7) set(x, h - 1, z, B.ice);
    // frozen ponds on the plain
    if (reg === 'rimefield' && fbm(x / 10, z / 10, 33) > 0.64) set(x, h - 1, z, B.ice);
    // the volcano's crater glows
    if (reg === 'ember' && near(x, z, 'ember') > 0.93) set(x, h - 1, z, B.lava);
  }
  // trees and mushrooms; block trees thin out where the KayKit trees stand in for them
  for (let z = 6; z < WZ - 6; z++) for (let x = 6; x < WX - 6; x++) {
    const h = height[z * WX + x], reg = regionAt(x, z), top = get(x, h - 1, z);
    if (h <= SEA + 1 || isClear(x, z)) continue;
    const r = rand(x, z, 11);
    if (reg === 'sporewood' && top === B.grass) { if (r < 0.012) mushroom(x, h, z); continue; }
    if (reg === 'mesa' || reg === 'dunewell') { if (top === B.redsand && r < 0.004) { const k = 2 + Math.floor(rand(x, z, 14) * 2); for (let y = 0; y < k; y++) set(x, h + y, z, B.cactus); } continue; }
    if (top !== B.grass) continue;
    const p = reg === 'forest' ? 0.03 : reg === 'lake' ? 0.008 : reg === 'mountain' ? 0.012 : reg === 'mistfen' ? 0.014 : reg === 'deepholm' && h > 40 ? 0.012 : 0;
    if (r < p) tree(x, h, z, reg === 'lake' ? 'birch' : reg === 'forest' && rand(x, z, 12) > 0.8 ? 'autumn' : 'oak');
  }
  W.ents = []; W.crystals = []; W.homes = []; W.chests = []; W.spawns = []; W.decor = []; W.shards = []; W.signs = []; W.herbs = []; W.fish = []; W.ein = [];
  W.ein2 = []; W.levers = []; W.valves = []; W.vents = []; W.docks = []; W.ores = []; W.digs = []; W.picks = []; W.echoes = []; GATES.length = 0;
  for (const [town, f] of [['hearth', buildHearthvale], ['fenside', buildFenside], ['saltmere', buildSaltmere], ['dunewell', buildDunewell], ['frostgate', buildFrostgate]]) { building(town); f(); building(null); }
  buildHermit(); buildRuins(); buildSpire();
  // the east, and what lies under the old land
  buildEast(); buildAbyss(); buildNoonHalls(); buildHell(); buildOldExtras();
  placeCrystals(); placeChests(); placeHomes(); placeSpawns(); placeShards(); placeSigns(); placeHerbs(); placeFishing(); placeEin(); placeDecor();
  placeEast();
  // climbs with a reward at the top, set where nothing else stands
  { const t = Date.now(); buildParkour(); W.pkMs = Date.now() - t; }
  // villagers, props and decorations set at a village's level stand on the ground actually under them
  for (const e of W.ents) if (e.type === 'npc' || e.type === 'prop') settle(e);
  for (const d of W.decor) if (!d.flat) settle(d);
  return W;
}
function settle(e) {
  const x = Math.floor(e.pos[0]), z = Math.floor(e.pos[2]), y = Math.round(e.pos[1]);
  if (Math.abs(e.pos[1] - y) > 0.01) return;
  const ok = (yy) => solid(get(x, yy - 1, z)) && (!solid(get(x, yy, z)) || get(x, yy, z) === B.post);
  if (ok(y)) return;
  for (const d of [1, -1, 2, -2]) if (ok(y + d)) { e.pos[1] = y + d; return; }
}
// villages, the ruins' heart and the spire keep their ground free of trees
function isClear(x, z) {
  for (const t of TOWNS) if (near(x, z, t) > 0) return true;
  if (Math.hypot(x - REGIONS.sporewood.c[0], z - REGIONS.sporewood.c[1]) < 7) return true;
  if (x >= OLD_W) return Math.hypot(x - VAEL.c[0], z - VAEL.c[1]) < 40 || (Math.abs(x - TOWER.x) < 16 && Math.abs(z - TOWER.z) < 16);
  return Math.hypot(x - SPIRE.x, z - SPIRE.z) < sc(30) || Math.hypot(x - REGIONS.ruins.c[0], z - REGIONS.ruins.c[1]) < 12;
}

// ---------- villages ----------
function buildHearthvale() {
  const y = 9;
  const doorA = house(206, y, 376, 6, 5), doorB = house(223, y, 376, 5, 5, B.plank, B.brick), doorC = house(212, y, 388, 5, 5, B.birch, B.brick);
  // a well in the square, a field of wheat
  fill(215, y, 384, 217, y, 386, B.cobble); set(216, y, 385, B.water);
  for (let x = 224; x <= 230; x++) for (let z = 386; z <= 392; z++) if (z % 2 === 0) set(x, y - 1, z, B.dirt);
  npc('elder', 'character-q', [216.5, y, 381.5], 'hv_elder');
  npc('shop1', 'character-f', [doorB[0], y, doorB[2] + 1], 'hv_shop', { shop: 'hearthvale' });
  npc('inn1', 'character-m', [doorA[0], y, doorA[2] + 1], 'hv_inn', { inn: true });
  npc('kid1', 'character-n', [220.5, y, 385.5], 'hv_kid', { face: 1 });
  npc('farmer1', 'character-c', [227.5, y, 389.5], 'hv_farmer', { face: 2 });
  npc('sage1', 'character-p', [doorC[0], y, doorC[2] + 1], 'hv_sage');
  npc('mom1', 'character-k', [210.5, y, 384.5], 'hv_mom', { face: 3 });
  prop({ type: 'prop', model: 'grave/lightpost-single', pos: [213.5, y, 381.5] }, { type: 'prop', model: 'grave/lightpost-single', pos: [219.5, y, 381.5] },
    { type: 'prop', model: 'grave/hay-bale', pos: [231.5, y, 385.5] }, { type: 'prop', model: 'dungeon/barrel', pos: [209.5, y, 382.5] });
  // a road north out of the village
  for (let z = 236; z < 376; z++) for (let w = -1; w <= 1; w++) { const x = 216 + w + Math.round(Math.sin(z / 9) * 2), g = ground(x, z); if (get(x, g - 1, z) === B.grass) set(x, g - 1, z, B.gravel); }
}
function buildFenside() {
  const y = 8;
  const a = house(132, y, 364, 5, 5, B.wood, B.moss), b = house(144, y, 366, 5, 5, B.wood, B.moss);
  npc('healer', 'character-k', [a[0], y, a[2] + 1], 'fs_healer');
  npc('granny', 'character-a', [b[0], y, b[2] + 1], 'fs_granny');
  npc('fenkid', 'character-d', [139.5, y, 376.5], 'fs_kid', { face: 2 });
  npc('shop4', 'character-g', [146.5, y, 377.5], 'fs_shop', { shop: 'fenside' });
  prop({ type: 'prop', model: 'grave/lantern-candle', pos: [137.5, y, 371.5] }, { type: 'prop', model: 'grave/bench', pos: [141.5, y, 372.5] });
}
function buildSaltmere() {
  const y = 8;
  const a = house(366, y, 326, 6, 5, B.plank, B.brick), b = house(380, y, 324, 5, 5, B.birch, B.brick), c = house(370, y, 340, 5, 5, B.plank, B.stone);
  // a pier out over the sea
  for (let x = 384; x <= 422; x++) for (let z = 335; z <= 337; z++) { if (ground(x, z) <= y) { set(x, y - 1, z, B.plank); for (let yy = 1; yy < y - 1; yy++) if (!solid(get(x, yy, z)) && (x % 4 === 0) && z !== 336) set(x, yy, z, B.wood); } }
  npc('shop5', 'character-b', [a[0], y, a[2] + 1], 'sm_shop', { shop: 'saltmere' });
  npc('inn5', 'character-o', [b[0], y, b[2] + 1], 'sm_inn', { inn: true });
  npc('fisher', 'character-r', [419.5, y, 337.5], 'sm_fisher', { face: 1 });
  npc('sister', 'character-h', [c[0], y, c[2] + 1], 'sm_sister');
  npc('sailor', 'character-e', [388.5, y, 333.5], 'sm_sailor', { face: 1 });
  prop({ type: 'prop', model: 'dungeon/barrel', pos: [386.5, y, 337.5] }, { type: 'prop', model: 'dungeon/barrel', pos: [387.5, y, 338.5] }, { type: 'prop', model: 'grave/lightpost-single', pos: [384.5, y, 334.5] });
}
function buildDunewell() {
  const y = 13;
  fill(314, y - 1, 222, 322, y - 1, 230, B.water); fill(315, y - 1, 223, 321, y - 1, 229, B.water);
  for (let x = 312; x <= 324; x++) for (let z = 220; z <= 232; z++) if ((x === 312 || x === 324 || z === 220 || z === 232) && get(x, y - 1, z) !== B.water) set(x, y - 1, z, B.sand);
  const dA = house(304, y, 220, 5, 5, B.redstone, B.redsand), dB = house(326, y, 222, 5, 5, B.redstone, B.redsand);
  tree(313, y, 221, 'oak'); tree(323, y, 231, 'oak');
  npc('shop2', 'character-g', [dA[0], y, dA[2] + 1], 'dw_shop', { shop: 'dunewell' });
  npc('inn2', 'character-l', [dB[0], y, dB[2] + 1], 'dw_inn', { inn: true });
  npc('digger', 'character-j', [318.5, y, 233.5], 'dw_digger');
  npc('nomad', 'character-e', [311.5, y, 226.5], 'dw_nomad', { face: 3 });
}
function buildFrostgate() {
  const y = 14;
  const fA = house(131, y, 172, 5, 5, B.birch, B.stone), fB = house(142, y, 173, 5, 5, B.birch, B.stone);
  npc('shop3', 'character-i', [fA[0], y, fA[2] + 1], 'fg_shop', { shop: 'frostgate' });
  npc('inn3', 'character-o', [fB[0], y, fB[2] + 1], 'fg_inn', { inn: true });
  npc('climber', 'character-b', [138.5, y, 185.5], 'fg_climber');
  npc('guard', 'character-d', [133.5, y, 183.5], 'fg_guard', { face: 3 });
  prop({ type: 'prop', model: 'grave/fire-basket', pos: [138.5, y, 180.5] });
}
// a hermit's hut in the middle of the mushroom grove
function buildHermit() {
  const [cx, cz] = REGIONS.sporewood.c, x = cx - 2, z = cz - 4, y = ground(cx, cz);
  fill(x - 3, y - 1, z - 3, x + 7, y - 1, z + 9, B.grass);
  const d = house(x, y, z, 5, 5, B.birch, B.mushroom);
  npc('hermit', 'character-a', [d[0], y, d[2] + 1], 'sw_hermit');
}
// the old capital: broken walls on a grid of streets, a toppled gate and a ruined tower at its heart
function buildRuins() {
  const [cx, cz] = REGIONS.ruins.c, y = 14;
  for (let gx = -4; gx <= 4; gx++) for (let gz = -4; gz <= 4; gz++) {
    const x0 = cx + gx * 8, z0 = cz + gz * 8;
    if (Math.hypot(gx, gz) < 1.2 || Math.hypot(gx, gz) > 4.3 || rand(gx, gz, 61) < 0.25) continue;
    const alongX = rand(gx, gz, 62) < 0.5, len = 4 + Math.floor(rand(gx, gz, 63) * 4);
    for (let k = 0; k < len; k++) {
      const x = x0 + (alongX ? k : 0), z = z0 + (alongX ? 0 : k), g = ground(x, z), hh = 1 + Math.floor(rand(x, z, 64) * 4);
      for (let yy = 0; yy < hh; yy++) set(x, g + yy, z, rand(x, z + yy, 65) < 0.3 ? B.moss : rand(x, yy, 66) < 0.5 ? B.brick : B.cobble);
    }
  }
  // the tower: a hollow square of brick, its top broken off; stairs wind up the outside
  for (let yy = y; yy < y + 11; yy++) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (Math.abs(dx) === 2 || Math.abs(dz) === 2 || yy === y + 10) if (!(yy > y + 8 && rand(dx, dz, 67) < 0.4)) set(cx + dx, yy, cz + dz, yy % 5 === 0 ? B.moss : B.brick);
  fill(cx - 1, y + 10, cz - 1, cx + 1, y + 10, cz + 1, B.brick);
  const ring = [[-3, -3], [-1, -3], [1, -3], [3, -3], [3, -1], [3, 1], [3, 3], [1, 3], [-1, 3], [-3, 3], [-3, 1]];
  ring.forEach(([dx, dz], i) => { const top = y + 1 + i; for (let yy = y; yy < top; yy++) set(cx + dx, yy, cz + dz, B.cobble); });
  // a gate of two columns facing the road south
  for (const s of [-3, 3]) { const g = ground(cx + s, cz + 30); for (let yy = 0; yy < 6; yy++) set(cx + s, g + yy, cz + 30, B.brick); }
  W.ents.push({ type: 'prop', model: 'grave/pillar-obelisk', pos: [cx - 6.5, y, cz + 8.5] }, { type: 'prop', model: 'grave/pillar-obelisk', pos: [cx + 7.5, y, cz + 8.5] });
}
// the spire: a ring of stone climbing in a spiral to a platform where the last guardian waits
export const SPIRE = { x: sc(218), z: sc(40), base: 24, top: 54 };
function buildSpire() {
  const { x: cx, z: cz, base, top } = SPIRE;
  for (let y = base; y <= top; y++) for (let dx = -7; dx <= 7; dx++) for (let dz = -7; dz <= 7; dz++) {
    const r = Math.hypot(dx, dz);
    if (r <= 3.2) set(cx + dx, y, cz + dz, y % 4 === 0 ? B.crystal : B.brick);
  }
  // the spiral path: one block up every few steps around the core
  for (let k = 0; k < (top - base) * 5; k++) {
    const a = k / 5 * 0.55, y = base + Math.floor(k / 5), r = 5;
    const x = Math.round(cx + Math.cos(a) * r), z = Math.round(cz + Math.sin(a) * r);
    for (let w = -1; w <= 1; w++) { set(x + w, y, z, B.cobble); set(x, y, z + w, B.cobble); }
  }
  fill(cx - 5, top + 1, cz - 5, cx + 5, top + 1, cz + 5, B.cobble);
  for (let dx = -5; dx <= 5; dx += 10) for (let dz = -5; dz <= 5; dz += 10) for (let y = top + 2; y <= top + 4; y++) set(cx + dx, y, cz + dz, B.crystal);
  // a gate of crystal across the foot of the spiral that opens for eight crystals
  W.ents.push({ type: 'gate', id: 'spiregate', pos: [cx + 5.5, base + 1, cz + 0.5], need: 8 });
  W.ents.push({ type: 'boss', id: 'prismheart', monster: 'prismheart', pos: [cx + 0.5, top + 2, cz + 0.5] });
}

// ---------- crystals ----------
// eight job crystals, each somewhere you have to work to reach
export const CRYSTALS = [
  { job: 'guardian', pos: [62, 300], how: 'pillar' },
  { job: 'ranger', pos: [420, 296], how: 'seastack' },
  { job: 'bard', pos: [216, 232], how: 'island' },
  { job: 'monk', pos: [124, 96], how: 'ledge' },
  { job: 'alchemist', pos: [372, 128], how: 'mesatop' },
  { job: 'chrono', pos: [218, 132], how: 'tower' },
  { job: 'dancer', pos: [322, 374], how: 'treetops' },
  { job: 'astro', pos: [90, 122], how: 'summit' },
];
for (const c of CRYSTALS) c.pos = c.pos.map(sc);
let summit = [0, 0];
function placeCrystals() {
  for (const c of CRYSTALS) {
    let [x, z] = c.pos;
    let y = ground(x, z);
    if (c.how === 'pillar') { y = column(x, z, y + 7, B.stone); stairs(x, z, -1, 0, 2, B.stone); }
    if (c.how === 'ledge') { y = column(x, z, y + 7, B.stone); stairs(x, z, 0, 1, 2, B.stone); }
    if (c.how === 'mesatop') { y = column(x, z, y + 3, B.redstone); stairs(x, z, 1, 0, 3, B.redstone); }
    // stepping stones out over the water, one block apart, each a little higher than the last
    if (c.how === 'seastack') { y = column(x, z, SEA + 6, B.stone); hops(x, z, -1, 0, SEA + 6, B.stone); }
    if (c.how === 'island') { for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) column(x + dx, z + dz, SEA + 2, B.sand); y = SEA + 2; hops(x, z, 0, 1, SEA + 3, B.stone, 1, 2); tree(x + 1, y, z + 1, 'birch'); }
    // the tops of mushroom stems, rising one block each, with gaps to jump
    if (c.how === 'treetops') { for (let dx = -26; dx <= 3; dx++) for (let dz = -4; dz <= 4; dz++) for (let yy = 8; yy < 40; yy++) { const id = get(x + dx, yy, z + dz); if (id === B.mushroom || id === B.birch) set(x + dx, yy, z + dz, B.air); } const g0 = ground(x, z); y = column(x, z, g0 + 9, B.birch); hops(x, z, -1, 0, g0 + 8, B.birch, 1); for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (dx || dz) set(x + dx, y - 1, z + dz, B.mushroom); }
    if (c.how === 'tower') y = 25;
    // the highest point of the mountain
    if (c.how === 'summit') { let best = 0; for (let dx = -36; dx <= 36; dx++) for (let dz = -36; dz <= 36; dz++) { const g = ground(x + dx, z + dz); if (g > best) { best = g; summit = [x + dx, z + dz]; } } [x, z] = summit; y = ground(x, z); }
    W.crystals.push({ job: c.job, pos: [x + 0.5, y + 0.8, z + 0.5] });
  }
}
// fill a column up to (not including) height top; returns the standing height on it
function column(x, z, top, id) { for (let y = 1; y < top; y++) if (!solid(get(x, y, z)) || seeThrough(get(x, y, z))) set(x, y, z, id); return top; }
// steps leading away from (x, z) in direction (dx, dz), each `step` lower than the one before, until they meet the ground
function stairs(x, z, dx, dz, step, id) {
  let h = ground(x, z) - step;
  for (let k = 1; k < 20; k++) { const sx = x + dx * k, sz = z + dz * k; if (h <= ground(sx, sz)) break; column(sx, sz, h, id); h -= step; }
}
// posts with a one-block gap between them, each `drop` lower than the last, until one reaches dry ground
function hops(x, z, dx, dz, h, id, drop = 1, k0 = 1) {
  for (let k = k0; k < 70; k++) { const sx = x + dx * k * 2, sz = z + dz * k * 2; h -= drop; const g = ground(sx, sz); if (g > SEA + 1 && h <= g + 1) break; column(sx, sz, Math.max(SEA + 2, h), id); }
}

// ---------- chests and home stones ----------
function placeChests() {
  const L = [
    // around Hearthvale and the fields
    [190, 350, 'potion', 3], [252, 342, 'ether', 2], [170, 300, 'leathervest'], [262, 284, 'emerald'], [244, 410, 'shortbow'],
    // Fenside and the marsh
    [152, 392, 'potion', 2], [58, 420, 'powerring'], [30, 386, 'hipotion', 2], [96, 414, 'phoenix'], [44, 360, 'moonbow'],
    // the forest
    [48, 276, 'kris'], [112, 262, 'tent', 2], [72, 322, 'charm'], [30, 300, 'ether', 2],
    // the lake and the coast
    [244, 200, 'sagering'], [182, 246, 'hipotion'], [400, 252, 'hipotion', 2], [372, 296, 'longbow'], [396, 360, 'fishcharm'],
    // the mushroom grove
    [308, 380, 'tigerclaw'], [352, 412, 'ether', 3], [366, 378, 'hipotion', 2],
    // Dunewell and the mesa
    [330, 244, 'boots'], [290, 214, 'tent', 2], [360, 110, 'warhammer'], [300, 150, 'phoenix', 2], [346, 92, 'chainmail'], [384, 160, 'thriftring'],
    // the volcano
    [412, 74, 'flamering'], [380, 28, 'regenring'], [396, 52, 'emberblade'],
    // the ruins
    [200, 110, 'guardring'], [238, 120, 'runeblade'], [212, 154, 'ether', 3], [196, 140, 'blackbelt'],
    // the mountains and the frozen plain
    [98, 84, 'cape'], [56, 112, 'frostmail'], [122, 150, 'phoenix'], [40, 44, 'starrod'], [84, 20, 'ribbon'], [24, 62, 'guardring'],
    // below the spire
    [200, 30, 'prismmail'], [238, 34, 'crystalblade'], [210, 62, 'prismstaff'],
  ];
  for (const [x0, z0, item, n = 1] of L) {
    // a chest that would land in the water moves to the nearest dry ground
    W.chests.push({ id: `c${x0}_${z0}`, item, n, pos: spot(sc(x0), sc(z0)) });
  }
  // supply caches all over the wider land: what is inside depends on how dangerous the place is
  const LOOT = {
    low: [['potion', 3], ['ether', 1], ['antidote', 3], ['eyedrops', 2], ['lens', 2], ['tent', 1], ['potion', 2]],
    mid: [['hipotion', 1], ['ether', 2], ['phoenix', 1], ['lens', 3], ['tent', 1], ['eyedrops', 3], ['goggles', 1], ['stargazer', 1]],
    high: [['hipotion', 2], ['phoenix', 2], ['ether', 3], ['hipotion', 3], ['salamander', 1], ['snowcoat', 1], ['icebrand', 1], ['quickcharm', 1]],
  };
  const TIER = { meadow: 'low', forest: 'low', lake: 'low', mistfen: 'low', coast: 'mid', sporewood: 'mid', mesa: 'mid', ruins: 'mid', mountain: 'high', rimefield: 'high', ember: 'high', spire: 'high' };
  let k = 0;
  for (let gz = 0; gz < 9; gz++) for (let gx = 0; gx < 9; gx++) {
    const x0 = Math.round((gx + 0.2 + rand(gx, gz, 80) * 0.6) * OLD_W / 9), z0 = Math.round((gz + 0.2 + rand(gx, gz, 81) * 0.6) * WZ / 9), reg = regionAt(x0, z0), tier = TIER[reg];
    if (!tier || W.chests.some((c) => Math.hypot(c.pos[0] - x0, c.pos[2] - z0) < 30)) continue;
    const list = LOOT[tier], [item, n] = list[Math.floor(rand(gx, gz, 82) * list.length)];
    W.chests.push({ id: `cache${gx}_${gz}`, item, n, pos: spot(x0, z0) }); k++;
  }
}
// stones that heal, save and let you warp between the ones you have touched
export const HOMES = [['h_fen', 142, 370], ['h_forest', 92, 292], ['h_dune', 320, 236], ['h_frost', 136, 182], ['h_spore', 330, 398],
  ['h_ruins', 218, 160], ['h_peak', 92, 150], ['h_rime', 70, 48], ['h_ember', 376, 84], ['h_spire', 230, 50],
  // waystones out in the wider land
  ['h_meadow', 216, 318], ['h_lake', 244, 262], ['h_coast', 392, 262], ['h_mesa', 304, 176], ['h_mist', 92, 396], ['h_wood', 52, 250], ['h_mtn', 60, 176]];
function placeHomes() {
  W.homes.push({ id: 'h_hearth', pos: spot(...tw('hearth')(218, 380)) }, { id: 'h_salt', pos: spot(...tw('saltmere')(382, 330)) });
  for (const [id, x, z] of HOMES) W.homes.push({ id, pos: spot(sc(x), sc(z)) });
}

// ---------- monsters ----------
export const SPAWN = {
  meadow: ['slime', 'bunny', 'chick', 'hog', 'dewdrop', 'nightshade', 'puffcap'], forest: ['caterpillar', 'monkey', 'orc', 'bluejelly', 'woodogre', 'thornwolf', 'leafsprite', 'mossgolem'], coast: ['crab', 'fish', 'parrot', 'bluejelly', 'shellgull', 'hermitcrab'], lake: ['wisp', 'fish', 'ghost', 'minion', 'piranha', 'lilyfrog', 'lakeglub'],
  mistfen: ['bogslime', 'minion', 'ghost', 'caterpillar', 'bogfrog', 'mirehand', 'fenwisp'], sporewood: ['sporeling', 'sporetreant', 'monkey', 'bluejelly', 'mushnub', 'sporebrute', 'bloomslime'],
  mesa: ['lion', 'scorpion', 'tiger', 'cactoro', 'dusthog', 'bigcactoro', 'redhawk'], ember: ['magmaslime', 'emberwisp', 'magmagolem', 'emberimp', 'cinderhound', 'lavafiend'], ruins: ['skeleton', 'skelmage', 'zombie', 'ruinguard', 'ruingoblin', 'lumeranshade', 'hollowarmor', 'ruinprowler'],
  mountain: ['skeleton', 'skelmage', 'golem', 'yeti', 'ridgeogre', 'cragbull', 'cragroc'], rimefield: ['yeti', 'frostjelly', 'icewisp', 'golem', 'rimeyeti', 'snowpuff', 'rimegolem'], spire: ['vampire', 'crysgolem', 'skelrogue', 'ghost', 'spiredemon', 'prismmote', 'crystalknight'],
  // the east
  coral: ['coraltoad', 'coralcrab', 'mongoose', 'reefmask', 'coraljelly', 'coralglub', 'reefbrute'], cloud: ['galebirb', 'skywasp', 'cloudalpaca', 'whirlwisp', 'skystone', 'wyvernling', 'stormbirb', 'cloudpuff', 'cloudstrider'],
  clock: ['cogling', 'geardrone', 'gearmech', 'tickbomb'], clocktower: ['cogling', 'gearmech', 'steamgolem', 'geardrone', 'brassgiant', 'tickbomb', 'brasssentry'], deepholm: ['dinoling', 'moonhare', 'raptor', 'fernstalker', 'sparkdino'],
  vael: ['drownedwraith', 'tidespecter', 'drownedguard', 'coralskel', 'abyssglub', 'inkhorror', 'sirenshade', 'pearlcrab'], deep: ['raptor', 'behemoth', 'crusher', 'glowshroom', 'spikecap', 'thornblob', 'cavefrog', 'fungallord', 'cavetroll', 'crystalcrawler'],
  abyss: ['abyssfiend', 'voiddrake', 'voidspecter', 'obsidiangolem', 'umbralogre', 'echomask', 'voidwalker', 'voidooze', 'nightmare', 'abyssgiant'], noonhall: ['courtier', 'sunknight', 'gildedsentinel', 'solarwisp', 'gildedmage', 'sunhound'],
  eastsea: ['glubfin', 'gloomfish', 'ironcatfish', 'squidling', 'razorfin', 'angler', 'volteel'],
};
// the rare find of some places: a few spawn points hold one instead (see data3.js RARE_AT)
export const RARE_SPAWN = { meadow: 'goldjelly', mountain: 'silvergolem', spire: 'prismslime', clocktower: 'goldcog', deepholm: 'elderhare', abyss: 'shadowprism' };
const rareOr = (reg, x, z, id) => (RARE_SPAWN[reg] && rand(x, z, 31) < 0.03 ? RARE_SPAWN[reg] : id);
// monsters that only walk at night
export const NIGHT = new Set(['ghost', 'wisp', 'nightshade', 'fenwisp']);
function placeSpawns() {
  let k = 0;
  for (let z = 8; z < WZ - 8; z += 10) for (let x = 8; x < OLD_W - 8; x += 10) {
    const reg = regionAt(x, z), list = SPAWN[reg];
    if (!list || REGIONS[reg].town || isClear(x, z)) continue;
    if (rand(x, z, 21) > 0.42) continue;
    if (!dry(x, z)) continue;
    W.spawns.push({ id: 's' + (k++), reg, monster: rareOr(reg, x, z, list[Math.floor(rand(x, z, 22) * list.length)]), pos: [x + 0.5, ground(x, z), z + 0.5] });
  }
  // the guardians of the lands
  const boss = (id, monster, x, z, raw = false) => { const p = raw ? spot(x, z) : spot(sc(x), sc(z)); W.spawns.push({ id, monster, boss: true, reg: regionAt(p[0], p[2]), pos: p }); };
  boss('b_treant', 'treant', 66, 286);
  boss('b_bog', 'bogkeeper', 62, 404);
  boss('b_myco', 'sporelord', 346, 404);
  boss('b_mesa', 'mesaking', 366, 118);
  boss('b_ruin', 'fallenknight', REGIONS.ruins.c[0], REGIONS.ruins.c[1] + 10, true);
  boss('b_wyrm', 'frostwyrm', summit[0] + 4, summit[1] + 5, true);
  boss('b_ember', 'emberdrake', 386, 52);
  // field guardians: optional, each near a home stone
  boss('f_boar', 'boarking', 58, 258);
  boss('f_sand', 'sandcolossus', 310, 170);
  boss('f_glacius', 'glacius', 64, 42);
  boss('p_star', 'stareater', 238, 60);
}

// ---------- memory shards, signs, herbs, fishing spots, the traveller ----------
const SHARD_AT = [[180, 320], [262, 300], [240, 412], [126, 358], [50, 410], [92, 380], [36, 366], [58, 258], [122, 304], [80, 334], [252, 252], [398, 268], [410, 320],
  [318, 410], [358, 368], [298, 252], [300, 110], [352, 172], [402, 38], [198, 118], [240, 146], [60, 142], [38, 26], [202, 28]];
function placeShards() { SHARD_AT.forEach(([x, z], i) => W.shards.push({ id: i, pos: spot(sc(x), sc(z), 0) })); }
const SIGN_AT = { s_hearth: [219, 360], s_fen: [160, 372], s_lake: [216, 282], s_salt: [360, 334], s_dune: [302, 238], s_ember: [372, 88], s_ruins: [222, 172], s_frost: [150, 196], s_rime: [80, 62], s_spire: [222, 76], s_spore: [314, 368], s_forest: [122, 288], s_mist: [102, 388], s_mtn: [112, 170] };
function placeSigns() { for (const [id, [x, z]] of Object.entries(SIGN_AT)) W.signs.push({ id, pos: spot(sc(x), sc(z)), rot: rand(x, z, 70) * 6.28 }); }
function placeHerbs() {
  for (const [kind, reg, n, s] of [['moonherb', 'mistfen', 12, 80], ['glowcap', 'sporewood', 10, 90]]) {
    let got = 0;
    for (let k = 0; got < n && k < 900; k++) {
      const r = REGIONS[reg], a = rand(k, s, 1) * Math.PI * 2, d = rand(k, s, 2) * r.r * 0.85, x = Math.round(r.c[0] + Math.cos(a) * d), z = Math.round(r.c[1] + Math.sin(a) * d);
      if (regionAt(x, z) !== reg || !dry(x, z) || solid(get(x, ground(x, z), z)) || W.herbs.some((h) => Math.hypot(h.pos[0] - x, h.pos[2] - z) < 9)) continue;
      W.herbs.push({ id: kind + got, kind, pos: [x + 0.5, ground(x, z), z + 0.5] }); got++;
    }
  }
}
// a dry block beside the water to cast from
function shoreSpot(x0, z0, kind) {
  for (let r = 0; r < 60; r++) for (let a = 0; a < Math.max(1, r * 8); a++) {
    const x = Math.round(x0 + Math.cos(a / Math.max(1, r * 8) * Math.PI * 2) * r), z = Math.round(z0 + Math.sin(a / Math.max(1, r * 8) * Math.PI * 2) * r);
    if (!dry(x, z) || solid(get(x, ground(x, z), z))) continue;
    const g = ground(x, z);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (get(x + dx, g - 1, z + dz) === B.water || (get(x + dx, SEA, z + dz) === B.water && ground(x + dx, z + dz) <= SEA && g <= SEA + 3)) return W.fish.push({ id: 'f' + W.fish.length, kind, pos: [x + 0.5, g, z + 0.5], water: [x + dx + 0.5, z + dz + 0.5] });
  }
}
function placeFishing() {
  const pier = tw('saltmere')(421, 336);
  shoreSpot(sc(216), sc(268), 'lake'); shoreSpot(sc(216), sc(196), 'lake'); W.fish.push({ id: 'pier', kind: 'sea', pos: [pier[0] + 0.5, 8, pier[1] + 0.5], water: [pier[0] + 2.5, pier[1] + 0.5] }); shoreSpot(sc(398), sc(262), 'sea'); shoreSpot(sc(84), sc(400), 'marsh'); shoreSpot(...REGIONS.dunewell.c, 'oasis');
  shoreSpot(sc(250), sc(330), 'lake'); shoreSpot(sc(40), sc(410), 'marsh'); shoreSpot(sc(400), sc(380), 'sea');
}
// where the cloaked traveller is seen, and how many crystals you need before each meeting
export const EIN_STEPS = [0, 1, 2, 4, 6, 8];
function placeEin() { W.ein.push(spot(...tw('hearth')(216, 352))); for (const [x, z] of [[204, 268], [328, 236], [222, 168], [146, 188], [234, 56]]) W.ein.push(spot(sc(x), sc(z))); }

// KayKit trees, rocks and props scattered over the open ground; trees get an invisible post to bump into
function placeDecor() {
  const TREES = ['hex/tree_single_A.gltf', 'hex/tree_single_B.gltf', 'hex/trees_A_small.gltf', 'hex/trees_B_small.gltf', 'hex/trees_A_medium.gltf', 'hex/trees_B_medium.gltf'];
  const ROCKS = ['hex/rock_single_A.gltf', 'hex/rock_single_B.gltf', 'hex/rock_single_C.gltf', 'hex/rock_single_D.gltf', 'hex/rock_single_E.gltf'];
  const PINES = ['grave/pine', 'grave/pine-crooked', 'grave/pine-fall'];
  const GRAVES = ['grave/gravestone-cross', 'grave/gravestone-round', 'grave/urn-round', 'grave/rocks-tall'];
  const PALMS = ['pirate/palm-straight', 'pirate/palm-bend', 'pirate/palm-detailed-straight'];
  const add = (model, x, y, z, h, post = false) => { W.decor.push({ model, pos: [x + 0.5, y, z + 0.5], h, rot: rand(x, z, 44) * 6.28 }); if (post) { set(x, y, z, B.post); set(x, y + 1, z, B.post); } };
  for (let z = 6; z < WZ - 6; z += 3) for (let x = 6; x < WX - 6; x += 3) {
    const reg = regionAt(x, z), r = rand(x, z, 41);
    if (REGIONS[reg].town || isClear(x, z)) continue;
    const y = ground(x, z), top = get(x, y - 1, z);
    if (!dry(x, z) || solid(get(x, y, z)) || solid(get(x, y + 1, z))) continue;
    const pick = (a) => a[Math.floor(rand(x, z, 42) * a.length)];
    if (top === B.grass && ['meadow', 'lake', 'forest', 'mistfen'].includes(reg) && r < (reg === 'forest' ? 0.16 : reg === 'mistfen' ? 0.08 : 0.07)) add(pick(TREES), x, y, z, 3.2 + rand(x, z, 43) * 1.6, true);
    else if ((top === B.snow || top === B.gravel || (top === B.grass && reg === 'mountain')) && ['mountain', 'rimefield'].includes(reg) && r < 0.07) add(pick(PINES), x, y, z, 3 + rand(x, z, 43) * 2, true);
    else if (reg === 'mistfen' && r > 0.96) add(pick(GRAVES), x, y, z, 0.9 + rand(x, z, 46) * 0.4);
    else if (reg === 'ruins' && r > 0.9) add(r > 0.97 ? 'dungeon/column' : pick(GRAVES), x, y, z, r > 0.97 ? 2.6 : 0.9);
    else if (reg === 'sporewood' && r > 0.93) add('grave/pumpkin', x, y, z, 0.6 + rand(x, z, 46) * 0.4);
    else if (x >= OLD_W && ['coral', 'clock', 'cloud', 'deepholm'].includes(reg) && (top === B.grass || top === B.sand) && r < (reg === 'coral' ? 0.06 : 0.035)) add(reg === 'coral' || top === B.sand ? pick(PALMS) : pick(TREES), x, y, z, 3.4 + rand(x, z, 43) * 1.8, true);
    else if (x >= OLD_W && (reg === 'eastsea' || reg === 'vael')) { /* nothing grows on the sea */ }
    else if (r > 0.92 && reg !== 'spire') add(pick(ROCKS), x, y, z, 0.5 + rand(x, z, 46) * 0.5);
  }
  // a lived-in village: crates, barrels, a weapon rack, flags
  const y = 9, hv = tw('hearth');
  for (const [m, x0, z0, h] of [['hex/barrel.gltf', 210, 382, 0.9], ['hex/crate_A_small.gltf', 211, 383, 0.8], ['hex/sack.gltf', 221, 383, 0.6], ['hex/weaponrack.gltf', 220, 378, 1.2], ['hex/flag_blue.gltf', 214, 378, 1.7], ['hex/flag_blue.gltf', 219, 378, 1.7], ['hex/wheelbarrow.gltf', 230, 384, 0.9], ['hex/bucket_water.gltf', 217, 383, 0.5], ['hex/resource_lumber.gltf', 205, 384, 0.8]]) { const [x, z] = hv(x0, z0); W.decor.push({ model: m, pos: [x + 0.5, y, z + 0.5], h, rot: rand(x, z, 3) * 6.28 }); }
  for (const [x, z] of [tw('dunewell')(302, 230), tw('dunewell')(332, 232), tw('frostgate')(128, 186), tw('saltmere')(372, 346), tw('fenside')(150, 360)]) W.decor.push({ model: 'hex/tent.gltf', pos: [x + 0.5, ground(x, z), z + 0.5], h: 2.2, rot: rand(x, z, 4) * 6.28 });
  // lily pads on the lake and the marsh pools
  for (let k = 0; k < 200; k++) {
    const lake = k < 80, c = REGIONS[lake ? 'lake' : 'mistfen'].c, a = rand(k, 1, 50) * 6.28, d = lake ? sc(8) + rand(k, 2, 51) * sc(20) : rand(k, 2, 51) * sc(40), x = Math.floor(c[0] + Math.cos(a) * d), z = Math.floor(c[1] + Math.sin(a) * d);
    if (get(x, SEA, z) === B.water && get(x, SEA + 1, z) === B.air) W.decor.push({ model: 'hex/waterlily_A.gltf', pos: [x + 0.5, SEA + 0.85, z + 0.5], h: 0.12, rot: a, flat: true });
  }
}

// ---------- the Eastern Sea and the places under the old land ----------
// coral isles and a harbour village, the drowned city of Vael inside a ring of coral, the clockwork tower on its
// island, islands floating in the sky, Deepholm and the cave world inside it, and under the old continent the
// Noon Halls beneath Old Lumera and the Prism Abyss beneath the Spire
export const VAEL = { c: [1180, 830], r: 32 };
export const TOWER = { x: 1215, z: 405, x0: 1205, x1: 1225, z0: 395, z1: 415, base: 12 };
export const DEEP = { c: [1150, 140], r: 52, ceil: 36 };
export const DELVE = { c: [1150, 116], r: 11 };
const NEST = [1122, 110];
export const NOON = { x: sc(218), z: sc(132) - 40, r: 24 };
// the Sky Citadel: a city on a floating disc high over the open sea between the old land and the cloud isles, reached
// only by the long stair that winds round a white tower on the islet below it
export const SKYC = { x: 1000, z: 500, r: 22, y: 52, tx: 1000, tz: 532, foot: 10 };
// the Dragon Trench: a deep floor in the open sea south of Clockwork Isle, ringed by a low reef, with kelp, crystals and
// the Dragon King's palace standing dry inside its walls (its roof just breaking the waves; pz: the palace's middle);
// an islet on the north rim to dive from
export const TRENCH = { c: [1228, 616], r: 44, pz: 612, isle: [1228, 560] };
TRENCH.throne = [TRENCH.c[0] + 0.5, 3, TRENCH.pz - 9.5];
// the Underworld: a cavern under Emberpeak whose floor steps down to the north, a river of lava with a bridge across it,
// and King Yama's hall beyond; the way in is a stair from the Gate of Ghosts on the volcano's south slope, sealed until
// the Dragon King is beaten (gate: where the seal stands, set when it is built)
export const HELL = { x: sc(396), z: sc(52), r: 38, ceil: 24, gate: null };
HELL.throne = [HELL.x + 0.5, 5, HELL.z - 31.5];
// the sky islands: [x, z, top, radius]
export const SKY = [[1030, 378, 38, 8], [1052, 358, 40, 9], [1074, 336, 42, 9], [1050, 316, 44, 15], [1088, 296, 46, 11], [1022, 300, 42, 8], [1052, 296, 54, 5], [1096, 360, 40, 7]];
// world gates: blocks that stand until something lets them go (see applyWorldFlags)
export const GATES = [];
// islands rising out of the sea: [x, z, radius, top]
const ISLES = [
  [1040, 650, 38, 9],
  [1001, 700, 10, 9], [1085, 606, 9, 10], [1100, 700, 12, 10], [995, 598, 8, 9], [1060, 736, 9, 9], [1120, 652, 8, 11],
  [1200, 420, 52, 12],
  [1030, 394, 10, 10],
  [1000, 534, 13, 10],
  [1232, 830, 6, 10], [1154, 785, 6, 10], [1154, 875, 6, 10],
  [1228, 560, 6, 9],
];
function eastHeight(x, z) {
  let h = SEA - 3 + (fbm(x / 40, z / 40, 90) - 0.5) * 2;
  for (const [cx, cz, r, top] of ISLES) {
    if (Math.abs(x - cx) > r * 1.16 || Math.abs(z - cz) > r * 1.16) continue;
    const d = Math.hypot(x - cx, z - cz) / (r * (0.85 + fbm(x / 14, z / 14, 91) * 0.3));
    if (d < 1) h = Math.max(h, SEA + 1 + Math.min(1, (1 - d) * 3) * (top - SEA - 1));
  }
  // Deepholm: a high plateau with a beach round its foot
  const dd = Math.hypot(x - DEEP.c[0], z - DEEP.c[1]);
  if (dd < 78) h = Math.max(h, dd < 60 ? 46 + (fbm(x / 20, z / 20, 92) - 0.5) * 2 : dd < 68 ? 46 - (dd - 60) / 8 * 38 : SEA + 2 - (dd - 68) / 10 * 4);
  // the Dragon Trench: the floor on the bottom of the world, a reef round it
  const dt = Math.hypot(x - TRENCH.c[0], z - TRENCH.c[1]);
  if (dt < TRENCH.r) h = 1 + (fbm(x / 9, z / 9, 160) > 0.62 ? 1 : 0); else if (dt < TRENCH.r + 5) h = Math.max(h, SEA - 2);
  // Vael: a basin below the sea inside a ring of coral
  const dv = Math.hypot(x - VAEL.c[0], z - VAEL.c[1]);
  if (dv < VAEL.r) h = 2; else if (dv < VAEL.r + 4.5) h = 10;
  for (const t of TOWNS) { const k = near(x, z, t); if (k > 0) h = h + (REGIONS[t].base - h) * Math.min(1, k * 2.5); }
  const edge = Math.min(z, WZ - 1 - z, WX - 1 - x);
  if (edge < 6) h = Math.max(h, 26 - edge * 2);
  return Math.max(1, Math.min(WY - 6, Math.round(h)));
}
function eastTop(x, z, h, steep, reg, r) {
  const dv = Math.hypot(x - VAEL.c[0], z - VAEL.c[1]);
  if (dv < VAEL.r) return r < 0.3 ? B.coral : B.sandstone;
  if (dv < VAEL.r + 4.5) return B.coral;
  const dt = Math.hypot(x - TRENCH.c[0], z - TRENCH.c[1]);
  if (dt < TRENCH.r) return r < 0.12 ? B.coral : r < 0.45 ? B.gravel : B.sand;
  if (dt < TRENCH.r + 5) return r < 0.5 ? B.coral : B.stone;
  if (h <= SEA) return r < 0.22 ? B.coral : B.sand;
  if (h <= SEA + 2) return B.sand;
  if (reg === 'clock' || reg === 'cogwick') return steep ? B.stone : r < 0.15 ? B.gravel : B.grass;
  return steep ? B.stone : B.grass;
}
// where a body can stand near height y in column (x, z): the feet's height, or -1
export function standAt(x, y, z, below = 5) {
  x = Math.floor(x); z = Math.floor(z);
  const y0 = Math.floor(y + 1.2);
  for (let yy = y0; yy >= y0 - below; yy--) { const here = get(x, yy, z); if (solid(get(x, yy - 1, z)) && !solid(here) && !solid(get(x, yy + 1, z)) && here !== B.water && here !== B.lava) return yy; }
  return -1;
}
// the nearest standing place to (x0, y, z0), for places under a roof or in the sky
function spotAt(x0, y, z0, maxR = 20) {
  for (let r = 0; r <= maxR; r++) for (let a = 0; a < Math.max(1, r * 8); a++) {
    const x = Math.round(x0 + Math.cos(a / Math.max(1, r * 8) * Math.PI * 2) * r), z = Math.round(z0 + Math.sin(a / Math.max(1, r * 8) * Math.PI * 2) * r);
    const s = standAt(x, y, z, 6);
    if (s > 0 && Math.abs(s - y) <= 5 && get(x, s - 1, z) !== B.post) return [x + 0.5, s, z + 0.5];
  }
  return [x0 + 0.5, y, z0 + 0.5];
}
// which place you are in, counting the ones under a roof
export function regionAt3(x, y, z) {
  if (x >= OLD_W) {
    if (x >= TOWER.x0 && x <= TOWER.x1 + 1 && z >= TOWER.z0 && z <= TOWER.z1 + 1 && y >= TOWER.base - 0.5) return 'clocktower';
    if (y >= SKYC.y - 4 && Math.hypot(x - SKYC.x, z - SKYC.z) < SKYC.r + 3) return 'skycity';
    const dd = Math.hypot(x - DEEP.c[0], z - DEEP.c[1]);
    if (dd < DEEP.r + 3 && y < DEEP.ceil) return Math.hypot(x - DELVE.c[0], z - DELVE.c[1]) < DELVE.r + 2 ? 'delvers' : 'deep';
  } else {
    if (y < 22 && Math.hypot(x - SPIRE.x, z - SPIRE.z) < 42) return 'abyss';
    if (y < 12.5 && Math.hypot(x - NOON.x, z - NOON.z) < NOON.r + 2) return 'noonhall';
    if (y < HELL.ceil && Math.hypot(x - HELL.x, z - HELL.z) < HELL.r + 2) return 'hell';
  }
  return regionAt(x, z);
}
const npcm = (id, model, pos, talk, extra = {}) => W.ents.push({ type: 'npc', id, model, pos: [pos[0] + OX, pos[1], pos[2] + OZ], face: 0, talk, ...extra });
const pushGate = (id, open, blocks) => { GATES.push({ id, open, blocks, isOpen: false }); for (const [x, y, z, b] of blocks) set(x, y, z, b); };

function buildEast() { buildTidehaven(); buildCogwick(); buildSky(); buildVael(); buildTower(); buildDeep(); buildReef(); buildSkyCity(); buildTrench(); }
// the Dragon Trench: kelp (green columns) and crystals on the floor, four stacks breaking the surface round the rim, and
// the palace: 23 by 21, a floor of gold and sky-stone a block up, dry inside (four blocks high), walls of sky-stone
// banded with gold, the roof at the sea's top, gold towers at the corners, a door to the south, rows of coral pillars
// and the Dragon King's dais at the north end
function buildTrench() {
  const [cx, cz] = TRENCH.c, R = TRENCH.r, pz = TRENCH.pz, x0 = cx - 11, x1 = cx + 11, z0 = pz - 14, z1 = pz + 6;
  for (let z = cz - R; z <= cz + R; z++) for (let x = cx - R; x <= cx + R; x++) {
    if (Math.hypot(x - cx, z - cz) > R - 1 || (x >= x0 - 3 && x <= x1 + 3 && z >= z0 - 3 && z <= z1 + 6)) continue;
    const r = rand(x, z, 161), g = W.height[z * WX + x];
    if (r < 0.03) { const k = 2 + Math.floor(rand(x, z, 162) * 3); for (let y = g; y < g + k && y < SEA; y++) set(x, y, z, B.hedge); }
    else if (r > 0.994) { const k = 2 + Math.floor(rand(x, z, 163) * 3); for (let y = g; y < g + k && y < SEA; y++) set(x, y, z, B.crystal); }
  }
  for (const a of [0.5, 2.1, 3.6, 5.2]) {
    const sx = Math.round(cx + Math.cos(a) * (R - 4)), sz = Math.round(cz + Math.sin(a) * (R - 4));
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (Math.abs(dx) + Math.abs(dz) < 2) for (let y = 1; y <= SEA + 3; y++) set(sx + dx, y, sz + dz, y > SEA + 1 ? B.coral : B.stone);
  }
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const wall = x === x0 || x === x1 || z === z0 || z === z1;
    set(x, 0, z, B.sandstone); set(x, 1, z, (x + z) % 2 ? B.gold : B.skystone);
    for (let y = 2; y <= SEA; y++) set(x, y, z, y === SEA ? B.skystone : wall ? (y === 4 ? B.gold : B.skystone) : B.air);
  }
  for (const sx of [x0, x1]) for (const sz of [z0, z1]) for (let y = 2; y <= SEA + 4; y++) set(sx, y, sz, y === SEA + 4 ? B.crystal : B.gold);
  for (let x = cx - 1; x <= cx + 1; x++) for (let y = 2; y <= 4; y++) set(x, y, z1, B.air);
  for (const px of [cx - 6, cx + 6]) for (let z = z0 + 3; z <= z1 - 2; z += 4) for (let y = 2; y < SEA; y++) set(px, y, z, y === SEA - 1 ? B.crystal : B.coral);
  fill(cx - 3, 2, z0 + 1, cx + 3, 2, z0 + 4, B.gold); fill(cx - 1, 3, z0 + 1, cx + 1, 3, z0 + 1, B.silver);
  for (let z = z1 + 1; z <= z1 + 8; z++) for (let x = cx - 1; x <= cx + 1; x++) set(x, 0, z, B.gold);
}
// the Sky Citadel. The stair: two steps along for every one up, two blocks wide, round a 7 x 7 tower of sky-stone,
// with a low wall on the outside, about two and a half turns from the islet (y 10) to the city (y 52); then a
// bridge north onto the disc. The disc: sky-stone, thick in the middle and thin at the rim, streets in a cross,
// a fountain, gardens, houses, four crystal spires and a palace at the north end with the summit chest
function buildSkyCity() {
  const { x: cx, z: cz, r, y, tx, tz, foot } = SKYC;
  // the tower
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) for (let yy = 1; yy < y; yy++) {
    const band = (yy - foot) % 8 === 0, win = Math.abs(dx) + Math.abs(dz) === 3 && (Math.abs(dx) === 3 || Math.abs(dz) === 3) && (yy - foot) % 8 === 4;
    set(tx + dx, yy, tz + dz, win ? B.crystal : band ? B.gold : B.skystone);
  }
  // the ring the stair walks, clockwise from the south side: the cells at distance 4 from the tower's middle
  const ring = [];
  for (let i = -4; i < 4; i++) ring.push([i, 4]);
  for (let i = 4; i > -4; i--) ring.push([4, i]);
  for (let i = 4; i > -4; i--) ring.push([i, -4]);
  for (let i = -4; i < 4; i++) ring.push([-4, i]);
  const out = ([dx, dz]) => [Math.abs(dx) === 4 ? Math.sign(dx) : 0, Math.abs(dz) === 4 ? Math.sign(dz) : 0];
  let i = 0, top = foot;
  const step = (k, h) => {
    const c = ring[k % ring.length], [ox, oz] = out(c);
    // at a corner the outer lane also fills the two cells beside the diagonal one
    const lane = [[0, 0], [ox, oz], ...(ox && oz ? [[ox, 0], [0, oz]] : [])];
    for (const [lx, lz] of lane) {
      const x = tx + c[0] + lx, z = tz + c[1] + lz;
      set(x, h - 1, z, (k & 7) === 0 ? B.gold : B.sandstone); set(x, h - 2, z, B.skystone);
      for (let yy = h; yy <= h + 3; yy++) set(x, yy, z, B.air);
    }
    // the low wall on the outside (corners included)
    const wall = (ax, az) => { set(tx + c[0] + ox * ax, h, tz + c[1] + oz * az, B.skystone); set(tx + c[0] + ox * ax, h - 1, tz + c[1] + oz * az, B.skystone); };
    wall(2, 2);
    if (ox && oz) { wall(2, 1); wall(1, 2); }
  };
  // a little square at the foot, on the south of the islet, where the stair starts
  fill(tx - 6, foot - 1, tz + 4, tx + 6, foot - 1, tz + 7, B.sandstone);
  // up until the top, then on at the top as far as the north side, where the bridge leaves
  for (; ; i++) { top = Math.min(y, foot + (i >> 1)); step(i, top); if (top === y && ring[i % ring.length][0] === 0 && ring[i % ring.length][1] === -4) break; }
  for (let z = tz - 5; z >= cz + r - 3; z--) for (let dx = -1; dx <= 1; dx++) {
    set(tx + dx, y - 1, z, dx ? B.sandstone : B.gold); set(tx + dx, y - 2, z, B.skystone);
    for (let yy = y; yy <= y + 3; yy++) set(tx + dx, yy, z, B.air);
    set(tx - 2, y, z, B.skystone); set(tx + 2, y, z, B.skystone);
  }
  // the disc
  for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
    const d = Math.hypot(dx, dz), rr = r + (fbm((cx + dx) / 7, (cz + dz) / 7, 150) - 0.5) * 2; if (d > rr) continue;
    const x = cx + dx, z = cz + dz, under = 2 + Math.round((1 - d / rr) * 10 + rand(x, z, 151) * 2);
    for (let yy = y - 1 - under; yy < y - 1; yy++) set(x, yy, z, yy < y - 1 - under + 2 && rand(x, z, yy) < 0.4 ? B.crystal : B.skystone);
    const street = Math.abs(dx) <= 1 || Math.abs(dz) <= 1;
    set(x, y - 1, z, street ? (Math.abs(dx) + Math.abs(dz) <= 3 ? B.gold : B.sandstone) : d < 6 ? B.sandstone : B.grass);
    for (let yy = y; yy < WY; yy++) set(x, yy, z, B.air);
    // the rim: a low wall, open where the bridge comes in
    if (d > rr - 1.2 && !(Math.abs(dx) <= 1 && dz > 0)) set(x, y, z, B.skystone);
  }
  // the fountain in the middle
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    const e = Math.abs(dx) === 2 || Math.abs(dz) === 2;
    set(cx + dx, y - 1, cz + dz, e ? B.gold : B.water);
    if (e && (dx + dz) % 2 === 0) set(cx + dx, y, cz + dz, B.skystone);
  }
  for (let yy = y; yy <= y + 3; yy++) set(cx, yy, cz, yy === y + 3 ? B.crystal : B.skystone);
  // houses in the four quarters, gardens and trees between
  for (const [hx, hz, w, d] of [[-14, 4, 5, 5], [-8, 9, 5, 4], [6, 4, 5, 5], [10, -10, 4, 5], [-15, -9, 5, 5], [5, 10, 5, 4]]) house(cx + hx, y, cz + hz, w, d, B.skystone, B.gold);
  for (const [px, pz] of [[-6, -5], [5, -4], [-5, 15], [15, 4], [-17, 1], [14, -3]]) tree(cx + px, y, cz + pz, 'birch');
  for (const [hx, hz] of [[-11, -3], [11, 15], [-10, -14], [16, -8]]) for (let k = 0; k < 3; k++) set(cx + hx + k, y, cz + hz, B.hedge);
  // the four crystal spires
  for (const [sx, sz] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) {
    const ax = cx + sx, az = cz + sz;
    for (let yy = y; yy < y + 9; yy++) { set(ax, yy, az, yy > y + 5 ? B.crystal : B.skystone); if (yy < y + 3) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) set(ax + a, yy, az + b, B.skystone); }
  }
  // the palace: walls of sky-stone banded with gold, a crystal roof, a gold dais for the summit chest
  const p0x = cx - 6, p1x = cx + 6, p0z = cz - 19, p1z = cz - 9, ph = y + 6;
  for (let x = p0x; x <= p1x; x++) for (let z = p0z; z <= p1z; z++) {
    set(x, y - 1, z, (x + z) % 2 ? B.sandstone : B.skystone);
    for (let yy = y - 2; yy > y - 6; yy--) set(x, yy, z, B.skystone);
    for (let yy = y; yy <= ph; yy++) { const wall = x === p0x || x === p1x || z === p0z || z === p1z; set(x, yy, z, yy === ph ? B.crystal : wall ? (yy === y + 3 ? B.gold : B.skystone) : B.air); }
  }
  for (let x = cx - 1; x <= cx + 1; x++) for (let yy = y; yy <= y + 2; yy++) set(x, yy, p1z, B.air);
  fill(cx - 2, y, p0z + 1, cx + 2, y, p0z + 2, B.gold);
  for (const sx of [p0x, p1x]) for (const sz of [p0z, p1z]) for (let yy = ph; yy <= ph + 3 && yy < WY; yy++) set(sx, yy, sz, yy === ph + 3 ? B.crystal : B.gold);
}
// a harbour village on the biggest coral isle: inn, shop, forge, kitchen and a long pier west toward Saltmere
function buildTidehaven() {
  const y = 9, [cx, cz] = REGIONS.tidehaven.c;
  const inn = house(cx - 12, y, cz - 11, 6, 5, B.plank2, B.coral), shp = house(cx + 5, y, cz - 11, 5, 5, B.sandstone, B.coral), forge = house(cx - 12, y, cz + 4, 5, 5, B.stone, B.brick), kit = house(cx + 6, y, cz + 4, 5, 5, B.plank2, B.redwood);
  fill(cx - 3, y - 1, cz - 3, cx + 3, y - 1, cz + 3, B.cobble); set(cx, y - 1, cz, B.water);
  for (let x = cx - 41; x <= cx - 14; x++) for (let z = cz - 1; z <= cz + 1; z++) if (ground(x, z) <= y) { set(x, y - 1, z, B.plank2); if (x % 4 === 0 && z !== cz) for (let yy = 1; yy < y - 1; yy++) if (!solid(get(x, yy, z))) set(x, yy, z, B.wood); }
  npc('th_inn', 'character-o', [inn[0], y, inn[2] + 1], 'th_inn', { inn: true });
  npc('th_shop', 'character-g', [shp[0], y, shp[2] + 1], 'th_shop', { shop: 'tidehaven' });
  npc('th_smith', 'character-j', [forge[0], y, forge[2] + 1], 'th_smith');
  npc('th_cook', 'character-k', [kit[0], y, kit[2] + 1], 'th_cook');
  npc('th_cora', 'character-h', [cx - 16.5, y, cz + 2.5], 'th_cora', { face: 3 });
  npc('th_marlo', 'character-n', [cx + 3.5, y, cz + 1.5], 'th_marlo', { face: 1 });
  npc('th_gran', 'character-a', [cx - 4.5, y, cz - 2.5], 'th_gran', { face: 1 });
  npc('th_iris', 'character-p', [cx + 2.5, y, cz - 4.5], 'th_iris');
  prop({ type: 'prop', model: 'grave/lightpost-single', pos: [cx - 3.5, y, cz + 3.5] }, { type: 'prop', model: 'grave/lightpost-single', pos: [cx + 3.5, y, cz + 3.5] }, { type: 'prop', model: 'survival/workbench-anvil', pos: [forge[0] + 2, y, forge[2] + 1] }, { type: 'prop', model: 'survival/campfire-pit', pos: [kit[0] + 2.5, y, kit[2] + 1] });
}
// the workers' camp at the foot of the clockwork tower
function buildCogwick() {
  const y = 12, [cx, cz] = REGIONS.cogwick.c;
  const inn = house(cx - 9, y, cz - 7, 5, 5, B.redwood, B.iron), shp = house(cx + 3, y, cz - 7, 5, 5, B.plank2, B.iron), ws = house(cx - 3, y, cz + 3, 6, 5, B.brick, B.brass);
  npc('cg_inn', 'character-l', [inn[0], y, inn[2] + 1], 'cg_inn', { inn: true });
  npc('cg_shop', 'character-i', [shp[0], y, shp[2] + 1], 'cg_shop', { shop: 'cogwick' });
  npc('cg_ottla', 'character-f', [ws[0], y, ws[2] + 1], 'cg_ottla');
  npcm('cg_unit7', 'quat/Mech', [cx + 6.5, y, cz + 4.5], 'cg_unit7', { face: 3, h: 1.9 });
  npc('cg_worker', 'character-c', [cx - 6.5, y, cz + 3.5], 'cg_worker', { face: 1 });
  prop({ type: 'prop', model: 'survival/workbench', pos: [ws[0] + 3, y, ws[2] + 1] }, { type: 'prop', model: 'pirate/barrel', pos: [cx + 1.5, y, cz - 1.5] }, { type: 'prop', model: 'pirate/crate', pos: [cx + 2.5, y, cz - 1.5] });
}
// islands floating over the northern sea, joined by plank bridges; Skyhaven of the bird folk sits on the largest
function skyIsle(cx, cz, top, r) {
  for (let dz = -r - 2; dz <= r + 2; dz++) for (let dx = -r - 2; dx <= r + 2; dx++) {
    const x = cx + dx, z = cz + dz, d = Math.hypot(dx, dz), rr = r * (0.9 + fbm(x / 6, z / 6, 110) * 0.25);
    if (d > rr) continue;
    const depth = 3 + Math.round((rr - d) * 1.3 + rand(x, z, 111) * 2);
    for (let y = top - depth; y < top; y++) set(x, y, z, y === top - 1 ? B.grass : y > top - 3 ? B.dirt : B.stone);
  }
}
function bridge(a, b) {
  const [ax, az, at, ar] = a, [bx, bz, bt, br] = b, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
  const sx = ax + ux * (ar - 2), sz = az + uz * (ar - 2), ex = bx - ux * (br - 2), ez = bz - uz * (br - 2), n = Math.ceil(Math.hypot(ex - sx, ez - sz) * 2);
  for (let i = 0; i <= n; i++) {
    const t = i / n, px = sx + (ex - sx) * t, pz = sz + (ez - sz) * t, y = Math.round(at + (bt - at) * t) - 1;
    for (let w = -1; w <= 1; w++) { const x = Math.round(px - uz * w), z = Math.round(pz + ux * w); if (!solid(get(x, y, z))) set(x, y, z, B.plank2); for (let yy = y + 1; yy <= y + 3; yy++) if (get(x, yy, z) === B.plank2) set(x, yy, z, B.air); }
  }
}
function buildSky() {
  for (const s of SKY) skyIsle(s[0], s[1], s[2], s[3]);
  const [A, Bi, Ci, D, E, F, , H] = SKY;
  bridge(A, Bi); bridge(Bi, Ci); bridge(Ci, D); bridge(D, E); bridge(D, F); bridge(Ci, H);
  // Skyhaven: round huts of sky-stone
  const y = 44, [cx, cz] = [SKY[3][0], SKY[3][1]];
  const a = house(cx - 9, y, cz - 6, 5, 5, B.skystone, B.birch), b = house(cx + 3, y, cz - 7, 5, 5, B.skystone, B.birch), c = house(cx - 4, y, cz + 3, 5, 4, B.birch, B.skystone);
  npcm('sk_matron', 'quat/Birb', [a[0], y, a[2] + 1], 'sk_matron', { h: 1.2 });
  npcm('sk_shop', 'quat/Birb', [b[0], y, b[2] + 1], 'sk_shop', { shop: 'skyhaven', h: 1.1, tint: '#ffd890' });
  npcm('sk_fledge', 'quat/Birb', [cx + 5.5, y, cz + 4.5], 'sk_fledge', { face: 3, h: 0.8, tint: '#c8f0ff' });
  npcm('sk_lark', 'quat/Birb', [c[0], y, c[2] + 1], 'sk_lark', { h: 1.15, tint: '#ffb0d0' });
  // the updraughts: one from the Gale Isle up to the first island, one from Skyhaven to the high islet
  W.vents.push({ id: 'v_gale', pos: [1030.5, standAt(1030, 14, 389, 8), 389.5], top: 41 }, { id: 'v_sky', pos: [cx + 0.5, y, cz - 12.5], top: 57 });
}
// the drowned city: streets of houses, a palace in the middle, a stair down the inside of the ring
function buildVael() {
  const [cx, cz] = VAEL.c, y = 2;
  for (let gx = -2; gx <= 2; gx++) for (let gz = -2; gz <= 2; gz++) {
    if ((gx === 0 && gz === 0) || Math.abs(gx) + Math.abs(gz) > 3 || (gx === 0 && gz === -2) || rand(gx, gz, 120) < 0.15) continue;
    house(cx + gx * 11 - 2, y, cz + gz * 11 - 2, 5, 5, rand(gx, gz, 121) < 0.5 ? B.sandstone : B.coral, B.coral);
  }
  // the palace: coral walls, a roof that breaks the surface, a dais at the north end
  for (let x = cx - 6; x <= cx + 6; x++) for (let z = cz - 5; z <= cz + 5; z++) for (let yy = y; yy <= 7; yy++) {
    const wall = x === cx - 6 || x === cx + 6 || z === cz - 5 || z === cz + 5;
    set(x, yy, z, yy === 7 ? B.coral : wall ? (yy === 5 ? B.gold : B.sandstone) : B.air);
  }
  for (let x = cx - 1; x <= cx + 1; x++) for (let yy = y; yy <= y + 2; yy++) set(x, yy, cz + 5, B.air);
  fill(cx - 3, y - 1, cz - 4, cx + 3, y - 1, cz - 3, B.gold);
  // a stair down from the ring wall on the north side
  for (let k = 1; k <= 8; k++) for (let dx = -1; dx <= 1; dx++) { const z = cz - VAEL.r + k - 1; for (let yy = y; yy <= 10 - k - 1; yy++) set(cx + dx, yy, z, B.coral); for (let yy = 10 - k; yy <= 10; yy++) if (yy >= y) set(cx + dx, yy, z, B.air); }
  // three tide valves on islets round the ring
  W.valves.push({ id: 'valve1', pos: spot(1232, 830) }, { id: 'valve2', pos: spot(1154, 785) }, { id: 'valve3', pos: spot(1154, 875) });
}
// the clockwork tower: five floors of brass, a trapdoor to each floor above, the engine on the fifth, the roof on top
function buildTower() {
  const { x0, x1, z0, z1 } = TOWER, F = (L) => 12 + 9 * (L - 1);
  for (let y = 11; y <= 58; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const wall = x === x0 || x === x1 || z === z0 || z === z1;
    if (wall) set(x, y, z, y > 56 && (x + z) % 2 ? B.air : (y - 11) % 9 === 0 ? B.brick : B.iron);
    else set(x, y, z, (y - 11) % 9 === 0 ? B.brass : B.air);
  }
  for (let x = TOWER.x - 1; x <= TOWER.x + 1; x++) for (let y = 12; y <= 14; y++) set(x, y, z1, B.air);
  for (let L = 1; L <= 5; L++) {
    const f = F(L), west = L % 2 === 1;
    // windows
    for (let k = 3; k < 20; k += 4) for (let y = f + 2; y <= f + 3; y++) { set(x0 + k, y, z0, B.frame); set(x0 + k, y, z1, B.frame); if (k > 12) { set(x0, y, z0 + k, B.air); set(x1, y, z0 + k - 10, B.air); } }
    // the stair up: nine steps along the west wall on odd floors, the east wall on even ones
    for (let k = 0; k <= 8; k++) for (const x of west ? [x0 + 1, x0 + 2] : [x1 - 2, x1 - 1]) { const z = west ? z0 + 2 + k : z1 - 2 - k; for (let y = f; y <= f + k; y++) set(x, y, z, B.iron); }
    // the trapdoor in the floor above
    const blocks = [];
    for (const x of west ? [x0 + 1, x0 + 2] : [x1 - 2, x1 - 1]) for (let k = 4; k <= 7; k++) blocks.push([x, f + 8, west ? z0 + 2 + k : z1 - 2 - k, B.brass]);
    const open = [(s) => s.flags.tw1, (s) => s.flags.tw2, (s) => s.beaten.b_colossus, (s) => s.flags.tw4, (s) => (s.lost || []).length >= 4][L - 1];
    pushGate('tw' + L, open, blocks);
  }
  // the engine on the fifth floor
  for (let y = F(5); y <= F(5) + 5; y++) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) set(TOWER.x + dx, y, TOWER.z + dz, y === F(5) + 5 ? B.crystal : Math.abs(dx) + Math.abs(dz) === 2 ? B.gold : B.brass);
  // levers and their plaques
  const lv = (id, x, L, z) => W.levers.push({ id, pos: [x + 0.5, F(L), z + 0.5] });
  lv('l1a', 1212, 1, 411); lv('l1b', 1218, 1, 411);
  lv('l2a', 1210, 2, 399); lv('l2b', 1214, 2, 399); lv('l2c', 1218, 2, 399);
  lv('l4a', 1209, 4, 411); lv('l4b', 1213, 4, 411); lv('l4c', 1217, 4, 411); lv('l4d', 1221, 4, 411);
  W.signs.push({ id: 'p_tw1', pos: [1215.5, F(1), 413.5], rot: 0 }, { id: 'p_tw2', pos: [1214.5, F(2), 401.5], rot: 0 }, { id: 'p_tw4', pos: [1215.5, F(4), 409.5], rot: 3.14 }, { id: 'p_tw5', pos: [1212.5, F(5), 398.5], rot: 1.57 });
}
// Deepholm: inside the plateau a whole world of moss and old beasts; the Delvers live in its north
function buildDeep() {
  const [cx, cz] = DEEP.c, R = DEEP.r;
  for (let z = cz - R - 4; z <= cz + R + 4; z++) for (let x = cx - R - 4; x <= cx + R + 4; x++) {
    const d = Math.hypot(x - cx, z - cz);
    if (d > R * (0.9 + fbm(x / 11, z / 11, 94) * 0.15)) continue;
    const village = Math.hypot(x - DELVE.c[0], z - DELVE.c[1]) < 13, road = Math.abs(x - cx) < 4 && z > cz;
    const keep = village || road || Math.hypot(x - NEST[0], z - NEST[1]) < 10 || d < 12 || Math.hypot(x - 1180, z - 140) < 5 || Math.hypot(x - 1110, z - 160) < 16;
    if (!keep && fbm(x / 6, z / 6, 97) > 0.73) continue;
    const f = village || road ? 11 : 10 + Math.floor(fbm(x / 18, z / 18, 95) * 4), c = 33 + Math.floor(fbm(x / 15, z / 15, 96) * 4);
    for (let y = f; y < c; y++) set(x, y, z, B.air);
    const r = rand(x, z, 98);
    set(x, f - 1, z, road ? B.cobble : r < 0.55 ? B.moss : r < 0.85 ? B.grass : B.mud);
    if (rand(x, z, 99) > 0.982) set(x, c, z, B.crystal); else if (rand(x, z, 100) > 0.99) set(x, c, z, B.emerald);
  }
  // the mouth: a tunnel from the south beach
  for (let z = cz + R - 8; z <= cz + 72; z++) { const t = Math.min(1, Math.max(0, (cz + 72 - z) / 24)), f = Math.round(8 + t * 3); for (let x = cx - 3; x <= cx + 3; x++) { for (let y = f; y < f + 5; y++) set(x, y, z, B.air); set(x, f - 1, z, B.cobble); } }
  // a shaft up to the top of the plateau, with an updraught
  for (let x = 1179; x <= 1181; x++) for (let z = 139; z <= 141; z++) for (let y = 14; y <= 47; y++) set(x, y, z, B.air);
  W.vents.push({ id: 'v_deep', pos: [1180.5, standAt(1180, 14, 140, 6), 140.5], top: 49 });
  // the Delvers' village
  const y = 11, [vx, vz] = DELVE.c;
  const a = house(vx - 9, y, vz - 7, 5, 5, B.plank2, B.redwood), b = house(vx + 4, y, vz - 7, 5, 5, B.plank2, B.redwood), c = house(vx - 9, y, vz + 3, 5, 4, B.stone, B.coal), d2 = house(vx + 4, y, vz + 3, 5, 4, B.stone, B.coal);
  npcm('dv_chief', 'quat/Monkroose', [vx + 0.5, y, vz + 0.5], 'dv_chief', { h: 1.3 });
  npcm('dv_shop', 'quat/Monkroose', [a[0], y, a[2] + 1], 'dv_shop', { shop: 'delvers', h: 1.2, tint: '#d8b080' });
  npcm('dv_inn', 'quat/Monkroose', [b[0], y, b[2] + 1], 'dv_inn', { inn: true, h: 1.2, tint: '#b0c8d8' });
  npcm('dv_smith', 'quat/Monkroose', [c[0], y, c[2] + 1], 'dv_smith', { h: 1.25, tint: '#a08870' });
  npcm('dv_collector', 'quat/Monkroose', [d2[0], y, d2[2] + 1], 'dv_collector', { h: 1.1, tint: '#e8d0a0' });
  prop({ type: 'prop', model: 'survival/workbench-anvil', pos: [c[0] + 2, y, c[2] + 1] }, { type: 'prop', model: 'survival/campfire-pit', pos: [vx + 3.5, y, vz + 0.5] });
  // the geomancer's crystal on a pillar, with a stair round it
  const px = 1110, pz = 160, top = 22;
  for (let y2 = 8; y2 < top; y2++) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) set(px + dx, y2, pz + dz, B.stone);
  for (let k = 1; k <= 12; k++) { const sx = px + 1 + k, sz = pz; const h = top - k; const fl = standAt(sx, 13, sz, 6); if (fl > 0 && h <= fl) break; for (let y2 = 8; y2 < h; y2++) set(sx, y2, sz, B.stone); }
  W.crystals.push({ job: 'geomancer', pos: [px + 0.5, top + 0.8, pz + 0.5], east: true, lost: true });
}
// a sea stack off the coral isles, with posts to hop up; the mimic's crystal glints on top
function buildReef() {
  const x = 1118, z = 630;
  const y = column(x, z, SEA + 12, B.coral);
  hops(x, z, 0, 1, SEA + 12, B.coral);
  W.crystals.push({ job: 'mimic', pos: [x + 0.5, y + 0.8, z + 0.5], east: true });
}
// under the Spire: a pit of rings stepping down into the dark
function buildAbyss() {
  const cx = SPIRE.x, cz = SPIRE.z;
  const floorAt = (d) => (d >= 30 ? 16 : d >= 20 ? 12 : d >= 10 ? 8 : 4);
  for (let z = cz - 41; z <= cz + 41; z++) for (let x = cx - 41; x <= cx + 41; x++) {
    const d = Math.hypot(x - cx, z - cz);
    if (d > 40) continue;
    const roof = Math.min(21, W.height[z * WX + x] - 3), f = floorAt(d);
    for (let y = f; y <= roof; y++) set(x, y, z, B.air);
    set(x, f - 1, z, rand(x, z, 130) < 0.2 ? B.ruby : B.coal);
    if (rand(x, z, 131) > 0.985 && roof > f + 4) set(x, roof + 1, z, B.crystal);
  }
  // ramps between the rings: north from ring 1 to 2, east from 2 to 3, south from 3 to the floor
  const ramp = (ux, uz, r0, f0) => { for (let k = 0; k <= 4; k++) for (let w = -1; w <= 1; w++) { const d = r0 - 1 - k, x = Math.round(cx + ux * d - uz * w), z = Math.round(cz + uz * d + ux * w), top = f0 - 1 - k; for (let y = 1; y <= top; y++) set(x, y, z, B.coal); for (let y = top + 1; y <= top + 4; y++) set(x, y, z, B.air); } };
  ramp(0, -1, 30, 16); ramp(1, 0, 20, 12); ramp(0, 1, 10, 8);
  // the way down from the plateau: a stair on the south side, sealed until the time comes
  const blocks = [];
  for (let k = 0; k <= 8; k++) for (let x = cx - 1; x <= cx + 1; x++) { const z = cz + 27 + k; for (let y = 24 - k; y <= 27; y++) set(x, y, z, B.air); set(x, 23 - k, z, B.ruby); }
  for (let z = cz + 26; z <= cz + 36; z++) for (let x = cx - 2; x <= cx + 2; x++) if (Math.abs(x - cx) === 2 || z === cz + 36) for (let y = 24; y <= 25; y++) set(x, y, z, B.ruby);
  for (let x = cx - 1; x <= cx + 1; x++) for (let y = 24; y <= 26; y++) blocks.push([x, y, cz + 26, B.ruby]);
  pushGate('abyss', (s) => s.flags.abyssOpen, blocks);
}
// beneath Old Lumera: the golden halls where the king kept his court of noon
function buildNoonHalls() {
  const { x: cx, z: cz, r } = NOON;
  for (let z = cz - r; z <= cz + r; z++) for (let x = cx - r; x <= cx + r; x++) {
    const d = Math.hypot(x - cx, z - cz);
    if (d > r) continue;
    for (let y = 4; y <= 11; y++) set(x, y, z, B.air);
    set(x, 3, z, (x + z) % 2 ? B.gold : B.sandstone);
    if ((x - cx) % 6 === 0 && (z - cz) % 6 === 0 && d > 4 && d < r - 2) for (let y = 4; y <= 11; y++) set(x, y, z, y % 3 ? B.sandstone : B.gold);
  }
  // the throne dais at the north end
  fill(cx - 3, 4, cz - r + 2, cx + 3, 4, cz - r + 5, B.gold);
  // the stair down from the ruins, sealed with gold until the noon comes
  const blocks = [];
  for (let k = 0; k <= 10; k++) for (let x = cx - 1; x <= cx + 1; x++) { const z = cz + 35 - k; for (let y = 14 - k; y <= 17; y++) set(x, y, z, B.air); set(x, 13 - k, z, B.sandstone); for (const s of [-2, 2]) for (let y = 14 - k; y <= 17; y++) if (y < 14) set(cx + s, y, z, B.gold); }
  for (let z = cz + 24; z <= cz + 36; z++) for (let x = cx - 2; x <= cx + 2; x++) if (Math.abs(x - cx) === 2 || z === cz + 24) for (let y = 14; y <= 15; y++) set(x, y, z, B.gold);
  for (let z = cz - r; z <= cz + r; z++) for (let x = cx - r; x <= cx + r; x++) if (Math.hypot(x - cx, z - cz) <= r) for (let y = 12; y <= 13; y++) if (!solid(get(x, y, z))) set(x, y, z, B.sandstone);
  for (let x = cx - 1; x <= cx + 1; x++) for (let y = 14; y <= 16; y++) blocks.push([x, y, cz + 36, B.gold]);
  pushGate('noon', (s) => s.flags.noonOpen, blocks);
  // the old captain's spirit waits just inside
  npcm('nh_captain', 'kaykit/Skeleton_Warrior', [cx + 3.5, 4, cz + 18.5], 'nh_captain', { face: 2, tint: '#a8d8ff' });
}
// under Emberpeak: the Underworld. The floor steps down a block every four going north, from y 15 by the stair to y 4,
// where a river of lava runs east to west under a red bridge; beyond it King Yama's hall of red wood banded with gold,
// his dais at the north end. The west of the cavern is the hell of ice, the east the hill of swords (iron spikes); lava
// glows in pools on the terraces. The stair climbs south to the Gate of Ghosts on the slope, sealed with ruby.
function buildHell() {
  const { x: cx, z: cz, r, ceil } = HELL, floorAt = (z) => Math.max(4, Math.min(16, 4 + Math.floor((z - (cz - 6)) / 4)));
  for (let z = cz - r; z <= cz + r; z++) for (let x = cx - r; x <= cx + r; x++) {
    if (Math.hypot(x - cx, z - cz) > r * (0.9 + fbm(x / 9, z / 9, 170) * 0.15)) continue;
    const f = floorAt(z), roof = Math.min(ceil, W.height[z * WX + x] - 4), k = rand(x, z, 171);
    if (roof < f + 4) continue;
    for (let y = f; y <= roof; y++) set(x, y, z, B.air);
    const icy = x < cx - 15, swords = x > cx + 15;
    set(x, f - 1, z, icy ? (k < 0.4 ? B.ice : B.snow) : k < 0.12 ? B.ruby : k < 0.55 ? B.redstone : B.coal);
    if (!icy && Math.abs(x - cx) > 3 && z > cz - 4 && fbm(x / 7, z / 7, 172) > 0.68) set(x, f - 1, z, B.lava);
    if (swords && k > 0.93) for (let y = f; y < f + 1 + Math.floor(rand(x, z, 173) * 3); y++) set(x, y, z, B.iron);
    if (icy && k > 0.96) for (let y = f; y < f + 2 + Math.floor(rand(x, z, 174) * 4); y++) set(x, y, z, B.ice);
    if (rand(x, z, 175) > 0.985) set(x, roof, z, B.ruby);
  }
  // great pillars holding up the roof
  for (const [px, pz] of [[-20, 14], [18, 20], [-12, 30], [24, -2], [-26, -6], [10, 6]]) for (let dx = 0; dx <= 1; dx++) for (let dz = 0; dz <= 1; dz++) for (let y = 1; y <= ceil; y++) set(cx + px + dx, y, cz + pz + dz, y % 5 ? B.coal : B.redstone);
  // the river of lava and the bridge
  for (let z = cz - 13; z <= cz - 9; z++) for (let x = cx - r; x <= cx + r; x++) if (get(x, 5, z) === B.air || get(x, 4, z) === B.air) { set(x, 3, z, B.lava); set(x, 4, z, B.lava); }
  for (let z = cz - 14; z <= cz - 8; z++) {
    const up = z >= cz - 12 && z <= cz - 10 ? 1 : 0;
    for (let x = cx - 1; x <= cx + 1; x++) { set(x, 3 + up, z, B.redwood); for (let y = 4 + up; y <= 7; y++) set(x, y, z, B.air); }
    for (const s2 of [-2, 2]) { set(cx + s2, 3 + up, z, B.redwood); set(cx + s2, 4 + up, z, B.redwood); }
  }
  // King Yama's hall
  const x0 = cx - 10, x1 = cx + 10, z0 = cz - r + 3, z1 = cz - 16;
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const wall = x === x0 || x === x1 || z === z0 || z === z1;
    set(x, 3, z, (x + z) % 2 ? B.coal : B.ruby);
    for (let y = 4; y <= 11; y++) set(x, y, z, y === 11 ? B.brick : wall ? (y === 8 ? B.gold : B.redwood) : B.air);
  }
  for (let x = cx - 1; x <= cx + 1; x++) for (let y = 4; y <= 6; y++) set(x, y, z1, B.air);
  for (const px of [cx - 5, cx + 5]) for (let z = z0 + 4; z <= z1 - 2; z += 4) for (let y = 4; y <= 10; y++) set(px, y, z, y === 10 ? B.gold : B.redwood);
  fill(cx - 3, 4, z0 + 1, cx + 3, 4, z0 + 3, B.gold); fill(cx - 1, 5, z0 + 1, cx + 1, 6, z0 + 1, B.redwood);
  for (const sx of [x0 + 2, x1 - 2]) { set(sx, 4, z0 + 2, B.gold); set(sx, 5, z0 + 2, B.lava); }
  // the stair up to the gate: a block up for each block south until it meets the slope
  let z = cz + r - 2, y = floorAt(z);
  for (; z < cz + r + 40; z++, y++) {
    if (W.height[z * WX + cx] <= y + 1) break;
    for (let x = cx - 1; x <= cx + 1; x++) { set(x, y - 1, z, B.redstone); for (let yy = y; yy <= y + 3; yy++) set(x, yy, z, B.air); }
    for (const s2 of [-2, 2]) for (let yy = y - 1; yy <= y + 3; yy++) if (!solid(get(cx + s2, yy, z))) set(cx + s2, yy, z, B.redwood);
  }
  // the gate: red posts and a gold lintel at the mouth, the way in sealed with ruby just inside
  for (const s2 of [-2, 2]) for (let yy = y - 1; yy <= y + 4; yy++) set(cx + s2, yy, z, B.redwood);
  for (let x = cx - 2; x <= cx + 2; x++) { set(x, y + 4, z, B.gold); set(x, y - 1, z, B.redstone); for (let k = 1; k <= 3; k++) for (let yy = y; yy <= y + 3; yy++) if (x > cx - 2 && x < cx + 2) set(x, yy, z + k, B.air); }
  const blocks = [];
  for (let x = cx - 1; x <= cx + 1; x++) for (let yy = y; yy <= y + 3; yy++) blocks.push([x, yy, z - 1, B.ruby]);
  pushGate('hell', (st) => st.flags.hellOpen, blocks);
  HELL.gate = [cx + 0.5, y, z + 1.5];
}
// new folk in the old villages: masters of the crafts, a smith, a cook, the arena keeper, and the ship's dock
function buildOldExtras() {
  // each stands on the ground where they are (ground() follows the village's offset while building)
  const at = (x, z) => [x, ground(x, z), z];
  building('hearth'); npc('hv_master', 'character-e', at(205.5, 389.5), 'hv_master', { face: 1 }); building(null);
  building('saltmere');
  npc('sm_arena', 'character-d', at(362.5, 333.5), 'sm_arena', { face: 1 }); npc('sm_cook', 'character-k', at(374.5, 333.5), 'sm_cook');
  npc('sm_hunt', 'character-g', at(368.5, 333.5), 'sm_hunt');
  npc('sm_pell', 'character-q', at(376.5, 346.5), 'sm_pell'); npc('sm_hawk', 'character-b', at(378.5, 336.5), 'sm_hawk', { face: 1 });
  prop({ type: 'prop', model: 'pirate/flag-high', pos: at(360.5, 330.5) }, { type: 'prop', model: 'survival/campfire-pit', pos: at(374.5, 331.5) });
  building(null);
  building('dunewell'); npc('dw_smith', 'character-j', at(326.5, 233.5), 'dw_smith', { face: 3 }); npc('dw_shade', 'character-m', at(308.5, 233.5), 'dw_shade', { face: 1 }); prop({ type: 'prop', model: 'survival/workbench-anvil', pos: at(328.5, 233.5) }); building(null);
  building('frostgate'); npc('fg_brannoc', 'character-d', at(146.5, 184.5), 'fg_brannoc', { face: 3 }); npc('fg_tsu', 'character-r', at(127.5, 180.5), 'fg_tsu', { face: 1 }); building(null);
  building('fenside'); npc('fs_lumi', 'character-h', at(150.5, 372.5), 'fs_lumi', { face: 3 }); building(null);
  { const [hx, hz] = REGIONS.sporewood.c, g = ground(hx + 6, hz + 3); npc('sw_moss', 'character-c', [hx + 6.5, g, hz + 3.5], 'sw_moss', { face: 3 }); }
}

// ---------- what is placed in the east once the land is made ----------
function dockAt(id, x0, z0) {
  for (let r = 0; r < 40; r++) for (let a = 0; a < Math.max(1, r * 8); a++) {
    const x = Math.round(x0 + Math.cos(a / Math.max(1, r * 8) * Math.PI * 2) * r), z = Math.round(z0 + Math.sin(a / Math.max(1, r * 8) * Math.PI * 2) * r);
    if (!dry(x, z) || solid(get(x, ground(x, z), z)) || ground(x, z) > SEA + 5) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const wx = x + dx * 2, wz = z + dz * 2; if (get(wx, SEA, wz) === B.water && get(wx, SEA + 1, wz) === B.air && get(x + dx, SEA + 1, z + dz) === B.air) return W.docks.push({ id, pos: [x + 0.5, ground(x, z), z + 0.5], water: [wx + 0.5, wz + 0.5] }); }
  }
}
function placeEast() {
  const S2 = SPAWN;
  const noLand = new Set(['eastsea', 'vael']);
  // monsters on the open isles
  let k = 0;
  for (let z = 8; z < WZ - 8; z += 10) for (let x = OLD_W + 4; x < WX - 8; x += 10) {
    const reg = regionAt(x, z), list = S2[reg];
    if (!list || noLand.has(reg) || REGIONS[reg].town || isClear(x, z) || rand(x, z, 21) > 0.5 || !dry(x, z)) continue;
    const g = ground(x, z);
    if (reg === 'deepholm' && g < 40) continue;
    if (Math.hypot(x - SKY[3][0], z - SKY[3][1]) < 18) continue;
    W.spawns.push({ id: 'e' + (k++), reg, monster: rareOr(reg, x, z, list[Math.floor(rand(x, z, 22) * list.length)]), pos: [x + 0.5, g, z + 0.5] });
  }
  // and under roofs: a grid over each place, standing on whatever floor is there
  const under = (reg, cx, cz, r, y, step, p, test = () => true) => {
    for (let z = cz - r; z <= cz + r; z += step) for (let x = cx - r; x <= cx + r; x += step) {
      if (rand(x, z, 23) > p || !test(x, z)) continue;
      const s = standAt(x, y, z, 8);
      if (s < 0 || regionAt3(x + 0.5, s, z + 0.5) !== reg) continue;
      const list = S2[reg];
      W.spawns.push({ id: 'u' + (k++), reg, monster: rareOr(reg, x, z, list[Math.floor(rand(x, z, 24) * list.length)]), pos: [x + 0.5, s, z + 0.5] });
    }
  };
  under('deep', DEEP.c[0], DEEP.c[1], DEEP.r, 13, 9, 0.5, (x, z) => Math.hypot(x - DELVE.c[0], z - DELVE.c[1]) > 16);
  under('vael', VAEL.c[0], VAEL.c[1], VAEL.r - 2, 3, 8, 0.6);
  under('abyss', SPIRE.x, SPIRE.z, 38, 17, 8, 0.45);
  under('noonhall', NOON.x, NOON.z, NOON.r - 2, 5, 7, 0.5, (x, z) => z > NOON.z - NOON.r + 8);
  for (let L = 1; L <= 5; L++) for (const [dx, dz] of [[-4, 4], [5, -5], [0, 6]].slice(0, L === 3 ? 2 : 3)) W.spawns.push({ id: 'tw' + L + dx, reg: 'clocktower', monster: L === 4 && dx === 5 ? 'goldcog' : S2.clocktower[(L + dx + 9) % S2.clocktower.length], pos: [TOWER.x + dx + 0.5, 12 + 9 * (L - 1), TOWER.z + dz + 0.5] });
  // the guardians of the east and of the deep places
  const boss = (id, monster, pos) => W.spawns.push({ id, monster, boss: true, reg: regionAt3(pos[0], pos[1], pos[2]), pos });
  boss('b_kraken', 'kraken', spot(1100, 700));
  boss('b_tempest', 'tempest', spotAt(SKY[4][0], SKY[4][2], SKY[4][1]));
  boss('b_morwen', 'morwen', [VAEL.c[0] + 0.5, 2, VAEL.c[1] - 1.5]);
  boss('b_colossus', 'colossus', [TOWER.x0 + 5.5, 30, TOWER.z0 + 5.5]);
  boss('b_varek', 'varek', [TOWER.x + 0.5, 57, TOWER.z + 0.5]);
  boss('b_tyrant', 'tyrant', spotAt(NEST[0], 11, NEST[1]));
  boss('b_aurel', 'aurel', [NOON.x + 0.5, 5, NOON.z - NOON.r + 4.5]);
  boss('b_echo1', 'echodrake', spotAt(SPIRE.x, 12, SPIRE.z - 25));
  boss('b_echo2', 'echowyrm', spotAt(SPIRE.x + 15, 8, SPIRE.z));
  boss('b_echo3', 'echoknight', spotAt(SPIRE.x - 15, 8, SPIRE.z));
  boss('b_umbra', 'umbra', [SPIRE.x + 0.5, 4, SPIRE.z + 0.5]);
  // field guardians of the east
  boss('f_glutton', 'glutton', spot(1066, 732));
  boss('f_roc', 'stormroc', spotAt(1058, 40, 352));
  boss('f_wyrm', 'hollowwyrm', spotAt(1124, 11, 156));
  boss('f_nameless', 'nameless', spotAt(SPIRE.x + 28, 16, SPIRE.z - 10));
  // the hunts that wait until the shadow is at rest
  boss('p_aurora', 'auroradrake', spotAt(1054, 54, 296));
  boss('p_mycel', 'myceliumking', spotAt(1176, 11, 160));
  // crystals of the lost faces
  W.crystals.push({ job: 'dragoon', pos: [SKY[6][0] + 0.5, SKY[6][2] + 0.8, SKY[6][1] + 0.5], east: true, lost: true });
  W.crystals.push({ job: 'summoner', pos: [VAEL.c[0] + 0.5, 2.8, VAEL.c[1] - 3.5], east: true, lost: true, need: 'b_morwen' });
  W.crystals.push({ job: 'machinist', pos: [TOWER.x + 0.5 - 4, 39.8, TOWER.z + 0.5], east: true, lost: true });
  // chests of the east: [x, z, item, n, floor height for places under a roof]
  const EC = [
    [1001, 702, 'hiether', 2], [1085, 606, 'coralscale'], [1120, 654, 'tmap5'], [1060, 738, 'megapotion', 2], [995, 598, 'remedy', 3], [1040, 668, 'goldcharm'],
    [1022, 300, 'skyrobe', 1, 42], [1096, 360, 'windring', 1, 40], [1052, 358, 'hiether', 2, 40], [1074, 336, 'tmap6', 1, 42], [1052, 296, 'xpotion', 2, 54],
    [1165, 815, 'coralrod', 1, 2], [1196, 846, 'megalixir', 1, 2], [1196, 814, 'mythrilknife', 1, 2],
    [1232, 440, 'gearrifle'], [1222, 398, 'elixir', 1, 21], [1209, 401, 'stormcannon', 1, 39], [1190, 462, 'hiether', 2], [1220, 412, 'mythrilmail', 1, 48],
    [1130, 150, 'mythrilsword', 1, 11], [1172, 108, 'tmap7', 1, 11], [1180, 166, 'mythrilclaws', 1, 11], [1112, 130, 'elixir', 1, 11], [1160, 150, 'megapotion', 2, 46], [1188, 120, 'expcharm', 1, 46],
    [SPIRE.x + 34, SPIRE.z - 6, 'megalixir', 1, 16], [SPIRE.x - 33, SPIRE.z + 8, 'abyssrod', 1, 16], [SPIRE.x + 6, SPIRE.z - 24, 'adamant', 2, 12], [SPIRE.x - 4, SPIRE.z + 15, 'darkward', 1, 8], [SPIRE.x + 3, SPIRE.z + 3, 'megalixir', 1, 4],
    [NOON.x - 12, NOON.z + 10, 'elixir', 1, 4], [NOON.x + 14, NOON.z - 6, 'sagestaff', 1, 4], [NOON.x - 8, NOON.z - 14, 'sunshard', 3, 4],
  ];
  for (const [x, z, item, n = 1, y] of EC) W.chests.push({ id: `e${x}_${z}`, item, n, pos: y === undefined ? spot(x, z) : spotAt(x, y, z) });
  // a few more on the old land
  for (const [x, z, item, n = 1] of [[140, 380, 'tmap1'], [80, 240, 'tmap4'], [300, 130, 'tmap2'], [40, 80, 'tmap3'], [226, 120, 'tmap8'], [404, 312, 'ironspear'], [110, 300, 'remedy', 2]]) W.chests.push({ id: `n${x}_${z}`, item, n, pos: spot(sc(x), sc(z)) });
  // home stones of the east
  const H = [['h_tide', 1036, 636], ['h_cog', 1178, 440], ['h_gale', 1026, 398], ['h_sky', 1046, 318, 44], ['h_vael', VAEL.c[0] + 3, VAEL.c[1] - VAEL.r - 2], ['h_tower', TOWER.x + 3, TOWER.z1 + 4],
    ['h_deepm', DEEP.c[0] + 6, DEEP.c[1] + 70], ['h_delve', DELVE.c[0] + 4, DELVE.c[1] + 5, 11], ['h_abyss', SPIRE.x + 4, SPIRE.z + 34, 16], ['h_noon', NOON.x + 3, NOON.z + 21, 4]];
  for (const [id, x, z, y] of H) W.homes.push({ id, pos: y === undefined ? spot(x, z) : spotAt(x, y, z) });
  // the Sky Citadel: a home stone at the foot of the stair and one by the fountain; chests about the city, one on the
  // stair halfway up, and the summit chest on the palace dais (a climb's crown: its beam is seen from far off)
  W.homes.push({ id: 'h_skyfoot', pos: spotAt(SKYC.tx + 4, SKYC.foot, SKYC.tz + 6) }, { id: 'h_skycity', pos: spotAt(SKYC.x + 3, SKYC.y, SKYC.z + 4) });
  for (const [x, z] of [[-17, 6], [16, 8], [-2, 19], [17, -6], [-16, -5]]) W.chests.push({ id: `sc${x}_${z}`, item: 'coin', n: 1, pos: spotAt(SKYC.x + x, SKYC.y, SKYC.z + z) });
  W.chests.push({ id: 'sc_summit', item: 'coin', n: 1, pk: true, pos: [SKYC.x + 0.5, SKYC.y + 1, SKYC.z - 17.5] });
  // the Dragon Trench: a home stone on the islet, chests on the sea floor and by the Dragon King's dais; the Underworld:
  // a home stone at the foot of the stair, chests on the terraces, in the ice and among the swords, and two in the hall
  W.homes.push({ id: 'h_trench', pos: spot(...TRENCH.isle) }, { id: 'h_hell', pos: spotAt(HELL.x + 3, 15, HELL.z + 33) });
  for (const [x, z] of [[-26, -12], [24, -20], [-18, 22], [28, 18], [4, 34], [-34, 4]]) { const X = TRENCH.c[0] + x, Z = TRENCH.c[1] + z; W.chests.push({ id: `tr${x}_${z}`, item: 'coin', n: 1, pos: [X + 0.5, ground(X, Z), Z + 0.5] }); }
  W.chests.push({ id: 'tr_dais', item: 'coin', n: 1, pos: [TRENCH.c[0] + 5.5, 2, TRENCH.pz - 11.5] });
  for (const [x, z] of [[-24, 18], [22, 26], [-28, -2], [27, -4], [-8, 8], [12, -4]]) W.chests.push({ id: `hl${x}_${z}`, item: 'coin', n: 1, pos: spotAt(HELL.x + x, Math.max(4, Math.min(16, 4 + Math.floor((z + 6) / 4))), HELL.z + z) });
  W.chests.push({ id: 'hl_hall1', item: 'coin', n: 1, pos: [HELL.x - 7.5, 4, HELL.z - 33.5] }, { id: 'hl_hall2', item: 'coin', n: 1, pos: [HELL.x + 8.5, 4, HELL.z - 33.5] });
  // docks where the ship can be called
  dockAt('d_salt', ...tw('saltmere')(414, 336)); dockAt('d_tide', 1000, 640); dockAt('d_cog', 1150, 452); dockAt('d_gale', 1030, 404); dockAt('d_deep', DEEP.c[0], DEEP.c[1] + 72); dockAt('d_vael', VAEL.c[0], VAEL.c[1] - VAEL.r - 3); dockAt('d_kraken', 1100, 688);
  // ore veins: on the old land and in the deep places
  const ORE = [[sc(70), sc(140)], [sc(110), sc(92)], [sc(60), sc(100)], [sc(350), sc(130)], [sc(320), sc(100)], [sc(380), sc(70)], [sc(410), sc(60)], [sc(50), sc(30)], [sc(80), sc(40)], [1160, 128, 46], [1134, 160, 46]];
  ORE.forEach(([x, z, y], i) => W.ores.push({ id: 'o' + i, pos: y === undefined ? spot(x, z) : spotAt(x, y, z) }));
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + 0.4, d = 18 + (i % 3) * 9; W.ores.push({ id: 'od' + i, pos: spotAt(Math.round(DEEP.c[0] + Math.cos(a) * d), 12, Math.round(DEEP.c[1] + Math.sin(a) * d)) }); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + 0.8, d = [35, 25, 15, 33][i]; W.ores.push({ id: 'oa' + i, pos: spotAt(Math.round(SPIRE.x + Math.cos(a) * d), [16, 12, 8, 16][i], Math.round(SPIRE.z + Math.sin(a) * d)) }); }
  for (const o of W.ores) o.reg = regionAt3(o.pos[0], o.pos[1], o.pos[2]);
  // treasure: where each map's X is
  const DIG = [[sc(48), sc(392)], [sc(350), sc(150)], [sc(30), sc(40)], [sc(70), sc(250)], [1003, 700], [1022, 302, 42], [1168, 112, 11], [sc(232), sc(112)]];
  DIG.forEach(([x, z, y], i) => W.digs.push({ id: 'dig' + (i + 1), map: i + 1, pos: y === undefined ? spot(x, z) : spotAt(x, y, z) }));
  // things people have lost: [id, item, x, z, floor]
  const PK = [['pk_shell', 'rainbowshell', sc(408), sc(300)], ['pk_page1', 'journalpage', sc(66), sc(70)], ['pk_page2', 'journalpage', sc(34), sc(100)], ['pk_page3', 'journalpage', sc(100), sc(40)],
    ['pk_log', 'logbook', 1060, 734], ['pk_music', 'musicbox', VAEL.c[0] + 5, VAEL.c[1] + 8, 2], ['pk_cog1', 'memcog', 1220, 398, 12], ['pk_cog2', 'memcog', 1221, 411, 30], ['pk_cog3', 'memcog', 1220, 399, 48],
    ['pk_fea1', 'couragefeather', 1022, 296, 42], ['pk_fea2', 'couragefeather', 1096, 362, 40], ['pk_fea3', 'couragefeather', 1092, 292, 46],
    ['pk_fos1', 'fossil', 1176, 172, 11], ['pk_fos2', 'fossil', 1116, 128, 11], ['pk_fos3', 'fossil', 1190, 146, 11], ['pk_mor1', 'deepshroom', 1134, 176, 11], ['pk_mor2', 'deepshroom', 1104, 142, 11], ['pk_mor3', 'deepshroom', 1170, 96, 11]];
  for (const [id, item, x, z, y] of PK) W.picks.push({ id, item, pos: y === undefined ? spot(x, z) : spotAt(x, y, z), need: id === 'pk_music' ? 'drained' : null });
  W.decor.push({ model: 'pirate/ship-wreck', pos: [1063.5, ground(1063, 739), 739.5], h: 3.2, rot: 0.6 });
  // memories of the other side, glowing blue
  const EAT = [[1040, 628], [1062, 660], [1001, 704], [1086, 608], [1121, 650], [1058, 734], [1232, 832], [1176, 796], [1170, 840, 2], [1190, 822, 2], [1222, 442], [1166, 470], [1212, 410, 30], [1208, 410, 48],
    [1030, 398], [1052, 360, 40], [1056, 318, 44], [1088, 298, 46], [1024, 302, 42], [1152, 214], [1146, 122, 11], [1114, 152, 11], [1182, 170, 46], [1126, 114, 11]];
  EAT.forEach(([x, z, y], i) => W.echoes.push({ id: i, pos: y === undefined ? spot(x, z) : spotAt(x, y, z) }));
  // signs of the east
  for (const [id, x, z, y] of [['s_tide', 1030, 652], ['s_coral', 1084, 612], ['s_vael', VAEL.c[0] - 4, VAEL.c[1] - VAEL.r - 2], ['s_cog', 1186, 449], ['s_clock', TOWER.x - 4, TOWER.z1 + 4], ['s_gale', 1034, 398], ['s_sky', 1054, 322, 44], ['s_deep', DEEP.c[0] - 5, DEEP.c[1] + 70], ['s_delve', DELVE.c[0] - 3, DELVE.c[1] + 9, 11], ['s_abyss', SPIRE.x + 4, SPIRE.z + 25], ['s_noon', NOON.x + 3, NOON.z + 37]]) W.signs.push({ id, pos: y === undefined ? spot(x, z) : spotAt(x, y, z), rot: rand(x, z, 70) * 6.28 });
  // berries in the sky, moss in the deep
  let got = 0;
  for (let i = 0; got < 9 && i < 400; i++) { const s = SKY[i % SKY.length], a = rand(i, 3, 140) * 6.28, d = rand(i, 4, 141) * (s[3] - 2), x = Math.round(s[0] + Math.cos(a) * d), z = Math.round(s[1] + Math.sin(a) * d), y = standAt(x, s[2], z, 3); if (y !== s[2] || W.herbs.some((h) => Math.hypot(h.pos[0] - x, h.pos[2] - z) < 5)) continue; W.herbs.push({ id: 'cloudberry' + got, kind: 'cloudberry', pos: [x + 0.5, y, z + 0.5] }); got++; }
  got = 0;
  for (let i = 0; got < 10 && i < 600; i++) { const a = rand(i, 5, 142) * 6.28, d = 8 + rand(i, 6, 143) * 40, x = Math.round(DEEP.c[0] + Math.cos(a) * d), z = Math.round(DEEP.c[1] + Math.sin(a) * d), y = standAt(x, 13, z, 6); if (y < 0 || regionAt3(x, y, z) !== 'deep' || W.herbs.some((h) => Math.hypot(h.pos[0] - x, h.pos[2] - z) < 7)) continue; W.herbs.push({ id: 'glowmoss' + got, kind: 'glowmoss', pos: [x + 0.5, y, z + 0.5] }); got++; }
  // fish by the harbour and the reefs
  shoreSpot(1014, 646, 'coral'); shoreSpot(1100, 712, 'coral'); shoreSpot(1160, 456, 'sea');
  // where Ein waits in the east
  for (const [x, z, y] of [[1044, 644], [1056, 312, 44], [VAEL.c[0] - 3, VAEL.c[1] - VAEL.r - 2], [DELVE.c[0] + 2, DELVE.c[1] - 3, 11], [1182, 441], [NOON.x - 3, NOON.z + 40], [SPIRE.x - 3, SPIRE.z + 30]]) W.ein2.push(y === undefined ? spot(x, z) : spotAt(x, y, z));
  // trees and rocks under the roofs: a jungle in the deep, stone in the abyss
  const TR = ['hex/tree_single_A.gltf', 'hex/trees_A_medium.gltf', 'survival/tree-tall', 'hex/tree_single_B.gltf'];
  for (let z = DEEP.c[1] - DEEP.r; z <= DEEP.c[1] + DEEP.r; z += 3) for (let x = DEEP.c[0] - DEEP.r; x <= DEEP.c[0] + DEEP.r; x += 3) {
    const y = standAt(x, 13, z, 6), r = rand(x, z, 150);
    if (y < 0 || regionAt3(x, y, z) !== 'deep' || Math.abs(x - DEEP.c[0]) < 5 || get(x, y - 1, z) === B.cobble) continue;
    if (r < 0.1) { W.decor.push({ model: TR[Math.floor(rand(x, z, 151) * TR.length)], pos: [x + 0.5, y, z + 0.5], h: 3.4 + rand(x, z, 152) * 2.4, rot: r * 60 }); set(x, y, z, B.post); set(x, y + 1, z, B.post); }
    else if (r > 0.95) W.decor.push({ model: 'hex/rock_single_C.gltf', pos: [x + 0.5, y, z + 0.5], h: 0.7, rot: r * 60 });
  }
  for (let i = 0; i < 40; i++) { const a = rand(i, 7, 153) * 6.28, d = 5 + rand(i, 8, 154) * 34, x = Math.round(SPIRE.x + Math.cos(a) * d), z = Math.round(SPIRE.z + Math.sin(a) * d), y = standAt(x, 17, z, 14); if (y > 0) W.decor.push({ model: i % 3 ? 'grave/rocks-tall' : 'grave/pillar-obelisk', pos: [x + 0.5, y, z + 0.5], h: i % 3 ? 1.4 : 2.2, rot: a }); }
}
// ---------- climbs: parkour spots with a reward at the top ----------
// Each climb is built from the world's own blocks where the land suits it, found by searching outward from a
// planned spot (always in the same order, so the world comes out the same every time). The way up only ever asks
// for what the player can do: a step up of one or two blocks, a jump over a one-block gap rising by one, or a jump
// over two blocks at the same height; a few ask for the Spring Boots. The reward sits where nothing else reaches.
export const PARKOUR = [];
// [id, x, z (old-map coordinates unless east), kind, style, reward [item, n] or ['gold', n], extra]
const PK_PLAN = [
  ['pk_dawn', 222, 312, 'tower', 'plank', ['powerseed', 1]],
  ['pk_meadowsky', 262, 352, 'sky', 'cobble', ['hipotion', 3]],
  ['pk_pond', 250, 396, 'pillars', 'stone', ['lifeseed', 1]],
  ['pk_mirror', 210, 250, 'stones', 'birch', ['mindseed', 1]],
  ['pk_meadowcols', 168, 330, 'pillars', 'cobble', ['gold', 600]],
  ['pk_oakcrown', 72, 270, 'tree', 'wood', ['climbercoat', 1]],
  ['pk_greenwood', 46, 312, 'tree', 'wood', ['swiftseed', 1]],
  ['pk_forestsky', 110, 248, 'sky', 'moss', ['spiritseed', 1]],
  ['pk_fenstones', 60, 404, 'tree', 'wood', ['guardseed', 1]],
  ['pk_mushhops', 352, 400, 'mushroom', 'mushroom', ['manaseed', 2]],
  ['pk_shellstack', 402, 262, 'stones', 'sandstone', ['gold', 1200]],
  ['pk_saltroof', 'saltmere', 0, 'roof', 'plank', ['roofrunner', 1]],
  ['pk_hearthroof', 'hearth', 0, 'roof', 'plank', ['jpseed', 1]],
  ['pk_frostsky', 150, 200, 'sky', 'ice', ['lifeseed', 1]],
  ['pk_duneroof', 'dunewell', 0, 'roof', 'redstone', ['swiftseed', 1]],
  ['pk_mesacols', 300, 178, 'pillars', 'redstone', ['cliffclaws', 1]],
  ['pk_mesaspire', 350, 156, 'tower', 'sandstone', ['cragmaul', 1], { boots: true, showcase: true }],
  ['pk_lavastep', 396, 52, 'lava', 'stone', ['powerseed', 2]],
  ['pk_embertower', 372, 76, 'tower', 'brick', ['jpseed', 2], { showcase: true }],
  ['pk_ruincols', 246, 150, 'pillars', 'brick', ['mindseed', 2]],
  ['pk_spiresky', 186, 52, 'sky', 'crystal', ['featherstaff', 1], { showcase: true }],
  ['pk_greyridge', 64, 146, 'tower', 'stone', ['guardseed', 2]],
  ['pk_peakboots', 112, 104, 'sky', 'cobble', ['peakblade', 1], { boots: true, showcase: true }],
  ['pk_rimesky', 40, 24, 'sky', 'ice', ['skyplate', 1]],
  ['pk_lakevent', 236, 210, 'vent', 'skystone', ['swallowbow', 1], { showcase: true }],
  ['pk_westcols', 150, 236, 'pillars', 'cobble', ['spiritseed', 1]],
  // the Eastern Sea
  ['pk_coralstones', 1094, 700, 'stones', 'coral', ['gold', 2500], { east: true }],
  ['pk_coraltower', 1030, 712, 'tower', 'sandstone', ['jpseed', 2], { east: true }],
  ['pk_tideroof', 'tidehaven', 0, 'roof', 'plank2', ['manaseed', 3], { east: true }],
  ['pk_cogroof', 'cogwick', 0, 'roof', 'brass', ['gold', 3000], { east: true }],
  ['pk_clocktower', 1250, 380, 'tower', 'brass', ['ridgespear', 1], { east: true, showcase: true }],
  ['pk_cloudsky', 1030, 378, 'sky', 'skystone', ['lifeseed', 3], { east: true, isle: 0, tight: true }],
  ['pk_deepholm', 1150, 214, 'sky', 'stone', ['powerseed', 3], { east: true }],
  ['pk_hollowsky', 1168, 168, 'sky', 'crystal', ['jpseed', 3], { east: true, cave: true }],
  ['pk_galevent', 1086, 640, 'vent', 'coral', ['swiftseed', 3], { east: true }],
  ['pk_deepsky', 1206, 96, 'sky', 'moss', ['mindseed', 3], { east: true, boots: true }],
];
const STYLE = {
  plank: [B.plank, B.wood], cobble: [B.cobble, B.stone], stone: [B.stone, B.cobble], birch: [B.birch, B.birch], wood: [B.plank2, B.wood], moss: [B.moss, B.stone], mushroom: [B.mushroom, B.birch],
  sandstone: [B.sandstone, B.sandstone], redstone: [B.redstone, B.redsand], brick: [B.brick, B.brick], crystal: [B.crystal, B.skystone], ice: [B.ice, B.snow], skystone: [B.skystone, B.birch],
  coral: [B.coral, B.sandstone], plank2: [B.plank2, B.redwood], brass: [B.brass, B.iron],
};
const TREEISH = new Set([B.wood, B.birch, B.leaves, B.orange, B.post, B.cactus, B.mushroom]);
// every point something already stands on, so a climb never lands on top of it
function takenPoints() {
  const pts = [];
  const add = (p) => { if (p) pts.push([p[0], p[2]]); };
  for (const l of [W.chests, W.homes, W.crystals, W.shards, W.signs, W.herbs, W.levers, W.valves, W.vents, W.docks, W.ores, W.digs, W.picks, W.echoes]) for (const e of l) add(e.pos);
  for (const e of W.ents) add(e.pos); for (const e of W.spawns) if (e.boss) add(e.pos); for (const f of W.fish) add(f.pos);
  for (const p of W.ein) add(p); for (const p of W.ein2) add(p);
  return pts;
}
// columns within r of (x, z) that are all dry, open land at nearly one height; returns that height, or -1
// the ground under any trees (they are cleared away for a climb)
const soil = (x, z) => { for (let y = WY - 1; y > 0; y--) { const id = get(x, y, z); if (solid(id) && !TREEISH.has(id)) return y + 1; } return 1; };
const nearTown = (x, z) => TOWNS.some((t) => Math.hypot(x - REGIONS[t].c[0], z - REGIONS[t].c[1]) < REGIONS[t].r + 10);
function landSite(x, z, r, h, reg, free) {
  let lo = 99, hi = 0;
  if (nearTown(x, z)) return -1;
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const X = x + dx, Z = z + dz;
    if (X < 8 || Z < 8 || X >= WX - 8 || Z >= WZ - 8 || underRoof(X, Z)) return -1;
    if (reg && regionAt(X, Z) !== reg) return -1;
    const g = soil(X, Z), top = get(X, g - 1, Z), here = get(X, g, Z);
    if (g <= SEA + 1 || here === B.water || here === B.lava || top === B.water) return -1;
    lo = Math.min(lo, g); hi = Math.max(hi, g);
  }
  if (hi - lo > 2 || hi + h + 4 >= WY) return -1;
  for (let dz = -r - 1; dz <= r + 1; dz++) for (let dx = -r - 1; dx <= r + 1; dx++) for (let y = hi; y <= hi + h + 3; y++) { const id = get(x + dx, y, z + dz); if (solid(id) && !TREEISH.has(id)) return -1; }
  if (!free(x, z, r + 5)) return -1;
  return hi;
}
// a cave floor (Hollowdeep): one height across, with room up to the roof
function caveSite(x, z, r, h, free) {
  let lo = 99, hi = 0;
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const s = standAt(x + dx, 13, z + dz, 6);
    if (s < 0 || regionAt3(x + dx + 0.5, s, z + dz + 0.5) !== 'deep') return -1;
    lo = Math.min(lo, s); hi = Math.max(hi, s);
  }
  if (hi - lo > 2) return -1;
  for (let dz = -r - 1; dz <= r + 1; dz++) for (let dx = -r - 1; dx <= r + 1; dx++) for (let y = hi; y <= hi + h + 3; y++) if (solid(get(x + dx, y, z + dz))) return -1;
  if (!free(x, z, r + 5)) return -1;
  return hi;
}
// search outward in rings from (x0, z0) for the first place test() accepts
function searchSite(x0, z0, maxR, test) {
  for (let r = 0; r <= maxR; r += 2) for (let a = 0, n = Math.max(1, r * 4); a < n; a++) {
    const x = Math.round(x0 + Math.cos(a / n * Math.PI * 2) * r), z = Math.round(z0 + Math.sin(a / n * Math.PI * 2) * r);
    const v = test(x, z);
    if (v) return v;
  }
  return null;
}
// the blocks of every climb, so the checker can take each one away and see the reward fall out of reach
const pkBlocks = [];
let pkCur = null;
const put = (x, y, z, id) => { set(x, y, z, id); if (pkCur) pkCur.push(x, y, z); };
const pcol = (x, z, y0, top, id) => { for (let y = y0; y < top; y++) put(x, y, z, id); };
// a round of stepping stones: a ring of points two blocks apart, so each hop clears a one-block gap
const RING2 = [[-2, -2], [0, -2], [2, -2], [2, 0], [2, 2], [0, 2], [-2, 2], [-2, 0]];
const RING3 = [[-3, -3], [-1, -3], [1, -3], [3, -3], [3, -1], [3, 1], [3, 3], [1, 3], [-1, 3], [-3, 3], [-3, 1], [-3, -1]];
// steps from height b+1 up and around a ring; the last one sits at a point next to the middle (odd in RING2, not a
// corner in RING3) one below `top`. With the boots, every other step rises by two.
function helix(x, z, b, top, ring, id, boots, isLast) {
  const steps = [];
  let h = b + 1, n = 0;
  while (h < top) { steps.push(h); h += boots && n % 2 === 1 ? 2 : 1; n++; }
  if (steps[steps.length - 1] !== top - 1) steps.push(top - 1);
  // turn the ring so the last step lands where it can reach the middle
  let off = 0; while (!isLast(ring[(steps.length - 1 + off) % ring.length])) off++;
  steps.forEach((sh, k) => { const [dx, dz] = ring[(k + off) % ring.length]; put(x + dx, sh - 1, z + dz, id); });
  return ring[off % ring.length];
}
const pkFlag = (x, y, z) => W.decor.push({ model: 'hex/flag_blue.gltf', pos: [x + 0.5, y, z + 0.5], h: 1.7, rot: 0, pk: true });
function buildClimb(plan, free) {
  const [id, ax, az, kind, style, reward, ex = {}] = plan, [step, core] = STYLE[style];
  const east = !!ex.east, x0 = typeof ax === 'string' ? 0 : east ? ax : sc(ax), z0 = typeof ax === 'string' ? 0 : east ? az : sc(az);
  const reg = typeof ax === 'string' ? ax : ex.cave ? null : regionAt(x0, z0);
  let site = null;
  const H = ex.cave ? 12 : kind === 'tower' ? 11 + Math.floor(rand(x0, z0, 300) * 4) : 12;
  if (kind === 'tower' || kind === 'tree') site = searchSite(x0, z0, 46, (x, z) => { const b = landSite(x, z, kind === 'tree' ? 4 : 2, H + 2, reg, free); return b > 0 && [x, z, b]; });
  else if (kind === 'sky') { const fr = ex.tight ? (a, b2, r) => free(a, b2, r - 4) : free; site = searchSite(x0, z0, 46, (x, z) => { const b = ex.cave ? caveSite(x, z, 3, H, fr) : landSite(x, z, 3, H + 1, ex.isle !== undefined ? null : reg, fr); return b > 0 && [x, z, b]; }); }
  else if (kind === 'vent') site = searchSite(x0, z0, 46, (x, z) => { const b = landSite(x, z, 2, 18, reg, free); return b > 0 && clearBox(x - 2, z - 3, x + 6, z + 13, b + 1, b + 24) && free(x + 2, z + 5, 10) && [x, z, b]; });
  else if (kind === 'pillars' || kind === 'mushroom') {
    const N = kind === 'mushroom' ? 4 : 6, gap = kind === 'mushroom' ? 6 : 2;
    site = searchSite(x0, z0, 46, (x, z) => { for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const L = gap * N + (kind === 'mushroom' ? 7 : 5), cx = x + dx * (L >> 1), cz = z + dz * (L >> 1); const r = L >> 1; const b = landSiteLine(x, z, dx, dz, L, kind === 'mushroom' ? 3 : 1, reg, free, N + 7); if (b > 0) return [x, z, b, dx, dz]; void cx; void cz; void r; } return null; });
  } else if (kind === 'stones') site = searchSite(x0, z0, 60, (x, z) => waterSite(x, z, free));
  else if (kind === 'lava') site = lavaSite(x0, z0, free);
  else if (kind === 'roof') site = roofSite(ax, free);
  if (!site) return null;
  // the ground the climb covers, cleared of trees
  const bx0 = site[0], bz0 = site[1];
  const box = kind === 'pillars' || kind === 'mushroom' ? [Math.min(bx0, bx0 + site[3] * 34) - 4, Math.min(bz0, bz0 + site[4] * 34) - 4, Math.max(bx0, bx0 + site[3] * 34) + 4, Math.max(bz0, bz0 + site[4] * 34) + 4]
    : kind === 'vent' ? [bx0 - 3, bz0 - 4, bx0 + 7, bz0 + 14] : kind === 'stones' || kind === 'lava' ? [bx0 + Math.min(0, site[3] * 16) - 2, bz0 + Math.min(0, site[4] * 16) - 2, bx0 + Math.max(0, site[3] * 16) + 2, bz0 + Math.max(0, site[4] * 16) + 2] : [bx0 - 5, bz0 - 5, bx0 + 5, bz0 + 5];
  if (kind !== 'roof' && !ex.cave) clearTrees(box[0], box[1], box[2], box[3], site[2] - 1, site[2] + 30);
  pkCur = [];
  const pk = { id, kind, reward, boots: !!ex.boots, showcase: !!ex.showcase, east, reg: null };
  const [x, z, b] = site;
  if (kind === 'tower' || kind === 'tree') {
    const top = b + H;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) pcol(x + dx, z + dz, b - 3, top, core);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) put(x + dx, top - 1, z + dz, kind === 'tree' ? B.leaves : step);
    helix(x, z, b, top, RING2, kind === 'tree' ? B.plank2 : step, pk.boots, ([dx, dz]) => !dx !== !dz);
    if (kind === 'tree') for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) { const d = Math.max(Math.abs(dx), Math.abs(dz)); if (d < 3) continue; for (let y = top - 1; y <= top + 1; y++) if (Math.abs(dx) + Math.abs(dz) + Math.abs(y - top) <= 6 && !solid(get(x + dx, y, z + dz))) put(x + dx, y, z + dz, B.leaves); }
    pk.pos = [x + 0.5, top, z + 0.5]; pk.flag = [x + 1, top, z + 1];
  } else if (kind === 'sky') {
    const top = b + H;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) put(x + dx, top - 1, z + dz, core === B.birch ? step : core);
    helix(x, z, b, top, RING3, step, pk.boots, ([dx, dz]) => Math.abs(dx) === 1 || Math.abs(dz) === 1);
    pk.pos = [x + 0.5, top, z + 0.5]; pk.flag = [x - 1, top, z - 1];
  } else if (kind === 'vent') {
    // an updraught lifts you beside a floating ledge; three more hops lead up to a perch
    const top = b + 15;
    W.vents.push({ id: 'v_' + id, pos: [x + 0.5, b, z + 0.5], top: top + 1 });
    for (let dx = 2; dx <= 4; dx++) for (let dz = -1; dz <= 1; dz++) put(x + dx, top - 1, z + dz, step);
    let hx = x + 3, hz = z + 1, hh = top;
    for (let k = 0; k < 3; k++) { hz += 2; hh += 1; put(hx, hh - 1, hz, step); }
    hz += 2; hh += 1;
    for (let dx = -1; dx <= 1; dx++) for (let dz = 0; dz <= 2; dz++) put(hx + dx, hh - 1, hz + dz, core);
    pk.pos = [hx + 0.5, hh, hz + 1.5]; pk.flag = [hx + 1, hh, hz + 2];
  } else if (kind === 'pillars' || kind === 'mushroom') {
    const [, , , dx, dz] = site, N = kind === 'mushroom' ? 4 : 6, gap = kind === 'mushroom' ? 6 : 2, mush = kind === 'mushroom';
    // each one a block higher than the last, with one block of air between (a mushroom cap reaches two blocks out)
    let h = b;
    for (let k = 1; k <= N; k++) {
      h = b + k; const px = x + dx * gap * k, pz = z + dz * gap * k;
      pcol(px, pz, b - 3, h, mush ? B.birch : k % 2 ? step : core);
      if (mush) for (let ox = -2; ox <= 2; ox++) for (let oz = -2; oz <= 2; oz++) if (Math.abs(ox) + Math.abs(oz) <= 3) put(px + ox, h - 1, pz + oz, B.mushroom);
    }
    // the last stand: a broad top one higher, one gap beyond
    const reach = mush ? 5 : 3, cx = x + dx * (gap * N + reach), cz = z + dz * (gap * N + reach), top = h + 1;
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) pcol(cx + ox, cz + oz, b - 3, top, mush ? B.birch : core);
    if (mush) for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) put(cx + ox, top - 1, cz + oz, B.mushroom);
    pk.pos = [cx + 0.5, top, cz + 0.5]; pk.flag = [cx - dz, top, cz + dx];
  } else if (kind === 'stones') {
    // from the shore out over the water to a little raised islet
    const [, , , dx, dz, n, g0] = site;
    for (let k = 1; k <= n; k++) { const h = g0 + Math.min(2, Math.floor(k * 3 / n)); pcol(x + dx * 2 * k, z + dz * 2 * k, 1, h, k % 2 ? step : core); }
    const cx = x + dx * (2 * n + 3), cz = z + dz * (2 * n + 3), top = g0 + 3;
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) pcol(cx + ox, cz + oz, 1, top, ox || oz ? core : step);
    pk.pos = [cx + 0.5, top, cz + 0.5]; pk.flag = [cx + dz, top, cz - dx];
  } else if (kind === 'lava') {
    const [, , , dx, dz, n, g0] = site;
    for (let k = 1; k <= n; k++) { const X = x + dx * 2 * k, Z = z + dz * 2 * k; pcol(X, Z, Math.min(g0 - 3, ground(X, Z) - 1), g0 + Math.min(2, k), core); }
    const cx = x + dx * (2 * n + 3), cz = z + dz * (2 * n + 3), top = g0 + 3;
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) pcol(cx + ox, cz + oz, Math.min(g0 - 3, ground(cx + ox, cz + oz) - 1), top, B.brick);
    pk.pos = [cx + 0.5, top, cz + 0.5]; pk.flag = [cx + 1, top, cz + 1];
  } else if (kind === 'roof') {
    // two stacks of crates up to the eaves, up the roof, and a chimney on the ridge
    const [, , , hx, hy, hz, w, d] = site;
    pcol(hx - 3, hz + 1, hy, hy + 1, step); pcol(hx - 2, hz + 1, hy, hy + 3, step);
    const rx = hx + ((w - 1) >> 1), ry = hy + 3 + (w >> 1) + 1;
    pcol(rx, hz + 1, ry + 1, ry + 3, B.brick);
    pk.pos = [rx + 0.5, ry + 3, hz + 1.5];
  }
  pk.reg = regionAt3(pk.pos[0], pk.pos[1], pk.pos[2]); pk.box = box;
  pkBlocks.push(pkCur); pkCur = null;
  pk.blocks = pkBlocks.length - 1;
  return pk;
}
const clearBox = (x0, z0, x1, z1, y0, y1) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { if (underRoof(x, z)) return false; for (let y = y0; y <= y1; y++) { const id = get(x, y, z); if (solid(id) && !TREEISH.has(id)) return false; } } return true; };
// clear the trees out of the way of a climb (block trees, and the posts inside the model trees)
function clearTrees(x0, z0, x1, z1, y0, y1) { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) if (TREEISH.has(get(x, y, z))) set(x, y, z, B.air); }
// a straight strip of land for a row of pillars or mushrooms
function landSiteLine(x, z, dx, dz, L, half, reg, free, h) {
  let lo = 99, hi = 0;
  if (nearTown(x, z) || nearTown(x + dx * L, z + dz * L)) return -1;
  for (let k = 0; k <= L; k++) for (let w = -half; w <= half; w++) {
    const X = x + dx * k + dz * w, Z = z + dz * k + dx * w;
    if (X < 8 || Z < 8 || X >= WX - 8 || Z >= WZ - 8 || underRoof(X, Z) || (reg && regionAt(X, Z) !== reg)) return -1;
    const g = soil(X, Z), top = get(X, g - 1, Z), here = get(X, g, Z);
    if (g <= SEA + 1 || here === B.water || here === B.lava || top === B.water) return -1;
    lo = Math.min(lo, g); hi = Math.max(hi, g);
  }
  if (lo < hi - 1 || hi + h + 4 >= WY) return -1;
  for (let k = -1; k <= L + 1; k++) for (let w = -half - 1; w <= half + 1; w++) for (let y = hi; y <= hi + h + 2; y++) { const id = get(x + dx * k + dz * w, y, z + dz * k + dx * w); if (solid(id) && !TREEISH.has(id)) return -1; }
  if (!free(x + dx * (L >> 1), z + dz * (L >> 1), (L >> 1) + 4)) return -1;
  return hi;
}
// a shore with open water ahead: stepping stones out to an islet that nothing else comes near
function waterSite(x, z, free) {
  const g0 = ground(x, z), wet = (X, Z) => get(X, SEA, Z) === B.water && get(X, SEA + 1, Z) === B.air && ground(X, Z) <= SEA + 1;
  if (g0 <= SEA + 1 || g0 > SEA + 5 || underRoof(x, z) || nearTown(x, z) || TREEISH.has(get(x, g0 - 1, z)) || solid(get(x, g0, z))) return null;
  for (const n of [4, 3]) for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const far = 2 * n + 3;
    let ok = true;
    for (let k = 1; k <= far + 5 && ok; k++) for (let w = -(k > 2 * n ? 3 : 1); w <= (k > 2 * n ? 3 : 1); w++) if (!wet(x + dx * k + dz * w, z + dz * k + dx * w)) { ok = false; break; }
    if (!ok) continue;
    if (!free(x + dx * (n + 2), z + dz * (n + 2), n + 4)) continue;
    return [x, z, g0, dx, dz, n, g0];
  }
  return null;
}
// the edge of the crater's lava lake, looking across it
function lavaSite(x0, z0, free) {
  return searchSite(x0, z0, 14, (x, z) => {
    const g0 = ground(x, z);
    if (get(x, g0 - 1, z) === B.lava || get(x, g0, z) === B.lava) return null;
    for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      let lava = 0;
      for (let k = 1; k <= 9; k++) { const X = x + dx * k, Z = z + dz * k, g = ground(X, Z); if (get(X, g - 1, Z) === B.lava || get(X, g, Z) === B.lava) lava++; }
      if (lava >= 6 && free(x, z, 6)) return [x, z, g0, dx, dz, 3, g0];
    }
    return null;
  });
}
// the tallest house in a village, with room beside it for crates
function roofSite(town, free) {
  const c = REGIONS[town].c, hs = HOUSES.filter((h) => Math.hypot(h.x - c[0], h.z - c[1]) < 22).sort((a, b) => b.w - a.w || a.x - b.x);
  for (const h of hs) {
    const cx = h.x - 2, cz = h.z + 1;
    let ok = solid(get(cx, h.y - 1, cz)) && solid(get(cx - 1, h.y - 1, cz));
    for (let y = h.y; y <= h.y + 4; y++) if (solid(get(cx, y, cz)) || solid(get(cx - 1, y, cz))) ok = false;
    for (let i = h.x - 3; i <= h.x + h.w + 2 && ok; i++) for (let j = h.z - 3; j <= h.z + h.d + 2; j++) { if (i >= h.x - 1 && i <= h.x + h.w && j >= h.z - 1 && j <= h.z + h.d) continue; if (soil(i, j) > h.y + 1 && !(i === cx && j === cz)) { ok = false; break; } }
    if (ok && free(cx, cz, 1)) return [cx, cz, h.y, h.x, h.y, h.z, h.w, h.d];
  }
  return null;
}
function buildParkour() {
  PARKOUR.length = 0; pkBlocks.length = 0;
  const taken = takenPoints(), made = [];
  const free = (x, z, r) => !taken.some(([px, pz]) => Math.abs(px - x) < r && Math.abs(pz - z) < r) && !made.some((p) => Math.abs(p.pos[0] - x) < r + 6 && Math.abs(p.pos[2] - z) < r + 6);
  for (const plan of PK_PLAN) {
    const pk = buildClimb(plan, plan[3] === 'roof' ? () => true : free);
    if (!pk) continue;
    made.push(pk); PARKOUR.push(pk);
    const [item, n] = pk.reward;
    W.chests.push({ id: pk.id, item: item === 'gold' ? null : item, gold: item === 'gold' ? n : 0, n: item === 'gold' ? 1 : n, pos: pk.pos, pk: true, showcase: pk.showcase });
    if (pk.flag) pkFlag(...pk.flag);
  }
  // decorations that would stand inside a climb go
  const inClimb = (d) => { const x = Math.floor(d.pos[0]), z = Math.floor(d.pos[2]), y = Math.floor(d.pos[1]); const blocked = (id) => solid(id) && id !== B.post; return !d.pk && (blocked(get(x, y, z)) || blocked(get(x, y + 1, z)) || PARKOUR.some((p) => p.kind !== 'roof' && x >= p.box[0] && x <= p.box[2] && z >= p.box[1] && z <= p.box[3])); };
  for (let i = W.decor.length - 1; i >= 0; i--) if (inClimb(W.decor[i])) W.decor.splice(i, 1);
}
export const parkourBlocks = (i) => pkBlocks[i];

// gates opening and the drowned city draining, as the story moves on: returns the columns whose chunks changed
let drained = false;
export function applyWorldFlags(st) {
  const out = new Map(), mark = (x, z) => out.set(Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK), [x, z]);
  for (const g of GATES) {
    const open = !!g.open(st);
    if (open === g.isOpen) continue;
    g.isOpen = open;
    for (const [x, y, z, b] of g.blocks) { set(x, y, z, open ? B.air : b); mark(x, z); }
  }
  const dr = !!st.flags.drained;
  if (dr !== drained) {
    drained = dr;
    const [cx, cz] = VAEL.c;
    for (let z = cz - VAEL.r; z <= cz + VAEL.r; z++) for (let x = cx - VAEL.r; x <= cx + VAEL.r; x++) {
      if (Math.hypot(x - cx, z - cz) >= VAEL.r) continue;
      let hit = false;
      for (let y = 2; y <= SEA; y++) { const id = get(x, y, z); if (dr && id === B.water) { set(x, y, z, B.air); hit = true; } else if (!dr && id === B.air) { set(x, y, z, B.water); hit = true; } }
      if (hit) mark(x, z);
    }
  }
  return [...out.values()];
}

// ---------- meshing ----------
let atlasInfo = null;
export function setAtlas(info) { atlasInfo = info; }
const DIRS = [
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], f: 0, shade: 1.0 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], f: 2, shade: 0.5 },
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], f: 1, shade: 0.8 },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], f: 1, shade: 0.72 },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], f: 1, shade: 0.88 },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], f: 1, shade: 0.66 },
];
for (const d of DIRS) {
  d.ao = d.c.map(([a, b2, c]) => {
    const ax = d.n.map((v) => (v ? 0 : 1)), off = [a, b2, c].map((v, i) => (ax[i] ? (v ? 1 : -1) : 0)), axes = [0, 1, 2].filter((i) => ax[i]);
    const u = [0, 0, 0], v2 = [0, 0, 0]; u[axes[0]] = off[axes[0]]; v2[axes[1]] = off[axes[1]];
    return [u, v2, [u[0] + v2[0], u[1] + v2[1], u[2] + v2[2]]];
  });
}
export const CHUNK = 16;
export function buildChunk(cx, cz) {
  const pos = [], uv = [], col = [], ind = [];
  const { size, cols, rows, faces } = atlasInfo, du = 1 / cols, dv = 1 / rows, pad = 0.5 / (size * cols);
  void rows;
  // a fast look-up straight into the block array
  const data = W.data, at = (x, y, z) => (x < 0 || z < 0 || x >= WX || z >= WZ || y < 0 ? B.stone : y >= WY ? 0 : data[(z * WX + x) * WY + y]);
  const op = (x, y, z) => { const id = at(x, y, z); return id !== 0 && id !== B.water && id !== B.post; };
  for (let x = cx * CHUNK; x < Math.min(WX, cx * CHUNK + CHUNK); x++) for (let z = cz * CHUNK; z < Math.min(WZ, cz * CHUNK + CHUNK); z++) {
    // nothing is built above the tallest thing in this column
    const cb = (z * WX + x) * WY;
    let ymax = 0; for (let y = WY - 1; y >= 0; y--) if (data[cb + y] !== 0) { ymax = y; break; }
    for (let y = 0; y <= ymax; y++) {
      const id = data[cb + y];
      // water above the sea (the oasis, the wells) is not under the sea plane: give it a surface of its own
      if (id === B.water && y > SEA && at(x, y + 1, z) === 0) {
        const fi = faces.water, u0 = (fi % cols) * du + pad, v0 = 1 - (Math.floor(fi / cols) + 1) * dv + pad, u1 = u0 + du - pad * 2, v1 = v0 + dv - pad * 2, base = pos.length / 3;
        for (const [a, c] of [[0, 1], [1, 1], [1, 0], [0, 0]]) { pos.push(x + a, y + 0.82, z + c); col.push(1, 1, 1); }
        uv.push(u0, v0, u1, v0, u1, v1, u0, v1); ind.push(base, base + 1, base + 2, base, base + 2, base + 3);
        continue;
      }
      if (!opaque(id)) continue;
      for (const d of DIRS) {
        const nb = at(x + d.n[0], y + d.n[1], z + d.n[2]);
        if (opaque(nb) && !(seeThrough(nb) && !seeThrough(id))) continue;
        if (y + d.n[1] < 0) continue;
        const fi = faces[FACES[id][d.f]], u0 = (fi % cols) * du + pad, v0 = 1 - (Math.floor(fi / cols) + 1) * dv + pad, u1 = u0 + du - pad * 2, v1 = v0 + dv - pad * 2;
        const base = pos.length / 3;
        // ambient occlusion: each corner darkens with the blocks crowding it from the layer in front of the face
        const s = (id === B.lava ? 1.5 : d.shade) * (0.95 + rand(x, z, y) * 0.05), ox = x + d.n[0], oy = y + d.n[1], oz = z + d.n[2];
        for (let ci = 0; ci < 4; ci++) {
          const [a, b2, c] = d.c[ci], [u, v2, w] = d.ao[ci];
          const s1 = op(ox + u[0], oy + u[1], oz + u[2]) ? 1 : 0, s2 = op(ox + v2[0], oy + v2[1], oz + v2[2]) ? 1 : 0, cr = op(ox + w[0], oy + w[1], oz + w[2]) ? 1 : 0;
          const ao = s1 && s2 ? 0 : 3 - (s1 + s2 + cr), k = s * [0.5, 0.68, 0.84, 1][ao];
          pos.push(x + a, y + b2, z + c); col.push(k, k, k);
        }
        uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
        ind.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ind);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
