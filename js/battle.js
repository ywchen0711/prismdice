// A fight: three against three on the land's island, by turns in order of speed. Each strikes the foe it fares best
// against; every few turns it uses its element's art instead (fire burns, water heals itself, grass heals the team,
// bolt strikes two, ice slows, earth raises a shield, light heals the weakest friend, dark drinks what it takes); the
// rarest (SSR, UR) strike every foe with theirs. Elements that beat another hit half again as hard.
import * as THREE from 'three';
import { MON, ELEMENTS, vsElem } from './data.js';
import { stats } from './game.js';
import { L } from './i18n.js';
import { sfx } from './audio.js';

export const ARTS = {
  fire: [['烈焰衝', 'Flame Rush'], 1.7], water: [['潮湧', 'Tidal Surge'], 1.5], grass: [['花語', 'Bloom'], 1.3], bolt: [['連鎖雷', 'Chain Bolt'], 1.25],
  ice: [['冰封', 'Frostbind'], 1.5], earth: [['岩盾', 'Rock Guard'], 1.4], light: [['聖光', 'Holy Light'], 1.5], dark: [['噬影', 'Shadow Bite'], 1.6],
};
const SFX = { fire: 'fire', water: 'magic', grass: 'heal', bolt: 'bolt', ice: 'ice', earth: 'hit', light: 'heal', dark: 'magic' };

export async function fight(st, team, foes, ui) {
  const mk = (m, side, i) => { const s = stats(m), B = MON[m.id]; return { m, B, side, s: { ...s }, hp: s.hp, max: s.hp, el: B.el, gauge: Math.floor(Math.random() * 2), shield: 0, burn: 0, slow: 0, o: null, i, tr: B.trait, tv: B.tv / 100, revived: false }; };
  const A = team.map((m, i) => mk(m, 0, i)), F = foes.map((m, i) => mk(m, 1, i)), all = [...A, ...F];
  // traits that set a fight up: a side's rally, protector and tailwind lift all of it; quick start, a shield to begin with
  for (const side of [A, F]) for (const u of side) {
    for (const [k, st] of [['rally', 'atk'], ['bulwark', 'def'], ['haste', 'spd']]) { const t = side.filter((x) => x.tr === k).reduce((a, x) => a + x.tv, 0); u.s[st] = Math.round(u.s[st] * (1 + t)); }
    if (u.tr === 'first') u.s.spd = Math.round(u.s.spd * (1 + u.tv)); if (u.tr === 'guard') u.shield = Math.round(u.max * u.tv);
  }
  st.clearMons();
  const zs = [-1.6, 0, 1.6];
  A.forEach((u) => (u.o = st.addMon(u.m.id, -3.4 - (u.i === 1 ? 0.6 : 0), zs[u.i], { side: 0 })));
  F.forEach((u) => (u.o = st.addMon(u.m.id, 3.4 + (u.i === 1 ? 0.6 : 0), zs[u.i], { side: 1, big: u.m.boss ? 1.25 : 1 })));
  // (far enough back that both sides fit: on a tall screen, an iPad held upright or a phone, much further)
  const asp = innerWidth / innerHeight, d = asp < 1.45 ? 10.5 * Math.min(2.4, 1.45 / asp) : 10.5;
  st.orbit = false; st.look(new THREE.Vector3(0, 4.6 * d / 10.5, d), new THREE.Vector3(0, 0.9, 0), 1.0);
  ui.bars(all); await wait(900 / ui.speed());
  const every = (u) => ({ N: 4, R: 4, SR: 3, SSR: 3, UR: 2 })[u.B.ra];
  for (let round = 1; round <= 30; round++) {
    const order = all.filter((u) => u.hp > 0).sort((a, b) => b.s.spd * (b.slow ? 0.65 : 1) * (0.9 + Math.random() * 0.2) - a.s.spd * (a.slow ? 0.65 : 1) * (0.9 + Math.random() * 0.2));
    for (const u of order) {
      if (u.hp <= 0) continue;
      const foesOf = (x) => (x.side ? A : F).filter((v) => v.hp > 0), friendsOf = (x) => (x.side ? F : A).filter((v) => v.hp > 0);
      if (!foesOf(u).length) break;
      if (u.burn) { u.burn--; const d = Math.max(1, Math.round(u.max * 0.06)); u.hp -= d; ui.num(u, d, '#ff9a5a'); st.hurt(u.o, 0xff8a40); if (u.hp <= 0) { await st.faint(u.o); ui.bars(all); continue; } }
      if (u.slow) u.slow--;
      if (u.tr === 'regen' && u.hp < u.max) { const n = Math.round(u.max * u.tv); u.hp = Math.min(u.max, u.hp + n); ui.num(u, '+' + n, '#7cf29a'); }
      u.gauge++; const art = u.gauge >= every(u); if (art) u.gauge = 0;
      // the foe it does best against, the weakest of those
      const ts = foesOf(u).sort((a, b) => vsElem(u.el, b.el) - vsElem(u.el, a.el) || a.hp / a.max - b.hp / b.max);
      const tgt = ts[0];
      if (!art) { await strike(st, u, [tgt], 1, ui, false); if (u.tr === 'double' && u.hp > 0 && tgt.hp > 0 && Math.random() < u.tv) { ui.art(u, L('連擊！', 'Again!')); await strike(st, u, [tgt], 0.8, ui, false); } }
      else {
        const [nm, mul] = ARTS[u.el], grand = u.B.ra === 'SSR' || u.B.ra === 'UR';
        ui.art(u, (grand ? '★ ' : '') + L(nm[0], nm[1]));
        const targets = grand ? foesOf(u) : u.el === 'bolt' ? ts.slice(0, 2) : [tgt];
        const dealt = await strike(st, u, targets, mul * (grand ? 1.15 : 1), ui, true);
        if (u.el === 'fire') targets.forEach((t) => t.hp > 0 && (t.burn = 2));
        if (u.el === 'ice') targets.forEach((t) => t.hp > 0 && (t.slow = 2));
        if (u.el === 'water') heal(st, ui, u, u.max * 0.14);
        if (u.el === 'grass') friendsOf(u).forEach((f) => heal(st, ui, f, f.max * 0.09));
        if (u.el === 'light') { const w = friendsOf(u).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (w) heal(st, ui, w, w.max * 0.18); }
        if (u.el === 'earth') { u.shield += Math.round(u.max * 0.18); ui.tag(u, L('護盾', 'Shield')); }
        if (u.el === 'dark') heal(st, ui, u, dealt * 0.5);
      }
      ui.bars(all);
      if (!foesOf(u).length) break;
      await wait(140 / ui.speed());
    }
    if (!A.some((u) => u.hp > 0) || !F.some((u) => u.hp > 0)) break;
  }
  const won = A.some((u) => u.hp > 0) && !F.some((u) => u.hp > 0);
  for (const u of (won ? A : F)) if (u.hp > 0) st.hop(u.o, 0.8, 0.45);
  await wait(700 / ui.speed());
  return won;
}
function heal(st, ui, u, n) { n = Math.round(n); if (n <= 0 || u.hp <= 0) return; u.hp = Math.min(u.max, u.hp + n); ui.num(u, '+' + n, '#7cf29a'); st.burst(u.o.home, 'grass', { n: 8 }); }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// a blow (or an art) from one to its targets: a lunge for a plain strike, a shot for an art; the numbers fly up
async function strike(st, u, targets, mul, ui, art) {
  const sp = ui.speed(); let dealt = 0;
  const back = art ? null : await st.lunge(u.o, targets[0].o, { dur: 0.34 / sp });
  if (art) { st.hop(u.o, 0.5, 0.3 / sp); await Promise.all(targets.map((t) => st.shoot(u.o.home, t.o.home, u.el, 0.32 / sp))); }
  sfx(art ? SFX[u.el] : 'hit');
  for (const t of targets) {
    if (t.hp <= 0) continue;
    const em = vsElem(u.el, t.el), crit = Math.random() < 0.08 + (u.tr === 'crit' ? u.tv : 0), miss = !art && Math.random() < 0.04 + (t.tr === 'dodge' ? t.tv : 0);
    if (miss) { ui.num(t, L('閃避', 'Miss'), '#c8d8ff'); continue; }
    let d = Math.max(1, Math.round(u.s.atk * mul * em * (crit ? 1.5 : 1) * (60 / (60 + t.s.def * (u.tr === 'pierce' ? 1 - u.tv : 1))) * (0.9 + Math.random() * 0.2)));
    if (t.shield) { const a = Math.min(t.shield, d); t.shield -= a; d -= a; }
    t.hp = Math.max(0, t.hp - d); dealt += d;
    if (t.hp <= 0 && t.tr === 'revive' && !t.revived && Math.random() < t.tv) { t.hp = 1; t.revived = true; ui.art(t, L('不屈！', 'Hold on!')); }
    if (t.tr === 'thorns' && u.hp > 0) { const r = Math.max(1, Math.round(d * t.tv)); u.hp = Math.max(1, u.hp - r); ui.num(u, r, '#c8ff9a'); }
    if (u.tr === 'drain' && u.hp > 0) { const n = Math.round(d * u.tv); if (n) { u.hp = Math.min(u.max, u.hp + n); ui.num(u, '+' + n, '#7cf29a'); } }
    if (!art && t.hp > 0 && t.tr === 'counter' && Math.random() < t.tv) { const c = Math.max(1, Math.round(t.s.atk * 0.6 * (60 / (60 + u.s.def)))); u.hp = Math.max(0, u.hp - c); ui.art(t, L('反擊！', 'Counter!')); ui.num(u, c, '#ffffff'); st.hurt(u.o); }
    st.hurt(t.o, ELEMENTS[u.el].color.replace('#', '0x') | 0); st.burst(t.o.home, u.el, { big: art });
    ui.num(t, d + (crit ? '!' : ''), em > 1 ? '#ffe27a' : em < 1 ? '#9fb4d8' : '#ffffff', em > 1 ? L('效果絕佳', 'Super effective') : em < 1 ? L('效果不佳', 'Not very effective') : '');
    if (crit) sfx('crit');
  }
  if (back) await back();
  for (const t of targets) if (t.hp <= 0 && t.o.alive) { sfx('die'); await st.faint(t.o); }
  if (u.hp <= 0 && u.o.alive) { sfx('die'); await st.faint(u.o); }   // (felled by a counter or thorns)
  return dealt;
}
