// ---------- 🏭 Atölye ana ekranı: çalışan fabrika (tasarim/canli-fabrika/02-taslaklar.md, B taslağı) ----------
// Tek boyanmış resim (hf_bg) üstünde aynı resimden ayrılmış parçalar hareket eder. Koordinatlar 1080x1920'lik resmin pikselidir.
// Bütün sahne tek bir t saatinin fonksiyonudur (tween yok): draw(t) aynı t için hep aynı kareyi verir.
// Az hareket ayarında ve çok yavaş telefonda sahne güzel bir anda durur (STILL).
import { SET, sfx } from '../audio';
import { assetImage, hasAsset } from '../assets';
import { compId } from '../data/companion';
import { BOX } from '../data/homefab';
import { AUTO_LV, FUSE_LV, LEVELS } from '../data/levels';
import { yazi } from '../dil';
import { META, saveMeta } from '../state';
import { D } from '../theme';
import { iconImg, tip } from '../ui';
import { companionSay } from './companion';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (u) => u * u * (3 - 2 * u);
const bump = (u) => u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0;

// bant yolu: 1) Krank'tan Pres'in içine, 2) Pres'ten Basıcı'nın içine, 3) elmas çekmeceden bandın sonuna
type P = [number, number];
const line = (pts: P[]) => {   // köşeleri yumuşatılmış yol + uzunluk
  const Q: P[] = []; const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n - 1, i + 2)];
    for (let k = 0; k < 8; k++) { const u = k / 8, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u); Q.push([f(0), f(1)]); }
  }
  Q.push(pts[n - 1]);
  const L = [0]; for (let i = 1; i < Q.length; i++) L.push(L[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]));
  return { len: L[L.length - 1], at: (s): P => { let i = 1; while (i < L.length - 1 && L[i] < s) i++; const u = clamp((s - L[i - 1]) / (L[i] - L[i - 1])); return [Q[i - 1][0] + (Q[i][0] - Q[i - 1][0]) * u, Q[i - 1][1] + (Q[i][1] - Q[i - 1][1]) * u]; } };
};
const R1 = line([[338, 574], [400, 595], [480, 624], [560, 655], [606, 684], [618, 716], [596, 748], [560, 772]]);
const R2 = line([[545, 780], [480, 806], [400, 840], [335, 872], [300, 908], [302, 948], [336, 985], [392, 1014], [440, 1034]]);
const R3 = line([[530, 1052], [552, 1078], [600, 1100], [648, 1122]]);
const SPEED = 72, EVERY = 1.8, HOP = 0.32, HOLD = 0.5, DROP = 0.24;   // px/sn, plaka aralığı, elmasın pençeye sıçraması, taşınması, düşmesi
const A1 = R1.len / SPEED, A2 = A1 + R2.len / SPEED, A3 = A2 + R3.len / SPEED, END = A3 + HOP + HOLD + DROP;
const T_PRESS = A1, COUNT = Math.ceil(END / EVERY) + 1;
const STILL = EVERY * 8 + ((T_PRESS + 0.25) % EVERY);   // durağan an: plakalar yolda, Pres yeni basmış
const VIEW = { x0: 112, x1: 966, cx: 540, top: 330, bot: 1312, bodyTop: 250 };   // hep görünmesi gereken alan
const KEYS = ['bg', ...Object.keys(BOX), 'pervane', 'plaka', 'plaka_damga', 'elmas', 'parilti'];

// makine, oyuncu onu ilk kullandığı levele gelene kadar brandayla örtülü durur; o levelde branda bir kez kalkar
const firstLv = (type) => LEVELS.findIndex(L => L.kit && L.kit[type] > 0);
const COVER = { mint: ['ortu_basici', () => firstLv('mint')], fan: ['ortu_fan', () => firstLv('fan')], auto: ['ortu_robot', () => AUTO_LV], fuse: ['ortu_sigorta', () => FUSE_LV] } as Record<string, [string, () => number]>;
// Nuri'nin yerinde duran eşlikçiler (diğerleri zaten sahnede)
const GUEST = { riza: 'govde_riza', tuccar: 'govde_tuccar', gear: 'govde_disli', boiler: 'govde_kazan' };

// telefonun hızı oturum boyunca hatırlanır: 0 tam, 1 ustalar ve süsler durur, 2 her şey durur
let slow = 0;

// top: üst barın altı, bot: Level düğmesinin üstü
export function homeFactory(sc, top, bot) {
  if (!KEYS.every(k => hasAsset(sc, 'hf_' + k))) return null;
  const W = sc.W, H = sc.H, floorEnd = H - sc.barH;
  // ölçek: üretim hattı üst bar ile düğme arasına sığar; resim ekranı doldurur
  // geniş ekranda (tablet, yan telefon) resim yüksekliğe göre küçülür, yanları aynı duvarın koyu hali doldurur
  const fitH = (bot - top) / (VIEW.bot - VIEW.top), wide = W / 1080 > fitH * 1.2 && fitH * 1080 > 240 * D;   // yan telefonda sığmaz, orada resim ekranı doldurur
  const k = wide ? fitH : Math.max(W / 1080, Math.min(W / (VIEW.x1 - VIEW.x0), fitH));
  const ox = W / 2 - VIEW.cx * k, oy = Math.min(0, bot - 4 * D - VIEW.bot * k);
  const root = sc.add.container(ox, oy).setScale(k);
  const under = sc.add.graphics(); under.fillStyle(0x3a2116, 1).fillRect(0, 0, W, H); sc.children.moveBelow(under, root);   // resmin yetmediği yer (çok uzun ekran)
  const raw = (key) => assetImage(sc, 'hf_' + key, 1).setScale(1);
  if (wide) {
    const c = W / 1080, back = raw('bg').setOrigin(0.5, 0.3).setScale(c).setPosition(W / 2, H * 0.3).setTint(0x4a3a40), post = sc.add.graphics(), pw = 12 * D;
    [ox - pw, ox + 1080 * k].forEach(x => post.fillStyle(0x1f1210, 1).fillRect(x, 0, pw, H).fillStyle(0x7a4a2c, 1).fillRect(x + 2 * D, 0, pw - 4 * D, H));
    sc.children.moveBelow(back, root); sc.children.moveBelow(post, root);
  }
  const bg = raw('bg').setOrigin(0, 0); root.add(bg);
  if (oy + 1920 * k < floorEnd) bg.setCrop(0, 0, 1080, 1918);

  // parçayı resimdeki yerine koyar; pivot (px,py) resim pikseli
  const part = (key, px = null, py = null, dx = 0, dy = 0) => {
    const b = BOX[key], im = raw(key), x = px == null ? b[0] + b[2] / 2 : px, y = py == null ? b[1] + b[3] / 2 : py;
    im.setOrigin((x - b[0]) / b[2], (y - b[1]) / b[3]).setScale(b[2] / im.width, b[3] / im.height).setPosition(x + dx, y + dy);
    im.hx = x + dx; im.hy = y + dy; im.sx = im.scaleX; im.sy = im.scaleY; root.add(im); return im;
  };
  const small = (key, w) => { const im = raw(key); im.k0 = w / im.width; im.setScale(im.k0); root.add(im); return im; };
  const shadows = sc.add.graphics(); root.add(shadows);
  [[448, 604, 120, 26], [694, 906, 150, 34], [206, 1008, 150, 32], [862, 890, 190, 34]].forEach(([x, y, w, h]) => shadows.fillStyle(0x1a0c06, 0.16).fillEllipse(x, y, w, h).fillStyle(0x1a0c06, 0.2).fillEllipse(x, y, w * 0.72, h * 0.7));
  if (!sc.textures.exists('hf_golge')) { const g = shadows; g.generateTexture('hf_golge', 1080, 1100); }
  shadows.destroy(); root.add(sc.add.image(0, 0, 'hf_golge').setOrigin(0, 0));

  // ---- kilitler ----
  const lvl = META.unlocked || 0, has: any = {}, fresh: string[] = [], covers: any = {}, who = compId(), guest = GUEST[who];
  Object.keys(COVER).forEach(n => { has[n] = lvl >= COVER[n][1](); });
  if (!META.fabOpen) META.fabOpen = Object.assign({}, has);   // eski kayıt: açık makineler baştan örtüsüz
  Object.keys(has).forEach(n => { if (has[n] && !META.fabOpen[n]) fresh.push(n); });
  // branda tamamen kalkınca kaydedilir: arada sayfa yenilenirse oyuncu açılışı kaçırmaz
  const opened = () => { if (!fresh.length) return; fresh.forEach(n => { META.fabOpen[n] = true; covers[n].destroy(); }); fresh.length = 0; saveMeta(); };
  const cover = (n) => { if (!has[n] || fresh.includes(n)) covers[n] = part(COVER[n][0]); };

  // ---- arkadan öne ----
  // Fan: pervane döner, sonra yatayda daralır (perspektif), kafes önde
  const fanK = sc.add.container(758, 573).setScale(0.69, 1), blade = small('pervane', 142); fanK.add(blade.setPosition(0, 0)); root.add(fanK); const cage = part('fan_kafes_on'); cover('fan'); cover('fuse');
  if (!has.fan) { fanK.setVisible(false); cage.setVisible(false); }
  const boy = part('govde_cirak', 455, 608), lever = part('krank_kol', 356, 538), boyArm = part('kol_cirak', 472, 472);
  const nuri = guest ? part(guest, 206, 1012, Math.max(0, VIEW.x0 + 4 - BOX[guest][0])) : part('govde_nuri', 206, 1012), nuriArm = guest ? null : part('kol_nuri', 146, 775);
  const cat = part('kedi', 860, 900);
  const items = Array.from({ length: COUNT }, () => small('plaka', 64));
  part('pres_on'); const head = part('pres_bas');
  const mint = part('basici_on', 468, 1118); cover('mint');
  const girl = part('govde_tamirci', 694, 912), girlArm = part('kol_tamirci', 720, 772);
  const claw = part('kol_robot', 841, 1023), clawGem = part('kol_robot_elmasli', 841, 1023);
  if (!has.auto) { claw.setVisible(false); clawGem.setVisible(false); }
  cover('auto');
  // Basıcı gelmeden kasada damgalı plakalar durur
  if (!has.mint) [[690, 1158, -10], [728, 1160, 12], [708, 1172, 0], [684, 1180, 8], [736, 1180, -8], [711, 1192, 3]].forEach(([x, y, a]) => small('plaka_damga', 62).setPosition(x, y).setAngle(a));
  const gems = items.map(() => small(has.mint ? 'elmas' : 'plaka_damga', has.mint ? 30 : 60));
  const glow = [[402, 238], [846, 324]].map(([x, y]) => { const g = lamp(sc); g.setPosition(x, y); root.add(g); return g; });
  const steam = [0, 1, 2].map(() => { const im = iconImg(sc, 'steam', 40).setAlpha(0); im.k0 = im.scaleX; root.add(im); return im; });
  const stars = [[545, 1040], [612, 1078], [714, 1140], [745, 1178]].map(([x, y]) => small('parilti', 26).setPosition(x, y).setAlpha(0));
  const spark = [0, 1].map(() => { const im = iconImg(sc, 'sparkle', 26).setAlpha(0); im.k0 = im.scaleX; root.add(im); return im; });

  // ---- dokunma: makine bir tur fazla çalışır, usta zıplar; seçili eşlikçi konuşur; örtülü makine hangi levelde açılacağını söyler ----
  const T0 = EVERY * 12, S: any = { t: T0, still: false, root }, kick: any = {};
  const present = { cirak: 'boy', tamirci: 'girl', cat: 'cat', auto: has.auto ? 'robot' : null }[who], speaker = present || 'nuri';   // robot eşlikçi ama sahnede henüz örtülüyse portresiyle konuşur
  const tap = (name, x, y, w, h, headY) => {
    kick[name] = -9;
    const s = Math.max(1, 40 * D / (Math.min(w, h) * k)), z = sc.add.zone(x, y, w * s, h * s).setInteractive(); root.add(z);
    z.on('pointerup', () => { if (sc.popup || sc.alert) return; sfx.tap();
      const lock = { mint: 'mint', fan: 'fan', robot: 'auto', fuse: 'fuse' }[name];
      if (lock && !has[lock]) { tip(sc, ox + x * k, oy + (y - h / 2) * k, yazi('genel.lvKilit', { n: COVER[lock][1]() + 1 })); return; }
      kick[name] = S.t; if (name === speaker) companionSay(sc, ox + x * k, oy + headY * k, who, who === 'auto' && !present, top); });
  };
  tap('crank', 312, 540, 150, 230, 0); tap('press', 520, 740, 170, 300, 0); tap('mint', 468, 1010, 190, 210, 0); tap('fan', 760, 580, 160, 240, 0);
  tap('boy', 455, 450, 120, 200, 352); tap('nuri', 206, 830, 150, 360, 645); tap('girl', 694, 790, 135, 250, 652); tap('cat', 860, 830, 190, 140, 765); tap('robot', 840, 1090, 140, 230, 925); if (!has.fuse) tap('fuse', 610, 370, 150, 240, 0);

  // ---------- t anındaki sahne ----------
  S.draw = (t, lite = false) => {
    const K = (n, len) => bump((S.t - kick[n]) / len), n0 = Math.floor(t / EVERY), tl = lite ? STILL : t;
    let grab = -1;   // robot: 0..1 taşıma
    items.forEach((im, i) => {
      const gem = gems[i], n = n0 - i, a = t - n * EVERY; im.setVisible(false); gem.setVisible(false);
      if (a < A2) {
        const p = a < A1 ? R1.at(a * SPEED) : R2.at((a - A1) * SPEED), pop = 1;
        im.setVisible(true).setTexture(a < A1 ? 'asset_hf_plaka' : 'asset_hf_plaka_damga').setPosition(p[0], p[1] - 3).setScale(im.k0 * pop).setAlpha(clamp(a / 0.35));
      } else if (a < A3) {
        const p = R3.at((a - A2) * SPEED), u = clamp((a - A2) / 0.25); gem.setVisible(true).setPosition(p[0], p[1] - (has.mint ? 10 : 3) - 8 * bump(u)).setScale(gem.k0 * (has.mint ? 0.5 + 0.5 * u : 1)).setAngle(0).setAlpha(1);
      } else if (!has.auto) {   // robot yokken bandın sonundan kasaya düşer
        const u = (a - A3) / 0.36; if (u < 1) gem.setVisible(true).setPosition(648 + 58 * u, 1112 - 26 * bump(u) + 56 * u * u).setAngle(has.mint ? 0 : 25 * u).setAlpha(1 - clamp((u - 0.8) / 0.2));
      } else if (a < A3 + HOP) {
        const u = (a - A3) / HOP; gem.setVisible(true).setPosition(648 + (700 - 648) * u, 1112 + (1090 - 1112) * u - 34 * bump(u)).setScale(gem.k0 * (1 + 0.15 * u)).setAngle(0);
        grab = 0;
      } else if (a < A3 + HOP + HOLD) grab = (a - A3 - HOP) / HOLD + 0.001;
      else if (a < END) { const u = (a - A3 - HOP - HOLD) / DROP; gem.setVisible(true).setPosition(716, 1112 + 52 * u * u).setScale(gem.k0 * 1.15).setAlpha(1 - clamp((u - 0.75) / 0.25)); grab = 2 + u; }
    });
    // robot kolu: pençe elması alır, kasanın üstüne iner, bırakır, geri döner
    const g = grab < 0 ? 0 : grab === 0 ? 0 : grab <= 1.01 ? ease(clamp(grab)) : 1 - ease(clamp(grab - 2) * 0.5);
    const back = grab < 0 ? robotBack(t) : 0, ang = 5 - 15 * Math.max(g, back) - 8 * K('robot', 0.6);
    if (has.auto) claw.setAngle(ang).setVisible(!(grab > 0 && grab < 1.02)), clawGem.setAngle(ang).setVisible(grab > 0 && grab < 1.02);

    // Pres: plaka içine girince iner, basar, yavaş kalkar
    const pu = mod(t - T_PRESS + 0.35, EVERY), pd = Math.max(pu < 0.2 ? 0 : pu < 0.35 ? ease((pu - 0.2) / 0.15) : pu < 0.47 ? 1 : pu < 1.0 ? 1 - ease((pu - 0.47) / 0.53) : 0, K('press', 0.4));
    head.setPosition(head.hx, head.hy - 20 + 20 * pd);
    const st = pu - 0.4; steam.forEach((im, i) => {
      const u = lite ? -1 : (st - i * 0.07) / 0.9; if (u <= 0 || u >= 1) { im.setAlpha(0); return; }
      im.setAlpha(0.55 * (1 - u) * clamp(u / 0.12)).setScale(im.k0 * (0.5 + 0.8 * u)).setPosition(438 - 34 * u - 12 * i, 768 - 40 * u - 10 * i);
    });

    // Basıcı: elmas çıkarken hafifçe esner (yalnız ön yüzü)
    const mu = !has.mint ? 0 : bump(mod(t - A2 + 0.3, EVERY) / 0.35) + K('mint', 0.35); mint.setScale(mint.sx * (1 + 0.012 * mu), mint.sy * (1 - 0.018 * mu));

    // Krank kolu ve çırağın kolları aynı hareketi yapar (ileri geri pompalama)
    const c = Math.sin(t / 1.1 * TAU) + 0.9 * K('crank', 0.5), body = Math.sin(t / 1.1 * TAU - 0.5);
    lever.setAngle(11 * c); boyArm.setAngle(-11 * c).setPosition(boyArm.hx - 2.5 * body, boyArm.hy + 2 * body - 10 * K('boy', 0.3));
    boy.setPosition(boy.hx, boy.hy - 10 * K('boy', 0.3)).setScale(boy.sx, boy.sy * (1 - 0.008 * body)).setAngle(-1.2 * body);

    blade.setRotation((tl / 0.9 + ease(clamp((S.t - kick.fan) / 0.9))) * TAU);

    // tamirci: 4 sn'de bir üç kez anahtarı çevirir, arada nefes alır
    const w = mod(tl, 4), turn = w < 1.8 ? Math.sin(w / 0.6 * TAU - Math.PI / 2) * 0.5 + 0.5 : 0, br = (per, ph = 0) => Math.sin(tl / per * TAU + ph);
    const gj = -10 * K('girl', 0.3), nj = -10 * K('nuri', 0.3);
    girlArm.setAngle(9 * turn).setPosition(girlArm.hx, girlArm.hy + gj - 0.9 * br(2.8)); girl.setPosition(girl.hx, girl.hy + gj).setScale(girl.sx, girl.sy * (1 + 0.006 * br(2.8)));
    spark.forEach((im, i) => { const u = lite || w >= 1.8 ? -1 : (mod(w, 0.6) - 0.32) / 0.22; im.setAlpha(u > 0 && u < 1 ? 1 - u : 0).setScale(im.k0 * (0.6 + 0.6 * u)).setPosition(628 + (i ? 14 : -10) * u, 800 - (i ? 20 : 26) * u); });
    // Nuri not alır, arada başını kaldırır gibi hafif eğilir
    const nw = mod(tl, 5), wr = nw < 3 ? Math.sin(nw * 9) * 2.2 : 0;
    if (nuriArm) nuriArm.setAngle(wr).setPosition(nuriArm.hx, nuriArm.hy + nj - 1.2 * br(3.2)); nuri.setPosition(nuri.hx, nuri.hy + nj).setScale(nuri.sx, nuri.sy * (1 + 0.005 * br(3.2)));
    cat.setScale(cat.sx * (1 - 0.006 * br(3.6)), cat.sy * (1 + 0.022 * br(3.6))).setPosition(cat.hx, cat.hy - 8 * K('cat', 0.3));
    // yeni açılan makinenin brandası 0,6 sn sonra kalkar
    fresh.forEach(n => { const c = covers[n], u = lite && S.still ? 1 : clamp((S.t - T0 - 0.6) / 0.6); c.setVisible(u < 1).setAlpha(1 - ease(u)).setPosition(c.hx, c.hy - 30 * ease(u)); if (n === 'auto') { claw.setAlpha(ease(u)); clawGem.setAlpha(ease(u)); } });   // robotun kalkık kolu brandayla birlikte belirir
    glow.forEach((g0, i) => g0.setAlpha(0.42 + (lite ? 0 : 0.07 * Math.sin(t * 1.7 + i * 2) + 0.04 * Math.sin(t * 4.3 + i))));
    stars.forEach((im, i) => { const u = lite ? -1 : mod(t + i * 0.77, 2.6) / 0.7, s = bump(u); im.setAlpha(s).setScale(im.k0 * s).setAngle(u * 40); });
  };
  const robotBack = (t) => { const a = mod(t - END, EVERY); return a < 0.3 ? 0.5 * (1 - ease(a / 0.3)) : 0; };

  // ---------- saat ve hız koruması ----------
  let lastReal = 0, warm = 0, low = 0;
  const stopped = () => SET.motion === false || slow >= 2;
  const freeze = () => { S.still = true; Object.keys(kick).forEach(n => { kick[n] = -9; }); S.draw(STILL, true); opened(); };   // kalkmış branda geri gelmez
  if (stopped()) freeze(); else S.draw(S.t);
  S.update = (dtMs) => {
    if (stopped()) { if (!S.still) freeze(); return; }
    S.still = false;
    if (sc.popup || sc.alert) { lastReal = 0; return; }   // pencere açıkken sahne bekler
    const now = performance.now(), r = lastReal ? Math.min(0.5, (now - lastReal) / 1000) : 0; lastReal = now; warm += r;
    const fps = sc.game.loop.actualFps, lim = slow ? 26 : 45;   // 30 fps'e kilitli telefon (düşük güç modu) 2. kademeye düşmez
    low = warm > 2 && fps < lim ? low + r : 0;
    if (low >= 2 && S.guard !== false) { slow++; low = 0; }
    S.t += Math.min(50, dtMs) / 1000;
    S.draw(S.t, slow > 0);
    if (S.t > T0 + 1.3) opened();
  };
  S.slow = () => slow;
  return S;
}
const mod = (a, b) => ((a % b) + b) % b;

// fener ışığı: bir kez basılan yumuşak hale
function lamp(sc) {
  const key = 'hf_hale', R = 128;
  if (!sc.textures.exists(key)) {
    const c = sc.textures.createCanvas(key, R * 2, R * 2), x = c.getContext(), g = x.createRadialGradient(R, R, 4, R, R, R);
    g.addColorStop(0, 'rgba(255,214,120,1)'); g.addColorStop(0.35, 'rgba(255,170,70,.45)'); g.addColorStop(1, 'rgba(255,140,40,0)');
    x.fillStyle = g; x.fillRect(0, 0, R * 2, R * 2); c.refresh();
  }
  return sc.add.image(0, 0, key).setBlendMode('ADD');
}
