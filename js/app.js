(function(){
const $=s=>document.querySelector(s);
const fmt=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(2)+' MB';
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const libraries={
  pdfLib:{src:'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js',ready:()=>!!window.PDFLib},
  pdfjsLib:{src:'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',ready:()=>!!window.pdfjsLib,init:()=>{window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'}},
  jszip:{src:'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',ready:()=>!!window.JSZip},
  qrcode:{src:'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js',ready:()=>!!window.qrcode},
  mammoth:{src:'https://cdn.jsdelivr.net/npm/mammoth@1.6.0/mammoth.browser.min.js',ready:()=>!!window.mammoth},
  marked:{src:'https://cdnjs.cloudflare.com/ajax/libs/marked/4.3.0/marked.min.js',ready:()=>!!window.marked},
  turndown:{src:'https://cdnjs.cloudflare.com/ajax/libs/turndown/7.1.2/turndown.min.js',ready:()=>!!window.TurndownService},
  xlsx:{src:'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',ready:()=>!!window.XLSX},
  jsyaml:{src:'https://cdnjs.cloudflare.com/ajax/libs/js-yaml/4.1.0/js-yaml.min.js',ready:()=>!!window.jsyaml},
  lamejs:{src:'https://cdn.jsdelivr.net/npm/lamejs@1.2.0/lame.min.js',ready:()=>!!window.lamejs},
  selfieSeg:{src:'https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/selfie_segmentation.js',ready:()=>!!window.SelfieSegmentation}
};
const libraryLoads=new Map();
function loadLibrary(name){
  const lib=libraries[name];
  if(!lib)return Promise.reject(new Error('Unknown tool library: '+name));
  try{if(lib.ready()){lib.init&&lib.init();return Promise.resolve()}}
  catch(error){return Promise.reject(error)}
  if(libraryLoads.has(name))return libraryLoads.get(name);
  const promise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=lib.src;
    script.async=true;
    script.onload=()=>{
      try{
        if(!lib.ready())throw new Error('The required library did not initialize.');
        lib.init&&lib.init();
        resolve();
      }catch(error){script.remove();reject(error)}
    };
    script.onerror=()=>{script.remove();reject(new Error('Could not load the required library. Check your connection and try again.'))};
    document.head.appendChild(script);
  });
  libraryLoads.set(name,promise);
  promise.catch(()=>libraryLoads.delete(name));
  return promise;
}
const routeLibraries={
  merge:['pdfLib'],split:['pdfLib','jszip'],compress:['pdfLib','pdfjsLib'],
  'img-tojpg':['jszip'],'img-fromjpg':['jszip'],qr:['qrcode'],
  'doc-pdf2img':['pdfjsLib','jszip'],'doc-img2pdf':['pdfLib'],'doc-organize':['pdfjsLib','pdfLib'],
  'doc-pagenum':['pdfLib'],'doc-pdfwm':['pdfLib'],'doc-pdf2txt':['pdfjsLib'],
  'doc-word':['mammoth','turndown'],'doc-md':['marked','turndown'],'doc-txt2pdf':['pdfLib'],
  'doc-sheet':['xlsx'],'doc-json':['jsyaml'],
  'av-convert':['lamejs'],'av-extract':['lamejs'],'av-trim':['lamejs'],
  'av-merge':['lamejs'],'av-fx':['lamejs'],'av-rec':['lamejs']
};

// routing
function route(){
  const h=(location.hash||'#home').slice(1);
  const e0=document.getElementById(h),id=e0&&e0.classList.contains('tool')?h:'home';
  document.querySelectorAll('main,.tool').forEach(e=>e.hidden=e.id!==id);const cur=document.getElementById(id);cur.classList.remove('enter');requestAnimationFrame(()=>{if(!cur.hidden)cur.classList.add('enter')});window.__sheet&&window.__sheet(false);
  const deps=routeLibraries[id];
  if(deps){
    const panel=cur.querySelector('.panel')||cur,message=cur.querySelector('.st');
    panel.inert=true;panel.setAttribute('aria-busy','true');
    if(message){message.className='st';message.textContent='Preparing tool…'}
    Promise.all(deps.map(loadLibrary)).then(()=>{
      panel.inert=false;panel.removeAttribute('aria-busy');
      if(message&&message.textContent==='Preparing tool…')message.textContent='';
      cur.dispatchEvent(new Event('toolready'));
    }).catch(error=>{
      panel.inert=false;panel.removeAttribute('aria-busy');
      if(message){message.textContent=error.message;message.className='st er'}
    });
  }
  const par={merge:'pdf',split:'pdf',compress:'pdf',qr:'utilities',units:'utilities',text:'utilities',password:'utilities'},act=par[h]||(e0&&e0.dataset.cat)||h;
  document.querySelectorAll('.tabs a').forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+act));
  document.querySelectorAll('.card.soon').forEach(c=>c.classList.toggle('hl',h==='images'&&/Image tools/.test(c.textContent)));
  const t={pdf:'page-pdf-heading',images:'page-images-heading',av:'page-av-heading',utilities:'page-utilities-heading'}[h];
  const el=t&&document.getElementById(t);
  if(el)el.scrollIntoView({behavior:'smooth',block:'start'});else window.scrollTo(0,0);
  window.__ind&&window.__ind();
}
addEventListener('hashchange',route);

// helpers
function status(p,msg,cls){const e=$('#'+p+'st');e.textContent=msg;e.className='st '+(cls||'')}
function prog(p,v){const b=$('#'+p+'bar');b.style.display=v==null?'none':'block';if(v!=null)b.firstElementChild.style.width=Math.round(v*100)+'%'}
async function save(name,data,p){
  try{
    const b=data instanceof Blob?data:new Blob([data]),u=URL.createObjectURL(b),a=document.createElement('a');
    a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);
    status(p,'Done! '+name+' ('+fmt(b.size)+') saved.','ok');
  }catch(e){status(p,'Could not save the file: '+(e&&e.message||e),'er')}
}
async function pdfBytes(f){return new Uint8Array(await f.arrayBuffer())}
async function pageCount(f){const d=await PDFLib.PDFDocument.load(await pdfBytes(f),{ignoreEncryption:true});return d.getPageCount()}
const tick=()=>new Promise(r=>setTimeout(r,0));
const previewURLs=new WeakMap();
function setPreviewSource(el,blob){
  const previous=previewURLs.get(el);
  if(previous)URL.revokeObjectURL(previous);
  const url=URL.createObjectURL(blob);
  previewURLs.set(el,url);
  el.src=url;
  return url;
}

// dropzones
const state={merge:[],split:null,compress:null};
document.querySelectorAll('.drop').forEach(z=>{
  const t=z.dataset.t,inp=document.querySelector('input[data-t='+t+']');
  z.onclick=()=>inp.click();
  inp.onchange=()=>{add(t,[...inp.files]);inp.value=''};
  z.ondragover=e=>{e.preventDefault();z.classList.add('over')};
  z.ondragleave=()=>z.classList.remove('over');
  z.ondrop=e=>{e.preventDefault();z.classList.remove('over');add(t,[...e.dataTransfer.files])};
});
async function add(t,files){
  files=files.filter(f=>/pdf$/i.test(f.type)||/\.pdf$/i.test(f.name));
  if(!files.length)return;
  const p=t[0];status(p,'');
  try{
    for(const f of files){f.pages=await pageCount(f)}
  }catch(e){status(p,'One of the files could not be read as a PDF.','er');return}
  if(t==='merge'){state.merge.push(...files);renderMerge()}
  else{state[t]=files[0];renderSingle(t)}
}

// MERGE
function renderMerge(){
  const L=$('#mlist'),a=state.merge;
  L.innerHTML=a.map((f,i)=>`<div class="row"><span>📄</span><span class="n">${esc(f.name)}</span><small>${f.pages} pg · ${fmt(f.size)}</small>
  <button data-a="up" data-i="${i}" ${i?'':'disabled'}>↑</button><button data-a="dn" data-i="${i}" ${i<a.length-1?'':'disabled'}>↓</button><button data-a="rm" data-i="${i}">✕</button></div>`).join('');
  $('#mgo').disabled=a.length<2;
  if(a.length===1)status('m','Add at least one more PDF to merge.');
}
$('#mlist').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const i=+b.dataset.i,a=state.merge;
  if(b.dataset.a==='rm')a.splice(i,1);
  else{const j=b.dataset.a==='up'?i-1:i+1;[a[i],a[j]]=[a[j],a[i]]}
  renderMerge();
};
$('#mgo').onclick=async()=>{
  const btn=$('#mgo');btn.disabled=true;status('m','Merging…');prog('m',0);
  try{
    const out=await PDFLib.PDFDocument.create(),a=state.merge;
    for(let i=0;i<a.length;i++){
      const src=await PDFLib.PDFDocument.load(await pdfBytes(a[i]),{ignoreEncryption:true});
      (await out.copyPages(src,src.getPageIndices())).forEach(p=>out.addPage(p));
      prog('m',(i+1)/a.length);await tick();
    }
    const bytes=await out.save();
    await save('merged.pdf',new Blob([bytes],{type:'application/pdf'}),'m');
  }catch(e){status('m','Merge failed: '+e.message,'er')}
  prog('m');btn.disabled=state.merge.length<2;
};

// single-file tools
function renderSingle(t){
  const p=t[0],f=state[t];
  $('#'+p+'list').innerHTML=`<div class="row"><span>📄</span><span class="n">${esc(f.name)}</span><small>${f.pages} pg · ${fmt(f.size)}</small><button data-rm="1">✕</button></div>`;
  $('#'+p+'list').querySelector('button').onclick=()=>{state[t]=null;$('#'+p+'list').innerHTML='';$('#'+p+'go').disabled=true;status(p,'');if(t==='compress')cSchedule()};
  if(t==='compress')cSchedule();else $('#'+p+'go').disabled=false;
}

// SPLIT
$('#smode').onchange=()=>{$('#sranges').hidden=$('#smode').value==='each';$('#shint').hidden=$('#smode').value==='each'};
function parseRanges(s,n){
  const out=[];
  for(const part of s.split(',').map(x=>x.trim()).filter(Boolean)){
    const m=part.match(/^(\d*)\s*(-)?\s*(\d*)$/);
    if(!m||(!m[1]&&!m[3]))throw new Error('Cannot understand “'+part+'”.');
    let a=m[1]?+m[1]:1,b=m[2]?(m[3]?+m[3]:n):a;
    if(!m[2])b=a;
    if(a<1||b>n||a>b)throw new Error('Range “'+part+'” is outside 1–'+n+'.');
    out.push([a,b]);
  }
  if(!out.length)throw new Error('Enter at least one page or range.');
  return out;
}
$('#sgo').onclick=async()=>{
  const btn=$('#sgo'),f=state.split;btn.disabled=true;status('s','Splitting…');prog('s',0);
  try{
    const mode=$('#smode').value,n=f.pages;
    const ranges=mode==='each'?Array.from({length:n},(_,i)=>[i+1,i+1]):parseRanges($('#sranges').value,n);
    const src=await PDFLib.PDFDocument.load(await pdfBytes(f),{ignoreEncryption:true});
    const base=f.name.replace(/\.pdf$/i,''),idx=r=>Array.from({length:r[1]-r[0]+1},(_,i)=>r[0]-1+i);
    if(mode==='one'){
      const out=await PDFLib.PDFDocument.create();
      (await out.copyPages(src,ranges.flatMap(idx))).forEach(p=>out.addPage(p));
      await save(base+'_extract.pdf',new Blob([await out.save()],{type:'application/pdf'}),'s');
    }else{
      const zip=new JSZip();
      for(let i=0;i<ranges.length;i++){
        const out=await PDFLib.PDFDocument.create(),r=ranges[i];
        (await out.copyPages(src,idx(r))).forEach(p=>out.addPage(p));
        zip.file(base+(r[0]===r[1]?'_page'+r[0]:'_pages'+r[0]+'-'+r[1])+'.pdf',await out.save());
        prog('s',(i+1)/ranges.length);await tick();
      }
      await save(base+'_split.zip',await zip.generateAsync({type:'blob'}),'s');
    }
  }catch(e){status('s',e.message,'er')}
  prog('s');btn.disabled=false;
};

// COMPRESS
const cNames=['Minimum','Very low','Low','Low–medium','Medium-low','Medium','Medium-high','High','Very high','Near maximum','Maximum'];
function cParams(v){if(!v)return null;const k=(v-1)/9;return{s:2-1.2*k,q:.9-.7*k}}
let cTok=0,cTimer,cOut=null;
function cLabel(){
  const v=+$('#clevel').value,p=cParams(v);
  $('#clab').textContent=cNames[v];
  $('#cdesc').textContent=p?'Pages are rebuilt as images (about '+Math.round(p.s*72)+' dpi, JPEG quality '+Math.round(p.q*100)+'%). Text will no longer be selectable.':'Lossless: text stays selectable. Only metadata and file structure are optimised, so savings are small.';
}
async function cCompute(f,v,tok){
  const buf=await pdfBytes(f),p=cParams(v);
  if(!p){
    const d=await PDFLib.PDFDocument.load(buf,{ignoreEncryption:true,updateMetadata:false});
    ['Title','Author','Subject','Producer','Creator'].forEach(k=>d['set'+k](''));d.setKeywords([]);
    return d.save({useObjectStreams:true});
  }
  const doc=await pdfjsLib.getDocument({data:buf.slice()}).promise,res=await PDFLib.PDFDocument.create();
  try{
    for(let i=1;i<=doc.numPages;i++){
      if(tok!==cTok)return null;
      const pg=await doc.getPage(i),v1=pg.getViewport({scale:1}),vp=pg.getViewport({scale:p.s});
      const c=document.createElement('canvas');c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);
      await pg.render({canvasContext:c.getContext('2d'),viewport:vp,background:'#ffffff'}).promise;
      const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',p.q));
      const img=await res.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      res.addPage([v1.width,v1.height]).drawImage(img,{x:0,y:0,width:v1.width,height:v1.height});
      c.width=c.height=0;pg.cleanup();
      if(tok===cTok)prog('c',i/doc.numPages);await tick();
    }
  }finally{doc.destroy()}
  return tok===cTok?res.save():null;
}
function cSchedule(){
  cTok++;const tok=cTok,f=state.compress;clearTimeout(cTimer);cOut=null;$('#cgo').disabled=true;prog('c');cLabel();
  $('#cstats').hidden=$('#cvis').hidden=!f;status('c','');
  if(!f)return;
  $('#cb').textContent=fmt(f.size);$('#ca').textContent='…';$('#cs').textContent='…';$('#cvis i').style.width='100%';
  cTimer=setTimeout(async()=>{
    status('c','Calculating preview…');prog('c',0);
    try{
      const out=await cCompute(f,+$('#clevel').value,tok);
      if(tok!==cTok||!out)return;
      prog('c');cOut=out;
      const pct=Math.round((1-out.byteLength/f.size)*100);
      $('#ca').textContent=fmt(out.byteLength);
      $('#cs').textContent=pct>0?pct+'%':'0%';
      $('#cvis i').style.width=Math.min(100,out.byteLength/f.size*100)+'%';
      if(out.byteLength>=f.size)status('c','No savings at this level: the result is not smaller than the original. Move the slider towards Maximum.','er');
      else{status('c','Preview ready. Move the slider to adjust, then download.','ok');$('#cgo').disabled=false}
    }catch(e){if(tok===cTok){prog('c');status('c','Compression failed: '+e.message,'er')}}
  },450);
}
$('#clevel').oninput=cSchedule;
cLabel();
$('#cgo').onclick=async()=>{
  if(!cOut)return;const f=state.compress,btn=$('#cgo');btn.disabled=true;
  await save(f.name.replace(/\.pdf$/i,'')+'_compressed.pdf',new Blob([cOut],{type:'application/pdf'}),'c');
  btn.disabled=!cOut;
};

// UTILITIES
async function copy(t,p){
  try{await navigator.clipboard.writeText(t)}
  catch(e){try{const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();const ok=document.execCommand('copy');a.remove();if(!ok)throw 0}catch(_){status(p,'Copy failed. Select the text and copy it manually.','er');return}}
  status(p,'Copied to clipboard.','ok');
}

// QR code
function qrDraw(){
  const t=$('#qtxt').value,cv=$('#qcv'),b=$('#qgo');
  if(!t){cv.hidden=true;b.disabled=true;status('q','');return}
  try{
    const q=qrcode(0,$('#qec').value);q.addData(t);q.make();
    const n=q.getModuleCount(),m=4,size=+$('#qsz').value,cell=Math.max(1,Math.floor(size/(n+2*m))),px=cell*(n+2*m);
    cv.width=cv.height=px;const x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,px,px);x.fillStyle='#000';
    for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))x.fillRect((c+m)*cell,(r+m)*cell,cell,cell);
    cv.hidden=false;b.disabled=false;status('q','');
  }catch(e){cv.hidden=true;b.disabled=true;status('q','This text is too long for a QR code at this error-correction level. Shorten it or choose a lower level.','er')}
}
['#qtxt','#qec','#qsz'].forEach(s=>$(s).addEventListener('input',qrDraw));
$('#qgo').onclick=()=>$('#qcv').toBlob(b=>save('qrcode.png',b,'q'),'image/png');

// Unit converter
const U={
  length:{m:1,km:1000,cm:.01,mm:.001,mi:1609.344,yd:.9144,ft:.3048,in:.0254},
  weight:{kg:1,g:.001,mg:1e-6,t:1000,lb:.45359237,oz:.028349523125},
  volume:{L:1,mL:.001,'gal (US)':3.785411784,'qt (US)':.946352946,'cup (US)':.2365882365,'fl oz (US)':.0295735295625},
  speed:{'m/s':1,'km/h':1/3.6,mph:.44704,knot:.514444},
  area:{'m²':1,'km²':1e6,ha:1e4,acre:4046.8564224,'ft²':.09290304},
  data:{B:1,KB:1024,MB:1048576,GB:1073741824,TB:1099511627776},
  temperature:{'°C':1,'°F':1,K:1}
};
function uconv(cat,v,a,b){
  if(cat==='temperature'){
    const c=a==='°C'?v:a==='°F'?(v-32)*5/9:v-273.15;
    return b==='°C'?c:b==='°F'?c*9/5+32:c+273.15;
  }
  return v*U[cat][a]/U[cat][b];
}
function uFill(){
  const keys=Object.keys(U[$('#ucat').value]),o=keys.map(k=>'<option>'+k+'</option>').join('');
  $('#ufrom').innerHTML=o;$('#uto').innerHTML=o;$('#uto').selectedIndex=1;uCalc();
}
function uCalc(){
  const raw=$('#uval').value.trim().replace(',','.'),v=parseFloat(raw),a=$('#ufrom').value,b=$('#uto').value;
  if(raw===''||isNaN(v)||!isFinite(raw)){$('#ures').textContent='–';$('#ulab').textContent='Enter a number';return}
  const r=uconv($('#ucat').value,v,a,b);
  $('#ulab').textContent=v.toLocaleString(undefined,{maximumFractionDigits:10})+' '+a+' equals';
  $('#ures').textContent=Number(r.toPrecision(10)).toLocaleString(undefined,{maximumFractionDigits:10})+' '+b;
}
$('#ucat').innerHTML=Object.keys(U).map(k=>'<option value="'+k+'">'+k[0].toUpperCase()+k.slice(1)+'</option>').join('');
$('#ucat').onchange=uFill;
['#uval','#ufrom','#uto'].forEach(s=>$(s).addEventListener('input',uCalc));
$('#uswap').onclick=()=>{const a=$('#ufrom').value;$('#ufrom').value=$('#uto').value;$('#uto').value=a;uCalc()};
uFill();

// Text tools
const T=$('#ttxt');
function tStats(){
  const t=T.value,w=t.trim()?t.trim().split(/\s+/).length:0;
  let s=(t.match(/[^.!?]+[.!?]+(\s|$)/g)||[]).length;if(!s&&t.trim())s=1;
  const items=[['Words',w],['Characters',t.length],['No spaces',t.replace(/\s/g,'').length],['Sentences',s],['Paragraphs',t.split(/\n\s*\n/).filter(x=>x.trim()).length],['Reading time',w?Math.max(1,Math.ceil(w/230))+' min':'0 min']];
  $('#tstats').innerHTML=items.map(i=>'<div><small>'+i[0]+'</small><b>'+i[1]+'</b></div>').join('');
}
const TF={
  upper:t=>t.toUpperCase(),lower:t=>t.toLowerCase(),
  title:t=>t.toLowerCase().replace(/(^|[\s\-("“])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase()),
  sentence:t=>t.toLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)(\p{L})/gu,(m,a,b)=>a+b.toUpperCase()),
  clean:t=>t.split('\n').map(l=>l.replace(/[ \t]+/g,' ').trim()).join('\n').replace(/\n{3,}/g,'\n\n').trim(),
  sort:t=>t.split('\n').sort((a,b)=>a.localeCompare(b)).join('\n'),
  unique:t=>[...new Set(t.split('\n'))].join('\n')
};
T.addEventListener('input',tStats);tStats();
$('#tbtns').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;const f=b.dataset.f;
  if(f==='copy'){if(T.value)copy(T.value,'t');return}
  if(f==='clear'){T.value='';status('t','')}else{T.value=TF[f](T.value);status('t','')}
  tStats();
};

// Password generator
function rnd(n){const a=new Uint32Array(1),lim=Math.floor(4294967296/n)*n;do{crypto.getRandomValues(a)}while(a[0]>=lim);return a[0]%n}
function pwGen(){
  const sets=[['pl','abcdefghijklmnopqrstuvwxyz'],['pu','ABCDEFGHIJKLMNOPQRSTUVWXYZ'],['pd','0123456789'],['ps','!@#$%^&*()-_=+[]{};:,.?']].filter(x=>$('#'+x[0]).checked).map(x=>x[1]);
  if(!sets.length){$('#pout').value='';$('#pstr').textContent='';status('w','Select at least one character type.','er');return}
  status('w','');
  const len=+$('#plen').value,all=sets.join('');
  const p=sets.map(s=>s[rnd(s.length)]);
  while(p.length<len)p.push(all[rnd(all.length)]);
  for(let i=p.length-1;i>0;i--){const j=rnd(i+1);[p[i],p[j]]=[p[j],p[i]]}
  $('#pout').value=p.join('');
  const e=Math.round(len*Math.log2(all.length));
  $('#pstr').textContent='Strength: '+(e<50?'Weak':e<70?'Fair':e<100?'Strong':'Very strong')+' (about '+e+' bits of entropy)';
}
$('#plen').oninput=()=>{$('#plenv').textContent=$('#plen').value;pwGen()};
['#pl','#pu','#pd','#ps'].forEach(s=>$(s).addEventListener('change',pwGen));
$('#pgo').onclick=pwGen;
$('#pcp').onclick=()=>{if($('#pout').value)copy($('#pout').value,'w')};
pwGen();

// ===== IMAGE TOOLS =====
const IT={};
const EXTRA=[];
const IMGT=[
['img-compress','Compress IMAGE','Shrink JPG, PNG and WebP with a live size preview.','🗜️','Optimize'],
['img-upscale','Upscale','Enlarge images up to 4× with sharpening.','🔍','Optimize'],
['img-nobg','Remove background','Cut plain backgrounds out to a transparent PNG.','🪄','Optimize'],
['passport-photo','Passport Photo Maker','Create passport-size photos and print-ready images.','🪪','Optimize'],
['img-resize','Resize IMAGE','Set exact pixels or a percentage.','↔️','Modify'],
['img-crop','Crop IMAGE','Drag to crop, with aspect-ratio presets.','✂️','Modify'],
['img-rotate','Rotate IMAGE','Rotate by 90° or any angle, and flip.','🔄','Modify'],
['img-tojpg','Convert to JPG','Turn PNG, WebP, GIF, BMP or SVG into JPG.','🟨','Convert'],
['img-fromjpg','Convert from JPG','Turn JPG into PNG or WebP.','🟧','Convert'],
['img-html','HTML to IMAGE','Render HTML and CSS to PNG, JPG or WebP.','🌐','Convert'],
['img-wm','Watermark IMAGE','Stamp text or a logo, single or tiled.','💧','Security'],
['img-blur','Blur face','Blur or pixelate faces and sensitive areas.','🫥','Security']];
const imageCards=['Optimize','Modify','Convert','Security'].map(c=>'<div class="gl">'+c+'</div><div class="grid">'+IMGT.filter(t=>t[4]===c).map(t=>`<a class="card" href="#${t[0]}"><div class="i">${t[3]}</div><h3>${t[1]}</h3><p>${t[2]}</p></a>`).join('')+'</div>').join('');
document.querySelectorAll('[data-card-group="images"]').forEach(el=>el.innerHTML=imageCards);
document.querySelectorAll('#home [data-card-group="images"]').forEach(el=>el.lastElementChild.insertAdjacentHTML('beforeend','<a class="card view-all" data-category="images" href="#images"><div class="i">↗</div><h3>View all image tools</h3><p>Browse the complete image tool collection.</p></a>'));

// helpers
const $$=(id,s)=>$('#'+id+'-'+s);
const R=(id,k,l,min,max,v)=>`<label>${l} <input type="range" id="${id}-${k}" min="${min}" max="${max}" value="${v}"><b id="${id}-${k}v">${v}</b></label>`;
const F=(id,sel)=>`<label>Format <select id="${id}-fmt">${[['image/png','PNG'],['image/jpeg','JPG'],['image/webp','WebP']].map(a=>`<option value="${a[0]}"${a[0]===(sel||'image/png')?' selected':''}>${a[1]}</option>`).join('')}</select></label>`;
const I=(id,k,v,w)=>`<input type="text" id="${id}-${k}" value="${v||''}" inputmode="numeric" style="width:${w||90}px;flex:none">`;
document.addEventListener('input',e=>{const t=e.target;if(t.type==='range'){const o=document.getElementById(t.id+'v');if(o)o.textContent=t.value}});
let last=$('#password');
function mk(id,inner,o){o=o||{};const t=IMGT.concat(EXTRA).find(x=>x[0]===id),cat=o.cat||'images',s=document.createElement('section');s.id=id;s.className='tool';s.hidden=true;s.dataset.cat=cat;
  s.innerHTML=`<a class="back" href="#${cat}">← ${({images:'Image tools',pdf:'PDF tools',av:'Audio &amp; Video'})[cat]}</a><h1>${t[1]}</h1><p class="lead">${t[2]}</p><div class="panel">${o.nodz?'':`<div class="drop" id="${id}-dz"><b>Click to choose ${o.multi?'images':'an image'}</b> or drag ${o.multi?'them':'it'} here</div><input type="file" accept="${o.accept||'image/*'}" ${o.multi?'multiple':''} hidden id="${id}-in">`}<div id="${id}-ui" ${o.nodz?'':'hidden'}>${inner}</div><div class="bar" id="${id}bar"><i></i></div><div class="st" id="${id}st"></div></div>`;
  if(!o.nodz)s.querySelectorAll('button.p').forEach(button=>button.disabled=true);
  last.after(s);last=s}
function bind(id,cb){const z=$$(id,'dz'),i=$$(id,'in');z.onclick=()=>i.click();i.onchange=()=>{cb([...i.files]);i.value=''};z.ondragover=e=>{e.preventDefault();z.classList.add('over')};z.ondragleave=()=>z.classList.remove('over');z.ondrop=e=>{e.preventDefault();z.classList.remove('over');cb([...e.dataTransfer.files])}}
function load(f){return new Promise((ok,no)=>{const u=URL.createObjectURL(f),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);ok(i)};i.onerror=()=>{URL.revokeObjectURL(u);no(new Error('Could not read '+f.name+'. This format may not be supported by your browser.'))};i.src=u})}
const blob=(c,t,q)=>new Promise((r,j)=>c.toBlob(b=>b?r(b):j(new Error('Could not encode the image. It may be too large.')),t,q));
const ext=t=>({'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[t]||'png');
const base=f=>f.name.replace(/\.[^.]+$/,'');
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function canvas(w,h){const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c}
async function enc(c,t,q,bg){let s=c;if(t==='image/jpeg'){s=canvas(c.width,c.height);const x=s.getContext('2d');x.fillStyle=bg||'#fff';x.fillRect(0,0,s.width,s.height);x.drawImage(c,0,0)}return blob(s,t,q)}
async function dl(id,c,suf){try{const f=$$(id,'fmt'),qe=$$(id,'q'),b=await enc(c,f?f.value:'image/png',qe?+qe.value/100:.92,$$(id,'bg')?$$(id,'bg').value:'#fff');await save(base(IT[id].file)+suf+'.'+ext(b.type),b,id)}catch(e){status(id,e.message,'er')}}
function rs(src,w,h){w=Math.round(w);h=Math.round(h);let c=src,cw=src.naturalWidth||src.width,ch=src.naturalHeight||src.height;
  while(cw!==w||ch!==h){const nw=cw/2>w?Math.ceil(cw/2):cw*2<w?cw*2:w,nh=ch/2>h?Math.ceil(ch/2):ch*2<h?ch*2:h,n=canvas(nw,nh),x=n.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(c,0,0,nw,nh);c=n;cw=nw;ch=nh}
  if(c===src){const n=canvas(w,h);n.getContext('2d').drawImage(src,0,0);c=n}return c}
function single(id,cb){const go=$$(id,'go');go.disabled=true;bind(id,async fs=>{const f=fs.find(x=>x.type.startsWith('image/'));if(!f)return status(id,'Please choose an image file.','er');
  go.disabled=true;
  try{const img=await load(f);IT[id]=Object.assign(IT[id]||{},{file:f,img});$$(id,'ui').hidden=false;$$(id,'dz').textContent='✓ '+f.name+' · '+img.naturalWidth+'×'+img.naturalHeight+' · '+fmt(f.size)+' (click to change)';status(id,'');go.disabled=false;cb(img)}catch(e){go.disabled=true;status(id,e.message,'er')}})}
function sharpen(c,a){if(!a)return;const x=c.getContext('2d'),w=c.width,h=c.height,s=x.getImageData(0,0,w,h),o=x.createImageData(w,h),S=s.data,O=o.data,k=a*1.2;
  for(let y=0;y<h;y++)for(let i=0;i<w;i++){const p=(y*w+i)*4;for(let q=0;q<3;q++){const up=y?S[p-w*4+q]:S[p+q],dn=y<h-1?S[p+w*4+q]:S[p+q],lf=i?S[p-4+q]:S[p+q],rt=i<w-1?S[p+4+q]:S[p+q];O[p+q]=S[p+q]*(1+4*k)-k*(up+dn+lf+rt)}O[p+3]=S[p+3]}
  x.putImageData(o,0,0)}
function show(cv,src){cv.width=src.naturalWidth||src.width;cv.height=src.naturalHeight||src.height;cv.getContext('2d').drawImage(src,0,0)}
const PV=id=>`<canvas class="pv" id="${id}-cv"></canvas>`;
const DLB=(id,t)=>`<button class="p" id="${id}-go">${t||'Download'}</button>`;

// 1. Compress
{const id='img-compress';let n=0,tm;
mk(id,`${PV(id)}<div class="opt">${F(id,'image/jpeg')}<label>Max width ${I(id,'mw','',80)} px</label></div><div class="opt">${R(id,'q','Quality',1,100,70)}</div><p class="hint">PNG is lossless, so quality has no effect on it. Use JPG or WebP for the biggest savings.</p><div class="stats"><div><small>Before</small><b id="${id}-b">–</b></div><div><small>After</small><b id="${id}-a">–</b></div><div><small>Saved</small><b id="${id}-s">–</b></div></div><div class="vis"><i id="${id}-v"></i></div>${DLB(id)}`,{});
async function run(){const s=IT[id],nw=s.img.naturalWidth,w=Math.min(+$$(id,'mw').value||nw,nw),h=Math.round(s.img.naturalHeight*w/nw),k=++n;$$(id,'go').disabled=true;$$(id,'a').textContent='…';
  try{const c=rs(s.img,w,h);show($$(id,'cv'),c);const b=await enc(c,$$(id,'fmt').value,$$(id,'q').value/100);if(k!==n)return;s.out=b;s.cv=c;
    $$(id,'b').textContent=fmt(s.file.size);$$(id,'a').textContent=fmt(b.size);const p=Math.round((1-b.size/s.file.size)*100);$$(id,'s').textContent=p>0?p+'%':'0%';$$(id,'v').style.width=Math.min(100,b.size/s.file.size*100)+'%';
    status(id,b.size>=s.file.size?'This setting is not smaller than the original. Lower the quality or switch to JPG/WebP.':'Preview ready.',b.size>=s.file.size?'er':'ok');$$(id,'go').disabled=b.size>=s.file.size}catch(e){status(id,e.message,'er')}}
const kick=()=>{clearTimeout(tm);if(IT[id]&&IT[id].img)tm=setTimeout(run,250)};
single(id,run);['fmt','mw','q'].forEach(k=>$$(id,k).addEventListener('input',kick));
$$(id,'go').onclick=()=>{const s=IT[id];save(base(s.file)+'_compressed.'+ext(s.out.type),s.out,id)}}

// 2. Upscale
{const id='img-upscale';
mk(id,`${PV(id)}<div class="opt"><label>Scale <select id="${id}-k"><option>2</option><option>3</option><option>4</option></select>×</label>${R(id,'sh','Sharpen',0,100,40)}${F(id)}</div>${DLB(id,'Upscale &amp; download')}`);
single(id,img=>show($$(id,'cv'),img));
$$(id,'go').onclick=async()=>{const s=IT[id],k=+$$(id,'k').value,w=s.img.naturalWidth*k,h=s.img.naturalHeight*k;
  if(w*h>48e6)return status(id,'The result would be '+Math.round(w*h/1e6)+' megapixels, which is too large for the browser. Choose a lower scale.','er');
  const b=$$(id,'go');b.disabled=true;status(id,'Upscaling…');await tick();
  try{const c=rs(s.img,w,h);sharpen(c,$$(id,'sh').value/100);show($$(id,'cv'),c);await dl(id,c,'_'+k+'x');status(id,'Upscaled to '+w+'×'+h+' px.','ok')}catch(e){status(id,e.message,'er')}b.disabled=false}}

// 3. Remove background
{const id='img-nobg';let tm;
mk(id,`${PV(id)}<p class="hint">Works best on plain or evenly coloured backgrounds. Click the picture to choose the colour to remove.</p><div class="opt">${R(id,'t','Tolerance',1,100,30)}${R(id,'f','Edge softness',0,4,1)}<label>Mode <select id="${id}-m"><option value="e">Connected to edges</option><option value="g">Everywhere (all similar colours)</option></select></label><button id="${id}-auto">Auto colour</button></div>${DLB(id,'Download PNG')}`);
$$(id,'cv').style.cursor='crosshair';
function corners(D,w,h){const out=[];for(const [cx,cy] of [[0,0],[w-5,0],[0,h-5],[w-5,h-5]]){let r=0,g=0,b=0,c=0;for(let y=Math.max(0,cy);y<Math.min(h,cy+5);y++)for(let x=Math.max(0,cx);x<Math.min(w,cx+5);x++){const p=(y*w+x)*4;r+=D[p];g+=D[p+1];b+=D[p+2];c++}out.push([r/c,g/c,b/c])}return out}
function blurM(M,w,h,r){const A=new Float32Array(M.length),n=2*r+1;
  for(let y=0;y<h;y++){let a=0;for(let x=-r;x<=r;x++)a+=M[y*w+clamp(x,0,w-1)];for(let x=0;x<w;x++){A[y*w+x]=a/n;a+=M[y*w+Math.min(w-1,x+r+1)]-M[y*w+Math.max(0,x-r)]}}
  for(let x=0;x<w;x++){let a=0;for(let y=-r;y<=r;y++)a+=A[clamp(y,0,h-1)*w+x];for(let y=0;y<h;y++){M[y*w+x]=a/n;a+=A[Math.min(h-1,y+1+r)*w+x]-A[Math.max(0,y-r)*w+x]}}}
function nb(){const s=IT[id];if(!s.d)return;const w=s.d.width,h=s.d.height,D=s.d.data,N=new Uint8ClampedArray(D),t2=Math.pow(+$$(id,'t').value*4.4,2),cols=s.bg?[s.bg]:corners(D,w,h),M=new Float32Array(w*h);
  const m=i=>{const p=i*4;if(D[p+3]<10)return 1;for(const c of cols){const a=D[p]-c[0],b=D[p+1]-c[1],d=D[p+2]-c[2];if(a*a+b*b+d*d<=t2)return 1}return 0};
  if($$(id,'m').value==='g'){for(let i=0;i<w*h;i++)M[i]=m(i)}
  else{const st=new Int32Array(w*h);let sp=0;const push=i=>{if(!M[i]&&m(i)){M[i]=1;st[sp++]=i}};
    for(let x=0;x<w;x++){push(x);push((h-1)*w+x)}for(let y=0;y<h;y++){push(y*w);push(y*w+w-1)}
    while(sp){const i=st[--sp],x=i%w;if(x>0)push(i-1);if(x<w-1)push(i+1);if(i>=w)push(i-w);if(i<w*(h-1))push(i+w)}}
  const r=+$$(id,'f').value;if(r>0)blurM(M,w,h,r);
  for(let i=0;i<w*h;i++)N[i*4+3]=Math.round(D[i*4+3]*(1-M[i]));
  const c=$$(id,'cv');c.width=w;c.height=h;c.getContext('2d').putImageData(new ImageData(N,w,h),0,0)}
const kick=()=>{clearTimeout(tm);tm=setTimeout(nb,120)};
single(id,img=>{const s=IT[id];s.bg=null;
  const sc=Math.min(1,3000/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.round(img.naturalWidth*sc),h=Math.round(img.naturalHeight*sc),cc=rs(img,w,h);s.d=cc.getContext('2d').getImageData(0,0,w,h);nb()});
['t','f','m'].forEach(k=>$$(id,k).addEventListener('input',kick));
$$(id,'auto').onclick=()=>{IT[id].bg=null;nb()};
$$(id,'cv').onclick=e=>{const s=IT[id];if(!s.d)return;const r=e.target.getBoundingClientRect(),x=clamp(Math.floor((e.clientX-r.left)*s.d.width/r.width),0,s.d.width-1),y=clamp(Math.floor((e.clientY-r.top)*s.d.height/r.height),0,s.d.height-1),p=(y*s.d.width+x)*4;s.bg=[s.d.data[p],s.d.data[p+1],s.d.data[p+2]];nb()};
$$(id,'go').onclick=async()=>{try{const b=await blob($$(id,'cv'),'image/png');await save(base(IT[id].file)+'_no-bg.png',b,id)}catch(e){status(id,e.message,'er')}}}

// Passport photo maker
{
const id='passport-photo',presets=[
  {w:35,h:45,title:'3.5 × 4.5 cm',px:'35 × 45 mm',countries:'India, Australia, Europe, UK, Pakistan'},
  {w:50.8,h:50.8,title:'2 × 2 inch',px:'51 × 51 mm',countries:'USA, Philippines'},
  {w:50,h:70,title:'50 × 70 mm',px:'5 × 7 cm',countries:'Canada'},
  {w:40,h:60,title:'40 × 60 mm',px:'4 × 6 cm',countries:'Vietnam (e-Visa)'}
];
let state={step:1,dpi:300,size:{w:35,h:45},customUnit:'cm',background:'#ffffff',layout:'a4'};
const units={cm:10,mm:1,inch:25.4};
mk(id,`<ol class="passport-steps" aria-label="Passport photo steps"><li aria-current="step">Size</li><li>Crop</li><li>Background</li><li>Download</li></ol>
<div class="passport-step-view" data-step="1">
  <h2>Select passport photo size</h2>
  <div class="passport-size-grid">${presets.map((p,i)=>`<button type="button" class="passport-size-option${i===0?' selected':''}" data-preset="${i}" aria-pressed="${i===0}"><b>${p.title}</b><span>${p.px}</span><small>${p.countries}</small></button>`).join('')}
    <div class="passport-custom-size" id="${id}-custom-size"><b>Custom size</b><div class="passport-unit-row"><label><input type="radio" name="${id}-unit" value="cm" checked> CM</label><label><input type="radio" name="${id}-unit" value="mm"> MM</label><label><input type="radio" name="${id}-unit" value="inch"> Inch</label><label><input type="radio" name="${id}-unit" value="px"> PX</label></div><div class="passport-dimensions"><label><span>Width</span><input id="${id}-custom-w" type="number" min="1" step="any" value="6"></label><span>×</span><label><span>Height</span><input id="${id}-custom-h" type="number" min="1" step="any" value="6"></label></div><small>Enter a custom photo size</small></div>
  </div>
  <div class="opt passport-dpi"><label>Print resolution (DPI) <input id="${id}-dpi" type="number" min="72" max="1200" step="1" value="300"></label><span>Used to calculate print-ready pixel dimensions.</span></div>
  <p class="hint" id="${id}-size-note">Selected: 35 × 45 mm · 413 × 531 px at 300 DPI.</p>
  <button class="p" id="${id}-size-next" type="button">Next</button>
</div>
<div class="passport-step-view" data-step="2" hidden>
  <h2>Crop face</h2><p class="hint">Choose a photo, then drag the crop frame over the subject. Use the corner handle or zoom controls to adjust it.</p>
  <div class="drop passport-upload" id="${id}-upload" role="button" tabindex="0" aria-label="Choose a photo or drop it here"><b>Click to choose a photo</b> or drag it here</div><input id="${id}-file" type="file" accept="image/*" hidden>
  <div class="passport-crop-layout" id="${id}-crop-ui" hidden>
    <div class="passport-crop-work"><div class="passport-zoom"><button type="button" id="${id}-zoom-out" aria-label="Zoom out">−</button><span>Zoom</span><button type="button" id="${id}-zoom-in" aria-label="Zoom in">+</button></div>
      <div class="passport-crop-stage"><canvas id="${id}-source"></canvas><div class="passport-crop-window" id="${id}-crop-window" role="group" aria-label="Photo crop area"><button type="button" class="passport-crop-handle" id="${id}-crop-handle" aria-label="Resize crop area"></button></div></div>
      <p class="hint" id="${id}-crop-size"></p>
    </div>
    <div class="passport-adjustments"><label>Brightness <output id="${id}-brightv">100</output><input id="${id}-bright" type="range" min="50" max="150" value="100"></label>
      <label>Saturation <output id="${id}-satv">100</output><input id="${id}-sat" type="range" min="0" max="200" value="100"></label>
      <label>Contrast <output id="${id}-contrastv">100</output><input id="${id}-contrast" type="range" min="50" max="150" value="100"></label>
      <label>Warmth <output id="${id}-warmv">0</output><input id="${id}-warm" type="range" min="-50" max="50" value="0"></label>
    </div>
  </div>
  <div class="passport-actions"><button type="button" id="${id}-size-back">← Back</button><button type="button" class="p" id="${id}-crop-next" disabled>Save &amp; Next</button></div>
</div>
<div class="passport-step-view" data-step="3" hidden>
  <h2>Select background style</h2><p class="hint">The subject cutout is processed on your device. Choose a background color for the finished photo.</p>
  <div class="passport-preview-pair"><article><canvas id="${id}-original-preview"></canvas><span>Original crop</span></article><article><canvas id="${id}-background-preview"></canvas><span>Background</span></article></div>
  <div class="passport-backgrounds" role="group" aria-label="Background color">
    <button type="button" class="selected" data-bg="#ffffff" aria-pressed="true"><i style="background:#fff"></i>White</button>
    <button type="button" data-bg="#f1f1f1" aria-pressed="false"><i style="background:#f1f1f1"></i>Light gray</button>
    <button type="button" data-bg="#dcecff" aria-pressed="false"><i style="background:#dcecff"></i>Light blue</button>
    <button type="button" data-bg="#fff4e5" aria-pressed="false"><i style="background:#fff4e5"></i>Warm white</button>
    <button type="button" data-bg="transparent" aria-pressed="false"><i class="passport-checker"></i>Transparent</button>
    <label class="passport-color"><i id="${id}-color-swatch"></i>Custom <input id="${id}-color" type="color" value="#ffffff" aria-label="Custom background color"></label>
  </div>
  <label class="passport-name-toggle"><input type="checkbox" id="${id}-add-name"> Write name &amp; date on image</label>
  <div class="opt passport-name-fields" id="${id}-name-fields" hidden><label>Name <input type="text" id="${id}-name" maxlength="60" placeholder="Optional name"></label><label>Date <input type="date" id="${id}-date"></label></div>
  <div class="passport-actions"><button type="button" id="${id}-crop-back">← Back</button><button type="button" class="p" id="${id}-download-next">Continue to downloads</button></div>
</div>
<div class="passport-step-view" data-step="4" hidden>
  <h2>Download passport photos</h2><div class="passport-download-layout"><article class="passport-download-card"><h3>Individual photo</h3><canvas id="${id}-final-preview"></canvas><button type="button" class="p" id="${id}-photo-download">Download photo</button></article>
    <article class="passport-download-card passport-sheet-card"><h3>Print sheet</h3>
      <div class="passport-layout-options" role="group" aria-label="Print sheet layout"><label><input type="radio" name="${id}-layout" value="a4" checked> A4</label><label><input type="radio" name="${id}-layout" value="three"> 3 per row / A4</label><label><input type="radio" name="${id}-layout" value="custom"> Custom</label></div>
      <div id="${id}-custom-paper" class="passport-custom-paper" hidden><div class="passport-dimensions"><label><span>Paper width (mm)</span><input id="${id}-paper-w" type="number" min="30" max="1000" value="210"></label><span>×</span><label><span>Paper height (mm)</span><input id="${id}-paper-h" type="number" min="30" max="1000" value="297"></label></div><div class="passport-dimensions"><label><span>Photo width (mm)</span><input id="${id}-print-w" type="number" min="10" max="200"></label><span>×</span><label><span>Photo height (mm)</span><input id="${id}-print-h" type="number" min="10" max="200"></label></div></div>
      <canvas id="${id}-sheet-preview"></canvas><p class="hint" id="${id}-sheet-note"></p><button type="button" class="p" id="${id}-sheet-download">Download sheet</button>
    </article>
  </div>
  <div class="passport-actions"><button type="button" id="${id}-bg-back">← Back</button><button type="button" id="${id}-new">＋ Make new image</button></div>
</div>`,{nodz:true});

const views=[...document.querySelectorAll(`#${id} .passport-step-view`)],steps=[...document.querySelectorAll(`#${id} .passport-steps li`)];
const step=n=>{state.step=n;views.forEach(v=>v.hidden=+v.dataset.step!==n);steps.forEach((s,i)=>{if(i+1===n)s.setAttribute('aria-current','step');else s.removeAttribute('aria-current')});status(id,'')};
const unitFactor=(u,dpi)=>u==='px'?25.4/dpi:units[u];
const pixels=(mm,dpi)=>Math.round(mm*dpi/25.4);
const customToMm=()=>{const dpi=+$$(id,'dpi').value||300,f=unitFactor(state.customUnit,dpi);return{w:+$$(id,'custom-w').value*f,h:+$$(id,'custom-h').value*f}};
const choosePreset=i=>{const p=presets[i];state.size={w:p.w,h:p.h};document.querySelectorAll(`#${id} .passport-size-option`).forEach((b,j)=>{b.classList.toggle('selected',j===i);b.setAttribute('aria-pressed',String(j===i))});$$(id,'custom-size').classList.remove('selected');updateSizeNote()};
function updateSizeNote(){const s=state.custom?customToMm():state.size,dpi=+$$(id,'dpi').value||300;$$(id,'size-note').textContent=`Selected: ${s.w.toFixed(1)} × ${s.h.toFixed(1)} mm · ${pixels(s.w,dpi)} × ${pixels(s.h,dpi)} px at ${dpi} DPI.`}
$$ (id,'custom-size').onclick=()=>{state.custom=true;$$(id,'custom-size').classList.add('selected');document.querySelectorAll(`#${id} .passport-size-option`).forEach(b=>{b.classList.remove('selected');b.setAttribute('aria-pressed','false')});updateSizeNote()};
document.querySelectorAll(`#${id} .passport-size-option`).forEach(b=>b.onclick=()=>{state.custom=false;choosePreset(+b.dataset.preset)});
document.querySelectorAll(`input[name="${id}-unit"]`).forEach(r=>r.onchange=()=>{if(!r.checked)return;const prev=unitFactor(state.customUnit,+$$(id,'dpi').value||300),next=unitFactor(r.value,+$$(id,'dpi').value||300);['custom-w','custom-h'].forEach(k=>{$$(id,k).value=(+$$(id,k).value*prev/next).toFixed(2)});state.customUnit=r.value;state.custom=true;$$(id,'custom-size').classList.add('selected');document.querySelectorAll(`#${id} .passport-size-option`).forEach(b=>{b.classList.remove('selected');b.setAttribute('aria-pressed','false')});updateSizeNote()});
['custom-w','custom-h'].forEach(k=>$$(id,k).oninput=()=>{state.custom=true;$$(id,'custom-size').classList.add('selected');document.querySelectorAll(`#${id} .passport-size-option`).forEach(b=>{b.classList.remove('selected');b.setAttribute('aria-pressed','false')});updateSizeNote()});
$$ (id,'dpi').oninput=updateSizeNote;
$$ (id,'size-next').onclick=()=>{const s=state.custom?customToMm():state.size,dpi=+$$(id,'dpi').value;
  if(!Number.isFinite(s.w)||!Number.isFinite(s.h)||s.w<10||s.h<10||s.w>200||s.h>200)return status(id,'Photo width and height must each be between 10 and 200 mm.','er');
  if(!Number.isInteger(dpi)||dpi<72||dpi>1200)return status(id,'Enter a print resolution from 72 to 1200 DPI.','er');
  if(pixels(s.w,dpi)*pixels(s.h,dpi)>24000000)return status(id,'This size and DPI would exceed 24 megapixels. Choose a smaller size or lower DPI.','er');
  state.size=s;state.dpi=dpi;$$(id,'print-w').value=s.w.toFixed(1);$$(id,'print-h').value=s.h.toFixed(1);step(2)};
$$ (id,'size-back').onclick=()=>step(1);

const upload=$$(id,'upload'),fileInput=$$(id,'file'),sourceCanvas=$$(id,'source'),cropWindow=$$(id,'crop-window');
upload.onclick=()=>fileInput.click();upload.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fileInput.click()}};upload.ondragover=e=>{e.preventDefault();upload.classList.add('over')};upload.ondragleave=()=>upload.classList.remove('over');
upload.ondrop=e=>{e.preventDefault();upload.classList.remove('over');if(e.dataTransfer.files[0])readPhoto(e.dataTransfer.files[0])};
fileInput.onchange=()=>{const f=fileInput.files[0];fileInput.value='';if(f)readPhoto(f)};
async function readPhoto(f){if(!f.type.startsWith('image/'))return status(id,'Please choose an image file.','er');
  try{const img=await load(f);state.file=f;state.img=img;const scale=Math.min(1,1100/img.naturalWidth,760/img.naturalHeight);sourceCanvas.width=Math.max(1,Math.round(img.naturalWidth*scale));sourceCanvas.height=Math.max(1,Math.round(img.naturalHeight*scale));redrawCropPreview();
    const aspect=state.size.w/state.size.h,w=Math.min(img.naturalWidth*.82,img.naturalHeight*aspect*.82),h=w/aspect;state.crop={x:(img.naturalWidth-w)/2,y:(img.naturalHeight-h)/2,w,h};
    $$(id,'crop-ui').hidden=false;upload.textContent='✓ '+f.name+' · '+img.naturalWidth+' × '+img.naturalHeight+' px (click to change)';$$(id,'crop-next').disabled=false;updateCropWindow();status(id,'Photo loaded. Drag the crop box to position it, or use its corner and zoom controls.','ok')
  }catch(e){status(id,e.message,'er')}}
function updateCropWindow(){if(!state.img||!state.crop)return;const c=state.crop,w=state.img.naturalWidth,h=state.img.naturalHeight;cropWindow.style.left=c.x/w*100+'%';cropWindow.style.top=c.y/h*100+'%';cropWindow.style.width=c.w/w*100+'%';cropWindow.style.height=c.h/h*100+'%';$$(id,'crop-size').textContent=`Crop ratio ${state.size.w.toFixed(1)} : ${state.size.h.toFixed(1)} · ${Math.round(c.w)} × ${Math.round(c.h)} source px`}
function drawAdjustments(ctx,img,x,y,w,h,crop){ctx.filter=`brightness(${$$(id,'bright').value}%) saturate(${$$(id,'sat').value}%) contrast(${$$(id,'contrast').value}%)`;if(crop)ctx.drawImage(img,crop.x,crop.y,crop.w,crop.h,x,y,w,h);else ctx.drawImage(img,x,y,w,h);ctx.filter='none';const warmth=+$$(id,'warm').value;if(warmth){ctx.fillStyle=warmth>0?`rgba(255,132,44,${Math.abs(warmth)/320})`:`rgba(46,111,255,${Math.abs(warmth)/420})`;ctx.fillRect(x,y,w,h)}}
function redrawCropPreview(){const ctx=sourceCanvas.getContext('2d');ctx.clearRect(0,0,sourceCanvas.width,sourceCanvas.height);drawAdjustments(ctx,state.img,0,0,sourceCanvas.width,sourceCanvas.height)}
let drag=null;
cropWindow.onpointerdown=e=>{if(!state.crop)return;e.preventDefault();cropWindow.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,c:{...state.crop},resize:!!e.target.closest('.passport-crop-handle')}};
cropWindow.onpointermove=e=>{if(!drag||!state.img)return;const r=sourceCanvas.getBoundingClientRect(),dx=(e.clientX-drag.x)*state.img.naturalWidth/r.width,dy=(e.clientY-drag.y)*state.img.naturalHeight/r.height,c={...drag.c},a=state.size.w/state.size.h;
  if(drag.resize){const maxW=Math.min(state.img.naturalWidth-drag.c.x,(state.img.naturalHeight-drag.c.y)*a);c.w=clamp(drag.c.w+dx,Math.min(maxW,Math.min(state.img.naturalWidth,state.img.naturalHeight*a)*.12),maxW);c.h=c.w/a}
  else{c.x=clamp(drag.c.x+dx,0,state.img.naturalWidth-c.w);c.y=clamp(drag.c.y+dy,0,state.img.naturalHeight-c.h)}
  c.w=Math.min(c.w,state.img.naturalWidth);c.h=Math.min(c.h,state.img.naturalHeight);c.x=clamp(c.x,0,state.img.naturalWidth-c.w);c.y=clamp(c.y,0,state.img.naturalHeight-c.h);state.crop=c;updateCropWindow()};
cropWindow.onpointerup=cropWindow.onpointercancel=()=>{drag=null};
function zoomCrop(f){if(!state.crop||!state.img)return;const c=state.crop,w=state.img.naturalWidth,h=state.img.naturalHeight,a=state.size.w/state.size.h,nw=clamp(c.w*f,Math.min(w,h*a)*.12,Math.min(w,h*a)),nh=nw/a,cx=c.x+c.w/2,cy=c.y+c.h/2;state.crop={x:clamp(cx-nw/2,0,w-nw),y:clamp(cy-nh/2,0,h-nh),w:nw,h:nh};updateCropWindow()}
$$ (id,'zoom-in').onclick=()=>zoomCrop(.85);$$ (id,'zoom-out').onclick=()=>zoomCrop(1/.85);
function makeEditedCrop(){const s=state.size,dpi=state.dpi,w=pixels(s.w,dpi),h=pixels(s.h,dpi);if(w*h>24000000)throw new Error('The output would exceed 24 megapixels. Lower the DPI or choose a smaller photo size.');
  const c=canvas(w,h),x=c.getContext('2d');drawAdjustments(x,state.img,0,0,w,h,state.crop);
  return c}
['bright','sat','contrast','warm'].forEach(k=>$$(id,k).addEventListener('input',()=>{if(state.img)redrawCropPreview()}));
$$ (id,'crop-next').onclick=async()=>{const b=$$(id,'crop-next');if(!state.crop)return status(id,'Choose a photo before continuing.','er');b.disabled=true;status(id,'Loading the on-device background-removal model…');prog(id,0);
  let segmenter;
  try{await loadLibrary('selfieSeg');const edited=makeEditedCrop();state.edited=edited;status(id,'Removing the background on your device…');await tick();
    segmenter=new SelfieSegmentation({locateFile:f=>`https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/${f}`});segmenter.setOptions({modelSelection:1});
    const result=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Background removal timed out. Try a smaller image or try again.')),45000);segmenter.onResults(r=>{clearTimeout(timer);resolve(r)});segmenter.send({image:edited}).catch(e=>{clearTimeout(timer);reject(e)})});
    if(!result.segmentationMask)throw new Error('The background-removal model did not return a subject mask. Try another photo.');
    const cutout=canvas(edited.width,edited.height),cx=cutout.getContext('2d');cx.drawImage(edited,0,0);cx.globalCompositeOperation='destination-in';cx.drawImage(result.segmentationMask,0,0,cutout.width,cutout.height);cx.globalCompositeOperation='source-over';state.cutout=cutout;
    const original=$$(id,'original-preview');original.width=edited.width;original.height=edited.height;original.getContext('2d').drawImage(edited,0,0);state.background='#ffffff';paintFinal();step(3);prog(id);status(id,'Background removed. Choose a background style.','ok')
  }catch(e){prog(id);status(id,'Could not remove the background: '+(e.message||e)+'. Your photo has not been uploaded.','er')}
  finally{if(segmenter)segmenter.close();b.disabled=false}};

const finalPreview=$$(id,'final-preview'),backgroundPreview=$$(id,'background-preview');
function paintFinal(){if(!state.cutout)return;const c=canvas(state.cutout.width,state.cutout.height),x=c.getContext('2d');if(state.background!=='transparent'){x.fillStyle=state.background;x.fillRect(0,0,c.width,c.height)}x.drawImage(state.cutout,0,0);
  if($$(id,'add-name').checked){const text=[$$(id,'name').value.trim(),$$(id,'date').value].filter(Boolean).join(' · ');if(text){const bh=Math.max(30,c.height*.12);x.fillStyle='rgba(255,255,255,.82)';x.fillRect(0,c.height-bh,c.width,bh);x.fillStyle='#111';x.font=`600 ${Math.max(14,Math.round(c.width*.045))}px Arial`;x.textAlign='center';x.textBaseline='middle';x.fillText(text,c.width/2,c.height-bh/2,c.width*.94)}}
  state.finalCanvas=c;[backgroundPreview,finalPreview].forEach(cv=>{cv.width=c.width;cv.height=c.height;cv.getContext('2d').clearRect(0,0,c.width,c.height);cv.getContext('2d').drawImage(c,0,0)})}
document.querySelectorAll(`#${id} .passport-backgrounds button`).forEach(b=>b.onclick=()=>{state.background=b.dataset.bg;document.querySelectorAll(`#${id} .passport-backgrounds button`).forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',String(x===b))});paintFinal()});
$$ (id,'color').oninput=()=>{state.background=$$(id,'color').value;document.querySelectorAll(`#${id} .passport-backgrounds button`).forEach(x=>{x.classList.remove('selected');x.setAttribute('aria-pressed','false')});$$ (id,'color-swatch').style.background=state.background;paintFinal()};
$$ (id,'add-name').onchange=()=>{$$(id,'name-fields').hidden=!$$(id,'add-name').checked;paintFinal()};
['name','date'].forEach(k=>$$(id,k).oninput=paintFinal);
$$ (id,'crop-back').onclick=()=>step(2);$$ (id,'download-next').onclick=()=>{if(!state.finalCanvas)return status(id,'Finish cropping and background removal first.','er');const sheetReady=renderSheet();step(4);if(!sheetReady)status(id,'The print sheet could not be rendered at this DPI and paper size. Go back to adjust the photo size or DPI, or download the individual photo.','er')};
$$ (id,'bg-back').onclick=()=>step(3);

const sheetPreview=$$(id,'sheet-preview');
function sheetSpec(){const layout=document.querySelector(`input[name="${id}-layout"]:checked`).value,custom=layout==='custom',paperW=custom?+$$(id,'paper-w').value:210,paperH=custom?+$$(id,'paper-h').value:297,photoW=custom?+$$(id,'print-w').value:state.size.w,photoH=custom?+$$(id,'print-h').value:state.size.h;return{layout,paperW,paperH,photoW,photoH}}
function renderSheet(){if(!state.finalCanvas)return false;const {layout,paperW,paperH,photoW,photoH}=sheetSpec(),dpi=state.dpi,note=$$(id,'sheet-note');
  if(![paperW,paperH,photoW,photoH].every(Number.isFinite)||paperW<30||paperH<30||paperW>1000||paperH>1000||photoW<10||photoH<10||photoW>200||photoH>200)return status(id,'Enter valid paper dimensions from 30 to 1000 mm and photo dimensions from 10 to 200 mm.','er'),false;
  const w=pixels(paperW,dpi),h=pixels(paperH,dpi);if(w*h>30000000)return status(id,'The print sheet would exceed 30 megapixels. Lower the DPI or paper size.','er'),false;
  const margin=pixels(5,dpi),gap=pixels(2,dpi),pw=pixels(photoW,dpi),ph=pixels(photoH,dpi),cols=layout==='three'?3:Math.floor((w-margin*2+gap)/(pw+gap)),rows=Math.floor((h-margin*2+gap)/(ph+gap));
  if(layout==='three'&&pw*3+gap*2>w-margin*2)return status(id,'Three photos per row do not fit at this photo size. Reduce the print size or choose another layout.','er'),false;
  if(cols<1||rows<1)return status(id,'The selected photo size does not fit on this paper. Reduce the size or choose a larger sheet.','er'),false;
  const c=canvas(w,h),x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);let count=0;
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){const px=margin+col*(pw+gap),py=margin+row*(ph+gap);if(px+pw>w-margin)continue;x.drawImage(state.finalCanvas,px,py,pw,ph);count++}
  sheetPreview.width=c.width;sheetPreview.height=c.height;sheetPreview.getContext('2d').drawImage(c,0,0);state.sheetCanvas=c;note.textContent=`${count} photo${count===1?'':'s'} · ${paperW} × ${paperH} mm · ${dpi} DPI`;status(id,'');return true}
document.querySelectorAll(`input[name="${id}-layout"]`).forEach(r=>r.onchange=()=>{$$(id,'custom-paper').hidden=r.value!=='custom';if(r.value==='custom'){$$(id,'print-w').value=state.size.w.toFixed(1);$$(id,'print-h').value=state.size.h.toFixed(1)}renderSheet()});
['paper-w','paper-h','print-w','print-h'].forEach(k=>$$(id,k).oninput=()=>{if(document.querySelector(`input[name="${id}-layout"]:checked`).value==='custom')renderSheet()});
const pngCrcTable=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(data){let c=0xffffffff;for(const b of data)c=pngCrcTable[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0}
async function setPngDpi(image,dpi){const src=new Uint8Array(await image.arrayBuffer());let at=8,insertAt=0;while(at+12<=src.length){const len=new DataView(src.buffer,src.byteOffset+at,4).getUint32(0),type=String.fromCharCode(...src.subarray(at+4,at+8)),end=at+12+len;if(end>src.length)throw new Error('The PNG image data is incomplete.');if(type==='IHDR')insertAt=end;at=end;if(type==='IEND')break}
  if(!insertAt)throw new Error('Could not set print resolution on this PNG.');const ppm=Math.round(dpi/.0254),data=new Uint8Array(9),dv=new DataView(data.buffer);dv.setUint32(0,ppm);dv.setUint32(4,ppm);data[8]=1;
  const chunk=new Uint8Array(21),cv=new DataView(chunk.buffer);cv.setUint32(0,9);chunk.set([112,72,89,115],4);chunk.set(data,8);const crcInput=chunk.subarray(4,17);cv.setUint32(17,crc32(crcInput));
  const kept=[];at=8;let inserted=false;while(at+12<=src.length){const len=new DataView(src.buffer,src.byteOffset+at,4).getUint32(0),type=String.fromCharCode(...src.subarray(at+4,at+8)),end=at+12+len;if(type!=='pHYs')kept.push(src.slice(at,end));at=end;if(type==='IHDR'){kept.push(chunk);inserted=true}if(type==='IEND')break}
  if(!inserted)throw new Error('Could not set print resolution on this PNG.');kept.unshift(src.slice(0,8));return new Blob(kept,{type:'image/png'})}
$$ (id,'photo-download').onclick=async()=>{try{const b=await blob(state.finalCanvas,'image/png');await save(base(state.file)+'_passport.png',await setPngDpi(b,state.dpi),id)}catch(e){status(id,e.message,'er')}};
$$ (id,'sheet-download').onclick=async()=>{try{if(!renderSheet())return;const b=await blob(state.sheetCanvas,'image/png');await save(base(state.file)+'_passport-sheet.png',await setPngDpi(b,state.dpi),id)}catch(e){status(id,e.message,'er')}};
$$ (id,'new').onclick=()=>{state={step:1,dpi:300,size:{w:35,h:45},customUnit:'cm',background:'#ffffff',layout:'a4'};fileInput.value='';upload.innerHTML='<b>Click to choose a photo</b> or drag it here';$$(id,'crop-ui').hidden=true;$$(id,'crop-next').disabled=true;$$(id,'dpi').value=300;$$(id,'custom-w').value=6;$$(id,'custom-h').value=6;$$(id,'paper-w').value=210;$$(id,'paper-h').value=297;$$(id,'print-w').value=35;$$(id,'print-h').value=45;document.querySelector('input[name="'+id+'-unit"][value="cm"]').checked=true;document.querySelector('input[name="'+id+'-layout"][value="a4"]').checked=true;$$(id,'custom-paper').hidden=true;$$(id,'color').value='#ffffff';$$ (id,'color-swatch').style.background='#ffffff';$$ (id,'add-name').checked=false;$$ (id,'name').value='';$$ (id,'date').value='';$$(id,'name-fields').hidden=true;document.querySelectorAll(`#${id} .passport-backgrounds button`).forEach(b=>{const selected=b.dataset.bg==='#ffffff';b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected))});state.finalCanvas=null;state.sheetCanvas=null;choosePreset(0);step(1)};
step(1);choosePreset(0);updateSizeNote();
}

// 4. Resize
{const id='img-resize';let ar=1;
mk(id,`<div class="opt"><label>Mode <select id="${id}-m"><option value="px">Pixels</option><option value="pc">Percent</option></select></label></div><div class="opt" id="${id}-gp"><label>Width ${I(id,'w')} px</label><label>Height ${I(id,'h')} px</label><label><input type="checkbox" id="${id}-lk" checked> Keep aspect ratio</label></div><div class="opt" id="${id}-gc" hidden><label>Scale ${I(id,'p','50',70)} %</label></div><div class="opt">${F(id,'image/jpeg')}${R(id,'q','Quality',1,100,92)}</div><p class="hint" id="${id}-i"></p>${DLB(id,'Resize &amp; download')}`);
const tgt=()=>{const s=IT[id];if($$(id,'m').value==='pc'){const p=(+$$(id,'p').value||0)/100;return[Math.round(s.img.naturalWidth*p),Math.round(s.img.naturalHeight*p)]}return[Math.round(+$$(id,'w').value||0),Math.round(+$$(id,'h').value||0)]};
const info=()=>{const t=tgt();$$(id,'i').textContent=t[0]>0&&t[1]>0?'Output size: '+t[0]+' × '+t[1]+' px':'Enter a valid size.'};
single(id,img=>{ar=img.naturalWidth/img.naturalHeight;$$(id,'w').value=img.naturalWidth;$$(id,'h').value=img.naturalHeight;info()});
$$(id,'m').onchange=()=>{const pc=$$(id,'m').value==='pc';$$(id,'gp').hidden=pc;$$(id,'gc').hidden=!pc;info()};
$$(id,'w').oninput=()=>{if($$(id,'lk').checked)$$(id,'h').value=Math.round($$(id,'w').value/ar)||'';info()};
$$(id,'h').oninput=()=>{if($$(id,'lk').checked)$$(id,'w').value=Math.round($$(id,'h').value*ar)||'';info()};
$$(id,'p').oninput=info;
$$(id,'go').onclick=async()=>{const t=tgt(),s=IT[id];if(!(t[0]>0&&t[1]>0))return status(id,'Enter a valid size.','er');if(t[0]*t[1]>100e6)return status(id,'That size is too large for the browser.','er');
  try{await dl(id,rs(s.img,t[0],t[1]),'_'+t[0]+'x'+t[1])}catch(e){status(id,e.message,'er')}}}

// 5. Crop
{const id='img-crop';let sel={x:0,y:0,w:1,h:1},mode,st,off;
mk(id,`<canvas class="pv" id="${id}-cv" style="touch-action:none;cursor:crosshair"></canvas><p class="hint">Drag on the picture to draw a crop area. Drag inside the area to move it.</p><div class="opt"><label>Aspect <select id="${id}-ar"><option value="f">Free</option><option value="o">Original</option><option value="1">1:1</option><option value="1.3333">4:3</option><option value="1.5">3:2</option><option value="1.7778">16:9</option><option value="0.5625">9:16</option></select></label></div><div class="opt"><label>X ${I(id,'x','',64)}</label><label>Y ${I(id,'y','',64)}</label><label>Width ${I(id,'w','',64)}</label><label>Height ${I(id,'h','',64)}</label></div><div class="opt">${F(id,'image/jpeg')}${R(id,'q','Quality',1,100,92)}</div>${DLB(id,'Crop &amp; download')}`);
const cv=$$(id,'cv'),dim=()=>[IT[id].img.naturalWidth,IT[id].img.naturalHeight];
const asp=()=>{const v=$$(id,'ar').value;return v==='f'?0:v==='o'?dim()[0]/dim()[1]:+v};
function draw(){const s=IT[id],k=cv.width/s.img.naturalWidth,x=cv.getContext('2d');x.drawImage(s.img,0,0,cv.width,cv.height);x.fillStyle='rgba(0,0,0,.55)';x.fillRect(0,0,cv.width,cv.height);
  if(sel.w>0&&sel.h>0){x.drawImage(s.img,sel.x,sel.y,sel.w,sel.h,sel.x*k,sel.y*k,sel.w*k,sel.h*k);x.strokeStyle='#15c7d4';x.lineWidth=2;x.strokeRect(sel.x*k,sel.y*k,sel.w*k,sel.h*k)}
  ['x','y','w','h'].forEach(q=>{if(document.activeElement!==$$(id,q))$$(id,q).value=Math.round(sel[q])})}
function fit(){const [W,H]=dim(),a=asp();if(a){sel.w=Math.min(sel.w,W,H*a);sel.h=sel.w/a}sel.x=clamp(sel.x,0,W-sel.w);sel.y=clamp(sel.y,0,H-sel.h)}
const pt=e=>{const r=cv.getBoundingClientRect(),[W,H]=dim();return{x:clamp((e.clientX-r.left)/r.width*W,0,W),y:clamp((e.clientY-r.top)/r.height*H,0,H)}};
single(id,img=>{const k=Math.min(1,1200/img.naturalWidth);cv.width=Math.round(img.naturalWidth*k);cv.height=Math.round(img.naturalHeight*k);sel={x:img.naturalWidth*.1,y:img.naturalHeight*.1,w:img.naturalWidth*.8,h:img.naturalHeight*.8};fit();draw()});
cv.onpointerdown=e=>{if(!IT[id]||!IT[id].img)return;cv.setPointerCapture(e.pointerId);const p=pt(e);if(p.x>=sel.x&&p.x<=sel.x+sel.w&&p.y>=sel.y&&p.y<=sel.y+sel.h&&sel.w>0){mode='m';off={x:p.x-sel.x,y:p.y-sel.y}}else{mode='n';st=p;sel={x:p.x,y:p.y,w:0,h:0}}};
cv.onpointermove=e=>{if(!mode)return;const p=pt(e),[W,H]=dim();
  if(mode==='m'){sel.x=clamp(p.x-off.x,0,W-sel.w);sel.y=clamp(p.y-off.y,0,H-sel.h)}
  else{const a=asp(),sx=p.x>=st.x?1:-1,sy=p.y>=st.y?1:-1;let w=Math.abs(p.x-st.x),h=Math.abs(p.y-st.y);
    if(a){const mw=sx>0?W-st.x:st.x,mh=sy>0?H-st.y:st.y;w=Math.min(w,mw,mh*a);h=w/a}
    sel={x:sx>0?st.x:st.x-w,y:sy>0?st.y:st.y-h,w,h}}
  draw()};
cv.onpointerup=cv.onpointercancel=()=>{mode=null;if(sel.w<2||sel.h<2){const [W,H]=dim();sel={x:0,y:0,w:W,h:H}}draw()};
['x','y','w','h'].forEach(q=>$$(id,q).oninput=()=>{if(!IT[id]||!IT[id].img)return;const v=+$$(id,q).value||0,[W,H]=dim();sel[q]=v;if(q==='w'||q==='h'){sel.w=clamp(sel.w,1,W);sel.h=clamp(sel.h,1,H);const a=asp();if(a){if(q==='w')sel.h=sel.w/a;else sel.w=sel.h*a}}fit();draw()});
$$(id,'ar').onchange=()=>{if(IT[id]&&IT[id].img){fit();draw()}};
$$(id,'go').onclick=()=>{const s=IT[id],c=canvas(sel.w,sel.h);c.getContext('2d').drawImage(s.img,sel.x,sel.y,sel.w,sel.h,0,0,c.width,c.height);dl(id,c,'_cropped')}}

// 6. Rotate
{const id='img-rotate';let a=0,fh=1,fv=1;
mk(id,`${PV(id)}<div class="opt"><button id="${id}-l">⟲ 90°</button><button id="${id}-r">⟳ 90°</button><button id="${id}-fh">⇋ Flip horizontal</button><button id="${id}-fv">⇅ Flip vertical</button><button id="${id}-z">Reset</button></div><div class="opt">${R(id,'a','Angle',-180,180,0)}<label>Fill <input type="color" id="${id}-bg" value="#ffffff"></label><label><input type="checkbox" id="${id}-tr" checked> Transparent corners</label></div><div class="opt">${F(id)}</div>${DLB(id)}`);
function render(){const s=IT[id];if(!s||!s.img)return;const im=s.img,w=im.naturalWidth,h=im.naturalHeight,r=a*Math.PI/180,c=$$(id,'cv'),x=c.getContext('2d');
  c.width=Math.round(Math.abs(w*Math.cos(r))+Math.abs(h*Math.sin(r)));c.height=Math.round(Math.abs(w*Math.sin(r))+Math.abs(h*Math.cos(r)));
  if(!$$(id,'tr').checked){x.fillStyle=$$(id,'bg').value;x.fillRect(0,0,c.width,c.height)}
  x.translate(c.width/2,c.height/2);x.rotate(r);x.scale(fh,fv);x.drawImage(im,-w/2,-h/2)}
const sync=()=>{$$(id,'a').value=a;$$(id,'av').textContent=a;render()};
const turn=d=>{a=((a+d+540)%360)-180;sync()};
single(id,()=>{a=0;fh=fv=1;sync()});
$$(id,'l').onclick=()=>turn(-90);$$(id,'r').onclick=()=>turn(90);$$(id,'fh').onclick=()=>{fh*=-1;render()};$$(id,'fv').onclick=()=>{fv*=-1;render()};$$(id,'z').onclick=()=>{a=0;fh=fv=1;sync()};
$$(id,'a').oninput=()=>{a=+$$(id,'a').value;render()};$$(id,'bg').oninput=render;$$(id,'tr').onchange=render;
$$(id,'go').onclick=()=>dl(id,$$(id,'cv'),'_rotated')}

// 7 & 8. Converters
function conv(id,types){
mk(id,`<div class="list" id="${id}-list"></div><div class="opt"><label>Convert to <select id="${id}-fmt">${types.map(t=>`<option value="${t[0]}">${t[1]}</option>`).join('')}</select></label>${R(id,'q','Quality',1,100,90)}<label>Fill transparency (JPG) <input type="color" id="${id}-bg" value="#ffffff"></label></div>${DLB(id,'Convert')}`,{multi:true});
IT[id]={files:[]};$$(id,'go').disabled=true;
bind(id,fs=>{fs=fs.filter(f=>f.type.startsWith('image/'));if(!fs.length)return status(id,'Please choose image files.','er');IT[id].files=fs;$$(id,'ui').hidden=false;
  $$(id,'list').innerHTML=fs.map(f=>`<div class="row"><span>🖼️</span><span class="n">${esc(f.name)}</span><small>${fmt(f.size)}</small></div>`).join('');$$(id,'go').disabled=false;status(id,'')});
$$(id,'go').onclick=async()=>{const fs=IT[id].files,t=$$(id,'fmt').value,q=$$(id,'q').value/100,bg=$$(id,'bg').value,res=[],btn=$$(id,'go');btn.disabled=true;
  try{for(let i=0;i<fs.length;i++){status(id,'Converting '+(i+1)+' of '+fs.length+'…');prog(id,i/fs.length);const im=await load(fs[i]),c=canvas(im.naturalWidth||800,im.naturalHeight||600);c.getContext('2d').drawImage(im,0,0,c.width,c.height);res.push([base(fs[i])+'.'+ext(t),await enc(c,t,q,bg)]);await tick()}
    if(res.length===1)await save(res[0][0],res[0][1],id);
    else{const z=new JSZip(),used={};res.forEach(r=>{let n=r[0],k=1;while(used[n])n=base({name:r[0]})+'_'+(k++)+'.'+ext(t);used[n]=1;z.file(n,r[1])});await save('converted_images.zip',await z.generateAsync({type:'blob'}),id)}}
  catch(e){status(id,e.message,'er')}prog(id);btn.disabled=false}}
conv('img-tojpg',[['image/jpeg','JPG']]);
conv('img-fromjpg',[['image/png','PNG'],['image/webp','WebP']]);

// 9. HTML to image
{const id='img-html';
mk(id,`<textarea id="${id}-src" rows="9" spellcheck="false">&lt;div style="padding:48px;font-family:Arial,sans-serif;background:linear-gradient(135deg,#15c7d4,#2869e9,#7448df);color:#fff"&gt;
  &lt;h1 style="margin:0 0 12px;font-size:44px"&gt;Hello, Doklume&lt;/h1&gt;
  &lt;p style="font-size:20px;margin:0"&gt;Edit this HTML and CSS, then press Render.&lt;/p&gt;
&lt;/div&gt;</textarea><div class="opt"><label>Width ${I(id,'w','800',80)} px</label><label>Height ${I(id,'h','',80)} px</label><label>Scale <select id="${id}-k"><option value="1">1×</option><option value="2" selected>2×</option><option value="3">3×</option></select></label><label>Background <input type="color" id="${id}-bg" value="#ffffff"></label><label><input type="checkbox" id="${id}-tr" checked> Transparent</label>${F(id)}</div><p class="hint">Leave height empty to size automatically. Only inline HTML and CSS render: external images, fonts and scripts are not loaded.</p>${DLB(id,'Render')} <button id="${id}-dl" disabled>Download</button><br><canvas class="pv" id="${id}-cv" hidden style="margin-top:14px"></canvas>`,{nodz:true});
IT[id]={file:{name:'html-image'}};
$$(id,'go').onclick=async()=>{const btn=$$(id,'go');btn.disabled=true;status(id,'Rendering…');
  try{const w=clamp(+$$(id,'w').value||800,50,4000),k=+$$(id,'k').value,doc=new DOMParser().parseFromString($$(id,'src').value,'text/html');
    doc.querySelectorAll('script,link,iframe,object,embed,meta,base').forEach(e=>e.remove());doc.querySelectorAll('*').forEach(e=>[...e.attributes].forEach(a=>{if(/^on/i.test(a.name))e.removeAttribute(a.name)}));
    const ser=new XMLSerializer(),inner=[...doc.head.querySelectorAll('style')].map(e=>ser.serializeToString(e)).join('')+[...doc.body.childNodes].map(n=>ser.serializeToString(n)).join('');
    let h=+$$(id,'h').value;if(!h){const m=document.createElement('div');m.style.cssText='position:fixed;left:-99999px;top:0;width:'+w+'px';m.innerHTML=inner;document.body.appendChild(m);h=Math.max(20,m.scrollHeight);m.remove()}
    h=clamp(h,20,8000);const bs=(doc.body.getAttribute('style')||'').replace(/"/g,"'");
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w*k}" height="${h*k}" viewBox="0 0 ${w} ${h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${w}px;height:${h}px;overflow:hidden;font-family:Arial,sans-serif;${bs}">${inner}</div></foreignObject></svg>`;
    const im=new Image();await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(new Error('The HTML could not be rendered. Check that it is valid.'));im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)});
    const c=$$(id,'cv');c.width=w*k;c.height=h*k;const x=c.getContext('2d');if(!$$(id,'tr').checked){x.fillStyle=$$(id,'bg').value;x.fillRect(0,0,c.width,c.height)}x.drawImage(im,0,0,c.width,c.height);
    c.hidden=false;$$(id,'dl').disabled=false;status(id,'Rendered '+c.width+'×'+c.height+' px.','ok')}catch(e){status(id,e.message,'er')}btn.disabled=false};
$$(id,'dl').onclick=()=>dl(id,$$(id,'cv'),'')}

// 10. Watermark
{const id='img-wm';let logo=null;
const P={c:[.5,.5],tl:[0,0],tr:[1,0],bl:[0,1],br:[1,1]};
mk(id,`${PV(id)}<div class="opt"><label>Type <select id="${id}-ty"><option value="t">Text</option><option value="i">Logo image</option></select></label><label>Position <select id="${id}-pos"><option value="c">Centre</option><option value="br">Bottom right</option><option value="bl">Bottom left</option><option value="tr">Top right</option><option value="tl">Top left</option><option value="tile">Tiled</option></select></label></div><div class="opt" id="${id}-tg"><input type="text" id="${id}-tx" value="© Your name" placeholder="Watermark text"><label>Colour <input type="color" id="${id}-co" value="#ffffff"></label></div><div class="opt" id="${id}-ig" hidden><label>Logo <input type="file" accept="image/*" id="${id}-lf"></label></div><div class="opt">${R(id,'sz','Size %',3,80,20)}${R(id,'op','Opacity',5,100,50)}${R(id,'ro','Rotate',-90,90,0)}</div><div class="opt">${F(id)}${R(id,'q','Quality',1,100,92)}</div>${DLB(id)}`);
function render(){const s=IT[id];if(!s||!s.img)return;const c=$$(id,'cv'),x=c.getContext('2d'),W=c.width=s.img.naturalWidth,H=c.height=s.img.naturalHeight;x.drawImage(s.img,0,0);
  const ty=$$(id,'ty').value,pos=$$(id,'pos').value,sz=+$$(id,'sz').value/100,txt=$$(id,'tx').value;let bw,bh,fs=0;
  x.globalAlpha=+$$(id,'op').value/100;
  if(ty==='t'){if(!txt)return;fs=Math.max(8,Math.round(Math.min(W,H)*sz*.5));x.font='700 '+fs+'px "Plus Jakarta Sans",Arial,sans-serif';bw=x.measureText(txt).width;bh=fs}
  else{if(!logo)return;bw=W*sz;bh=bw*logo.naturalHeight/logo.naturalWidth}
  const rot=+$$(id,'ro').value*Math.PI/180;
  const stamp=(cx,cy)=>{x.save();x.translate(cx,cy);x.rotate(rot);if(ty==='t'){x.font='700 '+fs+'px "Plus Jakarta Sans",Arial,sans-serif';x.fillStyle=$$(id,'co').value;x.textAlign='center';x.textBaseline='middle';x.shadowColor='rgba(0,0,0,.4)';x.shadowBlur=fs/10;x.fillText(txt,0,0)}else x.drawImage(logo,-bw/2,-bh/2,bw,bh);x.restore()};
  if(pos==='tile'){let r=0;for(let y=-H*.2;y<H*1.2;y+=bh*3.2,r++)for(let xx=-W*.2+(r%2)*bw;xx<W*1.2;xx+=bw*2)stamp(xx,y)}
  else{const m=Math.min(W,H)*.04,p=P[pos];stamp(m+bw/2+p[0]*(W-2*m-bw),m+bh/2+p[1]*(H-2*m-bh))}}
single(id,render);
$$(id,'ty').onchange=()=>{const t=$$(id,'ty').value==='t';$$(id,'tg').hidden=!t;$$(id,'ig').hidden=t;render()};
$$(id,'lf').onchange=async()=>{const f=$$(id,'lf').files[0];if(!f)return;try{logo=await load(f);render()}catch(e){status(id,e.message,'er')}};
['pos','tx','co','sz','op','ro'].forEach(k=>$$(id,k).addEventListener('input',render));
$$(id,'go').onclick=()=>{if($$(id,'ty').value==='i'&&!logo)return status(id,'Choose a logo image first.','er');dl(id,$$(id,'cv'),'_watermarked')}}

// 11. Blur face
{const id='img-blur';let RG=[],cur=null,mode=null,st;
mk(id,`<canvas class="pv" id="${id}-cv" style="touch-action:none;cursor:crosshair"></canvas><p class="hint" id="${id}-h">Drag over each face or area you want to hide. Changes apply to all areas at once.</p><div class="opt"><label>Effect <select id="${id}-e"><option value="blur">Blur</option><option value="pix">Pixelate</option></select></label><label>Shape <select id="${id}-s"><option value="o">Ellipse</option><option value="r">Rectangle</option></select></label>${R(id,'st','Strength',10,100,60)}</div><div class="opt"><button id="${id}-auto">Detect faces</button><button id="${id}-undo">Undo</button><button id="${id}-clr">Clear all</button></div><div class="opt">${F(id)}${R(id,'q','Quality',1,100,92)}</div>${DLB(id)}`);
const cv=$$(id,'cv');
function fx(x,src,r){const b=Math.max(3,Math.round(Math.min(r.w,r.h)*$$(id,'st').value/400)),sw=Math.max(1,Math.round(r.w/b)),sh=Math.max(1,Math.round(r.h/b)),t=canvas(sw,sh);t.getContext('2d').drawImage(src,r.x,r.y,r.w,r.h,0,0,sw,sh);
  x.save();x.beginPath();if($$(id,'s').value==='o')x.ellipse(r.x+r.w/2,r.y+r.h/2,r.w/2,r.h/2,0,0,7);else x.rect(r.x,r.y,r.w,r.h);x.clip();x.imageSmoothingEnabled=$$(id,'e').value==='blur';x.imageSmoothingQuality='high';x.drawImage(t,0,0,sw,sh,r.x,r.y,r.w,r.h);x.restore()}
function draw(){const s=IT[id],x=cv.getContext('2d');x.drawImage(s.img,0,0);RG.forEach(r=>fx(x,s.img,r));
  if(cur){x.save();x.setLineDash([8,6]);x.lineWidth=Math.max(2,cv.width/400);x.strokeStyle='#15c7d4';x.strokeRect(cur.x,cur.y,cur.w,cur.h);x.restore()}}
const pt=e=>{const r=cv.getBoundingClientRect();return{x:clamp((e.clientX-r.left)/r.width*cv.width,0,cv.width),y:clamp((e.clientY-r.top)/r.height*cv.height,0,cv.height)}};
single(id,img=>{RG=[];cur=null;cv.width=img.naturalWidth;cv.height=img.naturalHeight;draw()});
cv.onpointerdown=e=>{if(!IT[id]||!IT[id].img)return;cv.setPointerCapture(e.pointerId);st=pt(e);mode=1;cur={x:st.x,y:st.y,w:0,h:0}};
cv.onpointermove=e=>{if(!mode)return;const p=pt(e);cur={x:Math.min(st.x,p.x),y:Math.min(st.y,p.y),w:Math.abs(p.x-st.x),h:Math.abs(p.y-st.y)};draw()};
cv.onpointerup=cv.onpointercancel=()=>{if(!mode)return;mode=0;if(cur&&cur.w>6&&cur.h>6)RG.push(cur);cur=null;draw()};
['e','s','st'].forEach(k=>$$(id,k).addEventListener('input',()=>IT[id]&&IT[id].img&&draw()));
$$(id,'undo').onclick=()=>{if(!IT[id]||!IT[id].img)return;RG.pop();draw()};$$(id,'clr').onclick=()=>{if(!IT[id]||!IT[id].img)return;RG=[];draw()};
const auto=$$(id,'auto');
if(!('FaceDetector' in window)){auto.disabled=true;auto.title='Not supported by this browser';$$(id,'h').textContent='Drag over each face or area you want to hide. Automatic face detection is not available in this browser, so faces are selected by hand.'}
auto.onclick=async()=>{if(!IT[id]||!IT[id].img)return status(id,'Choose an image first.','er');try{const fs=await new FaceDetector({maxDetectedFaces:40}).detect(IT[id].img);if(!fs.length)return status(id,'No faces were detected. Select them by dragging.','er');
  fs.forEach(f=>{const b=f.boundingBox,px=b.width*.2,py=b.height*.25,x=Math.max(0,b.x-px),y=Math.max(0,b.y-py);RG.push({x,y,w:Math.min(cv.width-x,b.width+2*px),h:Math.min(cv.height-y,b.height+2*py)})});draw();status(id,fs.length+' face(s) selected.','ok')}catch(e){status(id,'Face detection failed here. Select faces by dragging.','er')}};
$$(id,'go').onclick=()=>{if(!RG.length)return status(id,'Select at least one area to blur first.','er');dl(id,cv,'_blurred')}}


// ===== DOCUMENT TOOLS (PDF section) =====
const DOCT=[
['doc-pdf2img','PDF to Images','Save every page as JPG or PNG.','🖼️'],
['doc-img2pdf','Images to PDF','Combine images into one PDF.','📸'],
['doc-organize','Organize PDF','Reorder, rotate and delete pages.','🗂️'],
['doc-pagenum','Add page numbers','Number the pages of any PDF.','🔢'],
['doc-pdfwm','Watermark PDF','Stamp text or a logo on every page.','💧'],
['doc-pdf2txt','PDF to Text','Extract the text from a PDF.','📝'],
['doc-word','Word to HTML/Text','Convert .docx to HTML, Markdown or text.','📄'],
['doc-md','Markdown ↔ HTML','Convert both ways with a live preview.','🔁'],
['doc-txt2pdf','Text to PDF','Turn plain text into a formatted PDF.','🖨️'],
['doc-sheet','Spreadsheet converter','Convert between XLSX, CSV and JSON.','📊'],
['doc-json','JSON / YAML tools','Format, validate and convert JSON and YAML.','🧾']];
EXTRA.push(...DOCT);
const card=t=>`<a class="card" href="#${t[0]}"><div class="i">${t[3]}</div><h3>${t[1]}</h3><p>${t[2]}</p></a>`;
const docCards=DOCT.map(card).join('');
document.querySelectorAll('[data-card-group="docs"]').forEach(el=>el.innerHTML=docCards);
document.querySelectorAll('#home [data-card-group="docs"]').forEach(el=>el.insertAdjacentHTML('beforeend','<a class="card view-all" data-category="pdf" href="#pdf"><div class="i">↗</div><h3>View all PDF tools</h3><p>Browse the complete PDF tool collection.</p></a>'));
const PDFA='application/pdf,.pdf';
const one=(id,cb,preserveButtonState=false)=>bind(id,async fs=>{const f=fs[0];if(!f)return;const go=$$(id,'go');if(go)go.disabled=true;$$(id,'ui').hidden=false;$$(id,'dz').textContent='✓ '+f.name+' · '+fmt(f.size)+' (click to change)';status(id,'');try{await cb(f);if(go&&!preserveButtonState)go.disabled=false}catch(e){if(go)go.disabled=true;status(id,e.message,'er')}});
const pdfDoc=async f=>pdfjsLib.getDocument({data:new Uint8Array(await f.arrayBuffer())}).promise;
const pdfB=b=>new Blob([b],{type:'application/pdf'});
const mv=(a,i,j)=>{if(j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]]};
const hexc=h=>{const n=parseInt(h.slice(1),16);return PDFLib.rgb((n>>16&255)/255,(n>>8&255)/255,(n&255)/255)};
const clean=h=>{const d=new DOMParser().parseFromString(h,'text/html');d.querySelectorAll('script,iframe,object,embed,link,meta,base,form').forEach(e=>e.remove());d.querySelectorAll('*').forEach(e=>[...e.attributes].forEach(a=>{if(/^on/i.test(a.name)||/^\s*javascript:/i.test(a.value))e.removeAttribute(a.name)}));return d.body.innerHTML};
const frows=(id,A)=>{$$(id,'list').innerHTML=A.map((f,i)=>`<div class="row"><span>📄</span><span class="n">${esc(f.name)}</span><small>${fmt(f.size)}</small><button data-a="u" data-i="${i}" ${i?'':'disabled'}>↑</button><button data-a="d" data-i="${i}" ${i<A.length-1?'':'disabled'}>↓</button><button data-a="x" data-i="${i}">✕</button></div>`).join('');$$(id,'go').disabled=!A.length};
const fclick=(id,A)=>{$$(id,'list').onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=+b.dataset.i;if(b.dataset.a==='x')A.splice(i,1);else mv(A,i,b.dataset.a==='u'?i-1:i+1);frows(id,A)}};
const place=(cx,cy,w,h,deg)=>{const t=deg*Math.PI/180,c=Math.cos(t),s=Math.sin(t);return{x:cx-(w/2*c-h/2*s),y:cy-(w/2*s+h/2*c)}};
const dlText=(id,text,name,type)=>save(name,new Blob([text],{type:type||'text/plain'}),id);
const TA=(id,k,rows,ph,ro)=>`<textarea class="mono" id="${id}-${k}" rows="${rows}" ${ro?'readonly':''} placeholder="${ph||''}" spellcheck="false"></textarea>`;

// 1. PDF to images
{const id='doc-pdf2img';let file;
mk(id,`<div class="opt">${F(id,'image/jpeg')}<label>Resolution <select id="${id}-sc"><option value="1">Low (72 dpi)</option><option value="2" selected>Medium (144 dpi)</option><option value="3">High (216 dpi)</option><option value="4">Very high (288 dpi)</option></select></label><label>Pages ${I(id,'pg','',110)}</label></div><p class="hint">Leave pages empty for all, or type a range such as 1-3, 5. Several pages download as a ZIP.</p>${DLB(id,'Convert')}`,{cat:'pdf',accept:PDFA});
one(id,f=>{file=f});
$$(id,'go').onclick=async()=>{const b=$$(id,'go');b.disabled=true;try{const doc=await pdfDoc(file),n=doc.numPages,txt=$$(id,'pg').value.trim(),sc=+$$(id,'sc').value,t=$$(id,'fmt').value,
  pgs=txt?parseRanges(txt,n).flatMap(r=>Array.from({length:r[1]-r[0]+1},(_,i)=>r[0]+i)):Array.from({length:n},(_,i)=>i+1),out=[];
  for(let k=0;k<pgs.length;k++){status(id,'Rendering page '+pgs[k]+' ('+(k+1)+' of '+pgs.length+')…');prog(id,k/pgs.length);const p=await doc.getPage(pgs[k]),v=p.getViewport({scale:sc}),c=canvas(v.width,v.height);
    await p.render({canvasContext:c.getContext('2d'),viewport:v,background:'#ffffff'}).promise;out.push([base(file)+'_page'+pgs[k]+'.'+ext(t),await enc(c,t,.92,'#fff')]);p.cleanup();await tick()}
  doc.destroy();if(out.length===1)await save(out[0][0],out[0][1],id);else{const z=new JSZip();out.forEach(o=>z.file(o[0],o[1]));await save(base(file)+'_images.zip',await z.generateAsync({type:'blob'}),id)}}
  catch(e){status(id,e.message,'er')}prog(id);b.disabled=false}}

// 2. Images to PDF
{const id='doc-img2pdf',A=[];
mk(id,`<div class="list" id="${id}-list"></div><div class="opt"><label>Page size <select id="${id}-ps"><option value="fit">Fit to image</option><option value="a4">A4</option><option value="letter">Letter</option></select></label>${R(id,'m','Margin (pt)',0,72,24)}</div>${DLB(id,'Create PDF')}`,{multi:true,cat:'pdf'});
bind(id,fs=>{fs=fs.filter(f=>f.type.startsWith('image/'));if(!fs.length)return status(id,'Please choose image files.','er');A.push(...fs);$$(id,'ui').hidden=false;frows(id,A);status(id,'')});fclick(id,A);
$$(id,'go').onclick=async()=>{const b=$$(id,'go');b.disabled=true;try{const out=await PDFLib.PDFDocument.create(),ps=$$(id,'ps').value,m=+$$(id,'m').value;
  for(let i=0;i<A.length;i++){status(id,'Adding image '+(i+1)+' of '+A.length+'…');prog(id,i/A.length);const f=A[i],bytes=new Uint8Array(await f.arrayBuffer());let img;
    if(f.type==='image/jpeg')img=await out.embedJpg(bytes);else if(f.type==='image/png')img=await out.embedPng(bytes);
    else{const im=await load(f),c=canvas(im.naturalWidth,im.naturalHeight);c.getContext('2d').drawImage(im,0,0);img=await out.embedPng(new Uint8Array(await(await blob(c,'image/png')).arrayBuffer()))}
    const iw=img.width,ih=img.height;let W,H;if(ps==='fit'){W=iw*.75+2*m;H=ih*.75+2*m}else{[W,H]=ps==='a4'?[595.28,841.89]:[612,792];if(iw>ih)[W,H]=[H,W]}
    const k=Math.min((W-2*m)/iw,(H-2*m)/ih,ps==='fit'?.75:1e9),w=iw*k,h=ih*k;out.addPage([W,H]).drawImage(img,{x:(W-w)/2,y:(H-h)/2,width:w,height:h});await tick()}
  await save('images.pdf',pdfB(await out.save()),id)}catch(e){status(id,e.message,'er')}prog(id);b.disabled=!A.length}}

// 3. Organize PDF
{const id='doc-organize';let src,pg=[],th=[];
mk(id,`<div class="thw" id="${id}-g"></div>${DLB(id,'Save PDF')}`,{cat:'pdf',accept:PDFA});
const draw=()=>{$$(id,'g').innerHTML=pg.map((p,k)=>`<div class="th${p.x?' del':''}"><div class="tp"><img src="${th[p.i]}" style="transform:rotate(${p.r}deg)"></div><small>${k+1}${p.x?' (removed)':''}</small><div class="tb"><button data-a="l" data-k="${k}" title="Rotate left">⟲</button><button data-a="r" data-k="${k}" title="Rotate right">⟳</button><button data-a="L" data-k="${k}" title="Move earlier">←</button><button data-a="R" data-k="${k}" title="Move later">→</button><button data-a="x" data-k="${k}" title="Remove or restore">✕</button></div></div>`).join('')};
one(id,async f=>{src=f;status(id,'Rendering pages…');const doc=await pdfDoc(f),n=doc.numPages;pg=[];th=[];
  for(let i=1;i<=n;i++){const p=await doc.getPage(i),v=p.getViewport({scale:.3}),c=canvas(v.width,v.height);await p.render({canvasContext:c.getContext('2d'),viewport:v,background:'#ffffff'}).promise;th.push(c.toDataURL('image/jpeg',.7));pg.push({i:i-1,r:0,x:0});p.cleanup();if(i%4===0)await tick()}
  doc.destroy();draw();status(id,n+' pages. Use the buttons under each page.')});
$$(id,'g').onclick=e=>{const b=e.target.closest('button');if(!b)return;const k=+b.dataset.k,a=b.dataset.a,p=pg[k];
  if(a==='l')p.r=(p.r+270)%360;else if(a==='r')p.r=(p.r+90)%360;else if(a==='L')mv(pg,k,k-1);else if(a==='R')mv(pg,k,k+1);else p.x=!p.x;draw()};
$$(id,'go').onclick=async()=>{const keep=pg.filter(p=>!p.x);if(!keep.length)return status(id,'Keep at least one page.','er');const b=$$(id,'go');b.disabled=true;
  try{const s=await PDFLib.PDFDocument.load(new Uint8Array(await src.arrayBuffer()),{ignoreEncryption:true}),out=await PDFLib.PDFDocument.create();
    for(const p of keep){const [c]=await out.copyPages(s,[p.i]);c.setRotation(PDFLib.degrees((c.getRotation().angle+p.r)%360));out.addPage(c)}
    await save(base(src)+'_organized.pdf',pdfB(await out.save()),id)}catch(e){status(id,e.message,'er')}b.disabled=false}}

// 4. Page numbers
{const id='doc-pagenum',f0={};
mk(id,`<div class="opt"><label>Position <select id="${id}-pos"><option value="bc">Bottom centre</option><option value="br">Bottom right</option><option value="bl">Bottom left</option><option value="tc">Top centre</option><option value="tr">Top right</option><option value="tl">Top left</option></select></label><label>Format <select id="${id}-fm"><option value="{n}">1</option><option value="Page {n}">Page 1</option><option value="Page {n} of {N}">Page 1 of N</option><option value="{n} / {N}">1 / N</option></select></label><label>Start at ${I(id,'st','1',60)}</label></div><div class="opt">${R(id,'sz','Size',8,24,11)}<label><input type="checkbox" id="${id}-sk"> Skip first page</label></div>${DLB(id,'Add numbers')}`,{cat:'pdf',accept:PDFA});
one(id,f=>{f0.f=f});
$$(id,'go').onclick=async()=>{const b=$$(id,'go');b.disabled=true;try{const d=await PDFLib.PDFDocument.load(new Uint8Array(await f0.f.arrayBuffer()),{ignoreEncryption:true}),font=await d.embedFont(PDFLib.StandardFonts.Helvetica),ps=d.getPages(),N=ps.length,pos=$$(id,'pos').value,sz=+$$(id,'sz').value,st=parseInt($$(id,'st').value)||1,sk=$$(id,'sk').checked;
  ps.forEach((p,i)=>{if(sk&&i===0)return;const {width:W,height:H}=p.getSize(),t=$$(id,'fm').value.replace('{n}',st+i-(sk?1:0)).replace('{N}',N),tw=font.widthOfTextAtSize(t,sz),x=pos[1]==='c'?(W-tw)/2:pos[1]==='r'?W-tw-30:30,y=pos[0]==='b'?26:H-26-sz;p.drawText(t,{x,y,size:sz,font,color:PDFLib.rgb(.2,.2,.2)})});
  await save(base(f0.f)+'_numbered.pdf',pdfB(await d.save()),id)}catch(e){status(id,e.message,'er')}b.disabled=false}}

// 5. Watermark PDF
{const id='doc-pdfwm',s0={};
mk(id,`<div class="opt"><input type="text" id="${id}-tx" value="CONFIDENTIAL"><label>Colour <input type="color" id="${id}-co" value="#888888"></label><label>Logo (optional) <input type="file" accept="image/*" id="${id}-lf"></label></div><div class="opt">${R(id,'sz','Size',12,160,60)}${R(id,'op','Opacity',5,100,30)}${R(id,'ro','Rotate',-90,90,45)}<label>Layout <select id="${id}-ly"><option value="c">Centre</option><option value="t">Tiled</option></select></label></div>${DLB(id,'Add watermark')}`,{cat:'pdf',accept:PDFA});
one(id,f=>{s0.f=f});
$$(id,'go').onclick=async()=>{const b=$$(id,'go');b.disabled=true;try{const d=await PDFLib.PDFDocument.load(new Uint8Array(await s0.f.arrayBuffer()),{ignoreEncryption:true}),font=await d.embedFont(PDFLib.StandardFonts.HelveticaBold),sz=+$$(id,'sz').value,op=$$(id,'op').value/100,ro=+$$(id,'ro').value,tx=$$(id,'tx').value,lf=$$(id,'lf').files[0];let logo;
  if(lf){const im=await load(lf),c=canvas(im.naturalWidth,im.naturalHeight);c.getContext('2d').drawImage(im,0,0);logo=await d.embedPng(new Uint8Array(await(await blob(c,'image/png')).arrayBuffer()))}
  if(!lf&&!tx.trim())throw new Error('Enter watermark text or choose a logo.');
  for(const p of d.getPages()){const {width:W,height:H}=p.getSize();let bw,bh;if(logo){bw=Math.min(W,H)*sz/160*1.2;bh=bw*logo.height/logo.width}else{bw=font.widthOfTextAtSize(tx,sz);bh=sz}
    const stamp=(cx,cy)=>{const q=place(cx,cy,bw,bh,ro);if(logo)p.drawImage(logo,{x:q.x,y:q.y,width:bw,height:bh,rotate:PDFLib.degrees(ro),opacity:op});else p.drawText(tx,{x:q.x,y:q.y-bh*.15,size:sz,font,color:hexc($$(id,'co').value),opacity:op,rotate:PDFLib.degrees(ro)})};
    if($$(id,'ly').value==='c')stamp(W/2,H/2);else{let r=0;for(let y=bh;y<H+bh;y+=bh*4,r++)for(let x=bw/2+(r%2)*bw;x<W+bw;x+=bw*2)stamp(x,y)}}
  await save(base(s0.f)+'_watermarked.pdf',pdfB(await d.save()),id)}catch(e){status(id,/WinAnsi|encode/i.test(e.message)?'This text has characters the PDF font cannot draw. Use a logo image for other scripts.':e.message,'er')}b.disabled=false}}

// 6. PDF to text
{const id='doc-pdf2txt';
mk(id,`<div class="opt"><label><input type="checkbox" id="${id}-sep" checked> Mark page breaks</label></div>${TA(id,'o',12,'Extracted text appears here',1)}<div class="opt" style="margin-top:12px"><button class="p" id="${id}-go" disabled>Download .txt</button><button id="${id}-cp">Copy</button></div>`,{cat:'pdf',accept:PDFA});
let name='text';const run=async f=>{name=base(f);status(id,'Extracting…');const doc=await pdfDoc(f);let all='';
  for(let i=1;i<=doc.numPages;i++){const p=await doc.getPage(i),tc=await p.getTextContent();let s='',ly=null;for(const it of tc.items){if(ly!==null&&Math.abs(it.transform[5]-ly)>2&&!s.endsWith('\n'))s+='\n';s+=it.str;if(it.hasEOL)s+='\n';ly=it.transform[5]}
    all+=($$(id,'sep').checked&&i>1?'\n\n--- Page '+i+' ---\n\n':'')+s.trim();prog(id,i/doc.numPages);if(i%5===0)await tick()}
  doc.destroy();prog(id);$$(id,'o').value=all;$$(id,'go').disabled=!all.trim();
  status(id,all.trim().length<10?'No text found. This PDF may be a scan made of images, which needs OCR.':all.length+' characters extracted.',all.trim().length<10?'er':'ok')};
let cur;one(id,f=>{cur=f;return run(f)},true);$$(id,'sep').onchange=()=>cur&&run(cur);
$$(id,'go').onclick=()=>dlText(id,$$(id,'o').value,name+'.txt');$$(id,'cp').onclick=()=>copy($$(id,'o').value,id)}

// 7. Word to HTML / Markdown / text
{const id='doc-word';let f0,html='',txt='';
mk(id,`<div class="opt"><label>Output <select id="${id}-fm"><option value="html">HTML</option><option value="md">Markdown</option><option value="txt">Plain text</option></select></label></div>${TA(id,'o',12,'Converted text appears here',1)}<div class="opt" style="margin-top:12px"><button class="p" id="${id}-go" disabled>Download</button><button id="${id}-cp">Copy</button></div>`,{cat:'pdf',accept:'.docx'});
const show=()=>{const t=$$(id,'fm').value;$$(id,'o').value=t==='html'?html:t==='md'?new TurndownService({headingStyle:'atx',codeBlockStyle:'fenced'}).turndown(html):txt;$$(id,'go').disabled=!$$(id,'o').value};
one(id,async f=>{f0=f;if(!/\.docx$/i.test(f.name))throw new Error('Please choose a .docx file. Older .doc files are not supported.');status(id,'Converting…');const ab=await f.arrayBuffer(),r=await mammoth.convertToHtml({arrayBuffer:ab});html=r.value;txt=(await mammoth.extractRawText({arrayBuffer:ab})).value;show();status(id,r.messages.length?'Converted. Some formatting could not be kept.':'Converted.','ok')},true);
$$(id,'fm').onchange=()=>f0&&show();
$$(id,'go').onclick=()=>{const t=$$(id,'fm').value,v=$$(id,'o').value;dlText(id,t==='html'?'<!DOCTYPE html><html><head><meta charset="utf-8"><title>'+esc(base(f0))+'</title></head><body>'+v+'</body></html>':v,base(f0)+'.'+t,t==='html'?'text/html':'text/plain')};
$$(id,'cp').onclick=()=>copy($$(id,'o').value,id)}

// 8. Markdown <-> HTML
{const id='doc-md';
mk(id,`<div class="opt"><label>Direction <select id="${id}-d"><option value="m">Markdown → HTML</option><option value="h">HTML → Markdown</option></select></label></div><div class="cols">${TA(id,'i',12,'Type or paste here')}${TA(id,'o',12,'Result',1)}</div><div class="prev" id="${id}-pv"></div><div class="opt" style="margin-top:12px"><button class="p" id="${id}-go">Download</button><button id="${id}-cp">Copy result</button></div>`,{cat:'pdf',nodz:true});
$$(id,'i').value='# Hello\n\nWrite **Markdown** here and see the result.\n\n- Item one\n- Item two\n';
const run=()=>{const m=$$(id,'d').value==='m',v=$$(id,'i').value;try{const h=m?marked.parse(v,{mangle:false,headerIds:false}):v;$$(id,'o').value=m?h:new TurndownService({headingStyle:'atx',codeBlockStyle:'fenced'}).turndown(v);$$(id,'pv').innerHTML=clean(h);status(id,'')}catch(e){status(id,e.message,'er')}};
$$(id,'i').oninput=run;$$(id,'d').onchange=()=>{const o=$$(id,'o').value;$$(id,'i').value=o||$$(id,'i').value;run()};$('#'+id).addEventListener('toolready',run);
$$(id,'go').onclick=()=>{const m=$$(id,'d').value==='m';dlText(id,$$(id,'o').value,m?'document.html':'document.md',m?'text/html':'text/markdown')};$$(id,'cp').onclick=()=>copy($$(id,'o').value,id)}

// 9. Text to PDF
{const id='doc-txt2pdf';
mk(id,`${TA(id,'i',10,'Type or paste your text, or load a .txt file below')}<div class="opt"><label>Load file <input type="file" accept=".txt,.md,text/plain" id="${id}-lf"></label></div><div class="opt"><label>Font <select id="${id}-fo"><option value="Helvetica">Sans (Helvetica)</option><option value="TimesRoman">Serif (Times)</option><option value="Courier">Mono (Courier)</option></select></label><label>Page <select id="${id}-ps"><option value="a4">A4</option><option value="letter">Letter</option></select></label>${R(id,'sz','Size',8,24,12)}${R(id,'m','Margin',20,100,56)}</div>${DLB(id,'Create PDF')}`,{cat:'pdf',nodz:true});
$$(id,'lf').onchange=async()=>{const f=$$(id,'lf').files[0];if(f)$$(id,'i').value=await f.text()};
$$(id,'go').onclick=async()=>{const text=$$(id,'i').value;if(!text.trim())return status(id,'Enter some text first.','er');const b=$$(id,'go');b.disabled=true;
  try{const d=await PDFLib.PDFDocument.create(),font=await d.embedFont(PDFLib.StandardFonts[$$(id,'fo').value]),sz=+$$(id,'sz').value,m=+$$(id,'m').value,[W,H]=$$(id,'ps').value==='a4'?[595.28,841.89]:[612,792],lh=sz*1.35,mw=W-2*m;let bad=0;
    const ok=new Map(),fix=s=>[...s.replace(/\t/g,'    ')].map(c=>{if(!ok.has(c)){let g=1;try{font.encodeText(c)}catch(_){g=0}ok.set(c,g)}if(ok.get(c))return c;bad++;return '?'}).join('');
    let page=d.addPage([W,H]),y=H-m-sz;const line=s=>{if(y<m){page=d.addPage([W,H]);y=H-m-sz}if(s)page.drawText(s,{x:m,y,size:sz,font});y-=lh};
    for(const para of text.split(/\r?\n/)){const words=fix(para).split(' ');let cur='';
      for(let w of words){while(font.widthOfTextAtSize(w,sz)>mw){let k=w.length-1;while(k>1&&font.widthOfTextAtSize(w.slice(0,k),sz)>mw)k--;if(cur){line(cur);cur=''}line(w.slice(0,k));w=w.slice(k)}
        const t=cur?cur+' '+w:w;if(font.widthOfTextAtSize(t,sz)>mw){line(cur);cur=w}else cur=t}
      line(cur)}
    await save('text.pdf',pdfB(await d.save()),id);if(bad)status(id,'Saved. '+bad+' character(s) outside the standard Latin set were replaced with “?”.','ok')}catch(e){status(id,e.message,'er')}b.disabled=false}}

// 10. Spreadsheet converter
{const id='doc-sheet';let wb,nm;
mk(id,`<div class="opt"><label>Convert to <select id="${id}-fm"><option value="xlsx">XLSX</option><option value="csv">CSV</option><option value="json">JSON</option></select></label><label>Sheet <select id="${id}-sh"></select></label></div><p class="hint" id="${id}-i"></p>${DLB(id,'Convert')}`,{cat:'pdf',accept:'.xlsx,.xls,.csv,.tsv,.ods,.json'});
const info=()=>{const ws=wb.Sheets[$$(id,'sh').value],r=XLSX.utils.decode_range(ws['!ref']||'A1:A1');$$(id,'i').textContent=(r.e.r+1)+' rows × '+(r.e.c+1)+' columns. CSV and JSON use the selected sheet; XLSX keeps all sheets.'};
one(id,async f=>{nm=base(f);if(/\.json$/i.test(f.name)){let j=JSON.parse(await f.text());if(!Array.isArray(j))j=[j];wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,Array.isArray(j[0])?XLSX.utils.aoa_to_sheet(j):XLSX.utils.json_to_sheet(j),'Sheet1')}else wb=XLSX.read(await f.arrayBuffer(),{type:'array'});
  $$(id,'sh').innerHTML=wb.SheetNames.map(n=>`<option>${esc(n)}</option>`).join('');info()});
$$(id,'sh').onchange=()=>wb&&info();
$$(id,'go').onclick=async()=>{try{const t=$$(id,'fm').value,ws=wb.Sheets[$$(id,'sh').value];
  if(t==='xlsx')await save(nm+'.xlsx',new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),id);
  else if(t==='csv')await dlText(id,'\ufeff'+XLSX.utils.sheet_to_csv(ws),nm+'.csv','text/csv');
  else await dlText(id,JSON.stringify(XLSX.utils.sheet_to_json(ws,{defval:''}),null,2),nm+'.json','application/json')}catch(e){status(id,e.message,'er')}}}

// 11. JSON / YAML tools
{const id='doc-json';
mk(id,`${TA(id,'i',14,'Paste JSON or YAML here')}<div class="opt" style="margin-top:12px"><label>Indent <select id="${id}-ind"><option value="2">2 spaces</option><option value="4">4 spaces</option><option value="t">Tab</option></select></label><label><input type="checkbox" id="${id}-so"> Sort keys</label></div><div class="chips"><button data-a="fmt">Format JSON</button><button data-a="min">Minify</button><button data-a="j2y">JSON → YAML</button><button data-a="y2j">YAML → JSON</button><button data-a="val">Validate</button><button data-a="cp">Copy</button><button data-a="dl">Download</button></div>`,{cat:'pdf',nodz:true});
const A=$$(id,'i'),sortK=v=>Array.isArray(v)?v.map(sortK):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sortK(v[k])])):v;
const ind=()=>{const v=$$(id,'ind').value;return v==='t'?'\t':+v};
const pj=()=>{const v=JSON.parse(A.value);return $$(id,'so').checked?sortK(v):v};
document.querySelector('#'+id+' .chips').onclick=e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
  try{if(a==='fmt'){A.value=JSON.stringify(pj(),null,ind());status(id,'Formatted.','ok')}
    else if(a==='min'){A.value=JSON.stringify(pj());status(id,'Minified.','ok')}
    else if(a==='j2y'){A.value=jsyaml.dump(pj(),{indent:2,lineWidth:-1});status(id,'Converted to YAML.','ok')}
    else if(a==='y2j'){const v=jsyaml.load(A.value);A.value=JSON.stringify($$(id,'so').checked?sortK(v):v,null,ind());status(id,'Converted to JSON.','ok')}
    else if(a==='val'){let ok='JSON';try{JSON.parse(A.value)}catch(_){try{jsyaml.load(A.value);ok='YAML'}catch(e2){throw new Error('Not valid JSON or YAML: '+e2.message.split('\n')[0])}}status(id,'Valid '+ok+'.','ok')}
    else if(a==='cp')copy(A.value,id);else dlText(id,A.value,'data.txt')}catch(err){status(id,'Error: '+err.message.split('\n')[0],'er')}}}


// ===== AUDIO & VIDEO TOOLS =====
const AVT=[
['av-convert','Convert audio','MP3 or WAV from almost any audio file.','🎵','Audio'],
['av-extract','Extract audio from video','Save a video’s soundtrack as MP3 or WAV.','🎞️','Audio'],
['av-trim','Trim audio','Drag on the waveform to cut a clip.','✂️','Audio'],
['av-merge','Merge audio','Join several clips into one file.','🧷','Audio'],
['av-fx','Speed, volume & fades','Change tempo and loudness, add fades.','🎚️','Audio'],
['av-rec','Voice recorder','Record from your microphone.','🎙️','Audio'],
['av-gif','Video to GIF','Turn a video clip into an animated GIF.','🎬','Video'],
['av-vtrim','Trim video','Cut a video to the part you need.','🎞️','Video'],
['av-vcomp','Compress & resize video','Lower the dimensions and bitrate.','📉','Video'],
['av-mute','Mute video','Remove the audio track.','🔇','Video'],
['av-frame','Capture frame','Save any video frame as an image.','📷','Video'],
['av-screen','Screen recorder','Record your screen to a video file.','🖥️','Video']];
EXTRA.push(...AVT);
const avCards=['Audio','Video'].map(c=>'<div class="gl">'+c+'</div><div class="grid">'+AVT.filter(t=>t[4]===c).map(card).join('')+'</div>').join('');
document.querySelectorAll('[data-card-group="av"]').forEach(el=>el.innerHTML=avCards);
document.querySelectorAll('#home [data-card-group="av"]').forEach(el=>el.lastElementChild.insertAdjacentHTML('beforeend','<a class="card view-all" data-category="av" href="#av"><div class="i">↗</div><h3>View all audio &amp; video tools</h3><p>Browse the complete media tool collection.</p></a>'));
const AUD='audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.opus,.webm',VID='video/*,.mp4,.webm,.mov,.mkv';
const dur=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const once=(el,ev)=>new Promise((resolve,reject)=>{
  const cleanup=()=>el.removeEventListener('error',onError);
  const onEvent=event=>{cleanup();resolve(event)};
  const onError=()=>{el.removeEventListener(ev,onEvent);reject(new Error('The media file could not be loaded or seeked.'))};
  el.addEventListener(ev,onEvent,{once:true});
  if(ev!=='error')el.addEventListener('error',onError,{once:true});
});
let AC;const actx=()=>AC||(AC=new(window.AudioContext||window.webkitAudioContext)());
async function decode(f){try{return await actx().decodeAudioData(await f.arrayBuffer())}catch(e){throw new Error('Your browser could not decode the audio in this file.')}}
function wav(b){const ch=b.numberOfChannels,n=b.length,len=n*ch*2,v=new DataView(new ArrayBuffer(44+len)),w=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
  w(0,'RIFF');v.setUint32(4,36+len,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,ch,true);v.setUint32(24,b.sampleRate,true);v.setUint32(28,b.sampleRate*ch*2,true);v.setUint16(32,ch*2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,len,true);
  const D=[];for(let c=0;c<ch;c++)D.push(b.getChannelData(c));let o=44;for(let i=0;i<n;i++)for(let c=0;c<ch;c++){const s=clamp(D[c][i],-1,1);v.setInt16(o,s<0?s*32768:s*32767,true);o+=2}return new Blob([v],{type:'audio/wav'})}
async function mp3(b,kbps){if(typeof lamejs==='undefined')throw new Error('The MP3 encoder could not be loaded. Choose WAV instead.');const ch=Math.min(2,b.numberOfChannels),e=new lamejs.Mp3Encoder(ch,b.sampleRate,kbps),parts=[],cv=c=>{const f=b.getChannelData(c),o=new Int16Array(f.length);for(let i=0;i<f.length;i++){const s=clamp(f[i],-1,1);o[i]=s<0?s*32768:s*32767}return o},L=cv(0),Rr=ch>1?cv(1):null,B=1152;
  for(let i=0;i<L.length;i+=B){const d=ch>1?e.encodeBuffer(L.subarray(i,i+B),Rr.subarray(i,i+B)):e.encodeBuffer(L.subarray(i,i+B));if(d.length)parts.push(new Uint8Array(d));if((i/B)%300===0)await tick()}
  const z=e.flush();if(z.length)parts.push(new Uint8Array(z));return new Blob(parts,{type:'audio/mpeg'})}
const AOUT=id=>`<label>Output <select id="${id}-fmt"><option value="mp3">MP3</option><option value="wav">WAV</option></select></label><label>MP3 bitrate <select id="${id}-br"><option>128</option><option selected>192</option><option>256</option><option>320</option></select> kbps</label>`;
async function aexp(id,buf,name){const t=$$(id,'fmt').value;status(id,'Encoding '+t.toUpperCase()+'…');await tick();const b=t==='wav'?wav(buf):await mp3(buf,+$$(id,'br').value);await save(name+'.'+t,b,id)}
function slice(b,s,e){const a=Math.floor(s*b.sampleRate),z=Math.min(b.length,Math.floor(e*b.sampleRate)),o=actx().createBuffer(b.numberOfChannels,Math.max(1,z-a),b.sampleRate);for(let c=0;c<b.numberOfChannels;c++)o.copyToChannel(b.getChannelData(c).subarray(a,z),c);return o}

// 1 & 2. Convert audio / Extract audio
function aconv(id,accept,verb){
mk(id,`<audio id="${id}-pl" controls style="width:100%;margin-bottom:12px"></audio><div class="opt">${AOUT(id)}</div>${DLB(id,verb)}`,{cat:'av',accept});let f,b;
one(id,async x=>{f=x;b=null;$$(id,'go').disabled=true;status(id,'Reading audio…');setPreviewSource($$(id,'pl'),x);b=await decode(x);$$(id,'go').disabled=false;status(id,'Ready: '+dur(b.duration)+', '+b.numberOfChannels+' channel(s), '+b.sampleRate+' Hz.','ok')});
$$(id,'go').onclick=async()=>{const k=$$(id,'go');k.disabled=true;try{await aexp(id,b,base(f))}catch(e){status(id,e.message,'er')}k.disabled=false}}
aconv('av-convert',AUD,'Convert');aconv('av-extract',VID+',audio/*','Extract audio');

// 3. Trim audio
{const id='av-trim';let f,b,s=0,e=1,mode,src;
mk(id,`<canvas class="pv" id="${id}-cv" width="900" height="160" style="width:100%;max-height:none;touch-action:none;cursor:ew-resize"></canvas><p class="hint">Drag on the waveform to select the part to keep.</p><div class="opt"><label>Start ${I(id,'s','0',80)} s</label><label>End ${I(id,'e','0',80)} s</label><button id="${id}-pp">▶ Play selection</button></div><div class="opt">${AOUT(id)}</div>${DLB(id,'Trim &amp; download')}`,{cat:'av',accept:AUD});
const cv=$$(id,'cv'),draw=()=>{const x=cv.getContext('2d'),W=cv.width,H=cv.height,d=b.getChannelData(0),step=Math.ceil(d.length/W);x.clearRect(0,0,W,H);x.fillStyle='#10152a';x.fillRect(0,0,W,H);x.fillStyle='#15c7d4';
  for(let i=0;i<W;i++){let mn=1,mx=-1;for(let j=0;j<step;j++){const v=d[i*step+j]||0;if(v<mn)mn=v;if(v>mx)mx=v}x.fillRect(i,(1+mn)*H/2,1,Math.max(1,(mx-mn)*H/2))}
  x.fillStyle='rgba(0,0,0,.6)';x.fillRect(0,0,s/b.duration*W,H);x.fillRect(e/b.duration*W,0,W,H);x.fillStyle='#fff';x.fillRect(s/b.duration*W,0,2,H);x.fillRect(e/b.duration*W-2,0,2,H);
  if(document.activeElement!==$$(id,'s'))$$(id,'s').value=s.toFixed(2);if(document.activeElement!==$$(id,'e'))$$(id,'e').value=e.toFixed(2)};
const pt=ev=>{const r=cv.getBoundingClientRect();return clamp((ev.clientX-r.left)/r.width,0,1)*b.duration};
one(id,async x=>{f=x;status(id,'Reading audio…');b=await decode(x);s=0;e=b.duration;draw();status(id,'Duration '+dur(b.duration)+'.','ok')});
cv.onpointerdown=ev=>{if(!b)return;cv.setPointerCapture(ev.pointerId);mode=pt(ev);s=mode;e=mode;draw()};
cv.onpointermove=ev=>{if(mode==null)return;const p=pt(ev);s=Math.min(mode,p);e=Math.max(mode,p);draw()};
cv.onpointerup=cv.onpointercancel=()=>{mode=null;if(e-s<.05){s=0;e=b.duration;draw()}};
const nin=()=>{if(!b)return;s=clamp(+$$(id,'s').value||0,0,b.duration);e=clamp(+$$(id,'e').value||0,0,b.duration);if(e<s)[s,e]=[e,s];draw()};$$(id,'s').oninput=nin;$$(id,'e').oninput=nin;
$$(id,'pp').onclick=()=>{if(src){try{src.stop()}catch(_){}src=null;$$(id,'pp').textContent='▶ Play selection';return}src=actx().createBufferSource();src.buffer=b;src.connect(actx().destination);src.onended=()=>{src=null;$$(id,'pp').textContent='▶ Play selection'};src.start(0,s,e-s);$$(id,'pp').textContent='■ Stop'};
$$(id,'go').onclick=async()=>{try{if(e-s<.05)throw new Error('Select a longer part.');await aexp(id,slice(b,s,e),base(f)+'_trimmed')}catch(er){status(id,er.message,'er')}}}

// 4. Merge audio
{const id='av-merge',A=[];
mk(id,`<div class="list" id="${id}-list"></div><div class="opt">${AOUT(id)}</div>${DLB(id,'Merge')}`,{multi:true,cat:'av',accept:AUD});
bind(id,fs=>{fs=fs.filter(f=>f.type.startsWith('audio/')||/\.(mp3|wav|m4a|ogg|flac|aac|opus|webm)$/i.test(f.name));if(!fs.length)return status(id,'Please choose audio files.','er');A.push(...fs);$$(id,'ui').hidden=false;frows(id,A);status(id,'')});fclick(id,A);
$$(id,'go').onclick=async()=>{if(A.length<2)return status(id,'Add at least two audio files.','er');const k=$$(id,'go');k.disabled=true;
  try{const bs=[];for(let i=0;i<A.length;i++){status(id,'Reading '+(i+1)+' of '+A.length+'…');prog(id,i/A.length);bs.push(await decode(A[i]))}prog(id);
    const ch=Math.max(...bs.map(x=>x.numberOfChannels)),total=bs.reduce((a,x)=>a+x.length,0),out=actx().createBuffer(ch,total,bs[0].sampleRate);let off=0;
    for(const x of bs){for(let c=0;c<ch;c++)out.copyToChannel(x.getChannelData(Math.min(c,x.numberOfChannels-1)),c,off);off+=x.length}
    await aexp(id,out,'merged')}catch(e){status(id,e.message,'er')}prog(id);k.disabled=false}}

// 5. Speed, volume, fades
{const id='av-fx';let f,b;
mk(id,`<audio id="${id}-pl" controls style="width:100%;margin-bottom:12px"></audio><div class="opt">${R(id,'sp','Speed %',50,200,100)}${R(id,'vo','Volume %',0,300,100)}</div><div class="opt">${R(id,'fi','Fade in (s)',0,10,0)}${R(id,'fo','Fade out (s)',0,10,0)}<label><input type="checkbox" id="${id}-nm"> Normalize</label></div><p class="hint">Changing speed also changes pitch, like a record player.</p><div class="opt">${AOUT(id)}</div>${DLB(id,'Apply &amp; download')}`,{cat:'av',accept:AUD});
one(id,async x=>{f=x;setPreviewSource($$(id,'pl'),x);status(id,'Reading audio…');b=await decode(x);status(id,'Duration '+dur(b.duration)+'.','ok')});
$$(id,'go').onclick=async()=>{const k=$$(id,'go');k.disabled=true;try{const r=$$(id,'sp').value/100,v=$$(id,'vo').value/100,fi=+$$(id,'fi').value,fo=+$$(id,'fo').value,d=b.duration/r;status(id,'Processing…');await tick();
  const oc=new OfflineAudioContext(b.numberOfChannels,Math.ceil(b.length/r),b.sampleRate),s=oc.createBufferSource(),g=oc.createGain();s.buffer=b;s.playbackRate.value=r;s.connect(g);g.connect(oc.destination);
  if(fi>0){g.gain.setValueAtTime(0,0);g.gain.linearRampToValueAtTime(v,Math.min(fi,d))}else g.gain.setValueAtTime(v,0);
  if(fo>0){const t=Math.max(fi,d-fo);g.gain.setValueAtTime(v,t);g.gain.linearRampToValueAtTime(0,d)}
  s.start();const out=await oc.startRendering();
  if($$(id,'nm').checked){let p=0;for(let c=0;c<out.numberOfChannels;c++){const a=out.getChannelData(c);for(let i=0;i<a.length;i++)p=Math.max(p,Math.abs(a[i]))}if(p>0){const m=.98/p;for(let c=0;c<out.numberOfChannels;c++){const a=out.getChannelData(c);for(let i=0;i<a.length;i++)a[i]*=m}}}
  await aexp(id,out,base(f)+'_edited')}catch(e){status(id,e.message,'er')}k.disabled=false}}

// 6. Voice recorder
{const id='av-rec';let mr,stream,t0,tm,an,raf,blobRec;
mk(id,`<canvas class="pv" id="${id}-cv" width="600" height="60" style="width:100%"></canvas><div class="stats" style="grid-template-columns:1fr"><div><small>Recording time</small><b id="${id}-t">0:00</b></div></div><div class="opt"><button class="p" id="${id}-go">● Start recording</button></div><audio id="${id}-pl" controls hidden style="width:100%;margin:12px 0"></audio><div class="opt" id="${id}-ex" hidden>${AOUT(id)}<button id="${id}-sv">Download</button></div>`,{cat:'av',nodz:true});
IT[id]={file:{name:'recording'}};
const meter=()=>{const c=$$(id,'cv'),x=c.getContext('2d'),d=new Uint8Array(an.frequencyBinCount);an.getByteTimeDomainData(d);let p=0;for(const v of d)p=Math.max(p,Math.abs(v-128));x.fillStyle='#10152a';x.fillRect(0,0,c.width,c.height);x.fillStyle='#15c7d4';x.fillRect(0,0,p/128*c.width,c.height);raf=requestAnimationFrame(meter)};
$$(id,'go').onclick=async()=>{const k=$$(id,'go');
  if(mr&&mr.state==='recording'){k.disabled=true;mr.stop();return}
  let recordingStream;
  try{if(!navigator.mediaDevices||!window.MediaRecorder)throw new Error('Recording is not supported in this browser.');recordingStream=await navigator.mediaDevices.getUserMedia({audio:true});stream=recordingStream;
    const a=actx();await a.resume();an=a.createAnalyser();a.createMediaStreamSource(recordingStream).connect(an);
    const recordedChunks=[],recorder=new MediaRecorder(recordingStream);mr=recorder;recorder.ondataavailable=e=>e.data.size&&recordedChunks.push(e.data);
    recorder.onstop=()=>{clearInterval(tm);cancelAnimationFrame(raf);recordingStream.getTracks().forEach(t=>t.stop());if(stream===recordingStream)stream=null;if(mr===recorder)mr=null;blobRec=new Blob(recordedChunks,{type:recorder.mimeType});const p=$$(id,'pl');setPreviewSource(p,blobRec);p.hidden=false;$$(id,'ex').hidden=false;k.textContent='● Record again';k.disabled=false;status(id,'Recording finished.','ok')};
    recorder.start();t0=Date.now();tm=setInterval(()=>$$(id,'t').textContent=dur((Date.now()-t0)/1000),250);meter();k.textContent='■ Stop recording';status(id,'Recording…');$$(id,'pl').hidden=true;$$(id,'ex').hidden=true}
  catch(e){if(recordingStream)recordingStream.getTracks().forEach(t=>t.stop());if(stream===recordingStream)stream=null;if(mr&&mr.state==='inactive')mr=null;k.disabled=false;status(id,/denied|NotAllowed|Permission/i.test(e.name+e.message)?'Microphone access was blocked. Allow it in your browser, or open the artifact in its own tab.':e.message,'er')}};
$$(id,'sv').onclick=async()=>{const k=$$(id,'sv');k.disabled=true;try{await aexp(id,await decode(blobRec),'recording')}catch(e){status(id,e.message,'er')}k.disabled=false}}

// ---- Video helpers ----
async function seekTo(v,time){
  if(Math.abs(v.currentTime-time)<.001)return;
  const seeked=once(v,'seeked');
  v.currentTime=time;
  await seeked;
}
async function vload(f){
  const v=document.createElement('video'),url=URL.createObjectURL(f);
  v.preload='auto';v.playsInline=true;
  const loaded=once(v,'loadedmetadata');
  v.src=url;
  try{await loaded;return v}catch(e){URL.revokeObjectURL(url);throw new Error('Your browser could not load this video.')}
}
async function vproc(f,o,onp){
  const v=await vload(f),url=v.src;
  let stream,ac,mr;
  try{
    const D=v.duration,s=clamp(Number.isFinite(o.start)?o.start:0,0,D),e=Math.min(Number.isFinite(o.end)?o.end:D,D);
    if(!window.MediaRecorder)throw new Error('Video recording is not supported in this browser.');
    if(e-s<.2)throw new Error('Choose a longer range.');
    const vw=v.videoWidth,vh=v.videoHeight,w=Math.max(2,(o.width?Math.min(o.width,vw):vw)&~1),h=Math.max(2,Math.round(vh*w/vw)&~1),c=canvas(w,h),x=c.getContext('2d');
    await seekTo(v,s);
    stream=c.captureStream(30);
    if(!o.mute){
      try{
        ac=new(window.AudioContext||window.webkitAudioContext)();
        await ac.resume();
        const source=ac.createMediaElementSource(v),dest=ac.createMediaStreamDestination();
        source.connect(dest);dest.stream.getAudioTracks().forEach(track=>stream.addTrack(track));
      }catch(error){throw new Error('Could not preserve the video audio: '+error.message)}
    }
    const supported=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm','video/mp4'];
    const mime=typeof MediaRecorder.isTypeSupported==='function'?supported.find(type=>MediaRecorder.isTypeSupported(type)):undefined;
    const options={videoBitsPerSecond:o.bps||4e6};
    if(mime)options.mimeType=mime;
    mr=new MediaRecorder(stream,options);
    const outputType=mr.mimeType||mime||'video/webm',chunks=[];
    mr.ondataavailable=event=>event.data.size&&chunks.push(event.data);
    const done=new Promise((resolve,reject)=>{
      mr.addEventListener('stop',resolve,{once:true});
      mr.addEventListener('error',event=>reject(event.error||new Error('Video recording failed.')),{once:true});
    });
    mr.start(250);await v.play();
    await new Promise((resolve,reject)=>{
      let finished=false;
      const finish=error=>{if(finished)return;finished=true;error?reject(error):resolve()};
      const step=()=>{
        if(finished)return;
        try{
          x.drawImage(v,0,0,w,h);onp(clamp((v.currentTime-s)/(e-s),0,1));
          if(v.currentTime>=e||v.ended||v.paused&&v.currentTime>0&&!v.seeking){finish();return}
          if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(step);else requestAnimationFrame(step);
        }catch(error){finish(error)}
      };
      step();
    });
    v.pause();mr.stop();await done;
    return new Blob(chunks,{type:outputType.split(';')[0]});
  }finally{
    v.pause();
    if(mr&&mr.state!=='inactive'){
      try{mr.stop()}catch(error){console.error('Could not stop the video recorder during cleanup:',error)}
    }
    if(stream)stream.getTracks().forEach(track=>track.stop());
    if(ac&&ac.state!=='closed'){
      try{await ac.close()}catch(error){console.error('Could not close the video audio context:',error)}
    }
    URL.revokeObjectURL(url);
  }
}
const vext=b=>b.type.includes('mp4')?'mp4':'webm';
async function vrun(id,f,o,suf){const k=$$(id,'go');k.disabled=true;status(id,'Processing in real time. Keep this tab open…');prog(id,0);
  try{const b=await vproc(f,o,p=>{prog(id,p);status(id,'Processing… '+Math.round(p*100)+'%')});prog(id);await save(base(f)+suf+'.'+vext(b),b,id);return b}catch(e){status(id,e.message,'er');prog(id)}finally{k.disabled=false}}
const VP=id=>`<video class="pv" id="${id}-pl" controls playsinline style="max-height:360px"></video>`;
function vone(id,cb){one(id,async f=>{const p=$$(id,'pl'),loaded=once(p,'loadedmetadata');setPreviewSource(p,f);await loaded;if(cb)cb(f,p)})}

// 7. Video to GIF
function lzw(px){const CL=256,EOI=257;let size=9,next=258,dict=new Map(),bits=0,cur=0,buf=[];const blocks=[];
  const put=c=>{cur|=c<<bits;bits+=size;while(bits>=8){buf.push(cur&255);cur>>=8;bits-=8;if(buf.length===255){blocks.push(buf);buf=[]}}};
  put(CL);let pre=px[0];
  for(let i=1;i<px.length;i++){const k=px[i],key=(pre<<8)|k,c=dict.get(key);
    if(c===undefined){put(pre);if(next===4096){put(CL);dict.clear();next=258;size=9}else{if(next>=(1<<size))size++;dict.set(key,next++)}pre=k}else pre=c}
  put(pre);if(next>=(1<<size)&&size<12)size++;put(EOI);if(bits>0)buf.push(cur&255);if(buf.length)blocks.push(buf);return blocks}
const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
function quant(d,w,h){const o=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=(y*w+x)*4,t=(BAY[(y&3)*4+(x&3)]-7.5)/16;
  const r=clamp(Math.round((d[p]+t*51)/51),0,5),g=clamp(Math.round((d[p+1]+t*42.5)/42.5),0,6),b=clamp(Math.round((d[p+2]+t*51)/51),0,5);o[y*w+x]=r*42+g*6+b}return o}
function gif(frames,w,h,delay){const out=[],b=n=>out.push(n&255),s=t=>[...t].forEach(c=>out.push(c.charCodeAt(0)));
  s('GIF89a');b(w);b(w>>8);b(h);b(h>>8);b(0xF7);b(0);b(0);
  for(let i=0;i<256;i++){if(i<252){out.push(Math.floor(i/42)*51,Math.round(Math.floor((i%42)/6)*42.5),(i%6)*51)}else out.push(0,0,0)}
  out.push(0x21,0xFF,11);s('NETSCAPE2.0');out.push(3,1,0,0,0);
  for(const px of frames){out.push(0x21,0xF9,4,0,delay&255,delay>>8,0,0,0x2C,0,0,0,0,w&255,w>>8,h&255,h>>8,0,8);for(const bl of lzw(px)){out.push(bl.length);for(const v of bl)out.push(v)}out.push(0)}
  out.push(0x3B);return new Blob([new Uint8Array(out)],{type:'image/gif'})}
{const id='av-gif';let f,v;
mk(id,`${VP(id)}<div class="opt"><label>Start ${I(id,'s','0',70)} s</label><label>End ${I(id,'e','',70)} s</label><label>Frame rate <select id="${id}-fps"><option>5</option><option selected>10</option><option>15</option><option>20</option></select> fps</label><label>Width <select id="${id}-w"><option>240</option><option selected>320</option><option>480</option><option>640</option></select> px</label></div><p class="hint">Up to 15 seconds per GIF. GIFs are limited to 256 colours.</p>${DLB(id,'Create GIF')}<img id="${id}-out" hidden style="display:block;max-width:100%;margin-top:14px;border-radius:10px">`,{cat:'av',accept:VID});
vone(id,(x,p)=>{f=x;v=p;$$(id,'s').value='0';$$(id,'e').value=Math.min(5,p.duration).toFixed(1)});
$$(id,'go').onclick=async()=>{const k=$$(id,'go');k.disabled=true;try{const s=clamp(+$$(id,'s').value||0,0,v.duration),e=Math.min(+$$(id,'e').value||v.duration,v.duration,s+15),fps=+$$(id,'fps').value,w=+$$(id,'w').value,h=Math.max(2,Math.round(v.videoHeight*w/v.videoWidth)),n=Math.max(1,Math.floor((e-s)*fps)),c=canvas(w,h),x=c.getContext('2d',{willReadFrequently:true}),fr=[];
  if(e-s<.2)throw new Error('Choose a longer range.');
  for(let i=0;i<n;i++){await seekTo(v,Math.min(s+i/fps,v.duration-.01));x.drawImage(v,0,0,w,h);fr.push(quant(x.getImageData(0,0,w,h).data,w,h));status(id,'Capturing frame '+(i+1)+' of '+n+'…');prog(id,(i+1)/n);if(i%3===0)await tick()}
  status(id,'Encoding GIF…');await tick();const g=gif(fr,w,h,Math.round(100/fps)),im=$$(id,'out');setPreviewSource(im,g);im.hidden=false;prog(id);await save(base(f)+'.gif',g,id)}catch(er){status(id,er.message,'er');prog(id)}k.disabled=false}}

// 8. Trim video
{const id='av-vtrim';let f;
mk(id,`${VP(id)}<div class="trim-times"><label for="${id}-s">Start time <span>(seconds)</span><input type="number" id="${id}-s" min="0" step="0.01" value="0" disabled></label><label for="${id}-e">End time <span>(seconds)</span><input type="number" id="${id}-e" min="0" step="0.01" value="0" disabled></label></div><div class="trim-timeline"><div class="trim-track" aria-hidden="true"><span></span></div><input class="trim-range-input trim-start-range" id="${id}-sr" type="range" min="0" max="1" step="0.01" value="0" aria-label="Clip start time" disabled><input class="trim-range-input trim-end-range" id="${id}-er" type="range" min="0" max="1" step="0.01" value="1" aria-label="Clip end time" disabled><span class="trim-playhead" aria-hidden="true"></span></div><div class="trim-timeline-labels"><span>0:00</span><span id="${id}-duration">0:00</span></div><p class="hint">Drag either handle to choose the clip range, or enter exact times above. The clip is re-recorded in real time, so a 1-minute clip takes about a minute. Output is usually WebM.</p>${DLB(id,'Trim &amp; download')}`,{cat:'av',accept:VID});
const startField=$$(id,'s'),endField=$$(id,'e'),startRange=$$(id,'sr'),endRange=$$(id,'er'),timeline=$('#'+id+' .trim-timeline');
let start=0,end=0,duration=0;
const renderRange=(activeField)=>{
  if(activeField!==startField)startField.value=start.toFixed(2);
  if(activeField!==endField)endField.value=end.toFixed(2);
  startRange.value=String(start);endRange.value=String(end);
  timeline.style.setProperty('--range-start',(start/duration*100)+'%');
  timeline.style.setProperty('--range-end',(end/duration*100)+'%');
};
const setRange=(which,value,activeField)=>{
  if(!Number.isFinite(value)||!duration)return;
  const gap=Math.min(.05,duration);
  if(which==='start')start=clamp(value,0,Math.max(0,end-gap));
  else end=clamp(value,Math.min(duration,start+gap),duration);
  renderRange(activeField);
};
vone(id,(x,v)=>{
  f=x;duration=v.duration;start=0;end=duration;
  for(const input of [startField,endField,startRange,endRange]){input.disabled=false;input.max=String(duration)}
  $$(id,'duration').textContent=dur(duration);
  renderRange();
  v.ontimeupdate=()=>timeline.style.setProperty('--playhead',(v.currentTime/duration*100)+'%');
});
startRange.oninput=()=>setRange('start',Number(startRange.value));
endRange.oninput=()=>setRange('end',Number(endRange.value));
startField.oninput=()=>{if(startField.value!==''&&startField.validity.valid)setRange('start',Number(startField.value),startField)};
endField.oninput=()=>{if(endField.value!==''&&endField.validity.valid)setRange('end',Number(endField.value),endField)};
startField.onchange=()=>{if(startField.value===''||!startField.validity.valid)renderRange();else setRange('start',Number(startField.value))};
endField.onchange=()=>{if(endField.value===''||!endField.validity.valid)renderRange();else setRange('end',Number(endField.value))};
$$(id,'go').onclick=()=>vrun(id,f,{start,end,bps:5e6},'_trimmed')}

// 9. Compress & resize video
{const id='av-vcomp';let f,p;
mk(id,`${VP(id)}<div class="opt"><label>Width <select id="${id}-w"><option value="0">Original</option><option value="1280">1280 px</option><option value="854">854 px</option><option value="640" selected>640 px</option><option value="426">426 px</option></select></label><label>Quality <select id="${id}-q"><option value="4000000">High</option><option value="2000000">Medium</option><option value="900000" selected>Low</option><option value="450000">Very low</option></select></label></div><p class="hint" id="${id}-i">Processing runs in real time, so it takes about as long as the video lasts.</p>${DLB(id,'Compress &amp; download')}`,{cat:'av',accept:VID});
vone(id,(x,v)=>{f=x;p=v});
$$(id,'go').onclick=async()=>{const b=await vrun(id,f,{width:+$$(id,'w').value,bps:+$$(id,'q').value},'_compressed');if(b)$$(id,'i').textContent='Original '+fmt(f.size)+' → '+fmt(b.size)+(b.size<f.size?' ('+Math.round((1-b.size/f.size)*100)+'% smaller)':'. Not smaller: try a lower quality or width.')}}

// 10. Mute video
{const id='av-mute';let f;
mk(id,`${VP(id)}<p class="hint">The video is re-recorded without sound, in real time. Output is usually WebM.</p>${DLB(id,'Mute &amp; download')}`,{cat:'av',accept:VID});
vone(id,x=>{f=x});$$(id,'go').onclick=()=>vrun(id,f,{mute:true,bps:6e6},'_muted')}

// 11. Capture frame
{const id='av-frame';let f,p;
mk(id,`${VP(id)}<div class="opt"><button id="${id}-b">◀ Frame</button><button id="${id}-n">Frame ▶</button><button class="p" id="${id}-go">Capture this frame</button>${F(id)}</div><canvas class="pv" id="${id}-cv" hidden></canvas><button id="${id}-dl" hidden>Download image</button>`,{cat:'av',accept:VID});
vone(id,(x,v)=>{f=x;p=v;IT[id]={file:x}});
$$(id,'b').onclick=()=>{if(p){p.pause();p.currentTime=Math.max(0,p.currentTime-1/30)}};$$(id,'n').onclick=()=>{if(p){p.pause();p.currentTime=Math.min(p.duration,p.currentTime+1/30)}};
$$(id,'go').onclick=()=>{p.pause();const c=$$(id,'cv');c.width=p.videoWidth;c.height=p.videoHeight;c.getContext('2d').drawImage(p,0,0);c.hidden=false;$$(id,'dl').hidden=false;status(id,'Captured at '+p.currentTime.toFixed(2)+' s.','ok')};
$$(id,'dl').onclick=()=>dl(id,$$(id,'cv'),'_frame')}

// 12. Screen recorder
{const id='av-screen';let mr,st,t0,tm;
mk(id,`<div class="stats" style="grid-template-columns:1fr"><div><small>Recording time</small><b id="${id}-t">0:00</b></div></div><div class="opt"><label><input type="checkbox" id="${id}-au" checked> Capture audio when available</label><button class="p" id="${id}-go">● Start recording</button></div><video class="pv" id="${id}-pl" controls hidden></video><button id="${id}-dl" hidden>Download video</button>`,{cat:'av',nodz:true});
IT[id]={file:{name:'screen-recording'}};let out;
$$(id,'go').onclick=async()=>{const k=$$(id,'go');if(mr&&mr.state==='recording'){k.disabled=true;mr.stop();return}
  let captureStream;
  try{if(!navigator.mediaDevices||!navigator.mediaDevices.getDisplayMedia||!window.MediaRecorder)throw new Error('Screen recording is not supported in this browser.');
    captureStream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:$$(id,'au').checked});st=captureStream;
    const recordedChunks=[],types=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm','video/mp4'],mime=typeof MediaRecorder.isTypeSupported==='function'?types.find(t=>MediaRecorder.isTypeSupported(t)):undefined,recorder=mime?new MediaRecorder(captureStream,{mimeType:mime}):new MediaRecorder(captureStream);mr=recorder;
    recorder.ondataavailable=e=>e.data.size&&recordedChunks.push(e.data);
    recorder.onstop=()=>{clearInterval(tm);captureStream.getTracks().forEach(t=>t.stop());if(st===captureStream)st=null;if(mr===recorder)mr=null;out=new Blob(recordedChunks,{type:(recorder.mimeType||mime||'video/webm').split(';')[0]});const p=$$(id,'pl');setPreviewSource(p,out);p.hidden=false;$$(id,'dl').hidden=false;k.textContent='● Record again';k.disabled=false;status(id,'Recording finished ('+fmt(out.size)+').','ok')};
    captureStream.getVideoTracks()[0].onended=()=>{if(recorder.state==='recording'){k.disabled=true;recorder.stop()}};
    recorder.start(500);t0=Date.now();tm=setInterval(()=>$$(id,'t').textContent=dur((Date.now()-t0)/1000),250);k.textContent='■ Stop recording';status(id,'Recording…');$$(id,'pl').hidden=true;$$(id,'dl').hidden=true}
  catch(e){if(captureStream)captureStream.getTracks().forEach(t=>t.stop());if(st===captureStream)st=null;if(mr&&mr.state==='inactive')mr=null;k.disabled=false;status(id,/denied|NotAllowed|Permission/i.test(e.name+e.message)?'Screen capture was blocked or cancelled. If it keeps failing, open the artifact in its own tab.':e.message,'er')}};
$$(id,'dl').onclick=()=>save('screen-recording.'+vext(out),out,id)}


// ===== EXPERIENCE LAYER =====
{const RM=matchMedia('(prefers-reduced-motion:reduce)').matches,top=$('#top'),sheet=$('#sheet'),menu=$('.menu'),sp=$('.sp'),tabs=$('.tabs');
const H=$('#home');
const countCategoryCards=id=>{const heading=$('#cat-'+id);let count=0,node=heading&&heading.nextElementSibling;while(node&&node.tagName!=='H2'){count+=node.querySelectorAll('a.card:not(.view-all)').length;node=node.nextElementSibling}return count};
const updateToolCounts=()=>{const counts={pdf:countCategoryCards('pdf'),images:countCategoryCards('images'),utilities:countCategoryCards('utilities'),av:countCategoryCards('av')};
  document.querySelectorAll('[data-n]').forEach(e=>{const value=String(counts[e.dataset.n]||0);if(e.textContent!==value)e.textContent=value});
  const total=Object.values(counts).reduce((sum,n)=>sum+n,0),placeholder='Search '+total+' tools…';if($('#q').placeholder!==placeholder)$('#q').placeholder=placeholder};
updateToolCounts();new MutationObserver(updateToolCounts).observe(H,{childList:true,subtree:true});
document.addEventListener('contextmenu',e=>{if(!e.target.closest('input,textarea,select,[contenteditable="true"],a[download],audio[controls],video[controls]'))e.preventDefault()});
document.addEventListener('copy',e=>{if(!e.target.closest('input,textarea,[contenteditable="true"]'))e.preventDefault()});
document.addEventListener('dragstart',e=>{if(e.target.closest('.mark'))e.preventDefault()});
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.altKey&&['s','p'].includes(e.key.toLowerCase())&&!document.activeElement.closest('input,textarea,select,[contenteditable="true"]'))e.preventDefault()});

// Replace native emoji glyphs with the themed PNG artwork in assests/emoji.
{
const emojiImages={
'🧩':'puzzle-piece_1f9e9.png','✂️':'scissors_2702-fe0f.png','🗜️':'low-battery_1faab.png',
'✍️':'pencil_270f-fe0f.png','📏':'triangular-ruler_1f4d0.png','🔑':'key_1f511.png',
'🔳':'large-blue-square_1f7e6.png','🎬':'clapper-board_1f3ac.png','📄':'page-facing-up_1f4c4.png',
'🖼️':'artist-palette_1f3a8.png','🔍':'magnifying-glass-tilted-left_1f50d.png','🪄':'magic-wand_1fa84.png',
'🪪':'identification-card_1faaa.png','🔄':'counterclockwise-arrows-button_1f504.png',
'🟨':'large-yellow-square_1f7e8.png','🟧':'large-orange-square_1f7e7.png','🌐':'globe-showing-europe-africa_1f30d.png',
'💧':'droplet_1f4a7.png','🫥':'dotted-line-face_1fae5.png','🎵':'musical-keyboard_1f3b9.png',
'🎞️':'clapper-board_1f3ac.png','🧷':'safety-vest_1f9ba.png','🎚️':'speaker-medium-volume_1f509.png',
'🎙️':'microphone_1f3a4.png','📉':'chart-decreasing_1f4c9.png','🔇':'speaker-medium-volume_1f509.png',
'📷':'movie-camera_1f3a5.png','🖥️':'desktop-computer_1f5a5-fe0f.png','📸':'movie-camera_1f3a5.png',
'🗂️':'card-file-box_1f5c3-fe0f.png','🔢':'keycap-10_1f51f.png','📝':'memo_1f4dd.png',
'🔁':'counterclockwise-arrows-button_1f504.png','🖨️':'printer_1f5a8-fe0f.png','📊':'bar-chart_1f4ca.png',
'🧾':'clipboard_1f4cb.png'
};
const replaceEmoji=()=>{
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  const nodes=[];
  while(walker.nextNode())nodes.push(walker.currentNode);
  nodes.forEach(node=>{
    if(!node.parentElement||node.parentElement.closest('script,style,textarea,input'))return;
    const text=node.nodeValue;
    if(!text)return;
    const keys=Object.keys(emojiImages).sort((a,b)=>b.length-a.length);
    if(!keys.some(key=>text.includes(key)))return;
    const frag=document.createDocumentFragment();
    let remaining=text;
    while(remaining){
      const next=keys.map(key=>({key,index:remaining.indexOf(key)})).filter(x=>x.index>=0).sort((a,b)=>a.index-b.index)[0];
      if(!next){frag.append(document.createTextNode(remaining));break}
      if(next.index>0)frag.append(document.createTextNode(remaining.slice(0,next.index)));
      const img=document.createElement('img');
      img.className='emoji-img';
      img.src='assests/emoji/'+emojiImages[next.key];
      img.alt='';
      img.setAttribute('aria-hidden','true');
      frag.append(img);
      remaining=remaining.slice(next.index+next.key.length);
    }
    node.replaceWith(frag);
  });
};
replaceEmoji();
new MutationObserver(replaceEmoji).observe(document.body,{childList:true,subtree:true,characterData:true});
}
document.querySelectorAll('.split span').forEach((s,i)=>s.style.setProperty('--i',i));
let scrollFrame=0;
const onS=()=>{if(scrollFrame)return;scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;top.classList.toggle('sc',scrollY>16);const m=document.documentElement.scrollHeight-innerHeight;sp.style.transform='scaleX('+(m>0?Math.min(1,scrollY/m):0)+')'})};addEventListener('scroll',onS,{passive:true});onS();
window.__sheet=o=>{sheet.classList.toggle('open',o);menu.setAttribute('aria-expanded',o)};menu.onclick=()=>window.__sheet(!sheet.classList.contains('open'));
const ind=document.createElement('span');ind.className='ind';tabs.prepend(ind);
const mvI=a=>{if(!a){ind.style.opacity=0;return}ind.style.opacity=1;ind.style.width=a.offsetWidth+'px';ind.style.transform='translateX('+a.offsetLeft+'px)'};
tabs.addEventListener('pointerover',e=>{const a=e.target.closest('a');if(a)mvI(a)});tabs.addEventListener('pointerleave',()=>mvI(tabs.querySelector('a.on')));
window.__ind=()=>mvI(tabs.querySelector('a.on'));addEventListener('resize',window.__ind);window.__ind();
let pointerFrame=0,pointerEvent;
if(matchMedia('(hover:hover) and (pointer:fine)').matches)document.addEventListener('pointermove',e=>{const target=e.target.closest&&e.target.closest('.card,.tile');if(e.pointerType!=='mouse'||!target)return;pointerEvent=e;if(pointerFrame)return;pointerFrame=requestAnimationFrame(()=>{pointerFrame=0;const ev=pointerEvent,c=ev.target.closest&&ev.target.closest('.card,.tile');if(c){const r=c.getBoundingClientRect();c.style.setProperty('--mx',ev.clientX-r.left+'px');c.style.setProperty('--my',ev.clientY-r.top+'px')}})});
if(!RM&&innerWidth>760&&'IntersectionObserver' in window){const io=new IntersectionObserver(es=>es.forEach(en=>{if(en.isIntersecting){const t=en.target;t.classList.add('in');io.unobserve(t);setTimeout(()=>t.classList.remove('rv','in'),600)}}),{threshold:.06,rootMargin:'0px 0px -5% 0px'});
  document.querySelectorAll('#home h2,#home .gl,#home .tile,#home .card').forEach(el=>{el.classList.add('rv');io.observe(el)})}
const q=$('#q'),none=$('#none');
const catalog=$('#tool-catalog'),catalogToggle=$('#catalog-toggle');
const setCatalogExpanded=expanded=>{
  catalog.hidden=!expanded;
  catalogToggle.setAttribute('aria-expanded',String(expanded));
  catalogToggle.firstElementChild.textContent=expanded?'Collapse tools':'Expand tools';
};
catalogToggle.addEventListener('click',()=>setCatalogExpanded(catalog.hidden));
const filt=()=>{const v=q.value.trim().toLowerCase();let any=0;document.querySelectorAll('#home a.card:not(.view-all)').forEach(c=>{const m=!v||c.textContent.toLowerCase().includes(v);c.hidden=!m;if(m)any++});
  document.querySelectorAll('#home a.view-all').forEach(c=>{const heading=$('#cat-'+c.dataset.category);let found=false,node=heading&&heading.nextElementSibling;while(v&&node&&node.tagName!=='H2'){if(node.querySelector('a.card:not(.view-all):not([hidden])')){found=true;break}node=node.nextElementSibling}c.hidden=!!v&&!found});
  document.querySelectorAll('#home .grid').forEach(g=>g.hidden=!g.querySelector('a.card:not([hidden])'));document.querySelectorAll('#home .gl').forEach(l=>l.hidden=!!(l.nextElementSibling&&l.nextElementSibling.hidden));
  const k=[...catalog.children];k.forEach((el,i)=>{if(el.tagName!=='H2')return;let vis=0;for(let j=i+1;j<k.length&&k[j].tagName!=='H2';j++)if(k[j].querySelector&&k[j].querySelector('a.card:not([hidden])'))vis=1;el.hidden=!!v&&!vis});
  $('.bento').hidden=!!v;none.hidden=!v||!!any};
let filterFrame=0;
q.addEventListener('input',()=>{if(q.value.trim())setCatalogExpanded(true);if(filterFrame)return;filterFrame=requestAnimationFrame(()=>{filterFrame=0;filt()})});
addEventListener('keydown',e=>{if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&!H.hidden){e.preventDefault();q.focus()}if(e.key==='Escape'&&document.activeElement===q){q.value='';cancelAnimationFrame(filterFrame);filterFrame=0;filt();q.blur()}});

}
route();
})();
