// ---------- 👤 Profil: kodla çizilmiş portreler, çerçeveler, isim (tasarim/sade-tasarim/03 §3d) ----------
// Kayıt: META.profile = { avatar, frame, name }
import Phaser from 'phaser';
import { sfx } from '../audio';
import { assetImage } from '../assets';
import { LEVELS, NLEV } from '../data/levels';
import { BOSS } from '../data/rules';
import { META, saveMeta } from '../state';
import { D, FONT, FS, UI } from '../theme';
import { DialogPart } from './dialog';
import { card, creamBox, hideTip, icon, pano, pill, tip, txt } from '../ui';
import { yazi } from '../dil';
import { cleanName } from '../data/companion';

const owner = (g, x, y, s) => DialogPart.prototype.drawOwner.call(null, g, x, y, s);
const totalStars = () => (META.stars || []).reduce((a, b) => a + (b || 0), 0);
const passed = (n) => (META.stars[n] || 0) > 0;
const allHard = () => LEVELS.slice(0, NLEV).every((L, i) => !(L.hard || BOSS[i]) || passed(i));
// resimler: açılma koşulu ve kilitli hapı
export const AVATARS = [
  { id: 'nuri',    name: yazi('kisi.nuri.ad'),     ok: () => true },
  { id: 'cirak',   name: yazi('kisi.cirak.ad'),         ok: () => true },
  { id: 'tamirci', name: yazi('kisi.tamirci.ad'),  ok: () => !!(META.eng && META.eng.tamirci), lock: '🔧', hint: yazi('profil.ustalardaAc') },
  { id: 'tuccar',  name: yazi('kisi.tuccar.ad'),        ok: () => !!(META.eng && META.eng.tuccar), lock: '💎', hint: yazi('profil.ustalardaAc') },
  { id: 'auto',    name: yazi('kisi.otomaton.ad'),      ok: () => passed(18), lock: yazi('genel.lvBitisik', { n: 19 }), hint: yazi('profil.level19') },
  { id: 'gear',    name: yazi('kisi.disli.ad'),         ok: () => totalStars() >= 30, lock: '★30', hint: yazi('profil.yildizTopla', { n: 30 }) },
  { id: 'boiler',  name: yazi('kisi.kazan.ad'),         ok: () => totalStars() >= 60, lock: '★60', hint: yazi('profil.yildizTopla', { n: 60 }) },
  { id: 'cat',     name: yazi('kisi.kedi.ad'), ok: () => passed(9), lock: yazi('genel.lvBitisik', { n: 10 }), hint: yazi('profil.level10') },
  { id: 'riza',    name: yazi('kisi.riza.ad'),    ok: () => passed(29), lock: yazi('genel.lvBitisik', { n: 30 }), hint: yazi('profil.level30') },
];
export const FRAMES = [
  { id: 'copper',   name: yazi('cerceve.bakir'),    ok: () => true, c: [0xb8733a, 0x7a4520] },
  { id: 'chrome',   name: yazi('cerceve.krom'),     ok: () => totalStars() >= 20, lock: '★20', hint: yazi('profil.yildizTopla', { n: 20 }), c: [0xc9d2de, 0x7e8aa0] },
  { id: 'gold',     name: yazi('cerceve.altin'),    ok: () => totalStars() >= 45, lock: '★45', hint: yazi('profil.yildizTopla', { n: 45 }), c: [0xffd84a, 0xb88a12] },
  { id: 'festival', name: yazi('cerceve.festival'), ok: () => ((META.daily && META.daily.maxStreak) || 0) >= 7, lock: '🔥7', hint: yazi('cerceve.festival.sart', { n: 7 }), c: [0x6a3fa0, 0xffd84a] },
  { id: 'hard',     name: yazi('cerceve.zor'), ok: () => allHard(), lock: '☠', hint: yazi('cerceve.zor.sart'), c: [0xa8303a, 0x5a1a24] },
];
export function profile() {
  META.profile = META.profile || {};
  const p = META.profile; p.avatar = p.avatar || 'nuri'; p.frame = p.frame || 'copper'; p.name = cleanName(p.name);
  return p;
}

// portrenin kafası (ve insanlarda omuz): drawPortrait ve büyük eşlikçi gövdesi aynı kafayı kullanır; merkez x=0
export function drawHead(g, id, s, y, withBody = true) {
  const face = (skin = 0xf2c39b, shade = 0xd9a37c) => { g.fillStyle(shade, 1).fillCircle(0, y + s * 0.05, s * 0.46).fillStyle(skin, 1).fillCircle(0, y, s * 0.45); g.fillStyle(0xe99a86, 0.6).fillCircle(-s * 0.26, y + s * 0.1, s * 0.09).fillCircle(s * 0.26, y + s * 0.1, s * 0.09); };
  const eyes = (c = 0x2a1d17) => g.fillStyle(c, 1).fillCircle(-s * 0.15, y - s * 0.02, s * 0.045).fillCircle(s * 0.15, y - s * 0.02, s * 0.045);
  const body = (c) => withBody && g.fillStyle(c, 1).fillRoundedRect(-s * 0.6, y + s * 0.42, s * 1.2, s * 0.8, s * 0.3);
  if (id === 'nuri') owner(g, 0, y, s);
  else if (id === 'cirak') { body(0x3a6aa0); face(); eyes(); g.fillStyle(0xc0392b, 1).fillEllipse(0, y - s * 0.3, s * 0.95, s * 0.38).fillEllipse(-s * 0.2, y - s * 0.17, s * 0.7, s * 0.14); g.fillStyle(0xb5645a, 1).fillEllipse(0, y + s * 0.22, s * 0.18, s * 0.06); }
  else if (id === 'tamirci') { body(0x2e8a52); face(); g.fillStyle(0xff8a3c, 1).fillEllipse(0, y - s * 0.32, s * 0.98, s * 0.4); g.fillStyle(0x2a2a34, 1).fillRect(-s * 0.42, y - s * 0.1, s * 0.84, s * 0.12); g.fillStyle(0x8fe0ff, 1).fillCircle(-s * 0.16, y - s * 0.04, s * 0.11).fillCircle(s * 0.16, y - s * 0.04, s * 0.11); g.fillStyle(0x5a4a42, 1).fillEllipse(0, y + s * 0.2, s * 0.4, s * 0.1); }
  else if (id === 'tuccar') { body(0x8a6a1a); face(); eyes(); g.fillStyle(0x1c1440, 1).fillRect(-s * 0.3, y - s * 0.9, s * 0.6, s * 0.55).fillEllipse(0, y - s * 0.36, s * 1.0, s * 0.16); g.fillStyle(0xe0b450, 1).fillRect(-s * 0.3, y - s * 0.5, s * 0.6, s * 0.08); g.lineStyle(2 * D, 0xe0b450, 1).strokeCircle(s * 0.15, y - s * 0.02, s * 0.1); g.fillStyle(0x3a2a22, 1).fillEllipse(-s * 0.1, y + s * 0.16, s * 0.24, s * 0.06).fillEllipse(s * 0.1, y + s * 0.16, s * 0.24, s * 0.06); }
  else if (id === 'auto') { g.fillStyle(0x6a4fb0, 1).fillRoundedRect(-s * 0.48, y - s * 0.42, s * 0.96, s * 0.9, s * 0.2); g.fillStyle(0x9274d6, 1).fillRoundedRect(-s * 0.42, y - s * 0.38, s * 0.84, s * 0.7, s * 0.16); g.fillStyle(0x1c1440, 1).fillRoundedRect(-s * 0.32, y - s * 0.16, s * 0.64, s * 0.26, s * 0.13); g.fillStyle(0x4fd6e0, 1).fillCircle(0, y - s * 0.03, s * 0.09); g.lineStyle(3 * D, 0xd8c8ff, 1).lineBetween(0, y - s * 0.42, 0, y - s * 0.62); g.fillStyle(0xffd84a, 1).fillCircle(0, y - s * 0.66, s * 0.07); }
  else if (id === 'gear') { const pts = []; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, rr = i % 4 < 2 ? s * 0.55 : s * 0.46; pts.push(new Phaser.Math.Vector2(Math.cos(a) * rr, y + Math.sin(a) * rr)); } g.fillStyle(0x3f97a8, 1).fillPoints(pts, true); g.fillStyle(0x8fe0ea, 1).fillCircle(0, y, s * 0.38); eyes(); g.lineStyle(2.5 * D, 0x2a1d17, 1).beginPath().arc(0, y + s * 0.08, s * 0.14, 0.2, Math.PI - 0.2).strokePath(); }
  else if (id === 'boiler') { g.fillStyle(0x6e3518, 1).fillRect(s * 0.05, y - s * 0.72, s * 0.2, s * 0.32); g.fillStyle(0x8a4a22, 1).fillEllipse(s * 0.02, y + s * 0.06, s * 1.0, s * 1.0); g.fillStyle(0xc8743a, 1).fillEllipse(0, y + s * 0.04, s * 0.96, s * 0.96); g.fillStyle(0xd9a441, 1).fillRect(-s * 0.36, y - s * 0.34, s * 0.72, s * 0.08); g.fillStyle(0xf0a868, 0.9).fillEllipse(-s * 0.22, y - s * 0.16, s * 0.24, s * 0.1); eyes(); g.fillStyle(0xe0564a, 0.8).fillCircle(-s * 0.28, y + s * 0.12, s * 0.1).fillCircle(s * 0.28, y + s * 0.12, s * 0.1); g.lineStyle(2.5 * D, 0x2a1d17, 1).beginPath().arc(0, y + s * 0.1, s * 0.12, 0.2, Math.PI - 0.2).strokePath(); }
  else if (id === 'cat') { g.fillStyle(0xe08a3c, 1).fillTriangle(-s * 0.45, y - s * 0.1, -s * 0.3, y - s * 0.55, -s * 0.1, y - s * 0.3).fillTriangle(s * 0.45, y - s * 0.1, s * 0.3, y - s * 0.55, s * 0.1, y - s * 0.3).fillCircle(0, y + s * 0.05, s * 0.44); g.fillStyle(0xfff2d8, 1).fillEllipse(0, y + s * 0.2, s * 0.5, s * 0.3); g.fillStyle(0x2a1d17, 1).fillEllipse(-s * 0.16, y - s * 0.02, s * 0.08, s * 0.12).fillEllipse(s * 0.16, y - s * 0.02, s * 0.08, s * 0.12).fillTriangle(-s * 0.05, y + s * 0.1, s * 0.05, y + s * 0.1, 0, y + s * 0.16); g.fillStyle(0xffc23d, 1).fillEllipse(0, y - s * 0.38, s * 0.86, s * 0.36).fillRect(-s * 0.55, y - s * 0.3, s * 1.1, s * 0.07); }
  else if (id === 'riza') { body(0x8a3a22); face(0xe0b090, 0xc0906a); g.fillStyle(0x9a3a22, 1).fillEllipse(0, y - s * 0.3, s * 1.0, s * 0.42).fillEllipse(s * 0.2, y - s * 0.18, s * 0.7, s * 0.14); g.fillStyle(0x2a1d17, 1).fillRect(-s * 0.26, y - s * 0.14, s * 0.16, s * 0.04).fillRect(s * 0.1, y - s * 0.14, s * 0.16, s * 0.04); eyes(); g.fillStyle(0x8a4a2a, 1).fillEllipse(-s * 0.12, y + s * 0.17, s * 0.3, s * 0.1).fillEllipse(s * 0.12, y + s * 0.17, s * 0.3, s * 0.1); g.fillStyle(0xb06a3a, 0.7).fillCircle(s * 0.3, y - s * 0.25, s * 0.06).fillCircle(-s * 0.2, y + s * 0.3, s * 0.05); }
}
// 💥 isli varyant (portre ve büyük gövde ortak; tasarim/eslikci-gorselleri.md §2): s = kafa ölçeği, (hx, hy) kafa merkezi
export function sootOverlay(g, s, id, hx, hy, body = true) {
  g.fillStyle(0x8a8a96, 1);   // başın üstünde duman bulutu (portrede 1, büyük gövdede 2)
  const up = body ? 4 * D : 0;   // bulutlar başın hemen üstünde (duman karakterden çıksın)
  (body ? [[-0.34, -0.64], [0.2, -0.68]] : [[0.1, -0.62]]).forEach(([dx, dy]) => g.fillCircle(hx + dx * s, hy + dy * s - up, s * 0.09).fillCircle(hx + (dx + 0.1) * s, hy + (dy - 0.04) * s - up, s * 0.11).fillCircle(hx + (dx + 0.2) * s, hy + dy * s - up, s * 0.08));
  if (id === 'auto') {   // Otomaton: göz ekranında x x, leke yok
    g.lineStyle(Math.max(2, s * 0.05), 0xff6a5a, 1);
    [-0.14, 0.14].forEach(dx => { const cx = hx + dx * s, cy = hy - 0.03 * s, r = s * 0.06; g.lineBetween(cx - r, cy - r, cx + r, cy + r).lineBetween(cx + r, cy - r, cx - r, cy + r); });
    return;
  }
  g.fillStyle(0x2a2a33, body ? 0.55 : 0.65);
  if (!body) { g.fillCircle(hx - 0.24 * s, hy + 0.06 * s, 0.14 * s).fillCircle(hx + 0.22 * s, hy - 0.12 * s, 0.11 * s); return; }   // portre boyunda: 2 büyük leke + 1 bulut
  g.fillCircle(hx - 0.28 * s, hy - 0.02 * s, 0.08 * s).fillCircle(hx + 0.24 * s, hy + 0.2 * s, 0.07 * s).fillCircle(hx + 0.06 * s, hy - 0.17 * s, 0.05 * s);
  if (body) g.fillCircle(hx + 0.2 * s, hy + 0.8 * s, 0.1 * s).fillCircle(hx - 0.25 * s, hy + 1.0 * s, 0.07 * s);
}
// Gemini portreleri (por_<id>): hw = başın görsel genişliğine oranı, fy = yüz merkezinin görsel boyuna oranı, w = kutuya göre en fazla genişlik
const POR = { nuri: [0.8, 0.4], cirak: [0.92, 0.42], tamirci: [0.78, 0.38], tuccar: [0.86, 0.5], auto: [0.86, 0.36], gear: [0.84, 0.5], boiler: [0.82, 0.58], cat: [0.84, 0.5], riza: [0.82, 0.4] };
// baş kutunun ~%70'i, yüz merkezi %42'de; omuz alttan taşar (tasarım ajanı). Üst kenar kutudan en fazla %6 taşar (silindir şapka, baca)
function porImage(scene, id, S, soot) {
  const im: any = assetImage(scene, 'por_' + id, S); if (!im) return null;
  const [hw, fy] = POR[id] || [0.82, 0.42], w = S * 0.7 / hw; im.setScale(w / im.width);
  const h = im.displayHeight; let top = -S / 2 + S * 0.42 - h * fy; top = Math.max(top, -S * 0.56); im.setY(top + h / 2);
  const out = [im];
  if (soot) { const g = scene.add.graphics(); porSoot(g, id, S * 0.62, 0, top + h * fy, false); out.push(g); }
  return out;
}
// görselin üstüne is: Otomaton'da ekran karartılıp x x gözler
export function porSoot(g, id, s, hx, hy, body) {
  if (id === 'auto') g.fillStyle(0x14101f, 1).fillRoundedRect(hx - s * 0.34, hy - s * 0.16, s * 0.66, s * 0.28, s * 0.1);
  sootOverlay(g, s, id, hx, hy, body);
}
// portre (S kare içine): koyu zemin + yüz
export function drawPortrait(scene, id, S, grey = false, soot = false) {
  const k = scene.add.container(0, 0), g = scene.add.graphics(), s = S * 0.62, y = S * 0.06;
  k.add(g);
  const bgc = { nuri: 0x5b3fa0, cirak: 0x3a6aa0, tamirci: 0x2e7a52, tuccar: 0x8a6a1a, auto: 0x46277a, gear: 0x2a5a6a, boiler: 0x7a3a2a, cat: 0x4a5a2a, riza: 0x6a2a2a }[id] || UI.panel;
  g.fillStyle(grey ? 0x3a3a4a : bgc, 1).fillRect(-S / 2, -S / 2, S, S);
  g.fillStyle(0xffffff, 0.08).fillCircle(0, -S * 0.1, S * 0.4);
  const pic = porImage(scene, id, S, soot);
  if (pic) k.add(pic);
  else { drawHead(g, id, s, y); if (soot) sootOverlay(g, s, id, 0, y, false); }
  if (grey) { const m = scene.add.graphics(); m.fillStyle(0x2a2a38, 0.72).fillRect(-S / 2, -S / 2, S, S); k.add(m); }
  // portre kare dışına taşmasın
  const mk = scene.make.graphics({ add: false } as any); k.maskG = mk;
  return k;
}
// çerçeveli profil resmi (S kare, köşe S*0.25); setPos ile maskeyi taşır
export function avatarBadge(scene, x, y, S, avatar?, frame?, grey = false, soot = false) {
  const p = profile(), a = avatar || p.avatar, f = FRAMES.find(F => F.id === (frame || p.frame)) || FRAMES[0];
  const k: any = scene.add.container(x, y), r = S * 0.25, fim = assetImage(scene, 'frame_' + f.id, S * 1.08), b = fim ? S * 0.12 : Math.max(3 * D, S * 0.07);
  const g = scene.add.graphics();
  if (!fim) g.fillStyle(UI.ink, 1).fillRoundedRect(-S / 2, -S / 2 + 3 * D, S, S, r);
  if (!fim) g.fillStyle(f.c[1], 1).fillRoundedRect(-S / 2, -S / 2, S, S, r).fillStyle(f.c[0], 1).fillRoundedRect(-S / 2, -S / 2, S, S - 2 * D, r);
  k.add(g);
  const por = drawPortrait(scene, a, S - b * 2, grey, soot);
  k.add(por);
  const mk = scene.make.graphics({ add: false } as any);
  const sync = () => { const m = k.getWorldTransformMatrix(); mk.clear().fillStyle(0xffffff).fillRoundedRect(m.tx - (S / 2 - b) * m.scaleX, m.ty - (S / 2 - b) * m.scaleY, (S - b * 2) * m.scaleX, (S - b * 2) * m.scaleY, (r - b * 0.6) * m.scaleX); };
  sync(); por.setMask(mk.createGeometryMask());
  k.syncMask = sync;
  if (fim) { k.add(fim); return k; }   // Gemini çerçevesi portrenin üstüne biner
  if (f.id === 'festival') { const d = scene.add.graphics(); [0xff7ab8, 0x4fd6e0, 0x5fd38a, 0xffd84a].forEach((c, i) => d.fillStyle(c, 1).fillCircle((i % 2 ? 1 : -1) * (S / 2 - b / 2), (i < 2 ? -1 : 1) * (S / 2 - b / 2), b * 0.5)); k.add(d); }
  if (f.id === 'hard') { const sk = icon(scene, 'skull', S * 0.2); sk.setPosition(0, -S / 2 + b / 2); k.add(sk); }
  return k;
}
// kalem rozeti (düzenlenebilir)
export function pencil(scene, x, y, s) {
  const k = scene.add.container(x, y), g = scene.add.graphics(), im = assetImage(scene, 'ic_pencil', s * 1.3);
  if (im) { k.add([g, im]); return k; }
  g.fillStyle(UI.ink, 1).fillCircle(0, 0, s * 0.62).fillStyle(UI.alt, 1).fillCircle(0, 0, s * 0.5);
  g.setAngle(0);
  const p = scene.add.graphics(); p.fillStyle(0xffffff, 1).fillRect(-s * 0.08, -s * 0.32, s * 0.16, s * 0.46).fillTriangle(-s * 0.08, s * 0.14, s * 0.08, s * 0.14, 0, s * 0.3); p.fillStyle(UI.ink, 1).fillRect(-s * 0.08, -s * 0.32, s * 0.16, s * 0.08); p.setAngle(45);
  k.add([g, p]);
  return k;
}

// Profil penceresi (Pano). scene = Menu
export function openProfile(scene, tab = 'avatar', draft?) {
  const p = profile(), dr = draft || { avatar: p.avatar, frame: p.frame, name: p.name };
  if (scene.popup) scene.popup.destroy();
  const changed = dr.avatar !== p.avatar || dr.frame !== p.frame || dr.name !== p.name;
  let nameBox = null;
  const reopen = (t) => { removeInput(); hideTip(); openProfile(scene, t, dr); };
  const P = pano(scene, {
    title: yazi('profil.baslik'), w: Math.min(scene.W * 0.94, 380 * D), noAnim: !!draft,
    onClose: () => { removeInput(); scene.popup = null; scene.scene.restart({ tab: scene.tab }); },
    primary: { label: yazi('profil.kaydet'), kind: changed ? 'go' : 'off', onTap: () => {
      if (!changed) { sfx.bad(); return; }
      Object.assign(p, dr); saveMeta(); removeInput(); sfx.pick(); scene.popup = null; scene.scene.restart({ tab: scene.tab });
    } },
    build: (b, y, pw) => {
      const iw = pw - 32 * D, x0 = -iw / 2;
      // kimlik satırı: büyük resim + isim kutusu + istatistik hapları
      const av = avatarBadge(scene, x0 + 44 * D, y + 44 * D, 88 * D, dr.avatar, dr.frame); b.add(av);
      const nx = x0 + 100 * D, nw = iw - 100 * D, nh = 40 * D;
      b.add(creamBox(scene, nx, y + 4 * D, nw, nh));
      const nt = txt(scene, nx + 12 * D, y + 4 * D + nh / 2, dr.name || yazi('isim.varsayilan'), FS.l, UI.dark).setOrigin(0, 0.5); b.add(nt);
      const pe = pencil(scene, nx + nw - 18 * D, y + 4 * D + nh / 2, 24 * D); b.add(pe);
      const nz = scene.add.zone(nx + nw / 2, y + 4 * D + nh / 2, nw, nh).setInteractive(); b.add(nz);
      nameBox = { nt, nz };
      nz.on('pointerup', () => editName(scene, nz, dr, (v) => { dr.name = v; reopen(tab); }));
      const best = (META.unlocked || 0) + 1, streak = (META.daily && META.daily.maxStreak) || 0;
      const sp = [pill(scene, 0, 0, 'star', totalStars(), { h: 30 * D, size: FS.s }), pill(scene, 0, 0, null, yazi('genel.lv', { n: best }), { h: 30 * D, size: FS.s }), pill(scene, 0, 0, null, `🔥 ${streak}`, { h: 30 * D, size: FS.s })];
      let px = nx; sp.forEach(q => { q.setPosition(px + q.pw / 2, y + 68 * D); b.add(q); px += q.pw + 6 * D; });
      y += 96 * D;
      // sekmeler: Resim / Çerçeve
      const tw = iw / 2 - 4 * D;
      [['avatar', yazi('profil.resim')], ['frame', yazi('profil.cerceve')]].forEach(([id, lb], i) => {
        const on = tab === id, x = x0 + i * (tw + 8 * D) + tw / 2, g = scene.add.graphics();
        g.fillStyle(on ? UI.ribbonLo : UI.ink, 1).fillRoundedRect(x - tw / 2, y + 3 * D, tw, 40 * D, 20 * D);
        g.fillStyle(on ? UI.ribbon : UI.ink, on ? 1 : 0.8).fillRoundedRect(x - tw / 2, y, tw, 40 * D, 20 * D);
        b.add([g, txt(scene, x, y + 20 * D, lb, FS.l).setOrigin(0.5)]);
        const z = scene.add.zone(x, y + 20 * D, tw, 40 * D).setInteractive(); b.add(z);
        z.on('pointerup', () => { if (!on) { sfx.tap(); reopen(id); } });
      });
      y += 56 * D;
      // ızgara: 3 sütun kare kartlar
      // kart: genişlik cs, portre cs*0.8 (kartın üst kısmında ortalı), altta hap için 22D+ boşluk
      const list = tab === 'avatar' ? AVATARS : FRAMES, cs = Math.min(88 * D, (iw - 24 * D) / 3), gap = (iw - cs * 3) / 2;
      const ps = cs * 0.8, ch = ps + 40 * D;
      list.forEach((it: any, i) => {
        const cx = x0 + (i % 3) * (cs + gap) + cs / 2, cy = y + Math.floor(i / 3) * (ch + 12 * D) + ch / 2, ok = it.ok();
        const sel = tab === 'avatar' ? dr.avatar === it.id : dr.frame === it.id;
        const pic = tab === 'avatar' ? avatarBadge(scene, 0, 0, ps, it.id, 'copper', !ok) : avatarBadge(scene, 0, 0, ps, dr.avatar, it.id, !ok);
        const c = card(scene, cx, cy, cs, ch, pic, null, ok ? null : `🔒 ${it.lock}`, { sel, isz: ps });
        pic.setPosition(0, -ch / 2 + 7 * D + ps / 2);
        b.add(c);
        const z = scene.add.zone(cx, cy, cs, ch).setInteractive(); b.add(z);
        z.on('pointerup', () => {
          if (!ok) { const m = z.getWorldTransformMatrix(); sfx.bad(); tip(scene, m.tx, m.ty - ch / 2, it.hint); return; }
          sfx.tap(); if (tab === 'avatar') dr.avatar = it.id; else dr.frame = it.id; reopen(tab);
        });
      });
      y += Math.ceil(Math.max(AVATARS.length, FRAMES.length) / 3) * (ch + 12 * D) - 12 * D;   // iki sekmede pencere aynı boy kalsın
      return y;
    },
  });
  // maskeler pencere yerleştikten sonra
  const syncAll = (o) => { if (o.syncMask) o.syncMask(); if (o.list) o.list.forEach(syncAll); };
  syncAll(P);
  // pencere açılış animasyonu ve ölçek boyunca maskeler her karede resimle aynı yerde kalsın
  const onPost = () => { if (!P.scene) { scene.events.off('postupdate', onPost); return; } syncAll(P); };
  scene.events.on('postupdate', onPost);
  scene.popup = P;
}

// isim düzenleme: oyun tuvalinin üstüne gerçek bir <input> konur (en fazla 12 karakter)
let INPUT = null;
function removeInput() { const el = INPUT; INPUT = null; if (el && el.parentNode) el.remove(); }
function editName(scene, zone, dr, done) {
  removeInput();
  const cv = scene.game.canvas.getBoundingClientRect(), m = zone.getWorldTransformMatrix(), sx = cv.width / scene.scale.width, sy = cv.height / scene.scale.height;
  const el = document.createElement('input');
  el.maxLength = 12; el.value = dr.name; el.placeholder = yazi('isim.varsayilan'); el.setAttribute('aria-label', yazi('isim.etiket'));
  Object.assign(el.style, { position: 'fixed', left: (cv.left + (m.tx - zone.width / 2) * sx) + 'px', top: (cv.top + (m.ty - zone.height / 2) * sy) + 'px', width: (zone.width * sx) + 'px', height: (zone.height * sy) + 'px', font: `700 ${Math.round(FS.l * sy)}px Fredoka, sans-serif`, color: '#3a2205', background: '#fffaf0', border: '3px solid #e0b450', borderRadius: '14px', padding: '0 12px', boxSizing: 'border-box', zIndex: '50', outline: 'none' });
  document.body.appendChild(el); INPUT = el;
  el.focus(); el.select();
  let over = false;   // Enter + blur iki kez çağırmasın
  const finish = () => { if (over) return; over = true; const v = el.value.trim().slice(0, 12); removeInput(); done(v || dr.name); };
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(); });
  el.addEventListener('blur', finish);
}
