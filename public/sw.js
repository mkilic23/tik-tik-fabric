// Ana ekrana eklenen oyun: internet varsa her açılışta en yeni sürüm, yoksa son açılan sürüm.
const CACHE = 'tiktik-v3';
const WAIT = 5000;   // ağ bu sürede cevap vermezse kayıtlı sürüm açılır
const FILES = ['./', './manifest.webmanifest', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];
const HOME = new URL('./', self.location.href).href;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tiktik-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url), own = url.origin === self.location.origin;
  if (url.pathname.endsWith('/surum.json')) return;   // sürüm bilgisi hep ağdan
  if (own && /\/uygulama\.html$|\.apk$/.test(url.pathname)) return;   // Android indirme sayfası ve paketi oyunun kopyasına karışmaz
  const page = own && (req.mode === 'navigate' || url.href.split('?')[0] === HOME);
  // sayfa tek anahtarla saklanır (?test=1 ayrı kopya tutmaz); 'no-cache' tarayıcının 10 dakikalık eski kopyasını atlar
  const key = page ? HOME : req;
  const net = page ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req);
  const saved = net.then(r => {
    if (!r.ok || (r.type !== 'basic' && r.type !== 'cors')) return;
    const copy = r.clone();
    return caches.open(CACHE).then(c => c.put(key, copy));
  }).catch(() => {});
  e.waitUntil(saved);
  const cached = () => caches.match(key);
  e.respondWith((async () => {
    if (!page) return net.catch(async () => (await cached()) || Response.error());
    const slow = new Promise(r => setTimeout(r, WAIT)).then(cached);
    const first = await Promise.race([net.catch(cached), slow]);
    return first && first.ok ? first : (await cached()) || net;
  })());
});
