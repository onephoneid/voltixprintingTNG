// Pesanan terbaru untuk pop-up "baru dipesan" di website.
// Sumber: tab "Order Banner" di sheet keuangan Voltix (diisi otomatis dari Shopee).
// Yang dikirim ke browser HANYA jenis produk + ukuran + "hari ini/kemarin".
// Nomor pesanan, catatan pembeli, harga, dan laba tidak pernah keluar dari server.

const SHEET_ID = '1CX-Me2OOm8V-Ren9pneR5C7wT4NPVDhkm5suRPb_kfA';
const SHEET_NAME = 'Order Banner';
const MAX_ITEMS = 10;
const MAX_AGE_DAYS = 6;

export function sheetUrl() {
  const q = 'select A, D, N where C is not null order by A desc limit 60';
  return `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(SHEET_NAME)}&tq=${encodeURIComponent(q)}`;
}

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// Tanggal di sheet bisa tampil sebagai 11/30/2026, 2026-11-30, atau 30/11/2026.
export function parseDate(value) {
  const s = String(value || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) {
    const a = +m[1], b = +m[2];
    const [month, day] = a > 12 ? [b, a] : [a, b];
    return Date.UTC(+m[3], month - 1, day);
  }
  return null;
}

export function productLabel(size, notes) {
  const uk = String(size || '').trim().toLowerCase().replace(/\s+/g, '');
  const n = String(notes || '').toUpperCase();
  if (uk === '60x160') return n.includes('STAND') ? 'Banner Wisuda 60×160 + Stand' : 'Banner Wisuda 60×160';
  if (uk === 'kartu') return n.includes('UNDANGAN') ? 'Kartu Undangan Custom' : 'Kartu Google Review NFC';
  const m = uk.match(/^(\d+)x(\d+)$/);
  if (m) return `Banner Custom ${m[1]}×${m[2]} cm`;
  if (uk.includes('stiker')) return 'Stiker Custom';
  return null;
}

export function whenLabel(days) {
  if (days <= 0) return 'hari ini';
  if (days === 1) return 'kemarin';
  return `${days} hari lalu`;
}

// "Hari ini" menurut jam WIB.
export function todayWibUtc(now = Date.now()) {
  const d = new Date(now + 7 * 3600 * 1000);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function recentFromCsv(text, now = Date.now()) {
  const rows = parseCsv(text).slice(1);
  const today = todayWibUtc(now);
  const items = [];
  for (const [date, size, notes] of rows) {
    const t = parseDate(date);
    if (t === null) continue;
    const days = Math.round((today - t) / 86400000);
    if (days < 0 || days > MAX_AGE_DAYS) continue;
    const produk = productLabel(size, notes);
    if (!produk) continue;
    items.push({ produk, waktu: whenLabel(days) });
    if (items.length >= MAX_ITEMS) break;
  }
  return items;
}

export async function fetchRecentOrders(fetchImpl = fetch, now = Date.now()) {
  const res = await fetchImpl(sheetUrl(), { headers: { accept: 'text/csv' } });
  if (!res.ok) throw new Error(`sheet ${res.status}`);
  const text = await res.text();
  if (/^\s*</.test(text)) throw new Error('sheet tidak bisa dibaca publik');
  return recentFromCsv(text, now);
}
