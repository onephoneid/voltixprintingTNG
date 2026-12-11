/* Voltix: ketuk teks di pratinjau undangan untuk langsung mengubahnya.
   Dipakai di semua halaman editor (buat, buat-nikah, buat-khitan, buat-ucapan).
   Pratinjau ada di iframe se-origin, jadi teks yang cocok dengan isi formulir
   ditandai lalu bisa diketuk. Perubahan ditulis ke kolom formulir aslinya. */
(function(){
  var form=document.getElementById('f'),fr=document.querySelector('.phone iframe')||document.querySelector('iframe');
  if(!form||!fr)return;
  var BULAN=['januari','februari','maret','april','mei','juni','juli','agustus','september','oktober','november','desember'];
  var SKIP=/^(pemesan|waPemesan|waRsvp|waPengirim|maps|mapsAkad|mapsResepsi|danaKaget|rek1|rek2|nominal|nominalMin|nominalMax|ig[A-Za-z]*)$/;
  var norm=function(s){return String(s||'').replace(/\s+/g,' ').trim().toLowerCase()};
  var tight=function(s){return String(s||'').replace(/\s+/g,'').toLowerCase()};

  // ---------- gaya untuk editor ----------
  var st=document.createElement('style');
  st.textContent='.vxe-hint{display:flex;align-items:center;gap:8px;justify-content:center;background:#111827;color:#fff;font:600 13px/1.3 Inter,system-ui,sans-serif;padding:9px 14px;border-radius:999px;margin:0 auto 10px;width:fit-content;max-width:100%;text-align:center;flex-wrap:wrap;box-shadow:0 6px 18px #0000002a}'+
    '.vxe-hint b{color:#7cc4ff}.vxe-dot{width:8px;height:8px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 0 #22c55e88;animation:vxeP 1.6s infinite}@keyframes vxeP{70%{box-shadow:0 0 0 8px #22c55e00}}'+
    '.vxe-sheet{position:fixed;left:50%;bottom:16px;transform:translate(-50%,140%);width:min(440px,calc(100% - 24px));background:#fff;border-radius:18px;box-shadow:0 20px 50px #0f172a40,0 0 0 1px #e5e7eb;padding:16px;z-index:9999;transition:transform .28s cubic-bezier(.2,.9,.3,1.2);font-family:Inter,system-ui,sans-serif}'+
    '.vxe-sheet.on{transform:translate(-50%,0)}.vxe-sheet h4{margin:0 0 8px;font-size:13px;color:#6b7280;font-weight:600;display:flex;align-items:center;gap:6px}'+
    '.vxe-sheet input,.vxe-sheet textarea{width:100%;box-sizing:border-box;border:2px solid #1668e8;border-radius:12px;padding:11px 12px;font:500 16px/1.4 Inter,system-ui,sans-serif;color:#111827;outline:none}.vxe-sheet textarea{min-height:96px;resize:vertical}'+
    '.vxe-row{display:flex;gap:8px;justify-content:flex-end;margin-top:10px}.vxe-row button{border:0;border-radius:10px;padding:10px 16px;font:700 14px Inter,system-ui,sans-serif;cursor:pointer}.vxe-ok{background:#1668e8;color:#fff}.vxe-x{background:#f3f4f6;color:#374151}'+
    '.vxe-flash{animation:vxeF 1.2s}@keyframes vxeF{0%,40%{box-shadow:0 0 0 3px #1668e8aa;border-color:#1668e8}}'+
    '.vxe-toast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);background:#111827;color:#fff;font:500 13.5px Inter,system-ui,sans-serif;padding:10px 14px;border-radius:12px;z-index:9999;max-width:calc(100% - 24px);text-align:center}';
  document.head.appendChild(st);
  var hint=document.createElement('div');hint.className='vxe-hint';hint.innerHTML='<span class="vxe-dot"></span>Ketuk teks di undangan untuk <b>langsung mengubahnya</b>';
  var ph=fr.closest('.phone')||fr;ph.parentNode.insertBefore(hint,ph);

  // ---------- kolom formulir yang bisa diubah ----------
  function fields(){return Array.prototype.filter.call(form.elements,function(el){
    return el.name&&!el.disabled&&(el.tagName==='TEXTAREA'||(el.tagName==='INPUT'&&/^(text|date|time|search|)$/.test(el.type||'')))&&!SKIP.test(el.name)&&String(el.value||'').trim().length>=2})}
  function patterns(el){var v=String(el.value).trim();
    if(el.type==='date'){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v);if(!m)return [];var d=+m[3],mo=+m[2];
      return [{t:'n',s:d+' '+BULAN[mo-1]},{t:'t',s:m[3]+'.'+m[2]+'.'+m[1]},{t:'t',s:d+'/'+mo+'/'+m[1]}]}
    if(el.type==='time')return [{t:'n',s:v},{t:'n',s:v.replace(':','.')}];
    return [{t:'n',s:norm(v)}]}
  function lab(el){var l=el.closest('label');if(!l)return el.placeholder||el.name;var c=l.cloneNode(true);c.querySelectorAll('input,textarea,select,small').forEach(function(x){x.remove()});return c.textContent.replace(/\s+/g,' ').trim()||el.name}

  // ---------- tandai teks di dalam pratinjau ----------
  var doc=null,mo=null,tm=0;
  function scan(){if(!doc||!doc.body)return;
    doc.querySelectorAll('[data-vxe]').forEach(function(e){e.removeAttribute('data-vxe')});
    var els=Array.prototype.filter.call(doc.body.querySelectorAll('*'),function(e){return !/^(SCRIPT|STYLE|SVG|CANVAS|INPUT|SELECT|OPTION|TEXTAREA|IFRAME|IMG|path|BR)$/i.test(e.tagName)&&e.textContent.trim()&&!e.closest('form,.demo,.fab,.bnav,#wm,.wm,.notice,#notice,[hidden]')});
    var txt=els.map(function(e){return [norm(e.textContent),tight(e.textContent)]});
    var best=new Map();
    fields().forEach(function(fl){var ps=patterns(fl),len=String(fl.value).trim().length;
      els.forEach(function(e,i){var ok=ps.some(function(p){return p.s&&(p.t==='n'?txt[i][0].indexOf(p.s)>=0:txt[i][1].indexOf(tight(p.s))>=0)});if(!ok)return;
        // ambil elemen terkecil: lewati kalau ada anak yang juga cocok
        var child=Array.prototype.some.call(e.children,function(c){var j=els.indexOf(c);return j>=0&&ps.some(function(p){return p.t==='n'?txt[j][0].indexOf(p.s)>=0:txt[j][1].indexOf(tight(p.s))>=0})});
        if(child)return;var cur=best.get(e);if(!cur||cur.len<len)best.set(e,{f:fl.name,len:len})})});
    best.forEach(function(v,e){e.setAttribute('data-vxe',v.f)})}
  function hook(){try{doc=fr.contentDocument}catch(e){doc=null}if(!doc||!doc.body)return;
    if(!doc.getElementById('vxe-css')){var s=doc.createElement('style');s.id='vxe-css';
      s.textContent='[data-vxe]{outline:1.5px dashed rgba(22,104,232,.85)!important;outline-offset:2px;cursor:pointer!important;border-radius:4px}[data-vxe]:hover{outline:2px solid #1668e8!important;background:rgba(22,104,232,.08)}[data-vxe].vxe-on{outline:2.5px solid #1668e8!important;background:rgba(22,104,232,.14)}';
      doc.head.appendChild(s)}
    doc.addEventListener('click',function(ev){var t=ev.target.closest&&ev.target.closest('[data-vxe]');
      if(!t){var any=ev.target.closest&&ev.target.closest('a,button');if(!any)toast('Teks ini bawaan tema. Ketuk teks yang bergaris biru untuk mengubahnya.');return}
      ev.preventDefault();ev.stopPropagation();open(t.getAttribute('data-vxe'),t)},true);
    if(mo)mo.disconnect();mo=new MutationObserver(function(){clearTimeout(tm);tm=setTimeout(scan,160)});
    mo.observe(doc.body,{childList:true,subtree:true,characterData:true});scan()}
  fr.addEventListener('load',function(){setTimeout(hook,300)});setTimeout(hook,900);
  form.addEventListener('input',function(){clearTimeout(tm);tm=setTimeout(scan,250)});

  // ---------- lembar ubah teks ----------
  var sheet=document.createElement('div');sheet.className='vxe-sheet';sheet.setAttribute('role','dialog');document.body.appendChild(sheet);
  var cur=null,mark=null;
  function open(name,elInFrame){var src=form.elements[name];if(!src)return;if(src.length&&!src.tagName)src=src[0];cur=src;
    if(mark)mark.classList.remove('vxe-on');mark=elInFrame;mark.classList.add('vxe-on');
    var multi=src.tagName==='TEXTAREA';
    sheet.innerHTML='<h4>✏️ '+lab(src).replace(/[<>&]/g,'')+'</h4>'+(multi?'<textarea></textarea>':'<input>')+'<div class="vxe-row"><button type="button" class="vxe-x">Tutup</button><button type="button" class="vxe-ok">Selesai</button></div>';
    var inp=sheet.querySelector('input,textarea');if(!multi){inp.type=src.type||'text';if(src.maxLength>0)inp.maxLength=src.maxLength;if(src.inputMode)inp.inputMode=src.inputMode}else if(src.maxLength>0)inp.maxLength=src.maxLength;
    inp.value=src.value;inp.placeholder=src.placeholder||'';
    inp.addEventListener('input',function(){src.value=inp.value;src.dispatchEvent(new Event('input',{bubbles:true}));src.dispatchEvent(new Event('change',{bubbles:true}))});
    inp.addEventListener('keydown',function(e){if(e.key==='Enter'&&!multi){e.preventDefault();close()}if(e.key==='Escape')close()});
    sheet.querySelector('.vxe-ok').onclick=close;sheet.querySelector('.vxe-x').onclick=close;
    sheet.classList.add('on');setTimeout(function(){inp.focus();if(inp.setSelectionRange&&!multi&&/text|search/.test(inp.type))inp.setSelectionRange(inp.value.length,inp.value.length)},60)}
  function close(){sheet.classList.remove('on');if(mark){mark.classList.remove('vxe-on');mark=null}
    if(cur){cur.classList.remove('vxe-flash');void cur.offsetWidth;cur.classList.add('vxe-flash');cur=null}}
  var tt=0;function toast(m){var t=document.querySelector('.vxe-toast')||document.body.appendChild(Object.assign(document.createElement('div'),{className:'vxe-toast'}));t.textContent=m;t.hidden=false;clearTimeout(tt);tt=setTimeout(function(){t.hidden=true},2600)}
})();
