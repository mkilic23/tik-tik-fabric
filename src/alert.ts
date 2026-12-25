import Phaser from 'phaser';
import { orTap, sfx } from './audio';
import { drawGear, makeButton } from './draw';
import { assetImage, hasAsset } from './assets';
import { D, FONT, FS, UI } from './theme';
import { DIL } from './dil';
import { button, creamBox, fit, hasEmoji, iconText, kindOf, ribbon, txt } from './ui';

// ---------- ortak uyarı kartı: büyük çizilmiş görsel + tek kısa satır + tek büyük düğme ----------
// Karta dokunmayan tık kapatmaz; kapatma X ya da geri tuşuyla. Tek seferlik açılış, sürekli tween yok.
export const BTN_ALERT = { base: 0xe0564a, dark: 0x8a2a22, text: '#fff2e8' };
const V2 = (x, y) => new Phaser.Math.Vector2(x, y);

// kurdele renkleri (Pano ailesi): normal pirinç, kazanma yeşil, kaybetme/zor kırmızı, patlama turuncu, vardiya camgöbeği
export const RIB = {
  normal: [UI.ribbon, UI.ribbonLo], win: [UI.go, UI.goLo], end: [0xd9a441, 0x8a6420], lose: [UI.hard, UI.hardLo], hard: [UI.hard, UI.hardLo],
  boom: [0xf08a3c, 0xa8501a], daily: [UI.daily, UI.dailyLo],
};
// Pano çerçevesi: pirinç kenar, mor gövde, 4 perçin (g'ye L..L+w, T..T+h)
export function panoFrame(g, L, T, w, h) {
  g.fillStyle(0x000000, 0.35).fillRoundedRect(L, T + 8 * D, w, h, 24 * D);
  g.fillStyle(UI.brassLo, 1).fillRoundedRect(L, T, w, h, 24 * D);
  g.fillStyle(UI.brass, 1).fillRoundedRect(L, T, w, h - 3 * D, 24 * D);
  g.fillStyle(UI.panel, 1).fillRoundedRect(L + 4 * D, T + 4 * D, w - 8 * D, h - 8 * D, 20 * D);
  [[L + 14 * D, T + 14 * D], [L + w - 14 * D, T + 14 * D], [L + 14 * D, T + h - 14 * D], [L + w - 14 * D, T + h - 14 * D]].forEach(([x, y]) => g.fillStyle(UI.brassLo, 1).fillCircle(x, y + 1 * D, 4 * D).fillStyle(0xffe08a, 1).fillCircle(x, y, 4 * D));
}
// X düğmesi (Pano ile aynı)
export function panoX(scene, x, y, onTap) {
  const xr = 22 * D, xg = scene.add.graphics();
  xg.fillStyle(UI.dangerLo, 1).fillCircle(x, y + 3 * D, xr).fillStyle(UI.danger, 1).fillCircle(x, y, xr);
  xg.lineStyle(3 * D, 0xffffff, 1).strokeCircle(x, y, xr);
  xg.lineStyle(5 * D, 0xffffff, 1).lineBetween(x - xr * 0.36, y - xr * 0.36, x + xr * 0.36, y + xr * 0.36).lineBetween(x + xr * 0.36, y - xr * 0.36, x - xr * 0.36, y + xr * 0.36);
  const xz = scene.add.zone(x, y, 52 * D, 52 * D).setInteractive();
  xz.on('pointerup', () => { sfx.tap(); onTap(); });
  return [xg, xz];
}

// Uyarı kartı = küçük Pano: kurdele başlık, krem kutuda resim + tek satır, tek büyük düğme, X
export function alertCard(scene, o) {
  const W = scene.scale.width, H = scene.scale.height;
  if (scene.alert) scene.alert.close(true);
  const k = scene.add.container(0, 0).setDepth(o.depth || 450);
  const dim = scene.add.rectangle(0, 0, W, H, 0x05070d, 0.72).setOrigin(0).setInteractive().setAlpha(0);
  scene.tweens.add({ targets: dim, alpha: 1, duration: 150 });
  const cw = Math.min(W * 0.86, 340 * D), art = o.artS || 96 * D, lineT: any = !o.line ? null : fit(hasEmoji(o.line) ? iconText(scene, 0, 0, o.line, FS.l, UI.dark) : txt(scene, 0, 0, o.line, FS.l, UI.dark).setOrigin(0.5), cw - 48 * D, 2);
  const ln = o.lineH || (o.line ? Math.max(26 * D, DIL === 'tr' || lineT.tw != null ? 0 : lineT.height) : 0), ex = o.extraH || 0;
  const inH = art + 24 * D + ln + 12 * D, bh = 64 * D;
  const ch = 44 * D + inH + 18 * D + bh + 6 * D + ex + 24 * D;
  const cx = W / 2, cy = H * 0.47, x0 = cx - cw / 2, y0 = cy - ch / 2;
  const card = scene.add.container(cx, cy);
  const g = scene.add.graphics();
  const L = -cw / 2, T = -ch / 2;
  panoFrame(g, L, T, cw, ch);
  const iy = T + 44 * D, iw = cw - 32 * D;
  card.add([g, creamBox(scene, -iw / 2, iy, iw, inH)]);
  const artK = o.art ? o.art(scene, art) : null;
  if (artK) { artK.setPosition(0, iy + 14 * D + art / 2); card.add(artK); }
  if (lineT) { lineT.setY(iy + 14 * D + art + 10 * D + ln / 2); card.add(lineT); }
  if (o.lineObj) { o.lineObj.setPosition(0, iy + 14 * D + art + 10 * D + ln / 2); card.add(o.lineObj); }
  const rc = RIB[o.ribbon || 'normal'] || RIB.normal;
  card.add(ribbon(scene, 0, T, cw * 0.8, o.title, 56 * D, rc[0], rc[1], FS.h));
  const by = iy + inH + 18 * D + bh / 2;
  const btn = button(scene, 0, by, cw * 0.7, bh, o.primary, kindOf(o.style), () => orTap(() => { if (o.onPrimary) o.onPrimary(close); }));
  card.add(btn);
  if (o.extra) { o.extra.setPosition(0, by + bh / 2 + 10 * D + ex / 2); card.add(o.extra); }
  card.add(panoX(scene, -L - 10 * D, T + 6 * D, () => close()));
  k.add([dim, card]);
  // kısa ekranda sığdır
  const kucult = Math.min(1, (H - 60 * D) / (ch + 40 * D));
  card.setScale(kucult * 0.85);
  scene.tweens.add({ targets: card, scale: kucult, duration: 160, ease: 'Back.out' });
  sfx.pick();
  let closed = false;
  function close(silent = false) {
    if (closed) return; closed = true;
    k.destroy();
    if (scene.alert === api) scene.alert = null;
    if (!silent && o.onClose) o.onClose();
  }
  const api = { k, close, x0, y0, btn };
  scene.alert = api;
  return api;
}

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
  const HI = hasAsset(scene, 'ic_heart') ? scene.textures.get('asset_ic_heart').getSourceImage() : null;
  const himg = (part = 0) => {   // kullanıcının kalp görseli; part -1/1 = sol/sağ yarı (kırık kalp)
    const im = scene.add.image(0, 0, 'asset_ic_heart'), sc = (r * 2.3) / Math.max(HI.width, HI.height); im.setScale(sc);
    if (part) im.setCrop(part < 0 ? 0 : HI.width / 2, 0, HI.width / 2, HI.height);
    if (mode === 'empty') im.setTint(0x5a3a58).setAlpha(0.55);
    return im;
  };
  if (HI && mode === 'broken') {
    const a = himg(-1), b = himg(1);
    a.x = -3 * D; b.x = 3 * D;
    k.add([a, b]);
    scene.time.delayedCall(200, () => {
      scene.tweens.add({ targets: a, x: -7 * D, angle: -8, duration: 250, ease: 'Quad.out' });
      scene.tweens.add({ targets: b, x: 7 * D, angle: 8, duration: 250, ease: 'Quad.out' });
    });
  } else if (HI) k.add(himg());
  else if (mode === 'broken') {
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
  const sim = assetImage(scene, 'ic_scrap', s * 0.62);
  if (sim) { sim.setX(-s * 0.12); k.add(sim); } else { drawGear(g, -s * 0.12, 0, s * 0.3); k.add(g); }
  k.add(scene.add.text(s * 0.3, s * 0.18, `−${missing}`, { fontFamily: FONT, fontSize: Math.round(s * 0.32) + 'px', fontStyle: '700', color: '#e0564a', stroke: '#ffffff', strokeThickness: 4 * D }).setOrigin(0.5));
  return k;
}
