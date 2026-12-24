// ---------- 🎨 bölüm görünümleri: makine görselini açılışta değil, gerektiğinde boyar (dosyaya yük binmez) ----------
// Kural (tasarim): orijinal rengin %35'i kalır, makine türü tanınır; koyu kontur aynen durur; süs yalnız üst %25'te,
// lambayı ve ısı çubuğunu örtmez. Üretilen doku: asset_m_<tip>[_body|_part]_<görünüm>, sonra Krom/Festival ile aynı yoldan çizilir.
import { hasAsset } from './assets';

type RGB = [number, number, number];
type Deco = (u: number, v: number, noise: number) => [number, number] | null;   // [renk, alfa]; u 0-1 soldan sağa, v 0-1 süs bandında yukarıdan aşağı
const rgb = (h): RGB => [h >> 16, (h >> 8) & 255, h & 255];
const stripes = (a, b, n, al = 0.85): Deco => (u, v) => (v < 0.8 ? [((u * n + v * 1.2) % 1) < 0.5 ? a : b, al] : null);
const spot = (u, v, list, r) => list.some(([x, y]) => (u - x) ** 2 + ((v - y) * 0.3) ** 2 < r * r);
const row = (n, y) => Array.from({ length: n }, (_, i) => [(i + 0.5) / n, y]);

// c: koyu, orta, açık ton. Kod çizimi yedeği (görsel yoksa) de bu tonları kullanır
export const PAINT: Record<string, { c: [number, number, number]; deco: Deco }> = {
  liman: { c: [0x123c48, 0x2f8a96, 0xd8f4f2], deco: stripes(0xf07a3a, 0xfdf3e2, 5) },                                         // can simidi şeridi
  dokum: { c: [0x1c1618, 0x5e4c4a, 0xe8c8b0], deco: (_u, v) => [v < 0.35 ? 0xffd060 : 0xff6a20, 0.75 * (1 - v)] },           // kor: üstten akan kızıllık
  sera:  { c: [0x173a22, 0x4a9a58, 0xe4f6c0], deco: (u, v) => (spot(u, v, row(4, 0.45), 0.035) ? [0xffe27a, 1] : spot(u, v, row(4, 0.45), 0.085) ? [0xff8ab4, 0.95] : null) },   // çiçek dizisi
  kule:  { c: [0x2a2444, 0x6e66a0, 0xffe6b0], deco: (u, v) => (spot(u, v, row(6, 0.5), 0.03) ? [0xffe6a8, 1] : v > 0.2 && v < 0.8 ? [0xb0763a, 0.85] : null) },   // perçinli bronz kuşak
  buz:   { c: [0x24547c, 0x7cc0e4, 0xffffff], deco: (u, v) => (v < 0.45 + 0.4 * Math.abs(Math.sin(u * 16)) ? [0xf6fcff, 0.9] : null) },   // kar başlığı ve sarkıtlar
  pas:   { c: [0x2c1810, 0x8c4c28, 0xe8b078], deco: (_u, v, n) => (n > 0.52 ? [0xd8702c, 0.85 * (1 - v * 0.5)] : null) },     // pas lekeleri
  gar:   { c: [0x141418, 0x44444e, 0xd8d8e0], deco: (_u, v) => (v > 0.15 && v < 0.65 ? [0xd8402e, 0.9] : v >= 0.65 && v < 0.8 ? [0xf0c050, 0.95] : null) },   // kırmızı kuşak, sarı çizgi
  seker: { c: [0x8a2c58, 0xf08ab4, 0xfff4fa], deco: stripes(0xffffff, 0xe8447c, 6) },                                         // baston şeker
  fuar:  { c: [0x101a50, 0x3450b8, 0xffe9a8], deco: (_u, v, n) => (n > 0.66 ? [0xfff2b0, 1] : v < 0.7 ? [0xffc832, 0.7] : null) },   // altın kuşak ve pırıltı
};

// yumuşak gürültü (pas, pırıltı): sabit, her açılışta aynı
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, f = (t) => t * t * (3 - 2 * t), l = (p, q, t) => p + (q - p) * t;
  return l(l(hash(i, j), hash(i + 1, j), f(a)), l(hash(i, j + 1), hash(i + 1, j + 1), f(a)), f(b));
}
function paint(src, id, deco) {
  const w = src.width, h = src.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0);
  const im = g.getImageData(0, 0, w, h), d = im.data, P = PAINT[id], [A, B, C] = P.c.map(rgb);
  let y0 = h, y1 = 0, x0 = w, x1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 128) { if (y < y0) y0 = y; if (y > y1) y1 = y; if (x < x0) x0 = x; if (x > x1) x1 = x; }
  const band = (y1 - y0) * 0.25;
  for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p += 4) {
    if (!d[p + 3]) continue;
    const L = d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114; if (L < 40) continue;   // koyu kontur
    const t = Math.min(1, (L - 40) / 200), lo = t < 0.5 ? A : B, hi = t < 0.5 ? B : C, k = t < 0.5 ? t * 2 : t * 2 - 1;
    const o = deco && y < y0 + band ? P.deco((x - x0) / (x1 - x0), (y - y0) / band, noise(x / w * 14, y / h * 14)) : null, oc = o && rgb(o[0]), sh = 0.62 + 0.5 * t;
    for (let c = 0; c < 3; c++) {
      let v = (lo[c] + (hi[c] - lo[c]) * k) * 0.65 + d[p + c] * 0.35;
      if (o) v += (Math.min(255, oc[c] * sh) - v) * o[1];
      d[p + c] = v;
    }
  }
  g.putImageData(im, 0, 0); return cv;
}
// görünümün dokuları yoksa üret (makine başına en çok 3 küçük resim)
export function ensureSkin(scene, type, id) {
  if (!PAINT[id]) return;
  const tx = scene.textures, make = (key, deco) => { const out = `asset_${key}_${id}`; if (hasAsset(scene, key) && !tx.exists(out)) tx.addCanvas(out, paint(tx.get('asset_' + key).getSourceImage(), id, deco)); };
  if (hasAsset(scene, `m_${type}_body`) && hasAsset(scene, `m_${type}_part`)) { make(`m_${type}_body`, true); make(`m_${type}_part`, false); }
  else make(`m_${type}`, true);
}
