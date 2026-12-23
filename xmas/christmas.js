/* iSell Christmas layer (Dec 2026): falling snow, Santa hats on the logo, on Dot and on a few headings,
   bells and baubles under the header, a countdown to Christmas Day and a Christmas promo pop-up.
   It only adds things on top of the site. Nothing in index.html depends on it.
   Switch off: set ENABLED = false below. It also switches itself off after 6 January 2027.
   Test outside the season with ?xmas=1, hide it with ?xmas=0. */
(() => {
'use strict';
const ENABLED = true;
const START = Date.parse('2026-12-01T00:00:00+02:00');
const END = Date.parse('2027-01-07T00:00:00+02:00');
const XMAS = Date.parse('2026-12-25T00:00:00+02:00');      // Christmas Day, Lusaka time (UTC+2)
const BOXING = Date.parse('2026-12-26T00:00:00+02:00');
const WA = 'https://wa.me/260978088880?text=' + encodeURIComponent('Hi iSell! I would like to ask about your Christmas promo.');
const PROMO = [   // Christmas poster products, at their poster prices
  ['sony-wf-1000xm5', 'Sony WF-1000XM5 Earbuds', 5750],
  ['apple-watch-s12', 'Apple Watch Series 12', 12490],
  ['sc-boom2-plus', 'soundcore Boom 2 Plus Speaker', 5500],
  ['galaxy-watch-fe', 'Samsung Galaxy Watch FE', 4650],
  ['airpods-3', 'AirPods (3rd generation)', 4250],
  ['hollyland-lark-a1', 'Hollyland Lark A1 Wireless Mic Combo', 2200],
  ['monster-musicbox-go', 'Monster Musicbox Go Party Speaker', 5500],
  ['oraimo-obs-75d', 'Oraimo Bass Go Boom OBS-75D Speaker', 1300]
];

let q = null; try { q = new URLSearchParams(location.search).get('xmas'); } catch (e) {}
const now0 = Date.now();
if (!ENABLED || q === '0' || (q !== '1' && (now0 < START || now0 >= END))) return;

const root = document.documentElement;
root.classList.add('xmas');
const BASE = (document.currentScript && document.currentScript.src) ? new URL('.', document.currentScript.src).href : 'xmas/';
const A = f => BASE + f;
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const fmt = n => 'K' + n.toLocaleString('en-US');

/* ---------------- snow ---------------- */
function makeFlakeSprite(size, blur){
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const r = size / 2;
  // a faint violet shadow under each flake, so white snow still reads on the site's pale background
  const sh = g.createRadialGradient(r, r + size * .04, 0, r, r + size * .04, r);
  sh.addColorStop(0, 'rgba(70,45,140,.30)'); sh.addColorStop(.55, 'rgba(70,45,140,.12)'); sh.addColorStop(1, 'rgba(70,45,140,0)');
  g.fillStyle = sh; g.beginPath(); g.arc(r, r, r, 0, Math.PI * 2); g.fill();
  const grd = g.createRadialGradient(r, r, 0, r, r, r * .78);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(blur, 'rgba(255,255,255,.95)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.beginPath(); g.arc(r, r, r, 0, Math.PI * 2); g.fill(); return c;
}
function snow(canvas, opts = {}){
  const g = canvas.getContext('2d'); if (!g) return { stop(){} };
  const soft = makeFlakeSprite(64, .18), crisp = makeFlakeSprite(64, .55);
  const crystal = new Image(); crystal.src = A('flake.webp');
  let W = 0, H = 0, dpr = 1, flakes = [], raf = 0, last = 0, wind = 0, windT = 0, mouse = 0, running = true;
  const host = opts.host || window;
  function size(){
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const b = opts.host ? opts.host.getBoundingClientRect() : { width:innerWidth, height:innerHeight };
    W = Math.max(1, b.width); H = Math.max(1, b.height);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const lite = root.classList.contains('phone') || root.classList.contains('lite') || innerWidth < 640;
    const want = Math.round(Math.min(opts.max || 220, Math.max(36, W * H / (lite ? 11000 : 7000))));
    while (flakes.length < want) flakes.push(spawn(true));
    flakes.length = want;
  }
  function spawn(any){
    const z = Math.random() ** 1.6;                         // most flakes far away, a few close
    const big = z > .93 && Math.random() < .5;
    return { x:Math.random() * W, y:any ? Math.random() * H : -20 - Math.random() * 40, z,
      r:big ? 7 + z * 7 : 1.1 + z * 3.8, vy:.25 + z * 1.15 + Math.random() * .25, ph:Math.random() * 6.28, sw:.4 + Math.random() * 1.1,
      rot:Math.random() * 6.28, vr:(Math.random() - .5) * .02, big, a:.35 + z * .6 };
  }
  function frame(t){
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(48, t - (last || t)) / 16.67; last = t;
    windT += dt * .004; wind = Math.sin(windT) * .35 + Math.sin(windT * 2.7) * .15 + mouse;
    mouse *= .96;
    g.clearRect(0, 0, W, H);
    for (const f of flakes){
      f.y += f.vy * dt; f.ph += .012 * dt * f.sw;
      f.x += (Math.sin(f.ph) * .35 * f.sw + wind * (.4 + f.z)) * dt;
      if (f.y > H + 20 || f.x < -30 || f.x > W + 30){ Object.assign(f, spawn(false)); if (f.x < 0) f.x += W; }
      g.globalAlpha = f.a;
      if (f.big && crystal.complete && crystal.naturalWidth){
        f.rot += f.vr * dt; const s = f.r * 2.6;
        g.save(); g.translate(f.x, f.y); g.rotate(f.rot); g.globalAlpha = f.a * .75; g.drawImage(crystal, -s / 2, -s / 2, s, s); g.restore();
      } else {
        const s = f.r * 2; g.drawImage(f.z > .55 ? soft : crisp, f.x - s / 2, f.y - s / 2, s, s);
      }
    }
    g.globalAlpha = 1;
  }
  const onMove = e => { mouse = Math.max(-1, Math.min(1, (e.movementX || 0) * .04)); };
  const onVis = () => { if (document.hidden){ cancelAnimationFrame(raf); } else if (running){ last = 0; raf = requestAnimationFrame(frame); } };
  size(); raf = requestAnimationFrame(frame);
  const ro = new ResizeObserver(size); ro.observe(opts.host || document.documentElement);
  if (!opts.host) addEventListener('pointermove', onMove, { passive:true });
  document.addEventListener('visibilitychange', onVis);
  return { stop(){ running = false; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', onVis); g.clearRect(0, 0, W, H); } };
}
let pageSnow = null;
function startSnow(){
  if (RM.matches || pageSnow) return;
  const c = el('canvas', 'xm-snow'); c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
  pageSnow = snow(c); pageSnow.canvas = c;
}
function stopSnow(){ if (pageSnow){ pageSnow.stop(); pageSnow.canvas.remove(); pageSnow = null; } }
RM.addEventListener && RM.addEventListener('change', () => RM.matches ? stopSnow() : startSnow());

/* ---------------- Santa hats: logo, Dot, headings ---------------- */
const DOT_RE = /(^|\/)img\/dot-(head|hello|main)\.webp(\?.*)?$/;
function hatLogos(){
  for (const img of $$('img.logo3d')){
    if (img.parentElement && img.parentElement.classList.contains('xm-logo')) continue;
    const wrap = el('span', 'xm-logo'); img.parentNode.insertBefore(wrap, img); wrap.appendChild(img);
    const hat = el('img', 'xm-lhat'); hat.src = A('logo-hat.webp'); hat.alt = ''; hat.setAttribute('aria-hidden', 'true'); hat.draggable = false;
    wrap.appendChild(hat);
  }
}
function hatDots(){
  for (const img of $$('img[src*="img/dot-"]')){
    const m = (img.getAttribute('src') || '').match(DOT_RE); if (!m) continue;
    img.src = A('dot-' + m[2] + '.webp');
  }
}
const WORD_TARGETS = ['h1.ap-h1', '.hx-tw', '.xm-title'];
function firstText(node){
  for (const n of node.childNodes) if (n.nodeType === 3 && n.textContent.trim()) return n;       // visible direct text first
  const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, { acceptNode:n => n.textContent.trim() ? 1 : 3 });
  return w.nextNode();
}
function placeWordHat(host){
  const t = firstText(host); if (!t) return;
  const i = t.textContent.search(/\S/); const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1);
  const cr = r.getBoundingClientRect(), hr = host.getBoundingClientRect(); if (!cr.width || !hr.width) return;
  let hat = $(':scope > .xm-what', host);
  if (!hat){
    if (getComputedStyle(host).position === 'static') host.classList.add('xm-whost');
    hat = el('img', 'xm-what'); hat.src = A('hat.webp'); hat.alt = ''; hat.setAttribute('aria-hidden', 'true'); hat.draggable = false; host.appendChild(hat);
  }
  const w = Math.max(18, cr.width * 1.05), h = w * 292 / 360;
  hat.style.width = w + 'px';
  hat.style.left = (cr.left - hr.left + cr.width / 2 - w * 446 / 1092) + 'px';     // band centre over the letter
  hat.style.top = (cr.top - hr.top + cr.height * .2 - h * 732 / 885) + 'px';        // band sits on the cap height
}
function hatWords(){ for (const s of WORD_TARGETS) for (const h of $$(s)) placeWordHat(h); }

/* ---------------- header: snow cap, bells and baubles ---------------- */
const CAP_SVG = `<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="100%" height="20"><defs>
<linearGradient id="xmS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#E9ECF6"/></linearGradient>
<filter id="xmF" x="-5%" y="-40%" width="110%" height="200%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.3" flood-color="#4A2B8C" flood-opacity=".28"/></filter>
<pattern id="xmP" width="140" height="20" patternUnits="userSpaceOnUse"><g fill="url(#xmS)">
<rect x="0" y="10" width="140" height="5"/><ellipse cx="10" cy="11" rx="14" ry="6"/><ellipse cx="150" cy="11" rx="14" ry="6"/><ellipse cx="34" cy="9.5" rx="15" ry="6.5"/>
<ellipse cx="60" cy="11" rx="13" ry="5.5"/><ellipse cx="85" cy="8.5" rx="17" ry="7.5"/><ellipse cx="111" cy="10.5" rx="14" ry="6"/><ellipse cx="131" cy="11" rx="11" ry="5"/><ellipse cx="-9" cy="11" rx="11" ry="5"/>
<circle cx="72" cy="7" r="3" fill="#fff"/><circle cx="23" cy="8" r="2.4" fill="#fff"/></g></pattern>
<linearGradient id="xmM" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".05" stop-color="#fff"/><stop offset=".95" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="xmK"><rect width="100%" height="20" fill="url(#xmM)"/></mask></defs>
<rect width="100%" height="20" fill="url(#xmP)" mask="url(#xmK)" filter="url(#xmF)"/></svg>`;
function decorateHeader(){
  const bar = $('#hdr .bar'), wrap = $('#hdr .wrap');
  if (bar && !$('.xm-cap', bar)){ const cap = el('div', 'xm-cap', CAP_SVG); bar.appendChild(cap); }
  if (wrap && !$('.xm-hang', wrap)){
    if (getComputedStyle(wrap).position === 'static') wrap.style.position = 'relative';
    const right = el('div', 'xm-hang r');
    const bells = el('button', 'xm-orn bells', `<i style="height:22px"></i><img src="${A('bells.webp')}" alt="" width="58" style="width:58px">`);
    bells.type = 'button'; bells.setAttribute('aria-label', 'Christmas countdown and promo');
    bells.addEventListener('click', () => { jingle(); bells.classList.remove('ring'); void bells.offsetWidth; bells.classList.add('ring'); setTimeout(openPop, 380); });
    bells.addEventListener('pointerenter', () => { bells.classList.remove('ring'); void bells.offsetWidth; bells.classList.add('ring'); });
    right.appendChild(bells);
    const left = el('div', 'xm-hang l');
    left.setAttribute('aria-hidden', 'true');
    left.innerHTML = `<span class="xm-orn" style="left:0;animation-delay:-1.2s"><i style="height:16px"></i><img src="${A('b-red.webp')}" alt="" style="width:30px"></span>
      <span class="xm-orn" style="left:38px;animation-delay:-3s;animation-duration:5.6s"><i style="height:34px"></i><img src="${A('b-gold.webp')}" alt="" style="width:24px"></span>
      <span class="xm-orn" style="left:70px;animation-delay:-.4s;animation-duration:4.2s"><i style="height:10px"></i><img src="${A('b-purple.webp')}" alt="" style="width:20px"></span>`;
    wrap.appendChild(right); wrap.appendChild(left);
  }
}

/* a short sleigh-bell jingle, made in the browser, only when someone taps the bells */
let ac = null;
function jingle(){
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = ac.currentTime, out = ac.createGain(); out.gain.value = .12; out.connect(ac.destination);
    for (let k = 0; k < 5; k++){
      const t = t0 + k * .07 + Math.random() * .03;
      for (const [f, a] of [[2637, 1], [3951, .55], [5274, .3], [6600, .18]]){
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = f * (1 + (Math.random() - .5) * .02);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + .35 + Math.random() * .2);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + .6);
      }
    }
  } catch (e) {}
}

/* ---------------- countdown ---------------- */
function left(){
  const ms = Math.max(0, XMAS - Date.now()), s = Math.floor(ms / 1000);
  return { ms, d:Math.floor(s / 86400), h:Math.floor(s % 86400 / 3600), m:Math.floor(s % 3600 / 60), s:s % 60 };
}
const pad = n => String(n).padStart(2, '0');
let pill = null;
function updatePill(){
  if (!pill) return;
  const L = left(), lab = pill.querySelector('span');
  if (L.ms > 0) lab.innerHTML = `<small>Christmas in</small><b>${L.d}d ${pad(L.h)}h ${pad(L.m)}m</b>`;
  else lab.innerHTML = Date.now() < BOXING ? `<small>iSell wishes you a</small><b>Merry Christmas</b>` : `<small>Season’s greetings</small><b>Christmas promo</b>`;
}
function makePill(){
  if (pill) return;
  pill = el('button', 'xm-pill', `<img src="${A('bells.webp')}" alt=""><span></span>`);
  pill.type = 'button'; pill.setAttribute('aria-label', 'Open the Christmas countdown and promo');
  pill.addEventListener('click', () => { jingle(); openPop(); });
  document.body.appendChild(pill); updatePill(); setInterval(updatePill, 20000);
}

/* ---------------- the pop-up ---------------- */
let dlg = null, popSnow = null, tick = 0;
function buildPop(){
  const L = left(), before = L.ms > 0, xmasDay = !before && Date.now() < BOXING;
  const title = before ? 'Christmas is <em>almost here</em>' : xmasDay ? 'Merry Christmas from <em>iSell</em>' : 'Season’s greetings from <em>iSell</em>';
  const sub = before ? 'Count down with us, and pick a gift from our Christmas promo. In store now at Rotana Mall, Liberty Mall and Arcades.'
    : 'Thank you for shopping with us this year. Our Christmas promo is still in store at Rotana Mall, Liberty Mall and Arcades.';
  const unit = (k, l) => `<div class="xm-u"><div class="xm-n" data-k="${k}"><span>00</span></div><div class="xm-l">${l}</div></div>`;
  const cards = PROMO.map(([id, name, price], i) => `<button type="button" class="xm-card" data-pid="${id}" style="animation-delay:${.25 + i * .06}s">
    <img class="tg" src="${A('holly.webp')}" alt=""><span class="im"><img src="img/p/x-${id}.webp?v=6" alt="" loading="lazy" decoding="async"></span>
    <span class="nm">${name}</span><span class="pr">${fmt(price)}</span></button>`).join('');
  const baubs = [['b-red', 9, 46, 34, -1.1], ['b-gold', 24, 70, 26, -2.3], ['b-purple', 76, 58, 28, -.4], ['b-silver', 91, 40, 32, -3]]
    .map(([f, x, len, w, dl], i) => `<span class="xm-baub b${i + 1}" style="left:${x}%;animation-delay:${dl}s"><i style="height:${len}px"></i><img src="${A(f + '.webp')}" alt="" style="width:${w}px"></span>`).join('');
  dlg = el('dialog', 'xm-pop');
  dlg.setAttribute('aria-labelledby', 'xmT');
  dlg.innerHTML = `<div class="xm-in">
    <canvas class="xm-snowin" aria-hidden="true"></canvas><div class="xm-garland" aria-hidden="true"></div><div aria-hidden="true">${baubs}</div>
    <button type="button" class="xm-x" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    <div class="xm-head"><span class="xm-eyebrow">iSell Christmas promo</span><h2 class="xm-title" id="xmT">${title}</h2><p class="xm-sub">${sub}</p></div>
    ${before ? `<div class="xm-cd" role="timer" aria-label="Time left until Christmas Day">${unit('d', 'Days')}<span class="xm-sep" aria-hidden="true">:</span>${unit('h', 'Hours')}<span class="xm-sep" aria-hidden="true">:</span>${unit('m', 'Minutes')}<span class="xm-sep" aria-hidden="true">:</span>${unit('s', 'Seconds')}</div>
    <p class="xm-due">Until Christmas Day, 25 December</p>` : ''}
    <div class="xm-promo"><div class="xm-ph"><b>Christmas promo</b><span>Tap a gift to see it</span></div>
      <div class="xm-row">${cards}</div>
      <div class="xm-act"><a class="xm-go" href="#/catalog">Shop all gifts</a><a class="xm-alt" href="${WA}" target="_blank" rel="noopener">Ask us on WhatsApp</a></div>
    </div></div>`;
  document.body.appendChild(dlg);
  const close = () => { if (dlg.open) dlg.close(); };
  $('.xm-x', dlg).addEventListener('click', close);
  dlg.addEventListener('click', e => {
    if (e.target === dlg) return close();                                     // tap on the dimmed backdrop
    if (e.target.closest('.xm-card, .xm-go')) close();                       // the shop's own handlers then open the product or the catalog
  });
  dlg.addEventListener('close', () => { clearInterval(tick); if (popSnow){ popSnow.stop(); popSnow = null; } });
}
function renderCd(first){
  const L = left(); if (!dlg) return;
  if (L.ms <= 0 && $('.xm-cd', dlg)){ dlg.remove(); dlg = null; return; }
  for (const k of ['d', 'h', 'm', 's']){
    const box = $(`.xm-n[data-k="${k}"]`, dlg); if (!box) continue;
    const v = pad(L[k]), sp = box.firstElementChild;
    if (sp.textContent !== v){ sp.textContent = v; if (!first){ box.classList.remove('flip'); void box.offsetWidth; box.classList.add('flip'); } }
  }
}
function openPop(){
  if (!dlg) buildPop();
  if (dlg.open) return;
  try { sessionStorage.setItem('isell_xm_pop', '1'); } catch (e) {}
  renderCd(true); if (!dlg) buildPop();
  if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  clearInterval(tick); tick = setInterval(() => renderCd(false), 1000);
  if (!RM.matches){ const c = $('.xm-snowin', dlg); popSnow = snow(c, { host:$('.xm-in', dlg), max:60 }); }
  requestAnimationFrame(() => placeWordHat($('.xm-title', dlg)));
  $('.xm-x', dlg).focus({ preventScroll:true });
}
function autoPop(){
  let seen = false; try { seen = sessionStorage.getItem('isell_xm_pop') === '1'; } catch (e) {}
  if (seen) return;
  let tries = 0;
  const tryOpen = () => {
    if (++tries > 40) return;
    const busy = $('.consent.on') || document.body.classList.contains('lock') || $('dialog[open]') || $('#splash:not([hidden])') && getComputedStyle($('#splash')).display !== 'none' && getComputedStyle($('#splash')).opacity !== '0';
    if (busy) return setTimeout(tryOpen, 1500);
    openPop();
  };
  setTimeout(tryOpen, 3200);
}

/* ---------------- start ---------------- */
let queued = false;
function scan(){ queued = false; hatLogos(); hatDots(); decorateHeader(); hatWords(); }
function queue(){ if (!queued){ queued = true; requestAnimationFrame(scan); } }
function start(){
  scan(); startSnow(); makePill(); autoPop();
  new MutationObserver(muts => { for (const m of muts) if (m.addedNodes.length){ queue(); break; } }).observe(document.body, { childList:true, subtree:true });
  addEventListener('resize', () => { clearTimeout(start.rt); start.rt = setTimeout(hatWords, 150); }, { passive:true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(hatWords);
  setTimeout(hatWords, 1600); setTimeout(hatWords, 3500);    // after the heading's entrance animation
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
