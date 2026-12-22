// ---------- cihaz deposu ve test modu ----------
// ?test=1 adresle ya da Ayarlar'daki düğmeyle açılır. Bütün leveller açık, her level boş fabrikayla
// başlar; kayıtlar sadece bellekte tutulur, gerçek kayda hiç yazılmaz.
export const TEST = (() => {
  try {
    const q = new URLSearchParams(location.search).get('test');
    if (q === '1') localStorage.setItem('tiktik-test', '1');
    if (q === '0') localStorage.removeItem('tiktik-test');
    return localStorage.getItem('tiktik-test') === '1';
  } catch (e) { return false; }
})();
export function setTestMode(on) { try { if (on) localStorage.setItem('tiktik-test', '1'); else localStorage.removeItem('tiktik-test'); } catch (e) {} }
const mem = {};
export function lsGet(k) { if (TEST && k in mem) return mem[k]; try { return localStorage.getItem(k); } catch (e) { return null; } }
export function lsSet(k, v) { if (TEST) { mem[k] = v; return; } try { localStorage.setItem(k, v); } catch (e) {} }
export function lsDel(k) { if (TEST) { mem[k] = null; return; } try { localStorage.removeItem(k); } catch (e) {} }
