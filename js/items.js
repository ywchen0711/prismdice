// The medicine shop and the tamer's bag: potions that last a while (luck, coins, learning, strength, a guard, a seventh
// monster in fights), a feather that raises a fallen monster once in a fight, and candy for a level. The bag holds a
// few kinds of thing (slots, more for coins), each up to a stack.
import { S, save, buffV, power } from './game.js?v=25';
import { MON, RARITY } from './data.js?v=25';

const T = (zh, en) => [zh, en];
// buff: what the potion raises while it lasts (game.js buffV), v how much, min how many minutes
export const ITEMS = {
  luck: { icon: '🍀', name: T('幸運藥水', 'Luck Potion'), price: 600, buff: 'luck', v: 0.4, min: 10, desc: T('10 分鐘內幸運 +40%：稀有怪物更常出現、寶箱更豐厚、擲骰更容易升一級稀有度。', 'Luck +40% for 10 minutes: rare monsters appear more, chests give more, rolls come up rarer.') },
  coin: { icon: '💰', name: T('招財糖', 'Coin Candy'), price: 500, buff: 'money', v: 0.5, min: 10, desc: T('10 分鐘內打贏得到的金幣 +50%。', 'Coins from wins +50% for 10 minutes.') },
  study: { icon: '📘', name: T('學習藥水', 'Study Potion'), price: 500, buff: 'study', v: 0.5, min: 10, desc: T('10 分鐘內戰鬥經驗 +50%。', 'Experience from fights +50% for 10 minutes.') },
  power: { icon: '💪', name: T('力量藥水', 'Power Potion'), price: 800, buff: 'atk', v: 0.2, min: 8, desc: T('8 分鐘內，戰鬥中你的怪物攻擊力 +20%。', 'Your monsters hit 20% harder in fights for 8 minutes.') },
  guard: { icon: '🛡️', name: T('守護藥水', 'Guard Potion'), price: 800, buff: 'shield', v: 0.25, min: 8, desc: T('8 分鐘內，每場戰鬥開始時你的怪物都有護盾（生命的 25%）。', 'For 8 minutes your monsters start every fight with a shield of 25% of their health.') },
  horn: { icon: '📯', name: T('援軍號角', 'Rally Horn'), price: 1800, buff: 'six', v: 1, min: 10, desc: T('10 分鐘內每場戰鬥可以上場七隻怪物：隊伍外最強的一隻會來助陣。', 'For 10 minutes seven monsters fight: the strongest one outside the team joins in.') },
  phoenix: { icon: '🪶', name: T('鳳凰羽毛', 'Phoenix Feather'), price: 1500, desc: T('帶在身上就有效：戰鬥中第一隻倒下的怪物會帶著一半生命復活（用掉一根）。對戰玩家時不能用。', 'Works from the bag: in a fight, the first of your monsters to fall rises again with half its health (uses one). Not in duels.') },
  candy: { icon: '🍬', name: T('升級糖果', 'Level Candy'), price: 2500, desc: T('讓一隻怪物立刻升一級（到稀有度的等級上限為止）。', 'One monster goes up a level at once (up to its rarity\'s cap).') },
};
export const ITEM_IDS = Object.keys(ITEMS);
export const BAG0 = 6, BAG_MAX = 20, STACK = 10;
export const bagSlots = () => S.bagSlots || BAG0;
const bag = () => (S.bag = S.bag || {});
export const bagUsed = () => Object.values(bag()).filter((n) => n > 0).length;
export const have = (id) => bag()[id] || 0;
export const expandCost = () => Math.round(1500 * (1 + (bagSlots() - BAG0) / 2));

// buying: null when bought, else why not ('coins' | 'stack' | 'full')
export function buyItem(id) {
  const it = ITEMS[id], n = have(id);
  if (S.coins < it.price) return 'coins';
  if (n >= STACK) return 'stack';
  if (!n && bagUsed() >= bagSlots()) return 'full';
  S.coins -= it.price; bag()[id] = n + 1; save(); return null;
}
export function expandBag() {
  const c = expandCost();
  if (bagSlots() >= BAG_MAX || S.coins < c) return false;
  S.coins -= c; S.bagSlots = bagSlots() + 2; save(); return true;
}
const take = (id) => { const b = bag(); if (!b[id]) return false; b[id]--; if (!b[id]) delete b[id]; save(); return true; };
// a potion's time left, in ms
export function buffLeft(k) { const b = S.buffs && S.buffs[k]; return b ? Math.max(0, b.until - Date.now()) : 0; }
// using: a potion starts (or adds its minutes to one running); candy goes to a monster. Returns false if it could not
export function useItem(id, m) {
  const it = ITEMS[id]; if (!have(id)) return false;
  if (it.buff) {
    S.buffs = S.buffs || {};
    const left = buffLeft(it.buff);
    S.buffs[it.buff] = { until: Date.now() + left + it.min * 60000, v: it.v };
    return take(id);
  }
  if (id === 'candy') {
    if (!m || m.lv >= RARITY[MON[m.id].ra].cap) return false;
    m.lv++; m.xp = 0; return take(id);
  }
  return false;
}
// the potions running now, for the top bar
export const running = () => ITEM_IDS.filter((id) => ITEMS[id].buff && buffLeft(ITEMS[id].buff) > 0).map((id) => ({ id, left: buffLeft(ITEMS[id].buff) }));
// for a fight against the wild: the seventh monster, the strength and guard, and the feather (used up only if it rises)
export function fightKit(team) {
  const out = { team, items: { atk: buffV('atk'), shield: buffV('shield') }, revive: null, extra: null };
  if (buffV('six')) {
    const extra = S.mons.filter((m) => !S.team.includes(m.uid) && MON[m.id]).sort((a, b) => power(b) - power(a))[0];
    if (extra) { out.team = [...team, extra]; out.extra = extra; }
  }
  if (have('phoenix')) out.revive = { used: false, onUse: () => take('phoenix') };
  return out;
}
