import { assetImage, hasAsset } from '../assets';
import { D, FONT, FS } from '../theme';
import { icon as uiIcon, iconText } from '../ui';
import { CALENDAR, rewardIcon, rewardText } from '../data/rewards';

// 📅 Günlük Vardiya çizimleri (Atölye kartı, vardiya penceresi, sonuç kartı ve oyun içi üst bar ortak kullanır)
export const CYAN = { deep: 0x1f5a5a, edge: 0x4fd6e0, dark: 0x0f3434, bgTop: 0x173d45, bgBot: 0x0e2328 };

// takvim yaprağı: krem yaprak, üstte kırmızı şerit, ortada günün sayısı
export function drawCalendar(scene, x, y, s, day, grey = false) {
  const k = scene.add.container(x, y), g = scene.add.graphics();
  const w = s * 0.86, h = s, r = s * 0.14, im = assetImage(scene, 'ic_calendar', s * 1.12);
  if (im) { if (grey) im.setTint(0x9a9aa8); k.add(im); }   // boş yapraklı takvim görseli, gün sayısı üstüne
  else {
  g.fillStyle(0x000000, 0.3).fillRoundedRect(-w / 2, -h / 2 + 3 * D, w, h, r);
  g.fillStyle(grey ? 0xb8b8c4 : 0xfff4e0, 1).fillRoundedRect(-w / 2, -h / 2, w, h, r);
  g.fillStyle(grey ? 0x7a7a88 : 0xe0564a, 1).fillRoundedRect(-w / 2, -h / 2, w, h * 0.3, { tl: r, tr: r, bl: 0, br: 0 });
  g.fillStyle(grey ? 0x55555f : 0x3a2205, 1).fillCircle(-w * 0.25, -h / 2 + 1 * D, s * 0.05).fillCircle(w * 0.25, -h / 2 + 1 * D, s * 0.05);
  k.add(g); }
  if (day != null) k.add(scene.add.text(0, h * 0.14, String(day), { fontFamily: FONT, fontSize: Math.round(s * 0.46) + 'px', fontStyle: '700', color: grey ? '#55555f' : '#3a2205' }).setOrigin(0.5));
  return k;
}

// hurda sandığı (kapak ayrı: açılma animasyonu için)
export function drawChest(scene, x, y, s, grey = false) {
  const k = scene.add.container(x, y);
  const im = assetImage(scene, 'chest_closed', s * 1.15);
  if (im) { if (grey) im.setTint(0x7a7488); k.add(im); return k; }
  const body = scene.add.graphics(), lid = scene.add.graphics();
  const w = s, h = s * 0.62;
  body.fillStyle(grey ? 0x55505f : 0x7a4a1a, 1).fillRoundedRect(-w / 2, -h * 0.15, w, h * 0.65, s * 0.1);
  body.fillStyle(grey ? 0x8a8494 : 0xe0b450, 1).fillRect(-w * 0.08, -h * 0.15, w * 0.16, h * 0.65);
  lid.fillStyle(grey ? 0x6a6474 : 0x9a5a22, 1).fillRoundedRect(-w / 2, -h * 0.5, w, h * 0.38, { tl: s * 0.2, tr: s * 0.2, bl: 0, br: 0 });
  lid.fillStyle(grey ? 0x8a8494 : 0xe0b450, 1).fillRect(-w * 0.08, -h * 0.5, w * 0.16, h * 0.38);
  k.add([body, lid]);
  return k;
}

// 7 seri noktası: dolu olanlar turuncu alev rengi, 7. nokta küçük sandık
export function drawStreak(scene, cx, y, filled, ds = 8 * D, gap = 6 * D) {
  const k = scene.add.container(0, 0), dots = [];
  const step = ds * 2 + gap, x0 = cx - step * 3;
  for (let i = 0; i < 7; i++) {
    const x = x0 + i * step, on = i < filled;
    if (i === 6) { const c = drawChest(scene, x, y, ds * 2.4, !on); k.add(c); dots.push(c); continue; }
    const g = scene.add.graphics().setPosition(x, y);
    g.fillStyle(0x000000, 0.35).fillCircle(0, 1.5 * D, ds);
    g.fillStyle(on ? 0xff8a3c : 0x2a3a4a, 1).fillCircle(0, 0, ds);
    if (on) g.fillStyle(0xffd84a, 1).fillCircle(0, ds * 0.15, ds * 0.45);
    else g.lineStyle(1.5 * D, 0x4a6070, 1).strokeCircle(0, 0, ds);
    k.add(g); dots.push(g);
  }
  (k as any).dots = dots;
  return k;
}

// ---------- büyük sandık: bakır kenarlı ahşap, kubbe kapak, pirinç kilit, kapakta dişli amblemi ----------
// s = genişlik. k.lid (kapak) ve k.glow (ışık yelpazesi, gizli) açılış animasyonu için
export function drawBigChest(scene, x, y, s, img = 'chest_big') {
  const k = scene.add.container(x, y), w = s, h = s * 0.58, lh = s * 0.34;
  const glow = scene.add.graphics().setVisible(false);
  for (let i = -3; i <= 3; i++) { const a = -Math.PI / 2 + i * 0.28; glow.fillStyle(0xffe066, 0.35).fillTriangle(0, -h * 0.1, Math.cos(a - 0.09) * s, -h * 0.1 + Math.sin(a - 0.09) * s, Math.cos(a + 0.09) * s, -h * 0.1 + Math.sin(a + 0.09) * s); }
  const im = assetImage(scene, img, s * 1.1);
  if (im) {   // görsel sandık: k.open() açık hâline geçer
    im.setY(h * 0.12); k.add([glow, im]);
    Object.assign(k, { glow, h, open: () => { if (hasAsset(scene, img + '_open')) { const sc = im.scale; im.setTexture('asset_' + img + '_open').setScale(sc * 1.12); scene.tweens.add({ targets: im, scale: sc, duration: 180, ease: 'Back.out' }); } } });
    return k;
  }
  const body = scene.add.graphics();
  body.fillStyle(0x000000, 0.3).fillRoundedRect(-w / 2, -h * 0.1 + 4 * D, w, h, s * 0.08);
  body.fillStyle(0x7a4520, 1).fillRoundedRect(-w / 2, -h * 0.1, w, h, s * 0.08);
  body.lineStyle(Math.max(1, s * 0.02), 0x5a3014, 1);
  for (let i = 1; i < 3; i++) body.lineBetween(-w / 2 + 4, -h * 0.1 + h * i / 3, w / 2 - 4, -h * 0.1 + h * i / 3);
  body.fillStyle(0xb8733a, 1).fillRect(-w / 2, -h * 0.1, w * 0.12, h).fillRect(w / 2 - w * 0.12, -h * 0.1, w * 0.12, h);
  body.fillStyle(0xe0b450, 1).fillRoundedRect(-w * 0.09, -h * 0.12, w * 0.18, h * 0.32, s * 0.03);
  body.fillStyle(0x5a3014, 1).fillCircle(0, h * 0.0, s * 0.025).fillRect(-s * 0.008, 0, s * 0.016, h * 0.1);
  const lid = scene.add.container(0, -h * 0.1), lg = scene.add.graphics();
  lg.fillStyle(0x8a5228, 1).fillEllipse(0, 0, w, lh * 2).fillStyle(0x7a4520, 1).fillRect(-w / 2, 0, w, lh * 0.05);
  lg.fillStyle(0x7a4520, 1).fillRect(-w / 2 - 1, 0, w + 2, lh * 0.2);
  lg.lineStyle(Math.max(1, s * 0.022), 0xb8733a, 1).strokeEllipse(0, 0, w, lh * 2);
  lg.fillStyle(0xb8733a, 1).fillRect(-w / 2, -lh * 0.05, w * 0.12, lh * 0.2).fillRect(w / 2 - w * 0.12, -lh * 0.05, w * 0.12, lh * 0.2);
  // dişli amblemi
  const gr = s * 0.07;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; lg.fillStyle(0xe0b450, 1).fillCircle(Math.cos(a) * gr * 1.15, -lh * 0.55 + Math.sin(a) * gr * 1.15, gr * 0.35); }
  lg.fillStyle(0xe0b450, 1).fillCircle(0, -lh * 0.55, gr).fillStyle(0x5a3014, 1).fillCircle(0, -lh * 0.55, gr * 0.4);
  lid.add([lg]);
  k.add([glow, body, lid]);
  (k as any).lid = lid; (k as any).glow = glow; (k as any).h = h;
  return k;
}

// takvim kutusu: 'got' alındı (koyu yeşil + ✓), 'today' krem + altın kenar, 'future' lacivert
export function drawCalBox(scene, x, y, w, h, icon, txt, st, chest = false) {
  const k = scene.add.container(x, y), g = scene.add.graphics(), r = 8 * D;
  const fill = st === 'got' ? 0x2e8a52 : st === 'today' ? 0xf6ecdb : 0x141b44;
  g.fillStyle(0x000000, 0.35).fillRoundedRect(-w / 2, -h / 2 + 2 * D, w, h, r);
  g.fillStyle(fill, 1).fillRoundedRect(-w / 2, -h / 2, w, h, r);
  if (st === 'today') g.lineStyle(2 * D, 0xe0b450, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
  k.add(g);
  const a = st === 'got' ? 0.45 : 1;
  if (chest) { const c = drawBigChest(scene, 0, h * 0.06, Math.min(w * 0.8, h * 0.95)); c.setAlpha(a); k.add(c); }
  else {
    k.add(uiIcon(scene, icon, Math.min(24 * D, h * 0.46)).setPosition(0, -h * 0.13).setAlpha(a));
    if (txt) k.add(scene.add.text(0, h * 0.3, txt, { fontFamily: FONT, fontSize: Math.round(Math.min(FS.s, h * 0.24)) + 'px', fontStyle: '700', color: st === 'today' ? '#3a2205' : '#ffffff' }).setOrigin(0.5).setAlpha(a));
  }
  if (st === 'got') { const c = scene.add.graphics(); c.lineStyle(2.5 * D, 0xffffff, 1).beginPath().moveTo(w / 2 - 12 * D, -h / 2 + 7 * D).lineTo(w / 2 - 8 * D, -h / 2 + 11 * D).lineTo(w / 2 - 3 * D, -h / 2 + 3 * D).strokePath(); k.add(c); }
  return k;
}

// takvim durumu: kaç gün alındı, bugünün kutusu hangisi (-1: bugün alındı)
export function calState(info) {
  const dots = info.cal || 0;
  if (info.today) return { got: dots, today: -1 };
  const got = dots >= 7 ? 0 : dots;
  return { got, today: got };
}
// 7 kutuluk şerit (7. kutu 1.3 kat geniş, büyük sandık). bw x bh kutu, gap aralık
export function drawCalStrip(scene, cx, cy, info, bw = 40 * D, bh = 46 * D, gap = 4 * D) {
  const k = scene.add.container(cx, cy), st = calState(info), boxes = [];
  const total = bw * 6 + bw * 1.3 + gap * 6;
  let x = -total / 2;
  for (let i = 0; i < 7; i++) {
    const w = i === 6 ? bw * 1.3 : bw, r = CALENDAR[i];
    const s = i < st.got ? 'got' : i === st.today ? 'today' : 'future';
    const b = drawCalBox(scene, x + w / 2, 0, w, bh, rewardIcon(r), rewardText(r), s, i === 6);
    k.add(b); boxes.push(b); x += w + gap;
  }
  (k as any).boxes = boxes; (k as any).w = total;
  return k;
}
// büyük sandığın içerik şeridi: 🔩 5, güçlendiriciler, parça
export function chestPreview(scene, x, y, fs = 12 * D) {
  const r = CALENDAR[6];
  const t = `🔩${r.scrap}  ❄ 💎  🧩`;
  return iconText(scene, x, y, t, fs, '#ffffff', { stroke: '#3a2205', strokeThickness: 3 * D });
}
