/* Voltix VXFX: motion + musik per tema untuk semua undangan digital.
   Semua suara disintesis langsung di browser (tanpa file audio):
   - Lagu: komposisi original Voltix, atau lagu domain publik
     (Happy Birthday, Jingle Bells, Silent Night, We Wish You a Merry Christmas).
   - Tiap tema punya alat musik, tempo, irama, dan efek suara sendiri.
   Pakai: VXFX.motion(canvas, 'ultah:dinosaurus'); VXFX.play('ultah:dinosaurus'); VXFX.stop(); */
(function(){
'use strict';
var RM=false; // motion adalah bagian dari produk undangan; tetap tampil walau HP dalam mode hemat baterai

/* =============================== NADA =============================== */
var NI={c:0,d:2,e:4,f:5,g:7,a:9,b:11};
function midi(s){var m=/^([a-g])(#|b)?(\d)$/.exec(s);if(!m)return null;return 12*(+m[3]+1)+NI[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)}
function hz(m){return 440*Math.pow(2,(m-69)/12)}
function mel(s){return s.trim().split(/[\s|]+/).filter(Boolean).map(function(tk){var p=tk.split('/');return [p[0]==='r'?null:midi(p[0]),+(p[1]||1)]})}
var Q={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],maj7:[0,4,7,11],m7:[0,3,7,10],sus:[0,5,7],add9:[0,4,7,14],dim:[0,3,6]};
function chords(s,bar){return s.trim().split(/\s+/).map(function(tk){var p=tk.split(':'),m=/^([A-G])(#|b)?(.*)$/.exec(p[0]);
  return {root:NI[m[1].toLowerCase()]+(m[2]==='#'?1:m[2]==='b'?-1:0),iv:Q[m[3]]||Q[''],len:p[1]?+p[1]:bar}})}

/* ============================== LAGU ============================== */
// Happy Birthday (domain publik), 3/4, C mayor, dengan birama awal
var HB={beats:3,mel:'r/2 g4/.75 g4/.25 | a4/1 g4/1 c5/1 | b4/2 g4/.75 g4/.25 | a4/1 g4/1 d5/1 | c5/2 g4/.75 g4/.25 | g5/1 e5/1 c5/1 | b4/1 a4/1 f5/.75 f5/.25 | e5/1 c5/1 d5/1 | c5/3',
  ch:'C C G G C C F C:2 G:1 C'};
// Jingle Bells, reff (domain publik), 4/4
var JB={beats:4,mel:'e5/1 e5/1 e5/2 | e5/1 e5/1 e5/2 | e5/1 g5/1 c5/1.5 d5/.5 | e5/4 | f5/1 f5/1 f5/1.5 f5/.5 | f5/1 e5/1 e5/1 e5/.5 e5/.5 | e5/1 d5/1 d5/1 e5/1 | d5/2 g5/2 | e5/1 e5/1 e5/2 | e5/1 e5/1 e5/2 | e5/1 g5/1 c5/1.5 d5/.5 | e5/4 | f5/1 f5/1 f5/1.5 f5/.5 | f5/1 e5/1 e5/1 e5/.5 e5/.5 | g5/1 g5/1 f5/1 d5/1 | c5/4',
  ch:'C C C C F C D7 G C C C C F C G7 C'};
// Silent Night (domain publik), 3/4
var SN={beats:3,mel:'g4/1.5 a4/.5 g4/1 | e4/3 | g4/1.5 a4/.5 g4/1 | e4/3 | d5/2 d5/1 | b4/3 | c5/2 c5/1 | g4/3 | a4/2 a4/1 | c5/1.5 b4/.5 a4/1 | g4/1.5 a4/.5 g4/1 | e4/3 | a4/2 a4/1 | c5/1.5 b4/.5 a4/1 | g4/1.5 a4/.5 g4/1 | e4/3 | d5/2 d5/1 | f5/1.5 d5/.5 b4/1 | c5/3 | e5/3 | c5/1.5 g4/.5 e4/1 | g4/1.5 f4/.5 d4/1 | c4/3 | r/3',
  ch:'C C C C G G C C F F C C F F C C G G7 C C C G C C'};
// We Wish You a Merry Christmas (domain publik), 3/4
var WW={beats:3,mel:'r/2 g4/1 | c5/1 c5/.5 d5/.5 c5/.5 b4/.5 | a4/1 a4/1 a4/1 | d5/1 d5/.5 e5/.5 d5/.5 c5/.5 | b4/1 g4/1 g4/1 | e5/1 e5/.5 f5/.5 e5/.5 d5/.5 | c5/1 a4/1 g4/.5 g4/.5 | a4/1 d5/1 b4/1 | c5/2 g4/1 | c5/1 c5/1 c5/1 | b4/2 b4/1 | c5/1 b4/1 a4/1 | g4/2 d5/1 | e5/1 d5/1 c5/1 | g5/1 g4/1 g4/.5 g4/.5 | a4/1 d5/1 b4/1 | c5/3',
  ch:'C C F D7 G E7 Am F:2 G:1 C C G Am G C C F:2 G:1 C'};
// --- komposisi original Voltix ---
var ROMA={beats:4,mel:'e5/1.5 d5/.5 c5/1 g4/1 | d5/1.5 e5/.5 d5/2 | c5/1.5 b4/.5 a4/1 e5/1 | f5/1.5 e5/.5 c5/2 | e5/1.5 d5/.5 c5/1 g5/1 | g5/1.5 f5/.5 d5/2 | f5/1 a5/1 g5/1 f5/1 | e5/1.5 d5/.5 d5/2 | c5/1 f5/1 e5/1 d5/1 | e5/1.5 d5/.5 b4/2 | c5/1 e5/1 a5/1 g5/1 | f5/1.5 e5/.5 d5/2 | c5/1 a4/1 c5/1 f5/1 | e5/1 d5/1 b4/1 d5/1 | c5/4 | r/4',
  ch:'C G Am F C G F G F Em Am Dm F G C C'};
var WALTZ={beats:3,mel:'g4/1 c5/1 e5/1 | g5/2 e5/1 | f5/1 e5/1 d5/1 | d5/2 b4/1 | f5/1 e5/1 d5/1 | d5/2 g4/1 | e5/1 d5/1 c5/1 | c5/3 | a4/1 c5/1 f5/1 | a5/2 f5/1 | g5/1 e5/1 c5/1 | e5/2 c5/1 | d5/1 f5/1 a5/1 | g5/2 f5/1 | d5/1 e5/1 d5/1 | c5/3',
  ch:'C C Dm G G7 G C C F F C Am Dm G G C'};
var DREAM={beats:4,mel:'e5/1 g5/1 b5/2 | a5/1 g5/1 e5/2 | f5/1 a5/1 c6/1 a5/1 | g5/3 r/1 | e5/1 g5/1 b5/2 | c6/1 b5/1 a5/1 e5/1 | f5/2 e5/1 d5/1 | d5/3 r/1 | a5/1 g5/1 f5/1 e5/1 | d5/1 e5/1 g5/2 | g5/1 b5/1 a5/1 g5/1 | e5/3 r/1 | f5/1 a5/1 c6/1 a5/1 | g5/1 f5/1 d5/2 | c5/1 e5/1 g5/1 c6/1 | c6/3 r/1',
  ch:'Cmaj7 Am7 Fmaj7 G Cmaj7 Am7 Fmaj7 G Fmaj7 G Em7 Am7 Dm7 G C C'};
var BOHO={beats:4,mel:'g4/.5 a4/.5 c5/1 c5/.5 d5/.5 e5/1 | d5/.5 c5/.5 a4/1 g4/2 | a4/.5 c5/.5 d5/1 e5/.5 g5/.5 e5/1 | d5/3 r/1 | g4/.5 a4/.5 c5/1 c5/.5 d5/.5 e5/1 | g5/.5 e5/.5 d5/1 c5/2 | a4/.5 c5/.5 d5/1 e5/.5 d5/.5 c5/1 | c5/3 r/1',
  ch:'C Am F G C Am F:2 G:2 C'};
// hijaz (nuansa Timur Tengah), original
var HIJAZ={beats:4,mel:'d4/1 eb4/.5 f#4/.5 g4/1 a4/1 | bb4/.5 a4/.5 g4/.5 f#4/.5 g4/2 | a4/1 bb4/.5 c5/.5 d5/1 c5/.5 bb4/.5 | a4/3 r/1 | d5/1 c5/.5 bb4/.5 a4/1 g4/.5 a4/.5 | bb4/.5 a4/.5 g4/.5 f#4/.5 eb4/1 f#4/1 | g4/.5 f#4/.5 eb4/.5 f#4/.5 eb4/.5 d4/.5 eb4/1 | d4/3 r/1',
  ch:'D Gm D D Gm Cm D D'};
var CERIA={beats:4,mel:'c5/.5 e5/.5 g5/1 e5/.5 g5/.5 c6/1 | b5/.5 a5/.5 g5/1 d5/2 | a5/.5 g5/.5 f5/1 a5/.5 g5/.5 f5/1 | e5/.5 d5/.5 c5/1 g4/2 | c5/.5 e5/.5 g5/1 a5/.5 g5/.5 e5/1 | f5/.5 a5/.5 c6/1 a5/2 | g5/.5 f5/.5 e5/.5 d5/.5 b4/1 d5/1 | c5/3 r/1',
  ch:'C G F C C F G C'};
var HERO={beats:4,mel:'g4/.75 g4/.25 c5/1 e5/1 g5/1 | ab5/1.5 g5/.5 eb5/2 | f5/.75 f5/.25 bb4/1 d5/1 f5/1 | g5/3 r/1 | e5/.75 e5/.25 g5/1 c6/1 g5/1 | ab5/1 c6/1 eb6/2 | d6/.75 c6/.25 bb5/1 f5/1 d6/1 | c6/3 r/1',
  ch:'C Ab Bb C C Ab Bb C'};
// pentatonik (nuansa Tionghoa), original
var PENTA={beats:4,mel:'g4/.5 a4/.5 b4/1 d5/1 b4/1 | e5/1 d5/.5 b4/.5 d5/2 | e5/.5 g5/.5 e5/1 d5/.5 b4/.5 a4/1 | a4/.5 b4/.5 d5/1 a4/2 | g4/.5 a4/.5 b4/1 d5/1 e5/1 | g5/1 e5/.5 d5/.5 e5/2 | d5/.5 e5/.5 d5/.5 b4/.5 a4/1 b4/1 | g4/3 r/1',
  ch:'G Em C D G C D G'};
// laras slendro (gamelan): angka 1..5, 6=lebih tinggi; satu gongan 16 ketukan
var SLENDRO=[0,240,480,720,960];

/* ============================ PRESET TEMA ============================
   lead/lead2: alat melodi; acc: pola iringan; ai: alat iringan; bass; dr: pola perkusi per birama
   (tiap huruf = 1/4 ketukan: x biasa, X keras, . kosong); fx: [efek, tiap detik]; amb: suasana */
var P={};
function d3(o){return o} // penanda pola 3/4 (12 langkah)
P['ultah:dinosaurus']={song:[HB],tr:-2,bpm:104,lead:'marimba',lead2:'xylo',acc:'waltz',ai:'marimba',bass:'bass',
  dr:{l:'X.....x.....',T:'......x...x.',t:'x.x.x.x.x.x.'},fx:[['roar',11],['stomp',7]],intro:'roar'};
P['ultah:luar-angkasa']={song:[HB],tr:2,bpm:96,lead:'synth',lead2:'bleep',acc:'arp',ai:'arpsynth',bass:'synthbass',pad:'pad',
  dr:{k:'X.....x.....',h:'..x...x...x.',s:'......x.....'},fx:[['laser',8],['warp',13]],amb:'space',delay:true,intro:'warp'};
P['ultah:putri-kastil']={song:[HB],tr:3,bpm:84,lead:'musicbox',lead2:'flute',acc:'waltz',ai:'harp',bass:'bass',pad:'strings',
  dr:{j:'....x...x...'},fx:[['sparkle',6],['harpgliss',12]],intro:'fanfare'};
P['ultah:unicorn-pelangi']={song:[HB],tr:5,bpm:88,lead:'celesta',lead2:'musicbox',acc:'arp',ai:'harp',bass:'bass',pad:'strings',
  dr:{j:'x.....x.....'},fx:[['sparkle',5],['magic',10]],intro:'magic'};
P['ultah:bawah-laut']={song:[HB],tr:0,bpm:92,lead:'steelpan',lead2:'marimba',acc:'strum',ai:'uke',bass:'bass',
  dr:{t:'x.x.x.x.x.x.',D:'x.....x..x..'},fx:[['bubbles',4],['splash',14]],amb:'water',intro:'bubbles'};
P['ultah:safari']={song:[HB],tr:-3,bpm:108,lead:'marimba',lead2:'flute',acc:'waltz',ai:'marimba',bass:'bass',
  dr:{d:'X.....x..x..',D:'...x.....x.x',t:'x.x.x.x.x.x.'},fx:[['bird',6],['elephant',15],['lion',22]],intro:'elephant'};
P['ultah:konstruksi']={song:[HB],tr:0,bpm:116,lead:'xylo',lead2:'brass',acc:'waltz',ai:'marimba',bass:'bass',
  dr:{k:'X.....x.....',w:'..x.x...x.x.',a:'......X.....'},fx:[['hammer',7],['beep',13]],intro:'beep'};
P['ultah:superhero']={song:[HERO,HB],tr:0,bpm:124,lead:'brass',lead2:'brass',acc:'pad',ai:'strings',bass:'synthbass',
  dr:{k:'X.......x.x.....',s:'....X.......X...',x:'X...............',T:'..............xx'},dr3:{k:'X.....x.....',s:'......X.....',T:'..........xx'},fx:[['whoosh',7],['zap',12]],intro:'whoosh'};
P['ultah:balap-mobil']={song:[HB],tr:2,bpm:132,lead:'synth',lead2:'brass',acc:'pulse',ai:'synthbass',bass:'synthbass',
  dr:{k:'X..x..X..x..',s:'...X.....X..',h:'xxxxxxxxxxxx'},fx:[['engine',9],['zoom',14]],intro:'engine'};
P['ultah:kereta-api']={song:[HB],tr:-2,bpm:100,lead:'harmonica',lead2:'whistle',acc:'waltz',ai:'uke',bass:'bass',
  dr:{p:'X.x.x.X.x.x.',k:'X.....x.....'},fx:[['train',12],['bell',9]],intro:'train'};
P['ultah:pesta-gamer']={song:[HB],tr:0,bpm:120,lead:'chip',lead2:'chip2',acc:'arp',ai:'chip2',bass:'chipbass',
  dr:{n:'X.....X.....',h:'..x...x.x.x.',N:'......X.....'},fx:[['coin',6],['powerup',13]],intro:'powerup'};

P['ultah:pesta-permen']={song:[HB],tr:4,bpm:100,lead:'celesta',lead2:'musicbox',acc:'waltz',ai:'marimba',bass:'bass',dr:{t:'x.x.x.x.x.x.',j:'x.....x.....'},fx:[['sparkle',7],['pop',9]],intro:'magic'};
P['ultah:pemadam-kebakaran']={song:[HB],tr:0,bpm:116,lead:'brass',lead2:'xylo',acc:'waltz',ai:'piano',bass:'bass',dr:{k:'X.....x.....',s:'......X.....',h:'..x...x...x.'},fx:[['siren',14],['bell',9]],intro:'siren'};
P['ultah:bajak-laut']={song:[HB],tr:-2,bpm:108,lead:'accordion',lead2:'whistle',acc:'waltz',ai:'guitar',bass:'bass',dr:{l:'X.....x.....',t:'..x...x...x.'},fx:[['parrot',11],['gull',15],['shipbell',19]],amb:'waves',intro:'shipbell'};
P['ultah:sirkus-ceria']={song:[HB],tr:2,bpm:132,lead:'organ',lead2:'brass',acc:'oompah',ai:'organ',bass:'bass',dr:{k:'X.....X.....',c:'...x.....x..',h:'..x...x...x.'},fx:[['honk',10],['elephant',16]],intro:'drumroll'};
P['ultah:robot-pintar']={song:[HB],tr:0,bpm:112,lead:'synth',lead2:'bleep',acc:'arp',ai:'arpsynth',bass:'synthbass',dr:{k:'X.....x.....',h:'..x...x...x.',s:'......X.....'},fx:[['robot',7],['laser',13]],delay:true,intro:'robot'};
P['ultah:sepak-bola']={song:[HB],tr:2,bpm:120,lead:'brass',lead2:'whistle',acc:'pad',ai:'strings',bass:'bass',dr:{k:'X.....x.....',c:'......x.....',x:'X...........'},fx:[['crowd',12],['refwhistle',17]],intro:'refwhistle'};
P['ultah:balerina']={song:[HB],tr:5,bpm:84,lead:'musicbox',lead2:'strings1',acc:'waltz',ai:'harp',bass:'bass',pad:'strings',fx:[['sparkle',8],['harpgliss',14]],intro:'harpgliss'};
P['ultah:taman-peri']={song:[HB],tr:3,bpm:88,lead:'flute',lead2:'celesta',acc:'arp',ai:'harp',bass:'bass',pad:'pad',fx:[['magic',9],['bird',7],['chimes',13]],intro:'magic'};
P['ultah:kucing-kawaii']={song:[HB],tr:5,bpm:96,lead:'musicbox',lead2:'celesta',acc:'waltz',ai:'marimba',bass:'bass',fx:[['sparkle',8],['pop',11]],intro:'magic'};
P['ultah:bintang-pop']={song:[HB],tr:2,bpm:120,lead:'synth',lead2:'brass',acc:'pulse',ai:'synthbass',bass:'synthbass',dr:{k:'X.....x.....',s:'...X.....X..',h:'xxxxxxxxxxxx'},fx:[['sparkle',8]],intro:'drumroll'};
P['ultah:kemah-petualang']={song:[HB],tr:-2,bpm:96,lead:'guitar',lead2:'harmonica',acc:'strum',ai:'guitar',bass:'bass',fx:[['bird',9]],amb:'crickets'};
P['ultah:detektif-cilik']={song:[HB],tr:-3,bpm:100,lead:'piano',lead2:'xylo',acc:'pick',ai:'guitar',bass:'bass',dr:{k:'X.....x.....',h:'..x.....x...'},fx:[['whoosh',12]],intro:'drumroll'};
P['ultah:koki-cilik']={song:[HB],tr:4,bpm:104,lead:'marimba',lead2:'xylo',acc:'waltz',ai:'piano',bass:'bass',dr:{t:'x.x.x.x.x.x.'},fx:[['pop',8],['sparkle',11]],intro:'magic'};
P['ultah:ksatria-naga']={song:[HB],tr:-2,bpm:112,lead:'brass',lead2:'flute',acc:'waltz',ai:'strings',bass:'bass',pad:'strings',dr:{k:'X.....x.....',s:'......X.....'},fx:[['whoosh',10]],intro:'drumroll'};
P['ultah:peternakan-ceria']={song:[HB],tr:-2,bpm:110,lead:'harmonica',lead2:'whistle',acc:'oompah',ai:'uke',bass:'bass',dr:{k:'X.....x.....',h:'..x...x...x.'},fx:[['bird',8]],intro:'bell'};
P['ultah:penyihir-ungu']={song:[HB],tr:3,bpm:92,lead:'celesta',lead2:'musicbox',acc:'waltz',ai:'harp',bass:'bass',pad:'pad',fx:[['magic',9],['sparkle',7]],intro:'magic'};
P['ultah:arcade-piksel']={song:[HB],tr:2,bpm:126,lead:'chip',lead2:'chip2',acc:'arp',ai:'chip2',bass:'chipbass',dr:{n:'X.....X.....',h:'..x...x.x.x.',N:'......X.....'},fx:[['coin',7],['powerup',13]],intro:'powerup',delay:true};
P['ultah:petualang-blok']={song:[HB],tr:0,bpm:116,lead:'xylo',lead2:'chip',acc:'waltz',ai:'marimba',bass:'bass',dr:{k:'X.....x.....',h:'..x...x...x.'},fx:[['pop',9],['coin',13]],intro:'powerup'};

P['nikah:rustic-boho']={song:[BOHO,ROMA],tr:0,bpm:84,lead:'flute',lead2:'guitar',acc:'pick',ai:'guitar',bass:'bass',fx:[['bird',9]],amb:'crickets'};
P['nikah:sage-garden']={song:[ROMA],tr:2,bpm:76,lead:'flute',lead2:'harp',acc:'arp',ai:'harp',bass:'bass',pad:'strings',fx:[['bird',6]]};
P['nikah:blush-rose']={song:[ROMA],tr:0,bpm:72,lead:'piano',lead2:'musicbox',acc:'arp',ai:'piano',bass:'bass',pad:'strings',fx:[['sparkle',12]]};
P['nikah:navy-gold']={song:[WALTZ],tr:-2,bpm:96,lead:'piano',lead2:'strings1',acc:'waltz',ai:'piano',bass:'bass',pad:'strings',fx:[]};
P['nikah:emerald-luxe']={song:[ROMA],tr:-3,bpm:70,lead:'strings1',lead2:'celesta',acc:'arp',ai:'harp',bass:'bass',pad:'strings',fx:[['harpgliss',14]]};
P['nikah:pagelaran-wayang']={gamelan:'jawa',bpm:66,fx:[]};
P['nikah:buku-popup']={song:[ROMA],tr:4,bpm:84,lead:'musicbox',lead2:'celesta',acc:'waltz',ai:'harp',bass:'bass',fx:[['chimes',14]]};
P['nikah:layar-lebar']={song:[WALTZ],tr:-3,bpm:88,lead:'piano',lead2:'strings1',acc:'waltz',ai:'piano',bass:'bass',pad:'strings',fx:[]};
P['nikah:jawa-klasik']={gamelan:'jawa',bpm:62,fx:[]};
P['nikah:tropis-pantai']={song:[BOHO],tr:2,bpm:92,lead:'steelpan',lead2:'whistle',acc:'strum',ai:'uke',bass:'bass',dr:{t:'x.xxx.xxx.xxx.xx',D:'x......x..x.....'},fx:[['gull',13]],amb:'waves'};
P['nikah:islami-elegan']={song:[HIJAZ],tr:0,bpm:80,lead:'oud',lead2:'ney',acc:'drone',ai:'strings',bass:'bass',pad:'strings',dr:{r:'X.....x.X.......'},fx:[]};
P['nikah:putih-minimalis']={song:[DREAM],tr:-5,bpm:66,lead:'piano',lead2:'piano',acc:'arp',ai:'piano',bass:'bass',fx:[]};
P['nikah:lavender-dream']={song:[DREAM],tr:0,bpm:70,lead:'musicbox',lead2:'celesta',acc:'arp',ai:'harp',bass:'bass',pad:'strings',fx:[['chimes',9]]};
P['nikah:adat-papua']={song:[PENTA],tr:-3,bpm:100,lead:'marimba',lead2:'flute',acc:'strum',ai:'uke',bass:'bass',dr:{d:'X.....x...x.....',D:'...x.....x...x.x'},fx:[['bird',7]]};
P['nikah:adat-sasak']={gamelan:'jawa',bpm:80,fx:[['chimes',14]]};
P['nikah:adat-lampung']={song:[PENTA],tr:2,bpm:88,lead:'guzheng',lead2:'flute',acc:'arp',ai:'harp',bass:'bass',pad:'strings',fx:[['chimes',13]]};
P['nikah:adat-dayak']={song:[PENTA],tr:-2,bpm:96,lead:'marimba',lead2:'flute',acc:'arp',ai:'marimba',bass:'bass',dr:{d:'X.....x...x.....',t:'x.x.x.x.x.x.x.x.'},fx:[['bird',9]]};
P['nikah:adat-banjar']={song:[PENTA],tr:0,bpm:84,lead:'flute',lead2:'harp',acc:'arp',ai:'harp',bass:'bass',pad:'pad',fx:[['bird',8]],amb:'water'};
P['nikah:adat-aceh']={song:[HIJAZ],tr:-3,bpm:90,lead:'ney',lead2:'oud',acc:'drone',ai:'strings',bass:'bass',dr:{r:'X.x.X.x.X.x.X.x.'},fx:[['chimes',14]]};
P['nikah:adat-melayu']={song:[HIJAZ],tr:3,bpm:96,lead:'accordion',lead2:'flute',acc:'strum',ai:'oud',bass:'bass',dr:{r:'X..x..x.X...x...',t:'..x...x...x...x.'},fx:[['chimes',14]]};
P['nikah:adat-palembang']={song:[HIJAZ],tr:0,bpm:80,lead:'oud',lead2:'flute',acc:'drone',ai:'harp',bass:'bass',pad:'strings',dr:{r:'X.......x.x.....'},fx:[['chimes',13]],amb:'water'};
P['nikah:adat-bugis-makassar']={song:[HIJAZ],tr:-2,bpm:88,lead:'ney',lead2:'oud',acc:'drone',ai:'strings',bass:'bass',pad:'strings',dr:{d:'X.....x...x.....'},fx:[['gull',15]],amb:'waves'};
P['nikah:adat-bali']={gamelan:'jawa',bpm:96,fx:[['chimes',14]]};
P['nikah:adat-batak']={song:[ROMA],tr:0,bpm:92,lead:'guitar',lead2:'flute',acc:'strum',ai:'guitar',bass:'bass',pad:'strings',fx:[['chimes',14]]};
P['nikah:adat-minang']={song:[HIJAZ],tr:2,bpm:84,lead:'flute',lead2:'harp',acc:'arp',ai:'harp',bass:'bass',pad:'strings',dr:{r:'X.....x.X.......'},fx:[['chimes',12]]};
P['nikah:adat-betawi']={song:[PENTA],tr:2,bpm:104,lead:'flute',lead2:'xylo',acc:'strum',ai:'guitar',bass:'bass',dr:{t:'x.x.x.x.x.x.x.x.',d:'X.......X.......'},fx:[['chimes',13]]};
P['nikah:adat-sunda']={gamelan:'jawa',bpm:74,fx:[['chimes',14]]};
P['nikah:adat-jawa-jogja']={gamelan:'jawa',bpm:66,fx:[['chimes',14]]};
P['nikah:adat-jawa-solo']={gamelan:'jawa',bpm:60,fx:[['chimes',14]]};

P['khitan:hijau-islami']={song:[HIJAZ],tr:0,bpm:96,lead:'oud',lead2:'ney',acc:'drone',ai:'strings',bass:'bass',dr:{r:'X..x..x.X...x...',t:'..x...x...x...x.'},fx:[]};
P['khitan:biru-langit']={song:[CERIA],tr:-1,bpm:112,lead:'whistle',lead2:'xylo',acc:'strum',ai:'uke',bass:'bass',dr:{k:'X.......x.......',c:'....x.......x...',t:'x.x.x.x.x.x.x.x.'},fx:[['bird',7]]};
P['khitan:navy-gold']={song:[HIJAZ],tr:-2,bpm:84,lead:'ney',lead2:'oud',acc:'drone',ai:'strings',bass:'bass',pad:'strings',dr:{r:'X.......x.x.....'},fx:[['chimes',14]]};
P['khitan:lentera-malam']={song:[HIJAZ],tr:2,bpm:72,lead:'oud',lead2:'celesta',acc:'drone',ai:'strings',bass:'bass',pad:'strings',dr:{r:'X.......x.......'},fx:[['chimes',11]],amb:'crickets'};
P['khitan:mint-pastel']={song:[CERIA],tr:0,bpm:96,lead:'musicbox',lead2:'marimba',acc:'arp',ai:'marimba',bass:'bass',fx:[['sparkle',8]]};
P['khitan:superhero-cilik']={song:[HERO,CERIA],tr:0,bpm:124,lead:'brass',lead2:'brass',acc:'pad',ai:'strings',bass:'synthbass',
  dr:{k:'X.......x.x.....',s:'....X.......X...',x:'X...............',T:'..............xx'},fx:[['whoosh',7],['zap',12]]};
P['khitan:astronot-cilik']={song:[CERIA],tr:-3,bpm:100,lead:'synth',lead2:'bleep',acc:'arp',ai:'arpsynth',bass:'synthbass',pad:'pad',
  dr:{k:'X.......X.......',h:'..x...x...x...x.',s:'....x.......x...'},fx:[['laser',8],['warp',15]],amb:'space',delay:true};
P['khitan:safari-ceria']={song:[CERIA],tr:-5,bpm:108,lead:'marimba',lead2:'flute',acc:'strum',ai:'uke',bass:'bass',
  dr:{d:'X.....x...x.....',D:'...x.....x...x.x',t:'x.x.x.x.x.x.x.x.'},fx:[['bird',6],['elephant',16]]};

P['ucapan:natal-salju']={song:[SN],tr:12,bpm:76,lead:'celesta',lead2:'musicbox',acc:'waltz',ai:'harp',bass:'bass',pad:'strings',dr:{j:'x...........'},fx:[['chimes',12]],amb:'wind'};
P['ucapan:natal-merah-emas']={song:[WW],tr:0,bpm:108,lead:'brass',lead2:'bell',acc:'waltz',ai:'piano',bass:'bass',pad:'strings',dr:{j:'x...x...x...'},fx:[['churchbell',16]]};
P['ucapan:natal-ceria']={song:[JB],tr:0,bpm:128,lead:'xylo',lead2:'brass',acc:'oompah',ai:'piano',bass:'bass',dr:{j:'x.x.x.x.x.x.x.x.',k:'X.......X.......',s:'....x.......x...'},fx:[['hohoho',20]]};
P['ucapan:ramadhan-lentera']={song:[HIJAZ],tr:0,bpm:76,lead:'oud',lead2:'ney',acc:'drone',ai:'strings',bass:'bass',pad:'strings',dr:{r:'X.......x.......'},fx:[['chimes',13]],amb:'crickets'};
P['ucapan:lebaran-ketupat']={song:[CERIA],tr:-2,bpm:108,lead:'flute',lead2:'oud',acc:'strum',ai:'oud',bass:'bass',dr:{b:'X.......X..x....',r:'..x.x.x...x.x.xx'},fx:[['bedug',9]],intro:'bedug'};
P['ucapan:ramadhan-pastel']={song:[HIJAZ],tr:5,bpm:80,lead:'musicbox',lead2:'celesta',acc:'drone',ai:'harp',bass:'bass',pad:'strings',fx:[['sparkle',9]]};
P['ucapan:imlek-lampion']={song:[PENTA],tr:0,bpm:104,lead:'guzheng',lead2:'dizi',acc:'arp',ai:'guzheng',bass:'bass',dr:{T:'X...x...X.x.x...',w:'..x...x...x...x.',g:'X...............'},fx:[['firecracker',14]],intro:'gong'};
P['ucapan:imlek-bunga-mei']={song:[PENTA],tr:2,bpm:78,lead:'dizi',lead2:'guzheng',acc:'arp',ai:'guzheng',bass:'bass',dr:{w:'x.......x.......'},fx:[['bird',8]],intro:'gong'};
P['ucapan:imlek-koi']={song:[PENTA],tr:-2,bpm:84,lead:'guzheng',lead2:'dizi',acc:'arp',ai:'harp',bass:'bass',dr:{w:'x...............'},fx:[['splash',9],['bubbles',6]],amb:'water',intro:'gong'};
// cadangan per jenis
var FALL={ultah:'ultah:unicorn-pelangi',nikah:'nikah:blush-rose',khitan:'khitan:hijau-islami',ucapan:'ucapan:natal-salju'};
function preset(key){return P[key]||P[FALL[String(key).split(':')[0]]]||P['ultah:unicorn-pelangi']}

/* ============================== AUDIO ============================== */
var A=null,NB=null,S=null,KS={};
function ctx(){
  if(A)return A;
  setup(new (window.AudioContext||window.webkitAudioContext)());
  document.addEventListener('visibilitychange',function(){if(!A)return;if(document.hidden)A.suspend();else if(S)A.resume()});
  return A}
function setup(c){A=c;KS={};
  var comp=A.createDynamicsCompressor();comp.threshold.value=-16;comp.knee.value=10;comp.ratio.value=4;comp.attack.value=.004;comp.release.value=.2;comp.connect(A.destination);A._out=comp;
  var conv=A.createConvolver(),sr=A.sampleRate,len=Math.floor(sr*2.6),ir=A.createBuffer(2,len,sr);
  for(var c=0;c<2;c++){var d=ir.getChannelData(c);for(var i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6)}
  conv.buffer=ir;var rg=A.createGain();rg.gain.value=.55;conv.connect(rg);rg.connect(comp);A._rev=conv;
  NB=A.createBuffer(1,sr*2,sr);var nd=NB.getChannelData(0);for(var j=0;j<nd.length;j++)nd[j]=Math.random()*2-1;
}
function G(v){var g=A.createGain();g.gain.value=v;return g}
function out(node,rv,dl){node.connect(S.bus);if(rv){var g=G(rv);node.connect(g);g.connect(S.rbus)}if(dl&&S.dbus){var g2=G(dl);node.connect(g2);g2.connect(S.dbus)}}
function O(type,f,t){var o=A.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);return o}
function envG(t,a,peak,dec,end){var g=A.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(.0001,end||t+dec);return g}
// nada berlapis (perkusi bernada, bel, piano)
function parts(t,f,list,dec,vol,rv,att,dl){var o2=G(vol);out(o2,rv,dl);
  list.forEach(function(p){var o=O('sine',f*p[0],t),e=dec*(p[2]||1),g=envG(t,att||.004,p[1],e);o.connect(g);g.connect(o2);o.start(t);o.stop(t+e+.05)})}
// Karplus-Strong: gitar, harpa, ukulele, guzheng, oud
function ksBuf(f,dec,bright){var key=Math.round(f)+'|'+dec+'|'+bright;if(KS[key])return KS[key];
  var sr=A.sampleRate,N=Math.max(2,Math.round(sr/f)),len=Math.floor(sr*(dec+.2)),b=A.createBuffer(1,len,sr),d=b.getChannelData(0),w=new Float32Array(N),i;
  for(i=0;i<N;i++)w[i]=Math.random()*2-1;
  for(var pass=0;pass<(bright<.5?3:bright<.8?2:1);pass++)for(i=1;i<N;i++)w[i]=(w[i]+w[i-1])*.5;
  var mx=0;for(i=0;i<N;i++)mx=Math.max(mx,Math.abs(w[i]));for(i=0;i<N;i++)w[i]/=mx||1;
  var loss=Math.pow(.08,1/(f*dec)),idx=0;
  for(i=0;i<len;i++){var a=w[idx],nx=w[(idx+1)%N];d[i]=a;w[idx]=(a+nx)*.5*loss;idx=(idx+1)%N}
  return KS[key]=b}
function pluck(t,f,v,o){var src=A.createBufferSource(),dec=o.dec||1.6;src.buffer=ksBuf(f,dec,o.bright==null?1:o.bright);
  var N=Math.max(2,Math.round(A.sampleRate/f)),rate=f*(N+.5)/A.sampleRate;
  if(o.bend){src.playbackRate.setValueAtTime(rate*Math.pow(2,-o.bend/12),t);src.playbackRate.linearRampToValueAtTime(rate,t+.09)}else src.playbackRate.setValueAtTime(rate,t);
  var lp=A.createBiquadFilter();lp.type='lowpass';lp.frequency.value=o.lp||9000;var g=G(v);src.connect(lp);lp.connect(g);out(g,o.rv==null?.2:o.rv,o.dl);src.start(t);src.stop(t+dec+.2)}
function noise(t,d,v,type,ff,q,rv,f2,off){var s=A.createBufferSource();s.buffer=NB;var fl=A.createBiquadFilter();fl.type=type;fl.frequency.setValueAtTime(ff,t);if(f2)fl.frequency.exponentialRampToValueAtTime(f2,t+d);fl.Q.value=q||1;
  var g=A.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+(off||.003));g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(fl);fl.connect(g);out(g,rv||0);s.start(t,Math.random()*1.5);s.stop(t+d+.05)}
function tone(t,f0,f1,d,v,type,rv,att,dl){var o=O(type||'sine',f0,t);if(f1)o.frequency.exponentialRampToValueAtTime(f1,t+d);var g=envG(t,att||.005,v,d);o.connect(g);out(g,rv||0,dl);o.start(t);o.stop(t+d+.05)}
function voice(t,f,dur,v,type,o){ // osilator bersuara panjang dengan filter & vibrato
  o=o||{};var out2=G(v);out(out2,o.rv==null?.25:o.rv,o.dl);var lp=A.createBiquadFilter();lp.type='lowpass';lp.Q.value=o.q||.7;
  var cut=o.cut||3000;lp.frequency.setValueAtTime(o.fenv?cut*.25:cut,t);if(o.fenv){lp.frequency.exponentialRampToValueAtTime(cut,t+o.fenv);lp.frequency.exponentialRampToValueAtTime(cut*.5,t+Math.max(o.fenv+.05,dur))}
  var g=A.createGain(),a=o.a||.02,r=o.r||.15;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(1,t+a);g.gain.setValueAtTime(1,t+Math.max(a,dur-.02));g.gain.exponentialRampToValueAtTime(.0001,t+dur+r);
  lp.connect(g);g.connect(out2);
  var lfo=null;if(o.vib){lfo=O('sine',o.vibR||5.2,t);var lg=G(0);lg.gain.setValueAtTime(0,t);lg.gain.linearRampToValueAtTime(f*o.vib,t+Math.min(.35,dur));lfo.connect(lg);lfo.start(t);lfo.stop(t+dur+r+.05);o._lg=lg}
  (o.types||[type]).forEach(function(ty,i){var os=O(ty,f*(o.mult?o.mult[i]:1),t);os.detune.value=o.det?o.det[i]||0:0;if(lfo)o._lg.connect(os.frequency);
    var gg=G(o.mix?o.mix[i]:1);os.connect(gg);gg.connect(lp);os.start(t);os.stop(t+dur+r+.05)});
  if(o.breath)noise(t,Math.min(dur,.25),o.breath,'bandpass',f*2,1.5,.1)}

/* ----------------------------- alat musik ----------------------------- */
var INS={
  marimba:function(t,f,d,v){parts(t,f,[[1,1,1],[3.93,.22,.22],[9.9,.06,.1]],Math.min(1.1,d+.5),v*.9,.18)},
  xylo:function(t,f,d,v){parts(t,f*2,[[1,1,1],[3,.35,.35],[6.2,.12,.18]],.55,v*.7,.15)},
  musicbox:function(t,f,d,v){parts(t,f*2,[[1,1,1],[2,.22,.5],[5.4,.14,.22],[8.9,.05,.12]],1.7,v*.55,.38)},
  celesta:function(t,f,d,v){parts(t,f*2,[[1,1,1],[2,.42,.55],[3,.14,.3],[4,.06,.2]],1.4,v*.6,.35)},
  bell:function(t,f,d,v){parts(t,f*2,[[1,1,1],[2.76,.45,.6],[5.4,.22,.4],[8.93,.1,.25]],2.4,v*.45,.4)},
  steelpan:function(t,f,d,v){parts(t,f,[[1,1,1],[2,.62,.7],[3,.2,.4],[4.02,.1,.3]],Math.min(1.2,d+.4),v*.75,.22,.008)},
  piano:function(t,f,d,v){parts(t,f,[[1,1,1],[2,.42,.7],[3,.18,.5],[4,.09,.35],[5.02,.04,.25],[1.003,.35,.9]],Math.min(2.6,d+1.3),v*.7,.3,.003)},
  harp:function(t,f,d,v){pluck(t,f,v*.9,{dec:2.2,bright:.85,rv:.42})},
  guitar:function(t,f,d,v){pluck(t,f,v*.85,{dec:1.8,bright:.75,rv:.22,lp:5000})},
  uke:function(t,f,d,v){pluck(t,f,v*.8,{dec:.9,bright:.9,rv:.18})},
  guzheng:function(t,f,d,v){pluck(t,f,v*.9,{dec:2,bright:1,rv:.35,bend:.6})},
  oud:function(t,f,d,v){pluck(t,f,v*.95,{dec:1.3,bright:.6,rv:.25,lp:3200,bend:.3})},
  flute:function(t,f,d,v){voice(t,f,d*.95,v*.42,'sine',{types:['sine','triangle'],mix:[1,.25],vib:.006,a:.06,r:.18,breath:.05,cut:4000,rv:.35})},
  whistle:function(t,f,d,v){voice(t,f*2,d*.9,v*.3,'sine',{vib:.012,vibR:6,a:.03,r:.08,rv:.25})},
  ney:function(t,f,d,v){voice(t,f,d*.98,v*.38,'sine',{types:['sine','triangle'],mix:[1,.4],vib:.01,vibR:4.6,a:.12,r:.25,breath:.09,cut:2600,rv:.45})},
  dizi:function(t,f,d,v){voice(t,f*2,d*.95,v*.32,'sine',{types:['sine','sawtooth'],mix:[1,.07],vib:.012,vibR:5.6,a:.04,r:.15,breath:.05,cut:5000,rv:.4})},
  harmonica:function(t,f,d,v){voice(t,f,d*.9,v*.22,'square',{types:['square','sawtooth'],mix:[.6,.5],det:[0,7],vib:.008,a:.04,r:.08,cut:2200,q:1.5,rv:.15})},
  brass:function(t,f,d,v){voice(t,f,d*.92,v*.3,'sawtooth',{types:['sawtooth','sawtooth'],det:[-6,6],fenv:.07,cut:2600,a:.03,r:.12,vib:.004,rv:.28})},
  strings1:function(t,f,d,v){voice(t,f,d,v*.28,'sawtooth',{types:['sawtooth','sawtooth','sawtooth'],det:[-9,0,9],cut:2200,a:.18,r:.4,vib:.005,rv:.45})},
  synth:function(t,f,d,v){voice(t,f,d*.9,v*.24,'sawtooth',{types:['sawtooth','square'],det:[-8,8],cut:3200,q:4,fenv:.05,a:.01,r:.12,vib:.006,rv:.2,dl:.35})},
  bleep:function(t,f,d,v){parts(t,f*2,[[1,1,1],[2,.2,.5]],.5,v*.5,.2,.004,.4)},
  arpsynth:function(t,f,d,v){voice(t,f,Math.min(d,.18),v*.16,'sawtooth',{cut:2400,q:6,fenv:.02,a:.004,r:.08,rv:.15,dl:.3})},
  chip:function(t,f,d,v){voice(t,f*2,d*.85,v*.14,'square',{a:.004,r:.03,cut:9000,vib:.01,vibR:7,rv:.05})},
  chip2:function(t,f,d,v){voice(t,f*2,Math.min(d,.14),v*.1,'square',{a:.002,r:.02,cut:9000,rv:.03})},
  chipbass:function(t,f,d,v){voice(t,f,d*.8,v*.3,'triangle',{a:.003,r:.02,cut:9000,rv:0})},
  organ:function(t,f,d,v){voice(t,f,d*.92,v*.16,'square',{types:['square','sine','sine'],mult:[1,2,4],mix:[.5,.8,.35],a:.008,r:.05,cut:3500,vib:.01,vibR:6.5,rv:.2})},
  accordion:function(t,f,d,v){voice(t,f,d*.95,v*.18,'sawtooth',{types:['sawtooth','sawtooth','square'],det:[-14,14,0],mix:[.7,.7,.3],a:.04,r:.1,cut:2400,q:1.2,vib:.006,vibR:7,rv:.2})},
  bass:function(t,f,d,v){voice(t,f,Math.min(d,1.6)*.9,v*.26,'triangle',{types:['triangle','sine'],mix:[.6,.8],a:.01,r:.12,cut:900,rv:.05})},
  synthbass:function(t,f,d,v){voice(t,f,d*.85,v*.2,'sawtooth',{types:['sawtooth','square'],det:[0,-1200],mix:[.8,.5],cut:700,q:3,fenv:.03,a:.005,r:.06,rv:0})},
  pad:function(t,f,d,v){voice(t,f,d,v*.12,'sawtooth',{types:['sawtooth','sawtooth','triangle'],det:[-12,12,0],cut:1300,a:.6,r:1,rv:.6,dl:.2})},
  strings:function(t,f,d,v){voice(t,f,d,v*.11,'sawtooth',{types:['sawtooth','sawtooth','sawtooth'],det:[-10,0,10],cut:1700,a:.45,r:.8,vib:.004,rv:.55})}
};

/* ------------------------------ perkusi ------------------------------ */
var DR={
  k:function(t,v){tone(t,150,42,.32,.9*v);noise(t,.02,.2*v,'highpass',2000)},
  s:function(t,v){noise(t,.17,.42*v,'highpass',1400,.7,.12);tone(t,230,170,.09,.28*v,'triangle')},
  c:function(t,v){[0,.012,.024].forEach(function(o){noise(t+o,.09,.32*v,'bandpass',1300,1.2,.15)})},
  h:function(t,v){noise(t,.045,.17*v,'highpass',7500)},
  x:function(t,v){noise(t,1.4,.2*v,'highpass',5200,.5,.3)},
  T:function(t,v){tone(t,210,120,.28,.55*v,'sine',.12)},
  l:function(t,v){tone(t,115,58,.55,.85*v,'sine',.2);noise(t,.07,.3*v,'lowpass',500)},
  d:function(t,v){tone(t,150,92,.3,.6*v,'sine',.1);noise(t,.05,.18*v,'bandpass',500,1.4)},
  D:function(t,v){noise(t,.07,.4*v,'bandpass',2200,1.6,.08);tone(t,390,320,.06,.22*v,'triangle')},
  t:function(t,v){noise(t,.06,.1*v,'bandpass',6500,1.2)},
  w:function(t,v){tone(t,1050,980,.06,.32*v,'sine',.1)},
  j:function(t,v){[6400,7800,9100,8400].forEach(function(f,i){tone(t+i*.012,f,0,.16,.06*v,'sine',.1)});noise(t,.18,.08*v,'highpass',8000)},
  r:function(t,v){noise(t,.12,.38*v,'bandpass',850,1,.12);noise(t,.18,.1*v,'highpass',6500)},
  b:function(t,v){tone(t,92,46,1.1,.95*v,'sine',.3);noise(t,.18,.35*v,'lowpass',260)},
  a:function(t,v){parts(t,620,[[1,1,1],[2.4,.6,.5],[3.9,.4,.3],[5.6,.2,.2]],.5,.18*v,.15);noise(t,.04,.2*v,'highpass',3000)},
  g:function(t,v){parts(t,82,[[1,1,1],[1.48,.45,.7],[2.02,.3,.6],[2.74,.16,.4]],5,.4*v,.45,.04)},
  p:function(t,v){noise(t,.13,.22*v,'bandpass',900,.8,.05)},
  n:function(t,v){noise(t,.05,.2*v,'highpass',3000);tone(t,120,60,.12,.4*v,'square')},
  N:function(t,v){noise(t,.12,.25*v,'bandpass',1800,.7)}
};

/* ------------------------------ efek suara ------------------------------ */
var FX={
  roar:function(t){var o=O('sawtooth',95,t),o2=O('sawtooth',101,t);o.frequency.linearRampToValueAtTime(140,t+.4);o.frequency.linearRampToValueAtTime(70,t+1.4);o2.frequency.linearRampToValueAtTime(150,t+.4);o2.frequency.linearRampToValueAtTime(74,t+1.4);
    var am=O('sine',28,t),ag=G(.35),lp=A.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(400,t);lp.frequency.linearRampToValueAtTime(1300,t+.35);lp.frequency.linearRampToValueAtTime(350,t+1.4);
    var g=envG(t,.12,.2,1.45);am.connect(ag);ag.connect(g.gain);o.connect(lp);o2.connect(lp);lp.connect(g);out(g,.3);[o,o2,am].forEach(function(x){x.start(t);x.stop(t+1.5)});noise(t,1.2,.06,'bandpass',600,1,.2)},
  stomp:function(t){tone(t,70,35,.4,.6,'sine',.25);noise(t,.15,.18,'lowpass',200);tone(t+.55,70,35,.4,.5,'sine',.25)},
  laser:function(t){tone(t,1800,300,.25,.12,'square',.2,.003,.4)},
  warp:function(t){var o=O('sine',200,t);o.frequency.exponentialRampToValueAtTime(1600,t+1.2);var l=O('sine',9,t),lg=G(60);l.connect(lg);lg.connect(o.frequency);var g=envG(t,.2,.1,1.3);o.connect(g);out(g,.5,.4);o.start(t);o.stop(t+1.35);l.start(t);l.stop(t+1.35)},
  sparkle:function(t){for(var i=0;i<6;i++)parts(t+i*.06,hz(84+[0,4,7,12,16,19][i]),[[1,1,1],[2.76,.3,.4]],.7,.05,.5)},
  magic:function(t){for(var i=0;i<10;i++)parts(t+i*.05,hz(72+[0,2,4,7,9,12,14,16,19,21][i]),[[1,1,1],[3,.2,.4]],.9,.05,.55);noise(t,.6,.03,'highpass',6000,1,.4,0,.3)},
  harpgliss:function(t){var sc=[0,2,4,7,9,12,14,16,19,21,24];sc.forEach(function(n,i){pluck(t+i*.045,hz(60+n),.22,{dec:1.5,rv:.45})})},
  chimes:function(t){for(var i=0;i<5;i++)parts(t+i*.13+Math.random()*.08,hz(84+[0,3,5,7,10,12][Math.floor(Math.random()*6)]),[[1,1,1],[2.76,.4,.5],[5.4,.15,.3]],2.2,.045,.55)},
  bubbles:function(t){for(var i=0;i<5;i++){var st=t+i*.09+Math.random()*.05,f=500+Math.random()*500;tone(st,f,f*2.4,.07,.09,'sine',.25)}},
  splash:function(t){noise(t,.5,.18,'bandpass',1200,.6,.25,400,.01);for(var i=0;i<4;i++)tone(t+.1+i*.07,700+Math.random()*600,1800,.05,.05,'sine',.2)},
  bird:function(t){for(var i=0;i<3;i++){var st=t+i*.16,f=2600+Math.random()*600;tone(st,f,f*1.45,.09,.05,'sine',.3);tone(st+.09,f*1.4,f*1.1,.05,.035,'sine',.3)}},
  gull:function(t){[0,.35].forEach(function(o){var f=1400;var os=O('sawtooth',f,t+o);os.frequency.linearRampToValueAtTime(1900,t+o+.08);os.frequency.linearRampToValueAtTime(1100,t+o+.3);var lp=A.createBiquadFilter();lp.type='bandpass';lp.frequency.value=1800;var g=envG(t+o,.03,.035,.32);os.connect(lp);lp.connect(g);out(g,.4);os.start(t+o);os.stop(t+o+.35)})},
  elephant:function(t){var o=O('sawtooth',380,t);o.frequency.linearRampToValueAtTime(620,t+.25);o.frequency.linearRampToValueAtTime(520,t+.9);var v=O('sine',22,t),vg=G(25);v.connect(vg);vg.connect(o.frequency);var bp=A.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1100;bp.Q.value=2;var g=envG(t,.08,.12,1);o.connect(bp);bp.connect(g);out(g,.35);o.start(t);o.stop(t+1.05);v.start(t);v.stop(t+1.05)},
  lion:function(t){FX.roar(t)},
  hammer:function(t){[0,.28,.56].forEach(function(o){DR.a(t+o,.9)})},
  beep:function(t){[0,.45,.9].forEach(function(o){tone(t+o,1050,0,.28,.06,'square',.1,.005)})},
  whoosh:function(t){noise(t,.6,.22,'bandpass',300,2,.25,3500,.25)},
  zap:function(t){tone(t,2400,180,.18,.12,'sawtooth',.25);tone(t+.06,1600,120,.2,.08,'square',.25)},
  engine:function(t){var o=O('sawtooth',55,t);o.frequency.exponentialRampToValueAtTime(210,t+1.1);o.frequency.exponentialRampToValueAtTime(90,t+1.6);var lp=A.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(400,t);lp.frequency.linearRampToValueAtTime(1500,t+1.1);
    var am=O('square',38,t),ag=G(.3);am.frequency.linearRampToValueAtTime(90,t+1.1);var g=envG(t,.1,.16,1.65);am.connect(ag);ag.connect(g.gain);o.connect(lp);lp.connect(g);out(g,.12);[o,am].forEach(function(x){x.start(t);x.stop(t+1.7)})},
  zoom:function(t){var o=O('sawtooth',320,t);o.frequency.linearRampToValueAtTime(420,t+.45);o.frequency.linearRampToValueAtTime(250,t+.9);var lp=A.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1200;var g=envG(t,.35,.12,.95);o.connect(lp);lp.connect(g);out(g,.2);o.start(t);o.stop(t+1)},
  train:function(t){[0,.75].forEach(function(o,i){var d=i?1:.55;[523.3,659.3,784].forEach(function(f){voice(t+o,f*(i?.94:1),d,.07,'sawtooth',{types:['sawtooth','sine'],mix:[.4,1],cut:1600,a:.06,r:.2,breath:.04,rv:.35})})})},
  bell:function(t){[0,.22].forEach(function(o){parts(t+o,1320,[[1,1,1],[2.2,.5,.6],[3.6,.3,.4]],.6,.07,.25)})},
  coin:function(t){tone(t,1046,0,.07,.1,'square',.05,.002);tone(t+.07,1568,0,.3,.1,'square',.08,.002)},
  powerup:function(t){for(var i=0;i<8;i++)tone(t+i*.05,hz(64+[0,4,7,12,4,7,12,16][i]),0,.06,.08,'square',.05,.002)},
  fanfare:function(t){[[0,.25,67],[.25,.25,67],[.5,.25,72],[.75,.8,76]].forEach(function(n){INS.brass(t+n[0],hz(n[2]),n[1],.9)})},
  churchbell:function(t){[0,.9,1.8].forEach(function(o,i){parts(t+o,[392,330,262][i],[[.5,.5,1.4],[1,1,1],[1.2,.4,.6],[1.5,.3,.5],[2,.3,.4],[2.5,.15,.3]],3.2,.09,.5)})},
  hohoho:function(t){[0,.32,.64].forEach(function(o){var os=O('sawtooth',115,t+o);os.frequency.linearRampToValueAtTime(95,t+o+.22);var bp=A.createBiquadFilter();bp.type='bandpass';bp.frequency.value=650;bp.Q.value=3;var g=envG(t+o,.02,.16,.25);os.connect(bp);bp.connect(g);out(g,.25);os.start(t+o);os.stop(t+o+.3)});DR.j(t+1,1)},
  bedug:function(t){[0,.4,.8,1.05].forEach(function(o){DR.b(t+o,1)})},
  gong:function(t){DR.g(t,1.3)},
  siren:function(t){var o=O('triangle',650,t);for(var i=0;i<4;i++){o.frequency.setValueAtTime(i%2?650:880,t+i*.45)}var g=envG(t,.05,.07,1.85);o.connect(g);out(g,.25);o.start(t);o.stop(t+1.9)},
  pop:function(t){for(var i=0;i<3;i++)tone(t+i*.12,420+i*120,1300+i*200,.06,.12,'sine',.15)},
  parrot:function(t){[0,.18].forEach(function(o){var os=O('sawtooth',1500,t+o);os.frequency.linearRampToValueAtTime(2300,t+o+.05);os.frequency.linearRampToValueAtTime(1200,t+o+.14);var bp=A.createBiquadFilter();bp.type='bandpass';bp.frequency.value=2000;bp.Q.value=4;var g=envG(t+o,.01,.07,.15);os.connect(bp);bp.connect(g);out(g,.2);os.start(t+o);os.stop(t+o+.17)})},
  shipbell:function(t){[0,.35].forEach(function(o){parts(t+o,880,[[1,1,1],[2.4,.5,.6],[3.9,.3,.4],[5.6,.15,.3]],2.2,.08,.35)})},
  honk:function(t){[0,.22].forEach(function(o){var os=O('sawtooth',330,t+o);os.frequency.linearRampToValueAtTime(300,t+o+.15);var bp=A.createBiquadFilter();bp.type='bandpass';bp.frequency.value=900;bp.Q.value=2;var g=envG(t+o,.01,.12,.17);os.connect(bp);bp.connect(g);out(g,.15);os.start(t+o);os.stop(t+o+.2)})},
  drumroll:function(t){for(var i=0;i<18;i++)DR.s(t+i*.045,.35+i*.03);DR.x(t+.85,1);DR.k(t+.85,1)},
  robot:function(t){for(var i=0;i<6;i++)tone(t+i*.08,[523,784,392,1046,659,880][Math.floor(Math.random()*6)],0,.07,.06,'square',.1,.003,.3)},
  crowd:function(t){noise(t,2.2,.12,'bandpass',900,.4,.3,1400,.7);noise(t+.2,1.8,.06,'bandpass',2200,.6,.3,0,.5);DR.c(t+.4,.6);DR.c(t+.7,.6);DR.c(t+1,.6)},
  refwhistle:function(t){var o=O('sine',3000,t),l=O('square',28,t),lg=G(140);l.connect(lg);lg.connect(o.frequency);var g=envG(t,.02,.06,.55);o.connect(g);out(g,.2);[o,l].forEach(function(x){x.start(t);x.stop(t+.6)});var o2=O('sine',3000,t+.7),l2=O('square',28,t+.7),lg2=G(140);l2.connect(lg2);lg2.connect(o2.frequency);var g2=envG(t+.7,.02,.06,1.1);o2.connect(g2);out(g2,.2);[o2,l2].forEach(function(x){x.start(t+.7);x.stop(t+1.3)})},
  firecracker:function(t){for(var i=0;i<12;i++)noise(t+i*.07+Math.random()*.05,.05,.12+Math.random()*.1,'highpass',1200+Math.random()*2000,.7,.08)}
};

/* ------------------------------ suasana ------------------------------ */
function ambience(kind){if(!kind)return;var t=A.currentTime;
  if(kind==='waves'||kind==='water'||kind==='wind'||kind==='space'){var s=A.createBufferSource();s.buffer=NB;s.loop=true;var fl=A.createBiquadFilter();
    fl.type=kind==='wind'?'bandpass':'lowpass';fl.frequency.value=kind==='waves'?520:kind==='water'?900:kind==='wind'?700:300;fl.Q.value=kind==='wind'?1.2:.5;
    var g=G(kind==='space'?.025:kind==='water'?.02:.05),l=O('sine',kind==='waves'?.11:.17,t),lg=G(kind==='space'?.015:.035);l.connect(lg);lg.connect(g.gain);
    s.connect(fl);fl.connect(g);out(g,.2);s.start(t);l.start(t);S.amb.push(s,l)}
  if(kind==='crickets')S.cricket=true}
function crickets(t){for(var i=0;i<3;i++){var st=t+i*.07,o=O('sine',4600,st),am=O('square',55,st),ag=G(.5),g=envG(st,.005,.018,.06);am.connect(ag);ag.connect(g.gain);o.connect(g);out(g,.2);o.start(st);o.stop(st+.07);am.start(st);am.stop(st+.07)}}

/* ============================= PENJADWAL ============================= */
function buildEvents(p){
  var ev=[],t=0,spb=60/(p.bpm||100);
  function add(at,fn){ev.push([at,fn])}
  if(p.gamelan){ // gamelan laras slendro, satu gongan 16 ketukan
    var bal=[3,5,3,2, 1,2,6,5, 3,5,3,2, 1,6,5,5,  2,3,5,6, 3,2,1,6, 5,6,1,2, 3,2,1,6];
    var base=hz(62);function sl(n,oct){var k=n===6?0:n-1,o=n===6?-1:0;return base*Math.pow(2,(SLENDRO[k]/1200)+o+(oct||0))}
    bal.forEach(function(n,i){var at=i*spb;
      add(at,function(T){parts(T,sl(n),[[1,1,1],[1.006,.6,1],[2.76,.18,.5],[4.1,.06,.3]],1.6,.13,.3)}); // saron
      add(at,function(T){parts(T,sl(n,1),[[1,1,1],[2.76,.2,.4]],.7,.06,.3)});add(at+spb/2,function(T){parts(T,sl(n,1),[[1,1,1],[2.76,.2,.4]],.7,.045,.3)}); // peking
      if(i%2===1)add(at,function(T){parts(T,sl(n,-1),[[1,1,1],[1.004,.8,1],[2.4,.2,.5]],2.2,.11,.35,.01)}); // bonang/kenong
      if(i%4===3&&i%16!==15)add(at,function(T){parts(T,sl(n,-2)*2,[[1,1,1],[1.5,.3,.6],[2.1,.2,.4]],2.8,.13,.4,.02)}); // kempul
      if(i%16===15)add(at,function(T){DR.g(T,1.5)}); // gong ageng
      if(i%4===0)add(at,function(T){DR.d(T,.5)});add(at+spb/2,function(T){DR.D(T,.25)}); // kendang
    });
    return {ev:ev,len:bal.length*spb};
  }
  if(p.intro&&FX[p.intro])add(.05,function(T){FX[p.intro](T)});
  var introBars=2,songs=p.song||[CERIA];
  // dua birama pembuka: iringan + perkusi saja
  var first=songs[0],fb=first.beats,fch=chords(first.ch,fb);
  for(var ib=0;ib<introBars;ib++){accomp(p,ev,ib===0?fch[0]:fch[fch.length-1],t,fb,spb,ib);drums(p,ev,t,fb,spb);t+=fb*spb}
  songs.forEach(function(sg,si){[0,1].forEach(function(rep){if(songs.length>1&&rep)return;
    var bar=sg.beats,ch=chords(sg.ch,bar),ms=mel(sg.mel),tr=p.tr||0,lead=INS[rep||si?p.lead2||p.lead:p.lead]||INS.piano,t0=t;
    var mt=t0;ms.forEach(function(n){if(n[0]!=null){var f=hz(n[0]+tr),d=n[1]*spb;(function(f,d,at){add(at,function(T){lead(T,f,d,.95)})})(f,d,mt)}mt+=n[1]*spb});
    var ct=t0,bi=0;ch.forEach(function(c){accomp(p,ev,{root:c.root+tr,iv:c.iv},ct,c.len,spb,bi++);ct+=c.len*spb});
    for(var dt=t0;dt<ct-1e-6;dt+=bar*spb)drums(p,ev,dt,bar,spb);
    t=Math.max(mt,ct)})});
  t+=spb*bars0(p);return {ev:ev,len:t}}
function bars0(){return 1}
function accomp(p,ev,c,t,beats,spb,bi){
  var ins=INS[p.ai]||INS.piano,bass=INS[p.bass]||INS.bass,r=c.root,iv=c.iv,
      tones=function(oct){return iv.map(function(x){return hz(12*(oct+1)+r+x)})},dur=beats*spb;
  function add(at,fn){ev.push([at,fn])}
  var tri3=tones(3),tri4=tones(4);
  if(p.pad&&INS[p.pad])add(t,function(T){tri3.forEach(function(f){INS[p.pad](T,f,dur,.9)})});
  if(p.bass)add(t,function(T){bass(T,hz(12*3+r),beats===3?dur*.9:dur*.5,.95)});
  if(p.bass&&beats===4&&p.acc!=='drone'&&p.acc!=='pad')add(t+2*spb,function(T){bass(T,hz(12*3+r+(iv[2]||7)),dur*.45,.75)});
  var A_=p.acc;
  if(A_==='waltz'){for(var b=1;b<beats;b++)(function(at){add(at,function(T){tri4.forEach(function(f){ins(T,f,spb,.34)})})})(t+b*spb)}
  else if(A_==='oompah'){for(var b2=0;b2<beats;b2++)(function(at,b){add(at,function(T){if(b%2)tri4.forEach(function(f){ins(T,f,spb*.6,.32)})})})(t+b2*spb,b2)}
  else if(A_==='arp'){var seq=[tri3[0],tri3[1],tri3[2],tri4[0],tri4[1],tri4[0],tri3[2],tri3[1]],n=beats*2;
    for(var i=0;i<n;i++)(function(at,f){add(at,function(T){ins(T,f,spb*.5,.42)})})(t+i*spb/2,seq[i%seq.length])}
  else if(A_==='pick'){var pk=[tones(2)[0]*2,tri3[2],tri4[1],tri4[0],tri3[2],tri4[2],tri4[1],tri3[2]];
    for(var k=0;k<beats*2;k++)(function(at,f){add(at,function(T){ins(T,f,spb,.42)})})(t+k*spb/2,pk[k%pk.length])}
  else if(A_==='strum'){var pat=beats===3?[0,1,1.5,2,2.5]:[0,1,1.5,2.5,3,3.5];
    pat.forEach(function(b,j){add(t+b*spb,function(T){tri4.forEach(function(f,q){ins(T+q*.014*(j%2?-1:1)+(j%2?.03:0),f,spb,j===0?.36:.26)})})})}
  else if(A_==='pulse'){for(var q2=0;q2<beats*2;q2++)(function(at){add(at,function(T){ins(T,hz(12*2+r),spb*.45,.8)})})(t+q2*spb/2)}
  else if(A_==='drone'){add(t,function(T){INS.strings(T,hz(12*2+r),dur,1);INS.strings(T,hz(12*3+r+7),dur,.7)});
    for(var q3=0;q3<beats;q3++)(function(at,o){add(at,function(T){ins(T,hz(12*3+r+(o%2?7:0)),spb,.3)})})(t+q3*spb,q3)}
  else if(A_==='pad'){add(t,function(T){tri4.forEach(function(f){ins(T,f,dur,.9)})})}
}
function drums(p,ev,t,beats,spb){var pat=(beats===3?p.dr3||p.dr:p.dr);if(!pat)return;var n=beats*4;
  Object.keys(pat).forEach(function(k){var s=pat[k];if(!DR[k])return;
    var steps=s.length===n?s:beats===3&&s.length===16?s.slice(0,12):s.length===12&&n===16?s+s.slice(0,4):s;
    for(var i=0;i<n;i++){var ch=steps[i%steps.length];if(ch==='x'||ch==='X')(function(at,v){ev.push([at,function(T){DR[k](T,v)}])})(t+i*spb/4,ch==='X'?1:.7)}})}

function play(key){
  try{ctx()}catch(e){return false}
  stop(true);A.resume();
  var p=preset(key);
  var now0=A.currentTime,bus=G(.0001),rbus=G(.0001),dbus=null;bus.connect(A._out);rbus.connect(A._rev);
  bus.gain.setValueAtTime(.0001,now0);bus.gain.exponentialRampToValueAtTime(.4,now0+.4);
  rbus.gain.setValueAtTime(.0001,now0);rbus.gain.exponentialRampToValueAtTime(.4,now0+.4);
  S={bus:bus,rbus:rbus,rv2:rbus,amb:[],key:key,p:p};
  if(p.delay){var dl=A.createDelay(1),fb=G(.38),dg=G(.5),dlp=A.createBiquadFilter();dlp.type='lowpass';dlp.frequency.value=2500;dl.delayTime.value=60/(p.bpm||100)*.75;
    dbus=G(1);dbus.connect(dl);dl.connect(dlp);dlp.connect(fb);fb.connect(dl);dlp.connect(dg);dg.connect(bus);S.dbus=dbus}
  ambience(p.amb);
  var song=buildEvents(p),start=A.currentTime+.12,idx=0,loopN=0,fxNext=(p.fx||[]).map(function(f,i){return start+3+i*2.3+Math.random()*2});
  song.ev.sort(function(a,b){return a[0]-b[0]});
  var crN=start+1;
  S.timer=setInterval(function(){if(!S)return;var now=A.currentTime,ahead=now+.45;
    while(true){var e=song.ev[idx],at=start+loopN*song.len+(e?e[0]:0);if(!e){idx=0;loopN++;continue}if(at>ahead)break;if(at>=now-.05){try{e[1](at)}catch(x){}}idx++}
    (p.fx||[]).forEach(function(f,i){if(fxNext[i]<ahead){try{FX[f[0]]&&FX[f[0]](Math.max(now,fxNext[i]))}catch(x){}fxNext[i]+=f[1]*(.75+Math.random()*.5)}});
    if(S.cricket&&crN<ahead){crickets(Math.max(now,crN));crN+=1.1+Math.random()*1.4}
  },120);
  return true}
function stop(quick){if(!S)return;var s=S;S=null;clearInterval(s.timer);
  var t=A.currentTime;try{s.bus.gain.cancelScheduledValues(t);s.bus.gain.setValueAtTime(s.bus.gain.value||.6,t);s.bus.gain.exponentialRampToValueAtTime(.0001,t+(quick?.15:.5));
    s.rv2.gain.cancelScheduledValues(t);s.rv2.gain.setValueAtTime(s.rv2.gain.value||.6,t);s.rv2.gain.exponentialRampToValueAtTime(.0001,t+(quick?.15:.5))}catch(e){}
  setTimeout(function(){try{s.bus.disconnect();s.rv2.disconnect();s.amb.forEach(function(n){n.stop()})}catch(e){}},quick?250:700)}


/* ============================ HURUF + TEKS BERGERAK ============================ */
// [nama font, file, skala ukuran, gaya gerak]  gaya: 'pop' huruf melompat lalu bergelombang, 'write' tulisan seperti ditulis
var FONTS={
  chewy:['Chewy','chewy',1,'pop'],audiowide:['Audiowide','audiowide',.82,'pop'],pacifico:['Pacifico','pacifico',.9,'write'],sniglet:['Sniglet','sniglet',1,'pop'],
  bubblegum:['Bubblegum Sans','bubblegum-sans',1.05,'pop'],luckiest:['Luckiest Guy','luckiest-guy',.95,'pop'],bungee:['Bungee','bungee',.8,'pop'],bangers:['Bangers','bangers',1.08,'pop'],
  racing:['Racing Sans One','racing-sans-one',.95,'pop'],titan:['Titan One','titan-one',.92,'pop'],pixel:['Press Start 2P','press-start-2p',.5,'pop'],grand:['Grandstander','grandstander',.92,'pop'],
  pirata:['Pirata One','pirata-one',1.1,'pop'],rye:['Rye','rye',.82,'pop'],dancing:['Dancing Script','dancing-script',1.08,'write'],
  alex:['Alex Brush','alex-brush',1.1,'write'],parisienne:['Parisienne','parisienne',1.05,'write'],pinyon:['Pinyon Script','pinyon-script',1,'write'],allura:['Allura','allura',1.12,'write'],
  yeseva:['Yeseva One','yeseva-one',1.05,'rise'],limelight:['Limelight','limelight',1,'rise'],caprasimo:['Caprasimo','caprasimo',.92,'pop'],
  cinzel:['Cinzel Decorative','cinzel-decorative',.78,'rise'],vibes:['Great Vibes','great-vibes',1,'write'],lilita:['Lilita One','lilita-one',1,'pop']
};
var TF={
  'ultah:dinosaurus':'chewy','ultah:luar-angkasa':'audiowide','ultah:putri-kastil':'pacifico','ultah:unicorn-pelangi':'sniglet','ultah:bawah-laut':'bubblegum','ultah:safari':'luckiest',
  'ultah:konstruksi':'bungee','ultah:superhero':'bangers','ultah:balap-mobil':'racing','ultah:kereta-api':'titan','ultah:pesta-gamer':'pixel','ultah:pesta-permen':'grand',
  'ultah:pemadam-kebakaran':'luckiest','ultah:bajak-laut':'pirata','ultah:sirkus-ceria':'rye','ultah:robot-pintar':'audiowide','ultah:sepak-bola':'bungee','ultah:balerina':'dancing','ultah:taman-peri':'pacifico','ultah:kucing-kawaii':'sniglet','ultah:bintang-pop':'bubblegum','ultah:kemah-petualang':'luckiest','ultah:detektif-cilik':'bangers','ultah:koki-cilik':'chewy','ultah:ksatria-naga':'cinzel','ultah:peternakan-ceria':'titan','ultah:penyihir-ungu':'pacifico','ultah:arcade-piksel':'pixel','ultah:petualang-blok':'bungee',
  'nikah:pagelaran-wayang':'yeseva','nikah:buku-popup':'caprasimo','nikah:layar-lebar':'limelight','nikah:rustic-boho':'alex','nikah:sage-garden':'parisienne','nikah:blush-rose':'vibes','nikah:navy-gold':'pinyon','nikah:emerald-luxe':'allura','nikah:jawa-klasik':'cinzel',
  'nikah:tropis-pantai':'dancing','nikah:islami-elegan':'cinzel','nikah:putih-minimalis':'parisienne','nikah:lavender-dream':'allura','nikah:adat-papua':'cinzel','nikah:adat-sasak':'cinzel','nikah:adat-lampung':'cinzel','nikah:adat-dayak':'cinzel','nikah:adat-banjar':'cinzel','nikah:adat-aceh':'cinzel','nikah:adat-melayu':'cinzel','nikah:adat-palembang':'cinzel','nikah:adat-bugis-makassar':'cinzel','nikah:adat-bali':'cinzel','nikah:adat-batak':'cinzel','nikah:adat-minang':'cinzel','nikah:adat-betawi':'cinzel','nikah:adat-sunda':'pinyon','nikah:adat-jawa-jogja':'cinzel','nikah:adat-jawa-solo':'cinzel',
  'khitan:hijau-islami':'cinzel','khitan:biru-langit':'grand','khitan:navy-gold':'pinyon','khitan:lentera-malam':'cinzel','khitan:mint-pastel':'pacifico','khitan:superhero-cilik':'bangers','khitan:astronot-cilik':'audiowide','khitan:safari-ceria':'luckiest',
  'ucapan:natal-salju':'parisienne','ucapan:natal-merah-emas':'cinzel','ucapan:natal-ceria':'chewy','ucapan:ramadhan-lentera':'cinzel','ucapan:lebaran-ketupat':'dancing','ucapan:ramadhan-pastel':'pacifico',
  'ucapan:imlek-lampion':'titan','ucapan:imlek-bunga-mei':'allura','ucapan:imlek-koi':'dancing'
};
var TGT={ultah:'#pname,.cover-in h1',nikah:'.pn,.cn,.mp-name,#closeNames',khitan:'.pn,.cn,.kid-name,#closeNames',ucapan:'.hl,.cn,.pn'};
var loaded={};
function loadFont(k){var f=FONTS[k];if(!f||loaded[k]||!window.FontFace)return;loaded[k]=1;try{var ff=new FontFace(f[0],'url(/assets/fonts/'+f[1]+'.woff2) format("woff2")',{display:'swap'});ff.load().then(function(x){document.fonts.add(x)}).catch(function(){})}catch(e){}}
var css=document.createElement('style');css.textContent=
 '.vxw{display:inline-block;white-space:nowrap}.vxl{display:inline-block;font-style:normal;animation:vxIn .75s cubic-bezier(.2,1.6,.4,1) both,vxWave 3.2s ease-in-out infinite;animation-delay:calc(var(--i)*55ms + .15s),calc(var(--i)*110ms + 1.3s)}'+
 '@keyframes vxIn{0%{transform:translateY(-.7em) scale(.2) rotate(-20deg);opacity:0}100%{transform:none;opacity:1}}'+
 '@keyframes vxWave{0%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(-.09em) rotate(-3deg)}50%{transform:translateY(0) rotate(0)}75%{transform:translateY(.05em) rotate(2deg)}}'+
 '.vxwrite{animation:vxWrite 1.9s cubic-bezier(.45,.05,.3,1) both .2s,vxFloat 5s ease-in-out 2.2s infinite;padding-inline:.12em;margin-inline:-.12em}'+
 '@keyframes vxWrite{0%{clip-path:inset(-40% 100% -40% 0);filter:blur(3px)}70%{filter:blur(0)}100%{clip-path:inset(-40% -5% -40% 0)}}'+
 '@keyframes vxFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}'+
 '.vxrise .vxl{animation:vxRise 1s cubic-bezier(.2,.8,.2,1) both,vxGlow 4s ease-in-out infinite;animation-delay:calc(var(--i)*60ms + .15s),calc(var(--i)*120ms + 1.6s)}'+
 '@keyframes vxRise{0%{transform:translateY(.6em);opacity:0;filter:blur(4px)}100%{transform:none;opacity:1;filter:blur(0)}}'+
 '.vxfont .pn,.vxfont .hl,.vxfont .cn,.vxfont .kid-name,.vxfont .mp-name,.vxfont #closeNames{font-family:var(--fd2)!important}'+
 '.vxfont .pn.script,.vxfont .pn.fun{font-size:calc(var(--nsz,17cqw) * var(--fsc2,1))!important}.vxfont .pn.serif{font-size:calc(var(--nsz,13cqw) * var(--fsc2,1))!important}'+
 '@keyframes vxGlow{0%,100%{text-shadow:none}50%{text-shadow:0 0 12px rgba(255,215,120,.65)}}';
document.head.appendChild(css);
function split(el){var walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,null),nodes=[],n,i=0;while(n=walker.nextNode())nodes.push(n);
  nodes.forEach(function(t){if(!t.nodeValue.trim())return;var frag=document.createDocumentFragment();t.nodeValue.split(/(\s+)/).forEach(function(w){if(!w)return;if(/^\s+$/.test(w)){frag.appendChild(document.createTextNode(w));return}
    var ws=document.createElement('span');ws.className='vxw';Array.from(w).forEach(function(ch){var l=document.createElement('i');l.className='vxl';l.style.setProperty('--i',i++);l.textContent=ch;ws.appendChild(l)});frag.appendChild(ws)});
    t.parentNode.replaceChild(frag,t)})}
function typeApply(key){var j=String(key).split(':')[0],fk=TF[key],f=FONTS[fk];if(!f)return;loadFont(fk);
  var r=document.documentElement.style,fam="'"+f[0]+"',";
  if(j==='ultah'){r.setProperty('--fd',fam+"'Lilita One',system-ui,sans-serif");r.setProperty('--fsc',f[2])}else{var fb=f[3]==='rise'?"'Playfair Display',Georgia,serif":f[3]==='pop'?"'Lilita One',system-ui,sans-serif":"'Great Vibes',cursive";r.setProperty('--name',fam+fb);r.setProperty('--fd2',fam+fb);r.setProperty('--fsc',f[2]);document.documentElement.classList.add('vxfont')}
  document.querySelectorAll(TGT[j]||'').forEach(function(el){if(el.classList.contains('pn')){var cb=el.classList.contains('serif')?13:17,tb=f[3]==='write'?17:f[3]==='rise'?11.5:15;el.style.setProperty('--fsc2',(tb/cb*f[2]).toFixed(3))}var txt=el.textContent,sig=fk+'|'+txt;if(el.dataset.vxt===sig||!txt.trim())return;
    if(el.querySelector('.vxl'))el.textContent=txt;el.classList.remove('vxwrite','vxrise');
    if(f[3]==='write'){void el.offsetWidth;el.classList.add('vxwrite')}else{if(f[3]==='rise')el.classList.add('vxrise');split(el)}el.dataset.vxt=el.textContent===txt?sig:sig})}
function type(key){requestAnimationFrame(function(){typeApply(key)});setTimeout(function(){typeApply(key)},120)}

/* =============================== MOTION =============================== */
// layer: [jenis, jumlah, opsi]
var M={
  'ultah:dinosaurus':[['leaves',10,{c:['#4caf50','#7cb342','#2e7d32']}],['emoji',5,{e:['🦕','🦖','🌿','🥚'],mode:'drift'}],['balloon',4,{}]],
  'ultah:luar-angkasa':[['twinkle',40,{c:['#fff','#bfe3ff','#ffe9a8']}],['shoot',1,{}],['emoji',4,{e:['🚀','🪐','⭐','🛸'],mode:'float'}]],
  'ultah:putri-kastil':[['sparkle',16,{c:['#fff6c2','#ffd1e8','#fff']}],['petal',10,{c:['#f8bbd0','#f48fb1','#fff']}],['emoji',4,{e:['👑','🏰','🌸','✨'],mode:'float'}]],
  'ultah:unicorn-pelangi':[['sparkle',18,{c:['#ff9ad5','#9ad0ff','#fff7a8','#c7a6ff']}],['confetti',18,{c:['#ff9ad5','#9ad0ff','#fff7a8','#b5f5c8','#c7a6ff']}],['emoji',4,{e:['🦄','🌈','⭐','💖'],mode:'float'}]],
  'ultah:bawah-laut':[['bubble',22,{}],['fish',4,{e:['🐠','🐟','🐡','🐙','🐢']}],['ray',1,{}]],
  'ultah:safari':[['leaves',9,{c:['#7cb342','#9ccc65','#558b2f','#c0ca33']}],['butterfly',4,{}],['emoji',4,{e:['🦁','🦒','🐘','🦓'],mode:'drift'}]],
  'ultah:konstruksi':[['emoji',9,{e:['⚙️','🔩','🔧','🚧','🔨'],mode:'fall',spin:true}],['confetti',16,{c:['#ffc107','#212121','#ff9800']}]],
  'ultah:superhero':[['pop',3,{e:['💥','⚡','⭐','💫']}],['twinkle',22,{c:['#ffeb3b','#fff']}],['beam',3,{c:['#ff3d3d','#2979ff','#ffd600']}]],
  'ultah:balap-mobil':[['speed',14,{c:['#fff','#ffcf33']}],['confetti',16,{c:['#111','#fff','#e53935']}],['emoji',3,{e:['🏁','🏆','🏎️'],mode:'drift'}]],
  'ultah:kereta-api':[['smoke',10,{}],['balloon',5,{}],['emoji',3,{e:['🚂','🎈','🎁'],mode:'drift'}]],
  'ultah:pesta-gamer':[['pixel',26,{c:['#00e5ff','#ff4081','#ffea00','#76ff03','#b388ff']}],['emoji',4,{e:['🎮','🪙','⭐','🏆'],mode:'float'}]],
  'ultah:pesta-permen':[['confetti',18,{c:['#ff8fc7','#b9f3e4','#fff59d','#d1b3ff']}],['emoji',7,{e:['🍭','🍬','🧁','🍩','🍦'],mode:'fall',spin:true}],['sparkle',10,{c:['#fff','#ffd1ec']}]],
  'ultah:pemadam-kebakaran':[['emoji',6,{e:['💧','🚒','⭐','🧯'],mode:'drift'}],['bubble',10,{soft:true}],['confetti',14,{c:['#d62828','#ffcc00','#fff']}]],
  'ultah:bajak-laut':[['coin',10,{}],['emoji',5,{e:['⚓','🦜','💎','🗺️'],mode:'drift'}],['bubble',8,{soft:true}]],
  'ultah:sirkus-ceria':[['confetti',20,{c:['#e63946','#ffd166','#118ab2','#fff']}],['balloon',5,{c:['#e63946','#ffd166','#118ab2']}],['emoji',4,{e:['🎪','🐘','🦁','⭐'],mode:'float'}]],
  'ultah:robot-pintar':[['twinkle',24,{c:['#7cc4ff','#fff']}],['emoji',6,{e:['⚙️','🔩','🤖','💡'],mode:'fall',spin:true}],['sparkle',8,{c:['#7cc4ff','#ffb74d']}]],
  'ultah:sepak-bola':[['confetti',20,{c:['#1f9d3a','#fff','#ffd400']}],['emoji',5,{e:['⚽','🏆','⭐','🥇'],mode:'drift'}]],
  'ultah:balerina':[['petal',16,{c:['#f8bbd0','#fff','#f48fb1']}],['sparkle',12,{c:['#fff','#ffe0ef','#f7d58b']}],['butterfly',3,{}]],
  'ultah:taman-peri':[['firefly',14,{c:'#fff3a0'}],['butterfly',4,{}],['sparkle',10,{c:['#e9d5ff','#fff']}],['emoji',3,{e:['🍄','🌷','🧚'],mode:'float'}]],
  'ultah:kucing-kawaii':[['heart',8,{c:['#ff8fb8','#fff']}],['sparkle',12,{c:['#fff','#ffd6e7']}],['emoji',4,{e:['🐱','🍬','💗','☁️'],mode:'float'}]],
  'ultah:bintang-pop':[['confetti',20,{c:['#ff4fa8','#ffd54f','#ce93d8','#fff']}],['sparkle',14,{c:['#fff','#ffe082']}],['emoji',3,{e:['🎤','🎶','⭐'],mode:'float'}]],
  'ultah:kemah-petualang':[['firefly',14,{c:'#ffe082'}],['leaves',6,{c:['#ff9800','#8d6e63','#689f38']}],['emoji',3,{e:['⛺','🌲','⭐'],mode:'float'}]],
  'ultah:detektif-cilik':[['leaves',8,{c:['#d7a86e','#a1887f','#ffcc80']}],['emoji',5,{e:['🔍','🐾','❓','⭐'],mode:'drift'}]],
  'ultah:koki-cilik':[['confetti',18,{c:['#ff8fc7','#fff59d','#b3e5fc','#fff']}],['emoji',6,{e:['🧁','🍓','🍩','🍪'],mode:'fall',spin:true}]],
  'ultah:ksatria-naga':[['sparkle',12,{c:['#ffd54f','#fff']}],['confetti',14,{c:['#c62828','#ffc107','#1a237e']}],['emoji',3,{e:['🛡️','🏰','🐉'],mode:'float'}]],
  'ultah:peternakan-ceria':[['leaves',8,{c:['#8bc34a','#cddc39','#ffca28']}],['butterfly',3,{}],['emoji',4,{e:['🐥','🌻','🐄','🥕'],mode:'drift'}]],
  'ultah:penyihir-ungu':[['sparkle',18,{c:['#e1bee7','#fff','#f8bbd0']}],['twinkle',22,{c:['#fff','#ffe9a8']}],['emoji',4,{e:['🌙','⭐','🪄','✨'],mode:'float'}]],
  'ultah:arcade-piksel':[['pixel',28,{c:['#00e5ff','#ff4081','#ffea00','#b388ff']}],['twinkle',18,{c:['#00e5ff','#fff']}],['emoji',3,{e:['🪙','⭐','🕹️'],mode:'float'}]],
  'ultah:petualang-blok':[['pixel',22,{c:['#4caf50','#8bc34a','#29b6f6','#ffca28','#ff7043']}],['balloon',3,{c:['#e53935','#1e88e5','#fdd835','#8e24aa']}],['emoji',3,{e:['🧱','💎','🐲'],mode:'float'}]],
  'nikah:rustic-boho':[['petal',14,{c:['#d7a98c','#efd9c3','#b5835a']}],['firefly',10,{c:'#ffe7a3'}]],
  'nikah:sage-garden':[['leaves',8,{c:['#9caf88','#b7c9a8','#7a9068']}],['petal',8,{c:['#fff','#f3f6ee']}],['butterfly',3,{}]],
  'nikah:pagelaran-wayang':[['firefly',7,{c:'#ffe7ac'}]],
  'nikah:buku-popup':[['confetti',9,{c:['#f26d5b','#f2b441','#2f8f8a','#fff']}]],
  'nikah:layar-lebar':[['twinkle',12,{c:['#f6e4c3']}]],
  'nikah:blush-rose':[['petal',18,{c:['#f6b8c8','#e88aa2','#fff']}],['heart',5,{c:['#f48fb1','#fff']}]],
  'nikah:navy-gold':[['sparkle',16,{c:['#f4d48a','#fff2c9']}],['petal',10,{c:['#fff','#e9d9a8']}]],
  'nikah:emerald-luxe':[['sparkle',16,{c:['#f2d16b','#fff3c4']}],['leaves',6,{c:['#1b5e20','#2e7d32','#c8a951']}]],
  'nikah:jawa-klasik':[['melati',14,{}],['sparkle',10,{c:['#e8c46a','#fff3c4']}]],
  'nikah:tropis-pantai':[['emoji',5,{e:['🌺','🌴','🐚','🌸'],mode:'fall',spin:true}],['bubble',10,{soft:true}],['petal',8,{c:['#ff8a80','#ffd180','#fff']}]],
  'nikah:islami-elegan':[['sparkle',16,{c:['#e8c46a','#fff']}],['crescent',4,{c:'#f1d27a'}],['petal',8,{c:['#fff','#f1e3c0']}]],
  'nikah:putih-minimalis':[['petal',14,{c:['#ffffff','#f5f5f5','#ececec']}]],
  'nikah:lavender-dream':[['petal',14,{c:['#c5a3e6','#e3d0f5','#fff']}],['butterfly',3,{}],['sparkle',8,{c:['#fff','#e8dcff']}]],
  'nikah:adat-papua':[['leaves',10,{c:['#2e7d32','#f2c14e','#b45309']}],['butterfly',3,{}]],
  'nikah:adat-sasak':[['petal',12,{c:['#fff','#fff3b0','#f8c8dc']}],['sparkle',8,{c:['#e8c46a','#fff']}]],
  'nikah:adat-lampung':[['sparkle',18,{c:['#f2c14e','#fff3c4']}],['petal',6,{c:['#fff','#f2c14e']}]],
  'nikah:adat-dayak':[['leaves',8,{c:['#2e7d32','#c2410c','#f2c14e']}],['sparkle',10,{c:['#f2c14e','#fff']}]],
  'nikah:adat-banjar':[['melati',12,{}],['sparkle',10,{c:['#e8c46a','#fff']}]],
  'nikah:adat-aceh':[['sparkle',14,{c:['#e8c46a','#fff']}],['crescent',3,{c:'#e8c46a'}]],
  'nikah:adat-melayu':[['sparkle',14,{c:['#f2c14e','#fff']}],['petal',8,{c:['#fff3b0','#ffe08a']}]],
  'nikah:adat-palembang':[['sparkle',18,{c:['#f2c14e','#fff3c4']}],['melati',8,{}]],
  'nikah:adat-bugis-makassar':[['sparkle',14,{c:['#f2c14e','#fff']}],['petal',8,{c:['#c62f3b','#fff']}]],
  'nikah:adat-bali':[['petal',14,{c:['#fff','#fff3b0','#ffd6a5']}],['sparkle',10,{c:['#f2c14e','#fff']}]],
  'nikah:adat-batak':[['sparkle',12,{c:['#f2c14e','#fff']}],['confetti',10,{c:['#8e1b1b','#111','#fff']}]],
  'nikah:adat-minang':[['sparkle',16,{c:['#f2c14e','#fff3c4']}],['petal',8,{c:['#b3261e','#f2c14e']}]],
  'nikah:adat-betawi':[['confetti',14,{c:['#c1272d','#f2c14e','#fff']}],['sparkle',10,{c:['#f2c14e','#fff']}]],
  'nikah:adat-sunda':[['melati',14,{}],['petal',8,{c:['#fff','#f3f6ee']}]],
  'nikah:adat-jawa-jogja':[['melati',14,{}],['sparkle',12,{c:['#e8c46a','#fff3c4']}]],
  'nikah:adat-jawa-solo':[['melati',16,{}],['sparkle',10,{c:['#e8c46a','#fff3c4']}]],
  'khitan:hijau-islami':[['star',14,{c:['#ffd54f','#fff']}],['crescent',4,{c:'#ffd54f'}],['sparkle',8,{c:['#fff']}]],
  'khitan:biru-langit':[['cloud',4,{}],['balloon',6,{c:['#42a5f5','#ffca28','#ef5350','#66bb6a']}],['emoji',3,{e:['🕌','⭐','🌙'],mode:'float'}]],
  'khitan:navy-gold':[['star',14,{c:['#f4d48a','#fff']}],['crescent',4,{c:'#f4d48a'}],['sparkle',10,{c:['#f4d48a']}]],
  'khitan:lentera-malam':[['lantern',6,{c:['#ffb300','#ff8f00','#ffd54f']}],['firefly',12,{c:'#ffe082'}],['twinkle',20,{c:['#fff']}]],
  'khitan:mint-pastel':[['bubble',14,{soft:true}],['sparkle',12,{c:['#a7f3d0','#fff','#fde68a']}],['star',6,{c:['#fde68a']}]],
  'khitan:superhero-cilik':[['pop',3,{e:['💥','⚡','⭐','🛡️']}],['beam',3,{c:['#ff3d3d','#2979ff','#ffd600']}],['twinkle',18,{c:['#ffeb3b']}]],
  'khitan:astronot-cilik':[['twinkle',40,{c:['#fff','#bfe3ff']}],['shoot',1,{}],['emoji',4,{e:['🚀','🪐','👨‍🚀','🌙'],mode:'float'}]],
  'khitan:safari-ceria':[['leaves',9,{c:['#7cb342','#9ccc65','#c0ca33']}],['butterfly',4,{}],['emoji',4,{e:['🦁','🦒','🐘','🦓'],mode:'drift'}]],
  'ucapan:natal-salju':[['snow',40,{}],['sparkle',8,{c:['#fff','#dbe9ff']}]],
  'ucapan:natal-merah-emas':[['snow',26,{}],['sparkle',14,{c:['#f4d48a','#fff']}],['emoji',3,{e:['🔔','⭐','🎄'],mode:'float'}]],
  'ucapan:natal-ceria':[['snow',24,{}],['emoji',6,{e:['🎁','🎄','⭐','⛄','🦌'],mode:'fall',spin:true}],['confetti',10,{c:['#e53935','#43a047','#fdd835']}]],
  'ucapan:ramadhan-lentera':[['lantern',6,{c:['#ffb300','#ffd54f','#ff8f00']}],['star',12,{c:['#ffe082','#fff']}],['crescent',3,{c:'#ffe082'}]],
  'ucapan:lebaran-ketupat':[['ketupat',8,{}],['confetti',18,{c:['#2e7d32','#fdd835','#fff','#66bb6a']}],['star',6,{c:['#fdd835']}]],
  'ucapan:ramadhan-pastel':[['sparkle',16,{c:['#fff','#ffe8f0','#e0f2ff']}],['crescent',4,{c:'#f8c8dc'}],['star',8,{c:['#ffd9a8','#fff']}]],
  'ucapan:imlek-lampion':[['lantern',7,{c:['#e53935','#c62828','#ff5252'],red:true}],['coin',10,{}],['spark',1,{}]],
  'ucapan:imlek-bunga-mei':[['blossom',18,{}],['coin',6,{}]],
  'ucapan:imlek-koi':[['koi',3,{}],['blossom',10,{}],['bubble',10,{soft:true}]]
};
function motionFor(key){return M[key]||M[FALL[String(key).split(':')[0]]]||M['ultah:unicorn-pelangi']}

var MV={cv:null,cx:null,W:0,H:0,dpr:1,ps:[],key:'',raf:0,ec:{}};
function rnd(a,b){return a+Math.random()*(b-a)}
function pick(a){return a[Math.floor(Math.random()*a.length)]}
function emojiImg(e,size){var k=e+'|'+size;if(MV.ec[k])return MV.ec[k];var c=document.createElement('canvas'),s=Math.ceil(size*1.4);c.width=c.height=s;var x=c.getContext('2d');
  x.font=size+'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(e,s/2,s/2+size*.05);return MV.ec[k]=c}
function band(){var sw=Math.min(MV.W,480);return [(MV.W-sw)/2,sw]}
function spawn(L,init){var t=L[0],o=L[2]||{},b=band(),x0=b[0],sw=b[1],W=MV.W,H=MV.H,p={t:t,o:o,a:rnd(0,6.28),w:rnd(0,6.28),life:0};
  var c=o.c?(Array.isArray(o.c)?pick(o.c):o.c):'#fff';p.c=c;p.x=x0+rnd(0,sw);
  switch(t){
    case 'petal':case 'leaves':case 'confetti':case 'snow':case 'melati':case 'blossom':case 'ketupat':case 'coin':
      p.y=init?rnd(0,H):-20;p.r=t==='snow'?rnd(1.5,4.2):t==='confetti'?rnd(3,6):t==='ketupat'?rnd(7,11):rnd(4.5,9);p.vy=t==='snow'?rnd(.35,1):t==='confetti'?rnd(.9,1.8):rnd(.4,.95);p.vx=rnd(-.3,.3);p.va=rnd(-.04,.04);break;
    case 'emoji':p.e=pick(o.e);p.s=rnd(20,30);p.img=emojiImg(p.e,Math.round(p.s));
      if(o.mode==='fall'){p.y=init?rnd(0,H):-30;p.vy=rnd(.5,1.1);p.vx=rnd(-.2,.2)}else{p.y=init?rnd(H*.15,H):H+30;p.vy=-rnd(.25,.6);p.vx=rnd(-.15,.15)}p.va=o.spin?rnd(-.03,.03):0;break;
    case 'balloon':var bc=o.c||['#ef5350','#42a5f5','#ffca28','#ab47bc','#66bb6a','#ff7043'];p.c=pick(bc);p.y=init?rnd(H*.3,H):H+60;p.vy=-rnd(.45,.9);p.r=rnd(13,19);break;
    case 'bubble':p.y=init?rnd(0,H):H+20;p.r=o.soft?rnd(4,10):rnd(3,12);p.vy=-rnd(.4,1.2);break;
    case 'twinkle':case 'star':p.x=rnd(0,W);p.y=rnd(0,H);p.r=t==='star'?rnd(3,7):rnd(.6,2);p.sp=rnd(.02,.06);if(t==='star'){p.vy=rnd(.08,.25)}break;
    case 'sparkle':p.x=x0+rnd(0,sw);p.y=rnd(0,H);p.r=rnd(3,8);p.sp=rnd(.02,.05);p.vy=-rnd(.05,.2);break;
    case 'firefly':p.x=rnd(0,W);p.y=rnd(H*.2,H);p.r=rnd(1.6,3);p.vx=rnd(-.3,.3);p.vy=rnd(-.3,.3);break;
    case 'crescent':p.y=init?rnd(0,H):-20;p.r=rnd(7,12);p.vy=rnd(.25,.55);p.vx=rnd(-.15,.15);break;
    case 'lantern':p.y=init?rnd(H*.2,H):H+50;p.r=rnd(12,20);p.vy=-rnd(.3,.65);p.c=pick(o.c||['#ffb300']);p.red=o.red;break;
    case 'fish':p.e=pick(o.e);p.dir=Math.random()<.5?1:-1;p.s=rnd(22,32);p.img=emojiImg(p.e,Math.round(p.s));p.x=p.dir>0?-40:W+40;p.y=rnd(H*.15,H*.9);p.vx=p.dir*rnd(.5,1.1);break;
    case 'koi':p.dir=Math.random()<.5?1:-1;p.x=p.dir>0?-60:W+60;p.y=rnd(H*.2,H*.9);p.vx=p.dir*rnd(.5,.9);p.r=rnd(14,20);p.c=pick(['#ff7043','#ffffff','#ffa726']);break;
    case 'butterfly':p.y=rnd(H*.2,H*.9);p.vx=rnd(-.6,.6)||.3;p.vy=rnd(-.4,.2);p.c=pick(['#ffb74d','#4fc3f7','#f06292','#ba68c8','#fff176']);p.r=rnd(7,10);break;
    case 'smoke':p.x=rnd(W*.05,W*.95);p.y=H+20;p.r=rnd(10,18);p.vy=-rnd(.4,.8);p.vx=rnd(.1,.4);break;
    case 'speed':p.x=rnd(0,W);p.y=rnd(0,H);p.len=rnd(40,120);p.vx=-rnd(6,12);break;
    case 'pixel':p.y=init?rnd(0,H):-12;p.r=pick([4,6,8]);p.vy=rnd(.6,1.4);p.vx=0;break;
    case 'heart':p.y=init?rnd(H*.3,H):H+20;p.r=rnd(5,9);p.vy=-rnd(.35,.7);break;
    case 'cloud':p.x=rnd(-60,W);p.y=rnd(H*.05,H*.6);p.r=rnd(16,26);p.vx=rnd(.12,.3);break;
    case 'pop':p.e=pick(o.e);p.x=x0+rnd(20,sw-20);p.y=rnd(H*.1,H*.85);p.life=init?-rnd(0,180):0;p.s=rnd(28,40);p.img=emojiImg(p.e,Math.round(p.s));break;
    case 'beam':p.y=rnd(0,H);p.x=-200;p.vx=rnd(8,14);p.len=rnd(120,260);p.wait=init?rnd(0,300):rnd(120,420);break;
    case 'shoot':p.wait=rnd(60,240);p.x=rnd(W*.3,W);p.y=rnd(0,H*.4);break;
    case 'ray':p.wait=0;break;
    case 'spark':p.wait=rnd(60,200);p.sp=[];break;
  }
  return p}
function star5(x,r,ri){x.beginPath();for(var i=0;i<10;i++){var rr=i%2?ri:r,a=i*Math.PI/5-Math.PI/2;x.lineTo(Math.cos(a)*rr,Math.sin(a)*rr)}x.closePath();x.fill()}
function draw(p){var x=MV.cx,W=MV.W,H=MV.H,t=p.t;x.save();x.translate(p.x,p.y);
  switch(t){
    case 'petal':x.rotate(p.a);x.globalAlpha=.8;x.fillStyle=p.c;x.beginPath();x.moveTo(0,-p.r);x.bezierCurveTo(p.r*.9,-p.r*.6,p.r*.7,p.r*.7,0,p.r);x.bezierCurveTo(-p.r*.7,p.r*.7,-p.r*.9,-p.r*.6,0,-p.r);x.fill();
      x.globalAlpha=.25;x.fillStyle='#fff';x.beginPath();x.ellipse(-p.r*.15,-p.r*.2,p.r*.18,p.r*.45,0,0,6.28);x.fill();break;
    case 'leaves':x.rotate(p.a);x.globalAlpha=.85;x.fillStyle=p.c;x.beginPath();x.moveTo(0,-p.r*1.2);x.quadraticCurveTo(p.r,0,0,p.r*1.2);x.quadraticCurveTo(-p.r,0,0,-p.r*1.2);x.fill();
      x.strokeStyle='rgba(255,255,255,.35)';x.lineWidth=1;x.beginPath();x.moveTo(0,-p.r);x.lineTo(0,p.r);x.stroke();break;
    case 'confetti':x.rotate(p.a);x.scale(1,Math.cos(p.w*3));x.fillStyle=p.c;x.globalAlpha=.9;x.fillRect(-p.r,-p.r*.45,p.r*2,p.r*.9);break;
    case 'snow':x.globalAlpha=.9;x.fillStyle='#fff';x.beginPath();x.arc(0,0,p.r,0,6.28);x.fill();if(p.r>3.6){x.strokeStyle='rgba(255,255,255,.8)';x.lineWidth=1;x.rotate(p.a);for(var q=0;q<3;q++){x.rotate(Math.PI/3);x.beginPath();x.moveTo(-p.r*2.2,0);x.lineTo(p.r*2.2,0);x.stroke()}}break;
    case 'melati':x.rotate(p.a);x.globalAlpha=.92;x.fillStyle='#fffdf5';for(var m=0;m<5;m++){x.rotate(Math.PI*2/5);x.beginPath();x.ellipse(0,-p.r*.55,p.r*.32,p.r*.6,0,0,6.28);x.fill()}x.fillStyle='#f3d36b';x.beginPath();x.arc(0,0,p.r*.2,0,6.28);x.fill();break;
    case 'blossom':x.rotate(p.a);x.globalAlpha=.9;x.fillStyle='#f8a5b8';for(var m2=0;m2<5;m2++){x.rotate(Math.PI*2/5);x.beginPath();x.ellipse(0,-p.r*.6,p.r*.42,p.r*.62,0,0,6.28);x.fill()}x.fillStyle='#f2c14e';x.beginPath();x.arc(0,0,p.r*.22,0,6.28);x.fill();break;
    case 'coin':var sq=Math.abs(Math.cos(p.w*2));x.globalAlpha=.92;x.fillStyle='#f2c14e';x.beginPath();x.ellipse(0,0,p.r,p.r*sq+.6,0,0,6.28);x.fill();x.fillStyle='#b8860b';x.fillRect(-p.r*.25,-p.r*.25*sq,p.r*.5,p.r*.5*sq);break;
    case 'ketupat':x.rotate(Math.sin(p.w)*.4);x.globalAlpha=.92;x.fillStyle='#7cb342';x.beginPath();x.moveTo(0,-p.r);x.lineTo(p.r,0);x.lineTo(0,p.r);x.lineTo(-p.r,0);x.closePath();x.fill();
      x.strokeStyle='#33691e';x.lineWidth=1.2;for(var kk=-1;kk<=1;kk++){x.beginPath();x.moveTo(-p.r/2+kk*p.r/4,-p.r/2-kk*p.r/4);x.lineTo(p.r/2+kk*p.r/4,p.r/2-kk*p.r/4);x.stroke();x.beginPath();x.moveTo(p.r/2-kk*p.r/4,-p.r/2-kk*p.r/4);x.lineTo(-p.r/2-kk*p.r/4,p.r/2-kk*p.r/4);x.stroke()}
      x.strokeStyle='#c5e1a5';x.beginPath();x.moveTo(0,-p.r);x.quadraticCurveTo(p.r*.4,-p.r*1.6,p.r*.2,-p.r*1.9);x.stroke();break;
    case 'emoji':x.rotate(p.o.spin?p.a:Math.sin(p.w)*.15);x.globalAlpha=.88;x.drawImage(p.img,-p.img.width/2,-p.img.height/2);break;
    case 'balloon':x.rotate(Math.sin(p.w)*.12);x.globalAlpha=.9;x.strokeStyle='rgba(255,255,255,.7)';x.lineWidth=1;x.beginPath();x.moveTo(0,p.r*1.15);x.quadraticCurveTo(6,p.r*1.8,0,p.r*2.6);x.stroke();
      x.fillStyle=p.c;x.beginPath();x.ellipse(0,0,p.r*.86,p.r*1.1,0,0,6.28);x.fill();x.beginPath();x.moveTo(-3,p.r*1.05);x.lineTo(3,p.r*1.05);x.lineTo(0,p.r*1.25);x.fill();
      x.globalAlpha=.4;x.fillStyle='#fff';x.beginPath();x.ellipse(-p.r*.32,-p.r*.4,p.r*.18,p.r*.32,-.4,0,6.28);x.fill();break;
    case 'bubble':x.globalAlpha=.55;x.strokeStyle='rgba(255,255,255,.85)';x.lineWidth=1.3;x.beginPath();x.arc(0,0,p.r,0,6.28);x.stroke();x.fillStyle='rgba(255,255,255,.12)';x.fill();
      x.fillStyle='rgba(255,255,255,.8)';x.beginPath();x.arc(-p.r*.35,-p.r*.35,p.r*.22,0,6.28);x.fill();break;
    case 'twinkle':x.globalAlpha=.35+.65*Math.abs(Math.sin(p.w));x.fillStyle=p.c;x.beginPath();x.arc(0,0,p.r,0,6.28);x.fill();break;
    case 'star':x.globalAlpha=.4+.6*Math.abs(Math.sin(p.w));x.fillStyle=p.c;x.rotate(p.a*.2);star5(x,p.r,p.r*.45);break;
    case 'sparkle':var s=Math.abs(Math.sin(p.w));x.globalAlpha=s;x.fillStyle=p.c;x.rotate(p.a*.3);x.scale(.4+s*.6,.4+s*.6);x.beginPath();
      for(var i=0;i<4;i++){x.rotate(Math.PI/2);x.moveTo(0,0);x.quadraticCurveTo(p.r*.15,-p.r*.15,0,-p.r);x.quadraticCurveTo(-p.r*.15,-p.r*.15,0,0)}x.fill();break;
    case 'firefly':var g=.4+.6*Math.abs(Math.sin(p.w*1.7));var gr=x.createRadialGradient(0,0,0,0,0,p.r*5);gr.addColorStop(0,p.o.c||'#ffe082');gr.addColorStop(1,'rgba(255,224,130,0)');x.globalAlpha=g;x.fillStyle=gr;x.beginPath();x.arc(0,0,p.r*5,0,6.28);x.fill();break;
    case 'crescent':x.globalAlpha=.85;x.rotate(-.5+Math.sin(p.w)*.2);x.fillStyle=p.c;x.beginPath();x.arc(0,0,p.r,0,6.28);x.arc(p.r*.42,-p.r*.18,p.r*.82,0,6.28,true);x.fill('evenodd');break;
    case 'lantern':x.rotate(Math.sin(p.w)*.08);var glow=x.createRadialGradient(0,0,0,0,0,p.r*2.4);glow.addColorStop(0,'rgba(255,200,80,.35)');glow.addColorStop(1,'rgba(255,200,80,0)');x.fillStyle=glow;x.beginPath();x.arc(0,0,p.r*2.4,0,6.28);x.fill();
      x.globalAlpha=.95;if(p.red){x.fillStyle=p.c;x.beginPath();x.ellipse(0,0,p.r,p.r*.8,0,0,6.28);x.fill();x.fillStyle='#f2c14e';x.fillRect(-p.r*.45,-p.r*.95,p.r*.9,p.r*.2);x.fillRect(-p.r*.45,p.r*.75,p.r*.9,p.r*.2);
        x.strokeStyle='#f2c14e';x.lineWidth=1.2;x.beginPath();x.moveTo(0,p.r*.95);x.lineTo(0,p.r*1.6);x.stroke();x.strokeStyle='rgba(0,0,0,.2)';x.beginPath();x.ellipse(0,0,p.r*.45,p.r*.8,0,0,6.28);x.stroke()}
      else{x.fillStyle='#5d4037';x.fillRect(-p.r*.5,-p.r*1.05,p.r,p.r*.22);x.fillRect(-p.r*.55,p.r*.75,p.r*1.1,p.r*.22);x.fillStyle=p.c;x.beginPath();x.moveTo(-p.r*.5,-p.r*.85);x.lineTo(p.r*.5,-p.r*.85);x.lineTo(p.r*.62,p.r*.75);x.lineTo(-p.r*.62,p.r*.75);x.closePath();x.fill();
        x.fillStyle='rgba(255,255,255,.55)';x.beginPath();x.ellipse(0,0,p.r*.18,p.r*.35,0,0,6.28);x.fill();x.strokeStyle='#5d4037';x.lineWidth=1.2;x.beginPath();x.arc(0,-p.r*1.15,p.r*.25,Math.PI,0);x.stroke()}break;
    case 'fish':x.scale(-p.dir,1);x.rotate(Math.sin(p.w*2)*.08);x.globalAlpha=.9;x.drawImage(p.img,-p.img.width/2,-p.img.height/2);break;
    case 'koi':x.scale(p.dir,1);x.rotate(Math.sin(p.w)*.15);x.globalAlpha=.85;var tl=Math.sin(p.w*4)*.5;x.fillStyle=p.c;x.beginPath();x.ellipse(0,0,p.r,p.r*.42,0,0,6.28);x.fill();
      x.beginPath();x.moveTo(-p.r*.9,0);x.lineTo(-p.r*1.6,-p.r*.45+tl*p.r*.3);x.lineTo(-p.r*1.6,p.r*.45+tl*p.r*.3);x.closePath();x.fill();x.fillStyle=p.c==='#ffffff'?'#ff7043':'#fff';x.beginPath();x.ellipse(p.r*.15,-p.r*.08,p.r*.32,p.r*.2,0,0,6.28);x.fill();
      x.fillStyle='#222';x.beginPath();x.arc(p.r*.7,-p.r*.12,1.6,0,6.28);x.fill();break;
    case 'butterfly':var f=Math.abs(Math.sin(p.w*5));x.rotate(Math.sin(p.w)*.3);x.globalAlpha=.9;x.fillStyle=p.c;x.save();x.scale(f*.85+.15,1);x.beginPath();x.ellipse(-p.r*.55,-p.r*.3,p.r*.6,p.r*.5,0,0,6.28);x.ellipse(p.r*.55,-p.r*.3,p.r*.6,p.r*.5,0,0,6.28);x.fill();
      x.beginPath();x.ellipse(-p.r*.4,p.r*.35,p.r*.38,p.r*.32,0,0,6.28);x.ellipse(p.r*.4,p.r*.35,p.r*.38,p.r*.32,0,0,6.28);x.fill();x.restore();x.fillStyle='#333';x.fillRect(-.8,-p.r*.6,1.6,p.r*1.2);break;
    case 'smoke':x.globalAlpha=Math.max(0,.45-p.life/900);x.fillStyle='#fff';x.beginPath();x.arc(0,0,p.r,0,6.28);x.arc(p.r*.7,-p.r*.3,p.r*.7,0,6.28);x.arc(-p.r*.6,-p.r*.2,p.r*.6,0,6.28);x.fill();break;
    case 'speed':var lg=x.createLinearGradient(0,0,p.len,0);lg.addColorStop(0,p.c);lg.addColorStop(1,'rgba(255,255,255,0)');x.globalAlpha=.55;x.strokeStyle=lg;x.lineWidth=2;x.beginPath();x.moveTo(0,0);x.lineTo(p.len,0);x.stroke();break;
    case 'pixel':x.globalAlpha=.85;x.fillStyle=p.c;x.fillRect(-p.r/2,-p.r/2,p.r,p.r);x.fillStyle='rgba(255,255,255,.4)';x.fillRect(-p.r/2,-p.r/2,p.r/3,p.r/3);break;
    case 'heart':x.globalAlpha=.75;x.fillStyle=p.c;x.rotate(Math.sin(p.w)*.2);x.beginPath();x.moveTo(0,p.r*.9);x.bezierCurveTo(-p.r*1.4,-p.r*.1,-p.r*.6,-p.r*1.2,0,-p.r*.45);x.bezierCurveTo(p.r*.6,-p.r*1.2,p.r*1.4,-p.r*.1,0,p.r*.9);x.fill();break;
    case 'cloud':x.globalAlpha=.75;x.fillStyle='#fff';x.beginPath();x.arc(0,0,p.r,0,6.28);x.arc(p.r*.9,p.r*.15,p.r*.75,0,6.28);x.arc(-p.r*.9,p.r*.2,p.r*.65,0,6.28);x.arc(p.r*.3,-p.r*.5,p.r*.7,0,6.28);x.fill();break;
    case 'pop':if(p.life>0){var k=p.life/90,sc=k<.25?k/.25*1.15:k<.4?1.15-(k-.25)*1:k>.8?Math.max(0,1-(k-.8)/.2):1;x.globalAlpha=Math.min(1,sc);x.scale(sc,sc);x.rotate(Math.sin(p.w)*.2);x.drawImage(p.img,-p.img.width/2,-p.img.height/2)}break;
    case 'beam':if(p.wait<=0){var bg=x.createLinearGradient(-p.len,0,0,0);bg.addColorStop(0,'rgba(255,255,255,0)');bg.addColorStop(1,p.c);x.globalAlpha=.6;x.strokeStyle=bg;x.lineWidth=4;x.lineCap='round';x.beginPath();x.moveTo(-p.len,0);x.lineTo(0,0);x.stroke()}break;
    case 'shoot':if(p.wait<=0){var sg=x.createLinearGradient(0,0,70,-35);sg.addColorStop(0,'#fff');sg.addColorStop(1,'rgba(255,255,255,0)');x.strokeStyle=sg;x.lineWidth=2;x.globalAlpha=Math.max(0,1-p.life/50);x.beginPath();x.moveTo(0,0);x.lineTo(70,-35);x.stroke()}break;
    case 'ray':x.restore();x.save();var rg=x.createLinearGradient(0,0,0,H);rg.addColorStop(0,'rgba(255,255,255,.14)');rg.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=rg;var b2=band();
      for(var rr=0;rr<4;rr++){var ox=b2[0]+b2[1]*(.15+rr*.24)+Math.sin(p.w*.6+rr)*25;x.globalAlpha=.6+.4*Math.sin(p.w+rr);x.beginPath();x.moveTo(ox-14,0);x.lineTo(ox+14,0);x.lineTo(ox+70,H);x.lineTo(ox-30,H);x.closePath();x.fill()}break;
    case 'spark':p.sp.forEach(function(s){x.globalAlpha=Math.max(0,1-s.l/45);x.fillStyle=s.c;x.fillRect(s.x-p.x-1.2,s.y-p.y-1.2,2.4,2.4)});break;
  }
  x.restore()}
function update(p,L,i,arr){var W=MV.W,H=MV.H;p.w+=.02;p.life++;
  switch(p.t){
    case 'petal':case 'leaves':case 'confetti':case 'snow':case 'melati':case 'blossom':case 'ketupat':case 'coin':case 'crescent':case 'pixel':
      p.x+=(p.vx||0)+(p.t==='pixel'?0:Math.sin(p.w)*.5);p.y+=p.vy;p.a+=p.va||0;if(p.y>H+30)arr[i]=spawn(L,false);break;
    case 'emoji':p.x+=p.vx+(p.o.mode==='fall'?Math.sin(p.w)*.4:Math.sin(p.w)*.3);p.y+=p.vy;p.a+=p.va;if(p.y>H+40||p.y<-50)arr[i]=spawn(L,false);break;
    case 'balloon':case 'lantern':case 'heart':p.x+=Math.sin(p.w)*.35;p.y+=p.vy;if(p.y<-70)arr[i]=spawn(L,false);break;
    case 'bubble':p.x+=Math.sin(p.w*2)*.4;p.y+=p.vy;if(p.y<-20)arr[i]=spawn(L,false);break;
    case 'twinkle':p.w+=p.sp;break;
    case 'star':p.w+=p.sp;p.y+=p.vy;p.a+=.01;if(p.y>H+10){p.y=-10;p.x=rnd(0,W)}break;
    case 'sparkle':p.w+=p.sp;p.y+=p.vy;if(p.y<-10||Math.random()<.002)arr[i]=spawn(L,false);break;
    case 'firefly':p.vx+=rnd(-.05,.05);p.vy+=rnd(-.05,.05);p.vx=Math.max(-.5,Math.min(.5,p.vx));p.vy=Math.max(-.5,Math.min(.5,p.vy));p.x+=p.vx;p.y+=p.vy;if(p.x<-20||p.x>W+20||p.y<-20||p.y>H+20)arr[i]=spawn(L,false);break;
    case 'fish':case 'koi':p.x+=p.vx;p.y+=Math.sin(p.w*1.5)*.4;if((p.vx>0&&p.x>W+70)||(p.vx<0&&p.x<-70))arr[i]=spawn(L,false);break;
    case 'butterfly':p.vx+=rnd(-.06,.06);p.vy+=rnd(-.06,.06);p.vx=Math.max(-.9,Math.min(.9,p.vx));p.vy=Math.max(-.6,Math.min(.4,p.vy));p.x+=p.vx;p.y+=p.vy;p.w+=.03;if(p.x<-30||p.x>W+30||p.y<-30||p.y>H+30)arr[i]=spawn(L,false);break;
    case 'smoke':p.x+=p.vx;p.y+=p.vy;p.r+=.08;if(p.y<-40||p.life>420)arr[i]=spawn(L,false);break;
    case 'speed':p.x+=p.vx;if(p.x<-p.len){p.x=W+rnd(0,80);p.y=rnd(0,H)}break;
    case 'cloud':p.x+=p.vx;if(p.x>W+80){p.x=-80;p.y=rnd(H*.05,H*.6)}break;
    case 'pop':if(p.life>90)arr[i]=spawn(L,false);break;
    case 'beam':if(p.wait>0){p.wait--;break}p.x+=p.vx;if(p.x>W+p.len)arr[i]=spawn(L,false);break;
    case 'shoot':if(p.wait>0){p.wait--;p.life=0;break}p.x-=7;p.y+=3.5;if(p.life>50)arr[i]=spawn(L,false);break;
    case 'spark':if(p.wait>0){p.wait--;break}if(!p.sp.length){var cx=rnd(W*.2,W*.8),cy=rnd(H*.1,H*.5);p.x=cx;p.y=cy;for(var k=0;k<26;k++){var an=rnd(0,6.28),sp=rnd(1,3.6);p.sp.push({x:cx,y:cy,vx:Math.cos(an)*sp,vy:Math.sin(an)*sp,l:0,c:pick(['#ffd54f','#ff5252','#fff'])})}}
      p.sp.forEach(function(s){s.x+=s.vx;s.y+=s.vy;s.vy+=.05;s.l++});if(p.sp[0].l>45)arr[i]=spawn(L,false);break;
  }}
function setLayers(key){MV.key=key;MV.ps=[];motionFor(key).forEach(function(L){for(var n=0;n<L[1];n++){var p=spawn(L,true);p.L=L;MV.ps.push(p)}})}
function resize(){if(!MV.cv)return;MV.dpr=Math.min(2,window.devicePixelRatio||1);MV.W=innerWidth;MV.H=innerHeight;MV.cv.width=MV.W*MV.dpr;MV.cv.height=MV.H*MV.dpr;MV.cx.setTransform(MV.dpr,0,0,MV.dpr,0,0)}
function frame(){MV.raf=requestAnimationFrame(frame);if(document.hidden)return;MV.cx.clearRect(0,0,MV.W,MV.H);
  for(var i=0;i<MV.ps.length;i++){update(MV.ps[i],MV.ps[i].L,i,MV.ps);draw(MV.ps[i])}}
function motion(cv,key){if(RM||!cv)return;
  if(!MV.cv){MV.cv=cv;MV.cx=cv.getContext('2d');resize();addEventListener('resize',resize);MV.raf=requestAnimationFrame(frame)}
  if(key!==MV.key)setLayers(key)}
// spawn() dipanggil ulang saat partikel habis; pastikan layer ikut terbawa
var _spawn=spawn;spawn=function(L,init){var p=_spawn(L,init);p.L=L;return p};

function offline(key,sec){var keep=A,keepS=S;var c=new OfflineAudioContext(2,44100*sec,44100);setup(c);var p=preset(key);
  var bus=G(.4),rbus=G(.4);bus.connect(A._out);rbus.connect(A._rev);S={bus:bus,rbus:rbus,rv2:rbus,amb:[],p:p};
  if(p.delay){var dl=A.createDelay(1),fb=G(.38),dg=G(.5);dl.delayTime.value=.3;var db=G(1);db.connect(dl);dl.connect(fb);fb.connect(dl);dl.connect(dg);dg.connect(bus);S.dbus=db}
  ambience(p.amb);var song=buildEvents(p);for(var L=0;L*song.len<sec;L++)song.ev.forEach(function(e){var at=.1+L*song.len+e[0];if(at<sec)e[1](at)});
  (p.fx||[]).forEach(function(f,i){for(var t=3+i*2;t<sec;t+=f[1])FX[f[0]](t)});if(S.cricket)for(var t2=1;t2<sec;t2+=1.6)crickets(t2);
  return c.startRendering().then(function(buf){A=keep;S=keepS;var d=buf.getChannelData(0),pk=0,secs=[];for(var i=0;i<sec;i++){var r=0,m=0;for(var j=i*44100;j<(i+1)*44100;j++){var v=d[j];r+=v*v;if(Math.abs(v)>m)m=Math.abs(v)}secs.push(+Math.sqrt(r/44100).toFixed(3));pk=Math.max(pk,m)}
    return {peak:+pk.toFixed(3),rms:secs,len:+song.len.toFixed(1),wav:buf}})}
// tombol "halaman pemilik" hanya muncul di perangkat yang menyimpan kunci pemilik
window.VXOWN=function(id){var k=null;try{k=localStorage.getItem('vxown:'+id)}catch(e){}if(!k||document.getElementById('vxown'))return;
  var a=document.createElement('a');a.id='vxown';a.href='/undangan-digital/kelola?id='+encodeURIComponent(id)+'&key='+encodeURIComponent(k);
  a.innerHTML='👑 <span>Kamu pemilik undangan ini</span> <b>Kelola</b>';a.setAttribute('style','position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:60;display:flex;gap:6px;align-items:center;background:rgba(15,23,42,.88);color:#fff;font:600 12.5px/1 Inter,system-ui,sans-serif;padding:9px 13px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.25);text-decoration:none;white-space:nowrap;backdrop-filter:blur(6px)');
  a.querySelector('b').setAttribute('style','background:#1668e8;border-radius:999px;padding:5px 9px');document.body.appendChild(a)};
window.VXFX={type:type,fontOf:function(key){var fk=TF[key],f=FONTS[fk];if(!f)return null;loadFont(fk);return {family:"'"+f[0]+"'",scale:f[2],style:f[3]}},_offline:offline,_keys:function(){return Object.keys(P)},motion:motion,play:play,stop:function(){stop(false)},playing:function(){return !!S},key:function(){return S&&S.key},has:function(k){return !!P[k]}};
})();
