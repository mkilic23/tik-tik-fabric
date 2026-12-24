// ---------- 🏷 Bilgi kartı: makineye basılı tutunca, kareye ya da raya dokununca, Halka/Plaka seçince ----------
// Krem emaye levha + pirinç başlık: solda resim, sağda tek kısa cümle, altta komşu bonusu. Göz yormasın diye koyu ya da mavi zemin yok.
import { assetImage } from '../assets';
import { INFO, MACHINES, TILES } from '../data/machines';
import { drawMachine } from '../draw';
import { yazi } from '../dil';
import { state } from '../state';
import { D, FRAME, PAL, UI } from '../theme';
import { icon, pill, txt } from '../ui';
import { mix, stud } from './gridart';
import { brassPlate } from './mgpanel';
import { BADGE_LV } from './preview';

const INK = '#3a2205', SURE = 4000;   // parmak kalktıktan sonra okunacak süre (ms); sonraki dokunuş hemen kapatır

// tarif simgeleri: '>' ok, 'el' dokunan el, 'm_<tür>' makine resmi, '!flame' üstü çizili alev, gerisi ikon adı. Genişliği k.ww
function tarif(scene, list, s) {
  const k: any = scene.add.container(0, 0); let x = 0;
  list.forEach(n => {
    if (n === '>') {
      const w = s * 0.62, g = scene.add.graphics();
      g.fillStyle(UI.ink, 1).fillRoundedRect(x, -s * 0.09, w * 0.6, s * 0.18, s * 0.05).fillTriangle(x + w * 0.5, -s * 0.28, x + w, 0, x + w * 0.5, s * 0.28);
      k.add(g); x += w + 4 * D; return;
    }
    const no = n[0] === '!', el = n === 'el' ? assetImage(scene, 'ic_hand', s) : null;   // el ikonunda parmak aşağı bakar, ters çevrilir
    const ic = el ? el.setFlipY(true) : n.startsWith('m_') ? drawMachine(scene, n.slice(2), s, false) : icon(scene, no ? n.slice(1) : n === 'el' ? '👆' : n, s); ic.x = x + s / 2; k.add(ic);
    if (no) k.add(scene.add.graphics().lineStyle(6 * D, UI.ink, 1).lineBetween(x + s * 0.08, -s * 0.42, x + s * 0.92, s * 0.42).lineStyle(3 * D, PAL.bad, 1).lineBetween(x + s * 0.08, -s * 0.42, x + s * 0.92, s * 0.42));
    x += s + 4 * D;
  });
  k.ww = Math.max(0, x - 4 * D);
  return k;
}

// ↻ rozeti: dokununca döner
function donRozeti(scene, x, y, R) {
  const g = scene.add.graphics().setPosition(x, y), r = R * 0.5, a0 = -0.5, ex = Math.cos(a0) * r, ey = Math.sin(a0) * r;
  g.fillStyle(FRAME.brass, 1).fillCircle(0, 0, R + 2 * D).fillStyle(UI.ink, 1).fillCircle(0, 0, R).lineStyle(3 * D, 0xffffff, 1).beginPath().arc(0, 0, r, a0, 4.4).strokePath();
  return g.fillStyle(0xffffff, 1).fillTriangle(ex - 5 * D, ey + 1 * D, ex + 4.5 * D, ey + 2 * D, ex + 2 * D, ey - 7 * D);
}
// emaye levha: gölge, koyu kontur, pirinç çerçeve, yukarıdan aşağı koyulaşan krem, köşelerde cıvata
function levha(g, w, h) {
  const R = 14 * D, F = 4 * D, r = R - F, N = 10, ih = h - F * 2, b = (ih - r * 2) / N, up = FRAME.cream, lo = 0xf2e4c4;
  g.fillStyle(0x0b0f1c, 0.35).fillRoundedRect(0, 4 * D, w, h, R);
  g.fillStyle(UI.ink, 1).fillRoundedRect(-2 * D, -2 * D, w + 4 * D, h + 4 * D, R + 2 * D);
  g.fillStyle(FRAME.brass, 1).fillRoundedRect(0, 0, w, h, R);
  g.fillStyle(FRAME.brassLo, 1).fillRoundedRect(F - 1 * D, F - 1 * D, w - F * 2 + 2 * D, ih + 2 * D, r + 1 * D);
  g.fillStyle(up, 1).fillRoundedRect(F, F, w - F * 2, h / 2, r);
  g.fillStyle(lo, 1).fillRoundedRect(F, h / 2, w - F * 2, h / 2 - F, r);
  for (let i = 0; i < N; i++) g.fillStyle(mix(up, lo, (i + 1) / N), 1).fillRect(F, F + r + i * b, w - F * 2, b + 1);
  [[11, 11], [-11, 11], [11, -11], [-11, -11]].forEach(([x, y]) => stud(g, x > 0 ? x * D : w + x * D, y > 0 ? y * D : h + y * D, 3 * D, FRAME.brass));
}

// Build sahnesinin bir parçası: yöntemler sahneye eklenir (bkz. scene/Build.ts)
export class BilgiPart {
  [key: string]: any;

  // o.art(s): madalyondaki resim; o.renk: tür rengi; o.tarif: başlığın sağındaki simgeler; o.turn: dokununca döner; o.pair: aynı tür yan yana bonusu (makine türü);
  // o.haplar: [[ikon, yazı]]; o.cell: halkayla gösterilecek kare
  bilgiKarti(title, body, o: any = {}) {
    const K = this.banner, w = this.W - 32 * D, P = 14 * D, TH = 40 * D, A = (this.W < 350 * D ? 62 : 76) * D, renk = o.renk ?? FRAME.brass;
    this.tweens.killTweensOf(K); K.removeAll(true);
    const g = this.add.graphics(); K.add(g);   // levha en altta, boyu belli olunca çizilir
    const pg = this.add.graphics(), tx = 8 * D, tw = w - 16 * D, ty = 8 * D; K.add(pg);
    brassPlate(pg, tx, ty, tw, TH);
    pg.fillStyle(UI.ink, 1).fillRoundedRect(tx + 14 * D, ty + 6 * D, 9 * D, TH - 12 * D, 3 * D).fillStyle(renk, 1).fillRoundedRect(tx + 15.5 * D, ty + 7.5 * D, 6 * D, TH - 15 * D, 2 * D);
    const tr = o.tarif ? tarif(this, o.tarif, 26 * D) : null;
    if (tr) { tr.setPosition(tx + tw - 18 * D - tr.ww, ty + TH / 2); K.add(tr); }
    const t1 = txt(this, tx + 30 * D, ty + TH / 2, title, 24 * D, UI.inkS).setOrigin(0, 0.5), room = tw - 48 * D - (tr ? tr.ww + 10 * D : 0);
    K.add(t1.setScale(Math.min(1, room / t1.width)));
    // madalyon + cümle: 20D ile başlar, 2 satıra sığmazsa 18D'ye iner
    const by = ty + TH + 10 * D, bx = P + A + 12 * D, t2 = txt(this, bx, 0, body, 20 * D, INK, { wordWrap: { width: w - bx - P } }).setOrigin(0, 0.5);
    for (let f = 19; f >= 18 && t2.getWrappedText(body).length > 2; f--) t2.setFontSize(Math.round(f * D));
    const n = t2.getWrappedText(body).length; if (n > 2) console.warn('SIĞMADI', body, n);
    const bh = Math.max(A, t2.height), ax = P + A / 2, ay = by + bh / 2; t2.setY(ay);
    const m = this.add.graphics(); K.add([m, t2]);
    m.fillStyle(renk, 0.25).fillCircle(ax, ay, A / 2).lineStyle(2 * D, FRAME.brass, 1).strokeCircle(ax, ay, A / 2);
    if (o.art) K.add(o.art(A * 0.8).setPosition(ax, ay));
    if (o.turn) K.add(donRozeti(this, ax + A * 0.36, ay + A * 0.36, 13 * D));
    // alt satır: iki küçük aynı makine ve bonusu
    let h = by + bh + 12 * D;
    if (o.pair || o.haplar) {
      const row = this.add.container(P, h + 14 * D); let x = 0;
      const hap = (ic, v) => { const p = pill(this, 0, 0, ic, v, { h: 30 * D, size: 18 * D, alpha: 1 }); p.setPosition(x + p.pw / 2, 0); row.add(p); x += p.pw + 8 * D; };
      if (o.pair) { const s = 34 * D; for (let i = 0; i < 2; i++) row.add(drawMachine(this, o.pair, s, false).setPosition(x + s * (i + 0.5), 0)); x += s * 2 + 8 * D; }
      (o.pair ? [['fast', 20], ['flame', 15]].map(([ic, v]) => [ic, yazi('sayi.artiYuzde', { n: v })]) : o.haplar || []).forEach(([ic, v]) => hap(ic, v));
      row.setScale(Math.min(1, (w - P * 2) / (x - 8 * D)));
      K.add(row); h += 38 * D;
    }
    levha(g, w, h);
    // kurulumda ızgaranın hemen üstünde durur, yer yetmezse hedef çubuğuna biner; koşuda hedef ve süre hep görünür
    const run = state.phase === 'run', hud = Math.max(this.bar.y + this.bar.h, this.fac ? this.fac.y + this.fac.h : 0) + 8 * D;
    K.setPosition(16 * D, Math.max(run ? hud : 8 * D, this.gy - 14 * D - h));
    this.infoCell = o.cell ?? -1;
    if (o.cell != null) {
      const c = this.cellCenter(o.cell), q = this.cell + 2 * D, rg = this.add.graphics(); K.add(rg);
      [[7, UI.ink], [4, PAL.warn]].forEach(([lw, col]) => rg.lineStyle(lw * D, col, 1).strokeRoundedRect(c.x - q / 2 - K.x, c.y - q / 2 - K.y, q, q, this.cell * 0.16));
    }
    K.setVisible(true).setAlpha(0); this.tweens.add({ targets: K, alpha: 1, duration: 100 });
    this.infoUntil = this.time.now + SURE;
  }
  bilgiAcik() { return this.banner.visible && this.time.now < (this.infoUntil || 0); }
  bilgiKapat() { this.infoUntil = 0; this.banner.setVisible(false); }
  // parmak basılıyken süre işlemez; koşuda parmak kalkınca kısa sürede kapanır, altındaki makineler açılsın
  bilgiTut() { if (this.pending && this.pendingInfo) this.infoUntil = this.time.now + (state.phase === 'run' ? 700 : SURE); }

  showInfo(type, cell = null) {
    const F: any = INFO[type];
    this.bilgiKarti(MACHINES[type].name, F.body, { art: s => drawMachine(this, type, s, false), renk: MACHINES[type].color, tarif: F.tarif, turn: F.turn && !(cell != null && this.isFixed(cell)), haplar: F.haplar, pair: F.pair && state.round >= BADGE_LV ? type : null, cell });
  }
  tileInfo(t, cell = null) {
    const T0: any = TILES[t];
    this.bilgiKarti(T0.title.replace(/^\S+\s/, ''), T0.body, { renk: T0.color, cell, art: s => {
      const k = this.add.container(0, 0), im = assetImage(this, 'tile_' + (T0.shift ? T0.shift[0] : t), s);
      if (im) k.add(im);
      return k.add(icon(this, T0.icon, s * (im ? 0.5 : 0.8)));
    } });
  }
}
