// Bot Telegram grup affiliate Voltix.
// Token bot TIDAK disimpan di kode: isi Environment Variable Vercel bernama TELEGRAM_AFFILIATE_BOT_TOKEN.
// ID grup diatur di halaman /admin/affiliate (tombol "Cari ID grup").
const API = 'https://api.telegram.org/bot';
export const tokenReady = () => !!process.env.TELEGRAM_AFFILIATE_BOT_TOKEN;
export const validChat = v => /^-?\d{5,20}$/.test(String(v || '').trim());
const esc = s => String(s == null ? '' : s).replace(/[&<>]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'}[c]));
export const rp = n => 'Rp' + Math.round(n || 0).toLocaleString('id-ID');

async function call(method, body) {
  const token = process.env.TELEGRAM_AFFILIATE_BOT_TOKEN;
  if (!token) throw new Error('Token bot belum diisi di Vercel (TELEGRAM_AFFILIATE_BOT_TOKEN).');
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch(API + token + '/' + method, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body || {}), signal: ctl.signal});
    const d = await r.json().catch(() => ({}));
    if (!d.ok) throw new Error('Telegram: ' + (d.description || 'gagal (' + r.status + ')'));
    return d.result;
  } finally { clearTimeout(t); }
}

// Kirim pesan ke grup. Tidak pernah melempar error (notifikasi tidak boleh menggagalkan proses utama).
export async function kirim(chatId, html) {
  if (!tokenReady() || !validChat(chatId)) return false;
  try { await call('sendMessage', {chat_id: String(chatId).trim(), text: html, parse_mode: 'HTML', disable_web_page_preview: true}); return true; }
  catch { return false; }
}
export async function tes(chatId) {
  if (!validChat(chatId)) throw new Error('ID grup belum diisi / tidak valid.');
  await call('sendMessage', {chat_id: String(chatId).trim(), text: '✅ Bot affiliate Voltix tersambung ke grup ini.'});
  return true;
}

// Daftar grup yang baru-baru ini berinteraksi dengan bot (bot baru dimasukkan / ada pesan /start).
export async function cariGrup() {
  const me = await call('getMe');
  const ups = await call('getUpdates', {limit: 100, allowed_updates: ['message', 'my_chat_member', 'chat_member']});
  const seen = new Map();
  for (const u of ups || []) {
    const c = (u.message || u.my_chat_member || u.chat_member || u.channel_post || {}).chat;
    if (c && /group|channel/.test(c.type)) seen.set(String(c.id), {id: String(c.id), judul: c.title || '(tanpa nama)', tipe: c.type});
  }
  return {bot: me && me.username ? '@' + me.username : '', grup: [...seen.values()]};
}

// ---------- Template pesan ----------
const depan = nama => esc(String(nama || '').trim().split(/\s+/)[0] || 'Affiliate baru');
export const pesanBaru = a => `🎉 Selamat datang <b>${depan(a.nama)}</b> (kode <b>${esc(a.kode)}</b>) di Affiliate Voltix!\nYuk bagikan link kamu dan dapatkan komisi dari setiap pesanan.`;
export const pesanDisetujui = (o, persen) => `💰 Komisi <b>${rp(o.komisi)}</b> untuk <b>${esc(o.kode)}</b>\n${esc(o.produk)}${persen != null ? ` · komisi ${esc(persen)}%` : ''}\nPesanan sudah lunas & komisi masuk saldo. Mantap! 🔥`;
export const pesanDibayar = (kode, total) => `✅ Komisi <b>${rp(total)}</b> untuk <b>${esc(kode)}</b> sudah ditransfer. Terima kasih sudah promosi Voltix!`;
