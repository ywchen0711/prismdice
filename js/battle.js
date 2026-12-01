// A fight in real time on the land's island: six against six (or more), each moving and striking by its tactics (whom to go
// for, where to stand, when to use its arts, when to fall back). Shooters (water, bolt, ice, light) strike from afar,
// the rest close in. Every monster has two arts of its element. Arts leave marks - wet, burning, chilled, a holy mark,
// a curse - and the next element to land on a mark sets off a reaction (wet + bolt shocks, wet + ice freezes, wet +
// fire boils, chilled + earth shatters, chilled + fire melts, burning + grass spreads, burning + water steams, holy +
// dark eclipses, curse + light purifies).
// What makes a team strong is how it fits together: two, three or four of an element raise the whole team (a monster
// with Resonance counts twice), a pair of elements that react together is a combo that makes that reaction hit 40%
// harder, five different elements are a rainbow, and second traits (kinship, partner, catalyst, marker, unity) lift
// the others - so a plain monster can be the heart of a strong team. Wild ones follow exactly the same rules.
// The clock runs in fixed steps from a seed, so the same two teams and the same seed always fight the same fight:
// two players in a duel each watch it on their own screen and agree on who won.
import * as THREE from 'three';
import { MON, ELEMENTS, vsElem, SKILLS, teamSynergy, synVal, COMBOS } from './data.js?v=30';
import { stats } from './game.js?v=30';
import { aiOf, defaultAI, RANGED } from './ai.js?v=30';
import { L } from './i18n.js';
import { sfx } from './audio.js';

// (kept for the monster cards: the first art's name)
export const ARTS = Object.fromEntries(Object.keys(ELEMENTS).map((el) => [el, [[SKILLS[el + '0'].name, SKILLS[el + '0'].name], SKILLS[el + '0'].mul || 1]]));
const MARK = { water: 'wet', fire: 'burn', ice: 'chill', light: 'holy', dark: 'curse' };
export const MARK_ICON = { wet: '💧', burn: '🔥', chill: '❄️', holy: '✨', curse: '🌑', stun: '💫', taunt: '🎯', blind: '🌫️' };
// an element landing on a mark: [the mark, the element, the reaction's name, damage multiplier, what else happens]
export const REACT = [
  ['wet', 'bolt', ['感電', 'Shock'], 1.5, 'stun'], ['wet', 'ice', ['凍結', 'Freeze'], 1.2, 'freeze'], ['wet', 'fire', ['蒸發', 'Boil'], 1.6, null],
  ['chill', 'earth', ['碎冰', 'Shatter'], 1.8, null], ['chill', 'fire', ['融化', 'Melt'], 1.5, null], ['burn', 'grass', ['燎原', 'Wildfire'], 1.3, 'spread'],
  ['burn', 'water', ['蒸汽', 'Steam'], 1.3, 'blind'], ['holy', 'dark', ['蝕光', 'Eclipse'], 1.7, null], ['curse', 'light', ['淨化', 'Purify'], 1.7, null],
];
const SFX = { fire: 'fire', water: 'magic', grass: 'heal', bolt: 'bolt', ice: 'ice', earth: 'hit', light: 'heal', dark: 'magic' };
const V = (x, z) => new THREE.Vector3(x, 0, z);
const BOUND = { x: 8.6, z: 5 }, STEP = 1 / 30;
const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// a small seeded random (mulberry32)
function seeded(a) { a >>>= 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// opt.seed: the fight's seed; opt.mirror: watched from the other side (a duel's defender); opt.pvp: both sides by their own tactics
export async function fight(st, team, foes, ui, opt = {}) {
  const R = seeded(opt.seed != null ? opt.seed : Math.floor(Math.random() * 2 ** 31)), flip = opt.mirror ? -1 : 1;
  // ---------------------------------------------------------------- the two sides, with their team bonuses
  const mk = (m, side, i) => {
    const s = stats(m), B = MON[m.id], ai = side === 0 || opt.pvp ? aiOf(m) : wildAI(m, B, R);
    // (everyone has more health on the field than the numbers show, so a fight lasts long enough for tactics to tell)
    const hp = Math.round(s.hp * 2.5);
    return { m, B, side, i, ai, s: { atk: s.atk, def: s.def, spd: s.spd }, hp, max: hp, el: B.el, ranged: RANGED.has(B.el) || ai.stance === 'range',
      cd: R() * 0.8, sk: B.skills.map((k, j) => ({ k, ...SKILLS[k], t: 2 + R() * 2 + j * 2 })), shield: 0, marks: {}, buf: {}, tr: B.trait, tv: B.tv / 100, revived: false,
      pos: null, dp: new THREE.Vector3(), aim: null, think: 0, hitBy: null, o: null, lunge: 0 };
  };
  const A = team.map((m, i) => mk(m, 0, i)), F = foes.map((m, i) => mk(m, 1, i)), all = [...A, ...F], syns = [];
  for (const side of [A, F]) {
    const sy = teamSynergy(side.map((u) => u.m.id)), T = sy.tier, v = (el) => synVal(el, T[el] || 0) / 100; syns.push(sy);
    const team = { sy, burnHits: (T.fire || 0) >= 2, wetHits: (T.water || 0) >= 2, healMul: 1 + v('water'), regen: v('grass'), chainPlus: (T.bolt || 0) >= 2, plainChain: (T.bolt || 0) >= 3,
      iceChill: (T.ice || 0) >= 1, freeze: v('ice'), drain: v('dark'), combo: new Set(sy.combos.map((k) => COMBOS[k].react)) };
    const sum = (k) => side.filter((x) => x.tr === k).reduce((a, x) => a + x.tv, 0);
    for (const u of side) {
      u.team = team; let atk = 1 + v('fire'), def = 1 + v('earth'), hp = 1 + v('light'), spd = 1 + v('bolt');
      atk += sum('rally'); def += sum('bulwark'); spd += sum('haste'); if (u.tr === 'first') spd += u.tv;
      if (sy.rainbow) { atk += 0.1; def += 0.1; hp += 0.1; }
      // second traits: friends of an element lifted by a kinsman, partners lifting each other, unity for all
      for (const o of side) {
        if (o.B.trait2 === 'kin' && o.el === u.el) atk += o.B.tv2 / 100;
        if (o.B.trait2 === 'partner' && side.some((x) => x.el === o.B.pe) && (o === u || u.el === o.B.pe)) { atk += o.B.tv2 / 100; def += o.B.tv2 / 100; }
        if (o.B.trait2 === 'heart') hp += o.B.tv2 / 100;
      }
      u.s.atk = Math.round(u.s.atk * atk); u.s.def = Math.round(u.s.def * def); u.s.spd = Math.round(u.s.spd * spd); u.max = u.hp = Math.round(u.max * hp);
      if (u.tr === 'guard') u.shield += Math.round(u.max * u.tv);
      if (T.earth) u.shield += Math.round(u.max * [0.08, 0.15, 0.25][T.earth - 1]);
    }
  }
  // potions from the bag (fights against the wild only): harder blows, a shield to start with
  if (opt.items) for (const u of A) { if (opt.items.atk) u.s.atk = Math.round(u.s.atk * (1 + opt.items.atk)); if (opt.items.shield) u.shield += Math.round(u.max * opt.items.shield); }
  // the lands past the abyss: their folk are stronger than their numbers (opt.might: how many times harder they hit and
  // how many times more health they have)
  if (opt.might) for (const u of F) { u.s.atk = Math.round(u.s.atk * opt.might); u.max = u.hp = Math.round(u.max * opt.might); }
  st.clearMons();
  // the start: each side in its own half, shooters further back
  const show = (u) => { u.dp.set(u.pos.x * flip, 0, u.pos.z); };
  // (a bigger side stands closer together, so it still fits the island)
  const place = (u, n) => { u.pos = V((u.side ? 1 : -1) * (u.ranged ? 6.6 : 4.4), (u.i - (n - 1) / 2) * Math.min(2.0, (BOUND.z * 2 - 0.6) / Math.max(1, n - 1))); show(u); u.vside = (u.side === 1) !== !!opt.mirror ? 1 : 0; u.o = st.addMon(u.m.id, u.dp.x, u.dp.z, { side: u.vside, big: u.m.boss ? 1.2 : 1 }); };
  A.forEach((u) => place(u, A.length)); F.forEach((u) => place(u, F.length));
  // the camera: twice as far back as it used to be, and further still if that is what it takes for the whole field
  // (both ends and the near and far edges) to fit on this screen
  const asp = innerWidth / innerHeight, tv = Math.tan(THREE.MathUtils.degToRad(st.cam.fov / 2)), th = tv * asp;
  const d = Math.max(26, (BOUND.x + 1.6) / th + BOUND.z, (BOUND.z + 2.2) / tv * 1.25);
  st.orbit = false; st.look(new THREE.Vector3(0, d * 0.5, d), new THREE.Vector3(0, 0.6, 0.4), 1.0);
  if (ui.synergy) ui.synergy(opt.mirror ? syns[1] : syns[0], opt.mirror ? syns[0] : syns[1]);
  ui.bars(all, MARK_ICON); await wait(700);

  const alive = (side) => all.filter((u) => u.side === side && u.hp > 0), foesOf = (u) => alive(1 - u.side), friendsOf = (u) => alive(u.side);
  const dist = (a, b) => a.pos.distanceTo(b.pos);
  let time = 0; const later = [];   // (things that land a moment after they are thrown)
  const atkOf = (u) => u.s.atk * (1 + (u.buf.atk ? u.buf.atk.v : 0)), spdOf = (u) => u.s.spd * (1 + (u.buf.spd ? u.buf.spd.v : 0));
  // ---------------------------------------------------------------- whom to go for
  function pick(u) {
    const fs = foesOf(u); if (!fs.length) return null;
    if (u.marks.taunt && u.marks.taunt.by.hp > 0) return u.marks.taunt.by;
    const by = { nearest: (x) => dist(u, x), weakest: (x) => x.hp / x.max, strongest: (x) => -x.s.atk, advantage: (x) => -vsElem(u.el, x.el) * 10 + dist(u, x) * 0.1,
      ranged: (x) => (x.ranged ? 0 : 10) + dist(u, x) * 0.1, protect: (x) => (friendsOf(u).some((f) => f.hitBy === x) ? 0 : 10) + dist(u, x) * 0.1 }[u.ai.target] || ((x) => dist(u, x));
    return fs.slice().sort((a, b) => by(a) - by(b) || a.i - b.i)[0];
  }
  // ---------------------------------------------------------------- one blow: damage, marks, reactions, traits, team bonuses
  function hit(u, t, mul, el, { art = false, chained = false } = {}) {
    if (t.hp <= 0) return 0;
    if (!art && R() < 0.04 + (t.tr === 'dodge' ? t.tv : 0)) { ui.num(t, L('閃避', 'Miss'), '#c8d8ff'); return 0; }
    const em = vsElem(el, t.el); let m = mul * em, note = em > 1 ? L('效果絕佳', 'Super effective') : em < 1 ? L('效果不佳', 'Not very effective') : '', reacted = false;
    // a reaction: this element on that mark (stronger with the team's combo, and from a catalyst)
    for (const [mk2, e2, nm, x, extra] of REACT) if (t.marks[mk2] && e2 === el) {
      const combo = u.team.combo.has(nm[1]);
      m *= x * (combo ? 1.4 : 1) * (u.B.trait2 === 'catalyst' ? 1 + u.B.tv2 / 100 : 1); delete t.marks[mk2]; reacted = true; note = '⚡ ' + L(nm[0], nm[1]) + '！';
      if (extra === 'stun' || extra === 'freeze') t.marks.stun = { t: (extra === 'freeze' ? 2 : 1.3) + (combo ? 0.6 : 0) };
      if (extra === 'spread') for (const o of foesOf(u)) if (o !== t && dist(o, t) < 2.5 + (combo ? 1 : 0)) o.marks.burn = { t: 4 };
      if (extra === 'blind') t.marks.blind = { t: 3 };
      ui.art(t, (combo ? '★' : '') + L(nm[0], nm[1]) + '！'); st.burst(t.dp, el, { big: true }); break;
    }
    const crit = R() < 0.08 + (u.tr === 'crit' ? u.tv : 0);
    let dmg = Math.max(1, Math.round(atkOf(u) * m * (crit ? 1.5 : 1) * (60 / (60 + t.s.def * (u.tr === 'pierce' ? 1 - u.tv : 1))) * (0.9 + R() * 0.2)));
    if (t.shield) { const a = Math.min(t.shield, dmg); t.shield -= a; dmg -= a; }
    t.hp = Math.max(0, t.hp - dmg); t.hitBy = u;
    if (t.hp <= 0 && t.tr === 'revive' && !t.revived && R() < t.tv) { t.hp = 1; t.revived = true; ui.art(t, L('不屈！', 'Hold on!')); }
    // marks: arts always leave theirs; plain blows when the team (or a marker) makes them
    if (!reacted && MARK[el] && (art || (el === 'fire' && u.team.burnHits) || (el === 'water' && u.team.wetHits) || (u.B.trait2 === 'marker' && R() < u.B.tv2 / 100))) t.marks[MARK[el]] = { t: el === 'fire' ? 4 : 6 };
    if (el === 'ice' && t.hp > 0) { if (u.team.iceChill || art) t.marks.chill = { t: 4 }; if (u.team.freeze && R() < u.team.freeze && !t.marks.stun) { t.marks.stun = { t: 1.2 }; ui.art(t, L('冰凍！', 'Frozen!')); } }
    if (t.tr === 'thorns' && u.hp > 0) { const r = Math.max(1, Math.round(dmg * t.tv)); u.hp = Math.max(1, u.hp - r); ui.num(u, r, '#c8ff9a'); }
    const drink = (u.tr === 'drain' ? u.tv : 0) + u.team.drain; if (drink && u.hp > 0) heal(u, dmg * drink, true);
    if (!art && t.hp > 0 && t.tr === 'counter' && R() < t.tv && dist(u, t) < 2) { const c = Math.max(1, Math.round(t.s.atk * 0.6 * (60 / (60 + u.s.def)))); u.hp = Math.max(0, u.hp - c); ui.art(t, L('反擊！', 'Counter!')); ui.num(u, c, '#ffffff'); }
    // four of thunder: plain blows jump to one more
    if (!art && !chained && u.team.plainChain) { const o = foesOf(u).find((x) => x !== t && dist(x, t) < 3); if (o) { st.zap(t.dp.clone().add(new THREE.Vector3(0, 0.8, 0)), o.dp.clone().add(new THREE.Vector3(0, 0.8, 0)), new THREE.Color(ELEMENTS.bolt.color)); hit(u, o, mul * 0.5, el, { chained: true }); } }
    st.hurt(t.o, Number('0x' + ELEMENTS[el].color.slice(1))); if (!art) st.burst(t.dp, el, { n: 8 });
    ui.num(t, dmg + (crit ? '!' : ''), reacted ? '#ffd23c' : em > 1 ? '#ffe27a' : em < 1 ? '#9fb4d8' : '#ffffff', note);
    if (crit) sfx('crit');
    return dmg;
  }
  function heal(u, n, quiet) { n = Math.round(n * u.team.healMul); if (n <= 0 || u.hp <= 0) return; if (u.marks.curse) n = Math.round(n / 2); u.hp = Math.min(u.max, u.hp + n); ui.num(u, '+' + n, '#7cf29a'); if (!quiet) st.burst(u.dp, 'grass', { n: 8 }); }
  const weakest = (list) => list.slice().sort((a, b) => a.hp / a.max - b.hp / b.max || a.i - b.i)[0];
  // ---------------------------------------------------------------- an art
  function useArt(u, sk, t) {
    const fs = foesOf(u), fr = friendsOf(u);
    ui.art(u, sk.name); sfx(SFX[u.el]); st.hop(u.o, 0.45, 0.28);
    const around = (c, r) => fs.filter((o) => dist(o, c) <= r);
    const land = (targets, m, delay = 0.3) => { for (const x of targets) { st.shoot(u.dp, x.dp, u.el, delay); later.push({ at: time + delay, fn: () => { hit(u, x, m, u.el, { art: true }); if (sk.stun && x.hp > 0) x.marks.stun = { t: sk.stun }; } }); } };
    switch (sk.kind) {
      case 'single': land([t], sk.mul); if (sk.self) heal(u, u.max * sk.self / 100); break;
      case 'aoe': land(around(t, sk.r), sk.mul); st.burst(t.dp, u.el, { n: 14 }); break;
      case 'chain': { const n = sk.n + (u.team.chainPlus ? 1 : 0), chain = [t, ...fs.filter((o) => o !== t && dist(o, t) < 3.4).sort((a, b) => dist(a, t) - dist(b, t) || a.i - b.i).slice(0, n - 1)]; land(chain, sk.mul, 0.18);
        st.zap(t.dp.clone().add(new THREE.Vector3(0, 4, 0)), t.dp.clone().add(new THREE.Vector3(0, 0.7, 0)), new THREE.Color(ELEMENTS.bolt.color)); break; }
      case 'healAll': for (const f of fr) if (dist(f, u) < sk.r) heal(f, f.max * sk.pct / 100); if (sk.mul) land([t], sk.mul); break;
      case 'healOne': { const w = weakest(fr); if (w) heal(w, w.max * sk.pct / 100); if (sk.mul) land([t], sk.mul); break; }
      case 'shield': { u.shield += Math.round(u.max * sk.pct / 100); const w = weakest(fr.filter((f) => f !== u)); if (w) { w.shield += Math.round(w.max * sk.pct / 100); ui.tag(w, L('護盾', 'Shield')); } break; }
      case 'shieldAll': for (const f of fr) f.shield += Math.round(f.max * sk.pct / 100); ui.tag(u, L('全隊護盾', 'Team shield')); break;
      case 'taunt': u.shield += Math.round(u.max * sk.pct / 100); for (const o of fs) if (dist(o, u) < 3.8) { o.marks.taunt = { t: 3, by: u }; o.aim = u; } ui.tag(u, L('嘲諷', 'Taunt')); land([t], sk.mul); break;
      case 'buff': for (const f of sk.all ? fr : [u]) f.buf[sk.stat] = { v: sk.pct / 100, t: sk.dur }; break;
      case 'leap': { const back = fs.slice().sort((a, b) => (b.ranged - a.ranged) || Math.abs(b.pos.x) - Math.abs(a.pos.x) || a.i - b.i)[0] || t;
        u.pos.copy(back.pos).add(V(back.side ? -0.9 : 0.9, 0)); u.pos.x = Math.max(-BOUND.x, Math.min(BOUND.x, u.pos.x)); show(u); u.aim = back; st.burst(u.dp, 'dark', { n: 12 }); land([back], sk.mul, 0.1); break; }
    }
  }
  // does its tactics say now is the time for this art?
  function wants(u, sk, t) {
    const fr = friendsOf(u), fs = foesOf(u);
    if (sk.role === 'heal') return fr.some((f) => f.hp / f.max < (u.ai.skill === 'ally' ? 0.6 : 0.8)) || (sk.kind !== 'healAll' && sk.mul && u.ai.skill === 'asap' && fr.every((f) => f.hp / f.max > 0.95));
    if (sk.role === 'help') return sk.kind === 'shield' || sk.kind === 'shieldAll' ? fr.some((f) => f.hp / f.max < 0.85) || time > 3 : true;
    const bunched = fs.filter((o) => dist(o, t) < 2.2).length >= 2, strong = t.m.boss || t.B.ra === 'SSR' || t.B.ra === 'UR' || t.s.atk > u.s.atk * 1.2;
    if (u.ai.skill === 'cluster' && (sk.kind === 'aoe' || sk.kind === 'chain')) return bunched || fs.length === 1;
    if (u.ai.skill === 'save') return strong || fs.length <= 2;
    return true;
  }
  // ---------------------------------------------------------------- one step of the clock
  function step() {
    time += STEP;
    for (const e of later.filter((x) => x.at <= time)) { later.splice(later.indexOf(e), 1); e.fn(); }
    for (const u of all) {
      if (u.hp <= 0) continue;
      for (const [k, v] of Object.entries(u.marks)) { v.t -= STEP; if (v.t <= 0) delete u.marks[k]; }
      for (const [k, v] of Object.entries(u.buf)) { v.t -= STEP; if (v.t <= 0) delete u.buf[k]; }
      if (u.lunge > 0) u.lunge -= STEP;
      if (u.marks.burn) { u.burnT = (u.burnT || 0) + STEP; if (u.burnT >= 1) { u.burnT = 0; const n = Math.max(1, Math.round(u.max * 0.04)); u.hp = Math.max(0, u.hp - n); ui.num(u, n, '#ff9a5a'); if (u.hp <= 0) continue; } }
      u.regT = (u.regT || 0) + STEP;
      if (u.regT >= 2) { u.regT = 0; const r = (u.tr === 'regen' ? u.tv * 0.6 : 0) + u.team.regen; if (r && u.hp < u.max) heal(u, u.max * r, true); }
      if (u.marks.stun) continue;
      u.cd -= STEP; u.think -= STEP; for (const s of u.sk) s.t -= STEP;
      if (u.think <= 0 || !u.aim || u.aim.hp <= 0) { u.aim = pick(u); u.think = 0.5; }
      const t = u.aim; if (!t) continue;
      // where to be
      const spd = (1.4 + spdOf(u) / 45) * (u.marks.chill ? 0.6 : 1), range = u.ranged ? 4.6 : 1.3, low = u.hp / u.max < u.ai.retreat;
      let want = null;
      if (low) want = V(u.side ? BOUND.x - 0.5 : -BOUND.x + 0.5, u.pos.z);
      else if (u.ai.stance === 'guard') {
        const ward = weakest(friendsOf(u).filter((f) => f !== u));
        want = ward ? ward.pos.clone().lerp(t.pos, 0.35) : t.pos.clone(); if (dist(u, t) < range + 0.3) want = null;
      } else if (u.ai.stance === 'range' || u.ranged) { const dd = dist(u, t); if (dd > range * 0.95) want = t.pos.clone(); else if (dd < range * 0.55) want = u.pos.clone().add(u.pos.clone().sub(t.pos).setY(0).normalize().multiplyScalar(1.5)); }
      else if (dist(u, t) > range * 0.9) want = t.pos.clone();
      if (want) { const v = want.sub(u.pos).setY(0), Lv = v.length(); if (Lv > 0.05) u.pos.addScaledVector(v, Math.min(Lv, spd * STEP) / Lv); }
      for (const o of all) if (o !== u && o.hp > 0) { const dv = u.pos.clone().sub(o.pos).setY(0), dl = dv.length(); if (dl < 0.95 && dl > 1e-3) u.pos.addScaledVector(dv, (0.95 - dl) * 0.5 / dl); }
      u.pos.x = Math.max(-BOUND.x, Math.min(BOUND.x, u.pos.x)); u.pos.z = Math.max(-BOUND.z, Math.min(BOUND.z, u.pos.z)); show(u);
      // an art, if one is ready and its tactics say so
      if (u.cd <= 0) { const s = u.sk.find((s) => s.t <= 0 && (s.role !== 'attack' || dist(u, t) <= 5.5) && wants(u, s, t)); if (s) { s.t = s.cd; useArt(u, s, t); u.cd = 0.7; continue; } }
      // a plain blow
      if (dist(u, t) <= range + 0.25 && u.cd <= 0) {
        u.cd = Math.max(0.5, 1.6 - spdOf(u) / 160) * (u.marks.blind ? 1.6 : 1);
        if (u.ranged) { st.shoot(u.dp, t.dp, u.el, 0.22); later.push({ at: time + 0.22, fn: () => hit(u, t, 0.85, u.el) }); }
        else { u.lunge = 0.12; u.lungeAt = t; hit(u, t, 1, u.el); sfx('hit'); }
        if (u.tr === 'double' && R() < u.tv) later.push({ at: time + 0.25, fn: () => { if (u.hp > 0 && t.hp > 0) { ui.art(u, L('連擊！', 'Again!')); hit(u, t, 0.8, u.el); } } });
      }
    }
    // a phoenix feather from the bag: the first of yours to fall rises again with half its health (once a fight)
    if (opt.revive && !opt.revive.used) for (const u of A) if (u.hp <= 0 && !u.dying) {
      opt.revive.used = true; opt.revive.onUse(); u.hp = Math.round(u.max * 0.5); u.marks = {}; u.aim = null;
      ui.art(u, '🪶 ' + L('鳳凰復活！', 'Phoenix rise!')); st.burst(u.dp, 'light', { big: true }); sfx('heal');
      break;
    }
  }
  // ---------------------------------------------------------------- the clock: fixed steps, as many as the time (and the speed) asks for
  let last = performance.now(), acc = 0;
  const done = () => !alive(0).length || !alive(1).length || time > 120;
  while (!done()) {
    await nextFrame(); const now = performance.now(); acc += Math.min(0.1, (now - last) / 1000) * ui.speed(); last = now;
    for (let n = 0; acc >= STEP && n < 16 && !done(); n++) { acc -= STEP; step(); }
    for (const u of all) {
      if (u.hp <= 0) { if (u.o.alive && !u.dying) { u.dying = true; sfx('die'); st.faint(u.o); } continue; }
      const p = u.lunge > 0 && u.lungeAt ? u.dp.clone().lerp(u.lungeAt.dp, 0.35) : u.dp; u.o.g.position.x = p.x; u.o.g.position.z = p.z; u.o.home.copy(u.dp);
    }
    ui.bars(all, MARK_ICON);
  }
  for (const u of all) if (u.hp <= 0 && u.o.alive && !u.dying) { u.dying = true; st.faint(u.o); }
  await wait(500);
  const share = (s) => all.filter((u) => u.side === s).reduce((a, u) => a + u.hp / u.max, 0);
  const won0 = alive(1).length === 0 ? true : alive(0).length === 0 ? false : share(0) > share(1), won = opt.mirror ? !won0 : won0;
  for (const u of all) if (u.hp > 0 && (u.side === 0) === won0) st.hop(u.o, 0.8, 0.45);
  await wait(800);
  return won;
}
// the wild ones' tactics: by element; the strong (bosses, SSR, UR) pick their targets well, and many go for the weakest
function wildAI(m, B, R) { const ai = defaultAI(m.id); if (m.boss || B.ra === 'SSR' || B.ra === 'UR') ai.target = ai.stance === 'guard' ? 'protect' : 'advantage'; else if (R() < 0.5) ai.target = 'weakest'; return ai; }
