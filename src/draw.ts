import { assetImage, hasAsset } from './assets';
import { saveSet } from './audio';
import Phaser from 'phaser';
import { ANIM, BODY, MACHINES } from './data/machines';
import { state } from './state';
import { C, D, FONT, PAL, UI } from './theme';
import { PAINT, ensureSkin } from './skin';
import { button as uiButton, kindOf } from './ui';
import { yazi } from './dil';

// ---------- çizim yardımcıları ----------
// 🎨 kozmetik görünümler: sadece palet + küçük detay, siluet aynı. SKIN.id oyuncunun taktığı (copper = varsayılan)
export const SKIN = { id: 'copper' };
const SKINS: Record<string, any> = {
  chrome:   { dark: 0x5f6b82, mid: 0x8692a8, base: 0xb4c0d0, hi: 0xffffff, riv: [0x3a4152, 0x5a6378, 0x9aa6b8] },
  festival: { dark: 0x46277a, mid: 0x553088, base: 0x6a3fa0, hi: 0xffd84a, riv: [0x9a7424, 0xffd84a, 0xfff2b0] },
};
Object.entries(PAINT).forEach(([id, { c: [dark, mid, hi] }]) => { SKINS[id] = { dark, mid, base: mid, hi, riv: [dark, mid, hi] }; });
let RIV = null;
export function rivet(g, x, y, r) {
  g.fillStyle(RIV ? RIV[0] : C.brassDark, 1).fillCircle(x, y + r * 0.25, r);
  g.fillStyle(RIV ? RIV[1] : C.brass, 1).fillCircle(x, y, r);
  g.fillStyle(RIV ? RIV[2] : C.brassHi, 0.9).fillCircle(x - r * 0.3, y - r * 0.3, r * 0.4);
}
export function gauge(g, x, y, r, m) {
  g.fillStyle(C.brassDark, 1).fillCircle(x, y + r * 0.08, r * 1.18);
  g.fillStyle(C.brass, 1).fillCircle(x, y, r * 1.18);
  g.fillStyle(C.brassHi, 0.6).fillCircle(x - r * 0.25, y - r * 0.35, r * 0.85);
  g.fillStyle(C.brass, 1).fillCircle(x, y, r * 1.0);
  g.fillStyle(C.glass, 1).fillCircle(x, y, r * 0.92);
  g.fillStyle(m.dark, 1).fillCircle(x, y, r * 0.78);
  g.fillStyle(m.color, 1).fillCircle(x, y - r * 0.05, r * 0.7);
  // cam parlaması
  g.fillStyle(0xffffff, 0.35).fillEllipse(x - r * 0.25, y - r * 0.38, r * 0.7, r * 0.32);
}

// ---------- makine çizimi ----------
// Her tür ayrı siluet ve renkte; k.tick(dt, hız) türe özel hareketi oynatır.
export function drawMachine(scene, type, s, withShadow = true, skin = SKIN.id) {
  if (type === 'wall') skin = '';   // bölme makine değil: görünüm almaz
  { const sk = skin && skin !== 'copper' && SKINS[skin] ? skin : '';
    if (sk) ensureSkin(scene, type, sk);   // bölüm görünümleri gerektiğinde boyanır
    // parça görselleri (gövde + hareketli parça, aynı tuvalde): görünüm varsa m_<tip>_body_<skin>, yoksa varsayılan
    const sfx = sk && hasAsset(scene, `m_${type}_body_${sk}`) && hasAsset(scene, `m_${type}_part_${sk}`) ? '_' + sk : '';
    const parts = (!sk || sfx) && hasAsset(scene, `m_${type}_body`) && hasAsset(scene, `m_${type}_part`);
    const im = parts ? assetImage(scene, `m_${type}_body${sfx}`, s) : (sk && assetImage(scene, `m_${type}_${sk}`, s)) || assetImage(scene, 'm_' + type, s);
    const part = parts ? assetImage(scene, `m_${type}_part${sfx}`, s) : null;   // B7: m_<tip>_<skin> → m_<tip> → kod çizimi
    if (im) { const c: any = scene.add.container(0, 0); if (withShadow) c.add(scene.add.graphics().fillStyle(0x000000, 0.3).fillEllipse(0, s * 0.47, s * 0.8, s * 0.14)); im.setY(s * 0.5 - im.displayHeight / 2); c.add(im); c.img = im; if (part) { part.setY(im.y); if (ANIM[type] && ANIM[type].partBehind) c.addAt(part, c.list.indexOf(im)); else c.add(part); c.part = part; } c.tick = () => {}; c.type = type; c.armDir = 1; c.armF = 1; c.setArm = (d, f = 1) => { c.armDir = d; c.armF = f; }; c.setCharge = () => {}; return c; } }
  const m = MACHINES[type], A = BODY[type], SK = SKINS[skin], B = SK || A;
  RIV = SK ? SK.riv : null;
  const k = scene.add.container(0, 0);
  const g = scene.add.graphics();
  const dep = s * 0.07;
  const box = (x, y, w, h, r) => {
    g.fillStyle(B.dark, 1).fillRoundedRect(x, y + dep, w, h, r);
    g.fillStyle(B.mid, 1).fillRoundedRect(x, y, w, h, r);
    g.fillStyle(B.base, 1).fillRoundedRect(x + w * 0.03, y + h * 0.03, w * 0.94, h * 0.8, r * 0.85);
    g.fillStyle(B.hi, 0.5).fillRoundedRect(x + w * 0.08, y + h * 0.06, w * 0.84, Math.min(h * 0.12, s * 0.09), r * 0.5);
  };
  const label = (x, y, size) => {
    const t = scene.add.text(x, y, m.sym, { fontFamily: FONT, fontSize: Math.round(size) + 'px', fontStyle: '700', color: '#0d1220' }).setOrigin(0.5);
    return t;
  };
  if (withShadow) g.fillStyle(0x000000, 0.35).fillEllipse(0, s * 0.47, s * (type === 'mint' ? 1.05 : 0.9), s * 0.16);
  const parts = [g];
  let tick: (dt: number, sp: number) => void = () => {};

  if (type === 'crank') {
    // dişli çark gövde + dönen kol
    const cy = -s * 0.03, R = s * 0.44;
    g.fillStyle(B.dark, 1).fillRoundedRect(-s * 0.3, s * 0.26, s * 0.6, s * 0.18, s * 0.05);   // ayak
    g.fillStyle(B.mid, 1).fillRoundedRect(-s * 0.3, s * 0.24, s * 0.6, s * 0.15, s * 0.05);
    const gear = scene.add.graphics().setPosition(0, cy);
    const pts = [];
    const N = 10;
    for (let i = 0; i < N * 4; i++) {
      const a = (i / (N * 4)) * Math.PI * 2, rr = (i % 4 < 2) ? R : R * 0.84;
      pts.push(new Phaser.Math.Vector2(Math.cos(a) * rr, Math.sin(a) * rr));
    }
    gear.fillStyle(B.dark, 1).fillPoints(pts.map(p => new Phaser.Math.Vector2(p.x, p.y + dep * 0.7)), true);
    gear.fillStyle(B.mid, 1).fillPoints(pts, true);
    gear.fillStyle(B.base, 1).fillCircle(0, 0, R * 0.76);
    gear.fillStyle(B.hi, 0.35).fillCircle(-R * 0.15, -R * 0.2, R * 0.5);
    gear.fillStyle(0x10162a, 1).fillCircle(0, 0, R * 0.52);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; gear.lineStyle(s * 0.04, B.mid, 1).lineBetween(Math.cos(a) * R * 0.2, Math.sin(a) * R * 0.2, Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5); }
    const arm = scene.add.graphics().setPosition(0, cy);
    arm.lineStyle(s * 0.07, C.copperDark, 1).lineBetween(0, 0, R * 0.62, 0);
    arm.fillStyle(C.copperDark, 1).fillCircle(R * 0.62, s * 0.012, s * 0.08);
    arm.fillStyle(C.copperHi, 1).fillCircle(R * 0.62, 0, s * 0.075);
    const hub = scene.add.graphics();
    hub.fillStyle(SK ? A.dark : C.brassDark, 1).fillCircle(0, cy + s * 0.01, s * 0.13);
    hub.fillStyle(SK ? A.base : C.brass, 1).fillCircle(0, cy, s * 0.13);   // görünümde makinenin kendi rengi göbekte kalır
    parts.push(gear, arm, hub, label(0, cy, s * 0.15));
    tick = (dt, sp) => { arm.rotation += dt * 0.006 * sp; gear.rotation += dt * 0.0012 * sp; };
  } else if (type === 'press') {
    // uzun kule + üstte iner kalkar piston
    const x = -s * 0.33, w = s * 0.66, top = -s * 0.2, h = s * 0.62;
    g.fillStyle(C.copperDark, 1).fillRect(-s * 0.4, -s * 0.5, s * 0.07, s * 0.36).fillRect(s * 0.33, -s * 0.5, s * 0.07, s * 0.36);
    g.fillStyle(C.brassDark, 1).fillRoundedRect(-s * 0.46, -s * 0.54, s * 0.92, s * 0.12, s * 0.04);
    g.fillStyle(C.brass, 1).fillRoundedRect(-s * 0.46, -s * 0.56, s * 0.92, s * 0.1, s * 0.04);
    g.fillStyle(C.brassHi, 0.7).fillRect(-s * 0.42, -s * 0.55, s * 0.84, s * 0.02);
    const piston = scene.add.graphics();
    box(x, top, w, h, s * 0.1);
    gauge(g, 0, top + h * 0.42, s * 0.17, m);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => rivet(g, a * s * 0.25, top + h * 0.42 + b * h * 0.3, s * 0.035));
    parts.push(piston, label(0, top + h * 0.42, s * 0.19));
    let ph = Math.random() * 6;
    const drawP = (o) => {
      piston.clear();
      const hy = -s * 0.36 + o * s * 0.1;
      piston.fillStyle(0xb9c2d6, 1).fillRect(-s * 0.04, -s * 0.44, s * 0.08, hy - (-s * 0.44));
      piston.fillStyle(B.dark, 1).fillRoundedRect(-s * 0.2, hy + s * 0.02, s * 0.4, s * 0.1, s * 0.03);
      piston.fillStyle(B.hi, 1).fillRoundedRect(-s * 0.2, hy, s * 0.4, s * 0.09, s * 0.03);
    };
    drawP(0);
    tick = (dt, sp) => { ph += dt * 0.008 * sp; drawP(Math.pow(Math.max(0, Math.sin(ph)), 3)); };
  } else if (type === 'mint') {
    // yayvan kasa + üstte huni, huniye elmas düşer
    const top = -s * 0.1, h = s * 0.52;
    g.fillStyle(C.copperDark, 1).fillRoundedRect(-s * 0.6, top + s * 0.06, s * 0.14, s * 0.08, s * 0.03);
    g.fillStyle(C.brassDark, 1).fillRoundedRect(-s * 0.58, top - s * 0.28, s * 0.05, s * 0.34, s * 0.02);
    rivet(g, -s * 0.555, top - s * 0.28, s * 0.07);
    // huni
    g.fillStyle(B.dark, 1).fillPoints([[-s * 0.3, -s * 0.46], [s * 0.3, -s * 0.46], [s * 0.16, top + 2], [-s * 0.16, top + 2]].map(([a, b]) => new Phaser.Math.Vector2(a, b + dep * 0.6)), true);
    g.fillStyle(B.mid, 1).fillPoints([[-s * 0.3, -s * 0.46], [s * 0.3, -s * 0.46], [s * 0.16, top + 2], [-s * 0.16, top + 2]].map(([a, b]) => new Phaser.Math.Vector2(a, b)), true);
    g.fillStyle(0x10162a, 1).fillRoundedRect(-s * 0.26, -s * 0.47, s * 0.52, s * 0.06, s * 0.03);
    box(-s * 0.5, top, s, h, s * 0.12);
    gauge(g, -s * 0.1, top + h * 0.45, s * 0.15, m);
    // çıkış oluğu
    g.fillStyle(0x10162a, 1).fillRoundedRect(s * 0.16, top + h * 0.3, s * 0.26, s * 0.16, s * 0.04);
    g.fillStyle(B.hi, 0.6).fillRect(s * 0.16, top + h * 0.3 + s * 0.13, s * 0.26, s * 0.03);
    rivet(g, -s * 0.42, top + h * 0.2, s * 0.03); rivet(g, s * 0.42, top + h * 0.2, s * 0.03);
    const gem = scene.add.graphics();
    parts.push(label(-s * 0.1, top + h * 0.45, s * 0.15), gem);
    let gt = Math.random();
    tick = (dt, sp) => {
      gt += dt * 0.0011 * sp; if (gt > 1) gt -= 1;
      gem.clear();
      const f = Math.min(1, gt / 0.6), y = -s * 0.78 + f * f * s * 0.34, r = s * 0.06, a = gt < 0.6 ? 1 : Math.max(0, 1 - (gt - 0.6) / 0.15);
      if (a <= 0 || sp <= 0.01) return;
      gem.fillStyle(0x1f8a93, a).fillTriangle(-r, y - r * 0.25, r, y - r * 0.25, 0, y + r);
      gem.fillStyle(0x8ff0f5, a).fillTriangle(-r, y - r * 0.25, 0, y - r * 0.25, 0, y + r);
      gem.fillStyle(0xc9fbff, a).fillTriangle(-r * 0.55, y - r * 0.7, r * 0.55, y - r * 0.7, 0, y - r * 0.25);
    };
  } else if (type === 'fan') {
    // yuvarlak kafes + dönen pervane
    const cy = -s * 0.05, R = s * 0.44;
    g.fillStyle(B.dark, 1).fillRoundedRect(-s * 0.32, s * 0.28, s * 0.64, s * 0.16, s * 0.05);
    g.fillStyle(B.mid, 1).fillRoundedRect(-s * 0.32, s * 0.26, s * 0.64, s * 0.14, s * 0.05);
    g.fillStyle(B.mid, 1).fillRect(-s * 0.06, cy + R * 0.8, s * 0.12, s * 0.18);
    g.fillStyle(B.dark, 1).fillCircle(0, cy + dep * 0.7, R);
    g.fillStyle(B.mid, 1).fillCircle(0, cy, R);
    g.fillStyle(B.base, 1).fillCircle(0, cy, R * 0.9);
    g.fillStyle(B.hi, 0.4).fillCircle(-R * 0.25, cy - R * 0.3, R * 0.45);
    g.fillStyle(0x10162a, 1).fillCircle(0, cy, R * 0.74);
    g.fillStyle(m.dark, 0.45).fillCircle(0, cy, R * 0.7);
    const blades = scene.add.graphics().setPosition(0, cy);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const p = (ang, rad) => ({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad });
      const a1 = p(a - 0.35, R * 0.66), a2 = p(a + 0.45, R * 0.66), a3 = p(a + 0.1, R * 0.15);
      blades.fillStyle(0xdfe9ff, 1).fillTriangle(0, 0, a1.x, a1.y, a2.x, a2.y);
      blades.fillStyle(0xffffff, 0.35).fillTriangle(0, 0, a1.x, a1.y, a3.x, a3.y);
    }
    blades.fillStyle(SK ? A.base : C.brass, 1).fillCircle(0, 0, s * 0.07);
    const cage = scene.add.graphics();
    cage.lineStyle(Math.max(1, s * 0.016), B.hi, 0.7);
    cage.strokeCircle(0, cy, R * 0.45); cage.strokeCircle(0, cy, R * 0.72);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; cage.lineBetween(Math.cos(a) * R * 0.74, cy + Math.sin(a) * R * 0.74, -Math.cos(a) * R * 0.74, cy - Math.sin(a) * R * 0.74); }
    parts.push(blades, cage);
    k.blades = blades;
    tick = (dt, sp) => { blades.rotation += dt * 0.012 * sp; };
  } else if (type === 'auto') {
    // Otomaton: geniş disk taban + silindir gövde (göz ekranı) + kapsül parçalı robot kolu ve U pençe.
    // Kol yerelde hep SAĞA çizilir; kol container'ı yön açısıyla döner, göz ekranı dönmez. u = hücre boyu
    const u = s / 0.78, by = u * 0.27, bw = u * 0.7;
    g.fillStyle(0x6e4fb0, 1).fillEllipse(0, by + dep, bw, u * 0.24);
    g.fillStyle(0xb48cff, 1).fillEllipse(0, by, bw, u * 0.24);
    g.fillStyle(B.hi, 0.5).fillEllipse(-bw * 0.15, by - u * 0.04, bw * 0.45, u * 0.06);
    // gövde: silindir (0.4 hücre yükseklik)
    const cw = u * 0.46, ch = u * 0.4, cy0 = by - ch;
    g.fillStyle(B.dark, 1).fillRoundedRect(-cw / 2, cy0 + dep, cw, ch, u * 0.08);
    g.fillStyle(B.mid, 1).fillRoundedRect(-cw / 2, cy0, cw, ch, u * 0.08);
    g.fillStyle(B.base, 1).fillRoundedRect(-cw / 2 + u * 0.02, cy0 + u * 0.02, cw - u * 0.04, ch * 0.78, u * 0.06);
    g.fillStyle(B.mid, 1).fillEllipse(0, cy0, cw, u * 0.1);
    g.fillStyle(B.hi, 1).fillEllipse(0, cy0 - u * 0.01, cw * 0.9, u * 0.08);
    // göz ekranı (dönmez)
    const eye = scene.add.graphics();
    const ey0 = cy0 + ch * 0.32;
    eye.fillStyle(0x10162a, 1).fillRoundedRect(-u * 0.14, ey0, u * 0.28, u * 0.13, u * 0.03);
    eye.fillStyle(0x5fd38a, 1).fillCircle(-u * 0.05, ey0 + u * 0.065, u * 0.032).fillCircle(u * 0.05, ey0 + u * 0.065, u * 0.032);
    // kol: omuz gövdenin üstünde
    const arm = scene.add.container(0, cy0 + u * 0.06);
    const ag = scene.add.graphics();
    const OUT = 0x4a3380, FILL = 0xd4bfff, lw = 2 * D;
    const cap = (x1, y1, len, th, ang) => {   // kapsül: (x1,y1)'den ang yönünde len uzunluk
      const c = scene.add.graphics();
      c.fillStyle(OUT, 1).fillRoundedRect(-th / 2 - lw, -th / 2 - lw, len + th + lw * 2, th + lw * 2, th / 2 + lw);
      c.fillStyle(FILL, 1).fillRoundedRect(-th / 2, -th / 2, len + th, th, th / 2);
      c.fillStyle(0xffffff, 0.35).fillRoundedRect(0, -th / 2 + th * 0.15, len, th * 0.22, th * 0.1);
      c.setPosition(x1, y1).setRotation(ang);
      return { c, x: x1 + Math.cos(ang) * len, y: y1 + Math.sin(ang) * len };
    };
    const sx = -u * 0.04, a1 = -50 * Math.PI / 180, a2 = 25 * Math.PI / 180;
    const up = cap(sx, 0, u * 0.3 - u * 0.11, u * 0.11, a1);
    const fo = cap(up.x, up.y, u * 0.25 - u * 0.1, u * 0.1, a2);
    // eklemler
    const j = scene.add.graphics();
    [[sx, 0, u * 0.06], [up.x, up.y, u * 0.055]].forEach(([x, y, r]) => j.fillStyle(OUT, 1).fillCircle(x, y, r + lw).fillStyle(0xb48cff, 1).fillCircle(x, y, r).fillStyle(OUT, 1).fillCircle(x, y, r * 0.35));
    // U pençe (0.18 hücre), ağzı ileri bakar; hücre kenarını geçmez
    const cl = scene.add.graphics(), pw = u * 0.18, px = fo.x, py = fo.y;
    cl.setPosition(px, py).setRotation(a2 * 0.4);
    cl.fillStyle(OUT, 1).fillRoundedRect(-lw, -pw / 2 - lw, pw * 0.35 + lw * 2, pw + lw * 2, 3 * D);
    cl.fillStyle(0xc9ced8, 1).fillRoundedRect(0, -pw / 2, pw * 0.35, pw, 2 * D);
    cl.fillStyle(OUT, 1).fillRoundedRect(pw * 0.3, -pw / 2 - lw, pw * 0.7 + lw, pw * 0.26 + lw * 2, 3 * D).fillRoundedRect(pw * 0.3, pw / 2 - pw * 0.26 - lw, pw * 0.7 + lw, pw * 0.26 + lw * 2, 3 * D);
    cl.fillStyle(0xc9ced8, 1).fillRoundedRect(pw * 0.3, -pw / 2, pw * 0.7, pw * 0.26, 2 * D).fillRoundedRect(pw * 0.3, pw / 2 - pw * 0.26, pw * 0.7, pw * 0.26, 2 * D);
    arm.add([ag, up.c, fo.c, cl, j]);
    parts.push(eye, arm);
    k.arm = arm;
    // yön: 0 yukarı, 1 sağ, 2 aşağı, 3 sol; f = uzanma (1 normal, 1.3 tamir ederken)
    k.armDir = 1; k.armF = 1;
    k.setArm = (d, f = k.armF) => { k.armDir = d; k.armF = f; arm.angle = [-90, 0, 90, 180][d]; arm.scaleX = f; arm.scaleY = 1; };
  } else if (type === 'fuse') {
    // Sigorta Kutusu: dar uzun duvar dolabı, menteşeli kapak, sarı şimşek etiketi, önde 3 şekilli düğme; sağda şarj tüpü
    const u = s / 0.78, w = u * 0.5, h = u * 0.78, x0 = -u * 0.33, y0 = -h / 2 - u * 0.02;
    g.fillStyle(B.dark, 1).fillRoundedRect(x0, y0 + dep, w, h, u * 0.06);
    g.fillStyle(B.mid, 1).fillRoundedRect(x0, y0, w, h, u * 0.06);
    g.fillStyle(B.base, 1).fillRoundedRect(x0 + u * 0.03, y0 + u * 0.05, w - u * 0.06, h - u * 0.09, u * 0.04);
    g.lineStyle(Math.max(1, u * 0.012), B.dark, 1).lineBetween(x0 + u * 0.04, y0 + u * 0.12, x0 + w - u * 0.04, y0 + u * 0.12);   // kapak çizgisi
    g.fillStyle(B.dark, 1).fillRect(x0 + w * 0.15, y0 + u * 0.035, w * 0.12, u * 0.03).fillRect(x0 + w * 0.73, y0 + u * 0.035, w * 0.12, u * 0.03);   // menteşeler
    // sarı şimşek etiketi
    const lx = x0 + w / 2, ly = y0 + u * 0.24, ls = u * 0.09;
    g.fillStyle(0xffd84a, 1).fillPoints([{ x: lx + ls * 0.2, y: ly - ls }, { x: lx - ls * 0.5, y: ly + ls * 0.1 }, { x: lx, y: ly + ls * 0.1 }, { x: lx - ls * 0.2, y: ly + ls }, { x: lx + ls * 0.5, y: ly - ls * 0.1 }, { x: lx, y: ly - ls * 0.1 }] as any, true);
    // 3 düğme: ▲ sarı, ● camgöbeği, ■ pembe
    const bx = lx, br = u * 0.05;
    [[0xffd84a, 'tri'], [0x4fd6e0, 'cir'], [0xffe0ef, 'sq']].forEach(([c, sh]: any, n) => {
      const yy = y0 + u * 0.42 + n * u * 0.12;
      g.fillStyle(0x2a0f20, 1).fillCircle(bx, yy, br * 1.35);
      g.fillStyle(c, 1);
      if (sh === 'tri') g.fillTriangle(bx - br, yy + br * 0.8, bx + br, yy + br * 0.8, bx, yy - br);
      else if (sh === 'cir') g.fillCircle(bx, yy, br * 0.9);
      else g.fillRect(bx - br * 0.8, yy - br * 0.8, br * 1.6, br * 1.6);
    });
    // şarj tüpü (her karede çizilir)
    const tube = scene.add.graphics();
    const tx = x0 + w + u * 0.05, tw = u * 0.12, th2 = u * 0.6, ty = -th2 / 2 + u * 0.02;
    k.setCharge = (f, spent = false) => {
      tube.clear();
      tube.fillStyle(0x10162a, 0.9).fillRoundedRect(tx, ty, tw, th2, tw / 2);
      const fh = (th2 - 4 * D) * Phaser.Math.Clamp(f, 0, 1);
      if (fh > 1) tube.fillStyle(f >= 1 ? 0xffb3d6 : 0xff5fa8, 1).fillRoundedRect(tx + 2 * D, ty + th2 - 2 * D - fh, tw - 4 * D, fh, (tw - 4 * D) / 2);
      tube.lineStyle(1.5 * D, 0xffffff, 0.6).strokeRoundedRect(tx, ty, tw, th2, tw / 2);
      if (f >= 1) tube.fillStyle(0xffffff, 0.95).fillCircle(tx + tw * 0.35, ty + tw * 0.6, tw * 0.18);
      if (spent && f < 0.02) {   // atmış sigorta: küçük gri ✗
        const cx = x0 + w / 2, cy = y0 + h - u * 0.06, r = u * 0.045;
        tube.lineStyle(3 * D, 0x8a8fa0, 1).lineBetween(cx - r, cy - r, cx + r, cy + r).lineBetween(cx + r, cy - r, cx - r, cy + r);
      }
    };
    k.setCharge(0);
    parts.push(tube);
  }
  else if (type === 'wall') {
    // Yalıtım Bölmesi: çelik kasa içinde kapitone yastık (karenin %80'i); yüz, lamba, ısı çubuğu yok
    const w = s * 0.8 / 0.78, h = w * 0.94, x = -w / 2, y = -h / 2 + s * 0.02, r = 7 * D, lt = state.theme === 'light', f = Math.min((lt ? 6 : 5) * D, w * (lt ? 0.11 : 0.09)), q = w / 60 / D < 1 ? w / 60 : D;
    if (lt) g.fillStyle(0x0b0f1c, 0.35).fillRoundedRect(x - 3 * q, y + 3 * q, w + 6 * q, h + 7 * q, r + 3 * q);   // açık temada krem karelerden ayrılsın: gölge + koyu kasa
    g.fillStyle(0x1c1440, 1).fillRoundedRect(x - 2 * q, y - 2 * q, w + 4 * q, h + 6 * q, r + 2 * q);
    g.fillStyle(lt ? 0x343946 : 0x4a5060, 1).fillRoundedRect(x, y + 2 * q, w, h, r).fillStyle(lt ? 0x4a5060 : 0x6a7080, 1).fillRoundedRect(x, y, w, h, r);
    const ix = x + f, iy = y + f, iw = w - f * 2, ih = h - f * 2;
    g.fillStyle(0x4a5060, 1).fillRoundedRect(ix - q, iy - q, iw + 2 * q, ih + 2 * q, r * 0.7).fillStyle(0xd6ceba, 1).fillRoundedRect(ix, iy, iw, ih, r * 0.6);
    g.fillStyle(0xfff8ea, 0.35).fillRoundedRect(ix, iy, iw, ih * 0.3, r * 0.6);
    g.lineStyle(1.5 * q, 0xb8b0a0, 1);   // 2x2 baklava dikiş
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      const cx = ix + iw * (a + 0.5) / 2, cy = iy + ih * (b + 0.5) / 2, hw = iw / 4, hh = ih / 4;
      g.strokePoints([{ x: cx, y: cy - hh }, { x: cx + hw, y: cy }, { x: cx, y: cy + hh }, { x: cx - hw, y: cy }] as any, true);
      g.fillStyle(0x9a9284, 1).fillCircle(cx, cy, 2 * q);
    }
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([a, b]) => g.fillStyle(0xb8c0cc, 1).fillCircle(a * (w / 2 - f * 0.75), y + h / 2 + b * (h / 2 - f * 0.75), Math.min(3 * q, f * 0.45)));
  }
  // görünüm detayı: Krom ince dikey parlama şeridi, Festival altın şerit + 3 renkli nokta (sabit)
  if (skin === 'chrome') { const o = scene.add.graphics(); o.fillStyle(0xffffff, 0.6).fillRoundedRect(-s * 0.26, -s * 0.06, s * 0.045, s * 0.36, s * 0.02); parts.push(o); }
  if (SK) {   // makinenin kendi renginde 4D taban bandı: tür bir bakışta okunur
    const o = scene.add.graphics();
    o.fillStyle(A.dark, 1).fillRoundedRect(-s * 0.3, s * 0.25 + 1 * D, s * 0.6, 4 * D, 2 * D);   // ısı çubuğunun üstünde kalsın
    o.fillStyle(A.base, 1).fillRoundedRect(-s * 0.3, s * 0.25, s * 0.6, 4 * D, 2 * D);
    parts.push(o);
  }
  if (skin === 'festival') {
    const o = scene.add.graphics();
    o.fillStyle(0xffd84a, 1).fillRect(-s * 0.2, s * 0.215, s * 0.4, s * 0.02);
    [0xff7ab8, 0x4fd6e0, 0x5fd38a].forEach((c, i) => o.fillStyle(c, 1).fillCircle((i - 1) * s * 0.13, s * 0.17, s * 0.035));
    parts.push(o);
  }
  RIV = null;
  k.add(parts);
  k.tick = tick;
  k.type = type;
  return k;
}

// eski düğme çağrıları da sade düğmeyi çizer (birincil yeşil, ikincil sarı, tehlike kırmızı, pasif gri)
export function makeButton(scene, x, y, w, h, label, color, onTap) {
  return uiButton(scene, x, y, w, h, label, kindOf(color), onTap);
}
export const BTN_GO = { base: 0x5fd38a, dark: 0x2e8a52, text: '#0d2a18' };
export const BTN_BRASS = { base: 0xe0b450, dark: 0x9a7424, text: '#2a1a05' };

// yuvarlak köşeli sayı rozeti ("x3"): kap içinde çizim + yazı; k.setText ile güncellenir
export function badge(scene, x, y, str, fs, fill = 0xd8453a) {
  const k = scene.add.container(x, y);
  const g = scene.add.graphics();
  const t = scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: Math.round(fs) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5);
  k.add([g, t]);
  k.setText = (s) => {
    t.setText(s); g.clear();
    if (!s) return k;
    const h = t.height + fs * 0.1, w = Math.max(h, t.width + fs * 0.75);
    g.fillStyle(0x000000, 0.25).fillRoundedRect(-w / 2, -h / 2 + 2 * D, w, h, h / 2);
    g.fillStyle(fill, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    g.lineStyle(2 * D, 0xffffff, 0.95).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    return k;
  };
  k.setText(str);
  return k;
}
// bir yazının arkasına yuvarlak köşeli zemin: yazı değiştikçe kendini yeniden çizer
export function roundBg(scene, t, color, alpha = 1, padX = 10 * D, padY = 4 * D) {
  const g = scene.add.graphics().setDepth(t.depth);
  scene.children.moveBelow(g, t);
  let last = '';
  const draw = () => {
    const key = `${t.visible}|${t.text}|${t.x}|${t.y}|${t.alpha}`;
    if (key === last) return; last = key;
    g.clear(); g.setVisible(t.visible && !!t.text); g.setAlpha(t.alpha);
    if (!t.visible || !t.text) return;
    const b = t.getBounds(), h = b.height + padY * 2;
    g.fillStyle(color, alpha).fillRoundedRect(b.x - padX, b.y - padY, b.width + padX * 2, h, Math.min(h / 2, 18 * D));
  };
  draw();
  scene.events.on('postupdate', draw);
  t.once('destroy', () => { scene.events.off('postupdate', draw); g.destroy(); });
  return g;
}

// ---------- ayarlar: ortak çizimler (ana ekran ve oyun ekranı aynı görünsün) ----------
export function drawGear(g, x, y, r, col = 0xe0b450, hole = 0x5b3fa0) {
  g.fillStyle(col, 1);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.fillCircle(x + Math.cos(a) * r * 1.05, y + Math.sin(a) * r * 1.05, r * 0.32); }
  g.fillCircle(x, y, r);
  g.fillStyle(hole, 1).fillCircle(x, y, r * 0.45);
}
// düz beyaz ayar ikonları (ses, titreşim, müzik)
export function drawSetIcon(gr, key, r) {
  gr.fillStyle(0xffffff, 1); gr.lineStyle(r * 0.12, 0xffffff, 1);
  if (key === 'sfx') {
    gr.fillRect(-r * 0.7, -r * 0.22, r * 0.3, r * 0.44);
    gr.fillTriangle(-r * 0.45, -r * 0.22, -r * 0.05, -r * 0.6, -r * 0.05, r * 0.6).fillTriangle(-r * 0.45, -r * 0.22, -r * 0.45, r * 0.22, -r * 0.05, r * 0.6);
    gr.beginPath(); gr.arc(0, 0, r * 0.38, -0.8, 0.8); gr.strokePath();
    gr.beginPath(); gr.arc(0, 0, r * 0.66, -0.8, 0.8); gr.strokePath();
  } else if (key === 'vib') {
    gr.lineStyle(r * 0.13, 0xffffff, 1).strokeRoundedRect(-r * 0.28, -r * 0.55, r * 0.56, r * 1.1, r * 0.12);
    gr.fillRect(-r * 0.1, r * 0.36, r * 0.2, r * 0.07);
    [-1, 1].forEach(sd => { gr.lineBetween(sd * r * 0.48, -r * 0.3, sd * r * 0.58, -r * 0.12).lineBetween(sd * r * 0.58, -r * 0.12, sd * r * 0.48, r * 0.06).lineBetween(sd * r * 0.48, r * 0.06, sd * r * 0.58, r * 0.24); });
  } else if (key === 'notif') {   // zil
    gr.fillCircle(0, -r * 0.08, r * 0.42).fillRect(-r * 0.42, -r * 0.08, r * 0.84, r * 0.4);
    gr.fillTriangle(-r * 0.62, r * 0.44, r * 0.62, r * 0.44, 0, r * 0.1).fillRoundedRect(-r * 0.62, r * 0.3, r * 1.24, r * 0.16, r * 0.08);
    gr.fillCircle(0, r * 0.6, r * 0.14).fillCircle(0, -r * 0.56, r * 0.1);
  } else if (key === 'motion') {   // hareket: dişli + üstünde durdur işareti (kapalıyken üstü çizili = Az hareket)
    for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4; gr.fillCircle(Math.cos(an) * r * 0.5, Math.sin(an) * r * 0.5, r * 0.15); }
    gr.fillCircle(0, 0, r * 0.52); gr.fillStyle(0x2e8a52, 1).fillCircle(0, 0, r * 0.32);
    gr.fillStyle(0xffffff, 1).fillRect(-r * 0.16, -r * 0.18, r * 0.11, r * 0.36).fillRect(r * 0.05, -r * 0.18, r * 0.11, r * 0.36);
  } else if (key === 'dark') {    // ay
    gr.fillCircle(0, 0, r * 0.55); gr.fillStyle(0x5fd38a, 1).fillCircle(r * 0.28, -r * 0.2, r * 0.48);
  } else if (key === 'light') {   // güneş
    gr.fillCircle(0, 0, r * 0.34);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; gr.lineBetween(Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48, Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68); }
  } else {
    gr.fillCircle(-r * 0.3, r * 0.38, r * 0.2).fillCircle(r * 0.36, r * 0.26, r * 0.2);
    gr.fillRect(-r * 0.14, -r * 0.5, r * 0.1, r * 0.9).fillRect(r * 0.52, -r * 0.62, r * 0.1, r * 0.9);
    gr.fillPoints([new Phaser.Math.Vector2(-r * 0.14, -r * 0.5), new Phaser.Math.Vector2(r * 0.62, -r * 0.62), new Phaser.Math.Vector2(r * 0.62, -r * 0.4), new Phaser.Math.Vector2(-r * 0.14, -r * 0.28)], true);
  }
}
// ses / titreşim / müzik anahtarları: yeşil açık, gri üstü çizili kapalı. Dokununca SET değişir, onChange çağrılır.
const SET_IMG = { sfx: 'set_sound', music: 'set_music', vib: 'set_vib', notif: 'set_bell' };
export function setToggles(scene, cx, iy, ib, SET, onChange, keys = ['sfx', 'vib', 'music', 'motion']) {
  return keys.map((key, i) => {
    const x = cx + (i - (keys.length - 1) / 2) * ib * (keys.length > 3 ? 1.22 : 1.35), flag = key in SET || key === 'notif', on = flag ? !!SET[key] : true;
    const c = scene.add.container(x, iy).setSize(ib, ib).setInteractive();
    const bg = scene.add.graphics();
    bg.fillStyle(0x1a1030, 1).fillRoundedRect(-ib / 2 - 3 * D, -ib / 2 - 3 * D + 4 * D, ib + 6 * D, ib + 6 * D, ib * 0.28);
    bg.fillStyle(0xe0b450, 1).fillRoundedRect(-ib / 2 - 3 * D, -ib / 2 - 3 * D, ib + 6 * D, ib + 6 * D, ib * 0.28);
    bg.fillStyle(on ? 0x2e8a52 : 0x4a4466, 1).fillRoundedRect(-ib / 2 + 2 * D, -ib / 2 + 6 * D, ib - 4 * D, ib - 8 * D, ib * 0.22);
    bg.fillStyle(on ? 0x5fd38a : 0x6e6890, 1).fillRoundedRect(-ib / 2 + 2 * D, -ib / 2 + 2 * D, ib - 4 * D, ib - 8 * D, ib * 0.22);
    bg.fillStyle(0xffffff, 0.25).fillRoundedRect(-ib / 2 + 8 * D, -ib / 2 + 5 * D, ib - 16 * D, ib * 0.14, 5 * D);
    let tx: any = assetImage(scene, SET_IMG[key], ib * 0.7);   // Gemini ayar ikonları; hareket düğmesi kodla
    if (tx) tx.setPosition(0, -1 * D).setAlpha(on ? 1 : 0.5);
    else { tx = scene.add.graphics().setPosition(0, -2 * D).setAlpha(on ? 1 : 0.55); drawSetIcon(tx, key, ib * 0.42); }
    c.add([bg, tx]);
    if (!on) { const sl = scene.add.graphics(); sl.lineStyle(5 * D, 0xe0564a, 1).lineBetween(-ib * 0.3, ib * 0.28, ib * 0.3, -ib * 0.32); c.add(sl); }
    c.on('pointerup', () => { if (flag) SET[key] = !SET[key]; if (key === 'motion') saveSet(); onChange(key); });
    return c;
  });
}

// ---------- görev (3. yıldız) ikonları: kodla çizilir, 💎 hariç ----------
// fabrika/kazan silueti (sağ üstteki kazan göstergesiyle aynı şekil)
export function factoryShape(x0, y0, fw, fh) {
  const x1 = x0 + fw, y1 = y0 + fh, by = y0 + fh * 0.45, th = fh * 0.2, tw = fw / 3;
  const cx0 = x0 + fw * 0.07, cx1 = x0 + fw * 0.22;
  const slope = (x) => by - th * (1 - (x - x0) / tw);
  return [[x0, y1], [x0, by - th], [cx0, slope(cx0)], [cx0, y0], [cx1, y0], [cx1, slope(cx1)],
    [x0 + tw, by], [x0 + tw, by - th], [x0 + 2 * tw, by], [x0 + 2 * tw, by - th], [x1, by], [x1, y1]]
    .map(([x, y]) => new Phaser.Math.Vector2(x, y));
}
// s = ikonun boyu; (0,0) merkez. grey: başarısız görev
export function taskIcon(scene, type, x, y, s, grey = false) {
  const k: any = scene.add.container(x, y);
  k.iw = s;
  if (type === 'perfect') {   // ikon yerine kelime: mini oyundaki MÜKEMMEL ile aynı yeşil
    const t = scene.add.text(0, 0, yazi('genel.mukemmel'), { fontFamily: FONT, fontSize: Math.round(s * 0.73) + 'px', fontStyle: '700', color: grey ? '#8a8fa0' : '#7fe3a5' }).setOrigin(0.5);
    k.add(t); k.iw = t.width; return k;
  }
  if (type === 'money') {
    const t = scene.add.text(0, 0, '💎', { fontFamily: FONT, fontSize: Math.round(s * 0.9) + 'px' }).setOrigin(0.5);
    k.add(t); if (grey) t.setAlpha(0.45); return k;
  }
  const im = assetImage(scene, { cool: 'ic_thermo', pressure: 'ic_gauge', maxRep: 'ic_wrench' }[type], s * 1.15);
  if (im) { if (grey) im.setTint(0x8a8fa0); k.add(im); return k; }
  const g = scene.add.graphics(); k.add(g);
  const r = s / 2;
  if (type === 'cool') {
    const red = grey ? 0x8a8fa0 : 0xe0564a;
    g.fillStyle(0xffffff, 1).fillRoundedRect(-s * 0.13, -r, s * 0.26, s * 0.72, s * 0.13).fillCircle(0, r * 0.56, s * 0.24);
    g.fillStyle(red, 1).fillCircle(0, r * 0.56, s * 0.16).fillRect(-s * 0.05, -r * 0.2, s * 0.1, r * 0.7);
    g.lineStyle(1.5 * D, 0x0b0f1c, 0.5).lineBetween(s * 0.13, -r * 0.6, s * 0.22, -r * 0.6).lineBetween(s * 0.13, -r * 0.25, s * 0.22, -r * 0.25);
  } else if (type === 'pressure') {
    const pts = factoryShape(-r, -r, s, s);
    g.fillStyle(grey ? 0x8a8fa0 : 0x4fb0e8, 1).fillPoints(pts, true);
    g.lineStyle(1.5 * D, 0xffffff, 0.9).strokePoints(pts, true);
  } else if (type === 'maxRep') {
    const c = grey ? 0x8a8fa0 : 0xd6dbe6;
    g.lineStyle(s * 0.2, c, 1).lineBetween(-r * 0.7, r * 0.7, r * 0.2, -r * 0.2);
    g.fillStyle(c, 1).fillCircle(-r * 0.7, r * 0.7, s * 0.12).fillCircle(r * 0.38, -r * 0.38, s * 0.3);
    g.fillStyle(0x141b44, 1).fillRect(r * 0.38, -r * 0.95, s * 0.2, s * 0.32).fillCircle(r * 0.38, -r * 0.38, s * 0.09);
  }
  return k;
}
// görev yıldızı: 'run' boş altın kontur, 'done' dolu altın, 'fail' gri + kırmızı çizgi
// bedel rozeti: gri ⏱ yıldız + kırmızı çapraz çizgi (süre yıldızı yok)
export function noTimeBadge(scene, x, y, s = 16 * D) {
  const k = scene.add.container(x, y), g = scene.add.graphics();
  const st = emptyStar(scene, s * 0.62);
  if (st) k.add(st); else drawTaskStar(g, 0, 0, s * 0.62, 'grey');
  // küçük saat (çizim): beyaz kadran + iki akrep
  const r = s * 0.2, cy = s * 0.06;
  g.fillStyle(0xffffff, 1).fillCircle(0, cy, r).lineStyle(1.2 * D, 0x2a2f40, 1).strokeCircle(0, cy, r);
  g.lineBetween(0, cy, 0, cy - r * 0.7).lineBetween(0, cy, r * 0.55, cy);
  g.fillStyle(0x2a2f40, 1).fillRect(-r * 0.3, cy - r - 2 * D, r * 0.6, 1.5 * D);
  const l = scene.add.graphics().lineStyle(2 * D, 0xe0564a, 1).lineBetween(-s * 0.55, s * 0.4, s * 0.55, -s * 0.4);
  k.add([g, l]);
  return k;
}
// kazanılmamış yıldız: kazan ekranındaki yıldızla aynı görsel, soluk mor-gri; görsel yoksa null
export function emptyStar(scene, R) {
  const im = assetImage(scene, 'ic_star', R * 2.1);
  return im && paintStar(im, false);
}
export const paintStar = (im, on) => on ? im.clearTint().setAlpha(1) : im.setTint(0x6a6480).setAlpha(0.6);
// kaçan görev işareti: kırmızı çizgi, Renk körü modunda ✗
export function failMark(g, x, y, R) {
  for (const [w, c] of [[5, UI.ink], [2.5, PAL.bad]]) {   // koyu kontur, üstüne renk
    g.lineStyle(w * D, c, 1).lineBetween(x - R * 0.7, y + R * 0.6, x + R * 0.7, y - R * 0.6);
    if (PAL.cb) g.lineBetween(x - R * 0.7, y - R * 0.6, x + R * 0.7, y + R * 0.6);
  }
}
export function drawTaskStar(g, x, y, R, mode) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.45 : R;
    pts.push(new Phaser.Math.Vector2(x + Math.cos(a) * rr, y + Math.sin(a) * rr));
  }
  if (mode === 'done') { g.fillStyle(0xffd84a, 1).fillPoints(pts, true); g.lineStyle(2 * D, 0xf2b234, 1).strokePoints(pts, true); }
  else if (mode === 'grey') g.fillStyle(0x8a8fa0, 1).fillPoints(pts, true);
  else if (mode === 'fail') {
    g.fillStyle(0x6a6f80, 1).fillPoints(pts, true);
    failMark(g, x, y, R);
  } else g.lineStyle(2 * D, 0xd9a441, 1).strokePoints(pts, true);
}

// ---------- erişilebilirlik ikonları (kodla çizilir) ----------
// 🐢 Kolay: yeşil kabuk, açık yeşil baş ve ayaklar, koyu kontur; s = genişlik
export function drawTurtle(g, x, y, s) {
  const lg = 0xc8f0b8, sh = 0x2f8a4a, ol = 0x123a22, lw = Math.max(1.5 * D, s * 0.05);
  g.lineStyle(lw, ol, 1);
  [[-0.28, 0.2], [0.2, 0.2]].forEach(([dx, dy]) => g.fillStyle(lg, 1).fillEllipse(x + s * dx, y + s * dy, s * 0.2, s * 0.16).strokeEllipse(x + s * dx, y + s * dy, s * 0.2, s * 0.16));
  g.fillStyle(lg, 1).fillCircle(x + s * 0.4, y - s * 0.04, s * 0.14).strokeCircle(x + s * 0.4, y - s * 0.04, s * 0.14);
  g.fillStyle(ol, 1).fillCircle(x + s * 0.45, y - s * 0.07, s * 0.03);
  g.fillStyle(sh, 1).fillEllipse(x - s * 0.05, y, s * 0.7, s * 0.46).strokeEllipse(x - s * 0.05, y, s * 0.7, s * 0.46);
  g.lineStyle(lw * 0.8, 0x8fe0a0, 1).strokeCircle(x - s * 0.05, y - s * 0.02, s * 0.09);
  g.lineBetween(x - s * 0.36, y + s * 0.05, x - s * 0.15, y - s * 0.01).lineBetween(x + s * 0.05, y - s * 0.01, x + s * 0.26, y + s * 0.05);
}
// Renk körü: göz, gözbebeğinde mavi/turuncu/sarı noktalar
export function drawCbEye(g, x, y, s) {
  const w = s * 0.5, h = s * 0.3;
  g.fillStyle(0xffffff, 1).fillEllipse(x, y, w * 2, h * 2);
  g.lineStyle(2.5 * D, 0x1a1030, 1).strokeEllipse(x, y, w * 2, h * 2);
  g.fillStyle(0x1a1030, 1).fillCircle(x, y, h * 0.85);
  const r = h * 0.28;
  g.fillStyle(0x56b4e9, 1).fillCircle(x - r * 1.1, y + r * 0.5, r);
  g.fillStyle(0xe69f00, 1).fillCircle(x + r * 1.1, y + r * 0.5, r);
  g.fillStyle(0xf0e442, 1).fillCircle(x, y - r * 0.8, r);
}
// Solak: ipucu elinin (👆) aynalanmış hâli; container döner
// ♿ erişilebilirlik ikonu: 'easy' kaplumbağa, 'cb' göz, 'left' sol el (görsel varsa o, yoksa kod çizimi)
export function a11yIcon(scene, key, x, y, s) {
  const im = assetImage(scene, { easy: 'set_easy', cb: 'set_cb', left: 'set_left' }[key], s);
  if (im) return im.setPosition(x, y);
  if (key === 'left') return leftHandIcon(scene, x, y + 2 * D, s * 0.64);
  const g = scene.add.graphics(); (key === 'easy' ? drawTurtle : drawCbEye)(g, x, y, s); return g;
}
// 👆 öğretici el: parmak ucu (0,0)'da, el aşağıda. left: sol el (aynalı)
export function guideHandIcon(scene, x, y, s, left = false) {
  const k = scene.add.container(x, y), im = assetImage(scene, 'ic_hand', s * 1.25);
  if (im) im.setFlipY(true).setFlipX(left).setPosition((left ? -1 : 1) * im.displayWidth * 0.24, im.displayHeight * 0.47);   // görselde parmak aşağı bakar
  k.add(im || scene.add.text(0, 0, '👆', { fontFamily: FONT, fontSize: Math.round(s) + 'px' }).setOrigin(left ? 0.65 : 0.35, 0.05).setFlipX(left));
  return k;
}
export function leftHandIcon(scene, x, y, s) {
  return scene.add.text(x, y, '👆', { fontFamily: FONT, fontSize: Math.round(s) + 'px' }).setOrigin(0.5).setFlipX(true);
}
