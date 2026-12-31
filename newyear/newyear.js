/* iSell New Year layer (31 Dec 2026 to 7 Jan 2027): fireworks, a live countdown to midnight (Lusaka time),
   a party hat on Dot, gold stars under the header, a blessing and the New Year promo.
   It only adds things on top of the site. Nothing in index.html depends on it.
   Switch off: set ENABLED = false below. It also switches itself off after 7 January 2027.
   Test: ?ny=1 shows it outside its dates, ?ny=0 hides it, ?nyt=-20 pretends it is 20 seconds to midnight,
   ?nyt=3600 pretends it is 1 am on New Year's Day. */
(() => {
'use strict';
const ENABLED = true;
const START = Date.parse('2026-12-31T00:00:00+02:00');
const END = Date.parse('2027-01-08T00:00:00+02:00');
const NY = Date.parse('2027-01-01T00:00:00+02:00');        // midnight in Lusaka (UTC+2)
const WA = 'https://wa.me/260978088880?text=' + encodeURIComponent('Hi iSell! Happy New Year. I would like to ask about your New Year promo.');
const PROMO = [   // New Year promo posters (Dec 27). Each price matches the site.
  ['ip18pm', 'iPhone 18 Pro Max 256GB', 38500, 'img/i/b47eaa5e9a18.webp'],
  ['sony-wf-1000xm5', 'Sony WF-1000XM5 Earbuds', 5750, 'img/p/x-sony-wf-1000xm5.webp'],
  ['sc-boom2-plus', 'soundcore Boom 2 Plus Speaker', 5500, 'img/p/x-sc-boom2-plus.webp'],
  ['sc-liberty5-pro', 'soundcore Liberty 5 Pro Earbuds', 5250, 'img/p/eb-sc-liberty5-pro.webp'],
  ['anker-solix-c200-dc', 'Anker SOLIX C200 DC Power Station', 4900, 'img/p/pb-anker-solix-c200-dc.webp'],
  ['sc-motion-x600', 'soundcore Motion X600 Speaker', 4200, 'img/p/spk-sc-motion-x600.webp'],
  ['sc-space-one-pro', 'soundcore Space One Pro Headphones', 3500, 'img/p/hp-sc-space-one-pro.webp'],
  ['sc-motion-plus', 'soundcore Motion+ Speaker', 2600, 'img/p/spk-sc-motion-plus.webp'],
  ['anker-737-24k', 'Anker 737 Power Bank 24K 140W', 2500, 'img/p/pb-anker-737-24k.webp'],
  ['sc-q30', 'soundcore Q30 Headphones', 2100, 'img/p/hp-sc-q30.webp'],
  ['anker-prime-12k-130w', 'Anker Prime Power Bank 12K 130W', 1800, 'img/p/pb-anker-prime-12k-130w.webp'],
  ['anker-maggo-10k-slim', 'Anker MagGo Power Bank 10K Slim', 1400, 'img/p/pb-anker-maggo-10k-slim.webp'],
  ['sc-select4go', 'soundcore Select 4 Go Speaker', 950, 'img/p/spk-sc-select4go.webp']
];

let q = null, qt = null;
try { const u = new URLSearchParams(location.search); q = u.get('ny'); qt = u.get('nyt'); } catch (e) {}
let OFF = 0;                                                  // test clock offset (only with ?nyt=)
if (qt != null && qt !== '' && isFinite(+qt)) OFF = NY + (+qt) * 1000 - Date.now();
const now = () => Date.now() + OFF;
const t0 = now();
if (!ENABLED || q === '0' || (q !== '1' && qt == null && (t0 < START || t0 >= END))) return;

const root = document.documentElement;
root.classList.add('newyear');
const BASE = (document.currentScript && document.currentScript.src) ? new URL('.', document.currentScript.src).href : 'newyear/';
const A = f => BASE + f;
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const fmt = n => 'K' + n.toLocaleString('en-US');
const pad = n => String(n).padStart(2, '0');
const isNew = () => now() >= NY;
const lite = () => root.classList.contains('phone') || root.classList.contains('lite') || innerWidth < 640;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

/* ---------------- fireworks engine ----------------
   dark: the night sky in the pop-up, glowing light with trails.
   light: the page itself, deeper colours so each burst reads on the site's pale background. */
const PAL = {
  dark: ['#FFD166', '#FFB703', '#C084FC', '#A78BFA', '#F472B6', '#FB7185', '#5EEAD4', '#7DD3FC', '#FFFFFF', '#BEF264', '#FDBA74'],
  light: ['#E09A12', '#C7820A', '#7C3AED', '#6D28D9', '#DB2777', '#E11D48', '#0D9488', '#0284C7', '#12936A', '#EA580C', '#9333EA']
};
const GOLD = { dark: ['#FFE29A', '#FFD166', '#F6B93B'], light: ['#D4900F', '#B97A06', '#E8A317'] };
const spriteCache = {};
function sprite(col, dark){
  const k = col + dark; if (spriteCache[k]) return spriteCache[k];
  const c = document.createElement('canvas'), s = 32; c.width = c.height = s; const g = c.getContext('2d');
  const r = s / 2, grd = g.createRadialGradient(r, r, 0, r, r, r);
  if (dark){ grd.addColorStop(0, '#fff'); grd.addColorStop(.18, col); grd.addColorStop(.45, col + '66'); grd.addColorStop(1, col + '00'); }
  else { grd.addColorStop(0, col); grd.addColorStop(.38, col); grd.addColorStop(.55, col + '55'); grd.addColorStop(1, col + '00'); }
  g.fillStyle = grd; g.fillRect(0, 0, s, s); return (spriteCache[k] = c);
}
let textPts = null;                                          // "2027" as points, for the midnight burst
function pointsFor(str){
  const c = document.createElement('canvas'), w = 360, h = 140; c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 120px "Outfit","Inter Tight",system-ui,sans-serif';
  g.fillText(str, w / 2, h / 2 + 6);
  const d = g.getImageData(0, 0, w, h).data, pts = [];
  for (let y = 0; y < h; y += 6) for (let x = 0; x < w; x += 6) if (d[(y * w + x) * 4 + 3] > 128) pts.push([(x - w / 2) / w, (y - h / 2) / w]);
  return pts;
}
function fireworks(canvas, opts){
  const dark = !!opts.dark, g = canvas.getContext('2d'); if (!g) return null;
  let W = 1, H = 1, dpr = 1, parts = [], rockets = [], raf = 0, last = 0, running = true, timer = 0, mode = opts.mode || 'calm';
  const pal = dark ? PAL.dark : PAL.light, gold = dark ? GOLD.dark : GOLD.light;
  function size(){
    dpr = Math.min(window.devicePixelRatio || 1, dark ? 2 : 1.5);
    const b = opts.host ? opts.host.getBoundingClientRect() : { width:innerWidth, height:innerHeight };
    W = Math.max(1, b.width); H = Math.max(1, b.height);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const unit = () => Math.min(W, H, 900);
  function burst(x, y, kind, scale = 1){
    const U = unit() * scale, many = lite() ? .6 : 1;
    const c1 = pick(pal), c2 = Math.random() < .45 ? pick(pal) : c1;
    kind = kind || pick(['peony', 'peony', 'ring', 'willow', 'glitter', 'peony2', 'heart']);
    if (kind === 'text'){
      if (!textPts) textPts = pointsFor('2027');
      const S = U * (dark ? 1.05 : .9);
      for (const [px, py] of textPts){
        parts.push({ x, y, tx:x + px * S, ty:y + py * S, vx:0, vy:0, life:150, max:150, col:Math.random() < .5 ? pick(gold) : pick(pal), sz:dark ? 2.4 : 2.2, drag:.9, grav:.012, shape:true, hist:[] });
      }
      return;
    }
    const n = Math.round((kind === 'ring' ? 54 : kind === 'willow' ? 70 : kind === 'heart' ? 64 : 96) * many);
    const sp = U * (kind === 'willow' ? .0105 : .0128) * rnd(.85, 1.15);
    const tilt = rnd(.55, 1);
    for (let i = 0; i < n; i++){
      let vx, vy;
      if (kind === 'ring'){ const a = i / n * Math.PI * 2; vx = Math.cos(a) * sp; vy = Math.sin(a) * sp * tilt; }
      else if (kind === 'heart'){
        const a = i / n * Math.PI * 2, hx = 16 * Math.sin(a) ** 3, hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
        vx = hx / 17 * sp; vy = hy / 17 * sp;
      }
      else { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * .25 + .75 * Math.random() ** .5; vx = Math.cos(a) * sp * r; vy = Math.sin(a) * sp * r; }
      const willow = kind === 'willow', glit = kind === 'glitter';
      parts.push({ x, y, vx, vy, life:willow ? rnd(120, 160) : rnd(60, 95), max:0, col:willow ? pick(gold) : (kind === 'peony2' && i % 2 ? c2 : c1),
        sz:(dark ? 2.1 : 2) * (willow ? .9 : 1), drag:willow ? .965 : .975, grav:willow ? .02 : .034, twinkle:glit || willow, spark:glit, hist:[] });
      parts[parts.length - 1].max = parts[parts.length - 1].life;
    }
    if (dark) parts.push({ x, y, vx:0, vy:0, life:14, max:14, col:'#ffffff', sz:U * .05, drag:1, grav:0, flash:true, hist:[] });
  }
  function rocket(x, ty, kind, scale){
    rockets.push({ x, y:H + 10, vx:rnd(-.6, .6), vy:-Math.sqrt(2 * .05 * (H + 10 - ty)) * rnd(.98, 1.02), ty, kind, scale, col:pick(gold), hist:[] });
  }
  function schedule(){
    clearTimeout(timer); if (!running) return;
    let wait;
    if (mode === 'show'){                                           // midnight finale
      const n = Math.random() < .35 ? 2 : 1;
      for (let i = 0; i < n; i++){
        const x = rnd(W * .12, W * .88), y = rnd(H * .12, H * .45);
        if (dark || Math.random() < .5) rocket(x, y, null, rnd(.8, 1.15)); else burst(x, y, null, rnd(.7, 1.05));
      }
      wait = rnd(260, 620) * (lite() ? 1.5 : 1);
    } else if (mode === 'sky'){                                     // the pop-up's steady night sky
      const x = rnd(W * .12, W * .88), y = rnd(H * .06, H * .24);
      if (Math.random() < .55) rocket(x, y, null, rnd(.36, .52)); else burst(x, y, null, rnd(.32, .48));
      wait = rnd(900, 1800);
    } else {                                                        // calm: a gentle burst now and then over the page
      const x = rnd(W * .08, W * .92), y = rnd(H * .1, H * .34);
      burst(x, y, null, rnd(.4, .55) * (W < 640 ? 1.3 : 1));
      if (Math.random() < .3) setTimeout(() => running && burst(x + rnd(-120, 120), y + rnd(-30, 50), null, rnd(.26, .36)), 380);
      wait = (isNew() ? rnd(8000, 13000) : rnd(4200, 7500)) * (lite() ? 1.4 : 1);
    }
    timer = setTimeout(schedule, wait);
  }
  function frame(t){
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(40, t - (last || t)) / 16.67; last = t;
    if (dark){
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = `rgba(0,0,0,${Math.min(1, .2 * dt)})`; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter';
    } else g.clearRect(0, 0, W, H);
    for (let i = rockets.length - 1; i >= 0; i--){
      const r = rockets[i];
      r.hist.push(r.x, r.y); if (r.hist.length > 16) r.hist.splice(0, 2);
      r.x += r.vx * dt; r.y += r.vy * dt; r.vy += .05 * dt;
      if (r.vy >= -.6 || r.y <= r.ty){ burst(r.x, r.y, r.kind, r.scale); rockets.splice(i, 1); continue; }
      g.globalAlpha = 1; drawTrail(r.hist, r.x, r.y, r.col, 1.6);
      if (dark && Math.random() < .5) parts.push({ x:r.x, y:r.y, vx:rnd(-.4, .4), vy:rnd(.2, .9), life:20, max:20, col:r.col, sz:1.2, drag:.95, grav:.02, hist:[] });
    }
    for (let i = parts.length - 1; i >= 0; i--){
      const p = parts[i];
      p.life -= dt; if (p.life <= 0 || p.y > H + 40){ parts.splice(i, 1); continue; }
      const k = p.life / p.max;
      if (p.flash){ g.globalAlpha = k * .5; const s = sprite('#ffffff', true); g.drawImage(s, p.x - p.sz, p.y - p.sz, p.sz * 2, p.sz * 2); continue; }
      if (p.shape && p.life > p.max - 46){                          // fly into the "2027" letters, then hang and drift down
        p.x += (p.tx - p.x) * .12 * dt; p.y += (p.ty - p.y) * .12 * dt;
      } else {
        if (!dark || !p.shape){ p.hist.push(p.x, p.y); if (p.hist.length > (dark ? 6 : 10)) p.hist.splice(0, 2); }
        p.vx *= Math.pow(p.drag, dt); p.vy = p.vy * Math.pow(p.drag, dt) + p.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      let a = Math.min(1, k * 1.6);
      if (p.twinkle && k < .6) a *= Math.random() < .35 ? .15 : 1;
      g.globalAlpha = a * (dark ? 1 : .92);
      if (p.hist.length > 2) drawTrail(p.hist, p.x, p.y, p.col, p.sz * .75);
      const s = p.sz * (dark ? 3.2 : 2.4) * (p.shape ? 1 : .6 + .4 * k);
      g.drawImage(sprite(p.col, dark), p.x - s, p.y - s, s * 2, s * 2);
      if (p.spark && Math.random() < .06 * dt) parts.push({ x:p.x, y:p.y, vx:rnd(-.5, .5), vy:rnd(-.2, .6), life:18, max:18, col:pick(gold), sz:1, drag:.94, grav:.03, twinkle:true, hist:[] });
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (confetti.length) drawConfetti(dt);
  }
  function drawTrail(h, x, y, col, w){
    g.strokeStyle = col; g.lineCap = 'round';
    const n = h.length / 2, ga = g.globalAlpha;
    for (let j = 0; j < n; j++){
      const x0 = h[j * 2], y0 = h[j * 2 + 1], x1 = j + 1 < n ? h[j * 2 + 2] : x, y1 = j + 1 < n ? h[j * 2 + 3] : y;
      g.globalAlpha = ga * (j + 1) / (n + 1) * .7; g.lineWidth = w * (j + 1) / n;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    g.globalAlpha = ga;
  }
  /* confetti, for the moment the clock hits midnight */
  const confetti = [];
  function addConfetti(n){
    const cols = dark ? PAL.dark : PAL.light.concat(GOLD.light);
    for (let i = 0; i < n * (lite() ? .6 : 1); i++) confetti.push({ x:rnd(0, W), y:rnd(-H * .6, -10), w:rnd(5, 9), h:rnd(8, 14), vy:rnd(1.4, 3), vx:rnd(-.6, .6),
      r:rnd(0, 6.28), vr:rnd(-.12, .12), ph:rnd(0, 6.28), col:pick(cols) });
  }
  function drawConfetti(dt){
    for (let i = confetti.length - 1; i >= 0; i--){
      const c = confetti[i]; c.y += c.vy * dt; c.ph += .05 * dt; c.x += (c.vx + Math.sin(c.ph) * .8) * dt; c.r += c.vr * dt;
      if (c.y > H + 20){ confetti.splice(i, 1); continue; }
      g.save(); g.translate(c.x, c.y); g.rotate(c.r); g.scale(1, Math.cos(c.ph * 1.7)); g.globalAlpha = .95; g.fillStyle = c.col;
      g.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); g.restore();
    }
  }
  const onVis = () => { if (document.hidden){ cancelAnimationFrame(raf); clearTimeout(timer); } else if (running){ last = 0; raf = requestAnimationFrame(frame); schedule(); } };
  size(); raf = requestAnimationFrame(frame);
  const ro = new ResizeObserver(size); ro.observe(opts.host || document.documentElement);
  document.addEventListener('visibilitychange', onVis);
  if (opts.delay != null) timer = setTimeout(schedule, opts.delay); else schedule();
  return {
    burst:(x, y, kind, s) => burst(x, y, kind, s),
    rocket:(x, y, kind, s) => rocket(x, y, kind, s),
    confetti:addConfetti,
    get W(){ return W; }, get H(){ return H; },
    setMode(m){ mode = m; schedule(); },
    stop(){ running = false; cancelAnimationFrame(raf); clearTimeout(timer); ro.disconnect(); document.removeEventListener('visibilitychange', onVis); g.clearRect(0, 0, W, H); }
  };
}

/* ---------------- page fireworks ---------------- */
let page = null;
function startPage(){
  if (RM.matches || page) return;
  const c = el('canvas', 'ny-fw'); c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
  page = fireworks(c, { mode:'calm', delay:1800 }); if (page) page.canvas = c;
}
function stopPage(){ if (page){ page.stop(); page.canvas.remove(); page = null; } }
RM.addEventListener && RM.addEventListener('change', () => RM.matches ? stopPage() : startPage());

/* ---------------- Dot gets a party hat, the logo gets gold sparkles ---------------- */
const DOT_RE = /(^|\/)img\/dot-(head|hello|main)\.webp(\?.*)?$/;
function hatDots(){
  for (const img of $$('img[src*="img/dot-"]')){
    const m = (img.getAttribute('src') || '').match(DOT_RE); if (!m) continue;
    img.src = A('dot-' + m[2] + '.webp');
  }
}
const SPARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="nyG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE7A3"/><stop offset=".55" stop-color="#F2B233"/><stop offset="1" stop-color="#C98A12"/></linearGradient></defs><path fill="url(#nyG)" d="M12 0c.9 6.2 5.1 10.6 12 12-6.9 1.4-11.1 5.8-12 12-.9-6.2-5.1-10.6-12-12C6.9 10.6 11.1 6.2 12 0z"/></svg>';
function sparkLogos(){
  for (const img of $$('img.logo3d')){
    if (img.parentElement && img.parentElement.classList.contains('ny-logo')) continue;
    const wrap = el('span', 'ny-logo'); img.parentNode.insertBefore(wrap, img); wrap.appendChild(img);
    for (const [x, y, s, d] of [[-4, 6, 13, 0], [94, -10, 16, .9], [104, 62, 10, 1.7]]){
      const sp = el('i', 'ny-spark', SPARK); sp.style.cssText = `left:${x}%;top:${y}%;width:${s}px;height:${s}px;animation-delay:${d}s`; wrap.appendChild(sp);
    }
  }
}

/* ---------------- gold stars hanging under the header ---------------- */
const STAR = (w, id) => `<svg viewBox="0 0 40 40" width="${w}" height="${w}" aria-hidden="true"><defs><radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FFF4CC"/><stop offset=".35" stop-color="#F6C453"/><stop offset=".8" stop-color="#C98A12"/><stop offset="1" stop-color="#9A6608"/></radialGradient></defs>
<path fill="url(#${id})" stroke="#A8700A" stroke-width=".6" d="M20 2.5l5.1 11.2 12.2 1.2-9.1 8.2 2.6 12-10.8-6.2-10.8 6.2 2.6-12-9.1-8.2 12.2-1.2z"/>
<path fill="#fff" opacity=".55" d="M20 6.5l2.6 6.4-2.6 9-2.6-9z"/></svg>`;
function decorateHeader(){
  const wrap = $('#hdr .wrap'); if (!wrap || $('.ny-hang', wrap)) return;
  if (getComputedStyle(wrap).position === 'static') wrap.style.position = 'relative';
  const right = el('div', 'ny-hang r');
  const btn = el('button', 'ny-orn main', `<i style="height:20px"></i><span class="ny-tag">${STAR(44, 'nyS0')}<b>2027</b></span>`);
  btn.type = 'button'; btn.setAttribute('aria-label', 'New Year countdown, blessing and promo');
  btn.addEventListener('click', () => { btn.classList.remove('ring'); void btn.offsetWidth; btn.classList.add('ring'); popFrom(btn); setTimeout(openPop, 360); });
  right.appendChild(btn);
  const left = el('div', 'ny-hang l'); left.setAttribute('aria-hidden', 'true');
  left.innerHTML = `<span class="ny-orn" style="left:0;animation-delay:-1.4s"><i style="height:14px"></i>${STAR(24, 'nyS1')}</span>
    <span class="ny-orn" style="left:34px;animation-delay:-3.1s;animation-duration:5.4s"><i style="height:32px"></i>${STAR(18, 'nyS2')}</span>
    <span class="ny-orn" style="left:62px;animation-delay:-.5s;animation-duration:4.3s"><i style="height:8px"></i>${STAR(14, 'nyS3')}</span>`;
  wrap.appendChild(right); wrap.appendChild(left);
}
function popFrom(node){                     // a small burst from whatever was tapped
  if (!page || !node) return;
  const b = node.getBoundingClientRect(); page.burst(b.left + b.width / 2, b.top + b.height / 2, 'glitter', .3);
}

/* ---------------- countdown ---------------- */
function left(){
  const ms = Math.max(0, NY - now()), s = Math.ceil(ms / 1000);
  return { ms, d:Math.floor(s / 86400), h:Math.floor(s % 86400 / 3600), m:Math.floor(s % 3600 / 60), s:s % 60 };
}
let pill = null;
const FW_ICON = '<svg class="ny-ico" viewBox="0 0 40 40" aria-hidden="true"><g stroke-linecap="round" stroke-width="2.4">' +
  [0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => `<line x1="20" y1="11" x2="20" y2="4" stroke="${['#FFD166', '#F472B6', '#7DD3FC', '#C084FC'][i % 4]}" transform="rotate(${a} 20 20)"/>`).join('') +
  '</g><circle cx="20" cy="20" r="3.6" fill="#FFE29A"/></svg>';
function updatePill(){
  if (!pill) return;
  const L = left(), lab = $('span', pill);
  const txt = L.ms > 0
    ? `<small>New Year in</small><b>${L.d ? L.d + 'd ' : ''}${L.d || L.h ? pad(L.h) + 'h ' : ''}${pad(L.m)}m ${pad(L.s)}s</b>`
    : `<small>Happy New Year</small><b>2027 · God bless you</b>`;
  if (lab.innerHTML !== txt) lab.innerHTML = txt;
}
function makePill(){
  if (pill) return;
  pill = el('button', 'ny-pill', `${FW_ICON}<span></span>`);
  pill.type = 'button'; pill.setAttribute('aria-label', 'Open the New Year countdown, blessing and promo');
  pill.addEventListener('click', () => { popFrom(pill); openPop(); });
  document.body.appendChild(pill); updatePill();
}

/* ---------------- the pop-up ---------------- */
let dlg = null, sky = null;
function buildPop(){
  const after = isNew();
  const unit = (k, l) => `<div class="ny-u"><div class="ny-n" data-k="${k}"><span>00</span></div><div class="ny-l">${l}</div></div>`;
  const sep = '<span class="ny-sep" aria-hidden="true">:</span>';
  const cards = PROMO.map(([id, name, price, img], i) => `<button type="button" class="ny-card" data-pid="${id}" style="animation-delay:${.3 + i * .05}s">
    <span class="im"><img src="${img}" alt="" loading="lazy" decoding="async"></span><span class="nm">${name}</span><span class="pr">${fmt(price)}</span></button>`).join('');
  dlg = el('dialog', 'ny-pop' + (after ? ' is-new' : ''));
  dlg.setAttribute('aria-labelledby', 'nyT');
  dlg.innerHTML = `<div class="ny-in">
    <div class="ny-stars" aria-hidden="true"></div><div class="ny-rays" aria-hidden="true"></div><canvas class="ny-sky" aria-hidden="true"></canvas>
    <button type="button" class="ny-x" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    <div class="ny-head">
      <div class="ny-year" aria-hidden="true"><span>2</span><span>0</span><span>2</span><span class="ny-last"><span class="ny-roll"><i>6</i><i>7</i></span></span></div>
      <h2 class="ny-title" id="nyT"></h2>
    </div>
    <div class="ny-cdwrap"><div class="ny-cd" role="timer" aria-label="Time left until midnight">${unit('h', 'Hours')}${sep}${unit('m', 'Minutes')}${sep}${unit('s', 'Seconds')}</div>
      <p class="ny-due">Until midnight, 1 January 2027</p></div>
    <div class="ny-bless">
      <p class="ny-bl">May God bless you and guide you in the new year.</p>
      <p class="ny-verse">“The Lord bless thee, and keep thee.” <span>Numbers 6:24</span></p>
      <p class="ny-from">With love from all of us at iSell</p>
    </div>
    <div class="ny-promo"><div class="ny-ph"><b>New Year promo</b><span>Tap a product to see it</span></div>
      <div class="ny-row">${cards}</div>
      <div class="ny-act"><a class="ny-go" href="#/catalog">Shop the New Year promo</a><a class="ny-alt" href="${WA}" target="_blank" rel="noopener">Ask us on WhatsApp</a></div>
    </div></div>`;
  document.body.appendChild(dlg);
  setTitle();
  const close = () => { if (dlg.open) dlg.close(); };
  $('.ny-x', dlg).addEventListener('click', close);
  dlg.addEventListener('click', e => {
    if (e.target === dlg) return close();                                     // tap on the dimmed backdrop
    if (e.target.closest('.ny-card, .ny-go')) close();                       // the shop's own handlers then open the product or the catalog
  });
  dlg.addEventListener('close', () => { if (sky){ sky.stop(); sky = null; } });
}
function setTitle(){
  if (!dlg) return;
  const t = $('.ny-title', dlg);
  t.innerHTML = isNew() ? 'Happy New Year from <em>iSell</em>' : 'Counting down to <em>2027</em>';
}
function renderCd(first){
  if (!dlg || dlg.classList.contains('is-new')) return;
  const L = left();
  const vals = { h:L.d * 24 + L.h, m:L.m, s:L.s };
  for (const k of ['h', 'm', 's']){
    const box = $(`.ny-n[data-k="${k}"]`, dlg); if (!box) continue;
    const v = pad(vals[k]), sp = box.firstElementChild;
    if (sp.textContent !== v){ sp.textContent = v; if (!first && !RM.matches){ box.classList.remove('flip'); void box.offsetWidth; box.classList.add('flip'); } }
  }
}
function openPop(){
  if (!dlg) buildPop();
  if (dlg.open) return;
  try { sessionStorage.setItem('isell_ny_pop', '1'); } catch (e) {}
  renderCd(true);
  if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  if (!RM.matches){
    sky = fireworks($('.ny-sky', dlg), { dark:true, host:$('.ny-in', dlg), mode:'sky', delay:500 });
    if (sky && isNew()) setTimeout(() => sky && sky.burst(sky.W / 2, sky.H * .2, 'text', .55), 700);
  }
  $('.ny-x', dlg).focus({ preventScroll:true });
}
function autoPop(){
  let seen = false; try { seen = sessionStorage.getItem('isell_ny_pop') === '1'; } catch (e) {}
  if (seen) return;
  let tries = 0;
  const tryOpen = () => {
    if (++tries > 40) return;
    if (busy()) return setTimeout(tryOpen, 1500);
    openPop();
  };
  setTimeout(tryOpen, 3200);
}
function busy(){
  const sp = $('#splash:not([hidden])');
  return $('.consent.on') || document.body.classList.contains('lock') || $('dialog[open]:not(.ny-pop)') ||
    (sp && getComputedStyle(sp).display !== 'none' && getComputedStyle(sp).opacity !== '0');
}

/* ---------------- midnight ---------------- */
let celebrated = isNew();
function midnight(){
  celebrated = true;
  root.classList.add('ny-now');
  updatePill(); setTitle();
  if (dlg){
    dlg.classList.add('is-new', 'ny-turn');
    if (!dlg.open && !busy()) openPop();
    if (sky){ sky.setMode('show'); sky.burst(sky.W / 2, sky.H * .22, 'text', .55); sky.confetti(90); setTimeout(() => sky && sky.setMode('sky'), 30000); }
  } else if (!busy()){ openPop(); if (dlg) dlg.classList.add('ny-turn'); if (sky){ sky.setMode('show'); sky.confetti(90); setTimeout(() => sky && sky.setMode('sky'), 30000); } }
  if (page){
    page.setMode('show'); page.confetti(160);
    page.burst(page.W / 2, page.H * .28, 'text', .7);
    setTimeout(() => page && page.setMode('calm'), 45000);
  }
}
function welcome(){                                   // on New Year's Day: a short welcome show once per visit
  if (!page) return;
  let done = false; try { done = sessionStorage.getItem('isell_ny_hello') === '1'; sessionStorage.setItem('isell_ny_hello', '1'); } catch (e) {}
  if (done) return;
  setTimeout(() => { if (!page) return; page.setMode('show'); page.confetti(70); setTimeout(() => page && page.setMode('calm'), 7000); }, 2600);
}
function tick(){
  updatePill(); renderCd(false);
  if (!celebrated && isNew()) midnight();
  if (!q && !qt && now() >= END){ stopPage(); root.classList.remove('newyear'); if (pill) pill.remove(); }
}

/* ---------------- start ---------------- */
let queued = false;
function scan(){ queued = false; hatDots(); sparkLogos(); decorateHeader(); }
function queue(){ if (!queued){ queued = true; requestAnimationFrame(scan); } }
function start(){
  if (isNew()) root.classList.add('ny-now');
  scan(); startPage(); makePill(); autoPop();
  if (isNew()) welcome();
  setInterval(tick, 1000);
  new MutationObserver(muts => { for (const m of muts) if (m.addedNodes.length){ queue(); break; } }).observe(document.body, { childList:true, subtree:true });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
