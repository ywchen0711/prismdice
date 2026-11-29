// 晶骰萌獸 · Prismdice: buy monsters, fight with them for coins, spend the coins on dice that roll new monsters (the
// dearer the die, the rarer they come), and take a stronger team to the richer lands. Screens: the lands (fight),
// the dice, the shop, the tamer's monsters, the book of all 200. Touch first (iPad and phones), mouse and keys too.
import * as THREE from 'three';
import { L, LANG, setLang } from './i18n.js';
import { initAudio, playMusic, sfx, jingle, music, setMusic } from './audio.js';
import { MON, MONSTERS, ELEMENTS, RARITY, RARITIES, DICE, DICE_IDS, ZONES, ZONE_IDS, STAGES, art } from './data.js';
import { S, load, save, hasSave, reset, stats, power, teamPower, byUid, trainCost, sellPrice, xpNeed, roll, restock, buy, restockCost, train, sell, toggleTeam, foes, reward, zoneOpen, gain, gainExact, remove, hooks, SAVE_KEY } from './game.js';
import { World, zoneOf, centre } from './world.js?v=3';
import * as NET from './online.js?v=3';
import { Stage, Die, DECO } from './stage.js';
import { fight, ARTS } from './battle.js';

const $ = (s) => document.querySelector(s);
const ui = $('#ui'), fly = $('#fly');
const st = new Stage($('#view'));
const world = new World(st, DECO, art); st.worldG = world.g; world.g.visible = false;
st.onTick = (dt) => world.update(dt, meet, enterZone);
st.R.domElement.addEventListener('pointerdown', (e) => { if (!busy && tab === 'world' && !world.paused) world.tap(e); });
hooks.saved = () => NET.touch(SAVE_KEY);
window.__pd = { world, st, S };   // (for tests)
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const fmt = (n) => n.toLocaleString(LANG === 'en' ? 'en-US' : 'zh-TW');
const elTag = (el) => `<span title="${ELEMENTS[el].name}">${ELEMENTS[el].icon}</span>`;
let tab = 'world', busy = false;

// ---------------------------------------------------------------- the frame: top bar, tabs, the window
function frame() {
  ui.innerHTML = '';
  const top = h('div', '', ''); top.id = 'top';
  top.append(h('div', 'panel coins', `🪙 ${fmt(S.coins)}`), h('div', 'panel pow', `${L('隊伍戰力', 'Team')} ${fmt(teamPower())}`), h('div', 'sp'));
  const lang = h('button', 'mini', LANG === 'en' ? '中文' : 'EN'); lang.onclick = () => { setLang(LANG === 'en' ? 'zh' : 'en'); sfx('ok'); render(); };
  const mus = h('button', 'mini', music.on ? '♪' : '♪̸'); mus.onclick = () => { setMusic(!music.on); render(); };
  top.append(lang, mus); ui.append(top);
  const nav = h('div', 'panel'); nav.id = 'nav';
  for (const [id, ic, zh, en] of [['world', '🗺️', '探索', 'Explore'], ['dice', '🎲', '骰子', 'Dice'], ['shop', '🏪', '商店', 'Shop'], ['team', '🐾', '怪物', 'Monsters'], ['book', '📖', '圖鑑', 'Book'], ['online', '🌐', '線上', 'Online']]) {
    const b = h('button', tab === id ? 'on' : '', `<span class="i">${ic}</span>${L(zh, en)}`); b.onclick = () => { tab = id; sfx('cursor'); world.paused = id !== 'world'; render(); }; nav.append(b);
  }
  ui.append(nav);
  const w = h('div', 'panel'); w.id = 'win'; ui.append(w); return w;
}
function toast(t) { const e = h('div', 'panel toast', t); ui.append(e); setTimeout(() => e.remove(), 1600); }
function card(B, m, extra = '') {
  const c = h('div', 'card' + extra); c.style.setProperty('--rc', RARITY[B.ra].color);
  c.innerHTML = `<span class="ra">${B.ra}</span><span class="el">${ELEMENTS[B.el].icon}</span><img src="${art(B.id)}" loading="lazy" alt=""><div class="nm">${B.name}</div>`
    + (m ? `<div class="stars">${'★'.repeat(m.star || 0)}</div><div class="lv">Lv ${m.lv} · ${L('戰力', 'Pow')} ${fmt(power(m))}</div>` : `<div class="lv">No.${String(B.no).padStart(3, '0')}</div>`);
  return c;
}
function modal(inner) { const m = h('div', ''); m.id = 'modal'; const p = h('div', 'panel'); p.append(inner); m.append(p); m.onclick = (e) => { if (e.target === m) m.remove(); }; ui.append(m); return m; }

// ---------------------------------------------------------------- the home scene behind the windows: the team on the current land
// the open land with the team on it (the leader where the tamer left it)
function home() {
  const team = S.team.map(byUid).filter(Boolean);
  st.clearMons(); st.orbit = false; st.camT = null;
  if (S.pos) world.pos = new THREE.Vector3(S.pos[0], 0, S.pos[1]);
  world.setTeam(team.map((m) => m.id)); st.worldZone = zoneOf(world.pos) || 'meadow'; st.show(true);
  world.paused = tab !== 'world'; world.zone = null;
  playMusic(ZONES[st.worldZone].music === 'field' ? 'village' : ZONES[st.worldZone].music);
}
// a new land underfoot: its name, how strong it is, a warning if far beyond the team
const recPower = (z) => { const Z = ZONES[z], lv = (Z.lv[0] + Z.lv[1]) / 2, ra = ['N', 'N', 'R', 'R', 'SR', 'SR', 'SSR', 'SSR'][ZONE_IDS.indexOf(z)], pool = MONSTERS.filter((m) => m.ra === ra);
  return Math.round(pool.reduce((a, B) => a + power({ id: B.id, lv, star: 0 }), 0) / pool.length * 3 * 0.8); };
function enterZone(z) {
  S.visited = S.visited || {}; const first = !S.visited[z]; S.visited[z] = 1; st.worldZone = z; st.show(true); save();
  playMusic(ZONES[z].music === 'field' ? 'village' : ZONES[z].music);
  const rp = recPower(z), tp = teamPower();
  toast(`${first ? L('發現新土地：', 'New land: ') : ''}${ZONES[z].name}` + (tp < rp * 0.7 ? `<br><span style="color:var(--bad)">${L(`⚠ 這裡的怪物很強（建議戰力 ${fmt(rp)}）`, `⚠ Strong monsters here (suggested power ${fmt(rp)})`)}</span>` : ''));
  if (tab === 'world') render();
}
// meeting wild monsters (or a guardian) on the land: a fight
function meet(w) { if (busy) return; S.pos = [world.pos.x, world.pos.z]; world.paused = true; go(w.zone, w.guardian ? STAGES : w.stage, w); }
function render() {
  if (busy) return;
  const w = frame();
  ({ world: worldTab, dice: diceTab, shop: shopTab, team: teamTab, book: bookTab, online: onlineTab })[tab](w);
}

// ---------------------------------------------------------------- exploring: the land shows through; a small card says where you are
function worldTab(w) {
  w.className = 'panel clear'; const z = st.worldZone || 'meadow', Z = ZONES[z], best = S.best[z] || 0;
  const hud = h('div', 'panel', `<div style="font-size:18px;color:var(--gold)">${Z.name}</div><div class="small">Lv ${Z.lv[0]}–${Z.lv[1]} · 🪙 ${fmt(Z.pay)}+ · ${Z.els.map(elTag).join('')}${best >= STAGES ? ' · 👑' : ''}</div><div class="small">${L('點地面移動，碰到怪物就開戰；中央石台是守護獸。', 'Tap the ground to walk; touch monsters to fight. The guardian waits on the shrine.')}</div>`);
  hud.style.cssText = 'display:inline-block;padding:8px 12px;max-width:min(420px,90vw)';
  const mapB = h('button', 'btn alt', L('🗺️ 地圖・傳送', '🗺️ Map & travel')); mapB.style.marginLeft = '8px'; mapB.onclick = travel;
  const autoB = h('button', 'btn alt', L('連戰', 'Auto') + (auto ? ' ✓' : '')); autoB.style.marginLeft = '6px'; autoB.onclick = () => { auto = !auto; render(); if (auto) seek(); };
  const row = h('div', 'row'); row.style.alignItems = 'flex-start'; row.append(hud, mapB, autoB); w.append(row);
}
// the map of all eight lands: travel to any you have set foot in
function travel() {
  const box = h('div', ''); box.append(h('h2', '', L('世界地圖', 'World map')), h('div', 'small', L('可以走到任何地方；去過的土地可以直接傳送。守護獸被打倒會顯示 👑。', 'Walk anywhere; lands you have visited can be travelled to at once. 👑 marks a beaten guardian.')), h('div', '', '<br>'));
  for (const z of ZONE_IDS) {
    const Z = ZONES[z], seen = S.visited && S.visited[z], row = h('div', 'zone' + (seen ? '' : ' locked'));
    row.append(h('div', '', `<div class="zn">${Z.name} ${(S.best[z] || 0) >= STAGES ? '👑' : ''}</div><div class="small">${Z.desc}</div><div class="pay">🪙 ${fmt(Z.pay)}+ · Lv ${Z.lv[0]}–${Z.lv[1]} · ${L('建議戰力', 'Suggested')} ${fmt(recPower(z))} · ${Z.els.map(elTag).join('')}</div>`), h('div', 'sp'));
    if (seen) { const b = h('button', 'btn', L('傳送', 'Go')); b.onclick = () => { world.warp(z); m.remove(); sfx('warp'); }; row.append(b); } else row.append(h('div', 'small', L('還沒去過', 'Not visited')));
    box.append(row);
  }
  const m = modal(box);
}
// auto: walk to the nearest wild group in this land
function seek() { if (!auto || busy || tab !== 'world') return; const z = zoneOf(world.pos); const ws = world.wild.filter((x) => !x.guardian && x.zone === z).sort((a, b) => a.pos.distanceTo(world.pos) - b.pos.distanceTo(world.pos)); if (ws[0]) world.target = ws[0].pos.clone(); }
setInterval(() => { if (auto && !busy && tab === 'world' && !world.target) seek(); }, 1500);
let auto = false, spd = 1;
async function go(z, stage, wild) {
  const team = S.team.map(byUid).filter(Boolean); if (!team.length) { toast(L('先到商店買隻怪物吧！', 'Buy a monster in the shop first!')); return; }
  busy = true; S.zone = z; initAudio(); sfx('encounter'); ui.innerHTML = '';
  world.paused = true; st.setLand(z); playMusic(stage === STAGES ? 'boss' : 'battle');
  const hud = h('div', ''); hud.id = 'bhud'; ui.append(hud);
  const top = h('div', 'panel', `${ZONES[z].name} · ${stage === STAGES ? L('守護獸', 'Guardian') : L(`第 ${stage} 戰`, `Fight ${stage}`)}`); Object.assign(top.style, { position: 'absolute', left: '50%', top: 'max(12px, env(safe-area-inset-top))', transform: 'translateX(-50%)', padding: '6px 16px', fontSize: '17px' }); ui.append(top);
  const ctl = h('div', ''); ctl.id = 'bctl';
  const bs = h('button', 'btn alt', `×${spd}`); bs.onclick = () => { spd = spd === 1 ? 2 : spd === 2 ? 4 : 1; bs.textContent = `×${spd}`; };
  const ba = h('button', 'btn alt', L('連戰', 'Auto') + (auto ? ' ✓' : '')); ba.onclick = () => { auto = !auto; ba.textContent = L('連戰', 'Auto') + (auto ? ' ✓' : ''); };   // (on: back to the land and on to the next group)
  ctl.append(bs, ba); ui.append(ctl);
  const fs = wild && wild.lineup ? wild.lineup : foes(z, stage); fs.forEach((f) => (S.seen[f.id] = 1));
  const bars = new Map();
  const view = {
    speed: () => spd,
    bars(all) { for (const u of all) { let e = bars.get(u); if (!e) { e = h('div', 'hpb' + (u.side ? ' foe' : ''), `<div>${u.B.name} Lv${u.m.lv}</div><div class="b"><i></i></div><div class="sh"></div>`); hud.append(e); bars.set(u, e); }
      const p = st.screen(u.o.home.clone().add(new THREE.Vector3(0, u.o.s + 0.25, 0))); e.style.left = p.x + 'px'; e.style.top = (p.y - 30) + 'px'; e.querySelector('i').style.width = (100 * u.hp / u.max) + '%'; e.querySelector('.sh').style.width = Math.min(100, 100 * u.shield / u.max) + '%'; e.style.opacity = u.hp > 0 ? 1 : 0; } },
    num(u, n, col, note = '') { const p = st.screen(u.o.home.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, u.o.s * 0.7, 0))); const e = h('div', 'num', `${n}${note ? `<small>${note}</small>` : ''}`); e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; e.style.color = col; fly.append(e); setTimeout(() => e.remove(), 950); },
    art(u, name) { const p = st.screen(u.o.home.clone().add(new THREE.Vector3(0, u.o.s + 0.7, 0))); const e = h('div', 'artn', name); e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; fly.append(e); setTimeout(() => e.remove(), 1150); },
    tag(u, t) { this.art(u, t); },
  };
  const won = await fight(st, team, fs, view);
  const r = reward(z, stage, won, {}); if (won && wild) world.defeat(wild); pushScore();
  if (won) jingle('victory'); else jingle('gameover');
  const res = h('div', 'panel', `<div class="t">${won ? L('勝利！', 'Victory!') : L('落敗…', 'Defeated…')}</div>`
    + (won ? `<div class="c">🪙 +${fmt(r.coins)}</div>` + r.ups.map(([m, n]) => `<div>${MON[m.id].name} Lv ${m.lv} <span style="color:var(--good)">▲${n}</span></div>`).join('') : `<div class="small">${L('試試別的屬性，或花金幣訓練、擲骰子找更強的夥伴。', 'Try other elements, train with coins, or roll dice for stronger friends.')}</div>`)
    + (r.opened ? `<div style="color:var(--edge);margin-top:6px">${L('新土地開放：', 'New land: ')}${ZONES[r.opened].name}</div>` : ''));
  res.id = 'result'; ui.append(res);
  const row = h('div', 'row'); row.style.justifyContent = 'center'; row.style.marginTop = '12px';
  const back = h('button', 'btn', L('繼續探索', 'Explore on'));
  row.append(back); res.append(row);
  // back on the land: beaten, a few steps back from where it met them
  const leave = () => { busy = false; fly.innerHTML = ''; if (!won) { world.pos.add(new THREE.Vector3(0, 0, 3)); if (!world.free(world.pos.x, world.pos.z)) world.warp(zoneOf(world.pos) || 'meadow'); } S.pos = [world.pos.x, world.pos.z]; save(); home(); render(); if (!won) auto = false; else setTimeout(seek, 600); };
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
    c.append(b, b10); g.append(c);
  }
  w.append(g, h('div', 'small', `<br>${L('已擲骰', 'Rolled')} ${S.rolls} · ${L('圖鑑', 'Book')} ${Object.keys(S.owned).length}/200`));
}
async function rollDie(d, times = 1) {
  if (busy) return; initAudio(); busy = true; const D = DICE[d], got = [];
  ui.innerHTML = ''; st.clearMons(); st.orbit = false; st.look(new THREE.Vector3(0, 6.5, 8), new THREE.Vector3(0, 0.6, 0), 0.6);
  for (let i = 0; i < times; i++) {
    const r = roll(d); if (!r) break; got.push(r);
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
    const note = r.kind === 'new' ? L('新夥伴！', 'New friend!') : r.kind === 'star' ? L(`升星！ ${'★'.repeat(r.mon.star)}`, `Star up! ${'★'.repeat(r.mon.star)}`) : L(`已滿星，換成 🪙${fmt(r.coins)}`, `Max stars: 🪙${fmt(r.coins)}`);
    const c = h('div', 'panel rc', `<div class="rr">${r.ra}</div><img src="${art(r.id)}" alt=""><div class="big">${B.name}</div><div class="small">${ELEMENTS[B.el].icon} ${ELEMENTS[B.el].name} · No.${String(B.no).padStart(3, '0')}</div><div style="margin-top:8px;color:var(--gold)">${note}</div><div class="small" style="margin-top:10px">${L('點一下繼續', 'Tap to continue')}</div>`);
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
function shopTab(w) {
  restock(); save();
  w.append(h('h2', '', L('怪物商店', 'Monster Shop')), h('div', 'small', L('直接用金幣買怪物。每打贏五場會進新貨，也可以花錢立刻換一批。', 'Buy monsters for coins. New stock every five wins, or restock now for a fee.')));
  w.append(h('div', '', '<br>'));
  const g = h('div', 'grid');
  S.shop.forEach((it, i) => { const B = MON[it.id], c = card(B, null, it.sold ? ' unseen' : ''); const b = h('button', 'btn gold', it.sold ? L('已售出', 'Sold') : `🪙 ${fmt(it.price)}`); b.disabled = it.sold || S.coins < it.price;
    b.onclick = (e) => { e.stopPropagation(); const r = buy(i); if (r) { sfx('chest'); toast(r.kind === 'new' ? L(`${B.name} 加入了！`, `${B.name} joined!`) : r.kind === 'star' ? L(`${B.name} 升星！`, `${B.name} star up!`) : `🪙 +${fmt(r.coins)}`); home(); render(); } };
    c.append(b); c.onclick = () => showMon(B, null); g.append(c); });
  w.append(g);
  const rb = h('button', 'btn alt', `${L('換一批', 'Restock')} 🪙${fmt(restockCost())}`); rb.style.marginTop = '12px'; rb.disabled = S.coins < restockCost();
  rb.onclick = () => { S.coins -= restockCost(); restock(true); save(); sfx('ok'); render(); }; w.append(rb);
}

// ---------------------------------------------------------------- the tamer's monsters
function teamTab(w) {
  w.append(h('h2', '', L('我的怪物', 'My Monsters')), h('div', 'small', L('點怪物看詳情；可設為出戰（最多三隻）、花金幣訓練升級，或賣掉。', 'Tap one for details: put it in the team (up to three), train it with coins, or sell it.')));
  w.append(h('div', '', '<br>'));
  const g = h('div', 'grid'), list = [...S.mons].sort((a, b) => (S.team.includes(b.uid) - S.team.includes(a.uid)) || power(b) - power(a));
  for (const m of list) { const B = MON[m.id], inT = S.team.indexOf(m.uid), c = card(B, m, inT >= 0 ? ' team' : ''); if (inT >= 0) c.dataset.t = L('出戰', 'Team') + (inT + 1); c.onclick = () => showMon(B, m); g.append(c); }
  if (!list.length) g.append(h('div', 'small', L('還沒有怪物，先去商店或骰子店吧！', 'No monsters yet: visit the shop or the dice!')));
  w.append(g);
}
function showMon(B, m) {
  const box = h('div', ''), s = m ? stats(m) : { hp: B.hp, atk: B.atk, def: B.def, spd: B.spd }, [an] = ARTS[B.el];
  const d = h('div', 'detail', `<img src="${art(B.id)}" alt=""><div><div style="font-size:24px">${B.name}</div><div class="small">${LANG === 'en' ? '' : ''}No.${String(B.no).padStart(3, '0')} · <span style="color:${RARITY[B.ra].color}">${B.ra}</span> · ${ELEMENTS[B.el].icon} ${ELEMENTS[B.el].name}</div>`
    + (m ? `<div class="stars">${'★'.repeat(m.star || 0)}${'☆'.repeat(RARITY[B.ra].stars - (m.star || 0))}</div><div>Lv ${m.lv} / ${RARITY[B.ra].cap}${m.lv < RARITY[B.ra].cap ? ` <span class="small">EXP ${m.xp}/${xpNeed(m.lv)}</span>` : ''}</div>` : '')
    + `<table><tr><td>HP</td><td>${fmt(s.hp)}</td><td>${L('攻擊', 'ATK')}</td><td>${s.atk}</td></tr><tr><td>${L('防禦', 'DEF')}</td><td>${s.def}</td><td>${L('速度', 'SPD')}</td><td>${s.spd}</td></tr></table>`
    + `<div class="small" style="margin-top:6px">${L('招式', 'Art')}：${L(an[0], an[1])}${B.ra === 'SSR' || B.ra === 'UR' ? L('（全體）', ' (all foes)') : ''}<br>${L('剋', 'Strong vs')} ${ELEMENTS[B.el].strong.map(elTag).join('') || '—'} · ${L('怕', 'Weak to')} ${Object.keys(ELEMENTS).filter((e) => ELEMENTS[e].strong.includes(B.el)).map(elTag).join('') || '—'}</div></div>`);
  box.append(d);
  if (m) {
    const row = h('div', 'row'); row.style.marginTop = '12px';
    const inT = S.team.includes(m.uid), t = h('button', 'btn', inT ? L('移出隊伍', 'Leave team') : L('加入隊伍', 'Join team'));
    const cap = RARITY[B.ra].cap, tc = trainCost(m), tr = h('button', 'btn gold', m.lv >= cap ? L('已滿級', 'Max level') : `${L('訓練', 'Train')} 🪙${fmt(tc)}`); tr.disabled = m.lv >= cap || S.coins < tc;
    const sl = h('button', 'btn alt', `${L('賣掉', 'Sell')} 🪙${fmt(sellPrice(m))}`); sl.disabled = S.mons.length <= 1;
    row.append(t, tr, sl); box.append(row);
    t.onclick = () => { toggleTeam(m); sfx('ok'); mm.remove(); home(); render(); };
    tr.onclick = () => { if (train(m)) { sfx('heal'); mm.remove(); render(); showMon(B, m); } };
    sl.onclick = () => { if (confirm(L(`確定要賣掉 ${B.name}？`, `Sell ${B.name}?`)) && sell(m)) { sfx('chest'); mm.remove(); home(); render(); } };
  }
  const mm = modal(box);
}

// ---------------------------------------------------------------- the book of all 200
let bookEl = 'all';
function bookTab(w) {
  const own = Object.keys(S.owned).length, seen = Object.keys(S.seen).length;
  w.append(h('h2', '', `${L('怪物圖鑑', 'Monster Book')} ${own}/200`), h('div', 'small', L(`見過 ${seen} 種；擁有的會顯示彩色。`, `Seen ${seen}; the ones you own are in colour.`)));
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
  t.innerHTML = `<h1>${L('晶骰萌獸', 'Prismdice')}</h1><div class="sub">${L('Prismdice · 擲骰收集 200 隻萌獸', '晶骰萌獸 · Roll dice, collect 200 cuties')}</div>`;
  const go1 = h('button', 'btn', hasSave() ? L('繼續', 'Continue') : L('開始冒險', 'Start'));
  go1.onclick = async () => { initAudio(); sfx('ok'); go1.disabled = true; if (!load()) newGame(); start(); };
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
  box.append(h('h2', '', L('選擇你的第一隻夥伴', 'Choose your first friend')), h('div', 'small', L('火剋草、草剋水、水剋火。之後再到商店多買幾隻，組成三隻的隊伍。', 'Fire beats grass, grass beats water, water beats fire. Then buy more in the shop for a team of three.')), h('div', '', '<br>'));
  for (const id of ['flicktail', 'droplet', 'sproutling']) { const c = card(MON[id], null); c.onclick = () => { gain(id, 3); save(); sfx('chest'); m.remove(); home(); render(); toast(L(`${MON[id].name} 成為你的夥伴！再到商店買幾隻吧。`, `${MON[id].name} joins you! Buy a few more in the shop.`)); }; g.append(c); }
  box.append(g); const m = modal(box); m.onclick = null;
}
document.addEventListener('pointerdown', () => initAudio(), { passive: true });
// online first (the lobby's account and the cloud copy of the save), then the title; a local copy simply plays offline
NET.init(SAVE_KEY).then(() => { if (document.getElementById('title')) title(); });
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
  (onSub === 'board' ? boardView : marketView)(w);
}
async function boardView(w) {
  const kinds = h('div', 'row'); for (const [k, zh, en] of [['power', '隊伍戰力', 'Team power'], ['book', '圖鑑收集', 'Book'], ['wealth', '累積財富', 'Wealth earned']]) { const b = h('button', 'mini', L(zh, en)); b.style.cssText = `padding:4px 12px;border-radius:10px;border:2px solid ${boardKind === k ? 'var(--gold)' : 'var(--edge2)'};background:rgba(40,28,74,.85)`; b.onclick = () => { boardKind = k; render(); }; kinds.append(b); }
  w.append(kinds); const list = h('div', '', `<br><div class="small">${L('載入中…', 'Loading…')}</div>`); w.append(list);
  pushScore(true);
  try {
    const rows = await NET.board(boardKind), me = NET.myId();
    list.innerHTML = '<br>' + (rows.length ? rows.map((r, i) => `<div class="zone" style="padding:6px 10px;margin-bottom:5px;${r.user_id === me ? 'border-color:var(--gold)' : ''}"><div style="width:36px;font-size:18px;color:${i < 3 ? 'var(--gold)' : 'var(--dim)'}">${['🥇', '🥈', '🥉'][i] || i + 1}</div>${r.ace && MON[r.ace] ? `<img src="${art(r.ace)}" style="width:40px;height:40px;object-fit:contain">` : ''}<div class="zn" style="font-size:16px">${esc(r.name || L('無名馴獸師', 'Nameless tamer'))}${r.user_id === me ? L('（你）', ' (you)') : ''}</div><div class="sp"></div><div class="pay">${boardKind === 'power' ? '⚔️ ' + fmt(r.power) : boardKind === 'book' ? '📖 ' + r.book + '/200' : '🪙 ' + fmt(r.wealth)}</div></div>`).join('') : `<div class="small">${L('還沒有人上榜，快來當第一名！', 'Nobody yet: be the first!')}</div>`);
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
