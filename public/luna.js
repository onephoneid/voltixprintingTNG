/* Voltix — tema LUNA: tab produk, galeri bertab, halaman produk (#produk=...), lacak pesanan.
   Halaman produk mengisi formulir pesanan yang sudah ada (order-dialog), jadi alamat, ongkir,
   nomor order, dan kode affiliate tetap berjalan seperti biasa. */
(function(){
  'use strict';
  var WA='https://wa.me/6283893793285?text=';
  var $=function(s,r){return (r||document).querySelector(s);},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};
  var main=$('main'),view=$('#produk-view');
  if(!main||!view)return;

  /* pilihan: [teks di layar, nilai "Ukuran" di formulir] */
  var KONSUL='Konsultasikan ukuran',CUSTOM='Ukuran custom';
  var P={
    ultah:{form:'Banner Ulang Tahun',galeri:'/template?k=ulang-tahun',desk:'Banner dengan nama, usia, foto, dan tema favorit si kecil.',opsi:[['100 × 100 cm'],['200 × 150 cm'],['200 × 100 cm'],['60 × 160 cm'],['Ukuran lain',KONSUL]]},
    usaha:{form:'Banner Usaha',galeri:'#galeri-umkm',desk:'Kenalkan usaha, menu, dan promo andalan.',opsi:[['100 × 100 cm'],['200 × 100 cm'],['200 × 150 cm'],['Ukuran lain',KONSUL]]},
    wisuda:{form:'Banner Wisuda',galeri:'/template?k=wisuda',desk:'Pilih desain, ganti nama dan foto, dicetak lengkap dengan stand.',opsi:[['60 × 160 cm + stand','60 × 160 cm'],['Ukuran lain',KONSUL]]},
    stiker:{form:'Stiker',galeri:'#galeri-stiker',desk:'Stiker dengan gambar atau logo kamu sendiri.',opsi:[['Ukuran bebas',KONSUL]]},
    undangan:{form:'Kartu Undangan',galeri:'#galeri-undangan',desk:'Pilih tema favorit, lalu sesuaikan nama dan detail acara si kecil.',opsi:[['Tanya admin',KONSUL]]},
    baju:{form:'Baju Custom',galeri:'#galeri-baju',desk:'Desain depan dan belakang untuk acara, komunitas, atau keluarga.',opsi:[['S'],['M'],['L'],['XL'],['XXL'],['Campur ukuran','Campur ukuran — tulis di catatan']]},
    poster:{form:'Poster Custom',galeri:'#galeri-poster',desk:'Untuk promosi, edukasi, atau dekorasi.',opsi:[['A4','A4 (21 × 29,7 cm)'],['A3','A3 (29,7 × 42 cm)'],['A2','A2 (42 × 59,4 cm)'],['A0','A0 (84,1 × 118,9 cm)']]},
    gantungan:{form:'Gantungan Kunci',galeri:'#galeri-gantungan-kunci',desk:'Sentuhan kecil untuk brand dan souvenir kamu.',opsi:[['Bentuk bebas',KONSUL]]},
    review:{form:'Google Review Card',galeri:'#galeri-google-review',desk:'Kartu QR untuk memudahkan pelanggan memberi ulasan di Google.',opsi:[['Kartu saja',KONSUL],['Kartu + stand',KONSUL]]},
    neon:{form:'Neon Box',galeri:'',desk:'Buat nama usahamu lebih mudah terlihat.',opsi:[['Ukuran bebas',KONSUL]]}
  };
  var KIRIM=[['GoSend','gosend'],['JNE','jne'],['Ambil sendiri','pickup'],['Kurir lain','consult']],BAYAR=[['QRIS'],['Transfer BCA']];

  /* ---------- tab produk ---------- */
  var cards=$$('#layanan .lu-card'),lagi=$('#lu-lagi'),AWAL=10,kat='semua',semua=false;
  function susun(){
    var cocok=cards.filter(function(c){return kat==='semua'||c.dataset.kat===kat;}),n=semua?cocok.length:Math.min(AWAL,cocok.length);
    cards.forEach(function(c){var i=cocok.indexOf(c);c.hidden=i<0||i>=n;});
    lagi.hidden=n>=cocok.length;
    $('p',lagi).textContent='Menampilkan '+n+' dari '+cocok.length+' produk';
    $('button',lagi).textContent='Tampilkan Lebih Banyak ('+(cocok.length-n)+' lagi)';
    $$('[data-lu-tab]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.luTab===kat));});
  }
  function pilihKat(k){kat=k;semua=false;susun();}
  $$('[data-lu-tab]').forEach(function(b){b.addEventListener('click',function(){pilihKat(b.dataset.luTab);});});
  $$('[data-lu-kat]').forEach(function(a){a.addEventListener('click',function(){pilihKat(a.dataset.luKat);});});
  $('button',lagi).addEventListener('click',function(){semua=true;susun();});
  susun();

  /* ---------- galeri bertab ---------- */
  var gal=$$('main>section.display-section'),gtab=$('#lu-gtab');
  function bukaGaleri(id){
    if(!gal.some(function(s){return s.id===id;}))return false;
    gal.forEach(function(s){s.classList.toggle('lu-gal-off',s.id!==id);});
    $$('button',gtab).forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.g===id));});
    return true;
  }
  if(gtab&&gal.length){
    $$('button',gtab).forEach(function(b){b.addEventListener('click',function(){bukaGaleri(b.dataset.g);});});
    bukaGaleri(gal[0].id);
  }
  window.luGaleri=function(el){var s=el&&el.closest&&el.closest('main>section.display-section');if(s)bukaGaleri(s.id);};

  /* ---------- halaman produk ---------- */
  var st={},kini=null,judulAsli=document.title;
  function el(tag,cls,teks){var e=document.createElement(tag);if(cls)e.className=cls;if(teks!=null)e.textContent=teks;return e;}
  function pilihan(daftar,kunci){
    var w=el('div','lu-opsi');
    daftar.forEach(function(d,i){
      var b=el('button');b.type='button';b.appendChild(el('span','',d[0]));b.setAttribute('aria-pressed',String(st[kunci]===i));
      b.addEventListener('click',function(){st[kunci]=i;$$('button',w).forEach(function(x,n){x.setAttribute('aria-pressed',String(n===i));});segar();});
      w.appendChild(b);
    });
    return w;
  }
  function langkah(no,judul,isi){var s=el('section'),h=el('h2');h.appendChild(el('i','',no));h.appendChild(document.createTextNode(judul));s.appendChild(h);s.appendChild(isi);return s;}
  function isian(label,tipe,ph,kunci,cls){
    var l=el('label',cls,label),i=el('input');i.type=tipe;if(ph)i.placeholder=ph;i.maxLength=300;
    if(tipe==='date'){var d=new Date();i.min=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
    i.addEventListener('input',function(){st[kunci]=i.value;if(kunci==='teks')$('.lu-salah',view).hidden=true;});l.appendChild(i);return l;
  }
  function segar(){
    $$('[data-lu-dipilih]',view).forEach(function(x){x.textContent=P[kini].opsi[st.opsi][0];});
    var b=$('.lu-qty b',view);if(b)b.textContent=st.jumlah;
  }
  function tampil(id){
    var p=P[id],kartu=$('#layanan .lu-card[data-id="'+id+'"]');if(!p||!kartu)return tutup();
    kini=id;st={opsi:0,kirim:0,bayar:0,jumlah:1,teks:'',tanggal:'',catatan:''};
    var nama=$('h3',kartu).textContent,info=$('.lu-ket p',kartu).textContent,katNama=$('[data-lu-tab="'+kartu.dataset.kat+'"]').firstChild.textContent.trim(),foto=$('img',kartu).getAttribute('src');
    view.textContent='';
    var w=el('div','lu-wrap'),roti=el('nav','lu-roti');roti.setAttribute('aria-label','Lokasi halaman');
    var a1=el('a','','Home');a1.href='#';var a2=el('a','',katNama);a2.href='#layanan';a2.addEventListener('click',function(){pilihKat(kartu.dataset.kat);});
    [a1,el('span','','›'),a2,el('span','','›'),el('b','',nama)].forEach(function(x){roti.appendChild(x);});
    var g=el('div','lu-pdp'),kiri=el('div','lu-sampul');kiri.appendChild($('.lu-foto',kartu).cloneNode(true));
    if(p.galeri){var c=el('a','lu-btn lu-btn-soft','Lihat contoh lainnya');c.href=p.galeri;kiri.appendChild(c);}
    var isi=el('div','lu-isi'),kop=el('div'),h=el('h1','',nama),sub=el('p');h.tabIndex=-1;
    sub.appendChild(el('b','','★ 4.9'));sub.appendChild(document.createTextNode(' di Shopee  |  '+info));kop.appendChild(h);kop.appendChild(sub);isi.appendChild(kop);
    var f=el('div','lu-panel lu-isian');
    f.appendChild(isian('Nama atau tulisan di desain','text','Contoh: Alya, 6 tahun','teks'));
    f.appendChild(isian('Dibutuhkan tanggal','date','','tanggal'));
    f.appendChild(isian('Catatan tema (boleh kosong)','text','Tema, warna, atau ukuran khusus','catatan','lebar'));
    isi.appendChild(langkah('1','Lengkapi data',f));
    isi.appendChild(langkah('2','Pilih ukuran',pilihan(p.opsi,'opsi')));
    isi.appendChild(langkah('3','Pilih pengiriman',pilihan(KIRIM,'kirim')));
    isi.appendChild(langkah('4','Pilih pembayaran',pilihan(BAYAR,'bayar')));
    var r=el('aside','lu-ringkas');r.appendChild(el('h2','','Atur jumlah'));
    var mini=el('div','lu-mini'),im=el('img');im.src=foto;im.alt='';var mt=el('span','',nama),ms=el('small');ms.setAttribute('data-lu-dipilih','');mt.appendChild(ms);mini.appendChild(im);mini.appendChild(mt);r.appendChild(mini);
    var q=el('div','lu-qty'),k=el('button','','−'),n=el('b'),t=el('button','','+');k.type=t.type='button';k.setAttribute('aria-label','Kurangi jumlah');t.setAttribute('aria-label','Tambah jumlah');n.setAttribute('aria-live','polite');
    k.addEventListener('click',function(){st.jumlah=Math.max(1,st.jumlah-1);segar();});t.addEventListener('click',function(){st.jumlah++;segar();});
    q.appendChild(k);q.appendChild(n);q.appendChild(t);r.appendChild(q);
    r.appendChild(el('p','','Total'));r.appendChild(el('p','lu-total','Dikonfirmasi admin'));
    var psn=el('button','lu-btn','Pesan Sekarang');psn.type='button';psn.addEventListener('click',pesan);r.appendChild(psn);
    var salah=el('p','lu-salah','Isi nama atau tulisan di desain dulu.');salah.hidden=true;salah.setAttribute('role','alert');r.appendChild(salah);
    var tny=el('a','lu-garis','Tanya admin');tny.href=WA+encodeURIComponent('Halo Voltix, aku mau tanya soal '+nama);tny.target='_blank';tny.rel='noopener noreferrer';r.appendChild(tny);
    r.appendChild(el('p','lu-kaki','Setelah ini kamu isi nama dan alamat, lalu pesanan dikirim ke WhatsApp admin. Harga dan ongkir dikonfirmasi sebelum kamu bayar.'));
    g.appendChild(kiri);g.appendChild(isi);g.appendChild(r);
    var d=el('div','lu-detail'),d1=el('div'),d2=el('div'),ol=el('ol');d1.appendChild(el('h2','','Deskripsi produk'));d1.appendChild(el('p','',p.desk));d2.appendChild(el('h2','','Cara pesan'));
    ['Isi tulisan, tanggal, dan ukuran','Tekan Pesan Sekarang, lalu lengkapi nama dan alamat','Kirim ke WhatsApp dan lampirkan fotonya','Cek desainnya, baru kami cetak'].forEach(function(x){ol.appendChild(el('li','',x));});d2.appendChild(ol);d.appendChild(d1);d.appendChild(d2);
    w.appendChild(roti);w.appendChild(g);w.appendChild(d);view.appendChild(w);segar();
    view.hidden=false;main.classList.add('lu-lihat');document.title=nama+' | Voltix Printing';
    window.scrollTo({top:0,behavior:'instant'});h.focus({preventScroll:true});
  }
  function tutup(){if(!kini)return;kini=null;view.hidden=true;view.textContent='';main.classList.remove('lu-lihat');document.title=judulAsli;}

  /* isi formulir pesanan yang sudah ada, lalu buka */
  function pesan(){
    var p=P[kini],f=document.getElementById('order-form');
    if(!st.teks.trim()){$('.lu-salah',view).hidden=false;$('.lu-isian input',view).focus();return;}
    var set=function(nama,nilai){var x=f.elements[nama];if(!x)return;x.value=nilai;x.dispatchEvent(new Event('change',{bubbles:true}));};
    var o=p.opsi[st.opsi],ukuran=o[1]||o[0];
    set('product',p.form);set('size',ukuran);
    if(f.elements.size.value!==ukuran)set('size',KONSUL);
    set('quantity',String(st.jumlah));set('date',st.tanggal);
    var cat=['Tulisan di desain: '+st.teks.trim()];
    if(st.catatan.trim())cat.push('Catatan: '+st.catatan.trim());
    if(ukuran!==o[0])cat.push('Pilihan: '+o[0]);
    if(KIRIM[st.kirim][1]==='consult')cat.push('Pengiriman: kurir lain (Lalamove, J&T, SiCepat, atau SPX)');
    cat.push('Pembayaran: '+BAYAR[st.bayar][0]);
    set('notes',cat.join('\n'));set('shippingMethod',KIRIM[st.kirim][1]);
    var pemicu=el('a');pemicu.setAttribute('data-order-open','');pemicu.hidden=true;document.body.appendChild(pemicu);pemicu.click();pemicu.remove();
  }

  /* ---------- alamat #... ---------- */
  function rute(){
    var h=decodeURIComponent(location.hash.slice(1)),m=/^produk=([a-z]+)$/.exec(h);
    if(m)return tampil(m[1]);
    var tadi=kini;tutup();
    if(bukaGaleri(h)||tadi){var t=h&&document.getElementById(h);if(t)requestAnimationFrame(function(){t.scrollIntoView({block:'start',behavior:'instant'});});else if(tadi)window.scrollTo({top:0,behavior:'instant'});}
  }
  window.addEventListener('hashchange',rute);
  /* klik ulang tautan galeri yang hash-nya sama */
  document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href^="#"]');if(a&&a.getAttribute('href')===location.hash)rute();});
  if(location.hash)rute();

  /* ---------- lacak pesanan ---------- */
  var lc=$('#lacak form');
  if(lc)lc.addEventListener('submit',function(e){e.preventDefault();var a=el('a');a.href=WA+encodeURIComponent('Halo Voltix, aku mau cek status pesanan '+$('input',lc).value.trim());a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label','Cek pesanan');document.body.appendChild(a);a.click();a.remove();});
})();
