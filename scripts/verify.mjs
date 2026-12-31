import assert from 'node:assert/strict';
import {readFile,stat,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import api from '../api/shipping/location.js';
import {resolvePin,routeDistanceKm} from '../server/shipping-location.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
process.chdir(root);
const config=JSON.parse(await readFile('vercel.json','utf8'));
assert.equal(config.framework,null);assert.equal(config.outputDirectory,'public');
const html=await readFile('public/index.html','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);
for(const [,value] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
 if(/^(?:https?:|data:|#|mailto:|tel:|\?)/.test(value))continue;
 const path=value.split(/[?#]/)[0].replace(/^\//,'');if(!path)continue;
 const st=await stat(resolve('public',path));
 // tautan ke folder (mis. /template) dilayani dari index.html di dalamnya
 assert(st.isFile()||(st.isDirectory()&&(await stat(resolve('public',path,'index.html'))).isFile()),path);
}
assert(html.includes('assets/voltix-hero-promo.png'));assert(html.includes('shipping-distance" type="hidden"'));
for(const file of ['api/shipping/location.js','server/shipping-location.mjs','public/app.js','public/shipping-location.js','public/shipping-estimator.js']){
 assert.equal(spawnSync(process.execPath,['--check',file]).status,0,`Syntax: ${file}`);
}
const sandbox={};vm.runInNewContext(await readFile('public/shipping-estimator.js','utf8'),sandbox);
assert.equal(sandbox.VoltixShippingEstimate.estimate({method:'gosend',distance:10,weight:1000}).amount,25000);
assert.equal(sandbox.VoltixShippingEstimate.estimate({method:'gosend',distance:1,weight:1000}).amount,20000);
assert.equal(sandbox.VoltixShippingEstimate.estimate({method:'gosend',distance:41,weight:1000}).ok,false);
await assert.rejects(()=>resolvePin('https://127.0.0.1/maps'));
await assert.rejects(()=>resolvePin('https://maps.app.goo.gl/test',async()=>new Response(null,{status:302,headers:{location:'https://127.0.0.1/'}})));
await assert.rejects(()=>routeDistanceKm(-6.2,106.7,async()=>Response.json({code:'NoRoute'})));
const originalFetch=globalThis.fetch;
try{
 globalThis.fetch=async()=>Response.json({code:'Ok',routes:[{distance:10000}]});
 const make=(body,origin='https://voltix.test')=>new Request('https://voltix.test/api/shipping/location',{method:'POST',headers:{origin,'Content-Type':'application/json'},body});
 let response=await api.fetch(make(JSON.stringify({mode:'pin',url:'https://www.google.com/maps?q=-6.2,106.7'})));
 assert.equal(response.status,200);const quote=await response.json();assert.equal(quote.distanceKm,10);assert.equal(quote.distanceSource,'maps_route');assert(!('origin' in quote));
 response=await api.fetch(make('{}','https://other.test'));assert.equal(response.status,403);
 response=await api.fetch(make('{broken'));assert.equal(response.status,400);
 response=await api.fetch(make('x'.repeat(4097)));assert.equal(response.status,400);
 response=await api.fetch(new Request('https://voltix.test/api/shipping/location'));assert.equal(response.status,405);
}finally{globalThis.fetch=originalFetch;}
// Pop-up pesanan terbaru: hanya produk + waktu yang keluar, tanpa nomor pesanan/catatan.
{
 const {recentFromCsv,parseDate,productLabel}=await import('../server/recent-orders.mjs');
 const recentApi=(await import('../api/recent-orders.js')).default;
 assert.equal(parseDate('11/30/2026'),Date.UTC(2026,10,30));assert.equal(parseDate('30/11/2026'),Date.UTC(2026,10,30));assert.equal(parseDate('2026-11-30'),Date.UTC(2026,10,30));
 assert.equal(productLabel('60x160','INCLUDE STAND,CUSTOM'),'Banner Wisuda 60×160 + Stand');
 assert.equal(productLabel('KARTU','Kartu Undangan VOL1'),'Kartu Undangan Custom');
 assert.equal(productLabel('KARTU','NFC BARCODE STAND'),'Kartu Google Review NFC');
 assert.equal(productLabel('150x100','CUSTOM,150 x 100'),'Banner Custom 150×100 cm');
 const now=Date.UTC(2026,10,30,16,0);// 30 Nov 23:00 WIB
 const csv='"Tanggal","Ukuran (cm)","Catatan"\n"11/30/2026","200x150","CUSTOM,200 x 150 | Nama Anak Rahasia"\n"11/29/2026","60x160","INCLUDE STAND,CUSTOM"\n"11/20/2026","100x100","lama"\n';
 const items=recentFromCsv(csv,now);
 assert.deepEqual(items,[{produk:'Banner Custom 200×150 cm',waktu:'hari ini'},{produk:'Banner Wisuda 60×160 + Stand',waktu:'kemarin'}]);
 assert(!JSON.stringify(items).includes('Rahasia'));
 const saved=globalThis.fetch;
 try{
  globalThis.fetch=async()=>new Response(csv,{status:200});
  let r=await recentApi.fetch(new Request('https://voltix.test/api/recent-orders'));assert.equal(r.status,200);assert(Array.isArray((await r.json()).items));
  globalThis.fetch=async()=>new Response('<html>login</html>',{status:200});
  r=await recentApi.fetch(new Request('https://voltix.test/api/recent-orders'));assert.deepEqual(await r.json(),{items:[]});
  r=await recentApi.fetch(new Request('https://voltix.test/api/recent-orders',{method:'POST'}));assert.equal(r.status,405);
 }finally{globalThis.fetch=saved;}
 for(const file of ['api/recent-orders.js','server/recent-orders.mjs','public/recent-orders.js'])assert.equal(spawnSync(process.execPath,['--check',file]).status,0,`Syntax: ${file}`);
}
// QR Google Review: file ada, sintaks valid, dan /r/:id diarahkan ke API.
for(const file of ['api/qr-review.js','server/qr-review-store.mjs','public/admin/qr-review/qrcode.js'])assert.equal(spawnSync(process.execPath,['--check',file]).status,0,`Syntax: ${file}`);
assert((await stat('public/admin/qr-review/index.html')).isFile());
assert(config.rewrites.some(r=>r.source==='/r/:id'&&r.destination==='/api/qr-review?go=:id'));
// Affiliate: daftar, klik, lead dari teks WA (tanpa data pelanggan), setujui, bayar.
{
 for(const file of ['api/affiliate.js','server/affiliate-store.mjs','public/affiliate-ref.js'])assert.equal(spawnSync(process.execPath,['--check',file]).status,0,`Syntax: ${file}`);
 assert((await stat('public/affiliate/index.html')).isFile());assert((await stat('public/admin/affiliate/index.html')).isFile());
 assert(config.rewrites.some(r=>r.source==='/a/:kode'&&r.destination==='/api/affiliate?go=:kode'));
 process.env.VOLTIX_AFFILIATE_MEMORY='1';process.env.BLOB_READ_WRITE_TOKEN??='tes';const tok=process.env.BLOB_READ_WRITE_TOKEN;
 const A=await import('../server/affiliate-store.mjs');const affApi=(await import('../api/affiliate.js')).default;
 const call=(body,origin='https://voltix.test')=>affApi.fetch(new Request('https://voltix.test/api/affiliate',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)}));
 let r=await call({action:'daftar',nama:'Rina Sari',wa:'0812-3456-7890',pin:'123456',kode:'rina'});assert.equal(r.status,200);assert.equal((await r.json()).affiliate.kode,'RINA');
 r=await call({action:'daftar',nama:'Rina 2',wa:'081234567890',pin:'123456'});assert.equal(r.status,400);
 r=await call({action:'daftar',nama:'Budi',wa:'081299990000',pin:'12'});assert.equal(r.status,400);
 r=await call({action:'masuk',kode:'RINA',pin:'000000'});assert.equal(r.status,400);
 assert.equal(await A.klik('rina'),true);assert.equal(await A.klik('NOPE'),false);
 const text='KEBUTUHAN CETAK — VOLTIX PRINTING\nNo. Order: VX-1220-01\n\nNama: Pelanggan Rahasia\nProduk: Banner Ulang Tahun\nUkuran: 200 × 100 cm\nAlamat: Jl. Rahasia 1\n\nKode affiliate: RINA';
 r=await call({action:'lead',kode:'RINA',text});assert.equal((await r.json()).ok,true);
 await call({action:'lead',kode:'RINA',text});// dobel klik diabaikan
 let L=await A.adminList();assert.equal(L.orders.length,1);const o=L.orders[0];
 assert.equal(o.noOrder,'VX-1220-01');assert.equal(o.produk,'Banner Ulang Tahun · 200 × 100 cm');assert(!JSON.stringify(L.orders).includes('Rahasia'));
 await assert.rejects(()=>A.adminOrder({id:o.id,status:'disetujui'}));
 assert.equal((await A.adminOrder({id:o.id,status:'disetujui',total:150000})).komisi,15000);
 await A.adminAddOrder({kode:'RINA',produk:'Stiker',total:'Rp40.000'});
 r=await call({action:'masuk',kode:'rina',pin:'123456'});const me=await r.json();
 assert.equal(me.stats.klik,1);assert.equal(me.stats.order,2);assert.equal(me.stats.saldo,19000);assert(!('pin' in me.affiliate)&&!('wa' in me.affiliate));
 assert.equal((await A.adminBayar('RINA')).total,19000);
 r=await call({action:'masuk',kode:'RINA',pin:'123456'});assert.equal((await r.json()).stats.dibayar,19000);
 r=await call({action:'klik',kode:'RINA'},'https://other.test');assert.equal(r.status,403);
 r=await affApi.fetch(new Request('https://voltix.test/api/affiliate?go=rina'));assert.equal(r.headers.get('location'),'/?ref=RINA');
 await A.adminSettings({komisi:10,minCair:50000,hari:30,telegram:'t.me/+AbCdEf123'});
 assert(!('telegram' in await A.settings()));assert.equal((await A.masuk({kode:'RINA',pin:'123456'})).settings.telegram,'https://t.me/+AbCdEf123');
 await assert.rejects(()=>A.adminSettings({komisi:10,minCair:0,hari:30,telegram:'https://evil.test/x'}));
 {const T=await import('../server/affiliate-telegram.mjs');assert(T.pesanBaru({nama:'Rina <b>Sari',kode:'RINA'}).includes('Rina'));assert(!T.pesanBaru({nama:'<x>',kode:'K'}).includes('<x>'));assert.equal(await T.kirim('-1001',''),false);}
 for(const f of ['server/affiliate-telegram.mjs'])assert.equal(spawnSync(process.execPath,['--check',f]).status,0);
 if(tok==='tes')delete process.env.BLOB_READ_WRITE_TOKEN;delete process.env.VOLTIX_AFFILIATE_MEMORY;
}
{ // Konten Instagram & TikTok
 const S=await import('../server/admin-store.mjs');
 assert.deepEqual(S.parseSocial('https://www.instagram.com/reel/DAbc123xyz/?igsh=abc'),{platform:'instagram',kind:'reel',id:'DAbc123xyz',url:'https://www.instagram.com/reel/DAbc123xyz/'});
 assert.equal(S.parseSocial('https://instagram.com/voltix/p/Cxyz_12-34').url,'https://www.instagram.com/p/Cxyz_12-34/');
 assert.equal(S.parseSocial('https://www.instagram.com/reels/DAbc123xyz').kind,'reel');
 assert.equal(S.parseSocial('https://www.tiktok.com/@voltix.print/video/7451234567890123456?is_from_webapp=1').url,'https://www.tiktok.com/@voltix.print/video/7451234567890123456');
 assert.equal(S.parseSocial('https://www.tiktok.com/@a/photo/7451234567890123456').kind,'photo');
 for(const bad of ['https://evil.com/instagram.com/p/abcdef','javascript:alert(1)','https://www.tiktok.com/@a"><x>/video/123456789','https://vt.tiktok.com/ZSabc/'])assert.equal(S.parseSocial(bad),null,bad);
 assert.equal(S.parseProfile('instagram','@voltixprinting'),'https://www.instagram.com/voltixprinting/');
 assert.equal(S.parseProfile('tiktok','https://www.tiktok.com/@voltix.print?lang=id'),'https://www.tiktok.com/@voltix.print');
 assert.equal(S.parseProfile('instagram','https://www.instagram.com/p/xyz'),'');
 const c=S.clean({social:{instagram:'voltix',posts:[{url:'https://www.instagram.com/p/AAAAA1/',caption:'Halo'},{url:'https://www.instagram.com/p/AAAAA1/'},{url:'https://bad.example/x'},{url:'https://www.tiktok.com/@v/video/123456789012',active:false}]}});
 assert.equal(c.social.posts.length,2);assert.equal(c.social.posts[0].caption,'Halo');assert.equal(c.social.posts[1].active,false);assert.equal(c.social.tiktok,'');
 assert.deepEqual(S.clean({}).social,{instagram:'',tiktok:'',posts:[]});
 // link pendek dibuka lewat redirect, host lain tidak diikuti
 const fake=async u=>u.startsWith('https://vt.tiktok.com/')?new Response(null,{status:301,headers:{location:'https://www.tiktok.com/@voltix/video/7451234567890123456?_r=1'}}):u.includes('/oembed')?Response.json({title:'Cetak banner'}):new Response(null,{status:302,headers:{location:'https://evil.example/'}});
 const r=await S.resolveSocial('https://vt.tiktok.com/ZSabc/',fake);assert.equal(r.id,'7451234567890123456');assert.equal(r.title,'Cetak banner');
 let calls=0;await assert.rejects(S.resolveSocial('https://evil.example/x',async()=>{calls++;return new Response('');}));assert.equal(calls,0);
 const html=await readFile('public/index.html','utf8');assert(html.includes('id="sosmed"')&&html.includes('social.js')&&html.includes('social.css'));
 assert.equal(spawnSync(process.execPath,['--check','public/social.js']).status,0);
}
{ // Kamera Tamu: jadwal babak (WIB), kuota paket, dan alamat foto
 for(const f of ['api/kamera.js','server/kamera-store.mjs','server/kamera-fase.mjs','public/undangan-digital/vx-film.js','public/undangan-digital/vx-kamera.js','public/undangan-digital/vx-kelola-kamera.js'])assert.equal(spawnSync(process.execPath,['--check',f]).status,0,f);
 assert(config.rewrites.some(r=>r.source==='/foto/:id'));
 const K=await import('../server/kamera-fase.mjs'),t=s=>Date.parse(s+'+07:00');
 const d={paket:'premium',tanggal:'2027-01-05',jamMulai:'11:00',jamSelesai:'14:00'},j=K.jadwal(d,'besok');
 assert.deepEqual(j,{buka:t('2027-01-05T09:00'),tutup:t('2027-01-05T16:00'),rilis:t('2027-01-06T09:00')});
 const n=K.jadwal({jenis:'nikah',akadTanggal:'2027-02-06',akadMulai:'08:00',akadSelesai:'10:00',resepsiTanggal:'2027-02-07',resepsiMulai:'19:00',resepsiSelesai:'01:00'},'selesai');
 assert.deepEqual(n,{buka:t('2027-02-06T06:00'),tutup:t('2027-02-08T03:00'),rilis:t('2027-02-08T03:00')});
 assert.equal(K.jadwal({tanggal:''},'besok'),null);
 const rec={status:'lunas',data:d,kamera:{aktif:true,preset:'senja',rilis:'besok',maks:12,misi:[],paksa:''}},f=s=>K.publik(rec,t(s));
 assert.deepEqual(['2027-01-05T08:59','2027-01-05T09:00','2027-01-05T16:00','2027-01-06T09:00'].map(s=>f(s).fase),['tunggu','kamera','cuci','album']);
 assert.equal(f('2027-01-05T12:00').terbuka,false);assert.equal(f('2027-01-06T09:00').terbuka,true);
 assert.equal(K.publik({...rec,data:{...d,paket:'basic'}}),null);assert.equal(K.publik({...rec,kamera:{aktif:false}}),null);assert.equal(K.publik({status:'lunas',data:d}),null);
 assert.equal(K.kuotaOf('spesial','menunggu'),K.KUOTA.coba);assert.equal(K.kuotaOf('spesial','lunas'),250);
 assert.equal(K.jadwal(d,'3jam').rilis,t('2027-01-05T17:00'));
 const pr=K.publik({...rec,kamera:{...K.rapikan({aktif:true,lihat:'pemilik',suara:false}),paksa:'album'}},t('2027-01-06T10:00'));assert.equal(pr.terbuka,false);assert.equal(pr.suara,false);assert.equal(pr.unduh,true);
 const S=await import('../server/kamera-store.mjs');assert.equal(S.jenisFile('a.m4a'),'audio/mp4');
 for(const bad of ['admin/cred-1.json','kamera/abc1234/../../content.json','undangan/abc1234.json',''])assert.equal(S.bacaPath(bad),null);
}
{ // Halaman admin wajib login
 const had=process.env.BLOB_READ_WRITE_TOKEN;process.env.BLOB_READ_WRITE_TOKEN='tes';process.env.ADMIN_USERNAME='uji';process.env.ADMIN_PASSWORD='rahasia-uji';
 const A=await import('../server/admin-store.mjs'),R=c=>new Request('https://voltix.test/',{headers:c?{cookie:c}:{}});
 assert.equal(await A.isAuthed(R()),false);assert.equal(await A.isAuthed(R('vx_admin=9999999999.palsu')),false);
 assert.equal(await A.isAuthed(R((await A.sessionCookie()).split(';')[0])),true);
 const U=(await import('../api/undangan.js')).default;assert.equal((await U.fetch(new Request('https://voltix.test/api/undangan?list=1'))).status,401);
 delete process.env.ADMIN_USERNAME;delete process.env.ADMIN_PASSWORD;if(had)process.env.BLOB_READ_WRITE_TOKEN=had;else delete process.env.BLOB_READ_WRITE_TOKEN;
}
{ // Album Kamera Tamu mandiri
 for(const p of ['kamera-tamu','kamera-tamu/buat','kamera-tamu/kelola'])assert((await stat(`public/${p}/index.html`)).isFile());
 assert(config.rewrites.some(r=>r.source==='/album/:id'));
 const U=await import('../server/undangan-store.mjs'),K=await import('../server/kamera-fase.mjs');
 const d=U.cleanAlbum({nama:'<b>Pesta</b>',paket:'basic',acara:'x',tanggal:'2027-01-05',waPemesan:'0812 3456 7890',foto:'x'});
 assert.equal(d.paket,'premium');assert.equal(d.acara,'lainnya');assert.equal(d.waPemesan,'6281234567890');assert(!d.nama.includes('<'));assert(!('foto' in d));
 assert.equal(K.publik({status:'lunas',data:d,kamera:K.rapikan({aktif:true,maks:999,misi:[' a ','']})},Date.parse('2027-01-05T12:00+07:00')).maks,30);
}
{ // Nabung Nikah: akun, tema, dan penggabung data dua HP
 // tema cerita pernikahan: terdaftar di server, punya sampul, skrip sah
 {const TN=JSON.parse(await readFile('public/undangan-digital/tema-nikah.json','utf8')).themes,srv=(await readFile('api/undangan.js','utf8')).match(/THEMES_NIKAH = \[([^\]]+)\]/)[1];
 for(const t of TN){assert(srv.includes(`'${t.id}'`),'tema belum di server: '+t.id);assert((await stat(`public/assets/undangan-digital/nikah/${t.id}.webp`)).isFile())}
 assert.deepEqual(TN.filter(t=>t.cerita).map(t=>t.cerita).sort(),['film','popup','wayang']);assert.equal(spawnSync(process.execPath,['--check','public/undangan-digital/vx-cerita.js']).status,0)}
 for(const f of ['server/nabung-api.mjs','server/nabung-store.mjs','server/nabung-gabung.mjs','public/nabung-nikah/tema.js','public/nabung-nikah/app/sw.js'])assert.equal(spawnSync(process.execPath,['--check',f]).status,0,f);
 const N=await import('../server/nabung-store.mjs'),{gabung}=await import('../server/nabung-gabung.mjs'),app=await readFile('public/nabung-nikah/app/index.html','utf8');
 const W={};vm.runInNewContext(await readFile('public/nabung-nikah/tema.js','utf8'),{window:W});assert.deepEqual(Object.keys(W.TEMA),N.TEMA);
 for(const t of N.TEMA)for(const f of [`nabung-nikah/app/${t}.webmanifest`,`nabung-nikah/app/ikon/${t}-512.png`,`assets/nabung-nikah/${t}.webp`])assert((await stat('public/'+f)).isFile(),f);
 const sumber=(await readFile('server/nabung-gabung.mjs','utf8')).split('\n').slice(2).join('\n').replaceAll('export ','').trim();assert(app.includes(sumber),'penggabung di aplikasi harus sama dengan server');
 assert.equal(N.HARGA,5000);assert(app.includes('Tinggal bayar Rp5.000'));
 assert.equal(N.rapikanWa('0812-3456-7890'),'6281234567890');assert.equal(N.rapikanWa('123'),'');for(const p of ['111111','123456','12345','abcdef'])assert.throws(()=>N.cekPin(p));
 const x=(id,u,j)=>({id,u,jumlah:j,tanggal:'2027-01-01'}),a={items:[x('aaaaaa',1,10),x('bbbbbb',5,20)],w:{target:9},target:7,hapus:{}},b={items:[x('aaaaaa',3,11)],w:{target:2},target:1,hapus:{bbbbbb:6}};
 for(const g of [gabung(a,b),gabung(b,a)]){assert.deepEqual(g.items.map(i=>[i.id,i.jumlah]),[['aaaaaa',11]]);assert.equal(g.target,7);}
 const k=N.bersihkan({items:[{id:'aaaaaa',jumlah:5e3,tanggal:'2027-01-01',catatan:'<b>x',oleh:'Z'},{id:'../x',jumlah:1,tanggal:'2027-01-01'}],rek:{no:'12-34'}});assert.equal(k.items.length,1);assert.equal(k.items[0].catatan,'bx');assert.equal(k.items[0].oleh,'');assert.equal(k.rek.no,'1234');
 const had=process.env.BLOB_READ_WRITE_TOKEN;process.env.BLOB_READ_WRITE_TOKEN='tes';process.env.ADMIN_USERNAME='uji';process.env.ADMIN_PASSWORD='rahasia-uji';const A=(await import('../api/undangan.js')).default,P=(b,o)=>A.fetch(new Request('https://voltix.test/api/undangan?nabung=1',{method:'POST',headers:o?{origin:o}:{},body:JSON.stringify(b)}));
 assert.equal((await A.fetch(new Request('https://voltix.test/api/undangan?nabung=1&list=1'))).status,401);assert.equal((await A.fetch(new Request('https://voltix.test/api/undangan?nabung=1'))).status,401);
 assert.equal((await P({action:'status',id:'x',status:'lunas'})).status,401);assert.equal((await P({action:'simpan',data:{}})).status,401);assert.equal((await P({action:'masuk'},'https://jahat.test')).status,403);
 delete process.env.ADMIN_USERNAME;delete process.env.ADMIN_PASSWORD;
 if(had)process.env.BLOB_READ_WRITE_TOKEN=had;else delete process.env.BLOB_READ_WRITE_TOKEN;
}
{ // Jadwal pesanan banner: kuota, hari libur, ganti tanggal, dan data pelanggan tidak bocor
 for(const f of ['server/pesanan-inti.mjs','server/pesanan-store.mjs','server/pesanan-api.mjs'])assert.equal(spawnSync(process.execPath,['--check',f]).status,0,f);
 for(const p of ['pesan-banner','admin/pesanan'])assert((await stat(`public/${p}/index.html`)).isFile());
 const had=process.env.BLOB_READ_WRITE_TOKEN;process.env.BLOB_READ_WRITE_TOKEN='tes';process.env.VOLTIX_PESANAN_MEMORY='1';process.env.ADMIN_USERNAME='uji';process.env.ADMIN_PASSWORD='rahasia-uji';
 const I=await import('../server/pesanan-inti.mjs'),A=(await import('../api/recent-orders.js')).default,kue=(await (await import('../server/admin-store.mjs')).sessionCookie()).split(';')[0];
 const u='https://voltix.test/api/recent-orders?pesanan=1',ambil=(q='',c)=>A.fetch(new Request(u+q,{headers:c?{cookie:c}:{}}));let ip=0;
 const kirim=(b,c,o='https://voltix.test')=>A.fetch(new Request(u,{method:'POST',headers:{origin:o,'x-forwarded-for':String(++ip),...(c?{cookie:c}:{})},body:JSON.stringify(b)}));
 assert.equal(I.hariIni(Date.parse('2026-12-31T17:30:00Z')),'2027-01-01');// ganti hari mengikuti WIB
 let k=await (await ambil()).json();const t=I.tambah(k.hariIni,3),t2=I.tambah(k.hariIni,4),b={action:'pesan',produk:'Banner Ulang Tahun',ukuran:'200 × 100 cm',jumlah:2,tgl:t,teks:'Happy <b>Birthday</b>',nama:'Rahasia Sekali',wa:'0812-3456-7890'};
 assert.equal((await ambil('&admin=1')).status,401);assert.equal((await kirim({action:'hapus',id:'x'})).status,401);assert.equal((await kirim(b,'','https://jahat.test')).status,403);
 assert.equal((await kirim({action:'atur',atur:{kuota:2}},kue)).status,200);
 assert.equal((await kirim({...b,tgl:k.hariIni})).status,409);assert.equal((await kirim({...b,wa:'12'})).status,400);assert.equal((await kirim({...b,tgl:'2027-02-31'})).status,400);
 let r=await kirim(b);assert.equal(r.status,200);const satu=await r.json();assert(satu.teks.includes('Produk: Banner Ulang Tahun')&&!satu.teks.includes('<b>'));assert.equal(satu.pesanan.nama,'Rahasia');assert(!('wa' in satu.pesanan));
 assert.equal((await kirim({...b,wa:'081299990000'})).status,200);assert.equal((await kirim({...b,wa:'081299990001'})).status,409);
 const pub=await (await ambil()).text();assert(pub.includes(t)&&!/Rahasia|62812/.test(pub));assert.deepEqual(JSON.parse(pub).penuh,[t]);
 assert.equal((await kirim({action:'cek',no:satu.pesanan.no,wa:'081200000000'})).status,404);assert.equal((await (await kirim({action:'cek',no:satu.pesanan.no.toLowerCase(),wa:b.wa})).json()).pesanan.id,satu.pesanan.id);
 await kirim({action:'hari',tgl:t2,tutup:true},kue);assert.equal((await kirim({action:'pindah',id:satu.pesanan.id,tgl:t2})).status,409);
 await kirim({action:'hari',tgl:t2,tutup:false},kue);assert.equal((await kirim({action:'pindah',id:satu.pesanan.id,tgl:t2})).status,200);assert.deepEqual((await (await ambil()).json()).penuh,[]);
 await kirim({action:'ubah',id:satu.pesanan.id,status:'cetak'},kue);assert.equal((await kirim({action:'pindah',id:satu.pesanan.id,tgl:t})).status,409);
 assert.equal((await kirim({action:'simpan',nama:'Budi',produk:'Banner Usaha',ukuran:'100 × 100 cm',tgl:k.hariIni,sumber:'Shopee',jam:'15:00'},kue)).status,200);// admin bebas dari kuota
 {// foto, ACC desain, batal
  const g=Buffer.concat([Buffer.from('RIFF0000WEBP'),Buffer.alloc(200)]).toString('base64'),jp=async r=>(await r.json()).pesanan;
  const o=await jp(await kirim({...b,tgl:I.tambah(k.hariIni,6),wa:'081299990009',contoh:'/assets/../x.webp'})),f={action:'foto',id:o.id,data:g};assert.equal(o.contoh,'');
  assert.equal((await kirim({...f,data:Buffer.from('<svg onload=x>'.repeat(20)).toString('base64')})).status,400);assert.equal((await kirim({...f,id:'a'.repeat(20)})).status,404);
  let p;for(let i=0;i<4;i++)p=await jp(await kirim(f));assert.equal(p.foto.length,4);assert.equal((await kirim(f)).status,409);
  r=await ambil(`&foto=${o.id}/${p.foto[0]}`);assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/webp');assert.equal((await ambil(`&foto=${'a'.repeat(20)}/${p.foto[0]}`)).status,404);assert.equal((await ambil('&foto=../data.json')).status,404);
  assert.equal((await kirim({action:'jawab',id:o.id,setuju:true})).status,409);assert.equal((await kirim({action:'desain',id:o.id,data:g})).status,401);
  assert.equal((await kirim({action:'desain',id:o.id,data:g},kue)).status,200);assert.equal((await kirim({action:'batal',id:o.id})).status,409);assert.equal((await kirim({action:'jawab',id:o.id,setuju:false})).status,400);
  assert.equal((await jp(await kirim({action:'jawab',id:o.id,setuju:false,catatan:'Nama salah'}))).desain.hasil,'revisi');await kirim({action:'desain',id:o.id,data:g},kue);
  p=await jp(await kirim({action:'jawab',id:o.id,setuju:true}));assert.equal(p.desain.hasil,'setuju');assert.equal(p.desain.ke,2);await kirim({action:'hapus',id:o.id},kue);
  const x=await jp(await kirim({...b,tgl:I.tambah(k.hariIni,6),wa:'081299990010',contoh:'/assets/wisuda/W3.webp'}));assert.equal(x.contoh,'/assets/wisuda/W3.webp');assert.equal((await jp(await kirim({action:'batal',id:x.id}))).status,'batal');await kirim({action:'hapus',id:x.id},kue);
 }
 assert.equal((await (await ambil('&admin=1',kue)).json()).orders.length,3);await kirim({action:'atur',atur:{buka:false}},kue);assert.equal((await kirim({...b,tgl:t2})).status,409);
 delete process.env.VOLTIX_PESANAN_MEMORY;delete process.env.ADMIN_USERNAME;delete process.env.ADMIN_PASSWORD;if(had)process.env.BLOB_READ_WRITE_TOKEN=had;else delete process.env.BLOB_READ_WRITE_TOKEN;
}
{ // Akun pelanggan: email + sandi, Google, pesanan milik sendiri, pendaftar palsu tersingkir
 for(const f of ['server/akun-api.mjs','server/akun-store.mjs','server/blob-json.mjs'])assert.equal(spawnSync(process.execPath,['--check',f]).status,0,f);
 for(const p of ['akun','admin/akun'])assert((await stat(`public/${p}/index.html`)).isFile());
 const {generateKeyPairSync,sign}=await import('node:crypto'),had=process.env.BLOB_READ_WRITE_TOKEN,asli=globalThis.fetch,CID='123-abc.apps.googleusercontent.com';
 Object.assign(process.env,{BLOB_READ_WRITE_TOKEN:'tes',VOLTIX_PESANAN_MEMORY:'1',ADMIN_USERNAME:'uji',ADMIN_PASSWORD:'rahasia-uji'});
 const A=(await import('../api/recent-orders.js')).default,I=await import('../server/pesanan-inti.mjs'),adm=(await (await import('../server/admin-store.mjs')).sessionCookie()).split(';')[0];let ip=0;
 const u=j=>'https://voltix.test/api/recent-orders?'+j+'=1',P=(j,b,c,o='https://voltix.test')=>A.fetch(new Request(u(j),{method:'POST',headers:{origin:o,'x-forwarded-for':'a'+(++ip),...(c?{cookie:c}:{})},body:JSON.stringify(b)})),L=async c=>(await A.fetch(new Request(u('akun')+'&daftar=1',{headers:c?{cookie:c}:{}}))).json(),kue=r=>r.headers.get('set-cookie').split(';')[0];
 const d={action:'daftar',nama:'Rina Sari',wa:'081234500001',email:' Rina@Contoh.com ',sandi:'banner-ultah-9'};
 assert.equal((await P('akun',{...d,sandi:'pendek'})).status,400);assert.equal((await P('akun',d,'','https://jahat.test')).status,403);
 let r=await P('akun',d);assert.equal(r.status,200);assert(/HttpOnly; Secure; SameSite=Lax/.test(r.headers.get('set-cookie')));const c1=kue(r);assert(!/hash|garam/.test(await r.text()));assert.equal((await P('akun',d)).status,409);
 assert.equal((await P('akun',{action:'masuk',email:d.email,sandi:'salah-salah'})).status,401);assert.equal((await P('akun',{action:'masuk',email:'tidak@ada.com',sandi:'salah-salah'})).status,401);assert.equal((await P('akun',{action:'masuk',email:'rina@contoh.com',sandi:d.sandi})).status,200);
 const t=I.tambah(I.hariIni(),20),b={action:'pesan',produk:'Banner Acara',ukuran:'100 × 100 cm',tgl:t,teks:'x',nama:'Rina',wa:'081234500001'};
 await P('pesanan',{action:'atur',atur:{buka:true,kuota:9}},adm);
 await P('pesanan',b,c1);const tamu=(await (await P('pesanan',{...b,akun:'curang'})).json()).pesanan;let l=await L(c1);assert.equal(l.pesanan.length,1);assert(!JSON.stringify(l).includes('"akun":"'));
 assert.deepEqual(await L(),{akun:null,google:''});assert.equal((await L(c1.slice(0,-1)+(c1.endsWith('0')?'1':'0'))).akun,null);
 assert.equal((await P('akun',{action:'tambah',no:tamu.no,wa:'081200000000'},c1)).status,404);assert.equal((await (await P('akun',{action:'tambah',no:tamu.no,wa:b.wa},c1)).json()).pesanan.length,2);
 // Google
 const k=generateKeyPairSync('rsa',{modulusLength:2048}),lain=generateKeyPairSync('rsa',{modulusLength:2048}),kini=Math.floor(Date.now()/1000),e=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const tok=(x={},key=k,alg='RS256')=>{const s=e({alg,kid:'k1'})+'.'+e({iss:'https://accounts.google.com',aud:CID,sub:'g1',email:'rina@contoh.com',email_verified:true,name:'Rina Asli',iat:kini,exp:kini+600,...x});return s+'.'+sign('RSA-SHA256',Buffer.from(s),key.privateKey).toString('base64url')},G=x=>P('akun',{action:'google',credential:x});
 assert.equal((await G(tok())).status,503);process.env.GOOGLE_CLIENT_ID=CID;
 globalThis.fetch=async()=>Response.json({keys:[{...k.publicKey.export({format:'jwk'}),kid:'k1',alg:'RS256'}]});
 for(const x of [tok({aud:'lain'}),tok({iss:'https://jahat.test'}),tok({exp:kini-5}),tok({email_verified:false}),tok({},lain),tok({},k,'none'),'a.b.c'])assert.equal((await G(x)).status,401);
 r=await G(tok());assert.equal(r.status,200);const c2=kue(r);l=await L(c2);assert.equal(l.akun.nama,'Rina Asli');assert.equal(l.akun.sandi,false);assert.equal(l.akun.wa,'');assert.equal(l.google,CID);
 assert.equal((await L(c1)).akun,null);assert.equal((await P('akun',{action:'masuk',email:d.email,sandi:d.sandi})).status,401);// sandi & sesi pendaftar pertama gugur
 assert.equal((await G(tok({sub:'g2'}))).status,409);assert.equal((await P('akun',{action:'sandi',baru:'sandi-baru-77'},c2)).status,200);assert.equal((await L(c2)).akun,null);
 assert.equal((await P('akun',{action:'sementara',email:d.email})).status,401);const s=(await (await P('akun',{action:'sementara',email:d.email},adm)).json()).sandi;r=await P('akun',{action:'masuk',email:d.email,sandi:s});const c3=kue(r);assert.equal(r.status,200);
 assert.equal((await P('akun',{action:'hapus'},c3)).status,200);assert.equal((await L(c3)).akun,null);assert.equal((await (await A.fetch(new Request(u('pesanan')+'&id='+tamu.id))).json()).pesanan.id,tamu.id);
 globalThis.fetch=asli;for(const x of ['VOLTIX_PESANAN_MEMORY','ADMIN_USERNAME','ADMIN_PASSWORD','GOOGLE_CLIENT_ID'])delete process.env[x];if(had)process.env.BLOB_READ_WRITE_TOKEN=had;else delete process.env.BLOB_READ_WRITE_TOKEN;
}
{ // Ongkir & resi: tarif bertanda tangan, alamat tidak bocor, manual tanpa API key
 assert.equal(spawnSync(process.execPath,['--check','server/ongkir.mjs']).status,0);
 const had=process.env.BLOB_READ_WRITE_TOKEN,asli=globalThis.fetch;Object.assign(process.env,{BLOB_READ_WRITE_TOKEN:'tes',VOLTIX_PESANAN_MEMORY:'1',ADMIN_USERNAME:'uji',ADMIN_PASSWORD:'rahasia-uji'});
 const A=(await import('../api/recent-orders.js')).default,I=await import('../server/pesanan-inti.mjs'),O=await import('../server/ongkir.mjs'),adm=(await (await import('../server/admin-store.mjs')).sessionCookie()).split(';')[0];let ip=0;
 const u='https://voltix.test/api/recent-orders?pesanan=1',P=async(b,c)=>{const r=await A.fetch(new Request(u,{method:'POST',headers:{origin:'https://voltix.test','x-forwarded-for':'o'+(++ip),...(c?{cookie:c}:{})},body:JSON.stringify(b)}));return {s:r.status,d:await r.json()}},G=async q=>(await A.fetch(new Request(u+q))).json();
 await P({action:'atur',atur:{buka:true,kuota:50,posAsal:'15151'}},adm);assert.deepEqual((await G('&segar=1')).tarif,['JNE','GoSend','Lalamove']);
 const b={action:'pesan',produk:'Banner Acara',ukuran:'200 × 100 cm',jumlah:1,tgl:I.tambah(I.hariIni(),25),teks:'x',nama:'Sari Dewi',wa:'081277770001',kirim:'JNE',alamat:'Jalan Mawar Rahasia 7, Bandung',pos:'40115'};
 assert.equal((await P({...b,alamat:''})).s,400);assert.equal((await P({...b,pos:'12'})).s,400);assert.equal((await P({...b,action:'ongkir',kirim:'SPX'})).s,409);
 { // tabel tarif tanpa API key
  const cek=async x=>P({...b,action:'ongkir',maps:'https://www.google.com/maps/place/-6.2088,106.8456',...x}),h=I.HARGA;
  let q=await cek({});assert.equal(q.s,200);assert.equal(q.d.pilihan[0].harga,12000);assert.equal((await P({...b,wa:'081277770003',maps:'https://www.google.com/maps/place/-6.2088,106.8456',tarif:q.d.pilihan[0]})).d.pesanan.ongkir,12000);
  assert.equal((await cek({pos:'12950'})).d.pilihan[0].harga,10000);assert.equal((await cek({pos:'60111',jumlah:3})).d.pilihan[0].harga,60000);assert.equal((await cek({pos:'99111'})).s,409);
  globalThis.fetch=async()=>Response.json({code:'Ok',routes:[{distance:27400}]});q=await cek({kirim:'Lalamove'});assert.deepEqual(q.d.pilihan.map(x=>x.harga),[63100,105000]);
  globalThis.fetch=async()=>{throw Error('sibuk')};q=await cek({kirim:'GoSend',maps:'https://www.google.com/maps/place/-6.2189,106.8456'});assert.equal(q.s,200);assert(q.d.pilihan[0].harga>=40000&&q.d.pilihan[0].harga<=65000,String(q.d.pilihan[0].harga));globalThis.fetch=asli;
  assert.equal(I.hitungTarif(h,'GoSend',{km:2,gram:1000})[0].harga,13000);assert.equal(I.hitungTarif(h,'GoSend',{km:12,gram:1000})[0].harga,34200);assert.throws(()=>I.hitungTarif(h,'GoSend',{km:41,gram:1000}));assert.equal(I.hitungTarif(h,'Lalamove',{km:12,gram:30000}).length,1);
  { // cukup alamat: kode pos, wilayah, dan jarak dicari sendiri
   const L=await import('../server/lokasi.mjs'),a='Jl Mawar no 7 rt 2 rw 5, petogogan kebayoran baru jaksel',x={...b,wa:'081277770002',pos:'',alamat:a};
   assert.equal((await L.cariAlamat(a)).pos,'12170');assert.equal(await L.cariAlamat('Ciledug'),null);assert.equal((await L.cariAlamat('Jl Ciledug Raya 5, Pesanggrahan, Jakarta Selatan')).label,'Pesanggrahan, Jakarta Selatan');assert.equal((await L.cariAlamat('sudimara barat ciledug')).label,'Sudimara Barat, Ciledug, Tangerang');
   globalThis.fetch=async()=>Response.json({code:'Ok',routes:[{distance:12000}]});
   let q=await P({...x,action:'ongkir'});assert.equal(q.d.pilihan[0].harga,10000);assert.equal(q.d.tujuan,'Petogogan, Kebayoran Baru, Jakarta Selatan');
   const o=(await P({...x,tarif:q.d.pilihan[0]})).d.pesanan;assert.equal(o.ongkir,10000);assert.equal((await P({...x,alamat:'Jl Mawar 7, Coblong, Bandung',tarif:q.d.pilihan[0]})).d.pesanan.ongkir,null);
   q=await P({...x,action:'ongkir',kirim:'GoSend'});assert(q.d.pilihan[0].harga>32000&&q.d.pilihan[0].harga<38000,String(q.d.pilihan[0].harga));assert.equal((await P({...x,action:'ongkir',kirim:'Lalamove',alamat:'Jalan Sudirman 1, Jakarta Selatan'})).s,400);assert.equal((await P({...x,action:'ongkir',alamat:'rumah bu ani'})).s,400);
   globalThis.fetch=asli;
  }
  await P({action:'atur',atur:{buka:true,kuota:50,posAsal:'15151',harga:{...h,jneJabar:13500}}},adm);assert.equal((await cek({})).d.pilihan[0].harga,13500);
  await P({action:'atur',atur:{buka:true,kuota:50,posAsal:'15151',harga:h}},adm);
 }
 process.env.BITESHIP_API_KEY='biteship_test.x';let minta=[];
 globalThis.fetch=async(x,o={})=>{minta.push([String(x),o.body&&JSON.parse(o.body)]);return String(x).includes('/trackings/')?Response.json({success:true,history:[{note:'Paket diterima kurir',updated_at:'2026-12-30T10:00:00+07:00'},{note:'Paket tiba di Bandung',updated_at:'2026-12-31T09:00:00+07:00'}]}):Response.json({success:true,pricing:[{courier_service_name:'YES',duration:'1 day',price:28000},{courier_service_name:'Reguler',duration:'2 - 3 days',price:14000}]})};
 let r=await P({...b,action:'ongkir'});assert.equal(r.s,200);assert.equal(r.d.pilihan[0].harga,14000);assert.equal(r.d.gram,1000);assert.equal(minta[0][1].origin_postal_code,15151);assert.equal(minta[0][1].items[0].weight,1000);await P({...b,action:'ongkir'});assert.equal(minta.length,1);
 assert.equal((await P({...b,action:'ongkir',kirim:'SPX'})).s,409);assert.equal((await P({...b,action:'ongkir',kirim:'GoSend',maps:'https://jahat.test/x'})).s,400);
 r=await P({...b,action:'ongkir',kirim:'GoSend',maps:'https://www.google.com/maps/place/-6.2,106.8'});assert.equal(r.s,200);assert.equal(minta.at(-1)[1].destination_latitude,-6.2);
 const t=(await P({...b,action:'ongkir'})).d.pilihan[0];r=await P({...b,tarif:t});const o=r.d.pesanan;assert.equal(o.ongkir,14000);assert.equal(o.ongkirPasti,false);assert(r.d.teks.includes('Perkiraan ongkir: Rp14.000')&&r.d.teks.includes('Mawar'));
 assert.equal((await P({...b,tarif:{...t,harga:1}})).d.pesanan.ongkir,null);assert.equal((await P({...b,pos:'99999',tarif:t})).d.pesanan.ongkir,null);// tarif palsu / tujuan lain diabaikan
 assert(!JSON.stringify(await G('&id='+o.id)).includes('Mawar'));assert.equal((await P({action:'kirim',id:o.id,kirim:'JNE'})).s,401);assert.equal((await P({action:'kirim',id:o.id,kirim:'JNE',resi:'javascript:alert(1)'},adm)).s,400);
 assert.equal((await P({action:'kirim',id:o.id,kirim:'JNE',layanan:'REG',ongkir:'Rp 16.000',resi:'JX1234567890'},adm)).s,200);const p=(await G('&id='+o.id)).pesanan;assert.equal(p.status,'dikirim');assert.equal(p.ongkir,16000);assert.equal(p.ongkirPasti,true);assert.equal(p.lacak,true);
 assert.equal((await G('&lacak='+o.id)).riwayat[0].ket,'Paket tiba di Bandung');delete process.env.BITESHIP_API_KEY;assert.equal((await G('&id='+o.id)).pesanan.lacak,false);
 // AgenWebsite (4 kurir) + KlikResi (lacak JNE & SPX)
 process.env.AGENWEBSITE_API_KEY='awk_live_x';process.env.KLIKRESI_API_KEY='klik-uji-1';minta=[];
 globalThis.fetch=async(x,o={})=>{x=String(x);const m=o.body&&JSON.parse(o.body);minta.push([x,m,o.headers]);if(x.includes('klikresi'))return Response.json({data:{status:'IN_TRANSIT',histories:[{message:'Dijemput kurir',date:'2026-12-30T10:00:00+07:00'},{message:'Tiba di hub',date:'2026-12-31T09:00:00+07:00'}]}});const c=m.couriers[0],s={jne:'JNE Reguler',spx:'SPX Standard',gosend:'GoSend Instant',lalamove:'Lalamove Motorcycle'}[c];return Response.json({success:true,data:{rates:[{courier_code:c,service_name:s,cost:12000.4,etd_text:'2-3 days'},{courier_code:'lain',service_name:'x',cost:1}]}})};
 assert.deepEqual((await G('&segar=1')).tarif,['JNE','SPX','GoSend','Lalamove']);
 for(const [k,n] of [['JNE','Reguler'],['SPX','Standard'],['GoSend','Instant'],['Lalamove','Motorcycle']]){const r=await P({...b,action:'ongkir',kirim:k,pos:'12950',maps:'https://www.google.com/maps/place/-6.21,106.81'});assert.equal(r.s,200,k);assert.equal(r.d.pilihan.length,1);assert.equal(r.d.pilihan[0].layanan,n);assert.equal(r.d.pilihan[0].harga,12000);const q=minta.at(-1);assert.equal(q[2]['x-api-key'],'awk_live_x');assert.equal(q[1].shipper.zipcode,'15151');assert.equal(q[1].destination.latlng,k==='GoSend'||k==='Lalamove'?'-6.21,106.81':undefined)}
 {const o=(await P({...b,kirim:'SPX'})).d.pesanan;await P({action:'kirim',id:o.id,kirim:'SPX',resi:'SPXID0123456789'},adm);assert.equal((await G('&id='+o.id)).pesanan.lacak,true);assert.equal((await G('&lacak='+o.id)).riwayat[0].ket,'Tiba di hub');assert(minta.at(-1)[0].endsWith('/api/trackings/SPXID0123456789/couriers/spx'));}
 {const o=(await P({...b,kirim:'Lalamove'})).d.pesanan;await P({action:'kirim',id:o.id,kirim:'Lalamove',resi:'https://share.lalamove.com/abc'},adm);assert.equal((await G('&id='+o.id)).pesanan.lacak,false);}
 delete process.env.AGENWEBSITE_API_KEY;delete process.env.KLIKRESI_API_KEY;
 globalThis.fetch=asli;for(const x of ['VOLTIX_PESANAN_MEMORY','ADMIN_USERNAME','ADMIN_PASSWORD'])delete process.env[x];if(had)process.env.BLOB_READ_WRITE_TOKEN=had;else delete process.env.BLOB_READ_WRITE_TOKEN;
}
// Tanya Volti (Gemini): key tidak bocor, mati tanpa key, harga produk cetak tidak bocor.
{
 for(const f of ['server/volti-api.mjs','server/volti-ai.mjs','public/volti-ai.js'])assert.equal(spawnSync(process.execPath,['--check',f]).status,0,f);
 const V=await import('../server/volti-ai.mjs');const vApi=(await import('../api/recent-orders.js')).default;
 const lama=process.env.GEMINI_API_KEY,asli=globalThis.fetch,err=console.error;console.error=()=>{};
 const kirim=(b,origin='https://voltix.test',ip='1')=>vApi.fetch(new Request('https://voltix.test/api/recent-orders?volti=1',{method:'POST',headers:{'x-forwarded-for':ip,...(origin?{origin}:{})},body:JSON.stringify(b)}));
 const tanya={pesan:[{dari:'kakak',teks:'Harga banner?'}]};
 try{
  delete process.env.GEMINI_API_KEY;
  assert.deepEqual(await (await vApi.fetch(new Request('https://voltix.test/api/recent-orders?volti=1'))).json(),{aktif:false});
  assert.equal((await kirim(tanya)).status,503);
  process.env.GEMINI_API_KEY='kunci-tes';
  const minta=[];globalThis.fetch=async(u,o)=>{minta.push({u,o});return minta.length===1?new Response('kunci-tes',{status:500}):Response.json({candidates:[{content:{parts:[{text:'mikir',thought:true},{text:'Mulai **Rp32.000**, Kak.'}]}}]});};
  let r=await kirim(tanya);assert.equal(r.status,200);assert.deepEqual(await r.json(),{teks:'Mulai Rp32.000, Kak.'});
  assert.equal(minta.length,2);assert(minta.every(m=>!m.u.includes('kunci-tes')&&m.o.headers['x-goog-api-key']==='kunci-tes'));
  globalThis.fetch=async()=>new Response('kunci-tes',{status:403});
  r=await kirim(tanya);assert.equal(r.status,502);assert(!(await r.text()).includes('kunci-tes'));
  assert.equal((await kirim(tanya,'https://lain.test')).status,403);assert.equal((await kirim(tanya,null)).status,403);
  assert.equal((await kirim({pesan:[{dari:'kakak',teks:'x'.repeat(501)}]})).status,400);assert.equal((await kirim({})).status,400);
  let s;for(let i=0;i<9;i++)s=(await kirim({},undefined,'2')).status;assert.equal(s,429);
 }finally{globalThis.fetch=asli;console.error=err;if(lama===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=lama;}
 // Harga produk cetak disembunyikan: tidak boleh muncul di katalog maupun data Volti AI.
 assert(!/Rp\s?\d/.test(await readFile('public/products.json','utf8')));assert(!/Rp\s?\d/.test(V.PENGETAHUAN.split('UNDANGAN DIGITAL (')[0]));
}
const listed=await readdir('.');assert(!listed.includes('.openai'));assert(!listed.includes('.env'));assert(!listed.includes('node_modules'));
console.log('PASS — static assets, hero image, unique IDs, JS syntax, tariffs, safe pin redirects, routes, Vercel endpoint, HTTP errors.');
