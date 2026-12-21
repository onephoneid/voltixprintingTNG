// API dashboard jadwal Instagram & TikTok. Lihat server/jadwal-store.mjs.
import {handleUpload} from '@vercel/blob/client';
import * as J from '../server/jadwal-store.mjs';

const json = (data, status = 200) => Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});
const back = (url, q) => new Response(null, {status: 302, headers: {Location: new URL('/admin/jadwal/?' + new URLSearchParams(q), url).toString(), 'Cache-Control': 'no-store'}});
const msg = e => e instanceof Error ? e.message : String(e);

export default {
  async fetch(request) {
    const url = new URL(request.url), q = url.searchParams;

    // Kembali dari halaman login Instagram / TikTok
    const cb = q.get('cb');
    if (cb === 'instagram' || cb === 'tiktok') {
      if (q.get('error')) return back(url, {err: (q.get('error_description') || q.get('error_reason') || 'Login dibatalkan.').slice(0, 200)});
      if (!J.checkState(cb, q.get('state'))) return back(url, {err: 'Sesi login kedaluwarsa. Coba sambungkan lagi.'});
      try { const who = await J.finishLogin(cb, q.get('code'), request.url); return back(url, {ok: cb, who}); }
      catch (e) { return back(url, {err: msg(e).slice(0, 200)}); }
    }

    // Dipanggil terjadwal (GitHub Actions / Vercel Cron)
    if (q.get('run')) {
      if (!J.cronOk(request)) return json({error: 'Tidak diizinkan.'}, 401);
      try { return json(await J.processDue()); } catch (e) { return json({error: msg(e)}, 500); }
    }

    if (request.method !== 'POST') return json({error: 'Gunakan POST.'}, 405);
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return json({error: 'Permintaan tidak diizinkan.'}, 403);

    // Upload foto/video langsung dari browser ke Vercel Blob
    if (q.get('upload')) {
      let body; try { body = await request.json(); } catch { return json({error: 'Data tidak valid.'}, 400); }
      try {
        const r = await handleUpload({body, request, onBeforeGenerateToken: async (pathname, clientPayload) => {
          if (!J.pinOk(clientPayload)) throw new Error('PIN salah.');
          if (!/^uploads\/jadwal-[\w.\-]+\.(jpe?g|mp4|mov)$/i.test(pathname)) throw new Error('Nama file tidak valid.');
          return {allowedContentTypes: ['image/jpeg', 'video/mp4', 'video/quicktime'], maximumSizeInBytes: 300 * 1024 * 1024, addRandomSuffix: true};
        }});
        return json(r);
      } catch (e) { return json({error: msg(e)}, 400); }
    }

    let body; try { body = JSON.parse((await request.text()) || '{}'); } catch { return json({error: 'Data tidak valid.'}, 400); }
    if (body.action === 'status') return json({config: J.status()});
    const cfg = J.status();
    if (!cfg.pin) return json({error: 'Pasang JADWAL_PIN (minimal 6 karakter) di Environment Variables Vercel, lalu Redeploy.'}, 503);
    if (!J.pinOk(body.pin)) { await new Promise(r => setTimeout(r, 800)); return json({error: 'PIN salah.'}, 401); }
    if (!cfg.storage) return json({error: 'Penyimpanan Vercel Blob belum dihubungkan.'}, 503);
    try {
      switch (body.action) {
        case 'load': {
          const s = await J.readState();
          return json({config: cfg, accounts: J.publicAccounts(s), posts: s.posts});
        }
        case 'connect': return json({url: J.connectUrl(body.platform, request.url)});
        case 'disconnect': {
          const s = await J.readState();
          if (body.platform === 'instagram') s.ig = null; else if (body.platform === 'tiktok') s.tt = null;
          await J.writeState(s);
          return json({ok: true, accounts: J.publicAccounts(s)});
        }
        case 'tiktok-info': return json(await J.tiktokInfo());
        case 'schedule': {
          const s = await J.readState();
          const post = J.newPost({...body.post, now: !!body.now});
          for (const p of post.platforms) if (!(p === 'instagram' ? s.ig : s.tt)) throw new Error('Sambungkan akun ' + (p === 'instagram' ? 'Instagram' : 'TikTok') + ' dulu.');
          s.posts.unshift(post);
          await J.writeState(s);
          if (body.now) await J.processDue({only: post.id, budgetMs: 50000});
          const after = await J.readState();
          return json({ok: true, post: after.posts.find(p => p.id === post.id) || post, posts: after.posts});
        }
        case 'publish-now': {
          const s = await J.readState(); J.retry(s, String(body.id || '')); await J.writeState(s);
          await J.processDue({only: String(body.id), budgetMs: 50000});
          return json({ok: true, posts: (await J.readState()).posts});
        }
        case 'delete': {
          const s = await J.readState();
          s.posts = s.posts.filter(p => p.id !== body.id || p.status === 'proses');
          await J.writeState(s);
          return json({ok: true, posts: s.posts});
        }
      }
    } catch (e) { return json({error: msg(e)}, 400); }
    return json({error: 'Aksi tidak dikenal.'}, 400);
  }
};
