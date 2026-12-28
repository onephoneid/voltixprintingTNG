// Penggabung data tabungan: dipakai server dan aplikasi (salinannya ditanam di public/nabung-nikah/app/index.html).
// Dua HP boleh mengubah bersamaan. Tiap setoran punya id + waktu ubah (u), hapusan dicatat, bagian lain menang yang terbaru.
export const BAGIAN = ['target', 'tgl', 'anggaran', 'pos', 'rek'];
export function gabung(a, b) {
  a = a || {}; b = b || {};
  const out = {w: {}, hapus: {}, items: []}, wa = a.w || {}, wb = b.w || {};
  for (const k of BAGIAN) { const s = (wb[k] || 0) > (wa[k] || 0) || a[k] === undefined ? b : a; if (s[k] !== undefined) out[k] = s[k]; out.w[k] = Math.max(wa[k] || 0, wb[k] || 0); }
  for (const s of [a.hapus || {}, b.hapus || {}]) for (const id in s) out.hapus[id] = Math.max(out.hapus[id] || 0, s[id]);
  const peta = new Map();
  for (const x of [...(a.items || []), ...(b.items || [])]) { const l = peta.get(x.id); if (!l || (x.u || 0) > (l.u || 0)) peta.set(x.id, x); }
  for (const x of peta.values()) if (!(out.hapus[x.id] >= (x.u || 0))) out.items.push(x);
  out.items.sort((x, y) => x.tanggal < y.tanggal ? -1 : x.tanggal > y.tanggal ? 1 : x.id < y.id ? -1 : 1);
  return out;
}
