import { TEST } from './store';
import { VERSION } from './version';

// ---------- ana ekrana eklenen oyun: çevrimdışı açılış ve yeni sürüme geçiş ----------
// Telefon uygulamayı arka planda açık tutar, yani "yeniden açmak" çoğu zaman sayfayı yenilemez.
// Bu yüzden oyuna her dönüşte surum.json'a bakılır; yeni derleme varsa sadece menüdeyken sayfa yenilenir.
declare const __BUILD__: string;
const SEEN = 'tiktik-surum', EVERY = 60e3, CALM = 6000;
// önizleme linkinde (claude.ai) ve geliştirme sunucusunda kapalı
const ON = import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol.startsWith('http') && !/claude\.ai|claudeusercontent/.test(location.hostname);
// yenileme yalnız oyuna dönünce ya da levelden menüye geçince, ilk dokunuştan önce olur; yoksa oyun çökmüş gibi hissettirir
let calmAt = 0, away = true;
const calm = () => { calmAt = Date.now(); };
let ready = false, last = 0, busy = false, idle: () => boolean = () => false;

async function check() {
  if (ready) { applyUpdate(); return; }
  if (busy || TEST || Date.now() - last < EVERY) return;   // test modunun ilerlemesi bellekte: yenileme siler
  busy = true; last = Date.now();
  try {
    const v = await (await fetch('./surum.json', { cache: 'no-store' })).json();
    if (v.build && v.build !== __BUILD__) {
      // yeni sayfa gerçekten indiyse geç (aynı istek onu çevrimdışı kopyaya da yazar); yarım yayında eskisi kalır
      const r = await fetch('./', { cache: 'no-cache' });
      ready = r.ok && (await r.text()).includes(v.build);
      if (!ready) last = 0;
    }
  } catch (e) { last = 0; /* internet yok: sonraki dönüşte yine bakılır */ }
  busy = false;
  applyUpdate();
}
export function enterLevel() { away = true; }
/** Menü açıldı: sekme değişimi sayılmaz, sadece ilk açılış ve levelden dönüş. */
export function enterMenu() { if (away) { away = false; calm(); } }
/** Yeni sürüm hazırsa, oyuncu henüz dokunmadıysa ve menüde açık pencere yoksa sayfayı yeniler. */
export function applyUpdate() {
  if (!ready || Date.now() - calmAt > CALM || !idle()) return false;
  ready = false;
  location.reload();
  return true;
}
export function initUpdate(isIdle: () => boolean) {
  if (!ON) return;
  idle = isIdle;
  navigator.serviceWorker.register('./sw.js').then(r => r.update()).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { calm(); check(); } });
  window.addEventListener('pointerdown', () => { calmAt = 0; }, true);
  window.addEventListener('pageshow', e => { if (e.persisted) { calm(); check(); } });
  window.addEventListener('online', check);
  check();
}
/** Oyuncu bu sürümü ilk kez mi görüyor? (yalnız bir kez true; hiç oynamamış oyuncuda false) */
export function newVersion(played: boolean) {
  try {
    if (localStorage.getItem(SEEN) === VERSION) return false;
    localStorage.setItem(SEEN, VERSION);
    return ON && played;
  } catch (e) { return false; }
}
