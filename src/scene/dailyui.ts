import { D, FONT } from '../theme';

// 📅 Günlük Vardiya çizimleri (Atölye kartı, vardiya penceresi, sonuç kartı ve oyun içi üst bar ortak kullanır)
export const CYAN = { deep: 0x1f5a5a, edge: 0x4fd6e0, dark: 0x0f3434, bgTop: 0x173d45, bgBot: 0x0e2328 };

// takvim yaprağı: krem yaprak, üstte kırmızı şerit, ortada günün sayısı
export function drawCalendar(scene, x, y, s, day, grey = false) {
  const k = scene.add.container(x, y), g = scene.add.graphics();
  const w = s * 0.86, h = s, r = s * 0.14;
  g.fillStyle(0x000000, 0.3).fillRoundedRect(-w / 2, -h / 2 + 3 * D, w, h, r);
  g.fillStyle(grey ? 0xb8b8c4 : 0xfff4e0, 1).fillRoundedRect(-w / 2, -h / 2, w, h, r);
  g.fillStyle(grey ? 0x7a7a88 : 0xe0564a, 1).fillRoundedRect(-w / 2, -h / 2, w, h * 0.3, { tl: r, tr: r, bl: 0, br: 0 });
  g.fillStyle(grey ? 0x55555f : 0x3a2205, 1).fillCircle(-w * 0.25, -h / 2 + 1 * D, s * 0.05).fillCircle(w * 0.25, -h / 2 + 1 * D, s * 0.05);
  k.add(g);
  if (day != null) k.add(scene.add.text(0, h * 0.14, String(day), { fontFamily: FONT, fontSize: Math.round(s * 0.46) + 'px', fontStyle: '700', color: grey ? '#55555f' : '#3a2205' }).setOrigin(0.5));
  return k;
}

// hurda sandığı (kapak ayrı: açılma animasyonu için)
export function drawChest(scene, x, y, s, grey = false) {
  const k = scene.add.container(x, y);
  const body = scene.add.graphics(), lid = scene.add.graphics();
  const w = s, h = s * 0.62;
  body.fillStyle(grey ? 0x55505f : 0x7a4a1a, 1).fillRoundedRect(-w / 2, -h * 0.15, w, h * 0.65, s * 0.1);
  body.fillStyle(grey ? 0x8a8494 : 0xe0b450, 1).fillRect(-w * 0.08, -h * 0.15, w * 0.16, h * 0.65);
  lid.fillStyle(grey ? 0x6a6474 : 0x9a5a22, 1).fillRoundedRect(-w / 2, -h * 0.5, w, h * 0.38, { tl: s * 0.2, tr: s * 0.2, bl: 0, br: 0 });
  lid.fillStyle(grey ? 0x8a8494 : 0xe0b450, 1).fillRect(-w * 0.08, -h * 0.5, w * 0.16, h * 0.38);
  k.add([body, lid]); (k as any).lid = lid;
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
