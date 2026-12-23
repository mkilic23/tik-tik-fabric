// ===================== 🗺 HARİTA: dikey level yolu, pencereli (tasarim/harita-1000/01-bolum-haritasi.md) =====================
// Sadece önceki, bakılan ve sonraki bölüm çizilir (en fazla 60 düğüm). Telefonda akıcı olsun diye sürekli animasyon yok:
// süs + yol + kapılar kaydedilir, ekrana giren parça (1024 px) o an basılır, komşusu boşta basılır, uzakta kalan silinir (scene/bake.ts).
// Düğümler de yalnız ekrana yaklaşınca kurulur.
// Canlı objeler sadece level düğümleri ve düğmeler. En parlak şey yol ve düğümler, arka plan karanlık.
import Phaser from 'phaser';
import { sfx } from '../audio';
import { assetImage, hasAsset } from '../assets';
import { AREAS, CHAPTER, areaOf, chapterArea, chapterOf } from '../data/areas';
import { LEVELS, NLEV } from '../data/levels';
import { mapChest } from '../data/rewards';
import { BOSS } from '../data/rules';
import { META, TEST } from '../state';
import { D, FONT, FRAME, FS, UI } from '../theme';
import { hasEmoji, icon as uiIcon, iconText, pano, tip as uiTip } from '../ui';
import { drawGear } from '../draw';
import { drawBigChest } from './dailyui';
import { Stage } from './bake';

const NCH = Math.ceil(NLEV / CHAPTER);
const starSum = (c) => { let s = 0; for (let n = c * CHAPTER; n < Math.min(NLEV, (c + 1) * CHAPTER); n++) s += META.stars[n] || 0; return s; };
const starMax = (c) => (Math.min(NLEV, (c + 1) * CHAPTER) - c * CHAPTER) * 3;
const passedLv = (n) => (META.stars[n] || 0) > 0;
const chapterDone = (c) => { const e = (c + 1) * CHAPTER - 1; return e < NLEV && passedLv(e); };
const chapterOpen = (c, cur) => TEST || cur >= c * CHAPTER;

// altıgen rozet: zor levelde kafatası, patronda taç (Atölye Level düğmesi ve harita düğümü)
export function hexBadge(scene, R, boss) {
  const k = scene.add.container(0, 0), g = scene.add.graphics(); k.add(g);
  const V = (x, y) => new Phaser.Math.Vector2(x, y);
  const hex = (r, dy = 0) => { const pts = []; for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; pts.push(V(Math.cos(a) * r, Math.sin(a) * r + dy)); } return pts; };
  const e = R * 3 / 26;
  g.fillStyle(0x000000, 0.3).fillPoints(hex(R + e, e), true);
  g.fillStyle(FRAME.dark, 1).fillPoints(hex(R + e), true).fillStyle(FRAME.brass, 1).fillPoints(hex(R), true).fillStyle(UI.hard, 1).fillPoints(hex(R - e * 1.3), true);
  if (!boss) k.add(uiIcon(scene, 'skull', R * 1.15));
  else if (hasAsset(scene, 'ic_crown')) k.add(uiIcon(scene, 'crown', R * 1.3));
  else {
    const w = R * 1.15, h = w * 2 / 3, x0 = -w / 2, y0 = -h * 0.35, P = [[x0, y0 + h], [x0, y0], [x0 + w * 0.25, y0 + h * 0.45], [0, y0 - h * 0.15], [x0 + w * 0.75, y0 + h * 0.45], [x0 + w, y0], [x0 + w, y0 + h]].map(([x, y]) => V(x, y));
    g.fillStyle(0xffd84a, 1).fillPoints(P, true).lineStyle(e * 2 / 3, FRAME.dark, 1).strokePoints(P, true);
  }
  return k;
}
// 56D tema rozeti: duvar renginde daire, pirinç halka, temanın ikonu
function themeBadge(scene, A, d, grey = false) {
  const k = scene.add.container(0, 0), g = scene.add.graphics(), r = d / 2; k.add(g);
  g.fillStyle(FRAME.dark, 1).fillCircle(0, 0, r).fillStyle(grey ? 0x8a8ea0 : FRAME.brass, 1).fillCircle(0, 0, r * 0.93).fillStyle(grey ? 0x5a5a68 : A.wall[1], 1).fillCircle(0, 0, r * 0.76);
  k.add(uiIcon(scene, A.icon, d * 0.5, grey));
  return k;
}

// ---------- sayfa: başlık, bölüm seçici hapı, pencere ----------
export function pageMap(M) {
  const W = M.W, H = M.H;
  M.pageBg(0x2a1a14, 0x120c10);
  const hh = M.header('Harita');
  // başlığın altında ikaz şeridi (başlık ve alt bar opak, harita altlarında kalır: maske yok)
  const hz = M.add.graphics().setDepth(149), hzH = 9 * D;
  hz.fillStyle(0x1a1010, 1).fillRect(0, hh, W, hzH);
  for (let x = -hzH; x < W + hzH; x += hzH * 2) hz.fillStyle(0xf2b234, 1).fillPoints([{ x, y: hh + hzH }, { x: x + hzH, y: hh }, { x: x + hzH * 2, y: hh }, { x: x + hzH, y: hh + hzH }] as any, true);
  const top = hh + hzH, bottom = H - M.barH;
  M.mapView = { top, bottom, view: bottom - top, mid: (top + bottom) / 2, k: null, chap: -1, shown: -1, pillY: hh - 27 * D, pill: null };
  const at = M.mapKeep; M.mapKeep = null;
  if (at) buildWindow(M, chapterOf(at.n), at.n, at.y); else buildWindow(M, chapterOf(M.curLevel()), M.curLevel());
  M.time.addEvent({ delay: 60, loop: true, callback: () => bakeAhead(M) });
}
// pencereyi c bölümünün etrafında kur; n leveli ekranın ortasına gelir (at: ekrandaki y, verilmezse %55)
function buildWindow(M, c, n, at = null) {
  const mv = M.mapView;
  if (mv.k) { mv.k.destroy(); mv.k = null; }
  mv.chap = c;
  const o = drawWindow(M, Math.max(0, c - 1), Math.min(NCH - 1, c + 1));
  Object.assign(mv, o);
  M.scrollBox = { k: mv.k, base: mv.bottom - 34 * D, min: 0, max: Math.max(0, o.contentH - mv.view + 34 * D) };
  const it = o.nodes.find(q => q.n === n) || o.nodes[0];
  M.setScroll((at ?? mv.top + mv.view * 0.55 - 34 * D) - it.y - M.scrollBox.base);
}
// kaydırınca: görünmeyen parçalar gizlenir, hap ortadaki bölümü yazar
export function mapScrolled(M) {
  const mv = M.mapView, ky = mv.k.y;
  mv.chunks.forEach(c => {
    const gap = Math.max(mv.top - c.y1 - ky, c.y0 + ky - mv.bottom);   // ekrana uzaklık (eksi: ekranda)
    if (gap < 0 && !c.rt) mv.bake(c);
    if (c.rt && gap > mv.view * 2) { c.rt.destroy(); c.rt = null; }
    if (c.rt) c.rt.setVisible(gap < 0);
  });
  mv.nodes.forEach(q => {
    const on = q.y + ky > mv.top - 60 * D && q.y + ky < mv.bottom + 60 * D;
    if (on && !q.live) q.live = mv.makeNode(q);
    if (q.live) q.live.forEach(o => o.setVisible(on));
  });
  const cy = mv.mid - ky;
  let best = mv.nodes[0]; mv.nodes.forEach(q => { if (Math.abs(q.y - cy) < Math.abs(best.y - cy)) best = q; });
  mv.center = best;
  const c = chapterOf(best.n);
  if (c !== mv.shown) { mv.shown = c; drawPill(M, c); }
}
// boşta: ekranın hemen altındaki ve üstündeki parça önceden basılır, kaydırırken beklenmesin
function bakeAhead(M) {
  const mv = M.mapView; if (!mv || !mv.k) return;
  const ky = mv.k.y, c = mv.chunks.find(q => !q.rt && q.y1 + ky > mv.top - mv.view * 0.8 && q.y0 + ky < mv.bottom + mv.view * 0.8);
  if (c) { mv.bake(c); c.rt.setVisible(false); }
}
// parmak kalkınca: başka bölüme geçildiyse ve pencerenin dışında bölüm varsa pencere yerinden oynamadan kayar
export function mapSettle(M) {
  const mv = M.mapView; if (!mv || !mv.k || mv.shown === mv.chap) return;
  const lo = Math.max(0, mv.shown - 1), hi = Math.min(NCH - 1, mv.shown + 1);
  if (lo === mv.lo && hi === mv.hi) { mv.chap = mv.shown; return; }
  buildWindow(M, mv.shown, mv.center.n, mv.center.y + mv.k.y);
}
function jumpTo(M, c) {
  const cur = M.curLevel(), a = c * CHAPTER, b = Math.min(NLEV, a + CHAPTER) - 1;
  let n = cur >= a && cur <= b ? cur : a;
  if (n !== cur) for (let i = a; i <= b; i++) if (!passedLv(i)) { n = i; break; }
  buildWindow(M, c, n);
  M.mapView.k.setAlpha(0); M.tweens.add({ targets: M.mapView.k, alpha: 1, duration: 120 });
}

// tepedeki hap: [rozet] Bölüm 2 /3 ▾
function drawPill(M, c) {
  const mv = M.mapView; if (mv.pill) mv.pill.destroy();
  const k = mv.pill = M.add.container(M.W / 2, mv.pillY).setDepth(16), g = M.add.graphics(), h = 44 * D; k.add(g);
  const f = (s, size, col) => M.add.text(0, 0, s, { fontFamily: FONT, fontSize: Math.round(size) + 'px', fontStyle: '700', color: col }).setOrigin(0, 0.5);
  const a = f(`Bölüm ${c + 1}`, FS.l, '#3a2205'), b = f(`/${NCH}`, FS.s, '#7a5a3a'), w = 14 * D + 28 * D + 8 * D + a.width + 4 * D + b.width + 8 * D + 14 * D + 16 * D;
  let x = -w / 2;
  g.fillStyle(0x000000, 0.3).fillRoundedRect(x, -h / 2 + 3 * D, w, h, h / 2);
  g.fillStyle(FRAME.dark, 1).fillRoundedRect(x, -h / 2, w, h, h / 2).fillStyle(FRAME.brass, 1).fillRoundedRect(x + 2 * D, -h / 2 + 2 * D, w - 4 * D, h - 4 * D, h / 2 - 2 * D).fillStyle(0xfff3d6, 1).fillRoundedRect(x + 5 * D, -h / 2 + 5 * D, w - 10 * D, h - 10 * D, h / 2 - 5 * D);
  x += 14 * D; k.add(themeBadge(M, chapterArea(c), 28 * D).setPosition(x + 14 * D, 0)); x += 36 * D;
  a.x = x; x += a.width + 4 * D; b.setPosition(x, 2 * D); x += b.width + 8 * D; k.add([a, b]);
  g.fillStyle(0x7a5a3a, 1).fillTriangle(x, -4 * D, x + 14 * D, -4 * D, x + 7 * D, 6 * D);
  const z = M.add.zone(0, 0, w + 10 * D, h + 8 * D).setInteractive(); k.add(z);
  z.on('pointerup', () => { sfx.tap(); openChapters(M); });
}

// ---------- bölüm seçici penceresi ----------
export function openChapters(M) {
  if (M.popup && M.popup.scene) return;
  const cur = M.curLevel(), ch = chapterOf(cur), gap = 8 * D, hh = 124 * D, n = NCH + 1, rows = Math.ceil(n / 3), pw = Math.min(M.W * 0.92, 360 * D), cw = Math.min(100 * D, (pw - 24 * D - 2 * gap) / 3);
  const viewH = Math.min(rows, Math.max(1, Math.floor(M.H * 0.58 / (hh + gap))) + 0) * (hh + gap) - gap;
  const close = () => { if (P.scene) P.close(); M.popup = null; };
  const P = pano(M, { title: 'Bölümler', w: pw, onClose: () => { M.popup = null; }, build: (body, y) => {
    y += 4 * D;
    const list = M.add.container(0, y); body.add(list);
    const maxS = Math.max(0, rows * (hh + gap) - gap - viewH); let sc = Phaser.Math.Clamp(Math.floor(ch / 3) * (hh + gap) - (viewH - hh) / 2, 0, maxS), drag = null;
    const cards = [];
    for (let i = 0; i < n; i++) {
      const soon = i === NCH, open = !soon && chapterOpen(i, cur), A = soon ? null : chapterArea(i), isCur = i === ch && !soon;
      const k = M.add.container((i % 3 - 1) * (cw + gap), Math.floor(i / 3) * (hh + gap) + hh / 2), g = M.add.graphics(); k.add(g);
      const x0 = -cw / 2, y0 = -hh / 2;
      if (isCur) g.fillStyle(0x9a6a10, 1).fillRoundedRect(x0 - 3 * D, y0 + 1 * D, cw + 6 * D, hh + 5 * D, 18 * D).fillStyle(0xffd84a, 1).fillRoundedRect(x0 - 3 * D, y0 - 3 * D, cw + 6 * D, hh + 5 * D, 18 * D);
      else g.fillStyle(0x000000, 0.25).fillRoundedRect(x0, y0 + 4 * D, cw, hh, 16 * D);
      g.fillStyle(open ? UI.card : 0x4a4458, open ? 1 : 0.8).fillRoundedRect(x0, y0, cw, hh, 16 * D);
      const t = (yy, s, size, col) => { const q: any = hasEmoji(s) ? iconText(M, 0, yy, s, size, col) : M.add.text(0, yy, s, { fontFamily: FONT, fontSize: Math.round(size) + 'px', fontStyle: '700', color: col }).setOrigin(0.5); k.add(q); return q; };
      if (soon) { k.setAlpha(0.7); { const gg = M.add.graphics(); drawGear(gg, 0, y0 + 42 * D, 22 * D, 0xb8b4c8, 0x6a6480); k.add(gg); } t(y0 + 88 * D, 'Yakında', FS.s, '#cfc8e0'); }
      else {
        k.add(themeBadge(M, A, 56 * D, !open).setPosition(0, y0 + 38 * D));
        t(y0 + 80 * D, `Bölüm ${i + 1}`, FS.s, open ? '#ffffff' : '#b8b4c8');
        if (open) {
          const s = starSum(i), all = s === starMax(i);
          g.fillStyle(all ? 0xffd84a : 0x2a2050, 1).fillRoundedRect(x0 + 10 * D, y0 + 93 * D, cw - 20 * D, 24 * D, 12 * D);
          t(y0 + 105 * D, `★ ${s}/${starMax(i)}`, FS.s, all ? '#3a2205' : '#ffffff');
          if (isCur) { const px = 24 * D, py = y0 + 14 * D; const pg = M.add.graphics(); pg.fillStyle(0xe0564a, 1).fillCircle(px, py, 9 * D).fillTriangle(px - 7 * D, py + 5 * D, px + 7 * D, py + 5 * D, px, py + 17 * D).fillStyle(0xffffff, 1).fillCircle(px, py, 4 * D); k.add(pg); }
          if (chapterDone(i)) { k.add(hexBadge(M, 11 * D, true).setPosition(-x0 - 12 * D, y0 + 12 * D)); k.add(uiIcon(M, 'check', 16 * D).setPosition(-x0 - 12 * D, y0 + 32 * D)); }
        } else t(y0 + 38 * D, '🔒', 26 * D, '#ffffff');
      }
      list.add(k); cards.push({ k, i, soon, open });
    }
    const put = () => { list.y = y - sc; cards.forEach(c => { const cy = c.k.y - sc; c.k.setVisible(cy > hh * 0.3 && cy < viewH - hh * 0.3); }); };
    put();
    const z = M.add.zone(0, y + viewH / 2, pw - 20 * D, viewH).setInteractive(); body.add(z);
    z.on('pointerdown', p => { drag = { y: p.y, sc, moved: false }; });
    z.on('pointermove', p => { if (!drag || !p.isDown) return; if (Math.abs(p.y - drag.y) > 8 * D) drag.moved = true; if (drag.moved) { sc = Phaser.Math.Clamp(drag.sc - (p.y - drag.y) / body.scaleY, 0, maxS); put(); } });
    z.on('pointerup', (p, lx, ly) => {
      const d = drag; drag = null; if (!d || d.moved) return;
      const col = Math.round((lx - z.width / 2) / (cw + gap)), row = Math.floor((ly + sc) / (hh + gap)), c = cards[row * 3 + col + 1]; if (!c || c.soon || Math.abs(col) > 1) return;
      if (!c.open) { sfx.bad(); uiTip(M, M.W / 2, p.y - 30 * D, `🔒 Bölüm ${c.i}'${ek(c.i)} bitir`); return; }
      sfx.tap(); close(); jumpTo(M, c.i);
    });
    return y + viewH;
  } });
  M.popup = P;
}
// sayının belirtme eki: 1'i, 2'yi, 3'ü, 6'yı...
function ek(n) { return n % 10 ? ['', 'i', 'yi', 'ü', 'ü', 'i', 'yı', 'yi', 'i', 'u'][n % 10] : ({ 10: 'u', 20: 'yi', 30: 'u', 40: 'ı', 50: 'yi' }[n % 100] || 'ı'); }

const mix = (a, b, t) => { const A = Phaser.Display.Color.IntegerToColor(a), B = Phaser.Display.Color.IntegerToColor(b); return Phaser.Display.Color.GetColor(A.red + (B.red - A.red) * t, A.green + (B.green - A.green) * t, A.blue + (B.blue - A.blue) * t); };

// c bölümünün kemer kapısı (merkez 0,0; 120D yüksek): iki tuğla sütun, üstte kavisli pirinç tabela, yanlarda vurgu renginde flama
const GATE_H = 120 * D;
function gate(M, c, soon) {
  const k = M.add.container(0, 0), g = M.add.graphics(); k.add(g);
  const A = chapterArea(Math.min(c, NCH - 1)), acc = soon ? 0x8a8ea0 : A.map.acc, hw = 59 * D, cw = 30 * D, top = -GATE_H / 2, bot = GATE_H / 2;
  [-1, 1].forEach(s => {
    const x = s * hw - cw / 2;
    g.fillStyle(0x000000, 0.35).fillRoundedRect(x - 3 * D, top + 40 * D, cw + 6 * D, bot - top - 34 * D, 4 * D);
    g.fillStyle(0x5a2c20, 1).fillRect(x, top + 34 * D, cw, bot - top - 34 * D);
    for (let r = 0, y = bot - 10 * D; y > top + 36 * D; r++, y -= 10 * D) for (let q = 0; q < 2; q++) { const bw = cw / 2, bx = x + q * bw + (r % 2 ? bw / 2 : 0); g.fillStyle((r + q) % 3 ? 0xa8583c : 0xb86a48, 1).fillRect(Math.max(x + 1 * D, bx + 1 * D), y + 1 * D, Math.min(bw - 2 * D, x + cw - bx - 2 * D), 8 * D); }
    g.fillStyle(0x2a2430, 1).fillRoundedRect(x - 5 * D, bot - 8 * D, cw + 10 * D, 12 * D, 3 * D).fillStyle(0x8a8ea0, 1).fillRoundedRect(x - 5 * D, bot - 8 * D, cw + 10 * D, 9 * D, 3 * D);
    // flama
    const fx = s * (hw + cw / 2 + 5 * D);
    g.fillStyle(0x2a2430, 1).fillRect(fx - 1.5 * D * s, top + 46 * D, 3 * D, 52 * D).fillStyle(mix(acc, 0x000000, 0.3), 1).fillTriangle(fx, top + 50 * D, fx, top + 78 * D, fx + s * 26 * D, top + 65 * D).fillStyle(acc, 1).fillTriangle(fx, top + 48 * D, fx, top + 74 * D, fx + s * 25 * D, top + 61 * D);
  });
  // kavisli tabela
  const sw = 206 * D, sh = 58 * D, arc = 14 * D, sign = (gr, col, dx) => {
    const P = []; for (let i = 0; i <= 20; i++) { const t = i / 20; P.push(new Phaser.Math.Vector2(-sw / 2 + dx + (sw - 2 * dx) * t, top + dx - arc * Math.sin(t * Math.PI))); }
    P.push(new Phaser.Math.Vector2(sw / 2 - dx, top + sh - dx), new Phaser.Math.Vector2(-sw / 2 + dx, top + sh - dx)); gr.fillStyle(col, 1).fillPoints(P, true);
  };
  g.fillStyle(0x000000, 0.35).fillRect(-sw / 2 + 3 * D, top + 8 * D, sw - 6 * D, sh);
  sign(g, 0x2a2430, -4 * D); sign(g, FRAME.brassLo, 0); sign(g, soon ? 0x9a9aa8 : 0xe8bc5c, 4 * D);
  g.fillStyle(FRAME.brassLo, 1); [[-1, 0], [1, 0], [-1, 1], [1, 1]].forEach(([a, b]) => g.fillCircle(a * (sw / 2 - 11 * D), top + (b ? sh - 11 * D : 11 * D), 3 * D));
  const t = (y, s, size) => { const q: any = M.add.text(0, y, s, { fontFamily: FONT, fontSize: Math.round(size) + 'px', fontStyle: '700', color: '#2a1a05' }).setOrigin(0.5); if (q.width > sw - 34 * D) q.setScale((sw - 34 * D) / q.width); k.add(q); };
  if (soon) t(top + 26 * D, 'Yakında', FS.l);
  else { t(top + 14 * D, `Bölüm ${c + 1}`, FS.s); 
    const nm = A.short === 'Festival' ? 'Festival' : A.name, cut = nm.indexOf(' ');
    if (nm.length > 20 && cut > 0) { t(top + 29 * D, nm.slice(0, cut), FS.s); t(top + 44 * D, nm.slice(cut + 1), FS.s); }   // uzun ad iki satır
    else t(top + 38 * D, nm, FS.l);
  }
  if (!soon && chapterDone(c)) {   // bitmiş bölüm: tepede yıldız hapı
    const w = 86 * D, y = top - arc - 14 * D; g.fillStyle(0x2a2430, 1).fillRoundedRect(-w / 2, y - 12 * D, w, 24 * D, 12 * D);
    k.add(iconText(M, 0, y, `★ ${starSum(c)}/${starMax(c)}`, FS.s, '#ffd84a'));
  }
  return k;
}
// pencerenin ucundaki sis: zemin renginden 3 katman yumuşak bulut (up: yukarı doğru koyulaşır)
function fog(bg, W, y0, y1, col, up) {
  const h = y0 - y1;
  if (up) bg.fillGradientStyle(col, col, col, col, 1, 1, 0, 0).fillRect(0, y1, W, h); else bg.fillGradientStyle(col, col, col, col, 0, 0, 1, 1).fillRect(0, y1, W, h);
  const l = mix(col, 0xffffff, 0.14);
  [0.25, 0.5, 0.78].forEach((t, i) => { const y = up ? y0 - h * t : y1 + h * t; for (let x = -10 * D, q = 0; x < W + 40 * D; x += 46 * D, q++) bg.fillStyle(l, 0.16).fillCircle(x + (i % 2) * 22 * D, y + ((q * 7 + i * 3) % 5 - 2) * 4 * D, (30 + ((q * 5 + i) % 3) * 7) * D); });
}

// lo..hi bölümlerini çizer
function drawWindow(M, lo, hi) {
  const W = M.W, view = M.mapView.view, cur = M.curLevel();
  const k = M.add.container(0, 0);
  const cx = W / 2, step = Math.min(118 * D, view * 0.17), cardH = Math.min(200 * D, view * 0.32), cardW = Math.min(W * 0.8, 330 * D);
  const first = lo * CHAPTER, last = Math.min(NLEV, (hi + 1) * CHAPTER) - 1;
  // yerleşim: aşağıdan yukarı; tema 10'da bir, kemer kapı bölüm başında
  let y = 0;
  const yBot = 80 * D, items = [], segs = [{ a: areaOf(first), y0: yBot, y1: 0, prev: null }];
  const turn = (n, yy) => { const s = segs[segs.length - 1], a = areaOf(n); if (a === s.a) return; s.y1 = yy; segs.push({ a, y0: yy, y1: 0, prev: s.a }); };
  if (lo === 0) { y -= cardH * 0.5 + 34 * D; items.push({ type: 'card', a: 0, y }); y -= cardH * 0.5 + 34 * D; } else y -= 130 * D;
  for (let n = first; n <= last; n++) {
    if (n > first && n % CHAPTER === 0) { y -= 78 * D + GATE_H / 2; items.push({ type: 'gate', c: chapterOf(n), y }); turn(n, y); y -= GATE_H / 2 + 20 * D; }
    else if (n > first) turn(n, y - step / 2);
    y -= step; items.push({ type: 'level', n, y, a: areaOf(n) });
  }
  const yFog = y - 60 * D; y -= 80 * D + GATE_H / 2;
  const ghost = { type: 'gate', c: hi + 1, y, ghost: true, soon: hi + 1 >= NCH }; items.push(ghost);
  const yTop = y - GATE_H / 2 - 60 * D, contentH = -yTop;
  segs[segs.length - 1].y1 = yTop;
  const curItem = items.find(it => it.type === 'level' && it.n === cur);
  // ---------- sabit katman: hepsi tek bir geçici kapta çizilir, sonra parçalara basılır ----------
  const st = new Stage(M); k.once('destroy', () => st.destroy());
  const bg = st.recorder();
  const lane = W * 0.22;                     // yolun iki yanında süssüz koridor
  // yumuşak kıvrımlı yol: her 4 levelde bir S; 10'luk grupların arasındaki leveller ortada
  const amp = W * 0.13, starts = items.filter(it => it.type === 'level' && it.n % 10 === 0).map(it => it.y);
  const xAt = (yy) => {
    for (const y0n of starts) { const t = (y0n - yy) / step; if (t > 0 && t < 8) return cx + amp * Math.sin(t * Math.PI / 2); }
    return cx;
  };
  items.forEach(it => { if (it.type === 'level') it.x = xAt(it.y); });
  const farSide = (yy) => (xAt(yy) >= cx ? -1 : 1);   // yolun uzak olduğu taraf
  const decor: any[] = [];   // büyük süslerin yeri: dişli onların ve sandıkların üstüne binmesin
  segs.forEach(sg => {
    const T2 = AREAS[sg.a].map, h = sg.y0 - sg.y1;
    bg.fillGradientStyle(T2.wall, T2.wall, T2.mortar, T2.mortar, 1).fillRect(0, sg.y1, W, h);
    if (T2.kind === 'brick') {
      const bw = 46 * D, bh = 22 * D;
      for (let r = 0, yy = sg.y0 - bh; yy > sg.y1 - bh; r++, yy -= bh) for (let xx = (r % 2) * -bw / 2; xx < W; xx += bw) {
        const v = ((r * 31 + Math.round(xx) * 7) % 5) / 5;
        bg.fillStyle(T2.wall, 0.55 + v * 0.35).fillRoundedRect(xx + 2 * D, Math.max(yy, sg.y1) + 2 * D, bw - 4 * D, Math.min(bh, yy + bh - sg.y1) - 4 * D, 3 * D);
      }
    } else {
      const pw2 = 64 * D, ph2 = 96 * D;
      for (let yy = sg.y0 - ph2; yy > sg.y1 - ph2; yy -= ph2) for (let xx = 0; xx < W; xx += pw2) {
        const y2 = Math.max(yy, sg.y1), h2 = Math.min(ph2, yy + ph2 - sg.y1);
        bg.fillStyle(T2.panel, 1).fillRoundedRect(xx + 3 * D, y2 + 3 * D, pw2 - 6 * D, h2 - 6 * D, 4 * D);
        bg.fillStyle(T2.rivet, 1); [[8, 8], [pw2 / D - 8, 8], [8, h2 / D - 8], [pw2 / D - 8, h2 / D - 8]].forEach(([rx, ry]) => bg.fillCircle(xx + rx * D, y2 + ry * D, 2.2 * D));
      }
    }
    // duvar geri itilir (borular, vanalar, dişliler bunun üstünde, daha açık kalır)
    bg.fillStyle(0x000000, 0.3).fillRect(0, sg.y1, W, h);
    if (T2.ember) { const c = T2.ember; bg.fillGradientStyle(c, c, c, c, 0.5, 0, 0.5, 0).fillRect(0, sg.y1, W * 0.36, h); bg.fillGradientStyle(c, c, c, c, 0, 0.5, 0, 0.5).fillRect(W * 0.64, sg.y1, W * 0.36, h); }
    // tema geçişi: alttaki temanın rengi 160D'de yumuşakça biter
    if (sg.prev != null) { const P = AREAS[sg.prev].map, c = mix(P.panel || P.wall, 0x000000, 0.3); bg.fillGradientStyle(c, c, c, c, 0, 0, 1, 1).fillRect(0, sg.y0 - 160 * D, W, 160 * D); }
    // yan borular, flanşlar, koyu vanalar
    [W * 0.075, W * 0.925].forEach((px, side) => {
      const pr = 9 * D * (T2.pipeW || 1);
      bg.fillStyle(T2.pipeD, 1).fillRect(px - pr, sg.y1, pr * 2, h);
      bg.fillStyle(T2.pipe, 1).fillRect(px - pr + 2 * D, sg.y1, pr * 2 - 7 * D, h);
      bg.fillStyle(0xffffff, 0.1).fillRect(px - pr + 4 * D, sg.y1, 3 * D, h);
      for (let yy = sg.y0 - 70 * D; yy > sg.y1; yy -= 140 * D) { bg.fillStyle(T2.pipeD, 1).fillRoundedRect(px - pr - 4 * D, yy - 6 * D, pr * 2 + 8 * D, 12 * D, 3 * D); bg.fillStyle(T2.pipe, 1).fillRoundedRect(px - pr - 4 * D, yy - 6 * D, pr * 2 + 8 * D, 8 * D, 3 * D); }
      for (let yy = sg.y0 - 230 * D - side * 120 * D; yy > sg.y1 + 60 * D; yy -= 480 * D) {
        bg.fillStyle(0x5a221c, 1).fillCircle(px, yy + 2 * D, 13 * D); bg.fillStyle(0xa8483a, 1).fillCircle(px, yy, 13 * D);
        bg.fillStyle(T2.mortar, 1).fillCircle(px, yy, 8 * D); bg.fillStyle(0xa8483a, 1).fillRect(px - 12 * D, yy - 2 * D, 24 * D, 4 * D).fillRect(px - 2 * D, yy - 12 * D, 4 * D, 24 * D);
      }
    });
    // festival fenerleri: sadece kenarlarda, koridora girmez
    if (T2.lanterns) for (let yy = sg.y0 - 160 * D; yy > sg.y1 + 40 * D; yy -= 320 * D) [[0.02, 0.26], [0.74, 0.98]].filter(([f0]) => (f0 < 0.5 ? xAt(yy) <= cx : xAt(yy) >= cx)).forEach(([f0, f1]) => {
      const pts = []; for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push({ x: W * (f0 + t * (f1 - f0)), y: yy + Math.sin(t * Math.PI) * 18 * D }); }
      bg.lineStyle(2 * D, 0x241430, 1).strokePoints(pts as any);
      pts.forEach((p, i) => { if (i % 2) { const c = [0xffe066, 0xff8a7c, 0x7fe3a5, 0x9fe8f0][i % 4]; bg.fillStyle(c, 0.12).fillCircle(p.x, p.y + 8 * D, 11 * D); bg.fillStyle(c, 1).fillRoundedRect(p.x - 5 * D, p.y + 2 * D, 10 * D, 13 * D, 4 * D); } });
    });
    // şehir: duvar lambaları (yumuşak sıcak ışık)
    if (T2.lamps) for (let yy = sg.y0 - 200 * D; yy > sg.y1 + 40 * D; yy -= 300 * D) [W * 0.17, W * 0.83].filter(lx => Math.abs(lx - xAt(yy + 12 * D)) > lane).forEach(lx => {
      for (let r = 0; r < 5; r++) bg.fillStyle(0xffd88a, 0.022).fillCircle(lx, yy + 12 * D, (14 + r * 7) * D);
      bg.fillStyle(0x1b3150, 1).fillRoundedRect(lx - 12 * D, yy - 4 * D, 24 * D, 10 * D, 4 * D); bg.fillStyle(0xdffbff, 1).fillRoundedRect(lx - 8 * D, yy + 6 * D, 16 * D, 7 * D, 3 * D);
    });
    // liman: kenarda yük sandıkları ve soğuk pencere ışığı
    if (T2.crates) for (let yy = sg.y0 - 190 * D, i = 0; yy > sg.y1 + 60 * D; yy -= 150 * D, i++) {
      const left = farSide(yy) < 0, x = left ? W * 0.13 : W * 0.87, sz = 34 * D;
      if (T2.plaques && Math.abs((((sg.y0 - 120 * D - yy) % (360 * D)) + 540 * D) % (360 * D) - 180 * D) < 65 * D) continue;   // paslı levhanın üstüne binmesin
      const crate = (px, py, z, c) => {
        bg.fillStyle(0x000000, 0.3).fillRoundedRect(px - z / 2, py - z / 2 + 4 * D, z, z, 4 * D).fillStyle(mix(c, 0x000000, 0.45), 1).fillRoundedRect(px - z / 2, py - z / 2, z, z, 4 * D).fillStyle(c, 1).fillRoundedRect(px - z / 2 + 3 * D, py - z / 2 + 3 * D, z - 6 * D, z - 6 * D, 3 * D);
        bg.lineStyle(3 * D, mix(c, 0x000000, 0.35), 1).lineBetween(px - z / 2 + 5 * D, py + z / 2 - 5 * D, px + z / 2 - 5 * D, py - z / 2 + 5 * D).lineBetween(px - z / 2 + 3 * D, py - z * 0.2, px + z / 2 - 3 * D, py - z * 0.2);
      };
      crate(x, yy, sz, 0x8a6a48); crate(x + (left ? 1 : -1) * sz * 0.75, yy + 5 * D, sz * 0.7, 0x9a5a34); if (i % 2) crate(x, yy - sz * 0.85, sz * 0.75, 0x6e7a5a);
    }
    // döküm: kenarda durağan buhar bulutları
    if (T2.steam) for (let yy = sg.y0 - 260 * D; yy > sg.y1 + 60 * D; yy -= 340 * D) {
      const x = farSide(yy) < 0 ? W * 0.12 : W * 0.88;
      [[0, 0, 20], [-16, 8, 15], [17, 9, 16], [4, -14, 14]].forEach(([dx, dy, r]) => bg.fillStyle(0xffd8b8, 0.09).fillCircle(x + dx * D, yy + dy * D, r * D));
    }
    // sera: yolun iki yanında saksılar (yaprak elipsleri eğik: noktalarla çizilir)
    if (T2.plants) {
      const q = D * 0.85, plate = items.find(it => it.type === 'level' && it.n === cur);   // OYNA plakasının arkasına saksı konmaz
      const oval = (x, yy, w, hh, an, c) => {
        const at = (k) => Array.from({ length: 14 }, (_, i) => { const t = i * Math.PI / 7, a = Math.cos(t) * (w / 2 + k), b = Math.sin(t) * (hh / 2 + k); return { x: x + a * Math.cos(an) - b * Math.sin(an), y: yy + a * Math.sin(an) + b * Math.cos(an) }; });
        bg.fillStyle(0x1c1440, 0.85).fillPoints(at(2 * q) as any, true).fillStyle(c, 0.85).fillPoints(at(0) as any, true);
      };
      for (let yy = sg.y0 - 150 * D; yy > sg.y1 + 60 * D; yy -= 300 * D) [W * 0.13, W * 0.87].filter(x => Math.abs(x - xAt(yy)) > lane + 17 * D && !(plate && Math.abs(yy - plate.y) < 75 * D)).forEach(x => {
        oval(x - 11 * q, yy - 22 * q, 14 * q, 30 * q, -0.6, 0x3f8a3a); oval(x + 11 * q, yy - 22 * q, 14 * q, 30 * q, 0.6, 0x3f8a3a); oval(x, yy - 27 * q, 14 * q, 30 * q, 0, 0x5aa84a);
        const pot = (k) => [{ x: x - 17 * q - k, y: yy - 10 * q - k }, { x: x + 17 * q + k, y: yy - 10 * q - k }, { x: x + 12 * q + k, y: yy + 18 * q + k }, { x: x - 12 * q - k, y: yy + 18 * q + k }];
        bg.fillStyle(0x1c1440, 0.85).fillPoints(pot(2 * q) as any, true).fillStyle(0xb8603a, 0.85).fillPoints(pot(0) as any, true);
        bg.fillStyle(0x1c1440, 0.85).fillRoundedRect(x - 21 * q, yy - 14 * q, 42 * q, 10 * q, 3 * q).fillStyle(0x8a4428, 0.85).fillRoundedRect(x - 19 * q, yy - 12 * q, 38 * q, 6 * q, 2 * q);
        const fx = x + 5 * q, fy = yy - 42 * q;
        bg.fillStyle(0x1c1440, 0.85).fillCircle(fx, fy, 8 * q).fillStyle(0xff7aa8, 0.85); for (let i = 0; i < 5; i++) bg.fillCircle(fx + Math.cos(i * 1.257 - 1.57) * 3.4 * q, fy + Math.sin(i * 1.257 - 1.57) * 3.4 * q, 2.8 * q);
        bg.fillStyle(0xffe066, 0.85).fillCircle(fx, fy, 2 * q);
      });
    }
    // saat kulesi: duvar saatleri, akrep ve yelkovan 10:10'da sabit
    if (T2.clocks) for (let yy = sg.y0 - 110 * D, i = 0, plate = items.find(it => it.type === 'level' && it.n === cur); yy > sg.y1 + 60 * D; yy -= 340 * D, i++) {
      const x = i % 2 ? W * 0.87 : W * 0.13; if (Math.abs(x - xAt(yy)) < lane + 24 * D || plate && Math.abs(yy - plate.y) < 60 * D) continue;
      bg.fillStyle(0x1c1440, 1).fillCircle(x, yy, 24 * D).fillStyle(0xd9a441, 1).fillCircle(x, yy, 22 * D).fillStyle(0xfff3dc, 1).fillCircle(x, yy, 17 * D).fillStyle(0x1c1440, 1);
      for (let q = 0; q < 12; q++) bg.fillCircle(x + Math.cos(q * Math.PI / 6) * 14 * D, yy + Math.sin(q * Math.PI / 6) * 14 * D, (q % 3 ? 0.9 : 1.6) * D);
      bg.lineStyle(2.6 * D, 0x1c1440, 1).lineBetween(x, yy, x - 7 * D, yy - 4 * D).lineStyle(2 * D, 0x1c1440, 1).lineBetween(x, yy, x + 10 * D, yy - 6 * D); bg.fillCircle(x, yy, 2 * D);
    }
    const plate = items.find(it => it.type === 'level' && it.n === cur), clear = (x, yy, r) => Math.abs(x - xAt(yy)) > lane + r && !(plate && Math.abs(yy - plate.y) < 60 * D);   // yola ve OYNA plakasına girmez
    // buz: iki yandaki borulardan sarkan üçer buz sarkıtı (kırmızı vananın üstüne gelen atlanır)
    if (T2.icicles) for (let yy = sg.y0 - 70 * D; yy > sg.y1 + 30 * D; yy -= 280 * D) [W * 0.075, W * 0.925].forEach((px, side) => Math.abs((((sg.y0 - (230 + side * 120) * D - yy - 18 * D) % (480 * D)) + 720 * D) % (480 * D) - 240 * D) < 32 * D || [[-8, 8], [0, 14], [8, 10]].forEach(([dx, len]) => {
      const x = px + dx * D, y = yy + 6 * D, a = 3 * D, l = len * 1.6 * D;
      bg.fillStyle(0xdff4ff, 1).fillTriangle(x - a, y, x + a, y, x, y + l).lineStyle(1.2 * D, 0x2a5a8a, 1).strokeTriangle(x - a, y, x + a, y, x, y + l).fillStyle(0xffffff, 1).fillRect(x - a, y - 1 * D, a * 2, 2 * D);
    }));
    // Rıza'nın fabrikası: hafif eğik paslı levhalar, ortasında çark silueti
    if (T2.plaques) for (let yy = sg.y0 - 120 * D, i = 0; yy > sg.y1 + 40 * D; yy -= 360 * D, i++) {
      const x = i % 2 ? W * 0.87 : W * 0.13; if (!clear(x, yy, 22 * D)) continue;
      const an = (i % 2 ? 6 : -6) * Math.PI / 180, at = (px, py) => ({ x: x + px * Math.cos(an) - py * Math.sin(an), y: yy + px * Math.sin(an) + py * Math.cos(an) });
      const box = (a, b) => [at(-a, -b), at(a, -b), at(a, b), at(-a, b)] as any;
      bg.fillStyle(0x1c1440, 1).fillPoints(box(22 * D, 16 * D), true).fillStyle(0x9a5a34, 1).fillPoints(box(20 * D, 14 * D), true);
      [[-16, -10], [16, -10], [16, 10], [-16, 10]].forEach(([a, b]) => { const p = at(a * D, b * D); bg.fillStyle(0xd09060, 1).fillCircle(p.x, p.y, 1.8 * D); });
      bg.fillStyle(0x4a2814, 1).fillCircle(x, yy, 7 * D); for (let q = 0; q < 8; q++) if (q !== 1) bg.fillCircle(x + Math.cos(q * Math.PI / 4) * 7.5 * D, yy + Math.sin(q * Math.PI / 4) * 7.5 * D, 2 * D); bg.fillStyle(0x9a5a34, 1).fillCircle(x, yy, 2.6 * D);
    }
    // gar: sinyal direkleri
    if (T2.signals) for (let yy = sg.y0 - 130 * D, i = 0; yy > sg.y1 + 60 * D; yy -= 340 * D, i++) {
      const x = i % 2 ? W * 0.87 : W * 0.13; if (!clear(x, yy, 12 * D)) continue;
      bg.fillStyle(0x6a6a74, 1).fillRect(x - 3.5 * D, yy, 7 * D, 40 * D).fillStyle(0x2a2a30, 1).fillRect(x - 2 * D, yy, 4 * D, 40 * D).fillRoundedRect(x - 8 * D, yy + 38 * D, 16 * D, 5 * D, 2 * D);
      bg.fillStyle(0x6a6a74, 1).fillRoundedRect(x - 8.5 * D, yy - 16.5 * D, 17 * D, 33 * D, 7 * D).fillStyle(0x101014, 1).fillRoundedRect(x - 7 * D, yy - 15 * D, 14 * D, 30 * D, 6 * D);
      bg.fillStyle(0xd8402e, 1).fillCircle(x, yy - 6.5 * D, 4.4 * D).fillStyle(0x5ad672, 0.5).fillCircle(x, yy + 6.5 * D, 4.4 * D);
    }
    // şeker: iki yanda renkli toplarla dolu cam kavanoz
    if (T2.jars) for (let yy = sg.y0 - 150 * D; yy > sg.y1 + 40 * D; yy -= 320 * D) [W * 0.13, W * 0.87].filter(x => clear(x, yy, 16 * D)).forEach(x => {
      decor.push({ x, y: yy, r: 26 * D });
      bg.fillStyle(0x1c1440, 1).fillRoundedRect(x - 17 * D, yy - 20 * D, 34 * D, 40 * D, 9 * D).fillStyle(mix(0xdff4ff, T2.wall, 0.35), 1).fillRoundedRect(x - 15 * D, yy - 18 * D, 30 * D, 36 * D, 7 * D);
      [[-8, 10, 0xff7aa8], [1, 11, 0x7fe8c8], [9, 9, 0xffe066], [-4, 2, 0xffe066], [6, 1, 0xff7aa8]].forEach(([dx, dy, c]) => bg.fillStyle(c, 1).fillCircle(x + dx * D, yy + dy * D, 5 * D));
      bg.fillStyle(0xffffff, 0.6).fillRoundedRect(x - 12 * D, yy - 12 * D, 3 * D, 18 * D, 1.5 * D);
      bg.fillStyle(0x1c1440, 1).fillRoundedRect(x - 15 * D, yy - 27 * D, 30 * D, 11 * D, 4 * D).fillStyle(0xc04a6a, 1).fillRoundedRect(x - 13 * D, yy - 25 * D, 26 * D, 7 * D, 3 * D);
    });
    // fuar: altın yıldızlı kırmızı flamalar
    if (T2.banners) for (let yy = sg.y0 - 110 * D, i = 0; yy > sg.y1 + 40 * D; yy -= 360 * D, i++) {
      const x = i % 2 ? W * 0.87 : W * 0.13; if (!clear(x, yy, 13 * D)) continue;
      decor.push({ x, y: yy, r: 28 * D });
      const flag = (e) => [{ x: x - 11 * D - e, y: yy - 24 * D - e }, { x: x + 11 * D + e, y: yy - 24 * D - e }, { x: x + 11 * D + e, y: yy + 24 * D + e * 1.6 }, { x, y: yy + 15 * D + e }, { x: x - 11 * D - e, y: yy + 24 * D + e * 1.6 }] as any;
      bg.fillStyle(0xffd84a, 1).fillPoints(flag(2 * D), true).fillStyle(0xc0392b, 1).fillPoints(flag(0), true).fillStyle(0xd9a441, 1).fillRoundedRect(x - 16 * D, yy - 29 * D, 32 * D, 5 * D, 2 * D);
      bg.fillStyle(0xffd84a, 1).fillPoints(Array.from({ length: 10 }, (_, n) => { const a = -Math.PI / 2 + n * Math.PI / 5, q = (n % 2 ? 2.6 : 6) * D; return { x: x + Math.cos(a) * q, y: yy - 4 * D + Math.sin(a) * q }; }) as any, true);
    }
  });
  // sabit küçük dişliler, sadece ekran kenarlarında
  const gear = (x, yy, r, col, dark) => {
    const teeth = 10;
    bg.fillStyle(dark, 1); for (let i = 0; i < teeth; i++) { const an = i * Math.PI * 2 / teeth; bg.fillCircle(x + Math.cos(an) * r, yy + Math.sin(an) * r + 2 * D, r * 0.22); } bg.fillCircle(x, yy + 2 * D, r * 0.92);
    bg.fillStyle(col, 1); for (let i = 0; i < teeth; i++) { const an = i * Math.PI * 2 / teeth; bg.fillCircle(x + Math.cos(an) * r, yy + Math.sin(an) * r, r * 0.22); } bg.fillCircle(x, yy, r * 0.92);
    bg.fillStyle(dark, 1).fillCircle(x, yy, r * 0.45); bg.fillStyle(col, 1).fillCircle(x, yy, r * 0.3);
  };
  items.forEach(it => {
    if (it.type !== 'level' || it.n % 3 !== 1) return;
    const T2 = AREAS[it.a].map, gy = it.y + step * 0.35, left = farSide(gy) > 0, r = 14 * D + (it.n % 4) * 2 * D;
    const gx = left ? W * 0.89 : W * 0.11, x2 = gx + (left ? -1 : 1) * r * 1.4, y2 = gy - r * 1.1;
    if (decor.some(q => Math.hypot(q.x - gx, q.y - gy) < q.r + r || Math.hypot(q.x - x2, q.y - y2) < q.r + r * 0.6)) return;
    if (items.some(q => q.type === 'level' && (q.n + 1) % 5 === 0 && Math.abs(q.y - gy) < r + 22 * D)) return;
    gear(gx, it.y + step * 0.35, r, T2.gear, T2.mortar);
    gear(gx + (left ? -1 : 1) * r * 1.4, it.y + step * 0.35 - r * 1.1, r * 0.6, T2.gear, T2.mortar);
  });
  // ---------- yol: krem, koyu kenar, geçilen kısım yeşil, kalan kısım kesikli (eğriyi izler) ----------
  const pW = 30 * D, eW = 4 * D, yDone = curItem ? curItem.y : cur > last ? yTop : yBot;
  const pts = (y1, y2) => { const o = []; for (let yy = y1; yy >= y2; yy -= 4 * D) o.push({ x: xAt(yy), y: yy }); o.push({ x: xAt(y2), y: y2 }); return o; };
  const all = pts(yBot, yTop), doneP = pts(yBot, yDone), todoP = pts(yDone, yTop);
  const band = (P, w, col, a = 1, dy = 0) => { bg.lineStyle(w, col, a); bg.strokePoints(P.map(q => ({ x: q.x, y: q.y + dy })) as any); P.forEach((q, i) => { if (i % 6 === 0) bg.fillStyle(col, a).fillCircle(q.x, q.y + dy, w / 2); }); };
  band(all, pW + eW * 2, 0x000000, 0.35, 6 * D);
  band(all, pW + eW * 2, 0x2a1a14);
  band(todoP, pW, 0xf3e6c8);
  band(doneP, pW + eW * 2, 0x2e8a52);
  band(doneP, pW, 0x5fd38a);
  // kesikli orta çizgi: 12D çizgi, 10D boşluk, eğri boyunca
  let acc = 0, on = true, seg = [todoP[0]];
  for (let i = 1; i < todoP.length; i++) {
    const p0 = todoP[i - 1], p1 = todoP[i]; acc += Math.hypot(p1.x - p0.x, p1.y - p0.y);
    if (on) seg.push(p1);
    if (acc >= (on ? 12 * D : 10 * D)) { if (on && seg.length > 1) { bg.lineStyle(5 * D, 0xb8a888, 1).strokePoints(seg as any); } on = !on; acc = 0; seg = [p1]; }
  }
  // ---------- Atölye kapısı: yolun başlangıcı ----------
  const txt = (x, yy, str, size, color, extra: any = {}) => { if (hasEmoji(str)) { const it: any = iconText(M, x, yy, str, size, color, extra); return st.add(it); } const t = M.add.text(x, yy, str, Object.assign({ fontFamily: FONT, fontSize: Math.round(size) + 'px', fontStyle: '700', color }, extra)).setOrigin(0.5); return st.add(t); };
  const rivets = (gg, x0, y0, w, h, c = 0xe8edf5) => { gg.fillStyle(c, 1); [[x0 + 7 * D, y0 + 7 * D], [x0 + w - 7 * D, y0 + 7 * D], [x0 + 7 * D, y0 + h - 7 * D], [x0 + w - 7 * D, y0 + h - 7 * D]].forEach(([a1, b1]) => gg.fillCircle(a1, b1, 2.6 * D)); };
  const sg2 = st.recorder();
  items.forEach(it => {
    if (it.type !== 'card') return;
    const A = AREAS[it.a], T2 = A.map, x0 = cx - cardW / 2, y0 = it.y - cardH / 2, g = sg2;
    g.lineStyle(3 * D, 0x2a2430, 1).lineBetween(x0 + cardW * 0.2, y0 - 34 * D, x0 + cardW * 0.2, y0).lineBetween(x0 + cardW * 0.8, y0 - 34 * D, x0 + cardW * 0.8, y0);
    g.fillStyle(0x000000, 0.45).fillRoundedRect(x0, y0 + 8 * D, cardW, cardH, 20 * D);
    g.fillStyle(0x2a2430, 1).fillRoundedRect(x0 - 6 * D, y0 - 6 * D, cardW + 12 * D, cardH + 12 * D, 24 * D);
    g.fillStyle(T2.pipe, 1).fillRoundedRect(x0, y0, cardW, cardH, 20 * D);
    g.fillStyle(0xffffff, 0.18).fillRoundedRect(x0 + 6 * D, y0 + 4 * D, cardW - 12 * D, 8 * D, 4 * D);
    const ix = x0 + 14 * D, iy = y0 + 40 * D, iw = cardW - 28 * D, ih = cardH - 80 * D;
    g.fillGradientStyle(A.sky, A.sky, 0x1a1030, 0x1a1030, 1).fillRect(ix, iy, iw, ih);
    g.fillStyle(0xfff2c4, 0.9).fillCircle(ix + iw * 0.82, iy + ih * 0.3, ih * 0.13);
    for (let i = 0; i < 9; i++) { const bw2 = iw / 9, bh2 = ih * (0.25 + ((i * 7) % 5) * 0.07); g.fillStyle(0x221a3a, 1).fillRect(ix + i * bw2, iy + ih - bh2, bw2 + 1, bh2); if (i % 2 === 0) g.fillStyle(A.glow, 0.9).fillRect(ix + i * bw2 + bw2 * 0.3, iy + ih - bh2 * 0.7, bw2 * 0.18, bw2 * 0.18); }
    const fx = ix + iw * 0.12, fw = iw * 0.5, fy = iy + ih * 0.58;
    g.fillStyle(0x15102a, 1).fillRect(fx, fy, fw, iy + ih - fy);
    for (let i = 0; i < 4; i++) g.fillTriangle(fx + i * fw / 4, fy, fx + (i + 1) * fw / 4, fy, fx + (i + 1) * fw / 4, fy - ih * 0.14);
    g.fillRect(fx + fw * 0.1, iy + ih * 0.22, fw * 0.08, fy - iy - ih * 0.22).fillRect(fx + fw * 0.32, iy + ih * 0.3, fw * 0.07, fy - iy - ih * 0.3);
    for (let i = 0; i < 4; i++) g.fillStyle(A.glow, 1).fillRect(fx + fw * (0.12 + i * 0.22), fy + (iy + ih - fy) * 0.35, fw * 0.1, (iy + ih - fy) * 0.25);
    // iki sabit soluk bulut (baca dumanı)
    g.fillStyle(0xd8d0e8, 0.25).fillCircle(fx + fw * 0.15, iy + ih * 0.12, 9 * D).fillCircle(fx + fw * 0.24, iy + ih * 0.04, 12 * D);
    g.lineStyle(4 * D, 0x2a2430, 1).strokeRect(ix, iy, iw, ih);
    for (let i = 0; i < 9; i++) { const bx = x0 + 18 * D + i * (cardW - 36 * D) / 8; g.fillStyle(T2.glow, 0.35).fillCircle(bx, y0 + 22 * D, 8 * D); g.fillStyle(0xfff6d8, 1).fillCircle(bx, y0 + 22 * D, 4.5 * D); }
    rivets(g, x0, y0 + cardH - 40 * D, cardW, 40 * D);
    txt(cx, y0 + cardH - 21 * D, A.name, 16 * D, '#ffffff', { stroke: '#2a2430', strokeThickness: 5 * D });
    const tagW = 96 * D;
    g.fillStyle(0x2a2430, 1).fillRoundedRect(cx - tagW / 2, y0 + cardH + 2 * D, tagW, 22 * D, 11 * D);
    txt(cx, y0 + cardH + 13 * D, 'Bölüm 1', FS.s, '#ffe3a8');
    if (chapterDone(0)) {
      g.fillStyle(0x2e8a52, 1).fillCircle(x0 + cardW - 8 * D, y0 + 8 * D, 18 * D); g.fillStyle(0x5fd38a, 1).fillCircle(x0 + cardW - 8 * D, y0 + 6 * D, 18 * D);
      txt(x0 + cardW - 8 * D, y0 + 6 * D, '✓', 20 * D, '#ffffff');
    }
  });
  // ---------- bölüm kapıları: yolu kesen pirinç kemer; sisin içindeki sonraki kapı soluk ----------
  items.forEach(it => { if (it.type === 'gate') { const gk = gate(M, it.c, it.soon); gk.setPosition(cx, it.y); if (it.ghost) gk.setAlpha(0.6); st.add(gk, GATE_H); } });
  // ---------- düğüm çevresi sabit süsleri (yıldızlar, rozetler, sandıklar, şu anki plaka) ----------
  const ov = st.recorder();
  const nodeR = (n) => (n === cur ? 1.25 : 1) * (BOSS[n] ? 32 : 28) * D;
  const nodes = [];
  items.forEach(it => {
    if (it.type !== 'level') return;
    const n = it.n, L = LEVELS[n], left = n % 2 === 0, done = n < cur || (META.stars[n] || 0) > 0 && n !== cur, isCur = n === cur;
    const r = nodeR(n), got3 = META.stars[n] || 0, nx = it.x;
    // geniş boş taraf: düğüm sağdaysa sol (ortadaysa sırayla)
    const sd = Math.abs(nx - cx) < 2 ? (left ? -1 : 1) : nx > cx ? -1 : 1;
    const clampX = (x, w) => Phaser.Math.Clamp(x, Math.max(16 * D, W * 0.15) + w / 2, Math.min(W - 16 * D, W * 0.85) - w / 2);
    if (done) {
      // altında yay şeklinde 3 yıldız
      const sy = it.y + r + 17 * D + (Math.abs(nx - cx) > 2 ? 4 * D : 0);
      const sbw = r * 1.4 + 26 * D;
      ov.fillStyle(0x1a1030, 0.55).fillRoundedRect(nx - sbw / 2, sy - 13 * D, sbw, 22 * D, 11 * D);
      [-1, 0, 1].forEach((d, i) => txt(nx + d * r * 0.7, sy - (d === 0 ? 3 * D : 0), '★', 16 * D, i < got3 ? '#ffd84a' : '#5a5a68', { stroke: i < got3 ? '#8a5a10' : '#2a2a34', strokeThickness: 3 * D }));
    }
    if (isCur) {
      ov.fillStyle(0xffd84a, 0.12).fillCircle(nx, it.y, r * 1.9); ov.fillStyle(0xffd84a, 0.25).fillCircle(nx, it.y, r * 1.5);
      // pin
      const py = it.y - r - (BOSS[n] || L.hard ? 45 : 26) * D;
      ov.fillStyle(0x8a2a22, 1).fillCircle(nx, py + 2 * D, 14 * D); ov.fillStyle(0xe0564a, 1).fillCircle(nx, py, 14 * D).fillTriangle(nx - 10 * D, py + 8 * D, nx + 10 * D, py + 8 * D, nx, py + 24 * D);
      ov.fillStyle(0xffffff, 1).fillCircle(nx, py, 6 * D);
      // haritadaki tek plaka
      const pw = Math.min(W * 0.32, 132 * D), ph = 58 * D, px = Phaser.Math.Clamp(nx + sd * (r + 16 * D + pw / 2) - pw / 2, 12 * D, W - 12 * D - pw);   // düğümün üstüne binmez, kenardan 12D içeride
      ov.fillStyle(0x000000, 0.35).fillRoundedRect(px, it.y - ph / 2 + 5 * D, pw, ph, 12 * D);
      ov.fillStyle(0x9a7424, 1).fillRoundedRect(px, it.y - ph / 2 + 3 * D, pw, ph, 12 * D);
      ov.fillStyle(0xffd84a, 1).fillRoundedRect(px, it.y - ph / 2, pw, ph, 12 * D);
      ov.fillStyle(0xffffff, 0.35).fillRoundedRect(px + 10 * D, it.y - ph / 2 + 4 * D, pw - 20 * D, 5 * D, 2.5 * D);
      rivets(ov, px, it.y - ph / 2, pw, ph, 0x9a7424);
      txt(px + pw / 2, it.y - ph * 0.13, 'OYNA ▶', ph * 0.32, '#3a2205');
      txt(px + pw / 2, it.y + ph * 0.25, BOSS[n] ? '👑 ' + BOSS[n].name : `⏱ ${L.time} sn`, ph * (BOSS[n] ? 0.18 : 0.22), '#3a2205');
      it.plate = { x: px + pw / 2, w: pw, h: ph };
    } else if (BOSS[n]) {
      // sığmazsa iki satıra kırılır (düğümün üstüne binmesin, W*0.15-0.85 içinde kalsın)
      const room = sd > 0 ? Math.min(W - 16 * D, W * 0.85) - (nx + r + 12 * D) : (nx - r - 12 * D) - Math.max(16 * D, W * 0.15);
      const t = txt(0, 0, BOSS[n].name, FS.s, '#ffd0c8', { align: 'center', wordWrap: { width: room - 20 * D } });
      const bw = t.width + 20 * D, bh = t.height + 8 * D, bx = clampX(nx + sd * (r + 12 * D + bw / 2), bw);
      ov.fillStyle(0x1a1010, 0.9).fillRoundedRect(bx - bw / 2, it.y - bh / 2, bw, bh, 11 * D); ov.lineStyle(2 * D, 0xc0392b, 1).strokeRoundedRect(bx - bw / 2, it.y - bh / 2, bw, bh, 11 * D);
      t.setPosition(bx, it.y);
    } else if (!done) {
      const ic = [L.order && '📋', L.race && '🏁', L.steam && '💨', L.gold && '✨'].filter(Boolean).join(' ');
      if (ic) {
        const t = txt(0, 0, ic, FS.s, '#ffffff');
        const bw = t.width + 14 * D, bx = clampX(nx + sd * (r + 12 * D + bw / 2), bw);
        ov.fillStyle(0x15121e, 0.9).fillRoundedRect(bx - bw / 2, it.y - 10 * D, bw, 20 * D, 10 * D);
        t.setPosition(bx, it.y);
      }
    }
    // her 5 levelde harita sandığı (karşı tarafta, %70 boy): yanında içerik ikonu, alındıysa yeşil ✓
    if ((n + 1) % 5 === 0) {
      const got = (META.stars[n] || 0) > 0, cs = 36 * D, busy = isCur || !!BOSS[n] || (!done && [L.order, L.race, L.steam, L.gold].some(Boolean));
      const rx = clampX(nx + (busy ? -sd : sd) * (r + 18 * D + cs / 2), cs + 26 * D);
      const ch = drawBigChest(M, rx, it.y + 2 * D, cs, got ? 'chest_open' : 'chest_closed'); ch.setAlpha(got ? 0.55 : 1); st.add(ch);
      const rw = mapChest(n);
      const ico = got ? '✓' : rw.piece ? '🧩' : rw.scrap ? `🔩${rw.scrap}` : '❄⏱';
      txt(rx, it.y + cs * 0.5 + 8 * D, ico, FS.s, got ? '#7fe3a5' : '#ffe3a8', { stroke: '#1a1010', strokeThickness: 3 * D });
    }
    nodes.push(it);
  });
  // ---------- sis: pencerenin uçları ----------
  const fg = st.recorder();
  const fogCol = (a) => mix(AREAS[a].map.mortar, 0x000000, 0.35);
  fog(fg, W, yFog, yTop, fogCol(segs[segs.length - 1].a), true);
  if (lo > 0) fog(fg, W, yBot, -110 * D, fogCol(segs[0].a), false);
  // ---------- parçalar: basmak mapScrolled ve bakeAhead'in işi ----------
  const CH = 1024, chunks = [];
  for (let c1 = yBot; c1 > yTop; c1 -= CH) {
    chunks.push({ rt: null, y0: Math.max(yTop, c1 - CH), y1: c1 });
  }
  const bake = (c) => { c.rt = st.bake(c.y0, c.y1, W); k.addAt(c.rt, 0); };   // düğümlerin altında
  // ---------- canlı düğümler: dokunulunca tek seferlik 80 ms basılma ----------
  const makeNode = (it) => {
    const n = it.n, live = [], done = n < cur || (META.stars[n] || 0) > 0 && n !== cur, isCur = n === cur, boss = !!BOSS[n], r = nodeR(n);
    const hard = !boss && !!LEVELS[n].hard, node = M.add.container(it.x, it.y), g = M.add.graphics();
    const col = isCur ? 0xffd84a : done ? 0x5fd38a : boss ? 0xc0392b : hard ? 0x8a2a3a : 0x4a4f60, dk = isCur ? 0x9a7424 : done ? 0x2e8a52 : boss ? 0x6a1a14 : hard ? 0x4a121e : 0x2a2d3a;
    g.fillStyle(0x000000, 0.4).fillCircle(0, 4 * D, r + 4 * D); node.add(g);
    const im: any = assetImage(M, !done && !isCur && !boss && !hard ? 'node_locked' : 'node', (r + 5 * D) * 2);
    if (im) {   // çerçeve görselden, içi durum renginde
      const f = M.add.graphics(); node.add([im, f]);
      if (done || isCur || boss || hard) { const q = (r + 5 * D) * 0.69; f.fillStyle(dk, 1).fillCircle(0, 0, q).fillStyle(col, 1).fillCircle(0, 1.5 * D, q - 1.5 * D).fillStyle(0xffffff, 0.22).fillEllipse(-q * 0.25, -q * 0.45, q * 1.1, q * 0.5); }
    } else {
      g.fillStyle(dk, 1); for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4 + Math.PI / 8; g.fillCircle(Math.cos(an) * (r + 3 * D), Math.sin(an) * (r + 3 * D), 5 * D); }
      g.fillStyle(0xffffff, 1).fillCircle(0, 0, r + 4 * D).fillStyle(col, 1).fillCircle(0, 0, r).fillStyle(0xffffff, 0.22).fillEllipse(-r * 0.25, -r * 0.45, r * 1.1, r * 0.5);
    }
    const big = boss || hard;
    node.add(M.add.text(0, 1 * D, `${n + 1}`, { fontFamily: FONT, fontSize: Math.round(r * (n > 98 ? 0.62 : 0.8)) + 'px', fontStyle: '700', color: isCur ? '#5a2a0a' : '#ffffff', stroke: done ? '#2e8a52' : big && !isCur ? '#4a121e' : undefined, strokeThickness: done || (big && !isCur) ? 3 * D : 0 }).setOrigin(0.5).setAlpha(!done && !isCur && !big ? 0.7 : 1));
    if (big) node.add(hexBadge(M, 13 * D, boss).setPosition(0, -r - 8 * D));   // 26D rozet: patron taç, zor kafatası
    else if (!done && !isCur && !TEST) node.add(M.add.text(r * 0.78, -r * 0.78, '🔒', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px' }).setOrigin(0.5));
    k.add(node); live.push(node);
    if (isCur || done || TEST) {
      const hs = Math.max(64 * D, r * 2 + 16 * D);
      node.setSize(hs, hs).setInteractive();
      node.on('pointerdown', () => { M.tweens.add({ targets: node, scale: { from: 0.94, to: 1 }, duration: 80 }); });
      node.on('pointerup', () => { if (!M.drag || !M.drag.moved) M.play(n); });
      if (isCur && it.plate) {
        const hit = M.add.zone(it.plate.x, it.y, it.plate.w, it.plate.h + 10 * D).setInteractive();
        hit.on('pointerup', () => { if (!M.drag || !M.drag.moved) M.play(n); });
        k.add(hit); live.push(hit);
      }
    }
    return live;
  };
  // sisin içindeki kapı ve alttaki hap bölüm seçiciyi açar
  const tap = (o) => o.on('pointerup', () => { if (!M.drag || !M.drag.moved) { sfx.tap(); openChapters(M); } });
  const gz = M.add.zone(cx, ghost.y, 210 * D, GATE_H).setInteractive(); k.add(gz); tap(gz);
  if (!ghost.soon) k.add(M.add.text(cx + 84 * D, ghost.y - GATE_H / 2 + 14 * D, '🔒', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px' }).setOrigin(0.5));
  if (lo > 0) {
    const t = M.add.text(cx, -22 * D, '◀ Önceki bölümler', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#ffe3a8' }).setOrigin(0.5), w = t.width + 36 * D, pg = M.add.graphics();
    pg.fillStyle(0x000000, 0.3).fillRoundedRect(cx - w / 2, -41 * D, w, 44 * D, 22 * D).fillStyle(0x2a2430, 1).fillRoundedRect(cx - w / 2, -44 * D, w, 44 * D, 22 * D).lineStyle(2 * D, FRAME.brass, 1).strokeRoundedRect(cx - w / 2, -44 * D, w, 44 * D, 22 * D);
    const z = M.add.zone(cx, -22 * D, w, 48 * D).setInteractive(); k.add([pg, t, z]); tap(z);
  }
  return { k, chunks, nodes, contentH, lo, hi, bake, makeNode };
}
