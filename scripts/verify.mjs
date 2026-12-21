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
{ // Jadwal Instagram & TikTok
 const keep={...process.env};
 Object.assign(process.env,{VOLTIX_JADWAL_MEMORY:'1',BLOB_READ_WRITE_TOKEN:'vercel_blob_rw_tes',JADWAL_PIN:'123456',CRON_SECRET:'rahasia-cron-1',IG_APP_ID:'111',IG_APP_SECRET:'igs',TIKTOK_CLIENT_KEY:'ttk',TIKTOK_CLIENT_SECRET:'tts'});
 const J=await import('../server/jadwal-store.mjs');const api=(await import('../api/jadwal.js')).default;
 assert.equal(spawnSync(process.execPath,['--check','api/jadwal.js']).status,0);
 assert.deepEqual(J.unseal(J.seal({a:1})),{a:1});assert(!J.seal({tok:'RAHASIA'}).includes('RAHASIA'));
 assert(J.pinOk('123456')&&!J.pinOk('12345')&&!J.pinOk(''));
 const st=J.makeState('instagram');assert(J.checkState('instagram',st));assert(!J.checkState('tiktok',st));assert(!J.checkState('instagram',st.slice(0,-2)+'xx'));
 assert(J.connectUrl('instagram','https://v.test/x').includes('redirect_uri=https%3A%2F%2Fv.test%2Fjadwal%2Fig'));
 assert(J.connectUrl('tiktok','https://v.test/x').startsWith('https://www.tiktok.com/v2/auth/authorize/?client_key=ttk'));
 const IMG='https://abc.public.blob.vercel-storage.com/uploads/jadwal-a-XyZ.jpg',VID='https://abc.public.blob.vercel-storage.com/uploads/jadwal-v-XyZ.mp4';
 assert.throws(()=>J.newPost({platforms:['tiktok'],media:[{url:IMG}],now:true}),/1 video/);
 assert.throws(()=>J.newPost({platforms:['instagram'],media:[{url:'https://evil.com/a.jpg'}],now:true}),/foto atau video/);
 assert.throws(()=>J.newPost({platforms:['instagram'],media:[{url:IMG}],at:'2020-01-01T00:00:00Z'}),/lewat/);
 assert.equal(J.newPost({platforms:['instagram','x'],media:[{url:IMG}],now:true}).platforms.join(),'instagram');
 assert.deepEqual(J.chunks(3e6),{chunk:3e6,count:1});assert.deepEqual(J.chunks(150*1048576),{chunk:10485760,count:15});
 // tanpa PIN ditolak, cron tanpa secret ditolak
 const call=b=>api.fetch(new Request('https://v.test/api/jadwal',{method:'POST',headers:{'content-type':'application/json',origin:'https://v.test'},body:JSON.stringify(b)}));
 assert.equal((await call({action:'load',pin:'salah1'})).status,401);
 assert.equal((await api.fetch(new Request('https://v.test/api/jadwal?run=1'))).status,401);
 assert.equal((await call({action:'status'})).status,200);
 // login IG + TikTok (respons tiruan)
 const log=[];
 const fake=async(u,o={})=>{u=String(u);log.push((o.method||'GET')+' '+u.split('?')[0]);
  if(u.startsWith('https://api.instagram.com/oauth/access_token'))return Response.json({access_token:'short',user_id:9});
  if(u.startsWith('https://graph.instagram.com/access_token'))return Response.json({access_token:'IGLONG',expires_in:5184000});
  if(u.includes('/me?'))return Response.json({user_id:'1784',username:'voltixprinting'});
  if(u.endsWith('/1784/media'))return Response.json({id:'C1'});
  if(u.includes('/C1?'))return Response.json({status_code:'FINISHED'});
  if(u.endsWith('/1784/media_publish'))return Response.json({id:'P1'});
  if(u.includes('/P1?'))return Response.json({permalink:'https://www.instagram.com/p/P1/'});
  if(u.endsWith('/v2/oauth/token/'))return Response.json({access_token:'TTACC',expires_in:86400,open_id:'o1',refresh_token:'R',refresh_expires_in:31536000});
  if(u.includes('/v2/user/info/'))return Response.json({data:{user:{display_name:'Voltix'}},error:{code:'ok'}});
  if(u===VID)return new Response(new Uint8Array(2000));
  if(u.endsWith('/video/init/'))return Response.json({data:{publish_id:'PUB1',upload_url:'https://up.tiktok.test/u'},error:{code:'ok',message:''}});
  if(u==='https://up.tiktok.test/u'){assert.equal(o.headers['content-range'],'bytes 0-1999/2000');return new Response(null,{status:201});}
  if(u.endsWith('/status/fetch/'))return Response.json({data:{status:'PUBLISH_COMPLETE'},error:{code:'ok',message:''}});
  return new Response('{"error":{"message":"tak terduga '+u+'"}}',{status:400});};
 assert.equal(await J.finishLogin('instagram','kode#_','https://v.test/jadwal/ig',fake),'@voltixprinting');
 assert.equal(await J.finishLogin('tiktok','kode','https://v.test/jadwal/tiktok',fake),'Voltix');
 const s=await J.readState();assert.equal(s.ig.token,'IGLONG');assert.equal(s.tt.refresh,'R');
 s.posts.unshift(J.newPost({platforms:['instagram'],media:[{url:IMG}],caption:'Halo',now:true}),J.newPost({platforms:['tiktok','instagram'],media:[{url:VID}],caption:'Video',now:true,ttPrivacy:'SELF_ONLY'}));
 s.posts.push(J.newPost({platforms:['instagram'],media:[{url:IMG}],at:new Date(Date.now()+86400000).toISOString()}));
 await J.writeState(s);
 const out=await J.processDue({f:fake});assert.equal(out.checked,2);
 const s2=await J.readState();
 assert.deepEqual(s2.posts.map(p=>p.status),['terbit','terbit','terjadwal']);
 assert.equal(s2.posts[0].result.instagram.link,'https://www.instagram.com/p/P1/');assert.equal(s2.posts[1].result.tiktok.ok,true);
 assert(log.includes('PUT https://up.tiktok.test/u'));
 // kegagalan tercatat, bukan crash
 s2.posts.push(J.newPost({platforms:['instagram'],media:[{url:IMG}],now:true}));s2.ig.id='999';await J.writeState(s2);
 await J.processDue({f:fake});const s3=await J.readState();const g=s3.posts.at(-1);assert.equal(g.status,'gagal');assert(g.result.instagram.error);
 const html=await readFile('public/admin/jadwal/index.html','utf8');assert(html.includes('blob-upload.js'));assert((await stat('public/admin/jadwal/blob-upload.js')).size>10000);
 assert(config.rewrites.some(r=>r.source==='/jadwal/ig'));
 for(const k of Object.keys(process.env))if(!(k in keep))delete process.env[k];Object.assign(process.env,keep);
}
const listed=await readdir('.');assert(!listed.includes('.openai'));assert(!listed.includes('.env'));assert(!listed.includes('node_modules'));
console.log('PASS — static assets, hero image, unique IDs, JS syntax, tariffs, safe pin redirects, routes, Vercel endpoint, HTTP errors.');
