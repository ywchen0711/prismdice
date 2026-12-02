// 跑步練習 · the race: one of your monsters against the computer's, down two tracks laid out the same. Pairs of gates
// stand across the track (×3 on one side, −10 on the other...): run through one and your health becomes what it
// says. Spikes, logs and rolling rocks knock health off. The more health, the faster you run. Steer with ← →, A D,
// or by dragging. First over the line wins coins.
import * as THREE from 'three';
import { L } from './i18n.js';
import { sfx, jingle } from './audio.js';
import { MON, MONSTERS, art } from './data.js?v=31';
import { S, save } from './game.js?v=31';

const TW = 6, HALF = TW / 2, LEN = 720, GAP = 10;
// how hard the computer is: which monsters it brings, how often it picks the better gate and dodges, the prize
export const LEVELS = {
  easy: { name: ['簡單', 'Easy'], ra: ['N', 'R'], smart: 0.55, prize: 200 },
  normal: { name: ['普通', 'Normal'], ra: ['R', 'SR'], smart: 0.76, prize: 600 },
  hard: { name: ['困難', 'Hard'], ra: ['SSR', 'UR'], smart: 0.93, prize: 1500 },
};
const RA_BONUS = { N: 0, R: 2, SR: 4, SSR: 6, UR: 8 };
// health to start with: a little more for rarer and higher monsters
const startHealth = (id, lv) => 20 + (RA_BONUS[MON[id].ra] || 0) + Math.floor((lv || 1) / 10);
// health to speed: grows with health, but slowly (so ×3 helps and a hundred times more does not run away)
const speedOf = (h) => 6.5 + 2.6 * Math.log(1 + h / 5);
// (never below 1: a × gate can always bring you back)
const apply = (h, [op, n]) => Math.max(1, Math.min(99999, op === '+' ? h + n : op === '-' ? h - n : op === '×' ? h * n : Math.ceil(h / n)));
const label = ([op, n]) => `${op}${n}`;
const good = ([op]) => op === '+' || op === '×';

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
// the course: alternately a pair of gates and an obstacle, the same for both tracks
function course(seed) {
  const R = rng(seed), pick = (a) => a[Math.floor(R() * a.length)], items = [];
  const GOOD = [['+', 10], ['+', 15], ['+', 20], ['+', 30], ['×', 2], ['×', 2], ['×', 3], ['×', 4]], BAD = [['-', 10], ['-', 20], ['-', 30], ['÷', 2], ['÷', 3]];
  let k = 0;
  for (let z = 45; z < LEN - 30; z += 22, k++) {
    if (k % 2 === 0) {
      const r = R(); let a, b;
      if (r < 0.6) { a = pick(GOOD); b = pick(BAD); } else if (r < 0.82) { a = pick(GOOD); do b = pick(GOOD); while (label(a) === label(b)); } else if (z > 150) { a = pick(BAD); do b = pick(BAD); while (label(a) === label(b)); } else { a = pick(GOOD); b = pick(BAD); }
      if (R() < 0.5) [a, b] = [b, a];
      items.push({ z, kind: 'gate', L: a, R: b });
    } else {
      const t = z / LEN, kind = R() < 0.4 ? 'spikes' : R() < 0.6 ? 'log' : 'rock';
      items.push({ z, kind, side: R() < 0.5 ? -1 : 1, slide: kind === 'rock' && t > 0.3, ph: R() * 6.28, dmg: kind === 'spikes' ? 0 : Math.round(10 + t * 40) });
    }
  }
  return items;
}
// where an obstacle stands across its track at a time (rolling rocks slide from side to side)
const obX = (o, t) => (o.slide ? Math.sin(t * 1.6 + o.ph) * (HALF - 1) : o.side * HALF / 2);
const obW = (o) => (o.kind === 'rock' ? 1.1 : HALF / 2 + 0.2);
// the damage an obstacle does: spikes take three tenths, logs and rocks a set amount that grows along the course
const hurt = (o, h) => (o.kind === 'spikes' ? Math.max(5, Math.round(h * 0.3)) : o.dmg);

let styled = false;
function style() {
  if (styled) return; styled = true;
  const s = document.createElement('style');
  s.textContent = `#race{position:fixed;inset:0;z-index:80;background:#9adcff;touch-action:none;user-select:none}#race canvas{display:block;width:100%;height:100%}
#race .hud{position:absolute;left:0;right:0;top:10px;display:flex;justify-content:center;gap:14px;pointer-events:none;font-size:18px}
#race .hud .panel{padding:6px 12px;display:flex;align-items:center;gap:8px}#race .hud img{width:34px;height:34px;object-fit:contain}
#race .bar{position:absolute;left:50%;top:64px;transform:translateX(-50%);width:min(70vw,420px);height:10px;border-radius:5px;background:rgba(0,0,0,.35);pointer-events:none}
#race .bar i{position:absolute;top:-4px;width:18px;height:18px;border-radius:50%;transform:translateX(-50%);border:2px solid #fff}
#race .big{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);font-size:min(22vw,140px);font-weight:900;color:#fff;text-shadow:0 4px 0 #6a3cc0,0 0 24px #000;pointer-events:none}
#race .pop{position:absolute;left:50%;top:30%;transform:translate(-50%,-50%);font-size:34px;font-weight:900;pointer-events:none;text-shadow:0 2px 0 #000;transition:opacity .5s,top .5s}
#race .quit{position:absolute;right:10px;bottom:10px}#race .hint{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);font-size:15px;opacity:.85;pointer-events:none}
#race .end{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:20px 28px;text-align:center;min-width:260px}#race .end h2{margin:0 0 8px}`;
  document.head.append(s);
}
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

// a picture of text for a gate or a health number
function textTex(text, bg, fg = '#fff', w = 256, h = 128, size = 84) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); }
  g.font = `900 ${size}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(text, w / 2, h / 2 + 4); g.fillStyle = fg; g.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// pick a monster and a level, then race. onDone(coinsWon) when the player leaves
export function openRace(onDone) {
  style();
  const box = el('div', ''); box.id = 'race'; box.style.background = 'rgba(10,8,30,.82)'; document.body.append(box);
  const pane = el('div', 'panel end'); pane.style.maxHeight = '86vh'; pane.style.overflow = 'auto'; pane.style.width = 'min(92vw,640px)'; box.append(pane);
  let mine = null, lvl = 'normal';
  const draw = () => {
    pane.innerHTML = `<h2>🏃 ${L('跑步練習', 'Race Practice')}</h2><div class="small">${L('選一隻怪物跟電腦比賽。穿過左右兩邊的門會改變體力（×3、+20、−10……），障礙物會扣體力；體力越高跑越快。用 ← → 或 A D，或在畫面上左右拖曳。', 'Pick a monster to race the computer. Gates on the left and right change your health (×3, +20, −10...); obstacles take health away; the more health, the faster you run. Steer with ← → or A D, or drag left and right.')}</div>`;
    const lv = el('div', 'row'); lv.style.cssText = 'justify-content:center;gap:8px;margin:10px 0';
    for (const [k, v] of Object.entries(LEVELS)) { const b = el('button', 'btn' + (k === lvl ? '' : ' alt'), `${L(v.name[0], v.name[1])} · 🪙${v.prize}`); b.onclick = () => { sfx('cursor'); lvl = k; draw(); }; lv.append(b); }
    pane.append(lv);
    const g = el('div', ''); g.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;justify-content:center';
    const list = [...S.mons].sort((a, b) => (b.lv || 1) - (a.lv || 1));
    for (const m of list.slice(0, 60)) {
      const B = MON[m.id], b = el('button', 'btn alt', `<img src="${art(m.id)}" style="width:52px;height:52px;object-fit:contain;display:block;margin:auto"><div style="font-size:12px">${m.nick || B.name}</div><div style="font-size:11px;opacity:.8">Lv ${m.lv} · ❤${startHealth(m.id, m.lv)}</div>`);
      b.style.cssText = 'width:86px;padding:4px;' + (mine === m ? 'outline:3px solid var(--gold)' : '');
      b.onclick = () => { sfx('cursor'); mine = m; draw(); };
      g.append(b);
    }
    if (!list.length) g.append(el('div', 'small', L('還沒有怪物。', 'No monsters yet.')));
    pane.append(g);
    const row = el('div', 'row'); row.style.cssText = 'justify-content:center;gap:10px;margin-top:12px';
    const go = el('button', 'btn', L('開跑！', 'Go!')); go.disabled = !mine; go.onclick = () => { sfx('ok'); pane.remove(); box.style.background = '#9adcff'; race(box, mine, lvl, onDone); };
    const back = el('button', 'btn alt', L('返回', 'Back')); back.onclick = () => { sfx('cancel'); box.remove(); onDone(0); };
    row.append(back, go); pane.append(row);
  };
  draw();
}

function race(box, mine, lvl, onDone) {
  const LV = LEVELS[lvl], pool = MONSTERS.filter((m) => LV.ra.includes(m.ra)), foe = pool[Math.floor(Math.random() * pool.length)];
  const foeLv = Math.max(1, (mine.lv || 1) + (lvl === 'easy' ? -5 : lvl === 'hard' ? 8 : 0));
  const items = course((Math.random() * 1e9) | 0);
  // the scene
  const canvas = el('canvas'); box.append(canvas);
  const R = new THREE.WebGLRenderer({ canvas, antialias: true }); R.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9adcff); scene.fog = new THREE.Fog(0x9adcff, 60, 150);
  const cam = new THREE.PerspectiveCamera(62, 1, 0.1, 400);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa66, 1.1)); const sun = new THREE.DirectionalLight(0xffffff, 0.9); sun.position.set(-20, 40, -10); scene.add(sun);
  const resize = () => { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; resize(); addEventListener('resize', resize);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, LEN + 300), new THREE.MeshLambertMaterial({ color: 0x7cc35a })); ground.rotation.x = -Math.PI / 2; ground.position.set(-GAP / 2, -0.02, LEN / 2); scene.add(ground);
  // the player's track in the middle of the picture, the computer's to its right (the camera looks down +z, so right is −x)
  const tracks = [0, -GAP];
  const trackM = new THREE.MeshLambertMaterial({ color: 0xe0a060 }), lineM = new THREE.MeshBasicMaterial({ color: 0xffffff }), edgeM = new THREE.MeshLambertMaterial({ color: 0xffffff });
  for (const X of tracks) {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(TW, LEN + 80), trackM); t.rotation.x = -Math.PI / 2; t.position.set(X, 0, LEN / 2 + 10); scene.add(t);
    for (let z = 0; z < LEN + 40; z += 6) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 3), lineM); d.rotation.x = -Math.PI / 2; d.position.set(X, 0.01, z); scene.add(d); }
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, LEN + 80), edgeM); e.position.set(X + s * (HALF + 0.15), 0.2, LEN / 2 + 10); scene.add(e); }
    // the finish: a chequered strip and an arch
    const ck = document.createElement('canvas'); ck.width = 64; ck.height = 8; const cg = ck.getContext('2d'); for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { cg.fillStyle = (i + j) % 2 ? '#000' : '#fff'; cg.fillRect(i * 4, j * 4, 4, 4); }
    const ckT = new THREE.CanvasTexture(ck); ckT.magFilter = THREE.NearestFilter;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(TW, 1.5), new THREE.MeshBasicMaterial({ map: ckT })); fl.rotation.x = -Math.PI / 2; fl.position.set(X, 0.02, LEN); scene.add(fl);
    const archM = new THREE.MeshLambertMaterial({ color: 0xff5a8a });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5, 0.4), archM); p.position.set(X + s * (HALF + 0.3), 2.5, LEN); scene.add(p); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(TW + 1, 1, 0.4), new THREE.MeshBasicMaterial({ map: textTex('GOAL', '#ff5a8a', '#fff', 512, 96, 70) })); top.position.set(X, 5, LEN); scene.add(top);
  }
  // trees along the outsides
  const leafM = new THREE.MeshLambertMaterial({ color: 0x3f9a4a }), trunkM = new THREE.MeshLambertMaterial({ color: 0x8a5a32});
  for (let z = -10; z < LEN + 60; z += 9) for (const x of [HALF + 4 + Math.random() * 6, -GAP - HALF - 4 - Math.random() * 6]) {
    const tr = new THREE.Group(), c = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.4, 7), leafM), s = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 1.2, 6), trunkM);
    c.position.y = 2.8; s.position.y = 0.6; tr.add(c, s); tr.position.set(x, 0, z + Math.random() * 4); scene.add(tr);
  }
  // gates and obstacles on both tracks
  const texCache = {}, gateMat = (o) => { const k = label(o); if (!texCache[k]) texCache[k] = new THREE.MeshBasicMaterial({ map: textTex(k, good(o) ? 'rgba(40,140,255,.75)' : 'rgba(240,60,70,.75)'), transparent: true }); return texCache[k]; };
  const spikeM = new THREE.MeshLambertMaterial({ color: 0x9aa0b0 }), logM = new THREE.MeshLambertMaterial({ color: 0x8a5a2a }), rockM = new THREE.MeshLambertMaterial({ color: 0x7a7a88 });
  for (const it of items) {
    it.m = [];
    for (const X of tracks) {
      if (it.kind === 'gate') {
        // one-sided panels turned to the runners coming up from behind (a box would show its text through, mirrored)
        for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(HALF - 0.25, 2.2), gateMat(s < 0 ? it.L : it.R)); p.rotation.y = Math.PI; p.position.set(X + s * HALF / 2, 1.3, it.z); scene.add(p); it.m.push(p); }
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.6, 0.2), edgeM); post.position.set(X, 1.3, it.z); scene.add(post);
      } else {
        const g = new THREE.Group();
        if (it.kind === 'spikes') for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 6), spikeM); c.position.set((i - 1.5) * 0.36, 0.45, 0); g.add(c); }
        else if (it.kind === 'log') { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, HALF / 2 + 0.6, 10), logM); c.rotation.z = Math.PI / 2; c.position.y = 0.35; g.add(c); }
        else { const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75), rockM); c.position.y = 0.7; g.add(c); }
        g.position.set(X + obX(it, 0), 0, it.z); g.userData.X = X; scene.add(g); it.m.push(g);
      }
    }
  }
  // the two runners
  const runner = (id, lv, X) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.TextureLoader().load(art(id), (t) => { t.colorSpace = THREE.SRGBColorSpace; }), transparent: true, alphaTest: 0.08 })); sp.center.set(0.5, 0.02); sp.scale.set(1.8, 1.8, 1); scene.add(sp);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false })); tag.scale.set(2.2, 1.1, 1); scene.add(tag);
    const h = startHealth(id, lv);
    return { id, X, x: 0, z: 0, h, shown: -1, stun: 0, sp, tag, done: 0, aim: 0, seen: new Set() };
  };
  const me = runner(mine.id, mine.lv, tracks[0]), cpu = runner(foe.id, foeLv, tracks[1]);
  // the HUD
  const hud = el('div', 'hud'); const meP = el('div', 'panel'), cpuP = el('div', 'panel'); hud.append(meP, cpuP); box.append(hud);
  const bar = el('div', 'bar'), dotMe = el('i'), dotCpu = el('i'); dotMe.style.background = '#4ab0ff'; dotCpu.style.background = '#ff5a6a'; bar.append(dotCpu, dotMe); box.append(bar);
  const big = el('div', 'big', '3'); box.append(big);
  const hint = el('div', 'hint panel', L('← → / A D / 拖曳 左右移動', '← → / A D / drag to steer')); box.append(hint);
  const quit = el('button', 'btn alt quit', L('離開', 'Quit')); box.append(quit);
  const paintHud = () => {
    meP.innerHTML = `<img src="${art(me.id)}"><b style="color:#7cc8ff">${L('你', 'You')}</b> ❤ ${me.h.toLocaleString()}`;
    cpuP.innerHTML = `<img src="${art(cpu.id)}"><b style="color:#ff8a8a">${L('電腦', 'CPU')}</b> ❤ ${cpu.h.toLocaleString()}`;
    dotMe.style.left = Math.min(100, me.z / LEN * 100) + '%'; dotCpu.style.left = Math.min(100, cpu.z / LEN * 100) + '%';
  };
  const pop = (text, color) => { const p = el('div', 'pop', text); p.style.color = color; box.append(p); requestAnimationFrame(() => { p.style.top = '24%'; p.style.opacity = '0'; }); setTimeout(() => p.remove(), 600); };
  // steering
  const keys = new Set(); let drag = null;
  const kd = (e) => { const k = e.key.toLowerCase(); if (['arrowleft', 'arrowright', 'a', 'd'].includes(k)) { keys.add(k); e.preventDefault(); } if (k === 'escape') finish(true); };
  const ku = (e) => keys.delete(e.key.toLowerCase());
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  canvas.addEventListener('pointerdown', (e) => { drag = { x0: e.clientX, m0: me.x }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (drag) me.x = Math.max(-HALF + 0.5, Math.min(HALF - 0.5, drag.m0 - (e.clientX - drag.x0) / Math.min(innerWidth, 700) * TW * 1.3)); });
  canvas.addEventListener('pointerup', () => { drag = null; });
  // the computer looks ahead at the next thing on its track and picks a side (well, mostly)
  const think = (u) => {
    const next = items.find((it) => it.z > u.z + 0.5 && !u.seen.has(it));
    if (!next || next.z - u.z > 16 || next.planned === u) return;
    next.planned = u; const wise = Math.random() < LV.smart;
    if (next.kind === 'gate') { const l = apply(u.h, next.L), r = apply(u.h, next.R); u.aim = ((l >= r) === wise ? -1 : 1) * HALF / 2; }
    else { const at = obX(next, T + (next.z - u.z) / speedOf(u.h)); u.aim = (wise ? -Math.sign(at || 1) : Math.sign(at || 1)) * HALF / 2; }
  };
  // passing things: through a gate, into an obstacle
  const pass = (u, z0, z1, isMe) => {
    for (const it of items) {
      if (it.z <= z0 || it.z > z1 || u.seen.has(it)) continue;
      u.seen.add(it);
      if (it.kind === 'gate') {
        const o = u.x < 0 ? it.L : it.R, before = u.h; u.h = apply(u.h, o);
        if (isMe) { pop(label(o), good(o) ? '#7cf' : '#f77'); sfx(u.h >= before ? 'ok' : 'buzz'); }
      } else if (Math.abs(u.x - obX(it, T)) < obW(it) / 2 + 0.45) {
        const d = Math.min(u.h - 1, hurt(it, u.h)); u.h -= d; u.stun = 0.5;
        if (isMe) { pop('−' + d, '#f77'); sfx('hit'); }
      }
    }
  };
  let T = 0, last = performance.now(), count = 3.2, raf = 0, over = false, winner = null, endAt = 0;
  const step = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
    if (count > 0) { count -= dt; big.textContent = count > 0.2 ? String(Math.ceil(count - 0.2)) : 'GO!'; if (count <= 0) { setTimeout(() => big.remove(), 400); hint.style.opacity = '0'; sfx('ok'); } }
    else if (!over || T < endAt) {
      // the player's steering by keys
      const dir = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
      me.x = Math.max(-HALF + 0.5, Math.min(HALF - 0.5, me.x - dir * 9 * dt));
      think(cpu); cpu.x += Math.sign(cpu.aim - cpu.x) * Math.min(Math.abs(cpu.aim - cpu.x), 7 * dt);
      for (const [u, isMe] of [[me, true], [cpu, false]]) {
        if (u.done) continue;
        const v = speedOf(u.h) * (u.stun > 0 ? 0.45 : 1); u.stun = Math.max(0, u.stun - dt);
        const z0 = u.z; u.z = Math.min(LEN, u.z + v * dt); pass(u, z0, u.z, isMe);
        if (u.z >= LEN) { u.done = T; if (!winner) { winner = u; over = true; endAt = T + 1.6; jingle(u === me ? 'victory' : 'gameover'); } }
      }
    }
    // the picture
    for (const it of items) if (it.kind !== 'gate' && it.slide) for (const g of it.m) g.position.x = g.userData.X + obX(it, T);
    for (const u of [me, cpu]) {
      const bob = count > 0 || u.done ? 0 : Math.abs(Math.sin(T * 14)) * 0.18;
      u.sp.position.set(u.X + u.x, bob, u.z); u.sp.material.opacity = u.stun > 0 && Math.floor(T * 20) % 2 ? 0.4 : 1;
      u.tag.position.set(u.X + u.x, 2.6, u.z);
      if (u.shown !== u.h) { u.shown = u.h; if (u.tag.material.map) u.tag.material.map.dispose(); u.tag.material.map = textTex(u.h.toLocaleString(), null, u === me ? '#bfe6ff' : '#ffc8c8', 256, 128, 72); u.tag.material.needsUpdate = true; u.sp.scale.setScalar(1.6 + Math.min(1.4, Math.log10(1 + u.h) * 0.35)); }
    }
    cam.position.set(me.x * 0.5 - 1.2, 5.2, me.z - 8.5); cam.lookAt(me.x * 0.3 - 2.2, 1.2, me.z + 10);
    paintHud(); R.render(scene, cam);
    // a moment after the first is over the line: the result
    if (over && T >= endAt) finish(false); else raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  function finish(quitting) {
    if (finish.done) return; finish.done = true; cancelAnimationFrame(raf);
    removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('resize', resize);
    const won = !quitting && winner === me, prize = won ? LV.prize : 0;
    if (won) { S.coins += prize; S.earned = (S.earned || 0) + prize; S.raceWins = (S.raceWins || 0) + 1; save(); }
    const close = () => { R.dispose(); scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); box.remove(); onDone(prize); };
    if (quitting) return close();
    quit.remove();
    const end = el('div', 'panel end', `<h2>${won ? L('🏆 你贏了！', '🏆 You win!') : L('😵 輸了……', '😵 You lost...')}</h2>
      <div>${L('你的體力', 'Your health')} ❤ ${me.h.toLocaleString()} · ${L('電腦', 'CPU')} ❤ ${cpu.h.toLocaleString()}</div>
      ${won ? `<div style="font-size:22px;margin:8px 0">🪙 +${prize.toLocaleString()}</div>` : `<div class="small" style="margin:8px 0">${L('挑能讓體力變多的門，避開障礙物，體力越高跑越快！', 'Pick the gates that raise your health and dodge the obstacles: more health, more speed!')}</div>`}`);
    const row = el('div', 'row'); row.style.cssText = 'justify-content:center;gap:10px;margin-top:10px';
    const again = el('button', 'btn', L('再跑一次', 'Race again')); again.onclick = () => { sfx('ok'); R.dispose(); box.remove(); onDone(prize, true); };
    const ok = el('button', 'btn alt', L('離開', 'Leave')); ok.onclick = () => { sfx('cursor'); close(); };
    row.append(ok, again); end.append(row); box.append(end);
  }
  quit.onclick = () => finish(true);
}
