// The tamer's state and the rules that change it: coins, the monsters owned (each with its level, experience and
// stars), the team of six, the lands opened, the shop's stock, the book of monsters seen; buying, rolling dice,
// training, selling, the rewards of a fight. Saved in the browser.
import { MON, MONSTERS, RARITY, RARITIES, DICE, ZONES, ZONE_IDS, STAGES, byRarity, COMBOS, folk } from './data.js?v=31';

const KEY = 'prismdice-save-v1';
export const S = { earned: 0, visited: { meadow: 1 }, pos: null, coins: 500, mons: [], team: [], zone: 'meadow', stage: { meadow: 1 }, best: { meadow: 0 }, seen: {}, owned: {}, shop: [], shopAt: 0, wins: 0, rolls: 0, uid: 1, lang: null };
export function load() { try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && v.mons) Object.assign(S, v); return !!(v && v.mons); } catch (e) { return false; } }
export const hooks = { saved: null };   // (told after each save: the cloud copy follows)
export const SAVE_KEY = KEY;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode */ } if (hooks.saved) hooks.saved(); }
export const hasSave = () => { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } };
export function reset() { try { localStorage.removeItem(KEY); } catch (e) { /* */ } location.reload(); }

// ---------------------------------------------------------------- a monster's numbers
export const TEAM = 6;   // (monsters on a side)
// how many come at you in the wild: six, often seven, now and then eight
export const packSize = () => { const r = Math.random(); return TEAM + (r < 0.4 ? 1 : 0) + (r < 0.12 ? 1 : 0); };
export const xpNeed = (lv) => Math.round(18 * Math.pow(lv, 1.55));
export function stats(m) {
  const B = MON[m.id], k = (1 + 0.12 * (m.lv - 1)) * (1 + 0.12 * (m.star || 0));
  return { hp: Math.round(B.hp * k), atk: Math.round(B.atk * k), def: Math.round(B.def * k), spd: Math.round(B.spd * (1 + 0.02 * (m.lv - 1)) * (1 + 0.05 * (m.star || 0))) };
}
export const power = (m) => { const s = stats(m); return Math.round(s.hp / 10 + s.atk * 1.4 + s.def + s.spd * 0.8); };
export const teamPower = () => S.team.map(byUid).filter(Boolean).reduce((a, m) => a + power(m), 0);
export const byUid = (u) => S.mons.find((m) => m.uid === u);
// a field trait's total over the team, as a fraction (luck, money, study, treasure)
// (and a potion from the bag adds its share while it lasts: items.js)
export const teamBonus = (k) => S.team.map(byUid).filter(Boolean).reduce((a, m) => a + (MON[m.id].trait === k ? MON[m.id].tv : 0), 0) / 100 + buffV(k);
// a running potion's strength (0 when none): luck, money, study, atk, shield, six
export const buffV = (k) => { const b = S.buffs && S.buffs[k]; return b && b.until > Date.now() ? b.v : 0; };
export const trainCost = (m) => Math.round(8 * m.lv * m.lv * ({ N: 1, R: 1.4, SR: 2, SSR: 3, UR: 4.5 })[MON[m.id].ra]);
export const sellPrice = (m) => Math.round(RARITY[MON[m.id].ra].sell * (1 + m.lv * 0.06) * (1 + (m.star || 0) * 0.5));

// the highest level a monster can reach: its rarity's cap, and five more for every star
export const capOf = (m) => RARITY[MON[m.id].ra].cap + 5 * (m.star || 0);

// a new monster for the tamer: a second copy raises the first one's stars instead (to its rarity's limit), and a copy
// beyond that is turned into coins (a new one comes at no more than its rarity's highest level, however strong it was
// in the wild)
export function gain(id, lv = 1) {
  S.seen[id] = 1; S.owned[id] = 1;
  const ra = MON[id].ra, have = S.mons.find((m) => m.id === id); lv = Math.min(lv, RARITY[ra].cap);
  if (have) {
    if ((have.star || 0) < RARITY[ra].stars) { have.star = (have.star || 0) + 1; return { kind: 'star', mon: have }; }
    const c = RARITY[ra].spare; S.coins += c; return { kind: 'coins', coins: c, mon: have };
  }
  const m = { uid: S.uid++, id, lv, xp: 0, star: 0 }; S.mons.push(m);
  if (S.team.length < TEAM) S.team.push(m.uid);
  return { kind: 'new', mon: m };
}

// a monster that comes with its own level and stars (traded): as a new one, or raising the stars of the one already owned
export function gainExact(mon) {
  const r = gain(mon.id, Math.max(1, mon.lv | 0));
  if (r.kind === 'new') { r.mon.star = Math.min(RARITY[MON[mon.id].ra].stars, mon.star | 0); r.mon.lv = Math.max(1, Math.min(capOf(r.mon), mon.lv | 0)); }
  else if (r.mon) r.mon.lv = Math.max(r.mon.lv, Math.min(capOf(r.mon), mon.lv | 0));
  save(); return r;
}
// a monster given away (listed on the market): out of the box and the team
export function remove(m) { S.mons = S.mons.filter((x) => x !== m); S.team = S.team.filter((u) => u !== m.uid); if (!S.team.length && S.mons.length) S.team.push(S.mons[0].uid); save(); }
// ---------------------------------------------------------------- dice
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function rollRarity(odds) { let r = Math.random() * 100; for (let i = 0; i < 5; i++) { r -= odds[i]; if (r < 0) return RARITIES[i]; } return RARITIES[odds.findLastIndex((x) => x > 0)]; }
export function roll(die, free = false) {
  const D = DICE[die]; S.free = S.free || {};
  if (free) { if (!S.free[die]) return null; S.free[die]--; } else { if (S.coins < D.price) return null; S.coins -= D.price; }
  S.rolls++;
  let ra = rollRarity(D.odds), lucky = false;
  // luck: now and then a roll comes up one rarity higher
  if (ra !== 'UR' && Math.random() < teamBonus('luck') * 0.15) { ra = RARITIES[RARITIES.indexOf(ra) + 1]; lucky = true; }
  const mon = pick(byRarity(ra)), res = gain(mon.id);
  save(); return { ra, id: mon.id, lucky, face: 1 + RARITIES.indexOf(ra) + (ra === 'UR' ? 1 : 0), ...res };
}

// ---------------------------------------------------------------- the shop: a few plain monsters for sale, restocked
export function restock(force = false) {
  if (!force && S.shop.length && S.wins - S.shopAt < 5) return;
  const best = ZONE_IDS.indexOf(S.zone), pool = MONSTERS.filter((m) => m.ra === 'N' || (m.ra === 'R' && best >= 1) || (m.ra === 'SR' && best >= 3));
  S.shop = Array.from({ length: 6 }, (_, i) => { const m = pick(i < 4 ? pool.filter((x) => x.ra === 'N') : pool); return { id: m.id, price: Math.round(RARITY[m.ra].sell * 3.2 * (0.85 + Math.random() * 0.3)), sold: false }; });
  S.shopAt = S.wins;
}
export function buy(i) { const it = S.shop[i]; if (!it || it.sold || S.coins < it.price) return null; S.coins -= it.price; it.sold = true; const r = gain(it.id); save(); return r; }
export const restockCost = () => 50 + ZONE_IDS.indexOf(S.zone) * 120;

export function train(m) { const c = trainCost(m), cap = capOf(m); if (m.lv >= cap || S.coins < c) return false; S.coins -= c; m.lv++; m.xp = 0; save(); return true; }
export function sell(m) {
  if (S.mons.length <= 1) return false;
  S.coins += sellPrice(m); S.mons = S.mons.filter((x) => x !== m); S.team = S.team.filter((u) => u !== m.uid);
  if (!S.team.length && S.mons.length) S.team.push(S.mons[0].uid);
  save(); return true;
}
export function toggleTeam(m) {
  if (S.team.includes(m.uid)) { if (S.team.length > 1) S.team = S.team.filter((u) => u !== m.uid); }
  else if (S.team.length < TEAM) S.team.push(m.uid); else { S.team.shift(); S.team.push(m.uid); }
  save();
}

// ---------------------------------------------------------------- fights
// the foes of a land's stage: six or more monsters just like the tamer's (same numbers, same arts, same traits), their levels
// set by the land; a pack keeps to one or two of the land's elements, so it has team bonuses of its own (the tenth
// stage: its master, one rank rarer, in the middle); only the land's own folk, with the land's stars
export function foes(zone, stage) {
  const Z = ZONES[zone], lv = Math.round(Z.lv[0] + (Z.lv[1] - Z.lv[0]) * ((stage - 1) / (STAGES - 1))), out = [], kin = folk(zone);
  const main = pick(Z.els), second = pick(Z.els), pool = (ra, el) => kin.filter((m) => m.ra === ra && m.el === el);
  const n = zone === 'meadow' ? (stage === 1 ? 1 : stage <= 3 ? 2 : stage <= 4 ? 3 : stage <= 5 ? 4 : stage <= 7 ? 5 : 6) : Z.pack || packSize();   // (the first fights gentler)
  for (let i = 0; i < n; i++) {
    const boss = stage === STAGES && i === 2;
    let ra; if (boss) ra = Z.boss; else { let r = Math.random() * 100; ra = 'N'; for (let k = 0; k < 5; k++) { r -= Z.ra[k]; if (r < 0) { ra = RARITIES[k]; break; } } }
    const el = Math.random() < 0.5 ? main : Math.random() < 0.6 ? second : pick(Z.els), p = pool(ra, el).length ? pool(ra, el) : kin.filter((m) => m.ra === ra && Z.els.includes(m.el)), m = pick(p.length ? p : byRarity(ra));
    out.push({ uid: -1 - i, id: m.id, lv: Math.max(1, lv + (boss ? 2 : Math.floor(Math.random() * 3) - 1)), star: Math.min(RARITY[m.ra].stars, Z.star || 0), boss });
  }
  return out;
}
// now and then a pack that fights as one: four of one element (its team bonus at the top), or two pairs of elements
// that set off a reaction together (a combo) - the land's levels and rarities, but chosen to fit
export function bondFoes(zone, stage) {
  const Z = ZONES[zone], lv = Math.round(Z.lv[0] + (Z.lv[1] - Z.lv[0]) * ((stage - 1) / (STAGES - 1))), kin = folk(zone);
  let els, kind;
  if (Math.random() < 0.5) { const e = pick(Z.els); els = [e, e, e, e, pick(Z.els)]; kind = e; }
  else { const cs = Object.entries(COMBOS).filter(([, c]) => (Z.folk ? c.els.every : c.els.some).call(c.els, (e) => Z.els.includes(e))), [k, c] = pick(cs.length ? cs : Object.entries(COMBOS)); els = [c.els[0], c.els[0], c.els[1], c.els[1], pick(c.els)]; kind = k; }
  // (a bigger pack: more of the same kinds)
  for (let n = Z.pack || packSize(); els.length < n;) els.push(els[els.length % 4]);
  const out = els.map((el, i) => {
    let r = Math.random() * 100, ra = 'N'; for (let k = 0; k < 5; k++) { r -= Z.ra[k]; if (r < 0) { ra = RARITIES[k]; break; } }
    const p = kin.filter((m) => m.ra === ra && m.el === el), m = pick(p.length ? p : kin.filter((x) => x.el === el).length ? kin.filter((x) => x.el === el) : MONSTERS.filter((x) => x.el === el));
    return { uid: -1 - i, id: m.id, lv: Math.max(1, lv + Math.floor(Math.random() * 3) - 1), star: Math.min(RARITY[m.ra].stars, Z.star || 0) };
  });
  out.kind = kind; return out;
}
// what a win brings: coins, experience to the team (levels gained), the next stage or land opened
export function reward(zone, stage, won, team) {
  const Z = ZONES[zone], out = { coins: 0, ups: [], opened: null };
  for (const f of team.foesSeen || []) S.seen[f] = 1;
  if (!won) { save(); return out; }
  out.coins = Math.round(Z.pay * (1 + (stage - 1) * 0.12) * (stage === STAGES ? 3 : 1) * (0.9 + Math.random() * 0.2) * (1 + teamBonus('money'))); out.money = teamBonus('money');
  S.coins += out.coins; S.wins++; S.earned = (S.earned || 0) + out.coins;
  const xp = Math.round(12 * Math.pow(Z.lv[1], 1.25) * (stage === STAGES ? 2 : 1) * (1 + teamBonus('study')));
  for (const u of S.team) { const m = byUid(u); if (!m) continue; const cap = capOf(m); m.xp += xp; let up = 0; while (m.lv < cap && m.xp >= xpNeed(m.lv)) { m.xp -= xpNeed(m.lv); m.lv++; up++; } if (m.lv >= cap) m.xp = 0; if (up) out.ups.push([m, up]); }
  const cur = S.stage[zone] || 1;
  if (stage >= cur) { S.stage[zone] = Math.min(STAGES, stage + 1); S.best[zone] = Math.max(S.best[zone] || 0, stage); }
  if (stage === STAGES) { const nx = ZONE_IDS[ZONE_IDS.indexOf(zone) + 1]; if (nx && !S.stage[nx]) { S.stage[nx] = 1; S.best[nx] = 0; out.opened = nx; } }
  save(); return out;
}
export const zoneOpen = (z) => !!S.stage[z];
