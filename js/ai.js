// Tactics: how each monster fights when the battle runs by itself - whom it goes for, where it stands, when it uses
// its art, when it falls back. Set beforehand for each of the tamer's monsters (presets or one by one); wild ones get
// their own by element (and the strong ones choose well).
import { bilingual } from './i18n.js';
import { MON } from './data.js?v=26';

export const OPTS = bilingual({
  target: { name: ['目標', 'Target'], opts: { nearest: ['最近的', 'Nearest'], weakest: ['血最少的', 'Weakest'], advantage: ['我剋制的', 'One I beat'], strongest: ['最強的', 'Strongest'], ranged: ['後排先打', 'Back row first'], protect: ['打我隊友的', 'Whoever hits my friends'] } },
  stance: { name: ['站位', 'Position'], opts: { charge: ['前衛：衝上去', 'Vanguard: charge in'], range: ['後衛：保持距離', 'Rearguard: keep away'], guard: ['護衛：守著隊友', 'Guard: stay by a friend'] } },
  skill: { name: ['技能時機', 'Use art'], opts: { asap: ['好了就用', 'As soon as ready'], cluster: ['敵人聚在一起時', 'When foes bunch up'], ally: ['隊友危急時', 'When a friend is hurt'], save: ['留給強敵', 'Save for a strong foe'] } },
  retreat: { name: ['撤退', 'Fall back'], opts: { 0: ['不撤退', 'Never'], 0.3: ['生命 30% 以下', 'Below 30% HP'], 0.5: ['生命 50% 以下', 'Below 50% HP'] } },
}, ['name']);
// (each option is [zh, en]: shown with L() where it is drawn)
export const PRESETS = bilingual({
  vanguard: { name: ['衝鋒手', 'Vanguard'], ai: { target: 'nearest', stance: 'charge', skill: 'asap', retreat: 0 } },
  shooter: { name: ['射手', 'Shooter'], ai: { target: 'advantage', stance: 'range', skill: 'cluster', retreat: 0.3 } },
  tank: { name: ['坦克', 'Tank'], ai: { target: 'protect', stance: 'guard', skill: 'asap', retreat: 0 } },
  healer: { name: ['補師', 'Healer'], ai: { target: 'weakest', stance: 'range', skill: 'ally', retreat: 0.5 } },
  assassin: { name: ['刺客', 'Assassin'], ai: { target: 'ranged', stance: 'charge', skill: 'save', retreat: 0.3 } },
}, ['name']);
// a monster's natural way of fighting, from its element (and a shield-bearer's trait)
export function defaultAI(id) {
  const B = MON[id];
  if (B.trait === 'guard' || B.trait === 'bulwark' || B.el === 'earth') return { ...PRESETS.tank.ai };
  if (B.el === 'grass' || (B.el === 'light' && (B.trait === 'regen' || B.trait === 'luck'))) return { ...PRESETS.healer.ai };
  if (B.el === 'dark') return { ...PRESETS.assassin.ai };
  if (B.el === 'water' || B.el === 'bolt' || B.el === 'ice' || B.el === 'light') return { ...PRESETS.shooter.ai };
  return { ...PRESETS.vanguard.ai };
}
export const aiOf = (m) => ({ ...defaultAI(m.id), ...(m.ai || {}) });
// who reaches far: the shooters' elements and anyone set to keep away
export const RANGED = new Set(['water', 'bolt', 'ice', 'light']);
