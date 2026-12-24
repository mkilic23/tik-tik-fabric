import { COSMETICS, PIECES } from '../data/rewards';
import { drawMachine } from '../draw';
import { assetImage, hasAsset } from '../assets';
import { D, FONT } from '../theme';

// 🎨 kozmetiğin küçük resmi (S kare): görünümler bir Pres + Krank, Konfeti kazan silueti + donmuş konfeti
export function drawCosArt(scene, id, S) {
  const k = scene.add.container(0, 0);
  if (COSMETICS[id].kind === 'skin') {
    const a = drawMachine(scene, 'crank', S * 0.56, false, id).setPosition(-S * 0.2, S * 0.1);
    const b = drawMachine(scene, 'press', S * 0.6, false, id).setPosition(S * 0.2, S * 0.06);
    k.add([a, b]);
  } else if (hasAsset(scene, 'shop_' + id) || hasAsset(scene, 'shop_cos')) {   // patlamalar: kendi görseli (shop_confetti, shop_foam, shop_firework)
    const im = assetImage(scene, hasAsset(scene, 'shop_' + id) ? 'shop_' + id : 'shop_cos', S); k.add(im);
  } else {   // konfeti: kazan silueti, çatı hafif kalkık, üstünde donmuş renkli parçalar
    const g = scene.add.graphics(), w = S * 0.56, h = S * 0.4, y0 = S * 0.42 - h;
    g.fillStyle(0x2a3456, 1).fillRoundedRect(-w / 2, y0, w, h, S * 0.05);
    g.fillStyle(0x4a5578, 1).fillRect(-w / 2, y0 + h * 0.15, w, h * 0.1);
    g.fillStyle(0x8a90a6, 1).fillTriangle(-w / 2 - S * 0.04, y0 - S * 0.04, w / 2 + S * 0.02, y0 - S * 0.12, w / 2 + S * 0.04, y0 - S * 0.02);
    g.fillStyle(0x5a6070, 1).fillRect(w * 0.18, y0 - S * 0.22, S * 0.08, S * 0.16);
    const cols = [0xff7ab8, 0x4fd6e0, 0xffd84a, 0x5fd38a];
    [[-0.3, -0.38, 20], [-0.12, -0.3, -35], [0.05, -0.42, 50], [0.22, -0.34, -15], [0.34, -0.2, 70], [-0.38, -0.16, -60], [0.0, -0.18, 15], [0.18, -0.08, -45]]
      .forEach(([x, y, a], i) => {
        const r = scene.add.rectangle(x * S, y * S, S * 0.06, S * 0.1, cols[i % 4]).setAngle(a);
        k.add(r);
      });
    k.addAt(g, 0);
  }
  return k;
}

// 🧩 parça göstergesi: 2x2 kare (q her biri), kozmetiğin resmi; eksik çeyrekler koyu siluet + ince kesikli kenar, yanında "n/4"
// k.merge(): 4. parça gelince aralar kapanır (200 ms), üstünden tek seferlik beyaz parlama geçer
export function drawPieces(scene, id, n, q = 18 * D, label = true) {
  const k = scene.add.container(0, 0), gap = 2 * D, S = q * 2 + gap;
  const art = drawCosArt(scene, id, S * 0.95);
  const bg = scene.add.graphics();
  bg.fillStyle(0x0b0f1c, 1).fillRoundedRect(-S / 2 - 2 * D, -S / 2 - 2 * D, S + 4 * D, S + 4 * D, 6 * D);
  bg.fillStyle(0x3a4466, 1).fillRoundedRect(-S / 2, -S / 2, S, S, 5 * D);
  const cover = scene.add.graphics();
  const quads = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  quads.forEach(([sx, sy], i) => {
    if (i < n) return;
    const x = sx < 0 ? -S / 2 : gap / 2, y = sy < 0 ? -S / 2 : gap / 2;
    cover.fillStyle(0x141b44, 0.88).fillRect(x, y, q, q);
    // ince kesikli kenar
    cover.lineStyle(1 * D, 0x8e97b8, 0.9);
    for (let t = 0; t < q; t += 4 * D) {
      const e = Math.min(q, t + 2 * D);
      cover.lineBetween(x + t, y, x + e, y).lineBetween(x + t, y + q, x + e, y + q).lineBetween(x, y + t, x, y + e).lineBetween(x + q, y + t, x + q, y + e);
    }
  });
  const gaps = scene.add.graphics();
  gaps.fillStyle(0x0b0f1c, 1).fillRect(-gap / 2, -S / 2, gap, S).fillRect(-S / 2, -gap / 2, S, gap);
  k.add([bg, art, cover, gaps]);
  if (label) k.add(scene.add.text(S / 2 + 8 * D, 0, `${n}/${PIECES}`, { fontFamily: FONT, fontSize: Math.round(q * 0.75) + 'px', fontStyle: '700', color: '#ffffff', stroke: '#0b0f1c', strokeThickness: 3 * D }).setOrigin(0, 0.5));
  (k as any).S = S;
  (k as any).merge = () => {
    cover.clear();
    scene.tweens.add({ targets: gaps, alpha: 0, duration: 200 });
    const fl = scene.add.graphics(); fl.fillStyle(0xffffff, 0.85).fillRect(-S * 0.15, -S / 2, S * 0.3, S); fl.setAngle(20).setX(-S * 0.7); k.add(fl);
    scene.tweens.add({ targets: fl, x: S * 0.7, alpha: { from: 1, to: 0 }, duration: 300, delay: 200, onComplete: () => fl.destroy() });
  };
  return k;
}
