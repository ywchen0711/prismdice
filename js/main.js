// 晶骰萌獸 · Prismdice: buy monsters, fight with them for coins, spend the coins on dice that roll new monsters (the
// dearer the die, the rarer they come), and take a stronger team to the richer lands. Screens: the lands (fight),
// the dice, the shop, the tamer's monsters, the book of all 200. Touch first (iPad and phones), mouse and keys too.
import * as THREE from 'three';
import { L, LANG, setLang } from './i18n.js';
import { initAudio, playMusic, sfx, jingle, music, setMusic } from './audio.js';
import { MON, MONSTERS, ELEMENTS, RARITY, RARITIES, DICE, DICE_IDS, ZONES, ZONE_IDS, STAGES, art } from './data.js';
import { S, load, save, hasSave, reset, stats, power, teamPower, byUid, trainCost, sellPrice, xpNeed, roll, restock, buy, restockCost, train, sell, toggleTeam, foes, reward, zoneOpen, gain } from './game.js';
import { Stage, Die } from './stage.js';
import { fight, ARTS } from './battle.js';

const $ = (s) => document.querySelector(s);
const ui = $('#ui'), fly = $('#fly');
const st = new Stage($('#view'));
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const fmt = (n) => n.toLocaleString(LANG === 'en' ? 'en-US' : 'zh-TW');
const elTag = (el) => `<span title="${ELEMENTS[el].name}">${ELEMENTS[el].icon}</span>`;
let tab = 'zones', busy = false;

// ---------------------------------------------------------------- the frame: top bar, tabs, the window
function frame() {
  ui.innerHTML = '';
  const top = h('div', '', ''); top.id = 'top';
  top.append(h('div', 'panel coins', `🪙 ${fmt(S.coins)}`), h('div', 'panel pow', `${L('隊伍戰力', 'Team')} ${fmt(teamPower())}`), h('div', 'sp'));
  const lang = h('button', 'mini', LANG === 'en' ? '中文' : 'EN'); lang.onclick = () => { setLang(LANG === 'en' ? 'zh' : 'en'); sfx('ok'); render(); };
  const mus = h('button', 'mini', music.on ? '♪' : '♪̸'); mus.onclick = () => { setMusic(!music.on); render(); };
  top.append(lang, mus); ui.append(top);
  const nav = h('div', 'panel'); nav.id = 'nav';
  for (const [id, ic, zh, en] of [['zones', '⚔️', '出戰', 'Fight'], ['dice', '🎲', '骰子', 'Dice'], ['shop', '🏪', '商店', 'Shop'], ['team', '🐾', '我的怪物', 'Monsters'], ['book', '📖', '圖鑑', 'Book']]) {
    const b = h('button', tab === id ? 'on' : '', `<span class="i">${ic}</span>${L(zh, en)}`); b.onclick = () => { tab = id; sfx('cursor'); render(); }; nav.append(b);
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
function home() {
  st.setLand(S.zone); st.clearMons();
  const team = S.team.map(byUid).filter(Boolean); team.forEach((m, i) => st.addMon(m.id, (i - (team.length - 1) / 2) * 2.2, 1.2));
  st.orbit = true; playMusic(ZONES[S.zone].music === 'field' ? 'village' : ZONES[S.zone].music);
}

function render() {
  if (busy) return;
  const w = frame();
  ({ zones: zonesTab, dice: diceTab, shop: shopTab, team: teamTab, book: bookTab })[tab](w);
}

// ---------------------------------------------------------------- the lands
function zonesTab(w) {
  w.append(h('h2', '', L('選擇戰場', 'Choose a land')), h('div', 'small', L('打贏可得金幣；每片土地十場戰鬥，第十場是守護獸，打倒牠就能前往下一片更富饒的土地。', 'Wins pay coins. Each land has ten fights; the tenth is its guardian, and beating it opens the next, richer land.')));
  w.append(h('div', '', '<br>'));
  for (const z of ZONE_IDS) {
    const Z = ZONES[z], open = zoneOpen(z), cur = S.stage[z] || 0, best = S.best[z] || 0;
    const row = h('div', 'zone' + (open ? '' : ' locked'));
    const info = h('div', '', `<div class="zn">${Z.name}</div><div class="small">${Z.desc}</div><div class="pay">🪙 ${fmt(Z.pay)}+ · Lv ${Z.lv[0]}–${Z.lv[1]} · ${Z.els.map(elTag).join('')}</div>`);
    const pips = h('div', 'pips'); for (let i = 1; i <= STAGES; i++) pips.append(h('i', (i <= best ? 'on' : '') + (i === STAGES ? ' boss' : '')));
    info.append(pips); row.append(info, h('div', 'sp'));
    if (open) {
      const b = h('button', 'btn', cur === STAGES && best >= STAGES ? L('再戰守護獸', 'Guardian') : `${L('第', 'Fight ')}${cur}${L('戰', '')}`); b.onclick = () => go(z, cur); row.append(b);
      if (best > 0) { const r = h('button', 'btn alt', L('刷前一戰', 'Farm')); r.onclick = () => go(z, Math.max(1, Math.min(best, cur - 1) || 1)); row.append(r); }
    } else row.append(h('div', 'small', L('打倒前一片土地的守護獸開啟', 'Beat the previous guardian')));
    w.append(row);
  }
}
let auto = false, spd = 1;
async function go(z, stage) {
  const team = S.team.map(byUid).filter(Boolean); if (!team.length) { toast(L('先到商店買隻怪物吧！', 'Buy a monster in the shop first!')); return; }
  busy = true; S.zone = z; initAudio(); sfx('encounter'); ui.innerHTML = '';
  st.setLand(z); playMusic(stage === STAGES ? 'boss' : 'battle');
  const hud = h('div', ''); hud.id = 'bhud'; ui.append(hud);
  const top = h('div', 'panel', `${ZONES[z].name} · ${stage === STAGES ? L('守護獸', 'Guardian') : L(`第 ${stage} 戰`, `Fight ${stage}`)}`); Object.assign(top.style, { position: 'absolute', left: '50%', top: 'max(12px, env(safe-area-inset-top))', transform: 'translateX(-50%)', padding: '6px 16px', fontSize: '17px' }); ui.append(top);
  const ctl = h('div', ''); ctl.id = 'bctl';
  const bs = h('button', 'btn alt', `×${spd}`); bs.onclick = () => { spd = spd === 1 ? 2 : spd === 2 ? 4 : 1; bs.textContent = `×${spd}`; };
  const ba = h('button', 'btn alt', L('連戰', 'Auto') + (auto ? ' ✓' : '')); ba.onclick = () => { auto = !auto; ba.textContent = L('連戰', 'Auto') + (auto ? ' ✓' : ''); };
  ctl.append(bs, ba); ui.append(ctl);
  const fs = foes(z, stage); fs.forEach((f) => (S.seen[f.id] = 1));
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
  const r = reward(z, stage, won, {});
  if (won) jingle('victory'); else jingle('gameover');
  const res = h('div', 'panel', `<div class="t">${won ? L('勝利！', 'Victory!') : L('落敗…', 'Defeated…')}</div>`
    + (won ? `<div class="c">🪙 +${fmt(r.coins)}</div>` + r.ups.map(([m, n]) => `<div>${MON[m.id].name} Lv ${m.lv} <span style="color:var(--good)">▲${n}</span></div>`).join('') : `<div class="small">${L('試試別的屬性，或花金幣訓練、擲骰子找更強的夥伴。', 'Try other elements, train with coins, or roll dice for stronger friends.')}</div>`)
    + (r.opened ? `<div style="color:var(--edge);margin-top:6px">${L('新土地開放：', 'New land: ')}${ZONES[r.opened].name}</div>` : ''));
  res.id = 'result'; ui.append(res);
  const nextStage = won ? Math.min(STAGES, S.stage[z] || stage) : stage;
  const row = h('div', 'row'); row.style.justifyContent = 'center'; row.style.marginTop = '12px';
  const again = h('button', 'btn', won ? L('下一戰', 'Next') : L('再試一次', 'Retry')), back = h('button', 'btn alt', L('回去', 'Back'));
  row.append(again, back); res.append(row);
  const leave = () => { busy = false; fly.innerHTML = ''; home(); render(); };
  const cont = () => { busy = false; fly.innerHTML = ''; go(z, won && stage < STAGES ? nextStage : stage); };
  again.onclick = cont; back.onclick = () => { auto = false; leave(); };
  if (auto) setTimeout(() => { if (auto && document.body.contains(res)) (won ? cont : leave)(); }, 1400 / spd + 400);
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
  go1.onclick = () => { initAudio(); sfx('ok'); if (!load()) newGame(); start(); };
  t.append(go1);
  if (hasSave()) { const n = h('button', 'btn alt', L('重新開始', 'New game')); n.onclick = () => { if (confirm(L('要刪除存檔重新開始嗎？', 'Delete the save and start over?'))) reset(); }; t.append(n); }
  const lang = h('button', 'btn alt', LANG === 'en' ? '中文' : 'English'); lang.onclick = () => { setLang(LANG === 'en' ? 'zh' : 'en'); title(); }; t.append(lang);
  ui.append(t); playMusic('title');
}
function newGame() { S.coins = 400; S.stage = { meadow: 1 }; S.best = { meadow: 0 }; restock(true); save(); tab = 'shop'; }
function start() { home(); render(); if (!S.mons.length) starter(); }
// the first friend, chosen from three (fire, water, grass), at level three
function starter() {
  const box = h('div', ''), g = h('div', 'grid'); g.style.gridTemplateColumns = 'repeat(3, minmax(120px, 1fr))';
  box.append(h('h2', '', L('選擇你的第一隻夥伴', 'Choose your first friend')), h('div', 'small', L('火剋草、草剋水、水剋火。之後再到商店多買幾隻，組成三隻的隊伍。', 'Fire beats grass, grass beats water, water beats fire. Then buy more in the shop for a team of three.')), h('div', '', '<br>'));
  for (const id of ['flicktail', 'droplet', 'sproutling']) { const c = card(MON[id], null); c.onclick = () => { gain(id, 3); save(); sfx('chest'); m.remove(); home(); render(); toast(L(`${MON[id].name} 成為你的夥伴！再到商店買幾隻吧。`, `${MON[id].name} joins you! Buy a few more in the shop.`)); }; g.append(c); }
  box.append(g); const m = modal(box); m.onclick = null;
}
document.addEventListener('pointerdown', () => initAudio(), { passive: true });
title();
