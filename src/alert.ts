import Phaser from 'phaser';
import { sfx } from './audio';
import { drawGear, makeButton } from './draw';
import { D, FONT } from './theme';

// ---------- ortak uyarı kartı: büyük çizilmiş görsel + tek kısa satır + tek büyük düğme ----------
// Karta dokunmayan tık kapatmaz; kapatma X ya da geri tuşuyla. Tek seferlik açılış, sürekli tween yok.
export const BTN_ALERT = { base: 0xe0564a, dark: 0x8a2a22, text: '#fff2e8' };
const V2 = (x, y) => new Phaser.Math.Vector2(x, y);

export function alertCard(scene, o) {
  const W = scene.scale.width, H = scene.scale.height;
  if (scene.alert) scene.alert.close(true);
  const k = scene.add.container(0, 0).setDepth(o.depth || 450);
  const dim = scene.add.rectangle(0, 0, W, H, 0x000000, 0.55).setOrigin(0).setInteractive().setAlpha(0);
  scene.tweens.add({ targets: dim, alpha: 1, duration: 150 });
  const cw = Math.min(W * 0.82, 340 * D), art = 96 * D, ln = o.line ? 22 * D : 0, ex = o.extraH || 0;
  const inH = art + 24 * D + ln + 12 * D, bh = 54 * D;
  const ch = 36 * D + inH + 18 * D + bh + ex + 26 * D;
  const cx = W / 2, cy = H * 0.47, x0 = cx - cw / 2, y0 = cy - ch / 2;
  const card = scene.add.container(cx, cy);
  const g = scene.add.graphics();
  const L = -cw / 2, T = -ch / 2;
  g.fillStyle(0x000000, 0.35).fillRoundedRect(L, T + 8 * D, cw, ch, 22 * D);
  g.fillStyle(0xb8733a, 1).fillRoundedRect(L, T, cw, ch, 22 * D);
  g.fillStyle(0x232c4a, 1).fillRoundedRect(L + 6 * D, T + 6 * D, cw - 12 * D, ch - 12 * D, 17 * D);
  g.lineStyle(2 * D, 0xe0904a, 1).strokeRoundedRect(L + 4 * D, T + 4 * D, cw - 8 * D, ch - 8 * D, 19 * D);
  [[L + 14 * D, T + 14 * D], [-L - 14 * D, T + 14 * D], [L + 14 * D, -T - 14 * D], [-L - 14 * D, -T - 14 * D]].forEach(([x, y]) => g.fillStyle(0x7a4a1a, 1).fillCircle(x, y + 1 * D, 3.5 * D).fillStyle(0xe0b450, 1).fillCircle(x, y, 3.5 * D));
  // iç krem kart
  const iy = T + 36 * D, iw = cw - 40 * D;
  g.fillStyle(0xd9c9aa, 1).fillRoundedRect(-iw / 2, iy, iw, inH, 16 * D);
  g.fillStyle(0xf6ecdb, 1).fillRoundedRect(-iw / 2, iy + 3 * D, iw, inH - 3 * D, 16 * D);
  card.add(g);
  const artK = o.art ? o.art(scene, art) : null;
  if (artK) { artK.setPosition(0, iy + 14 * D + art / 2); card.add(artK); }
  if (o.line) card.add(scene.add.text(0, iy + 14 * D + art + 10 * D + ln / 2, o.line, { fontFamily: FONT, fontSize: Math.round(16 * D) + 'px', fontStyle: '700', color: '#3a2205' }).setOrigin(0.5));
  if (o.lineObj) { o.lineObj.setPosition(0, iy + 14 * D + art + 10 * D + ln / 2); card.add(o.lineObj); }
  // başlık levhası (üst kenara yarı taşar)
  const tw = cw * 0.7, th = 44 * D;
  const tg = scene.add.graphics();
  tg.fillStyle(0x9a7424, 1).fillRoundedRect(-tw / 2, T - th / 2 + 4 * D, tw, th, 14 * D);
  tg.fillStyle(0xd9a441, 1).fillRoundedRect(-tw / 2, T - th / 2, tw, th, 14 * D);
  tg.fillStyle(0xffffff, 0.25).fillRoundedRect(-tw / 2 + 8 * D, T - th / 2 + 4 * D, tw - 16 * D, 7 * D, 4 * D);
  card.add(tg);
  card.add(scene.add.text(0, T, o.title, { fontFamily: FONT, fontSize: Math.round(20 * D) + 'px', fontStyle: '700', color: '#ffffff', stroke: '#5a3a08', strokeThickness: 5 * D }).setOrigin(0.5));
  // ana düğme
  const by = iy + inH + 18 * D + bh / 2;
  const btn = makeButton(scene, 0, by, cw * 0.7, bh, o.primary, o.style || BTN_ALERT, () => { if (o.onPrimary) o.onPrimary(close); });
  btn.label.setFontSize(Math.round(22 * D));
  card.add(btn);
  if (o.extra) { o.extra.setPosition(0, by + bh / 2 + 6 * D + ex / 2); card.add(o.extra); }
  // kapat (X): sağ üst köşede yarı taşan kırmızı daire
  const xr = 17 * D, xx = -L - 6 * D, xy = T + 6 * D;
  const xg = scene.add.graphics();
  xg.fillStyle(0x8a2a22, 1).fillCircle(xx, xy + 3 * D, xr).fillStyle(0xe0564a, 1).fillCircle(xx, xy, xr);
  xg.lineStyle(4 * D, 0xffffff, 1).lineBetween(xx - xr * 0.38, xy - xr * 0.38, xx + xr * 0.38, xy + xr * 0.38).lineBetween(xx + xr * 0.38, xy - xr * 0.38, xx - xr * 0.38, xy + xr * 0.38);
  const xz = scene.add.zone(xx, xy, 48 * D, 48 * D).setInteractive();
  xz.on('pointerup', () => { sfx.tap(); close(); });
  card.add([xg, xz]);
  k.add([dim, card]);
  card.setScale(0.85);
  scene.tweens.add({ targets: card, scale: 1, duration: 160, ease: 'Back.out' });
  sfx.pick();
  let closed = false;
  function close(silent = false) {
    if (closed) return; closed = true;
    k.destroy();
    if (scene.alert === api) scene.alert = null;
    if (!silent && o.onClose) o.onClose();
  }
  const api = { k, close, x0, y0 };
  scene.alert = api;
  return api;
}

// ---------- uyarı görselleri (96D) ----------
// kalp: 'full' tam, 'broken' kırık (yarımlar bir kez açılır), 'empty' boş çerçeve
export function artHeart(scene, s, mode = 'full', check = false) {
  const k = scene.add.container(0, 0), r = s * 0.42;
  const half = (side) => {
    const g = scene.add.graphics();
    const pts = [];
    for (let a = 0; a <= 1; a += 0.05) {   // kalp eğrisi
      const t = Math.PI * a * side + (side < 0 ? 2 * Math.PI : 0);
      const x = 16 * Math.pow(Math.sin(t), 3), y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      pts.push(V2(x * r / 16, y * r / 16));
    }
    if (mode === 'broken') {   // zikzak çatlak
      [[0, r * 0.95], [-r * 0.12 * side, r * 0.5], [r * 0.12 * side, r * 0.15], [-r * 0.1 * side, -r * 0.25], [0, -r * 0.33]].forEach(([x, y]) => pts.push(V2(x * -1, y)));
    }
    if (mode === 'empty') { g.lineStyle(7 * D, 0x8a2a22, 1).strokePoints(pts, true); g.lineStyle(4 * D, 0xe0564a, 0.6).strokePoints(pts, true); }
    else {
      g.fillStyle(0x8a2a22, 1).fillPoints(pts.map(p => V2(p.x, p.y + 4 * D)), true);
      g.fillStyle(0xe0564a, 1).fillPoints(pts, true);
      g.lineStyle(3 * D, 0x5a1a12, 1).strokePoints(pts, true);
      g.fillStyle(0xffffff, 0.55).fillEllipse(side * r * -0.45 * (side > 0 ? -1 : 1) * 0 + (side < 0 ? -r * 0.45 : r * 0.45), -r * 0.45, r * 0.28, r * 0.16);
    }
    return g;
  };
  if (mode === 'broken') {
    const a = half(-1), b = half(1);
    a.x = -3 * D; b.x = 3 * D;
    k.add([a, b]);
    scene.time.delayedCall(200, () => {
      scene.tweens.add({ targets: a, x: -7 * D, angle: -8, duration: 250, ease: 'Quad.out' });
      scene.tweens.add({ targets: b, x: 7 * D, angle: 8, duration: 250, ease: 'Quad.out' });
    });
  } else { k.add([half(-1), half(1)]); }
  if (check) {
    const c = scene.add.graphics(), x = r * 0.85, y = r * 0.75, cr = 14 * D;
    c.fillStyle(0x2e8a52, 1).fillCircle(x, y + 2 * D, cr).fillStyle(0x5fd38a, 1).fillCircle(x, y, cr);
    c.lineStyle(4 * D, 0xffffff, 1).beginPath().moveTo(x - cr * 0.45, y).lineTo(x - cr * 0.1, y + cr * 0.35).lineTo(x + cr * 0.5, y - cr * 0.35).strokePath();
    k.add(c);
  }
  return k;
}
// dairesel ok ↻ (+ istenirse küçük kırık kalp)
export function artRestart(scene, s, brokenHeart = false) {
  const k = scene.add.container(0, 0), g = scene.add.graphics(), r = s * 0.34;
  g.lineStyle(s * 0.13, 0x2e6fb0, 1).beginPath().arc(0, 0, r, Phaser.Math.DegToRad(-60), Phaser.Math.DegToRad(230), false).strokePath();
  g.lineStyle(s * 0.08, 0x8fb4ff, 1).beginPath().arc(0, 0, r, Phaser.Math.DegToRad(-60), Phaser.Math.DegToRad(230), false).strokePath();
  const a = Phaser.Math.DegToRad(-60), ex = Math.cos(a) * r, ey = Math.sin(a) * r;
  g.fillStyle(0x2e6fb0, 1).fillTriangle(ex - s * 0.16, ey - s * 0.02, ex + s * 0.1, ey - s * 0.14, ex + s * 0.06, ey + s * 0.16);
  k.add(g);
  if (brokenHeart) { const h = artHeart(scene, s * 0.42, 'broken'); h.setPosition(s * 0.36, s * 0.3); k.add(h); }
  return k;
}
// boş kalp + altında saat
export function artNoLives(scene, s) {
  const k = scene.add.container(0, 0);
  const h = artHeart(scene, s * 0.9, 'empty'); h.y = -s * 0.06; k.add(h);
  const g = scene.add.graphics(), x = s * 0.3, y = s * 0.3, r = s * 0.16;
  g.fillStyle(0x3a2205, 1).fillCircle(x, y + 2 * D, r).fillStyle(0xffffff, 1).fillCircle(x, y, r);
  g.lineStyle(3 * D, 0x3a2205, 1).strokeCircle(x, y, r).lineBetween(x, y, x, y - r * 0.6).lineBetween(x, y, x + r * 0.5, y);
  k.add(g);
  return k;
}
// ızgara + süpürge
export function artClear(scene, s) {
  const k = scene.add.container(0, 0), g = scene.add.graphics(), q = s * 0.22;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) g.fillStyle(0x2a3456, 1).fillRoundedRect(-s * 0.42 + c * (q + 3 * D), -s * 0.36 + r * (q + 3 * D), q, q, 4 * D);
  g.lineStyle(6 * D, 0x9a7424, 1).lineBetween(s * 0.42, -s * 0.42, s * 0.06, s * 0.2);
  g.fillStyle(0xe0b450, 1).fillTriangle(s * 0.06, s * 0.1, s * 0.22, s * 0.26, -s * 0.12, s * 0.42).fillTriangle(s * 0.06, s * 0.1, -s * 0.12, s * 0.42, -s * 0.22, s * 0.3);
  k.add(g);
  return k;
}
// 🔩 + eksik miktar
export function artScrap(scene, s, missing) {
  const k = scene.add.container(0, 0), g = scene.add.graphics();
  drawGear(g, -s * 0.12, 0, s * 0.3);
  k.add(g);
  k.add(scene.add.text(s * 0.3, s * 0.18, `−${missing}`, { fontFamily: FONT, fontSize: Math.round(s * 0.32) + 'px', fontStyle: '700', color: '#e0564a', stroke: '#ffffff', strokeThickness: 4 * D }).setOrigin(0.5));
  return k;
}
