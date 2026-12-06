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
// Studio Desain: unggah desain customer hanya PNG/JPG asli, dari origin sendiri, dan butuh Blob.
{
 const designApi=(await import('../api/design.js')).default;
 const dhtml=await readFile('public/desain/index.html','utf8');
 for(const [,value] of dhtml.matchAll(/(?:src|href)="(\/[^"]+)"/g)){const path=value.split(/[?#]/)[0].replace(/^\//,'');if(!path)continue;const st=await stat(resolve('public',path));assert(st.isFile()||st.isDirectory(),path);}
 const post=(body,origin='https://voltix.test')=>designApi.fetch(new Request('https://voltix.test/api/design',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:typeof body==='string'?body:JSON.stringify(body)}));
 const jpg=Buffer.from([0xff,0xd8,0xff,0xe0,1,2,3,4]).toString('base64'),png=Buffer.from([0x89,0x50,0x4e,0x47,13,10,26,10,0,0,0,13]).toString('base64');
 assert.equal((await designApi.fetch(new Request('https://voltix.test/api/design'))).status,405);
 assert.equal((await post({type:'image/jpeg',data:jpg},'https://other.test')).status,403);
 assert.equal((await post('{broken')).status,400);
 assert.equal((await post({type:'image/gif',data:jpg})).status,400);
 assert.equal((await post({type:'image/png',data:jpg})).status,400);
 assert.equal((await post({type:'image/jpeg',data:''})).status,413);
 const saved={a:process.env.BLOB_READ_WRITE_TOKEN,b:process.env.BLOB_STORE_ID};delete process.env.BLOB_READ_WRITE_TOKEN;delete process.env.BLOB_STORE_ID;
 assert.equal((await post({type:'image/png',data:png})).status,503);
 if(saved.a)process.env.BLOB_READ_WRITE_TOKEN=saved.a;if(saved.b)process.env.BLOB_STORE_ID=saved.b;
 for(const file of ['api/design.js','public/desain/studio.js','public/desain/templates.js'])assert.equal(spawnSync(process.execPath,['--check',file]).status,0,`Syntax: ${file}`);
}
const listed=await readdir('.');assert(!listed.includes('.openai'));assert(!listed.includes('.env'));assert(!listed.includes('node_modules'));
console.log('PASS — static assets, hero image, unique IDs, JS syntax, tariffs, safe pin redirects, routes, Vercel endpoint, HTTP errors.');
