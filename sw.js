// Keeps a copy of the game so it opens fast and works offline. The newest version always wins when there is a connection.
const C = 'twenty-below-2', FIXED = /cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/;
const ALL = ['./', 'js/cockpit.js', 'js/core.js', 'js/drive.js', 'js/cloth.js', 'js/game.js', 'js/hands.js', 'js/photo.js', 'js/photo2.js', 'js/wide.js', 'js/render.js', 'js/shaders.js', 'js/shape.js', 'js/shell.js', 'js/sleeve.js', 'js/sound.js', 'js/world.js', 'js/wreck.js', 'poster.webp', 'icon.svg', 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.min.js', 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.core.min.js'];
// one file failing must not stop the rest
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(C).then((c) => Promise.allSettled(ALL.map((f) => c.add(f))))); });
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== C && k.startsWith('twenty-below')) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return; const own = u.origin === location.origin; if (!own && !FIXED.test(u.host)) return;
  e.respondWith((async () => {
    const c = await caches.open(C), had = await c.match(r, { ignoreSearch: own }) || (own && r.mode === 'navigate' ? await c.match('./') : undefined); if (!own && had) return had;
    try { const n = await fetch(own ? new Request(u.origin + u.pathname, { cache: 'no-cache' }) : r); if (n.ok) c.put(own ? u.origin + u.pathname : r, n.clone()); return n; } catch (x) { if (had) return had; throw x; }
  })());
});
