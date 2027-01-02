import {configured, checkLogin, sessionCookie, clearCookie, isAuthed, readContent, writeContent, saveImage, createAdmin, resolveSocial} from '../server/admin-store.mjs';
const json = (data, status = 200, extra = {}) => Response.json(data, {status, headers: {'Cache-Control': 'no-store', ...extra}});
const fails = new Map(); // percobaan login gagal per IP (per instance)
const ipOf = r => (r.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function POST(request) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return json({error: 'Permintaan tidak diizinkan.'}, 403);
  const raw = await request.text();
  if (raw.length > 4.2 * 1024 * 1024) return json({error: 'Data terlalu besar.'}, 413);
  let body; try { body = JSON.parse(raw || '{}'); } catch { return json({error: 'Data tidak valid.'}, 400); }
  const cfg = await configured();
  switch (body.action) {
    case 'status':
      return json({configured: cfg, authed: await isAuthed(request)});
    case 'login': {
      if (!cfg.login) return json({error: cfg.canSetup ? 'Akun admin belum dibuat.' : 'Hubungkan penyimpanan Vercel Blob dulu.'}, 503);
      const ip = ipOf(request), f = fails.get(ip) || {n: 0, t: Date.now()};
      if (Date.now() - f.t > 15 * 60 * 1000) { f.n = 0; f.t = Date.now(); }
      if (f.n >= 8) return json({error: 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.'}, 429);
      if (!(await checkLogin(body.username, body.password))) { f.n++; fails.set(ip, f); await sleep(900); return json({error: 'Username atau password salah.'}, 401); }
      fails.delete(ip);
      return json({ok: true}, 200, {'Set-Cookie': await sessionCookie()});
    }
    case 'setup': {
      try { await createAdmin(body.username, body.password); } catch (e) { return json({error: e instanceof Error ? e.message : 'Gagal membuat akun.'}, 400); }
      return json({ok: true}, 200, {'Set-Cookie': await sessionCookie()});
    }
    case 'reset': {
      if (cfg.envLogin) return json({error: 'Akun admin diatur lewat ADMIN_USERNAME & ADMIN_PASSWORD di Vercel. Ganti di sana, lalu Redeploy.'}, 400);
      if (!cfg.canReset) {
        const len = String(process.env.ADMIN_RESET_CODE || '').trim().length;
        const why = !('ADMIN_RESET_CODE' in process.env) ? 'ADMIN_RESET_CODE belum terbaca di deployment ini (cek nama variable & environment Production, lalu Redeploy).'
          : len < 8 ? 'ADMIN_RESET_CODE terbaca tapi kurang dari 8 karakter.' : 'Reset belum aktif.';
        return json({error: why}, 503);
      }
      const ip = ipOf(request), f = fails.get(ip) || {n: 0, t: Date.now()};
      if (Date.now() - f.t > 15 * 60 * 1000) { f.n = 0; f.t = Date.now(); }
      if (f.n >= 8) return json({error: 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.'}, 429);
      try { await createAdmin(body.username, body.password, String(body.code || '')); }
      catch (e) { f.n++; fails.set(ip, f); await sleep(900); return json({error: e instanceof Error ? e.message : 'Gagal reset.'}, 400); }
      fails.delete(ip);
      return json({ok: true}, 200, {'Set-Cookie': await sessionCookie()});
    }
    case 'logout':
      return json({ok: true}, 200, {'Set-Cookie': clearCookie()});
  }
  if (!(await isAuthed(request))) return json({error: 'Sesi berakhir. Silakan masuk lagi.'}, 401);
  if (body.action === 'canva-access') {
    if (!origin || !/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||'')) return json({error:'Permintaan tidak diizinkan.'},403);
    const {code,confirmed}=body;
    if (typeof code!=='string'||!/^WT(0[1-9]|1[0-9]|20)$/.test(code)) return json({error:'Kode tidak valid.'},400);
    if (confirmed!==true) return json({error:'Periksa dana masuk terlebih dahulu.'},400);
    try {
      const link=JSON.parse(process.env.VOLTIX_CANVA_LINKS||'{}')[code];
      if(typeof link!=='string'||!/^https:\/\/canva\.link\/[A-Za-z0-9_-]+$/.test(link)){
        return json({error:'Tautan belum tersedia. Gunakan PDF di folder Drive Voltix – Impor Canva Wisuda Trio untuk membuat Tautan template di Canva.'},404);
      }
      return json({code,link});
    } catch {
      return json({error:'Periksa konfigurasi tautan Canva.'},503);
    }
  }
  if (body.action === 'social-resolve') {
    try { return json({post: await resolveSocial(body.url)}); }
    catch (e) { return json({error: e instanceof Error ? e.message : 'Link tidak bisa dibuka.'}, 400); }
  }
  if (!cfg.storage) return json({error: 'Penyimpanan Vercel Blob belum dihubungkan ke project ini.'}, 503);
  try {
    if (body.action === 'load') return json({content: await readContent()});
    if (body.action === 'upload') return json(await saveImage(body.name, body.type, body.data));
    if (body.action === 'save') return json({ok: true, content: await writeContent(body.content)});
  } catch (e) {
    return json({error: e instanceof Error ? e.message : 'Gagal menyimpan.'}, 500);
  }
  return json({error: 'Aksi tidak dikenal.'}, 400);
}
export default {
  async fetch(request) {
    if (request.method !== 'POST') return json({error: 'Gunakan POST.'}, 405, {Allow: 'POST'});
    return POST(request);
  }
};
