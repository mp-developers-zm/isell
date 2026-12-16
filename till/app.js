/* iSell till: employees scan accessories and mark them sold. Signs in with Supabase Auth; every read and
   write goes through the till_* database functions, so till staff never get the accessory system's data. */
(()=>{'use strict';
const SB_URL='https://asctcxkbhfigfdggksgi.supabase.co',SB_KEY='sb_publishable_JTrh7-6VogQwvCbNBntjeA_0HixxcgV',SKEY='isell.till.session';
const STORES=[{id:'liberty',name:'Liberty Mall'},{id:'rotana',name:'Rotana Mall'},{id:'arcades',name:'Arcades H22'}];
const PAYS=['Cash','Airtel Money','MTN MoMo','Zamtel Kwacha','Card','Bank transfer'];
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const N=n=>Math.round(n||0).toLocaleString('en-US'),K=n=>(n<0?'-K':'K')+Math.abs(Math.round(n||0)).toLocaleString('en-US');
const sname=id=>(STORES.find(s=>s.id===id)||{name:id||''}).name;
const lsGet=(k,d)=>{try{const v=localStorage.getItem('isell_till_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},lsSet=(k,v)=>{try{localStorage.setItem('isell_till_'+k,JSON.stringify(v))}catch(e){}};
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),2600)};
const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);
const TS=window.TillScan;

/* ---------- sign-in and database calls ---------- */
const store={get(k){try{return JSON.parse(localStorage.getItem(k)||sessionStorage.getItem(k))}catch(e){return null}},
  set(k,v,keep){try{(keep?localStorage:sessionStorage).setItem(k,JSON.stringify(v));(keep?sessionStorage:localStorage).removeItem(k)}catch(e){}},del(k){try{localStorage.removeItem(k);sessionStorage.removeItem(k)}catch(e){}}};
let S=store.get(SKEY),refreshing=null;
async function authFetch(path,body,method='POST',bearer){const r=await fetch(SB_URL+'/auth/v1/'+path,{method,headers:{apikey:SB_KEY,'Content-Type':'application/json',...(bearer?{Authorization:'Bearer '+bearer}:{})},body:body?JSON.stringify(body):undefined});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error_description||j.msg||j.message||'Something went wrong. Try again.');return j}
function keep(j,k){S={access_token:j.access_token,refresh_token:j.refresh_token,expires_at:Math.floor(Date.now()/1000)+(j.expires_in||3600),user:{id:j.user&&j.user.id,email:j.user&&j.user.email},keep:!!k};store.set(SKEY,S,k)}
async function token(){if(!S)throw new Error('signed out');if(S.expires_at-60<Date.now()/1000){refreshing=refreshing||authFetch('token?grant_type=refresh_token',{refresh_token:S.refresh_token}).then(j=>keep(j,S.keep)).finally(()=>refreshing=null);
  try{await refreshing}catch(e){signOut('Your session ended. Please sign in again.');throw e}}return S.access_token}
async function rpc(fn,args){const r=await fetch(SB_URL+'/rest/v1/rpc/'+fn,{method:'POST',headers:{apikey:SB_KEY,Authorization:'Bearer '+await token(),'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(args||{})});
  if(r.status===401){signOut('Your session ended. Please sign in again.');throw new Error('signed out')}
  const j=await r.json().catch(()=>null);if(!r.ok){const e=new Error(j&&j.message||'HTTP '+r.status);e.status=r.status;throw e}return j}
function signOut(msg){const s=S;S=null;ME=null;store.del(SKEY);TS.stop();if(s)fetch(SB_URL+'/auth/v1/logout',{method:'POST',headers:{apikey:SB_KEY,Authorization:'Bearer '+s.access_token}}).catch(()=>{});gate(msg||'')}
function gate(msg,mode){const el=$('#gate');el.hidden=false;document.body.classList.add('gated');
  el.innerHTML=mode==='denied'?`<div class="gcard glass"><img src="../assets/staff/acc-logo.png" alt="iSell" class="glogo"><h1>Not on the till list yet</h1><p class="note">The account ${esc(S&&S.user&&S.user.email||'')} can’t use the till yet. Ask your manager to add it under Till staff in the accessory system.</p><button class="btn ghost" id="gOut">Use another account</button></div>`
   :mode==='loading'?`<div class="gcard glass"><img src="../assets/staff/acc-logo.png" alt="iSell" class="glogo"><h1>Opening the till…</h1></div>`
   :`<form class="gcard glass" id="gForm"><img src="../assets/staff/acc-logo.png" alt="iSell" class="glogo"><div class="pill" style="justify-self:start">Till</div><h1>Sign in to the till</h1><p class="note">Use the email and password your manager gave you.</p>
    ${msg?`<p class="note" style="color:var(--hot)">${esc(msg)}</p>`:''}<label>Email<input id="gEmail" type="email" autocomplete="username" required></label><label>Password<input id="gPw" type="password" autocomplete="current-password" required></label>
    <label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" id="gKeep" checked style="min-height:auto"> Keep me signed in on this device</label><p class="note" id="gErr" style="color:var(--hot)"></p>
    <button class="btn">Sign in</button><p class="note" style="text-align:center">Forgot your password? Ask your manager.</p></form>`;
  const f=$('#gForm');if(f)f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button'),er=$('#gErr');er.textContent='';b.disabled=true;b.textContent='Signing in…';
    try{keep(await authFetch('token?grant_type=password',{email:$('#gEmail').value.trim(),password:$('#gPw').value}),$('#gKeep').checked);await enter()}
    catch(err){er.textContent=/Failed to fetch|NetworkError|Load failed/i.test(err.message||'')?'Can’t reach iSell. Check the internet connection.':/invalid/i.test(err.message||'')?'Wrong email or password.':(err.message||'Couldn’t sign in.');b.disabled=false;b.textContent='Sign in'}};
  const o=$('#gOut');if(o)o.onclick=()=>signOut('')}
async function enter(){gate('','loading');try{ME=await rpc('till_me')}catch(e){return gate(S?'Couldn’t open the till. Check the internet and try again.':'')}
  if(!ME)return gate('','denied');$('#gate').hidden=true;document.body.classList.remove('gated');
  if(ME.store)T.store=ME.store;await Promise.all([loadItems(),loadMine()]);render();
  clearInterval(enter.t);enter.t=setInterval(()=>{if(document.visibilityState==='visible'&&ME){loadItems();loadMine()}},10000)}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&ME){loadItems();loadMine()}});

/* ---------- state ---------- */
let ME=null,ITEMS=[],IMAP={},itemsSig='',mineSig='';
const T={store:lsGet('shop','arcades'),pay:lsGet('pay','Cash'),basket:[],unknown:'',warn:'',force:false,saving:false,pend:null,done:null,mine:[],camErr:'',sure:null,q:''};
async function loadItems(){try{const r=await rpc('till_items');const sig=JSON.stringify(r);if(sig===itemsSig)return;itemsSig=sig;ITEMS=r||[];IMAP=Object.fromEntries(ITEMS.map(p=>[p.id,p]));T.basket=T.basket.filter(l=>IMAP[l.pid]);render()}catch(e){}}
async function loadMine(){try{const r=await rpc('till_my_sales');const sig=JSON.stringify(r);if(sig===mineSig)return;mineSig=sig;T.mine=r||[];render()}catch(e){}}
const have=pid=>{const p=IMAP[pid];return p?+(p.stock||{})[T.store]||0:0};
const findCode=code=>ITEMS.filter(p=>TS.codeEq(p.barcode,code)||TS.codeEq(p.sku,code));
function addItem(pid,n=1){const p=IMAP[pid];if(!p)return;T.done=null;T.unknown='';T.warn='';T.pend=null;T.sure=null;const l=T.basket.find(x=>x.pid===pid);if(l)l.qty=Math.min(500,l.qty+n);else T.basket.push({pid,qty:n});T.show=true;render()}
function onCode(raw){const code=TS.normCode(raw);if(!code||!ME)return;$('#tcode')&&($('#tcode').value='');const m=findCode(code);
  if(m.length===1){TS.beep(true);addItem(m[0].id)}
  else if(m.length>1){TS.beep(true);T.done=null;T.unknown='';T.pick=m.map(p=>p.id);T.show=true;render()}
  else{TS.beep(false);T.done=null;T.unknown=code;T.pick=null;T.show=true;render()}}
TS.onCode=onCode;TS.onState=()=>render();

/* ---------- selling ---------- */
const over=()=>T.basket.filter(l=>l.qty>have(l.pid));
async function sell(){if(T.saving||!T.basket.length)return;const pay=T.pay,lines=T.basket.map(l=>({pid:l.pid,qty:Math.max(1,Math.min(500,Math.round(+l.qty||1)))}));
  const noPrice=lines.find(l=>!(+IMAP[l.pid].price>0));if(noPrice)return toast(IMAP[noPrice.pid].name+' has no selling price yet. Ask your manager to set it.');
  if(over().length&&!T.force)return toast('Tick the box if the shelf has more than the till shows');
  const key=JSON.stringify([T.store,pay,T.force,lines]);if(!T.pend||T.pend.key!==key)T.pend={key,id:uid()};
  T.saving=true;render();
  try{const r=await rpc('till_sell',{p_id:T.pend.id,p_store:T.store,p_lines:lines,p_pay:pay,p_force:!!T.force});
    const n=lines.reduce((a,l)=>a+l.qty,0),names=lines.map(l=>(l.qty>1?l.qty+' × ':'')+IMAP[l.pid].name);
    T.done={id:T.pend.id,n,names,total:+r.total||0,pay,left:lines.map(l=>({name:IMAP[l.pid].name,left:Math.max(0,(r.left||{})[l.pid]??have(l.pid)-l.qty)}))};
    T.basket=[];T.pend=null;T.force=false;T.warn='';T.show=true;TS.beep(true);itemsSig='';loadItems();loadMine()}
  catch(e){const m=String(e.message||'');let msg;
    if(/^over:/.test(m)){const [,name,left]=m.split(':');msg=`Only ${N(+left)} ${name} left at ${sname(T.store)}.`;T.pend=null;itemsSig='';loadItems()}
    else if(/^no price/.test(m))msg='An item has no selling price yet. Ask your manager to set it.';
    else if(/wrong shop/.test(m))msg='You can only sell for '+sname(ME.store)+'.';
    else if(/unknown item/.test(m)){msg='An item was taken off the system. Scan again.';T.pend=null;itemsSig='';loadItems()}
    else if(/no till access/.test(m)){msg='Your till access was turned off. Ask your manager.'}
    else msg='Couldn’t save. Check the internet, then tap again. It won’t sell twice.';T.warn=msg;TS.beep(false)}
  T.saving=false;render()}
async function undo(id){if(T.sure!==id){T.sure=id;render();clearTimeout(undo.t);undo.t=setTimeout(()=>{T.sure=null;render()},4000);return}
  T.sure=null;try{await rpc('till_void',{p_id:id});toast('Sale undone. The stock is back.');if(T.done&&T.done.id===id)T.done=null;mineSig='';itemsSig='';loadMine();loadItems()}
  catch(e){toast(/too late/.test(e.message||'')?'Too late to undo here. Ask your manager.':'Couldn’t undo. Try again.')}render()}
const canUndo=s=>!s.void&&Date.now()-(+s.ts||0)<1800000;

/* ---------- screen ---------- */
const IC_SCAN='M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2M7 8v8M10 8v8M13 8v8M16 8v8';
const photo=p=>{const v=p&&p.photo;return /^acc-photos\/[A-Za-z0-9-]{8,64}\.jpg$/.test(v||'')?SB_URL+'/storage/v1/object/public/'+v:''};
const thumb=(p,sz)=>{const s=photo(p);return s?`<img src="${esc(s)}" alt="" loading="lazy" class="tph" style="width:${sz}px;height:${sz}px">`:`<span class="tph" style="width:${sz}px;height:${sz}px"></span>`};
function resultHTML(){
  if(T.done){const d=T.done;return`<div class="tdone"><svg class="tok ${d.drawn?'drawn':''}" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29"/><path d="M19 33l9 9 17-19"/></svg><h2>Sold</h2>
    <p>${esc(d.names.join(', '))} for <b>${K(d.total)}</b>, paid by ${esc(d.pay)}.</p><p class="note">${d.left.map(x=>`${N(x.left)} ${esc(x.name)} left`).join(' · ')}. Scan the next item.</p>
    <button class="btn ghost sm" data-undo="${esc(d.id)}">${T.sure===d.id?'Sure? Tap again to undo':'Undo this sale'}</button></div>`}
  const head=T.unknown?`<div class="al w"><i></i><span><b>Barcode ${esc(T.unknown)} isn’t in the system.</b> Find the item by name below, or ask your manager to add the barcode.<span style="display:block;margin-top:8px"><button class="btn ghost sm" data-act="dismiss">OK</button></span></span></div>`
    :T.pick?`<div class="al g"><i></i><span><b>This barcode is on ${T.pick.length} items.</b> Tap the one the customer has.${T.pick.map(id=>IMAP[id]?`<button class="btn ghost sm" data-add="${esc(id)}" style="display:block;margin-top:8px;text-align:left">${esc(IMAP[id].name)} · ${K(IMAP[id].price)}</button>`:'').join('')}</span></div>`:'';
  if(!T.basket.length)return head+(head?'':`<div class="twait"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC_SCAN}"/></svg><h2>Ready to scan</h2><p class="note">Scan the item’s barcode. It shows here with the price and how many are left.</p></div>`);
  const tot=T.basket.reduce((a,l)=>a+l.qty*(+IMAP[l.pid].price||0),0),n=T.basket.reduce((a,l)=>a+l.qty,0),ov=over(),noP=T.basket.some(l=>!(+IMAP[l.pid].price>0));
  return head+`<header><h2>Customer is buying</h2><span>${N(n)} item${n===1?'':'s'}</span></header><div class="tlist">${T.basket.map(l=>{const p=IMAP[l.pid],h=have(l.pid),left=h-l.qty;return`<div class="titem">${thumb(p,56)}<div class="tinfo"><div class="tname">${esc(p.name)}</div>
    <div class="sub">${esc(p.brand)}${p.barcode?' · '+esc(p.barcode):''}</div><div class="sub ${left<0?'d-dn':''}">${+p.price>0?K(p.price)+' each':'<b class="d-dn">No price yet</b>'} · ${left<0?`only ${N(Math.max(0,h))} here`:N(left)+' left here after this'}</div></div>
    <div class="tq"><button class="btn ghost sm" data-q="${esc(l.pid)}" data-d="-1" aria-label="One less">−</button><input inputmode="numeric" aria-label="How many" data-qty="${esc(l.pid)}" value="${l.qty}"><button class="btn ghost sm" data-q="${esc(l.pid)}" data-d="1" aria-label="One more">+</button></div>
    <button class="btn ghost sm trm" data-rm="${esc(l.pid)}" aria-label="Remove">✕</button></div>`}).join('')}</div>
   ${ov.length?`<label class="al w tforce"><input type="checkbox" id="tforce" ${T.force?'checked':''}><span>The till shows fewer ${esc(ov.map(l=>IMAP[l.pid].name).join(', '))} than the customer is buying. Tick if the shelf really has them.</span></label>`:''}
   ${T.warn?`<p class="note d-dn" role="alert">${esc(T.warn)}</p>`:''}
   <div class="tbar"><label class="sub" style="display:grid;gap:4px">Paid by<select id="tPay">${PAYS.map(p=>`<option ${T.pay===p?'selected':''}>${p}</option>`).join('')}</select></label><div style="text-align:right"><span class="sub">Total</span><div class="total">${K(tot)}</div></div></div>
   <button class="btn tsell" data-act="sell" ${T.saving||noP||(ov.length&&!T.force)?'disabled':''}>${T.saving?'Saving…':`Mark ${N(n)} as sold`}</button>
   <button class="btn ghost sm" data-act="clear" style="margin-top:8px">Clear</button>`}
function mineHTML(){const L=T.mine||[];if(!L.length)return'';const ok=L.filter(s=>!s.void),tot=ok.reduce((a,s)=>a+(+s.total||0),0);
  return`<div class="card" style="margin-top:14px"><header><h2>My sales today</h2><span>${N(ok.length)} sale${ok.length===1?'':'s'} · ${K(tot)}</span></header><table class="stack"><thead><tr><th>Time</th><th>Items</th><th class="n">Total</th><th></th></tr></thead><tbody>
   ${L.map(s=>`<tr style="${s.void?'opacity:.5':''}"><td data-l="Time">${new Date(+s.ts).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</td><td data-l="Items">${esc((s.lines||[]).map(l=>(l.qty>1?l.qty+' × ':'')+((IMAP[l.pid]||{}).name||'Item')).join(', '))}</td><td class="n" data-l="Total">${s.void?'Undone':K(s.total)}</td>
   <td>${canUndo(s)?`<button class="btn ghost sm" data-undo="${esc(s.id)}">${T.sure===s.id?'Sure? Undo':'Undo'}</button>`:''}</td></tr>`).join('')}</tbody></table></div>`}
function render(){cancelAnimationFrame(render.r);render.r=requestAnimationFrame(draw)}
function draw(){if(!ME)return;const fe=document.activeElement,fid=fe&&fe.closest&&fe.closest('#view')&&(fe.id||(fe.dataset.qty?'[data-qty="'+CSS.escape(fe.dataset.qty)+'"]':'')),fv=fid?fe.value:null;let fs=null;try{if(fid)fs=[fe.selectionStart,fe.selectionEnd]}catch(e){}
  $('#who').textContent=ME.name+' · '+sname(T.store);
  $('#view').innerHTML=`<div class="head"><div><h1>Till</h1><p>Scan the item, check how many, then mark it sold. Stock goes down straight away.</p></div></div>
  ${ME.store?'':`<div class="filters"><label class="sub" style="display:grid;gap:4px">Shop<select id="tShop">${STORES.map(s=>`<option value="${s.id}" ${T.store===s.id?'selected':''}>${s.name}</option>`).join('')}</select></label></div>`}
  <div class="grid g2" style="margin-top:0"><div class="card"><header><h2>Scan</h2><span>${TS.on?'camera on':'scanner ready'}</span></header>
   <div class="tcam" id="tCamSlot" ${TS.on?'':'hidden'}><i class="tline" aria-hidden="true"></i></div>
   <button class="btn ${TS.on?'ghost':''}" data-act="cam" style="width:100%">${TS.on?'Stop camera':'Scan with the camera'}</button>${T.camErr?`<p class="note d-dn">${esc(T.camErr)}</p>`:''}
   <form id="tCodeF" class="trow"><input id="tcode" placeholder="Or type the barcode numbers" inputmode="numeric" autocomplete="off"><button class="btn ghost">Find</button></form>
   <div class="picker"><input id="tfind" placeholder="No barcode? Search the item name" autocomplete="off" value="${esc(T.q)}"><div class="results glass" id="tfindR" hidden></div></div>
   <p class="note">A USB or Bluetooth barcode scanner works here too. Just scan.</p></div>
   <div class="card tres">${resultHTML()}</div></div>${mineHTML()}`;
  TS.attach($('#tCamSlot'));if(T.done)T.done.drawn=true;
  $('#tCodeF').onsubmit=e=>{e.preventDefault();const v=$('#tcode').value;if(!TS.normCode(v))return toast('Type the barcode numbers');onCode(v)};
  if(fid){const n=document.querySelector(fid.startsWith('[')?'#view '+fid:'#'+CSS.escape(fid));if(n){if(n.tagName!=='SELECT'&&n.type!=='checkbox')n.value=fv;n.focus({preventScroll:true});try{if(fs)n.setSelectionRange(fs[0],fs[1])}catch(e){}if(n.id==='tfind')findShow()}}
  if(T.show){T.show=false;const r=$('.tres');if(r){const b=r.getBoundingClientRect(),h=innerHeight;if(b.top<0||b.top>h-160)r.scrollIntoView({block:b.height<h?'nearest':'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}}}
function findShow(){const i=$('#tfind'),box=$('#tfindR');if(!i||!box)return;const q=i.value.toLowerCase().trim();T.q=i.value;if(!q){box.hidden=true;return}
  const L=ITEMS.filter(p=>(p.name+' '+p.brand+' '+p.barcode+' '+p.sku).toLowerCase().includes(q)).slice(0,8);
  box.innerHTML=L.map(p=>`<button type="button" data-add="${esc(p.id)}"><span style="display:flex;gap:8px;align-items:center">${thumb(p,30)}<b>${esc(p.name)}</b></span><span class="sub">${+p.price>0?K(p.price):'no price'} · ${N(have(p.id))} here</span></button>`).join('')||'<div class="empty">No item with that name.</div>';box.hidden=false}

/* ---------- events ---------- */
document.addEventListener('click',async e=>{const b=e.target.closest('[data-act],[data-add],[data-q],[data-rm],[data-undo]');if(!b||!ME)return;const a=b.dataset.act;
  if(b.dataset.add){T.q='';T.pick=null;addItem(b.dataset.add);return}
  if(b.dataset.q){const l=T.basket.find(x=>x.pid===b.dataset.q);if(l){l.qty=Math.max(1,Math.min(500,l.qty+ +b.dataset.d));T.pend=null;T.warn=''}return render()}
  if(b.dataset.rm){T.basket=T.basket.filter(x=>x.pid!==b.dataset.rm);T.pend=null;T.warn='';if(!over().length)T.force=false;return render()}
  if(b.dataset.undo)return undo(b.dataset.undo);
  if(a==='sell')return sell();
  if(a==='clear'){T.basket=[];T.pend=null;T.force=false;T.warn='';return render()}
  if(a==='dismiss'){T.unknown='';return render()}
  if(a==='cam'){if(TS.on){TS.stop();return}T.camErr=await TS.start()||'';render();return}
  if(a==='signout'){signOut('You are signed out.')}});
document.addEventListener('focusin',e=>{const t=e.target;if(t.dataset&&t.dataset.qty!==undefined)setTimeout(()=>{try{t.select()}catch(x){}},0)});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='tfind')return findShow();
  if(t.dataset.qty){const l=T.basket.find(x=>x.pid===t.dataset.qty),v=Math.round(+t.value);if(l&&v>=1){l.qty=Math.min(500,v);T.pend=null;T.warn='';clearTimeout(t._t);t._t=setTimeout(render,600)}}});
document.addEventListener('change',e=>{const t=e.target;if(t.id==='tShop'){T.store=t.value;lsSet('shop',T.store);T.force=false;T.pend=null;render()}else if(t.id==='tPay'){T.pay=t.value;lsSet('pay',T.pay);T.pend=null}else if(t.id==='tforce'){T.force=t.checked;T.pend=null;render()}
  else if(t.dataset.qty)render()});
document.addEventListener('focusout',e=>{if(e.target.id==='tfind')setTimeout(()=>{const box=$('#tfindR');if(box&&!box.contains(document.activeElement))box.hidden=true},200)});
window.addEventListener('DOMContentLoaded',async()=>{if(S&&S.access_token){try{await token();await enter()}catch(e){gate(S?'Couldn’t open the till. Check the internet and try again.':'Your session ended. Please sign in again.')}}else gate('')});
})();
