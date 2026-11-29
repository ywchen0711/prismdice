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
