// ---------- 🏭 Mini oyunların fabrika görünümü (tasarim/minioyun/fabrika-tarzi.md) ----------
// Çelik panel, pirinç başlık levhası, krem ipucu hapı; Pres'in bandı ve Fan'ın lambaları. Kural ve süre burada yok (bkz. minigames.ts).
import { AREAS } from '../data/areas';
import { LEVELS } from '../data/levels';
import { state } from '../state';
import { D, FRAME, FS, PAL, UI } from '../theme';
import { txt } from '../ui';
import { mix, stud } from './gridart';

// panelin renkleri: ızgaranın plakaları gibi bölüm rengi çeliğe karışır, bir kat daha belirgin
export function panelStyle() {
  const m = (AREAS[LEVELS[state.round].area] || AREAS[0]).map;
  return { base: mix(0x5a6070, m.panel ?? m.wall, state.theme === 'light' ? 0.45 : 0.6), edge: m.rivet ?? 0xd9a441 };
}
// çelik levha + çerçeve + dört perçin
export function steelPanel(g, w, h, S) {
  const r = 18 * D;
  g.fillStyle(0x000000, 0.4).fillRoundedRect(0, 6 * D, w, h, r);
  g.fillStyle(mix(S.edge, 0x000000, 0.5), 1).fillRoundedRect(-1 * D, -1 * D, w + 2 * D, h + 2 * D, r);
  g.fillStyle(S.edge, 1).fillRoundedRect(0, 0, w, h - 1 * D, r);
  g.fillStyle(mix(S.base, 0x000000, 0.45), 1).fillRoundedRect(4 * D, 4 * D, w - 8 * D, h - 8 * D, r - 4 * D);
  g.fillStyle(mix(S.base, 0xffffff, 0.16), 1).fillRoundedRect(5 * D, 5 * D, w - 10 * D, h - 13 * D, r - 5 * D);
  g.fillStyle(S.base, 1).fillRoundedRect(5 * D, 8 * D, w - 10 * D, h - 16 * D, r - 5 * D);
  const o = 14 * D;
  [[o, o], [w - o, o], [o, h - o], [w - o, h - o]].forEach(([x, y]) => stud(g, x, y, 3.5 * D, S.edge));
}
// pirinç başlık levhası (dikey geçiş ince dilimlerle, köşeler yuvarlak)
export function brassPlate(g, x, y, w, h) {
  const r = 8 * D, n = 12;
  g.fillStyle(UI.ink, 1).fillRoundedRect(x - 2 * D, y - 2 * D, w + 4 * D, h + 5 * D, r + 2 * D);
  for (let k = 0; k < n; k++) {
    const y0 = h * k / n, dy = Math.max(0, r - Math.min(y0, h - y0 - h / n)), inset = dy > 0 ? r - Math.sqrt(Math.max(0, r * r - dy * dy)) : 0;
    g.fillStyle(mix(0xe8b956, 0xb0832e, k / (n - 1)), 1).fillRect(x + inset, y + y0, w - inset * 2, h / n + 0.5);
  }
  g.fillStyle(0xffffff, 0.35).fillRoundedRect(x + r, y + 2 * D, w - r * 2, 2 * D, 1 * D);
  stud(g, x + 8 * D, y + h / 2, 3 * D, 0xc9973e); stud(g, x + w - 8 * D, y + h / 2, 3 * D, 0xc9973e);
}
// başlık: yazı sığmazsa küçülür; right: levha sağa yaslı (Solak)
export function titlePlate(scene, panel, text, x, y, h, maxW, right = false) {
  const t = txt(scene, 0, y + h / 2, text, FS.l, UI.inkS).setOrigin(0.5), room = maxW - 36 * D;
  t.setScale(Math.min(1, room / t.width, (h - 6 * D) / t.height));
  const w = t.displayWidth + 36 * D, x0 = right ? x - w : x, g = scene.add.graphics();
  brassPlate(g, x0, y, w, h); t.setX(x0 + w / 2);
  panel.add([g, t]);
}
// ipucu: krem hap. left: panelin sol altında, orta sütun boş kalsın diye iki satıra bölünür (Krank'ın cıvatası ortada)
export function hintPill(scene, mg, text, left = false) {
  const k = scene.add.container(0, 0), max = left ? mg.cx - 74 * D : mg.pw - 56 * D;
  const t = txt(scene, 0, 0, text, FS.s, UI.inkS, { align: 'center', ...(left ? { wordWrap: { width: Math.max(max, 112 * D) } } : {}) }).setOrigin(0.5);
  if (t.width > max) t.setScale(max / t.width);
  const w = t.displayWidth + 24 * D, h = t.displayHeight + 8 * D, g = scene.add.graphics();
  g.fillStyle(UI.ink, 1).fillRoundedRect(-w / 2 - 2 * D, -h / 2 - 2 * D, w + 4 * D, h + 4 * D, 14 * D);
  g.fillStyle(FRAME.cream, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 12 * D);
  k.add([g, t]); k.setPosition(left ? 24 * D + w / 2 : mg.cx, mg.ph - 10 * D - h / 2);
  mg.panel.add(k); return k;
}

// Pres'in bandı (sabit): gövde, çentikler, uç silindirleri ve üstünde iki tonlu bölge
export function pressBelt(g, x, y, w, h, zone) {
  const r = Math.min(14 * D, h / 2);
  g.fillStyle(0x000000, 0.35).fillRoundedRect(x, y + 5 * D, w, h, r);
  g.fillStyle(UI.ink, 1).fillRoundedRect(x - 3 * D, y - 3 * D, w + 6 * D, h + 6 * D, r + 3 * D);
  g.fillStyle(0x2a2e38, 1).fillRoundedRect(x, y, w, h, r);
  g.lineStyle(2 * D, 0x444a59, 1);
  for (let xx = x + 24 * D; xx < x + w - 24 * D; xx += 14 * D) g.lineBetween(xx + 5 * D, y + 5 * D, xx - 5 * D, y + h - 5 * D);
  g.fillStyle(0xffffff, 0.22).fillRect(x + r, y + 1 * D, w - r * 2, 2 * D);
  // bölge: koyu = iyi, açık çekirdek = mükemmel; kenarlarında pirinç çizgi
  const band = (half, col, a) => g.fillStyle(col, a).fillRect(zone.x - half, y, half * 2, h);
  band(zone.good, PAL.goodDark, 0.8); band(zone.perfect, PAL.goodLight, 0.95);
  // bölge bandın üstüne ve altına taşar: parça geçerken de görünür
  [y - 9 * D, y + h + 3 * D].forEach(yy => {
    g.fillStyle(UI.ink, 1).fillRect(zone.x - zone.good - 1.5 * D, yy - 1.5 * D, zone.good * 2 + 3 * D, 9 * D);
    g.fillStyle(PAL.goodDark, 1).fillRect(zone.x - zone.good, yy, zone.good * 2, 6 * D);
    g.fillStyle(PAL.goodLight, 1).fillRect(zone.x - zone.perfect, yy, zone.perfect * 2, 6 * D);
  });
  g.fillStyle(0xd9a441, 1);
  [-1, 1].forEach(s => g.fillRect(zone.x + s * zone.good - 1.5 * D, y - 10 * D, 3 * D, h + 20 * D));
  [x, x + w].forEach(cx => {   // silindirler
    g.fillStyle(UI.ink, 1).fillCircle(cx, y + h / 2, 17 * D);
    g.fillStyle(0x6a7080, 1).fillCircle(cx, y + h / 2, 14 * D);
    g.fillStyle(0x9aa2b4, 1).fillCircle(cx - 2 * D, y + h / 2 - 3 * D, 9 * D);
    g.fillStyle(UI.ink, 1).fillCircle(cx, y + h / 2, 5 * D);
  });
}
// dört köşeli kıvılcım yıldızı (✦ damgası)
export function stampStar(g, r, col) {
  const pts = Array.from({ length: 8 }, (_, k) => { const a = k * Math.PI / 4, q = k % 2 ? r * 0.36 : r; return { x: Math.sin(a) * q, y: -Math.cos(a) * q }; });
  g.fillStyle(col, 1).fillPoints(pts, true).lineStyle(2 * D, 0x7a4a05, 1).strokePoints(pts, true, true);
}
// Fan'ın gösterge lambası
export function lamp(g, x, y, r, on) {
  g.fillStyle(UI.ink, 1).fillCircle(x, y + 1 * D, r + 4 * D);
  g.fillStyle(0xd9a441, 1).fillCircle(x, y, r + 2.5 * D);
  g.fillStyle(on ? 0x9fd8ff : 0x4a4458, 1).fillCircle(x, y, r);
  if (!on) return;
  g.fillStyle(0xffffff, 1).fillCircle(x - r * 0.35, y - r * 0.35, r * 0.28);
  if (PAL.cb) g.lineStyle(2.5 * D, UI.ink, 1).beginPath().moveTo(x - r * 0.5, y + r * 0.05).lineTo(x - r * 0.1, y + r * 0.45).lineTo(x + r * 0.55, y - r * 0.4).strokePath();
}
