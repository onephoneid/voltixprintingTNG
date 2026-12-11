# Panduan gambar tema undangan digital ulang tahun

Halaman contoh: https://voltixprintingtng.vercel.app/undangan-digital/ulang-tahun?tema=dinosaurus
Daftar tema: `public/undangan-digital/tema-ultah.json`

## Cara memasang gambar dari ChatGPT

1. Buka ChatGPT, tempel **prompt dasar** + **prompt tema** di bawah.
2. Unduh gambarnya, ubah ke `.webp` (misalnya lewat squoosh.app), ukuran sekitar 900 × 1200 px.
3. Beri nama file persis sesuai **id** tema, misalnya `dinosaurus.webp`.
4. Unggah ke folder `public/assets/undangan-digital/ultah/` di GitHub, lalu commit.
5. Tunggu Vercel selesai deploy (1–2 menit). Gambar otomatis muncul di halaman contoh dan di galeri tema.
   Selama gambar belum ada, halaman memakai hiasan emoji.

## Prompt dasar (tempel di awal setiap prompt)

> Ilustrasi kartun anak gaya 3D lucu (chibi), warna cerah dan bersih, pencahayaan lembut, untuk sampul undangan ulang tahun anak. Format potret 3:4. Bagian tengah-atas dibiarkan agak kosong untuk teks nama. Tanpa tulisan, tanpa huruf, tanpa logo, tanpa watermark. Semua karakter orisinal, bukan karakter film, game, atau merek mana pun.

## Prompt per tema

| id (nama file) | Tema | Prompt tema |
|---|---|---|
| `dinosaurus` | Dinosaurus | Anak kecil berpetualang bersama dua dinosaurus bayi yang ramah (T-rex hijau dan brontosaurus) di hutan purba, gunung berapi kecil di kejauhan, balon dan kue ulang tahun. Palet hijau muda dan krem. |
| `luar-angkasa` | Luar Angkasa | Anak kecil berbaju astronot naik roket mungil di antara planet bercincin, bintang, dan bulan; balon berbentuk planet. Langit biru tua ke ungu, aksen kuning. |
| `putri-kastil` | Putri & Kastil | Anak perempuan bermahkota kecil dan gaun merah muda di depan kastil pastel, kembang api lembut dan konfeti berkilau. Palet merah muda dan emas. |
| `unicorn-pelangi` | Unicorn Pelangi | Unicorn putih imut dengan surai pelangi di atas awan, pelangi besar, bintang kecil, kue ulang tahun pastel. Palet ungu muda dan merah muda pastel. |
| `bawah-laut` | Bawah Laut | Dunia bawah laut ceria: ikan warna-warni, gurita lucu, kerang, gelembung, dan putri duyung kecil orisinal; kue ulang tahun di atas karang. Palet biru toska. |
| `safari` | Safari | Singa kecil, jerapah, gajah, dan zebra imut berpesta di sabana dengan topi ulang tahun, pohon akasia, bendera segitiga. Palet krem, oranye, dan hijau. |
| `konstruksi` | Kendaraan Konstruksi | Anak kecil berhelm proyek kuning bersama ekskavator, truk molen, dan buldoser mini yang lucu; kerucut lalu lintas dan balon. Palet kuning dan oranye. |
| `superhero` | Superhero Cilik | Anak kecil berkostum superhero orisinal (jubah merah, topeng biru, lambang petir) terbang di atas kota kartun, langit cerah, konfeti. Jangan meniru pahlawan super yang sudah ada. |
| `balap-mobil` | Balap Mobil | Mobil balap kartun merah orisinal di lintasan balap, bendera finis kotak-kotak, piala, dan balon. Palet merah, hitam, putih. |
| `kereta-api` | Kereta Api | Kereta uap kartun biru yang ceria (tanpa wajah karakter terkenal) melaju di rel melewati bukit hijau dan awan, gerbong membawa kado dan balon. Palet biru langit. |

## Menambah tema baru

Tambah satu baris di `public/undangan-digital/tema-ultah.json`, contoh:

```json
{"id":"kucing","name":"Kucing Lucu","desc":"Pesta bersama anak kucing.","bg":"#fff1e6","bg2":"#ffd6b8","ink":"#4a2a12","acc":"#e8743b","btn":"#fff","card":"rgba(255,255,255,.75)","font":"Fredoka","emo":["🐱","🧶","🐟","🎈"]}
```

- `id`: huruf kecil, angka, dan tanda `-` saja; dipakai juga sebagai nama file gambar.
- `bg` & `bg2`: warna latar atas dan bawah. `acc`: warna judul dan tombol.
- `emo`: 4 emoji hiasan; yang pertama jadi gambar cadangan sebelum ada file gambar.

Gunakan karakter dan desain orisinal. Karakter film, game, atau merek (misalnya dari game online atau film animasi) dilindungi hak cipta dan merek dagang, jadi jangan dipajang sebagai contoh tema di website.

## Poster undangan (gambar utama 9:16)

Undangan pelanggan memakai poster `public/assets/undangan-digital/poster/<id>.webp` (720 × 1280).
Tulisan (judul, nama, usia, tanggal, jam, tempat) dipasang otomatis oleh website, jadi gambarnya harus **tanpa tulisan**.
Prompt yang dipakai di ChatGPT:

> Buat gambar BACKGROUND poster undangan ulang tahun anak, format potret vertikal, gaya ilustrasi 3D kartun chibi cerah dan meriah. Sama sekali tanpa tulisan, huruf, angka, logo, merek, atau papan nama. Sepertiga atas langit/latar cerah yang relatif kosong; bagian tengah karakter orisinal dan dekorasi tema; sepertiga bawah meja/lantai/tanah yang tenang. Elemen penting jangan di pinggir kiri-kanan. Tema: …

Gambar ChatGPT (potret 3:4) dipotong tengah menjadi 9:16.

## Undangan pernikahan

- Halaman contoh: `/undangan-digital/pernikahan?tema=<id>`, pembuat: `/undangan-digital/buat-nikah`, link pelanggan: `/w/<kode atau nama>`.
- Tema: `public/undangan-digital/tema-nikah.json` + id di `api/undangan.js` (THEMES_NIKAH).
- Poster: `public/assets/undangan-digital/nikah/<id>.webp` (720 × 1280). Prompt ChatGPT:

> Buat gambar BACKGROUND undangan pernikahan digital, format potret vertikal, kualitas premium dan elegan. Sama sekali tanpa tulisan, huruf, angka, monogram, logo, atau orang. Ornamen hanya di tepi atas dan bawah (serta sedikit di sudut); area tengah (sekitar 55% tinggi) polos, bersih, dan lembut. Tema: …
