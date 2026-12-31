// Membuat server/lokasi-data.mjs dari data/kodepos.json milik github.com/sooluh/kodepos (Apache-2.0).
// Pakai: node scripts/buat-data-lokasi.mjs path/ke/kodepos.json
import fs from 'node:fs';
import zlib from 'node:zlib';
const p = new Map(), b = n => Math.round(n * 1e4) / 1e4, anak = (m, k) => m.get(k) || m.set(k, new Map()).get(k);
for (const x of JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))) {
  const d = anak(anak(p, x.province), x.regency.replace(/^Administrasi /, ''));
  (d.get(x.district) || d.set(x.district, []).get(x.district)).push([x.village, x.code, b(x.latitude), b(x.longitude)]);
}
const pohon = [...p].map(([n, r]) => [n, [...r].map(([n, d]) => [n, [...d]])]);
fs.writeFileSync(new URL('../server/lokasi-data.mjs', import.meta.url), `// Dibuat otomatis oleh scripts/buat-data-lokasi.mjs. Sumber: github.com/sooluh/kodepos, lisensi Apache-2.0 (lihat lokasi-data.LICENSE). Diringkas.\nexport default '${zlib.gzipSync(JSON.stringify(pohon), {level: 9}).toString('base64')}';\n`);
