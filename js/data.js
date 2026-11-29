// The rules as tables: the eight elements and which beats which, the five rarities, the five dice, the eight lands.
import { bilingual } from './i18n.js';
import { MONSTERS } from './monsters.js';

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
    lv: [1, 6], pay: 30, els: ['grass', 'water', 'bolt', 'light'], ra: [100, 0, 0, 0, 0], boss: 'R', ground: [0x6cc860, 0x8a6a44], sky: 0x9adcff, deco: 'tree', music: 'field' },
  forest: { name: ['蘑菇森林', 'Mushroom Wood'], desc: ['巨大的蘑菇撐起樹冠，草與暗屬性的怪物在此出沒。', 'Giant mushrooms hold up the canopy; grass and dark things roam.'],
    lv: [6, 13], pay: 90, els: ['grass', 'dark', 'earth', 'bolt'], ra: [80, 20, 0, 0, 0], boss: 'R', ground: [0x4a9a50, 0x5a4434], sky: 0x6ab89a, deco: 'mushroom', music: 'forest' },
  coast: { name: ['珊瑚海岸', 'Coral Coast'], desc: ['白沙與珊瑚，水系怪物的地盤。', 'White sand and coral: the water folk rule here.'],
    lv: [12, 20], pay: 240, els: ['water', 'ice', 'light', 'grass'], ra: [50, 45, 5, 0, 0], boss: 'SR', ground: [0xf0dca0, 0xc8a870], sky: 0x7ad0ff, deco: 'coral', music: 'coast' },
  volcano: { name: ['赤焰火山', 'Ember Volcano'], desc: ['熔岩流淌的山腹，火屬性強敵聚集。', 'Lava runs down the mountain; fierce fire beasts gather.'],
    lv: [18, 28], pay: 600, els: ['fire', 'earth', 'dark', 'bolt'], ra: [20, 60, 20, 0, 0], boss: 'SR', ground: [0x5a3a34, 0x3a2420], sky: 0xff9a6a, deco: 'lava', music: 'mountain' },
  frost: { name: ['霜晶雪原', 'Frost Plains'], desc: ['極光下的冰原，冰屬性怪物成群。', 'An ice field under the aurora, where herds of ice beasts live.'],
    lv: [26, 36], pay: 1500, els: ['ice', 'water', 'light', 'earth'], ra: [0, 55, 40, 5, 0], boss: 'SSR', ground: [0xf0f6ff, 0xa8c0d8], sky: 0xbfe0ff, deco: 'ice', music: 'sky' },
  mine: { name: ['晶石礦坑', 'Crystal Mine'], desc: ['滿是寶石的地底，聽說貔貅就住在最深處。', 'A cavern full of gems. They say a Pixiu sleeps at the bottom.'],
    lv: [34, 44], pay: 3800, els: ['earth', 'bolt', 'dark', 'fire'], ra: [0, 30, 55, 15, 0], boss: 'SSR', ground: [0x6a5a7a, 0x3a3048], sky: 0x2a2440, deco: 'crystal', music: 'cave' },
  temple: { name: ['天光神殿', 'Sky Temple'], desc: ['雲端的白玉神殿，神獸出沒之地。', 'A white jade temple above the clouds, haunt of divine beasts.'],
    lv: [42, 54], pay: 9500, els: ['light', 'bolt', 'fire', 'water'], ra: [0, 0, 60, 37, 3], boss: 'UR', ground: [0xf4f0e0, 0xc8c0a8], sky: 0xffe6b0, deco: 'pillar', music: 'temple' },
  abyss: { name: ['幽冥深淵', 'Netherdeep'], desc: ['世界最深處的黑暗，只有最強的馴獸師能活著回來。', 'The darkest depth of the world. Only the strongest come back.'],
    lv: [52, 66], pay: 24000, els: ['dark', 'ice', 'earth', 'fire', 'light'], ra: [0, 0, 30, 60, 10], boss: 'UR', ground: [0x2a2038, 0x16101e], sky: 0x140c20, deco: 'abyss', music: 'abyss' },
}, ['name', 'desc']);
export const ZONE_IDS = Object.keys(ZONES);
export const STAGES = 10;   // (each land: ten fights, the tenth its master; beating it opens the next land)

bilingual(Object.fromEntries(MONSTERS.map((m) => [m.id, m])), ['name']);
export const MON = Object.fromEntries(MONSTERS.map((m) => [m.id, m]));
export { MONSTERS };
export const byRarity = (ra) => MONSTERS.filter((m) => m.ra === ra);
// a monster's picture (the chosen painting)
export const art = (id) => `assets/mon/${id}.png`;
