// ---------- 🏭 Dükkan = fabrika malzeme rafı (cerceveli-arayuz B6) ----------
// Sahne tek parça: tuğla duvar + metal dikmeli ahşap raflar. Her kat bir bölüm (ikaz bantlı levha), ürünler rafın üstünde
// fiziksel nesne, önlerinde iple asılı karton fiyat etiketi. Katlar FLOORS listesinden gelir (ileride "Paketler" en üste eklenebilir).
import Phaser from 'phaser';
import { BOOST, UPG } from '../data/progress';
import { COSMETICS, PIECES, PACK_COST, WRENCH_COST, cosLocked, cosState, dailyOffer, shelfIds } from '../data/rewards';
import { AREAS } from '../data/areas';
import { dayKey } from '../data/daily';
import { drawMachine } from '../draw';
import { META } from '../state';
import { D, FRAME, FS, UI } from '../theme';
import { icon as uiIcon, pill as uiPill, txt as uiTxt } from '../ui';
import { assetImage, hasAsset } from '../assets';
const PLATE_H = 52 * D;
import { drawCosArt, drawPieces } from './cosui';
import { yazi } from '../dil';

const INK = FRAME.dark;
const V = (x, y) => new Phaser.Math.Vector2(x, y);

// ---------- ürün çizimleri: (0,0) = rafa değen alt orta; s = ürün kutusu ----------
export function drawProduct(sc, kind, s, o: any = {}) {
  const k: any = sc.add.container(0, 0), g = sc.add.graphics(), K = Math.max(2 * D, s * 0.025);
  k.add(g);
  // kullanıcı görselleri (B7): taban (0,0)'da, temas gölgesini oyun çizer
  const img = (key, sz, y = 0) => { const im = assetImage(sc, key, sz); if (im) { im.setY(y - im.displayHeight / 2); } return im; };
  const shadow = (w) => { const sg = sc.add.graphics(); sg.fillStyle(0x000000, 0.3).fillEllipse(0, -s * 0.01, w, s * 0.08); k.add(sg); };
  const one = { cool: 'shop_cool', time: 'shop_time', wrench: 'shop_wrench' }[kind];
  if (one) { const im = img(one, s); if (im) { shadow(Math.min(im.displayWidth, s) * 0.85); k.add(im); return k; } }
  if (kind.startsWith('cos:') && COSMETICS[kind.slice(4)].area) {   // bölüm görünümü: o renkte Krank ve Pres doğrudan rafta (Bugün'de kasanın üstünde)
    const id = kind.slice(4), box = o.big ? img('shop_today', s * 0.8) : null, y0 = box ? -box.displayHeight : 0, ms = s * (o.big ? 0.62 : 0.78);
    if (box) { shadow(box.displayWidth * 0.9); k.add(box); }
    [['crank', -0.27, 0.92], ['press', 0.24, 1]].forEach(([t, fx, q]: any) => k.add(drawMachine(sc, t, ms * q, true, id).setPosition(fx * s, y0 - ms * q * 0.48)));
    return k;
  }
  if (kind === 'pack' || kind.startsWith('cos:') || kind === 'upg:money') {
    const box = kind === 'pack' ? img('shop_today', s * 0.82) : kind === 'upg:money' ? null : img(o.big ? 'shop_today' : 'shop_cos', s * (o.big ? 0.8 : 0.86));
    if (box) {
      shadow(box.displayWidth * 0.9);
      const bh = box.displayHeight;
      if (kind === 'pack') [['snow', -0.2, 0.92], ['clock', 0.2, 0.94], ['gem', 0, 1.02]].forEach(([n, fx, fy]: any) => { const i = uiIcon(sc, n, s * 0.32); i.setPosition(fx * s, -bh * fy); k.add(i); });
      else {
        const id = kind.slice(4);
        const own = !o.big && (hasAsset(sc, 'shop_' + id) ? 'shop_' + id : COSMETICS[id] && COSMETICS[id].kind !== 'skin' ? null : '');
        if (own) { box.destroy(); const im = img(own, s); k.add(im); return k; }   // ürünün kendi görseli (shop_confetti / shop_chrome ...)
        if (own === null) { k.add(box); return k; }   // Konfeti: açık kutudan konfeti çıkan shop_cos görseli tek başına
        const as = s * (o.big ? 0.72 : 0.84), art = drawCosArt(sc, id, as);
        if (o.big) { k.add(box); art.setPosition(0, -bh - as * 0.3); k.add(art); return k; }   // Bugün: kasanın üstünde vitrin
        k.add(box); art.setPosition(0, -bh * 0.66 - as * 0.32); k.add(art); return k;   // görünüm kutusundan çıkıyor
      }
      k.add(box); return k;
    }
  }
  const rr = (x, y, w, h, c, r = s * 0.04) => { g.fillStyle(c, 1).fillRoundedRect(x, y, w, h, r); g.lineStyle(K, INK, 1).strokeRoundedRect(x, y, w, h, r); };
  g.fillStyle(0x000000, 0.25).fillEllipse(0, -s * 0.01, s * 0.8, s * 0.08);
  if (kind === 'cool') {   // ❄ mavi şişe
    rr(-s * 0.08, -s * 0.9, s * 0.16, s * 0.12, 0x9a6a3a, s * 0.03);
    rr(-s * 0.11, -s * 0.8, s * 0.22, s * 0.16, 0x7fc8f0, s * 0.03);
    rr(-s * 0.27, -s * 0.66, s * 0.54, s * 0.66, 0x4fb0e8, s * 0.16);
    g.fillStyle(0x2a6f9a, 1).fillRoundedRect(-s * 0.25, -s * 0.2, s * 0.5, s * 0.18, { tl: 0, tr: 0, bl: s * 0.14, br: s * 0.14 });
    g.fillStyle(0xffffff, 0.55).fillRoundedRect(-s * 0.19, -s * 0.6, s * 0.07, s * 0.36, s * 0.035);
    rr(-s * 0.17, -s * 0.48, s * 0.34, s * 0.26, 0xfff3dc, s * 0.04);
    const ic = uiIcon(sc, 'snow', s * 0.22); ic.setPosition(0, -s * 0.35); k.add(ic);
  } else if (kind === 'time') {   // ⏱ kum saati
    const cap = (y) => rr(-s * 0.3, y, s * 0.6, s * 0.09, 0x8a5a2a, s * 0.03);
    g.fillStyle(0x6e4420, 1).fillRect(-s * 0.26, -s * 0.84, s * 0.05, s * 0.78).fillRect(s * 0.21, -s * 0.84, s * 0.05, s * 0.78);
    const glass = [V(-s * 0.2, -s * 0.82), V(s * 0.2, -s * 0.82), V(s * 0.03, -s * 0.46), V(s * 0.2, -s * 0.1), V(-s * 0.2, -s * 0.1), V(-s * 0.03, -s * 0.46)];
    g.fillStyle(0xd8f2fb, 0.95).fillPoints(glass, true);
    g.fillStyle(0xffcf4a, 1).fillTriangle(-s * 0.12, -s * 0.7, s * 0.12, -s * 0.7, 0, -s * 0.5).fillTriangle(-s * 0.18, -s * 0.12, s * 0.18, -s * 0.12, 0, -s * 0.3);
    g.lineStyle(K, INK, 1).strokePoints(glass, true);
    g.fillStyle(0xffffff, 0.6).fillRect(-s * 0.14, -s * 0.78, s * 0.03, s * 0.18);
    cap(-s * 0.92); cap(-s * 0.1);
  } else if (kind === 'wrench') {   // 🔧 kırmızı alet kutusu
    g.lineStyle(s * 0.06, INK, 1).beginPath().arc(0, -s * 0.48, s * 0.18, Math.PI, 0).strokePath();
    g.lineStyle(s * 0.035, 0x7e8798, 1).beginPath().arc(0, -s * 0.48, s * 0.18, Math.PI, 0).strokePath();
    rr(-s * 0.42, -s * 0.5, s * 0.84, s * 0.5, 0xd8402e, s * 0.06);
    g.fillStyle(0x9a2620, 1).fillRect(-s * 0.4, -s * 0.14, s * 0.8, s * 0.12);
    g.fillStyle(0xffffff, 0.3).fillRoundedRect(-s * 0.34, -s * 0.46, s * 0.68, s * 0.06, s * 0.03);
    rr(-s * 0.06, -s * 0.36, s * 0.12, s * 0.1, 0xffcf4a, s * 0.02);
    const ic = uiIcon(sc, 'wrench', s * 0.2); ic.setPosition(-s * 0.24, -s * 0.24); k.add(ic);
  } else if (kind === 'pack') {   // 3'lü kasa: ❄ ⏱ 💎 kasadan taşar
    [['snow', -0.2, -0.58], ['clock', 0.2, -0.6], ['gem', 0, -0.68]].forEach(([n, fx, fy]: any) => { const i = uiIcon(sc, n, s * 0.3); i.setPosition(fx * s, fy * s); k.add(i); });
    const g2 = sc.add.graphics(); k.add(g2);
    g2.fillStyle(0xb07a46, 1).fillRoundedRect(-s * 0.4, -s * 0.46, s * 0.8, s * 0.46, s * 0.04);
    g2.fillStyle(0x8a5a30, 1).fillRect(-s * 0.4, -s * 0.32, s * 0.8, s * 0.03).fillRect(-s * 0.4, -s * 0.17, s * 0.8, s * 0.03);
    g2.fillStyle(0x7a5230, 1).fillRect(-s * 0.4, -s * 0.46, s * 0.08, s * 0.46).fillRect(s * 0.32, -s * 0.46, s * 0.08, s * 0.46);
    g2.lineStyle(K, INK, 1).strokeRoundedRect(-s * 0.4, -s * 0.46, s * 0.8, s * 0.46, s * 0.04);
  } else if (kind.startsWith('cos:')) {   // görünüm: üstünde örnek makine olan karton kutu
    const id = kind.slice(4), big = !!o.big;
    const bw = s * 0.9, bh = s * (big ? 0.34 : 0.3), as = s * (big ? 0.78 : 0.96);
    const art = drawCosArt(sc, id, as); art.setPosition(0, -bh - as * (big ? 0.36 : 0.38)); k.add(art);
    const g2 = sc.add.graphics(); k.add(g2);
    g2.fillStyle(0xc89a5a, 1).fillRoundedRect(-bw / 2, -bh, bw, bh, s * 0.03);
    g2.fillStyle(0x9a6a3a, 1).fillRect(-bw / 2, -bh * 0.3, bw, bh * 0.3);
    g2.fillStyle(0xe8d0a0, 1).fillRect(-s * 0.06, -bh, s * 0.12, bh);
    g2.lineStyle(K, INK, 1).strokeRoundedRect(-bw / 2, -bh, bw, bh, s * 0.03);
  } else if (kind.startsWith('upg:')) {   // atölye yükseltmesi: ahşap kaide üstünde büyük ikon, kaidede seviye noktaları
    const key = kind.slice(4), UPI = { money: 'piggy', place: 'plus', shield: 'shield', offer: 'valve' };
    const bank = upgImage(sc, key, s * 0.72);
    if (bank) { bank.setY(-s * 0.22); k.add(bank); }
    else { const ic = uiIcon(sc, UPI[key] || 'plus', s * 0.56); ic.setPosition(0, -s * 0.24 - s * 0.3); k.add(ic); }
    const g2 = sc.add.graphics(); k.add(g2);
    g2.fillStyle(0xb07a46, 1).fillRoundedRect(-s * 0.34, -s * 0.24, s * 0.68, s * 0.24, s * 0.04);
    g2.fillStyle(0x8a5a30, 1).fillRect(-s * 0.34, -s * 0.07, s * 0.68, s * 0.07);
    g2.lineStyle(K, INK, 1).strokeRoundedRect(-s * 0.34, -s * 0.24, s * 0.68, s * 0.24, s * 0.04);
    const u = UPG[key], lv = (META.lv && META.lv[key]) || 0, max = u ? u.cost.length : 0, dr = Math.min(5 * D, s * 0.045);
    for (let j = 0; j < max; j++) { const dx = (j - (max - 1) / 2) * dr * 3; g2.fillStyle(INK, 1).fillCircle(dx, -s * 0.14, dr + 1.5 * D).fillStyle(j < lv ? 0xffcf4a : 0x5a4a3a, 1).fillCircle(dx, -s * 0.14, dr); }
  }
  return k;
}

// yükseltme görseli (taban 0,0'da): kendi görseli varsa o, yoksa geçici eşleme (04 §3). Hiç görsel yoksa null
const UPG_IMG = { money: ['shop_bank'], place: ['shop_bench', 'm_fan'], shield: ['shop_shield', 'm_fuse'], offer: ['shop_valve', 'shop_cool'] };
export function upgImage(sc, key, s) {
  const name = (UPG_IMG[key] || []).find(n => hasAsset(sc, n)); if (!name) return null;
  const k: any = sc.add.container(0, 0), im = assetImage(sc, name, s); im.setY(-im.displayHeight / 2); k.add(im);
  if (key === 'offer' && name === 'shop_cool') {   // Ucuz Vana: sağ üstte küçük koyu "%" rozeti
    const r = s * 0.15, bx = im.displayWidth / 2 + r * 0.2, by = -im.displayHeight + r * 1.2, g = sc.add.graphics();
    g.fillStyle(0xffcf4a, 1).fillCircle(bx, by, r + 2.5 * D).fillStyle(INK, 1).fillCircle(bx, by, r);
    k.add([g, uiTxt(sc, bx, by + 1 * D, '%', r * 1.3).setOrigin(0.5)]);
  }
  k.h = im.displayHeight;
  return k;
}

// kilitli ürün: koyu branda + asma kilit + "Lv N"
function tarp(sc, s, lv) {
  const k = sc.add.container(0, 0), g = sc.add.graphics(); k.add(g);
  const im = assetImage(sc, 'shop_tarp', s * 0.98);
  if (im) {
    im.setY(-im.displayHeight / 2 + s * 0.03); k.add([im, uiTxt(sc, -s * 0.1, -im.displayHeight * 0.68, yazi('genel.lv', { n: lv }), FS.s).setOrigin(0.5)]);
    return k;
  }
  const pts = [V(-s * 0.44, 0), V(-s * 0.42, -s * 0.5), V(-s * 0.22, -s * 0.8), V(s * 0.08, -s * 0.86), V(s * 0.34, -s * 0.66), V(s * 0.44, -s * 0.36), V(s * 0.46, 0)];
  g.fillStyle(0x000000, 0.25).fillEllipse(0, 0, s * 0.95, s * 0.08);
  g.fillStyle(0x34384a, 1).fillPoints(pts, true);
  g.fillStyle(0x464b60, 1).fillTriangle(-s * 0.22, -s * 0.8, s * 0.08, -s * 0.86, -s * 0.1, -s * 0.3).fillTriangle(s * 0.34, -s * 0.66, s * 0.44, -s * 0.36, s * 0.18, -s * 0.2);
  g.lineStyle(2.5 * D, INK, 1).strokePoints(pts, true);
  const ly = -s * 0.42, lw = s * 0.26;
  g.lineStyle(s * 0.05, 0xc9ced8, 1).beginPath().arc(0, ly - lw * 0.32, lw * 0.3, Math.PI, 0).strokePath();
  g.fillStyle(INK, 1).fillRoundedRect(-lw / 2 - 2 * D, ly - lw * 0.32 - 2 * D, lw + 4 * D, lw * 0.8 + 4 * D, 5 * D);
  g.fillStyle(0xffcf4a, 1).fillRoundedRect(-lw / 2, ly - lw * 0.32, lw, lw * 0.8, 4 * D);
  g.fillStyle(INK, 1).fillCircle(0, ly + lw * 0.02, lw * 0.1);
  const t = uiTxt(sc, 0, -s * 0.12, yazi('genel.lv', { n: lv }), FS.s); t.setOrigin(0.5); k.add(t);
  return k;
}

// iple asılı karton etiket (yB = rafın alt kenarı). price null ise ✓ rozeti
export function tag(sc, x, yB, price, o: any = {}) {
  const k = sc.add.container(x, yB), g = sc.add.graphics(); k.add(g);
  if (o.on && o.label) {   // seçili usta: yeşil ✓ + yazı
    k.add(uiPill(sc, 0, 30 * D, 'check', o.label, { h: 36 * D, size: 20 * D, fill: 0x2e8a4a, alpha: 1 }));
    return k;
  }
  if (o.owned) {   // sahip olunan: yeşil ✓ rozeti
    g.lineStyle(2 * D, 0x5a4030, 1).lineBetween(0, 0, 0, 12 * D);
    g.fillStyle(INK, 1).fillCircle(0, 30 * D, 19 * D).fillStyle(o.on ? 0x4cc96b : 0x2e8a4a, 1).fillCircle(0, 30 * D, 16.5 * D);
    if (o.on) g.lineStyle(2 * D, 0xffd84a, 1).strokeCircle(0, 30 * D, 19 * D);
    const c = uiIcon(sc, 'check', 22 * D); c.setPosition(0, 30 * D); k.add(c);
    return k;
  }
  const row = sc.add.container(0, 0);
  let w = 0;
  if (o.label) { const t = uiTxt(sc, 0, 0, o.label, 22 * D, '#3a2205').setOrigin(0, 0.5); row.add(t); w = t.width; }
  else {
    const ic = uiIcon(sc, o.icon || 'scrap', 22 * D); ic.setPosition(11 * D, 0); row.add(ic);
    const t = uiTxt(sc, 26 * D, 1 * D, String(price), 22 * D, o.can === false ? '#c0392b' : '#3a2205').setOrigin(0, 0.5); row.add(t);
    w = 26 * D + t.width;
    if (o.old != null) {   // üstü çizili eski fiyat
      const t2 = uiTxt(sc, w + 10 * D, 1 * D, String(o.old), FS.s, '#8a6a4a').setOrigin(0, 0.5); row.add(t2);
      const sl = sc.add.graphics(); sl.lineStyle(2.5 * D, 0xc0392b, 1).lineBetween(w + 8 * D, 7 * D, w + 12 * D + t2.width, -5 * D); row.add(sl);
      w += 10 * D + t2.width + 2 * D;
    }
  }
  const tw = w + 22 * D, th = 36 * D, ty = 12 * D;
  g.lineStyle(2 * D, 0x5a4030, 1).lineBetween(-tw * 0.28, 0, -tw * 0.18, ty + 6 * D).lineBetween(tw * 0.28, 0, tw * 0.18, ty + 6 * D);
  g.fillStyle(0x000000, 0.25).fillRoundedRect(-tw / 2 + 2 * D, ty + 3 * D, tw, th, 6 * D);
  g.fillStyle(INK, 1).fillRoundedRect(-tw / 2 - 2 * D, ty - 2 * D, tw + 4 * D, th + 4 * D, 8 * D);
  g.fillStyle(0xf3e2c0, 1).fillRoundedRect(-tw / 2, ty, tw, th, 6 * D);
  g.fillStyle(0xd9c49a, 1).fillCircle(-tw * 0.18, ty + 6 * D, 2.5 * D).fillCircle(tw * 0.18, ty + 6 * D, 2.5 * D);
  row.setPosition(-w / 2, ty + th / 2 + 1 * D); k.add(row);
  return k;
}

// bölüm rozeti: temanın ikonu, bölümün rengindeki yuvarlakta
function areaBadge(sc, x, y, a) {
  const k = sc.add.container(x, y), g = sc.add.graphics(), r = 14 * D;
  g.fillStyle(INK, 1).fillCircle(0, 0, r + 2.5 * D).fillStyle(FRAME.brass, 1).fillCircle(0, 0, r).fillStyle(AREAS[a].map.wall, 1).fillCircle(0, 0, r - 2.5 * D);
  k.add([g, uiIcon(sc, AREAS[a].icon, r * 1.35)]);
  return k;
}
// ikaz bantlı vidalı metal levha
function plate(sc, x, y, title) {
  const k = sc.add.container(x, y), g = sc.add.graphics(); k.add(g);
  const t = uiTxt(sc, 0, 1 * D, title, 22 * D, '#2a1d17').setOrigin(0.5);
  if (hasAsset(sc, 'shop_sign')) {   // kullanıcının levhası: yazı krem ortada (krem alan genişliğin ~%52'si)
    const ph = PLATE_H, pw = Math.max(ph * 3.3, t.width / 0.5);
    const im = sc.add.image(0, 0, 'asset_shop_sign').setDisplaySize(pw, ph);
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-pw / 2 + 3 * D, -ph / 2 + 5 * D, pw, ph, 10 * D);
    k.add([im, t]); return k;
  }
  const w = Math.max(150 * D, t.width + 64 * D), h = 40 * D, b = 7 * D;
  g.fillStyle(0x000000, 0.3).fillRoundedRect(-w / 2, -h / 2 + 4 * D, w, h, 6 * D);
  g.fillStyle(INK, 1).fillRoundedRect(-w / 2 - 2.5 * D, -h / 2 - 2.5 * D, w + 5 * D, h + 5 * D, 8 * D);
  g.fillStyle(0x1c1c22, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 6 * D);
  // sarı-siyah çapraz bant (kenar şeridi)
  g.fillStyle(0xffcf4a, 1);
  for (let xx = -w / 2 - h; xx < w / 2; xx += 14 * D) g.fillPoints([V(Math.max(-w / 2, xx), -h / 2), V(Math.min(w / 2, xx + 7 * D), -h / 2), V(Math.min(w / 2, xx + 7 * D + h), h / 2), V(Math.max(-w / 2, xx + h), h / 2)].map(p => V(Phaser.Math.Clamp(p.x, -w / 2, w / 2), p.y)), true);
  g.fillStyle(0xd8dde6, 1).fillRoundedRect(-w / 2 + b, -h / 2 + b, w - b * 2, h - b * 2, 4 * D);
  g.fillStyle(0xffffff, 0.5).fillRect(-w / 2 + b + 4 * D, -h / 2 + b + 2 * D, w - b * 2 - 8 * D, 2 * D);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => { const vx = sx * (w / 2 - b - 6 * D), vy = sy * (h / 2 - b - 1 * D); g.fillStyle(0x7e8798, 1).fillCircle(vx, vy, 3 * D).lineStyle(1.2 * D, INK, 1).lineBetween(vx - 2 * D, vy, vx + 2 * D, vy); });
  t.setScale(Math.min(1, (w - b * 2 - 28 * D) / t.width));
  k.add(t);
  return k;
}

// ---------- ortak sahne: duvar, tabla, dikmeler (Dükkan ve Ustalar) ----------
export function wallBg(M) {
  const W = M.W, H = M.H;
  // zemin: loş tuğla duvar + lacivert vinyet (kenar .55, orta .2) — statik
  const bg = M.add.graphics();
  bg.fillStyle(0x2a1d22, 1).fillRect(0, 0, W, H);
  const wall = assetImage(M, 'bg_shop', 1);   // görsel yoksa tuğlalar kodla çizilir
  if (wall) wall.setPosition(W / 2, H / 2).setScale(Math.max(W / wall.width, H / wall.height));
  const bh = 22 * D, bw = 52 * D;
  if (!wall) for (let r = 0, yy = 0; yy < H; r++, yy += bh) {
    for (let xx = (r % 2 ? -bw / 2 : 0); xx < W; xx += bw) {
      const h = ((r * 7 + Math.round(xx / bw) * 13) % 5);
      bg.fillStyle([0x3b2a2e, 0x382729, 0x3f2d31, 0x35262a, 0x3a292c][h], 1).fillRect(xx + 1.5 * D, yy + 1.5 * D, bw - 3 * D, bh - 3 * D);
    }
  }
  const vig = wall ? M.add.graphics() : bg;
  vig.fillStyle(0x140c2a, 0.2).fillRect(0, 0, W, H);
  for (let i = 0; i < 10; i++) { const e = (10 - i) * 8 * D; vig.fillStyle(0x140c2a, 0.042).fillRect(0, 0, e, H).fillRect(W - e, 0, e, H); }
}
// raf görseli (shop_shelf): ekrandan geniş (dikmeler kenarda yarım görünür). Üst dilim (dikme) dikey döşenir, alt dilim (köşebent + tabla) her katta
const FEET = 0.40, FACE = 0.63, FRONT = 0.82;   // alt dilimde ürün tabanı, tabla ön yüzünün ortası ve altı (oran)
function shelfImg(M) {
  if (!hasAsset(M, 'shop_shelf')) return 0;
  const tx = M.textures.get('asset_shop_shelf'); if (!tx.has('mid')) { tx.add('mid', 0, 0, 0, 1024, 140); tx.add('bot', 0, 0, 140, 1024, 216); }
  return M.W * 1.25 / 1024;
}
// tabla: ürün tabanı boardY'de. tagY = etiketlerin asıldığı alt kenar, faceY = ön yüzün ortası
export function shelfBoard(M, A, boardY) {
  const mk = shelfImg(M), L = 24 * D, iw = M.W - L * 2;
  if (mk) {
    const botH = 216 * mk, bt = boardY - FEET * botH;
    A(M.add.image(M.W / 2, bt, 'asset_shop_shelf', 'bot').setOrigin(0.5, 0).setScale(mk));
    return { tagY: bt + FRONT * botH, faceY: bt + FACE * botH };
  }
  const bd = A(M.add.graphics());
  bd.fillStyle(0x000000, 0.28).fillRect(L - 6 * D, boardY + 18 * D, iw + 12 * D, 7 * D);
  bd.fillStyle(INK, 1).fillRect(L - 8 * D, boardY - 2 * D, iw + 16 * D, 22 * D);
  bd.fillStyle(0xb07a46, 1).fillRect(L - 6 * D, boardY, iw + 12 * D, 6 * D);
  bd.fillStyle(0x7a5230, 1).fillRect(L - 6 * D, boardY + 6 * D, iw + 12 * D, 12 * D);
  bd.fillStyle(0xffffff, 0.18).fillRect(L - 6 * D, boardY, iw + 12 * D, 2 * D);
  return { tagY: boardY + 18 * D, faceY: boardY + 10 * D };
}
// dikmeler: raf görselinin üst dilimi dikey döşenir; görsel yoksa kod çizimi delikli çelik
export function shelfRails(M, back, top, y1) {
  const mk = shelfImg(M), W = M.W, pad = 10 * D;
  if (mk) { back.addAt(M.add.tileSprite(W / 2, top - 20 * D, 1024, (y1 - top + 20 * D) / mk, 'asset_shop_shelf', 'mid').setOrigin(0.5, 0).setScale(mk), 0); return; }
  const up = M.add.graphics(); back.addAt(up, 0);
  [pad, W - pad - 14 * D].forEach(x => {
    up.fillStyle(INK, 1).fillRect(x - 2 * D, top - 20 * D, 18 * D, y1 - top + 20 * D);
    up.fillStyle(0x4c5466, 1).fillRect(x, top - 20 * D, 14 * D, y1 - top + 20 * D);
    up.fillStyle(0x7a8496, 1).fillRect(x, top - 20 * D, 9 * D, y1 - top + 20 * D);
    up.fillStyle(0xa8b0c0, 1).fillRect(x + 2 * D, top - 20 * D, 2 * D, y1 - top + 20 * D);
    for (let yy = top; yy < y1; yy += 22 * D) up.fillStyle(0x2a2f3c, 1).fillRoundedRect(x + 4 * D, yy, 6 * D, 10 * D, 2 * D);
  });
}

// ---------- sayfa ----------
export function pageShelf(M) {
  const W = M.W, H = M.H, pad = 10 * D;
  wallBg(M);
  const top = M.header(yazi('sekme.dukkan')), bot = H - M.barH;
  const sc = M.add.container(0, 0), A = (o) => { sc.add(o); return o; };
  const ok = () => { const p = M.input.activePointer; return !((M.drag && M.drag.moved) || p.y < top || p.y > bot); };
  const tapZone = (x, y, w, h, fn) => { const z = A(M.add.zone(x, y, w, h).setInteractive()); z.on('pointerup', () => { if (ok()) fn(); }); return z; };
  const L = pad + 14 * D, R = W - pad - 14 * D, iw = R - L;
  const c = cosState(META);
  const SH = hasAsset(M, 'shop_shelf');
  // kat düzeni: 24D boşluk + levha + ürün alanı (ürüne göre) + tabla + etiket 50
  let y = top;
  const shelves: number[] = [];
  const PH = (it, s) => it.locked ? s * 0.86 : it.big ? s * 1.3 : it.kind.startsWith('cos:') ? s * 1.05 : s * 1.0;   // ürünün çizim boyu
  const back = M.add.container(0, 0); sc.add(back);   // ışık ve dikmeler ürünlerin arkasında
  // bir kat: levha, ürünler (eşit sütun), tabla, etiketler
  const floor = (title, items, o: any = {}) => {
    const cw = iw / (o.cols || items.length), ph = title ? PLATE_H : 0, x0 = L + (iw - cw * items.length) / 2;   // eksik kat ortalanır
    const sz = items.map(it => it.big ? 130 * D : Math.min(cw * 1.18, 100 * D));
    const lampH = o.lamp ? 44 * D : 0;
    const PA = Math.max(98 * D, ...items.map((it, i) => PH(it, sz[i]) + 6 * D)) + lampH;
    const plateY = y + (title ? 24 : 6) * D + ph / 2, boardY = plateY + ph / 2 + PA;
    // raf altı sıcak ışık: levhanın altından ürünlere doğru .22 → 0, ürünlerin arkasında hafif hale
    const lt = M.add.graphics(); back.add(lt);
    const l0 = plateY, steps = 12;
    for (let j = 0; j < steps; j++) lt.fillStyle(0xffe2a0, 0.22 * (1 - j / steps) / 2.2).fillRect(L, l0 + (PA + ph / 2) * j / steps, iw, (PA + ph / 2) / steps + 1);
    items.forEach((it, i) => { const x = x0 + cw * (i + 0.5); lt.fillStyle(0xffc870, 0.1).fillEllipse(x, boardY - sz[i] * 0.45, sz[i] * 1.1, sz[i] * 0.9); });
    if (!SH) { const cross = A(M.add.graphics()); cross.fillStyle(0x4c5466, 1).fillRect(L, plateY - 3 * D, iw, 6 * D).fillStyle(0x7a8496, 1).fillRect(L, plateY - 3 * D, iw, 3 * D); }
    if (o.lamp) {   // Bugün: levhanın altından inen lamba, ışık konisi ürünün üstüne (statik)
      const lx = L + iw / 2, ly = plateY + PLATE_H / 2 + 30 * D, lg = A(M.add.graphics());
      lg.fillStyle(0xffe9a0, 0.3).fillTriangle(lx - 14 * D, ly, lx + 14 * D, ly, lx + iw * 0.34, boardY).fillTriangle(lx - 14 * D, ly, lx - iw * 0.34, boardY, lx + iw * 0.34, boardY);
      lg.fillStyle(0xffe9a0, 0.3).fillEllipse(lx, boardY - 2 * D, iw * 0.62, 20 * D);
      lg.lineStyle(2 * D, INK, 1).lineBetween(lx, plateY + PLATE_H / 2, lx, ly - 16 * D);
      lg.fillStyle(INK, 1).fillTriangle(lx - 20 * D, ly + 1 * D, lx + 20 * D, ly + 1 * D, lx, ly - 19 * D);
      lg.fillStyle(0x2f6a5a, 1).fillTriangle(lx - 16.5 * D, ly - 1 * D, lx + 16.5 * D, ly - 1 * D, lx, ly - 16 * D);
      lg.fillStyle(0xffe08a, 1).fillCircle(lx, ly + 2 * D, 6 * D);
    }
    // tabla (ürünlerden önce: ürünler tablanın üst yüzüne oturur)
    const { tagY } = shelfBoard(M, A, boardY);
    if (title) A(plate(M, L + iw / 2, plateY, title));
    items.forEach((it, i) => {
      const x = x0 + cw * (i + 0.5), s = sz[i];
      if (it.locked) A(tarp(M, s, it.locked).setPosition(x, boardY));
      else {
        A(drawProduct(M, it.kind, s, { big: it.big }).setPosition(x, boardY));
        if (it.n) { const p = A(M.add.container(x + s * 0.34, boardY - s * 0.8)); const t = uiTxt(M, 0, 0, `x${it.n}`, FS.s).setOrigin(0.5); const gg = M.add.graphics(); gg.fillStyle(INK, 1).fillRoundedRect(-t.width / 2 - 8 * D, -13 * D, t.width + 16 * D, 26 * D, 13 * D); p.add([gg, t]); }
        if (it.pieces) A(drawPieces(M, it.kind.slice(4), it.pieces, 8 * D, false).setPosition(x - s * 0.4, boardY - s * 0.86));
        if (it.area) A(areaBadge(M, x + s * 0.5, boardY - s * 0.78, it.area));
        if (it.badge) A(it.badge(x + s * 0.32, boardY - s * 0.8));
      }
      shelves.push(0);
      it.tagX = x;
      tapZone(x, boardY - PA / 2 + 30 * D, cw - 4 * D, PA + 60 * D, it.tap);
    });
    items.forEach(it => { if (!it.locked) A(tag(M, it.tagX, tagY, it.price, it.tagO || {})); });
    y = tagY + 50 * D;
  };

  // 0) (ileride) Paketler katı buraya, Bugün'ün üstüne eklenir
  // 1) Bugün: tek büyük kasa, eski fiyat çizili + yeni fiyat
  const off = dailyOffer(META, dayKey());
  if (off) floor(yazi('dukkan.bugun'), [{ kind: 'cos:' + off.id, big: true, price: off.price, tagO: { can: META.scrap >= off.price, old: COSMETICS[off.id].cost }, tap: () => { M.buyCosAsk(off.id, off.price); } }], { lamp: true });
  // 2) Güçlendirici
  const B = (k, cost, n, name, fx) => ({ kind: k, n, price: cost, tagO: { can: META.scrap >= cost }, tap: () => M.buyAsk(name, (sc2, s2) => sc2.add.container(0, 0, [drawProduct(sc2, k, s2 * 0.97).setY(s2 * (k === 'pack' ? 0.3 : 0.48))]), fx, cost, () => M.buyItem(k, cost)) });
  floor(yazi('dukkan.guclendirici'), [
    B('cool', BOOST.cool.cost, META.boost.cool || 0, BOOST.cool.name, [['snow', yazi('sayi.yuzde', { n: 25 })]]),
    B('time', BOOST.time.cost, META.boost.time || 0, BOOST.time.name, [['clock', yazi('sayi.artiSn', { n: 15 })]]),
    B('wrench', WRENCH_COST, META.wrench || 0, yazi('dukkan.anahtar'), [['wrench', 'x1']]),
    Object.assign(B('pack', PACK_COST, 0, yazi('dukkan.paket'), [['snow', '1'], ['clock', '1'], ['gem', '1']]), { badge: (bx, by) => { const k = M.add.container(bx, by), g = M.add.graphics(), burst = (r0, r1) => Array.from({ length: 20 }, (_, j) => { const a = j * Math.PI / 10 - Math.PI / 2, r = j % 2 ? r1 : r0; return V(Math.cos(a) * r, Math.sin(a) * r); });
      g.fillStyle(INK, 1).fillPoints(burst(20 * D, 15 * D), true).fillStyle(0xffcf4a, 1).fillPoints(burst(17 * D, 12.5 * D), true); k.add([g, uiTxt(M, 0, 1 * D, '%', 20 * D, '#1c1440').setOrigin(0.5)]); return k; } }),
  ]);
  // 3) Görünüm ve 4) Patlama: kat başına 3 ürün, levha yalnız ilk katta
  const cosFloors = (kind, title) => {
    const items = shelfIds(META, kind).map(id => {
      const cs = COSMETICS[id], own = !!c.own[id], on = own && c[cs.kind] === id, n = c.parts[id] || 0, locked = cosLocked(META, id) ? cs.lock + 1 : 0;
      return { kind: 'cos:' + id, locked, pieces: !own && n > 0 ? n : 0, price: cs.cost, area: cs.area,
        tagO: on ? { owned: true, on: true } : own ? { label: yazi('dukkan.tak') } : { can: META.scrap >= cs.cost },
        tap: () => { if (locked) { M.lockTip(locked); return; } if (own) M.equipCos(id, !on); else M.buyCosAsk(id, cs.cost); } };
    });
    for (let i = 0; i < items.length; i += 3) floor(i ? '' : title, items.slice(i, i + 3), { cols: 3 });
  };
  cosFloors('skin', yazi('dukkan.gorunum'));
  cosFloors('boom', yazi('rekor.patlama'));
  // 5) Atölye yükseltmeleri
  floor(yazi('sekme.atolye'), Object.keys(UPG).map(key => {
    const u = UPG[key], lv = META.lv[key], full = lv >= u.cost.length;
    return { kind: 'upg:' + key, price: full ? null : u.cost[lv], tagO: full ? { owned: true, on: true } : { can: META.scrap >= u.cost[lv] }, tap: () => M.upgAsk(key) };
  }));
  const y1 = y + 20 * D;
  shelfRails(M, back, top, y1);
  // kaydırma
  const view = bot - top, contentH = y1 - top;
  M.scrollBox = { k: sc, base: 0, min: -Math.max(0, contentH - view), max: 0 };
  M.setScroll(M.shopScroll || 0);
}
