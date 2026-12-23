// ---------- dil ----------
// Ekrana yazılan her metin buradan geçer: yazi('genel.level', { n: 5 }). Metinler dil dosyasında durur (tr.ts).
// Yeni dil: aynı anahtarlarla bir dosya yazılır ve DILLER'e eklenir; test/dil.test.ts eksikleri bulur.
import { TR, type Anahtar } from './tr';

export type Metinler = Record<Anahtar, string>;
export const DILLER: Record<string, Metinler> = { tr: TR };
export const DIL = 'tr';

const M = DILLER[DIL];
/** Metni getirir, {ad} yerlerini doldurur. Verilmeyen yer olduğu gibi kalır (hikâyede data/companion.ts fillLine doldurur). */
export function yazi(k: Anahtar, v?: Record<string, string | number>): string {
  return v ? M[k].replace(/\{(\w+)\}/g, (yer, ad) => (ad in v ? String(v[ad]) : yer)) : M[k];
}
/** Seçili dilin kuralıyla büyük harf (Türkçede i, İ olur). */
export const buyuk = (s: string) => s.toLocaleUpperCase(DIL);
