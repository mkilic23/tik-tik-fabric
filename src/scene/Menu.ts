import Phaser from 'phaser';
import { SET, beep, buzz, saveSet, sfx } from '../audio';
import { AREAS, LEVELS, PER_AREA, goalText, kitText, levelTags, taskShort, taskText } from '../data/levels';
import { BOOST, ENG, UPG } from '../data/progress';
import { BOSS, RULES } from '../data/rules';
import { BTN_BRASS, BTN_GO, badge, drawGear, drawMachine, makeButton, setToggles } from '../draw';
import { LIFE, META, TEST, bitCount, canPlay, fmtMs, infLeft, lifeFree, lifeWait, refillLives, saveMeta, saveRun, setTestMode, setupLevel, starBits, state } from '../state';
import { C, D, FONT, THEMES, T } from '../theme';
import { DialogPart } from './dialog';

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
  curLevel() { return Math.min(META.unlocked || 0, LEVELS.length - 1); }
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
    const cols = [goalText(L), `⏱ %${Math.round(RULES.timeStar * 100)} kala`, '🎯 ' + taskShort(L.task)];
    const cwc = iw / 3;
    let rowH = 0;
    cols.forEach((r, i) => {
      const x = ix + cwc * i + cwc / 2;
      const st = this.add.text(x, y, '★', { fontFamily: FONT, fontSize: Math.round(fs * 1.6) + 'px', fontStyle: '700', color: bits & (1 << i) ? '#ffd84a' : '#6a5a90' }).setOrigin(0.5, 0);
      const tt = this.add.text(x, y + st.height, r, { fontFamily: FONT, fontSize: Math.round(fsS * 0.95) + 'px', fontStyle: '700', color: i === 2 ? '#ffe3a8' : '#c9bde8', align: 'center', wordWrap: { width: cwc - 6 * D } }).setOrigin(0.5, 0);
      k.add([st, tt]);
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
    const W = this.W, H = this.H, A = AREAS[LEVELS[n].area];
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
    const g = this.add.graphics();
    const wallTop = H * 0.18;
    // pencere: ay ve şehir silueti
    const wx = W * 0.12, ww = W * 0.76, wy = wallTop + H * 0.02, wh = H * 0.26;
    // gün batımı gökyüzü ve güneş
    const skyG = this.add.graphics(), skyM = this.make.graphics({ add: false } as any);
    skyM.fillStyle(0xffffff, 1).fillRoundedRect(wx, wy, ww, wh, { tl: ww / 2, tr: ww / 2, bl: 8 * D, br: 8 * D });
    const c1 = Phaser.Display.Color.ValueToColor(0x6a6ae0), c2 = Phaser.Display.Color.ValueToColor(0xffa070), nb = 16;
    for (let i = 0; i < nb; i++) { const c = Phaser.Display.Color.Interpolate.ColorWithColor(c1, c2, nb - 1, i); skyG.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1).fillRect(wx, wy + wh * i / nb, ww, wh / nb + 1); }
    skyG.setMask(skyM.createGeometryMask());
    this.children.moveBelow(skyG as any, g as any);   // gökyüzü binaların ve çerçevenin altında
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
    g.fillStyle(0x9a4a42, 1).fillRect(0, wy + wh + 6 * D, W, floorY - wy - wh - 6 * D);
    g.lineStyle(1.5 * D, 0xb4605a, 1);
    for (let y = wy + wh + 6 * D; y < floorY; y += 16 * D) { g.lineBetween(0, y, W, y); for (let x = ((y / (16 * D)) % 2) * 20 * D; x < W; x += 40 * D) g.lineBetween(x, y, x, y + 16 * D); }
    g.fillStyle(0x9a5428, 1).fillRect(0, floorY, W, H - floorY);
    g.fillStyle(0xc0703a, 1).fillRect(0, floorY, W, 8 * D);
    // asılı fenerler (titrek ışık)
    [0.14, 0.5, 0.86].forEach((fx, i) => {
      const x = W * fx, y = wallTop - 4 * D + (i === 1 ? -10 * D : 0);
      g.lineStyle(2 * D, 0x9a7424, 1).lineBetween(x, y - 40 * D, x, y);
      const glow = this.add.circle(x, y + 18 * D, 46 * D, A.glow, 0.18).setBlendMode('ADD');
      this.tweens.add({ targets: glow, alpha: { from: 0.12, to: 0.28 }, scale: { from: 0.92, to: 1.08 }, duration: 700 + i * 230, yoyo: true, repeat: -1 });
      g.fillStyle(0x9a7424, 1).fillRect(x - 9 * D, y, 18 * D, 5 * D);
      g.fillStyle(A.glow, 1).fillRoundedRect(x - 8 * D, y + 5 * D, 16 * D, 24 * D, 5 * D);
      g.fillStyle(0xffffff, 0.5).fillRect(x - 3 * D, y + 9 * D, 3 * D, 14 * D);
      g.fillStyle(0x9a7424, 1).fillRect(x - 9 * D, y + 28 * D, 18 * D, 4 * D);
    });
    // Nuri Usta ve çalışan makineler
    const s = Math.min(W * 0.24, H * 0.115);
    const og = this.add.graphics();
    drawOwner(og, W * 0.5, floorY - s * 1.25, s);
    this.tweens.add({ targets: og, y: -4 * D, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const ms = Math.min(W * 0.2, 90 * D);
    this.homeMachines = [['crank', 0.17], ['press', 0.83]].map(([t, fx]) => drawMachine(this, t, ms).setPosition(W * (fx as number), floorY - ms * 0.3));
    const sparks = this.add.particles(0, 0, this.sparkTex(), { x: { min: 0, max: W }, y: floorY, speedY: { min: -60 * D, max: -20 * D }, speedX: { min: -10 * D, max: 10 * D }, lifespan: 4000, scale: { start: 0.35 * D, end: 0 }, tint: [A.glow, 0xffffff], frequency: 280, blendMode: 'ADD' });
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
    const lw = Math.min(W * 0.66, 300 * D), lh = Math.min(84 * D, H * 0.1), lx = W / 2, ly = H - this.barH - lh * 1.15;
    if (this.allDone()) {
      const b = makeButton(this, lx, ly, lw, lh * 0.8, 'Hepsi bitti! ★', BTN_GO, () => this.play()); b.setDepth(30);
      this.add.text(W / 2, ly - lh * 0.85, 'Festival fenerleri yanıyor! Yeni fabrikayla yıldızlarını artırabilirsin.', { fontFamily: FONT, fontSize: Math.round(lh * 0.2) + 'px', fontStyle: '700', color: '#ffe3a8', align: 'center', wordWrap: { width: W - pad * 2 } }).setOrigin(0.5).setDepth(30);
    } else {
      const boss = !!BOSS[n];
      const bg2 = this.add.graphics().setDepth(30);
      bg2.fillStyle(0x1a1030, 0.9).fillRoundedRect(lx - lw / 2 - 8 * D, ly - lh / 2 - 8 * D, lw + 16 * D, lh + 22 * D, lh * 0.42);
      const btn = makeButton(this, lx, ly, lw, lh, `LEVEL ${n + 1}`, { base: 0xe0564a, dark: 0x8a2a22, text: '#fff8ee' }, () => this.play());
      btn.setDepth(31);
      btn.label.setStroke('#5a1a14', 6 * D).setFontSize(Math.round(lh * 0.42));
      this.tweens.add({ targets: btn, scale: { from: 1, to: 1.04 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      const info = `⏱ ${L.time} sn  ·  ${goalText(L)}`;
      this.add.text(lx, ly - lh * 0.95, info, { fontFamily: FONT, fontSize: Math.round(lh * 0.24) + 'px', fontStyle: '700', color: '#ffe3a8', stroke: '#1a1030', strokeThickness: 4 * D }).setOrigin(0.5).setDepth(31);
      if (boss) {
        const bb = this.add.graphics().setDepth(32);
        const bx = lx, byy = ly + lh * 0.55, br = lh * 0.3;
        bb.fillStyle(0x5b3fa0, 1).fillCircle(bx, byy, br * 1.15);
        bb.fillStyle(0xe0564a, 1).fillCircle(bx, byy, br);
        this.add.text(bx, byy, '☠', { fontFamily: FONT, fontSize: Math.round(br * 1.2) + 'px', color: '#ffffff' }).setOrigin(0.5).setDepth(33);
      }
    }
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
      if (canPlay(this.lifeCdN)) { const p = this.popup; this.sel = this.lifeCdN; this.openLevel(); if (p && p.scene) p.destroy(); this.tweens.killTweensOf(this.popup); this.popup.setScale(1).setAlpha(1).setPosition(0, 0); }
      else this.lifeCd.setText(`Sonraki ❤  ${fmtMs(w)}`);
    }
  }

  update(_, dt) {
    this.lifeAcc = (this.lifeAcc || 0) + dt;
    if (this.lifeAcc > 500) { this.lifeAcc = 0; this.updateLives(); }
    if (this.homeMachines) this.homeMachines.forEach(m => m.tick && m.tick(dt, 1));
  }

  // ayarlar: tema ve yeni fabrika
  openSettings() {
    sfx.tap();
    if (this.popup) this.popup.destroy();
    const W = this.W, H = this.H;
    const k = this.add.container(0, 0).setDepth(300);
    const dim = this.add.rectangle(0, 0, W, H, 0x05070d, 0.7).setOrigin(0).setInteractive();
    const cw = Math.min(W - this.pad * 2, 340 * D), U = Math.min(cw * 1.45, H * 0.66), ch = this.devOpen ? U : U * 0.8, cx = W / 2, y0 = H * 0.42 - U / 2, cy = y0 + ch / 2;
    const g = this.add.graphics();
    g.fillStyle(0x1a1030, 1).fillRoundedRect(cx - cw / 2, cy - ch / 2 + 6 * D, cw, ch, 22 * D);
    g.fillStyle(0x5a3fb0, 1).fillRoundedRect(cx - cw / 2, cy - ch / 2, cw, ch, 22 * D);
    g.lineStyle(3 * D, 0xb9a8e0, 1).strokeRoundedRect(cx - cw / 2, cy - ch / 2, cw, ch, 22 * D);
    const t = this.add.text(cx, y0 + U * 0.08, 'Ayarlar', { fontFamily: FONT, fontSize: Math.round(cw * 0.09) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5);
    const re = () => { saveSet(); this.openSettings(); };
    // ses, titreşim, müzik: büyük ikon düğmeleri (yeşil açık, gri üstü çizili kapalı)
    const ib = Math.min(cw * 0.2, 70 * D), iy = y0 + U * 0.245, icons = [];
    icons.push(...setToggles(this, cx, iy, ib, SET, (key) => { if (key === 'vib' && SET.vib) buzz(30); re(); sfx.tap(); }));
    // bildirim: Kapalı | Açık anahtarı
    const ny = y0 + U * 0.4, sw = cw * 0.36, sh = Math.min(38 * D, U * 0.08);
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
    const theme = makeButton(this, cx, y0 + U * 0.54, bw, bh, state.theme === 'dark' ? 'Tema: Koyu ☾' : 'Tema: Açık ☀', BTN_BRASS, () => {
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
      const reset = makeButton(this, cx, y0 + U * 0.67, bw, bh, this.resetAsk ? 'Emin misin? Tekrar bas' : '↺ Kurulumu temizle', this.resetAsk ? BTN_RED : BTN_OFF, () => {
        if (!this.resetAsk) { this.resetAsk = true; this.openSettings(); return; }
        this.resetAsk = false; setupLevel(state.round); saveRun(); sfx.pick();
        this.scene.restart({ tab: 'home' });
      });
      const test = makeButton(this, cx, y0 + U * 0.79, bw, bh, TEST ? 'Test modu: Açık' : 'Test modu: Kapalı', TEST ? BTN_RED : BTN_OFF, () => {
        setTestMode(!TEST); location.reload();
      });
      dev.push(reset, test);
    }
    const ver = this.add.text(cx, y0 + ch - 12 * D, 'v0.44', { fontFamily: FONT, fontSize: Math.round(cw * 0.035) + 'px', fontStyle: '500', color: '#9a8ac8' }).setOrigin(0.5, 1).setInteractive();
    ver.on('pointerup', () => { this.verTaps = (this.verTaps || 0) + 1; if (this.verTaps >= 5) { this.verTaps = 0; this.devOpen = !this.devOpen; sfx.pick(); this.openSettings(); } });
    const close = makeButton(this, cx, y0 + U * (this.devOpen ? 0.89 : 0.67), bw * 0.6, bh, 'Kapat', BTN_GO, () => { this.resetAsk = false; k.destroy(); this.popup = null; });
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

  // ===================== HARİTA: dikey level yolu (fabrika içi) =====================
  // Her bölge kendi duvarıyla: Atölye tuğla/bakır, Şehir çelik paneller/camgöbeği, Festival mor tuğla/fenerler.
  // Ortada akan bir konveyör bant, levellar bant üstünde dişli düğümler, yanlarında perçinli plakalar.
  pageMap() {
    const W = this.W, H = this.H;
    this.pageBg(0x2a1a14, 0x120c10);
    const hh = this.header('Harita');
    // başlığın altında ikaz şeridi
    const hz = this.add.graphics().setDepth(149), hzH = 9 * D;
    hz.fillStyle(0x1a1010, 1).fillRect(0, hh, W, hzH);
    for (let x = -hzH; x < W + hzH; x += hzH * 2) hz.fillStyle(0xf2b234, 1).fillPoints([{ x, y: hh + hzH }, { x: x + hzH, y: hh }, { x: x + hzH * 2, y: hh }, { x: x + hzH, y: hh + hzH }] as any, true);
    const top = hh + hzH, bottom = H - this.barH;
    const view = bottom - top;
    const k = this.add.container(0, 0);
    const cx = W / 2, step = Math.min(118 * D, view * 0.17), cardH = Math.min(200 * D, view * 0.32), cardW = Math.min(W * 0.8, 330 * D);
    const cur = this.curLevel();
    const THEME = [
      { wall: 0x7a3e2c, mortar: 0x4a2219, acc: 0xe0904a, pipe: 0xb8733a, pipeD: 0x7a4520, glow: 0xffb070, kind: 'brick' },
      { wall: 0x2e4e72, mortar: 0x1b3150, acc: 0x9fe8f0, pipe: 0x8fa2b8, pipeD: 0x4e5d72, glow: 0x9fe8f0, kind: 'steel' },
      { wall: 0x56306e, mortar: 0x341a48, acc: 0xffe066, pipe: 0xc9a040, pipeD: 0x806020, glow: 0xffe066, kind: 'brick' },
    ];
    // içerik aşağıdan yukarı: bölge tabelası, sonra 10 level
    let y = 0;
    const items = [], segs = [];
    AREAS.forEach((A, a) => {
      const y0 = a === 0 ? 80 * D : y;
      y -= cardH * 0.5 + 34 * D; items.push({ type: 'area', a, y }); y -= cardH * 0.5 + 34 * D;
      for (let i = 0; i < PER_AREA; i++) { const n = a * PER_AREA + i; y -= step; items.push({ type: 'level', n, y, a }); }
      y -= 40 * D;
      segs.push({ a, y0, y1: y });
    });
    const contentH = -y + 40 * D;
    const bg = this.add.graphics(); k.add(bg);
    const deco = this.add.graphics(); k.add(deco);
    // ---- duvarlar ----
    segs.forEach(sg => {
      const T2 = THEME[sg.a], h = sg.y0 - sg.y1;
      bg.fillGradientStyle(T2.wall, T2.wall, T2.mortar, T2.mortar, 1).fillRect(0, sg.y1, W, h);
      if (T2.kind === 'brick') {
        const bw = 46 * D, bh = 22 * D;
        for (let r = 0, yy = sg.y0 - bh; yy > sg.y1 - bh; r++, yy -= bh) {
          for (let xx = (r % 2) * -bw / 2; xx < W; xx += bw) {
            const v = ((r * 31 + Math.round(xx) * 7) % 5) / 5;
            bg.fillStyle(T2.wall, 0.55 + v * 0.35).fillRoundedRect(xx + 2 * D, Math.max(yy, sg.y1) + 2 * D, bw - 4 * D, Math.min(bh, yy + bh - sg.y1) - 4 * D, 3 * D);
          }
        }
      } else {
        const pw2 = 64 * D, ph2 = 96 * D;
        for (let yy = sg.y0 - ph2; yy > sg.y1 - ph2; yy -= ph2) for (let xx = 0; xx < W; xx += pw2) {
          const y2 = Math.max(yy, sg.y1), h2 = Math.min(ph2, yy + ph2 - sg.y1);
          bg.fillStyle(0x3a5f88, 1).fillRoundedRect(xx + 3 * D, y2 + 3 * D, pw2 - 6 * D, h2 - 6 * D, 4 * D);
          bg.fillStyle(0xffffff, 0.06).fillRect(xx + 6 * D, y2 + 6 * D, pw2 - 12 * D, 5 * D);
          bg.fillStyle(0x9fb6d0, 1); [[8, 8], [pw2 / D - 8, 8], [8, h2 / D - 8], [pw2 / D - 8, h2 / D - 8]].forEach(([rx, ry]) => bg.fillCircle(xx + rx * D, y2 + ry * D, 2.2 * D));
        }
      }
      // tabandaki koyu gölge şerit (bölge geçişi)
      bg.fillStyle(0x000000, 0.35).fillRect(0, sg.y0 - 10 * D, W, 10 * D);
      // ---- yan borular: flanşlar ve vanalar ----
      [W * 0.075, W * 0.925].forEach((px, side) => {
        const pr = 9 * D;
        bg.fillStyle(T2.pipeD, 1).fillRect(px - pr, sg.y1, pr * 2, h);
        bg.fillStyle(T2.pipe, 1).fillRect(px - pr + 2 * D, sg.y1, pr * 2 - 7 * D, h);
        bg.fillStyle(0xffffff, 0.25).fillRect(px - pr + 4 * D, sg.y1, 3 * D, h);
        for (let yy = sg.y0 - 70 * D; yy > sg.y1; yy -= 140 * D) {
          bg.fillStyle(T2.pipeD, 1).fillRoundedRect(px - pr - 4 * D, yy - 6 * D, pr * 2 + 8 * D, 12 * D, 3 * D);
          bg.fillStyle(T2.pipe, 1).fillRoundedRect(px - pr - 4 * D, yy - 6 * D, pr * 2 + 8 * D, 8 * D, 3 * D);
        }
        // vana çarkı ve buhar
        for (let yy = sg.y0 - 230 * D - side * 120 * D; yy > sg.y1 + 60 * D; yy -= 480 * D) {
          bg.fillStyle(0x8a2a22, 1).fillCircle(px, yy + 2 * D, 13 * D); bg.fillStyle(0xe0564a, 1).fillCircle(px, yy, 13 * D);
          bg.fillStyle(T2.mortar, 1).fillCircle(px, yy, 8 * D); bg.fillStyle(0xe0564a, 1).fillRect(px - 12 * D, yy - 2 * D, 24 * D, 4 * D).fillRect(px - 2 * D, yy - 12 * D, 4 * D, 24 * D);
          bg.fillStyle(0xf6ecdb, 1).fillCircle(px, yy, 3.5 * D);
          const dir = side ? -1 : 1;
          for (let p = 0; p < 3; p++) {
            const puff = this.add.circle(px + dir * 16 * D, yy - 18 * D, 6 * D, 0xf4f0ff, 0.3);
            k.add(puff);
            this.tweens.add({ targets: puff, x: px + dir * (34 + p * 4) * D, y: yy - 60 * D, scale: { from: 0.6, to: 2.4 }, alpha: { from: 0.32, to: 0 }, duration: 1800, delay: p * 600, repeat: -1 });
          }
        }
      });
      // festival: ip fenerleri
      if (sg.a === 2) for (let yy = sg.y0 - 160 * D; yy > sg.y1 + 40 * D; yy -= 320 * D) {
        const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push({ x: W * 0.1 + t * W * 0.8, y: yy + Math.sin(t * Math.PI) * 30 * D }); }
        deco.lineStyle(2 * D, 0x241430, 1).strokePoints(pts as any);
        pts.forEach((p, i) => { if (i % 2) { const c = [0xffe066, 0xff8a7c, 0x7fe3a5, 0x9fe8f0][i % 4]; deco.fillStyle(c, 0.25).fillCircle(p.x, p.y + 8 * D, 11 * D); deco.fillStyle(c, 1).fillRoundedRect(p.x - 5 * D, p.y + 2 * D, 10 * D, 13 * D, 4 * D); } });
      }
      // şehir: duvar lambaları
      if (sg.a === 1) for (let yy = sg.y0 - 200 * D; yy > sg.y1 + 40 * D; yy -= 300 * D) [W * 0.2, W * 0.8].forEach(lx => {
        for (let r = 0; r < 5; r++) deco.fillStyle(0xffd88a, 0.045).fillCircle(lx, yy + 12 * D, (14 + r * 7) * D); deco.fillStyle(0x1b3150, 1).fillRoundedRect(lx - 12 * D, yy - 4 * D, 24 * D, 10 * D, 4 * D); deco.fillStyle(0xdffbff, 1).fillRoundedRect(lx - 8 * D, yy + 6 * D, 16 * D, 7 * D, 3 * D);
      });
    });
    // ---- dönen dişliler (düğüm plakasının karşı tarafında) ----
    const gear = (x, yy, r, col, dark, speed) => {
      const gg = this.add.graphics().setPosition(x, yy);
      const teeth = Math.max(8, Math.round(r / (4 * D)));
      gg.fillStyle(dark, 1);
      for (let i = 0; i < teeth; i++) { const an = i * Math.PI * 2 / teeth; gg.fillCircle(Math.cos(an) * r, Math.sin(an) * r + 3 * D, r * 0.2); }
      gg.fillCircle(0, 3 * D, r * 0.92);
      gg.fillStyle(col, 1);
      for (let i = 0; i < teeth; i++) { const an = i * Math.PI * 2 / teeth; gg.fillCircle(Math.cos(an) * r, Math.sin(an) * r, r * 0.2); }
      gg.fillCircle(0, 0, r * 0.92);
      gg.fillStyle(dark, 1).fillCircle(0, 0, r * 0.55);
      gg.fillStyle(col, 1).fillCircle(0, 0, r * 0.4);
      for (let i = 0; i < 4; i++) { const an = i * Math.PI / 2; gg.fillStyle(dark, 1).fillCircle(Math.cos(an) * r * 0.68, Math.sin(an) * r * 0.68, r * 0.1); }
      gg.fillStyle(dark, 1).fillCircle(0, 0, r * 0.12);
      this.tweens.add({ targets: gg, angle: 360 * Math.sign(speed), duration: Math.abs(speed), repeat: -1 });
      k.add(gg);
      return gg;
    };
    items.forEach(it => {
      if (it.type !== 'level' || it.n % 3 !== 1) return;
      const T2 = THEME[it.a], left = it.n % 2 === 0, gx = left ? W * 0.8 : W * 0.2, r = 26 * D + (it.n % 4) * 5 * D;
      gear(gx, it.y + step * 0.35, r, T2.pipe, T2.pipeD, it.n % 2 ? 9000 : -9000);
      gear(gx + (left ? -1 : 1) * r * 1.45, it.y + step * 0.35 - r * 0.9, r * 0.55, T2.acc, T2.pipeD, it.n % 2 ? -5000 : 5000);
    });
    // ---- konveyör bant ----
    const railW = Math.min(40 * D, W * 0.1);
    const curItem = items.find(it => it.type === 'level' && it.n === cur);
    const belt = this.add.graphics(); k.add(belt);
    belt.fillStyle(0x000000, 0.4).fillRoundedRect(cx - railW / 2 - 4 * D, y + 6 * D, railW + 8 * D, -y, 10 * D);
    belt.fillStyle(0x5a6378, 1).fillRect(cx - railW / 2 - 6 * D, y, railW + 12 * D, -y);
    belt.fillStyle(0x8a93a8, 1).fillRect(cx - railW / 2 - 6 * D, y, 4 * D, -y).fillRect(cx + railW / 2 + 2 * D, y, 4 * D, -y);
    belt.fillStyle(0x22202c, 1).fillRect(cx - railW / 2, y, railW, -y);
    for (let yy = -20 * D; yy > y; yy -= 60 * D) { belt.fillStyle(0xc9ced8, 1).fillCircle(cx - railW / 2 - 4 * D, yy, 2.5 * D).fillCircle(cx + railW / 2 + 4 * D, yy, 2.5 * D); }
    // geçilen kısım: bant yeşil ışıkla parlar
    if (curItem) { belt.fillStyle(0x5fd38a, 0.22).fillRect(cx - railW / 2, curItem.y, railW, -curItem.y); belt.fillStyle(0x5fd38a, 1).fillRect(cx - railW / 2 - 6 * D, curItem.y, 3 * D, -curItem.y).fillRect(cx + railW / 2 + 3 * D, curItem.y, 3 * D, -curItem.y); }
    // akan bant çizgileri (yukarı doğru)
    const gap = 18 * D, stripes = this.add.graphics(); k.add(stripes);
    for (let yy = 0; yy > y - gap; yy -= gap) stripes.fillStyle(0x3a3848, 1).fillPoints([{ x: cx - railW / 2 + 4 * D, y: yy }, { x: cx, y: yy - 7 * D }, { x: cx + railW / 2 - 4 * D, y: yy }, { x: cx + railW / 2 - 4 * D, y: yy + 4 * D }, { x: cx, y: yy - 3 * D }, { x: cx - railW / 2 + 4 * D, y: yy + 4 * D }] as any, true);
    this.tweens.add({ targets: stripes, y: -gap, duration: 900, repeat: -1 });
    // ---- bölge tabelaları ve level düğümleri ----
    const rivets = (gg, x0, y0, w, h, c = 0xe8edf5) => { gg.fillStyle(c, 1); [[x0 + 7 * D, y0 + 7 * D], [x0 + w - 7 * D, y0 + 7 * D], [x0 + 7 * D, y0 + h - 7 * D], [x0 + w - 7 * D, y0 + h - 7 * D]].forEach(([a1, b1]) => gg.fillCircle(a1, b1, 2.6 * D)); };
    const g = this.add.graphics(); k.add(g);
    items.forEach(it => {
      if (it.type === 'area') {
        const A = AREAS[it.a], T2 = THEME[it.a], open = cur >= it.a * PER_AREA || TEST, x0 = cx - cardW / 2, y0 = it.y - cardH / 2;
        // tabela: zincirle asılı, metal çerçeve, ampul dizisi
        g.lineStyle(3 * D, 0x2a2430, 1).lineBetween(x0 + cardW * 0.2, y0 - 34 * D, x0 + cardW * 0.2, y0).lineBetween(x0 + cardW * 0.8, y0 - 34 * D, x0 + cardW * 0.8, y0);
        g.fillStyle(0x000000, 0.45).fillRoundedRect(x0, y0 + 8 * D, cardW, cardH, 20 * D);
        g.fillStyle(0x2a2430, 1).fillRoundedRect(x0 - 6 * D, y0 - 6 * D, cardW + 12 * D, cardH + 12 * D, 24 * D);
        g.fillStyle(open ? T2.pipe : 0x4a4f60, 1).fillRoundedRect(x0, y0, cardW, cardH, 20 * D);
        g.fillStyle(0xffffff, 0.18).fillRoundedRect(x0 + 6 * D, y0 + 4 * D, cardW - 12 * D, 8 * D, 4 * D);
        // iç sahne: gökyüzü, fabrika silueti, bacalar ve duman
        const ix = x0 + 14 * D, iy = y0 + 40 * D, iw = cardW - 28 * D, ih = cardH - 80 * D;
        g.fillGradientStyle(A.sky, A.sky, 0x1a1030, 0x1a1030, 1).fillRect(ix, iy, iw, ih);
        g.fillStyle(0xfff2c4, 0.9).fillCircle(ix + iw * 0.82, iy + ih * 0.3, ih * 0.13);
        for (let i = 0; i < 9; i++) { const bw2 = iw / 9, bh2 = ih * (0.25 + ((i * 7) % 5) * 0.07); g.fillStyle(0x221a3a, 1).fillRect(ix + i * bw2, iy + ih - bh2, bw2 + 1, bh2); if (i % 2 === 0) { g.fillStyle(A.glow, 0.9).fillRect(ix + i * bw2 + bw2 * 0.3, iy + ih - bh2 * 0.7, bw2 * 0.18, bw2 * 0.18); } }
        // fabrika: testere çatı + iki baca
        const fx = ix + iw * 0.12, fw = iw * 0.5, fy = iy + ih * 0.58;
        g.fillStyle(0x15102a, 1).fillRect(fx, fy, fw, iy + ih - fy);
        for (let i = 0; i < 4; i++) g.fillTriangle(fx + i * fw / 4, fy, fx + (i + 1) * fw / 4, fy, fx + (i + 1) * fw / 4, fy - ih * 0.14);
        g.fillRect(fx + fw * 0.1, iy + ih * 0.22, fw * 0.08, fy - iy - ih * 0.22).fillRect(fx + fw * 0.32, iy + ih * 0.3, fw * 0.07, fy - iy - ih * 0.3);
        for (let i = 0; i < 4; i++) g.fillStyle(A.glow, 1).fillRect(fx + fw * (0.12 + i * 0.22), fy + (iy + ih - fy) * 0.35, fw * 0.1, (iy + ih - fy) * 0.25);
        for (let p = 0; p < 2; p++) {
          const sx = fx + fw * (0.14 + p * 0.21), sy = iy + ih * (0.2 + p * 0.08);
          const sp = this.add.circle(sx, sy, 6 * D, 0xd8d0e8, 0.7); k.add(sp);
          this.tweens.add({ targets: sp, y: sy - ih * 0.25, x: sx + 10 * D, scale: { from: 0.7, to: 2.2 }, alpha: { from: 0.7, to: 0 }, duration: 2200, delay: p * 900, repeat: -1 });
        }
        g.lineStyle(4 * D, 0x2a2430, 1).strokeRect(ix, iy, iw, ih);
        // ampuller
        for (let i = 0; i < 9; i++) { const bx = x0 + 18 * D + i * (cardW - 36 * D) / 8; g.fillStyle(open ? T2.glow : 0x6a6e80, open ? 0.35 : 1).fillCircle(bx, y0 + 22 * D, 8 * D); g.fillStyle(open ? 0xfff6d8 : 0x8a8ea0, 1).fillCircle(bx, y0 + 22 * D, 4.5 * D); }
        rivets(g, x0, y0 + cardH - 40 * D, cardW, 40 * D);
        // ad plakası
        const nameT = this.add.text(cx, y0 + cardH - 21 * D, A.name, { fontFamily: FONT, fontSize: Math.round(16 * D) + 'px', fontStyle: '700', color: '#ffffff', stroke: '#2a2430', strokeThickness: 5 * D }).setOrigin(0.5);
        k.add(nameT);
        const tagW = 96 * D;
        g.fillStyle(0x2a2430, 1).fillRoundedRect(cx - tagW / 2, y0 + cardH + 2 * D, tagW, 22 * D, 11 * D);
        k.add(this.add.text(cx, y0 + cardH + 13 * D, `Level ${it.a * PER_AREA + 1}-${(it.a + 1) * PER_AREA}`, { fontFamily: FONT, fontSize: Math.round(12 * D) + 'px', fontStyle: '700', color: '#ffe3a8' }).setOrigin(0.5));
        if (!open) {
          g.fillStyle(0x05070d, 0.6).fillRect(ix, iy, iw, ih);
          k.add(this.add.text(cx, iy + ih / 2, '🔒', { fontFamily: FONT, fontSize: Math.round(ih * 0.4) + 'px' }).setOrigin(0.5));
        } else if (cur >= (it.a + 1) * PER_AREA || (META.stars[(it.a + 1) * PER_AREA - 1] || 0) > 0) {
          g.fillStyle(0x2e8a52, 1).fillCircle(x0 + cardW - 8 * D, y0 + 8 * D, 18 * D); g.fillStyle(0x5fd38a, 1).fillCircle(x0 + cardW - 8 * D, y0 + 6 * D, 18 * D);
          k.add(this.add.text(x0 + cardW - 8 * D, y0 + 6 * D, '✓', { fontFamily: FONT, fontSize: Math.round(20 * D) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5));
        }
      } else {
        const n = it.n, L = LEVELS[n], T2 = THEME[it.a], left = n % 2 === 0, done = n < cur || (META.stars[n] || 0) > 0 && n !== cur, isCur = n === cur, boss = !!BOSS[n] || L.hard;
        const st = META.stars[n] || 0;
        // yan plaka: perçinli metal, bandın kenarına kısa bir kolla bağlı
        const pw = Math.min(W * 0.3, 124 * D), ph = Math.min(58 * D, step * 0.52);
        const px = left ? cx - railW / 2 - 22 * D - pw : cx + railW / 2 + 22 * D;
        const plate = isCur ? 0xffd84a : done ? 0xdfe4ec : 0x3e4356, plateD = isCur ? 0x9a7424 : done ? 0x7e8798 : 0x23263a;
        g.fillStyle(0x5a6378, 1).fillRect(left ? px + pw : cx + railW / 2 + 6 * D, it.y - 4 * D, 16 * D, 8 * D);
        g.fillStyle(0x000000, 0.35).fillRoundedRect(px, it.y - ph / 2 + 5 * D, pw, ph, 12 * D);
        g.fillStyle(plateD, 1).fillRoundedRect(px, it.y - ph / 2 + 3 * D, pw, ph, 12 * D);
        g.fillStyle(plate, 1).fillRoundedRect(px, it.y - ph / 2, pw, ph, 12 * D);
        if (boss) {
          // ikaz şeritli üst kenar
          g.fillStyle(0x1a1010, 1).fillRoundedRect(px, it.y - ph / 2, pw, 9 * D, { tl: 12 * D, tr: 12 * D, bl: 0, br: 0 } as any);
          for (let xx = px + 6 * D; xx < px + pw - 12 * D; xx += 14 * D) g.fillStyle(0xe0564a, 1).fillPoints([{ x: xx, y: it.y - ph / 2 + 9 * D }, { x: xx + 6 * D, y: it.y - ph / 2 }, { x: xx + 12 * D, y: it.y - ph / 2 }, { x: xx + 6 * D, y: it.y - ph / 2 + 9 * D }] as any, true);
        } else g.fillStyle(0xffffff, 0.35).fillRoundedRect(px + 10 * D, it.y - ph / 2 + 4 * D, pw - 20 * D, 5 * D, 2.5 * D);
        rivets(g, px, it.y - ph / 2, pw, ph, isCur ? 0x9a7424 : done ? 0x9aa3b4 : 0x5a607a);
        const tc = isCur ? '#3a2205' : done ? '#2a2f44' : '#9aa0bc';
        if (done || st) {
          // yıldızlar büyük ve renkli
          [0, 1, 2].forEach(i => { const sx = px + pw / 2 + (i - 1) * 24 * D, sy = it.y + (boss ? 12 : 6) * D - (i === 1 ? 4 * D : 0); k.add(this.add.text(sx, sy, '★', { fontFamily: FONT, fontSize: Math.round(22 * D) + 'px', fontStyle: '700', color: i < st ? '#f2b234' : '#b8bfcc', stroke: i < st ? '#8a5a10' : '#9aa3b4', strokeThickness: 3 * D }).setOrigin(0.5)); });
          k.add(this.add.text(px + pw / 2, it.y - ph * (boss ? 0.16 : 0.3), boss ? '☠ ZOR' : `Level ${n + 1}`, { fontFamily: FONT, fontSize: Math.round(11 * D) + 'px', fontStyle: '700', color: boss ? '#c0392b' : '#6a7186' }).setOrigin(0.5));
        } else if (isCur) {
          k.add(this.add.text(px + pw / 2, it.y - ph * 0.13, 'OYNA ▶', { fontFamily: FONT, fontSize: Math.round(ph * 0.32) + 'px', fontStyle: '700', color: tc }).setOrigin(0.5));
          k.add(this.add.text(px + pw / 2, it.y + ph * 0.25, BOSS[n] ? '☠ ' + BOSS[n].name : `⏱ ${L.time} sn`, { fontFamily: FONT, fontSize: Math.round(ph * (BOSS[n] ? 0.18 : 0.22)) + 'px', fontStyle: '700', color: tc }).setOrigin(0.5));
        } else if (BOSS[n]) {
          // patron: adı plakada
          k.add(this.add.text(px + pw / 2, it.y - ph * 0.02, '☠ PATRON', { fontFamily: FONT, fontSize: Math.round(ph * 0.24) + 'px', fontStyle: '700', color: '#ff8a7c' }).setOrigin(0.5));
          k.add(this.add.text(px + pw / 2, it.y + ph * 0.28, BOSS[n].name, { fontFamily: FONT, fontSize: Math.round(ph * 0.18) + 'px', fontStyle: '700', color: '#ffd0c8' }).setOrigin(0.5));
        } else {
          // kilitli: kitteki makinelerin küçük siluetleri ve levelin mekanikleri (merak uyandırsın)
          const kit = ['crank', 'press', 'mint', 'fan'].filter(t => L.kit[t]), ms = Math.min(20 * D, (pw - 16 * D) / Math.max(4, kit.length) * 0.85);
          const my = it.y - ph * 0.1 + (boss ? 3 * D : 0);
          kit.forEach((t, i) => { const m = drawMachine(this, t, ms, false).setPosition(px + pw / 2 + (i - (kit.length - 1) / 2) * ms * 1.25, my).setAlpha(0.75); k.add(m); });
          const ic = [L.order && '📋', L.race && '🏁', L.steam && '💨', L.gold && '✨'].filter(Boolean).join(' ');
          k.add(this.add.text(px + pw / 2, it.y + ph * 0.3, ic ? ic + `  ⏱${L.time}` : `⏱ ${L.time} sn`, { fontFamily: FONT, fontSize: Math.round(ph * 0.2) + 'px', fontStyle: '700', color: tc }).setOrigin(0.5));
        }
        // bant üstünde dişli düğüm: numara ortada
        const nr = railW * (BOSS[n] ? 1.0 : 0.78);
        const ncol = isCur ? 0xffd84a : done ? 0x5fd38a : boss ? 0xb04038 : 0x6a7088, ndk = isCur ? 0x9a7424 : done ? 0x2e8a52 : boss ? 0x6a1a14 : 0x3a3f55;
        const node = this.add.container(cx, it.y);
        const ng = this.add.graphics();
        ng.fillStyle(ndk, 1); for (let i = 0; i < 10; i++) { const an = i * Math.PI / 5; ng.fillCircle(Math.cos(an) * nr, Math.sin(an) * nr + 3 * D, nr * 0.26); } ng.fillCircle(0, 3 * D, nr * 0.95);
        ng.fillStyle(ncol, 1); for (let i = 0; i < 10; i++) { const an = i * Math.PI / 5; ng.fillCircle(Math.cos(an) * nr, Math.sin(an) * nr, nr * 0.26); } ng.fillCircle(0, 0, nr * 0.95);
        ng.fillStyle(ndk, 1).fillCircle(0, 0, nr * 0.7);
        ng.fillStyle(0xffffff, isCur ? 1 : done ? 0.95 : 0.25).fillCircle(0, 0, nr * 0.62);
        node.add(ng);
        node.add(this.add.text(0, 0, done ? '✓' : `${n + 1}`, { fontFamily: FONT, fontSize: Math.round(nr * (done ? 0.75 : 0.62)) + 'px', fontStyle: '700', color: isCur ? '#6e3518' : done ? '#2e8a52' : '#c9cde0' }).setOrigin(0.5));
        if (!done && !isCur && !TEST) node.add(this.add.text(nr * 0.7, -nr * 0.7, '🔒', { fontFamily: FONT, fontSize: Math.round(nr * 0.5) + 'px' }).setOrigin(0.5));
        if (BOSS[n]) {
          const sk = this.add.graphics(); sk.fillStyle(0x6a1a14, 1).fillCircle(0, -nr * 1.05 + 2 * D, nr * 0.36); sk.fillStyle(0xe0564a, 1).fillCircle(0, -nr * 1.05, nr * 0.36);
          sk.lineStyle(2 * D, 0xffffff, 1).strokeCircle(0, -nr * 1.05, nr * 0.36);
          node.add([sk, this.add.text(0, -nr * 1.05, '☠', { fontFamily: FONT, fontSize: Math.round(nr * 0.45) + 'px', color: '#ffffff' }).setOrigin(0.5)]);
        }
        k.add(node);
        if (isCur) {
          // şu anki level: ışık halkası, dönen dişli, Nuri'nin işaret oku
          const halo = this.add.circle(cx, it.y, nr * 1.6, 0xffd84a, 0.25); k.addAt(halo, k.list.indexOf(node));
          this.tweens.add({ targets: halo, scale: { from: 0.9, to: 1.35 }, alpha: { from: 0.45, to: 0 }, duration: 1100, repeat: -1 });
          this.tweens.add({ targets: ng, angle: 360, duration: 6000, repeat: -1 });
          this.tweens.add({ targets: node, scale: { from: 1, to: 1.1 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
          const pin = this.add.graphics().setPosition(cx, it.y - nr * 1.9);
          pin.fillStyle(0x8a2a22, 1).fillCircle(0, 2 * D, 14 * D); pin.fillStyle(0xe0564a, 1).fillCircle(0, 0, 14 * D).fillTriangle(-10 * D, 8 * D, 10 * D, 8 * D, 0, 24 * D);
          pin.fillStyle(0xffffff, 1).fillCircle(0, 0, 6 * D);
          k.add(pin);
          this.tweens.add({ targets: pin, y: pin.y - 8 * D, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        }
        // her 5 levelde hurda sandığı
        if ((n + 1) % 5 === 0) {
          const rx = left ? cx + railW / 2 + 52 * D : cx - railW / 2 - 52 * D;
          const got = (META.stars[n] || 0) > 0, cw2 = 46 * D, ch2 = 34 * D;
          g.fillStyle(0x000000, 0.35).fillRoundedRect(rx - cw2 / 2, it.y - ch2 / 2 + 4 * D, cw2, ch2, 6 * D);
          g.fillStyle(got ? 0x2e8a52 : 0x7a4520, 1).fillRoundedRect(rx - cw2 / 2, it.y - ch2 / 2, cw2, ch2, 6 * D);
          g.fillStyle(got ? 0x5fd38a : 0xb8733a, 1).fillRoundedRect(rx - cw2 / 2 + 3 * D, it.y - ch2 / 2 + 3 * D, cw2 - 6 * D, ch2 * 0.35, 4 * D);
          g.fillStyle(0xe0b450, 1).fillRect(rx - cw2 / 2, it.y - 2 * D, cw2, 4 * D).fillRoundedRect(rx - 5 * D, it.y - 5 * D, 10 * D, 10 * D, 2 * D);
          k.add(this.add.text(rx, it.y - ch2 / 2 - 2 * D, '🔩', { fontFamily: FONT, fontSize: Math.round(16 * D) + 'px' }).setOrigin(0.5, 1));
          const lb = got ? 'alındı' : '+5';
          g.fillStyle(0x1a1030, 0.85).fillRoundedRect(rx - 22 * D, it.y + ch2 / 2 + 3 * D, 44 * D, 18 * D, 9 * D);
          k.add(this.add.text(rx, it.y + ch2 / 2 + 12 * D, lb, { fontFamily: FONT, fontSize: Math.round(11 * D) + 'px', fontStyle: '700', color: '#ffe3a8' }).setOrigin(0.5));
        }
        if (isCur || done || TEST) {
          const hit = this.add.rectangle(left ? px + pw / 2 + 20 * D : px + pw / 2 - 20 * D, it.y, pw + railW + 50 * D, ph + 24 * D, 0, 0).setInteractive();
          hit.on('pointerup', () => { if (!this.drag || !this.drag.moved) this.play(n); });
          k.add(hit);
        }
      }
    });
    // kaydırma
    const mask = this.make.graphics({ add: false } as any); mask.fillStyle(0xffffff).fillRect(0, top, W, view);
    k.setMask(mask.createGeometryMask());
    this.scrollBox = { k, base: bottom - 34 * D, min: 0, max: Math.max(0, contentH - view + 34 * D) };
    // başlık: görünen bölgenin adı ve yıldızları
    this.mapView = { segs, mid: top + view / 2, area: -1 };
    this.hdrT.forEach(t => t.setFontSize(Math.round(Math.min(hh * 0.3, W * 0.055))));
    k.y = this.scrollBox.base;
    // açılışta şu anki leveli ortala
    const target = curItem ? -curItem.y - view * 0.45 : 0;
    this.setScroll(Phaser.Math.Clamp(target, 0, this.scrollBox.max));
  }

  setScroll(v) {
    const b = this.scrollBox; if (!b) return;
    this.scrollY = Phaser.Math.Clamp(v, b.min, b.max);
    b.k.y = b.base + this.scrollY;
    const mv = this.mapView;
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
    let y = this.header('Dükkan') + 16 * D;
    const fs = Math.round(Math.min(W * 0.04, 16 * D)), fsS = Math.round(fs * 0.86);
    y = this.scrapChip(y);
    this.add.text(W / 2, y, 'Level geçtikçe hurda kazanırsın. Yükseltmeler kalıcıdır.', { fontFamily: FONT, fontSize: fsS + 'px', fontStyle: '500', color: '#c9bde8', align: 'center', wordWrap: { width: W - pad * 2 } }).setOrigin(0.5, 0);
    y += fs * 2.2;
    const g = this.add.graphics();
    const keys = Object.keys(UPG), gap = 12 * D;
    const rh = Math.min(96 * D, (H - this.barH - y - 16 * D - gap * (keys.length - 1)) / keys.length);
    keys.forEach(key => {
      const u = UPG[key], lv = META.lv[key], max = u.cost.length, full = lv >= max;
      g.fillStyle(0x000000, 0.35).fillRoundedRect(pad, y + 5 * D, W - pad * 2, rh, 18 * D);
      g.fillStyle(0x3a2760, 1).fillRoundedRect(pad, y, W - pad * 2, rh, 18 * D);
      g.lineStyle(2.5 * D, full ? 0x5fd38a : 0xe0b450, 1).strokeRoundedRect(pad, y, W - pad * 2, rh, 18 * D);
      const ir = rh * 0.3;
      g.fillStyle(0x1a1030, 1).fillCircle(pad + 14 * D + ir, y + rh / 2, ir);
      this.add.text(pad + 14 * D + ir, y + rh / 2, ({ money: '🐷', place: '➕', shield: '🛡', offer: '🏪' })[key] || '⚙', { fontFamily: FONT, fontSize: Math.round(ir * 1.0) + 'px' }).setOrigin(0.5);
      const tx = pad + 28 * D + ir * 2;
      this.add.text(tx, y + rh * 0.3, u.name + '  ' + '●'.repeat(lv) + '○'.repeat(max - lv), { fontFamily: FONT, fontSize: fs + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0, 0.5);
      const bw = Math.min(100 * D, W * 0.25), bx = W - pad - 12 * D - bw / 2;
      this.add.text(tx, y + rh * 0.66, u.desc, { fontFamily: FONT, fontSize: fsS + 'px', fontStyle: '500', color: '#c9bde8', wordWrap: { width: bx - bw / 2 - tx - 8 * D } }).setOrigin(0, 0.5);
      if (full) this.add.text(bx, y + rh / 2, 'Tam ✓', { fontFamily: FONT, fontSize: fs + 'px', fontStyle: '700', color: '#7fe3a5' }).setOrigin(0.5);
      else {
        const c = u.cost[lv], can = META.scrap >= c;
        makeButton(this, bx, y + rh / 2, bw, Math.min(44 * D, rh * 0.5), `${c} 🔩`, can ? BTN_GO : BTN_OFF, () => this.buyUpg(key));
      }
      y += rh + gap;
    });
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
    if (META.scrap < u.cost[lv]) { this.cameras.main.shake(80, 0.004); sfx.bad(); return; }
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
      if (META.scrap < e.cost) { this.cameras.main.shake(80, 0.004); sfx.bad(); return; }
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
    this.add.text(W / 2, y + th * 0.36, `★ ${this.totalStars()} / ${LEVELS.length * 3}`, { fontFamily: FONT, fontSize: Math.round(th * 0.34) + 'px', fontStyle: '700', color: '#2a1a05' }).setOrigin(0.5);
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
      }
      y += rh + 12 * D;
    });
    this.add.text(W / 2, y + 10 * D, 'Dünya sıralaması mağaza sürümünde gelecek.', { fontFamily: FONT, fontSize: fsS + 'px', fontStyle: '500', color: '#9c8cc8', align: 'center', wordWrap: { width: W - pad * 2 } }).setOrigin(0.5, 0);
  }
}
