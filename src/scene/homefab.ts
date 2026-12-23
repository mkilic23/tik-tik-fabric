// ---------- 🏭 Atölye ana ekranı: çalışan üretim hattı (tasarim/canli-fabrika/01-sahne.md) ----------
// Bütün sahne tek bir t saatinin fonksiyonudur (tween yok): draw(t) aynı t için hep aynı kareyi verir.
// Az hareket ayarında ve çok yavaş telefonda saat güzel bir anda durur (FREEZE).
import { SET, sfx } from '../audio';
import { assetImage, hasAsset } from '../assets';
import { compId } from '../data/companion';
import { AUTO_LV, FUSE_LV, LEVELS } from '../data/levels';
import { WORK } from '../data/homefab';
import { drawMachine } from '../draw';
import { META } from '../state';
import { D } from '../theme';
import { iconImg } from '../ui';
import { companionTap, drawCompanion } from './companion';
import { poseMachine, prepAnim } from './motion';

const EVERY = 1.6, RIDE = 3.6, FLY = 0.45;          // plaka sıklığı, bandı geçme süresi, kasaya düşüş (sn)
const X0 = 0.34, X1 = 0.93, XP = 0.465, XM = 0.72;   // bant yolu, Pres ve Basıcı (ekran genişliğine oran)
const T_PRESS = (XP - X0) / (X1 - X0) * RIDE, T_MINT = (XM - X0) / (X1 - X0) * RIDE;
const FREEZE_AGES = [T_PRESS + 0.03, 1.62, 2.75, RIDE + FLY * 0.45];   // durağan an: damgalanan, iki yolda, biri havada
// makine, oyuncu onu ilk kullandığı levele gelince hatta eklenir (fabrika oyuncuyla büyür)
const firstLv = (type) => LEVELS.findIndex(L => L.kit && L.kit[type] > 0);
const FREEZE_T = 0.36;   // kolların ve çarkın durağan duruşu
const DEG = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (u) => u * u * (3 - 2 * u);
const bump = (u) => u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0;

// telefonun hızı oturum boyunca hatırlanır: 0 tam, 1 ustalar/buhar/fan durur, 2 her şey durur
let slow = 0;

// bir kez basılan sabit çizim (her kare yeniden hesaplanmaz)
function baked(sc, key, w, h, draw) {
  if (!sc.textures.exists(key)) {
    const g = sc.make.graphics({ add: false } as any); draw(g);
    g.generateTexture(key, Math.ceil(w), Math.ceil(h)); g.destroy();
  }
  return key;
}

function plateTex(sc, s, stamped) {
  return baked(sc, `hf_plate${stamped ? 1 : 0}_${Math.round(s)}`, s, s * 0.62, (g) => {
    const h = s * 0.62, r = s * 0.1, k = 2 * D;
    g.fillStyle(0x1c1440, 1).fillRoundedRect(0, 0, s, h, r);
    g.fillStyle(0x94a0b8, 1).fillRoundedRect(k, k, s - 2 * k, h - 2 * k, r * 0.7);
    g.fillStyle(0xd3dbe8, 1).fillRoundedRect(k, k, s - 2 * k, h * 0.6, r * 0.7);
    g.fillStyle(0xffffff, 1).fillRect(k + r * 0.4, k, s - 2 * k - r * 0.8, 2 * D);
    [0.17, 0.83].forEach(x => [0.3, 0.7].forEach(y => g.fillStyle(0x4a5468, 1).fillCircle(s * x, h * y, s * 0.035)));
    if (stamped) {
      const P = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, R = h * (i % 2 ? 0.17 : 0.38); P.push({ x: s / 2 + Math.cos(a) * R, y: h / 2 + Math.sin(a) * R }); }
      g.fillStyle(0xffcf4a, 1).fillPoints(P, true).lineStyle(Math.max(1, s * 0.035), 0x8a5a10, 1).strokePoints(P, true);
    }
  });
}

// Basıcı gelmeden önceki kasa: elmasların yerinde damgalı plakalar (bir kez basılır)
function plateCrate(sc, cs, plate) {
  const src = assetImage(sc, 'home_crate', cs); if (!src) return null;
  const w = Math.ceil(src.displayWidth), h = Math.ceil(src.displayHeight), key = `hf_crateP_${w}`;
  if (!sc.textures.exists(key)) {
    const rt = sc.make.renderTexture({ width: w, height: h }, false), g = sc.make.graphics({ add: false } as any);
    g.fillStyle(0x4a2c1c, 1).fillPoints([[0.48, 0.09], [0.13, 0.25], [0.42, 0.37], [0.42, 0.31], [0.56, 0.31], [0.56, 0.37], [0.84, 0.25]].map(([x, y]) => ({ x: x * w, y: y * h })), true);
    rt.draw(src.setOrigin(0, 0).setPosition(0, 0)); rt.draw(g); g.destroy();
    [[0.33, 0.24, -14], [0.64, 0.24, 12], [0.49, 0.2, -4]].forEach(([x, y, a]) => { const im = sc.make.image({ key: plate }, false).setPosition(x * w, y * h).setAngle(a); im.setScale(w * 0.3 / im.width); rt.draw(im); im.destroy(); });
    rt.saveTexture(key);
  }
  src.destroy();
  return sc.add.image(0, 0, key);
}

// usta: gövde + omuzdan dönen kol. İki parçalı kolda (krank) el verilen noktaya uzanır, tek parçalıda (tamir) kol sallanır
function worker(sc, id, x, waistY, h) {
  const A = WORK[id]; if (!A || !hasAsset(sc, A.body)) return null;
  const k: any = sc.add.container(x, waistY), body = assetImage(sc, A.body, 1), s = h / body.height;
  k.add(body.setOrigin(0.5, 1).setScale(s));
  const sx = (A.sh[0] - 0.5) * body.width * s, sy = (A.sh[1] - 1) * body.height * s;
  const limb = (key, a) => { const im = assetImage(sc, key, 1); if (!im) return null; im.setOrigin(a[0], a[1]).setScale(s * (A.armK || 1)); k.add(im); return im; };
  k.baseY = waistY; k.baseX = x;
  if (A.up) {
    const fore = limb(id + '_on', A.on), up = limb(id + '_ust', A.up); if (!up || !fore) { k.destroy(); return null; }
    const L1 = (A.up[2] - A.up[0]) * up.width * up.scaleX, L2 = (A.on[2] - A.on[0]) * fore.width * fore.scaleX;
    // iki kemik: omuz (sx,sy) → el (tx,ty); dirsek aşağıda kalır
    k.reach = (wx, wy) => {
      const dx = wx - k.x - sx, dy = wy - k.y - sy, d = clamp(Math.hypot(dx, dy), Math.abs(L1 - L2) + 1, L1 + L2 - 0.5);
      const a = Math.atan2(dy, dx), b = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
      const a1 = a - b, ex = sx + Math.cos(a1) * L1, ey = sy + Math.sin(a1) * L1;
      const hx = sx + Math.cos(a) * d, hy = sy + Math.sin(a) * d;
      up.setPosition(sx, sy).setRotation(a1); fore.setPosition(ex, ey).setRotation(Math.atan2(hy - ey, hx - ex));
      up.setFlipY(Math.cos(a1) < 0); fore.setFlipY(Math.cos(fore.rotation) < 0);   // ışık hep üstten
    };
  } else {
    const arm = limb(id + '_arm', A.arm); if (!arm) { k.destroy(); return null; }
    arm.setFlipX(true).setOrigin(1 - A.arm[0], A.arm[1]).setPosition(sx, sy);
    k.swing = (deg) => arm.setAngle((A.rest || 0) - deg);   // + = aşağı vuruş (saat yönünün tersi)
    k.hit = { x: sx + A.hit[0] * h, y: sy + A.hit[1] * h };
  }
  return k;
}

// top: üst barın altı, bot: Level düğmesinin üstü, barH: alt menü
export function homeFactory(sc, top, bot) {
  const W = sc.W, H = sc.H, SH = bot - top, k = Math.min(W / (390 * D), SH / (490 * D)), m = 86 * D * k;
  const X = (f) => W * f, Y = (f) => top + SH * f;
  const beltY = Y(0.5), beltH = Math.max(18 * D, 0.06 * SH), benchY = Y(0.86), lift = m * 0.5, small = SH < 420 * D;
  const root = sc.add.container(0, 0);
  const lvl = META.unlocked || 0, who = compId(), hasMint = lvl >= firstLv('mint'), hasFan = lvl >= firstLv('fan'), hasFuse = lvl >= FUSE_LV && k >= 0.65;

  // ---- arka: oda (biraz kısık ki hat öne çıksın), borular, platform ve bant ayakları tek dokuda ----
  const L0 = 0.632, bg = assetImage(sc, 'bg_home', 1);
  if (!bg) { root.destroy(); return null; }
  bg.setOrigin(0.5, L0).setPosition(W / 2, benchY).setScale(Math.max(W / bg.width, benchY / (bg.height * L0), (H - sc.barH - benchY) / (bg.height * (1 - L0)))).setTint(0xd9d9d9);
  root.add(bg);
  const rollR = beltH * 0.62, platW = X(0.335), ry = top, rh = benchY - top;
  const back = sc.add.image(0, ry, baked(sc, `hf_back_${Math.round(W)}x${Math.round(H)}_${+hasFan}${+hasFuse}`, W, rh, (g) => {
    const y = (v) => v - ry, pipe = (x, y0, w, h) => { g.fillStyle(0x4a2a18, 1).fillRect(x, y0, w, h).fillStyle(0xb8733a, 1).fillRect(x + w * 0.14, y0, w * 0.72, h).fillStyle(0xf0b070, 0.8).fillRect(x + w * 0.26, y0, w * 0.14, h); };
    const pw = 12 * D * k;
    if (hasFan) {   // Fan'ın askısı: tavandan inen boru, tepede pirinç kelepçe
      const fx = X(0.62), fy = y(Y(0.2)) - m * 0.4;
      pipe(fx - 5 * D * k, 0, 10 * D * k, y(Y(0.2)));
      g.fillStyle(0x1c1440, 1).fillRoundedRect(fx - 13 * D * k, fy - 9 * D * k, 26 * D * k, 13 * D * k, 3 * D).fillStyle(0xd9a441, 1).fillRoundedRect(fx - 11 * D * k, fy - 7 * D * k, 22 * D * k, 9 * D * k, 2 * D).fillStyle(0x6e4a10, 1).fillCircle(fx - 7 * D * k, fy - 2.5 * D * k, 1.6 * D * k).fillCircle(fx + 7 * D * k, fy - 2.5 * D * k, 1.6 * D * k);
    }
    if (hasFuse) {   // Sigorta'nın pirinç rafı ve iki dirseği
      const fx = X(0.1), fy = y(Y(0.2)) + m * 0.33, w = m * 0.62;
      [-0.3, 0.3].forEach(f => g.fillStyle(0x1c1440, 1).fillTriangle(fx + w * f - 5 * D * k, fy, fx + w * f + 5 * D * k, fy, fx + w * f, fy + 15 * D * k));
      g.fillStyle(0x1c1440, 1).fillRoundedRect(fx - w / 2 - 1.5 * D, fy - 1.5 * D, w + 3 * D, 8 * D, 3 * D).fillStyle(0xd9a441, 1).fillRoundedRect(fx - w / 2, fy, w, 5 * D, 2 * D).fillStyle(0xffe08a, 1).fillRect(fx - w / 2 + 2 * D, fy, w - 4 * D, 1.5 * D);
    }
    pipe(X(0.985) - pw / 2, y(Y(0.36)), pw, y(Y(0.86)) - y(Y(0.36)));         // buhar borusu
    g.fillStyle(0x4a2a18, 1).fillRoundedRect(X(0.985) - pw * 0.8, y(Y(0.355)), pw * 1.6, pw * 0.7, 2 * D).fillStyle(0xd9a441, 1).fillRoundedRect(X(0.985) - pw * 0.7, y(Y(0.355)) + 1 * D, pw * 1.4, pw * 0.5, 2 * D);
    const leg = (x, y0) => { const w = 9 * D * k; g.fillStyle(0x1c1440, 0.9).fillRect(x - w / 2 - 1.5 * D, y0, w + 3 * D, rh - y0).fillStyle(0x4a3830, 1).fillRect(x - w / 2, y0, w, rh - y0).fillStyle(0x7a6050, 0.8).fillRect(x - w / 2, y0, w * 0.3, rh - y0); };
    [0.05, 0.29].forEach(f => leg(X(f), y(beltY + lift)));
    [0.38, 0.62, 0.84].forEach(f => leg(X(f), y(beltY + beltH)));
    g.fillStyle(0x3a2a24, 1).fillRect(X(0.36), y(beltY + beltH) + 26 * D * k, X(0.5), 5 * D * k);
    g.fillStyle(0x3a2a24, 1).fillRect(X(0.05), y(beltY + lift) + 26 * D * k, X(0.24), 5 * D * k);
  })).setOrigin(0, 0);
  root.add(back);

  const machine = (type, mx, y, s) => {
    const v: any = drawMachine(sc, type, s, false); v.setPosition(mx, y); v.type = type; prepAnim(v, s); v.kick = -9; root.add(v);
    const z = sc.add.zone(mx, y, Math.max(44 * D, s), Math.max(44 * D, s)).setInteractive(); root.add(z);
    z.on('pointerup', () => { if (sc.popup || sc.alert) return; sfx.tap(); v.kick = S.t; });
    return v;
  };
  // sabit gölgeler makineyle birlikte kaymaz: bandın dokusunda
  const S: any = { t: 0, root };

  // ---- duvar: Fan, Sigorta ----
  const fan = hasFan ? machine('fan', X(0.62), Y(0.2), m * 0.8) : null;
  const fuse = hasFuse ? machine('fuse', X(0.1), Y(0.2), m * 0.7) : null;

  // ---- ustalar bandın ve platformun arkasında ----
  const wk = small ? 0.85 : 1;
  const crankMan = worker(sc, who === 'cirak' ? 'work_crank_nuri' : 'work_crank_cirak', X(0.267), Y(0.512), 1.2 * m * wk);
  const fixer = !hasMint ? null : worker(sc, who === 'tamirci' ? 'work_tamir_nuri' : 'work_tamir_usta', X(0.588), Y(0.515), 1.24 * m * wk);
  if (fixer) root.add(fixer);

  // ---- bant: gövde sabit doku, üst yüz kayan döşeme ----
  const bx = X(0.33), bw = W - bx, gap = 14 * D * k, topH = Math.max(4 * D, beltH * 0.34);
  const belt = sc.add.image(bx - rollR, beltY, baked(sc, `hf_belt_${Math.round(W)}x${Math.round(H)}`, bw + rollR, beltH + rollR, (g) => {
    const c = beltH / 2, x0 = rollR;
    g.fillStyle(0x12141c, 1).fillRect(x0, 0, bw, beltH).fillStyle(0x2a2e38, 1).fillRect(x0, 1.5 * D, bw, beltH - 3 * D);
    g.fillStyle(0x4a5064, 1).fillRect(x0, topH, bw, 1.5 * D);
    for (let x = x0 + rollR * 1.6; x < bw; x += 30 * D * k) g.fillStyle(0x12141c, 1).fillCircle(x, topH + (beltH - topH) * 0.52, beltH * 0.2).fillStyle(0x8a93a6, 1).fillCircle(x, topH + (beltH - topH) * 0.52, beltH * 0.13);
    g.fillStyle(0x12141c, 1).fillCircle(x0, c, c).fillStyle(0xd9a441, 1).fillCircle(x0, c, c - 2 * D).fillStyle(0x9a7424, 1).fillCircle(x0, c, c * 0.5).fillStyle(0xffe08a, 1).fillCircle(x0, c, c * 0.2);
  })).setOrigin(0, 0);
  const tread = sc.add.tileSprite(bx, beltY, bw, Math.ceil(topH), baked(sc, `hf_tread_${Math.round(gap)}_${Math.round(topH)}`, gap, topH, (g) => {
    g.fillStyle(0x4e5670, 1).fillRect(0, 0, gap, topH).fillStyle(0x6e7890, 1).fillRect(0, 0, gap, 1.5 * D).fillStyle(0x232736, 1).fillRect(0, 0, Math.max(2, 3 * D * k), topH);
  })).setOrigin(0, 0);
  // Krank'ın göbeğinden banda inen zincir
  const crank = machine('crank', X(0.12), beltY - m * 0.5, m);
  const hub = { x: crank.x + (crank.partBase ? crank.partBase.x : 0), y: crank.y + (crank.partBase ? crank.partBase.y : 0) }, rx = bx, rry = beltY + beltH / 2;
  const cl = Math.hypot(rx - hub.x, rry - hub.y), cg = 8 * D * k, ch = Math.max(3 * D, 5 * D * k);
  const chain = sc.add.tileSprite(hub.x, hub.y, cl, Math.ceil(ch), baked(sc, `hf_chain_${Math.round(cg)}`, cg, ch, (g) => {
    g.fillStyle(0x3a2205, 1).fillRect(0, 0, cg * 0.72, ch).fillStyle(0xe0a83e, 1).fillRect(1 * D, 1 * D, cg * 0.72 - 2 * D, ch - 2 * D).fillStyle(0x6e4a10, 1).fillRect(cg * 0.72, ch * 0.3, cg * 0.28, ch * 0.4);
  })).setOrigin(0, 0.5).setRotation(Math.atan2(rry - hub.y, rx - hub.x));
  root.add(belt); root.add(tread);
  root.add(chain); root.moveBelow(chain, crank);

  // makineler bandın arka kenarında; Otomaton ekranın içinde ve Basıcı'nın arkasında kalır
  const press = machine('press', X(XP), beltY - m * 0.5, m);
  const auto = lvl >= AUTO_LV ? machine('auto', Math.min(X(0.935), W - m * 0.45 - 6 * D), beltY - m * 0.47, m * 0.9) : null;
  const mint = hasMint ? machine('mint', X(XM), beltY - m * 0.5, m) : null;

  // ---- plakalar bandın ön kenarında, makinelerin önünden geçer (hep görünür) ----
  const ps = m * 0.4, pT = plateTex(sc, ps, false), sT = plateTex(sc, ps, true), ph = ps * 0.62, gemKey = hasAsset(sc, 'ic_gem') ? 'asset_ic_gem' : null;
  const items = FREEZE_AGES.map(() => { const im = sc.add.image(0, 0, pT); root.add(im); return im; });
  // ---- platform: çırağın belini ve Krank'ın tabanını taşır ----
  if (crankMan) root.add(crankMan);
  const plat = sc.add.image(0, beltY, baked(sc, `hf_plat_${Math.round(W)}x${Math.round(H)}`, platW, lift, (g) => {
    g.fillStyle(0x1c1440, 1).fillRoundedRect(-10 * D, 0, platW + 10 * D, lift, 6 * D);
    g.fillStyle(0x7a5232, 1).fillRoundedRect(-10 * D, 2 * D, platW + 8 * D, lift - 4 * D, 5 * D);
    g.fillStyle(0xa87444, 1).fillRoundedRect(-10 * D, 2 * D, platW + 8 * D, lift * 0.24, 4 * D).fillStyle(0xd9a066, 0.7).fillRect(0, 3 * D, platW - 6 * D, 2 * D);
    for (let i = 1; i < 4; i++) g.fillStyle(0x53351f, 1).fillRect(platW * i / 4, lift * 0.3, 2 * D, lift * 0.62);
    [0.06, 0.94].forEach(f => { const x = platW * f; g.fillStyle(0xd9a441, 1).fillRect(x - 5 * D * k, lift * 0.28, 10 * D * k, lift * 0.64).fillStyle(0x6e4a10, 1).fillCircle(x, lift * 0.42, 2 * D).fillCircle(x, lift * 0.78, 2 * D); });
  })).setOrigin(0, 0);
  root.add(plat);
  // el, çevirdiği sapın üstünde kalsın: ustanın gövdesi Krank'ın önünde, platform hepsinin önünde

  // ---- kasa ve elmas ----
  const cs = m, cx = X(0.885), cy = benchY + 3 * D;
  const crate = (hasMint ? null : plateCrate(sc, cs, sT)) || assetImage(sc, 'home_crate', cs) || sc.add.image(0, 0, baked(sc, `hf_crate_${Math.round(cs)}`, cs, cs * 0.72, (g) => {
    const h = cs * 0.72; g.fillStyle(0x1c1440, 1).fillRoundedRect(0, h * 0.2, cs, h * 0.8, 5 * D).fillStyle(0xa87444, 1).fillRoundedRect(2 * D, h * 0.2 + 2 * D, cs - 4 * D, h * 0.8 - 4 * D, 4 * D);
    g.fillStyle(0x6e4628, 1).fillRect(2 * D, h * 0.46, cs - 4 * D, 2 * D).fillRect(2 * D, h * 0.72, cs - 4 * D, 2 * D);
    [0.03, 0.85].forEach(f => g.fillStyle(0xd9a441, 1).fillRect(cs * f, h * 0.24, cs * 0.12, h * 0.72));
  }));
  crate.setOrigin(0.5, 1).setPosition(cx, cy);
  const cSc = crate.scaleX, mouth = cy - crate.displayHeight * 0.72;
  root.add(crate);
  // dolu kasa ödül gibi durur: dokununca Dükkân açılır (en üstte Bugün rafı)
  const cz = sc.add.zone(cx, cy - cs * 0.42, cs, cs * 0.9).setInteractive(); root.add(cz);
  cz.on('pointerup', () => { if (sc.popup || sc.alert) return; sfx.tap(); sc.scene.restart({ tab: 'shop' }); });

  // havadaki elmas her şeyin önünde (banttaki eşi o an gizlenir)
  const flyer = sc.add.image(0, 0, (hasMint && gemKey) || sT).setVisible(false); root.add(flyer);

  // ---- buhar ve kıvılcım ----
  const steam = [0, 1, 2].map(() => { const im = iconImg(sc, 'steam', 26 * D * k).setAlpha(0); root.add(im); return im; }), stS = steam[0].scaleX;
  const spark = fixer ? [0, 1].map(() => { const im = iconImg(sc, 'sparkle', 16 * D * k).setAlpha(0); root.add(im); return im; }) : [], spS = spark.length ? spark[0].scaleX : 1;

  // ---- eşlikçi önde, tezgâhın arkasında ----
  const ch0 = Math.max(small ? 100 * D : 110 * D, 0.28 * SH), comp = drawCompanion(sc, who, ch0 / 1.95).setPosition(X(0.5), benchY);
  root.add(comp); companionTap(sc, comp);
  comp.popped = 0;

  // ustaya dokununca küçük zıplama
  [crankMan, fixer].forEach(w => {
    if (!w) return; w.kick = -9;
    const z = sc.add.zone(w.x, w.y - m * 0.55, m * 0.7, m).setInteractive(); root.add(z);
    z.on('pointerup', () => { if (sc.popup || sc.alert) return; sfx.tap(); w.kick = S.t; });
  });

  // ---------- t anındaki sahne ----------
  const px = (a) => X(X0 + (X1 - X0) * a / RIDE);
  S.draw = (t, still = false, lite = false) => {
    const kick = (v, len) => still ? 0 : bump((S.t - v.kick) / len);
    const n0 = Math.floor(t / EVERY), ages = still ? FREEZE_AGES : items.map((_, i) => t - (n0 - i) * EVERY);
    let land = 9, near = 0; flyer.setVisible(false);
    items.forEach((im, i) => {
      const a = ages[i]; if (a < 0 || a > RIDE + FLY + 0.12 || t < 0) { im.setVisible(false); return; }
      im.setVisible(true);
      const gem = hasMint && a >= T_MINT, fly = clamp((a - RIDE) / FLY);
      if (gem && gemKey) { im.setTexture(gemKey); const g0 = m * 0.32 / im.width, p = 1 + 0.12 * bump((a - T_MINT - 0.3) / 0.35); im.setScale(g0 * p); }
      else im.setTexture(a >= T_PRESS ? sT : pT).setScale(1 + 0.18 * bump((a - T_PRESS) / 0.22));
      const y0 = beltY + topH * 0.55 - (gem ? m * 0.13 : ph * 0.46);
      if (fly > 0) {
        im.setVisible(false);
        if (fly < 1) flyer.setVisible(true).setScale(gem && gemKey ? m * 0.32 / flyer.width : 1).setAngle(fly * 200).setPosition(px(RIDE) + (cx - px(RIDE)) * fly, y0 - m * 1.1 * fly * (1 - fly) + (mouth - y0) * fly * fly);
        if (a - RIDE - FLY >= 0) land = a - RIDE - FLY;
      }
      else im.setPosition(px(a), y0).setAngle(0).setAlpha(clamp(a / 0.15));
      near = Math.max(near, clamp(1 - Math.abs(a - RIDE) / 0.45));
    });
    if (still) land = 9;
    // Pres: plaka altındayken iner (120 ms), kalkar (160 ms)
    const dp = Math.max(...ages.map(a => a - T_PRESS < 0 ? 1 - clamp(-(a - T_PRESS) / 0.12) : 1 - clamp((a - T_PRESS) / 0.16)), kick(press, 0.35));
    if (press.part) { const b = press.partBase; press.part.setPosition(b.x, b.y + 0.1 * m * ease(clamp(dp))); }
    // Basıcı: hunideki elmas tam plaka gelirken düşer
    const mu = Math.min(...ages.map(a => a <= T_MINT ? (T_MINT - a) / 0.9 : 9));
    if (mint && mint.part) poseMachine(mint, mu < 1 ? 1 - mu : clamp(0.28 * (1 - (mu - 1) / 0.7), 0, 0.28));
    if (mint && mint.part && kick(mint, 0.4)) mint.part.y -= m * 0.08 * kick(mint, 0.4);
    // Krank ve zincir
    const cu = t / 2 + (still ? 0 : ease(clamp((S.t - crank.kick) / 0.9))), ca = cu * TAU;
    if (crank.part) crank.part.setRotation(ca);
    chain.tilePositionX = -cu * TAU * 6 * D * k; tread.tilePositionX = still ? 0 : -(t * (X1 - X0) * W / RIDE) % gap;
    if (auto) poseMachine(auto, still ? 0.25 : (t / EVERY) % 1, near > 0.3 || kick(auto, 0.6) > 0);
    if (fuse) poseMachine(fuse, still ? 0.5 : (t / 2) % 1);
    crate.setScale(cSc * (1 + 0.05 * bump(land / 0.12)), cSc * (1 - 0.06 * bump(land / 0.12)));
    comp.setScale(comp.scaleX < 0.99 ? comp.scaleX : 1, (comp.scaleX < 0.99 ? comp.scaleX : 1) * (1 + (still ? 0 : 0.0075 * (1 - Math.cos(t / 3 * TAU)))));

    // yavaş telefonda ilk duran grup: Fan, ustalar, buhar. (Krank'ı tutan el kopmasın diye çırağın kolu Krank'la sürer)
    const tl = lite ? FREEZE_T : t;
    if (fan && fan.part) fan.part.setRotation((tl / 1.2 + (still ? 0 : ease(clamp((S.t - fan.kick) / 1)))) * TAU);
    if (crankMan) {
      const c = Math.cos(ca + 27 * DEG), s = Math.sin(ca + 27 * DEG);
      crankMan.setPosition(crankMan.baseX + (c * 7) * D * k, crankMan.baseY + (s * 2.5) * D * k - 6 * D * kick(crankMan, 0.3));
      const R = 0.407 * (crank.img ? crank.img.displayHeight : m); crankMan.reach(hub.x + c * R, hub.y + s * R);
    }
    if (fixer) {
      const w = still || lite ? 9 : t % 3.5, hit = w < 0.54 ? (w % 0.18) / 0.18 : -1, H1 = hit < 0 ? 0 : bump(hit);
      const wind = w > 3.2 && w < 3.5 ? ease((w - 3.2) / 0.3) : w < 0.54 ? 1 : w < 0.84 ? 1 - ease((w - 0.54) / 0.3) : 0;
      fixer.swing(-30 * wind + 34 * H1 * wind + 3 * Math.sin(t * 1.7) * (still || lite ? 0 : 1));
      fixer.setPosition(fixer.baseX, fixer.baseY - 6 * D * kick(fixer, 0.3) + 1.5 * D * k * H1);
      spark.forEach((im, i) => { const u = hit < 0.4 ? -1 : (hit - 0.4) / 0.6; im.setAlpha(u < 0 ? 0 : 1 - u).setScale(spS * (0.6 + 0.6 * u)).setPosition(fixer.x + fixer.hit.x + (i ? 9 : -7) * D * k * u, fixer.y + fixer.hit.y - (i ? 10 : 14) * D * k * u); });
    }
    steam.forEach((im, i) => {
      const u = still || lite ? -1 : ((t % 6) - i * 0.22) / 1.2; if (u <= 0 || u >= 1) { im.setAlpha(0); return; }
      im.setAlpha(0.6 * (1 - u) * clamp(u / 0.15)).setScale(stS * (0.6 + 0.8 * u)).setPosition(X(0.985) - (6 + 10 * i) * D * k * u, Y(0.35) - 46 * D * k * u);
    });
  };

  // ---------- saat ve hız koruması ----------
  let lastReal = 0, warm = 0, low = 0;
  S.t = EVERY * 3; S.still = false;
  const stopped = () => SET.motion === false || slow >= 2;
  S.draw(S.t); if (stopped()) { S.draw(FREEZE_T, true); S.still = true; }
  S.update = (dtMs) => {
    if (stopped()) { if (!S.still) { S.still = true; S.draw(FREEZE_T, true); } return; }
    S.still = false;
    if (sc.popup || sc.alert) { lastReal = 0; return; }   // pencere açıkken sahne bekler
    const now = performance.now(), r = lastReal ? Math.min(0.5, (now - lastReal) / 1000) : 0; lastReal = now; warm += r;
    const fps = sc.game.loop.actualFps, lim = slow ? 26 : 45;   // 30 fps'e kilitli telefon (düşük güç modu) 2. kademeye düşmez
    low = warm > 2 && fps < lim ? low + r : 0;
    if (low >= 2 && S.guard !== false) { slow++; low = 0; }
    S.t += Math.min(50, dtMs) / 1000;
    S.draw(S.t, false, slow > 0);
  };
  S.slow = () => slow;
  return S;
}
