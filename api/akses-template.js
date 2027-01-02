import {isAuthed} from '../server/admin-store.mjs';

const respond=(data,status=200)=>Response.json(data,{status,headers:{
  'Cache-Control':'private, no-store, max-age=0','X-Robots-Tag':'noindex',
  'X-Content-Type-Options':'nosniff','Vary':'Cookie'
}});

export default {
  async fetch(request) {
    if(request.method!=='POST')return respond({error:'Metode tidak tersedia.'},405);
    if(request.headers.get('origin')!==new URL(request.url).origin ||
       !/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||'')){
      return respond({error:'Permintaan tidak diizinkan.'},403);
    }
    try{
      if(!await isAuthed(request))return respond({error:'Masuk ke dashboard admin terlebih dahulu.'},401);
      const raw=await request.text();
      if(raw.length>256)return respond({error:'Permintaan terlalu panjang.'},413);
      let body;
      try{body=JSON.parse(raw)}catch{return respond({error:'Permintaan tidak valid.'},400)}
      const code=body?.code;
      if(typeof code!=='string'||!/^WT(0[1-9]|1[0-9]|20)$/.test(code))return respond({error:'Kode tidak valid.'},400);
      if(body.confirmed!==true)return respond({error:'Periksa dana masuk terlebih dahulu.'},400);
      const links=JSON.parse(process.env.VOLTIX_CANVA_LINKS||'{}');
      const link=links[code];
      if(typeof link!=='string'||!/^https:\/\/canva\.link\/[A-Za-z0-9_-]+$/.test(link)){
        return respond({error:'Tautan belum tersedia. Siapkan desain dari PDF asli di folder Voltix – Impor Canva Wisuda Trio, lalu buat Tautan template di Canva.'},404);
      }
      return respond({code,link});
    }catch{return respond({error:'Tidak dapat mengambil tautan. Coba lagi nanti.'},503)}
  }
};
