/* iSell Books app helper: lets Windows, Mac and Android install the books as an app.
   The page itself comes from the network first, so updates show straight away; the saved copy only opens the app when the internet is down.
   Database calls (Supabase) never pass through here and are never saved. */
const VER = 'isell-books-v1';
self.addEventListener('install', e => { e.waitUntil(caches.open(VER).then(c => c.addAll(['./', 'icons/icon-192.png'])).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('isell-books-') && x !== VER).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith('/books/')) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { if (res.ok) caches.open(VER).then(c => c.put('./', res.clone())); return res; }).catch(() => caches.match('./').then(r => r || Response.error())));
  }
});
