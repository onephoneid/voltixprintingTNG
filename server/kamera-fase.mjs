// Kamera Tamu: aturan murni (tanpa penyimpanan). Satu link undangan punya tiga babak:
// tunggu (undangan) -> kamera (saat acara) -> cuci (menunggu dibuka) -> album.
export const PRESET = ['senja', 'permen', 'koran', 'malam', 'saku'];
export const RILIS = ['langsung', 'selesai', '3jam', 'besok'];
// Batas jumlah foto per acara. Naikkan di sini kalau paket Vercel Blob sudah di-upgrade.
export const KUOTA = {coba: 5, basic: 0, premium: 60, spesial: 250};
const JAM = 36e5, WIB = 7 * JAM;

export const kuotaOf = (paket, status) => paket === 'basic' ? 0 : status === 'lunas' ? (KUOTA[paket] ?? 0) : KUOTA.coba;

const MISI = {
  ultah: ['Kue sebelum dipotong', 'Senyum paling lebar', 'Foto bareng yang ulang tahun', 'Momen tiup lilin', 'Ayah & Ibu yang sibuk', 'Kado paling besar'],
  nikah: ['Pengantin saat tidak sadar kamera', 'Orang tua yang terharu', 'Foto bareng teman semeja', 'Detail dekorasi favoritmu', 'Tamu paling kece', 'Hidangan yang bikin nambah'],
  wisuda: ['Toga yang dilempar', 'Pelukan pertama setelah wisuda', 'Bareng ayah & ibu', 'Geng seperjuangan', 'Buket paling besar', 'Ekspresi paling lega'],
  lainnya: ['Foto bareng teman semeja', 'Tawa paling lepas', 'Momen di balik layar', 'Hidangan favoritmu', 'Tamu paling kece', 'Semua dalam satu bingkai'],
  khitan: ['Foto bareng si jagoan', 'Senyum kakek & nenek', 'Keluarga besar satu bingkai', 'Hidangan favoritmu', 'Momen doa bersama', 'Kado paling seru']
};
export const misiBawaan = jenis => [...(MISI[jenis] || MISI.ultah)];

const teks = (v, n) => [...String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, n).join('');
export function rapikan(a) {
  a = a && typeof a === 'object' ? a : {};
  return {
    aktif: a.aktif === true, preset: PRESET.includes(a.preset) ? a.preset : 'senja', rilis: RILIS.includes(a.rilis) ? a.rilis : 'besok',
    maks: Math.max(3, Math.min(30, parseInt(a.maks, 10) || 12)), misi: (Array.isArray(a.misi) ? a.misi : []).map(m => teks(m, 50)).filter(Boolean).slice(0, 10),
    paksa: ['kamera', 'album'].includes(a.paksa) ? a.paksa : '',
    lihat: a.lihat === 'pemilik' ? 'pemilik' : 'tamu', galeri: a.galeri !== false, suara: a.suara !== false, unduh: a.unduh !== false, tampilNama: a.tampilNama !== false
  };
}

const ms = (tgl, jam) => Date.parse(`${tgl}T${jam}:00.000Z`) - WIB;
function sesi(tgl, mulai, selesai) {
  if (!tgl) return null;
  const a = ms(tgl, mulai || '00:00');
  let z = selesai ? ms(tgl, selesai) : mulai ? a + 5 * JAM : ms(tgl, '23:59');
  if (z <= a) z += 24 * JAM; // lewat tengah malam
  return {a, z, jam: !!mulai};
}
// Kamera buka 2 jam sebelum acara dan tutup 2 jam sesudahnya (WIB).
export function jadwal(d, rilis) {
  d = d || {};
  const s = (d.jenis === 'nikah'
    ? [sesi(d.akadTanggal, d.akadMulai, d.akadSelesai), sesi(d.resepsiTanggal, d.resepsiMulai, d.resepsiSelesai)]
    : [sesi(d.tanggal, d.jamMulai, d.jamSelesai)]).filter(Boolean).sort((x, y) => x.a - y.a);
  if (!s.length) return null;
  const akhir = Math.max(...s.map(x => x.z));
  const buka = s[0].a - (s[0].jam ? 2 * JAM : 0), tutup = akhir + 2 * JAM;
  const hari = Math.floor((akhir + WIB) / (24 * JAM));
  const besok = (hari + 1) * 24 * JAM - WIB + 9 * JAM; // besok pukul 09.00 WIB
  return {buka, tutup, rilis: rilis === 'langsung' ? buka : rilis === 'selesai' ? tutup : rilis === '3jam' ? akhir + 3 * JAM : Math.max(besok, tutup)};
}
export function faseOf(k, j, now = Date.now()) {
  if (k.paksa === 'album') return 'album';
  if (k.paksa === 'kamera') return 'kamera';
  if (!j || now < j.buka) return 'tunggu';
  if (now < j.tutup) return 'kamera';
  return now < j.rilis ? 'cuci' : 'album';
}
// Keadaan yang boleh dilihat tamu. null = kamera tidak dipakai di undangan ini.
export function publik(rec, now = Date.now()) {
  const k = rec && rec.kamera, d = (rec && rec.data) || {};
  if (!k || !k.aktif) return null;
  const kuota = kuotaOf(d.paket, rec.status);
  if (!kuota) return null;
  const j = jadwal(d, k.rilis), fase = faseOf(k, j, now);
  return {fase, preset: k.preset, misi: k.misi, maks: k.maks, rilis: k.rilis, kuota,
    buka: j ? j.buka : 0, tutup: j ? j.tutup : 0, terbit: j ? j.rilis : 0,
    lihat: k.lihat || 'tamu', galeri: k.galeri !== false, suara: k.suara !== false, unduh: k.unduh !== false, tampilNama: k.tampilNama !== false,
    terbuka: k.lihat !== 'pemilik' && (fase === 'album' || (fase === 'kamera' && k.rilis === 'langsung'))};
}
