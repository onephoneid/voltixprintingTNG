/* Film Voltix: lima gaya warna untuk Kamera Tamu. css = pratinjau langsung, olah() = hasil akhir di canvas. */
(function(){
  var F={
    senja:{nama:'Senja',ket:'Hangat keemasan',css:'sepia(.28) saturate(1.35) contrast(1.05) brightness(1.04)',sat:1.18,con:1.06,r:[14,1.05],g:[6,1],b:[-10,.9],vig:.32,grain:9},
    permen:{nama:'Permen',ket:'Cerah dan segar',css:'saturate(1.6) contrast(1.06) brightness(1.06)',sat:1.5,con:1.06,r:[8,1.03],g:[4,1],b:[8,1.03],vig:.1,grain:4},
    koran:{nama:'Koran',ket:'Hitam putih klasik',css:'grayscale(1) contrast(1.22)',sat:0,con:1.24,r:[0,1],g:[0,1],b:[0,1],vig:.34,grain:16},
    malam:{nama:'Lampu Malam',ket:'Biru sinematik',css:'saturate(1.15) contrast(1.14) brightness(.94) hue-rotate(-8deg)',sat:1.08,con:1.16,r:[-8,.97],g:[0,1],b:[16,1.05],vig:.42,grain:11},
    saku:{nama:'Saku 2003',ket:'Kamera saku jadul',css:'contrast(1.16) saturate(.86) brightness(1.1)',sat:.84,con:1.16,r:[10,1.02],g:[12,1.02],b:[6,1],vig:.2,grain:13}
  };
  function lut(con,o){var a=new Uint8ClampedArray(256);for(var i=0;i<256;i++)a[i]=((i-128)*con+128)*o[1]+o[0];return a}
  function olah(ctx,w,h,id,cap){
    var f=F[id]||F.senja,im=ctx.getImageData(0,0,w,h),d=im.data,R=lut(f.con,f.r),G=lut(f.con,f.g),B=lut(f.con,f.b),s=f.sat,gr=f.grain,seed=7;
    for(var i=0;i<d.length;i+=4){
      var r=d[i],g=d[i+1],b=d[i+2],l=.3*r+.59*g+.11*b;
      seed=(seed*16807)%2147483647;var n=(seed/2147483647-.5)*gr;
      r=l+(r-l)*s;g=l+(g-l)*s;b=l+(b-l)*s;
      d[i]=R[r<0?0:r>255?255:r|0]+n;d[i+1]=G[g<0?0:g>255?255:g|0]+n;d[i+2]=B[b<0?0:b>255?255:b|0]+n;
    }
    ctx.putImageData(im,0,0);
    var v=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.38,w/2,h/2,Math.max(w,h)*.68);
    v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,'+f.vig+')');ctx.fillStyle=v;ctx.fillRect(0,0,w,h);
    if(cap){ctx.font='700 '+Math.round(w*.038)+'px "Courier New",monospace';ctx.textAlign='right';ctx.shadowColor='rgba(255,80,0,.8)';ctx.shadowBlur=w*.008;ctx.fillStyle='#ffb14a';ctx.fillText(cap,w*.95,h*.962);ctx.shadowBlur=0}
  }
  function cap(t){var d=new Date(t||Date.now()),p=function(n){return String(n).padStart(2,'0')};return p(d.getDate())+' '+p(d.getMonth()+1)+" '"+String(d.getFullYear()).slice(2)}
  /* Album contoh memakai ilustrasi tema Voltix, bukan foto orang sungguhan. [gambar, x, y, lebar, nama, misi, pesan] */
  var A='/assets/undangan-digital/poster/';
  var CONTOH=[
    ['pesta-permen',.06,.27,.88,'Tante Rina','Foto bareng yang ulang tahun','Kompak banget berdua!'],
    ['dinosaurus',.25,.42,.5,'Om Bagas','Kue sebelum dipotong',''],
    ['safari',.02,.22,.72,'Kak Dita','Senyum paling lebar','Yang paling heboh hari ini'],
    ['sirkus-ceria',.12,.24,.84,'Nenek Ratna','',''],
    ['putri-kastil',.02,.24,.66,'Bunda','Senyum paling lebar',''],
    ['koki-cilik',.28,.38,.6,'Kak Sari','Momen tiup lilin','Sebentar lagi tiup lilin'],
    ['kemah-petualang',.3,.36,.64,'Pak Hendra','',''],
    ['bawah-laut',.02,.26,.7,'Mama Naura','Kado paling besar',''],
    ['dinosaurus',.3,.24,.46,'Kak Dimas','Senyum paling lebar','Ketawanya nular']
  ];
  /* ilustrasi 3D per jenis acara */
  function acara(j,id,lebar){if(['nikah','khitan','wisuda','lainnya'].indexOf(j)<0)return contoh(0,id,lebar);var w=lebar||480,h=Math.round(w*4/3);
    return new Promise(function(ok,no){var im=new Image();im.onload=function(){var cv=document.createElement('canvas');cv.width=w;cv.height=h;var x=cv.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,w,h);olah(x,w,h,id||'senja',cap());ok({url:cv.toDataURL('image/jpeg',.86)})};im.onerror=no;im.src='/assets/kamera-tamu/acara-'+j+'.webp'})}
  function contoh(i,id,lebar){var c=CONTOH[i%CONTOH.length],w=lebar||480,h=Math.round(w*4/3);
    return new Promise(function(ok,no){var im=new Image();im.onload=function(){var cv=document.createElement('canvas');cv.width=w;cv.height=h;var x=cv.getContext('2d',{willReadFrequently:true}),sw=c[3]*im.width,sh=sw*4/3;
      x.drawImage(im,c[1]*im.width,Math.min(c[2]*im.height,im.height-sh),sw,sh,0,0,w,h);olah(x,w,h,id||'senja',cap());ok({url:cv.toDataURL('image/jpeg',.86),at:Date.now()-i*42e4,nama:c[4],misi:c[5],pesan:c[6]})};im.onerror=no;im.src=A+c[0]+'.webp'})}
  window.VXFILM={daftar:F,olah:olah,cap:cap,contoh:contoh,acara:acara,jumlahContoh:CONTOH.length};
})();
