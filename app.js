const $=s=>document.querySelector(s);
const TYPES={Medical:'#146158',Dental:'#245a8d',Vision:'#5d4a8a',Pharmacy:'#98452f','HSA / FSA':'#3f6b2a','Life & disability':'#44525c',EAP:'#8a3b5c',Other:'#6b5427'};
const FIELDS=[['carrier','Carrier or provider'],['plan','Plan name'],['member','Name on card'],['memberId','Member ID'],['group','Group number'],['bin','Rx BIN'],['pcn','Rx PCN'],['rxgrp','Rx group'],['effective','Effective date'],['copays','Copays and deductibles',1],['phones','Phone numbers (one per line)',1],['website','Website'],['notes','Notes',1]];
const SECTIONS=[['Claims submission',[['admin','Administrator name'],['edi','EDI payer ID'],['claimStatus','Claim status inquiry (phone or website)'],['eligPhone','Eligibility phone'],['eligWeb','Eligibility website']]],
['Care coordination (pre-authorization)',[['careName','Care coordination name'],['certPhone','Pre-certification phone'],['certFax','Pre-certification fax'],['certWeb','Pre-certification website']]]];
const MED=SECTIONS.flatMap(x=>x[1]);
const PHOTOS=[['front','Front of card'],['back','Back of card']];
let cards=[],db=null,person='';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const toast=m=>{$('#toast').textContent=m;clearTimeout(toast.t);toast.t=setTimeout(()=>$('#toast').textContent='',3200)};

const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const store=m=>db.transaction('cards',m).objectStore('cards');
function done(t){return new Promise((ok,no)=>{t.oncomplete=ok;t.onerror=t.onabort=()=>no(t.error)})}
async function save(c){if(db){const s=store('readwrite'),d=done(s.transaction);s.put(c);await d}const i=cards.findIndex(x=>x.id===c.id);i<0?cards.push(c):cards[i]=c}
async function remove(id){if(db){const s=store('readwrite'),d=done(s.transaction);s.delete(id);await d}cards=cards.filter(c=>c.id!==id)}
async function init(){
  try{const o=indexedDB.open('benefits-wallet',1);o.onupgradeneeded=()=>o.result.createObjectStore('cards',{keyPath:'id'});db=await req(o);cards=await req(store('readonly').getAll());navigator.storage?.persist?.()}
  catch(e){db=null;$('#warn').hidden=false;$('#warn').textContent='This browser cannot save cards, so they disappear when you close it. Turn off private browsing, then reload.'}
  try{navigator.serviceWorker?.register('sw.js').catch(()=>{})}catch(e){}
  render();
}
function cardHTML(c,tag='button'){return `<${tag} class="card" style="--c:${TYPES[c.type]||TYPES.Other}" data-id="${esc(c.id)}"><span class="top"><span>${esc(c.plan)}</span><span>${esc(c.type)}</span></span><span class="carrier">${esc(c.carrier||'Unnamed plan')}</span><span class="id">${esc(c.memberId)}</span><span class="who"><span>${esc(c.member)}</span><span>${c.group?'Group '+esc(c.group):''}</span></span></${tag}>`}
function render(){
  const names=[...new Set(cards.map(c=>c.member).filter(Boolean))].sort();
  if(!names.includes(person))person='';
  $('#people').innerHTML=names.length>1?['',...names].map(n=>`<button class="btn chip" aria-pressed="${n===person}" data-p="${esc(n)}">${esc(n||'Everyone')}</button>`).join(''):'';
  const q=$('#search').value.toLowerCase();$('#search').hidden=cards.length<4;
  const order=Object.keys(TYPES);
  const shown=cards.filter(c=>(!person||c.member===person)&&[c.type,c.carrier,c.plan,c.member].join(' ').toLowerCase().includes(q)).sort((a,b)=>order.indexOf(a.type)-order.indexOf(b.type));
  $('#list').innerHTML=shown.map(c=>cardHTML(c)).join('')||(cards.length?'<p class="hint">No matching cards.</p>':'<div class="empty"><h2>No cards yet</h2><p>Snap your medical card first. The app reads what it can and you check it before saving.</p><button class="btn primary" data-add>Add your first card</button></div>');
}
const link=u=>`<a href="${esc(/^https?:/i.test(u)?u:'https://'+u)}" target="_blank" rel="noopener">${esc(u)}</a>`;
const tel=v=>{const m=v.match(/[\d(][\d() .-]{8,}\d/);return m?`${esc(v.slice(0,m.index))}<a href="tel:${m[0].replace(/\D/g,'')}">${esc(m[0])}</a>${esc(v.slice(m.index+m[0].length))}`:esc(v)};
function medRows(c){return SECTIONS.map(([title,list])=>{
  const rows=list.map(([k,l])=>{const v=k==='careName'&&c.careSame?c.admin:c[k];if(!v)return '';
    const isUrl=/Web$/.test(k)||(k==='claimStatus'&&/^\S+\.[a-z]{2,}(\/\S*)?$/i.test(v));
    const html=isUrl?link(v):/Phone$|claimStatus/.test(k)?tel(v):esc(v);
    return `<div><dt>${l.replace(' (phone or website)','')}</dt><dd>${html}${k==='edi'||k==='certFax'?`<button data-copy="${esc(v)}">Copy</button>`:''}</dd></div>`}).join('');
  return rows?`<h3>${title}</h3><dl>${rows}</dl>`:''}).join('')}
function medForm(d){return SECTIONS.map(([title,list],i)=>`<h3>${title}</h3>${i?'<button type="button" class="btn mini" id="same" aria-pressed="false">Same as administrator</button>':''}${list.map(([k,l])=>`<label>${l}<input id="f-${k}" value="${esc(d[k])}" autocomplete="off"${/Phone$|Fax$/.test(k)?' inputmode="tel"':''}></label>`).join('')}`).join('')}
function open_(html){$('#panel').innerHTML=html;$('#sheet').hidden=false;$('#panel').scrollTop=0;document.body.style.overflow='hidden'}
function close_(){$('#sheet').hidden=true;$('#panel').innerHTML='';document.body.style.overflow='';render()}

function show(c){
  const rows=FIELDS.filter(([k])=>c[k]&&!['carrier','plan'].includes(k)).map(([k,l])=>{
    let v=esc(c[k]);
    if(k==='phones')v=c[k].split('\n').map(p=>{const m=p.match(/[\d(][\d() .-]{8,}\d/);return m?`${esc(p.slice(0,m.index))}<a href="tel:${m[0].replace(/\D/g,'')}">${esc(m[0])}</a>`:esc(p)}).join('<br>');
    if(k==='website'){const u=/^https?:/i.test(c[k])?c[k]:'https://'+c[k];v=`<a href="${esc(u)}" target="_blank" rel="noopener">${v}</a>`}
    const copy=['memberId','group','bin','pcn','rxgrp'].includes(k)?`<button data-copy="${esc(c[k])}">Copy</button>`:'';
    return `<div><dt>${l.replace(' (one per line)','')}</dt><dd>${v}${copy}</dd></div>`}).join('');
  open_(`<div class="bar"><button class="btn" id="close">Close</button><button class="btn" id="edit">Edit</button></div>${cardHTML(c,'div')}
  ${PHOTOS.filter(([k])=>c[k]).map(([k,l])=>`<img class="photo" src="${esc(c[k])}" alt="${l}">`).join('')}${medRows(c)}${rows?`${c.type==='Medical'?'<h3>Card details</h3>':''}<dl>${rows}</dl>`:''}
  <div class="row"><button class="btn danger" id="del">Delete card</button></div>`);
  $('#close').onclick=close_;$('#edit').onclick=()=>edit(c);
  $('#del').onclick=async e=>{const b=e.currentTarget;if(b.dataset.sure){await remove(c.id);close_();toast('Card deleted')}else{b.dataset.sure=1;b.textContent='Tap again to delete'}};
}

async function shrink(file){
  const url=URL.createObjectURL(file);
  try{const img=new Image();img.src=url;await img.decode();const k=Math.min(1,1600/Math.max(img.width,img.height));
    const cv=document.createElement('canvas');cv.width=img.width*k;cv.height=img.height*k;cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);return cv.toDataURL('image/jpeg',.85)}
  finally{URL.revokeObjectURL(url)}
}
async function rotate(src){const img=new Image();img.src=src;await img.decode();const cv=document.createElement('canvas');cv.width=img.height;cv.height=img.width;const x=cv.getContext('2d');x.translate(cv.width,0);x.rotate(Math.PI/2);x.drawImage(img,0,0);return cv.toDataURL('image/jpeg',.9)}
let worker;
function reader(){return worker||=Tesseract.createWorker('eng',1,{workerPath:new URL('vendor/worker.min.js',location.href).href,corePath:new URL('vendor/',location.href).href,langPath:new URL('vendor/',location.href).href.replace(/\/$/,'')}).catch(e=>{worker=null;throw e})}

function edit(c){
  const d={...c},isNew=!cards.some(x=>x.id===c.id);
  open_(`<div class="bar"><button class="btn" id="close">Cancel</button><h2>${isNew?'Add card':'Edit card'}</h2><button class="btn primary" id="save">Save</button></div>
  <div class="shots">${PHOTOS.map(([k,l])=>`<div><label class="shot" id="shot-${k}" style="margin:0"></label><input type="file" accept="image/*" id="file-${k}" hidden><button class="btn mini" id="rot-${k}" hidden>Rotate</button></div>`).join('')}</div>
  <p class="status" id="status" aria-live="polite">${isNew?'Lay the card flat in good light and fill the frame. No card for this plan? Just type the details.':''}</p>
  <label>Plan type<select id="f-type">${Object.keys(TYPES).map(t=>`<option ${t===d.type?'selected':''}>${esc(t)}</option>`).join('')}</select></label>
  <div id="med">${medForm(d)}</div>
  <h3>Card details</h3>
  ${FIELDS.map(([k,l,area])=>`<label>${l}${area?`<textarea id="f-${k}" rows="3">${esc(d[k])}</textarea>`:`<input id="f-${k}" value="${esc(d[k])}" autocomplete="off">`}</label>`).join('')}`);
  let typed=false,pending=0,same=!!d.careSame;
  const showMed=()=>$('#med').hidden=$('#f-type').value!=='Medical';
  const sync=()=>{const n=$('#f-careName'),b=$('#same');b.setAttribute('aria-pressed',same);b.textContent=same?'\u2713 Same as administrator':'Same as administrator';n.readOnly=same;if(same)n.value=$('#f-admin').value};
  $('#f-type').onchange=()=>{typed=true;showMed()};$('#f-admin').oninput=sync;
  $('#same').onclick=()=>{same=!same;if(!same)$('#f-careName').value='';sync()};showMed();sync();
  const paint=k=>{$('#shot-'+k).innerHTML=d[k]?`<img src="${esc(d[k])}" alt="">`:`<span>+ ${PHOTOS.find(p=>p[0]===k)[1]}</span>`;$('#rot-'+k).hidden=!d[k]};
  async function read(k){
    const st=$('#status'),sv=$('#save');pending++;sv.disabled=true;st.textContent='Reading your card on this device…';
    try{const w=await reader(),{data}=await w.recognize(d[k]);if(!st.isConnected)return;
      const f=parseCard(data.text);let n=0;
      for(const [key] of [...FIELDS,...MED]){const el=$('#f-'+key);if(f[key]&&!el.value){el.value=f[key];n++}}
      if(isNew&&!typed&&k==='front')$('#f-type').value=f.type;showMed();
      st.textContent=n?`Filled ${n} field${n>1?'s':''}. Check each one against your card before saving.`:'Could not pick out details. Rotate or retake the photo, or type them in.';
    }catch(e){console.warn(e);st.textContent='Card reading is not available here. Your photo is kept; type the details in.'}
    finally{if(!--pending)sv.disabled=false}
  }
  for(const [k] of PHOTOS){paint(k);
    $('#shot-'+k).onclick=()=>$('#file-'+k).click();
    $('#file-'+k).onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;try{d[k]=await shrink(file)}catch(x){return toast('That image could not be opened')}paint(k);read(k)};
    $('#rot-'+k).onclick=async()=>{d[k]=await rotate(d[k]);paint(k);read(k)};
  }
  $('#close').onclick=()=>isNew?close_():show(c);
  $('#save').onclick=async()=>{d.type=$('#f-type').value;for(const [k] of [...FIELDS,...MED])d[k]=$('#f-'+k).value.trim();d.careSame=same;if(same)d.careName=d.admin;
    if(!d.carrier&&!d.front&&!d.plan)return toast('Add a photo, carrier or plan name first');
    try{await save(d)}catch(e){return toast('Could not save. Your device storage may be full.')}
    render();show(d);toast('Saved')};
}
const blank=()=>({id:Date.now().toString(36)+Math.random().toString(36).slice(2,8),type:'Medical'});
$('#add').onclick=()=>edit(blank());
$('#list').onclick=e=>{if(e.target.closest('[data-add]'))return edit(blank());const b=e.target.closest('.card');if(b)show(cards.find(c=>c.id===b.dataset.id))};
$('#people').onclick=e=>{const b=e.target.closest('[data-p]');if(b){person=b.dataset.p;render()}};
$('#search').oninput=render;
$('#panel').addEventListener('click',async e=>{const b=e.target.closest('[data-copy]');if(!b)return;try{await navigator.clipboard.writeText(b.dataset.copy);toast('Copied')}catch(x){toast('Press and hold the number to copy it')}});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#sheet').hidden)close_()});
$('#export').onclick=async()=>{
  if(!cards.length)return toast('Nothing to back up yet');
  const file=new File([JSON.stringify({app:'benefits-wallet',cards})],'benefits-wallet-backup.json',{type:'application/json'});
  if(navigator.canShare?.({files:[file]})&&/iPhone|iPad|Android/.test(navigator.userAgent)){try{return await navigator.share({files:[file]})}catch(e){if(e.name==='AbortError')return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
$('#import').onclick=()=>$('#importFile').click();
$('#importFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const j=JSON.parse(await f.text());if(j.app!=='benefits-wallet')throw 0;let n=0;
    for(const r of j.cards){const c={id:String(r.id),type:TYPES[r.type]?r.type:'Other'};for(const [k] of [...FIELDS,...MED])c[k]=String(r[k]??'');c.careSame=r.careSame===true;for(const [k] of PHOTOS)if(/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(r[k]))c[k]=r[k];await save(c);n++}
    render();toast(`Restored ${n} card${n===1?'':'s'}`)}catch(x){toast('That file is not a Benefits Wallet backup')}};
init();
