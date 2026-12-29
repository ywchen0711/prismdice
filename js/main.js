// 晶骰萌獸 · Prismdice: buy monsters, fight with them for coins, spend the coins on dice that roll new monsters (the
// dearer the die, the rarer they come), and take a stronger team to the richer lands. Screens: the lands (fight),
// the dice, the shop, the tamer's monsters, the book of all 400. Touch first (iPad and phones), mouse and keys too.
import * as THREE from 'three';
import { L, LANG, setLang } from './i18n.js';
import { initAudio, playMusic, sfx, jingle, music, setMusic } from './audio.js';
import { MON, MONSTERS, ELEMENTS, RARITY, RARITIES, DICE, DICE_IDS, ZONES, ZONE_IDS, STAGES, art, TRAITS, traitText, SKILLS, TRAITS2, trait2Text, SYNERGY, COMBOS, teamSynergy, synVal, folk } from './data.js?v=33';
import { ITEMS, ITEM_IDS, STACK, BAG_MAX, bagSlots, bagUsed, have, buyItem, expandBag, expandCost, useItem, running, fightKit } from './items.js?v=33';
import { S, load, save, hasSave, reset, stats, power, teamPower, byUid, trainCost, sellPrice, xpNeed, teamBonus, roll, restock, buy, restockCost, train, sell, toggleTeam, foes, reward, zoneOpen, gain, gainExact, remove, hooks, SAVE_KEY, TEAM, capOf } from './game.js?v=33';
import { Field, TIER, tierAt, PLACES } from './field.js?v=33';
import { REGIONS, regionAt3 } from './pw/world.js?v=33';
import * as NET from './online.js?v=5';
import { Stage, Die } from './stage.js?v=33';
import { fight, REACT, MARK_ICON } from './battle.js?v=33';
import { OPTS, PRESETS, aiOf } from './ai.js?v=33';
import { openRace } from './race.js?v=33';

const $ = (s) => document.querySelector(s);
const ui = $('#ui'), fly = $('#fly');
const st = new Stage($('#view'));
const world = new Field(st, art); st.worldG = world.g;
// what the land tells the game: a new region underfoot, wild monsters met, a chest, a home stone, a legend
const CB = {
  region: (r) => enterRegion(r), meet: (w) => meet(w), luck: () => teamBonus('luck'), opened: (id) => !!(S.opened && S.opened[id]), beaten: (id) => !!(S.legends && S.legends[id]),
  chest: (c) => openChest(c), home: (h) => touchHome(h), legend: (L) => meetLegend(L), portal: (pt) => portalModal(pt),
  sealed: () => toast(L('👹 鬼門關緊閉著……打倒深海龍宮的東海龍王，門才會打開。', '👹 The Gate of Ghosts is shut... beat the Dragon King in the Dragon Palace Deep and it opens.')),
};
// the others, live: where I am goes out a few times a second while I move (and now and then when I stand still)
let live = null, sentAt = 0, lastSent = null, teamAt = 0;
function sendPos(now) {
  if (!live || !world.ready) return; const P = world.P, lead = byUid(S.team[0]), moved = !lastSent || Math.hypot(P.x - lastSent[0], P.y - lastSent[1], P.z - lastSent[2]) > 0.15;
  if ((moved && now - sentAt > 150) || now - sentAt > 3000) { sentAt = now; lastSent = [P.x, P.y, P.z]; const t = now - teamAt > 3000 ? myTeamMsg() : undefined; if (t) teamAt = now; live.send({ x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2), m: lead ? lead.id : 'embling', n: (NET.myName() || L('無名馴獸師', 'Nameless tamer')).slice(0, 16), t }); }
}
// ---------------------------------------------------------------- the others: greetings and duels
const EMOTES = ['👋', '❤️', '😄', '😮', '👍', '🙏', '😤', '🎉'];
const myTeamMsg = () => S.team.map(byUid).filter(Boolean).map((m) => ({ id: m.id, lv: m.lv, star: m.star || 0, ai: aiOf(m) }));
const nameOf = (p) => String((p && p.n) || L('無名馴獸師', 'Nameless tamer')).slice(0, 16);
// a team sent by another player, made safe: known monsters, levels and stars within their limits, known tactics only
function cleanTeam(t) {
  if (!Array.isArray(t)) return [];
  return t.slice(0, TEAM).filter((m) => m && MON[m.id]).map((m, i) => {
    const ra = MON[m.id].ra, ai = {};
    for (const [k, O] of Object.entries(OPTS)) if (m.ai && Object.keys(O.opts).includes(String(m.ai[k]))) ai[k] = k === 'retreat' ? +m.ai[k] : m.ai[k];
    const star = Math.max(0, Math.min(RARITY[ra].stars, m.star | 0));
    return { uid: -1 - i, id: m.id, lv: Math.max(1, Math.min(capOf({ id: m.id, star }), m.lv | 0)), star, ai };
  });
}
let duel = null;   // (a challenge I sent, waiting for its answer)
const handlers = {
  pos: (p) => world.other(p), leave: (id) => world.gone(id),
  emote: (p) => { if (EMOTES.includes(p.e)) world.emote(p.id, p.e); },
  duel: (p) => incoming(p),
  duelok: (p) => { if (!duel || duel.to !== p.id) return; const d = duel; duel = null; clearTimeout(d.timer); startDuel(nameOf(p), d.team, cleanTeam(p.team), p.seed >>> 0, false); },
  duelno: (p) => { if (!duel || duel.to !== p.id) return; clearTimeout(duel.timer); duel = null; toast(p.why === 'busy' ? L('對方正忙（戰鬥中）', 'They are busy (in a fight)') : L('對方婉拒了挑戰', 'They declined')); },
};
async function goLive() { if (live || !NET.online() || !world.ready) return; live = await NET.joinWorld(handlers); }
function sendEmote(e) { if (!live) return; live.emit('emote', { e }); world.emote('me', e); sfx('cursor'); }
const teamStrip = (team) => h('div', 'row', team.map((m) => `<div style="text-align:center;width:62px"><img src="${art(m.id)}" style="width:52px;height:52px;object-fit:contain"><div class="small">${ELEMENTS[MON[m.id].el].icon} Lv${m.lv}</div></div>`).join(''));
const emoteRow = () => { const r = h('div', 'row'); for (const e of EMOTES) { const b = h('button', 'btn alt', e); b.style.cssText = 'font-size:22px;padding:4px 10px;min-width:0'; b.onclick = () => sendEmote(e); r.append(b); } return r; };
// another player's card: their team and its bonds, a greeting, a challenge
function playerCard(id) {
  const o = world.others && world.others.get(id); if (!o) return;
  const team = cleanTeam(o.team || []), box = h('div', '', `<h2>👤 ${esc(o.name || '?')}</h2>`);
  box.append(team.length ? teamStrip(team) : h('div', 'small', L('（還看不到隊伍，等一下再看）', '(their team has not come through yet)')));
  if (team.length) box.append(synPanel(team.map((m) => m.id)));
  const ch = h('button', 'btn gold', '⚔️ ' + L('挑戰對戰', 'Challenge to a duel')); ch.onclick = () => { mm.remove(); challenge(id); };
  box.append(h('div', 'small', L('打招呼（所有人都看得到）：', 'Say hi (everyone sees it):')), emoteRow(), h('div', '', '<br>'), ch);
  const mm = modal(box);
}
function challenge(id) {
  if (!live || busy) return; const o = world.others && world.others.get(id); if (!o) return;
  const team = cleanTeam(myTeamMsg()); if (!team.length) { toast(L('先組好隊伍吧！', 'Make a team first!')); return; }
  if (duel) clearTimeout(duel.timer);
  duel = { to: id, team, timer: setTimeout(() => { if (duel && duel.to === id) { duel = null; toast(L('對方沒有回應', 'No answer')); } }, 20000) };
  live.emit('duel', { to: id, n: NET.myName(), team: myTeamMsg() });
  toast(L(`向 ${esc(o.name || '?')} 發出挑戰，等待回應…`, `Challenged ${esc(o.name || '?')}; waiting…`));
}
// a challenge from someone: their team shown, accept or decline (declined by itself after 15 s, or at once if busy)
function incoming(p) {
  if (busy || document.getElementById('duelask')) { live.emit('duelno', { to: p.id, why: 'busy' }); return; }
  const their = cleanTeam(p.team); if (!their.length) return;
  const box = h('div', ''); box.id = 'duelask';
  box.append(h('h2', '', '⚔️ ' + L('對戰邀請', 'A challenge!')), h('div', '', esc(nameOf(p)) + L(' 向你挑戰！', ' challenges you!')), teamStrip(their), synPanel(their.map((m) => m.id)));
  const row = h('div', 'row'), yes = h('button', 'btn', L('接受', 'Accept')), no = h('button', 'btn alt', L('拒絕', 'Decline') + ' (15)');
  let left = 15, done = false; const tick = setInterval(() => { left--; no.textContent = L('拒絕', 'Decline') + ` (${left})`; if (left <= 0) answer(false); }, 1000);
  const answer = (ok) => {
    if (done) return; done = true; clearInterval(tick); mm.remove();
    const team = cleanTeam(myTeamMsg()); if (!ok || !team.length || busy) { live.emit('duelno', { to: p.id }); return; }
    const seed = Math.floor(Math.random() * 2 ** 31); live.emit('duelok', { to: p.id, seed, team: myTeamMsg(), n: NET.myName() });
    startDuel(nameOf(p), their, team, seed, true);
  };
  yes.onclick = () => answer(true); no.onclick = () => answer(false);
  row.append(yes, no); row.style.marginTop = '10px'; box.append(row); const mm = modal(box); initAudio(); sfx('encounter');
}
// the duel itself: the challenger's team is always side one and the defender watches from the other side, so with the
// same seed both screens show the same fight; the winner gets coins (the first five wins a day)
async function startDuel(name, A, B, seed, mirror) {
  if (busy) return; tab = 'world';
  const won = await battle(S.zone || 'meadow', `⚔️ ${L('對戰', 'Duel')} · ${esc(name)}`, A, B, { seed, mirror, pvp: true, music: 'boss' });
  const today = new Date().toISOString().slice(0, 10); S.pvp = S.pvp || { w: 0, l: 0, day: today, paid: 0 }; if (S.pvp.day !== today) { S.pvp.day = today; S.pvp.paid = 0; }
  let coins = 0;
  if (won) { S.pvp.w++; if (S.pvp.paid < 5) { S.pvp.paid++; coins = Math.round(25 * (mirror ? A : B).reduce((a, m) => a + m.lv, 0)); S.coins += coins; S.earned = (S.earned || 0) + coins; } } else S.pvp.l++;
  save(); jingle(won ? 'victory' : 'gameover');
  const res = h('div', 'panel', `<div class="t">${won ? L('對戰勝利！', 'Duel won!') : L('對戰落敗…', 'Duel lost…')}</div>` + (coins ? `<div class="c">🪙 +${fmt(coins)}</div>` : won ? `<div class="small">${L('今天的對戰獎金已經領完了', 'No more duel prizes today')}</div>` : '')
    + `<div class="small">${L('戰績', 'Record')} ${S.pvp.w}${L('勝', 'W')} ${S.pvp.l}${L('敗', 'L')}</div>`);
  res.id = 'result'; ui.append(res);
  const row = h('div', 'row'); row.style.justifyContent = 'center'; row.style.marginTop = '12px';
  const back = h('button', 'btn', L('回到地圖', 'Back to the land')); back.onclick = () => { busy = false; fly.innerHTML = ''; home(); render(); };
  row.append(back); res.append(row);
}
// tapping another player on the land (near their picture or name): their card
{
  const cv = st.R.domElement; let down = null;
  cv.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY, performance.now()]; });
  cv.addEventListener('pointerup', (e) => {
    if (!down || busy || tab !== 'world' || !world.others || !world.others.size) return; const [x0, y0, t0] = down; down = null;
    if (Math.hypot(e.clientX - x0, e.clientY - y0) > 12 || performance.now() - t0 > 600) return;
    let best = null, bd = 56;
    for (const [id, o] of world.others) { if (!o.sp.visible) continue; for (const y of [0.4, o.sp.userData.s + 0.45]) { const p = st.screen(o.pos.clone().add(new THREE.Vector3(0, y, 0))), dd = Math.hypot(p.x - e.clientX, p.y - e.clientY); if (dd < bd) { bd = dd; best = id; } } }
    if (best) playerCard(best);
  });
}
st.onTick = (dt) => { world.update(dt, CB); paintCompass(); if (!world.paused && world.ready) { sendPos(performance.now()); if ((world.saveT = (world.saveT || 0) - dt) <= 0) { world.saveT = 5; S.pos = [world.P.x, world.P.y, world.P.z]; } } };
world.onToast = (k) => { if (k === 'lava') toast(L('好燙！回到安全的地方。', 'Hot! Back to safe ground.')); };
hooks.saved = () => NET.touch(SAVE_KEY);
window.__pd = { world, st, S, CB };   // (for tests)
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const fmt = (n) => n.toLocaleString(LANG === 'en' ? 'en-US' : 'zh-TW');
const elTag = (el) => `<span title="${ELEMENTS[el].name}">${ELEMENTS[el].icon}</span>`;
let tab = 'world', busy = false;

// ---------------------------------------------------------------- the frame: top bar, tabs, the window
function frame() {
  ui.innerHTML = '';
  const top = h('div', '', ''); top.id = 'top';
  top.append(h('div', 'panel coins', `🪙 ${fmt(S.coins)}`), h('div', 'panel pow', `${L('隊伍戰力', 'Team')} ${fmt(teamPower())}`));
  const bagB = h('button', 'mini bagb', `🎒 ${bagUsed()}/${bagSlots()}`); bagB.onclick = () => { sfx('cursor'); bagModal(); }; top.append(bagB);
  const runs = h('div', 'buffs'); runs.id = 'buffs'; top.append(runs, h('div', 'sp')); paintBuffs();
  const lang = h('button', 'mini', LANG === 'en' ? '中文' : 'EN'); lang.onclick = () => { setLang(LANG === 'en' ? 'zh' : 'en'); sfx('ok'); render(); };
  const mus = h('button', 'mini', music.on ? '♪' : '♪̸'); mus.onclick = () => { setMusic(!music.on); render(); };
  top.append(lang, mus, h('div', 'small', 'v' + (window.PD_VER || ''))); ui.append(top);
  const nav = h('div', 'panel'); nav.id = 'nav';
  for (const [id, ic, zh, en] of [['world', '🧭', '探索', 'Explore'], ['map', '🗺️', '地圖', 'Map'], ['dice', '🎲', '骰子', 'Dice'], ['shop', '🏪', '商店', 'Shop'], ['team', '🐾', '怪物', 'Monsters'], ['book', '📖', '圖鑑', 'Book'], ['online', '🌐', '線上', 'Online'], ['help', '❓', '說明', 'Help']]) {
    const b = h('button', tab === id ? 'on' : '', `<span class="i">${ic}</span>${L(zh, en)}`);
    b.onclick = () => { sfx('cursor'); if (id === 'map') { if (world.ready) mapModal(); return; } if (id === 'help') { helpModal(); return; } tab = id; world.paused = id !== 'world'; render(); }; nav.append(b);
  }
  ui.append(nav);
  const w = h('div', 'panel'); w.id = 'win'; ui.append(w); return w;
}
function toast(t) { const e = h('div', 'panel toast', t); ui.append(e); setTimeout(() => e.remove(), 1600); }
const nick = (B, m) => (m && m.nick ? esc(m.nick) : B.name);
function card(B, m, extra = '') {
  const c = h('div', 'card' + extra); c.style.setProperty('--rc', RARITY[B.ra].color);
  c.innerHTML = `<span class="ra">${B.ra}</span><span class="el">${ELEMENTS[B.el].icon}</span><img src="${art(B.id)}" loading="lazy" alt=""><div class="nm">${nick(B, m)}</div><div class="tr${TRAITS[B.trait].field ? ' f' : ''}">${traitText(B)}</div><div class="tr t2">${trait2Text(B)}</div>`
    + (m ? `<div class="stars">${'★'.repeat(m.star || 0)}</div><div class="lv">Lv ${m.lv} · ${L('戰力', 'Pow')} ${fmt(power(m))}</div>` : `<div class="lv">No.${String(B.no).padStart(3, '0')}</div>`);
  return c;
}
function modal(inner) { const m = h('div', ''); m.id = 'modal'; const p = h('div', 'panel'); p.append(inner); m.append(p); m.onclick = (e) => { if (e.target === m) m.remove(); }; ui.append(m); return m; }

// ---------------------------------------------------------------- the home scene behind the windows: the team on the current land
// the great land with the team on it (where the tamer left it)
async function home() {
  if (!world.ready) await buildWorld();
  const team = S.team.map(byUid).filter(Boolean);
  st.clearMons(); st.orbit = false; st.camT = null; st.worldZone = 'meadow'; st.show(true); st.scene.background = new THREE.Color(0x9adcff);
  if (!world.placed) { const p = world.safePlace(S.pos); world.place(p || world.start); if (!p) S.pos = null; world.placed = true; }
  // the Gate of Ghosts stands open from the start (the Eighteen Hells no longer wait for the Dragon King)
  world.openGate('hell');
  world.setTeam(team.map((m) => m.id)); world.paused = tab !== 'world'; world.reg = null; goLive();
}
// generating the land takes a few seconds the first time
async function buildWorld() {
  const o = h('div', 'panel', L('正在生成世界……', 'Building the world...')); o.style.cssText = 'position:fixed;left:50%;top:45%;transform:translate(-50%,-50%);padding:16px 26px;font-size:20px;z-index:50'; document.body.append(o);
  await new Promise((r) => setTimeout(r, 50)); await world.build(); o.remove();
}
// a new region underfoot: its name, a warning if it is far beyond the team; villages are safe
const recPower = (z) => { const Z = ZONES[z], lv = (Z.lv[0] + Z.lv[1]) / 2, ra = ['N', 'N', 'R', 'R', 'SR', 'SR', 'SSR', 'SSR', 'UR', 'UR'][ZONE_IDS.indexOf(z)], pool = folk(z).filter((m) => m.ra === ra);
  return Math.round(pool.reduce((a, B) => a + power({ id: B.id, lv, star: Z.star || 0 }), 0) / pool.length * 3 * 0.8 * (Z.might || 1)); };
function regionName(r) { const R0 = REGIONS[r]; return R0 ? R0.name[LANG === 'en' ? 1 : 0] : ''; }
function enterRegion(r) {
  const tier = TIER[r]; S.visited = S.visited || {}; const first = !S.visited[r]; S.visited[r] = 1; save();
  const pl = PLACES.find((q) => q.id === r);
  if (pl && first) { const Z = ZONES[tier || 'temple'], n = Math.round(Z.pay * 5), d = DICE_IDS[Math.min(4, Math.floor(ZONE_IDS.indexOf(tier || 'temple') / 2) + 1)]; S.coins += n; S.earned = (S.earned || 0) + n; S.free = S.free || {}; S.free[d] = (S.free[d] || 0) + 1; save(); jingle('crystal'); loot([{ coins: n }, { die: d }], `${pl.icon} ${L('發現秘境：', 'Hidden place found: ')}${regionName(r)}`); return; }
  playMusic(tier ? (ZONES[tier].music === 'field' ? 'field' : ZONES[tier].music) : 'village');
  const rp = tier ? recPower(tier) : 0, tp = teamPower();
  toast(`${first ? L('發現：', 'Found: ') : ''}${regionName(r)}${tier ? '' : L('（村莊，很安全）', ' (a village: safe)')}` + (tier && tp < rp * 0.7 ? `<br><span style="color:var(--bad)">${L(`⚠ 這裡的怪物很強（建議戰力 ${fmt(rp)}）`, `⚠ Strong monsters here (suggested power ${fmt(rp)})`)}</span>` : ''));
  if (tab === 'world') render();
}
// what a chest held, shown on a card; the land waits until it is tapped away
function loot(items, title) {
  world.paused = true; sfx('chest');
  const o = h('div', ''); o.id = 'reveal'; o.style.setProperty('--rc', '#ffd060'); o.style.setProperty('--rg', '#ffd06088');
  const c = h('div', 'panel rc', `<div class="rr">${title}</div>`);
  for (const it of items) {
    if (it.coins) c.append(h('div', 'lootrow', `<span class="li">🪙</span><span class="big">+${fmt(it.coins)}</span>`));
    if (it.die) { const D = DICE[it.die]; c.append(h('div', 'lootrow', `<span class="li die" style="background:${it.die === 'prism' ? 'linear-gradient(135deg,#ffb8e0,#b8f0ff,#c8ffb8,#fff0a0)' : '#' + new THREE.Color(D.color).getHexString()}">⚂</span><span class="big">${D.name}</span><div class="small">${L('到骰子店免費擲', 'Roll it free in the dice shop')}</div>`)); }
    if (it.mon) { const B = MON[it.mon]; c.append(h('div', 'lootmon', `<img src="${art(B.id)}" alt=""><div class="big">${B.name}</div><div style="color:${RARITY[B.ra].color}">${B.ra} · ${ELEMENTS[B.el].icon} ${ELEMENTS[B.el].name}</div><div class="small">${traitText(B)}${it.note ? ' · ' + it.note : ''}</div>`)); }
  }
  c.append(h('div', 'small', `<br>${L('點一下繼續', 'Tap to continue')}`)); o.append(c); ui.append(o);
  o.onclick = () => { o.remove(); world.paused = tab !== 'world'; render(); };
}
// a chest: coins (more with treasure and luck), sometimes a free die, sometimes a monster
function openChest(c) {
  S.opened = S.opened || {}; if (S.opened[c.id]) return; S.opened[c.id] = 1;
  const tier = c.tier || tierAt(c.pos.x, c.pos.z) || 'meadow', Z = ZONES[tier], ti = ZONE_IDS.indexOf(tier), k = Math.random(); sfx('chest');
  // the crown of a climb: many coins, and a good die or a rare monster as well (the hardest climbs better still)
  if (c.climb) {
    const n = Math.round(Z.pay * 18 * (c.hard ? 2 : 1) * (1 + teamBonus('treasure') + teamBonus('luck') * 0.5)); S.coins += n; S.earned = (S.earned || 0) + n; jingle('crystal');
    const got = [{ coins: n }];
    if (Math.random() < 0.5) { const ra = RARITIES[Math.min(4, Math.floor(ti / 2) + 2 + (c.hard ? 1 : 0))], pool = MONSTERS.filter((m) => m.ra === ra), B = pool[Math.floor(Math.random() * pool.length)], r = gain(B.id, Math.max(1, Z.lv[1])); got.push({ mon: B.id, note: r.kind === 'star' ? L('升星！等級上限 +5', 'Star up! Level cap +5') : r.kind === 'coins' ? L('已滿星，換成金幣', 'Max stars: coins') : L('新夥伴！', 'New friend!') }); }
    else { const d = DICE_IDS[Math.min(4, Math.floor(ti / 2) + 1 + (c.hard ? 1 : 0))]; S.free = S.free || {}; S.free[d] = (S.free[d] || 0) + 1; got.push({ die: d }); }
    save(); loot(got, L('🏆 登頂寶箱！', '🏆 Summit chest!')); return;
  }
  // a chest up high holds more
  const high = 1 + Math.max(0, c.pos.y - 12) / 10;
  if (k < 0.18) { const ra = RARITIES[Math.min(4, Math.floor(ti / 2) + (Math.random() < 0.3 + teamBonus('luck') ? 1 : 0))], pool = MONSTERS.filter((m) => m.ra === ra), B = pool[Math.floor(Math.random() * pool.length)], r = gain(B.id, Math.max(1, Z.lv[0]));
    loot([{ mon: B.id, note: r.kind === 'star' ? L('升星！等級上限 +5', 'Star up! Level cap +5') : r.kind === 'coins' ? L('已滿星，換成金幣', 'Max stars: coins') : L('新夥伴！', 'New friend!') }], L('寶箱', 'Chest')); jingle('crystal'); }
  else if (k < 0.33) { const d = DICE_IDS[Math.min(4, Math.floor(ti / 2) + (Math.random() < 0.25 ? 1 : 0))]; S.free = S.free || {}; S.free[d] = (S.free[d] || 0) + 1; loot([{ die: d }], L('寶箱', 'Chest')); }
  else { const n = Math.round(Z.pay * (4 + Math.random() * 5) * high * (1 + teamBonus('treasure') + teamBonus('luck') * 0.5)); S.coins += n; S.earned = (S.earned || 0) + n; loot([{ coins: n }], L('寶箱', 'Chest')); }
  save();
}
// a home stone: touched once, it can be travelled to from the map
// a portal: every region's portal in a list, the land's monster level beside it; the ones already reached (their home
// stone or portal touched) take you there at once
function portalModal(pt) {
  if (busy || tab !== 'world' || document.getElementById('modal')) return;
  touchHome(pt.home); sfx('warp');
  const box = h('div', '', `<h2>🌀 ${L('傳送門', 'Portal')}</h2><div class="small">${L('選一個目的地。去過的地方（碰過那裡的歸家石或傳送門）才能傳送。', 'Choose where to go. You can travel to places you have reached (touched their home stone or portal).')}</div>`);
  const list = h('div', ''); list.style.cssText = 'max-height:56vh;overflow:auto;margin-top:8px';
  const rows = world.portals.map((q) => { const tz = TIER[regionAt3(q.home.pos.x, q.home.pos.y, q.home.pos.z)] || tierAt(q.pos.x, q.pos.z), Z = tz ? ZONES[tz] : null; return { q, Z, lv: Z ? Z.lv[0] : 0 }; }).sort((a, b) => a.lv - b.lv);
  for (const { q, Z } of rows) {
    const open = S.homes && S.homes[q.id], here = q === pt, r = h('div', 'zone', `<div class="zn" style="font-size:16px">${q.home.name[LANG === 'en' ? 1 : 0] || q.id}${here ? L('（這裡）', ' (here)') : ''}</div><div class="small">${Z ? `${Z.name} · Lv ${Z.lv[0]}–${Z.lv[1]}` : L('村莊（沒有怪物）', 'A village (no monsters)')}</div><div class="sp"></div>`);
    r.style.cssText = 'padding:6px 10px;margin-bottom:5px;align-items:center;gap:8px' + (open ? '' : ';opacity:.5');
    const b = h('button', 'btn' + (open && !here ? '' : ' alt'), here ? '📍' : open ? L('傳送', 'Go') : '🔒'); b.style.cssText = 'padding:4px 12px;font-size:14px'; b.disabled = here || !open;
    b.onclick = () => { m.remove(); world.warpHome(q.id); S.lastHome = q.id; sfx('warp'); toast(L(`傳送到 ${q.home.name[0]}`, `Travelled to ${q.home.name[1]}`)); };
    r.append(b); list.append(r);
  }
  box.append(list); const m = modal(box);
}
function touchHome(hm) { S.homes = S.homes || {}; S.lastHome = hm.id; if (S.homes[hm.id]) return; S.homes[hm.id] = 1; save(); sfx('warp'); toast(L(`觸碰了歸家石（${hm.name[0]}）——之後可以從地圖傳送回來`, `Home stone touched (${hm.name[1]}): travel back to it from the map`)); }
// a legend on its high place: a hard fight; beaten, it joins
// (the two kings past the abyss: their court comes with the land's stars, and in the hells as many as a pack there)
function meetLegend(Lg) { if (busy) return; const Z = ZONES[Lg.tier], top = Math.max(Z.lv[1] + (Z.king || 8), 40), el = MON[Lg.id].el, kin = folk(Lg.tier), att = kin.filter((m) => m.ra === 'SSR' && m.el === el).slice(0, 2), sr = kin.filter((m) => m.ra === 'SR' && m.el === el).slice(0, 2);
  const at = (a, i, lv) => ({ uid: -1 - i, id: a ? a.id : Lg.id, lv, star: a ? Math.min(RARITY[a.ra].stars, Z.star || 0) : 0 });
  const lineup = [at(att[0], 0, top - 4), at(sr[0], 1, top - 6), { uid: -3, id: Lg.id, lv: top, star: Math.max(2, Z.star || 0), boss: true }, at(sr[1], 3, top - 6), at(att[1], 4, top - 4)];
  if (Z.folk) { const more = kin.filter((m) => m.ra === 'SSR' && m.el !== el); for (let i = 0; lineup.length < (Z.pack || 7); i++) lineup.push(at(more[(i * 5) % more.length], lineup.length, top - 6)); }
  world.paused = true; toast(L(`傳說之獸 ${MON[Lg.id].name} 出現了！`, `The legendary ${MON[Lg.id].name} appears!`)); setTimeout(() => go(Lg.tier, STAGES, { lineup, legend: Lg.id }), 900); }
// meeting wild monsters (or a guardian) on the land: a fight
function meet(w) { if (busy) return; world.paused = true; go(w.tier, w.rare || w.boss ? STAGES : w.stage || 5, w); }
// a boss has come near: a warning
world.onBoss = (w) => toast(`⚠️ ${L('附近出現了頭目', 'A boss is near')}：${MON[w.id].name} Lv ${w.lineup[2].lv}`);
function render() {
  document.body.classList.toggle('exploring', tab === 'world' && !busy);
  if (busy) return;
  const w = frame();
  ({ world: worldTab, dice: diceTab, shop: shopTab, team: teamTab, book: bookTab, online: onlineTab })[tab](w);
}

// ---------------------------------------------------------------- exploring: the land shows through; a small card says where you are
function worldTab(w) {
  w.className = 'panel clear'; const r = world.reg, tier = r ? TIER[r] : null, Z = tier ? ZONES[tier] : null;
  const hud = h('div', 'panel', `<div style="font-size:18px;color:var(--gold)">${regionName(r) || ''}${live ? `<span class="small" style="margin-left:10px">🟢 ${L('線上', 'online')} ${live.count()}</span>` : ''}</div>` + (Z ? `<div class="small">Lv ${Z.lv[0]}–${Z.lv[1]} · 🪙 ${fmt(Z.pay)}+ · ${Z.els.map(elTag).join('')}</div>` : `<div class="small">${L('村莊：沒有怪物', 'A village: no monsters')}</div>`)
    + `<div class="small">${L('操作與玩法請看下方「❓ 說明」。', 'See ❓ Help below for the controls and how to play.')}</div>`);
  hud.style.cssText = 'display:inline-block;padding:8px 12px;max-width:min(440px,92vw)';
  const row = h('div', 'row'); row.style.alignItems = 'flex-start'; row.append(hud); w.append(row);
}
// the help: how to move, how the game goes, where to explore, which element beats which, the traits, the dice
function helpModal() {
  const E = Object.keys(ELEMENTS), sec = (t, body) => `<h3 style="color:var(--gold);margin:14px 0 6px">${t}</h3>${body}`;
  const box = h('div', 'help', `<h2>${L('❓ 說明', '❓ Help')}</h2>`
    + sec(L('操作', 'Controls'), `<table><tr><th></th><th>${L('電腦', 'Computer')}</th><th>iPad</th></tr>
      <tr><td>${L('移動', 'Move')}</td><td>WASD / ←↑↓→</td><td>${L('左下搖桿', 'stick, bottom left')}</td></tr>
      <tr><td>${L('跳', 'Jump')}</td><td>${L('空白鍵', 'Space')}</td><td>⤒</td></tr>
      <tr><td>${L('奔跑／三格高跳', 'Run / high jump')}</td><td>${L('按住 Shift', 'hold Shift')}</td><td>${L('點 » 開關', 'tap » on/off')}</td></tr>
      <tr><td>${L('潛水（在水裡）', 'Dive (in water)')}</td><td>${L('按住 C', 'hold C')}</td><td>${L('按住 ⤓', 'hold ⤓')}</td></tr>
      <tr><td>${L('轉視角／縮放', 'Look / zoom')}</td><td>${L('拖曳滑鼠／滾輪', 'drag / wheel')}</td><td>${L('拖曳／雙指', 'drag / pinch')}</td></tr></table>`)
    + sec(L('怎麼玩', 'How it plays'), `<ul><li>${L('碰到野生怪物就開戰，六隻一隊自動戰鬥（野生怪物常常有七、八隻），打贏得金幣與經驗。野生怪物和你的怪物規則完全一樣，只是等級依地區而定。', 'Touch wild monsters to fight; six on a side fight by themselves (wild packs are often seven or eight); wins pay coins and experience. Wild monsters follow exactly your rules; only their levels depend on where they live.')}</li>
      <li>${L('金幣可以在「骰子」擲出新怪物（越貴越稀有，重複會升星），或在「商店」直接買。', 'Spend coins on dice (dearer dice roll rarer; duplicates gain stars) or buy in the shop.')}</li>
      <li>${L('離爐心村越遠、越高、越深，怪物越強、獎勵越多。村莊裡沒有怪物。', 'The farther from Hearthvale, the higher and the deeper, the stronger the monsters and the richer the rewards. Villages have none.')}</li>
      <li>${L('✨ 發光的稀有怪物（帶著護衛）會躲你，追上打倒就加入。⚠️ 偶爾會出現紅圈的大頭目，等級比該區高、獎勵三倍。🔗 腳下有旋轉藍色三弧圈的是「羈絆隊」：同屬性四隻或組合技搭配，比較難打。💊 商店的藥品店賣藥水（幸運、金幣、經驗、力量、護盾）、援軍號角（十分鐘內七隻上場）、鳳凰羽毛（戰鬥中復活一次）和升級糖果，放進背包 🎒 使用；背包格數可以擴充。八隻傳說之獸在最險要的地方等你；深海龍宮的東海龍王和十八層地獄的閻羅王坐在各自的王座上，非常難打（地獄要喝藥水、吹援軍號角讓七隻上場才有機會）。', '✨ Shining rare monsters (with an escort) run from you: beat one and it joins. ⚠️ Now and then a big boss with a red ring appears, above the land in level, paying triple. 🔗 A turning blue ring of three arcs marks a bonded pack: four of an element or a combo, harder to beat. 💊 The medicine shop sells potions (luck, coins, learning, power, guard), the Rally Horn (seven monsters fight for ten minutes), the Phoenix Feather (one rise from a fall in a fight) and Level Candy; they go in the bag 🎒, which can be made bigger. Eight legends wait in the hardest places; the Dragon King in the Dragon Palace Deep and King Yama in the Eighteen Hells sit on their thrones, very hard to beat (in the hells, drink the potions and blow the Rally Horn for seven on the field to stand a chance).')}</li>
      <li>${L('每塊歸家石旁有一座🌀傳送門，走進去就能傳送到其他去過的地區（也可以從地圖點歸家石傳送）；戰敗會回到最後碰過的歸家石。', 'Beside every home stone stands a 🌀 portal: step in to travel to any region you have reached (or tap a home stone on the map); beaten, you wake at the last one.')}</li></ul>`)
    + sec(L('可以探索的地方', 'Places to explore'), `<ul><li>${L('金色光柱：攀爬難關，登頂寶箱有大獎。', 'Golden beams: climbs with big prizes at the top.')}</li>`
      + PLACES.map((p) => `<li>${p.icon} <b>${regionName(p.id) || p.id}</b>：${L(p.how[0], p.how[1])}${S.visited && S.visited[p.id] ? ' ✓' : ''}</li>`).join('') + `<li>${L('第一次發現秘境會得到獎勵。', 'Finding a hidden place the first time brings a reward.')}</li></ul>`)
    + sec(L('戰鬥', 'Battles'), `<ul><li>${L('即時戰鬥：雙方在戰場上自由移動，照各自的「戰術」行動（在「怪物」裡點一隻怪物設定）。水、雷、冰、光是遠程，其他會衝上去近戰。', 'Real time: both sides move freely and act by their tactics (set them by tapping a monster under Monsters). Water, bolt, ice and light shoot from afar; the rest close in.')}</li>
      <li>${L('招式會在敵人身上留下標記（💧濕、🔥燃燒、❄️冰冷、✨聖印、🌑詛咒），下一個屬性打中標記就會「反應」：', 'Arts leave marks (💧 wet, 🔥 burning, ❄️ chilled, ✨ holy, 🌑 curse); the next element to hit a mark sets off a reaction:')}</li></ul>`
      + REACT.map(([mk, e, nm, x, ex]) => `<div>${MARK_ICON[mk]} + ${ELEMENTS[e].icon} → <b>${L(nm[0], nm[1])}</b> ×${x}${ex === 'stun' ? L('，暈眩', ', stun') : ex === 'freeze' ? L('，冰凍 2 秒', ', frozen 2 s') : ex === 'spread' ? L('，火勢蔓延', ', the fire spreads') : ex === 'blind' ? L('，目盲（攻擊變慢）', ', blinded (slower blows)') : ''}</div>`).join('')
      + `<div class="small">${L('每隻怪物有兩個技能。土會嘲諷和加護盾；草、光會補血。敵人也會用戰術和反應，搭配好屬性和站位才打得贏。', 'Every monster has two arts. Earth taunts and shields; grass and light heal. Foes use tactics and reactions too: a well-matched team wins.')}</div>`)
    + sec(L('🔗 隊伍羈絆（最重要！）', '🔗 Team bonds (the heart of it!)'), `<div class="small">${L('同屬性 2／3／4 隻會啟動全隊加成（有「共鳴」特性的算兩隻）；兩種會起反應的屬性同隊是「組合技」，那種反應傷害 +40%；五種不同屬性是「彩虹隊」。最弱的怪物帶著對的特性，也能撐起整隊。', 'Two, three or four of an element raise the whole team (one with Resonance counts twice); two elements that react together are a combo, that reaction +40%; five different elements make a rainbow. A plain monster with the right trait can carry a team.')}</div>`
      + Object.keys(SYNERGY).map((el) => `<div>${ELEMENTS[el].icon} <b>${SYNERGY[el].name}</b>（${SYNERGY[el].tiers.join(' / ')}）：${SYNERGY[el].desc.replace('{v}', '…')}</div>`).join('')
      + Object.values(COMBOS).map((C) => `<div>★ <b>${C.name}</b>：${C.els.map((e) => ELEMENTS[e].icon).join(' + ')}</div>`).join(''))
    + sec(L('特性二（幫隊伍的特性，越普通的怪物越強）', 'Second traits (team helpers; strongest on plain monsters)'), Object.values(TRAITS2).map((t) => `<div><b style="color:#ffb8e0">${t.name}</b>：${t.desc}</div>`).join(''))
    + sec(L('屬性相剋（×1.5，被剋 ×0.7）', 'Elements (×1.5 strong, ×0.7 weak)'), E.map((e) => `<div>${ELEMENTS[e].icon} ${ELEMENTS[e].name} → ${ELEMENTS[e].strong.map(elTag).join(' ') || '—'}</div>`).join(''))
    + sec(L('特性', 'Traits'), Object.values(TRAITS).map((t) => `<div><b style="color:${t.field ? 'var(--gold)' : '#9ad8ff'}">${t.name}</b>：${t.desc}</div>`).join('') + `<div class="small">${L('金色的放在隊伍裡就有效。', 'Gold ones work while in the team.')}</div>`)
    + sec(L('骰子機率', 'Dice odds'), DICE_IDS.map((d) => `<div>${DICE[d].name} 🪙${fmt(DICE[d].price)}：${DICE[d].odds.map((o, i) => (o ? `${RARITIES[i]} ${o}%` : '')).filter(Boolean).join('、')}</div>`).join('')));
  modal(box);
}
// the whole land: you, the home stones (touched ones can be travelled to), the legends, chests near by for a treasure nose
function mapModal() {
  const box = h('div', ''), img = world.mapCanvas(), S4 = 4, cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; cv.style.cssText = `display:block;margin:0 auto;width:min(100%, 640px, calc(54vh * ${img.width / img.height}));image-rendering:pixelated;border-radius:10px;touch-action:none`;
  const x = cv.getContext('2d'); x.drawImage(img, 0, 0);
  const dot = (p, col, r) => { x.beginPath(); x.arc(p.x / S4, p.z / S4, r, 0, 7); x.fillStyle = col; x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#000'; x.stroke(); };
  if (teamBonus('treasure') > 0) for (const c of world.chests) if (!S.opened || !S.opened[c.id]) if (Math.hypot(c.pos.x - world.P.x, c.pos.z - world.P.z) < 160) dot(c.pos, '#ffcc40', 2.5);
  for (const hm of world.homes) dot(hm.pos, S.homes && S.homes[hm.id] ? '#6fd8ff' : '#556070', 3.5);
  for (const Lg of world.legends) if (!S.legends || !S.legends[Lg.id]) { x.font = '14px sans-serif'; x.fillStyle = '#ff7ac8'; x.fillText('★', Lg.pos.x / S4 - 6, Lg.pos.z / S4 + 5); }
  for (const pl of PLACES) { x.font = '16px sans-serif'; x.globalAlpha = S.visited && S.visited[pl.id] ? 1 : 0.55; x.fillText(pl.icon, pl.at[0] / S4 - 8, pl.at[1] / S4 + 6); x.globalAlpha = 1; }
  dot(world.pos, '#ff4060', 5);
  // the destination: a gold pin
  if (S.wp) { const px = S.wp.x / S4, pz = S.wp.z / S4; x.beginPath(); x.moveTo(px, pz); x.lineTo(px - 6, pz - 13); x.arc(px, pz - 14, 6, Math.PI, 0); x.closePath(); x.fillStyle = '#ffd040'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#000'; x.stroke(); x.beginPath(); x.arc(px, pz - 14, 2.2, 0, 7); x.fillStyle = '#7a4a00'; x.fill(); }
  // (the way home first: on a short screen the bottom of the box can be out of sight)
  const backB = h('button', 'btn alt', L('🏠 回到爐心村', '🏠 Back to Hearthvale')); backB.style.cssText = 'float:right;padding:6px 12px;font-size:15px'; backB.onclick = () => { world.place(world.start); sfx('warp'); m.remove(); };
  box.append(backB, h('h2', '', L('世界地圖', 'World map')), cv, h('div', 'small', L('紅點是你；藍點是觸碰過的歸家石（點它傳送）；灰點是還沒去過的；粉紅★是傳說之獸；有「尋寶」特性時會標出附近的寶箱。', 'Red: you. Blue: home stones you have touched (tap one to travel). Grey: not yet. Pink ★: a legendary beast. With a Treasure Nose, nearby chests show.')), h('div', 'small', L('🕳️ 洞穴、🐚 海底、☁️⚙️ 天空：秘境（淡色的還沒發現）。', '🕳️ caves, 🐚 under the sea, ☁️⚙️ in the sky: hidden places (faint ones not yet found).')));
  cv.onclick = (e) => { const r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width * cv.width * S4, mz = (e.clientY - r.top) / r.height * cv.height * S4;
    const hm = world.homes.filter((q) => S.homes && S.homes[q.id]).sort((a, b) => Math.hypot(a.pos.x - mx, a.pos.z - mz) - Math.hypot(b.pos.x - mx, b.pos.z - mz))[0];
    if (hm && Math.hypot(hm.pos.x - mx, hm.pos.z - mz) < 40) { world.warpHome(hm.id); sfx('warp'); m.remove(); toast(L(`傳送到 ${hm.name[0]}`, `Travelled to ${hm.name[1]}`)); return; }
    // anywhere else: the destination (tapping the pin again takes it away)
    if (S.wp && Math.hypot(S.wp.x - mx, S.wp.z - mz) < 30) setWaypoint(null); else setWaypoint(Math.round(mx), Math.round(mz));
    m.remove(); mapModal(); };
  box.append(h('div', 'small', L('📍 點地圖上任何地方設定目的地，走路時上方的羅盤會指方向，遠處會有一道光柱。再點一次圖釘取消。', '📍 Tap anywhere on the map to set a destination: the compass at the top points the way, and a beam of light marks it. Tap the pin again to clear it.')));
  if (S.wp) { const cb = h('button', 'btn alt', L('取消目的地', 'Clear destination')); cb.style.marginTop = '8px'; cb.onclick = () => { setWaypoint(null); m.remove(); mapModal(); }; box.append(cb); }
  const m = modal(box);
}
// ---------------------------------------------------------------- the destination and the compass (like the open-world games)
function setWaypoint(x, z) {
  if (x == null) { S.wp = null; world.setMark(null); } else { S.wp = { x, z }; world.setMark(x, z); sfx('ok'); }
  save();
}
const compass = h('div', ''); compass.id = 'compass'; document.body.append(compass);
compass.innerHTML = '<div class="cline"></div>' + ['N', 'E', 'S', 'W'].map((d) => `<b class="cd" data-d="${d}">${d}</b>`).join('') + '<div class="cwp">◆<span></span></div>';
const DIRS = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
// how far round from straight ahead (the camera's view) a direction is: negative left, positive right
function bearing(dx, dz) { const y = world.cam.yaw, fx = Math.sin(y), fz = Math.cos(y); return Math.atan2(-dx * fz + dz * fx, dx * fx + dz * fz); }
function paintCompass() {
  const show = document.body.classList.contains('exploring') && world.ready;
  compass.style.display = show ? 'block' : 'none'; if (!show) return;
  const W = compass.clientWidth, at = (a) => W / 2 + (a / (Math.PI / 2)) * (W / 2);
  for (const e of compass.querySelectorAll('.cd')) { const [dx, dz] = DIRS[e.dataset.d], a = bearing(dx, dz); e.style.display = Math.abs(a) < Math.PI / 2 ? 'block' : 'none'; e.style.left = at(a) + 'px'; }
  const wp = compass.querySelector('.cwp');
  if (!S.wp) { wp.style.display = 'none'; return; }
  // (after a reload the beam goes up again)
  if (!world.mark) world.setMark(S.wp.x, S.wp.z);
  const dx = S.wp.x - world.P.x, dz = S.wp.z - world.P.z, d = Math.hypot(dx, dz);
  if (d < 5) { setWaypoint(null); jingle('crystal'); toast(L('📍 抵達目的地！', '📍 You have arrived!')); return; }
  const a = bearing(dx, dz), cl = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, a));
  wp.style.display = 'block'; wp.style.left = at(cl) + 'px'; wp.classList.toggle('edge', cl !== a);
  wp.firstChild.textContent = cl !== a ? (a < 0 ? '◀' : '▶') : '◆';
  wp.querySelector('span').textContent = `${Math.round(d)}m`;
}
let auto = false, spd = 1;
// a team's element bonuses and combos as little tags
function synTags(sy) {
  const els = Object.entries(sy.tier).filter(([, t]) => t).sort((a, b) => b[1] - a[1]);
  return els.map(([el, t]) => `<span class="syn" style="--c:${ELEMENTS[el].color}">${ELEMENTS[el].icon}${SYNERGY[el].name} ${'Ⅰ Ⅱ Ⅲ'.split(' ')[t - 1]}</span>`).join('')
    + sy.combos.map((k) => `<span class="syn combo">★${COMBOS[k].name}</span>`).join('') + (sy.rainbow ? `<span class="syn combo">🌈${L('彩虹', 'Rainbow')}</span>` : '');
}
// the fighting screen: the island, both sides' bars and team bonuses, the speed (and auto) buttons; resolves with the result
async function battle(z, title, team, fs, opt = {}) {
  busy = true; initAudio(); sfx('encounter'); ui.innerHTML = ''; document.body.classList.remove('exploring');
  world.paused = true; st.setLand(z); st.scene.fog = new THREE.Fog(ZONES[z].sky, 45, 110); playMusic(opt.music || 'battle');
  const hud = h('div', ''); hud.id = 'bhud'; ui.append(hud);
  const top = h('div', 'panel', title); Object.assign(top.style, { position: 'absolute', left: '50%', top: 'max(12px, env(safe-area-inset-top))', transform: 'translateX(-50%)', padding: '6px 16px', fontSize: '17px', whiteSpace: 'nowrap' }); ui.append(top);
  const ctl = h('div', ''); ctl.id = 'bctl';
  const bs = h('button', 'btn alt', `×${spd}`); bs.onclick = () => { spd = spd === 1 ? 2 : spd === 2 ? 4 : 1; bs.textContent = `×${spd}`; };
  ctl.append(bs);
  if (!opt.pvp) { const ba = h('button', 'btn alt', L('連戰', 'Auto') + (auto ? ' ✓' : '')); ba.onclick = () => { auto = !auto; ba.textContent = L('連戰', 'Auto') + (auto ? ' ✓' : ''); }; ctl.append(ba); }   // (on: back to the land and on to the next group)
  ui.append(ctl);
  const bars = new Map();
  const view = {
    speed: () => spd,
    bars(all, icons) { this._all = all; if (icons) this._icons = icons; for (const u of all) { let e = bars.get(u); if (!e) { e = h('div', 'hpb' + ((u.vside != null ? u.vside : u.side) ? ' foe' : ''), `<div>${nick(u.B, u.m)} Lv${u.m.lv}</div><div class="b"><i></i></div><div class="sh"></div><div class="hpn"></div><div class="mk"></div>`); hud.append(e); bars.set(u, e); }
      if (u.marks && this._icons) e.querySelector('.mk').textContent = Object.keys(u.marks).map((k) => this._icons[k] || '').join('');
      const p = st.screen(u.o.home.clone().add(new THREE.Vector3(0, u.o.s + 0.25, 0))); e.style.left = p.x + 'px'; e.style.top = (p.y - 30) + 'px'; e.querySelector('i').style.width = (100 * Math.max(0, u.hp) / u.max) + '%'; e.querySelector('.sh').style.width = Math.min(100, 100 * u.shield / u.max) + '%';
      e.querySelector('.hpn').textContent = `${Math.max(0, Math.ceil(u.hp))}/${u.max}`; e.style.opacity = u.hp > 0 || (u.o && u.o.alive) ? 1 : 0; } },
    num(u, n, col, note = '') { if (this._all) this.bars(this._all); const p = st.screen(u.o.home.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, u.o.s * 0.7, 0))); const e = h('div', 'num', `${n}${note ? `<small>${note}</small>` : ''}`); e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; e.style.color = col; fly.append(e); setTimeout(() => e.remove(), 950); },
    art(u, name) { const p = st.screen(u.o.home.clone().add(new THREE.Vector3(0, u.o.s + 0.7, 0))); const e = h('div', 'artn', name); e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; fly.append(e); setTimeout(() => e.remove(), 1150); },
    tag(u, t) { this.art(u, t); },
    // the bonuses each side brings, under the title
    synergy(a, b) { const row = h('div', 'synrow', `<div>${synTags(a) || ''}</div><div>${synTags(b) || ''}</div>`); ui.append(row); },
  };
  return fight(st, team, fs, view, opt);
}
async function go(z, stage, wild) {
  const team = S.team.map(byUid).filter(Boolean); if (!team.length) { toast(L('先到商店買隻怪物吧！', 'Buy a monster in the shop first!')); return; }
  S.zone = z;
  const fs = wild && wild.lineup ? wild.lineup : foes(z, stage); fs.forEach((f) => (S.seen[f.id] = 1));
  const kit = fightKit(team);
  if (kit.extra) toast(`📯 ${L('援軍', 'Rally')}：${MON[kit.extra.id].name}`);
  const won = await battle(z, `${ZONES[z].name} · ${wild && wild.boss ? '⚠️ ' + L('頭目', 'Boss') : wild && wild.rare ? '✨ ' + L('稀有', 'Rare') : wild && wild.bond ? '🔗 ' + L('羈絆隊', 'Bonded pack') : stage === STAGES ? L('守護獸', 'Guardian') : L(`第 ${stage} 戰`, `Fight ${stage}`)}`, kit.team, fs, { music: stage === STAGES ? 'boss' : 'battle', items: kit.items, revive: kit.revive, might: ZONES[z].might });
  const r = reward(z, stage, won, {}); pushScore();
  // a rare one beaten joins the team's box; a legend too (once)
  let joined = null;
  if (won && wild && wild.rare) { joined = gainExact({ id: wild.id, lv: wild.lineup.find((f) => f.boss).lv, star: 0 }); }
  if (won && wild && wild.legend) { S.legends = S.legends || {}; S.legends[wild.legend] = 1; joined = gainExact({ id: wild.legend, lv: wild.lineup.find((f) => f.boss).lv, star: 0 }); save(); }
  if (won && wild && wild.o) world.defeat(wild);
  if (won) jingle('victory'); else jingle('gameover');
  const res = h('div', 'panel', `<div class="t">${won ? L('勝利！', 'Victory!') : L('落敗…', 'Defeated…')}</div>`
    + (won ? `<div class="c">🪙 +${fmt(r.coins)}</div>` + r.ups.map(([m, n]) => `<div>${MON[m.id].name} Lv ${m.lv} <span style="color:var(--good)">▲${n}</span></div>`).join('') : `<div class="small">${L('試試別的屬性，或花金幣訓練、擲骰子找更強的夥伴。', 'Try other elements, train with coins, or roll dice for stronger friends.')}</div>`)
    + (joined ? `<div style="color:var(--gold);margin-top:6px">✨ ${MON[joined.mon.id].name} ${joined.kind === 'new' ? L('加入了你的隊伍！', 'joins you!') : L('升星！', 'star up!')}</div>` : ''));
  res.id = 'result'; ui.append(res);
  const row = h('div', 'row'); row.style.justifyContent = 'center'; row.style.marginTop = '12px';
  const back = h('button', 'btn', L('繼續探索', 'Explore on'));
  row.append(back); res.append(row);
  // back on the land: beaten, a few steps back from where it met them
  // back on the land; beaten, at the last home stone touched (or the village where it all began)
  const leave = () => { busy = false; fly.innerHTML = ''; if (!won) { if (S.lastHome) world.warpHome(S.lastHome); else world.place(world.start); toast(L('被打倒了……在歸家石旁醒來。', 'Beaten... you wake by a home stone.')); } S.pos = [world.P.x, world.P.y, world.P.z]; save(); home(); render(); };
  back.onclick = leave;
  if (auto) setTimeout(() => { if (document.body.contains(res)) leave(); }, 1400 / spd + 400);
}

// ---------------------------------------------------------------- dice
function diceTab(w) {
  w.append(h('h2', '', L('骰子店', 'Dice')), h('div', 'small', L('擲出骰子就會得到一隻怪物。越貴的骰子越容易出稀有怪物；重複的怪物會升星變強。', 'Every roll gives a monster. Dearer dice roll rarer ones more often; a duplicate raises its stars.')));
  w.append(h('div', '', '<br>'));
  const g = h('div', 'dice');
  for (const d of DICE_IDS) {
    const D = DICE[d], c = h('div', 'die'), col = '#' + new THREE.Color(D.color).getHexString();
    c.innerHTML = `<div class="cube" style="background:${d === 'prism' ? 'linear-gradient(135deg,#ffb8e0,#b8f0ff,#c8ffb8,#fff0a0)' : col}">⚂</div><div style="font-size:17px">${D.name}</div>`
      + `<div class="odds">${D.odds.map((o, i) => (o ? `<span style="color:${RARITY[RARITIES[i]].color}">${RARITIES[i]} ${o}%</span>` : '')).join('')}</div>`;
    const b = h('button', 'btn gold', `🪙 ${fmt(D.price)}`); b.disabled = S.coins < D.price; b.onclick = () => rollDie(d);
    const b10 = h('button', 'btn gold', `×10`); b10.disabled = S.coins < D.price * 10; b10.onclick = () => rollDie(d, 10); b10.style.marginLeft = '6px';
    c.append(b, b10); const fr = (S.free && S.free[d]) || 0; if (fr) { const bf = h('button', 'btn', `${L('免費', 'Free')} ×${fr}`); bf.style.cssText = 'display:block;margin:8px auto 0'; bf.onclick = () => rollDie(d, 1, true); c.append(bf); } g.append(c);
  }
  w.append(g, h('div', 'small', `<br>${L('已擲骰', 'Rolled')} ${S.rolls} · ${L('圖鑑', 'Book')} ${Object.keys(S.owned).length}/${MONSTERS.length}`));
}
async function rollDie(d, times = 1, free = false) {
  if (busy) return; initAudio(); busy = true; const D = DICE[d], got = [];
  ui.innerHTML = ''; st.clearMons(); st.orbit = false; st.look(new THREE.Vector3(0, 6.5, 8), new THREE.Vector3(0, 0.6, 0), 0.6);
  for (let i = 0; i < times; i++) {
    const r = roll(d, free); if (!r) break; got.push(r);
    const die = new Die(st, D); sfx('jump'); await die.throw(Math.min(6, r.face)); sfx('land');
    const best = RARITIES.indexOf(r.ra); st.burst(new THREE.Vector3(0, 0, 0), ['light', 'water', 'dark', 'fire', 'light'][best], { big: best >= 2 });
    if (times === 1 || best >= 3) await reveal(r, times > 1);
    die.remove();
  }
  if (times > 1) await summary(got);
  busy = false; home(); render();
}
function reveal(r, quick) {
  return new Promise((res) => {
    const B = MON[r.id], col = RARITY[r.ra].color; if (RARITIES.indexOf(r.ra) >= 3) jingle('crystal'); else sfx('chest');
    const o = h('div', ''); o.id = 'reveal'; o.style.setProperty('--rc', col); o.style.setProperty('--rg', col + '88');
    const note = r.kind === 'new' ? L('新夥伴！', 'New friend!') : r.kind === 'star' ? L(`升星！ ${'★'.repeat(r.mon.star)} 等級上限 ${capOf(r.mon)}`, `Star up! ${'★'.repeat(r.mon.star)} Level cap ${capOf(r.mon)}`) : L(`已滿星，換成 🪙${fmt(r.coins)}`, `Max stars: 🪙${fmt(r.coins)}`);
    const c = h('div', 'panel rc', `<div class="rr">${r.ra}</div><img src="${art(r.id)}" alt=""><div class="big">${B.name}</div><div class="small">${ELEMENTS[B.el].icon} ${ELEMENTS[B.el].name} · No.${String(B.no).padStart(3, '0')} · ${traitText(B)}</div>${r.lucky ? `<div style="color:#7cf29a">${L('🍀 幸運！稀有度提升', '🍀 Lucky! One rarity higher')}</div>` : ''}<div style="margin-top:8px;color:var(--gold)">${note}</div><div class="small" style="margin-top:10px">${L('點一下繼續', 'Tap to continue')}</div>`);
    o.append(c); ui.append(o); const done = () => { o.remove(); res(); }; o.onclick = done; if (quick) setTimeout(done, 1600);
  });
}
function summary(got) {
  return new Promise((res) => {
    const g = h('div', 'grid'); for (const r of got) { const c = card(MON[r.id], null); if (r.kind === 'new') c.append(h('div', 'small', `<span style="color:var(--gold)">NEW</span>`)); g.append(c); }
    const box = h('div', ''); box.append(h('h2', '', L('擲骰結果', 'Results')), g); const ok = h('button', 'btn', L('好', 'OK')); ok.style.marginTop = '10px'; box.append(ok);
    const m = modal(box); ok.onclick = () => { m.remove(); res(); };
  });
}

// ---------------------------------------------------------------- the shop
// the potions running, with the time they have left (the top bar, every second)
const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function paintBuffs() { const e = document.getElementById('buffs'); if (!e) return; e.innerHTML = running().map((r) => `<span class="buff" title="${ITEMS[r.id].name[LANG === 'en' ? 1 : 0]}">${ITEMS[r.id].icon}${mmss(r.left)}</span>`).join(''); }
setInterval(paintBuffs, 1000);
const iname = (id) => ITEMS[id].name[LANG === 'en' ? 1 : 0], idesc = (id) => ITEMS[id].desc[LANG === 'en' ? 1 : 0];
const NOBUY = { coins: ['金幣不夠', 'Not enough coins'], stack: [`一種最多帶 ${STACK} 個`, `At most ${STACK} of a kind`], full: ['背包滿了：先用掉一些，或擴充背包', 'The bag is full: use something or make it bigger'] };
function medShop(w) {
  w.append(h('h2', '', L('藥品店', 'Medicines')), h('div', 'small', L(`買來的東西放進背包（🎒 ${bagUsed()}/${bagSlots()} 格，每格一種，最多 ${STACK} 個）。點上方的 🎒 使用。`, `What you buy goes in the bag (🎒 ${bagUsed()}/${bagSlots()} slots, one kind each, up to ${STACK}). Tap 🎒 at the top to use it.`)));
  const g = h('div', 'meds');
  for (const id of ITEM_IDS) {
    const it = ITEMS[id], c = h('div', 'panel med', `<div class="mi">${it.icon}</div><div class="mt"><b>${iname(id)}</b> <span class="small">×${have(id)}</span><div class="small">${idesc(id)}</div></div>`);
    const b = h('button', 'btn gold', `🪙 ${fmt(it.price)}`); b.disabled = S.coins < it.price;
    b.onclick = () => { const why = buyItem(id); if (why) { toast(L(...NOBUY[why])); return; } sfx('chest'); toast(`${it.icon} ${iname(id)} +1`); render(); };
    c.append(b); g.append(c);
  }
  w.append(g, h('div', '', '<br>'));
}
// the bag: its slots, what is in them, using it; more slots for coins
function bagModal() {
  const box = h('div', '', `<h2>🎒 ${L('背包', 'Bag')} <span class="small">${bagUsed()}/${bagSlots()}</span></h2>`);
  const g = h('div', 'bag'), held = ITEM_IDS.filter((id) => have(id));
  for (let i = 0; i < bagSlots(); i++) {
    const id = held[i], s = h('div', 'slot' + (id ? ' full' : ''), id ? `<div class="mi">${ITEMS[id].icon}</div><div class="n">×${have(id)}</div><div class="small">${iname(id)}</div>` : '');
    if (id) s.onclick = () => { m.remove(); itemModal(id); };
    g.append(s);
  }
  box.append(g);
  const rs = running(); if (rs.length) box.append(h('div', 'small', `<br>${L('生效中：', 'Running: ')}` + rs.map((r) => `${ITEMS[r.id].icon} ${iname(r.id)} ${mmss(r.left)}`).join('　')));
  if (bagSlots() < BAG_MAX) { const x = h('button', 'btn alt', `${L('擴充背包 +2 格', 'Bigger bag +2 slots')} 🪙${fmt(expandCost())}`); x.style.marginTop = '12px'; x.disabled = S.coins < expandCost(); x.onclick = () => { if (expandBag()) { sfx('chest'); m.remove(); render(); bagModal(); } }; box.append(h('div', '', ''), x); }
  const m = modal(box);
}
function itemModal(id) {
  const it = ITEMS[id], box = h('div', '', `<h2>${it.icon} ${iname(id)} <span class="small">×${have(id)}</span></h2><div class="small">${idesc(id)}</div><br>`);
  if (it.buff) {
    const b = h('button', 'btn', L('使用', 'Use')); b.onclick = () => { if (useItem(id)) { sfx('heal'); toast(`${it.icon} ${iname(id)}！`); m.remove(); render(); } }; box.append(b);
  } else if (id === 'candy') {
    // which monster: the team first, then the strongest
    const list = [...S.mons].sort((a, b) => (S.team.includes(b.uid) - S.team.includes(a.uid)) || power(b) - power(a)), g = h('div', 'grid');
    for (const mo of list.slice(0, 24)) { const B = MON[mo.id], cap = capOf(mo), c = card(B, mo, mo.lv >= cap ? ' unseen' : ''); c.onclick = () => { if (useItem('candy', mo)) { sfx('chest'); toast(L(`${B.name} 升到 Lv ${mo.lv}！`, `${B.name} is now Lv ${mo.lv}!`)); m.remove(); render(); } else toast(L('已經是等級上限', 'Already at its cap')); }; g.append(c); }
    box.append(h('div', 'small', L('選一隻怪物：', 'Pick a monster:')), g);
  } else box.append(h('div', 'small', L('不用按：放在背包裡，戰鬥時自動生效。', 'Nothing to press: it works from the bag in a fight.')));
  const m = modal(box);
}
function shopTab(w) {
  medShop(w);
  restock(); save();
  w.append(h('h2', '', L('怪物商店', 'Monster Shop')), h('div', 'small', L('直接用金幣買怪物。每打贏五場會進新貨，也可以花錢立刻換一批。', 'Buy monsters for coins. New stock every five wins, or restock now for a fee.')));
  w.append(h('div', '', '<br>'));
  const g = h('div', 'grid');
  S.shop.forEach((it, i) => { const B = MON[it.id], c = card(B, null, it.sold ? ' unseen' : ''); const b = h('button', 'btn gold', it.sold ? L('已售出', 'Sold') : `🪙 ${fmt(it.price)}`); b.disabled = it.sold || S.coins < it.price;
    b.onclick = (e) => { e.stopPropagation(); const r = buy(i); if (r) { sfx('chest'); toast(r.kind === 'new' ? L(`${B.name} 加入了！`, `${B.name} joined!`) : r.kind === 'star' ? L(`${B.name} 升星！等級上限 ${capOf(r.mon)}`, `${B.name} star up! Level cap ${capOf(r.mon)}`) : `🪙 +${fmt(r.coins)}`); home(); render(); } };
    c.append(b); c.onclick = () => showMon(B, null); g.append(c); });
  w.append(g);
  const rb = h('button', 'btn alt', `${L('換一批', 'Restock')} 🪙${fmt(restockCost())}`); rb.style.marginTop = '12px'; rb.disabled = S.coins < restockCost();
  rb.onclick = () => { S.coins -= restockCost(); restock(true); save(); sfx('ok'); render(); }; w.append(rb);
}

// ---------------------------------------------------------------- the tamer's monsters
// the race: one of your monsters against the computer's (race.js); the land waits meanwhile
function startRace() { world.paused = true; openRace((won, again) => { render(); if (again) startRace(); else world.paused = tab !== 'world'; }); }
function teamTab(w) {
  const rb = h('button', 'btn', L('🏃 跑步練習', '🏃 Race Practice')); rb.style.cssText = 'float:right;margin-left:8px'; rb.onclick = () => { sfx('ok'); startRace(); }; w.append(rb);
  w.append(h('h2', '', L('我的怪物', 'My Monsters')), h('div', 'small', L('點怪物看詳情；可設為出戰（最多六隻）、花金幣訓練升級，或賣掉。金色特性放在隊伍裡就有效。', 'Tap one for details: put it in the team (up to six), train it with coins, or sell it. Gold traits work while in the team.')));
  w.append(synPanel(S.team.map(byUid).filter(Boolean).map((m) => m.id)));
  const tb = ['luck', 'money', 'study', 'treasure'].map((k) => [k, Math.round(teamBonus(k) * 100)]).filter(([, v]) => v);
  w.append(h('div', '', `<span style="color:var(--gold)">${L('隊伍加成', 'Team bonus')}：</span>${tb.length ? tb.map(([k, v]) => `${TRAITS[k].name} +${v}%`).join('　') : L('（無，帶幸運、招財、勤學、尋寶特性的怪物出戰就有）', '(none: bring monsters with Lucky, Wealth, Studious or Treasure Nose)')}`));
  w.append(h('div', '', '<br>'));
  const g = h('div', 'grid'), list = [...S.mons].sort((a, b) => (S.team.includes(b.uid) - S.team.includes(a.uid)) || power(b) - power(a));
  for (const m of list) { const B = MON[m.id], inT = S.team.indexOf(m.uid), c = card(B, m, inT >= 0 ? ' team' : ''); if (inT >= 0) c.dataset.t = L('出戰', 'Team') + (inT + 1); c.onclick = () => showMon(B, m); g.append(c); }
  if (!list.length) g.append(h('div', 'small', L('還沒有怪物，先去商店或骰子店吧！', 'No monsters yet: visit the shop or the dice!')));
  w.append(g);
}
// what a team brings together: each element's bonus (and how many more for the next), combos, rainbow, the helpers' second traits
function synPanel(ids) {
  const sy = teamSynergy(ids), box = h('div', 'panel synp', `<div style="color:var(--gold);font-size:17px">🔗 ${L('隊伍羈絆', 'Team bonds')} <span class="small">${ids.length}/${TEAM}</span></div>`);
  const rows = Object.entries(sy.n).sort((a, b) => b[1] - a[1]).map(([el, n]) => { const t = sy.tier[el], next = [2, 3, 4].find((k) => k > n);
    return `<div class="${t ? '' : 'off'}">${ELEMENTS[el].icon} <b style="color:${ELEMENTS[el].color}">${SYNERGY[el].name}</b> ${n}/${next || 4} ${t ? '· ' + SYNERGY[el].desc.replace('{v}', synVal(el, t)) : `<span class="small">${L(`再 ${next - n} 隻啟動`, `${next - n} more to start`)}</span>`}</div>`; });
  const combos = sy.combos.map((k) => { const C = COMBOS[k], R = REACT.find((r) => r[2][1] === C.react); return `<div>★ <b style="color:#ffd23c">${C.name}</b> ${C.els.map((e) => ELEMENTS[e].icon).join('+')} · ${L(`「${R[2][0]}」反應傷害 +40%`, `"${R[2][1]}" reactions +40%`)}</div>`; });
  const helpers = ids.map((id) => MON[id]).filter((B) => B.trait2 !== 'catalyst' && B.trait2 !== 'marker').map((B) => `<span class="small">${B.name}：${trait2Text(B)}</span>`);
  box.innerHTML += (rows.join('') || `<div class="small">${L('沒有隊伍', 'No team')}</div>`) + combos.join('') + (sy.rainbow ? `<div>🌈 <b>${L('彩虹隊', 'Rainbow')}</b> · ${L('五種屬性：全隊攻擊、防禦、生命 +10%', 'five elements: team attack, defence, health +10%')}</div>` : '')
    + (helpers.length ? `<div style="margin-top:4px">${helpers.join('　')}</div>` : '');
  return box;
}
function showMon(B, m) {
  const box = h('div', ''), s = m ? stats(m) : { hp: B.hp, atk: B.atk, def: B.def, spd: B.spd };
  const d = h('div', 'detail', `<img src="${art(B.id)}" alt=""><div><div style="font-size:24px">${nick(B, m)}${m && m.nick ? `<span class="small"> · ${B.name}</span>` : ''}</div><div class="small">${LANG === 'en' ? '' : ''}No.${String(B.no).padStart(3, '0')} · <span style="color:${RARITY[B.ra].color}">${B.ra}</span> · ${ELEMENTS[B.el].icon} ${ELEMENTS[B.el].name}</div>`
    + (m ? `<div class="stars">${'★'.repeat(m.star || 0)}${'☆'.repeat(RARITY[B.ra].stars - (m.star || 0))}</div><div>Lv ${m.lv} / ${capOf(m)}${m.lv < capOf(m) ? ` <span class="small">EXP ${m.xp}/${xpNeed(m.lv)}</span>` : ''}</div>` : '')
    + `<table><tr><td>HP</td><td>${fmt(s.hp)}</td><td>${L('攻擊', 'ATK')}</td><td>${s.atk}</td></tr><tr><td>${L('防禦', 'DEF')}</td><td>${s.def}</td><td>${L('速度', 'SPD')}</td><td>${s.spd}</td></tr></table>`
    + `<div style="margin-top:6px;color:${TRAITS[B.trait].field ? 'var(--gold)' : '#9ad8ff'}">${L('特性一', 'Trait 1')}：${traitText(B)}<div class="small">${TRAITS[B.trait].desc}${TRAITS[B.trait].field ? L('（放在隊伍裡就有效）', ' (works while in the team)') : ''}</div></div>`
    + `<div style="margin-top:4px;color:#ffb8e0">${L('特性二', 'Trait 2')}：${trait2Text(B)}<div class="small">${TRAITS2[B.trait2].desc}${B.trait2 === 'partner' ? ` (${ELEMENTS[B.pe].icon} ${ELEMENTS[B.pe].name})` : ''}</div></div>`
    + B.skills.map((k, i) => `<div style="margin-top:4px;color:#ffe27a">${L('技能', 'Art')} ${i + 1}：${SKILLS[k].name} <span class="small">⏱${SKILLS[k].cd}s</span><div class="small">${SKILLS[k].desc}</div></div>`).join('')
    + `<div class="small" style="margin-top:6px">${L('剋', 'Strong vs')} ${ELEMENTS[B.el].strong.map(elTag).join('') || '—'} · ${L('怕', 'Weak to')} ${Object.keys(ELEMENTS).filter((e) => ELEMENTS[e].strong.includes(B.el)).map(elTag).join('') || '—'}</div></div>`);
  box.append(d);
  if (m) {
    const row = h('div', 'row'); row.style.marginTop = '12px';
    const inT = S.team.includes(m.uid), t = h('button', 'btn', inT ? L('移出隊伍', 'Leave team') : L('加入隊伍', 'Join team'));
    const cap = capOf(m), tc = trainCost(m), tr = h('button', 'btn gold', m.lv >= cap ? L('已滿級', 'Max level') : `${L('訓練', 'Train')} 🪙${fmt(tc)}`); tr.disabled = m.lv >= cap || S.coins < tc;
    const sl = h('button', 'btn alt', `${L('賣掉', 'Sell')} 🪙${fmt(sellPrice(m))}`); sl.disabled = S.mons.length <= 1;
    const rn = h('button', 'btn alt', L('✏️ 改名', '✏️ Rename'));
    rn.onclick = () => { const v = prompt(L('幫牠取個名字（最多 12 個字，留空恢復原名）', 'A name for it (up to 12 letters; empty for its own)'), m.nick || ''); if (v === null) return; m.nick = v.trim().slice(0, 12) || undefined; save(); mm.remove(); render(); showMon(B, m); };
    row.append(t, tr, rn, sl); box.append(row);
    // its tactics: a preset, or each setting by itself
    const ai = aiOf(m), tac = h('div', 'tac', `<h3 style="color:var(--gold);margin:12px 0 6px">⚙️ ${L('戰術（戰鬥時自動照這樣打）', 'Tactics (how it fights by itself)')}</h3>`);
    const pr = h('div', 'row'); for (const [k, P] of Object.entries(PRESETS)) { const b = h('button', 'mini', P.name); b.style.cssText = 'padding:4px 10px;border-radius:10px;border:2px solid var(--edge2);background:rgba(40,28,74,.85)'; b.onclick = () => { m.ai = { ...P.ai }; save(); mm.remove(); showMon(B, m); }; pr.append(b); } tac.append(pr);
    for (const [k, O] of Object.entries(OPTS)) { const r = h('div', 'row'); r.style.marginTop = '6px'; const sel = h('select'); sel.style.cssText = 'font:inherit;padding:4px 8px;border-radius:8px;border:2px solid var(--edge2);background:#2a1a4a;color:#fff';
      for (const [v, nm] of Object.entries(O.opts)) { const op = new Option(L(nm[0], nm[1]), v); if (String(ai[k]) === v) op.selected = true; sel.append(op); }
      sel.onchange = () => { m.ai = { ...aiOf(m), [k]: k === 'retreat' ? +sel.value : sel.value }; save(); };
      r.append(h('span', '', O.name + '：'), sel); tac.append(r); }
    box.append(tac);
    t.onclick = () => { toggleTeam(m); sfx('ok'); mm.remove(); home(); render(); };
    tr.onclick = () => { if (train(m)) { sfx('heal'); mm.remove(); render(); showMon(B, m); } };
    sl.onclick = () => { if (confirm(L(`確定要賣掉 ${B.name}？`, `Sell ${B.name}?`)) && sell(m)) { sfx('chest'); mm.remove(); home(); render(); } };
  }
  const mm = modal(box);
}

// ---------------------------------------------------------------- the book of all 400
let bookEl = 'all';
function bookTab(w) {
  const own = Object.keys(S.owned).length, seen = Object.keys(S.seen).length;
  w.append(h('h2', '', `${L('怪物圖鑑', 'Monster Book')} ${own}/${MONSTERS.length}`), h('div', 'small', L(`見過 ${seen} 種；擁有的會顯示彩色。`, `Seen ${seen}; the ones you own are in colour.`)));
  const f = h('div', 'row'); f.style.margin = '8px 0';
  for (const e of ['all', ...Object.keys(ELEMENTS)]) { const b = h('button', 'mini', e === 'all' ? L('全部', 'All') : `${ELEMENTS[e].icon}${ELEMENTS[e].name}`); b.style.cssText = `padding:4px 10px;border-radius:10px;border:2px solid ${bookEl === e ? 'var(--gold)' : 'var(--edge2)'};background:rgba(40,28,74,.85)`; b.onclick = () => { bookEl = e; render(); }; f.append(b); }
  w.append(f);
  const g = h('div', 'grid');
  for (const B of MONSTERS) { if (bookEl !== 'all' && B.el !== bookEl) continue; const o = S.owned[B.id], s = S.seen[B.id], c = card(B, null, o ? ' seen own' : s ? ' seen' : ' unseen');
    if (!s && !o) c.querySelector('.nm').textContent = '？？？'; c.onclick = () => { if (s || o) showMon(B, S.mons.find((m) => m.id === B.id)); }; g.append(c); }
  w.append(g);
}

// ---------------------------------------------------------------- the title
function title() {
  st.setLand('meadow'); st.clearMons(); const picks = ['flicktail', 'droplet', 'sproutling', 'snowbun', 'starbit']; picks.forEach((id, i) => st.addMon(id, (i - 2) * 2, 1 + Math.abs(i - 2) * -0.4)); st.orbit = true;
  ui.innerHTML = ''; const t = h('div', ''); t.id = 'title';
  t.innerHTML = `<h1>${L('晶骰萌獸', 'Prismdice')}</h1><div class="sub">${L('Prismdice · 擲骰收集 400 隻萌獸', '晶骰萌獸 · Roll dice, collect 400 cuties')}</div><div class="small" style="position:absolute;right:12px;bottom:10px">v${window.PD_VER || ''}</div>`;
  const go1 = h('button', 'btn', hasSave() ? L('繼續', 'Continue') : L('開始冒險', 'Start'));
  go1.onclick = async () => { initAudio(); sfx('ok'); go1.disabled = true; if (!cloudDone) { go1.textContent = L('同步雲端存檔中…', 'Syncing cloud save…'); await cloudReady; } if (!load()) newGame(); start(); };
  t.append(go1);
  if (hasSave()) { const n = h('button', 'btn alt', L('重新開始', 'New game')); n.onclick = () => { if (confirm(L('要刪除存檔重新開始嗎？', 'Delete the save and start over?'))) reset(); }; t.append(n); }
  const lang = h('button', 'btn alt', LANG === 'en' ? '中文' : 'English'); lang.onclick = () => { setLang(LANG === 'en' ? 'zh' : 'en'); title(); }; t.append(lang);
  ui.append(t); playMusic('title');
}
function newGame() { S.coins = 400; S.stage = { meadow: 1 }; S.best = { meadow: 0 }; restock(true); save(); tab = 'shop'; }
function start() { tab = S.mons.length ? 'world' : 'shop'; home(); render(); if (!S.mons.length) starter(); collect(); pushScore(true); }
// the first friend, chosen from three (fire, water, grass), at level three
function starter() {
  const box = h('div', ''), g = h('div', 'grid'); g.style.gridTemplateColumns = 'repeat(3, minmax(120px, 1fr))';
  box.append(h('h2', '', L('選擇你的第一隻夥伴', 'Choose your first friend')), h('div', 'small', L('火剋草、草剋水、水剋火。之後再到商店多買幾隻，組成六隻的隊伍。', 'Fire beats grass, grass beats water, water beats fire. Then buy more in the shop for a team of six.')), h('div', '', '<br>'));
  for (const id of ['flicktail', 'droplet', 'sproutling']) { const c = card(MON[id], null); c.onclick = () => { gain(id, 3); save(); sfx('chest'); m.remove(); home(); render(); toast(L(`${MON[id].name} 成為你的夥伴！再到商店買幾隻吧。`, `${MON[id].name} joins you! Buy a few more in the shop.`)); }; g.append(c); }
  box.append(g); const m = modal(box); m.onclick = null;
}
document.addEventListener('pointerdown', () => initAudio(), { passive: true });
// online first (the lobby's account and the cloud copy of the save), then the title; a local copy simply plays offline
// 「繼續」要等雲端存檔拉下來才載入：不然先讀到這台裝置的舊存檔，一存檔就把別台（手機）較新的雲端存檔蓋掉
const cloudReady = Promise.race([NET.init(SAVE_KEY).catch(() => false), new Promise((r) => setTimeout(() => r(false), 8000))]);
let cloudDone = false;
cloudReady.then(() => { cloudDone = true; if (document.getElementById('title')) title(); });
title();
// ---------------------------------------------------------------- online: the leaderboard and the market
function pushScore(force) { const best = [...S.mons].sort((a, b) => power(b) - power(a))[0]; NET.postScore({ name: NET.myName() || L('無名馴獸師', 'Nameless tamer'), power: teamPower(), book: Object.keys(S.owned).length, wealth: S.earned || 0, ace: best ? best.id : null }, force); }
// what sold listings brought (coins, or the monster asked for), collected when the game starts and when the market opens
async function collect() {
  if (!NET.online()) return; let got;
  try { got = await NET.claim(); } catch (e) { return; }
  for (const r of got || []) { if (r.paid && r.paid.coins) { S.coins += r.paid.coins | 0; toast(L(`市集：${MON[r.mon.id].name} 賣出 🪙${fmt(r.paid.coins)}`, `Market: ${MON[r.mon.id].name} sold for 🪙${fmt(r.paid.coins)}`)); } else if (r.paid && r.paid.id && MON[r.paid.id]) { gainExact(r.paid); toast(L(`市集：換到了 ${MON[r.paid.id].name}！`, `Market: traded for ${MON[r.paid.id].name}!`)); } }
  if (got && got.length) { save(); if (!busy) render(); }
}
let onSub = 'board', boardKind = 'power';
function onlineTab(w) {
  const sub = h('div', 'row'); sub.style.marginBottom = '10px';
  for (const [k, zh, en] of [['board', '🏆 排行榜', '🏆 Leaderboard'], ['market', '🤝 交易市集', '🤝 Market']]) { const b = h('button', 'btn' + (onSub === k ? '' : ' alt'), L(zh, en)); b.onclick = () => { onSub = k; render(); }; sub.append(b); }
  w.append(sub);
  if (!NET.online()) { w.append(h('div', 'small', L('線上功能要在 ywchen0711.github.io 上玩才會開啟（排行榜、交易都需要連線）。', 'Online features work when playing on ywchen0711.github.io (the leaderboard and the market need a connection).'))); return; }
  // a name for the board and the market (the lobby's name, shared by all games)
  const nm = h('div', 'row'), inp = h('input'); inp.value = NET.myName(); inp.maxLength = 24; inp.placeholder = L('你的名字', 'Your name'); inp.style.cssText = 'font:inherit;padding:6px 10px;border-radius:10px;border:2px solid var(--edge2);background:#2a1a4a;color:#fff;width:200px';
  const ok = h('button', 'btn alt', L('儲存名字', 'Save name')); ok.onclick = () => { NET.setMyName(inp.value.trim()); pushScore(true); toast(L('名字已更新', 'Name saved')); };
  nm.append(h('span', 'small', L('名字：', 'Name: ')), inp, ok); w.append(nm, h('div', '', '<br>'));
  // the players out on the land right now: their cards, and a greeting for all
  const others = world.others ? [...world.others.entries()] : [], pv = S.pvp || { w: 0, l: 0 };
  const pl = h('div', 'panel synp', `<div style="color:var(--gold);font-size:17px">🟢 ${L('線上玩家', 'Players on the land')} ${others.length} <span class="small">· ${L('對戰戰績', 'Duels')} ${pv.w}${L('勝', 'W')} ${pv.l}${L('敗', 'L')}</span></div>`);
  for (const [id, o] of others) { const r = h('div', 'row'); r.style.alignItems = 'center'; const b = h('button', 'btn alt', L('查看／對戰', 'View / duel')); b.style.cssText = 'padding:4px 10px;font-size:14px'; b.onclick = () => playerCard(id);
    r.append(h('span', '', `👤 ${esc(o.name || '?')} <span class="small">${Math.round(o.pos.distanceTo(world.pos))} m</span>`), b); pl.append(r); }
  if (!others.length) pl.append(h('div', 'small', L('目前地圖上沒有其他玩家。有人出現時，在地圖上點他也可以打招呼或挑戰。', 'Nobody else is on the land right now. When someone is, tap them on the land to say hi or challenge them.')));
  if (live) pl.append(h('div', 'small', L('向大家打招呼：', 'Say hi to everyone:')), emoteRow());
  w.append(pl);
  (onSub === 'board' ? boardView : marketView)(w);
}
async function boardView(w) {
  const kinds = h('div', 'row'); for (const [k, zh, en] of [['power', '隊伍戰力', 'Team power'], ['book', '圖鑑收集', 'Book'], ['wealth', '累積財富', 'Wealth earned']]) { const b = h('button', 'mini', L(zh, en)); b.style.cssText = `padding:4px 12px;border-radius:10px;border:2px solid ${boardKind === k ? 'var(--gold)' : 'var(--edge2)'};background:rgba(40,28,74,.85)`; b.onclick = () => { boardKind = k; render(); }; kinds.append(b); }
  w.append(kinds); const list = h('div', '', `<br><div class="small">${L('載入中…', 'Loading…')}</div>`); w.append(list);
  pushScore(true);
  try {
    const rows = await NET.board(boardKind), me = NET.myId();
    list.innerHTML = '<br>' + (rows.length ? rows.map((r, i) => `<div class="zone" style="padding:6px 10px;margin-bottom:5px;${r.user_id === me ? 'border-color:var(--gold)' : ''}"><div style="width:36px;font-size:18px;color:${i < 3 ? 'var(--gold)' : 'var(--dim)'}">${['🥇', '🥈', '🥉'][i] || i + 1}</div>${r.ace && MON[r.ace] ? `<img src="${art(r.ace)}" style="width:40px;height:40px;object-fit:contain">` : ''}<div class="zn" style="font-size:16px">${esc(r.name || L('無名馴獸師', 'Nameless tamer'))}${r.user_id === me ? L('（你）', ' (you)') : ''}</div><div class="sp"></div><div class="pay">${boardKind === 'power' ? '⚔️ ' + fmt(r.power) : boardKind === 'book' ? '📖 ' + r.book + '/' + MONSTERS.length : '🪙 ' + fmt(r.wealth)}</div></div>`).join('') : `<div class="small">${L('還沒有人上榜，快來當第一名！', 'Nobody yet: be the first!')}</div>`);
  } catch (e) { list.innerHTML = `<br><div class="small">${L('排行榜暫時連不上。', 'The leaderboard is unreachable right now.')} (${esc(e.message)})</div>`; }
}
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const wantText = (wt) => (wt.coins ? `🪙 ${fmt(wt.coins)}` : wt.mon && MON[wt.mon] ? `${L('換', 'for')} ${MON[wt.mon].name}` : '?');
async function marketView(w) {
  await collect();
  const top = h('div', 'row'), sellB = h('button', 'btn gold', L('＋ 上架我的怪物', '+ List a monster')); sellB.onclick = listDialog; top.append(sellB, h('div', 'small', L('上架的怪物會先離開你的隊伍；有人買下時，金幣或換來的怪物會自動送到。', 'A listed monster leaves your box; when someone takes it, the coins or the monster come to you.')));
  w.append(top, h('h2', '', '<br>' + L('市集上的怪物', 'On the market')));
  const g = h('div', 'grid'); g.innerHTML = `<div class="small">${L('載入中…', 'Loading…')}</div>`; w.append(g);
  const mineBox = h('div', ''); w.append(h('h2', '', '<br>' + L('我的上架', 'My listings')), mineBox);
  try {
    const [rows, mine] = await Promise.all([NET.listings(), NET.myListings()]), me = NET.myId(); g.innerHTML = '';
    for (const r of rows) { if (!MON[r.mon.id]) continue; const B = MON[r.mon.id], c = card(B, { lv: r.mon.lv, star: r.mon.star, id: r.mon.id });
      c.append(h('div', 'small', `${esc(r.seller_name || '?')} · ${wantText(r.want)}`));
      if (r.seller !== me) { const b = h('button', 'btn gold', r.want.coins ? L('購買', 'Buy') : L('交換', 'Trade')); b.onclick = (e) => { e.stopPropagation(); take(r); }; c.append(b); }
      c.onclick = () => showMon(B, null); g.append(c); }
    if (!g.children.length) g.innerHTML = `<div class="small">${L('市集現在空空的，上架第一隻吧！', 'The market is empty: list the first one!')}</div>`;
    mineBox.innerHTML = mine.length ? '' : `<div class="small">${L('還沒有上架。', 'Nothing listed yet.')}</div>`;
    for (const r of mine) { if (!MON[r.mon.id]) continue; const row = h('div', 'zone', `<img src="${art(r.mon.id)}" style="width:48px;height:48px;object-fit:contain"><div><div class="zn" style="font-size:16px">${MON[r.mon.id].name} Lv${r.mon.lv}</div><div class="small">${wantText(r.want)} · ${r.status === 'open' ? L('上架中', 'Listed') : r.status === 'sold' ? L(`已由 ${esc(r.buyer_name || '?')} 買下`, `Taken by ${esc(r.buyer_name || '?')}`) : L('已取消', 'Cancelled')}</div></div><div class="sp"></div>`);
      if (r.status === 'open') { const b = h('button', 'btn alt', L('取消上架', 'Cancel')); b.onclick = async () => { try { const back = await NET.cancel(r.id); if (back && back.id) { gainExact(r.mon); sfx('ok'); toast(L(`${MON[r.mon.id].name} 回來了`, `${MON[r.mon.id].name} is back`)); } } catch (e) { toast(esc(e.message)); } render(); }; row.append(b); }
      mineBox.append(row); }
  } catch (e) { g.innerHTML = `<div class="small">${L('市集暫時連不上。', 'The market is unreachable right now.')} (${esc(e.message)})</div>`; }
}
// listing one of mine: for coins, or for a monster I want
function listDialog() {
  if (S.mons.length <= 1) { toast(L('至少要留一隻怪物在身邊', 'Keep at least one monster')); return; }
  const box = h('div', ''); box.append(h('h2', '', L('選擇要上架的怪物', 'Choose a monster to list')));
  const g = h('div', 'grid'); for (const m of [...S.mons].sort((a, b) => power(b) - power(a))) { const c = card(MON[m.id], m); c.onclick = () => { mm.remove(); priceDialog(m); }; g.append(c); }
  box.append(g); const mm = modal(box);
}
function priceDialog(m) {
  const B = MON[m.id], box = h('div', ''), sugg = Math.round(sellPrice(m) * 2.5);
  box.append(h('h2', '', `${L('上架', 'List')} ${B.name} Lv${m.lv} ${'★'.repeat(m.star || 0)}`));
  const coins = h('input'); coins.type = 'number'; coins.min = 1; coins.value = sugg; coins.style.cssText = 'font:inherit;padding:6px 10px;border-radius:10px;border:2px solid var(--edge2);background:#2a1a4a;color:#fff;width:160px';
  const sel = h('select'); sel.style.cssText = coins.style.cssText + ';width:240px'; sel.append(new Option(L('（用金幣賣）', '(sell for coins)'), ''));
  for (const X of MONSTERS) if (X.id !== m.id) sel.append(new Option(`${X.ra} ${X.name}`, X.id));
  const r1 = h('div', 'row'); r1.append(h('span', '', L('售價 🪙', 'Price 🪙')), coins); const r2 = h('div', 'row'); r2.style.marginTop = '8px'; r2.append(h('span', '', L('或想換', 'or trade for')), sel);
  const go2 = h('button', 'btn gold', L('上架', 'List')); go2.style.marginTop = '12px';
  go2.onclick = async () => {
    const want = sel.value ? { mon: sel.value } : { coins: Math.max(1, Math.min(1e9, parseInt(coins.value, 10) || 0)) }; go2.disabled = true;
    try { const row = await NET.list({ id: m.id, lv: m.lv, star: m.star || 0 }, want, NET.myName() || L('無名馴獸師', 'Nameless tamer')); if (row && row.id) { remove(m); sfx('chest'); toast(L('已上架！', 'Listed!')); mm.remove(); home(); render(); } }
    catch (e) { go2.disabled = false; toast(L('上架失敗：', 'Could not list: ') + esc(e.message)); }
  };
  box.append(r1, r2, go2); const mm = modal(box);
}
// taking a listing: pay the coins, or give the monster it asks for (not the last one I have)
async function take(r) {
  const B = MON[r.mon.id]; let offer;
  if (r.want.coins) { if (S.coins < r.want.coins) { toast(L('金幣不夠', 'Not enough coins')); return; } offer = { coins: r.want.coins }; }
  else { const mine = S.mons.find((x) => x.id === r.want.mon); if (!mine) { toast(L(`你沒有 ${MON[r.want.mon].name}`, `You have no ${MON[r.want.mon].name}`)); return; } if (S.mons.length <= 1) { toast(L('至少要留一隻怪物在身邊', 'Keep at least one monster')); return; } offer = { id: mine.id, lv: mine.lv, star: mine.star || 0 }; }
  if (!confirm(L(`用 ${wantText(r.want)} 換 ${B.name} Lv${r.mon.lv}？`, `Get ${B.name} Lv${r.mon.lv} for ${wantText(r.want)}?`))) return;
  try {
    const got = await NET.buy(r.id, offer, NET.myName() || L('無名馴獸師', 'Nameless tamer'));
    if (!got || got.status !== 'sold') throw new Error('gone');
    if (offer.coins) S.coins -= offer.coins; else remove(S.mons.find((x) => x.id === offer.id));
    const res = gainExact(r.mon); S.seen[r.mon.id] = 1; save(); jingle('crystal'); toast(res.kind === 'new' ? L(`${B.name} 加入了！`, `${B.name} joined!`) : L(`${B.name} 升星！`, `${B.name} star up!`)); pushScore(true);
  } catch (e) { toast(/gone/.test(e.message) ? L('來晚了，已經被別人買走', 'Too late: someone else took it') : L('交易失敗：', 'Trade failed: ') + esc(e.message)); }
  render();
}
