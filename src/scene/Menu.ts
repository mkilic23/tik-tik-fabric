import Phaser from 'phaser';
import { SET, beep, buzz, saveSet, sfx } from '../audio';
import { AREAS, LEVELS, NLEV, PER_AREA, goalText, kitText, levelTags, taskShort, taskText } from '../data/levels';
import { BOOST, ENG, UPG } from '../data/progress';
import { BOSS, RULES } from '../data/rules';
import { BTN_BRASS, BTN_GO, badge, drawCbEye, drawGear, drawMachine, drawTurtle, leftHandIcon, makeButton, setToggles, taskIcon } from '../draw';
import { LIFE, META, TEST, bitCount, canPlay, fmtMs, infLeft, lifeFree, lifeWait, refillLives, saveMeta, saveRun, setTestMode, setupDaily, setupLevel, starBits, state } from '../state';
import { DAILY_SCRAP, DAILY_UNLOCK, dailyInfo, dayKey, dayLabel, makeDaily, msToMidnight, streakDots, twistIcon, twistWord } from '../data/daily';
import { TILES } from '../data/machines';
import { CYAN, drawBigChest, drawCalendar, drawCalStrip } from './dailyui';
import { COSMETICS, PACK_COST, WRENCH_COST, buyCos, cosState, dailyOffer, mapChest } from '../data/rewards';
import { drawCosArt, drawPieces } from './cosui';
import { drawWrench } from './wrench';
import { C, D, FONT, PAL, THEMES, T, applyPal } from '../theme';
import { DialogPart } from './dialog';
import { alertCard, artClear, artNoLives, artScrap } from '../alert';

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
    this.barH = Math.min(86 * D, H * 0.11);
    this.page = null; this.popup = null; this.drag = null; this.mapView = null;
    state.menuTab = this.tab;
    this.drawPage();
    this.drawBar();
    if (TEST) this.add.text(W / 2, 4 * D, 'TEST MODU · kayıt tutulmaz', { fontFamily: FONT, fontSize: Math.round(11 * D) + 'px', fontStyle: '700', color: '#ffffff', backgroundColor: '#c0392b', padding: { x: 6 * D, y: 2 * D } }).setOrigin(0.5, 0).setDepth(260);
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
    const cd = this.add.text(0, 0, `⏱ ${fmtMs(lifeWait())}`, { fontFamily: FONT, fontSize: Math.round(16 * D) + 'px', fontStyle: '700', color: '#3a2205' }).setOrigin(0.5);
    const extra = can ? null : this.add.text(0, 0, `🔩 ${META.scrap}/${LIFE.refill}`, { fontFamily: FONT, fontSize: Math.round(14 * D) + 'px', fontStyle: '700', color: '#c9bde8' }).setOrigin(0.5);
    alertCard(this, {
      title: 'Canlar bitti', art: (sc, sz) => artNoLives(sc, sz), lineObj: cd, line: ' ',
      primary: `❤ Doldur · 🔩 ${LIFE.refill}`, style: can ? BTN_GO : { base: 0x3a4466, dark: 0x252d47, text: '#8e97b8' },
      extra, extraH: extra ? 22 * D : 0,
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
  drawBar() {
    const W = this.W, H = this.H, bh = this.barH, y0 = H - bh;
    const g = this.add.graphics().setDepth(200);
    g.fillStyle(0x000000, 0.35).fillRect(0, y0 - 6 * D, W, 6 * D);
    g.fillStyle(PURPLE.bar, 1).fillRect(0, y0, W, bh);
    g.fillStyle(PURPLE.barHi, 1).fillRect(0, y0, W, 3 * D);
    const sel = TABS.findIndex(t => t.key === this.tab);
    const sw = W / 5;
    TABS.forEach((t, i) => {
      const cx = sw * (i + 0.5), on = i === sel;
      const ic = this.add.graphics().setDepth(202);
      if (on) {
        // seçili sekme: yükseltilmiş pirinç kutu
        const tw = sw * 1.08, th = bh * 1.15, tx = cx - tw / 2, ty = H - th;
        g.fillStyle(PURPLE.tabDark, 1).fillRoundedRect(tx, ty + 4 * D, tw, th, { tl: 18 * D, tr: 18 * D, bl: 0, br: 0 });
        g.fillStyle(PURPLE.tab, 1).fillRoundedRect(tx, ty, tw, th, { tl: 18 * D, tr: 18 * D, bl: 0, br: 0 });
        g.fillStyle(0xffffff, 0.25).fillRoundedRect(tx + 8 * D, ty + 5 * D, tw - 16 * D, 6 * D, 3 * D);
        this.drawTabIcon(ic, t.key, cx, ty + th * 0.4, th * 0.26, true);
        this.add.text(cx, H - th * 0.17, t.label, { fontFamily: FONT, fontSize: Math.round(bh * 0.19) + 'px', fontStyle: '700', color: '#2a1a05' }).setOrigin(0.5).setDepth(203);
      } else {
        this.drawTabIcon(ic, t.key, cx, y0 + bh * 0.42, bh * 0.25, false);
        this.add.text(cx, y0 + bh * 0.82, t.label, { fontFamily: FONT, fontSize: Math.round(bh * 0.15) + 'px', fontStyle: '700', color: '#b9a8e0' }).setOrigin(0.5).setDepth(203);
      }
      const hit = this.add.rectangle(cx, y0 + bh / 2, sw, bh, 0, 0).setDepth(204).setInteractive();
      hit.on('pointerup', () => { if (t.key !== this.tab) { sfx.tap(); this.scene.restart({ tab: t.key }); } });
    });
  }

  drawTabIcon(g, key, x, y, r, on) {
    const main = on ? 0x6e3518 : 0xe0b450, hi = on ? 0x9a4a22 : 0xffe3a8;
    if (key === 'shop') {          // tente ve tezgâh
      g.fillStyle(main, 1).fillRoundedRect(x - r, y - r * 0.2, r * 2, r * 1.1, r * 0.15);
      for (let i = 0; i < 4; i++) g.fillStyle(i % 2 ? hi : main, 1).fillRect(x - r + i * r * 0.5, y - r * 0.85, r * 0.5, r * 0.55);
      g.fillStyle(on ? 0xe0b450 : 0x4a2f9a, 1).fillRect(x - r * 0.3, y + r * 0.2, r * 0.6, r * 0.7);
    } else if (key === 'eng') {    // anahtar
      g.lineStyle(r * 0.38, main, 1).lineBetween(x - r * 0.7, y + r * 0.7, x + r * 0.3, y - r * 0.3);
      g.fillStyle(main, 1).fillCircle(x + r * 0.45, y - r * 0.45, r * 0.5);
      g.fillStyle(on ? 0xe0b450 : 0x4a2f9a, 1).fillRect(x + r * 0.35, y - r * 1.0, r * 0.3, r * 0.6);
    } else if (key === 'home') {   // testere çatılı fabrika
      g.fillStyle(main, 1).fillRect(x - r, y - r * 0.1, r * 2, r * 1.0);
      g.fillTriangle(x - r, y - r * 0.1, x - r * 0.33, y - r * 0.1, x - r, y - r * 0.75);
      g.fillTriangle(x - r * 0.33, y - r * 0.1, x + r * 0.33, y - r * 0.1, x - r * 0.33, y - r * 0.75);
      g.fillTriangle(x + r * 0.33, y - r * 0.1, x + r, y - r * 0.1, x + r * 0.33, y - r * 0.75);
      g.fillRect(x + r * 0.6, y - r * 1.05, r * 0.25, r * 0.6);
      g.fillStyle(on ? 0xe0b450 : 0x4a2f9a, 1).fillRect(x - r * 0.2, y + r * 0.35, r * 0.4, r * 0.55);
    } else if (key === 'map') {    // konum iğnesi
      g.fillStyle(main, 1).fillCircle(x, y - r * 0.25, r * 0.65).fillTriangle(x - r * 0.6, y - r * 0.05, x + r * 0.6, y - r * 0.05, x, y + r * 0.95);
      g.fillStyle(on ? 0xe0b450 : 0x4a2f9a, 1).fillCircle(x, y - r * 0.25, r * 0.28);
    } else {                       // kürsü
      g.fillStyle(main, 1).fillRect(x - r * 0.35, y - r * 0.6, r * 0.7, r * 1.5).fillRect(x - r, y - r * 0.1, r * 0.65, r * 1.0).fillRect(x + r * 0.35, y + r * 0.2, r * 0.65, r * 0.7);
      g.fillStyle(on ? 0xe0b450 : 0x4a2f9a, 1).fillRect(x - r * 0.08, y - r * 0.4, r * 0.16, r * 0.5);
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

  header(title) {
    const W = this.W, hh = Math.min(78 * D, this.H * 0.095);
    const g = this.add.graphics().setDepth(150);
    g.fillStyle(PURPLE.head, 1).fillRect(0, 0, W, hh);
    g.fillStyle(0x000000, 0.3).fillRect(0, hh, W, 5 * D);
    g.fillStyle(0xffffff, 0.08).fillRect(0, hh - 4 * D, W, 4 * D);
    const fs = Math.round(hh * 0.4);
    this.hdrT = [
      this.add.text(W / 2, hh * 0.56 + 2 * D, title, { fontFamily: FONT, fontSize: fs + 'px', fontStyle: '700', color: '#1a1030' }).setOrigin(0.5).setDepth(151),
      this.add.text(W / 2, hh * 0.56, title, { fontFamily: FONT, fontSize: fs + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5).setDepth(151),
    ];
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

  openLevel() {
    if (this.popup) this.popup.destroy();
    const W = this.W, H = this.H, n = this.sel != null ? this.sel : this.curLevel(), L = LEVELS[n], A = AREAS[L.area], boss = BOSS[n];
    if (!canPlay(n)) { this.popup = null; this.noLivesAlert(n); return; }
    const k = this.add.container(0, 0).setDepth(300);
    const dim = this.add.rectangle(0, 0, W, H, 0x05070d, 0.72).setOrigin(0).setInteractive();
    const cw = Math.min(W - this.pad * 2.5, 340 * D), ch = Math.min(cw * 1.75, H * 0.8);
    const cx = W / 2, cy = H * 0.46, x0 = cx - cw / 2, y0 = cy - ch / 2, R = 26 * D;
    // pencere zemini en sonda, içeriğin boyuna göre çizilir (boş alan kalmasın)
    const bgG = this.add.graphics();
    const drawPanel = (h) => {
      bgG.clear();
      bgG.fillStyle(0x1a1030, 1).fillRoundedRect(x0, y0 + 8 * D, cw, h, R);
      bgG.fillStyle(0x5b3fa0, 1).fillRoundedRect(x0, y0, cw, h, R);
      bgG.fillStyle(0x4a3385, 1).fillRoundedRect(x0 + 8 * D, y0 + 8 * D, cw - 16 * D, h - 16 * D, R * 0.8);
    };
    const g = this.add.graphics();
    // başlık kurdelesi
    const rh = Math.min(64 * D, ch * 0.13), rw = cw * 0.8;
    g.fillStyle(0x2a1d47, 1).fillRoundedRect(cx - rw / 2, y0 - rh * 0.35 + 5 * D, rw, rh, rh * 0.4);
    g.fillStyle(boss || L.hard ? 0xe0564a : 0x7a58c8, 1).fillRoundedRect(cx - rw / 2, y0 - rh * 0.35, rw, rh, rh * 0.4);
    g.fillStyle(0xffffff, 0.18).fillRoundedRect(cx - rw / 2 + 10 * D, y0 - rh * 0.35 + 5 * D, rw - 20 * D, rh * 0.25, rh * 0.12);
    const title = this.add.text(cx, y0 + rh * 0.15, `${L.hard ? '☠ ' : ''}Level ${n + 1}`, { fontFamily: FONT, fontSize: Math.round(rh * 0.55) + 'px', fontStyle: '700', color: '#ffffff', stroke: '#2a1d47', strokeThickness: 5 * D }).setOrigin(0.5);
    // kapat
    const xb = this.add.container(x0 + cw - 10 * D, y0 - 4 * D).setSize(40 * D, 40 * D).setInteractive();
    const xg = this.add.graphics();
    xg.fillStyle(0x8a2a22, 1).fillCircle(0, 2 * D, 16 * D); xg.fillStyle(0xe0564a, 1).fillCircle(0, 0, 16 * D);
    xg.lineStyle(2.5 * D, 0xffffff, 1).strokeCircle(0, 0, 16 * D);
    xg.lineStyle(4 * D, 0xffffff, 1).lineBetween(-6 * D, -6 * D, 6 * D, 6 * D).lineBetween(6 * D, -6 * D, -6 * D, 6 * D);
    xb.add(xg); xb.on('pointerup', () => { sfx.tap(); k.destroy(); this.popup = null; this.sel = null; this.scene.restart({ tab: this.tab }); });
    k.add([dim, bgG, g, title, xb]);
    if (SET.easy) {   // 🐢 Kolay mod: başlığın solunda rozet + "Kolay"
      const eg = this.add.graphics(), ex = cx - rw / 2 + 22 * D, ey = y0 + rh * 0.15;
      eg.fillStyle(0x0b0f1c, 0.8).fillCircle(ex, ey, 15 * D); drawTurtle(eg, ex, ey, 22 * D);
      k.add([eg, this.add.text(ex, ey + 18 * D, 'Kolay', { fontFamily: FONT, fontSize: Math.round(10 * D) + 'px', fontStyle: '700', color: '#9fe0a0', stroke: '#1a1030', strokeThickness: 3 * D }).setOrigin(0.5, 0)]);
    }
    let y = y0 + rh * 0.9;
    const fs = Math.round(Math.min(cw * 0.05, 17 * D)), fsS = Math.round(fs * 0.84);
    k.add(this.add.text(cx, y, A.name, { fontFamily: FONT, fontSize: fs + 'px', fontStyle: '700', color: '#ffe3a8' }).setOrigin(0.5, 0));
    y += fs * 1.7;
    // can tanıtımı: can harcanan ilk level ilk kez açılınca Nuri Usta tek satırla anlatır, el kalp göstergesini gösterir
    if (n === LIFE.freeUntil && !META.lifeSeen && !TEST) {
      const bw2 = cw - 40 * D, ps = fs * 2.2;
      const og = this.add.graphics(); drawOwner(og, cx - bw2 / 2 + ps * 0.55, y + ps * 0.5, ps * 0.62);
      const bt = this.add.text(cx - bw2 / 2 + ps * 1.25, y + 6 * D, 'Buradan sonra kaybedersen bir ❤ gider. Canlar 30 dakikada dolar.', { fontFamily: FONT, fontSize: Math.round(fsS * 0.95) + 'px', fontStyle: '700', color: '#2a1d47', wordWrap: { width: bw2 - ps * 1.25 - 10 * D } });
      const bh2 = Math.max(ps, bt.height + 12 * D);
      const bb = this.add.graphics(); bb.fillStyle(0xfff4e0, 1).fillRoundedRect(cx - bw2 / 2 + ps * 1.1, y, bw2 - ps * 1.1, bh2, 12 * D);
      bb.fillTriangle(cx - bw2 / 2 + ps * 1.1, y + bh2 * 0.4, cx - bw2 / 2 + ps * 1.1, y + bh2 * 0.7, cx - bw2 / 2 + ps * 0.9, y + bh2 * 0.55);
      k.add([bb, og, bt]);
      y += bh2 + 10 * D;
      this.lifeHint = true;
    }
    // bilgi kutusu: süre ve hedef, kit (makine resimleri + sayı), etiketler
    const iw = cw - 40 * D, ix = cx - iw / 2, iy = y;
    const t1 = this.add.text(cx, iy + 10 * D, `⏱ ${L.time} sn`, { fontFamily: FONT, fontSize: Math.round(fs * 1.25) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5, 0);
    const kitKeys = ['crank', 'press', 'mint', 'fan', 'ring', 'plate'].filter(t => L.kit[t]);
    const ks = Math.min((iw - 20 * D) / Math.max(4, kitKeys.length) * 0.8, 50 * D), ky = t1.y + t1.height + 10 * D + ks / 2;
    const kitObjs = [];
    kitKeys.forEach((t, i) => {
      const x = cx + (i - (kitKeys.length - 1) / 2) * ks * 1.3;
      let m;
      if (t === 'ring' || t === 'plate') {
        // modüller: Halka (pirinç halka), Plaka (gri levha)
        m = this.add.graphics().setPosition(x, ky);
        if (t === 'ring') m.lineStyle(ks * 0.14, 0x9a7424, 1).strokeCircle(0, 2 * D, ks * 0.3).lineStyle(ks * 0.12, 0xe0b450, 1).strokeCircle(0, 0, ks * 0.3);
        else { m.fillStyle(0x5a6680, 1).fillRoundedRect(-ks * 0.34, -ks * 0.22 + 3 * D, ks * 0.68, ks * 0.44, ks * 0.08); m.fillStyle(0x9fb0c8, 1).fillRoundedRect(-ks * 0.34, -ks * 0.22, ks * 0.68, ks * 0.44, ks * 0.08); m.fillStyle(0xdfe6f5, 1).fillCircle(-ks * 0.24, -ks * 0.12, ks * 0.04).fillCircle(ks * 0.24, -ks * 0.12, ks * 0.04).fillCircle(-ks * 0.24, ks * 0.12, ks * 0.04).fillCircle(ks * 0.24, ks * 0.12, ks * 0.04); }
      } else m = drawMachine(this, t, ks * 0.85).setPosition(x, ky);
      const c = badge(this, x + ks * 0.42, ky - ks * 0.38, 'x' + L.kit[t], ks * 0.28);
      kitObjs.push(m, c);
    });
    const extra = boss ? '☠ ' + boss.name : '';
    const tags = [levelTags(L), extra].filter(Boolean).join('   ');
    const tg = this.add.text(cx, ky + ks * 0.62, tags, { fontFamily: FONT, fontSize: Math.round(fsS * 0.92) + 'px', fontStyle: '700', color: boss ? '#ffb3ab' : '#ffd84a', align: 'center', wordWrap: { width: iw - 24 * D } }).setOrigin(0.5, 0).setVisible(!!tags);
    const ih = (tags ? tg.y + tg.height : ky + ks * 0.6) + 10 * D - iy;
    g.fillStyle(0x1a1030, 1).fillRoundedRect(ix, iy, iw, ih, 18 * D);
    k.add([t1, ...kitObjs, tg]);
    y += ih + 12 * D;
    // yıldızlar: üç sütun, ikon ve kısa etiket (★1 hedef, ★2 süre, ★3 görev)
    const bits = starBits(n), again = TEST || n < this.curLevel();
    const cols = [goalText(L), `⏱ %${Math.round(RULES.timeStar * 100)} kala`, taskShort(L.task)];
    const cwc = iw / 3;
    let rowH = 0;
    cols.forEach((r, i) => {
      const x = ix + cwc * i + cwc / 2;
      const st = this.add.text(x, y, '★', { fontFamily: FONT, fontSize: Math.round(fs * 1.6) + 'px', fontStyle: '700', color: bits & (1 << i) ? '#ffd84a' : '#6a5a90' }).setOrigin(0.5, 0);
      const tt = this.add.text(x, y + st.height, r, { fontFamily: FONT, fontSize: Math.round(fsS * 0.95) + 'px', fontStyle: '700', color: i === 2 ? '#ffe3a8' : '#c9bde8', align: 'center', wordWrap: { width: cwc - 6 * D } }).setOrigin(0.5, 0);
      k.add([st, tt]);
      if (i === 2) {   // görev: çizilmiş ikon + kısa yazı
        const ic = taskIcon(this, L.task.type, 0, 0, 20 * D), iw = ic.iw;
        tt.setWordWrapWidth(Math.max(30 * D, cwc - 6 * D - iw - 4 * D)).setX(x + (iw + 4 * D) / 2);
        ic.setPosition(tt.x - tt.width / 2 - 4 * D - iw / 2, tt.y + tt.height / 2);
        k.add(ic);
      }
      rowH = Math.max(rowH, st.height + tt.height);
    });
    y += rowH + 16 * D;
    // güçlendiriciler
    const keys = Object.keys(BOOST), tw = Math.min((cw - 60 * D) / 3, 84 * D), gap = 10 * D;
    const tx0 = cx - (tw * 3 + gap * 2) / 2;
    keys.forEach((key, i) => {
      const b = BOOST[key], x = tx0 + i * (tw + gap), on = !!this.pick[key], cnt = META.boost[key] || 0;
      const tg = this.add.graphics();
      tg.fillStyle(0x9a7424, 1).fillRoundedRect(x, y + 4 * D, tw, tw, 16 * D);
      tg.fillStyle(on ? 0x5fd38a : 0xe0b450, 1).fillRoundedRect(x, y, tw, tw, 16 * D);
      tg.fillStyle(0xffffff, 0.25).fillRoundedRect(x + 6 * D, y + 5 * D, tw - 12 * D, tw * 0.16, 6 * D);
      if (on) tg.lineStyle(4 * D, 0xffffff, 1).strokeRoundedRect(x, y, tw, tw, 16 * D);
      const ic = this.add.text(x + tw / 2, y + tw * 0.42, b.icon, { fontFamily: FONT, fontSize: Math.round(tw * 0.42) + 'px' }).setOrigin(0.5);
      const nm = this.add.text(x + tw / 2, y + tw * 0.82, b.name, { fontFamily: FONT, fontSize: Math.round(tw * 0.15) + 'px', fontStyle: '700', color: '#2a1a05' }).setOrigin(0.5);
      // sayı rozeti ya da satın alma artısı
      const bx = x + tw - 6 * D, by = y + tw - 6 * D;
      if (on) { tg.fillStyle(0xffffff, 1).fillCircle(bx, by, 12 * D); k.add([tg, ic, nm, this.add.text(bx, by, '✓', { fontFamily: FONT, fontSize: Math.round(14 * D) + 'px', fontStyle: '700', color: '#2e8a52' }).setOrigin(0.5)]); }
      else if (cnt > 0) { tg.fillStyle(0xe0564a, 1).fillCircle(bx, by, 12 * D); tg.lineStyle(2 * D, 0xffffff, 1).strokeCircle(bx, by, 12 * D); k.add([tg, ic, nm, this.add.text(bx, by, String(cnt), { fontFamily: FONT, fontSize: Math.round(13 * D) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5)]); }
      else { tg.fillStyle(0x5fd38a, 1).fillCircle(bx, by, 12 * D); tg.lineStyle(2 * D, 0xffffff, 1).strokeCircle(bx, by, 12 * D); k.add([tg, ic, nm, this.add.text(bx, by, '+', { fontFamily: FONT, fontSize: Math.round(18 * D) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5)]); }
      const hit = this.add.rectangle(x + tw / 2, y + tw / 2, tw, tw, 0, 0).setInteractive();
      hit.on('pointerup', () => this.toggleBoost(key));
      k.add(hit);
    });
    y += tw + 14 * D;
    const sel = keys.filter(kk => this.pick[kk]);
    const hint = TEST && !sel.length ? 'Test modu' : sel.length === 1 ? BOOST[sel[0]].desc : '';
    if (hint) { const ht = this.add.text(cx, y, hint, { fontFamily: FONT, fontSize: Math.round(fsS * 0.92) + 'px', fontStyle: '500', color: '#c9bde8', align: 'center', wordWrap: { width: cw - 40 * D } }).setOrigin(0.5, 0); k.add(ht); y += ht.height + 8 * D; }
    const pbh = Math.min(58 * D, H * 0.075);
    this.lifeCd = null;
    if (!canPlay(n)) {
      // canlar bitti: geri sayım ve hurdayla doldurma
      const t0 = this.add.text(cx, y, '💔 Canlar bitti', { fontFamily: FONT, fontSize: Math.round(fs * 1.3) + 'px', fontStyle: '700', color: '#ff8a7c' }).setOrigin(0.5, 0);
      y += t0.height + 4 * D;
      const cd = this.add.text(cx, y, '', { fontFamily: FONT, fontSize: Math.round(fs * 1.05) + 'px', fontStyle: '700', color: '#ffe3a8' }).setOrigin(0.5, 0);
      cd.setText(`Sonraki ❤  ${fmtMs(lifeWait())}`);
      this.lifeCd = cd; this.lifeCdN = n;
      y += cd.height + 8 * D;
      const can = META.scrap >= LIFE.refill;
      const pbY = y + pbh / 2 + 6 * D, chFit = pbY + pbh / 2 + 26 * D - y0;
      drawPanel(chFit);
      const rb = makeButton(this, cx, pbY, cw * 0.72, pbh, `❤ Doldur  ·  🔩 ${LIFE.refill}`, can ? BTN_GO : { base: 0x3a4466, dark: 0x252d47, text: '#8e97b8' }, () => {
        if (!refillLives()) { this.cameras.main.shake(80, 0.004); sfx.bad(); return; }
        [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 0.1, 'triangle', 0.15), i * 80)); buzz([15, 30, 15]);
        this.scene.restart({ tab: this.tab, reopen: n });
      });
      k.add([t0, cd, rb]);
      let yy = pbY + pbh / 2 + 8 * D;
      if (!can) { const st = this.add.text(cx, yy, `🔩 ${META.scrap}/${LIFE.refill}`, { fontFamily: FONT, fontSize: Math.round(fsS) + 'px', fontStyle: '700', color: '#c9bde8' }).setOrigin(0.5, 0); k.add(st); yy += st.height + 6 * D; }
      // beklerken: geçilmiş bir leveli oyna (can gitmez)
      if (META.bits.some(b => b > 0)) {
        const sb = makeButton(this, cx, yy + pbh * 0.4, cw * 0.72, pbh * 0.8, 'Geçilmiş level oyna (❤ gitmez)', BTN_BRASS, () => { sfx.tap(); this.sel = null; this.scene.restart({ tab: 'map' }); });
        sb.label.setFontSize(Math.round(pbh * 0.28));
        k.add(sb); yy += pbh * 0.8 + 6 * D;
      }
      drawPanel(yy + 20 * D - y0);
      var chEnd = yy + 20 * D - y0;
    } else {
      // kaybedersen can gider (ilk 10 level, tekrar oynama ve sınırsız can hariç)
      if (!lifeFree(n)) { const lt = this.add.text(cx, y, `Kaybedersen ❤ −1   (❤ ${META.lives})`, { fontFamily: FONT, fontSize: Math.round(fsS * 0.95) + 'px', fontStyle: '700', color: '#ffb3ab' }).setOrigin(0.5, 0); k.add(lt); y += lt.height + 4 * D; }
      const pbY = y + pbh / 2 + 6 * D, chFit = pbY + pbh / 2 + 26 * D - y0;
      drawPanel(chFit);
      const pb = makeButton(this, cx, pbY, cw * 0.62, pbh, TEST ? 'Test et' : again ? 'Tekrar oyna' : 'Oyna', BTN_GO, () => this.startLevel());
      pb.label.setStroke('#1e5c37', 5 * D);
      k.add(pb);
      var chEnd = chFit;
    }
    const chFit = chEnd;
    // pencereyi dikeyde ortala
    const off = (ch - chFit) / 2;
    k.list.forEach((o: any) => { if (o !== dim && !o.noOff) o.y += off; });
    k.setScale(0.85).setAlpha(0);
    k.x = W * 0.075; k.y = H * 0.075;
    this.tweens.add({ targets: k, scale: 1, x: 0, y: 0, alpha: 1, duration: 220, ease: 'Back.out' });
    this.popup = k;
  }

  toggleBoost(key) {
    const b = BOOST[key];
    if (this.pick[key]) { delete this.pick[key]; sfx.tap(); }
    else if ((META.boost[key] || 0) > 0) { this.pick[key] = true; sfx.pick(); }
    else if (META.scrap >= b.cost) { META.scrap -= b.cost; META.boost[key] = 1; saveMeta(); this.pick[key] = true; [523, 784].forEach((f, i) => setTimeout(() => beep(f, 0.1, 'triangle', 0.15), i * 80)); }
    else { this.cameras.main.shake(80, 0.004); sfx.bad(); return; }
    const p = this.popup; this.openLevel(); if (p && p.scene) p.destroy();
    this.tweens.killTweensOf(this.popup); this.popup.setScale(1).setAlpha(1).setPosition(0, 0);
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
    if (!(state.round === n && state.phase === 'build')) setupLevel(n);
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
    // yerleşim alttan yukarı: alt bar ← 12D ← takvim şeridi ← 8D ← vardiya kartı ← 10D ← LEVEL ← 12D ← sahne (%85, yukarı yaslı)
    const dH = Math.min(64 * D, H * 0.08), lw = Math.min(W * 0.66, 300 * D), lh = Math.min(84 * D, H * 0.1), lx = W / 2;
    const dcw = Math.min(W * 0.8, 340 * D), sbw = Math.min(40 * D, (dcw - 24 * D) / 7.3), sbh = sbw * 1.15;
    const cardTop = H - this.barH - 12 * D - sbh - 8 * D - dH;
    const bh2 = lh + 12 * D, by2 = cardTop - 10 * D - 14 * D - bh2 / 2, levelTop = by2 - bh2 / 2 - 8 * D, ly = by2 + 6 * D;
    const SC = 0.85, oy = levelTop - 12 * D - H * 0.6 * SC, Y = (v) => oy + v * SC;
    const wg = this.add.graphics();   // duvar ve zemin tam genişlikte, ölçeksiz (sahnenin altında)
    const sc = this.add.container(W * (1 - SC) / 2, oy).setScale(SC);
    const g = this.add.graphics(); sc.add(g);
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
    // asılı fenerler (titrek ışık)
    [0.14, 0.5, 0.86].forEach((fx, i) => {
      const x = W * fx, y = wallTop - 4 * D + (i === 1 ? -10 * D : 0);
      g.lineStyle(2 * D, 0x9a7424, 1).lineBetween(x, y - 40 * D, x, y);
      const glow = this.add.circle(x, y + 18 * D, 46 * D, A.glow, 0.18).setBlendMode('ADD'); sc.add(glow);
      this.tweens.add({ targets: glow, alpha: { from: 0.12, to: 0.28 }, scale: { from: 0.92, to: 1.08 }, duration: 700 + i * 230, yoyo: true, repeat: -1 });
      g.fillStyle(0x9a7424, 1).fillRect(x - 9 * D, y, 18 * D, 5 * D);
      g.fillStyle(A.glow, 1).fillRoundedRect(x - 8 * D, y + 5 * D, 16 * D, 24 * D, 5 * D);
      g.fillStyle(0xffffff, 0.5).fillRect(x - 3 * D, y + 9 * D, 3 * D, 14 * D);
      g.fillStyle(0x9a7424, 1).fillRect(x - 9 * D, y + 28 * D, 18 * D, 4 * D);
    });
    // Nuri Usta ve çalışan makineler
    const s = Math.min(W * 0.24, H * 0.115);
    const og = this.add.graphics();
    drawOwner(og, W * 0.5, floorY - s * 1.25, s); sc.add(og);
    this.tweens.add({ targets: og, y: -4 * D, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const ms = Math.min(W * 0.2, 90 * D);
    // kısa ekranda (H < 760D) yandaki makineler gizlenir
    this.homeMachines = H / D < 760 ? [] : [['crank', 0.17], ['press', 0.83]].map(([t, fx]) => { const m = drawMachine(this, t, ms).setPosition(W * (fx as number), floorY - ms * 0.3); sc.add(m); return m; });
    const sparks = this.add.particles(0, 0, this.sparkTex(), { x: { min: 0, max: W }, y: f0, speedY: { min: -60 * D, max: -20 * D }, speedX: { min: -10 * D, max: 10 * D }, lifespan: 4000, scale: { start: 0.35 * D, end: 0 }, tint: [A.glow, 0xffffff], frequency: 280, blendMode: 'ADD' });
    sparks.setDepth(5);

    // üst çubuk: Nuri simgesi, yıldız, hurda, ayarlar
    const tb = Math.min(58 * D, H * 0.075), ty = Math.max(14 * D, H * 0.02);
    const tg = this.add.graphics().setDepth(20);
    tg.fillStyle(0x1a1030, 1).fillRoundedRect(pad, ty + 3 * D, tb, tb, 14 * D);
    tg.fillStyle(0x5b3fa0, 1).fillRoundedRect(pad, ty, tb, tb, 14 * D);
    tg.lineStyle(3 * D, 0xb9a8e0, 1).strokeRoundedRect(pad, ty, tb, tb, 14 * D);
    const av = this.add.graphics().setDepth(21);
    drawOwner(av, pad + tb / 2, ty + tb * 0.5, tb * 0.62);
    const am = this.make.graphics({ add: false } as any); am.fillStyle(0xffffff).fillRoundedRect(pad + 3 * D, ty + 3 * D, tb - 6 * D, tb - 6 * D, 11 * D);
    av.setMask(am.createGeometryMask());
    const pill = (x, w, icon, txt, col) => {
      const ph = tb * 0.62, py = ty + tb / 2;
      tg.fillStyle(0x1a1030, 1).fillRoundedRect(x, py - ph / 2 + 3 * D, w, ph, ph / 2);
      tg.fillStyle(0xf6ecdb, 1).fillRoundedRect(x, py - ph / 2, w, ph, ph / 2);
      tg.fillStyle(col, 1).fillCircle(x + ph / 2, py, ph * 0.56);
      this.add.text(x + ph / 2, py, icon, { fontFamily: FONT, fontSize: Math.round(ph * 0.55) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5).setDepth(21);
      return this.add.text(x + ph + (w - ph) / 2, py, txt, { fontFamily: FONT, fontSize: Math.round(ph * 0.5) + 'px', fontStyle: '700', color: '#3a2760' }).setOrigin(0.5).setDepth(21);
    };
    const gw = tb, gx = W - pad - gw;
    const span = gx - (pad + tb) - 28 * D, wS = span * 0.3, wL = span * 0.42, wB = span * 0.28;
    const x1 = pad + tb + 10 * D, x2 = x1 + wS + 4 * D, x3 = x2 + wL + 4 * D;
    pill(x1, wS - 4 * D, '★', `${this.totalStars()}`, 0xe0a72a);
    // can: kalp içinde sayı, yanında sonraki canın süresi (dolu ise "Dolu")
    this.lifeTxt = pill(x2, wL - 4 * D, '', '', 0xf6ecdb);
    this.lifeNum = this.add.text(x2 + tb * 0.31, ty + tb / 2, '', { fontFamily: FONT, fontSize: Math.round(tb * 0.3) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5).setDepth(22);
    const hg = this.add.graphics().setDepth(21), hx = x2 + tb * 0.31, hy = ty + tb / 2, hr = tb * 0.17;
    const heart = (c, r, dy) => { hg.fillStyle(c, 1).fillCircle(hx - r * 0.5, hy - r * 0.3 + dy, r * 0.56).fillCircle(hx + r * 0.5, hy - r * 0.3 + dy, r * 0.56).fillTriangle(hx - r * 1.03, hy - r * 0.12 + dy, hx + r * 1.03, hy - r * 0.12 + dy, hx, hy + r * 1.0 + dy); };
    heart(0x8a2a22, hr * 1.55, 3 * D); heart(0xe0564a, hr * 1.55, 0);
    hg.fillStyle(0xffffff, 0.35).fillCircle(hx - hr * 0.85, hy - hr * 0.75, hr * 0.28);
    pill(x3, wB - 4 * D, '🔩', `${META.scrap}`, 0x6c7594);
    this.updateLives();
    // can tanıtımı: can harcanan ilk levele gelince el kalp göstergesini gösterir (bir kez)
    if (n === LIFE.freeUntil && !META.lifeSeen && !TEST) {
      const hand = this.add.text(x2 + wL * 0.45, ty + tb + 2 * D, '👆', { fontFamily: FONT, fontSize: Math.round(30 * D) + 'px' }).setOrigin(0.5, 0).setDepth(25);
      this.tweens.add({ targets: hand, y: hand.y + 10 * D, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    tg.fillStyle(0x1a1030, 1).fillRoundedRect(gx, ty + 3 * D, gw, gw, 14 * D);
    tg.fillStyle(0x5b3fa0, 1).fillRoundedRect(gx, ty, gw, gw, 14 * D);
    this.drawGear(tg, gx + gw / 2, ty + gw / 2, gw * 0.3);
    const gh = this.add.rectangle(gx + gw / 2, ty + gw / 2, gw, gw, 0, 0).setDepth(22).setInteractive();
    gh.on('pointerup', () => this.openSettings());

    // bölge çubuğu: bu bölgedeki yıldızlar
    const by = ty + tb + 16 * D, bw = W - pad * 2, bH = Math.min(30 * D, H * 0.04);
    const a0 = L.area * PER_AREA, got = META.stars.slice(a0, a0 + PER_AREA).reduce((x, y) => x + (y || 0), 0), max = PER_AREA * 3;
    tg.fillStyle(0x1a1030, 1).fillRoundedRect(pad, by + 3 * D, bw, bH, bH / 2);
    tg.fillStyle(0x3a2760, 1).fillRoundedRect(pad, by, bw, bH, bH / 2);
    if (got) tg.fillStyle(0xe0a72a, 1).fillRoundedRect(pad, by, Math.max(bH, bw * got / max), bH, bH / 2);
    tg.lineStyle(2.5 * D, 0xe0b450, 1).strokeRoundedRect(pad, by, bw, bH, bH / 2);
    this.add.text(W / 2, by + bH / 2, `${A.name} · ★ ${got}/${max}`, { fontFamily: FONT, fontSize: Math.round(bH * 0.52) + 'px', fontStyle: '700', color: '#ffffff', stroke: '#1a1030', strokeThickness: 3 * D }).setOrigin(0.5).setDepth(21);

    // büyük LEVEL düğmesi
    // altında 📅 Günlük Vardiya kartı ve seri noktaları için yer bırakılır
    this.dailyCard(W / 2, cardTop + dH / 2, dH);
    if (this.allDone()) {
      const b = makeButton(this, lx, ly, lw, lh * 0.8, 'Hepsi bitti! ★', BTN_GO, () => this.play()); b.setDepth(30);
      this.add.text(W / 2, ly - lh * 0.85, 'Festival fenerleri yanıyor! Yeni fabrikayla yıldızlarını artırabilirsin.', { fontFamily: FONT, fontSize: Math.round(lh * 0.2) + 'px', fontStyle: '700', color: '#ffe3a8', align: 'center', wordWrap: { width: W - pad * 2 } }).setOrigin(0.5).setDepth(30);
    } else {
      const boss = !!BOSS[n];
      const bg2 = this.add.graphics().setDepth(30);
      // süre ve hedef düğmenin içinde ikinci satır (Nuri'nin önünde yazı kalmasın)
      bg2.fillStyle(0x1a1030, 0.9).fillRoundedRect(lx - lw / 2 - 8 * D, by2 - bh2 / 2 - 8 * D, lw + 16 * D, bh2 + 22 * D, lh * 0.42);
      const btn = makeButton(this, lx, by2, lw, bh2, `LEVEL ${n + 1}`, { base: 0xe0564a, dark: 0x8a2a22, text: '#fff8ee' }, () => this.play());
      btn.setDepth(31);
      btn.label.setStroke('#5a1a14', 6 * D).setFontSize(Math.round(lh * 0.42)).setY(-bh2 * 0.12);
      btn.add(this.add.text(0, bh2 * 0.27, `⏱ ${L.time} sn  ·  ${goalText(L)}`, { fontFamily: FONT, fontSize: Math.round(14 * D) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5).setAlpha(0.85));
      this.tweens.add({ targets: btn, scale: { from: 1, to: 1.04 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      if (boss) {
        const bb = this.add.graphics().setDepth(32);
        const bx = lx, byy = ly + lh * 0.55, br = lh * 0.3;
        bb.fillStyle(0x5b3fa0, 1).fillCircle(bx, byy, br * 1.15);
        bb.fillStyle(0xe0564a, 1).fillCircle(bx, byy, br);
        this.add.text(bx, byy, '☠', { fontFamily: FONT, fontSize: Math.round(br * 1.2) + 'px', color: '#ffffff' }).setOrigin(0.5).setDepth(33);
      }
    }
  }

  // ===================== 📅 GÜNLÜK VARDİYA =====================
  // Atölye kartı: takvim yaprağı, başlık + gece yarısına kalan süre, durum rozeti; altında 7 seri noktası
  dailyCard(cx, cy, h) {
    const W = this.W, cw = Math.min(W * 0.8, 340 * D), x0 = cx - cw / 2, y0 = cy - h / 2, R = 18 * D;
    const locked = (META.unlocked || 0) < DAILY_UNLOCK && !TEST, info = dailyInfo(META);
    const g = this.add.graphics().setDepth(30);
    g.fillStyle(0x0b0f1c, 0.5).fillRoundedRect(x0, y0 + 4 * D, cw, h, R);
    g.fillStyle(locked ? 0x4a4a58 : CYAN.deep, 1).fillRoundedRect(x0, y0, cw, h, R);
    g.lineStyle(3 * D, locked ? 0x6a6a78 : CYAN.edge, 1).strokeRoundedRect(x0, y0, cw, h, R);
    const cs = Math.min(40 * D, h * 0.66);
    drawCalendar(this, x0 + 12 * D + cs * 0.45, cy, cs, new Date().getDate(), locked).setDepth(31);
    const tx = x0 + 22 * D + cs;
    this.add.text(tx, locked ? cy : cy - 9 * D, 'Günlük Vardiya', { fontFamily: FONT, fontSize: Math.round(16 * D) + 'px', fontStyle: '700', color: locked ? '#b8b8c4' : '#ffffff' }).setOrigin(0, 0.5).setDepth(31);
    this.dailyCd = null;
    if (!locked) { this.dailyCd = this.add.text(tx, cy + 11 * D, '', { fontFamily: FONT, fontSize: Math.round(12 * D) + 'px', fontStyle: '700', color: '#a8eef2' }).setOrigin(0, 0.5).setDepth(31); this.updateDailyCd(); }
    const rx = x0 + cw - 12 * D;
    if (locked) {   // kilitli: 🔒 ve "Lv 10" rozeti
      this.add.text(rx - 44 * D, cy, '🔒', { fontFamily: FONT, fontSize: Math.round(20 * D) + 'px' }).setOrigin(0.5).setDepth(31);
      const bw = 40 * D, bh = 22 * D, bg = this.add.graphics().setDepth(31);
      bg.fillStyle(0x2a2a34, 1).fillRoundedRect(rx - bw, cy - bh / 2, bw, bh, bh / 2);
      this.add.text(rx - bw / 2, cy, `Lv ${DAILY_UNLOCK}`, { fontFamily: FONT, fontSize: Math.round(12 * D) + 'px', fontStyle: '700', color: '#d0d0dc' }).setOrigin(0.5).setDepth(32);
    } else if (info.played) {   // oynandı: bugünkü en iyi yıldızlar
      for (let i = 0; i < 3; i++) this.add.text(rx - 12 * D - (2 - i) * 22 * D, cy, '★', { fontFamily: FONT, fontSize: Math.round(22 * D) + 'px', fontStyle: '700', color: i < info.best ? '#ffd84a' : '#3d6e72' }).setOrigin(0.5).setDepth(31);
    } else {   // oynanmadı: kırmızı nokta + yeşil "Oyna ▶" hapı
      const pw = 66 * D, ph = 28 * D, pg = this.add.graphics().setDepth(31);
      pg.fillStyle(0x2e8a52, 1).fillRoundedRect(rx - pw, cy - ph / 2 + 3 * D, pw, ph, ph / 2);
      pg.fillStyle(0x5fd38a, 1).fillRoundedRect(rx - pw, cy - ph / 2, pw, ph, ph / 2);
      this.add.text(rx - pw / 2, cy, 'Oyna ▶', { fontFamily: FONT, fontSize: Math.round(13 * D) + 'px', fontStyle: '700', color: '#0d2a18' }).setOrigin(0.5).setDepth(32);
      pg.fillStyle(0x8a1a14, 1).fillCircle(x0 + cw - 4 * D, y0 + 4 * D, 6 * D).fillStyle(0xe0564a, 1).fillCircle(x0 + cw - 4 * D, y0 + 4 * D, 5 * D);
    }
    if (!locked) {   // 📅 7 günlük takvim şeridi; dokununca büyük hali
      const gap = 4 * D, bw = Math.min(40 * D, (cw - gap * 6) / 7.3), bh = bw * 1.15;
      const strip = drawCalStrip(this, cx, y0 + h + 8 * D + bh / 2, info, bw, bh, gap).setDepth(31);
      const sz = this.add.zone(cx, strip.y, strip.w, bh).setInteractive().setDepth(33);
      sz.on('pointerup', () => { sfx.tap(); this.openCalendar(); });
    }
    const hit = this.add.zone(cx, cy, cw, h).setInteractive().setDepth(33);
    hit.on('pointerup', () => {
      if (locked) { sfx.bad(); this.tweens.add({ targets: g, x: 4 * D, duration: 50, yoyo: true, repeat: 2 }); return; }
      sfx.tap(); this.openDaily();
    });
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
    this.dailyCd.setText(`⏱ ${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`);
  }
  // vardiya penceresi: mini harita + olay rozeti, kit, ödül basamakları, can gitmez, Oyna
  openDaily() {
    if (this.popup) this.popup.destroy();
    const W = this.W, H = this.H, L = makeDaily(), info = dailyInfo(META);
    const k = this.add.container(0, 0).setDepth(300); this.popup = k;
    const dim = this.add.rectangle(0, 0, W, H, 0x05070d, 0.72).setOrigin(0).setInteractive();
    const cw = Math.min(W - this.pad * 2.5, 340 * D), cx = W / 2, x0 = cx - cw / 2, R = 26 * D;
    const bgG = this.add.graphics(), g = this.add.graphics();
    k.add([dim, bgG, g]);
    let y = 0;   // içerik y0'a göre; sonda dikeyde ortalanır
    const rh = 56 * D, rw = cw * 0.84;
    const fs = Math.round(Math.min(cw * 0.05, 17 * D));
    y = rh * 0.65 + 20 * D;   // başlık tabelasının altından 20D boşluk
    // mini harita (20D kareler): kapalı kareler koyu, sabit kareler kendi renginde
    const q = 20 * D, gw = L.cols * q, gh = L.rows * q, mx = cx - gw / 2, my = y + 6 * D;
    g.fillStyle(0x0b0f1c, 0.7).fillRoundedRect(mx - 6 * D, my - 6 * D, gw + 12 * D, gh + 12 * D, 8 * D);
    for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) {
      const i = r * 6 + c, x = mx + c * q, yy = my + r * q;
      if (!L.mask[i]) { g.fillStyle(0x161024, 1).fillRoundedRect(x + 1 * D, yy + 1 * D, q - 2 * D, q - 2 * D, 3 * D); continue; }
      const t = L.tiles && L.tiles[i];
      g.fillStyle(t ? TILES[t].color : 0x3a4670, 1).fillRoundedRect(x + 1 * D, yy + 1 * D, q - 2 * D, q - 2 * D, 3 * D);
    }
    y = my + gh + 18 * D;
    // olaylar şeridi: solda günün bükülmesi (40D altın çerçeveli yuvarlak + tek kelime), sağında levelin olay ikonları
    const twi = twistIcon(L), evs = [L.order && '📋', L.race && '🏁', L.steam && L.twist !== 'steam' && '💨', L.gold && L.twist !== 'gold' && '✨'].filter(Boolean);
    const er = 20 * D, ew = 24 * D, gap2 = 10 * D, rowW = (twi ? er * 2 : 0) + (evs.length ? gap2 + evs.length * (ew + 6 * D) : 0);
    let ex = cx - rowW / 2;
    if (twi) {
      const tx = ex + er, ty = y + er, tgc = this.add.graphics();
      tgc.fillStyle(0x9a7424, 1).fillCircle(tx, ty + 3 * D, er).fillStyle(0xffe9a0, 1).fillCircle(tx, ty, er).lineStyle(3 * D, 0xe0b450, 1).strokeCircle(tx, ty, er);
      const tt = this.add.text(tx, ty, twi, { fontFamily: FONT, fontSize: Math.round(18 * D) + 'px', fontStyle: '700', color: '#3a2205' }).setOrigin(0.5);
      const tn = this.add.text(tx, ty + er + 4 * D, twistWord(L), { fontFamily: FONT, fontSize: Math.round(11 * D) + 'px', fontStyle: '700', color: '#ffe3a8' }).setOrigin(0.5, 0);
      k.add([tgc, tt, tn]); ex += er * 2 + gap2;
    }
    evs.forEach(e => { k.add(this.add.text(ex + ew / 2, y + er, e as string, { fontFamily: FONT, fontSize: Math.round(ew * 0.85) + 'px' }).setOrigin(0.5)); ex += ew + 6 * D; });
    y += er * 2 + (twi ? 30 * D : 8 * D);
    // kit: makine resimleri ve xN
    const kitKeys = ['crank', 'press', 'mint', 'fan', 'auto', 'fuse'].filter(t => L.kit[t]);
    const ks = Math.min((cw - 60 * D) / Math.max(4, kitKeys.length) * 0.8, 46 * D), ky = y + ks / 2;
    kitKeys.forEach((t, i) => {
      const x = cx + (i - (kitKeys.length - 1) / 2) * ks * 1.3;
      k.add([drawMachine(this, t, ks * 0.85).setPosition(x, ky), badge(this, x + ks * 0.42, ky - ks * 0.38, 'x' + L.kit[t], ks * 0.28)]);
    });
    y = ky + ks * 0.6 + 14 * D;
    // ödül basamakları: ★1 🔩3 · ★2 🔩5 · ★3 🔩8 (alınanlar soluk)
    const sw = (cw - 40 * D) / 3;
    [1, 2, 3].forEach((n, i) => {
      const x = cx + (i - 1) * sw, got = info.best >= n, a = got ? 0.35 : 1;
      const bg = this.add.graphics().setAlpha(a);
      bg.fillStyle(0x1a1030, 1).fillRoundedRect(x - sw / 2 + 4 * D, y, sw - 8 * D, 30 * D, 15 * D);
      const t = this.add.text(x, y + 15 * D, `${'★'.repeat(n)}  🔩${DAILY_SCRAP[n]}`, { fontFamily: FONT, fontSize: Math.round(13 * D) + 'px', fontStyle: '700', color: '#ffd84a' }).setOrigin(0.5).setAlpha(a);
      k.add([bg, t]);
    });
    y += 30 * D + 14 * D;
    // can gitmez: kalp + yeşil ✓
    const hx = cx, hy = y + 12 * D, hr = 11 * D, hg = this.add.graphics();
    hg.fillStyle(0xe0564a, 1).fillCircle(hx - hr * 0.5, hy - hr * 0.3, hr * 0.56).fillCircle(hx + hr * 0.5, hy - hr * 0.3, hr * 0.56).fillTriangle(hx - hr * 1.03, hy - hr * 0.12, hx + hr * 1.03, hy - hr * 0.12, hx, hy + hr);
    hg.fillStyle(0x2e8a52, 1).fillCircle(hx + hr, hy + hr * 0.6, 8 * D).lineStyle(2 * D, 0xffffff, 1).strokeCircle(hx + hr, hy + hr * 0.6, 8 * D);
    k.add([hg, this.add.text(hx + hr, hy + hr * 0.6, '✓', { fontFamily: FONT, fontSize: Math.round(11 * D) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5)]);
    y = hy + hr + 18 * D;
    const pbh = Math.min(58 * D, H * 0.075);
    const pb = makeButton(this, cx, y + pbh / 2, cw * 0.72, pbh, 'Oyna', BTN_GO, () => this.startDaily());
    pb.label.setFontSize(Math.round(pbh * 0.42));
    k.add(pb);
    y += pbh + 24 * D;
    // pencere zemini ve dikey ortalama
    const ch = y, y0 = Math.max(rh * 0.5 + 10 * D, H * 0.46 - ch / 2);
    bgG.fillStyle(0x1a1030, 1).fillRoundedRect(x0, 8 * D, cw, ch, R);
    bgG.fillStyle(0x5b3fa0, 1).fillRoundedRect(x0, 0, cw, ch, R);
    bgG.fillStyle(0x4a3385, 1).fillRoundedRect(x0 + 8 * D, 8 * D, cw - 16 * D, ch - 16 * D, R * 0.8);
    // başlık tabelası (camgöbeği) + tarih çipi
    const tg = this.add.graphics();
    tg.fillStyle(0x0f3434, 1).fillRoundedRect(cx - rw / 2, -rh * 0.35 + 5 * D, rw, rh, rh * 0.4);
    tg.fillStyle(0x2aa8b4, 1).fillRoundedRect(cx - rw / 2, -rh * 0.35, rw, rh, rh * 0.4);
    tg.fillStyle(0xffffff, 0.18).fillRoundedRect(cx - rw / 2 + 10 * D, -rh * 0.35 + 5 * D, rw - 20 * D, rh * 0.25, rh * 0.12);
    const title = this.add.text(cx - rw * 0.12, rh * 0.15, 'Günlük Vardiya', { fontFamily: FONT, fontSize: Math.round(rh * 0.4) + 'px', fontStyle: '700', color: '#ffffff', stroke: '#0f3434', strokeThickness: 5 * D }).setOrigin(0.5);
    const chip = this.add.text(cx + rw / 2 - 12 * D, rh * 0.15, dayLabel(), { fontFamily: FONT, fontSize: Math.round(13 * D) + 'px', fontStyle: '700', color: '#0f3434', backgroundColor: '#fff4e0', padding: { x: 7 * D, y: 3 * D } }).setOrigin(1, 0.5);
    // kapat
    const xb = this.add.container(x0 + cw - 10 * D, -4 * D).setSize(40 * D, 40 * D).setInteractive();
    const xg = this.add.graphics();
    xg.fillStyle(0x8a2a22, 1).fillCircle(0, 2 * D, 16 * D); xg.fillStyle(0xe0564a, 1).fillCircle(0, 0, 16 * D);
    xg.lineStyle(2.5 * D, 0xffffff, 1).strokeCircle(0, 0, 16 * D);
    xg.lineStyle(4 * D, 0xffffff, 1).lineBetween(-6 * D, -6 * D, 6 * D, 6 * D).lineBetween(6 * D, -6 * D, -6 * D, 6 * D);
    xb.add(xg); xb.on('pointerup', () => { sfx.tap(); k.destroy(); this.popup = null; });
    k.add([tg, title, chip, xb]);
    k.list.forEach((o: any) => { if (o !== dim) o.y += y0; });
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
    this.lifeTxt.setText(TEST ? 'Test' : inf > 0 ? fmtMs(inf) : w > 0 ? fmtMs(w) : 'Dolu');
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
      const tg = this.add.graphics(); drawTurtle(tg, -w / 2 + 24 * D, 0, 32 * D); k.add(tg);
    } else if (key === 'cb') {
      const a = on ? [0x56b4e9, 0xe69f00] : [0x5fd38a, 0xe0564a];
      g.fillStyle(a[0], 1).fillRoundedRect(-w * 0.3, -7 * D, w * 0.22, 14 * D, 7 * D).fillStyle(a[1], 1).fillRoundedRect(w * 0.08, -7 * D, w * 0.22, 14 * D, 7 * D);
      k.add([this.add.text(-w * 0.19, 0, 'İyi', { fontFamily: FONT, fontSize: Math.round(11 * D) + 'px', fontStyle: '700', color: '#0b0f1c' }).setOrigin(0.5), this.add.text(w * 0.19, 0, 'Kötü', { fontFamily: FONT, fontSize: Math.round(11 * D) + 'px', fontStyle: '700', color: '#0b0f1c' }).setOrigin(0.5)]);
    } else {
      const pw = 46 * D, ph = h - 6 * D;
      g.lineStyle(2 * D, 0xc9bde8, 1).strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 5 * D);
      const dot = this.add.text(on ? pw / 2 - 8 * D : -pw / 2 + 8 * D, 0, '❄', { fontFamily: FONT, fontSize: Math.round(11 * D) + 'px', color: '#8fb4ff' }).setOrigin(0.5);
      k.add(dot);
      this.tweens.add({ targets: dot, x: on ? -pw / 2 + 8 * D : pw / 2 - 8 * D, duration: 500, delay: 300, ease: 'Sine.inOut' });
    }
    if (this.popup) this.popup.add(k);
    this.time.delayedCall(2000, () => { if (k.scene) this.tweens.add({ targets: k, alpha: 0, duration: 150, onComplete: () => k.destroy() }); });
  }
  openSettings() {
    sfx.tap();
    if (this.popup) this.popup.destroy();
    const W = this.W, H = this.H;
    const k = this.add.container(0, 0).setDepth(300);
    const dim = this.add.rectangle(0, 0, W, H, 0x05070d, 0.7).setOrigin(0).setInteractive();
    const cw = Math.min(W - this.pad * 2, 340 * D), U = Math.min(cw * 1.45, H * 0.6), AH = 162 * D, ch = (this.devOpen ? U : U * 0.8) + AH, cx = W / 2, y0 = Math.max(8 * D, H * 0.45 - ch / 2), cy = y0 + ch / 2;   // AH: Erişilebilirlik satırı
    const g = this.add.graphics();
    g.fillStyle(0x1a1030, 1).fillRoundedRect(cx - cw / 2, cy - ch / 2 + 6 * D, cw, ch, 22 * D);
    g.fillStyle(0x5a3fb0, 1).fillRoundedRect(cx - cw / 2, cy - ch / 2, cw, ch, 22 * D);
    g.lineStyle(3 * D, 0xb9a8e0, 1).strokeRoundedRect(cx - cw / 2, cy - ch / 2, cw, ch, 22 * D);
    const t = this.add.text(cx, y0 + U * 0.08, 'Ayarlar', { fontFamily: FONT, fontSize: Math.round(cw * 0.09) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5);
    const re = () => { saveSet(); this.openSettings(); };
    // ses, titreşim, müzik: büyük ikon düğmeleri (yeşil açık, gri üstü çizili kapalı)
    const ib = Math.min(cw * 0.2, 70 * D), iy = y0 + U * 0.245, icons = [];
    icons.push(...setToggles(this, cx, iy, ib, SET, (key) => { if (key === 'vib' && SET.vib) buzz(30); re(); sfx.tap(); }));
    // ♿ Erişilebilirlik: Kolay, Renk körü, Solak (açık yeşil + ✓, kapalı gri) + son değişenin 2 sn önizlemesi
    const sepY = iy + ib / 2 + 14 * D, ay = sepY + 14 * D + 7 * D;
    const sep = this.add.graphics(); sep.fillStyle(0xffffff, 0.2).fillRect(cx - cw * 0.38, sepY, cw * 0.76, 1 * D);
    icons.push(sep, this.add.text(cx, ay, 'Erişilebilirlik', { fontFamily: FONT, fontSize: Math.round(13 * D) + 'px', fontStyle: '700', color: '#e8dcc8' }).setOrigin(0.5));
    const ab = 64 * D, aby = ay + 14 * D + ab / 2;
    [['easy', 'Kolay'], ['cb', 'Renk körü'], ['left', 'Solak']].forEach(([key, lab], i) => {
      const x = cx + (i - 1) * ab * 1.45, on = !!SET[key];
      const c = this.add.container(x, aby).setSize(ab, ab).setInteractive();
      const bg = this.add.graphics();
      bg.fillStyle(0x1a1030, 1).fillRoundedRect(-ab / 2, -ab / 2 + 4 * D, ab, ab, ab * 0.26);
      bg.fillStyle(on ? 0x5fd38a : 0x6e6890, 1).fillRoundedRect(-ab / 2, -ab / 2, ab, ab, ab * 0.26);
      bg.fillStyle(0xffffff, 0.22).fillRoundedRect(-ab / 2 + 7 * D, -ab / 2 + 4 * D, ab - 14 * D, ab * 0.13, 5 * D);
      let ig;
      if (key === 'left') ig = leftHandIcon(this, 0, 2 * D, ab * 0.5);
      else { ig = this.add.graphics(); if (key === 'easy') drawTurtle(ig, 0, 0, ab * 0.78); else drawCbEye(ig, 0, 0, ab * 0.78); }
      ig.setAlpha(on ? 1 : 0.6);
      c.add([bg, ig]);
      if (on) { const ck = this.add.graphics(); ck.fillStyle(0x2e8a52, 1).fillCircle(ab / 2 - 4 * D, -ab / 2 + 4 * D, 10 * D).lineStyle(2 * D, 0xffffff, 1).strokeCircle(ab / 2 - 4 * D, -ab / 2 + 4 * D, 10 * D); ck.lineStyle(2.5 * D, 0xffffff, 1).beginPath().moveTo(ab / 2 - 9 * D, -ab / 2 + 4 * D).lineTo(ab / 2 - 5 * D, -ab / 2 + 8 * D).lineTo(ab / 2 + 1 * D, -ab / 2).strokePath(); c.add(ck); }
      const lt = this.add.text(x, aby + ab / 2 + 10 * D, lab, { fontFamily: FONT, fontSize: Math.round(12 * D) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5);
      c.on('pointerdown', () => c.setScale(0.92));
      c.on('pointerout', () => c.setScale(1));
      c.on('pointerup', () => { c.setScale(1); SET[key] = !SET[key]; if (key === 'cb') applyPal(SET.cb); this.a11yLast = key; sfx.tap(); re(); });
      icons.push(c, lt);
    });
    // canlı önizleme şeridi (2 sn, sonra 150 ms'de kaybolur)
    if (this.a11yLast) { const key = this.a11yLast; this.a11yLast = null; this.time.delayedCall(0, () => this.a11yPreview(key, cx, aby + ab / 2 + 38 * D, cw * 0.8)); }
    // bildirim: Kapalı | Açık anahtarı
    const ny = y0 + U * 0.4 + AH, sw = cw * 0.36, sh = Math.min(38 * D, U * 0.08);
    const nt = this.add.text(cx - cw * 0.38, ny, '🔔 Bildirim', { fontFamily: FONT, fontSize: Math.round(cw * 0.06) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0, 0.5);
    const sx = cx + cw * 0.4 - sw;
    const swg = this.add.graphics();
    swg.fillStyle(0x1a1030, 1).fillRoundedRect(sx, ny - sh / 2, sw, sh, sh / 2);
    const half = sw / 2, onN = !!SET.notif;
    swg.fillStyle(onN ? 0x5fd38a : 0xe0b450, 1).fillRoundedRect(sx + (onN ? half : 0) + 2 * D, ny - sh / 2 + 2 * D, half - 4 * D, sh - 4 * D, sh / 2 - 2 * D);
    const l1 = this.add.text(sx + half / 2, ny, 'Kapalı', { fontFamily: FONT, fontSize: Math.round(sh * 0.4) + 'px', fontStyle: '700', color: onN ? '#8e86b0' : '#2a1a05' }).setOrigin(0.5);
    const l2 = this.add.text(sx + half * 1.5, ny, 'Açık', { fontFamily: FONT, fontSize: Math.round(sh * 0.4) + 'px', fontStyle: '700', color: onN ? '#0d2a18' : '#8e86b0' }).setOrigin(0.5);
    const sz = this.add.zone(sx + sw / 2, ny, sw, sh).setInteractive();
    sz.on('pointerup', () => {
      SET.notif = !SET.notif; sfx.tap();
      re();
    });
    const bw = cw * 0.8, bh = Math.min(46 * D, U * 0.1);
    const theme = makeButton(this, cx, y0 + U * 0.54 + AH, bw, bh, state.theme === 'dark' ? 'Tema: Koyu ☾' : 'Tema: Açık ☀', BTN_BRASS, () => {
      const nt = state.theme === 'dark' ? 'light' : 'dark';
      state.theme = nt; Object.assign(T, THEMES[nt]);
      try { localStorage.setItem('tiktik-theme', nt); } catch (e) {}
      const c = nt === 'light' ? [255, 244, 224] : [14, 19, 34];
      this.cameras.main.flash(280, c[0], c[1], c[2]);
      this.themeFlash = true;
      this.openSettings();
    });
    // geliştirici menüsü: sürüm yazısına 5 kez dokununca kurulumu temizle ve test modu görünür
    const dev = [];
    if (this.devOpen) {
      const reset = makeButton(this, cx, y0 + U * 0.67 + AH, bw, bh, '↺ Kurulumu temizle', BTN_OFF, () => {
        alertCard(this, { title: 'Temizlensin mi?', art: (sc, sz) => artClear(sc, sz), line: 'Düzen silinir', primary: 'Temizle', depth: 500,
          onPrimary: (close) => { close(true); setupLevel(state.round); saveRun(); sfx.pick(); this.scene.restart({ tab: 'home' }); } });
      });
      const test = makeButton(this, cx, y0 + U * 0.79 + AH, bw, bh, TEST ? 'Test modu: Açık' : 'Test modu: Kapalı', TEST ? BTN_RED : BTN_OFF, () => {
        setTestMode(!TEST); location.reload();
      });
      dev.push(reset, test);
    }
    const ver = this.add.text(cx, y0 + ch - 12 * D, 'v0.82', { fontFamily: FONT, fontSize: Math.round(cw * 0.035) + 'px', fontStyle: '500', color: '#9a8ac8' }).setOrigin(0.5, 1).setInteractive();
    ver.on('pointerup', () => { this.verTaps = (this.verTaps || 0) + 1; if (this.verTaps >= 5) { this.verTaps = 0; this.devOpen = !this.devOpen; sfx.pick(); this.openSettings(); } });
    const close = makeButton(this, cx, y0 + AH + U * (this.devOpen ? 0.89 : 0.67), bw * 0.6, bh, 'Kapat', BTN_GO, () => { this.resetAsk = false; k.destroy(); this.popup = null; });
    k.add([dim, g, t, ...icons, nt, swg, l1, l2, sz, theme, ...dev, ver, close]);
    // tema önizlemesi: seçilen tema oyunda nasıl görünecek, hemen göster
    const pw = cw, ph = Math.min(120 * D, (H - (cy + ch / 2)) - 24 * D), px = cx - pw / 2, py = cy + ch / 2 + 14 * D;
    if (ph > 60 * D) {
      const pg = this.add.graphics();
      pg.fillGradientStyle(T.bgTop, T.bgTop, T.bgBot, T.bgBot, 1).fillRoundedRect(px, py, pw, ph, 18 * D);
      pg.lineStyle(3 * D, T.frame, 1).strokeRoundedRect(px, py, pw, ph, 18 * D);
      const cs = ph * 0.62, n = 3, gx = px + pw - 14 * D - cs * n, gy = py + (ph - cs) / 2;
      for (let i = 0; i < n; i++) {
        pg.fillStyle(T.cell, 1).fillRoundedRect(gx + i * cs + 2 * D, gy + 2 * D, cs - 4 * D, cs - 4 * D, cs * 0.14);
        if (T.cellLine) pg.lineStyle(1.5 * D, T.cellLine, 0.5).strokeRoundedRect(gx + i * cs + 2 * D, gy + 2 * D, cs - 4 * D, cs - 4 * D, cs * 0.14);
      }
      const m1 = drawMachine(this, 'crank', cs * 0.62).setPosition(gx + cs / 2, gy + cs / 2);
      const m2 = drawMachine(this, 'press', cs * 0.62).setPosition(gx + cs * 1.5, gy + cs / 2);
      const pt = this.add.text(px + 16 * D, py + ph / 2, state.theme === 'dark' ? 'Koyu tema\nOyun böyle\ngörünecek' : 'Açık tema\nOyun böyle\ngörünecek', { fontFamily: FONT, fontSize: Math.round(cw * 0.045) + 'px', fontStyle: '700', color: T.hud, lineSpacing: 2 * D }).setOrigin(0, 0.5);
      k.add([pg, m1, m2, pt]);
      if (this.themeFlash) { this.themeFlash = false; [pg, m1, m2, pt].forEach(o => { o.setAlpha(0); this.tweens.add({ targets: o, alpha: 1, duration: 260 }); }); }
    }
    this.popup = k;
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
    const txt = (x, yy, str, size, color, extra: any = {}) => { const t = this.add.text(x, yy, str, Object.assign({ fontFamily: FONT, fontSize: Math.round(size) + 'px', fontStyle: '700', color }, extra)).setOrigin(0.5); tmp.add(t); return t; };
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
      txt(cx, y0 + cardH + 13 * D, `Level ${it.a * PER_AREA + 1}-${(it.a + 1) * PER_AREA}`, 12 * D, '#ffe3a8');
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
        const pw = Math.min(W * 0.32, 132 * D), ph = 58 * D, px = clampX(nx + sd * (r + 16 * D + pw / 2), pw) - pw / 2;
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
        const t = txt(0, 0, '☠ ' + BOSS[n].name, 11 * D, '#ffd0c8', { align: 'center', wordWrap: { width: room - 16 * D } });
        const bw = t.width + 16 * D, bh = t.height + 8 * D, bx = clampX(nx + sd * (r + 12 * D + bw / 2), bw);
        ov.fillStyle(0x1a1010, 0.9).fillRoundedRect(bx - bw / 2, it.y - bh / 2, bw, bh, 11 * D); ov.lineStyle(2 * D, 0xc0392b, 1).strokeRoundedRect(bx - bw / 2, it.y - bh / 2, bw, bh, 11 * D);
        t.setPosition(bx, it.y);
      } else if (!done) {
        const ic = [L.order && '📋', L.race && '🏁', L.steam && '💨', L.gold && '✨'].filter(Boolean).join(' ');
        if (ic) {
          const t = txt(0, 0, ic, 12 * D, '#ffffff');
          const bw = t.width + 14 * D, bx = clampX(nx + sd * (r + 12 * D + bw / 2), bw);
          ov.fillStyle(0x15121e, 0.9).fillRoundedRect(bx - bw / 2, it.y - 10 * D, bw, 20 * D, 10 * D);
          t.setPosition(bx, it.y);
        }
      }
      // her 5 levelde harita sandığı (karşı tarafta, %70 boy): yanında içerik ikonu, alındıysa yeşil ✓
      if ((n + 1) % 5 === 0) {
        const got = (META.stars[n] || 0) > 0, cs = 36 * D, busy = isCur || !!BOSS[n] || (!done && [L.order, L.race, L.steam, L.gold].some(Boolean));
        const rx = clampX(nx + (busy ? -sd : sd) * (r + 18 * D + cs / 2), cs + 26 * D);
        const ch = drawBigChest(this, rx, it.y + 2 * D, cs); ch.setAlpha(got ? 0.55 : 1); tmp.add(ch);
        const rw = mapChest(n);
        const ico = got ? '✓' : rw.piece ? '🧩' : rw.scrap ? `🔩${rw.scrap}` : '❄⏱';
        txt(rx, it.y + cs * 0.5 + 8 * D, ico, 11 * D, got ? '#7fe3a5' : '#ffe3a8', { stroke: '#1a1010', strokeThickness: 3 * D });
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
        node.add(this.add.text(0, -r - 8 * D, '☠', { fontFamily: FONT, fontSize: Math.round(14 * D) + 'px', color: '#ffffff' }).setOrigin(0.5));
      } else if (!done && !isCur && !TEST) node.add(this.add.text(r * 0.72, -r * 0.72, '🔒', { fontFamily: FONT, fontSize: Math.round(14 * D) + 'px' }).setOrigin(0.5));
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
    this.hdrT.forEach(t => t.setFontSize(Math.round(Math.min(hh * 0.3, W * 0.055))));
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
  pageShop() {
    const W = this.W, H = this.H, pad = this.pad;
    this.pageBg(0x5a3fb0, 0x2e2270);
    const top = this.header('Dükkan'), bot = H - this.barH;
    const sc = this.add.container(0, 0), A = (o) => { sc.add(o); return o; };
    // kaydırırken ya da görünüm dışında dokunma sayılmaz
    const tap = (fn) => () => { const p = this.input.activePointer; if ((this.drag && this.drag.moved) || p.y < top || p.y > bot) return; fn(); };
    const btn = (x, y, w, h, label, style, fn) => A(makeButton(this, x, y, w, h, label, style, tap(fn)));
    const txt = (x, y, s, size, color = '#ffffff', o: any = {}) => A(this.add.text(x, y, s, Object.assign({ fontFamily: FONT, fontSize: Math.round(size) + 'px', fontStyle: '700', color }, o)));
    const g = A(this.add.graphics());
    const card = (x, y, w, h, edge = 0xe0b450) => {
      g.fillStyle(0x000000, 0.35).fillRoundedRect(x, y + 5 * D, w, h, 16 * D);
      g.fillStyle(0x3a2760, 1).fillRoundedRect(x, y, w, h, 16 * D);
      g.lineStyle(2.5 * D, edge, 1).strokeRoundedRect(x, y, w, h, 16 * D);
    };
    // raf başlığı: pirinç tabela (28D)
    const shelf = (y, title) => {
      y += 12 * D;
      const tw = Math.min(W * 0.62, 240 * D), th = 28 * D;
      g.fillStyle(0x9a7424, 1).fillRoundedRect(W / 2 - tw / 2, y + 3 * D, tw, th, 9 * D);
      g.fillStyle(0xd9a441, 1).fillRoundedRect(W / 2 - tw / 2, y, tw, th, 9 * D);
      g.fillStyle(0xffffff, 0.25).fillRoundedRect(W / 2 - tw / 2 + 6 * D, y + 3 * D, tw - 12 * D, 5 * D, 3 * D);
      [-1, 1].forEach(s2 => g.fillStyle(0x7a4a1a, 1).fillCircle(W / 2 + s2 * (tw / 2 - 10 * D), y + th / 2, 3 * D));
      txt(W / 2, y + th / 2, title, 15 * D, '#ffffff', { stroke: '#5a3a08', strokeThickness: 4 * D }).setOrigin(0.5);
      return y + th + 10 * D;
    };
    let y = top + 14 * D;
    // hurda hapı
    const ch = Math.min(46 * D, H * 0.06), cw = Math.min(W * 0.5, 200 * D);
    g.fillStyle(0x1a1030, 1).fillRoundedRect(W / 2 - cw / 2, y + 3 * D, cw, ch, ch / 2);
    g.fillStyle(0xf6ecdb, 1).fillRoundedRect(W / 2 - cw / 2, y, cw, ch, ch / 2);
    txt(W / 2, y + ch / 2, `🔩 ${META.scrap} hurda`, ch * 0.45, '#3a2760').setOrigin(0.5);
    y += ch + 4 * D;
    const c = cosState(META), fw = W - pad * 2;

    // 1) günün teklifi: tek geniş kart, "Bugün" şeridi, eski fiyat çizili + yeni fiyat (geri sayım yok)
    const off = dailyOffer(META, dayKey());
    if (off) {
      y = shelf(y, 'Günün teklifi');
      const h = 104 * D, cs = COSMETICS[off.id];
      card(pad, y, fw, h);
      g.fillStyle(0xffd84a, 1).fillRoundedRect(pad, y, 64 * D, 22 * D, { tl: 16 * D, tr: 0, bl: 0, br: 10 * D });
      txt(pad + 32 * D, y + 11 * D, 'Bugün', 12 * D, '#3a2205').setOrigin(0.5);
      A(drawCosArt(this, off.id, 78 * D).setPosition(pad + 60 * D, y + h / 2 + 8 * D));
      const tx = pad + 112 * D;
      txt(tx, y + h * 0.34, cs.name, 17 * D).setOrigin(0, 0.5);
      // fiyat: yeşil düğme (hurda yetmezse gri), eski fiyat düğmenin solunda küçük ve üstü çizili
      const ob = btn(W - pad - 52 * D, y + h / 2, 88 * D, 44 * D, `${off.price} 🔩`, META.scrap >= off.price ? BTN_GO : BTN_OFF, () => this.buyCosAsk(off.id, off.price));
      const old = txt(ob.x - 50 * D, y + h / 2, `${cs.cost} 🔩`, 12 * D, '#a898c8').setOrigin(1, 0.5);
      g.lineStyle(2 * D, 0xe0564a, 1).lineBetween(old.x - old.width - 2 * D, y + h / 2, old.x + 2 * D, y + h / 2);
      y += h + 6 * D;
    }

    // 2) güçlendiriciler: ❄ / ⏱ / 🔧 + geniş Paket kartı
    y = shelf(y, 'Güçlendiriciler');
    const items = [
      { k: 'cool', icon: BOOST.cool.icon, n: META.boost.cool || 0, cost: BOOST.cool.cost },
      { k: 'time', icon: BOOST.time.icon, n: META.boost.time || 0, cost: BOOST.time.cost },
      { k: 'wrench', icon: '', n: META.wrench || 0, cost: WRENCH_COST },
    ];
    const bw3 = (fw - 16 * D) / 3, bh3 = 116 * D;
    items.forEach((it, i) => {
      const x = pad + i * (bw3 + 8 * D);
      card(x, y, bw3, bh3, 0x5b3fa0);
      if (it.k === 'wrench') A(drawWrench(this, 34 * D, true).setPosition(x + bw3 / 2, y + 36 * D));
      else { g.fillStyle(0x1a1030, 1).fillCircle(x + bw3 / 2, y + 36 * D, 22 * D); txt(x + bw3 / 2, y + 36 * D, it.icon, 24 * D).setOrigin(0.5); }
      A(badge(this, x + bw3 / 2 + 22 * D, y + 18 * D, `x${it.n}`, 12 * D, 0x2e8a52).setText(`x${it.n}`));
      btn(x + bw3 / 2, y + bh3 - 28 * D, bw3 - 16 * D, 36 * D, `${it.cost} 🔩`, META.scrap >= it.cost ? BTN_GO : BTN_OFF, () => this.buyItem(it.k, it.cost));
    });
    y += bh3 + 10 * D;
    // paket: üç ikon iç içe, "8 🔩", küçük "−1" rozeti
    const ph = 76 * D;
    card(pad, y, fw, ph);
    // paket = her güçlendiriciden 1 (3 x 3 🔩 yerine 8 🔩)
    [BOOST.cool.icon, BOOST.time.icon, BOOST.cash.icon].forEach((ic, i) => {
      const x = pad + 36 * D + i * 26 * D, yy = y + ph / 2;
      g.fillStyle(0x1a1030, 1).fillCircle(x, yy, 20 * D); g.lineStyle(2 * D, 0xe0b450, 1).strokeCircle(x, yy, 20 * D);
      txt(x, yy, ic, 20 * D).setOrigin(0.5);
    });
    txt(pad + 124 * D, y + ph / 2, 'Paket', 17 * D).setOrigin(0, 0.5);
    const pb = btn(W - pad - 56 * D, y + ph / 2, 92 * D, 44 * D, `${PACK_COST} 🔩`, META.scrap >= PACK_COST ? BTN_GO : BTN_OFF, () => this.buyItem('pack', PACK_COST));
    A(badge(this, pb.x + 40 * D, pb.y - 22 * D, '−1', 11 * D, 0xe0564a).setText('−1'));
    y += ph + 6 * D;

    // 3) kozmetik: 2 sütun kart; durum rozeti Açık / Takılı ✓ / parça göstergesi
    y = shelf(y, 'Kozmetik');
    const ids = Object.keys(COSMETICS), cw2 = (fw - 10 * D) / 2, chh = 176 * D;
    ids.forEach((id, i) => {
      const cs = COSMETICS[id], x = pad + (i % 2) * (cw2 + 10 * D), yy = y + Math.floor(i / 2) * (chh + 10 * D);
      const own = !!c.own[id], on = own && c[cs.kind] === id;
      card(x, yy, cw2, chh, on ? 0x5fd38a : 0x5b3fa0);
      g.fillStyle(0x1a1030, 0.7).fillRoundedRect(x + 10 * D, yy + 10 * D, cw2 - 20 * D, 86 * D, 12 * D);
      A(drawCosArt(this, id, 80 * D).setPosition(x + cw2 / 2, yy + 54 * D));
      const z = A(this.add.zone(x + cw2 / 2, yy + 53 * D, cw2 - 20 * D, 86 * D).setInteractive());
      z.on('pointerup', tap(() => { sfx.tap(); this.cosPreview(id); }));
      txt(x + cw2 / 2, yy + 110 * D, cs.name, 14 * D).setOrigin(0.5);
      const by = yy + chh - 28 * D;
      if (on) {
        btn(x + cw2 / 2, by, cw2 - 24 * D, 36 * D, 'Takılı ✓', BTN_GO, () => this.equipCos(id, false));
      } else if (own) {
        A(badge(this, x + cw2 - 26 * D, yy + 16 * D, 'Açık', 11 * D, 0x2e8a52).setText('Açık'));
        btn(x + cw2 / 2, by, cw2 - 24 * D, 36 * D, 'Tak', BTN_BRASS, () => this.equipCos(id, true));
      } else {
        const n = c.parts[id] || 0;
        if (n > 0) A(drawPieces(this, id, n, 14 * D).setPosition(x + 32 * D, yy + 40 * D));
        btn(x + cw2 / 2, by, cw2 - 24 * D, 36 * D, `${cs.cost} 🔩`, META.scrap >= cs.cost ? BTN_GO : BTN_OFF, () => this.buyCosAsk(id, cs.cost));
      }
    });
    y += Math.ceil(ids.length / 2) * (chh + 10 * D);

    // 4) Atölye yükseltmeleri
    y = shelf(y, 'Atölye yükseltmeleri');
    const fs = Math.round(Math.min(W * 0.04, 16 * D)), fsS = Math.round(fs * 0.86), rh = 84 * D;
    Object.keys(UPG).forEach(key => {
      const u = UPG[key], lv = META.lv[key], max = u.cost.length, full = lv >= max;
      card(pad, y, fw, rh, full ? 0x5fd38a : 0xe0b450);
      const ir = rh * 0.3;
      g.fillStyle(0x1a1030, 1).fillCircle(pad + 14 * D + ir, y + rh / 2, ir);
      txt(pad + 14 * D + ir, y + rh / 2, ({ money: '🐷', place: '➕', shield: '🛡', offer: '🏪' })[key] || '⚙', ir).setOrigin(0.5);
      const tx = pad + 28 * D + ir * 2;
      txt(tx, y + rh * 0.3, u.name + '  ' + '●'.repeat(lv) + '○'.repeat(max - lv), fs).setOrigin(0, 0.5);
      const bw = Math.min(100 * D, W * 0.25), bx = W - pad - 12 * D - bw / 2;
      txt(tx, y + rh * 0.66, u.desc, fsS, '#c9bde8', { fontStyle: '500', wordWrap: { width: bx - bw / 2 - tx - 8 * D } }).setOrigin(0, 0.5);
      if (full) txt(bx, y + rh / 2, 'Tam ✓', fs, '#7fe3a5').setOrigin(0.5);
      else { const cst = u.cost[lv]; btn(bx, y + rh / 2, bw, Math.min(44 * D, rh * 0.5), `${cst} 🔩`, META.scrap >= cst ? BTN_GO : BTN_OFF, () => this.buyUpg(key)); }
      y += rh + 12 * D;
    });
    // dikey kaydırma
    const view = bot - top, contentH = y - top + 8 * D;
    this.scrollBox = { k: sc, base: 0, min: -Math.max(0, contentH - view), max: 0 };
    this.setScroll(this.shopScroll || 0);
  }
  // satın alma onayı: art = ürün resmi, satır = fiyat, düğme "Al"
  buyCosAsk(id, price) {
    const cs = COSMETICS[id];
    if (META.scrap < price) { sfx.bad(); this.scrapAlert(price); return; }
    alertCard(this, { title: cs.name, art: (sc, s) => drawCosArt(sc, id, s), line: `🔩 ${price}`, primary: 'Al', style: BTN_GO, onPrimary: (close) => {
      if (!buyCos(META, id, price)) { close(); return; }
      cosState(META)[cs.kind] = id; saveMeta(); close();
      [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 0.1, 'triangle', 0.15), i * 70)); buzz(20);
      this.shopScroll = this.scrollY; this.scene.restart({ tab: 'shop' });
    } });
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
  cosPreview(id) {
    const cs = COSMETICS[id];
    alertCard(this, { title: cs.name, primary: 'Tamam', style: BTN_GO, onPrimary: (close) => close(), art: (sc, s) => {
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
    } });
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
  pageEng() {
    const W = this.W, H = this.H, pad = this.pad;
    this.pageBg(0x5a3fb0, 0x2e2270);
    let y = this.header('Ustalar') + 16 * D;
    y = this.scrapChip(y);
    const fs = Math.round(Math.min(W * 0.042, 17 * D)), fsS = Math.round(fs * 0.84);
    const g = this.add.graphics();
    const keys = Object.keys(ENG), gap = 14 * D;
    const rh = Math.min(130 * D, (H - this.barH - y - 16 * D - gap * (keys.length - 1)) / keys.length);
    keys.forEach(key => {
      const e = ENG[key], owned = !!META.eng[key], sel = META.pick === key;
      g.fillStyle(0x000000, 0.35).fillRoundedRect(pad, y + 5 * D, W - pad * 2, rh, 20 * D);
      g.fillStyle(sel ? 0x4a3580 : 0x3a2760, 1).fillRoundedRect(pad, y, W - pad * 2, rh, 20 * D);
      g.lineStyle(sel ? 4 * D : 2 * D, sel ? e.color : 0x5b3fa0, 1).strokeRoundedRect(pad, y, W - pad * 2, rh, 20 * D);
      const s = rh * 0.42, ox = pad + 16 * D + s * 0.6;
      const og = this.add.graphics();
      drawOwner(og, ox, y + rh * 0.4, s);
      og.fillStyle(e.color, 1).fillEllipse(ox, y + rh * 0.4 - s * 0.3, s * 1.02, s * 0.44);   // mühendisin şapka rengi
      const tx = ox + s * 0.9;
      const bw = Math.min(104 * D, W * 0.26), bx = W - pad - 12 * D - bw / 2;
      this.add.text(tx, y + rh * 0.26, e.name, { fontFamily: FONT, fontSize: fs + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0, 0.5);
      this.add.text(tx, y + rh * 0.42, e.desc, { fontFamily: FONT, fontSize: fsS + 'px', fontStyle: '500', color: '#c9bde8', wordWrap: { width: bx - bw / 2 - tx - 8 * D } }).setOrigin(0, 0);
      if (sel) this.add.text(bx, y + rh / 2, 'Seçili ✓', { fontFamily: FONT, fontSize: fs + 'px', fontStyle: '700', color: '#7fe3a5' }).setOrigin(0.5);
      else {
        const can = owned || META.scrap >= e.cost;
        makeButton(this, bx, y + rh / 2, bw, Math.min(44 * D, rh * 0.36), owned ? 'Seç' : `${e.cost} 🔩 Aç`, can ? (owned ? BTN_BRASS : BTN_GO) : BTN_OFF, () => this.pickEng(key));
      }
      y += rh + gap;
    });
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
  pageStats() {
    const W = this.W, H = this.H, pad = this.pad;
    this.pageBg(0x5a3fb0, 0x2e2270);
    let y = this.header('Rekorlar') + 18 * D;
    const fs = Math.round(Math.min(W * 0.042, 17 * D)), fsS = Math.round(fs * 0.84);
    const g = this.add.graphics();
    // toplam
    const th = Math.min(90 * D, H * 0.11);
    g.fillStyle(0xe0b450, 1).fillRoundedRect(pad, y, W - pad * 2, th, 20 * D);
    this.add.text(W / 2, y + th * 0.36, `★ ${this.totalStars()} / ${NLEV * 3}`, { fontFamily: FONT, fontSize: Math.round(th * 0.34) + 'px', fontStyle: '700', color: '#2a1a05' }).setOrigin(0.5);
    const passed = META.stars.filter(s => s > 0).length;
    this.add.text(W / 2, y + th * 0.74, `${passed} level geçildi · ${META.scrap} 🔩 hurda`, { fontFamily: FONT, fontSize: fsS + 'px', fontStyle: '700', color: '#5a3a12' }).setOrigin(0.5);
    y += th + 18 * D;
    AREAS.forEach((A, a) => {
      const rh = Math.min(84 * D, H * 0.1);
      g.fillStyle(0x3a2760, 1).fillRoundedRect(pad, y, W - pad * 2, rh, 18 * D);
      g.fillStyle(A.glow, 1).fillRoundedRect(pad, y, 8 * D, rh, { tl: 18 * D, bl: 18 * D, tr: 0, br: 0 });
      const st = META.stars.slice(a * PER_AREA, (a + 1) * PER_AREA);
      const got = st.reduce((x, s) => x + (s || 0), 0);
      this.add.text(pad + 22 * D, y + rh * 0.3, A.name, { fontFamily: FONT, fontSize: fs + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0, 0.5);
      this.add.text(W - pad - 16 * D, y + rh * 0.3, `★ ${got}/${PER_AREA * 3}`, { fontFamily: FONT, fontSize: fs + 'px', fontStyle: '700', color: '#ffd84a' }).setOrigin(1, 0.5);
      // 10 levelin yıldızları küçük kutularda
      const bw = (W - pad * 2 - 40 * D) / PER_AREA;
      for (let i = 0; i < PER_AREA; i++) {
        const s = st[i] || 0, x = pad + 22 * D + i * bw;
        g.fillStyle(s === 3 ? 0xe0a72a : s ? 0x8a6a2a : 0x2a1d47, 1).fillRoundedRect(x, y + rh * 0.56, bw - 4 * D, rh * 0.3, 6 * D);
        this.add.text(x + (bw - 4 * D) / 2, y + rh * 0.71, s ? String(s) : '', { fontFamily: FONT, fontSize: Math.round(rh * 0.2) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5);
        if ((META.bestEasy || {})[a * PER_AREA + i]) drawTurtle(g, x + bw - 8 * D, y + rh * 0.56, 12 * D);   // 🐢 rekor Kolay modda
      }
      y += rh + 12 * D;
    });
    this.add.text(W / 2, y + 10 * D, 'Dünya sıralaması mağaza sürümünde gelecek.', { fontFamily: FONT, fontSize: fsS + 'px', fontStyle: '500', color: '#9c8cc8', align: 'center', wordWrap: { width: W - pad * 2 } }).setOrigin(0.5, 0);
  }
}
