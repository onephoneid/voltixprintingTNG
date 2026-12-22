/* Unduh banyak foto sekaligus dalam satu ZIP (tanpa kompresi, foto sudah terkompresi). */
(function(){
  var T=null;function crc(u){if(!T){T=[];for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;T[n]=c>>>0}}var r=-1;for(var i=0;i<u.length;i++)r=T[(r^u[i])&255]^(r>>>8);return (r^-1)>>>0}
  function zip(F){var out=[],cd=[],of=0,te=new TextEncoder();F.forEach(function(f){var n=te.encode(f.n),c=crc(f.d),h=new DataView(new ArrayBuffer(30)),e=new DataView(new ArrayBuffer(46));
      h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,33,true);h.setUint32(14,c,true);h.setUint32(18,f.d.length,true);h.setUint32(22,f.d.length,true);h.setUint16(26,n.length,true);
      e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x800,true);e.setUint16(14,33,true);e.setUint32(16,c,true);e.setUint32(20,f.d.length,true);e.setUint32(24,f.d.length,true);e.setUint16(28,n.length,true);e.setUint32(42,of,true);
      out.push(h.buffer,n,f.d);cd.push(e.buffer,n);of+=30+n.length+f.d.length});
    var sz=0;cd.forEach(function(b){sz+=b.byteLength});var z=new DataView(new ArrayBuffer(22));z.setUint32(0,0x06054b50,true);z.setUint16(8,F.length,true);z.setUint16(10,F.length,true);z.setUint32(12,sz,true);z.setUint32(16,of,true);return new Blob(out.concat(cd,[z.buffer]),{type:'application/zip'})}
  var EXT={'image/jpeg':'.jpg','image/webp':'.webp','audio/mp4':'.m4a','audio/webm':'.webm','audio/ogg':'.ogg'};
  function ambil(D,kabar){var F=[],i=0;return (function lanjut(){if(i>=D.length)return Promise.resolve(F);var m=i,part=D.slice(i,i+4);i+=4;if(kabar)kabar(Math.min(i,D.length),D.length);
    return Promise.all(part.map(function(x,j){return fetch(x.url).then(function(r){if(!r.ok)throw new Error('gagal');return r.blob()}).then(function(b){F[m+j]={nama:x.nama+(EXT[(b.type||'').split(';')[0]]||'.jpg'),blob:b}})})).then(lanjut)})()}
  function simpan(blob,n){var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=n;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},6e4)}
  function jadi(F){return Promise.all(F.map(function(f){return f.blob.arrayBuffer().then(function(d){return {n:f.nama,d:new Uint8Array(d)}})})).then(zip)}
  window.VXZIP={ambil:ambil,simpan:simpan,jadi:jadi,nama:function(f,n){return String(n).padStart(3,'0')+'-'+((f.nama||'tamu').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'')||'tamu')},
    unduh:function(D,n,kabar){return ambil(D,kabar).then(jadi).then(function(z){simpan(z,n)})}};
})();
