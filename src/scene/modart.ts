// ---------- 🔩 Halka ve Plaka: tek çizim her yerde (kurulum kartı, level penceresi, makine rozeti, dükkan) ----------
// Görsel: src/assets/ic_ring, ic_plate; yoksa kod çizimi. Tarif: tasarim/minioyun/fabrika-tarzi.md §4
import { D, FRAME, FS, PAL, UI } from '../theme';
import { assetImage } from '../assets';
import { pill } from '../ui';
import { stud } from './gridart';

export function modIcon(scene, m, s) {
  const k = scene.add.container(0, 0), im = assetImage(scene, 'ic_' + m, s);
  if (im) { k.add(im); return k; }
  const g = scene.add.graphics(), lw = Math.max(1, s * 0.06); k.add(g);
  if (m === 'ring') {
    const pts = Array.from({ length: 48 }, (_, i) => { const a = (i - 1.5) * Math.PI / 24, r = s * (i % 4 === 1 || i % 4 === 2 ? 0.48 : 0.4); return { x: Math.cos(a) * r, y: Math.sin(a) * r }; });
    g.fillStyle(0xd9a441, 1).fillPoints(pts, true).lineStyle(lw, UI.ink, 1).strokePoints(pts, true, true);
    g.fillStyle(FRAME.cream, 1).fillCircle(0, 0, s * 0.2).strokeCircle(0, 0, s * 0.2);
  } else {
    g.fillStyle(0xb8c0cc, 1).fillRoundedRect(-s * 0.47, -s * 0.28, s * 0.94, s * 0.56, s * 0.1).lineStyle(lw, UI.ink, 1).strokeRoundedRect(-s * 0.47, -s * 0.28, s * 0.94, s * 0.56, s * 0.1);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => stud(g, a * s * 0.34, b * s * 0.15, s * 0.05, 0xd9a441));
  }
  return k;
}
// krem çerçeveli kart; count verilirse sağ üstte adet rozeti, on: seçili (makine bekliyor)
export function modCard(scene, x, y, s, m, count = '', on = false) {
  const k = scene.add.container(x, y), g = scene.add.graphics(), r = s * 0.22, q = s / 2;
  g.fillStyle(UI.ink, 1).fillRoundedRect(-q, -q + 2 * D, s, s, r).fillRoundedRect(-q, -q, s, s, r);
  g.fillStyle(on ? PAL.good : FRAME.brass, 1).fillRoundedRect(-q + 2 * D, -q + 2 * D, s - 4 * D, s - 4 * D, r - 2 * D);
  g.fillStyle(FRAME.cream, 1).fillRoundedRect(-q + 5 * D, -q + 5 * D, s - 10 * D, s - 10 * D, r - 4 * D);
  k.add([g, modIcon(scene, m, s * 0.68)]);
  if (count) k.add(pill(scene, q - 3 * D, -q + 3 * D, null, count, { h: 20 * D, size: FS.s, fill: UI.ink, alpha: 1 }).setScale(Math.min(1, s / (50 * D))));
  return k;
}
