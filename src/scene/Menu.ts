import { VERSION } from '../version';
import Phaser from 'phaser';
import { SET, beep, buzz, saveSet, sfx } from '../audio';
import { AREAS, LEVELS, NLEV, PER_AREA, RES_SYM, goalText, kitText, levelTags, taskShort, taskText } from '../data/levels';
import { BOOST, ENG, UPG } from '../data/progress';
import { BOSS, RULES } from '../data/rules';
import { BTN_BRASS, BTN_GO, badge, a11yIcon, drawGear, drawMachine, guideHandIcon, makeButton, setToggles, taskIcon } from '../draw';
import { LIFE, META, TEST, bitCount, canPlay, fmtMs, infLeft, lifeFree, lifeWait, refillLives, saveMeta, saveRun, setTestMode, setupDaily, setupLevel, starBits, state } from '../state';
import { DAILY_SCRAP, DAILY_UNLOCK, dailyInfo, dayKey, dayLabel, makeDaily, msToMidnight, streakDots, twistIcon, twistWord } from '../data/daily';
import { MACHINES, TILES } from '../data/machines';
import { CYAN, drawBigChest, drawCalendar, drawCalStrip } from './dailyui';
import { COSMETICS, PIECES, PACK_COST, WRENCH_COST, buyCos, cosState, dailyOffer, mapChest } from '../data/rewards';
import { drawCosArt, drawPieces } from './cosui';
import { drawWrench } from './wrench';
import { C, D, FONT, FRAME, FS, PAL, THEMES, T, UI, applyPal } from '../theme';
import { DialogPart } from './dialog';
import { ICON, hasEmoji, iconText, ribbon as uiRibbon, button as uiButton, roundBtn as uiRoundBtn, statPill, card as uiCard, creamBox, icon as uiIcon, pano, pill as uiPill, timeBadge, tip as uiTip, txt as uiTxt } from '../ui';
import { avatarBadge, openProfile, pencil, profile } from './profile';
import { RIZA_LINES, compId } from '../data/companion';
import { companionTap, drawCompanion } from './companion';
import { pageShelf, upgImage } from './shelf';
import { assetImage, hasAsset } from '../assets';
import { alertCard, artClear, artHeart, artNoLives, artScrap } from '../alert';

// Menü sahnesi: alt çubukta 5 sekme. Ortadaki Atölye ana sayfadır.
const TABS = [
  { key: 'shop',  label: 'Dükkan' },
  { key: 'eng',   label: 'Ustalar' },
  { key: 'home',  label: 'Atölye' },
  { key: 'map',   label: 'Harita' },
  { key: 'stats', label: 'Rekorlar' },
];
const PURPLE = { bar: 0x4a2f9a, barHi: 0x6a4ac8, head: 0x5a3fb0, tab: 0xe0b450, tabDark: 0x9a7424 };
const BTN_OFF = { base: 0x3a4466, dark: 0x252d47, text: '#8e97b8' };
const BTN_RED = { base: 0xe0564a, dark: 0x8a2a22, text: '#fff2e8' };
const drawOwner = (g, x, y, s) => DialogPart.prototype.drawOwner.call(null, g, x, y, s);

export class Menu extends Phaser.Scene {
  [key: string]: any;
  constructor() { super('menu'); }

  init(data) { this.tab = (data && data.tab) || state.menuTab || 'home'; this.reopen = data && data.reopen != null ? data.reopen : null; }

  create() {
    const W = this.scale.width, H = this.scale.height;
    this.W = W; this.H = H; this.pad = 16 * D;
    this.barH = Math.min(84 * D, H * 0.11);
    this.page = null; this.popup = null; this.drag = null; this.mapView = null;
    state.menuTab = this.tab;
    this.drawPage();
    this.drawBar();
    if (TEST) this.add.text(W / 2, 4 * D, 'TEST MODU · kayıt tutulmaz', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#ffffff', backgroundColor: '#c0392b', padding: { x: 6 * D, y: 2 * D } }).setOrigin(0.5, 0).setDepth(260);
    this.scale.once('resize', () => this.scene.restart({ tab: this.tab }));
    // can bitince oyundan gelindiyse ya da can dolduruldaysa level penceresini aç
    const ro = this.reopen != null ? this.reopen : state.lifeAsk;
    state.lifeAsk = null;
    if (ro != null) { this.pick = {}; this.sel = ro; this.openLevel(); }
    this.input.on('pointerdown', p => { this.drag = { y0: p.y, s0: this.scrollY || 0, moved: false }; });
    this.input.on('pointermove', p => {
      if (!this.drag || !p.isDown || !this.scrollBox) return;
      const dy = p.y - this.drag.y0;
      if (Math.abs(dy) > 8 * D) this.drag.moved = true;
      if (this.drag.moved) this.setScroll(this.drag.s0 + dy);
    });
    this.input.on('pointerup', () => { this.time.delayedCall(0, () => { this.drag = null; }); });
    (window as any).__menu = this;
    // geri tuşu: önce uyarı/pencere kapanır, sonra ana sekmeye dönülür, ana sekmede bir şey olmaz
    this.alert = null;
    try { history.pushState({ tt: 1 }, ''); } catch (e) { /* yok */ }
    const onPop = () => { try { history.pushState({ tt: 1 }, ''); } catch (e) { /* yok */ } this.onBack(); };
    window.addEventListener('popstate', onPop);
    (window as any).__back = () => this.onBack();
    this.events.once('shutdown', () => window.removeEventListener('popstate', onPop));
  }
  onBack() {
    if (this.alert) { this.alert.close(); return; }
    if (this.popup && this.popup.scene) { this.popup.destroy(); this.popup = null; this.lifeCd = null; sfx.tap(); return; }
    if (this.tab !== 'home') { sfx.tap(); this.scene.restart({ tab: 'home' }); }
  }
  // canlar bitti: boş kalp + saat, tek satır geri sayım, doldur düğmesi
  noLivesAlert(n) {
    const can = META.scrap >= LIFE.refill;
    const cd = this.add.text(0, 0, `⏱ ${fmtMs(lifeWait())}`, { fontFamily: FONT, fontSize: Math.round(FS.l) + 'px', fontStyle: '700', color: '#3a2205' }).setOrigin(0.5);
    const extra = can ? null : uiPill(this, 0, 0, 'scrap', `${META.scrap}/${LIFE.refill}`, { h: 28 * D, size: FS.s, alpha: 1 });
    alertCard(this, {
      title: META.lives > 0 ? 'Can doldur' : 'Canlar bitti', art: (sc, sz) => artNoLives(sc, sz), lineObj: cd, line: ' ',
      primary: `❤ Doldur · 🔩 ${LIFE.refill}`, style: can ? BTN_GO : { base: 0x3a4466, dark: 0x252d47, text: '#8e97b8' },
      extra, extraH: extra ? 30 * D : 0,
      onPrimary: (close) => {
        if (!refillLives()) { this.cameras.main.shake(80, 0.004); sfx.bad(); return; }
        [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 0.1, 'triangle', 0.15), i * 80)); buzz([15, 30, 15]);
        close(true); this.scene.restart({ tab: this.tab, reopen: n });
      },
      onClose: () => { this.lifeCd = null; },
    });
    this.lifeCd = cd; this.lifeCdN = n;
  }
  scrapAlert(cost) {
    alertCard(this, { title: 'Hurda az', art: (sc, sz) => artScrap(sc, sz, cost - META.scrap), line: `🔩 ${META.scrap}/${cost}`, primary: 'Tamam', style: BTN_GO, onPrimary: (close) => close() });
  }

  // ---------- alt çubuk ----------
  // alt menü (sade 3c): seçili sekme 12D kalkık pirinç kutu, 48D ikon + etiket; diğerleri sadece 40D ikon (a0.85)
  // B4 alt menü: 84D lacivert, üstte 3D pirinç çizgi; ikonlar 52D renkli ve çerçeveli; seçili sekme 16D kalkık sarı plaka, 64D ikon + etiket
  drawBar() {
    const W = this.W, H = this.H, bh = this.barH, y0 = H - bh;
    const g = this.add.graphics().setDepth(200);
    g.fillStyle(0x000000, 0.35).fillRect(0, y0 - 6 * D, W, 6 * D);
    g.fillStyle(0x2b2160, 1).fillRect(0, y0, W, bh);
    g.fillStyle(FRAME.brass, 1).fillRect(0, y0, W, 3 * D);
    const sel = TABS.findIndex(t => t.key === this.tab);
    const m8 = 8 * D, sw = (W - m8 * 2) / 5;
    TABS.forEach((t, i) => {
      const cx = m8 + sw * (i + 0.5), on = i === sel;
      const ic = this.add.graphics().setDepth(202);
      if (on) {
        const tw = sw - 6 * D, tx = cx - tw / 2, ty = y0 - 16 * D, th = bh + 16 * D, R = 18 * D, K = 2.5 * D;
        g.fillStyle(FRAME.dark, 1).fillRoundedRect(tx - K, ty - K, tw + K * 2, th + K, { tl: R + K, tr: R + K, bl: 0, br: 0 });
        g.fillStyle(FRAME.brassLo, 1).fillRoundedRect(tx, ty, tw, th, { tl: R, tr: R, bl: 0, br: 0 });
        g.fillStyle(FRAME.brass, 1).fillRoundedRect(tx + 3 * D, ty + 3 * D, tw - 6 * D, th - 3 * D, { tl: R - 3 * D, tr: R - 3 * D, bl: 0, br: 0 });
        g.fillStyle(0xffd84a, 1).fillRoundedRect(tx + 6 * D, ty + 6 * D, tw - 12 * D, th - 10 * D, { tl: R - 6 * D, tr: R - 6 * D, bl: 4 * D, br: 4 * D });
        g.fillStyle(0xffffff, 0.4).fillRoundedRect(tx + 12 * D, ty + 9 * D, tw - 24 * D, 6 * D, 3 * D);
        const isz = Math.min(64 * D, th - 42 * D); this.tabIcon(ic, t.key, cx, ty + 6 * D + isz / 2, isz);
        uiTxt(this, cx, ty + th - 16 * D, t.label, FS.s, UI.dark).setOrigin(0.5).setDepth(203);
      } else this.tabIcon(ic, t.key, cx, y0 + bh * 0.5, 52 * D);
      const hit = this.add.rectangle(cx, y0 + bh / 2, sw, bh, 0, 0).setDepth(204).setInteractive();
      hit.on('pointerup', () => { if (t.key !== this.tab) { sfx.tap(); this.scene.restart({ tab: t.key }); } });
    });
  }

  // sekme ikonu: kullanıcı görseli (tab_<key>) varsa o, yoksa kod çizimi
  tabIcon(g, key, x, y, s) { const im = assetImage(this, 'tab_' + key, s); if (im) { im.setPosition(x, y).setDepth(202); return; } this.drawTabIcon(g, key, x, y, s); }
  // renkli çerçeveli sekme ikonu (s kutu): koyu kontur, 2 ton, parlama noktası (görsel gelene kadar kod çizimi)
  drawTabIcon(g, key, x, y, s) {
    const r = s / 2, K = Math.max(2.5 * D, s * 0.05), ink = FRAME.dark, V = (px, py) => new Phaser.Math.Vector2(x + px * r, y + py * r);
    const poly = (pts, c, hi?) => { const P = pts.map(([a, b]) => V(a, b)); g.fillStyle(c, 1).fillPoints(P, true); g.lineStyle(K, ink, 1).strokePoints(P, true); };
    const rect = (x0, y0, w, h, c, rr = 0.08) => { g.fillStyle(c, 1).fillRoundedRect(x + x0 * r, y + y0 * r, w * r, h * r, rr * r); g.lineStyle(K, ink, 1).strokeRoundedRect(x + x0 * r, y + y0 * r, w * r, h * r, rr * r); };
    const shine = (px, py, rr = 0.09) => g.fillStyle(0xffffff, 0.8).fillCircle(x + px * r, y + py * r, rr * r);
    if (key === 'shop') {          // ahşap tezgâh + kırmızı-beyaz tente
      rect(-0.78, -0.1, 1.56, 0.88, 0xb07a46); g.fillStyle(0x7a5230, 1).fillRect(x - 0.74 * r, y + 0.5 * r, 1.48 * r, 0.24 * r);
      rect(-0.22, 0.12, 0.44, 0.66, 0xffd84a, 0.05);
      for (let i = 0; i < 4; i++) g.fillStyle(i % 2 ? 0xfff3dc : 0xe0564a, 1).fillRect(x + (-0.9 + i * 0.45) * r, y - 0.72 * r, 0.45 * r, 0.5 * r);
      for (let i = 0; i < 4; i++) g.fillStyle(i % 2 ? 0xfff3dc : 0xe0564a, 1).fillCircle(x + (-0.675 + i * 0.45) * r, y - 0.22 * r, 0.225 * r);
      g.lineStyle(K, ink, 1).strokeRect(x - 0.9 * r, y - 0.72 * r, 1.8 * r, 0.5 * r);
      shine(-0.6, -0.58);
    } else if (key === 'eng') {    // çelik İngiliz anahtarı
      g.lineStyle(0.42 * r + K * 2, ink, 1).lineBetween(x - 0.62 * r, y + 0.62 * r, x + 0.25 * r, y - 0.25 * r);
      g.fillStyle(ink, 1).fillCircle(x + 0.42 * r, y - 0.42 * r, 0.52 * r + K).fillCircle(x - 0.62 * r, y + 0.62 * r, 0.21 * r + K);
      g.lineStyle(0.42 * r, 0x9aa3b4, 1).lineBetween(x - 0.62 * r, y + 0.62 * r, x + 0.25 * r, y - 0.25 * r);
      g.fillStyle(0xc9ced8, 1).fillCircle(x + 0.42 * r, y - 0.42 * r, 0.52 * r).fillCircle(x - 0.62 * r, y + 0.62 * r, 0.21 * r);
      g.fillStyle(0x2b2160, 1).fillRect(x + 0.36 * r, y - 1.0 * r, 0.34 * r, 0.5 * r);
      g.lineStyle(0.12 * r, 0xffffff, 0.6).lineBetween(x - 0.5 * r, y + 0.42 * r, x + 0.12 * r, y - 0.2 * r);
      shine(0.22, -0.6);
    } else if (key === 'home') {   // kırmızı tuğla testere çatılı fabrika + baca
      rect(0.42, -0.95, 0.26, 0.6, 0x7e8798, 0.04);
      poly([[-0.85, 0.8], [-0.85, -0.55], [-0.4, -0.15], [-0.4, -0.55], [0.05, -0.15], [0.05, -0.55], [0.85, -0.05], [0.85, 0.8]], 0xd8603a);
      g.fillStyle(0x9a3a22, 1).fillRect(x - 0.8 * r, y + 0.45 * r, 1.6 * r, 0.3 * r);
      rect(-0.62, 0.05, 0.36, 0.3, 0x8fe0ff, 0.04); rect(0.26, 0.05, 0.36, 0.3, 0x8fe0ff, 0.04);
      rect(-0.16, 0.25, 0.32, 0.55, 0xffd84a, 0.04);
      shine(-0.62, -0.3);
    } else if (key === 'map') {    // kırmızı konum iğnesi + katlı harita
      poly([[-0.9, 0.45], [-0.3, 0.25], [0.3, 0.45], [0.9, 0.25], [0.9, 0.85], [0.3, 1.0], [-0.3, 0.8], [-0.9, 1.0]], 0xf3e2c0);
      g.fillStyle(0x5fd38a, 1).fillRect(x - 0.3 * r, y + 0.4 * r, 0.6 * r, 0.06 * r);
      g.fillStyle(ink, 1).fillCircle(x, y - 0.3 * r, 0.58 * r + K).fillTriangle(x - 0.52 * r - K, y - 0.08 * r, x + 0.52 * r + K, y - 0.08 * r, x, y + 0.72 * r + K);
      g.fillStyle(0xa8302a, 1).fillCircle(x, y - 0.3 * r, 0.58 * r).fillTriangle(x - 0.52 * r, y - 0.08 * r, x + 0.52 * r, y - 0.08 * r, x, y + 0.72 * r);
      g.fillStyle(0xf0645a, 1).fillCircle(x - 0.06 * r, y - 0.34 * r, 0.5 * r);
      g.fillStyle(0xfff3dc, 1).fillCircle(x, y - 0.3 * r, 0.22 * r);
      shine(-0.3, -0.6);
    } else {                       // kürsü: altın / gümüş / bronz + yıldız
      rect(-0.3, -0.35, 0.6, 1.15, 0xffcf4a, 0.05); rect(-0.9, 0.05, 0.6, 0.75, 0xc9ced8, 0.05); rect(0.3, 0.25, 0.6, 0.55, 0xd88a4a, 0.05);
      const st = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 0.14 : 0.32; st.push([Math.cos(a) * rr, -0.7 + Math.sin(a) * rr]); }
      poly(st, 0xffd84a);
      shine(-0.18, -0.2, 0.07);
    }
  }

  // ---------- sayfalar ----------
  drawPage() {
    if (this.tab === 'home') this.pageHome();
    else if (this.tab === 'map') this.pageMap();
    else if (this.tab === 'shop') this.pageShop();
    else if (this.tab === 'eng') this.pageEng();
    else this.pageStats();
  }

  // sayfa üstü (sade 4): sayfa başlığı yok, en üstte üst bar; kayan içerik altında kalsın diye zemin şeridi.
  // Harita'da bölge adı kurdelede kalır (this.hdrT)
  header(title) {
    const W = this.W, bot = this.topBar() + 10 * D, map = this.tab === 'map';
    const hh = map ? bot + 50 * D : bot;
    const g = this.add.graphics().setDepth(15);
    g.fillStyle(0x4a3398, 1).fillRect(0, 0, W, hh);
    g.fillStyle(0x000000, 0.25).fillRect(0, hh, W, 4 * D);
    this.hdrT = [];
    if (map) {
      const r = uiRibbon(this, W / 2, bot + 22 * D, Math.min(W * 0.84, 340 * D), title, 40 * D).setDepth(16);
      this.hdrT = [r.list[1]];
    }
    return hh;
  }

  pageBg(top, bot) {
    const g = this.add.graphics();
    g.fillGradientStyle(top, top, bot, bot, 1).fillRect(0, 0, this.W, this.H);
    return g;
  }

  // durum: şu anki level, bitti mi
  curLevel() { return Math.min(META.unlocked || 0, NLEV - 1); }
  allDone() { return false; }
  totalStars() { return META.stars.reduce((a, b) => a + (b || 0), 0); }

  // level penceresi: bilgi, ödül ve güçlendirici seçimi; Oyna ile geçiş efekti
  play(n = this.curLevel()) {
    sfx.tap();
    if (n === this.curLevel() && this.allDone()) { this.startLevel(); return; }
    this.pick = this.pick || {};
    this.sel = n;
    this.openLevel();
  }

  openLevel(noAnim = false) {
    if (this.popup) this.popup.destroy();
    const W = this.W, n = this.sel != null ? this.sel : this.curLevel(), L = LEVELS[n], boss = BOSS[n];
    if (!canPlay(n)) { this.popup = null; this.noLivesAlert(n); return; }
    const bits = starBits(n), again = TEST || n < this.curLevel(), hard = !!(boss || L.hard);
    const close = () => { this.popup = null; this.sel = null; this.scene.restart({ tab: this.tab }); };
    // −1 kırık kalp rozeti: can gidecekse Oyna'nın sol üst köşesinde
    let lifeBadge = null;
    if (!lifeFree(n)) {
      lifeBadge = this.add.container(0, 0);
      const bg = this.add.graphics(); bg.fillStyle(UI.ink, 1).fillCircle(0, 0, 22 * D).fillStyle(UI.cream, 1).fillCircle(0, 0, 19 * D);
      const hi = uiIcon(this, 'broken', 24 * D); hi.setPosition(-5 * D, -1 * D);
      lifeBadge.add([bg, hi, uiTxt(this, 11 * D, 6 * D, '−1', FS.s).setOrigin(0.5)]);
    }
    const P = pano(this, {
      title: `Level ${n + 1}`, ribbonKind: hard ? 'hard' : 'normal', ribbonIcon: hard ? 'skull' : null, noAnim,
      onClose: close,
      primary: { label: TEST ? 'Test et' : 'Oyna', kind: 'go', onTap: () => this.startLevel(), badge: lifeBadge },
      build: (b, y, pw) => {
        const iw = pw - 32 * D, x0 = -iw / 2;
        // 1) hedef kutusu: solda süre rozeti, ortada büyük hedef, sağ üstte olay ikonları
        const bh = 92 * D;
        b.add(creamBox(this, x0, y, iw, bh));
        b.add(timeBadge(this, x0 + 46 * D, y + bh / 2, 64 * D, L.time));
        const gx = 24 * D, gy = y + bh / 2;
        if (Array.isArray(L.order)) {   // sıralı sipariş: adım ikonları, altında sayılar
          const m = L.order.length, sp = Math.min(64 * D, (iw - 110 * D) / m);
          L.order.forEach((o, i) => {
            const x = gx + (i - (m - 1) / 2) * sp;
            const ic = uiIcon(this, RES_SYM[o.res], 30 * D); ic.setPosition(x, gy - 12 * D); b.add(ic);
            b.add(uiTxt(this, x, gy + 20 * D, String(o.n), FS.l, UI.dark).setOrigin(0.5));
            if (i < m - 1) b.add(uiTxt(this, x + sp / 2, gy - 12 * D, '›', FS.l, '#9a8a6a').setOrigin(0.5));
          });
        } else {
          const ic = uiIcon(this, '✦', 40 * D); ic.setPosition(gx - 34 * D, gy); b.add(ic);
          b.add(uiTxt(this, gx - 8 * D, gy, String(L.goal), FS.h, UI.dark).setOrigin(0, 0.5));
        }
        const ev = [];
        if (L.race) ev.push(['🏁', 'Rıza ile yarış']);
        if (L.steam) ev.push(['💨', `Buhar sızıntısı x${L.steam}`]);
        if (L.gold) ev.push(['✨', 'Altın saat']);
        Object.values(L.tiles || {}).forEach((t: any) => { if (!ev.some(e => e[2] === t)) ev.push([TILES[t].icon, TILES[t].title.replace(/^\S+\s/, ''), t]); });
        if (boss) ev.push(['☠', boss.name]);
        if (SET.easy) ev.push(['🐢', 'Kolay mod']);
        ev.forEach(([ic, tt], i) => {
          const ex = x0 + iw - 18 * D - i * 30 * D, ey = y + 18 * D, eg = this.add.graphics();
          eg.fillStyle(UI.ink, 0.85).fillCircle(ex, ey, 13 * D);
          b.add([eg, ic === '🐢' ? uiTxt(this, ex, ey, ic, 16 * D, '#ffffff', { stroke: undefined, strokeThickness: 0 }).setOrigin(0.5) : uiIcon(this, ic, 20 * D).setPosition(ex, ey)]);
          const z = this.add.zone(ex, ey, 28 * D, 28 * D).setInteractive(); b.add(z);
          z.on('pointerup', () => { const m = z.getWorldTransformMatrix(); sfx.tap(); uiTip(this, m.tx, m.ty - 12 * D, tt); });
        });
        y += bh + 16 * D;
        // 2) kit satırı: makine resimleri 48D + x3 rozeti
        const kitKeys = ['crank', 'press', 'mint', 'fan', 'auto', 'fuse', 'ring', 'plate'].filter(t => L.kit[t]);
        const ks = 48 * D, sp = Math.min(64 * D, iw / Math.max(1, kitKeys.length));
        kitKeys.forEach((t, i) => {
          const x = (i - (kitKeys.length - 1) / 2) * sp, yy = y + ks / 2;
          let m;
          if (t === 'ring' || t === 'plate') {
            m = this.add.graphics().setPosition(x, yy);
            if (t === 'ring') m.lineStyle(ks * 0.14, 0x9a7424, 1).strokeCircle(0, 2 * D, ks * 0.3).lineStyle(ks * 0.12, 0xe0b450, 1).strokeCircle(0, 0, ks * 0.3);
            else { m.fillStyle(0x5a6680, 1).fillRoundedRect(-ks * 0.34, -ks * 0.22 + 3 * D, ks * 0.68, ks * 0.44, ks * 0.08); m.fillStyle(0x9fb0c8, 1).fillRoundedRect(-ks * 0.34, -ks * 0.22, ks * 0.68, ks * 0.44, ks * 0.08); }
          } else m = drawMachine(this, t, ks * 0.9).setPosition(x, yy);
          b.add([m, uiPill(this, x + ks * 0.42, yy - ks * 0.38, null, 'x' + L.kit[t], { h: 22 * D, size: FS.s, fill: UI.ink, alpha: 1 })]);
          const z = this.add.zone(x, yy, ks, ks).setInteractive(); b.add(z);
          z.on('pointerup', () => { const mm = z.getWorldTransformMatrix(); sfx.tap(); uiTip(this, mm.tx, mm.ty - ks / 2, (MACHINES[t] && MACHINES[t].name) || (t === 'ring' ? 'Halka' : 'Plaka')); });
        });
        y += ks + 16 * D;
        // 3) yıldız satırı: 3 yıldız, altında tek ikon; dokununca ipucu
        const tips = ['Hedefi tut', `%${Math.round(RULES.timeStar * 100)} süre kalsın`, taskText(L.task)];
        const under = ['✦', 'clock', null];
        const ss = 40 * D, sp3 = Math.min(96 * D, iw / 3);
        for (let i = 0; i < 3; i++) {
          const x = (i - 1) * sp3, st = uiIcon(this, bits & (1 << i) ? 'star' : 'starOff', ss); st.setPosition(x, y + ss / 2); b.add(st);
          const ui = under[i] ? uiIcon(this, under[i], 24 * D) : (L.task.type === 'perfect' ? uiIcon(this, 'check', 24 * D) : taskIcon(this, L.task.type, 0, 0, 24 * D));
          ui.setPosition(x, y + ss + 16 * D); b.add(ui);
          const z = this.add.zone(x, y + ss / 2 + 12 * D, sp3 * 0.9, ss + 28 * D).setInteractive(); b.add(z);
          z.on('pointerup', () => { const m = z.getWorldTransformMatrix(); sfx.tap(); uiTip(this, m.tx, m.ty - ss / 2 - 8 * D, tips[i]); });
        }
        y += ss + 32 * D + 16 * D;
        // 4) güçlendiriciler: 3 kart 72D; sayı ya da fiyat hapı, seçilince yeşil kenar + ✓; basılı tutunca açıklama
        const cs = 72 * D, gap = 12 * D;
        Object.keys(BOOST).forEach((key, i) => {
          const bo = BOOST[key], on = !!this.pick[key], cnt = META.boost[key] || 0;
          const x = (i - 1) * (cs + gap), bim = key === 'cash' ? null : assetImage(this, key === 'time' ? 'shop_time' : 'shop_cool', 56 * D), c = uiCard(this, x, y + (cs + 14 * D) / 2, cs, cs + 14 * D, bim ? this.add.container(0, 0, [bim]) : key === 'cash' ? 'gem' : ICON[key], cnt > 0 || on ? null : 'scrap', cnt > 0 || on ? `x${cnt}` : bo.cost, { sel: on, isz: 36 * D });
          b.add(c);
          const z = this.add.zone(x, c.y, cs, cs + 14 * D).setInteractive(); b.add(z);
          let tm = null, shown = false;
          z.on('pointerdown', () => { shown = false; tm = this.time.delayedCall(450, () => { shown = true; const m = z.getWorldTransformMatrix(); uiTip(this, m.tx, m.ty - cs / 2, bo.desc.replace(/\.$/, '')); }); });
          z.on('pointerout', () => { if (tm) tm.remove(); });
          z.on('pointerup', () => { if (tm) tm.remove(); if (!shown) this.toggleBoost(key); });
        });
        y += cs + 14 * D;
        return y;
      },
    });
    this.lifeCd = null;
    // canın gittiği ilk level: tek seferlik ipucu rozetin üstünde
    if (lifeBadge && n === LIFE.freeUntil && !META.lifeSeen && !TEST && !noAnim) {
      this.lifeHint = true;
      this.time.delayedCall(350, () => { if (!lifeBadge.scene) return; const m = lifeBadge.getWorldTransformMatrix(); uiTip(this, m.tx, m.ty - 18 * D, 'Kaybedersen ❤ gider'); });
    }
    this.popup = P;
  }

  toggleBoost(key) {
    const b = BOOST[key];
    if (this.pick[key]) { delete this.pick[key]; sfx.tap(); }
    else if ((META.boost[key] || 0) > 0) { this.pick[key] = true; sfx.pick(); }
    else if (META.scrap >= b.cost) { META.scrap -= b.cost; META.boost[key] = 1; saveMeta(); this.pick[key] = true; [523, 784].forEach((f, i) => setTimeout(() => beep(f, 0.1, 'triangle', 0.15), i * 80)); }
    else { this.cameras.main.shake(80, 0.004); sfx.bad(); return; }
    this.openLevel(true);
  }

  // Oyna: seçilen güçlendiriciler harcanır, daire kapanır, logo görünür, oyun açılır
  startLevel() {
    if (!canPlay(this.sel != null ? this.sel : this.curLevel())) { sfx.bad(); return; }
    if (this.lifeHint) { META.lifeSeen = true; this.lifeHint = false; }
    const pick = this.pick || {};
    Object.keys(pick).forEach(kk => { META.boost[kk] = Math.max(0, (META.boost[kk] || 0) - 1); });
    saveMeta();
    state.boostPick = Object.assign({}, pick); this.pick = {};
    const n = this.sel != null ? this.sel : this.curLevel(); this.sel = null;
    // her level bağımsız: aynı levelin yarım kurulumu varsa o, yoksa sıfırdan
    if (!(state.round === n && state.phase === 'build')) { setupLevel(n); if (compId() === 'riza' && RIZA_LINES[n]) state.storyLines = [RIZA_LINES[n]]; }
    else state.result = null;
    saveRun();
    state.enterFx = true; state.menuTab = 'home';
    sfx.pick(); buzz(20);
    this.irisToBuild(AREAS[LEVELS[n].area]);
  }
  // 📅 Günlük Vardiya: can gitmez, güçlendirici yok
  startDaily() {
    if (this.popup) { this.popup.destroy(); this.popup = null; }
    setupDaily();
    state.boostPick = {}; state.enterFx = true; state.menuTab = 'home';
    sfx.pick(); buzz(20);
    this.irisToBuild({ glow: CYAN.edge });
  }
  // dışarıdan içe kapanan daire ve logo, sonra oyun
  irisToBuild(A) {
    const W = this.W, H = this.H;
    const cx = W / 2, cy = H / 2, Rmax = Math.hypot(W, H) / 2 + 20 * D;
    // dışarıdan içe kapanan daire: kalın çember çizgisiyle
    const iris = this.add.graphics().setDepth(400);
    const o = { r: Rmax };
    const draw = () => { iris.clear(); const th = Rmax * 2; iris.lineStyle(th, 0x5b2a9a, 1).strokeCircle(cx, cy, o.r + th / 2); };
    draw();
    this.tweens.add({ targets: o, r: Math.min(W, H) * 0.22, duration: 380, ease: 'Cubic.in', onUpdate: draw, onComplete: () => {
      // logo: çark ve yıldız
      const logo = this.add.graphics().setDepth(401).setPosition(cx, cy);
      const r = Math.min(W, H) * 0.14;
      logo.fillStyle(0x9a4a22, 1);
      for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; logo.fillCircle(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1 + 4 * D, r * 0.3); }
      logo.fillCircle(0, 4 * D, r);
      logo.fillStyle(0xe0a26a, 1);
      for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; logo.fillCircle(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1, r * 0.3); }
      logo.fillCircle(0, 0, r);
      logo.fillStyle(0x1b2238, 1).fillCircle(0, 0, r * 0.62);
      const star = this.add.star(cx, cy, 5, r * 0.22, r * 0.5, A.glow).setDepth(402);
      logo.setScale(0); star.setScale(0);
      this.tweens.add({ targets: [logo, star], scale: 1, duration: 260, ease: 'Back.out' });
      this.tweens.add({ targets: o, r: 0, duration: 300, delay: 260, ease: 'Cubic.in', onUpdate: draw });
      this.tweens.add({ targets: [logo, star], angle: 90, duration: 520, delay: 100 });
      this.time.delayedCall(620, () => { const bg = this.add.rectangle(0, 0, W, H, 0x5b2a9a, 1).setOrigin(0).setDepth(399); this.scene.start('build'); });
    } });
  }

  // ===================== ATÖLYE (ana sayfa) =====================
  pageHome() {
    const W = this.W, H = this.H, pad = this.pad;
    const n = this.curLevel(), L = LEVELS[n], A = AREAS[L.area];
    // gece gökyüzü ve atölye duvarı
    this.pageBg(A.sky, 0x2e2270);
    const barTop = this.topBar();
    // yerleşim alttan yukarı: alt menü (seçili sekme 12D kalkık) ← 20D ← ana düğme 72D ← 18D ← sahne (üst bar ile düğme arasında ortalı)
    const bh2 = 92 * D, lw = W - 56 * D, lx = W / 2;   // B3: ekranın en büyük ögesi
    const by2 = H - this.barH - 16 * D - 34 * D - bh2 / 2,   // seçili sekme plakası (16D) + zor rozeti (24D) için yer
      levelTop = by2 - bh2 / 2 - 18 * D, ly = by2;
    const top0 = H * 0.18 - 56 * D, sH = H * 0.6 - top0, avail = levelTop - barTop - 12 * D;
    const SC = Math.min(1, avail / sH), sTop = barTop + 12 * D + Math.max(0, avail - sH * SC) * 0.3;
    const oy = sTop - top0 * SC, Y = (v) => oy + v * SC;
    const wg = this.add.graphics();   // duvar ve zemin tam genişlikte, ölçeksiz (sahnenin altında)
    const sc = this.add.container(W * (1 - SC) / 2, oy).setScale(SC);
    const g = this.add.graphics(); sc.add(g);
    const floorY = H * 0.6, homeBg = assetImage(this, 'bg_home', 1);
    if (homeBg) {   // Gemini atölye odası: tezgâhın üst çizgisi (görselin %63'ü) zemine oturur, ekranı kaplar
      const f0 = Y(floorY), iw = homeBg.width, ih = homeBg.height, L0 = 0.632;
      homeBg.setOrigin(0.5, L0).setPosition(W / 2, f0).setScale(Math.max(W / iw, f0 / (ih * L0), (H - this.barH - f0) / (ih * (1 - L0))));
      this.children.moveBelow(homeBg, wg);
    } else this.homeRoom(sc, g, wg, A, SC, Y);
    // eşlikçi (profilde seçilen; pişirilmiş tek resim, dokununca kazanma ünlemi) ve iki makine (statik)
    const s = Math.min(W * 0.24, H * 0.115);
    const og = drawCompanion(this, compId(), s).setPosition(W * 0.5, floorY); sc.add(og);
    companionTap(this, og);
    // yandaki iki makine her ekranda görünür; kısa ekranda eşlikçiyle birlikte küçülür (kullanıcı isteği)
    const ms = Math.min(W * 0.2, 90 * D, s * 0.95);
    this.homeMachines = [['crank', 0.17], ['press', 0.83]].map(([t, fx]) => { const ex = (12 * D + ms * 0.5 - sc.x) / SC, x = H < 760 * D ? (fx as number) < 0.5 ? ex : W - ex : W * (fx as number); const m = drawMachine(this, t, ms).setPosition(x, floorY - ms * 0.3); sc.add(m); return m; });   // kısa ekranda tezgâhın uçlarında (kenardan 12D)

    // 📅 sahnenin sağ üstünde Günlük Vardiya ikonu (sol üst 64D yer ileride gelecek etkinliklere ayrıldı)
    this.dailyIcon(W - pad - 32 * D, sTop + 36 * D);

    // can tanıtımı: can harcanan ilk levele gelince el kalp hapını gösterir (bir kez)
    if (n === LIFE.freeUntil && !META.lifeSeen && !TEST && this.heartPill) {
      const hand = guideHandIcon(this, this.heartPill.x, this.heartPill.y + 22 * D, FS.h, !!SET.left).setDepth(25);
      this.tweens.add({ targets: hand, y: hand.y + 10 * D, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }

    // ana düğme: birincil yeşil, tek satır 'Level N', nabız yok
    if (this.allDone()) {
      uiButton(this, lx, ly, lw, bh2, 'Hepsi bitti! ★', 'go', () => this.play()).setDepth(30);
    } else {
      const hard = !!(BOSS[n] || L.hard);   // zor/boss: kırmızı düğme + altında ortalı 40D altıgen rozet (kafatası / taç)
      const btn = uiButton(this, lx, by2, lw, bh2, `Level ${n + 1}`, hard ? 'danger' : 'go', () => this.play()).setDepth(31);
      btn.label.setFontSize(Math.round(40 * D));   // kullanıcı isteği: sadece 'Level N' (süre/hedef level penceresinde)
      if (hard) {
        const bb = this.add.graphics().setDepth(32), R = 26 * D, bx = lx, byy = by2 + bh2 / 2;   // 52D, alt kenara yarı yarıya biner
        const hex = (r) => { const pts = []; for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; pts.push(new Phaser.Math.Vector2(bx + Math.cos(a) * r, byy + Math.sin(a) * r)); } return pts; };
        bb.fillStyle(0x000000, 0.3).fillPoints(hex(R + 3 * D).map(p => new Phaser.Math.Vector2(p.x, p.y + 3 * D)), true);
        bb.fillStyle(FRAME.dark, 1).fillPoints(hex(R + 3 * D), true).fillStyle(FRAME.brass, 1).fillPoints(hex(R), true).fillStyle(UI.hard, 1).fillPoints(hex(R - 4 * D), true);
        if (BOSS[n] && hasAsset(this, 'ic_crown')) uiIcon(this, 'crown', 34 * D).setPosition(bx, byy).setDepth(33);
        else if (BOSS[n]) {   // taç
          const c = 0xffd84a, w = 30 * D, h = 20 * D, x0 = bx - w / 2, y0 = byy - h * 0.35;
          bb.fillStyle(c, 1).fillPoints([[x0, y0 + h], [x0, y0], [x0 + w * 0.25, y0 + h * 0.45], [bx, y0 - h * 0.15], [x0 + w * 0.75, y0 + h * 0.45], [x0 + w, y0], [x0 + w, y0 + h]].map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
          bb.lineStyle(2 * D, FRAME.dark, 1).strokePoints([[x0, y0 + h], [x0, y0], [x0 + w * 0.25, y0 + h * 0.45], [bx, y0 - h * 0.15], [x0 + w * 0.75, y0 + h * 0.45], [x0 + w, y0], [x0 + w, y0 + h]].map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
        } else { const sk = uiIcon(this, 'skull', 30 * D).setDepth(33); sk.setPosition(bx, byy); }
      }
    }
  }

  // görsel yokken kodla çizilen oda (pencere, tuğla duvar, tezgâh, fener)
  homeRoom(sc, g, wg, A, SC, Y) {
    const W = this.W, H = this.H;
    const wallTop = H * 0.18;
    // pencere: ay ve şehir silueti
    const wx = W * 0.12, ww = W * 0.76, wy = wallTop + H * 0.02, wh = H * 0.26;
    // gün batımı gökyüzü ve güneş
    const skyG = this.add.graphics(), skyM = this.make.graphics({ add: false } as any);
    skyM.fillStyle(0xffffff, 1).fillRoundedRect(wx, wy, ww, wh, { tl: ww / 2, tr: ww / 2, bl: 8 * D, br: 8 * D });
    const c1 = Phaser.Display.Color.ValueToColor(0x6a6ae0), c2 = Phaser.Display.Color.ValueToColor(0xffa070), nb = 16;
    for (let i = 0; i < nb; i++) { const c = Phaser.Display.Color.Interpolate.ColorWithColor(c1, c2, nb - 1, i); skyG.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1).fillRect(wx, wy + wh * i / nb, ww, wh / nb + 1); }
    skyM.setScale(SC).setPosition(sc.x, sc.y);
    skyG.setMask(skyM.createGeometryMask());
    sc.addAt(skyG, 0);   // gökyüzü binaların ve çerçevenin altında
    g.fillStyle(0xffe9a0, 0.35).fillCircle(wx + ww * 0.7, wy + wh * 0.52, ww * 0.11);
    g.fillStyle(0xfff2c4, 1).fillCircle(wx + ww * 0.7, wy + wh * 0.52, ww * 0.075);
    const rnd = new Phaser.Math.RandomDataGenerator(['tik']);
    for (let i = 0; i < 9; i++) {
      const bw = ww / 9, bh = wh * rnd.realInRange(0.18, 0.45), bx = wx + i * bw;
      g.fillStyle(0x3a3480, 1).fillRect(bx, wy + wh - bh, bw - 2 * D, bh);
      for (let k = 0; k < 3; k++) if (rnd.frac() < 0.5) g.fillStyle(A.glow, 0.7).fillRect(bx + bw * 0.3, wy + wh - bh + 6 * D + k * 10 * D, 4 * D, 4 * D);
    }
    g.lineStyle(6 * D, 0x6e3518, 1).strokeRoundedRect(wx, wy, ww, wh, { tl: ww / 2, tr: ww / 2, bl: 8 * D, br: 8 * D });
    g.lineStyle(4 * D, 0x6e3518, 1).lineBetween(wx + ww / 2, wy, wx + ww / 2, wy + wh).lineBetween(wx, wy + wh * 0.55, wx + ww, wy + wh * 0.55);
    // tuğla duvar ve tezgâh
    const floorY = H * 0.6;
    const w0 = Y(wy + wh + 6 * D), f0 = Y(floorY);
    wg.fillStyle(0x9a4a42, 1).fillRect(0, w0, W, f0 - w0);
    wg.lineStyle(1.5 * D, 0xb4605a, 1);
    for (let y = w0, r = 0; y < f0; y += 14 * D, r++) { wg.lineBetween(0, y, W, y); for (let x = (r % 2) * 17 * D; x < W; x += 34 * D) wg.lineBetween(x, y, x, Math.min(f0, y + 14 * D)); }
    wg.fillStyle(0x9a5428, 1).fillRect(0, f0, W, H - f0);
    wg.fillStyle(0xc0703a, 1).fillRect(0, f0, W, 8 * D);
    // tek asılı fener (statik, hale yok)
    {
      const x = W * 0.5, y = wallTop - 14 * D;
      g.lineStyle(2 * D, 0x9a7424, 1).lineBetween(x, y - 40 * D, x, y);
      g.fillStyle(A.glow, 0.16).fillCircle(x, y + 18 * D, 40 * D);
      g.fillStyle(0x9a7424, 1).fillRect(x - 9 * D, y, 18 * D, 5 * D);
      g.fillStyle(A.glow, 1).fillRoundedRect(x - 8 * D, y + 5 * D, 16 * D, 24 * D, 5 * D);
      g.fillStyle(0xffffff, 0.5).fillRect(x - 3 * D, y + 9 * D, 3 * D, 14 * D);
      g.fillStyle(0x9a7424, 1).fillRect(x - 9 * D, y + 28 * D, 18 * D, 4 * D);
    }
  }

  // ===================== ÜST BAR (sade 3a) =====================
  // profil resmi + kalem rozeti, ★ / ❤ / 🔩 hapları (ikon 4D dışarı taşar), ⚙ 48D. Alt kenarın y'sini döndürür
  topBar() {
    // Tek satır üst bar (03 §2 + düzeltme): avatar 48 | ★ | ❤ (+ içinde) | 🔩 | ⚙ 40. İkon 40D hapın sol başlığı: hapın sol kenarı ikon merkezinden başlar,
    // ikonun sol yarısı dışarıda ama komşuya değmez (haplar arası 10D). Dar ekranda aynı oranla küçülür
    const W = this.W, f = Math.min(1, (W - 20 * D) / (370 * D)), U = (v) => v * D * f;
    const S = U(48), ty = Math.max(12 * D, this.H * 0.016), cy = ty + U(26), x0 = 10 * D, IH = 20;   // IH: ikonun hap dışındaki yarısı
    const sizes = [48, 48 + IH, 92 + IH, 52 + IH, 40], gaps = [U(6), U(10), U(10), U(4)];   // hap boyları + dışarıdaki ikon yarısı
    sizes[2] += (W - 20 * D - gaps.reduce((a, b) => a + b, 0)) / (D * f) - sizes.reduce((a, b) => a + b, 0);   // artan/eksik pay ❤ hapına
    const xs: number[] = []; let xx = x0; sizes.forEach((sz, i) => { xs.push(xx + U(sz) / 2); xx += U(sz) + (gaps[i] || 0); });
    const fr = this.add.graphics().setDepth(19), ax = x0;
    fr.fillStyle(0x000000, 0.25).fillRoundedRect(ax - 2.5 * D, ty - 2.5 * D + 3 * D, S + 5 * D, S + 5 * D, U(14) + 2.5 * D);
    fr.fillStyle(FRAME.dark, 1).fillRoundedRect(ax - 2.5 * D, ty - 2.5 * D, S + 5 * D, S + 5 * D, U(14) + 2.5 * D);
    fr.fillStyle(FRAME.brass, 1).fillRoundedRect(ax, ty, S, S, U(14));
    fr.fillStyle(0xffffff, 0.35).fillRoundedRect(ax + 6 * D, ty + 1.5 * D, S - 12 * D, 2 * D, 1 * D);
    const av = avatarBadge(this, ax + S / 2, cy, S - 7 * D).setDepth(20);
    av.syncMask();
    pencil(this, ax + S - 2 * D, ty + S - 2 * D, U(15)).setDepth(21);
    const az = this.add.zone(ax + S / 2, cy, S + 8 * D, S + 8 * D).setInteractive().setDepth(22);
    az.on('pointerup', () => { if (this.popup || this.alert) return; sfx.tap(); openProfile(this); });
    // ⚙: kullanıcı görseli düğmenin kendisi (arkada daire yok); yoksa eski pirinç daire
    const gd = U(40), gx = xs[4];
    const gk: any = this.add.container(gx, cy).setDepth(20);
    const gim = assetImage(this, 'ic_settings', gd);
    if (gim) gk.add([this.add.graphics().fillStyle(0x000000, 0.28).fillEllipse(0, gd * 0.44, gd * 0.8, gd * 0.18), gim]);
    else {
      const gg = this.add.graphics();
      gg.fillStyle(0x000000, 0.3).fillCircle(0, 3 * D, gd / 2 + 2.5 * D).fillStyle(FRAME.dark, 1).fillCircle(0, 0, gd / 2 + 2.5 * D).fillStyle(FRAME.brass, 1).fillCircle(0, 0, gd / 2).fillStyle(0x2b2160, 1).fillCircle(0, 0, gd / 2 - 4 * D);
      const gi = this.add.graphics(); drawGear(gi, 0, 0, gd * 0.22, 0xfff3dc, 0x2b2160); gk.add([gg, gi]);
    }
    gk.setSize(gd + 8 * D, gd + 8 * D).setInteractive();
    gk.on('pointerdown', () => gk.setScale(0.92)); gk.on('pointerout', () => gk.setScale(1));
    gk.on('pointerup', () => { gk.setScale(1); if (!this.popup) this.openSettings(); });
    // haplar: ikon soldan 10D taşar → hap gövdesi ayrılan alanın sağına kayar
    const po = { h: U(34), isz: U(40), over: U(IH), fs: U(20), minFs: U(12), plusIn: true, pr: U(9), padL: U(2), padR: U(8) };
    const mk = (i, ic, v, plus = null, fs = po.fs) => statPill(this, xs[i] + U(IH) / 2, cy, U(sizes[i] - IH), ic, v, Object.assign({ plus }, po, { fs })).setDepth(20);
    mk(1, 'star', this.totalStars());
    const hp = mk(2, 'heart', '', () => {   // can doldurma Pano'su
      if (this.popup || this.alert) return; sfx.tap();
      if (META.lives >= LIFE.max || infLeft() > 0) { uiTip(this, hp.x, cy + U(24), 'Canlar dolu', 600, true); return; }
      this.noLivesAlert(null);
    }, U(18));
    this.heartPill = hp; this.lifeTxt = hp.t;
    this.lifeNum = uiTxt(this, hp.ic.x, 1 * D, '', U(18), '#ffffff', { stroke: UI.inkS, strokeThickness: 4 * D });
    this.lifeNum.setOrigin(0.5); hp.add(this.lifeNum);
    const sp = mk(3, 'scrap', META.scrap);   // + yok: dükkân alt menüde; hapa dokununca yine Dükkân açılır
    const sz2 = this.add.zone(sp.x - U(IH) / 2, cy, U(sizes[3]), U(44)).setInteractive().setDepth(22);
    sz2.on('pointerup', () => { if (this.popup || this.alert) return; sfx.tap(); if (this.tab !== 'shop') this.scene.restart({ tab: 'shop' }); });
    this.updateLives();
    return ty + S + 10 * D;
  }

  // ===================== 📅 GÜNLÜK VARDİYA =====================
  // Atölye etkinlik ikonu (64D yuvarlak): takvim yaprağı + günün sayısı, altında geri sayım hapı, oynanmadıysa kırmızı nokta
  dailyIcon(x, y) {
    const locked = (META.unlocked || 0) < DAILY_UNLOCK && !TEST, info = dailyInfo(META), d = 64 * D;
    const cal = drawCalendar(this, 0, 0, d * 0.52, new Date().getDate(), locked);
    uiRoundBtn(this, x, y, d, cal, () => {
      if (locked) { sfx.bad(); uiTip(this, x, y + d / 2 + 26 * D, `Level ${DAILY_UNLOCK}'da açılır`); return; }
      sfx.tap(); this.openDaily();
    }).setDepth(30);
    this.dailyCd = null;
    if (locked) uiPill(this, x, y + d / 2 + 10 * D, null, `🔒 Lv ${DAILY_UNLOCK}`, { h: 24 * D, size: FS.s, alpha: 1 }).setDepth(31);
    else {
      const p = uiPill(this, x, y + d / 2 + 10 * D, 'clock', '0:00', { h: 24 * D, size: FS.s, w: 74 * D, alpha: 1 }).setDepth(31);
      this.dailyCd = p.t; this.updateDailyCd();
      if (!info.played) { const g = this.add.graphics().setDepth(32); g.fillStyle(UI.ink, 1).fillCircle(x + d * 0.36, y - d * 0.36, 9 * D).fillStyle(0xe0564a, 1).fillCircle(x + d * 0.36, y - d * 0.36, 7 * D); }
    }
  }
  // takvimin büyük hali: 4 + 3 kutu
  openCalendar() {
    const info = dailyInfo(META);
    alertCard(this, {
      title: 'Vardiya takvimi', line: '7. gün 🎁  🔩5  ❄  💎  🧩', primary: 'Tamam', style: BTN_GO, onPrimary: (c) => c(),
      art: (sc, s) => {
        const k = sc.add.container(0, 0), bw = 44 * D, bh = s / 2 - 3 * D, gap = 6 * D;
        const top = drawCalStrip(sc, 0, 0, info, bw, bh, gap), boxes = top.boxes;
        boxes.forEach((b, i) => {
          const row = i < 4 ? 0 : 1, col = row ? i - 4 : i, n = row ? 3 : 4, w = i === 6 ? bw * 1.3 : bw;
          const rw = row ? bw * 2 + bw * 1.3 + gap * 2 : bw * 4 + gap * 3;
          let x = -rw / 2; for (let j = 0; j < col; j++) x += bw + gap;
          b.setPosition(x + w / 2, row ? bh / 2 + 3 * D : -bh / 2 - 3 * D);
        });
        k.add(top);
        return k;
      },
    });
  }
  updateDailyCd() {
    if (!this.dailyCd || !this.dailyCd.scene) return;
    const m = Math.ceil(msToMidnight() / 60000);
    this.dailyCd.setText(`${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`);
  }
  // vardiya penceresi: mini harita + olay rozeti, kit, ödül basamakları, can gitmez, Oyna
  openDaily() {
    if (this.popup) this.popup.destroy();
    const W = this.W, L = makeDaily(), info = dailyInfo(META);
    const P = pano(this, {
      title: 'Günlük Vardiya', ribbonKind: 'daily', w: Math.min(W * 0.9, 360 * D),
      onClose: () => { this.popup = null; },
      primary: { label: 'Oyna', kind: 'go', onTap: () => this.startDaily(), badge: artHeart(this, 44 * D, 'full', true) },
      build: (k, y, pw) => {
        const cw = pw - 32 * D, cx = 0;
        // mini harita (20D kareler): kapalı kareler koyu, sabit kareler kendi renginde
        const q = 20 * D, gw = L.cols * q, gh = L.rows * q, mx = cx - gw / 2, my = y + 10 * D, g = this.add.graphics();
        g.fillStyle(UI.ink, 0.8).fillRoundedRect(mx - 6 * D, my - 6 * D, gw + 12 * D, gh + 12 * D, 8 * D);
        for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) {
          const i = r * 6 + c, x = mx + c * q, yy = my + r * q;
          if (!L.mask[i]) { g.fillStyle(0x161024, 1).fillRoundedRect(x + 1 * D, yy + 1 * D, q - 2 * D, q - 2 * D, 3 * D); continue; }
          const t = L.tiles && L.tiles[i];
          g.fillStyle(t ? TILES[t].color : 0x3a4670, 1).fillRoundedRect(x + 1 * D, yy + 1 * D, q - 2 * D, q - 2 * D, 3 * D);
        }
        k.add(g);
        y = my + gh + 18 * D;
        // olaylar: günün bükülmesi (altın yuvarlak, dokununca ipucu) + levelin olay ikonları
        const twi = twistIcon(L), evs = [L.order && '📋', L.race && '🏁', L.steam && L.twist !== 'steam' && '💨', L.gold && L.twist !== 'gold' && '✨'].filter(Boolean);
        const er = 20 * D, ew = 28 * D, all = (twi ? 1 : 0) + evs.length;
        if (all) {
          let ex = cx - (all * (er * 2 + 8 * D) - 8 * D) / 2;
          if (twi) {
            const tx = ex + er, ty = y + er, tgc = this.add.graphics();
            tgc.fillStyle(UI.brassLo, 1).fillCircle(tx, ty + 3 * D, er).fillStyle(0xffe9a0, 1).fillCircle(tx, ty, er).lineStyle(3 * D, UI.brass, 1).strokeCircle(tx, ty, er);
            const tz = this.add.zone(tx, ty, er * 2, er * 2).setInteractive();
            tz.on('pointerup', () => { const m = tz.getWorldTransformMatrix(); uiTip(this, m.tx, m.ty - er, twistWord(L)); });
            k.add([tgc, uiIcon(this, twi, 24 * D).setPosition(tx, ty), tz]); ex += er * 2 + 8 * D;
          }
          evs.forEach(e => { k.add(uiIcon(this, e as string, ew).setPosition(ex + er, y + er)); ex += er * 2 + 8 * D; });
          y += er * 2 + 14 * D;
        }
        // kit: makine resimleri ve xN
        const kitKeys = ['crank', 'press', 'mint', 'fan', 'auto', 'fuse'].filter(t => L.kit[t]);
        const ks = Math.min((cw - 40 * D) / Math.max(4, kitKeys.length) * 0.8, 46 * D), ky = y + ks / 2;
        kitKeys.forEach((t, i) => {
          const x = cx + (i - (kitKeys.length - 1) / 2) * ks * 1.3;
          k.add([drawMachine(this, t, ks * 0.85).setPosition(x, ky), badge(this, x + ks * 0.42, ky - ks * 0.38, 'x' + L.kit[t], ks * 0.28, UI.ink)]);
        });
        y = ky + ks * 0.6 + 16 * D;
        // 📅 7 günlük takvim şeridi; dokununca büyük hali
        const gp = 4 * D, bw = Math.min(40 * D, (cw - gp * 6) / 7.3), bh = bw * 1.15;
        const strip = drawCalStrip(this, cx, y + bh / 2, info, bw, bh, gp);
        const sz = this.add.zone(cx, strip.y, strip.w, bh).setInteractive();
        sz.on('pointerup', () => { sfx.tap(); this.openCalendar(); });
        k.add([strip, sz]); y += bh + 16 * D;
        // ödül basamakları: haplar (★ sayısı + 🔩), alınanlar soluk
        const sw = cw / 3;
        [1, 2, 3].forEach((n, i) => {
          const x = cx + (i - 1) * sw, got = info.best >= n;
          const st = uiTxt(this, x, y + 8 * D, '★'.repeat(n), FS.l, '#ffd84a', { stroke: UI.inkS, strokeThickness: 3 * D }).setOrigin(0.5).setAlpha(got ? 0.4 : 1);
          const p = uiPill(this, x, y + 38 * D, 'scrap', `+${DAILY_SCRAP[n]}`, { h: 32 * D, size: FS.l, alpha: 1 }).setAlpha(got ? 0.4 : 1);
          k.add([st, p]);
        });
        return y + 54 * D;
      },
    });
    this.popup = P;
  }

  sparkTex() {
    if (!this.textures.exists('spark')) {
      const t = this.make.graphics({ add: false } as any);
      t.fillStyle(0xffffff, 1).fillCircle(8, 8, 8);
      t.generateTexture('spark', 16, 16); t.destroy();
    }
    return 'spark';
  }

  drawGear(g, x, y, r) { drawGear(g, x, y, r); }

  // can göstergesi ve level penceresindeki geri sayım (saniyede bir)
  updateLives() {
    if (!this.lifeTxt || !this.lifeTxt.scene) return;
    const inf = infLeft(), w = lifeWait();
    this.lifeNum.setText(inf > 0 ? '∞' : String(META.lives));
    this.heartPill.setVal(TEST ? 'Test' : inf > 0 ? `∞ ${fmtMs(inf)}` : w > 0 ? fmtMs(w) : 'DOLU');
    if (this.lifeCd && this.lifeCd.scene) {
      if (canPlay(this.lifeCdN)) { if (this.alert) this.alert.close(true); this.lifeCd = null; this.sel = this.lifeCdN; this.openLevel(); }
      else this.lifeCd.setText(`⏱ ${fmtMs(w)}`);
    }
  }

  update(_, dt) {
    this.lifeAcc = (this.lifeAcc || 0) + dt;
    if (this.lifeAcc > 500) { this.lifeAcc = 0; this.updateLives(); this.cdAcc = (this.cdAcc || 0) + 1; if (this.cdAcc >= 20) { this.cdAcc = 0; this.updateDailyCd(); } }
    if (this.homeMachines) this.homeMachines.forEach(m => m.tick && m.tick(dt, 1));
  }

  // ayarlar: tema ve yeni fabrika
  // erişilebilirlik ayarının küçük önizlemesi: Kolay = geniş yeşil bölge, Renk = yeşil/kırmızı → mavi/turuncu, Solak = ❄ sağdan sola
  a11yPreview(key, cx, y, w) {
    const k = this.add.container(cx, y).setDepth(320), h = 24 * D, g = this.add.graphics();
    g.fillStyle(0x0b0f1c, 0.85).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2); k.add(g);
    const on = !!SET[key];
    if (key === 'easy') {
      const bw = w * 0.6, x0 = -bw / 2 + 20 * D, gw = (on ? 0.34 : 0.24) * bw, pw = (on ? 0.13 : 0.09) * bw;
      g.fillStyle(0x1a1030, 1).fillRect(x0, -6 * D, bw, 12 * D);
      g.fillStyle(0x2e8a52, 1).fillRect(x0 + bw * 0.6 - gw / 2, -6 * D, gw, 12 * D).fillStyle(0x7fe3a5, 1).fillRect(x0 + bw * 0.6 - pw / 2, -6 * D, pw, 12 * D);
      k.add(a11yIcon(this, 'easy', -w / 2 + 24 * D, 0, 32 * D));
    } else if (key === 'cb') {
      const a = on ? [0x56b4e9, 0xe69f00] : [0x5fd38a, 0xe0564a];
      g.fillStyle(a[0], 1).fillRoundedRect(-w * 0.3, -7 * D, w * 0.22, 14 * D, 7 * D).fillStyle(a[1], 1).fillRoundedRect(w * 0.08, -7 * D, w * 0.22, 14 * D, 7 * D);
      k.add([this.add.text(-w * 0.19, 0, 'İyi', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#0b0f1c' }).setOrigin(0.5), this.add.text(w * 0.19, 0, 'Kötü', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#0b0f1c' }).setOrigin(0.5)]);
    } else {
      const pw = 46 * D, ph = h - 6 * D;
      g.lineStyle(2 * D, 0xc9bde8, 1).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 5 * D);
      const dot = this.add.text(on ? pw / 2 - 8 * D : -pw / 2 + 8 * D, 0, '❄', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', color: '#8fb4ff' }).setOrigin(0.5);
      k.add(dot);
      this.tweens.add({ targets: dot, x: on ? -pw / 2 + 8 * D : pw / 2 - 8 * D, duration: 500, delay: 300, ease: 'Sine.inOut' });
    }
    if (this.popup) (this.popup.body || this.popup).add(k);
    this.time.delayedCall(2000, () => { if (k.scene) this.tweens.add({ targets: k, alpha: 0, duration: 150, onComplete: () => k.destroy() }); });
  }
  // Ayarlar (Pano): ses/titreşim/müzik, bildirim/tema ikon düğmeleri, erişilebilirlik, küçük tema önizlemesi
  openSettings() {
    sfx.tap();
    if (this.popup) this.popup.destroy();
    const W = this.W, re = () => { saveSet(); this.openSettings(); };
    let aPrev = null;
    const P = pano(this, {
      title: 'Ayarlar', w: Math.min(W * 0.9, 360 * D), noAnim: !!this.setNoAnim,
      onClose: () => { this.popup = null; },
      primary: { label: 'Tamam', kind: 'go', onTap: () => { P.close(); this.popup = null; } },
      build: (b, y, pw) => {
        const ib = Math.min(pw * 0.19, 64 * D);
        y += 8 * D + ib / 2;
        b.add(setToggles(this, 0, y, ib, SET, (key) => { if (key === 'vib' && SET.vib) buzz(30); this.setNoAnim = true; re(); sfx.tap(); }));
        y += ib / 2 + 18 * D + ib / 2;
        // 🔔 bildirim (üstü çizili = kapalı) ve tema (ay / güneş)
        b.add(setToggles(this, 0, y, ib, SET, (key) => {
          sfx.tap(); this.setNoAnim = true;
          if (key === 'notif') { re(); return; }
          const nt = state.theme === 'dark' ? 'light' : 'dark';
          state.theme = nt; Object.assign(T, THEMES[nt]);
          try { localStorage.setItem('tiktik-theme', nt); } catch (e) {}
          const c = nt === 'light' ? [255, 244, 224] : [14, 19, 34];
          this.cameras.main.flash(280, c[0], c[1], c[2]);
          this.openSettings();
        }, ['notif', state.theme === 'dark' ? 'dark' : 'light']));
        y += ib / 2 + 16 * D;
        // tema önizlemesi: 3 kare + 2 makine (yazısız)
        const ph = 56 * D, pw2 = pw - 48 * D, pg = this.add.graphics();
        pg.fillStyle(T.bgBot, 1).fillRoundedRect(-pw2 / 2, y, pw2, ph, 14 * D);
        pg.lineStyle(3 * D, T.frame, 1).strokeRoundedRect(-pw2 / 2, y, pw2, ph, 14 * D);
        const cs = ph * 0.76, gx = -cs * 1.5, gy = y + (ph - cs) / 2;
        for (let i = 0; i < 3; i++) pg.fillStyle(T.cell, 1).fillRoundedRect(gx + i * cs + 2 * D, gy + 2 * D, cs - 4 * D, cs - 4 * D, cs * 0.14);
        b.add([pg, drawMachine(this, 'crank', cs * 0.62).setPosition(gx + cs / 2, gy + cs / 2), drawMachine(this, 'press', cs * 0.62).setPosition(gx + cs * 1.5, gy + cs / 2)]);
        y += ph + 16 * D;
        // ♿ Erişilebilirlik: Kolay, Renk körü, Solak (açık yeşil + ✓, kapalı gri)
        const ab = Math.min(60 * D, ib), aby = y + ab / 2;
        [['easy', 'Kolay'], ['cb', 'Renk körü'], ['left', 'Solak']].forEach(([key, lab], i) => {
          const x = (i - 1) * ab * 1.6, on = !!SET[key];
          const c = this.add.container(x, aby).setSize(ab, ab).setInteractive();
          const bg = this.add.graphics();
          bg.fillStyle(UI.ink, 1).fillRoundedRect(-ab / 2, -ab / 2 + 4 * D, ab, ab, ab * 0.26);
          bg.fillStyle(on ? UI.go : 0x6e6890, 1).fillRoundedRect(-ab / 2, -ab / 2, ab, ab, ab * 0.26);
          bg.fillStyle(0xffffff, 0.22).fillRoundedRect(-ab / 2 + 7 * D, -ab / 2 + 4 * D, ab - 14 * D, ab * 0.13, 5 * D);
          const ig = a11yIcon(this, key, 0, 0, ab * 0.78);
          ig.setAlpha(on ? 1 : 0.6);
          c.add([bg, ig]);
          if (on) { const ck = uiIcon(this, 'check', 20 * D); ck.setPosition(ab / 2 - 4 * D, -ab / 2 + 4 * D); c.add(ck); }
          c.on('pointerdown', () => c.setScale(0.92));
          c.on('pointerout', () => c.setScale(1));
          c.on('pointerup', () => { c.setScale(1); SET[key] = !SET[key]; if (key === 'cb') applyPal(SET.cb); this.a11yLast = key; sfx.tap(); this.setNoAnim = true; re(); });
          b.add([c, uiTxt(this, x, aby + ab / 2 + 12 * D, lab, FS.s).setOrigin(0.5)]);
        });
        y = aby + ab / 2 + 30 * D;
        aPrev = y + 4 * D;
        y += 28 * D;
        // geliştirici menüsü: sürüm yazısına 5 kez dokununca kurulumu temizle ve test modu görünür
        if (this.devOpen) {
          const bw = pw * 0.7, bh = 44 * D;
          y += 12 * D;
          b.add(uiButton(this, 0, y + bh / 2, bw, bh, 'Kurulumu temizle', 'off', () => {
            alertCard(this, { title: 'Temizlensin mi?', art: (sc, sz) => artClear(sc, sz), line: 'Düzen silinir', primary: 'Temizle', depth: 500,
              onPrimary: (close) => { close(true); setupLevel(state.round); saveRun(); sfx.pick(); this.scene.restart({ tab: 'home' }); } });
          }));
          y += bh + 14 * D;
          b.add(uiButton(this, 0, y + bh / 2, bw, bh, TEST ? 'Test modu: Açık' : 'Test modu: Kapalı', TEST ? 'danger' : 'off', () => { setTestMode(!TEST); location.reload(); }));
          y += bh + 8 * D;
        }
        const ver = uiTxt(this, 0, y + 6 * D, VERSION, FS.s, '#b9a8e0').setOrigin(0.5).setInteractive();
        ver.on('pointerup', () => { this.verTaps = (this.verTaps || 0) + 1; if (this.verTaps >= 5) { this.verTaps = 0; this.devOpen = !this.devOpen; sfx.pick(); this.setNoAnim = true; this.openSettings(); } });
        b.add(ver);
        return y + 16 * D;
      },
    });
    this.setNoAnim = false;
    this.popup = P;
    if (this.a11yLast) { const key = this.a11yLast; this.a11yLast = null; this.time.delayedCall(0, () => this.a11yPreview(key, 0, aPrev, Math.min(W * 0.9, 360 * D) * 0.8)); }
  }

  // ===================== HARİTA: dikey level yolu (fabrika içi, sabit) =====================
  // Telefonda akıcı olsun diye: sürekli animasyon yok, bütün süs + yol + tabelalar bir kez çizilip
  // en fazla 2048 px boyunda parçalar (RenderTexture) halinde basılır; ekranda olmayan parça gizlenir.
  // Canlı objeler sadece level düğümleri (dokunma için). En parlak şey yol ve düğümler, arka plan karanlık.
  pageMap() {
    const W = this.W, H = this.H;
    this.pageBg(0x2a1a14, 0x120c10);
    const hh = this.header('Harita');
    // başlığın altında ikaz şeridi (başlık ve alt bar opak, harita altlarında kalır: maske yok)
    const hz = this.add.graphics().setDepth(149), hzH = 9 * D;
    hz.fillStyle(0x1a1010, 1).fillRect(0, hh, W, hzH);
    for (let x = -hzH; x < W + hzH; x += hzH * 2) hz.fillStyle(0xf2b234, 1).fillPoints([{ x, y: hh + hzH }, { x: x + hzH, y: hh }, { x: x + hzH * 2, y: hh }, { x: x + hzH, y: hh + hzH }] as any, true);
    const top = hh + hzH, bottom = H - this.barH;
    const view = bottom - top;
    const k = this.add.container(0, 0);
    const cx = W / 2, step = Math.min(118 * D, view * 0.17), cardH = Math.min(200 * D, view * 0.32), cardW = Math.min(W * 0.8, 330 * D);
    const cur = this.curLevel();
    const THEME = [
      { wall: 0x7a3e2c, mortar: 0x4a2219, acc: 0xe0904a, pipe: 0xb8733a, pipeD: 0x7a4520, glow: 0xffb070, gear: 0xb87a52, kind: 'brick' },
      { wall: 0x2e4e72, mortar: 0x1b3150, acc: 0x9fe8f0, pipe: 0x8fa2b8, pipeD: 0x4e5d72, glow: 0x9fe8f0, gear: 0x7a96b8, kind: 'steel' },
      { wall: 0x56306e, mortar: 0x341a48, acc: 0xffe066, pipe: 0xc9a040, pipeD: 0x806020, glow: 0xffe066, gear: 0x9a74b0, kind: 'brick' },
    ];
    // yerleşim: aşağıdan yukarı bölge tabelası, sonra 10 level
    let y = 0;
    const items = [], segs = [];
    AREAS.forEach((A, a) => {
      const y0 = a === 0 ? 80 * D : y;
      y -= cardH * 0.5 + 34 * D; items.push({ type: 'area', a, y }); y -= cardH * 0.5 + 34 * D;
      for (let i = 0; i < PER_AREA; i++) { const n = a * PER_AREA + i; y -= step; items.push({ type: 'level', n, y, a }); }
      y -= 40 * D;
      segs.push({ a, y0, y1: y });
    });
    const yTop = y - 40 * D, yBot = 80 * D, contentH = -yTop;
    segs[segs.length - 1].y1 = yTop;
    const curItem = items.find(it => it.type === 'level' && it.n === cur);
    // ---------- sabit katman: hepsi tek bir geçici kapta çizilir, sonra parçalara basılır ----------
    const tmp = this.add.container(0, 0);
    const bg = this.add.graphics(); tmp.add(bg);
    const lane = W * 0.22;                     // yolun iki yanında süssüz koridor
    // yumuşak kıvrımlı yol: her 4 levelde bir S; bölge tabelasının altı/üstündeki level ortada
    const amp = W * 0.13, starts = items.filter(it => it.type === 'level' && it.n % PER_AREA === 0).map(it => it.y);
    const xAt = (yy) => {
      for (const y0n of starts) { const t = (y0n - yy) / step; if (t > 0 && t < 8) return cx + amp * Math.sin(t * Math.PI / 2); }
      return cx;
    };
    items.forEach(it => { if (it.type === 'level') it.x = xAt(it.y); });
    const farSide = (yy) => (xAt(yy) >= cx ? -1 : 1);   // yolun uzak olduğu taraf
    segs.forEach(sg => {
      const T2 = THEME[sg.a], h = sg.y0 - sg.y1;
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
          bg.fillStyle(0x3a5f88, 1).fillRoundedRect(xx + 3 * D, y2 + 3 * D, pw2 - 6 * D, h2 - 6 * D, 4 * D);
          bg.fillStyle(0x9fb6d0, 1); [[8, 8], [pw2 / D - 8, 8], [8, h2 / D - 8], [pw2 / D - 8, h2 / D - 8]].forEach(([rx, ry]) => bg.fillCircle(xx + rx * D, y2 + ry * D, 2.2 * D));
        }
      }
      // duvar geri itilir (borular, vanalar, dişliler bunun üstünde, daha açık kalır)
      bg.fillStyle(0x000000, 0.3).fillRect(0, sg.y1, W, h);
      bg.fillStyle(0x000000, 0.35).fillRect(0, sg.y0 - 10 * D, W, 10 * D);
      // yan borular, flanşlar, koyu vanalar
      [W * 0.075, W * 0.925].forEach((px, side) => {
        const pr = 9 * D;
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
      if (sg.a === 2) for (let yy = sg.y0 - 160 * D; yy > sg.y1 + 40 * D; yy -= 320 * D) [[0.02, 0.26], [0.74, 0.98]].filter(([f0]) => (f0 < 0.5 ? xAt(yy) <= cx : xAt(yy) >= cx)).forEach(([f0, f1]) => {
        const pts = []; for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push({ x: W * (f0 + t * (f1 - f0)), y: yy + Math.sin(t * Math.PI) * 18 * D }); }
        bg.lineStyle(2 * D, 0x241430, 1).strokePoints(pts as any);
        pts.forEach((p, i) => { if (i % 2) { const c = [0xffe066, 0xff8a7c, 0x7fe3a5, 0x9fe8f0][i % 4]; bg.fillStyle(c, 0.12).fillCircle(p.x, p.y + 8 * D, 11 * D); bg.fillStyle(c, 1).fillRoundedRect(p.x - 5 * D, p.y + 2 * D, 10 * D, 13 * D, 4 * D); } });
      });
      // şehir: duvar lambaları (yumuşak sıcak ışık)
      if (sg.a === 1) for (let yy = sg.y0 - 200 * D; yy > sg.y1 + 40 * D; yy -= 300 * D) [W * 0.17, W * 0.83].filter(lx => Math.abs(lx - xAt(yy + 12 * D)) > lane).forEach(lx => {
        for (let r = 0; r < 5; r++) bg.fillStyle(0xffd88a, 0.022).fillCircle(lx, yy + 12 * D, (14 + r * 7) * D);
        bg.fillStyle(0x1b3150, 1).fillRoundedRect(lx - 12 * D, yy - 4 * D, 24 * D, 10 * D, 4 * D); bg.fillStyle(0xdffbff, 1).fillRoundedRect(lx - 8 * D, yy + 6 * D, 16 * D, 7 * D, 3 * D);
      });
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
      const T2 = THEME[it.a], gy = it.y + step * 0.35, left = farSide(gy) > 0, r = 14 * D + (it.n % 4) * 2 * D;
      const gx = left ? W * 0.89 : W * 0.11;
      gear(gx, it.y + step * 0.35, r, T2.gear, T2.mortar);
      gear(gx + (left ? -1 : 1) * r * 1.4, it.y + step * 0.35 - r * 1.1, r * 0.6, T2.gear, T2.mortar);
    });
    // ---------- yol: krem, koyu kenar, geçilen kısım yeşil, kalan kısım kesikli (eğriyi izler) ----------
    const pW = 30 * D, eW = 4 * D, yDone = curItem ? curItem.y : yTop;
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
    // ---------- bölge tabelaları: yolun üstüne kapı gibi oturur ----------
    const txt = (x, yy, str, size, color, extra: any = {}) => { if (hasEmoji(str)) { const it: any = iconText(this, x, yy, str, size, color, extra); tmp.add(it); return it; } const t = this.add.text(x, yy, str, Object.assign({ fontFamily: FONT, fontSize: Math.round(size) + 'px', fontStyle: '700', color }, extra)).setOrigin(0.5); tmp.add(t); return t; };
    const rivets = (gg, x0, y0, w, h, c = 0xe8edf5) => { gg.fillStyle(c, 1); [[x0 + 7 * D, y0 + 7 * D], [x0 + w - 7 * D, y0 + 7 * D], [x0 + 7 * D, y0 + h - 7 * D], [x0 + w - 7 * D, y0 + h - 7 * D]].forEach(([a1, b1]) => gg.fillCircle(a1, b1, 2.6 * D)); };
    const sg2 = this.add.graphics(); tmp.add(sg2);
    items.forEach(it => {
      if (it.type !== 'area') return;
      const A = AREAS[it.a], T2 = THEME[it.a], open = cur >= it.a * PER_AREA || TEST, x0 = cx - cardW / 2, y0 = it.y - cardH / 2, g = sg2;
      g.lineStyle(3 * D, 0x2a2430, 1).lineBetween(x0 + cardW * 0.2, y0 - 34 * D, x0 + cardW * 0.2, y0).lineBetween(x0 + cardW * 0.8, y0 - 34 * D, x0 + cardW * 0.8, y0);
      g.fillStyle(0x000000, 0.45).fillRoundedRect(x0, y0 + 8 * D, cardW, cardH, 20 * D);
      g.fillStyle(0x2a2430, 1).fillRoundedRect(x0 - 6 * D, y0 - 6 * D, cardW + 12 * D, cardH + 12 * D, 24 * D);
      g.fillStyle(open ? T2.pipe : 0x4a4f60, 1).fillRoundedRect(x0, y0, cardW, cardH, 20 * D);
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
      for (let i = 0; i < 9; i++) { const bx = x0 + 18 * D + i * (cardW - 36 * D) / 8; g.fillStyle(open ? T2.glow : 0x6a6e80, open ? 0.35 : 1).fillCircle(bx, y0 + 22 * D, 8 * D); g.fillStyle(open ? 0xfff6d8 : 0x8a8ea0, 1).fillCircle(bx, y0 + 22 * D, 4.5 * D); }
      rivets(g, x0, y0 + cardH - 40 * D, cardW, 40 * D);
      txt(cx, y0 + cardH - 21 * D, A.name, 16 * D, '#ffffff', { stroke: '#2a2430', strokeThickness: 5 * D });
      const tagW = 96 * D;
      g.fillStyle(0x2a2430, 1).fillRoundedRect(cx - tagW / 2, y0 + cardH + 2 * D, tagW, 22 * D, 11 * D);
      const pinned = cur === it.a * PER_AREA - 1;   // hemen altındaki düğümde pin/taç varsa yazı kartın sol altına kayar
      txt(pinned ? x0 + 52 * D : cx, y0 + cardH + 13 * D, `Level ${it.a * PER_AREA + 1}-${(it.a + 1) * PER_AREA}`, FS.s, '#ffe3a8');
      if (!open) { g.fillStyle(0x05070d, 0.6).fillRect(ix, iy, iw, ih); txt(cx, iy + ih / 2, '🔒', ih * 0.4, '#ffffff'); }
      else if (cur >= (it.a + 1) * PER_AREA || (META.stars[(it.a + 1) * PER_AREA - 1] || 0) > 0) {
        g.fillStyle(0x2e8a52, 1).fillCircle(x0 + cardW - 8 * D, y0 + 8 * D, 18 * D); g.fillStyle(0x5fd38a, 1).fillCircle(x0 + cardW - 8 * D, y0 + 6 * D, 18 * D);
        txt(x0 + cardW - 8 * D, y0 + 6 * D, '✓', 20 * D, '#ffffff');
      }
    });
    // ---------- düğüm çevresi sabit süsleri (yıldızlar, rozetler, sandıklar, şu anki plaka) ----------
    const ov = this.add.graphics(); tmp.add(ov);
    const nodeR = (n) => (n === cur ? 1.25 : 1) * (BOSS[n] ? 32 : 26) * D;
    const nodes = [];
    items.forEach(it => {
      if (it.type !== 'level') return;
      const n = it.n, L = LEVELS[n], left = n % 2 === 0, done = n < cur || (META.stars[n] || 0) > 0 && n !== cur, isCur = n === cur;
      const r = nodeR(n), st = META.stars[n] || 0, nx = it.x;
      // geniş boş taraf: düğüm sağdaysa sol (ortadaysa sırayla)
      const sd = Math.abs(nx - cx) < 2 ? (left ? -1 : 1) : nx > cx ? -1 : 1;
      const clampX = (x, w) => Phaser.Math.Clamp(x, Math.max(16 * D, W * 0.15) + w / 2, Math.min(W - 16 * D, W * 0.85) - w / 2);
      if (done) {
        // altında yay şeklinde 3 yıldız
        const sy = it.y + r + 17 * D + (Math.abs(nx - cx) > 2 ? 4 * D : 0);
        const sbw = r * 1.4 + 26 * D;
        ov.fillStyle(0x1a1030, 0.55).fillRoundedRect(nx - sbw / 2, sy - 13 * D, sbw, 22 * D, 11 * D);
        [-1, 0, 1].forEach((d, i) => txt(nx + d * r * 0.7, sy - (d === 0 ? 3 * D : 0), '★', 16 * D, i < st ? '#ffd84a' : '#5a5a68', { stroke: i < st ? '#8a5a10' : '#2a2a34', strokeThickness: 3 * D }));
      }
      if (isCur) {
        ov.fillStyle(0xffd84a, 0.12).fillCircle(nx, it.y, r * 1.9); ov.fillStyle(0xffd84a, 0.25).fillCircle(nx, it.y, r * 1.5);
        // pin
        const py = it.y - r - 26 * D;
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
        txt(px + pw / 2, it.y + ph * 0.25, BOSS[n] ? '☠ ' + BOSS[n].name : `⏱ ${L.time} sn`, ph * (BOSS[n] ? 0.18 : 0.22), '#3a2205');
        it.plate = { x: px + pw / 2, w: pw, h: ph };
      } else if (BOSS[n]) {
        // sığmazsa iki satıra kırılır (düğümün üstüne binmesin, W*0.15-0.85 içinde kalsın)
        const room = sd > 0 ? Math.min(W - 16 * D, W * 0.85) - (nx + r + 12 * D) : (nx - r - 12 * D) - Math.max(16 * D, W * 0.15);
        const t = txt(0, 0, '☠ ' + BOSS[n].name, FS.s, '#ffd0c8', { align: 'center', wordWrap: { width: room - 16 * D } });
        const bw = t.width + 16 * D, bh = t.height + 8 * D, bx = clampX(nx + sd * (r + 12 * D + bw / 2), bw);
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
        const ch = drawBigChest(this, rx, it.y + 2 * D, cs, got ? 'chest_open' : 'chest_closed'); ch.setAlpha(got ? 0.55 : 1); tmp.add(ch);
        const rw = mapChest(n);
        const ico = got ? '✓' : rw.piece ? '🧩' : rw.scrap ? `🔩${rw.scrap}` : '❄⏱';
        txt(rx, it.y + cs * 0.5 + 8 * D, ico, FS.s, got ? '#7fe3a5' : '#ffe3a8', { stroke: '#1a1010', strokeThickness: 3 * D });
      }
      nodes.push(it);
    });
    // ---------- parçalara bas (en fazla 2048 px), geçici kabı at ----------
    const CH = 2048, chunks = [];
    for (let c1 = yBot; c1 > yTop; c1 -= CH) {
      const c0 = Math.max(yTop, c1 - CH), hgt = Math.ceil(c1 - c0);
      const rt = this.add.renderTexture(0, c0, Math.ceil(W), hgt).setOrigin(0, 0);
      rt.draw(tmp, 0, -c0);
      k.add(rt); chunks.push({ rt, y0: c0, y1: c1 });
    }
    tmp.destroy();
    // ---------- canlı düğümler: dokunulunca tek seferlik 80 ms basılma ----------
    nodes.forEach(it => {
      const n = it.n, done = n < cur || (META.stars[n] || 0) > 0 && n !== cur, isCur = n === cur, boss = !!BOSS[n], r = nodeR(n);
      const col = isCur ? 0xffd84a : done ? 0x5fd38a : boss ? 0xc0392b : 0x4a4f60, dk = isCur ? 0x9a7424 : done ? 0x2e8a52 : boss ? 0x6a1a14 : 0x2a2d3a;
      const node = this.add.container(it.x, it.y);
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.4).fillCircle(0, 4 * D, r + 4 * D);
      g.fillStyle(dk, 1); for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4 + Math.PI / 8; g.fillCircle(Math.cos(an) * (r + 3 * D), Math.sin(an) * (r + 3 * D), 5 * D); }
      g.fillStyle(0xffffff, 1).fillCircle(0, 0, r + 4 * D);
      g.fillStyle(col, 1).fillCircle(0, 0, r);
      g.fillStyle(0xffffff, 0.22).fillEllipse(-r * 0.25, -r * 0.45, r * 1.1, r * 0.5);
      node.add(g);
      const numCol = isCur ? '#5a2a0a' : '#ffffff';
      node.add(this.add.text(0, 1 * D, `${n + 1}`, { fontFamily: FONT, fontSize: Math.round(r * 0.85) + 'px', fontStyle: '700', color: numCol, stroke: done ? '#2e8a52' : boss && !isCur ? '#6a1a14' : undefined, strokeThickness: done || (boss && !isCur) ? 3 * D : 0 }).setOrigin(0.5).setAlpha(!done && !isCur && !boss ? 0.6 : 1));
      if (boss) {
        g.fillStyle(0x6a1a14, 1).fillCircle(0, -r - 6 * D, 12 * D); g.fillStyle(0xe0564a, 1).fillCircle(0, -r - 8 * D, 12 * D); g.lineStyle(2 * D, 0xffffff, 1).strokeCircle(0, -r - 8 * D, 12 * D);
        node.add(uiIcon(this, 'skull', 18 * D).setPosition(0, -r - 8 * D));
      } else if (!done && !isCur && !TEST) node.add(this.add.text(r * 0.72, -r * 0.72, '🔒', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px' }).setOrigin(0.5));
      k.add(node);
      if (isCur || done || TEST) {
        const hs = Math.max(64 * D, r * 2 + 16 * D);
        node.setSize(hs, hs).setInteractive();
        node.on('pointerdown', () => { this.tweens.add({ targets: node, scale: { from: 0.94, to: 1 }, duration: 80 }); });
        node.on('pointerup', () => { if (!this.drag || !this.drag.moved) this.play(n); });
        if (isCur && it.plate) {
          const hit = this.add.zone(it.plate.x, it.y, it.plate.w, it.plate.h + 10 * D).setInteractive();
          hit.on('pointerup', () => { if (!this.drag || !this.drag.moved) this.play(n); });
          k.add(hit);
        }
      }
    });
    // kaydırma: maske yok, başlık (149-151) ve alt bar (200) haritanın üstünde
    this.scrollBox = { k, base: bottom - 34 * D, min: 0, max: Math.max(0, contentH - view + 34 * D) };
    this.mapView = { segs, mid: top + view / 2, area: -1, chunks, top, bottom };
    this.hdrT.forEach(t => t.setFontSize(Math.round(Math.min(FS.l, W * 0.045))));
    k.y = this.scrollBox.base;
    const target = curItem ? -curItem.y - view * 0.45 : 0;
    this.setScroll(Phaser.Math.Clamp(target, 0, this.scrollBox.max));
  }

  setScroll(v) {
    const b = this.scrollBox; if (!b) return;
    this.scrollY = Phaser.Math.Clamp(v, b.min, b.max);
    b.k.y = b.base + this.scrollY;
    const mv = this.mapView;
    if (mv && mv.chunks) mv.chunks.forEach(c => c.rt.setVisible(c.y1 + b.k.y > mv.top && c.y0 + b.k.y < mv.bottom));
    if (mv && this.tab === 'map' && this.hdrT) {
      const cy = mv.mid - b.k.y, sg = mv.segs.find(q => cy <= q.y0 && cy > q.y1) || mv.segs[mv.segs.length - 1];
      if (sg.a !== mv.area) {
        mv.area = sg.a;
        const a0 = sg.a * PER_AREA, got = META.stars.slice(a0, a0 + PER_AREA).reduce((x, y) => x + (y || 0), 0);
        this.hdrT.forEach(t => t.setText(`${AREAS[sg.a].name}  ★ ${got}/${PER_AREA * 3}`));
      }
    }
  }

  // ===================== DÜKKAN: hurda ile kalıcı yükseltmeler =====================
  pageShop() { pageShelf(this); }
  lockTip(lv) { sfx.bad(); uiTip(this, this.W / 2, this.H * 0.4, `Level ${lv}'de açılır`); }
  pageShopOld() {
    const W = this.W, H = this.H, pad = this.pad;
    this.pageBg(0x5a3fb0, 0x2e2270);
    const top = this.header('Dükkan'), bot = H - this.barH;
    const sc = this.add.container(0, 0), A = (o) => { sc.add(o); return o; };
    // kaydırırken ya da görünüm dışında dokunma sayılmaz
    const ok = () => { const p = this.input.activePointer; return !((this.drag && this.drag.moved) || p.y < top || p.y > bot); };
    const tapZone = (x, y, w, h, fn) => { const z = A(this.add.zone(x, y, w, h).setInteractive()); z.on('pointerup', () => { if (ok()) fn(); }); return z; };
    const fw = W - pad * 2, c = cosState(META);
    const rib = (y, title) => { A(uiRibbon(this, W / 2, y + 26 * D, fw, title, 44 * D)); return y + 60 * D; };
    // 3 sütun kart ölçüsü
    const cw3 = (fw - 20 * D) / 3, col = (i) => pad + (i % 3) * (cw3 + 10 * D) + cw3 / 2;
    let y = top + 8 * D;

    // 1) Bugün: tek geniş kart, arkada statik ışık hüzmesi; eski fiyat çizili + yeşil fiyat düğmesi
    const off = dailyOffer(META, dayKey());
    if (off) {
      y = rib(y, 'Bugün');
      const h = 112 * D, cs = COSMETICS[off.id], g = A(this.add.graphics());
      g.fillStyle(UI.ink, 0.5).fillRoundedRect(pad, y + 4 * D, fw, h, 18 * D);
      g.fillStyle(UI.card, 1).fillRoundedRect(pad, y, fw, h, 18 * D);
      g.fillStyle(0xffe9a0, 0.12);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, ax = pad + 66 * D, ay = y + h / 2, L2 = 50 * D; g.fillTriangle(ax, ay, ax + Math.cos(a - 0.14) * L2, ay + Math.sin(a - 0.14) * L2, ax + Math.cos(a + 0.14) * L2, ay + Math.sin(a + 0.14) * L2); }
      g.lineStyle(3 * D, UI.brass, 1).strokeRoundedRect(pad, y, fw, h, 18 * D);
      A(drawCosArt(this, off.id, 92 * D).setPosition(pad + 66 * D, y + h / 2 + 6 * D));
      const can = META.scrap >= off.price, bw = Math.min(130 * D, fw * 0.4), bx = W - pad - 14 * D - bw / 2;
      const pb = A(this.priceBtn(bx, y + h / 2 + 10 * D, bw, 52 * D, off.price, can, () => { if (ok()) this.buyCosAsk(off.id, off.price); }));
      const old = A(uiPill(this, bx, y + 22 * D, 'scrap', cs.cost, { h: 26 * D, size: FS.s, alpha: 0.6 }));
      const sl = A(this.add.graphics()); sl.lineStyle(3 * D, UI.danger, 1).lineBetween(bx - old.pw / 2 - 2 * D, y + 26 * D, bx + old.pw / 2 + 2 * D, y + 18 * D);
      void pb;
      y += h + 14 * D;
    }

    // 2) Güçlendirici: 4 kart (❄ ⏱ 🔧 Paket), altta fiyat hapı, sağ üstte sahip olunan sayı
    y = rib(y, 'Güçlendirici');
    const cw4 = (fw - 24 * D) / 4, ch4 = cw4 + 30 * D;
    const pack = () => { const k = this.add.container(0, 0); [['snow', -0.28, -0.18], ['clock', 0.28, -0.18], ['gem', 0, 0.22]].forEach(([n, fx, fy]: any) => { const i = uiIcon(this, n, cw4 * 0.36); i.setPosition(fx * cw4 * 0.9, fy * cw4 * 0.9); k.add(i); }); return k; };
    const items = [
      { k: 'cool', ic: () => uiIcon(this, 'snow', cw4 * 0.5), n: META.boost.cool || 0, cost: BOOST.cool.cost, fx: [['snow', '%25']] },
      { k: 'time', ic: () => uiIcon(this, 'clock', cw4 * 0.5), n: META.boost.time || 0, cost: BOOST.time.cost, fx: [['clock', '+15 sn']] },
      { k: 'wrench', ic: () => uiIcon(this, 'wrench', cw4 * 0.5), n: META.wrench || 0, cost: WRENCH_COST, fx: [['wrench', 'x1']] },
      { k: 'pack', ic: pack, n: 0, cost: PACK_COST, fx: [['snow', '1'], ['clock', '1'], ['gem', '1']] },
    ];
    items.forEach((it, i) => {
      const x = pad + i * (cw4 + 8 * D) + cw4 / 2, cy = y + ch4 / 2;
      A(uiCard(this, x, cy, cw4, ch4, it.ic(), 'scrap', it.cost, { isz: cw4 * 0.5 }));
      if (it.n) A(uiPill(this, x + cw4 / 2 - 10 * D, cy - ch4 / 2 + 4 * D, null, `x${it.n}`, { h: 22 * D, size: FS.s, alpha: 1 }));
      if (it.k === 'pack') A(badge(this, x + cw4 / 2 - 8 * D, cy - ch4 / 2 + 6 * D, '−1', 12 * D, UI.danger).setText('−1'));
      tapZone(x, cy, cw4, ch4, () => { sfx.tap(); this.buyAsk(it.k === 'pack' ? 'Paket' : it.k === 'wrench' ? 'İngiliz anahtarı' : BOOST[it.k].name, (sc2, s2) => { const o = it.ic(); o.setScale(s2 / (cw4 * 0.6)); return o; }, it.fx, it.cost, () => this.buyItem(it.k, it.cost)); });
    });
    y += ch4 + 14 * D;

    // 3) Görünüm: 3 sütun; hapta fiyat / parça n/4 / Takılı ✓; parça göstergesi sol üstte
    y = rib(y, 'Görünüm');
    const ids = Object.keys(COSMETICS), ch3 = cw3 + 30 * D;
    ids.forEach((id, i) => {
      const cs = COSMETICS[id], x = col(i), cy = y + Math.floor(i / 3) * (ch3 + 12 * D) + ch3 / 2;
      const own = !!c.own[id], on = own && c[cs.kind] === id, n = c.parts[id] || 0;
      const val = on ? 'Takılı' : own ? 'Tak' : n > 0 ? `${n}/${PIECES}` : cs.cost, pic = on ? 'check' : own ? null : n > 0 ? '🧩' : 'scrap';
      A(uiCard(this, x, cy, cw3, ch3, drawCosArt(this, id, cw3 * 0.62), pic, val, { sel: on, isz: cw3 * 0.62 }));
      if (!own && n > 0) A(drawPieces(this, id, n, 9 * D, false).setPosition(x - cw3 / 2 + 18 * D, cy - ch3 / 2 + 18 * D));
      tapZone(x, cy, cw3, ch3, () => { if (own) this.equipCos(id, !on); else { sfx.tap(); this.buyCosAsk(id, cs.cost); } });
    });
    y += Math.ceil(ids.length / 3) * (ch3 + 12 * D) + 2 * D;

    // 4) Atölye yükseltmeleri: 3 sütun; ikon, seviye noktaları, fiyat hapı; dokununca Pano
    y = rib(y, 'Atölye');
    const UPI = { money: 'piggy', place: 'plus', shield: 'shield', offer: 'valve' };
    Object.keys(UPG).forEach((key, i) => {
      const u = UPG[key], lv = META.lv[key], max = u.cost.length, full = lv >= max, x = col(i), cy = y + Math.floor(i / 3) * (ch3 + 12 * D) + ch3 / 2;
      A(uiCard(this, x, cy, cw3, ch3, uiIcon(this, UPI[key], cw3 * 0.44), full ? 'check' : 'scrap', full ? 'Tam' : u.cost[lv], { sel: full, isz: cw3 * 0.44 }));
      const dg = A(this.add.graphics()), dr = 5 * D, dy = cy + ch3 / 2 - 46 * D;
      for (let j = 0; j < max; j++) { const dx = x + (j - (max - 1) / 2) * dr * 3; dg.fillStyle(UI.ink, 1).fillCircle(dx, dy, dr + 1.5 * D).fillStyle(j < lv ? UI.alt : UI.card, 1).fillCircle(dx, dy, dr); }
      tapZone(x, cy, cw3, ch3, () => { sfx.tap(); this.upgAsk(key); });
    });
    y += Math.ceil(Object.keys(UPG).length / 3) * (ch3 + 12 * D);
    // dikey kaydırma
    const view = bot - top, contentH = y - top + 8 * D;
    this.scrollBox = { k: sc, base: 0, min: -Math.max(0, contentH - view), max: 0 };
    this.setScroll(this.shopScroll || 0);
  }
  // fiyat düğmesi: yeşil (yetmezse gri), içinde çizilmiş 🔩 + sayı
  priceBtn(x, y, w, h, price, can, fn) {
    const b = uiButton(this, x, y, w, h, String(price), can ? 'go' : 'off', fn);
    const ic = uiIcon(this, 'scrap', h * 0.5); b.face.add(ic);
    const tw = ic.width || h * 0.5; void tw;
    const total = h * 0.5 + 6 * D + b.label.width;
    ic.setPosition(-total / 2 + h * 0.25, 0); b.label.setX(-total / 2 + h * 0.5 + 6 * D + b.label.width / 2);
    return b;
  }
  // satın alma onayı (Pano): büyük resim, etkisi (ikon + sayı hapları), "Al"; hurda yetmezse gri + 🔩 x/y
  buyAsk(title, art, fx, cost, onBuy) {
    const can = META.scrap >= cost;
    const row = this.add.container(0, 0);
    if (!fx.length) fx = [['scrap', cost]];
    const ps = fx.map(([ic, v]) => uiPill(this, 0, 0, ic, v, { h: 30 * D, size: FS.l, fill: UI.ink, alpha: 1 })), gp = 8 * D, tw = ps.reduce((a, p) => a + p.pw, 0) + gp * (ps.length - 1);
    let px = -tw / 2; ps.forEach(p => { p.setPosition(px + p.pw / 2, 0); px += p.pw + gp; row.add(p); });
    const extra = can ? null : uiPill(this, 0, 0, 'scrap', `${META.scrap}/${cost}`, { h: 28 * D, size: FS.s, alpha: 1 });
    alertCard(this, { title, art, artS: 124 * D, lineObj: row, line: ' ', primary: `🔩 ${cost} Al`, style: can ? 'go' : 'off', extra, extraH: extra ? 30 * D : 0,
      onPrimary: (close) => { if (!can) { sfx.bad(); return; } close(true); onBuy(); } });
  }
  upgAsk(key) {
    const u = UPG[key], lv = META.lv[key];
    const UPI = { money: 'piggy', place: 'plus', shield: 'shield', offer: 'valve' };
    const fx = { money: [['gem', '+1']], place: [[drawMachine(this, 'fan', 26 * D), '+1']], shield: [['clock', '+2 sn']], offer: [['snow', '−2 💎']] }[key];
    if (lv >= u.cost.length) { alertCard(this, { title: u.name, art: (sc2, s2) => this.upgArt(sc2, key, s2, UPI), lineObj: uiPill(this, 0, 0, 'check', 'Tam', { h: 30 * D, size: FS.l, alpha: 1 }), line: ' ', primary: 'Tamam', style: 'go', onPrimary: (cl) => cl() }); return; }
    this.buyAsk(u.name, (sc2, s2) => this.upgArt(sc2, key, s2, UPI), fx, u.cost[lv], () => this.buyUpg(key));
  }
  // yükseltmenin Pano resmi: görsel (ortalı) ya da çizilmiş ikon
  upgArt(sc, key, s, UPI) { const im = upgImage(sc, key, s * 0.95); if (im) { im.y = im.h / 2; return sc.add.container(0, 0, [im]); } return uiIcon(sc, UPI[key], s * 0.8); }
  // satın alma onayı: art = ürün resmi, satır = fiyat, düğme "Al"
  buyCosAsk(id, price) {
    const cs = COSMETICS[id];
    this.buyAsk(cs.name, (sc2, s2) => this.cosArtBig(sc2, id, s2), [], price, () => {
      if (!buyCos(META, id, price)) return;
      cosState(META)[cs.kind] = id; saveMeta();
      [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 0.1, 'triangle', 0.15), i * 70)); buzz(20);
      this.shopScroll = this.scrollY; this.scene.restart({ tab: 'shop' });
    });
  }
  buyItem(k, cost) {
    if (META.scrap < cost) { sfx.bad(); this.scrapAlert(cost); return; }
    META.scrap -= cost;
    if (k === 'wrench') META.wrench = (META.wrench || 0) + 1;
    else if (k === 'pack') ['time', 'cool', 'cash'].forEach(b => { META.boost[b] = (META.boost[b] || 0) + 1; });
    else META.boost[k] = (META.boost[k] || 0) + 1;
    saveMeta();
    [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 0.1, 'triangle', 0.15), i * 70)); buzz(20);
    this.shopScroll = this.scrollY; this.scene.restart({ tab: 'shop' });
  }
  equipCos(id, on) {
    const c = cosState(META), kind = COSMETICS[id].kind;
    c[kind] = on ? id : (kind === 'skin' ? 'copper' : 'smoke');
    saveMeta(); sfx.tap();
    this.shopScroll = this.scrollY; this.scene.restart({ tab: 'shop' });
  }
  // önizleme: görünümler 3 durumda (normal, ısınmış, kızgın); konfeti statik resim
  cosArtBig(sc, id, s) {
    const cs = COSMETICS[id];
    if (cs.kind !== 'skin') return drawCosArt(sc, id, s);
    const k = sc.add.container(0, 0), types = ['crank', 'press', 'mint'];
    [[0.25, PAL.good], [0.75, 0xf08a3c], [1.0, PAL.bad]].forEach(([f, col]: any, i) => {
      const x = (i - 1) * s * 0.92, m = drawMachine(sc, types[i], s * 0.62, true, id).setPosition(x, -s * 0.06);
      const gg = sc.add.graphics(), bw = s * 0.62, bh = 7 * D, by = s * 0.36;
      if (i === 2) gg.lineStyle(3 * D, PAL.bad, 1).strokeRoundedRect(x - s * 0.42, -s * 0.46, s * 0.84, s * 0.92, 10 * D);
      gg.fillStyle(0x0b0f1c, 1).fillRoundedRect(x - bw / 2, by, bw, bh, bh / 2);
      gg.fillStyle(col, 1).fillRoundedRect(x - bw / 2, by, bw * f, bh, bh / 2);
      k.add([m, gg]);
    });
    return k;
  }

  scrapChip(y) {
    const W = this.W, ch = Math.min(46 * D, this.H * 0.06), cw = Math.min(W * 0.5, 200 * D);
    const g = this.add.graphics();
    g.fillStyle(0x1a1030, 1).fillRoundedRect(W / 2 - cw / 2, y + 3 * D, cw, ch, ch / 2);
    g.fillStyle(0xf6ecdb, 1).fillRoundedRect(W / 2 - cw / 2, y, cw, ch, ch / 2);
    this.add.text(W / 2, y + ch / 2, `🔩 ${META.scrap} hurda`, { fontFamily: FONT, fontSize: Math.round(ch * 0.45) + 'px', fontStyle: '700', color: '#3a2760' }).setOrigin(0.5);
    return y + ch + 14 * D;
  }

  buyUpg(key) {
    const u = UPG[key], lv = META.lv[key];
    if (lv >= u.cost.length) return;
    if (META.scrap < u.cost[lv]) { sfx.bad(); this.scrapAlert(u.cost[lv]); return; }
    META.scrap -= u.cost[lv]; META.lv[key] = lv + 1; saveMeta();
    [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 0.1, 'triangle', 0.15), i * 70)); buzz(20);
    this.scene.restart({ tab: 'shop' });
  }

  // ===================== USTALAR: mühendis seçimi =====================
  // Ustalar (sade 4b): 3 sütun portre kart (profil ızgarasıyla aynı); dokununca Pano
  pageEng() {
    const W = this.W, pad = this.pad;
    this.pageBg(0x5a3fb0, 0x2e2270);
    const y = this.header('Ustalar') + 20 * D, fw = W - pad * 2, cw = (fw - 20 * D) / 3, ps = cw * 0.8, ch = ps + 66 * D;
    Object.keys(ENG).forEach((key, i) => {
      const e = ENG[key], owned = !!META.eng[key], sel = META.pick === key || (!META.pick && key === 'cirak');
      const x = pad + i * (cw + 10 * D) + cw / 2, cy = y + ch / 2;
      const pic = avatarBadge(this, 0, 0, ps, key, 'copper');
      const c = uiCard(this, x, cy, cw, ch, pic, sel ? 'check' : owned ? null : 'scrap', sel ? 'Seçili' : owned ? 'Seç' : e.cost, { sel, isz: ps });
      pic.setPosition(0, -ch / 2 + 7 * D + ps / 2); pic.syncMask();
      c.add(uiTxt(this, 0, -ch / 2 + 7 * D + ps + 14 * D, e.name, FS.s).setOrigin(0.5));
      const z = this.add.zone(x, cy, cw, ch).setInteractive();
      z.on('pointerup', () => { sfx.tap(); this.engAsk(key); });
    });
  }
  // usta Pano'su: büyük portre, ▲ artı ve ▼ eksi (ikon + sayı), düğme Seç ya da fiyat
  engAsk(key) {
    const e = ENG[key], owned = !!META.eng[key], sel = META.pick === key || (!META.pick && key === 'cirak');
    const FX = { cirak: [], tamirci: [['up', 'check', 'Mükemmel x1.6']], tuccar: [['up', 'gem', '+5'], ['down', 'clock', 'makine %15 yavaş']] }[key];
    const rows = this.add.container(0, 0);
    if (!FX.length) rows.add(uiPill(this, 0, 0, 'star', 'Herkes buradan başlar', { h: 30 * D, size: FS.s, alpha: 1 }));
    FX.forEach(([d, ic, v], i) => {
      const yy = (i - (FX.length - 1) / 2) * 36 * D, ar = this.add.graphics(), up = d === 'up', ax = -96 * D;
      ar.fillStyle(up ? UI.go : UI.danger, 1).fillTriangle(ax - 10 * D, yy + (up ? 7 : -7) * D, ax + 10 * D, yy + (up ? 7 : -7) * D, ax, yy + (up ? -9 : 9) * D);
      const p = uiPill(this, 0, yy, ic, v, { h: 30 * D, size: FS.s, alpha: 1 }); p.x = ax + 18 * D + p.pw / 2;
      rows.add([ar, p]);
    });
    const can = owned || META.scrap >= e.cost;
    const extra = can ? null : uiPill(this, 0, 0, 'scrap', `${META.scrap}/${e.cost}`, { h: 28 * D, size: FS.s, alpha: 1 });
    const a = alertCard(this, {
      title: e.name, art: (sc2, s2) => avatarBadge(sc2, 0, 0, s2, key, 'copper'), lineObj: rows, line: ' ', lineH: Math.max(1, FX.length) * 36 * D,
      primary: sel ? 'Seçili' : owned ? 'Seç' : `Aç · ${e.cost}`, style: sel ? 'off' : can ? 'go' : 'off', extra, extraH: extra ? 30 * D : 0,
      onPrimary: (close) => { if (sel) { close(); return; } if (!can) { sfx.bad(); return; } close(true); this.pickEng(key); },
    });
    // portre maskesi Pano açılırken yerinde kalsın
    const sync = () => { if (!a.k.scene) { this.events.off('postupdate', sync); return; } const w = (o) => { if (o.syncMask) o.syncMask(); (o.list || []).forEach(w); }; w(a.k); };
    this.events.on('postupdate', sync);
  }

  pickEng(key) {
    const e = ENG[key];
    if (!META.eng[key]) {
      if (META.scrap < e.cost) { sfx.bad(); this.scrapAlert(e.cost); return; }
      META.scrap -= e.cost; META.eng[key] = true;
      [523, 784].forEach((f, i) => setTimeout(() => beep(f, 0.1, 'triangle', 0.15), i * 80));
    } else sfx.tap();
    META.pick = key; state.eng = key; saveMeta();
    this.scene.restart({ tab: 'eng' });
  }

  // ===================== REKORLAR =====================
  // Rekorlar (sade 4c): profil satırı, 2 sütun istatistik kartı, level rekorları listesi (kaydırılır)
  pageStats() {
    const W = this.W, H = this.H, pad = this.pad, fw = W - pad * 2;
    this.pageBg(0x5a3fb0, 0x2e2270);
    const top = this.header('Rekorlar'), bot = H - this.barH;
    const sc = this.add.container(0, 0), A = (o) => { sc.add(o); return o; };
    let y = top + 14 * D;
    // profil satırı: portre + isim
    const AS = 64 * D, av = A(avatarBadge(this, pad + AS / 2, y + AS / 2, AS));
    A(uiTxt(this, pad + AS + 14 * D, y + AS / 2, profile().name, FS.h).setOrigin(0, 0.5));
    y += AS + 18 * D;
    // istatistik kartları: büyük ikon + büyük sayı, altında tek kelime
    const st = META.st || {}, cw = (fw - 12 * D) / 2, ch = 76 * D;
    const stats = [
      ['star', this.totalStars(), 'Yıldız'], ['🔥', (META.daily && META.daily.maxStreak) || 0, 'Seri'],
      ['check', st.perfect || 0, 'Mükemmel'], ['💥', st.boom || 0, 'Patlama'],
      ['✦', st.spark || 0, 'Üretim'], ['calendar', st.daily || 0, 'Vardiya'],
    ];
    stats.forEach(([ic, n, w]: any, i) => {
      const x = pad + (i % 2) * (cw + 12 * D), yy = y + Math.floor(i / 2) * (ch + 12 * D), g = A(this.add.graphics());
      g.fillStyle(UI.ink, 0.5).fillRoundedRect(x, yy + 4 * D, cw, ch, 16 * D).fillStyle(UI.card, 1).fillRoundedRect(x, yy, cw, ch, 16 * D);
      g.fillStyle(UI.cardHi, 1).fillRoundedRect(x + 8 * D, yy + 6 * D, cw - 16 * D, 4 * D, 2 * D);
      const icn = ic === 'calendar' ? drawCalendar(this, 0, 0, 40 * D, new Date().getDate()) : uiIcon(this, ic, 44 * D);
      A(icn.setPosition(x + 34 * D, yy + ch / 2));
      A(uiTxt(this, x + 66 * D, yy + ch * 0.4, String(n), FS.h).setOrigin(0, 0.5));
      A(uiTxt(this, x + 66 * D, yy + ch * 0.74, w, FS.s, '#d8ccff', { stroke: UI.inkS, strokeThickness: 3 * D }).setOrigin(0, 0.5));
    });
    y += Math.ceil(stats.length / 2) * (ch + 12 * D) + 4 * D;
    // level rekorları: kalkan + 3 yıldız + en iyi süre (🐢 Kolay modda)
    A(uiRibbon(this, W / 2, y + 22 * D, fw, 'Leveller', 44 * D)); y += 56 * D;
    const rh = 52 * D, last = Math.min(NLEV, Math.max(1, (META.unlocked || 0) + 1));
    for (let n = 0; n < last; n++) {
      const g = A(this.add.graphics()), yy = y + n * (rh + 8 * D), cy = yy + rh / 2, hard = !!(BOSS[n] || LEVELS[n].hard);
      g.fillStyle(UI.ink, 0.45).fillRoundedRect(pad, yy, fw, rh, rh / 2);
      const sw = 36 * D, sh = 42 * D, sx = pad + 30 * D;
      const sp = (c, dx, dy, k) => g.fillStyle(c, 1).fillPoints([[-sw / 2, -sh / 2], [sw / 2, -sh / 2], [sw / 2, sh * 0.12], [0, sh / 2], [-sw / 2, sh * 0.12]].map(([x, yv]) => new Phaser.Math.Vector2(sx + x * k + dx, cy + yv * k + dy)), true);
      sp(UI.ink, 0, 2 * D, 1); sp(UI.brass, 0, 0, 1); sp(hard ? UI.hard : UI.panel, 0, 0, 0.82);
      A(uiTxt(this, sx, cy - 2 * D, String(n + 1), FS.s).setOrigin(0.5));
      const s3 = META.stars[n] || 0;
      for (let j = 0; j < 3; j++) A(uiIcon(this, j < s3 ? 'star' : 'starOff', 26 * D).setPosition(sx + 46 * D + j * 30 * D, cy));
      const best = META.best && META.best[n];
      if (best != null) {
        const p = A(uiPill(this, 0, cy, 'clock', `${best} sn`, { h: 30 * D, size: FS.s, alpha: 1 })); p.x = W - pad - 10 * D - p.pw / 2;
        if ((META.bestEasy || {})[n]) { A(a11yIcon(this, 'easy', p.x - p.pw / 2 - 18 * D, cy, 24 * D)); }
      }
    }
    y += last * (rh + 8 * D) + 8 * D;
    const view = bot - top, contentH = y - top;
    this.scrollBox = { k: sc, base: 0, min: -Math.max(0, contentH - view), max: 0 };
    this.setScroll(0);
    av.syncMask();
    const h = () => { if (av.scene) av.syncMask(); };
    this.events.on('postupdate', h); this.events.once('shutdown', () => this.events.off('postupdate', h));
  }
}
