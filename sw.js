/* iSell website offline helper.
   - Pages: try the network first (3.5 s), fall back to the saved copy when the connection is bad.
   - Pictures, fonts: use the saved copy, refresh it quietly in the background.
   - Database (Supabase), analytics and staff pages are never saved here. */
const VER = 'isell-v3';
const SHELL = ['./', 'index.html', 'img/hero-silk.webp'];
const NEVER = /\/(admin|accessories)\.html/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VER).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function timeout(ms) { return new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms)); }

async function pageFirst(req) {
  const c = await caches.open(VER);
  const net = fetch(req, { cache: 'no-store' }).then(res => {
    if (res && res.ok) c.put('index.html', res.clone());   // keep the saved copy fresh even when the network was slow
    return res;
  });
  try {
    return await Promise.race([net, timeout(8000)]);
  } catch (err) {
    return (await c.match('index.html')) || (await c.match('./')) || Response.error();
  }
}

async function savedFirst(req) {
  const c = await caches.open(VER);
  const hit = await c.match(req);
  const fresh = fetch(req).then(res => {
    if (res && res.ok && res.type !== 'opaque') c.put(req, res.clone());
    return res;
  }).catch(() => null);
  return hit || (await fresh) || Response.error();
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;

  if (same && NEVER.test(url.pathname)) return;
  if (req.mode === 'navigate' && same) {
    if (url.pathname === '/' || url.pathname === '/index.html') e.respondWith(pageFirst(req));
    return;
  }
  if (same && /\.(webp|png|jpg|jpeg|svg|ico)$/i.test(url.pathname)) { e.respondWith(savedFirst(req)); return; }
  if (url.hostname === 'fonts.gstatic.com' || url.hostname === 'fonts.googleapis.com') { e.respondWith(savedFirst(req)); return; }
  /* everything else (database, analytics, video) goes straight to the network */
});
