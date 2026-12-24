// ---------- dil ----------
// Ekrana yazılan her metin buradan geçer: yazi('genel.level', { n: 5 }). Metinler dil dosyasında durur (tr.ts).
// Yeni dil: aynı anahtarlarla bir dosya yazılır ve DILLER'e eklenir; test/dil.test.ts eksikleri bulur.
import { TR, type Anahtar } from './tr';
import { EN, EN_SHORT } from './en';

export type Metinler = Record<Anahtar, string>;
export type Dil = 'tr' | 'en';
export const DILLER: Record<Dil, Metinler> = { tr: TR, en: EN };
// tek satırlık yerlerde metin sığmazsa kullanılan kısa hali (ui.ts fit)
const KISA: Record<Dil, Partial<Metinler>> = { tr: {}, en: EN_SHORT };

const KEY = 'tiktik-dil';
/** Oyunun dili: ?lang=en (denemek için, saklanmaz) > ayarlardaki seçim > eski oyuncu Türkçe > telefonun dili. İlk açılıştaki sonuç saklanır. */
function pick(): Dil {
  if (typeof document === 'undefined') return 'tr';   // testler ve ölçüm araçları
  try {
    const is = (d): d is Dil => d === 'tr' || d === 'en';
    const q = new URLSearchParams(location.search).get('lang'); if (is(q)) return q;
    const s = localStorage.getItem(KEY); if (is(s)) return s;
    const d: Dil = localStorage.getItem('tiktik-meta') || /^tr/i.test(navigator.language || '') ? 'tr' : 'en';
    localStorage.setItem(KEY, d); return d;
  } catch (e) { return 'tr'; }   // depo kapalı
}
export const DIL: Dil = pick();
/** Dili değiştirir; bütün metinler açılışta okunduğu için sayfa yeniden yüklenir. */
export function setDil(d: Dil) {
  try { localStorage.setItem(KEY, d); } catch (e) {}
  const u = new URL(location.href);
  if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); location.replace(u.href); } else location.reload();
}

const M = DILLER[DIL];
/** Metni getirir, {ad} yerlerini doldurur. Verilmeyen yer olduğu gibi kalır (hikâyede data/companion.ts fillLine doldurur). */
export function yazi(k: Anahtar, v?: Record<string, string | number>): string {
  return v ? M[k].replace(/\{(\w+)\}/g, (yer, ad) => (ad in v ? String(v[ad]) : yer)) : M[k];
}
// kısa hali olan metinler: ekrana yazılan tam metin -> kısa hali
const kisalar = new Map(Object.entries(KISA[DIL]).map(([k, v]) => [M[k], v]));
/** Ekrandaki metnin kısa hali; yoksa null. Yalnız içinde {yer} olmayan metinler bulunur. */
export const kisa = (s: string) => kisalar.get(s) || null;
/** Seçili dilin kuralıyla büyük harf (Türkçede i, İ olur). */
export const buyuk = (s: string) => s.toLocaleUpperCase(DIL);
