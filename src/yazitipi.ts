import la500 from './assets/yazi/fredoka-latin-500.woff2?inline';
import la700 from './assets/yazi/fredoka-latin-700.woff2?inline';
import tr500 from './assets/yazi/fredoka-tr-500.woff2?inline';
import tr700 from './assets/yazi/fredoka-tr-700.woff2?inline';

// Fredoka oyunun içinde: internetsiz ya da yavaş ağda da ilk açılışta hazır (OFL, assets/yazi/OFL.txt).
// Fredoka'da ş Ş ğ Ğ İ yok: bu beş harf aynı parçalardan üretildi (tools/turkce_yazi.py).
const TR = 'U+011E-011F, U+0130, U+015E-015F', LATIN = 'U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212';
export async function loadFonts() {
  if (!document.fonts) return;
  await Promise.all([['500', la500, LATIN], ['700', la700, LATIN], ['500', tr500, TR], ['700', tr700, TR]].map(async ([weight, url, unicodeRange]) => {
    const bytes = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), c => c.charCodeAt(0));
    document.fonts.add(await new FontFace('Fredoka', bytes, { weight, unicodeRange }).load());
  }));
}
