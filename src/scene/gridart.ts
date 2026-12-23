// ---------- 🔩 Izgara: tema başına tek metal plaka (cell_dark / cell_light), bölüm havası areas.ts renklerinden ----------
// Yeni bölüm eklemek görsel gerektirmez: plaka tonu, kenar şeridi, perçin ve dış çerçeve tablodan gelir.
import { AREAS } from '../data/areas';
import { assetImage, hasAsset } from '../assets';
import { state } from '../state';
import { D } from '../theme';

export const mix = (a: number, b: number, t: number) => [16, 8, 0].reduce((o, s) => o | Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s, 0);

export function gridStyle(area: number) {
  const A = AREAS[area] || AREAS[0], m = A.map, light = state.theme === 'light';
  return {
    key: light ? 'cell_light' : 'cell_dark',
    tint: light ? mix(0xffffff, A.wall[0], m.cellL ?? 0.32) : mix(0xffffff, m.panel ?? m.wall, m.cellK ?? 0.45),
    edge: m.rivet ?? m.gear, steel: m.kind === 'steel', frame: m.pipe, light,
    well: light ? null : mix(0x0c0f1a, m.wall, 0.28),   // plakaların arasındaki derz
  };
}
export const hasPlates = (scene) => hasAsset(scene, 'cell_dark') && hasAsset(scene, 'cell_light') && hasAsset(scene, 'cell_dark_x') && hasAsset(scene, 'cell_light_x');

// perçin: bölümün metal renginde (rivet() hep pirinçtir)
export function stud(g, x, y, r, col) {
  g.fillStyle(mix(col, 0x000000, 0.45), 1).fillCircle(x, y + r * 0.25, r);
  g.fillStyle(col, 1).fillCircle(x, y, r);
  g.fillStyle(mix(col, 0xffffff, 0.6), 0.9).fillCircle(x - r * 0.3, y - r * 0.3, r * 0.4);
}
// tek kare: plaka görseli kutuya, bölümün kenar süsü g'ye. Orta %70 boş kalır
export function plate(scene, box, g, S, x, y, w, open: boolean) {
  const im = assetImage(scene, S.key + (open ? '' : '_x'), w);
  box.add(im.setDisplaySize(w, w).setPosition(x + w / 2, y + w / 2).setTint(S.tint));
  if (!open) return;
  const a = S.light ? 0.9 : 0.6, bh = S.light ? 3 * D : w * 0.04;   // açık temada süs daha kalın: bölüm rengi seçilsin
  if (S.steel) {   // çelik: ince kenar çizgisi + dört köşede perçin
    g.lineStyle(S.light ? 3 * D : 2 * D, S.edge, S.light ? a : a * 0.6).strokeRoundedRect(x + w * 0.045, y + w * 0.045, w * 0.91, w * 0.91, w * 0.11);
    const o = w * 0.095, r = w * 0.03;
    [[o, o], [w - o, o], [o, w - o], [w - o, w - o]].forEach(([dx, dy]) => stud(g, x + dx, y + dy, r, S.edge));
  } else {         // tuğla bölümü: üstte ve altta ince lama
    [y + w * 0.05, y + w * 0.91].forEach(yy => {
      g.fillStyle(mix(S.edge, 0x000000, 0.4), a).fillRoundedRect(x + w * 0.14, yy + 1 * D, w * 0.72, bh, bh / 2);
      g.fillStyle(S.edge, a).fillRoundedRect(x + w * 0.14, yy, w * 0.72, bh, bh / 2);
    });
  }
}
