import { VERSION } from '../version';
import { applyUpdate, enterMenu, newVersion } from '../update';
import Phaser from 'phaser';
import { SET, buzz, saveSet, sfx } from '../audio';
import { Music } from '../music';
import { funnelText } from '../analytics';
import { copyText } from '../copy';
import { AREAS, LEVELS, NLEV, RES_SYM, goalText, kitText, levelTags, taskShort, taskText } from '../data/levels';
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
import { modCard } from './modart';
import { DialogPart } from './dialog';
import { ICON, fit, hasEmoji, iconText, ribbon as uiRibbon, button as uiButton, roundBtn as uiRoundBtn, statPill, card as uiCard, creamBox, icon as uiIcon, pano, pill as uiPill, timeBadge, tip as uiTip, txt as uiTxt } from '../ui';
import { avatarBadge, openProfile, pencil, profile } from './profile';
import { RIZA_LINES, compId } from '../data/companion';
import { companionTap, drawCompanion } from './companion';
import { pageShelf, upgImage } from './shelf';
import { hexBadge, mapScrolled, mapSettle, pageMap } from './map';
import { assetImage, hasAsset, preloadAssets } from '../assets';
import { homeFactory } from './homefab';
import { alertCard, artClear, artHeart, artNoLives, artScrap } from '../alert';
import { DIL, setDil, yazi, type Dil } from '../dil';

// Menü sahnesi: alt çubukta 5 sekme. Ortadaki Atölye ana sayfadır.
const TABS = [
  { key: 'shop',  label: yazi('sekme.dukkan') },
  { key: 'eng',   label: yazi('sekme.ustalar') },
  { key: 'home',  label: yazi('sekme.atolye') },
  { key: 'map',   label: yazi('sekme.harita') },
  { key: 'stats', label: yazi('sekme.rekorlar') },
];
const PURPLE = { bar: 0x4a2f9a, barHi: 0x6a4ac8, head: 0x5a3fb0, tab: 0xe0b450, tabDark: 0x9a7424 };
const BTN_OFF = { base: 0x3a4466, dark: 0x252d47, text: '#8e97b8' };
const BTN_RED = { base: 0xe0564a, dark: 0x8a2a22, text: '#fff2e8' };
const drawOwner = (g, x, y, s) => DialogPart.prototype.drawOwner.call(null, g, x, y, s);

export class Menu extends Phaser.Scene {
  [key: string]: any;
  constructor() { super('menu'); }

  init(data) { this.tab = (data && data.tab) || state.menuTab || 'home'; this.reopen = data && data.reopen != null ? data.reopen : null; this.mapAt = data && data.at != null ? data.at : null; }

  create() {
    const W = this.scale.width, H = this.scale.height;
    Music.play('menu');
    this.W = W; this.H = H; this.pad = 16 * D;
    this.barH = Math.min(84 * D, H * 0.11);
    // harita yenilenirse (can doldurma, profil) bakılan yerde kalır; başka sekmeden gelince oyuncunun leveline gider
    const mv = this.mapView, same = mv && mv.center && state.menuTab === 'map' && this.tab === 'map' && this.keepCur === this.curLevel();
    // eski bir level oynanıp dönüldüyse harita o levelde açılır
    const at = this.mapAt != null && this.mapAt < this.curLevel() ? { n: this.mapAt } : null;
    this.mapKeep = same ? { n: mv.center.n, y: mv.center.y + mv.k.y } : at; this.keepCur = this.curLevel();
    this.page = null; this.popup = null; this.drag = null; this.mapView = null;
    state.menuTab = this.tab;
    this.drawPage();
    this.drawBar();
    if (TEST) this.add.text(W / 2, 4 * D, yazi('test.uyari'), { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#ffffff', backgroundColor: '#c0392b', padding: { x: 6 * D, y: 2 * D } }).setOrigin(0.5, 0).setDepth(260);
    const onSize = () => this.scene.restart({ tab: this.tab });
    this.scale.once('resize', onSize); this.events.once('shutdown', () => this.scale.off('resize', onSize));   // kapanan menünün dinleyicisi birikmesin
    // can bitince oyundan gelindiyse ya da can dolduruldaysa level penceresini aç
    const ro = this.reopen != null ? this.reopen : state.lifeAsk;
    state.lifeAsk = null;
    if (ro != null) { this.pick = {}; this.sel = ro; this.openLevel(); }
    this.input.on('pointerdown', p => { this.drag = { y0: p.y, s0: this.scrollY || 0, moved: false }; });
    this.input.on('pointermove', p => {
      if (!this.drag || !p.isDown || !this.scrollBox || (this.popup && this.popup.scene)) return;
      const dy = p.y - this.drag.y0;
      if (Math.abs(dy) > 8 * D) this.drag.moved = true;
      if (this.drag.moved) this.setScroll(this.drag.s0 + dy);
    });
    this.input.on('pointerup', () => { this.time.delayedCall(0, () => { this.drag = null; if (this.tab === 'map') mapSettle(this); }); });
    (window as any).__menu = this;
    // geri tuşu: önce uyarı/pencere kapanır, sonra ana sekmeye dönülür, ana sekmede bir şey olmaz
    this.alert = null;
    try { history.pushState({ tt: 1 }, ''); } catch (e) { /* yok */ }
    const onPop = () => { try { history.pushState({ tt: 1 }, ''); } catch (e) { /* yok */ } this.onBack(); };
    window.addEventListener('popstate', onPop);
    (window as any).__back = () => this.onBack();
    this.events.once('shutdown', () => window.removeEventListener('popstate', onPop));
    // oyun sırasında gelen yeni sürüm menüye dönünce açılır; ilk açılışında bir kez sürümü söyler
    enterMenu();
    const news = this.time.addEvent({ delay: 400, loop: true, callback: () => {
      if (!this.idle()) return;
      if (applyUpdate()) { news.remove(); return; }
      if (this.tab !== 'home') return;
      news.remove();
      if (!newVersion(META.seenIntro)) return;
      const t = uiTip(this, W / 2, 64 * D, yazi('menu.yeniSurum', { v: VERSION }), 600, true, 2500);
      this.input.once('pointerdown', () => { if (t.scene) t.destroy(); });
    } });
  }
  /** Açık pencere, uyarı ya da yazı kutusu yok mu? */
  idle() { return !this.alert && !(this.popup && this.popup.scene) && !document.querySelector('input, textarea'); }
  onBack() {
    if (this.alert) { this.alert.close(); return; }
    if (this.popup && this.popup.scene) { const lvl = this.sel != null; this.popup.destroy(); this.lifeCd = null; sfx.tap(); if (lvl) this.closeLevel(); else this.popup = null; return; }
    if (this.tab !== 'home') { sfx.tap(); this.scene.restart({ tab: 'home' }); }
  }
  // canlar bitti: boş kalp + saat, tek satır geri sayım, doldur düğmesi
  noLivesAlert(n) {
    const can = META.scrap >= LIFE.refill;
    const cd = this.add.text(0, 0, `⏱ ${fmtMs(lifeWait())}`, { fontFamily: FONT, fontSize: Math.round(FS.l) + 'px', fontStyle: '700', color: '#3a2205' }).setOrigin(0.5);
    const extra = can ? null : uiPill(this, 0, 0, 'scrap', `${META.scrap}/${LIFE.refill}`, { h: 28 * D, size: FS.s, alpha: 1 });
    alertCard(this, {
      title: META.lives > 0 ? yazi('can.doldur') : yazi('can.bitti'), art: (sc, sz) => artNoLives(sc, sz), lineObj: cd, line: ' ',
      primary: yazi('can.doldurDugme', { n: LIFE.refill }), style: can ? BTN_GO : { base: 0x3a4466, dark: 0x252d47, text: '#8e97b8' },
      extra, extraH: extra ? 30 * D : 0,
      onPrimary: (close) => {
        if (!refillLives()) { this.cameras.main.shake(80, 0.004); sfx.bad(); return; }
        sfx.buy(); buzz([15, 30, 15]);
        close(true); this.scene.restart({ tab: this.tab, reopen: n });
      },
      onClose: () => { this.lifeCd = null; },
    });
    this.lifeCd = cd; this.lifeCdN = n;
  }
  scrapAlert(cost) {
    alertCard(this, { title: yazi('hurda.az'), art: (sc, sz) => artScrap(sc, sz, cost - META.scrap), line: `🔩 ${META.scrap}/${cost}`, primary: yazi('genel.tamam'), style: BTN_GO, onPrimary: (close) => close() });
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
        fit(uiTxt(this, cx, ty + th - 16 * D, t.label, FS.s, UI.dark).setOrigin(0.5).setDepth(203), tw - 10 * D);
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
  // Harita'da altta bölüm seçici hapına yer kalır (scene/map.ts)
  header(title) {
    const W = this.W, bot = this.topBar() + 10 * D, hh = this.tab === 'map' ? bot + 50 * D : bot;
    const g = this.add.graphics().setDepth(15);
    g.fillStyle(0x4a3398, 1).fillRect(0, 0, W, hh);
    g.fillStyle(0x000000, 0.25).fillRect(0, hh, W, 4 * D);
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

  /** Level penceresi kapandı (X ya da geri tuşu): sayfa yerinde kalır; yalnız hurda harcandıysa üst bar için yenilenir. */
  closeLevel() {
    this.popup = null; this.sel = null;
    if (META.scrap !== this.scrap0) this.scene.restart({ tab: this.tab });
  }
  openLevel(noAnim = false) {
    if (this.popup) this.popup.destroy();
    if (!noAnim) this.scrap0 = META.scrap;
    const W = this.W, n = this.sel != null ? this.sel : this.curLevel(), L = LEVELS[n], boss = BOSS[n];
    if (!canPlay(n)) { this.popup = null; this.noLivesAlert(n); return; }
    const bits = starBits(n), again = TEST || n < this.curLevel(), hard = !!(boss || L.hard);
    // −1 kırık kalp rozeti: can gidecekse Oyna'nın sol üst köşesinde
    let lifeBadge = null;
    if (!lifeFree(n)) {
      lifeBadge = this.add.container(0, 0);
      const bg = this.add.graphics(); bg.fillStyle(UI.ink, 1).fillCircle(0, 0, 22 * D).fillStyle(UI.cream, 1).fillCircle(0, 0, 19 * D);
      const hi = uiIcon(this, 'broken', 24 * D); hi.setPosition(-5 * D, -1 * D);
      lifeBadge.add([bg, hi, uiTxt(this, 11 * D, 6 * D, '−1', FS.s).setOrigin(0.5)]);
    }
    const P = pano(this, {
      title: yazi('genel.level', { n: n + 1 }), ribbonKind: hard ? 'hard' : 'normal', ribbonIcon: hard ? 'skull' : null, noAnim,
      onClose: () => this.closeLevel(),
      primary: { label: TEST ? yazi('test.dugme') : yazi('genel.oyna'), kind: 'go', onTap: () => this.startLevel(), badge: lifeBadge },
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
        if (L.race) ev.push(['🏁', yazi('levelPencere.riza')]);
        if (L.steam) ev.push(['💨', yazi('levelPencere.buhar', { n: L.steam })]);
        if (L.gold) ev.push(['✨', yazi('levelPencere.altin')]);
        if (Object.keys(L.track || {}).length) ev.push(['🚂', yazi('levelPencere.ray')]);
        Object.values(L.tiles || {}).forEach((t: any) => { if (!ev.some(e => e[2] === t)) ev.push([TILES[t].icon, TILES[t].title.replace(/^\S+\s/, ''), t]); });
        if (boss) ev.push(['☠', boss.name]);
        if (SET.easy) ev.push(['🐢', yazi('levelPencere.kolay')]);
        ev.forEach(([ic, tt], i) => {
          const ex = x0 + iw - 18 * D - i * 30 * D, ey = y + 18 * D, eg = this.add.graphics();
          eg.fillStyle(UI.ink, 0.85).fillCircle(ex, ey, 13 * D);
          b.add([eg, ic === '🐢' ? uiTxt(this, ex, ey, ic, 16 * D, '#ffffff', { stroke: undefined, strokeThickness: 0 }).setOrigin(0.5) : uiIcon(this, ic, 20 * D).setPosition(ex, ey)]);
          const z = this.add.zone(ex, ey, 28 * D, 28 * D).setInteractive(); b.add(z);
          z.on('pointerup', () => { const m = z.getWorldTransformMatrix(); sfx.tap(); uiTip(this, m.tx, m.ty - 12 * D, tt); });
        });
        y += bh + 16 * D;
        // 2) kit satırı: makine resimleri 48D + x3 rozeti
        const kitKeys = ['crank', 'press', 'mint', 'fan', 'auto', 'fuse', 'wall', 'ring', 'plate'].filter(t => L.kit[t]);
        const ks = 48 * D, sp = Math.min(64 * D, iw / Math.max(1, kitKeys.length));
        kitKeys.forEach((t, i) => {
          const x = (i - (kitKeys.length - 1) / 2) * sp, yy = y + ks / 2;
          let m;
          if (t === 'ring' || t === 'plate') {
            m = modCard(this, x, yy, ks, t);
          } else m = drawMachine(this, t, ks * 0.9).setPosition(x, yy);
          b.add([m, uiPill(this, x + ks * 0.42, yy - ks * 0.38, null, 'x' + L.kit[t], { h: 22 * D, size: FS.s, fill: UI.ink, alpha: 1 })]);
          const z = this.add.zone(x, yy, ks, ks).setInteractive(); b.add(z);
          z.on('pointerup', () => { const mm = z.getWorldTransformMatrix(); sfx.tap(); uiTip(this, mm.tx, mm.ty - ks / 2, (MACHINES[t] && MACHINES[t].name) || (t === 'ring' ? yazi('modul.halka.ad') : yazi('modul.plaka.ad'))); });
        });
        y += ks + 16 * D;
        // 3) yıldız satırı: 3 yıldız, altında tek ikon; dokununca ipucu
        const tips = [yazi('levelPencere.hedef'), yazi('levelPencere.sure', { n: L.par }), taskText(L.task)];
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
      this.time.delayedCall(350, () => { if (!lifeBadge.scene) return; const m = lifeBadge.getWorldTransformMatrix(); uiTip(this, m.tx, m.ty - 18 * D, yazi('levelPencere.canGider')); });
    }
    this.popup = P;
  }

  toggleBoost(key) {
    const b = BOOST[key];
    if (this.pick[key]) { delete this.pick[key]; sfx.tap(); }
    else if ((META.boost[key] || 0) > 0) { this.pick[key] = true; sfx.pick(); }
    else if (META.scrap >= b.cost) { META.scrap -= b.cost; META.boost[key] = 1; saveMeta(); this.pick[key] = true; sfx.buy(); }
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
    // çalışan fabrika (scene/homefab.ts). Görseller henüz yüklenmediyse (ilk açılış) kod çizimi oda; görseller gelince sayfa yenilenir
    this.fab = homeFactory(this, barTop, levelTop);
    let sTop = barTop + 12 * D;
    if (!this.fab) { sTop = this.homeSimple(barTop, levelTop, A); this.whenArt(); }

    // 📅 sahnenin sağ üstünde Günlük Vardiya ikonu (sol üst 64D yer ileride gelecek etkinliklere ayrıldı)
    // kısa ekranda düğme küçülür ve hapı soluna geçer: fabrikanın Fan'ı açıkta kalsın
    if (this.fab && H < 620 * D) this.dailyIcon(W - 28 * D, barTop + 26 * D, 44 * D, true);
    else this.dailyIcon(W - pad - 32 * D, sTop + 36 * D);

    // can tanıtımı: can harcanan ilk levele gelince el kalp hapını gösterir (bir kez)
    if (n === LIFE.freeUntil && !META.lifeSeen && !TEST && this.heartPill) {
      const hand = guideHandIcon(this, this.heartPill.x, this.heartPill.y + 22 * D, FS.h, !!SET.left).setDepth(25);
      this.tweens.add({ targets: hand, y: hand.y + 10 * D, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }

    // ana düğme: birincil yeşil, tek satır 'Level N', nabız yok
    if (this.allDone()) {
      uiButton(this, lx, ly, lw, bh2, yazi('menu.hepsiBitti'), 'go', () => this.play()).setDepth(30);
    } else {
      const hard = !!(BOSS[n] || L.hard);   // zor/boss: kırmızı düğme + altında ortalı 40D altıgen rozet (kafatası / taç)
      const btn = uiButton(this, lx, by2, lw, bh2, yazi('genel.level', { n: n + 1 }), hard ? 'danger' : 'go', () => this.play()).setDepth(31);
      btn.label.setFontSize(Math.round(40 * D));   // kullanıcı isteği: sadece 'Level N' (süre/hedef level penceresinde)
      if (hard) {
        hexBadge(this, 26 * D, !!BOSS[n]).setPosition(lx, by2 + bh2 / 2).setDepth(32);   // 52D, alt kenara yarı yarıya biner
      }
    }
  }

  // görseller yokken: oda, eşlikçi ve iki duran makine
  homeSimple(barTop, levelTop, A) {
    const W = this.W, H = this.H;
    const top0 = H * 0.18 - 56 * D, sH = H * 0.6 - top0, avail = levelTop - barTop - 12 * D;
    const SC = Math.min(1, avail / sH), sTop = barTop + 12 * D + Math.max(0, avail - sH * SC) * 0.3;
    const oy = sTop - top0 * SC, Y = (v) => oy + v * SC;
    const wg = this.add.graphics();   // duvar ve zemin tam genişlikte, ölçeksiz (sahnenin altında)
    const sc = this.add.container(W * (1 - SC) / 2, oy).setScale(SC);
    const g = this.add.graphics(); sc.add(g);
    const floorY = H * 0.6;
    this.homeRoom(sc, g, wg, A, SC, Y);
    // eşlikçi (profilde seçilen; pişirilmiş tek resim, dokununca kazanma ünlemi) ve iki makine (statik)
    const s = Math.min(W * 0.24, H * 0.115);
    const og = drawCompanion(this, compId(), s).setPosition(W * 0.5, floorY); sc.add(og);
    companionTap(this, og);
    // yandaki iki makine her ekranda görünür; kısa ekranda eşlikçiyle birlikte küçülür (kullanıcı isteği)
    const ms = Math.min(W * 0.2, 90 * D, s * 0.95);
    this.homeMachines = [['crank', 0.17], ['press', 0.83]].map(([t, fx]) => { const ex = (12 * D + ms * 0.5 - sc.x) / SC, x = H < 760 * D ? (fx as number) < 0.5 ? ex : W - ex : W * (fx as number); const m = drawMachine(this, t, ms).setPosition(x, floorY - ms * 0.3); sc.add(m); return m; });   // kısa ekranda tezgâhın uçlarında (kenardan 12D)
    return sTop;
  }
  // görseller açılıştan sonra geldiyse ve oyuncu daha bir şeye dokunmadıysa sayfayı bir kez yenile
  whenArt() {
    let touched = false; this.input.once('pointerdown', () => { touched = true; });
    preloadAssets(20000).then(() => { if (this.scene.isActive() && this.tab === 'home' && !touched && this.idle() && hasAsset(this, 'hf_bg')) this.scene.restart({ tab: 'home' }); });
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
      if (META.lives >= LIFE.max || infLeft() > 0) { uiTip(this, hp.x, cy + U(24), yazi('can.dolu'), 600, true); return; }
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
  dailyIcon(x, y, d = 64 * D, side = false) {
    const locked = (META.unlocked || 0) < DAILY_UNLOCK && !TEST, info = dailyInfo(META), px = side ? x - d / 2 - 40 * D : x, py = side ? y : y + d / 2 + 10 * D;
    const cal = drawCalendar(this, 0, 0, d * 0.52, new Date().getDate(), locked);
    uiRoundBtn(this, x, y, d, cal, () => {
      if (locked) { sfx.bad(); uiTip(this, x, y + d / 2 + 26 * D, yazi('menu.vardiyaKilit', { n: DAILY_UNLOCK })); return; }
      sfx.tap(); this.openDaily();
    }).setDepth(30);
    this.dailyCd = null;
    if (locked) uiPill(this, px, py, null, yazi('genel.lvKilit', { n: DAILY_UNLOCK }), { h: 24 * D, size: FS.s, alpha: 1 }).setDepth(31);
    else {
      const p = uiPill(this, px, py, 'clock', '0:00', { h: 24 * D, size: FS.s, w: 74 * D, alpha: 1 }).setDepth(31);
      this.dailyCd = p.t; this.updateDailyCd();
      if (!info.played) { const g = this.add.graphics().setDepth(32); g.fillStyle(UI.ink, 1).fillCircle(x + d * 0.36, y - d * 0.36, 9 * D).fillStyle(0xe0564a, 1).fillCircle(x + d * 0.36, y - d * 0.36, 7 * D); }
    }
  }
  // takvimin büyük hali: 4 + 3 kutu
  openCalendar() {
    const info = dailyInfo(META);
    alertCard(this, {
      title: yazi('takvim.baslik'), line: yazi('takvim.odul'), primary: yazi('genel.tamam'), style: BTN_GO, onPrimary: (c) => c(),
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
      title: yazi('vardiya.ad'), ribbonKind: 'daily', w: Math.min(W * 0.9, 360 * D),
      onClose: () => { this.popup = null; },
      primary: { label: yazi('genel.oyna'), kind: 'go', onTap: () => this.startDaily(), badge: artHeart(this, 44 * D, 'full', true) },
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
        const kitKeys = ['crank', 'press', 'mint', 'fan', 'auto', 'fuse', 'wall'].filter(t => L.kit[t]);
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
    this.heartPill.setVal(TEST ? yazi('test.kisa') : inf > 0 ? `∞ ${fmtMs(inf)}` : w > 0 ? fmtMs(w) : yazi('can.doluBuyuk'));
    if (this.lifeCd && this.lifeCd.scene) {
      if (canPlay(this.lifeCdN)) { if (this.alert) this.alert.close(true); this.lifeCd = null; this.sel = this.lifeCdN; this.openLevel(); }
      else this.lifeCd.setText(`⏱ ${fmtMs(w)}`);
    }
  }

  update(_, dt) {
    this.lifeAcc = (this.lifeAcc || 0) + dt;
    if (this.lifeAcc > 500) { this.lifeAcc = 0; this.updateLives(); this.cdAcc = (this.cdAcc || 0) + 1; if (this.cdAcc >= 20) { this.cdAcc = 0; this.updateDailyCd(); } }
    if (this.tab === 'home' && this.fab) this.fab.update(dt);
    else if (this.tab === 'home' && this.homeMachines) this.homeMachines.forEach(m => m.tick && m.tick(dt, 1));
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
      k.add([this.add.text(-w * 0.19, 0, yazi('ayar.iyi'), { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#0b0f1c' }).setOrigin(0.5), this.add.text(w * 0.19, 0, yazi('ayar.kotu'), { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#0b0f1c' }).setOrigin(0.5)]);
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
      title: yazi('genel.ayarlar'), w: Math.min(W * 0.9, 360 * D), noAnim: !!this.setNoAnim,
      onClose: () => { this.popup = null; },
      primary: { label: yazi('genel.tamam'), kind: 'go', onTap: () => { P.close(); this.popup = null; } },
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
        [['easy', yazi('ayar.kolay')], ['cb', yazi('ayar.renkKoru')], ['left', yazi('ayar.solak')]].forEach(([key, lab], i) => {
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
          b.add([c, fit(uiTxt(this, x, aby + ab / 2 + 12 * D, lab, FS.s).setOrigin(0.5), ab * 1.6 - 8 * D)]);
        });
        y = aby + ab / 2 + 30 * D;
        // dil: seçili olan yeşil; değişince sayfa yeni dille yeniden açılır
        const lw = ab * 2.2, lh = 44 * D;
        y += 6 * D;
        [['tr', yazi('ayar.turkce')], ['en', yazi('ayar.ingilizce')]].forEach(([d, lab], i) => {
          const x = (i - 0.5) * (lw + 14 * D);
          b.add(uiButton(this, x, y + lh / 2, lw, lh, lab, d === DIL ? 'go' : 'off', () => { if (d === DIL) return; sfx.pick(); setDil(d as Dil); }));
          if (d === DIL) { const ck = uiIcon(this, 'check', 20 * D); ck.setPosition(x + lw / 2 - 6 * D, y + 2 * D); b.add(ck); }
        });
        y += lh + 12 * D;
        aPrev = y + 4 * D;
        y += 28 * D;
        // geliştirici menüsü: sürüm yazısına 5 kez dokununca kurulumu temizle ve test modu görünür
        if (this.devOpen) {
          const bw = pw * 0.7, bh = 44 * D;
          y += 12 * D;
          b.add(uiButton(this, 0, y + bh / 2, bw, bh, yazi('ayar.temizle'), 'off', () => {
            alertCard(this, { title: yazi('ayar.temizle.soru'), art: (sc, sz) => artClear(sc, sz), line: yazi('ayar.temizle.bilgi'), primary: yazi('ayar.temizle.dugme'), depth: 500,
              onPrimary: (close) => { close(true); setupLevel(state.round); saveRun(); sfx.pick(); this.scene.restart({ tab: 'home' }); } });
          }));
          y += bh + 14 * D;
          b.add(uiButton(this, 0, y + bh / 2, bw, bh, TEST ? yazi('test.acik') : yazi('test.kapali'), TEST ? 'danger' : 'off', () => { setTestMode(!TEST); location.reload(); }));
          y += bh + 14 * D;
          const cy = y + bh / 2;
          b.add(uiButton(this, 0, cy, bw, bh, yazi('sonuclar.kopyala'), 'off', () => {
            copyText(funnelText(VERSION)).then(ok => { ok ? sfx.pick() : sfx.bad(); if (this.popup === P) uiTip(this, this.W / 2, this.H * 0.4, ok ? yazi('sonuclar.kopyalandi') : yazi('sonuclar.kopyalanamadi')); });
          }));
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

  // ===================== HARİTA: scene/map.ts =====================
  pageMap() { pageMap(this); }

  setScroll(v) {
    const b = this.scrollBox; if (!b) return;
    this.scrollY = Phaser.Math.Clamp(v, b.min, b.max);
    b.k.y = b.base + this.scrollY;
    if (this.mapView && this.tab === 'map') mapScrolled(this);
  }

  // ===================== DÜKKAN: hurda ile kalıcı yükseltmeler =====================
  pageShop() { pageShelf(this); }
  lockTip(lv) { sfx.bad(); uiTip(this, this.W / 2, this.H * 0.4, yazi('dukkan.kilit', { n: lv })); }
  pageShopOld() {
    const W = this.W, H = this.H, pad = this.pad;
    this.pageBg(0x5a3fb0, 0x2e2270);
    const top = this.header(yazi('sekme.dukkan')), bot = H - this.barH;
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
      y = rib(y, yazi('dukkan.bugun'));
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
    y = rib(y, yazi('dukkan.guclendirici'));
    const cw4 = (fw - 24 * D) / 4, ch4 = cw4 + 30 * D;
    const pack = () => { const k = this.add.container(0, 0); [['snow', -0.28, -0.18], ['clock', 0.28, -0.18], ['gem', 0, 0.22]].forEach(([n, fx, fy]: any) => { const i = uiIcon(this, n, cw4 * 0.36); i.setPosition(fx * cw4 * 0.9, fy * cw4 * 0.9); k.add(i); }); return k; };
    const items = [
      { k: 'cool', ic: () => uiIcon(this, 'snow', cw4 * 0.5), n: META.boost.cool || 0, cost: BOOST.cool.cost, fx: [['snow', yazi('sayi.yuzde', { n: 25 })]] },
      { k: 'time', ic: () => uiIcon(this, 'clock', cw4 * 0.5), n: META.boost.time || 0, cost: BOOST.time.cost, fx: [['clock', yazi('sayi.artiSn', { n: 15 })]] },
      { k: 'wrench', ic: () => uiIcon(this, 'wrench', cw4 * 0.5), n: META.wrench || 0, cost: WRENCH_COST, fx: [['wrench', 'x1']] },
      { k: 'pack', ic: pack, n: 0, cost: PACK_COST, fx: [['snow', '1'], ['clock', '1'], ['gem', '1']] },
    ];
    items.forEach((it, i) => {
      const x = pad + i * (cw4 + 8 * D) + cw4 / 2, cy = y + ch4 / 2;
      A(uiCard(this, x, cy, cw4, ch4, it.ic(), 'scrap', it.cost, { isz: cw4 * 0.5 }));
      if (it.n) A(uiPill(this, x + cw4 / 2 - 10 * D, cy - ch4 / 2 + 4 * D, null, `x${it.n}`, { h: 22 * D, size: FS.s, alpha: 1 }));
      if (it.k === 'pack') A(badge(this, x + cw4 / 2 - 8 * D, cy - ch4 / 2 + 6 * D, '−1', 12 * D, UI.danger).setText('−1'));
      tapZone(x, cy, cw4, ch4, () => { sfx.tap(); this.buyAsk(it.k === 'pack' ? yazi('dukkan.paket') : it.k === 'wrench' ? yazi('dukkan.anahtar') : BOOST[it.k].name, (sc2, s2) => { const o = it.ic(); o.setScale(s2 / (cw4 * 0.6)); return o; }, it.fx, it.cost, () => this.buyItem(it.k, it.cost)); });
    });
    y += ch4 + 14 * D;

    // 3) Görünüm: 3 sütun; hapta fiyat / parça n/4 / Takılı ✓; parça göstergesi sol üstte
    y = rib(y, yazi('dukkan.gorunum'));
    const ids = Object.keys(COSMETICS), ch3 = cw3 + 30 * D;
    ids.forEach((id, i) => {
      const cs = COSMETICS[id], x = col(i), cy = y + Math.floor(i / 3) * (ch3 + 12 * D) + ch3 / 2;
      const own = !!c.own[id], on = own && c[cs.kind] === id, n = c.parts[id] || 0;
      const val = on ? yazi('dukkan.takili') : own ? yazi('dukkan.tak') : n > 0 ? `${n}/${PIECES}` : cs.cost, pic = on ? 'check' : own ? null : n > 0 ? '🧩' : 'scrap';
      A(uiCard(this, x, cy, cw3, ch3, drawCosArt(this, id, cw3 * 0.62), pic, val, { sel: on, isz: cw3 * 0.62 }));
      if (!own && n > 0) A(drawPieces(this, id, n, 9 * D, false).setPosition(x - cw3 / 2 + 18 * D, cy - ch3 / 2 + 18 * D));
      tapZone(x, cy, cw3, ch3, () => { if (own) this.equipCos(id, !on); else { sfx.tap(); this.buyCosAsk(id, cs.cost); } });
    });
    y += Math.ceil(ids.length / 3) * (ch3 + 12 * D) + 2 * D;

    // 4) Atölye yükseltmeleri: 3 sütun; ikon, seviye noktaları, fiyat hapı; dokununca Pano
    y = rib(y, yazi('sekme.atolye'));
    const UPI = { money: 'piggy', place: 'plus', shield: 'shield', offer: 'valve' };
    Object.keys(UPG).forEach((key, i) => {
      const u = UPG[key], lv = META.lv[key], max = u.cost.length, full = lv >= max, x = col(i), cy = y + Math.floor(i / 3) * (ch3 + 12 * D) + ch3 / 2;
      A(uiCard(this, x, cy, cw3, ch3, uiIcon(this, UPI[key], cw3 * 0.44), full ? 'check' : 'scrap', full ? yazi('dukkan.tam') : u.cost[lv], { sel: full, isz: cw3 * 0.44 }));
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
    alertCard(this, { title, art, artS: 124 * D, lineObj: row, line: ' ', primary: yazi('dukkan.al', { n: cost }), style: can ? 'go' : 'off', extra, extraH: extra ? 30 * D : 0,
      onPrimary: (close) => { if (!can) { sfx.bad(); return; } close(true); onBuy(); } });
  }
  upgAsk(key) {
    const u = UPG[key], lv = META.lv[key];
    const UPI = { money: 'piggy', place: 'plus', shield: 'shield', offer: 'valve' };
    const fx = { money: [['gem', '+1']], place: [[drawMachine(this, 'fan', 26 * D), '+1']], shield: [['clock', yazi('sayi.artiSn', { n: 2 })]], offer: [['snow', yazi('yukseltme.vana.kisa')]] }[key];
    if (lv >= u.cost.length) { alertCard(this, { title: u.name, art: (sc2, s2) => this.upgArt(sc2, key, s2, UPI), lineObj: uiPill(this, 0, 0, 'check', yazi('dukkan.tam'), { h: 30 * D, size: FS.l, alpha: 1 }), line: ' ', primary: yazi('genel.tamam'), style: 'go', onPrimary: (cl) => cl() }); return; }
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
      sfx.buy(); buzz(20);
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
    sfx.buy(); buzz(20);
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
    s = Math.min(s, (Math.min(this.W * 0.86, 340 * D) - 32 * D - 20 * D) / 2.68);   // üç makine + kırmızı çerçeve krem kutuya sığsın (alertCard genişliği)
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
    this.add.text(W / 2, y + ch / 2, yazi('hurda.sayi', { n: META.scrap }), { fontFamily: FONT, fontSize: Math.round(ch * 0.45) + 'px', fontStyle: '700', color: '#3a2760' }).setOrigin(0.5);
    return y + ch + 14 * D;
  }

  buyUpg(key) {
    const u = UPG[key], lv = META.lv[key];
    if (lv >= u.cost.length) return;
    if (META.scrap < u.cost[lv]) { sfx.bad(); this.scrapAlert(u.cost[lv]); return; }
    META.scrap -= u.cost[lv]; META.lv[key] = lv + 1; saveMeta();
    sfx.buy(); buzz(20);
    this.scene.restart({ tab: 'shop' });
  }

  // ===================== USTALAR: mühendis seçimi =====================
  // Ustalar (sade 4b): 3 sütun portre kart (profil ızgarasıyla aynı); dokununca Pano
  pageEng() {
    const W = this.W, pad = this.pad;
    this.pageBg(0x5a3fb0, 0x2e2270);
    const y = this.header(yazi('sekme.ustalar')) + 20 * D, fw = W - pad * 2, cw = (fw - 20 * D) / 3, ps = cw * 0.8, ch = ps + 66 * D;
    Object.keys(ENG).forEach((key, i) => {
      const e = ENG[key], owned = !!META.eng[key], sel = META.pick === key || (!META.pick && key === 'cirak');
      const x = pad + i * (cw + 10 * D) + cw / 2, cy = y + ch / 2;
      const pic = avatarBadge(this, 0, 0, ps, key, 'copper');
      const c = uiCard(this, x, cy, cw, ch, pic, sel ? 'check' : owned ? null : 'scrap', sel ? yazi('usta.secili') : owned ? yazi('usta.sec') : e.cost, { sel, isz: ps });
      pic.setPosition(0, -ch / 2 + 7 * D + ps / 2); pic.syncMask();
      c.add(fit(uiTxt(this, 0, -ch / 2 + 7 * D + ps + 14 * D, e.name, FS.s).setOrigin(0.5), cw - 10 * D));
      const z = this.add.zone(x, cy, cw, ch).setInteractive();
      z.on('pointerup', () => { sfx.tap(); this.engAsk(key); });
    });
  }
  // usta Pano'su: büyük portre, ▲ artı ve ▼ eksi (ikon + sayı), düğme Seç ya da fiyat
  engAsk(key) {
    const e = ENG[key], owned = !!META.eng[key], sel = META.pick === key || (!META.pick && key === 'cirak');
    const FX = { cirak: [], tamirci: [['up', 'check', yazi('usta.tamirci.kisa')]], tuccar: [['up', 'gem', '+5'], ['down', 'clock', yazi('usta.tuccar.kisa')]] }[key];
    const rows = this.add.container(0, 0);
    if (!FX.length) rows.add(uiPill(this, 0, 0, 'star', yazi('usta.cirak.kisa'), { h: 30 * D, size: FS.s, alpha: 1 }));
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
      primary: sel ? yazi('usta.secili') : owned ? yazi('usta.sec') : yazi('usta.ac', { n: e.cost }), style: sel ? 'off' : can ? 'go' : 'off', extra, extraH: extra ? 30 * D : 0,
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
      sfx.buy();
    } else sfx.tap();
    META.pick = key; state.eng = key; saveMeta();
    this.scene.restart({ tab: 'eng' });
  }

  // ===================== REKORLAR =====================
  // Rekorlar (sade 4c): profil satırı, 2 sütun istatistik kartı, level rekorları listesi (kaydırılır)
  pageStats() {
    const W = this.W, H = this.H, pad = this.pad, fw = W - pad * 2;
    this.pageBg(0x5a3fb0, 0x2e2270);
    const top = this.header(yazi('sekme.rekorlar')), bot = H - this.barH;
    const sc = this.add.container(0, 0), A = (o) => { sc.add(o); return o; };
    let y = top + 14 * D;
    // profil satırı: portre + isim
    const AS = 64 * D, av = A(avatarBadge(this, pad + AS / 2, y + AS / 2, AS));
    A(uiTxt(this, pad + AS + 14 * D, y + AS / 2, profile().name || yazi('isim.varsayilan'), FS.h).setOrigin(0, 0.5));
    y += AS + 18 * D;
    // istatistik kartları: büyük ikon + büyük sayı, altında tek kelime
    const st = META.st || {}, cw = (fw - 12 * D) / 2, ch = 76 * D;
    const stats = [
      ['star', this.totalStars(), yazi('rekor.yildiz')], ['🔥', (META.daily && META.daily.maxStreak) || 0, yazi('rekor.seri')],
      ['check', st.perfect || 0, yazi('genel.mukemmel')], ['💥', st.boom || 0, yazi('rekor.patlama')],
      ['✦', st.spark || 0, yazi('rekor.uretim')], ['calendar', st.daily || 0, yazi('rekor.vardiya')],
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
    A(uiRibbon(this, W / 2, y + 22 * D, fw, yazi('rekor.leveller'), 44 * D)); y += 56 * D;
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
        const p = A(uiPill(this, 0, cy, 'clock', yazi('sayi.sn', { n: best }), { h: 30 * D, size: FS.s, alpha: 1 })); p.x = W - pad - 10 * D - p.pw / 2;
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
