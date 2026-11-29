// Online: the lobby's sign-in (one account for every game on the site; a guest is an anonymous user), the cloud copy
// of the save, the leaderboard and the monster market (supabase/prismdice.sql). Played anywhere else (a local copy),
// all of this quietly stays off.
const SB = 'https://usoavddhglpbdpwwxium.supabase.co', KEY = 'sb_publishable_HbbsnjG0GTwzfRgKyx1Aqg__JUOb24B';   // (publishable: rows are guarded by RLS)
let cloud = null;
export const online = () => !!cloud;
export async function init(saveKey) {
  try { cloud = await import('/save.js'); if (!(await cloud.ensure())) { cloud = null; return false; } } catch (e) { cloud = null; return false; }
  try { return await cloud.pull('prismdice', saveKey); } catch (e) { return false; }
}
export const touch = (saveKey) => { try { cloud && cloud.touch('prismdice', saveKey); } catch (e) { /* offline */ } };
export const myId = () => (cloud ? cloud.userId() : null);
export function myName() { try { return (JSON.parse(localStorage.getItem('hub.name')) || '').slice(0, 24); } catch (e) { return ''; } }
export function setMyName(n) { try { localStorage.setItem('hub.name', JSON.stringify(String(n).slice(0, 24))); } catch (e) { /* */ } }
async function rest(path, opt = {}) {
  if (!cloud) throw new Error('offline');
  const t = await cloud.token(), r = await fetch(SB + '/rest/v1/' + path, { ...opt, headers: { apikey: KEY, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
  const txt = await r.text(); let d = null; try { d = txt ? JSON.parse(txt) : null; } catch (e) { d = txt; }
  if (!r.ok) { const e = new Error((d && (d.message || d.hint)) || 'http ' + r.status); e.code = d && d.code; e.status = r.status; throw e; }
  return d;
}
const rpc = (fn, args) => rest('rpc/' + fn, { method: 'POST', body: JSON.stringify(args || {}) });
// ---------------------------------------------------------------- the leaderboard
let lastPost = 0;
export async function postScore(row, force = false) {
  if (!cloud || (!force && Date.now() - lastPost < 45000)) return; lastPost = Date.now();
  try { await rest('prismdice_players?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ user_id: myId(), ...row, updated_at: new Date().toISOString() }) }); } catch (e) { /* next time */ }
}
export const board = (kind) => rest(`prismdice_players?select=user_id,name,power,book,wealth,ace&order=${kind}.desc&limit=50`);
// ---------------------------------------------------------------- the market
export const listings = () => rest('prismdice_market?select=*&status=eq.open&order=created_at.desc&limit=80');
export const myListings = () => rest(`prismdice_market?select=*&seller=eq.${myId()}&order=created_at.desc&limit=40`);
export const list = (mon, want, name) => rest('prismdice_market', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ seller: myId(), seller_name: name, mon, want }) }).then((d) => d && d[0]);
export const buy = (id, offer, name) => rpc('prismdice_buy', { lid: id, offer, bname: name });
export const claim = () => rpc('prismdice_claim');
export const cancel = (id) => rpc('prismdice_cancel', { lid: id });

// ---------------------------------------------------------------- the others on the land, live (a broadcast channel; nothing stored)
// each player sends where they are a few times a second; presence says who is here and when they leave
export async function joinWorld(on) {
  if (!cloud) return null;
  try {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
    const sb = createClient(SB, KEY, { auth: { persistSession: false, autoRefreshToken: false }, realtime: { params: { eventsPerSecond: 12 } } });
    sb.realtime.setAuth(await cloud.token());
    const ch = sb.channel('prismdice-world', { config: { broadcast: { self: false }, presence: { key: myId() } } });
    ch.on('broadcast', { event: 'pos' }, ({ payload }) => payload && payload.id !== myId() && on.pos(payload));
    // greetings and duels: to everyone, or to one player (to)
    for (const ev of ['emote', 'duel', 'duelok', 'duelno']) ch.on('broadcast', { event: ev }, ({ payload }) => payload && payload.id !== myId() && (!payload.to || payload.to === myId()) && on[ev] && on[ev](payload));
    ch.on('presence', { event: 'leave' }, ({ key }) => on.leave(key));
    await new Promise((res) => ch.subscribe((s) => { if (s === 'SUBSCRIBED') res(); }));
    await ch.track({ at: Date.now() });
    // the token runs out after an hour: renew it now and then
    setInterval(async () => { try { sb.realtime.setAuth(await cloud.token()); } catch (e) { /* next time */ } }, 20 * 60000);
    const emit = (event, p) => ch.send({ type: 'broadcast', event, payload: { ...p, id: myId() } });
    return { send: (p) => emit('pos', p), emit, count: () => Object.keys(ch.presenceState()).length };
  } catch (e) { return null; }
}
