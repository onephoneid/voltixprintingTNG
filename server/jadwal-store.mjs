// Jadwal postingan Instagram & TikTok (dashboard /admin/jadwal).
// Akun yang tersambung + daftar jadwal disimpan terenkripsi di Vercel Blob (jadwal/state.json).
// Instagram: Instagram API with Instagram Login (akun Profesional/Creator).
// TikTok: Content Posting API, Direct Post. Sebelum app lolos audit TikTok, hanya bisa SELF_ONLY (privat).
import {createHash, createHmac, createCipheriv, createDecipheriv, randomBytes, timingSafeEqual} from 'node:crypto';
import {put, get} from '@vercel/blob';

export const GRAPH = 'https://graph.instagram.com/v23.0';
const STATE = 'jadwal/state.json';
const DAY = 86400000;

export const env = () => ({
  blob: process.env.BLOB_READ_WRITE_TOKEN || '',
  pin: String(process.env.JADWAL_PIN || '').trim(),
  igId: String(process.env.IG_APP_ID || '').trim(),
  igSecret: String(process.env.IG_APP_SECRET || '').trim(),
  ttKey: String(process.env.TIKTOK_CLIENT_KEY || '').trim(),
  ttSecret: String(process.env.TIKTOK_CLIENT_SECRET || '').trim(),
  cron: String(process.env.CRON_SECRET || '').trim(),
  base: String(process.env.JADWAL_BASE_URL || '').trim().replace(/\/+$/, ''),
  memory: process.env.VOLTIX_JADWAL_MEMORY === '1'
});
const h = v => createHash('sha256').update(String(v == null ? '' : v)).digest();
const same = (a, b) => timingSafeEqual(h(a), h(b));
export const pinOk = p => { const e = env().pin; return e.length >= 6 && same(String(p || ''), e); };
export const cronOk = req => { const c = env().cron; return c.length >= 8 && same(req.headers.get('authorization') || '', 'Bearer ' + c); };
export function status() {
  const e = env();
  return {pin: e.pin.length >= 6, storage: !!e.blob || e.memory, instagram: !!(e.igId && e.igSecret), tiktok: !!(e.ttKey && e.ttSecret), cron: e.cron.length >= 8};
}

// ---------- Penyimpanan terenkripsi ----------
const key = () => h('vx-jadwal|' + env().blob);
export function seal(obj) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return JSON.stringify({v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64')});
}
export function unseal(text) {
  const j = JSON.parse(text);
  const d = createDecipheriv('aes-256-gcm', key(), Buffer.from(j.iv, 'base64'));
  d.setAuthTag(Buffer.from(j.tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(j.data, 'base64')), d.final()]).toString('utf8'));
}
const fresh = () => ({ig: null, tt: null, posts: []});
let mem = null, mode = null;
export async function readState() {
  if (env().memory) return mem ? structuredClone(mem) : fresh();
  let lastErr;
  for (const access of mode === 'private' ? ['private', 'public'] : ['public', 'private']) {
    try {
      const r = await get(STATE, {access, useCache: false});
      if (!r) continue;
      mode = access;
      const s = unseal(await new Response(r.stream).text());
      return {...fresh(), ...s, posts: Array.isArray(s.posts) ? s.posts : []};
    } catch (e) {
      if (e && e.name === 'BlobNotFoundError') return fresh();
      lastErr = e;
    }
  }
  if (lastErr && /decrypt|auth|tag/i.test(String(lastErr.message))) return fresh(); // token Blob berganti: sambungkan ulang akun
  if (lastErr) throw lastErr;
  return fresh();
}
export async function writeState(s) {
  s.posts = s.posts.slice(0, 200);
  if (env().memory) { mem = structuredClone(s); return; }
  const body = seal(s);
  let lastErr;
  for (const access of mode === 'private' ? ['private'] : ['public', 'private']) {
    try {
      await put(STATE, body, {access, contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60});
      mode = access; return;
    } catch (e) { lastErr = e; if (!/private|public|access/i.test(String(e && e.message))) throw e; }
  }
  throw lastErr;
}

// ---------- Helper HTTP ----------
async function jget(f, url, opts) {
  const r = await f(url, {...opts, signal: AbortSignal.timeout(25000)});
  let j = {};
  try { j = await r.json(); } catch (e) {}
  const err = j && j.error && (typeof j.error === 'string' ? j.error_description || j.error : (j.error.code && j.error.code !== 'ok' ? j.error.message || j.error.code : (j.error.message && !j.error.code ? j.error.message : '')));
  if (!r.ok || err || j.error_message) throw new Error(String(err || j.error_message || j.message || ('HTTP ' + r.status)).slice(0, 300));
  return j;
}
const form = o => ({method: 'POST', headers: {'content-type': 'application/x-www-form-urlencoded'}, body: new URLSearchParams(o).toString()});
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- Login (OAuth) ----------
const sign = v => createHmac('sha256', h('vx-jadwal-state|' + env().pin + '|' + env().igSecret + '|' + env().ttSecret)).update(v).digest('base64url');
export function makeState(platform) { const v = platform + '.' + (Date.now() + 15 * 60000).toString(36) + '.' + randomBytes(6).toString('hex'); return v + '.' + sign(v); }
export function checkState(platform, st) {
  const p = String(st || '').split('.');
  if (p.length !== 4 || p[0] !== platform) return false;
  const v = p.slice(0, 3).join('.');
  return same(p[3], sign(v)) && parseInt(p[1], 36) > Date.now();
}
export const redirectUri = (platform, reqUrl) => (env().base || new URL(reqUrl).origin) + (platform === 'instagram' ? '/jadwal/ig' : '/jadwal/tiktok');
export function connectUrl(platform, reqUrl) {
  const e = env();
  if (platform === 'instagram') {
    if (!e.igId || !e.igSecret) throw new Error('IG_APP_ID dan IG_APP_SECRET belum dipasang di Vercel.');
    return 'https://www.instagram.com/oauth/authorize?' + new URLSearchParams({client_id: e.igId, redirect_uri: redirectUri('instagram', reqUrl), response_type: 'code',
      scope: 'instagram_business_basic,instagram_business_content_publish', state: makeState('instagram'), force_reauth: 'true'});
  }
  if (platform === 'tiktok') {
    if (!e.ttKey || !e.ttSecret) throw new Error('TIKTOK_CLIENT_KEY dan TIKTOK_CLIENT_SECRET belum dipasang di Vercel.');
    return 'https://www.tiktok.com/v2/auth/authorize/?' + new URLSearchParams({client_key: e.ttKey, redirect_uri: redirectUri('tiktok', reqUrl), response_type: 'code',
      scope: 'user.info.basic,video.publish', state: makeState('tiktok'), disable_auto_auth: '1'});
  }
  throw new Error('Platform tidak dikenal.');
}
export async function finishLogin(platform, code, reqUrl, f = fetch) {
  const e = env();
  code = String(code || '').replace(/#_$/, '');
  if (!code) throw new Error('Login dibatalkan.');
  const s = await readState();
  if (platform === 'instagram') {
    let t = await jget(f, 'https://api.instagram.com/oauth/access_token', form({client_id: e.igId, client_secret: e.igSecret, grant_type: 'authorization_code', redirect_uri: redirectUri('instagram', reqUrl), code}));
    if (Array.isArray(t.data)) t = t.data[0] || {};
    const long = await jget(f, 'https://graph.instagram.com/access_token?' + new URLSearchParams({grant_type: 'ig_exchange_token', client_secret: e.igSecret, access_token: t.access_token}));
    const me = await jget(f, GRAPH + '/me?' + new URLSearchParams({fields: 'user_id,username,account_type', access_token: long.access_token}));
    s.ig = {id: String(me.user_id || me.id || t.user_id), username: me.username || '', token: long.access_token, exp: Date.now() + (Number(long.expires_in) || 5184000) * 1000, refreshed: Date.now()};
  } else {
    const t = await jget(f, 'https://open.tiktokapis.com/v2/oauth/token/', form({client_key: e.ttKey, client_secret: e.ttSecret, code, grant_type: 'authorization_code', redirect_uri: redirectUri('tiktok', reqUrl)}));
    let name = '';
    try { const u = await jget(f, 'https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name', {headers: {authorization: 'Bearer ' + t.access_token}}); name = (u.data && u.data.user && u.data.user.display_name) || ''; } catch (x) {}
    s.tt = {openId: t.open_id, name, token: t.access_token, exp: Date.now() + (Number(t.expires_in) || 86400) * 1000, refresh: t.refresh_token, refreshExp: Date.now() + (Number(t.refresh_expires_in) || 31536000) * 1000};
  }
  await writeState(s);
  return platform === 'instagram' ? '@' + s.ig.username : s.tt.name;
}
export async function refreshTokens(s, f = fetch) {
  const e = env(), now = Date.now();
  let changed = false;
  if (s.ig && s.ig.exp - now < 15 * DAY && now - (s.ig.refreshed || 0) > DAY && s.ig.exp > now) {
    try {
      const r = await jget(f, 'https://graph.instagram.com/refresh_access_token?' + new URLSearchParams({grant_type: 'ig_refresh_token', access_token: s.ig.token}));
      s.ig = {...s.ig, token: r.access_token, exp: now + (Number(r.expires_in) || 5184000) * 1000, refreshed: now}; changed = true;
    } catch (x) {}
  }
  if (s.tt && s.tt.exp - now < 10 * 60000 && s.tt.refresh) {
    const r = await jget(f, 'https://open.tiktokapis.com/v2/oauth/token/', form({client_key: e.ttKey, client_secret: e.ttSecret, grant_type: 'refresh_token', refresh_token: s.tt.refresh}));
    s.tt = {...s.tt, token: r.access_token, exp: now + (Number(r.expires_in) || 86400) * 1000, refresh: r.refresh_token || s.tt.refresh, refreshExp: now + (Number(r.refresh_expires_in) || 31536000) * 1000}; changed = true;
  }
  return changed;
}
export function publicAccounts(s) {
  const now = Date.now();
  return {
    instagram: s.ig ? {username: s.ig.username, expired: s.ig.exp < now} : null,
    tiktok: s.tt ? {name: s.tt.name, expired: (s.tt.refreshExp || 0) < now} : null
  };
}

// ---------- Validasi postingan ----------
const MEDIA = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/uploads\/jadwal-[\w.\-]+\.(jpe?g|mp4|mov)$/i;
export const PRIVACY = ['PUBLIC_TO_EVERYONE', 'MUTUAL_FOLLOW_FRIENDS', 'FOLLOWER_OF_CREATOR', 'SELF_ONLY'];
export function newPost(b, now = Date.now()) {
  b = b && typeof b === 'object' ? b : {};
  const platforms = ['instagram', 'tiktok'].filter(p => Array.isArray(b.platforms) && b.platforms.includes(p));
  if (!platforms.length) throw new Error('Pilih Instagram dan/atau TikTok.');
  const media = (Array.isArray(b.media) ? b.media : []).slice(0, 10).map(m => String(m && m.url || '')).filter(u => MEDIA.test(u))
    .map(url => ({url, type: /\.(mp4|mov)$/i.test(url) ? 'video' : 'image'}));
  if (!media.length) throw new Error('Tambahkan foto atau video dulu.');
  const igType = b.igType === 'STORY' ? 'STORY' : 'FEED';
  if (platforms.includes('instagram') && igType === 'STORY' && media.length > 1) throw new Error('Story Instagram hanya 1 foto atau 1 video.');
  if (platforms.includes('tiktok') && (media.length !== 1 || media[0].type !== 'video')) throw new Error('TikTok dari dashboard ini hanya untuk 1 video.');
  const caption = String(b.caption || '').replace(/\r/g, '').slice(0, 2200);
  const t = b.now ? now : Date.parse(b.at);
  if (!Number.isFinite(t)) throw new Error('Pilih tanggal & jam tayang.');
  if (t < now - 5 * 60000) throw new Error('Jam tayang sudah lewat.');
  if (t > now + 180 * DAY) throw new Error('Jadwal maksimal 6 bulan ke depan.');
  return {id: randomBytes(6).toString('hex'), platforms, media, caption, igType, ttPrivacy: PRIVACY.includes(b.ttPrivacy) ? b.ttPrivacy : 'SELF_ONLY',
    aigc: !!b.aigc, at: new Date(t).toISOString(), created: new Date(now).toISOString(), status: 'terjadwal', result: {}};
}

// ---------- Publikasi Instagram ----------
async function igStep(s, post, f, deadline) {
  if (!s.ig) throw new Error('Akun Instagram belum tersambung.');
  if (s.ig.exp < Date.now()) throw new Error('Login Instagram kedaluwarsa. Sambungkan ulang.');
  const r = post.result.instagram = post.result.instagram || {};
  const call = (path, params) => jget(f, GRAPH + path, form({...params, access_token: s.ig.token}));
  const ready = async id => {
    for (;;) {
      const j = await jget(f, GRAPH + '/' + id + '?' + new URLSearchParams({fields: 'status_code,status', access_token: s.ig.token}));
      if (!j.status_code || j.status_code === 'FINISHED' || j.status_code === 'PUBLISHED') return true;
      if (j.status_code === 'ERROR' || j.status_code === 'EXPIRED') throw new Error('Instagram gagal memproses media' + (j.status ? ': ' + j.status : '.') + ' Cek format/rasio foto (4:5 s/d 1.91:1) atau video (MP4, 3–90 detik untuk Reels).');
      if (Date.now() > deadline) return false;
      await sleep(3000);
    }
  };
  const one = (m, extra) => m.type === 'video' ? {video_url: m.url, ...extra} : {image_url: m.url, ...extra};
  if (!r.container) {
    if (post.igType === 'STORY') r.container = (await call('/' + s.ig.id + '/media', one(post.media[0], {media_type: 'STORIES'}))).id;
    else if (post.media.length === 1) {
      const m = post.media[0];
      r.container = (await call('/' + s.ig.id + '/media', one(m, m.type === 'video' ? {media_type: 'REELS', share_to_feed: 'true', caption: post.caption} : {caption: post.caption}))).id;
    } else {
      r.children = r.children || [];
      for (let i = r.children.length; i < post.media.length; i++) {
        const m = post.media[i];
        r.children.push((await call('/' + s.ig.id + '/media', one(m, m.type === 'video' ? {media_type: 'VIDEO', is_carousel_item: 'true'} : {is_carousel_item: 'true'}))).id);
      }
      for (const c of r.children) if (!(await ready(c))) return false;
      r.container = (await call('/' + s.ig.id + '/media', {media_type: 'CAROUSEL', children: r.children.join(','), caption: post.caption})).id;
    }
  }
  if (!(await ready(r.container))) return false;
  const pub = await call('/' + s.ig.id + '/media_publish', {creation_id: r.container});
  r.id = pub.id; r.ok = true;
  try { const p = await jget(f, GRAPH + '/' + pub.id + '?' + new URLSearchParams({fields: 'permalink', access_token: s.ig.token})); if (p.permalink) r.link = p.permalink; } catch (x) {}
  return true;
}

// ---------- Publikasi TikTok ----------
const TT = 'https://open.tiktokapis.com';
const ttCall = (f, s, path, body) => jget(f, TT + path, {method: 'POST', headers: {authorization: 'Bearer ' + s.tt.token, 'content-type': 'application/json; charset=UTF-8'}, body: JSON.stringify(body || {})});
export async function tiktokInfo(f = fetch) {
  const s = await readState();
  if (!s.tt) throw new Error('Akun TikTok belum tersambung.');
  if (await refreshTokens(s, f)) await writeState(s);
  const j = await ttCall(f, s, '/v2/post/publish/creator_info/query/');
  const d = j.data || {};
  return {privacy: (d.privacy_level_options || []).filter(p => PRIVACY.includes(p)), username: d.creator_username || '', maxSec: d.max_video_post_duration_sec || 0};
}
export function chunks(size) {
  const MB = 1024 * 1024;
  if (size <= 64 * MB) return {chunk: size, count: 1};
  const chunk = 10 * MB;
  return {chunk, count: Math.floor(size / chunk)};
}
async function ttStep(s, post, f) {
  if (!s.tt) throw new Error('Akun TikTok belum tersambung.');
  const r = post.result.tiktok = post.result.tiktok || {};
  if (!r.publishId) {
    const m = post.media[0];
    const res = await f(m.url, {signal: AbortSignal.timeout(30000)});
    if (!res.ok) throw new Error('Video tidak bisa diambil dari penyimpanan.');
    const buf = Buffer.from(await res.arrayBuffer());
    const size = buf.length, {chunk, count} = chunks(size);
    const init = await ttCall(f, s, '/v2/post/publish/video/init/', {
      post_info: {title: post.caption.slice(0, 2200), privacy_level: post.ttPrivacy, disable_comment: false, disable_duet: false, disable_stitch: false, is_aigc: !!post.aigc},
      source_info: {source: 'FILE_UPLOAD', video_size: size, chunk_size: chunk, total_chunk_count: count}
    });
    const up = init.data && init.data.upload_url;
    if (!up) throw new Error('TikTok tidak memberi alamat upload.');
    for (let i = 0; i < count; i++) {
      const a = i * chunk, b = i === count - 1 ? size : a + chunk;
      const pr = await f(up, {method: 'PUT', headers: {'content-type': /\.mov$/i.test(m.url) ? 'video/quicktime' : 'video/mp4', 'content-range': `bytes ${a}-${b - 1}/${size}`}, body: buf.subarray(a, b), signal: AbortSignal.timeout(45000)});
      if (!pr.ok) throw new Error('Upload video ke TikTok gagal (HTTP ' + pr.status + ').');
    }
    r.publishId = init.data.publish_id;
  }
  const st = await ttCall(f, s, '/v2/post/publish/status/fetch/', {publish_id: r.publishId});
  const d = st.data || {};
  if (d.status === 'PUBLISH_COMPLETE' || d.status === 'SEND_TO_USER_INBOX') {
    r.ok = true;
    const id = (d.publicaly_available_post_id || d.publicly_available_post_id || [])[0];
    if (id) r.id = String(id);
    return true;
  }
  if (d.status === 'FAILED') throw new Error('TikTok menolak video: ' + (d.fail_reason || 'alasan tidak diketahui'));
  return false;
}

// ---------- Proses jadwal yang sudah waktunya ----------
export async function processDue({f = fetch, only = '', budgetMs = 45000} = {}) {
  const start = Date.now(), deadline = start + budgetMs;
  const s = await readState();
  if (await refreshTokens(s, f).catch(() => false)) await writeState(s);
  const due = s.posts.filter(p => (p.status === 'terjadwal' || p.status === 'proses') && (only ? p.id === only : Date.parse(p.at) <= start) && !(p.lock > start))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const done = [];
  for (const post of due) {
    if (Date.now() > deadline - 5000) break;
    post.lock = Date.now() + 60000; post.status = 'proses';
    await writeState(s);
    post.result = post.result || {};
    for (const p of post.platforms) {
      const r = post.result[p];
      if (r && (r.ok || r.error)) continue;
      try { await (p === 'instagram' ? igStep(s, post, f, deadline - 3000) : ttStep(s, post, f)); }
      catch (e) { post.result[p] = {...(post.result[p] || {}), error: e instanceof Error ? e.message : String(e)}; }
    }
    const rs = post.platforms.map(p => post.result[p] || {});
    post.status = rs.every(r => r.ok) ? 'terbit' : rs.every(r => r.ok || r.error) ? 'gagal' : 'proses';
    if (post.status !== 'proses') post.finished = new Date().toISOString();
    delete post.lock;
    await writeState(s);
    done.push({id: post.id, status: post.status});
  }
  return {checked: due.length, done};
}
export function retry(s, id) {
  const p = s.posts.find(x => x.id === id);
  if (!p) throw new Error('Postingan tidak ditemukan.');
  for (const k of Object.keys(p.result || {})) if (!p.result[k].ok) delete p.result[k];
  p.status = 'terjadwal'; p.at = new Date().toISOString(); delete p.finished; delete p.lock;
  return p;
}
