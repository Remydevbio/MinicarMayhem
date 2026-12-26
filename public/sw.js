// Lets the installed game start without a connection. The network always comes first, so nobody plays an old version;
// only files whose name changes with their content are taken from the store straight away.
const STORE = 'minicar-1', HASHED = /\/assets\/[^/]+-[\w-]{8}\.(js|css|woff2?)$/, plain = (u) => u.split(/[?#]/)[0];
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('minicar-') && k !== STORE) await caches.delete(k); await self.clients.claim(); })()));
const put = async (req, res) => { if (res.ok && res.status === 200) await (await caches.open(STORE)).put(plain(req.url), res); };
self.addEventListener('fetch', (e) => {
  const { request: r } = e, url = plain(r.url); if (r.method !== 'GET' || !url.startsWith(self.registration.scope) || r.headers.has('range')) return;
  e.respondWith((async () => {
    const kept = async () => (await caches.open(STORE)).match(url);
    if (HASHED.test(url)) { const k = await kept(); if (k) return k; }
    try { const res = await fetch(r); e.waitUntil(put(r, res.clone())); return res; } catch (err) { const k = await kept(); if (k) return k; throw err; }
  })());
});
// the page names what it uses: add what is missing, drop scripts and styles of older versions
self.addEventListener('message', (e) => {
  const want = [...new Set((e.data?.keep ?? []).map(plain))].filter((u) => u.startsWith(self.registration.scope)); if (!want.length) return;
  e.waitUntil((async () => {
    const c = await caches.open(STORE), have = (await c.keys()).map((r) => r.url);
    await Promise.all(want.filter((u) => !have.includes(u)).map((u) => c.add(u).catch(() => {})));
    if (want.some((u) => /index-[\w-]{8}\.js$/.test(u))) for (const u of have) if (/\/index-[\w-]{8}\.(js|css)$/.test(u) && !want.includes(u)) await c.delete(u);
  })());
});
