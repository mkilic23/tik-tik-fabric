// ---------- 🏭 oyun ekranı arka planı: açık tonlu, sakin fabrika salonu (tasarim/sade-tasarim/02 §2a) ----------
// Level başında bir kez çizilip RenderTexture'a basılır, hareket yok. Izgara önde en kontrastlı öğe kalır.
import Phaser from 'phaser';
import { assetImage } from '../assets';
import { D } from '../theme';

const WALL = [[0xc9a88a, 0xa8826a], [0xa8b8cc, 0x8698b0], [0xc0a8d8, 0x9c84bc]];
const mix = (a, b, t) => { const A = Phaser.Display.Color.IntegerToColor(a), B = Phaser.Display.Color.IntegerToColor(b); return Phaser.Display.Color.GetColor(A.red + (B.red - A.red) * t, A.green + (B.green - A.green) * t, A.blue + (B.blue - A.blue) * t); };
const darker = (c, t) => mix(c, 0x000000, t);

// grid = { x, y, w, h }. Dönüş: { rt, top } (top = duvarın üst rengi)
export function drawHall(scene, W, H, area, o: { hard?: boolean, daily?: boolean, grid: any }) {
  const [top, bot] = o.daily ? [0x9cc8c8, 0x78a8a8] : WALL[area] || WALL[0];
  const k = scene.add.container(0, 0), g = scene.add.graphics(); k.add(g);
  const floorY = H * 0.7;
  const im = assetImage(scene, `bg_hall_${area}`, 1);
  if (im) {   // Gemini salon görseli: ekranı kaplar; günlük vardiyada hafif camgöbeği
    im.setPosition(W / 2, H / 2).setScale(Math.max(W / im.width, H / im.height)); if (o.daily) im.setTint(0xb8e4e4); k.add(im);
  } else hallWall(g, W, H, area, o, top, bot, floorY);
  // 6) ızgaranın arkasında yumuşak ışık + 12D aşağı kayık gölge (3 katman)
  k.bringToTop(g);
  const G = o.grid, gcx = G.x + G.w / 2, gcy = G.y + G.h / 2, R = Math.max(G.w, G.h) * 0.85;
  for (let i = 8; i >= 1; i--) g.fillStyle(0xffffff, 0.015).fillCircle(gcx, gcy, R * i / 8);
  for (let i = 3; i >= 1; i--) g.fillStyle(0x000000, 0.12).fillRoundedRect(G.x - i * 4 * D, G.y + 12 * D - i * 3 * D, G.w + i * 8 * D, G.h + i * 6 * D, 22 * D);
  // zor level: bordo örtü
  if (o.hard) g.fillStyle(0x7a1a2a, 0.25).fillRect(0, 0, W, H);
  // 5) vinyet: kenarlardan içe koyulaşma
  const vc = o.hard ? 0x5a0010 : 0x000000, vw = W * 0.22, vh = H * 0.16;
  g.fillGradientStyle(vc, vc, vc, vc, 0.25, 0, 0.25, 0).fillRect(0, 0, vw, H);
  g.fillGradientStyle(vc, vc, vc, vc, 0, 0.25, 0, 0.25).fillRect(W - vw, 0, vw, H);
  g.fillGradientStyle(vc, vc, vc, vc, 0.25, 0.25, 0, 0).fillRect(0, 0, W, vh);
  g.fillGradientStyle(vc, vc, vc, vc, 0, 0, 0.25, 0.25).fillRect(0, H - vh, W, vh);
  const rt = scene.add.renderTexture(0, 0, Math.ceil(W), Math.ceil(H)).setOrigin(0, 0);
  rt.draw(k, 0, 0);
  k.destroy();
  return { rt, top };
}

// görseli olmayan bölgenin kodla çizilen salonu
function hallWall(g, W, H, area, o, top, bot, floorY) {
  // 1) duvar degradesi + bölge dokusu (çok düşük kontrast)
  g.fillGradientStyle(top, top, bot, bot, 1).fillRect(0, 0, W, floorY);
  const tex = darker(bot, 0.35);
  if (area === 1 && !o.daily) {   // Şehir: perçinli panel
    const pw = 64 * D, ph = 96 * D;
    g.lineStyle(1.5 * D, tex, 0.1);
    for (let y = 0; y < floorY; y += ph) for (let x = 0; x < W; x += pw) { g.strokeRect(x + 3 * D, y + 3 * D, pw - 6 * D, ph - 6 * D); g.fillStyle(tex, 0.12).fillCircle(x + 8 * D, y + 8 * D, 2 * D).fillCircle(x + pw - 8 * D, y + 8 * D, 2 * D); }
  } else {   // Atölye ve Festival: tuğla
    const bw = 44 * D, bh = 20 * D;
    g.lineStyle(1.5 * D, tex, 0.1);
    for (let r = 0, y = 0; y < floorY; r++, y += bh) { g.lineBetween(0, y, W, y); for (let x = (r % 2) * bw / 2; x < W; x += bw) g.lineBetween(x, y, x, Math.min(floorY, y + bh)); }
  }
  // 2) kemerli yüksek pencereler + aşağı doğru yumuşak ışık hüzmeleri
  const wy0 = H * 0.07, wy1 = H * 0.42, ww = W * 0.2, mull = darker(top, 0.3);
  [0.18, 0.5, 0.82].forEach(fx => {
    const cx = W * fx, x0 = cx - ww / 2;
    g.fillStyle(0xffffff, 0.06).fillTriangle(x0 + ww * 0.1, wy1, x0 + ww * 0.9, wy1, cx + W * 0.12, floorY + H * 0.1);
    g.fillStyle(0xffffff, 0.05).fillTriangle(x0 + ww * 0.2, wy1, x0 + ww * 0.8, wy1, cx - W * 0.1, floorY + H * 0.12);
    g.fillStyle(0xffffff, 0.25).fillRoundedRect(x0, wy0, ww, wy1 - wy0, { tl: ww / 2, tr: ww / 2, bl: 4 * D, br: 4 * D });
    g.lineStyle(3 * D, mull, 0.3).strokeRoundedRect(x0, wy0, ww, wy1 - wy0, { tl: ww / 2, tr: ww / 2, bl: 4 * D, br: 4 * D });
    g.lineStyle(2 * D, mull, 0.3).lineBetween(cx, wy0, cx, wy1);
    for (let i = 1; i < 4; i++) g.lineBetween(x0, wy0 + ww / 2 + (wy1 - wy0 - ww / 2) * i / 4, x0 + ww, wy0 + ww / 2 + (wy1 - wy0 - ww / 2) * i / 4);
  });
  // 3) uzak makine siluetleri: tek renk, alfa 0.35, detaysız
  const sil = darker(bot, 0.15);
  g.fillStyle(sil, 0.35);
  const gear = (x, y, r) => { const pts = []; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, rr = i % 4 < 2 ? r : r * 0.84; pts.push(new Phaser.Math.Vector2(x + Math.cos(a) * rr, y + Math.sin(a) * rr)); } g.fillPoints(pts, true); };
  gear(W * 0.04, H * 0.5, W * 0.17); gear(W * 0.2, H * 0.6, W * 0.08);
  g.fillRect(W * 0.78, H * 0.38, W * 0.2, floorY - H * 0.38).fillEllipse(W * 0.88, H * 0.38, W * 0.2, W * 0.08);   // kazan
  g.fillRect(W * 0.84, H * 0.18, W * 0.06, H * 0.2);                                                             // baca
  g.fillRect(0, H * 0.47, W, 10 * D).fillRect(W * 0.3, H * 0.47, 10 * D, floorY - H * 0.47).fillRect(W * 0.66, H * 0.52, 10 * D, floorY - H * 0.52);   // borular
  // 4) zemin: bir ton koyu, ufuk çizgisi, perspektifli zemin çizgileri
  const fl = darker(bot, 0.12);
  g.fillStyle(fl, 1).fillRect(0, floorY, W, H - floorY);
  g.fillStyle(darker(bot, 0.3), 1).fillRect(0, floorY, W, 3 * D);
  g.lineStyle(1.5 * D, 0x000000, 0.1);
  for (let i = -2; i <= 2; i++) g.lineBetween(W / 2 + i * W * 0.12, floorY, W / 2 + i * W * 0.55, H);
  for (let i = 1; i < 4; i++) { const y = floorY + (H - floorY) * (i * i) / 16; g.lineBetween(0, y, W, y); }
}
