// Membaca alamat yang diketik pelanggan -> kelurahan/kecamatan/kota, kode pos, dan titik tengahnya. Tanpa layanan luar.
import zlib from 'node:zlib';
let baris = null, nama = null;
const kunci = s => s.toLowerCase().replace(/\s*[(/].*$/, '').replace(/[^a-z0-9]/g, '');
const PROV = {dkijakarta: ['jakarta', 'dkijakarta'], daerahistimewayogyakarta: ['yogyakarta', 'diy', 'daerahistimewayogyakarta']};
async function muat() {
  if (baris) return;
  const {default: isi} = await import('./lokasi-data.mjs'), l = [], n = new Set();
  for (const [p, rs] of JSON.parse(zlib.gunzipSync(Buffer.from(isi, 'base64')))) { const kp = PROV[kunci(p)] || [kunci(p)];
    for (const [r, ds] of rs) { const kr = kunci(r); for (const [d, vs] of ds) { const kd = kunci(d); for (const [v, pos, lat, lon] of vs) { const kv = kunci(v); l.push({p, r, d, v, kp, kr, kd, kv, pos: String(pos), lat, lon}); n.add(kv); } n.add(kd); } n.add(kr); }
    kp.forEach(x => n.add(x)); }
  nama = n; baris = l;
}
const GANTI = [[/\bjaksel\b/g, 'jakarta selatan'], [/\bjakbar\b/g, 'jakarta barat'], [/\bjaktim\b/g, 'jakarta timur'], [/\bjakut\b/g, 'jakarta utara'], [/\bjakpus\b/g, 'jakarta pusat'], [/\b(?:jkt|dki)\b/g, 'jakarta'], [/\btangsel\b/g, 'tangerang selatan'], [/\b(?:tng|tgr)\b/g, 'tangerang'], [/\bb(?:dg|and)\b/g, 'bandung'], [/\bsby\b/g, 'surabaya'], [/\bbks\b/g, 'bekasi'], [/\b(?:jogja|jogjakarta|yogya)\b/g, 'yogyakarta'], [/\bkby\b/g, 'kebayoran'], [/\bjabar\b/g, 'jawa barat'], [/\bjateng\b/g, 'jawa tengah'], [/\bjatim\b/g, 'jawa timur'], [/\bsumut\b/g, 'sumatera utara'], [/\bsumatra\b/g, 'sumatera']];
const JALAN = /^(?:jalan|jln|jl|gang|gg|komplek|kompleks|komp|perumahan|perum|cluster|apartemen|ruko)$/;

function sebutan(teks) { // nama wilayah yang disebut; nama jalan dilewati, dan "Jakarta Barat" tidak dihitung sebagai "Barat"
  const l = [];
  let n = 0;
  for (const bagian of teks.split(/[,;\n|]+/)) {
    const t = bagian.split(/[^a-z0-9]+/).filter(Boolean);
    let mulai = -1; const jalan = new Set();
    t.forEach((x, i) => { if (JALAN.test(x)) { mulai = i + 1; if (/^raya$/.test(t[mulai] || '')) mulai++; jalan.add(i + 1); jalan.add(mulai); } });
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j <= Math.min(t.length, i + 5); j++) { const k = t.slice(i, j).join(''); if (k.length > 2 && !/^\d+$/.test(k) && !jalan.has(i) && nama.has(k)) l.push({k, a: n + i, b: n + j}); }
    n += t.length + 1;
  }
  const m = new Map();
  for (const x of l) if (!l.some(y => y !== x && y.a <= x.a && y.b >= x.b && y.b - y.a > x.b - x.a)) m.set(x.k, (m.get(x.k) || 0) + 1);
  return m;
}

// -> {tingkat:'kelurahan'|'kecamatan'|'kota', label, pos, latitude, longitude} atau null kalau belum cukup jelas
export async function cariAlamat(alamat) {
  await muat();
  let t = String(alamat || '').slice(0, 300).toLowerCase(); for (const [a, b] of GANTI) t = t.replace(a, b);
  const pos = (t.match(/(?<!\d)[1-9]\d{4}(?!\d)/g) || []).at(-1) || '', s = sebutan(t);
  if (!s.size && !pos) return null;
  let maks = 0, atas = [];
  for (const x of baris) {
    const r = s.has(x.kr), d = s.has(x.kd) && (x.kd !== x.kr || s.get(x.kd) > 1), v = s.has(x.kv) && (x.kv !== x.kd || s.get(x.kv) > 1) && (x.kv !== x.kr || s.get(x.kv) > 1), p = x.kp.some(k => s.has(k)), c = pos && x.pos === pos;
    if (!(r || c || (d && (v || p)))) continue;
    const n = (c ? 5 : 0) + (r ? 4 : 0) + (d ? 3 : 0) + (v ? 2 : 0) + (p ? 1 : 0);
    if (n > maks) { maks = n; atas = []; }
    if (n === maks) atas.push({x, d, v, c});
  }
  if (!atas.length || new Set(atas.map(a => a.x.r + a.x.p)).size > 1) return null; // nama yang sama di beberapa kota: minta dilengkapi
  const {x, v, c} = atas[0], satuKec = new Set(atas.map(a => a.x.d)).size === 1, n = atas.length, rata = k => Math.round(atas.reduce((j, a) => j + a.x[k], 0) / n * 1e4) / 1e4;
  const tingkat = v && satuKec ? 'kelurahan' : satuKec || c ? 'kecamatan' : 'kota', hit = {};
  atas.forEach(a => { hit[a.x.pos] = (hit[a.x.pos] || 0) + 1; });
  const kode = c ? pos : Object.keys(hit).sort((a, b) => hit[b] - hit[a])[0];
  return {tingkat, label: [tingkat === 'kelurahan' ? x.v : '', satuKec ? x.d : '', x.r].filter((k, i, l) => k && l.indexOf(k) === i).join(', '), pos: kode, posPasti: !!c || tingkat === 'kelurahan', latitude: rata('lat'), longitude: rata('lon')};
}
