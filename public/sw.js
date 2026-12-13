// The production build injects a content-based version and every emitted asset.
const RELEASE = null;
const CACHE = 'nightreign-affix-' + RELEASE.version;
const CORE = RELEASE.assets.filter(path => /\.(js|css)$/.test(path));
const EXTRA = [
  ...RELEASE.assets.filter(path => !CORE.includes(path)),
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './og-image.png',
  './art/moon-tide.webp',
  './art/moon-tide-small.webp',
  './art/relic-archive.jpg',
  './art/warrior-vigil.jpg',
  './art/iron-arena.jpg',
  './art/eclipse.jpg',
  './art/lost-survey.jpg',
  './art/crystal-hollow.jpg',
  './art/sealed-ledger.jpg',
  './maps/crater-surface.jpg',
  './maps/crater-underground.jpg',
  './maps/mountaintop-surface.jpg',
  './maps/rotted-woods-surface.jpg',
  './maps/noklateo-surface.jpg',
  './maps/great-hollow-surface.jpg',
  './maps/great-hollow-underground.jpg',
  './maps/SOURCES.txt',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const shell = await fetch('./', { cache: 'no-store' });
    if (!shell.ok) throw new Error('Offline shell unavailable');
    // The HTML and the worker can reach a CDN at slightly different times.
    const html = await shell.clone().text();
    const refs = [...html.matchAll(/(?:src|href)=["']\.\/(assets\/[^"']+\.(?:js|css))["']/g)];
    if (!refs.length || refs.some(([, path]) => !CORE.includes(path))) {
      throw new Error('Offline release mismatch');
    }
    // All routes must be usable before replacing the previous offline version.
    await cache.addAll(CORE);
    await cache.put('./', shell);
    await Promise.allSettled(EXTRA.map(path => cache.add(path)));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('nightreign-affix-') && k !== CACHE)
      .map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function navigation(req) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(req, { signal: controller.signal });
    // Never replace the last complete offline shell with an unverified release.
    if (response.ok) return response;
  } catch { /* network failure: fall back to the installed release */ }
  finally { clearTimeout(timeout); }
  const cache = await caches.open(CACHE);
  return await cache.match('./', { ignoreVary: true }) ||
    new Response('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><p>暂时无法连接。请恢复网络后刷新，本地收藏不会被清除。</p></html>', {
      status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(navigation(req));
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Precached modules may lack the Origin header on hosts with Vary: Origin.
    const cached = await cache.match(req, { ignoreVary: true });
    if (cached) return cached;
    const response = await fetch(req);
    if (response.status === 200) event.waitUntil(cache.put(req, response.clone()).catch(() => {}));
    return response;
  })());
});
