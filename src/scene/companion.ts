// ---------- 🧑‍🔧 Eşlikçi çizimleri (tasarim/eslikci-gorselleri.md): balon portresi + isim etiketi, büyük gövde, isim kartı ----------
import { sfx } from '../audio';
import { COMP, comp, compId, fillLine } from '../data/companion';
import { META, saveMeta } from '../state';
import { D, FONT, FS, UI } from '../theme';
import { fit, creamBox, pano, txt } from '../ui';
import { avatarBadge, drawHead, porSoot, sootOverlay } from './profile';
import { assetImage } from '../assets';
import { DialogPart } from './dialog';
import { DIL, yazi } from '../dil';

// maskeli portre her karede dünya konumuna eşitlenir (kart büyüme tween'i, kayma); nesne yok olunca dinleyici kalkar
function keepMask(scene, badge) {
  const f = () => { if (!badge.scene) { scene.events.off('postupdate', f); return; } badge.syncMask(); };
  scene.events.on('postupdate', f);
  scene.events.once('shutdown', () => scene.events.off('postupdate', f));
}

// S kare portre (profil çerçevesi) + altına binen isim etiketi. guest: Nuri'nin konuk balonu (pirinç etiket)
export function compBadge(scene, x, y, S, who = compId(), o: any = {}) {
  const k: any = scene.add.container(x, y);
  const b = avatarBadge(scene, 0, 0, S, who, undefined, false, !!o.soot);
  k.add(b); keepMask(scene, b);
  let tagW = 0;
  if (o.tag !== false) {
    const t = txt(scene, 0, 0, comp(who).ben, FS.s, o.guest ? '#3a2205' : '#ffffff').setOrigin(0.5);
    fit(t, S + 40 * D);   // solda kenara 8D kalır
    const w = tagW = t.width + 18 * D, h = 24 * D, ty = S / 2 + 2 * D;
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.3).fillRoundedRect(-w / 2, ty - h / 2 + 2 * D, w, h, h / 2);
    g.fillStyle(o.guest ? 0xd9a441 : 0x1c1440, 1).fillRoundedRect(-w / 2, ty - h / 2, w, h, h / 2);
    t.setY(ty);
    k.add([g, t]);
  }
  k.badge = b;
  k.tagW = Math.max(S, tagW);
  return k;
}

// büyük gövde (Atölye ana ekranı): ayak noktası (0,0), Nuri ile aynı kutu; bir kez dokuya pişirilir
const HUMAN = {
  cirak:   { main: 0xd9661f, dark: 0xa84a12, bib: 0xf2a04a },
  tamirci: { main: 0x2f5f9e, dark: 0x1f4372, bib: 0x4f86c6 },
  tuccar:  { main: 0xeae2d0, dark: 0xbdb39c, bib: 0xf6f0e2 },
  riza:    { main: 0x8a3a22, dark: 0x5e2614, bib: 0xa8502a },
};
function drawBody(g, id, s, ox, oy, soot) {
  const X = (v) => ox + v * s, Y = (v) => oy + v * s;
  let hx = ox, hy = Y(-1.25), hs = s;
  if (id === 'nuri') {
    DialogPart.prototype.drawOwner.call(null, g, ox, hy, s, false);
  } else if (HUMAN[id]) {
    const c = HUMAN[id];
    g.fillStyle(0x000000, 0.18).fillEllipse(ox, oy, s * 1.2, s * 0.16);
    g.fillStyle(c.dark, 1).fillRoundedRect(X(-0.58), Y(-0.84), s * 1.16, s * 0.84, s * 0.3);
    g.fillStyle(c.main, 1).fillRoundedRect(X(-0.55), Y(-0.84), s * 1.1, s * 0.78, s * 0.3);
    g.fillStyle(0xffffff, 0.12).fillEllipse(X(-0.3), Y(-0.68), s * 0.3, s * 0.12);   // ışık sol üstten
    if (id === 'tuccar') {   // beyaz gömlek + koyu yelek + papyon, elinde cüzdan
      g.fillStyle(0x2a2a3a, 1).fillRoundedRect(X(-0.55), Y(-0.8), s * 0.4, s * 0.74, s * 0.2).fillRoundedRect(X(0.15), Y(-0.8), s * 0.4, s * 0.74, s * 0.2);
      g.fillStyle(0xe0b450, 1).fillCircle(X(-0.2), Y(-0.45), s * 0.035).fillCircle(X(-0.2), Y(-0.3), s * 0.035);
      g.fillStyle(0xc0392b, 1).fillTriangle(ox, Y(-0.76), X(-0.14), Y(-0.84), X(-0.14), Y(-0.68)).fillTriangle(ox, Y(-0.76), X(0.14), Y(-0.84), X(0.14), Y(-0.68)).fillCircle(ox, Y(-0.76), s * 0.04);
      g.fillStyle(0x6e3518, 1).fillRoundedRect(X(-0.78), Y(-0.36), s * 0.26, s * 0.2, s * 0.05);
      g.fillStyle(0xe0b450, 1).fillCircle(X(-0.56), Y(-0.26), s * 0.03);
    } else {   // tulum / palto önlüğü
      g.fillStyle(c.bib, 1).fillRoundedRect(X(-0.33), Y(-0.74), s * 0.66, s * 0.72, s * 0.12);
      g.fillStyle(c.dark, 1).fillRect(X(-0.33), Y(-0.84), s * 0.08, s * 0.14).fillRect(X(0.25), Y(-0.84), s * 0.08, s * 0.14);
      g.fillStyle(0xe0b450, 1).fillCircle(X(-0.22), Y(-0.64), s * 0.045).fillCircle(X(0.22), Y(-0.64), s * 0.045);
    }
    if (id === 'cirak') {   // cepte İngiliz anahtarı
      g.fillStyle(c.dark, 1).fillRoundedRect(X(-0.2), Y(-0.42), s * 0.4, s * 0.24, s * 0.05);
      g.lineStyle(s * 0.07, 0xc9ced8, 1).lineBetween(X(0.06), Y(-0.38), X(0.2), Y(-0.62));
      g.fillStyle(0xc9ced8, 1).fillCircle(X(0.22), Y(-0.65), s * 0.08);
      g.fillStyle(c.bib, 1).fillCircle(X(0.25), Y(-0.7), s * 0.035);
    } else if (id === 'tamirci') {   // omuzda kontrol lambalı alet çantası
      g.lineStyle(s * 0.05, 0x3a2a22, 1).lineBetween(X(-0.3), Y(-0.84), X(0.5), Y(-0.4));
      g.fillStyle(0x8a1f1f, 1).fillRoundedRect(X(0.36), Y(-0.5), s * 0.42, s * 0.32, s * 0.06);
      g.fillStyle(0xc0392b, 1).fillRoundedRect(X(0.36), Y(-0.5), s * 0.42, s * 0.27, s * 0.06);
      g.fillStyle(0x5fd38a, 1).fillCircle(X(0.66), Y(-0.4), s * 0.05);
      g.fillStyle(0xffffff, 0.5).fillCircle(X(0.645), Y(-0.415), s * 0.018);
    } else if (id === 'riza') {   // elinde kırmızı İngiliz anahtarı
      g.lineStyle(s * 0.09, 0xd8402e, 1).lineBetween(X(0.5), Y(-0.2), X(0.78), Y(-0.62));
      g.fillStyle(0xd8402e, 1).fillCircle(X(0.8), Y(-0.66), s * 0.11);
      g.fillStyle(c.main, 1).fillCircle(X(0.84), Y(-0.73), s * 0.05);
      g.fillStyle(0xe0b090, 1).fillCircle(X(0.52), Y(-0.24), s * 0.08);
    }
    drawHead(g, id, s, hy, false);
  } else if (id === 'auto') {   // makine çiziminin büyüğü: disk taban, silindir gövde, göz ekranı; kol sağa
    g.fillStyle(0x2a1d50, 1).fillEllipse(ox, Y(-0.08), s * 1.2, s * 0.26);
    g.fillStyle(0x46277a, 1).fillEllipse(ox, Y(-0.12), s * 1.1, s * 0.22);
    g.fillStyle(0x4f3690, 1).fillRoundedRect(X(-0.42), Y(-0.86), s * 0.84, s * 0.78, s * 0.14);
    g.fillStyle(0x6a4fb0, 1).fillRoundedRect(X(-0.38), Y(-0.86), s * 0.7, s * 0.74, s * 0.12);
    g.fillStyle(0xffffff, 0.14).fillRect(X(-0.3), Y(-0.8), s * 0.1, s * 0.6);
    g.fillStyle(0xffd84a, 1).fillCircle(ox, Y(-0.5), s * 0.08);
    g.lineStyle(s * 0.09, 0x9274d6, 1).lineBetween(X(0.4), Y(-0.6), X(0.74), Y(-0.78));
    g.fillStyle(0xd8c8ff, 1).fillCircle(X(0.78), Y(-0.8), s * 0.1);
    g.fillStyle(0x4f3690, 1).fillCircle(X(0.86), Y(-0.8), s * 0.05);
    drawHead(g, 'auto', s, hy);
  } else if (id === 'gear') {   // büyük dişli gövde, yüz, iki küçük kol ve ayak
    hs = s * 1.45; hy = Y(-0.92);
    g.fillStyle(0x2a5a6a, 1).fillRoundedRect(X(-0.36), Y(-0.3), s * 0.2, s * 0.3, s * 0.08).fillRoundedRect(X(0.16), Y(-0.3), s * 0.2, s * 0.3, s * 0.08);
    g.fillStyle(0x1c3c48, 1).fillEllipse(X(-0.28), Y(-0.02), s * 0.3, s * 0.1).fillEllipse(X(0.28), Y(-0.02), s * 0.3, s * 0.1);
    g.lineStyle(s * 0.09, 0x2a5a6a, 1).lineBetween(X(-0.74), Y(-0.9), X(-0.96), Y(-0.66)).lineBetween(X(0.74), Y(-0.9), X(0.96), Y(-0.66));
    g.fillStyle(0x8fe0ea, 1).fillCircle(X(-0.98), Y(-0.62), s * 0.08).fillCircle(X(0.98), Y(-0.62), s * 0.08);
    drawHead(g, 'gear', hs, hy);
  } else if (id === 'boiler') {   // bakır fıçı kazan: iki perçinli pirinç kuşak, üst yarıda yüz, göbekte basınç saati, kısa baca
    hy = Y(-1.02);
    g.fillStyle(0x3a2a22, 1).fillRoundedRect(X(-0.4), Y(-0.2), s * 0.2, s * 0.2, s * 0.05).fillRoundedRect(X(0.2), Y(-0.2), s * 0.2, s * 0.2, s * 0.05);
    g.fillStyle(0x6e3518, 1).fillRect(X(0.08), Y(-1.68), s * 0.22, s * 0.3);
    g.fillStyle(0x4a2410, 1).fillEllipse(X(0.19), Y(-1.68), s * 0.3, s * 0.12);
    g.fillStyle(0x8a4a22, 1).fillEllipse(X(0.02), Y(-0.8), s * 1.28, s * 1.34).fillRoundedRect(X(-0.56), Y(-0.44), s * 1.14, s * 0.26, s * 0.13);
    g.fillStyle(0xc8743a, 1).fillEllipse(ox, Y(-0.82), s * 1.22, s * 1.28).fillRoundedRect(X(-0.54), Y(-0.48), s * 1.08, s * 0.26, s * 0.13);
    g.fillStyle(0xf0a868, 0.9).fillEllipse(X(-0.3), Y(-1.18), s * 0.32, s * 0.16);
    [[-1.34, 0.86], [-0.46, 1.04]].forEach(([yy, ww]) => {
      g.fillStyle(0x9a7424, 1).fillRoundedRect(X(-ww / 2), Y(yy) + s * 0.02, s * ww, s * 0.11, s * 0.05);
      g.fillStyle(0xd9a441, 1).fillRoundedRect(X(-ww / 2), Y(yy), s * ww, s * 0.1, s * 0.05);
      for (let i = -2; i <= 2; i++) g.fillStyle(0x8a6a1a, 1).fillCircle(ox + i * s * ww * 0.2, Y(yy) + s * 0.05, s * 0.025);
    });
    g.fillStyle(0x2a1d17, 1).fillCircle(X(-0.17), hy, s * 0.05).fillCircle(X(0.17), hy, s * 0.05);
    g.fillStyle(0xe0564a, 0.55).fillCircle(X(-0.32), hy + s * 0.12, s * 0.09).fillCircle(X(0.32), hy + s * 0.12, s * 0.09);
    g.lineStyle(Math.max(2, s * 0.04), 0x2a1d17, 1).beginPath().arc(ox, hy + s * 0.08, s * 0.11, 0.25, Math.PI - 0.25).strokePath();
    const gr = 14 * D, gy = Y(-0.6);   // 28D basınç saati
    g.fillStyle(0x2a1d17, 1).fillCircle(ox, gy, gr + 2 * D).fillStyle(0xf6ecdb, 1).fillCircle(ox, gy, gr);
    g.lineStyle(2 * D, 0x2a1d17, 1).lineBetween(ox, gy, ox + gr * 0.6, gy - gr * 0.5);
    g.fillStyle(0xe0564a, 1).fillCircle(ox, gy, 2.5 * D);
  } else if (id === 'cat') {   // tezgâhta oturan kedi, başında baret
    hy = Y(-1.0);
    g.lineStyle(s * 0.12, 0xc8742c, 1).beginPath().arc(X(0.48), Y(-0.32), s * 0.24, -Math.PI * 0.4, Math.PI * 0.6).strokePath();
    g.fillStyle(0xc8742c, 1).fillEllipse(ox, Y(-0.36), s * 1.0, s * 0.74);
    g.fillStyle(0xe08a3c, 1).fillEllipse(X(-0.02), Y(-0.38), s * 0.94, s * 0.68);
    g.fillStyle(0xfff2d8, 1).fillEllipse(ox, Y(-0.3), s * 0.46, s * 0.46).fillEllipse(X(-0.2), Y(-0.04), s * 0.24, s * 0.12).fillEllipse(X(0.2), Y(-0.04), s * 0.24, s * 0.12);
    drawHead(g, 'cat', s, hy);
  }
  if (soot) sootOverlay(g, hs === s ? s : hs * 0.8, id, hx, hy, id !== 'gear' && id !== 'boiler');
}
// S = Nuri'nin bugünkü ölçeği (genişlik S, kafa merkezi ayaktan 1.25S yukarıda); dokunulabilir resim döner
export function drawCompanion(scene, id, S, soot = false) {
  const key = `comp_${id}_${Math.round(S)}_${soot ? 1 : 0}`;
  const w = Math.ceil(S * 2.4), h = Math.ceil(S * 2.6), ox = w / 2, oy = h - 2;
  const src: any = scene.textures.exists(key) ? null : assetImage(scene, (soot ? 'por_' : 'body_') + id, S);
  if (src) {   // Gemini görseli. Atölye'de belden kesik gövde: kesik kenarın 8D'si tezgâhın arkasında (dokuya girmez); isli halde alt kenarı yuvarlak portre
    const cut = soot ? 0 : 8 * D, k = Math.min(1.95 * S / src.height, 1.85 * S / src.width);
    src.setScale(k).setPosition(ox, oy + cut - src.displayHeight / 2);
    const rt = scene.make.renderTexture({ width: w, height: h }, false);
    rt.draw(src);
    if (soot) { const g = scene.make.graphics({ add: false } as any); porSoot(g, id, S * 0.95, ox, src.y - src.displayHeight * 0.1, true); rt.draw(g); g.destroy(); }
    if (!soot) rt.erase(scene.make.graphics({ add: false } as any).fillStyle(0xffffff, 1).fillRect(0, oy, w, h - oy + 1));
    rt.saveTexture(key); src.destroy();
  } else if (!scene.textures.exists(key)) {
    const g = scene.make.graphics({ add: false } as any);
    drawBody(g, id, S, 0, 0, soot);   // ayak noktası (0,0); kafa çizimleri x=0'a göre
    const rt = scene.make.renderTexture({ width: w, height: h }, false);
    rt.draw(g, ox, oy); rt.saveTexture(key); g.destroy();
  }
  const im: any = scene.add.image(0, 0, key).setOrigin(0.5, oy / h);
  im.topH = S * 1.85;   // ayaktan kafa üstüne (balon buraya)
  return im;
}
// 1.5 sn'lik kısa konuşma balonu: ucu (x, y) noktasında, ekranın içinde kalır
// minY: balonun üstü buradan yukarı çıkmaz (üst bar)
// face: konuşan sahnede yoksa balonda portresi ve adı görünür
export function companionSay(scene, x, y, who = compId(), face = false, minY = 0) {
  if (scene.sayBub && scene.sayBub.scene) scene.sayBub.destroy();
  const t = txt(scene, 0, 0, COMP[who] ? COMP[who].win : '', FS.l, '#3a2205').setOrigin(0.5);
  const badge = face ? compBadge(scene, 0, 0, 46 * D, who) : null, fw = badge ? Math.max(64 * D, badge.tagW + 8 * D) : 0, bw = t.width + 28 * D + fw, bh = face ? 72 * D : 40 * D, W = scene.scale.width, dx = Math.max(bw / 2 + 8 * D, Math.min(W - bw / 2 - 8 * D, x)) - x;
  y = Math.max(y, minY + bh + 14 * D);
  const bub = scene.sayBub = scene.add.container(x, y).setDepth(40), g = scene.add.graphics();
  g.fillStyle(0x000000, 0.25).fillRoundedRect(dx - bw / 2, -bh - 10 * D + 3 * D, bw, bh, 14 * D);
  g.fillStyle(0xf3ead8, 1).fillRoundedRect(dx - bw / 2, -bh - 10 * D, bw, bh, 14 * D).fillTriangle(-9 * D, -11 * D, 9 * D, -11 * D, 0, 0);
  t.setPosition(dx + fw / 2, -bh / 2 - 10 * D);
  bub.add([g, t]);
  if (badge) bub.add(badge.setPosition(dx - bw / 2 + 8 * D + badge.tagW / 2, -bh / 2 - 15 * D));
  scene.time.delayedCall(1500, () => { if (bub.scene) bub.destroy(); });
}
// dokununca kazanma ünlemi; tek seferlik küçük pop (0.95 → 1)
export function companionTap(scene, img, who = compId()) {
  img.setInteractive({ useHandCursor: true });
  img.on('pointerup', () => {
    sfx.tap();
    const bd = img.getBounds(); companionSay(scene, bd.centerX, bd.bottom - (img.topH || bd.height) + 4 * D, who);
    img.setScale(0.95); scene.tweens.add({ targets: img, scale: 1, duration: 140, ease: 'Back.out' });
  });
}

// ---------- L2 isim kartı (bir kez; X = geç) ----------
let INP: any = null;
function dropInput() { const el = INP; INP = null; if (el && el.parentNode) el.remove(); }
export function askName(scene, done) {
  META.nameAsked = true; saveMeta();
  const who = compId();
  let val = '';
  let el: any = null, zone: any = null, cnt: any = null, ph: any = null, vt: any = null, onVV = null;
  const finish = (save) => {
    if (onVV && window.visualViewport) window.visualViewport.removeEventListener('resize', onVV);
    dropInput();
    if (save && val) { META.profile = META.profile || {}; META.profile.name = val; saveMeta(); }
    if (P.scene) P.destroy();
    done(save && !!val);
  };
  const P: any = pano(scene, {
    title: comp(who).ben, w: Math.min(scene.W * 0.92, 360 * D), depth: 320,
    onClose: () => { sfx.tap(); finish(false); },
    primary: { label: yazi('genel.tamam'), kind: 'go', onTap: () => { if (!val) { sfx.bad(); return; } sfx.pick(); finish(true); } },
    build: (b, y, pw) => {
      const iw = pw - 32 * D, x0 = -iw / 2, bh = 120 * D;
      b.add(creamBox(scene, x0, y, iw, bh));
      const av = compBadge(scene, x0 + 12 * D + 48 * D, y + bh / 2, 96 * D, who, { tag: false }); b.add(av);
      b.add(fit(txt(scene, x0 + 120 * D + (iw - 120 * D) / 2, y + bh / 2, yazi('isim.soru'), DIL === 'tr' ? FS.h : 26 * D, '#3a2205').setOrigin(0.5), iw - 136 * D, 2));
      y += bh + 14 * D;
      const fh = 56 * D, g = scene.add.graphics();
      g.fillStyle(0x1c1440, 1).fillRoundedRect(x0 - 2 * D, y - 2 * D, iw + 4 * D, fh + 4 * D, 16 * D);
      g.fillStyle(0xffffff, 1).fillRoundedRect(x0, y, iw, fh, 14 * D);
      b.add(g);
      ph = txt(scene, 0, y + fh / 2, yazi('isim.varsayilan'), FS.l, '#9a95a8').setOrigin(0.5); b.add(ph);
      vt = txt(scene, 0, y + fh / 2, '', FS.l, '#3a2205').setOrigin(0.5); b.add(vt);
      zone = scene.add.zone(0, y + fh / 2, iw, fh).setInteractive(); b.add(zone);
      zone.on('pointerup', () => openInput());
      y += fh + 6 * D;
      cnt = txt(scene, x0 + iw - 4 * D, y, '0/12', FS.s, '#ffffff').setOrigin(1, 0).setAlpha(0.8); b.add(cnt);
      return y + 18 * D;
    },
  });
  const refresh = () => {
    vt.setText(val); ph.setVisible(!val); cnt.setText(`${val.length}/12`);
    if (P.btn) P.btn.setAlpha(val ? 1 : 0.5);
  };
  // DOM giriş alanı Phaser alanının üstüne oturur (profildeki isim girişiyle aynı görünüm)
  const place = () => {
    if (!el || !zone) return;
    const cv = scene.game.canvas.getBoundingClientRect(), m = zone.getWorldTransformMatrix(), sx = cv.width / scene.scale.width, sy = cv.height / scene.scale.height, sc = P.body.scaleX;
    Object.assign(el.style, { left: (cv.left + (m.tx - zone.width * sc / 2) * sx) + 'px', top: (cv.top + (m.ty - zone.height * sc / 2) * sy) + 'px', width: (zone.width * sc * sx) + 'px', height: (zone.height * sc * sy) + 'px', font: `700 ${Math.round(FS.l * sy)}px Fredoka, sans-serif` });
  };
  const openInput = () => {
    if (el) { el.focus(); return; }
    el = document.createElement('input'); INP = el;
    el.maxLength = 12; el.value = val; el.placeholder = yazi('isim.varsayilan'); el.setAttribute('aria-label', yazi('isim.etiket'));
    Object.assign(el.style, { position: 'fixed', color: '#3a2205', background: '#ffffff', border: '2px solid #1c1440', borderRadius: '14px', padding: '0 12px', boxSizing: 'border-box', zIndex: '50', outline: 'none', textAlign: 'center' });
    place(); document.body.appendChild(el);
    vt.setVisible(false); ph.setVisible(false);
    el.addEventListener('input', () => { val = el.value.trim().slice(0, 12); cnt.setText(`${val.length}/12`); if (P.btn) P.btn.setAlpha(val ? 1 : 0.5); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') el.blur(); });
    el.addEventListener('blur', () => { const e0 = el; el = null; if (INP === e0) dropInput(); vt.setVisible(true); refresh(); P.body.y = y0; });
    el.focus();
  };
  // klavye açılınca kart görünür alanın üst üçte birine kayar
  const y0 = P.body.y;
  if (window.visualViewport) {
    onVV = () => {
      const vv = window.visualViewport, kb = vv.height < window.innerHeight * 0.85;
      const cv = scene.game.canvas.getBoundingClientRect(), sy = cv.height / scene.scale.height;
      P.body.y = kb ? vv.offsetTop / sy + 40 * D : y0;   // kurdele görünür, giriş alanı görünür alanın üst üçte birinde
      place();
    };
    window.visualViewport.addEventListener('resize', onVV);
  }
  refresh();
  return P;
}
// isim kaydedilince eşlikçi hemen isimle hitap eder
export const NAME_HELLO = yazi('isim.merhaba');
export { fillLine };
