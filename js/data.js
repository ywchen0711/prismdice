// The rules as tables: the eight elements and which beats which, the five rarities, the five dice, the ten lands.
import { bilingual } from './i18n.js';
import { MONSTERS } from './monsters.js?v=31';

export const ELEMENTS = bilingual({
  fire: { name: ['火', 'Fire'], color: '#ff7a3c', icon: '🔥', strong: ['grass', 'ice'], weak: ['water', 'earth'] },
  water: { name: ['水', 'Water'], color: '#4aa8ff', icon: '💧', strong: ['fire', 'earth'], weak: ['grass', 'bolt'] },
  grass: { name: ['草', 'Grass'], color: '#5cd06a', icon: '🍃', strong: ['water', 'earth'], weak: ['fire', 'ice'] },
  bolt: { name: ['雷', 'Bolt'], color: '#ffd23c', icon: '⚡', strong: ['water', 'ice'], weak: ['earth'] },
  ice: { name: ['冰', 'Ice'], color: '#8ae6ff', icon: '❄️', strong: ['grass', 'bolt'], weak: ['fire'] },
  earth: { name: ['土', 'Earth'], color: '#c8955a', icon: '🪨', strong: ['fire', 'bolt'], weak: ['water', 'grass'] },
  light: { name: ['光', 'Light'], color: '#fff2a0', icon: '✨', strong: ['dark'], weak: [] },
  dark: { name: ['暗', 'Dark'], color: '#b07cff', icon: '🌙', strong: ['light'], weak: [] },
}, ['name']);
// how hard one element hits another
export const vsElem = (a, b) => (ELEMENTS[a].strong.includes(b) ? 1.5 : ELEMENTS[a].weak.includes(b) ? 0.7 : 1);

// rarities: colour, highest level, how many stars a duplicate can add, what it sells for, what a spare copy is worth
export const RARITY = {
  N: { color: '#b8c4d8', cap: 30, sell: 30, spare: 40, stars: 1 },
  R: { color: '#5ac8ff', cap: 40, sell: 150, spare: 200, stars: 2 },
  SR: { color: '#c77dff', cap: 50, sell: 800, spare: 1000, stars: 3 },
  SSR: { color: '#ffc23c', cap: 60, sell: 4000, spare: 5000, stars: 4 },
  UR: { color: '#ff5ca8', cap: 70, sell: 20000, spare: 25000, stars: 5 },
};
export const RARITIES = ['N', 'R', 'SR', 'SSR', 'UR'];

// dice: price, the chance of each rarity (N R SR SSR UR, per cent), the die's look
export const DICE = bilingual({
  wood: { name: ['木骰', 'Wood Die'], price: 100, odds: [80, 18, 2, 0, 0], color: 0xb07a44, edge: 0x6a4424 },
  bronze: { name: ['銅骰', 'Bronze Die'], price: 600, odds: [52, 37, 10, 1, 0], color: 0xc8823a, edge: 0x7a4a1a },
  silver: { name: ['銀骰', 'Silver Die'], price: 3000, odds: [20, 46, 27, 6, 1], color: 0xd8e0ec, edge: 0x7a8aa0 },
  gold: { name: ['金骰', 'Gold Die'], price: 15000, odds: [0, 38, 42, 17, 3], color: 0xffcc40, edge: 0xb07a10 },
  prism: { name: ['晶骰', 'Prism Die'], price: 80000, odds: [0, 0, 50, 40, 10], color: 0xb8f0ff, edge: 0x7a5cff },
}, ['name']);
export const DICE_IDS = Object.keys(DICE);

// the lands: what lives there, how strong (levels), what a win pays, the ground and sky to draw, the music
export const ZONES = bilingual({
  meadow: { name: ['晨露草原', 'Dewy Meadow'], desc: ['草香與露水的小丘，新手的第一片戰場。', 'Gentle hills of grass and dew: the first field for new tamers.'],
    lv: [2, 9], pay: 30, els: ['grass', 'water', 'bolt', 'light'], ra: [90, 10, 0, 0, 0], boss: 'R', ground: [0x6cc860, 0x8a6a44], sky: 0x9adcff, deco: 'tree', music: 'field' },
  forest: { name: ['蘑菇森林', 'Mushroom Wood'], desc: ['巨大的蘑菇撐起樹冠，草與暗屬性的怪物在此出沒。', 'Giant mushrooms hold up the canopy; grass and dark things roam.'],
    lv: [9, 18], pay: 90, els: ['grass', 'dark', 'earth', 'bolt'], ra: [60, 35, 5, 0, 0], boss: 'R', ground: [0x4a9a50, 0x5a4434], sky: 0x6ab89a, deco: 'mushroom', music: 'forest' },
  coast: { name: ['珊瑚海岸', 'Coral Coast'], desc: ['白沙與珊瑚，水系怪物的地盤。', 'White sand and coral: the water folk rule here.'],
    lv: [17, 27], pay: 240, els: ['water', 'ice', 'light', 'grass'], ra: [25, 50, 25, 0, 0], boss: 'SR', ground: [0xf0dca0, 0xc8a870], sky: 0x7ad0ff, deco: 'coral', music: 'coast' },
  volcano: { name: ['赤焰火山', 'Ember Volcano'], desc: ['熔岩流淌的山腹，火屬性強敵聚集。', 'Lava runs down the mountain; fierce fire beasts gather.'],
    lv: [25, 36], pay: 600, els: ['fire', 'earth', 'dark', 'bolt'], ra: [10, 45, 40, 5, 0], boss: 'SR', ground: [0x5a3a34, 0x3a2420], sky: 0xff9a6a, deco: 'lava', music: 'mountain' },
  frost: { name: ['霜晶雪原', 'Frost Plains'], desc: ['極光下的冰原，冰屬性怪物成群。', 'An ice field under the aurora, where herds of ice beasts live.'],
    lv: [34, 46], pay: 1500, els: ['ice', 'water', 'light', 'earth'], ra: [0, 35, 50, 15, 0], boss: 'SSR', ground: [0xf0f6ff, 0xa8c0d8], sky: 0xbfe0ff, deco: 'ice', music: 'sky' },
  mine: { name: ['晶石礦坑', 'Crystal Mine'], desc: ['滿是寶石的地底，聽說貔貅就住在最深處。', 'A cavern full of gems. They say a Pixiu sleeps at the bottom.'],
    lv: [44, 56], pay: 3800, els: ['earth', 'bolt', 'dark', 'fire'], ra: [0, 15, 55, 28, 2], boss: 'SSR', ground: [0x6a5a7a, 0x3a3048], sky: 0x2a2440, deco: 'crystal', music: 'cave' },
  temple: { name: ['天光神殿', 'Sky Temple'], desc: ['雲端的白玉神殿，神獸出沒之地。', 'A white jade temple above the clouds, haunt of divine beasts.'],
    lv: [54, 66], pay: 9500, els: ['light', 'bolt', 'fire', 'water'], ra: [0, 0, 45, 48, 7], boss: 'UR', ground: [0xf4f0e0, 0xc8c0a8], sky: 0xffe6b0, deco: 'pillar', music: 'temple' },
  abyss: { name: ['幽冥深淵', 'Netherdeep'], desc: ['世界最深處的黑暗，只有最強的馴獸師能活著回來。', 'The darkest depth of the world. Only the strongest come back.'],
    lv: [64, 78], pay: 24000, els: ['dark', 'ice', 'earth', 'fire', 'light'], ra: [0, 0, 20, 62, 18], boss: 'UR', ground: [0x2a2038, 0x16101e], sky: 0x140c20, deco: 'abyss', music: 'abyss' },
  // the two lands past the abyss keep folk of their own (folk: the numbers of the monsters that live there and nowhere
  // else); their foes come with stars (star), are stronger than their numbers (might: times the attack and the health)
  // and in the hells always come eight at a time (pack); their kings stand king levels above the land's top (eight
  // elsewhere). Weighed by fighting thousands of battles with the best six UR at level 70: in the deep sea they win
  // about two in five at two stars and two in three at five; in the hells two stars win almost never and five stars
  // about three in ten, and only the potions with the Rally Horn's seventh monster bring that to about one in two
  deepsea: { name: ['深海龍宮', 'Dragon Palace Deep'], desc: ['東方之海深處的海溝，東海龍王的宮殿沉睡在海底。', 'A trench deep under the Eastern Sea, where the Dragon King\'s palace sleeps on the sea floor.'],
    lv: [80, 92], pay: 52000, els: ['water', 'dark', 'bolt', 'ice', 'light'], ra: [0, 0, 15, 55, 30], star: 2, might: 3, king: 28, boss: 'UR', folk: [301, 350], ground: [0x2a6a8a, 0x173a5a], sky: 0x0a2448, deco: 'kelp', music: 'cave' },
  inferno: { name: ['十八層地獄', 'The Eighteen Hells'], desc: ['熔岩峰底下的地府，閻羅王在最深處審判。鬼門關要打倒東海龍王才會打開。', 'The underworld beneath Emberpeak, where King Yama judges at the bottom. The Gate of Ghosts opens once the Dragon King is beaten.'],
    lv: [100, 115], pay: 125000, els: ['fire', 'dark', 'earth', 'ice', 'bolt'], ra: [0, 0, 0, 45, 55], star: 5, might: 4.4, pack: 8, king: 38, boss: 'UR', folk: [351, 400], ground: [0x4a1a16, 0x220a0a], sky: 0x2a0806, deco: 'hell', music: 'boss2' },
}, ['name', 'desc']);
export const ZONE_IDS = Object.keys(ZONES);
export const STAGES = 10;   // (each land: ten fights, the tenth its master; beating it opens the next land)

bilingual(Object.fromEntries(MONSTERS.map((m) => [m.id, m])), ['name']);
export const MON = Object.fromEntries(MONSTERS.map((m) => [m.id, m]));
export { MONSTERS };
export const byRarity = (ra) => MONSTERS.filter((m) => m.ra === ra);
// who lives in a land: a land with folk of its own only them, every other land the monsters that belong to no land
for (const m of MONSTERS) m.land = ZONE_IDS.find((z) => ZONES[z].folk && m.no >= ZONES[z].folk[0] && m.no <= ZONES[z].folk[1]) || null;
const FOLK = Object.fromEntries(ZONE_IDS.map((z) => [z, MONSTERS.filter((m) => m.land === (ZONES[z].folk ? z : null))]));
export const folk = (zone) => FOLK[zone] || FOLK.meadow;
// a monster's picture (the chosen painting)
export const art = (id) => `assets/mon/${id}.png`;

// ---------------------------------------------------------------- traits: one for each monster, stronger the rarer it is
// field traits count while the monster is in the team (luck, money, study, treasure); the rest work in fights
export const TRAITS = bilingual({
  luck: { name: ['幸運', 'Lucky'], desc: ['稀有怪物更常出現、寶箱更豐厚、擲骰有機會升一級稀有度', 'Rare monsters appear more, chests give more, and a roll may come up one rarity higher'], base: 6, unit: '%', field: true },
  money: { name: ['招財', 'Wealth'], desc: ['戰鬥獲得的金幣增加', 'More coins from every win'], base: 10, unit: '%', field: true },
  study: { name: ['勤學', 'Studious'], desc: ['全隊獲得的經驗增加', 'More experience for the team'], base: 12, unit: '%', field: true },
  treasure: { name: ['尋寶', 'Treasure Nose'], desc: ['寶箱金幣增加，地圖上會標出附近的寶箱', 'More coins from chests; nearby chests show on the map'], base: 20, unit: '%', field: true },
  crit: { name: ['會心', 'Keen Eye'], desc: ['暴擊率提高', 'Higher critical chance'], base: 7, unit: '%' },
  first: { name: ['先手', 'Quick Start'], desc: ['速度提高', 'Faster'], base: 12, unit: '%' },
  regen: { name: ['再生', 'Regrowth'], desc: ['每回合回復生命', 'Heals a little every turn'], base: 4, unit: '%' },
  counter: { name: ['反擊', 'Counter'], desc: ['受到攻擊時有機會反擊', 'May strike back when hit'], base: 18, unit: '%' },
  dodge: { name: ['靈巧', 'Nimble'], desc: ['閃避率提高', 'Dodges more often'], base: 7, unit: '%' },
  thorns: { name: ['荊棘', 'Thorns'], desc: ['反彈部分受到的傷害', 'Returns part of the damage taken'], base: 12, unit: '%' },
  revive: { name: ['不屈', 'Stubborn'], desc: ['受到致命傷時有機會以 1 點生命撐住（每場一次）', 'May hold on at 1 HP from a fatal blow (once a fight)'], base: 25, unit: '%' },
  double: { name: ['連擊', 'Double Hit'], desc: ['普通攻擊有機會打兩下', 'Plain attacks may hit twice'], base: 14, unit: '%' },
  pierce: { name: ['破甲', 'Armour Break'], desc: ['無視部分防禦', 'Ignores part of the defence'], base: 20, unit: '%' },
  guard: { name: ['堅守', 'Bulwark'], desc: ['開戰時獲得護盾', 'Starts each fight with a shield'], base: 12, unit: '%' },
  drain: { name: ['吸取', 'Drain'], desc: ['造成傷害時回復生命', 'Heals by part of the damage dealt'], base: 10, unit: '%' },
  rally: { name: ['鼓舞', 'Rally'], desc: ['全隊攻擊提高', 'Raises the whole team\'s attack'], base: 5, unit: '%' },
  bulwark: { name: ['守護', 'Protector'], desc: ['全隊防禦提高', 'Raises the whole team\'s defence'], base: 7, unit: '%' },
  haste: { name: ['疾風', 'Tailwind'], desc: ['全隊速度提高', 'Raises the whole team\'s speed'], base: 5, unit: '%' },
}, ['name', 'desc']);
const RMUL = { N: 1, R: 1.5, SR: 2.1, SSR: 3, UR: 4.2 };
// the ones that suit a monster's look (the rest drawn from the fighting traits by its name)
const THEME = {
  pixiu: 'money', tianlu: 'money', goldscarab: 'money', goldcrow: 'money', roastmunk: 'money', diamondcrab: 'money', pearlclam: 'money', moltenhound: 'money', yellowdragon: 'money', jingle: 'money',
  cloverbun: 'luck', ninecolordeer: 'luck', koiling: 'luck', jaderabbit: 'luck', rainbowsnail: 'luck', starbit: 'luck', rainbowunicorn: 'luck', qilin: 'luck', fenghuang: 'luck', ladybop: 'luck', lumifly: 'luck',
  molekin: 'treasure', fennec: 'treasure', pangolin: 'treasure', gemhog: 'treasure', lanternmoth: 'treasure', jerboa: 'treasure', gemdrake: 'treasure', taotie: 'treasure', crowlet: 'treasure', shellcrab: 'treasure',
  grimoire: 'study', baize: 'study', starowl: 'study', snowowl: 'study', owlspark: 'study', doveling: 'study', bulby: 'study', ginsengling: 'regen',
  cactubby: 'thorns', sparkhog: 'thorns', vinesnake: 'thorns', webby: 'thorns', treelet: 'regen', mushie: 'regen', jianmu: 'regen', divineox: 'regen', sproutling: 'regen',
  stonelion: 'counter', drumbear: 'rally', drumcat: 'rally', leize: 'rally', blazefoal: 'haste', stormhawk: 'haste', zapfox: 'first', thunderpard: 'first', flicktail: 'first',
  rocktortoise: 'guard', glaciturtle: 'guard', tidetortoise: 'guard', blacktortoise: 'bulwark', baxia: 'bulwark', grovetortoise: 'bulwark', mountainbear: 'guard',
  templecat: 'money', crackerpig: 'money', teapotkin: 'study', radiokid: 'study', mimic: 'treasure', sandcastle: 'treasure', lanternfox: 'luck', fireflykid: 'luck', tanuki: 'luck',
  treantling: 'regen', mosslug: 'regen', mirrorbit: 'counter', crabknight: 'guard', terracotta: 'bulwark', golemite: 'guard', brazierbear: 'rally', thunderbull: 'first', reaperling: 'crit', jiangshi: 'revive',
  aoguang: 'money', pearlqueen: 'money', sanddollar: 'money', joss: 'money', glowkrill: 'luck', shen: 'luck', jingwei: 'luck', anglerking: 'treasure', pearlnaut: 'treasure', diting: 'study',
  giantcrab: 'guard', reefturtle: 'bulwark', xuangui: 'bulwark', oxhead: 'guard', stonegaoler: 'bulwark', lionfish: 'thorns', urchinball: 'thorns', swordhill: 'thorns', paperhorse: 'haste', horseface: 'first',
  vampsquid: 'drain', megalodon: 'pierce', kraken: 'double', hellhound: 'double', cerberpup: 'double', niejing: 'counter', xingtian: 'revive', bonedragon: 'revive', yama: 'crit', zhurong: 'rally',
  batling: 'drain', shadowdrake: 'drain', dreamtapir: 'drain', nightwolf: 'double', ninefire: 'double', whitetiger: 'pierce', qiongqi: 'pierce', taowu: 'crit', hundun: 'revive', abyssdragon: 'revive', torchdragon: 'crit', phoenette: 'revive', vermilion: 'revive', icephoenix: 'revive', thunderphoenix: 'revive',
};
const FIGHT = ['crit', 'first', 'regen', 'counter', 'dodge', 'thorns', 'revive', 'double', 'pierce', 'guard', 'drain', 'rally', 'bulwark', 'haste', 'luck', 'money', 'study', 'treasure'];
const hashS = (t) => [...t].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
for (const m of MONSTERS) { const k = THEME[m.id] || FIGHT[hashS(m.id) % FIGHT.length]; m.trait = k; m.tv = Math.round(TRAITS[k].base * RMUL[m.ra]); }
export const traitText = (m) => `${TRAITS[m.trait].name} +${m.tv}${TRAITS[m.trait].unit}`;

// ---------------------------------------------------------------- two arts for each monster, drawn from its element's four
// kind: what it does (strike one, a blast round the target, a chain, heal all near, heal the weakest, shields, a boost,
// drink, leap to the back row, stun); role: attack / heal / help (how its tactics choose when to use it)
export const SKILLS = bilingual({
  fire0: { name: ['烈焰衝', 'Flame Rush'], kind: 'aoe', mul: 1.6, r: 1.6, cd: 6, role: 'attack', desc: ['衝撞目標，燒到周圍', 'Rams the target and burns those beside it'] },
  fire1: { name: ['火球', 'Fireball'], kind: 'single', mul: 2.0, cd: 6, role: 'attack', desc: ['一顆大火球打一隻', 'A big fireball at one foe'] },
  fire2: { name: ['戰意之火', 'Battle Fire'], kind: 'buff', stat: 'atk', pct: 35, dur: 5, cd: 9, role: 'help', desc: ['自己攻擊 +35%，5 秒', 'Its own attack +35% for 5 s'] },
  fire3: { name: ['爆炎', 'Blaze Burst'], kind: 'aoe', mul: 1.15, r: 2.6, cd: 8, role: 'attack', desc: ['大範圍爆炸', 'A wide explosion'] },
  water0: { name: ['潮湧', 'Tidal Surge'], kind: 'single', mul: 1.4, self: 10, cd: 6, role: 'attack', desc: ['打一隻，自己回 10% 生命', 'Strikes one and heals itself 10%'] },
  water1: { name: ['水幕', 'Water Veil'], kind: 'healAll', pct: 12, r: 5, cd: 8, role: 'heal', desc: ['附近隊友回 12% 生命', 'Heals friends nearby 12%'] },
  water2: { name: ['泡泡雨', 'Bubble Rain'], kind: 'aoe', mul: 0.95, r: 2.2, cd: 7, role: 'attack', desc: ['範圍攻擊，全部變濕', 'Soaks everything round the target'] },
  water3: { name: ['漩渦', 'Whirlpool'], kind: 'aoe', mul: 1.3, r: 1.6, stun: 0.6, cd: 8, role: 'attack', desc: ['捲住周圍敵人，暈 0.6 秒', 'Whirls foes round the target, stunned 0.6 s'] },
  grass0: { name: ['花語', 'Bloom'], kind: 'healAll', pct: 13, r: 4.5, mul: 1.0, cd: 7, role: 'heal', desc: ['附近隊友回 13% 生命，並打目標', 'Heals friends nearby 13% and strikes'] },
  grass1: { name: ['藤鞭', 'Vine Whip'], kind: 'single', mul: 1.7, cd: 5, role: 'attack', desc: ['用力抽一隻', 'A hard lash at one foe'] },
  grass2: { name: ['孢子', 'Spores'], kind: 'aoe', mul: 0.8, r: 2.2, stun: 0.9, cd: 9, role: 'attack', desc: ['範圍內敵人睡著 0.9 秒', 'Foes round the target doze 0.9 s'] },
  grass3: { name: ['光合作用', 'Sunbathe'], kind: 'healOne', pct: 28, cd: 7, role: 'heal', desc: ['血最少的隊友回 28% 生命', 'Heals the weakest friend 28%'] },
  bolt0: { name: ['連鎖雷', 'Chain Bolt'], kind: 'chain', mul: 1.2, n: 3, cd: 6, role: 'attack', desc: ['跳三隻敵人', 'Jumps through three foes'] },
  bolt1: { name: ['落雷', 'Thunderstrike'], kind: 'single', mul: 2.0, cd: 6, role: 'attack', desc: ['一道大雷打一隻', 'A great bolt at one foe'] },
  bolt2: { name: ['電網', 'Shock Net'], kind: 'aoe', mul: 0.9, r: 2, stun: 0.7, cd: 8, role: 'attack', desc: ['範圍麻痺 0.7 秒', 'Paralyses foes round the target 0.7 s'] },
  bolt3: { name: ['充電', 'Charge Up'], kind: 'buff', stat: 'spd', pct: 45, dur: 5, cd: 9, role: 'help', desc: ['自己速度 +45%，5 秒', 'Its own speed +45% for 5 s'] },
  ice0: { name: ['冰封', 'Frostbind'], kind: 'aoe', mul: 1.35, r: 1.4, cd: 6, role: 'attack', desc: ['冰住目標附近', 'Freezes round the target'] },
  ice1: { name: ['冰錐', 'Icicle'], kind: 'single', mul: 1.9, cd: 6, role: 'attack', desc: ['尖冰刺一隻', 'A sharp icicle at one foe'] },
  ice2: { name: ['寒霧', 'Chill Mist'], kind: 'aoe', mul: 0.75, r: 2.8, cd: 8, role: 'attack', desc: ['大範圍冰冷（變慢）', 'Chills a wide area (slower)'] },
  ice3: { name: ['冰甲', 'Ice Armour'], kind: 'shield', pct: 18, cd: 9, role: 'help', desc: ['自己和最虛弱的隊友加 18% 護盾', 'An 18% shield on itself and the weakest friend'] },
  earth0: { name: ['岩盾', 'Rock Guard'], kind: 'taunt', pct: 20, mul: 1.0, cd: 7, role: 'help', desc: ['嘲諷附近敵人，自己加 20% 護盾', 'Taunts foes nearby and shields itself 20%'] },
  earth1: { name: ['地震', 'Quake'], kind: 'aoe', mul: 1.05, r: 3, cd: 8, role: 'attack', desc: ['大範圍震地', 'Shakes a wide area'] },
  earth2: { name: ['落石', 'Rockfall'], kind: 'single', mul: 1.85, cd: 6, role: 'attack', desc: ['大石頭砸一隻', 'A boulder on one foe'] },
  earth3: { name: ['大地守護', 'Earth Ward'], kind: 'shieldAll', pct: 11, cd: 10, role: 'help', desc: ['全隊加 11% 護盾', 'An 11% shield on the whole team'] },
  light0: { name: ['聖光', 'Holy Light'], kind: 'healOne', pct: 20, mul: 1.2, cd: 6, role: 'heal', desc: ['最虛弱的隊友回 20%，並打目標', 'Heals the weakest friend 20% and strikes'] },
  light1: { name: ['審判', 'Judgement'], kind: 'single', mul: 2.0, cd: 6, role: 'attack', desc: ['光柱打一隻', 'A pillar of light on one foe'] },
  light2: { name: ['祝福', 'Blessing'], kind: 'buff', stat: 'atk', pct: 20, dur: 5, all: true, cd: 10, role: 'help', desc: ['全隊攻擊 +20%，5 秒', 'The whole team: attack +20% for 5 s'] },
  light3: { name: ['光環', 'Halo'], kind: 'healAll', pct: 10, r: 6, cd: 8, role: 'heal', desc: ['大範圍隊友回 10%', 'Heals friends in a wide ring 10%'] },
  dark0: { name: ['噬影', 'Shadow Bite'], kind: 'single', mul: 1.5, self: 8, cd: 6, role: 'attack', desc: ['咬一隻，自己回 8%', 'Bites one and heals itself 8%'] },
  dark1: { name: ['暗影突襲', 'Shadow Leap'], kind: 'leap', mul: 1.7, cd: 7, role: 'attack', desc: ['瞬間跳到後排敵人身邊攻擊', 'Leaps to a foe in the back row and strikes'] },
  dark2: { name: ['詛咒', 'Hex'], kind: 'aoe', mul: 0.9, r: 2.2, cd: 8, role: 'attack', desc: ['範圍詛咒（被治療減半）', 'Curses round the target (healing halved)'] },
  dark3: { name: ['恐懼', 'Dread'], kind: 'single', mul: 1.1, stun: 1.3, cd: 9, role: 'attack', desc: ['嚇住一隻 1.3 秒', 'Frightens one foe stiff for 1.3 s'] },
}, ['name', 'desc']);
for (const m of MONSTERS) { const a = hashS(m.id + 'a') % 4; let b = hashS(m.id + 'b') % 3; if (b >= a) b++; m.skills = [m.el + a, m.el + b]; }

// ---------------------------------------------------------------- the second trait: how it helps a team, strongest on the plainest monsters
// resonance counts as two of its element for the team's element bonus; kin raises friends of its element; catalyst
// makes its reactions hit harder; marker leaves marks with plain blows; partner works with one other element; unity
// raises the team's health. (On an N it is half again as strong as on an SSR.)
export const TRAITS2 = bilingual({
  resonance: { name: ['共鳴', 'Resonance'], desc: ['隊伍屬性加成時，這隻算兩隻', 'Counts as two of its element for the team bonus'], base: 0, unit: '' },
  kin: { name: ['同族', 'Kinship'], desc: ['同屬性隊友（含自己）攻擊提高', 'Raises the attack of every friend of its element (itself too)'], base: 9, unit: '%' },
  catalyst: { name: ['催化', 'Catalyst'], desc: ['自己引發的元素反應傷害提高', 'Its own elemental reactions hit harder'], base: 30, unit: '%' },
  marker: { name: ['印記', 'Marker'], desc: ['普通攻擊有機會留下屬性標記', 'Plain blows may leave its element mark'], base: 35, unit: '%' },
  partner: { name: ['搭檔', 'Partner'], desc: ['隊伍裡有搭檔屬性時，自己和那些隊友攻擊、防禦提高', 'With its partner element in the team, it and those friends gain attack and defence'], base: 12, unit: '%' },
  heart: { name: ['團結', 'Unity'], desc: ['全隊生命提高', 'Raises the whole team health'], base: 6, unit: '%' },
}, ['name', 'desc']);
const R2 = { N: 1.5, R: 1.3, SR: 1.15, SSR: 1, UR: 1 };
const MARKS_OF = { water: 'wet', fire: 'burn', ice: 'chill', light: 'holy', dark: 'curse' };
// the partner element: one that sets off a reaction with its own
const PARTNER = { fire: ['grass', 'water', 'ice'], water: ['bolt', 'ice', 'fire'], grass: ['fire'], bolt: ['water'], ice: ['earth', 'water', 'fire'], earth: ['ice'], light: ['dark'], dark: ['light'] };
for (const m of MONSTERS) {
  const pool = ['kin', 'catalyst', 'partner', 'heart', MARKS_OF[m.el] ? 'marker' : 'kin'];
  if (m.ra === 'N' || m.ra === 'R') pool.push('resonance', 'resonance');
  const k = pool[hashS(m.id + '2') % pool.length]; m.trait2 = k; m.tv2 = Math.round(TRAITS2[k].base * R2[m.ra]);
  if (k === 'partner') { const P = PARTNER[m.el]; m.pe = P[hashS(m.id + 'p') % P.length]; }
}
export const trait2Text = (m) => TRAITS2[m.trait2].name + (m.trait2 === 'resonance' ? ' ' + ELEMENTS[m.el].icon + '×2' : m.trait2 === 'partner' ? ' ' + ELEMENTS[m.pe].icon + ' +' + m.tv2 + '%' : ' +' + m.tv2 + TRAITS2[m.trait2].unit);

// ---------------------------------------------------------------- the team's element bonus: two, three, four of an element
// (a resonant monster counts twice), and a combo for each pair of elements that sets off a reaction together
export const SYNERGY = bilingual({
  fire: { name: ['烈焰', 'Inferno'], tiers: [10, 20, 35], desc: ['攻擊 +{v}%；3 隻起普攻會燃燒', 'Attack +{v}%; from 3, plain blows burn'] },
  water: { name: ['潮汐', 'Tide'], tiers: [20, 35, 55], desc: ['受到治療 +{v}%；3 隻起普攻會弄濕', 'Healing received +{v}%; from 3, plain blows soak'] },
  grass: { name: ['森林', 'Grove'], tiers: [1.5, 2.5, 4], desc: ['全隊每 2 秒回 {v}% 生命', 'The team heals {v}% every 2 s'] },
  bolt: { name: ['雷霆', 'Thunder'], tiers: [10, 20, 35], desc: ['全隊速度 +{v}%；3 隻起連鎖多跳一隻；4 隻普攻也會連鎖', 'Team speed +{v}%; from 3 chains jump once more; at 4 plain blows chain too'] },
  ice: { name: ['冰河', 'Glacier'], tiers: [0, 12, 22], desc: ['冰屬性攻擊會冰冷；冰凍機率 {v}%', 'Ice blows chill; freeze chance {v}%'] },
  earth: { name: ['山岳', 'Mountain'], tiers: [15, 30, 50], desc: ['全隊防禦 +{v}%，開戰時護盾', 'Team defence +{v}% and a shield at the start'] },
  light: { name: ['聖輝', 'Radiance'], tiers: [10, 20, 32], desc: ['全隊生命 +{v}%', 'Team health +{v}%'] },
  dark: { name: ['暗夜', 'Nightfall'], tiers: [6, 12, 20], desc: ['全隊造成傷害時吸血 {v}%', 'The team drains {v}% of damage dealt'] },
}, ['name', 'desc']);
// combos: an element that leaves a mark and one that sets it off, both in the team: that reaction +40%
export const COMBOS = bilingual({
  storm: { name: ['雷雨', 'Thunderstorm'], els: ['water', 'bolt'], react: 'Shock' },
  glacier: { name: ['冰川', 'Icefall'], els: ['water', 'ice'], react: 'Freeze' },
  steam: { name: ['蒸氣', 'Steam'], els: ['water', 'fire'], react: 'Boil' },
  shatter: { name: ['碎岩', 'Shatterstone'], els: ['ice', 'earth'], react: 'Shatter' },
  thaw: { name: ['冰火', 'Fire and Ice'], els: ['ice', 'fire'], react: 'Melt' },
  wildfire: { name: ['燎原', 'Wildfire'], els: ['fire', 'grass'], react: 'Wildfire' },
  twilight: { name: ['晝夜', 'Dusk and Dawn'], els: ['light', 'dark'], react: 'Eclipse' },
}, ['name']);
export function teamSynergy(ids) {
  const n = {}, distinct = new Set();
  for (const id of ids) { const B = MON[id]; if (!B) continue; distinct.add(B.el); n[B.el] = (n[B.el] || 0) + (B.trait2 === 'resonance' ? 2 : 1); }
  const tier = {}; for (const [el, c] of Object.entries(n)) tier[el] = c >= 4 ? 3 : c >= 3 ? 2 : c >= 2 ? 1 : 0;
  const combos = Object.entries(COMBOS).filter(([, c]) => c.els.every((e) => distinct.has(e))).map(([k]) => k);
  return { n, tier, combos, rainbow: distinct.size >= 5 };
}
export const synVal = (el, t) => (t ? SYNERGY[el].tiers[t - 1] : 0);
