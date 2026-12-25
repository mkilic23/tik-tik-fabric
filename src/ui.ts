// ---------- sade tasarım sistemi v2: ortak bileşenler (Pano, Kurdele, Kart, Hap, Düğme, İpucu balonu) ve çizilmiş ikonlar ----------
// Kural: yazı sadece başlık, düğme ve sayı; açıklamalar dokununca ipucu balonunda. 3 yazı boyutu (FS), 8D boşluk.
import Phaser from 'phaser';
import { sfx } from './audio';
import { assetImage } from './assets';
import { DIL, kisa, yazi } from './dil';
import { PAL, D, FONT, FRAME, FS, UI } from './theme';

const V = (x, y) => new Phaser.Math.Vector2(x, y);
export const txt = (scene, x, y, s, size = FS.l, color = '#ffffff', o: any = {}) =>
  scene.add.text(x, y, s, Object.assign({ fontFamily: FONT, fontSize: Math.round(size) + 'px', fontStyle: '700', color }, color === '#ffffff' ? { stroke: UI.inkS, strokeThickness: 3 * D } : {}, o));

/** Çevrilen metin yerine sığmazsa: %80'e kadar küçült (en az 13D) → izin varsa `lines` satıra böl → kısa hali → konsola uyarı. Asla kesilmez. Türkçe ekranlar elle ayarlı, dokunulmaz. */
export function fit(t: any, room, lines = 1) {
  if (DIL === 'tr') return t;
  if (t.tw != null) {   // iconText: parçalı olduğu için ölçekle küçülür
    if (t.tw > room) t.setScale(Math.max(0.8, room / t.tw));
    if (t.tw * 0.8 > room + 1) console.warn('SIĞMADI', t.list.map(c => c.text || '').join(''), Math.round(t.tw / D), Math.round(room / D));
    return t;
  }
  const fs0 = parseFloat(t.style.fontSize), low = Math.min(fs0, Math.max(fs0 * 0.8, 13 * D));
  const shrink = () => { for (let f = fs0; ; f = Math.max(low, f - 1 * D)) { t.setFontSize(Math.round(f)); if (t.width <= room) return true; if (f <= low) return false; } };
  if (shrink()) return t;
  if (lines > 1) {
    t.setAlign('center').setLineSpacing(-Math.round(low * 0.1)).setWordWrapWidth(room);
    if (t.width <= room && t.getWrappedText(t.text).length <= lines) return t;
    t.setWordWrapWidth(null);
  }
  const s = kisa(t.text);
  if (s) { t.setText(s); if (shrink()) return t; }
  console.warn('SIĞMADI', t.text, Math.round(t.width / D), Math.round(room / D));
  return t;
}

// ===== çizilmiş ikonlar (s = boy). 3D koyu kontur, düz renk + 1 parlama =====
// emoji → çizilmiş ikon adı (cihazdan cihaza aynı görünsün)
export const EMOJI = { '🔩': 'scrap', '❤': 'heart', '❤️': 'heart', '❄': 'snow', '⏱': 'clock', '☠': 'skull', '💎': 'gem', '📋': 'clipboard', '💨': 'steam', '🏁': 'flag', '✨': 'sparkle', '🔥': 'flame', '⚡': 'bolt', '🧩': 'puzzle', '🎁': 'gift', '🔧': 'wrench', '✓': 'check', '★': 'star', '⏸': 'pause', '👑': 'crown', '🧊': 'ice', '⏩': 'fast', '🚂': 'train', '🚋': 'train2', '⛓': 'chain' };
// görseli olmayan ikonun yerine geçen başka görsel (ör. kumbara)
const ALIAS = { piggy: 'shop_bank', boom: 'fx_boom' };
// 🌀 pervane: Fan'ın soğuttuğu makine ve Fan alanı (❄ yalnız serin kare ile soğutma düğmesinde kalır)
export function pervane(g, r, col = 0x9fd8ff, x = 0, y = 0) {
  g.fillStyle(col, 1);
  for (let n = 0; n < 3; n++) {
    const a = n * Math.PI * 2 / 3 - Math.PI / 2;
    g.fillPoints([[0, 0], [-0.28, 0.5], [-0.12, 0.84], [0.22, 0.92], [0.62, 0.76], [0.7, 0.44]].map(([b, d]) => V(x + Math.cos(a + b) * r * d, y + Math.sin(a + b) * r * d)), true);
  }
  g.fillStyle(0xffffff, 1).fillCircle(x, y, r * 0.17);
}
export function icon(scene, name, s, grey = false) {
  { const nm = EMOJI[name] || name, im = assetImage(scene, 'ic_' + nm, s) || (ALIAS[nm] ? assetImage(scene, ALIAS[nm], s) : null); if (im) { const c: any = scene.add.container(0, 0); if (grey) im.setTint(0x8a8fa0).setAlpha(0.6); c.add(im); return c; } }   // B7: PNG varsa
  if (EMOJI[name]) name = EMOJI[name];
  const k = scene.add.container(0, 0), g = scene.add.graphics(), r = s / 2, ink = UI.ink, lw = Math.max(2, Math.min(3 * D, s * 0.09));
  k.add(g);
  const G = (c) => (grey ? 0x8a8fa0 : c);
  if (name === 'clock') {
    g.fillStyle(G(0xc9ced8), 1).fillRoundedRect(-r * 0.22, -r * 1.02, r * 0.44, r * 0.3, r * 0.08).lineStyle(lw, ink, 1).strokeRoundedRect(-r * 0.22, -r * 1.02, r * 0.44, r * 0.3, r * 0.08);
    g.fillStyle(0xffffff, 1).fillCircle(0, r * 0.08, r * 0.82).lineStyle(lw, ink, 1).strokeCircle(0, r * 0.08, r * 0.82);
    g.lineStyle(lw, ink, 1).lineBetween(0, r * 0.08, 0, -r * 0.42).lineBetween(0, r * 0.08, r * 0.36, r * 0.2);
    g.fillStyle(G(0xe0564a), 1).fillCircle(0, r * 0.08, r * 0.1);
  } else if (name === 'snow') {
    for (const [w, c] of [[s * 0.2, ink], [s * 0.11, G(0x8fe0ff)]] as any) {
      g.lineStyle(w, c, 1);
      for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; g.lineBetween(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, -Math.cos(a) * r * 0.85, -Math.sin(a) * r * 0.85); }
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = Math.cos(a) * r * 0.55, y = Math.sin(a) * r * 0.55; g.lineBetween(x, y, x + Math.cos(a + 0.8) * r * 0.25, y + Math.sin(a + 0.8) * r * 0.25).lineBetween(x, y, x + Math.cos(a - 0.8) * r * 0.25, y + Math.sin(a - 0.8) * r * 0.25); }
    }
    g.fillStyle(0xffffff, 1).fillCircle(0, 0, r * 0.14);
  } else if (name === 'pervane') { pervane(g, r * 1.12, ink); pervane(g, r * 0.92, G(0x8fe0ff));
  } else if (name === 'fast') {   // hızlı: sağa bakan iki köşeli ok (ana hattın şimşeğinden ayrı)
    for (const [w, c] of [[s * 0.34, ink], [s * 0.2, G(0x5ad672)]] as any) [-0.55, 0.12].forEach(x => { g.lineStyle(w, c, 1).beginPath().moveTo(x * r, -r * 0.55).lineTo((x + 0.5) * r, 0).lineTo(x * r, r * 0.55).strokePath(); g.fillStyle(c, 1); [[x, -0.55], [x + 0.5, 0], [x, 0.55]].forEach(([a, b]) => g.fillCircle(a * r, b * r, w / 2)); });
  } else if (name === 'ice') {   // buz küpü: ön, üst ve sağ yüz
    const face = (c, P) => g.fillStyle(G(c), 1).fillPoints(P.map(([x, y]) => V(x * r, y * r)), true).lineStyle(lw, ink, 1).strokePoints(P.map(([x, y]) => V(x * r, y * r)), true, true);
    g.setAngle(-6);
    face(0xe8f8ff, [[-0.85, -0.38], [-0.4, -0.85], [0.88, -0.85], [0.42, -0.38]]);
    face(0x8ccbef, [[0.42, -0.38], [0.88, -0.85], [0.88, 0.38], [0.42, 0.85]]);
    face(0xbfe8ff, [[-0.85, -0.38], [0.42, -0.38], [0.42, 0.85], [-0.85, 0.85]]);
    g.lineStyle(lw * 0.9, 0xffffff, 1).lineBetween(-r * 0.6, r * 0.3, -r * 0.1, -r * 0.18).lineBetween(-r * 0.4, r * 0.55, -r * 0.05, r * 0.2);
  } else if (name === 'rustgear') {   // paslı çark: bir dişi eksik
    const pts = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2; for (const [da, rr] of [[-0.3, 0.7], [-0.2, i === 1 ? 0.7 : 0.98], [0.2, i === 1 ? 0.62 : 0.98], [0.3, 0.7]]) pts.push(V(Math.cos(a + da) * r * rr, Math.sin(a + da) * r * rr)); }
    g.fillStyle(G(0x9a5a34), 1).fillPoints(pts, true).lineStyle(lw, ink, 1).strokePoints(pts, true, true);
    g.fillStyle(G(0x6a3a1e), 1).fillEllipse(-r * 0.42, -r * 0.2, r * 0.26, r * 0.18).fillEllipse(r * 0.4, r * 0.26, r * 0.28, r * 0.2).fillEllipse(-r * 0.12, r * 0.5, r * 0.22, r * 0.14);
    g.fillStyle(ink, 1).fillCircle(0, 0, r * 0.26);
  } else if (name === 'chain') {   // iç içe iki pirinç halka, 45° eğik
    const el = (q) => { const P = []; for (let i = 0; i <= 24; i++) { const a = i * Math.PI / 12, x = Math.cos(a) * r * 0.54 + q * r * 0.42, y = Math.sin(a) * r * 0.4; P.push(V((x - y) * 0.7071, (x + y) * 0.7071)); } return P; };
    [-1, 1].forEach(q => g.lineStyle(s * 0.3, ink, 1).strokePoints(el(q), true).lineStyle(s * 0.17, G(0xd9a441), 1).strokePoints(el(q), true));
  } else if (name === 'train' || name === 'train2') {   // önden lokomotif; train2: ikinci tren, turuncu
    g.fillStyle(ink, 1).fillCircle(-r * 0.48, r * 0.74, r * 0.24).fillCircle(r * 0.48, r * 0.74, r * 0.24);
    g.fillStyle(G(name === 'train2' ? 0xe08a3a : 0x2e6a8a), 1).fillRoundedRect(-r * 0.76, -r * 0.92, r * 1.52, r * 1.56, r * 0.4).lineStyle(lw, ink, 1).strokeRoundedRect(-r * 0.76, -r * 0.92, r * 1.52, r * 1.56, r * 0.4);
    g.fillStyle(0xffffff, 0.35).fillEllipse(-r * 0.3, -r * 0.7, r * 0.5, r * 0.14);
    g.fillStyle(G(0xffe066), 1).fillCircle(0, -r * 0.3, r * 0.3).lineStyle(lw, ink, 1).strokeCircle(0, -r * 0.3, r * 0.3);
    g.fillStyle(G(0xd8402e), 1).fillRoundedRect(-r * 0.92, r * 0.28, r * 1.84, r * 0.34, r * 0.12).lineStyle(lw, ink, 1).strokeRoundedRect(-r * 0.92, r * 0.28, r * 1.84, r * 0.34, r * 0.12);
  } else if (name === 'candy') {   // ambalajlı şeker
    [-1, 1].forEach(q => { const P = [V(q * r * 0.45, 0), V(q * r * 0.98, -r * 0.5), V(q * r * 0.84, 0), V(q * r * 0.98, r * 0.5)]; g.fillStyle(G(0xffb0cc), 1).fillPoints(P, true).lineStyle(lw, ink, 1).strokePoints(P, true, true); });
    g.fillStyle(G(0xff7aa8), 1).fillCircle(0, 0, r * 0.58);
    const pts = []; for (let i = 0; i <= 30; i++) { const a = i * 0.36, q = r * 0.46 * i / 30; pts.push(V(Math.cos(a) * q, Math.sin(a) * q)); }
    g.lineStyle(lw * 0.9, 0xffffff, 1).strokePoints(pts).lineStyle(lw, ink, 1).strokeCircle(0, 0, r * 0.58);
  } else if (name === 'trophy') {   // altın kupa
    [-1, 1].forEach(q => g.lineStyle(lw * 2.6, ink, 1).strokeCircle(q * r * 0.58, -r * 0.42, r * 0.26).lineStyle(lw * 1.2, G(0xffd84a), 1).strokeCircle(q * r * 0.58, -r * 0.42, r * 0.26));
    g.fillStyle(G(0xc98a12), 1).fillRect(-r * 0.12, r * 0.1, r * 0.24, r * 0.5).lineStyle(lw, ink, 1).strokeRect(-r * 0.12, r * 0.1, r * 0.24, r * 0.5);
    g.fillStyle(G(0xc98a12), 1).fillRoundedRect(-r * 0.46, r * 0.56, r * 0.92, r * 0.34, r * 0.08).strokeRoundedRect(-r * 0.46, r * 0.56, r * 0.92, r * 0.34, r * 0.08);
    const cup = [V(-r * 0.6, -r * 0.88), V(r * 0.6, -r * 0.88), V(r * 0.54, -r * 0.3), V(r * 0.3, r * 0.12), V(0, r * 0.26), V(-r * 0.3, r * 0.12), V(-r * 0.54, -r * 0.3)];
    g.fillStyle(G(0xffd84a), 1).fillPoints(cup, true).strokePoints(cup, true, true);
    const st = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.13 : r * 0.29; st.push(V(Math.cos(a) * q, -r * 0.4 + Math.sin(a) * q)); }
    g.fillStyle(0xffffff, 1).fillPoints(st, true);
  } else if (name === 'scrap') {   // 🔩 somun: altıgen + delik
    const pts = []; for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; pts.push(V(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9)); }
    g.fillStyle(G(0x9aa6b8), 1).fillPoints(pts.map(p => V(p.x, p.y + r * 0.12)), true);
    g.fillStyle(G(0xc9d2de), 1).fillPoints(pts, true).lineStyle(lw, ink, 1).strokePoints(pts, true);
    g.fillStyle(0xffffff, 0.7).fillEllipse(-r * 0.35, -r * 0.45, r * 0.4, r * 0.18);
    g.fillStyle(G(0x5a6378), 1).fillCircle(0, 0, r * 0.34).lineStyle(lw, ink, 1).strokeCircle(0, 0, r * 0.34);
  } else if (name === 'heart' || name === 'broken') {
    const pts = [];
    for (let a = 0; a <= 1.001; a += 0.05) { const t = Math.PI * 2 * a, x = 16 * Math.pow(Math.sin(t), 3), y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)); pts.push(V(x * r / 17, y * r / 17 + r * 0.05)); }
    g.fillStyle(G(0xe0564a), 1).fillPoints(pts, true).lineStyle(lw, ink, 1).strokePoints(pts, true);
    g.fillStyle(0xffffff, 0.6).fillEllipse(-r * 0.42, -r * 0.35, r * 0.3, r * 0.18);
    if (name === 'broken') g.lineStyle(lw * 1.2, ink, 1).beginPath().moveTo(0, -r * 0.5).lineTo(-r * 0.15, -r * 0.1).lineTo(r * 0.15, r * 0.2).lineTo(0, r * 0.75).strokePath();
  } else if (name === 'star' || name === 'starOff' || name === 'starLine') {
    const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; pts.push(V(Math.cos(a) * rr, Math.sin(a) * rr + r * 0.06)); }
    if (name === 'star') { g.fillStyle(0xffd84a, 1).fillPoints(pts, true).lineStyle(lw, 0x7a4a05, 1).strokePoints(pts, true); g.fillStyle(0xffffff, 0.55).fillEllipse(-r * 0.2, -r * 0.2, r * 0.3, r * 0.16); }
    else if (name === 'starLine') g.lineStyle(lw, 0xd9d2f2, 1).strokePoints(pts, true);   // koyu zemin üstünde açık kontur
    else g.fillStyle(0x000000, 0.2).fillPoints(pts, true).lineStyle(lw, 0x8a7fb8, 1).strokePoints(pts, true);
  } else if (name === 'wrench') {
    g.setAngle(45);
    const w = s * 0.2, L = s * 0.8, hr = s * 0.22;
    for (const [c, e] of [[ink, lw], [G(0xc9ced8), 0]] as any) {
      g.fillStyle(c, 1).fillRoundedRect(-w / 2 - e, -L / 2 + hr * 0.5 - e, w + e * 2, L - hr * 0.8 + e * 2, w / 2).fillCircle(0, -L / 2 + hr * 0.5, hr + e).fillCircle(0, L / 2 - hr * 0.3, w * 0.72 + e);
    }
    g.fillStyle(UI.panel, 1).fillRect(-hr * 0.3, -L / 2 - hr * 0.7, hr * 0.6, hr * 0.95);
    g.fillStyle(0xffffff, 0.7).fillCircle(-hr * 0.5, -L / 2 + hr * 0.45, hr * 0.18);
  } else if (name === 'check') {
    g.fillStyle(G(0x4cc96b), 1).fillCircle(0, 0, r * 0.9).lineStyle(lw, ink, 1).strokeCircle(0, 0, r * 0.9);
    g.lineStyle(s * 0.14, 0xffffff, 1).beginPath().moveTo(-r * 0.4, 0).lineTo(-r * 0.1, r * 0.32).lineTo(r * 0.45, -r * 0.35).strokePath();
  } else if (name === 'skull') {
    g.fillStyle(0xffffff, 1).fillCircle(0, -r * 0.12, r * 0.72).fillRoundedRect(-r * 0.42, r * 0.2, r * 0.84, r * 0.5, r * 0.12);
    g.lineStyle(lw, ink, 1).strokeCircle(0, -r * 0.12, r * 0.72);
    g.fillStyle(ink, 1).fillCircle(-r * 0.28, -r * 0.12, r * 0.18).fillCircle(r * 0.28, -r * 0.12, r * 0.18).fillTriangle(0, r * 0.05, -r * 0.08, r * 0.22, r * 0.08, r * 0.22);
  } else if (name === 'piggy') {   // kumbara
    g.fillStyle(ink, 1).fillEllipse(0, r * 0.1, r * 1.9, r * 1.5);
    g.fillStyle(G(0xff9ec4), 1).fillEllipse(0, r * 0.1, r * 1.9 - lw * 2, r * 1.5 - lw * 2);
    g.fillStyle(G(0xe06a9a), 1).fillEllipse(r * 0.78, r * 0.12, r * 0.42, r * 0.36).fillTriangle(-r * 0.3, -r * 0.5, 0, -r * 0.62, -r * 0.18, -r * 0.92);
    g.fillStyle(ink, 1).fillRect(-r * 0.22, -r * 0.58, r * 0.44, r * 0.1).fillCircle(r * 0.4, -r * 0.12, r * 0.08).fillRect(-r * 0.55, r * 0.72, r * 0.22, r * 0.22).fillRect(r * 0.3, r * 0.72, r * 0.22, r * 0.22);
    g.fillStyle(0xffffff, 0.5).fillEllipse(-r * 0.4, -r * 0.2, r * 0.4, r * 0.2);
  } else if (name === 'plus') {    // fazla tezgâh: yeşil artı
    g.fillStyle(ink, 1).fillRoundedRect(-r * 0.32 - lw, -r * 0.9 - lw, r * 0.64 + lw * 2, r * 1.8 + lw * 2, r * 0.18).fillRoundedRect(-r * 0.9 - lw, -r * 0.32 - lw, r * 1.8 + lw * 2, r * 0.64 + lw * 2, r * 0.18);
    g.fillStyle(G(0x4cc96b), 1).fillRoundedRect(-r * 0.32, -r * 0.9, r * 0.64, r * 1.8, r * 0.14).fillRoundedRect(-r * 0.9, -r * 0.32, r * 1.8, r * 0.64, r * 0.14);
  } else if (name === 'shield') {  // sigorta: kalkan
    const pts = [V(-r * 0.8, -r * 0.75), V(0, -r * 0.98), V(r * 0.8, -r * 0.75), V(r * 0.72, r * 0.15), V(0, r * 0.98), V(-r * 0.72, r * 0.15)];
    g.fillStyle(G(0x5a8fe0), 1).fillPoints(pts, true).lineStyle(lw, ink, 1).strokePoints(pts, true);
    g.fillStyle(0xffd84a, 1).fillTriangle(r * 0.1, -r * 0.6, -r * 0.3, r * 0.08, r * 0.02, r * 0.08).fillTriangle(-r * 0.1, r * 0.62, r * 0.3, -r * 0.08, -r * 0.02, -r * 0.08);
  } else if (name === 'valve') {   // ucuz vana: kırmızı çark
    g.fillStyle(G(0x8a90a6), 1).fillRect(-r * 0.12, -r * 0.1, r * 0.24, r * 1.0);
    g.fillStyle(ink, 1).fillCircle(0, -r * 0.2, r * 0.8);
    g.fillStyle(G(0xe0564a), 1).fillCircle(0, -r * 0.2, r * 0.8 - lw);
    g.fillStyle(UI.panel, 1).fillCircle(0, -r * 0.2, r * 0.45);
    g.lineStyle(r * 0.2, G(0xe0564a), 1).lineBetween(-r * 0.6, -r * 0.2, r * 0.6, -r * 0.2).lineBetween(0, -r * 0.8, 0, r * 0.4);
    g.fillStyle(0xffffff, 0.5).fillCircle(-r * 0.4, -r * 0.6, r * 0.12);
  } else if (name === 'gem') {     // 💎 yerine çizilmiş elmas
    const pts = [V(-r * 0.9, -r * 0.3), V(-r * 0.45, -r * 0.8), V(r * 0.45, -r * 0.8), V(r * 0.9, -r * 0.3), V(0, r * 0.9)];
    g.fillStyle(G(0x4fc3f7), 1).fillPoints(pts, true);
    g.fillStyle(G(0x9be7ff), 1).fillTriangle(-r * 0.45, -r * 0.8, r * 0.45, -r * 0.8, 0, -r * 0.3).fillTriangle(-r * 0.9, -r * 0.3, 0, -r * 0.3, 0, r * 0.9);
    g.lineStyle(lw, ink, 1).strokePoints(pts, true);
  } else if (name === 'clipboard') {   // 📋 sıralı sipariş
    g.fillStyle(ink, 1).fillRoundedRect(-r * 0.72 - lw, -r * 0.82 - lw, r * 1.44 + lw * 2, r * 1.8 + lw * 2, r * 0.18);
    g.fillStyle(G(0xc98a4a), 1).fillRoundedRect(-r * 0.72, -r * 0.82, r * 1.44, r * 1.8, r * 0.16);
    g.fillStyle(0xfff6e4, 1).fillRect(-r * 0.54, -r * 0.6, r * 1.08, r * 1.42);
    g.fillStyle(G(0x8a90a6), 1).fillRoundedRect(-r * 0.34, -r * 0.98, r * 0.68, r * 0.32, r * 0.1);
    g.fillStyle(ink, 1); for (let i = 0; i < 3; i++) g.fillRect(-r * 0.36, -r * 0.34 + i * r * 0.38, r * 0.72, r * 0.1);
  } else if (name === 'steam') {   // 💨 buhar bulutu
    g.fillStyle(ink, 1).fillCircle(-r * 0.4, r * 0.1, r * 0.48).fillCircle(r * 0.2, -r * 0.15, r * 0.6).fillCircle(r * 0.55, r * 0.28, r * 0.42).fillRoundedRect(-r * 0.85, r * 0.05, r * 1.75, r * 0.6, r * 0.3);
    g.fillStyle(G(0xdff4ff), 1).fillCircle(-r * 0.4, r * 0.1, r * 0.48 - lw).fillCircle(r * 0.2, -r * 0.15, r * 0.6 - lw).fillCircle(r * 0.55, r * 0.28, r * 0.42 - lw).fillRoundedRect(-r * 0.85 + lw, r * 0.05 + lw, r * 1.75 - lw * 2, r * 0.6 - lw * 2, r * 0.26);
  } else if (name === 'flag') {    // 🏁 bitiş bayrağı
    g.fillStyle(ink, 1).fillRect(-r * 0.72, -r * 0.9, r * 0.16, r * 1.9);
    g.fillStyle(ink, 1).fillRect(-r * 0.6, -r * 0.86, r * 1.5, r * 1.0);
    const q = r * 0.34; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) g.fillStyle((i + j) % 2 ? 0x1c1440 : 0xffffff, 1).fillRect(-r * 0.54 + i * q, -r * 0.8 + j * q * 1.3, q, q * 1.3);
  } else if (name === 'pause') {   // sırasını bekliyor
    g.fillStyle(ink, 1).fillCircle(0, 0, r * 0.95).fillStyle(PAL.warn, 1).fillCircle(0, 0, r * 0.95 - lw).fillStyle(ink, 1).fillRect(-r * 0.38, -r * 0.45, r * 0.26, r * 0.9).fillRect(r * 0.12, -r * 0.45, r * 0.26, r * 0.9);
  } else if (name === 'leaf') {    // sera rozeti: dolgun eğik yaprak, sağ üstünde çiçek, ince sap
    const an = -0.61, ca = Math.cos(an), sa = Math.sin(an), cx = -r * 0.12, cy = r * 0.1, at = (u, v) => V(cx + u * ca - v * sa, cy + u * sa + v * ca);
    const L = (k) => { const pts = []; for (let i = 0; i < 24; i++) { const t = i * Math.PI / 12, c = Math.cos(t); pts.push(at(c * (r * 0.84 + k), Math.sin(t) * (r * 0.52 + k) * (1 - 0.22 * c))); } return pts; };
    const s0 = at(-r * 0.7, 0), s1 = at(-r * 1.12, r * 0.05), m1 = at(r * 0.55, 0);
    g.lineStyle(lw * 1.6, ink, 1).lineBetween(s0.x, s0.y, s1.x, s1.y).fillStyle(ink, 1).fillPoints(L(lw * 0.5), true).fillStyle(G(0x5ad672), 1).fillPoints(L(-lw * 0.5), true).lineStyle(lw, G(0x2e8a4a), 1).lineBetween(s0.x, s0.y, m1.x, m1.y);
    const fx = r * 0.5, fy = -r * 0.5, pr = r * 0.2, pd = r * 0.23, petal = (R) => { for (let i = 0; i < 5; i++) g.fillCircle(fx + Math.cos(i * 1.257 - 1.57) * pd, fy + Math.sin(i * 1.257 - 1.57) * pd, R); };
    g.fillStyle(ink, 1); petal(pr + lw * 0.7); g.fillStyle(G(0xff7aa8), 1); petal(pr); g.fillStyle(G(0xffe066), 1).fillCircle(fx, fy, r * 0.15);
  } else if (name === 'sparkle') { // ✨ altın saat
    const st4 = (cx, cy, R) => { const pts = []; for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 4, rr = i % 2 ? R * 0.32 : R; pts.push(V(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)); } g.fillStyle(G(0xffd84a), 1).fillPoints(pts, true).lineStyle(lw * 0.8, 0x7a4a05, 1).strokePoints(pts, true); };
    st4(-r * 0.15, r * 0.12, r * 0.85); st4(r * 0.62, -r * 0.58, r * 0.38);
  } else if (name === 'flame') {   // 🔥 alev
    const pts = [V(0, -r), V(r * 0.5, -r * 0.2), V(r * 0.7, r * 0.35), V(r * 0.4, r * 0.88), V(-r * 0.4, r * 0.88), V(-r * 0.7, r * 0.35), V(-r * 0.4, -r * 0.1), V(-r * 0.1, -r * 0.3)];
    g.fillStyle(G(0xff7a2a), 1).fillPoints(pts, true).lineStyle(lw, ink, 1).strokePoints(pts, true);
    g.fillStyle(G(0xffd84a), 1).fillEllipse(0, r * 0.45, r * 0.6, r * 0.75);
  } else if (name === 'bolt') {    // ⚡ şimşek
    const pts = [V(r * 0.2, -r), V(-r * 0.6, r * 0.15), V(-r * 0.05, r * 0.15), V(-r * 0.25, r), V(r * 0.6, -r * 0.2), V(r * 0.05, -r * 0.2)];
    g.fillStyle(G(0xffd84a), 1).fillPoints(pts, true).lineStyle(lw, ink, 1).strokePoints(pts, true);
  } else if (name === 'puzzle') {  // 🧩 parça
    g.fillStyle(ink, 1).fillRoundedRect(-r * 0.75 - lw, -r * 0.55 - lw, r * 1.4 + lw * 2, r * 1.4 + lw * 2, r * 0.15).fillCircle(0, -r * 0.62, r * 0.3 + lw).fillCircle(r * 0.72, r * 0.15, r * 0.3 + lw);
    g.fillStyle(G(0x5fd38a), 1).fillRoundedRect(-r * 0.75, -r * 0.55, r * 1.4, r * 1.4, r * 0.12).fillCircle(0, -r * 0.62, r * 0.3).fillCircle(r * 0.72, r * 0.15, r * 0.3);
  } else if (name === 'gift') {    // 🎁 hediye
    g.fillStyle(ink, 1).fillRoundedRect(-r * 0.8 - lw, -r * 0.35 - lw, r * 1.6 + lw * 2, r * 1.2 + lw * 2, r * 0.12);
    g.fillStyle(G(0xe0564a), 1).fillRoundedRect(-r * 0.8, -r * 0.35, r * 1.6, r * 1.2, r * 0.1);
    g.fillStyle(G(0xffd84a), 1).fillRect(-r * 0.14, -r * 0.35, r * 0.28, r * 1.2).fillEllipse(-r * 0.32, -r * 0.5, r * 0.56, r * 0.32).fillEllipse(r * 0.32, -r * 0.5, r * 0.56, r * 0.32);
  } else {   // emoji / harf ikonları (✦ ...) aynı boy kuralıyla
    k.remove(g, true);
    k.add(scene.add.text(0, 0, name, { fontFamily: FONT, fontSize: Math.round(s * 0.86) + 'px', fontStyle: '700', color: name === '✦' ? '#e0a72a' : '#ffffff', stroke: name === '✦' ? '#7a4a05' : undefined, strokeThickness: name === '✦' ? 3 * D : 0 }).setOrigin(0.5).setAlpha(grey ? 0.45 : 1));
  }
  return k;
}
// güçlendirici / ödül anahtarından ikon adı
export const ICON = { time: 'clock', cool: 'snow', cash: '💎', scrap: 'scrap', wrench: 'wrench', lives: 'heart', stars: 'star' };

// ===== Düğme: birincil 64D / ikincil 48D; 30% parlama, alt 6D kalınlık, basınca 4D iner =====
export const BTN = {
  go: { base: 0x5ad672, dark: 0x2e8a4a },
  alt: { base: 0xffcf4a, dark: 0xc98a12 },
  danger: { base: 0xe8453c, dark: 0x9a2620 },
  off: { base: 0x6a6490, dark: 0x3a3460 },
};
// eski düğme stillerini sade düğme türlerine çevir: birincil yeşil, ikincil sarı, tehlike kırmızı, pasif gri
export function kindOf(st) {
  if (typeof st === 'string') return st;
  if (!st) return 'danger';
  if (st.base === 0x5fd38a || st.base === UI.go || st.base === BTN.go.base) return 'go';
  if (st.base === 0xe0564a || st.base === UI.danger || st.base === BTN.danger.base) return 'danger';
  if (st.base === 0x3a4466 || st.base === 0x5a5480) return 'off';
  return 'alt';
}
// B2 çerçeveli parlak düğme: 6D gölge, 3D açık dış kenar, 2.5D koyu kontur, gövde + 8D alt dudak, üst parlama kapsülü
export function button(scene, x, y, w, h, label, kind: any = 'go', onTap = () => {}) {
  const k: any = scene.add.container(x, y), face = scene.add.container(0, 0), g = scene.add.graphics(), r = Math.min(h / 2, 26 * D);
  const top = scene.add.graphics(), lip = 8 * D;
  const paint = (cc) => {
    const L = 3 * D, K = 2.5 * D;
    g.clear();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-w / 2 - L - K, -h / 2 - L - K + 6 * D, w + (L + K) * 2, h + (L + K) * 2, r + L + K);
    g.fillStyle(FRAME.light, 1).fillRoundedRect(-w / 2 - L - K, -h / 2 - L - K, w + (L + K) * 2, h + (L + K) * 2, r + L + K);
    g.fillStyle(FRAME.dark, 1).fillRoundedRect(-w / 2 - K, -h / 2 - K, w + K * 2, h + K * 2, r + K);
    g.fillStyle(cc.dark, 1).fillRoundedRect(-w / 2, -h / 2, w, h, r);
    top.clear();
    top.fillStyle(cc.base, 1).fillRoundedRect(-w / 2, -h / 2, w, h - lip, Math.min(r, (h - lip) / 2));
    top.fillStyle(0xffffff, 0.22).fillRoundedRect(-w / 2 + 6 * D, -h / 2 + 5 * D, w - 12 * D, (h - lip) * 0.4, (h - lip) * 0.2);
  };
  const c = typeof kind === 'string' ? BTN[kind] : kind;
  paint(c);
  const fsz = h >= 60 * D ? 28 * D : h >= 40 * D ? 22 * D : FS.s;
  const to = { stroke: UI.inkS, strokeThickness: 3.5 * D, shadow: { offsetX: 0, offsetY: 2 * D, color: '#1c1440', blur: 0, fill: true, stroke: true } };
  const t: any = hasEmoji(label) ? iconText(scene, 0, -lip / 2, label, fsz, '#ffffff', to) : txt(scene, 0, -lip / 2, label, fsz, '#ffffff', to).setOrigin(0.5);
  fit(t, w - 20 * D, h >= 56 * D ? 2 : 1);
  const tw = t.tw != null ? t.tw * t.scale : t.displayWidth;   // Türkçe'de fit() boş geçer: kenara dayanan yazı (320'de "Sonraki level") küçülür
  if (tw > w - 20 * D) t.setScale(t.scale * (w - 20 * D) / tw);
  face.add([top, t]);
  k.add([g, face]); k.label = t; k.face = face;
  k.setKind = (kd) => {   // rengi sonradan değiştir (pasif gri ↔ canlı yeşil)
    if (k.kind === kd) return k; k.kind = kd;
    paint(typeof kd === 'string' ? BTN[kd] : kd);
    return k;
  };
  k.kind = kind;
  k.setSize(w, h + 6 * D).setInteractive();
  k.on('pointerdown', () => { face.y = 4 * D; });   // gövde 4D iner, dudak incelir
  k.on('pointerout', () => { face.y = 0; });
  k.on('pointerup', () => { face.y = 0; onTap(); });
  return k;
}

// B1 üst bar hapı: krem gövde, 3D pirinç iç kenar, 2.5D koyu dış kontur, üst yarıda parlama; 54D ikon soldan 14D taşar; sağda yeşil + (plus)
// sayı kısaltma (üst bar): 1000 → "1,0B" (İngilizce "1.0K"), 12500 → "12B"
export function shortNum(n) {
  const dec = (v) => (Math.floor(v * 10) / 10).toFixed(1).replace('.', yazi('sayi.virgul'));
  n = Math.floor(+n || 0);
  if (n < 1000) return String(n);
  if (n < 1e6) return yazi('sayi.bin', { n: n < 10000 ? dec(n / 1000) : Math.floor(n / 1000) });
  return dec(n / 1e6) + 'M';
}
// Üst bar hapı (03-gorseller-ve-tek-satir §2): 34D krem gövde, çift çerçeve; ikon 44D soldan 10D taşar; sayı sağa hizalı FS 20,
// sığmazsa 16'ya (o.minFs) küçülür, yine sığmazsa kısaltılır, asla "…" ile kesilmez. + (20D) gövdenin sağ ucuna yarı biner (genişliğe dahil)
export function statPill(scene, x, y, w, ic, value, o: any = {}) {
  const k: any = scene.add.container(x, y), h = o.h || 34 * D, r = h / 2, g = scene.add.graphics(), K = 2.5 * D, B = 3 * D;
  const pr = o.plus ? (o.pr || 10 * D) : 0, bR = o.plus && !o.plusIn ? w / 2 - pr : w / 2;   // gövdenin sağ ucu
  const px = o.plusIn ? w / 2 - 4 * D - pr : bR;   // + merkezi (plusIn: hapın içinde sağda)
  const bw = bR + w / 2;
  g.fillStyle(0x000000, 0.25).fillRoundedRect(-w / 2 - K, -h / 2 - K + 3 * D, bw + K * 2, h + K * 2, r + K);
  g.fillStyle(FRAME.dark, 1).fillRoundedRect(-w / 2 - K, -h / 2 - K, bw + K * 2, h + K * 2, r + K);
  g.fillStyle(FRAME.brassRim, 1).fillRoundedRect(-w / 2, -h / 2, bw, h, r);
  g.fillStyle(FRAME.cream, 1).fillRoundedRect(-w / 2 + B, -h / 2 + B, bw - B * 2, h - B * 2, r - B);
  g.fillStyle(0xffffff, 0.45).fillRoundedRect(-w / 2 + B + 8 * D, -h / 2 + B + 2 * D, bw - B * 2 - 16 * D, (h - B * 2) * 0.36, (h - B * 2) * 0.18);
  k.add(g);
  const isz = o.isz || 44 * D, over = o.over ?? 10 * D, ix = -w / 2 - over + isz / 2;
  const i = typeof ic === 'string' ? icon(scene, ic, isz) : ic; i.setPosition(ix, 0); k.add(i); k.ic = i;
  const right = o.plus ? px - pr - 4 * D : bR - (o.padR ?? 10 * D), left = ix + isz / 2 + (o.padL ?? -2 * D), room = right - left;
  const fs0 = o.fs || 20 * D, minFs = o.minFs || 16 * D;
  const t: any = txt(scene, right, 1 * D, '', fs0, '#3a2205').setOrigin(1, 0.5); k.add(t);
  k.setVal = (v) => {
    const raw = String(v);
    for (let f = fs0; f >= minFs - 0.1; f -= 1 * D) { t.setFontSize(Math.round(f)); t.setText(raw); if (t.width <= room) return; }
    if (/^\d+$/.test(raw)) t.setText(shortNum(raw));
  };
  k.setVal(value);
  if (o.plus) {   // yeşil + yarısı hapın sağ ucuna biner
    const pg = scene.add.graphics();
    pg.fillStyle(FRAME.dark, 1).fillCircle(px, 0, pr + 2 * D).fillStyle(0x4cc96b, 1).fillCircle(px, 0, pr).fillStyle(0xffffff, 0.35).fillEllipse(px - 2 * D, -pr * 0.45, pr * 1.1, pr * 0.5);
    pg.fillStyle(0xffffff, 1).fillRoundedRect(px - pr * 0.55, -1.5 * D, pr * 1.1, 3 * D, 1.5 * D).fillRoundedRect(px - 1.5 * D, -pr * 0.55, 3 * D, pr * 1.1, 1.5 * D);
    const z = scene.add.zone(px, 0, 44 * D, 44 * D).setInteractive();
    z.on('pointerup', () => o.plus());
    k.add([pg, z]);
  }
  k.t = t; k.pw = w;
  return k;
}

// ===== Hap: koyu zemin, tam yuvarlak, 32D; ikon 24D + sayı 18D =====
export function pill(scene, x, y, ic, value, o: any = {}) {
  const k: any = scene.add.container(x, y), h = o.h || 32 * D, g = scene.add.graphics();
  const t: any = hasEmoji(value) ? iconText(scene, 0, 0, value, o.size || FS.l, o.color, o.color ? { strokeThickness: 0 } : {}).setOrigin(0) : txt(scene, 0, 0, String(value), o.size || FS.l, o.color).setOrigin(0, 0.5);
  // big: ikon hapın solundan 4D dışarı taşar (üst bar)
  const isz = ic ? (o.isz || (o.big ? h + 8 * D : h * 0.75)) : 0, gapI = o.big ? 2 * D : o.isz ? 3 * D : 6 * D, w = o.w || Math.max(h, (ic ? isz + (o.big ? 6 * D : gapI) : 0) + t.width + h * 0.6);
  g.fillStyle(o.fill ?? UI.ink, o.alpha ?? 0.9).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  k.add(g);
  let x0 = o.big ? -w / 2 - 4 * D : -w / 2 + h * 0.3;
  if (ic) { const i = typeof ic === 'string' ? icon(scene, ic, isz) : ic; i.setPosition(x0 + isz / 2, 0); k.add(i); k.ic = i; x0 += isz + gapI; }
  if (o.w && o.big) { t.setOrigin(0.5, 0.5); t.setX((x0 + w / 2) / 2); } else if (o.w && !ic) { t.setOrigin(0.5, 0.5); t.setX(0); } else t.setX(x0);
  k.add(t); k.w = w; k.pw = w; k.t = t;   // pw: setPosition w alanını sıfırlar (Phaser Transform.w)
  return k;
}

// ===== Kurdele: sayfa içi bölüm başlığı (tam genişlik - 16D kenar, 44D, köşe 22D, pirinç) =====
export function ribbon(scene, x, y, w, title, h = 44 * D, col = UI.ribbon, lo = UI.ribbonLo, size = FS.l) {
  const k = scene.add.container(x, y), g = scene.add.graphics();
  g.fillStyle(lo, 1).fillRoundedRect(-w / 2, -h / 2 + 4 * D, w, h, h / 2);
  g.fillStyle(col, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  g.fillStyle(0xffffff, 0.3).fillRoundedRect(-w / 2 + h * 0.4, -h / 2 + 4 * D, w - h * 0.8, 6 * D, 3 * D);
  k.add([g, fit(txt(scene, 0, 0, title, size).setOrigin(0.5), w - h * 0.6)]);
  return k;
}

// ===== Kart: 96x112D (ya da verilen boy), köşe 16D, iç 0x5a4bb0, üstte 4D açık şerit; ortada ikon, altta hap =====
export function card(scene, x, y, w, h, ic, pillIcon, pillVal, o: any = {}) {
  const k: any = scene.add.container(x, y), g = scene.add.graphics();
  g.fillStyle(UI.ink, 0.5).fillRoundedRect(-w / 2, -h / 2 + 4 * D, w, h, 16 * D);
  g.fillStyle(o.sel ? UI.go : UI.card, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 16 * D);
  if (o.sel) g.fillStyle(UI.card, 1).fillRoundedRect(-w / 2 + 4 * D, -h / 2 + 4 * D, w - 8 * D, h - 8 * D, 12 * D);
  g.fillStyle(UI.cardHi, 1).fillRoundedRect(-w / 2 + 8 * D, -h / 2 + 6 * D, w - 16 * D, 4 * D, 2 * D);
  k.add(g);
  const isz = o.isz || Math.min(56 * D, w * 0.5), iy = -h / 2 + (h - 28 * D) * 0.48;
  const i = typeof ic === 'string' ? icon(scene, ic, isz, o.locked) : ic;
  i.setPosition(0, iy); k.add(i);
  if (pillVal != null) { const p = pill(scene, 0, h / 2 - 18 * D, pillIcon, pillVal, { h: 26 * D, size: FS.s }); if (DIL !== 'tr' && p.pw > w - 14 * D) p.setScale((w - 14 * D) / p.pw); k.add(p); }
  if (o.sel) { const c = icon(scene, 'check', 22 * D); c.setPosition(w / 2 - 6 * D, h / 2 - 6 * D); k.add(c); }
  return k;
}

// ===== İpucu balonu: tek satır krem balon, ok ucu ikonu gösterir, 1.5 sn =====
let TIP = null;
export function hideTip() { if (TIP && TIP.scene) TIP.destroy(); TIP = null; }
export function tip(scene, x, y, text, depth = 600, below = false, ms = 1500) {
  if (TIP && TIP.scene) TIP.destroy();
  const W = scene.scale.width;
  const t: any = hasEmoji(text) ? iconText(scene, 0, 0, text, FS.s, UI.dark) : txt(scene, 0, 0, text, FS.s, UI.dark).setOrigin(0.5);
  fit(t, W - 40 * D, 2);
  const w = (t.tw ? t.tw * t.scale : t.width) + 24 * D, h = Math.max(34 * D, t.tw ? 0 : t.height + 14 * D), up = !below && y > 120 * D;   // yer varsa ikonun üstünde
  const bx = Phaser.Math.Clamp(x, w / 2 + 8 * D, W - w / 2 - 8 * D), by = up ? y - 22 * D - h / 2 : y + 22 * D + h / 2;
  const k = scene.add.container(bx, by).setDepth(depth), g = scene.add.graphics();
  g.fillStyle(UI.ink, 0.35).fillRoundedRect(-w / 2, -h / 2 + 3 * D, w, h, 12 * D);
  g.fillStyle(UI.cream, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 12 * D);
  const ax = x - bx;
  if (up) g.fillTriangle(ax - 8 * D, h / 2 - 1, ax + 8 * D, h / 2 - 1, ax, h / 2 + 9 * D);
  else g.fillTriangle(ax - 8 * D, -h / 2 + 1, ax + 8 * D, -h / 2 + 1, ax, -h / 2 - 9 * D);
  k.add([g, t]); k.setScale(0.9).setAlpha(0);
  scene.tweens.add({ targets: k, scale: 1, alpha: 1, duration: 100 });
  scene.time.delayedCall(ms, () => { if (k.scene) scene.tweens.add({ targets: k, alpha: 0, duration: 150, onComplete: () => k.destroy() }); });
  TIP = k;
  return k;
}
// bir nesneye dokununca ipucu (long = basılı tutunca)
export function tipOn(scene, obj, w, h, text, onTap = null, long = false) {
  const z = scene.add.zone(obj.x, obj.y, w, h).setInteractive();
  let t0 = 0, done = false, tm = null;
  const show = () => { done = true; const m = z.getWorldTransformMatrix(); tip(scene, m.tx, m.ty - h / 2, text); };
  z.on('pointerdown', () => { t0 = Date.now(); done = false; if (long) tm = scene.time.delayedCall(450, show); });
  z.on('pointerout', () => { if (tm) tm.remove(); });
  z.on('pointerup', () => { if (tm) tm.remove(); if (done) return; if (onTap) onTap(); else { sfx.tap(); show(); } });
  return z;
}

// ===== Pano: tüm pencereler. Üstte yarı taşan kurdele (56D, %80), sağ üstte 44D X, gövde köşe 24D + 4D pirinç çerçeve + perçin.
// o.build(body, y) içeriği body kabına koyar ve alt y'yi döner; ardından ana düğme (o.primary) gelir. =====
export function pano(scene, o) {
  const W = scene.scale.width, H = scene.scale.height;
  const k: any = scene.add.container(0, 0).setDepth(o.depth || 300);
  const dim = scene.add.rectangle(0, 0, W, H, 0x05070d, 0.72).setOrigin(0).setInteractive();
  const pw = o.w || Math.min(W * 0.88, 360 * D);
  const body = scene.add.container(W / 2, 0), frame = scene.add.graphics();
  body.add(frame);
  let y = 44 * D;
  y = o.build(body, y, pw);
  let btn = null;
  if (o.primary) {
    y += 16 * D;
    const bh = 72 * D;
    btn = button(scene, 0, y + bh / 2, pw * 0.7, bh, o.primary.label, o.primary.kind || 'go', o.primary.onTap);
    body.add(btn); y += bh + 6 * D;
    if (o.primary.badge) { const b = o.primary.badge; b.setPosition(-pw * 0.35 + 6 * D, y - bh - 6 * D + 4 * D); body.add(b); }
  }
  if (o.after) y = o.after(body, y + 8 * D, pw);
  const ph = y + 24 * D, L = -pw / 2;
  frame.fillStyle(0x000000, 0.35).fillRoundedRect(L, 8 * D, pw, ph, 24 * D);
  frame.fillStyle(UI.brassLo, 1).fillRoundedRect(L, 0, pw, ph, 24 * D);
  frame.fillStyle(UI.brass, 1).fillRoundedRect(L, 0, pw, ph - 3 * D, 24 * D);
  frame.fillStyle(UI.panel, 1).fillRoundedRect(L + 4 * D, 4 * D, pw - 8 * D, ph - 8 * D, 20 * D);
  [[L + 14 * D, 14 * D], [-L - 14 * D, 14 * D], [L + 14 * D, ph - 14 * D], [-L - 14 * D, ph - 14 * D]].forEach(([x, yy]) => frame.fillStyle(UI.brassLo, 1).fillCircle(x, yy + 1 * D, 4 * D).fillStyle(0xffe08a, 1).fillCircle(x, yy, 4 * D));
  // kurdele
  const rk = o.ribbonKind || 'normal', rc = rk === 'hard' ? [UI.hard, UI.hardLo] : rk === 'daily' ? [UI.daily, UI.dailyLo] : [UI.ribbon, UI.ribbonLo];
  const rib = ribbon(scene, 0, 0, pw * 0.8, o.title, 56 * D, rc[0], rc[1], FS.h);
  body.add(rib);
  if (o.ribbonIcon) { const ri = icon(scene, o.ribbonIcon, 30 * D); ri.setPosition(-pw * 0.4 + 30 * D, 0); body.add(ri); }
  // X
  if (o.onClose !== false) {
    const xx = -L - 10 * D, xy = 6 * D, xr = 22 * D, xg = scene.add.graphics();
    xg.fillStyle(UI.dangerLo, 1).fillCircle(xx, xy + 3 * D, xr).fillStyle(UI.danger, 1).fillCircle(xx, xy, xr);
    xg.lineStyle(3 * D, 0xffffff, 1).strokeCircle(xx, xy, xr);
    xg.lineStyle(5 * D, 0xffffff, 1).lineBetween(xx - xr * 0.36, xy - xr * 0.36, xx + xr * 0.36, xy + xr * 0.36).lineBetween(xx + xr * 0.36, xy - xr * 0.36, xx - xr * 0.36, xy + xr * 0.36);
    const xz = scene.add.zone(xx, xy, 52 * D, 52 * D).setInteractive();
    xz.on('pointerup', () => { sfx.tap(); close(); if (o.onClose) o.onClose(); });
    body.add([xg, xz]);
  }
  body.sendToBack(frame);
  // kısa ekranda pencere sığmazsa küçülür (üstte kurdele için 40D, altta 12D)
  const fit = Math.min(1, (H - 52 * D) / (ph + 8 * D));
  body.y = Math.max(40 * D, H * 0.47 - ph * fit / 2);
  body.setScale(fit);
  k.add([dim, body]);
  if (!o.noAnim) { body.setScale(fit * 0.9); scene.tweens.add({ targets: body, scale: fit, duration: 140, ease: 'Back.out' }); }
  function close() { if (k.scene) k.destroy(); }
  k.body = body; k.close = close; k.btn = btn; k.ph = ph;
  return k;
}
// krem içerik kutusu (köşe 16D, 2D iç gölge)
export function creamBox(scene, x, y, w, h) {
  const g = scene.add.graphics();
  g.fillStyle(UI.creamLo, 1).fillRoundedRect(x, y, w, h, 16 * D);
  g.fillStyle(UI.cream, 1).fillRoundedRect(x, y + 2 * D, w, h - 2 * D, 16 * D);
  return g;
}
// yuvarlak süre rozeti (oyundaki sayaçla aynı aile): halka + saat ikonu + sayı
export function timeBadge(scene, x, y, d, secs, ring = UI.alt) {
  const k = scene.add.container(x, y), g = scene.add.graphics(), r = d / 2;
  g.fillStyle(UI.ink, 1).fillCircle(0, 2 * D, r + 2 * D);
  g.fillStyle(ring, 1).fillCircle(0, 0, r);
  g.fillStyle(UI.panel, 1).fillCircle(0, 0, r - 4 * D);
  k.add(g);
  const ic = icon(scene, 'clock', d * 0.3); ic.setPosition(0, -r * 0.42); k.add(ic);
  k.add(txt(scene, 0, r * 0.2, String(secs), d >= 80 * D ? FS.h : FS.l).setOrigin(0.5));
  return k;
}

// yuvarlak Kart-düğme (56D): kart zemini, ortada çizilmiş ikon; sağ üstte hap (k.setPill)
export function roundBtn(scene, x, y, d, ic, onTap) {
  const k: any = scene.add.container(x, y), g = scene.add.graphics(), r = d / 2, face = assetImage(scene, 'btn_round', d + 8 * D);
  if (face) g.fillStyle(UI.ink, 0.5).fillCircle(0, 4 * D, r + 3 * D);   // pirinç halkalı düğme görseli: altında yalnız gölge
  else {
    g.fillStyle(UI.ink, 1).fillCircle(0, 4 * D, r + 2 * D).fillCircle(0, 0, r + 2 * D);
    g.fillStyle(UI.card, 1).fillCircle(0, 0, r);
    g.fillStyle(UI.cardHi, 1).fillEllipse(0, -r * 0.62, r * 1.1, 6 * D);
  }
  const i = typeof ic === 'string' ? icon(scene, ic, d * (face ? 0.52 : 0.56)) : ic;
  k.add(face ? [g, face, i] : [g, i]); k.ic = i;
  let p = null;
  // o.up: fiyat arttı işareti (solda küçük ▲, sarı rakam); o.flash: zemin uyarı renginde
  k.setPill = (val, o: any = {}) => {
    if (p) { p.destroy(); p = null; }
    if (val == null || val === '') return k;
    const up = o.up ? scene.add.graphics().fillStyle(o.flash ? UI.ink : 0xffcf4a, 1).fillTriangle(-5 * D, 4 * D, 5 * D, 4 * D, 0, -5 * D) : null;
    p = pill(scene, 0, -r * 0.78, up, val, { h: 22 * D, size: FS.s, fill: o.flash ? PAL.warn : UI.ink, alpha: 1, ...(o.up ? { isz: 10 * D, color: o.flash ? '#0b0f1c' : '#ffcf4a'} : {}) });
    p.x = Math.min(r * 0.7, scene.scale.width - 4 * D - k.x - p.pw * (o.flash ? 1.3 : 1) / 2);   // ekran kenarından taşmasın
    k.add(p); k.pill = p; return k;
  };
  k.setSize(d, d).setInteractive();
  k.on('pointerdown', () => k.setScale(0.94));
  k.on('pointerout', () => k.setScale(1));
  k.on('pointerup', () => { k.setScale(1); onTap(); });
  return k;
}

// emoji içeren yazı: bilinen emojiler çizilmiş ikon olur, gerisi yazı. setOrigin(x, y) ve width destekler
const EMO_RE = new RegExp('(' + Object.keys(EMOJI).sort((a, b) => b.length - a.length).map(e => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')');
export function hasEmoji(str) { return EMO_RE.test(String(str)); }
export function iconText(scene, x, y, str, size = FS.l, color = '#ffffff', o: any = {}) {
  const k: any = scene.add.container(x, y), parts = String(str).split(EMO_RE).filter(p => p !== '');
  let cx = 0, h = size * 1.2;
  const kids = [];
  parts.forEach(p => {
    if (EMOJI[p]) { const ic = icon(scene, p, size * 1.05); ic.x = cx + size * 0.55; kids.push(ic); cx += size * 1.1; }
    else { const t = txt(scene, cx, 0, p, size, color, o).setOrigin(0, 0.5); kids.push(t); cx += t.width; }
  });
  k.add(kids); k.tw = cx;
  k.setSize(cx, h);
  let ox = 0.5;
  const place = () => kids.forEach((c, i) => { c.x = c._x0 - cx * ox; });
  kids.forEach(c => { c._x0 = c.x; });
  k.setOrigin = (x2 = 0.5) => { ox = x2; place(); return k; };
  k.setFontSize = () => k; k.setStroke = () => k; k.setColor = () => k;
  place();
  return k;
}

// sık çizilen ikonlar için önbellekli doku (üretim "+1 ⚡" uçuşları gibi): bir kez çizilir, sonra Image
export function iconImg(scene, name, s) {
  const key = 'ic_' + (EMOJI[name] || name) + '_' + Math.round(s);
  if (!scene.textures.exists(key)) {
    const S = Math.ceil(s * 1.3), c = icon(scene, name, s);
    const rt = scene.make.renderTexture({ width: S, height: S }, false);
    rt.draw(c, S / 2, S / 2); rt.saveTexture(key); c.destroy();
  }
  return scene.add.image(0, 0, key);
}
