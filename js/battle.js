// A fight in real time on the land's island: all six on the field at once, each moving and striking by its tactics
// (whom to go for, where to stand, when to use its art, when to fall back). Shooters (water, bolt, ice, light) strike
// from afar, the rest close in. Each art leaves a mark on what it hits - wet, burning, chilled, a holy mark, a curse -
// and the next element to land on that mark sets off a reaction (wet + bolt shocks and stuns, wet + ice freezes, wet +
// fire boils, chilled + earth shatters, burning + grass spreads the fire, holy mark + dark eclipses, curse + light
// purifies): a team that sets up its combos beats a stronger one that doesn't. Earth taunts and shields, grass and
// light heal. The rarest (SSR, UR) also have a great art that strikes all round its target.
import * as THREE from 'three';
import { MON, ELEMENTS, vsElem } from './data.js';
import { stats } from './game.js';
import { aiOf, defaultAI, RANGED } from './ai.js';
import { L } from './i18n.js';
import { sfx } from './audio.js';

export const ARTS = {
  fire: [['烈焰衝', 'Flame Rush'], 1.6], water: [['潮湧', 'Tidal Surge'], 1.3], grass: [['花語', 'Bloom'], 1.0], bolt: [['連鎖雷', 'Chain Bolt'], 1.2],
  ice: [['冰封', 'Frostbind'], 1.3], earth: [['岩盾', 'Rock Guard'], 1.0], light: [['聖光', 'Holy Light'], 1.2], dark: [['噬影', 'Shadow Bite'], 1.5],
};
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
const BOUND = { x: 8, z: 4.6 };
const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function fight(st, team, foes, ui) {
  // ---------------------------------------------------------------- the two sides
  const mk = (m, side, i) => {
    const s = stats(m), B = MON[m.id], ai = side === 0 ? aiOf(m) : smartAI(m, B);
    // foes are a little tougher than they look: a game of tactics, not of numbers
    // (a fight lasts long enough for tactics to tell: everyone has more health on the field than the numbers show)
    const k = side === 1 ? 1.15 : 1, hp = Math.round(s.hp * k * 2.5);
    return { m, B, side, i, ai, s: { hp, atk: Math.round(s.atk * k), def: s.def, spd: s.spd }, hp, max: hp, el: B.el,
      ranged: RANGED.has(B.el) || ai.stance === 'range', cd: Math.random() * 0.8, art: 3 + Math.random() * 3, ult: 9 + Math.random() * 4, shield: 0, marks: {}, tr: B.trait, tv: B.tv / 100, revived: false,
      pos: null, aim: null, think: 0, hitBy: null, o: null };
  };
  const A = team.map((m, i) => mk(m, 0, i)), F = foes.map((m, i) => mk(m, 1, i)), all = [...A, ...F];
  for (const side of [A, F]) for (const u of side) {
    for (const [k, sk] of [['rally', 'atk'], ['bulwark', 'def'], ['haste', 'spd']]) { const t = side.filter((x) => x.tr === k).reduce((a, x) => a + x.tv, 0); u.s[sk] = Math.round(u.s[sk] * (1 + t)); }
    if (u.tr === 'first') u.s.spd = Math.round(u.s.spd * (1 + u.tv));
    if (u.tr === 'guard') u.shield = Math.round(u.max * u.tv);
  }
  st.clearMons();
  // the start: each side in its own half, shooters further back
  const place = (u, n) => { const x = (u.side ? 1 : -1) * (u.ranged ? 6.2 : 4.2), z = (u.i - (n - 1) / 2) * 2.4; u.pos = V(x, z); u.o = st.addMon(u.m.id, x, z, { side: u.side, big: u.m.boss ? 1.25 : 1 }); };
  A.forEach((u) => place(u, A.length)); F.forEach((u) => place(u, F.length));
  const asp = innerWidth / innerHeight, d = asp < 1.45 ? 11.5 * Math.min(2.4, 1.45 / asp) : 11.5;
  st.orbit = false; st.look(new THREE.Vector3(0, 6 * d / 11.5, d), new THREE.Vector3(0, 0.6, 0.4), 1.0);
  ui.bars(all, MARK_ICON); await wait(700);

  const alive = (side) => all.filter((u) => u.side === side && u.hp > 0), foesOf = (u) => alive(1 - u.side), friendsOf = (u) => alive(u.side);
  const dist = (a, b) => a.pos.distanceTo(b.pos);
  let time = 0; const later = [];   // (things that land a moment after they are thrown)
  // ---------------------------------------------------------------- whom to go for
  function pick(u) {
    const fs = foesOf(u); if (!fs.length) return null;
    if (u.marks.taunt && u.marks.taunt.by.hp > 0) return u.marks.taunt.by;
    const by = { nearest: (x) => dist(u, x), weakest: (x) => x.hp / x.max, strongest: (x) => -x.s.atk, advantage: (x) => -vsElem(u.el, x.el) * 10 + dist(u, x) * 0.1,
      ranged: (x) => (x.ranged ? 0 : 10) + dist(u, x) * 0.1, protect: (x) => (friendsOf(u).some((f) => f.hitBy === x) ? 0 : 10) + dist(u, x) * 0.1 }[u.ai.target] || ((x) => dist(u, x));
    return fs.slice().sort((a, b) => by(a) - by(b))[0];
  }
  // ---------------------------------------------------------------- one blow: damage, marks, reactions, traits
  function hit(u, t, mul, el, { art = false } = {}) {
    if (t.hp <= 0) return 0;
    if (!art && Math.random() < 0.04 + (t.tr === 'dodge' ? t.tv : 0)) { ui.num(t, L('閃避', 'Miss'), '#c8d8ff'); return 0; }
    const em = vsElem(el, t.el); let m = mul * em, note = em > 1 ? L('效果絕佳', 'Super effective') : em < 1 ? L('效果不佳', 'Not very effective') : '', reacted = false;
    // a reaction: this element on that mark
    for (const [mk2, e2, nm, x, extra] of REACT) if (t.marks[mk2] && e2 === el) {
      m *= x; delete t.marks[mk2]; reacted = true; note = '⚡ ' + L(nm[0], nm[1]) + '！';
      if (extra === 'stun' || extra === 'freeze') t.marks.stun = { t: extra === 'freeze' ? 2 : 1.4 };
      if (extra === 'spread') for (const o of foesOf(u)) if (o !== t && dist(o, t) < 2.5) o.marks.burn = { t: 4 };
      if (extra === 'blind') t.marks.blind = { t: 3 };
      ui.art(t, L(nm[0], nm[1]) + '！'); st.burst(t.pos, el, { big: true }); break;
    }
    const crit = Math.random() < 0.08 + (u.tr === 'crit' ? u.tv : 0);
    let dmg = Math.max(1, Math.round(u.s.atk * m * (crit ? 1.5 : 1) * (60 / (60 + t.s.def * (u.tr === 'pierce' ? 1 - u.tv : 1))) * (0.9 + Math.random() * 0.2)));
    if (t.shield) { const a = Math.min(t.shield, dmg); t.shield -= a; dmg -= a; }
    t.hp = Math.max(0, t.hp - dmg); t.hitBy = u;
    if (t.hp <= 0 && t.tr === 'revive' && !t.revived && Math.random() < t.tv) { t.hp = 1; t.revived = true; ui.art(t, L('不屈！', 'Hold on!')); }
    if (art && !reacted && MARK[el]) t.marks[MARK[el]] = { t: el === 'fire' ? 4 : 6 };
    if (t.tr === 'thorns' && u.hp > 0) { const r = Math.max(1, Math.round(dmg * t.tv)); u.hp = Math.max(1, u.hp - r); ui.num(u, r, '#c8ff9a'); }
    if (u.tr === 'drain' && u.hp > 0) heal(u, dmg * u.tv, true);
    if (!art && t.hp > 0 && t.tr === 'counter' && Math.random() < t.tv && dist(u, t) < 2) { const c = Math.max(1, Math.round(t.s.atk * 0.6 * (60 / (60 + u.s.def)))); u.hp = Math.max(0, u.hp - c); ui.art(t, L('反擊！', 'Counter!')); ui.num(u, c, '#ffffff'); }
    st.hurt(t.o, Number('0x' + ELEMENTS[el].color.slice(1))); if (!art) st.burst(t.pos, el, { n: 8 });
    ui.num(t, dmg + (crit ? '!' : ''), reacted ? '#ffd23c' : em > 1 ? '#ffe27a' : em < 1 ? '#9fb4d8' : '#ffffff', note);
    if (crit) sfx('crit');
    return dmg;
  }
  function heal(u, n, quiet) { n = Math.round(n); if (n <= 0 || u.hp <= 0) return; if (u.marks.curse) n = Math.round(n / 2); u.hp = Math.min(u.max, u.hp + n); ui.num(u, '+' + n, '#7cf29a'); if (!quiet) st.burst(u.pos, 'grass', { n: 8 }); }
  // ---------------------------------------------------------------- its art: what each element does
  function useArt(u, t, ult) {
    const [nm, mul] = ARTS[u.el], fs = foesOf(u), fr = friendsOf(u);
    ui.art(u, (ult ? '★ ' : '') + L(nm[0], nm[1])); sfx(SFX[u.el]); st.hop(u.o, 0.45, 0.28);
    const around = (c, r) => fs.filter((o) => dist(o, c) <= r);
    const land = (targets, m, delay = 0.3) => { for (const x of targets) { st.shoot(u.pos, x.pos, u.el, delay); later.push({ at: time + delay, fn: () => hit(u, x, m, u.el, { art: true }) }); } };
    if (ult) { land(around(t, 3.2), mul * 2); st.burst(t.pos, u.el, { big: true }); return; }
    switch (u.el) {
      case 'fire': land(around(t, 1.6), mul); break;
      case 'water': land([t], mul); heal(u, u.max * 0.1); break;
      case 'grass': { for (const f of fr) if (dist(f, u) < 4.5) heal(f, f.max * 0.13); land([t], mul); break; }
      case 'bolt': { const chain = [t, ...fs.filter((o) => o !== t && dist(o, t) < 3.2).slice(0, 2)]; land(chain, mul, 0.18); st.zap(t.pos.clone().add(new THREE.Vector3(0, 4, 0)), t.pos.clone().add(new THREE.Vector3(0, 0.7, 0)), new THREE.Color(ELEMENTS.bolt.color)); break; }
      case 'ice': land(around(t, 1.4), mul); break;
      case 'earth': { u.shield += Math.round(u.max * 0.2); const w = fr.filter((f) => f !== u).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (w) { w.shield += Math.round(w.max * 0.15); ui.tag(w, L('護盾', 'Shield')); }
        for (const o of fs) if (dist(o, u) < 3.5) o.marks.taunt = { t: 3, by: u };
        ui.tag(u, L('嘲諷', 'Taunt')); land([t], mul); break; }
      case 'light': { const w = fr.slice().sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (w) heal(w, w.max * 0.2); land([t], mul); break; }
      case 'dark': { land([t], mul); later.push({ at: time + 0.35, fn: () => heal(u, u.max * 0.08) }); break; }
    }
  }
  // ---------------------------------------------------------------- the clock
  let over = false, last = performance.now();
  while (!over) {
    await nextFrame(); const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000) * ui.speed(); last = now; time += dt;
    for (const e of later.filter((x) => x.at <= time)) { later.splice(later.indexOf(e), 1); e.fn(); }
    for (const u of all) {
      if (u.hp <= 0) { if (u.o.alive && !u.dying) { u.dying = true; sfx('die'); st.faint(u.o); } continue; }
      // marks wear off; burning hurts; regrowth heals
      for (const [k, v] of Object.entries(u.marks)) { v.t -= dt; if (v.t <= 0) delete u.marks[k]; }
      if (u.marks.burn) { u.burnT = (u.burnT || 0) + dt; if (u.burnT >= 1) { u.burnT = 0; const n = Math.max(1, Math.round(u.max * 0.04)); u.hp = Math.max(0, u.hp - n); ui.num(u, n, '#ff9a5a'); } }
      if (u.tr === 'regen') { u.regT = (u.regT || 0) + dt; if (u.regT >= 2) { u.regT = 0; if (u.hp < u.max) heal(u, u.max * u.tv * 0.6, true); } }
      if (u.marks.stun) continue;
      u.cd -= dt; u.art -= dt; u.ult -= dt; u.think -= dt;
      if (u.think <= 0 || !u.aim || u.aim.hp <= 0) { u.aim = pick(u); u.think = 0.5; }
      const t = u.aim; if (!t) continue;
      // where to be
      const spd = (1.4 + u.s.spd / 45) * (u.marks.chill ? 0.6 : 1), range = u.ranged ? 4.6 : 1.3, low = u.hp / u.max < u.ai.retreat;
      let want = null;
      if (low) want = V(u.side ? BOUND.x - 0.5 : -BOUND.x + 0.5, u.pos.z);   // (falling back to the rear)
      else if (u.ai.stance === 'guard') {
        const ward = friendsOf(u).filter((f) => f !== u).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
        want = ward ? ward.pos.clone().lerp(t.pos, 0.35) : t.pos.clone(); if (dist(u, t) < range + 0.3) want = null;
      } else if (u.ai.stance === 'range' || u.ranged) { const dd = dist(u, t); if (dd > range * 0.95) want = t.pos.clone(); else if (dd < range * 0.55) want = u.pos.clone().add(u.pos.clone().sub(t.pos).setY(0).normalize().multiplyScalar(1.5)); }
      else if (dist(u, t) > range * 0.9) want = t.pos.clone();
      if (want) { const v = want.sub(u.pos).setY(0), Lv = v.length(); if (Lv > 0.05) u.pos.addScaledVector(v, Math.min(Lv, spd * dt) / Lv); }
      // not on top of one another, and on the island
      for (const o of all) if (o !== u && o.hp > 0) { const dv = u.pos.clone().sub(o.pos).setY(0), dl = dv.length(); if (dl < 0.95 && dl > 1e-3) u.pos.addScaledVector(dv, (0.95 - dl) * 0.5 / dl); }
      u.pos.x = Math.max(-BOUND.x, Math.min(BOUND.x, u.pos.x)); u.pos.z = Math.max(-BOUND.z, Math.min(BOUND.z, u.pos.z));
      u.o.g.position.x = u.pos.x; u.o.g.position.z = u.pos.z; u.o.home.copy(u.pos);
      const inReach = dist(u, t) <= range + 0.25;
      // the art, by its tactics
      const hurtFriend = friendsOf(u).some((f) => f.hp / f.max < 0.45), bunched = foesOf(u).filter((o) => dist(o, t) < 2).length >= 2, strong = t.m.boss || t.B.ra === 'SSR' || t.B.ra === 'UR' || t.s.atk > u.s.atk * 1.2;
      const ok = { asap: true, cluster: bunched || foesOf(u).length === 1, ally: hurtFriend || (u.el !== 'grass' && u.el !== 'light'), save: strong || foesOf(u).length === 1 }[u.ai.skill];
      if ((u.B.ra === 'SSR' || u.B.ra === 'UR') && u.ult <= 0 && dist(u, t) <= 5.5) { u.ult = 14; useArt(u, t, true); u.cd = 0.8; continue; }
      if (u.art <= 0 && ok && dist(u, t) <= 5.5) { u.art = u.B.ra === 'N' ? 8 : u.B.ra === 'R' ? 7 : 6; useArt(u, t, false); u.cd = 0.7; continue; }
      // a plain blow
      if (inReach && u.cd <= 0) {
        u.cd = Math.max(0.55, 1.6 - u.s.spd / 160) * (u.marks.blind ? 1.6 : 1);
        if (u.ranged) { st.shoot(u.pos, t.pos, u.el, 0.22); later.push({ at: time + 0.22, fn: () => hit(u, t, 0.85, u.el) }); }
        else { u.o.g.position.lerp(t.pos, 0.35); later.push({ at: time + 0.12, fn: () => { u.o.g.position.x = u.pos.x; u.o.g.position.z = u.pos.z; } }); hit(u, t, 1, u.el); sfx('hit'); }
        if (u.tr === 'double' && Math.random() < u.tv) later.push({ at: time + 0.25, fn: () => { if (u.hp > 0 && t.hp > 0) { ui.art(u, L('連擊！', 'Again!')); hit(u, t, 0.8, u.el); } } });
      }
    }
    ui.bars(all, MARK_ICON);
    if (!alive(0).length || !alive(1).length) over = true;
    if (time > 120) over = true;   // (two minutes: the side with more of its health left wins)
  }
  await wait(500);
  const share = (s) => all.filter((u) => u.side === s).reduce((a, u) => a + u.hp / u.max, 0);
  const won = alive(1).length === 0 ? true : alive(0).length === 0 ? false : share(0) > share(1);
  for (const u of (won ? A : F)) if (u.hp > 0) st.hop(u.o, 0.8, 0.45);
  await wait(800);
  return won;
}
// the wild ones' tactics: by element; the strong (bosses, SSR, UR) pick their targets well, and many go for the weakest
function smartAI(m, B) { const ai = defaultAI(m.id); if (m.boss || B.ra === 'SSR' || B.ra === 'UR') { ai.target = ai.stance === 'guard' ? 'protect' : 'advantage'; ai.skill = 'asap'; } else if (Math.random() < 0.5) ai.target = 'weakest'; return ai; }
