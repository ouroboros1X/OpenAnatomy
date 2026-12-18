/* RELEASE is set by the production build. */
const shellName = 'human-atlas-shell-' + RELEASE.revision;
const geometryCache = 'human-atlas-geometry-v1';
const shellPaths = new Set(RELEASE.shell.map(file => file.path));
const geometryPaths = new Set(RELEASE.geometry);
const hex = buffer => [...new Uint8Array(buffer)].map(n => n.toString(16).padStart(2,'0')).join('');

self.addEventListener('install', event => {
 event.waitUntil((async () => {
  const cache = await caches.open(shellName);
  try {
   for (const file of RELEASE.shell) {
    const response = await fetch(file.path, {cache:'reload', credentials:'omit', redirect:'error'});
    if (!response.ok) throw Error('Unable to cache ' + file.path);
    const bytes = await response.clone().arrayBuffer();
    if (bytes.byteLength !== file.bytes || hex(await crypto.subtle.digest('SHA-256',bytes)) !== file.sha256) {
     throw Error('Offline shell file failed integrity verification: ' + file.path);
    }
    await cache.put(file.path, response);
   }
  } catch (error) {
   await caches.delete(shellName);
   throw error;
  }
 })());
});
self.addEventListener('activate', event => {
 event.waitUntil((async () => {
  for (const key of await caches.keys()) {
   if (key.startsWith('human-atlas-shell-') && key !== shellName) await caches.delete(key);
  }
  await self.clients.claim();
 })());
});
self.addEventListener('fetch', event => {
 const request = event.request;
 const url = new URL(request.url);
 if (request.method !== 'GET' || url.origin !== self.location.origin || url.search || request.headers.has('range')) return;
 if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
  event.respondWith((async () => (await (await caches.open(shellName)).match('/index.html')) ??
   fetch(request).catch(() => new Response('The offline app files are missing. Reopen Human Atlas when connected.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})))());
 } else if (shellPaths.has(url.pathname)) {
  event.respondWith((async () => (await (await caches.open(shellName)).match(url.pathname)) ?? fetch(request))());
 } else if (geometryPaths.has(url.pathname) && request.cache !== 'no-store') {
  event.respondWith((async () => {
   const cache = await caches.open(geometryCache);
   const fallback = () => new Response('Download this anatomy package to use it offline.',{status:503});
   if (request.cache === 'reload') {
    return fetch(request).catch(async () => (await cache.match(url.pathname)) ?? fallback());
   }
   return (await cache.match(url.pathname)) ?? fetch(request).catch(fallback);
  })());
 }
});
