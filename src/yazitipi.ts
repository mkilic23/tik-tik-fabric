import tr500 from './assets/yazi/fredoka-tr-500.woff2?inline';
import tr700 from './assets/yazi/fredoka-tr-700.woff2?inline';

// Fredoka'da ş Ş ğ Ğ İ yok: bu beş harf aynı parçalardan üretildi (tools/turkce_yazi.py, OFL).
// Fredoka inmediyse eklenmez: bütün yazı telefonun yazı tipiyle kalsın, harfler karışmasın.
export async function loadFonts() {
  if (!document.fonts) return;
  const got = await Promise.all(['700', '500'].map(w => document.fonts.load(w + ' 20px Fredoka')));
  if (!got.some(f => f.length)) return;
  await Promise.all([['500', tr500], ['700', tr700]].map(async ([weight, url]) => {
    const f = new FontFace('Fredoka', `url(${url})`, { weight, unicodeRange: 'U+011E-011F, U+0130, U+015E-015F' });
    document.fonts.add(await f.load());
  }));
}
