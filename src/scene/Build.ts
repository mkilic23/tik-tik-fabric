import { LEVELS, RES_SYM, goalText, taskState, taskText } from '../data/levels';
import Phaser from 'phaser';
import { enterLevel } from '../update';
import { assetImage } from '../assets';
import { animMachines, prepAnim } from './motion';
import { levelQuit } from '../analytics';
import { SET, buzz, saveSet, sfx } from '../audio';
import { Music } from '../music';
import { MACHINES, ORDER, TILES } from '../data/machines';
import { BOSS, PROD, RULES, SHOP, VENT_FROM } from '../data/rules';
import { STORY } from '../data/story';
import { AREAS } from '../data/areas';
import { alertCard, artHeart, artRestart, panoFrame } from '../alert';
import { BTN_BRASS, BTN_GO, badge, drawGear, drawMachine, drawTaskStar, failMark, paintStar, a11yIcon, makeButton, rivet, roundBg, setToggles, taskIcon } from '../draw';
import { CHAIN_LV, ICE_LV, STEAM_SPOTS } from '../data/levels';
import { META, levelRef, levelTime, restoreStart, saveMeta, saveRun, state } from '../state';
import { C, COLS, D, FONT, FS, PAL, ROWS, T, THEMES, UI } from '../theme';
import { modCard, modIcon } from './modart';
import { BilgiPart } from './bilgi';
import { SHIFT, SimCore, isCold, mixin } from '../sim/core';
import { ShopPart } from './shop';
import { FlowPart } from './flow';
import { PlacementPart } from './placement';
import { HeatPart } from './heat';
import { DialogPart } from './dialog';
import { MinigamePart } from './minigames';
import { EgitimPart } from './egitim';
import { BADGE_LV, BadgeIntroPart, PreviewPart } from './preview';
import { AutoPart } from './auto';
import { FusePart } from './fuse';
import { WallPart } from './wall';
import { ShiftPart } from './shift';
import { IcePart } from './ice';
import { RailPart } from './rail';
import { DailyPart } from './daily';
import { gridStyle, hasPlates, plate, stud } from './gridart';
import { WrenchPart, wrenchSide } from './wrench';
import { drawHall } from './hallbg';
import { button as uiButton, icon as uiIcon, ribbon as uiRibbon, roundBtn as uiRoundBtn, tip as uiTip, txt as uiTxt } from '../ui';
import { ContPart } from './cont';
import { CYAN, drawCalendar } from './dailyui';
import { dayLabel, monthShort } from '../data/daily';
import { yazi } from '../dil';

const WIN = { x: 0.11, y: 0.46, w: 0.79, h: 0.41 }, CHIM = { x: 0.09, y: 0.075, w: 0.155, h: 0.265 };
const CHIP_TXT = '#fff4df';   // görev çipinin zemini iki temada da koyu: yazı hep krem
export class Build extends Phaser.Scene {
  [key: string]: any;

  constructor() { super('build'); }

  create() {
    enterLevel();
    Music.play(state.phase === 'run' ? 'run' : 'build', LEVELS[state.round].area);
    const W = this.scale.width, H = this.scale.height;
    this.W = W; this.H = H;
    // level penceresinde seçilen güçlendiriciler
    const bp = state.boostPick;
    if (bp && state.phase === 'build') {
      if (bp.cool) state.boostCool = true;
      if (bp.cash) state.res.money += 5;
      if (bp.time) state.timeBonus = 15;
      state.boostPick = null;
      saveRun();
    }
    this.contH = null; this.contT = 0; this.ventPk = null;
    this.setPanel = null; this.dialog = null; this.mg = null; this.mgLast = null; this.wrFly = false; this.shop = null; this.meta = null; this.choice = null; this.resultBox = null; this.boomed = false; this.pickMod = null; this.lastP = undefined; this.kitWarned = false; this.pendingInfo = false; this.pending = null; this.popW = null; this.egReset(); // sahne yeniden başlarken eski durum kalmasın

    // uygulama arka plana geçince (arama, sekme değişimi) koşu kendiliğinden duraklar
    const onHide = () => { if (document.hidden && state.phase === 'run' && !this.dialog && !this.resultBox && !this.choice) this.openGameSettings(); };
    document.addEventListener('visibilitychange', onHide);
    this.events.once('shutdown', () => document.removeEventListener('visibilitychange', onHide));
    // geri tuşu (web: history; ileride Capacitor backButton aynı onBack'i çağırır)
    this.alert = null;
    try { history.pushState({ tt: 1 }, ''); } catch (e) { /* yok */ }
    const onPop = () => { try { history.pushState({ tt: 1 }, ''); } catch (e) { /* yok */ } this.onBack(); };
    window.addEventListener('popstate', onPop);
    (window as any).__back = () => this.onBack();
    this.events.once('shutdown', () => window.removeEventListener('popstate', onPop));
    const pad = 16 * D;
    this.pad = pad;
    const trayH = Math.min(H * 0.175, 140 * D);
    const topH = Math.min(H * 0.19, 146 * D);
    this.topH = topH;
    // ızgara: levelin şekline göre (en fazla 6x6); üstte bilgi kartına yer kalır, kareler çok büyümez
    const LV0 = LEVELS[state.round];
    this.gcols = LV0.cols; this.grows = LV0.rows;
    const bnH = Math.min(84 * D, H * 0.11);
    // L5'ten sonra Başlat'ın üstündeki tahmin çubuğuna yer aç (ızgara biraz yukarı)
    const estRoom = state.help && state.help[state.round] ? 20 * D : 0;   // sadece yardım modunda "Hepsini koy" için yer
    const gridTop = topH + bnH + 14 * D, availH = H - gridTop - trayH - pad - estRoom;
    this.cell = Math.floor(Math.min((W - pad * 2) / this.gcols, availH / this.grows, 100 * D));
    this.st = state;   // kural çekirdeği (sim/core.ts) bu durumu okur ve değiştirir
    this.gx = Math.round((W - this.cell * this.gcols) / 2);
    this.gy = Math.round(gridTop + Math.max(0, availH - this.cell * this.grows));   // ızgara tepsinin hemen üstünde; boşluk üstte kalır

    // 🏭 açık tonlu fabrika salonu (bir kez RT'ye basılır); ızgara önde koyu ve net
    const LVb = LEVELS[state.round];
    const hall = drawHall(this, W, H, LVb.area, { hard: !!(LVb.hard || BOSS[state.round]), daily: !!LVb.daily, grid: { x: this.gx - 8 * D, y: this.gy - 8 * D, w: this.cell * this.gcols + 16 * D, h: this.cell * this.grows + 16 * D } });
    this.hallRT = hall.rt;

    if (!this.textures.exists('spark')) {
      const t = this.make.graphics({ add: false } as any);
      t.fillStyle(0xffffff, 1).fillCircle(8, 8, 8);
      t.generateTexture('spark', 16, 16); t.destroy();
    }
    this.sparks = this.add.particles(0, 0, 'spark', {
      speed: { min: 80 * D, max: 260 * D }, angle: { min: 200, max: 340 }, lifespan: 450,
      scale: { start: 0.32 * D, end: 0 }, tint: [C.spark, C.brassHi, 0xffc23d], gravityY: 700 * D,
      blendMode: 'ADD', emitting: false,
    }).setDepth(50);

    this.buildHud();
    this.dangerG = this.add.graphics().setDepth(85);   // kenar parıltısı mini oyun panelinin üstünde

    this.gridG = this.add.graphics(); this.tileK = null; this.tileBg = null; this.cellBg = null; this.shiftV = null; this.shiftKey = ''; this.iceV = []; this.iceAt = 0; this.iceHov = null; this.iceHovI = -1; this.fixV = []; this.fixT = 0; this.rails = null; this.railHov = null; this.railHovKey = ''; this.autoG = null; this.tileHint = null; this.shieldK = null; this.shieldN = -1; this.fuseSnow = null;
    this.hl = this.add.graphics().setDepth(5);
    this.linkG = this.add.graphics().setDepth(6);
    this.portL = this.add.graphics().setDepth(28);
    // 💨 buhar sızıntıları: level başında (kurulumda) boş karelere konur
    this.steamG = this.add.graphics().setDepth(5); this.steamIms = {};
    if (this.setupSteam()) saveRun();
    this.goldG = this.add.graphics().setDepth(9).setBlendMode('ADD');   // altın saat parıltısı (makinelerin altında)
    this.goldR = this.add.graphics().setDepth(29);                      // altın saat süre halkası
    this.cells = new Array(COLS * ROWS).fill(null);
    this.drawGrid(); this.drawFixed();

    // alt tepsi
    const trayY = H - trayH;
    this.trayTop = trayY;
    // 🪵 tezgâh: bölgenin koyu tonu, üstte 6D pirinç şerit + 2D açık çizgi, çok hafif ahşap/metal doku
    const tray = this.add.graphics(), LT = LEVELS[state.round];
    const benchC = LT.daily ? 0x1f4a4a : (LT.hard || BOSS[state.round]) ? 0x4a1a24 : (AREAS[LT.area] || AREAS[0]).bench;
    tray.fillStyle(0x000000, 0.25).fillRect(0, trayY - 6 * D, W, 6 * D);
    tray.fillStyle(benchC, 1).fillRect(0, trayY, W, trayH);
    tray.lineStyle(1.5 * D, 0xffffff, 0.06);
    if (LT.area === 1 && !LT.daily) for (let x = 0; x < W; x += 72 * D) { tray.strokeRect(x + 4 * D, trayY + 12 * D, 64 * D, trayH - 16 * D); }
    else for (let y = trayY + 14 * D, i = 0; y < H; y += 9 * D, i++) tray.lineBetween(0, y + (i % 3) * D, W, y - (i % 2) * D);
    tray.fillStyle(UI.brass, 1).fillRect(0, trayY, W, 6 * D);
    tray.fillStyle(UI.brassLo, 1).fillRect(0, trayY + 4 * D, W, 2 * D);
    tray.fillStyle(0xffffff, 0.25).fillRect(0, trayY + 6 * D, W, 2 * D);

    const rowH = Math.min(trayH * 0.3, 48 * D);
    this.slotTop = trayY + rowH + 6 * D;
    this.hint = this.add.text(pad, trayY + rowH / 2 + 4 * D, '', {
      fontFamily: FONT, fontSize: Math.round(Math.min(W * 0.05, 21 * D)) + 'px', fontStyle: '700', color: T.hud,
    }).setOrigin(0, 0.5).setPosition(pad + 10 * D, trayY + rowH / 2 + 4 * D);
    roundBg(this, this.hint, state.theme === 'light' ? 0xf3d9bd : 0x141b44, 1, 10 * D, 5 * D);
    this.hint.setVisible(false);   // eski hap; yerini görev çipi aldı
    this.makeTaskChip(pad, trayY + rowH / 2 + 4 * D);
    this.modRow = { x: pad, y: trayY + rowH / 2 + 4 * D, h: rowH * 0.72 };
    this.modChips = null;
    const bw = Math.min(W * 0.38, 170 * D), bh = rowH * 0.82;
    this.goBtn = uiButton(this, SET.left ? pad + bw / 2 : W - pad - bw / 2, trayY + rowH / 2 + 4 * D, bw, bh, yazi('kurulum.baslat'), 'go', () => this.startRound());
    this.goBh = bh; this.dragB = null; this.bondG = null; this.est = null; this.helpBtn = null; this.helpK = null; this.bi = null;
    this.makeEstBar();

    // ❄ Soğut: koşu sırasında Başlat'ın yerinde, güçlendirici düğmesi + fiyat rozeti
    // ❄ ve 🔧: aynı boyda 56D yuvarlak Kart-düğme, sağ üstte sayı/fiyat hapı
    const rb = 56 * D;
    this.ventBtn = uiRoundBtn(this, SET.left ? pad + rb / 2 + 4 * D : W - pad - rb / 2 - 4 * D, trayY + rowH / 2 + 8 * D, rb, 'snow', () => this.vent());
    this.ventBtn.setDepth(6);
    this.makeWrenchBtn(this.ventBtn.x + wrenchSide() * (rb + 16 * D), this.ventBtn.y, rb / 2);

    // tepsi: sadece makine resmi ve kaç tane kaldığı (isim ve tarif basılı tutunca)
    const LK = LEVELS[state.round].kit, kitTypes = ORDER.filter(t => (LK[t] || 0) > 0 || (t === 'fan' && META.lv.place > 0) || state.grid.some((x, i) => x === t && !this.isFixed(i)));
    const slotW = (W - pad * 2) / Math.max(3, kitTypes.length);
    const slotH = H - this.slotTop;
    const icon = Math.min(slotW * 0.6, slotH * 0.62, (W - pad * 2) / 4 * 0.6);
    const x0 = W / 2 - slotW * kitTypes.length / 2 - pad;
    this.slots = kitTypes.map((type, i) => {
      const x = x0 + pad + slotW * i + slotW / 2;
      const y = this.slotTop + slotH * 0.46;
      const vis = drawMachine(this, type, icon).setPosition(x, y);
      const name = this.add.text(x, y, '').setVisible(false), recipe = name;
      const ring = this.add.graphics().setPosition(x, y).setDepth(4).setVisible(false);
      ring.lineStyle(3 * D, 0x5fd38a, 1).strokeCircle(0, 0, icon * 0.68);
      this.tweens.add({ targets: ring, scale: { from: 0.9, to: 1.12 }, alpha: { from: 1, to: 0.3 }, duration: 600, yoyo: true, repeat: -1 });
      const cnt = badge(this, x + icon * 0.5, y - icon * 0.42, '', Math.min(W * 0.04, 16 * D), UI.ink).setDepth(5);
      return { type, x, y, r: slotW / 2, vis, name, recipe, ring, cnt };
    });

    this.trashBg = this.add.rectangle(0, trayY, W, trayH, 0x3a1d22, 0.94).setOrigin(0).setDepth(19).setVisible(false);
    this.trashText = this.add.text(W / 2, trayY + trayH / 2, yazi('kurulum.kaldir'), {
      fontFamily: FONT, fontSize: Math.round(Math.min(W * 0.044, 18 * D)) + 'px', fontStyle: '700', color: '#ffb3ab',
    }).setOrigin(0.5).setDepth(20).setVisible(false);

    // bilgi kartı (makine açıklaması ve öğretici)
    // bilgi kartı ızgaranın üstünde durur: alt sıradaki makineleri kapatmaz
    this.banner = this.add.container(pad, 0).setDepth(40).setVisible(false);   // içi ve yeri: bilgi.ts
    this.goRing = this.add.graphics().setDepth(4).setVisible(false);
    this.goRing.lineStyle(3 * D, 0x5fd38a, 1).strokeRoundedRect(this.goBtn.x - this.goBtn.width / 2 - 6 * D, this.goBtn.y - this.goBtn.height / 2 - 6 * D, this.goBtn.width + 12 * D, this.goBtn.height + 12 * D, this.goBtn.height / 2 + 6 * D);
    this.tweens.add({ targets: this.goRing, alpha: { from: 1, to: 0.2 }, duration: 600, yoyo: true, repeat: -1 });

    state.grid.forEach((t, i) => { if (t) this.spawnCell(i, t, false); });

    this.drag = null;
    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);
    this.scale.once('resize', () => this.scene.restart());

    // patlama geri sayımı
    this.countText = this.add.text(this.fac.x + this.fac.w / 2, this.fac.y + this.fac.h * 0.62, '', { fontFamily: FONT, fontSize: Math.round(this.fac.h * 0.62) + 'px', fontStyle: '700', color: '#ffe3a8', stroke: '#7a1a12', strokeThickness: 7 * D }).setOrigin(0.5).setDepth(110).setVisible(false);

    this.refreshPhase();
    if (state.phase === 'build') state.time = levelTime();
    if (state.enterFx) { state.enterFx = false; this.playEnterFx(() => this.enterLevel()); }
    else this.enterLevel();
    (window as any).__scene = this; // test ve hata ayıklama için
  }

  // haritadan ya da yeniden kurulumdan sonra levele gir: sonuç, giriş konuşması ya da dükkan
  enterLevel() {
    this.steamAt = this.time.now + 2700;
    if (state.phase === 'end' || state.phase === 'boom') { this.showResult(); return; }
    const n = state.round + 1;
    if (state.needIntro && state.round === 0) {
      // ekran yeniden kurulursa (döndürme) konuşma baştan gösterilir; bitince bir daha çıkmaz
      this.showDialog(META.seenIntro ? STORY.again : STORY.intro, () => { state.needIntro = false; META.seenIntro = true; saveMeta(); if (state.shopOpen) this.openShop(); }, { who: 'nuri', guest: true });   // intro hep Nuri'den (konuk balonu)
      return;
    }
    if (state.storyLines && state.storyLines.length) { const ln = state.storyLines; state.storyLines = null; this.showDialog(ln, () => this.enterLevel()); return; }
    if (state.retry) this.popWord(yazi('kosu.tekrar'), '#ffffff', '#2e8a52', 700);
    else if (LEVELS[state.round].daily) this.popWord(yazi('kosu.vardiya'), '#ffffff', '#1f5a5a', 700);
    else this.popWord(yazi('kosu.level', { n }), '#ffffff', '#2e8a52', 700);
    state.retry = false;
    this.startBadgeIntro(); this.wallSetup();
    if (!this.bi) this.tileIntro();
  }

  // menüden gelişte: mor perde ve logo, sonra daire açılır; patron levelinde ZOR LEVEL rozeti
  playEnterFx(done) {
    const W = this.W, H = this.H, cx = W / 2, cy = H / 2, Rmax = Math.hypot(W, H) / 2 + 20 * D;
    const iris = this.add.graphics().setDepth(400), o = { r: 0 };
    const draw = () => { iris.clear(); const th = Rmax * 2; iris.lineStyle(th, 0x5b2a9a, 1).strokeCircle(cx, cy, o.r + th / 2); };
    draw();
    const r = Math.min(W, H) * 0.14;
    const logo = this.add.graphics().setDepth(401).setPosition(cx, cy);
    logo.fillStyle(0xe0a26a, 1);
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; logo.fillCircle(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1, r * 0.3); }
    logo.fillCircle(0, 0, r); logo.fillStyle(0x1b2238, 1).fillCircle(0, 0, r * 0.62);
    const star = this.add.star(cx, cy, 5, r * 0.22, r * 0.5, 0xffd84a).setDepth(402);
    logo.setAngle(90);
    this.tweens.add({ targets: [logo, star], scale: 0, duration: 260, delay: 120, ease: 'Back.in' });
    this.tweens.add({ targets: o, r: Rmax, duration: 480, delay: 280, ease: 'Cubic.out', onUpdate: draw, onComplete: () => {
      iris.destroy(); logo.destroy(); star.destroy();
      if (!BOSS[state.round] && !LEVELS[state.round].hard) { done(); return; }
      // patron leveli uyarısı
      const k = this.add.container(cx, this.gy + this.cell * this.grows / 2).setDepth(390);
      const g = this.add.graphics();
      const s = Math.min(W * 0.26, 110 * D);
      g.fillStyle(0x9a7424, 1).fillCircle(0, 4 * D, s * 0.55); g.fillStyle(0xffd84a, 1).fillCircle(0, 0, s * 0.55);
      const st = this.add.star(0, -s * 0.05, 8, s * 0.42, s * 0.62, 0xffb020);
      const sk = uiIcon(this, 'skull', s * 0.6).setPosition(0, -s * 0.05);
      const t1 = this.add.text(0, s * 0.65, yazi('kosu.zorLevel'), { fontFamily: FONT, fontSize: Math.round(s * 0.36) + 'px', fontStyle: '700', color: '#ffffff', stroke: '#8a1a14', strokeThickness: 8 * D }).setOrigin(0.5);
      k.add([st, g, sk, t1]);
      const dim = this.add.rectangle(0, 0, W, H, 0x5a0a10, 0.45).setOrigin(0).setDepth(389);
      k.setScale(0);
      sfx.boss(); buzz([60, 40, 60]);
      this.tweens.add({ targets: k, scale: 1, duration: 300, ease: 'Back.out' });
      this.tweens.add({ targets: st, angle: 45, duration: 1200 });
      this.tweens.add({ targets: [k, dim], alpha: 0, delay: 1300, duration: 300, onComplete: () => { k.destroy(); dim.destroy(); done(); } });
    } });
  }

  // hedef tamam ama görev sürüyor: oyun durur, oyuncu seçer
  askContinue(ts) {
    const W = this.W, H = this.H;
    const k = this.add.container(0, 0).setDepth(110);
    const dim = this.add.rectangle(0, 0, W, H, 0x05070d, 0.6).setOrigin(0).setInteractive();
    const cw = Math.min(W - this.pad * 2, 340 * D), ch = cw * 0.78, cx = W / 2, cy = this.gy + this.cell * this.grows / 2;
    const g = this.add.graphics();
    panoFrame(g, cx - cw / 2, cy - ch / 2, cw, ch);
    const fs = Math.round(cw * 0.06);
    const t1 = uiRibbon(this, cx, cy - ch / 2, cw * 0.8, yazi('hedefTamam.baslik'), 56 * D, UI.go, UI.goLo, FS.h);
    const t2 = this.add.text(cx, cy - ch * 0.14, `★ ${taskText(LEVELS[state.round].task)}\n${ts.prog}`, { fontFamily: FONT, fontSize: fs + 'px', fontStyle: '700', color: '#ffe3a8', align: 'center', lineSpacing: 4 * D, wordWrap: { width: cw - 30 * D } }).setOrigin(0.5);
    const t3 = this.add.text(cx, cy + ch * 0.06, yazi('hedefTamam.bilgi'), { fontFamily: FONT, fontSize: Math.round(fs * 0.72) + 'px', fontStyle: '500', color: C.dim, align: 'center', wordWrap: { width: cw - 36 * D } }).setOrigin(0.5);
    const bw = (cw - 40 * D) / 2, bh = Math.min(50 * D, ch * 0.2), by = cy + ch * 0.32;
    const go = makeButton(this, cx - bw / 2 - 6 * D, by, bw, bh, yazi('hedefTamam.devam'), BTN_GO, () => { state.keepGoing = true; k.destroy(); this.choice = null; sfx.pick(); });
    const end = makeButton(this, cx + bw / 2 + 6 * D, by, bw, bh, yazi('hedefTamam.bitir'), BTN_BRASS, () => { state.keepGoing = false; k.destroy(); this.choice = null; this.finishEarly(); });
    k.add([dim, g, t1, t2, t3, go, end]);
    this.choice = k;
    sfx.ask(); buzz(20);
  }

  toggleTheme() {
    if (this.mg || this.dialog || this.drag) return;
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    Object.assign(T, THEMES[state.theme]);
    try { localStorage.setItem('tiktik-theme', state.theme); } catch (e) {}
    sfx.tap();
    this.scene.restart();
  }
  // ---------- üst bilgi ----------
  factoryPts(x0, y0, fw, fh) {
    // testere dişi çatılı fabrika silueti + baca
    const x1 = x0 + fw, y1 = y0 + fh, by = y0 + fh * 0.45, th = fh * 0.2, tw = fw / 3;
    const cx0 = x0 + fw * 0.07, cx1 = x0 + fw * 0.22;
    const slope = (x) => by - th * (1 - (x - x0) / tw);
    return [[x0, y1], [x0, by - th], [cx0, slope(cx0)], [cx0, y0], [cx1, y0], [cx1, slope(cx1)],
      [x0 + tw, by], [x0 + tw, by - th], [x0 + 2 * tw, by], [x0 + 2 * tw, by - th], [x1, by], [x1, y1]]
      .map(([x, y]) => new Phaser.Math.Vector2(x, y));
  }
  buildHud() {
    // üst HUD (sade v2): [⚙] [Lv kalkanı]  ( SÜRE 92D )  [kazan]  /  [✦ hedef çubuğu ........ 🏁] [💎]
    const W = this.W, pad = this.pad, topH = this.topH, LV = LEVELS[state.round];
    const fs = Math.round(Math.min(W * 0.042, 17 * D));
    const tD = Math.min(92 * D, topH * 0.63), row1 = 8 * D + tD / 2;
    // kazan (sağ): yükseklik sayaçla dengeli
    const fh = tD, fw = Math.min(W * 0.2, fh * 0.92);
    const fx = W - pad - fw, fy = row1 - fh / 2;
    const facIm = assetImage(this, 'hud_boiler', 1);
    this.fac = { x: fx, y: fy, w: fw, h: fh, im: facIm };
    const pts = this.factoryPts(fx, fy, fw, fh);
    const back = this.add.graphics();
    if (facIm) this.facHoles(back.fillStyle(UI.ink, 1));   // görselin camı ve bacası şeffaf: arkası koyu, su oradan görünür
    else back.fillStyle(0x000000, 0.3).fillPoints(pts.map(p => new Phaser.Math.Vector2(p.x, p.y + 3 * D)), true);
    if (!facIm) back.fillStyle(UI.ink, 1).fillPoints(pts, true);
    this.facFill = this.add.graphics();
    const maskG = this.make.graphics({ add: false } as any);
    maskG.fillStyle(0xffffff, 1); if (facIm) this.facHoles(maskG); else maskG.fillPoints(pts, true);
    const fmask = maskG.createGeometryMask();
    this.facFill.setMask(fmask);
    const line = this.add.graphics();
    if (facIm) facIm.setDisplaySize(fw, fh).setPosition(fx + fw / 2, fy + fh / 2);
    else line.lineStyle(4.5 * D, 0x0b0f1c, 0.9).strokePoints(pts, true).lineStyle(2.5 * D, T.facLine, 1).strokePoints(pts, true);
    this.pLabel = this.add.text(fx + fw / 2 + fs * 0.3, fy + fh * 0.52, '', { fontFamily: FONT, fontSize: Math.round(fs * 0.7) + 'px', fontStyle: '700', color: '#ffe3a8', stroke: '#0b0f1c', strokeThickness: 3 * D }).setOrigin(0.5);
    this.pFlame = uiIcon(this, 'flame', fs * 0.75).setPosition(fx + fw / 2 - fs * 0.3, fy + fh * 0.52).setVisible(false);   // 🔥 çizilmiş alev + sıcak makine sayısı
    this.pMark = this.add.graphics().setDepth(2);
    this.pLine = this.add.graphics().setDepth(2).setMask(fmask);
    this.pText = this.add.text(fx + fw / 2, fy + fh * 0.8, '', { fontFamily: FONT, fontSize: Math.round(fs * 1.05) + 'px', fontStyle: '700', color: '#f6ecdb', stroke: '#0b0f1c', strokeThickness: 5 * D }).setOrigin(0.5).setDepth(3);
    roundBg(this, this.pText, 0x0b0f1c, 0.7, 6 * D, 2 * D);
    const tk = LV.task;
    if (tk.type === 'pressure') {
      const ny = this.facLevel(tk.n / 100);
      this.add.graphics().setDepth(3).fillStyle(0x0b0f1c, 0.8).fillTriangle(fx - 10 * D, ny - 6 * D, fx - 10 * D, ny + 6 * D, fx + 1 * D, ny)
        .fillStyle(0xe0564a, 1).fillTriangle(fx - 8 * D, ny - 4 * D, fx - 8 * D, ny + 4 * D, fx, ny);
    }
    this.chimney = { x: fx + fw * 0.145, y: fy };

    // ⚙ ayarlar: 44D yuvarlak, sol üst
    const gb = 44 * D, mb = this.add.container(pad + gb / 2, 8 * D + gb / 2).setSize(gb, gb).setInteractive();
    const gim = assetImage(this, 'ic_settings', gb);   // kullanıcının ⚙ görseli düğmenin kendisi
    if (gim) mb.add([this.add.graphics().fillStyle(0x000000, 0.28).fillEllipse(0, gb * 0.44, gb * 0.8, gb * 0.18), gim]);
    else {
      const mg = this.add.graphics();
      mg.fillStyle(UI.ink, 1).fillCircle(0, 3 * D, gb / 2).fillStyle(UI.panel, 1).fillCircle(0, 0, gb / 2);
      mg.lineStyle(2 * D, UI.brass, 1).strokeCircle(0, 0, gb / 2);
      drawGear(mg, 0, 0, gb * 0.28);
      mb.add(mg);
    }
    mb.on('pointerdown', () => mb.setScale(0.92));
    mb.on('pointerout', () => mb.setScale(1));
    mb.on('pointerup', () => { mb.setScale(1); if (!this.dialog && !this.mg && !this.pickMod && !this.resultBox && !this.choice) this.openGameSettings(); });
    this.mapBtn = mb;
    // Lv kalkanı 56x64D: pirinç kenar, üstte küçük "Lv", altta sayı; zor levelde kırmızı + kafatası; vardiyada camgöbeği + gün
    const hard = !!(BOSS[state.round] || LV.hard), daily = !!LV.daily;
    const sw = 56 * D, sh = 64 * D, sx = pad + gb + 8 * D + sw / 2, sy = row1 + 4 * D;
    const shield = (gg, c, dy = 0) => gg.fillStyle(c, 1).fillPoints([[-sw / 2, -sh / 2], [sw / 2, -sh / 2], [sw / 2, sh * 0.12], [0, sh / 2], [-sw / 2, sh * 0.12]].map(([x, y]) => new Phaser.Math.Vector2(sx + x, sy + y + dy)), true);
    const sg = this.add.graphics();
    const shIm = assetImage(this, hard ? 'hud_level_hard' : daily ? 'hud_level_daily' : 'hud_level', sh * 1.1);
    if (shIm) shIm.setPosition(sx, sy);
    else { shield(sg, UI.ink, 3 * D); shield(sg, UI.brass);
    sg.fillStyle(hard ? UI.hard : daily ? UI.daily : UI.panel, 1).fillPoints([[-sw / 2 + 4 * D, -sh / 2 + 4 * D], [sw / 2 - 4 * D, -sh / 2 + 4 * D], [sw / 2 - 4 * D, sh * 0.1], [0, sh / 2 - 5 * D], [-sw / 2 + 4 * D, sh * 0.1]].map(([x, y]) => new Phaser.Math.Vector2(sx + x, sy + y)), true); }
    if (hard) { const sk = uiIcon(this, 'skull', 16 * D); sk.setPosition(sx, sy - sh * 0.24); }
    else uiTxt(this, sx, sy - sh * 0.24, daily ? monthShort() : yazi('genel.lvTek'), FS.s).setOrigin(0.5);
    this.roundText = uiTxt(this, sx, sy + 2 * D, daily ? String(new Date().getDate()) : String(state.round + 1), 24 * D).setOrigin(0.5);
    if (SET.easy) {   // 🐢 Kolay mod: kalkanın sol üstünde rozet
      const tg = this.add.graphics().setDepth(12); tg.fillStyle(0x0b0f1c, 0.85).fillCircle(sx - sw / 2, sy - sh / 2, 12 * D);
      a11yIcon(this, 'easy', sx - sw / 2, sy - sh / 2, 18 * D).setDepth(12);
    }
    // ⏱ süre sayacı: üst orta 92D daire, kalan süreye göre azalan renkli halka
    const tcx = (sx + sw / 2 + fx) / 2;
    this.tRing = { x: tcx, y: row1, r: tD / 2 };
    const tb = this.add.graphics();
    tb.fillStyle(0x000000, 0.3).fillCircle(tcx, row1 + 4 * D, tD / 2);
    tb.fillStyle(UI.ink, 1).fillCircle(tcx, row1, tD / 2);
    const tIm = assetImage(this, 'hud_timer', tD * 1.04); this.tIm = tIm;
    if (tIm) tIm.setPosition(tcx, row1);
    else tb.fillStyle(0xffffff, 0.08).fillEllipse(tcx, row1 - tD * 0.22, tD * 0.6, tD * 0.22);
    this.tArc = this.add.graphics();
    this.timeText = uiTxt(this, tcx, row1 - 4 * D, '', 34 * D).setOrigin(0.5).setDepth(2);
    const ci = uiIcon(this, 'clock', 16 * D); ci.setPosition(tcx, row1 + tD * 0.27).setDepth(2);
    this.lastSec = null;
    this.energyText = this.add.text(0, 0, '').setVisible(false);

    // hedef çubuğu (ikinci satır, tam genişlik) + 💎 hapı
    const row2 = 8 * D + tD + 10 * D + 14 * D, barH = 28 * D;
    this.moneyText = uiTxt(this, 0, row2, '', FS.l).setOrigin(0.5).setDepth(2);
    const mw = 78 * D, mx = W - pad - mw;
    const mp = this.add.graphics();
    mp.fillStyle(UI.ink, 0.9).fillRoundedRect(mx, row2 - 16 * D, mw, 32 * D, 16 * D);
    this.moneyText.setX(mx + mw / 2);
    const bx = pad + 18 * D, bw = mx - 8 * D - bx - 18 * D;
    this.bar = { x: bx, y: row2 - barH / 2, w: bw, h: barH };
    this.barG = this.add.graphics();
    this.barIcon = uiIcon(this, '✦', 28 * D).setPosition(pad + 12 * D, row2).setDepth(2); this.barSym = '✦';
    uiIcon(this, 'flag', 20 * D).setPosition(bx + bw + 4 * D, row2).setDepth(2);
    this.sparkText = uiTxt(this, bx + bw / 2, row2, '', FS.l).setOrigin(0.5).setDepth(2);
    this.lastRes = {};
  }
  // ⏱ halka: >%50 yeşil, %20-50 sarı, <%20 kırmızı; kurulumda tam dolu
  drawTimeRing() {
    const R = this.tRing; if (!R) return;
    const tot = levelTime(), f = state.phase === 'build' ? 1 : Phaser.Math.Clamp(state.time / tot, 0, 1);
    const col = f > 0.5 ? UI.go : f > 0.2 ? UI.alt : UI.danger, g = this.tArc;
    g.clear();
    g.lineStyle(8 * D, 0x000000, 0.35).strokeCircle(R.x, R.y, R.r - 5 * D);
    if (f > 0) g.lineStyle(8 * D, col, 1).beginPath().arc(R.x, R.y, R.r - 5 * D, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f, false).strokePath();
  }
  updateHud(force) {
    const r = state.res, goal = RULES.goals[state.round];
    const LV = LEVELS[state.round], o = state.phase === 'build' && LV.order ? { step: 0, base: 0 } : state.ord;   // kurulumda siparişin ilk adımı
    const ordStep = LV.order && o && o.step < LV.order.length ? LV.order[o.step] : null;
    const got = state.phase === 'build' ? 0 : this.orderGot();
    const b = this.bar, g = this.barG, f = ordStep ? Math.min(1, got / ordStep.n) : this.goalFrac();
    g.clear();
    g.fillStyle(0x000000, 0.3).fillRoundedRect(b.x, b.y + 3 * D, b.w, b.h, b.h / 2);
    g.fillStyle(UI.ink, 1).fillRoundedRect(b.x, b.y, b.w, b.h, b.h / 2);
    if (f > 0) {
      g.fillStyle(f >= 1 ? 0x5fd38a : 0xe0a72a, 1).fillRoundedRect(b.x, b.y, Math.max(b.h, b.w * f), b.h, b.h / 2);
      g.fillStyle(0xffffff, 0.25).fillRoundedRect(b.x + b.h * 0.3, b.y + b.h * 0.15, Math.max(0, b.w * f - b.h * 0.6), b.h * 0.22, b.h * 0.1);
    }
    g.lineStyle(2 * D, UI.brass, 1).strokeRoundedRect(b.x, b.y, b.w, b.h, b.h / 2);
    // 🏁 Rıza'nın çubuğu: ana çubuğun hemen altında 6D kırmızı
    if (LV.race && state.rival != null) {
      const rf = Math.min(1, state.rival / goal), ry = b.y + b.h + 3 * D, rh = 6 * D;
      g.fillStyle(T.barBg, 1).fillRoundedRect(b.x, ry, b.w, rh, rh / 2);
      if (rf > 0) g.fillStyle(0xe0564a, 1).fillRoundedRect(b.x, ry, Math.max(rh, b.w * rf), rh, rh / 2);
      g.fillStyle(0xffffff, 1).fillTriangle(b.x + b.w * rf, b.y + b.h - 1 * D, b.x + b.w * rf - 4 * D, ry + rh + 5 * D, b.x + b.w * rf + 4 * D, ry + rh + 5 * D);
    }
    // çubuğun içinde sadece sayı; siparişte adım (1/3) + adımın ikonu solda
    const label = ordStep ? `${o.step + 1}/${LV.order.length}   ${Math.min(got, ordStep.n)} / ${ordStep.n}` : LV.order ? '✓' : `${r.spark} / ${goal}`;
    this.sparkText.setText(label);
    if (this.barIcon) {   // sipariş adımının çizilmiş ikonu (değişince yeniden çizilir)
      const sym = ordStep ? RES_SYM[ordStep.res] : '✦';
      if (this.barSym !== sym) { this.barSym = sym; const x = this.barIcon.x, y = this.barIcon.y; this.barIcon.destroy(); this.barIcon = uiIcon(this, sym, 28 * D).setPosition(x, y).setDepth(2); }
    }
    this.energyText.setText(`⚡ ${r.energy}`);
    this.moneyText.setText(`💎 ${r.money}`);
    this.drawTimeRing();
    if (this.ventBtn) this.updateVent();
    if (this.wrB) this.updateWrench();
    const t = Math.ceil(state.time);
    this.timeText.setText(String(state.phase === 'build' ? levelTime() : t));
    // son 10 sn: sayı her saniyede bir kez 1.15→1 (tek seferlik)
    if (state.phase === 'run' && t <= 10 && t !== this.lastSec && this.lastSec != null) { this.timeText.setScale(1.15); this.tweens.add({ targets: this.timeText, scale: 1, duration: 200 }); }
    this.lastSec = t;
    // fabrika dolumu
    const fa = this.fac, pf = Math.min(1, state.pressure / 100), fg = this.facFill;
    fg.clear();
    if (pf > 0) {
      // fabrikaya su doluyor: dalgalı yüzey, arkada ikinci dalga, yükselen kabarcıklar; renk tehlikeyle ısınır
      const col = pf >= 1 && Math.floor(this.time.now / 180) % 2 ? 0xffb3a0 : pf > 0.85 ? 0xe0564a : pf > 0.65 ? 0xff8a3c : 0x4fb0e8;
      const dark = pf > 0.85 ? 0x9a2a22 : pf > 0.65 ? 0xb85a1c : 0x2a6fb0;
      const rising = state.phase === 'run' && state.pTarget != null && state.pTarget > state.pressure + 2;
      this.waveT = (this.waveT || 0) + (rising ? 2.2 : 1) * Math.max(0, this.time.now - (this.lastWaveNow || this.time.now)); this.lastWaveNow = this.time.now;
      const now = this.waveT, top = this.facLevel(pf), amp = Math.min(3.5 * D, fa.h * 0.05) * (0.6 + pf * 0.6), n = 18;
      const wave = (ph, a) => {
        const pts = [];
        for (let k = 0; k <= n; k++) { const x = fa.x + fa.w * k / n; pts.push(new Phaser.Math.Vector2(x, top + Math.sin(k / n * Math.PI * 3 + now / 380 + ph) * a)); }
        pts.push(new Phaser.Math.Vector2(fa.x + fa.w, fa.y + fa.h + 4 * D), new Phaser.Math.Vector2(fa.x, fa.y + fa.h + 4 * D));
        return pts;
      };
      fg.fillStyle(dark, 0.9).fillPoints(wave(2.2, amp * 1.2), true);
      fg.fillStyle(col, 1).fillPoints(wave(0, amp), true);
      // yüzey parıltısı
      for (let k = 0; k < n; k++) { const x = fa.x + fa.w * (k + 0.5) / n, y = top + Math.sin((k + 0.5) / n * Math.PI * 3 + now / 380) * amp; fg.fillStyle(0xffffff, 0.3).fillCircle(x, y + 1.5 * D, 1.2 * D); }
      // kabarcıklar: basınç arttıkça çoğalır
      const nb = 2 + Math.round(pf * 5), hh = fa.y + fa.h - top;
      for (let k = 0; k < nb; k++) {
        const sp = 0.25 + (k * 0.37) % 0.4, tt = ((now / 1000) * sp + k * 0.29) % 1;
        const bx = fa.x + fa.w * (0.12 + ((k * 0.61) % 0.76)) + Math.sin(now / 300 + k) * 1.5 * D, by = fa.y + fa.h - tt * hh;
        if (by > top + amp) fg.fillStyle(0xffffff, 0.45 * (1 - tt)).fillCircle(bx, by, (1.2 + (k % 3) * 0.6) * D);
      }
    }
    // kazanda sıcak makine sayacı (hedef çizgisi ve ok kullanıcı isteğiyle kaldırıldı)
    const pm = this.pMark; pm.clear(); this.pLine.clear();
    if (state.phase === 'run' && state.pTarget != null) {
      let hot = 0, all = 0;
      state.grid.forEach((t, i) => { if (!t) return; all++; if ((state.heat[i] || 0) >= RULES.needAt) hot++; });
      this.pLabel.setText(hot ? `${hot}` : ''); this.pFlame.setVisible(!!hot);
    } else { this.pLabel.setText(''); this.pFlame.setVisible(false); }
    const pInt = Math.floor(state.pressure);
    // basınç düşerken yüzde yeşil yanar (tamirin işe yaradığı görünsün)
    const falling = state.phase === 'run' && state.pTarget != null && state.pTarget < state.pressure - 2;
    const rising = state.phase === 'run' && state.pTarget != null && state.pTarget > state.pressure + 2;
    const arrow = PAL.cb ? (rising ? ' ▲' : falling ? ' ▼' : '') : '';   // Renk körü: renk yerine yön işareti
    this.pText.setText(yazi('sayi.yuzdeOk', { n: pInt, ok: arrow })).setColor(falling ? '#' + PAL.goodLight.toString(16).padStart(6, '0') : '#f6ecdb');
    if (this.lastP !== undefined && pInt >= this.lastP + 5 && !force) {
      this.tweens.killTweensOf(this.pText); this.pText.setScale(1);
      this.tweens.add({ targets: this.pText, scale: 1.2, duration: 90, yoyo: true });
    }
    if (force || Math.abs(pInt - (this.lastP ?? 0)) >= 5) this.lastP = pInt;
    ['spark', 'energy', 'money'].forEach(k => {
      if (!force && this.lastRes[k] !== undefined && r[k] > this.lastRes[k]) {
        const txt = k === 'spark' ? this.sparkText : k === 'energy' ? this.energyText : this.moneyText;
        this.tweens.killTweensOf(txt); txt.setScale(1);
        this.tweens.add({ targets: txt, scale: 1.12, duration: 70, yoyo: true });
      }
      this.lastRes[k] = r[k];
    });
  }

  // fabrika görselinin (hud_boiler) şeffaf yerleri: cam ve baca (oran, tools/gorseller.py boiler())
  facHoles(g) { const f = this.fac; [WIN, CHIM].forEach(o => g.fillRect(f.x + f.w * o.x, f.y + f.h * o.y, f.w * o.w, f.h * o.h)); }
  // kazandaki sıvının yüksekliği: %0-85 fabrikanın gövdesini, son %15 bacayı doldurur
  facLevel(pf) {
    const fa = this.fac, roof = fa.y + fa.h * (fa.im ? WIN.y : 0.25), bottom = fa.y + fa.h * (fa.im ? WIN.y + WIN.h : 1);
    if (pf <= 0.85) return bottom - (pf / 0.85) * (bottom - roof);
    if (fa.im) { const b = fa.y + fa.h * (CHIM.y + CHIM.h); return b - ((pf - 0.85) / 0.15) * fa.h * CHIM.h; }   // cam doldu: su bacada yükselir
    return roof - ((pf - 0.85) / 0.15) * (roof - fa.y);
  }
  vent() {
    if (state.phase !== 'run') return;
    const cost = this.ventCost();
    if (state.res.money < cost) {
      this.cameras.main.shake(80, 0.004); sfx.bad();
      this.popWord(yazi('kosu.paraYetmedi'), '#ffb3ab', '#7a1a12', 700);
      return;
    }
    state.res.money -= cost;
    const paid = !this.freeVent();
    this.ventAll(paid); if (this.ventCost() > cost && paid) this.ventPulse();
    if (this.freeVent()) state.helpVent = -1;
    if (state.task) state.task.vents = (state.task.vents || 0) + 1;
    sfx.vent(); buzz(30);
    const smoke = this.add.particles(0, 0, 'spark', { speed: { min: 30 * D, max: 120 * D }, angle: { min: 240, max: 300 }, lifespan: 700, scale: { start: 0.5 * D, end: 0 }, alpha: { start: 0.8, end: 0 }, tint: [0xdfe6f5, 0x8fb4ff], emitting: false }).setDepth(60);
    this.cells.forEach((v, i) => { if (v) { const c = this.cellCenter(i); smoke.explode(4, c.x, c.y); } });
    smoke.explode(16, this.ventBtn.x, this.ventBtn.y);
    this.time.delayedCall(800, () => smoke.destroy());
    this.refreshPhase();
  }

  refreshPhase() {
    saveRun();
    if (state.phase === 'build') state.pressure = 0;
    this.updateVent();
    const build = state.phase === 'build';
    this.goBtn.setVisible(build);

    const kit = state.kit || {};
    this.slots.forEach(s => {
      const k = kit[s.type] || 0, on = build && k > 0;
      s.vis.setAlpha(on ? 1 : 0.3).setVisible(build); s.name.setAlpha(on ? 1 : 0.3); s.recipe.setAlpha(s.name.alpha);
      s.cnt.setText('x' + k).setVisible(build && k > 0);
    });
    if (build) {
      const n = state.grid.filter((t, i) => t && !this.isFixed(i)).length, left = this.kitLeft();
      this.updateTaskChip();
      this.goBtn.setKind(n ? 'go' : 'off');   // pasifken gri, yerleştirince canlı yeşil
    }
    this.drawModChips(build);
    if (build) {
    } else if (state.phase === 'run') {
      this.updateTaskChip();
    }
    this.drawPreview();
    this.updateHud(true);
    this.tutorial();
  }

  // oyun içi ayarlar: büyük panel, açıkken oyun durur (this.dialog)
  openGameSettings(ask: any = false) {
    sfx.tap();
    if (this.setPanel) this.setPanel.destroy();
    const W = this.W, H = this.H, cx = W / 2, run = state.phase === 'run';
    const k = this.add.container(0, 0).setDepth(400);
    const dim = this.add.rectangle(0, 0, W, H, 0x05070d, 0.72).setOrigin(0).setInteractive();
    const cw = Math.min(W - this.pad * 2, 380 * D), ib = Math.min(cw * 0.23, 84 * D), bh = Math.min(58 * D, H * 0.075), bw = cw * 0.78, gp = bh * 0.32;
    // içerik yüksekliği: başlık, ikonlar, düğmeler (+ onay yazısı)
    const btns = run ? 3 : 2, note = ask ? bh * 0.6 : 0;
    const ch = 44 * D + ib + gp * 2 + btns * bh + (btns - 1) * gp + note + gp * 1.6;
    const y0 = H * 0.48 - ch / 2;
    const g = this.add.graphics();
    panoFrame(g, cx - cw / 2, y0, cw, ch);
    const gr = this.add.graphics();
    const t = uiRibbon(this, cx, y0, cw * 0.8, run ? yazi('durak.baslik') : yazi('genel.ayarlar'), 56 * D, UI.ribbon, UI.ribbonLo, FS.h);
    let y = y0 + 44 * D + gp + ib / 2;
    const icons = setToggles(this, cx, y, ib, SET, (key) => { if (key === 'vib' && SET.vib) buzz(30); saveSet(); this.openGameSettings(ask); sfx.tap(); });
    y += ib / 2 + gp * 1.4 + bh / 2;
    const close = () => { k.destroy(); this.setPanel = null; this.dialog = null; };
    const parts: any[] = [dim, g, gr, t, ...icons];
    parts.push(makeButton(this, cx, y, bw, bh, yazi('durak.devam'), BTN_GO, () => { sfx.tap(); close(); }));
    // Yeniden başla ve Ana menü: görsel uyarı kartıyla onay
    const navBtn = (label, fn) => { y += bh + gp; parts.push(makeButton(this, cx, y, bw, bh, label, BTN_BRASS, () => { sfx.tap(); close(); fn(); })); };
    if (run) navBtn(yazi('durak.yeniden'), () => this.restartAlert());
    navBtn(yazi('durak.anaMenu'), () => this.exitAlert());
    // "?": sürükleme rozetlerinin lejantı (tanıtım levelinden sonra)
    if (state.round >= BADGE_LV || META.badgeSeen) {
      const qb = makeButton(this, cx + cw / 2 - 10 * D, y0 + 6 * D, 44 * D, 44 * D, '?', BTN_BRASS, () => { sfx.tap(); close(); this.legendAlert(); });
      parts.push(qb);
    }
    k.add(parts);
    this.setPanel = k; this.dialog = k;
  }

  // çıkış uyarısı (Ana menü ve telefonun geri tuşu): can gidecekse kırık kalp
  exitAlert() {
    if (this.setPanel) { this.setPanel.destroy(); this.setPanel = null; }
    const run = state.phase === 'run', loss = run && !!state.lifeTaken;
    const a = alertCard(this, {
      title: yazi('cikis.baslik'), art: (sc, s) => artHeart(sc, s, loss ? 'broken' : 'full', !loss),
      line: loss ? yazi('cikis.canGider') : yazi('cikis.canGitmez'), primary: yazi('cikis.cik'),
      onPrimary: (close) => { close(true); this.dialog = null; if (run) { levelQuit(levelRef(), 'menu'); restoreStart(); } saveRun(); this.scene.start('menu', { tab: 'home' }); },
      onClose: () => { this.dialog = null; },
    });
    this.dialog = a.k;
  }
  legendAlert() {
    const a = alertCard(this, {
      title: yazi('karo.pencere'), primary: yazi('genel.tamam'),
      art: (sc) => { const l = this.legendArt(sc, true), w = sc.add.container(0, 0); l.k.setPosition(-l.w / 2, -l.h / 2); w.add(l.k); w.setScale(Math.min(1, 96 * D / l.h)); return w; },
      onPrimary: (close) => { close(); this.dialog = null; },
      onClose: () => { this.dialog = null; },
    });
    this.dialog = a.k;
  }
  restartAlert() {
    const loss = state.phase === 'run' && !!state.lifeTaken;
    const a = alertCard(this, {
      title: yazi('bastan.baslik'), art: (sc, s) => artRestart(sc, s, loss),
      line: loss ? yazi('cikis.canGider') : yazi('cikis.canGitmez'), primary: yazi('bastan.dugme'),
      onPrimary: (close) => { close(true); this.dialog = null; if (state.phase === 'run') levelQuit(levelRef(), 'restart'); restoreStart(); state.retry = true; saveRun(); this.scene.restart(); },
      onClose: () => { this.dialog = null; },
    });
    this.dialog = a.k;
  }
  // telefonun geri tuşu: açık uyarıyı/paneli kapatır, yoksa çıkış uyarısını açar
  onBack() {
    if (this.alert) { this.alert.close(); return; }
    if (this.setPanel) { this.setPanel.destroy(); this.setPanel = null; this.dialog = null; return; }
    if (this.dialog || this.mg || this.choice || this.resultBox || state.phase === 'boom' || state.phase === 'end') return;
    this.exitAlert();
  }

  update(_, dtMs) {
    const dt = dtMs / 1000;
    animMachines(this, dtMs);   // görselli makinelerin hareketi (tek döngü)
    // türe özel hareket: çalışan makine hızlı, inşada yavaş, duran makine hareketsiz
    this.cells.forEach(v => {
      if (!v || !v.tick) return;
      const sp = state.phase === 'run' ? (v.svc === 'broken' || v.stalled === 'power' || v.stalled === 'blocked' || this.mg || this.dialog ? 0 : 1) : state.phase === 'build' ? 0.25 : 0;
      v.tick(dtMs, sp);
    });
    this.slots.forEach(s => { if (s.vis.tick) s.vis.tick(dtMs, 0.25); });
    // tur boyunca yıldız görevinin ilerlemesi alttaki yazıda
    if (state.phase === 'run' && state.task) {
      this.taskT = (this.taskT || 0) + dt;
      if (this.taskT > 0.3) {
        this.taskT = 0;
        this.updateTaskChip();
      }
    }
    this.drawGold();
    // basılı tutunca makinenin bilgi kartı
    if (this.pending && !this.drag && (state.phase === 'build' || (state.phase === 'run' && isCold(state.grid[this.pending.i]))) && !this.pendingInfo && this.time.now - (this.pending.t || 0) > 550) {
      const t = state.grid[this.pending.i]; if (t) { this.showInfo(t, this.pending.i); this.pendingInfo = true; buzz(10); if (!META.holdTipSeen) { META.holdTipSeen = true; saveMeta(); this.egOgren('basili'); } }
    }
    this.bilgiTut();
    this.drawSteam();
    this.drawDanger(dtMs);
    this.cells.forEach((v, i) => { if (v) this.drawHeat(v, i); });
    this.drawLinks();
    this.drawWalls(); this.drawShift(); this.drawIce(); this.tickRails(); this.liftTiles();
    this.drawAuto();
    this.drawFuse();
    this.wrenchTick(dt);
    this.chimneySmoke(dt);
    this.tutT = (this.tutT || 0) + dt;
    if (this.tutT > 0.25) { this.tutT = 0; this.tutorial(); }
    if (state.phase !== 'run' || this.dialog || this.choice) { Music.duck = state.phase === 'run'; if (state.phase === 'build') this.updateHud(false); return; }

    this.tickProduction(dt);
    this.cells.forEach((v, i) => { if (v && PROD[v.type].out) v.setAlpha(v.svc === 'broken' ? 0.45 : this.waiting(v, i) ? 1 : (v.stalled === 'power' || v.stalled === 'blocked') ? 0.6 : 1); });
    this.cells.forEach(v => { if (v && v.type === 'fan') v.setAlpha(v.svc === 'broken' ? 0.45 : 1); });
    Music.tick(this.cells.filter((v, i) => v && v.type === 'fan' && state.heat[i] < 1).length, state.pressure, !!this.mg, !!(this as any).motionLimited);
    this.tickRules(dt);
    if (state.phase !== 'run') return;
    this.mgUpdate(dt);
    this.tickPressure(dt);
    if (state.phase !== 'run') return;
    const prev = Math.ceil(state.time + dt);
    if (Math.ceil(state.time) !== prev && state.time <= 5 && state.time > 0) { sfx.lastSec(); buzz(6); }
    this.updateHud(false);
    // hedef tutunca tur biter; kalan süre kadar 💎 bonus verilir.
    // Yıldız görevi hâlâ yapılabiliyorsa önce sorulur: göreve devam et ya da bitir.
    if (this.canFinish()) {
      if (state.goalHitT == null) state.goalHitT = state.time;
      const ts = taskState(LEVELS[state.round].task, state.task);
      if (ts.ok || ts.failed || state.keepGoing === false) { this.finishEarly(); return; }
      if (state.keepGoing == null && !this.mg) { this.askContinue(ts); return; }
    }
    this.contSample(dt);
    if (state.time <= 0) { state.time = 0; if (this.canCont()) this.askCont(); else this.endRound(); }
  }

  chimneySmoke(dt) {
    // basınç yükseldikçe bacadan duman çıkar
    const p = state.pressure;
    if (p < 25 || state.phase === 'boom') return;
    this.smokeT = (this.smokeT || 0) + dt * (0.6 + p / 40);
    if (this.smokeT < 1) return;
    this.smokeT = 0;
    const c = this.chimney, r = this.fac.w * 0.07;
    const puff = this.add.circle(c.x, c.y - r, r, p >= 80 ? 0x7a5048 : 0x8a90a6, 0.7).setDepth(3);
    this.tweens.add({ targets: puff, x: c.x + Phaser.Math.FloatBetween(-4, 10) * D, y: c.y - r * 6, scale: 2.2, alpha: 0, duration: 1100, onComplete: () => puff.destroy() });
  }

  // ---------- yardımcılar ----------
  drawGrid() {
    const g = this.gridG, s = this.cell, gap = Math.max(2, s * 0.04), rr = s * 0.14;
    g.clear();
    if (this.tileK) { this.tileK.destroy(); this.tileK = null; }
    this.tileIc = [];
    if (this.tileBg) { this.tileBg.destroy(); this.tileBg = null; }
    if (this.cellBg) { this.cellBg.destroy(); this.cellBg = null; }
    // 🔩 metal plakalar (görseller yüklüyse): ton ve kenar süsü bölümden gelir; yoksa aşağıdaki kod çizimi
    const S = gridStyle(LEVELS[state.round].area), pl = hasPlates(this), fx = pl ? this.add.graphics() : null;
    if (pl) this.cellBg = this.add.container(0, 0).setDepth(g.depth + 0.05);
    const wx = this.gx - 8 * D, wy = this.gy - 8 * D, ww = s * this.gcols + 16 * D, wh = s * this.grows + 16 * D;
    g.fillStyle(pl ? S.frame : T.frame, 1).fillRoundedRect(wx - 6 * D, wy - 6 * D, ww + 12 * D, wh + 12 * D, 20 * D);   // bakır çerçeve 6D
    g.fillStyle(pl && S.well != null ? S.well : T.well, 1).fillRoundedRect(wx, wy, ww, wh, 15 * D);
    for (let r = 0; r < this.grows; r++) for (let c = 0; c < this.gcols; c++) {
      const x = this.gx + c * s + gap, y = this.gy + r * s + gap, w = s - gap * 2;
      if (pl) { plate(this, this.cellBg, fx, S, x, y, w, this.active(r * COLS + c)); continue; }
      if (!this.active(r * COLS + c)) {
        // kapalı kare: çapraz çizgili koyu taş
        g.fillStyle(0x000000, 0.25).fillRoundedRect(x, y, w, w, rr);
        g.lineStyle(2 * D, T.frame, 0.6).lineBetween(x + w * 0.2, y + w * 0.2, x + w * 0.8, y + w * 0.8).lineBetween(x + w * 0.8, y + w * 0.2, x + w * 0.2, y + w * 0.8);
        continue;
      }
      g.fillStyle(T.cellLo, 1).fillRoundedRect(x, y, w, w, rr);
      g.fillStyle(T.cell, 1).fillRoundedRect(x, y + 2 * D, w, w - 2 * D, rr);
      if (T.cellLine) g.lineStyle(1.5 * D, T.cellLine, state.theme === 'light' ? 0.15 : 0.3).strokeRoundedRect(x, y, w, w, rr);
      g.fillStyle(T.cellHi, 0.5).fillRoundedRect(x + w * 0.2, y + w - 4 * D, w * 0.6, 2 * D, 1 * D);
    }
    if (pl) this.cellBg.add(fx);   // süs plakaların üstünde
    // sabit kareler en son: ana hat kablosu komşu karelerin üstüne taşabilsin
    for (let r = 0; r < this.grows; r++) for (let c = 0; c < this.gcols; c++) {
      const tt = this.tileAt(r * COLS + c);
      if (tt && !SHIFT[tt] && tt !== 'ice' && tt !== 'chain') this.drawTile(g, tt, this.gx + c * s + gap, this.gy + r * s + gap, s - gap * 2, rr, r * COLS + c);
    }
    [[wx + 10 * D, wy + 10 * D], [wx + ww - 10 * D, wy + 10 * D], [wx + 10 * D, wy + wh - 10 * D], [wx + ww - 10 * D, wy + wh - 10 * D]]
      .forEach(([x, y]) => pl ? stud(g, x, y, 3.5 * D, S.edge) : rivet(g, x, y, 3.5 * D));
  }
  // sabit kare: zemin deseni (ızgarada) + makinenin ÜSTÜNDE köşe parantezleri ve sol altta koyu daire içinde ikon; hepsi sabit
  drawTile(g, t, x, y, w, rr, i) {
    const col = TILES[t].color, gap = Math.max(2, this.cell * 0.04);
    const im = assetImage(this, 'tile_' + t, w);
    if (im) {   // Gemini zemin plakası: ızgaranın hemen üstünde, makinelerin altında
      if (!this.tileBg) this.tileBg = this.add.container(0, 0).setDepth(this.gridG.depth + 0.1);
      this.tileBg.add(im.setDisplaySize(w, w).setPosition(x + w / 2, y + w / 2));
    } else if (t === 'cool') {
      g.fillStyle(0x9fd8ff, 0.4).fillRoundedRect(x, y, w, w, rr);
      const k = w * 0.16;   // köşelerde kırağı üçgenleri
      g.fillStyle(0xffffff, 0.6);
      g.fillTriangle(x + 3 * D, y + 3 * D, x + 3 * D + k, y + 3 * D, x + 3 * D, y + 3 * D + k);
      g.fillTriangle(x + w - 3 * D, y + 3 * D, x + w - 3 * D - k, y + 3 * D, x + w - 3 * D, y + 3 * D + k);
      g.fillTriangle(x + w - 3 * D, y + w - 3 * D, x + w - 3 * D - k, y + w - 3 * D, x + w - 3 * D, y + w - 3 * D - k);
    } else if (t === 'hot') {
      g.fillStyle(0x8a2a22, 0.4).fillRoundedRect(x, y, w, w, rr);
      for (let n = 1; n <= 3; n++) g.fillStyle(0x8a2a22, 0.9).fillRect(x + w * 0.1, y + w * n / 4 - 1.5 * D, w * 0.8, 3 * D);
      // korlar kenar şeridinde (dış %15): makinenin yanından görünür
      [[0.07, 0.3], [0.93, 0.45], [0.07, 0.7], [0.93, 0.8], [0.4, 0.07], [0.7, 0.93]].forEach(([a, b]) => g.fillStyle(0xff8a3c, 1).fillCircle(x + w * a, y + w * b, 2.8 * D));
    } else if (t === 'main') {
      g.fillStyle(0x4fd6e0, 0.4).fillRoundedRect(x, y, w, w, rr);
      // kablo ızgara aralığına taşar; uçlarda konnektör kutuları
      const cy = y + w / 2, x0 = x - gap * 2 - 4 * D, x1 = x + w + gap * 2 + 4 * D;
      g.fillStyle(0x0b0f1c, 0.6).fillRect(x0, cy - 4 * D, x1 - x0, 8 * D);
      g.fillStyle(0x4fd6e0, 1).fillRect(x0, cy - 3 * D, x1 - x0, 6 * D);
      [x0, x1].forEach(cx => g.fillStyle(0x1f8a93, 1).fillRoundedRect(cx - 4 * D, cy - 5 * D, 8 * D, 10 * D, 2 * D).lineStyle(1.5 * D, 0x0b0f1c, 1).strokeRoundedRect(cx - 4 * D, cy - 5 * D, 8 * D, 10 * D, 2 * D));
    }
    if (!this.tileK) this.tileK = this.add.container(0, 0).setDepth(26);
    const top = this.add.graphics(), sol = this.add.graphics(), L = this.cell * 0.22, th = 3 * D;   // sol: sol alt köşe, makine gelince gizlenir
    // köşe parantezleri (tam çerçeve değil: durum çerçevelerinden ayrı bir dil)
    [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + w, 1, -1], [x + w, y + w, -1, -1]].forEach(([cx, cy, sx, sy]) => {
      const b = sx > 0 && sy < 0 ? sol : top;
      b.fillStyle(col, 1).fillRect(sx > 0 ? cx : cx - L, sy > 0 ? cy : cy - th, L, th);
      b.fillRect(sx > 0 ? cx : cx - th, sy > 0 ? cy : cy - L, th, L);
    });
    const ix = x + 12 * D, iy = y + w - 12 * D;
    const dot = this.add.graphics().fillStyle(0x0b0f1c, 0.9).fillCircle(ix, iy, 10 * D);
    const ic = this.add.container(0, 0, [dot, this.add.text(ix, iy, TILES[t].icon, { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px' }).setOrigin(0.5)]);
    this.tileK.add([top, sol, ic]);
    this.tileIc.push({ i, ic, sol, up: 24 * D - w });
  }
  // karoda makine varken ikon sol üste çıkar, sol alt köşe parantezi kalkar: orada durum lambası var (Buz, Vardiya ve Zincir'de de aynı)
  liftTiles() { this.tileIc.forEach(o => { const y = state.grid[o.i] ? o.up : 0; if (o.ic.y !== y) { o.ic.y = y; o.sol.setVisible(!y); } }); }
  // ilk görüldüğü levelde: karenin adı, el ve ne yaptığını söyleyen levha
  tileIntro() {
    if (state.phase !== 'build') return;
    const tiles = LEVELS[state.round].tiles || {};
    META.tileSeen = META.tileSeen || {};
    if (state.round === ICE_LV) META.tileSeen.ice = true; if (state.round === CHAIN_LV) META.tileSeen.chain = true;   // kendi tanıtımları var (iceGuide, railGuide)
    const k = Object.keys(tiles).find(i => !META.tileSeen[tiles[i]]);
    if (k == null) return;
    const i = +k, t = tiles[i];
    META.tileSeen[t] = true; saveMeta();
    this.popWord(TILES[t].name, '#ffffff', '#1f3b6e', 800, i);
    if (SHIFT[t]) { META.tileSeen.hotcool = META.tileSeen.coolhot = true; saveMeta(); this.tileHint = { left: 3600, g: this.shiftGuide(i) }; return; }
    const c = this.cellCenter(i);
    this.tileHint = { left: 4500, g: { key: 'tile' + i, cells: [i], tap: { x: c.x - this.cell * 0.3, y: c.y + this.cell * 0.2 }, angle: 35, say: TILES[t].body } };
  }
  // yeni levelin sızıntılarını kur (level başında bir kez); kurulduysa true
  setupSteam() {
    this.steamTold = false; this.steamAt = Infinity;   // levele girişten sonra anlatılır
    if (state.phase !== 'build' || state.steamR === state.round) return false;
    state.steamR = state.round; this.placeSteam(STEAM_SPOTS);
    return true;
  }
  steamInfo() {
    this.popWord(yazi('kosu.buhar'), '#dff4ff', '#1f3b6e', 800);
  }
  drawSteam() {
    const g = this.steamG; if (!g) return;
    g.clear();
    const list = state.steam || [];
    this.steamIms = this.steamIms || {};
    Object.keys(this.steamIms).forEach(i => { if (!list.includes(+i)) { if (this.steamIms[i]) this.steamIms[i].destroy(); delete this.steamIms[i]; } });
    if (!list.length) return;
    // ilk görüşte (ve her sızıntılı levelin başında) anlat
    if (!this.steamTold && state.phase === 'build' && !this.dialog && !this.shop && this.time.now > this.steamAt) {
      this.steamTold = true;
      if (!META.steamSeen) { META.steamSeen = true; saveMeta(); this.steamInfo(); }
      else this.popWord(yazi('kosu.buhar'), '#dff4ff', '#1f3b6e', 900);
    }
    const s = this.cell, t = this.time.now / 1000, gap = Math.max(2, s * 0.04);
    list.forEach((i, k) => {
      const c = this.cellCenter(i), cap = this.steamCapped(i), col = i % COLS, row = Math.floor(i / COLS);
      if (!cap) {
        // tehlikeli alan: çevresindeki 8 kare hafifçe turuncu
        const a = 0.07 + 0.04 * Math.sin(t * 3 + k);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const cc = col + dx, rr = row + dy;
          if ((dx || dy) && cc >= 0 && cc < COLS && rr >= 0 && rr < ROWS && this.active(rr * COLS + cc)) g.fillStyle(0xff8a3c, a).fillRoundedRect(this.gx + cc * s + gap, this.gy + rr * s + gap, s - gap * 2, s - gap * 2, s * 0.14);
        }
      }
      // buhar ikonu (tasarım ajanı: kazana benzeyen boru ağzı yok); kapalıysa soluk + mavi halka. Görsel yoksa çatlak boru ağzı
      const ims = this.steamIms, im = ims[i] || (ims[i] = assetImage(this, 'ic_steam', s * 0.62));
      if (im) {
        im.setDepth(5.1).setPosition(c.x, c.y + (cap ? 0 : Math.sin(t * 2.2 + k) * s * 0.03)).setAlpha(cap ? 0.35 : 1);
        if (cap) g.lineStyle(3 * D, 0x7fd4e0, 0.9).strokeCircle(c.x, c.y, s * 0.35);
        return;
      }
      const py = c.y + s * 0.12;
      g.fillStyle(0x5a3a1e, 1).fillCircle(c.x, py + s * 0.04, s * 0.27);
      g.fillStyle(cap ? 0x7a8a96 : 0xb07a3a, 1).fillCircle(c.x, py, s * 0.27);
      g.fillStyle(0x1a1208, 1).fillEllipse(c.x, py, s * 0.32, s * 0.17);
      g.lineStyle(2 * D, 0x1a1208, 1).lineBetween(c.x + s * 0.12, py - s * 0.2, c.x + s * 0.2, py - s * 0.06).lineBetween(c.x + s * 0.2, py - s * 0.06, c.x + s * 0.14, py + s * 0.02);
      if (cap) {
        g.lineStyle(3 * D, 0x7fd4e0, 0.9).strokeCircle(c.x, py, s * 0.35);
      } else {
        for (let p = 0; p < 4; p++) {
          const ph = (t * 0.8 + p / 4 + k * 0.13) % 1;
          g.fillStyle(0xeef2f8, 0.6 * (1 - ph)).fillCircle(c.x + Math.sin(t * 2 + p * 1.7) * s * 0.1, py - s * 0.1 - ph * s * 0.5, s * (0.07 + 0.13 * ph));
        }
      }
    });
  }
  cellCenter(i) {
    const c = i % COLS, r = Math.floor(i / COLS);
    return { x: this.gx + c * this.cell + this.cell / 2, y: this.gy + r * this.cell + this.cell / 2 };
  }
  cellAt(x, y) {
    const c = Math.floor((x - this.gx) / this.cell), r = Math.floor((y - this.gy) / this.cell);
    if (c < 0 || c >= this.gcols || r < 0 || r >= this.grows || !this.active(r * COLS + c)) return -1;
    return r * COLS + c;
  }
  // bırakılacak kare, tepsideyse -1. Hayalet parmağın üstünde durduğu için alt sıradayken parmak tepsiye girer: altındaki kare boşsa tepsiden önce o sayılır
  dropCell(p) {
    const i = this.cellAt(p.x, this.ghostY(p.y)), deep = p.y - this.trayTop;
    return deep <= 0 || (deep < this.cell * 0.3 && this.free(i)) ? i : -1;
  }
  spawnCell(i, type, animate) {
    const p = this.cellCenter(i);
    const v = drawMachine(this, type, this.cell * 0.78).setPosition(p.x, p.y).setDepth(10 + Math.floor(i / COLS));
    v.t = 0; v.cd = 0;
    if (v.img) {   // görsel hücrenin %88'i, taban hücre altına yakın
      const k = 0.88 / 0.78; [v.img, v.part].forEach(o => { if (o) { o.setScale(o.scale * k); o.setY(this.cell * 0.44 - v.img.displayHeight / 2); } });
      prepAnim(v, this.cell);
    }
    v.heatG = this.add.graphics();
    v.add(v.heatG);
    if (v.setArm) v.setArm(this.rotOf(i));
    this.cells[i] = v;
    this.drawHeat(v, i);
    if (animate) {
      v.y -= this.cell * 0.25; v.setScale(1.15);
      this.tweens.add({ targets: v, y: p.y, scale: 1, duration: 180, ease: 'Bounce.easeOut' });
      this.time.delayedCall(90, () => this.sparks.explode(7, p.x, p.y + this.cell * 0.35));
    }
  }
  ghostY(y) { return y - this.cell * 0.7; }
  // kitteki modüller (Halka / Plaka): tepsinin üst satırında çerçeveli kartlar; dokun, sonra makineye dokun
  drawModChips(build) {
    if (this.modChips) { this.modChips.destroy(); this.modChips = null; }
    const k = state.kit || {}, keys = ['ring', 'plate'].filter(m => (k[m] || 0) > 0);
    if (this.taskChip) this.taskChip.setVisible(!(build && keys.length));
    if (!build || !keys.length) return;
    const { x, y, h } = this.modRow, w = Math.min(52 * D, h * 1.65), step = w + 12 * D;
    this.modChips = this.add.container(0, 0).setDepth(6);
    keys.forEach((m, n) => {
      const cx = SET.left ? this.W - x - w / 2 - 6 * D - n * step : x + w / 2 + n * step, on = this.pickMod === m;   // Solak: Başlat solda, kartlar sağda
      const c = modCard(this, cx, y, w, m, 'x' + k[m], on);
      const z = this.add.zone(cx, y, w, w).setInteractive();
      z.on('pointerup', () => {
        if (state.phase !== 'build' || this.dialog) return;
        sfx.tap();
        if (this.pickMod === m) { this.pickMod = null; this.bilgiKapat(); }
        else {
          this.pickMod = m;
          const it = SHOP[m];
          this.bilgiKarti(m === 'ring' ? yazi('modul.halka.ad') : yazi('modul.plaka.ad'), m === 'ring' ? yazi('modul.halka.kisa') : yazi('modul.plaka.kisa'), { renk: it.color, tarif: ['el', '>', 'm_press'], art: q => modIcon(this, m, q) });
          this.infoUntil = this.time.now + 1e9;
        }
        this.drawModChips(true);
      });
      this.modChips.add([c, z]);
    });
  }
  kitLeft() { const k = state.kit || {}; return (k.crank || 0) + (k.press || 0) + (k.mint || 0) + (k.fan || 0) + (k.auto || 0) + (k.fuse || 0) + (k.wall || 0); }
  // yardım alınan levelde 1 bedava ❄
  freeVent() { return state.helpVent === state.round; }
  // Ucuz Vana yalnız ilk ❄'ı ucuzlatır (sonrakilerde sadece ❄ ile geçme kapısını açıyordu)
  ventCost() { if (this.freeVent()) return 0; return Math.max(1, this.ventPrice() - (state.ventN ? 0 : 2 * (META.lv.offer || 0))); }
  // tepsideki küçük hap: kurulumda hedef, koşuda yıldız görevi (ikon + sayı)
  // ---------- görev çipi (3. yıldız): [yıldız rozeti] [ikon] [değer] (+ basınçta mini çubuk) ----------
  makeTaskChip(x, y) {
    const t = LEVELS[state.round].task, h = 40 * D;
    const k = this.add.container(x, y).setDepth(6);
    const bg = this.add.graphics(), star = this.add.graphics().setPosition(21 * D, 0), starIm = assetImage(this, 'ic_star', 24 * D);
    const icon = taskIcon(this, t.type, 0, 0, 22 * D);
    icon.x = 41 * D + icon.iw / 2;
    const txt = this.add.text(41 * D + icon.iw + 6 * D, 0, '', { fontFamily: FONT, fontSize: Math.round(FS.l) + 'px', fontStyle: '700', color: CHIP_TXT }).setOrigin(0, 0.5);
    const bar = this.add.graphics();
    k.add([bg, star, icon, txt, bar]);
    if (starIm) k.addAt(starIm.setPosition(21 * D, 0), 1);
    const hit = this.add.zone(0, -h / 2, 10, h).setOrigin(0).setInteractive();
    k.add(hit);
    hit.on('pointerdown', () => { if (!this.mg && !this.dialog) this.showTaskBubble(2000); });
    this.taskChip = k;
    this.tc = { k, bg, star, starIm, icon, txt, bar, hit, h, mode: '', key: '', y };
    this.updateTaskChip();
  }
  updateTaskChip() {
    const c = this.tc; if (!c) return;
    const t = LEVELS[state.round].task, s = state.task || {}, ts = taskState(t, s), run = state.phase === 'run';
    const live = run || state.phase === 'end' || state.phase === 'boom';
    let val = '', col = CHIP_TXT;
    if (t.type === 'perfect') val = `${Math.min(live ? s.perfect || 0 : 0, t.n)}/${t.n}`;
    else if (t.type === 'money') val = `${Math.min(live ? s.earned || 0 : 0, t.n)}/${t.n}`;
    else if (t.type === 'cool') { val = live && ts.failed ? '✗' : '✓'; col = live && ts.failed ? '#ff8a7c' : '#7fe3a5'; }
    else if (t.type === 'maxRep') { const rem = t.n - (live ? s.repairs || 0 : 0); val = yazi('gorev.tamir.kaldi', { n: Math.max(0, rem) }); if (rem <= 0) col = '#ff8a7c'; }
    else if (t.type === 'pressure') val = yazi('sayi.yuzde', { n: t.n });
    const failed = live && ts.failed;
    if (failed) col = '#ff8a7c';
    const mode = failed ? 'fail' : live && ts.ok && (t.type === 'perfect' || t.type === 'money') ? 'done' : 'run';
    c.txt.setText(val).setColor(col);
    let bw = t.type === 'pressure' ? 60 * D : 0; const tx0 = c.txt.x;
    if (!c.small && tx0 + c.txt.width + (bw ? 8 * D + bw : 0) + 14 * D > this.W * 0.5) {   // sığmazsa 14D
      c.small = true; c.txt.setFontSize(Math.round(14 * D)); c.icon.setScale(14 / 16);
      c.icon.x = 41 * D + c.icon.iw * c.icon.scale / 2; c.txt.x = 41 * D + c.icon.iw * c.icon.scale + 6 * D;
    }
    if (bw) bw = Phaser.Math.Clamp(this.W * 0.5 - c.txt.x - c.txt.width - 22 * D, 26 * D, bw);   // dar ekranda (320) çubuk kısalır, yüzde açıkta kalır
    const w = Math.min(this.W * 0.5, c.txt.x + c.txt.width + (bw ? 8 * D + bw : 0) + 14 * D), h = c.h;
    // basınç: dolgu = şu anki basınç (kazanla aynı renk eşikleri), kırmızı çizgi = sınır
    c.bar.clear();
    if (bw) {
      const bx = Math.min(c.txt.x + c.txt.width + 8 * D, w - 14 * D - bw), p = Math.min(1, (state.pressure || 0) / 100);
      c.bar.fillStyle(0x0b0f1c, 1).fillRoundedRect(bx, -4 * D, bw, 8 * D, 4 * D);
      if (p > 0) c.bar.fillStyle(failed ? 0x8a8fa0 : p > 0.85 ? 0xe0564a : p > 0.65 ? 0xff8a3c : 0x4fb0e8, 1).fillRoundedRect(bx, -4 * D, Math.max(8 * D, bw * p), 8 * D, 4 * D);
      c.bar.fillStyle(0xe0564a, 1).fillRect(bx + bw * t.n / 100 - 1 * D, -7 * D, 2 * D, 14 * D);
    }
    const key = `${w}|${mode}`;
    if (key !== c.key) {
      c.key = key;
      c.bg.clear().fillStyle(UI.ink, 0.9).fillRoundedRect(0, -h / 2, w, h, h / 2);   // Hap bileşeniyle aynı
      c.bg.fillStyle(0x0b0f1c, 0.6).fillCircle(21 * D, 0, 15 * D);
      c.star.clear();
      // boş altın kontur → kazanılınca dolu yıldız, kaçınca soluk yıldız + kırmızı çizgi
      if (c.starIm) { paintStar(c.starIm, mode === 'done').setVisible(mode === 'done' || mode === 'fail'); if (mode === 'fail') failMark(c.star, 0, 0, 11 * D); }
      if (!c.starIm || !c.starIm.visible) drawTaskStar(c.star, 0, 0, 11 * D, mode);
      c.hit.setSize(w, h); if (c.hit.input) c.hit.input.hitArea.setSize(w, h);
      c.w = w;
    }
    if (SET.left) c.k.x = this.W - this.pad - w;   // Solak: görev çipi sağa yaslı
    if (mode !== c.mode) {
      if (c.mode && mode === 'done') this.tweens.add({ targets: c.starIm || c.star, scale: { from: 1.3 * (c.starIm ? c.starIm.scale : 1), to: c.starIm ? c.starIm.scale : 1 }, duration: 180 });
      c.mode = mode;
      c.icon.list.forEach(o => o.setAlpha(mode === 'fail' ? 0.5 : 1));
    }
  }
  // çipin üstünde konuşma balonu: görevin açıklaması
  showTaskBubble(ms) {
    const c = this.tc; if (!c) return;
    if (this.taskBub) { this.taskBub.destroy(); this.taskBub = null; }
    const t = LEVELS[state.round].task;
    const txt = this.add.text(0, 0, taskText(t), { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#2a1a05', wordWrap: { width: this.W - this.pad * 2 - 28 * D } }).setOrigin(0, 1);
    const bw = txt.width + 24 * D, bh = txt.height + 16 * D, bx = Phaser.Math.Clamp(c.k.x, 8 * D, Math.max(8 * D, this.W - bw - 8 * D)), by = c.k.y - c.h / 2 - 10 * D, ax = Phaser.Math.Clamp(c.k.x - bx, 0, bw - 50 * D);   // Solak modda çip sağda: balon ekrandan taşmasın
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.3).fillRoundedRect(0, -bh + 3 * D, bw, bh, 14 * D);
    g.fillStyle(0xfff3d6, 1).fillRoundedRect(0, -bh, bw, bh, 14 * D).fillTriangle(ax + 16 * D, -1, ax + 34 * D, -1, ax + 22 * D, 9 * D);
    txt.setPosition(12 * D, -8 * D);
    const k = this.add.container(bx, by, [g, txt]).setDepth(95).setAlpha(0).setScale(0.85);
    this.taskBub = k;
    this.tweens.add({ targets: k, alpha: 1, scale: 1, duration: 120 });
    this.time.delayedCall(ms, () => { if (this.taskBub === k) this.tweens.add({ targets: k, alpha: 0, duration: 120, onComplete: () => { k.destroy(); if (this.taskBub === k) this.taskBub = null; } }); });
  }
  updateVent() {
    const run = state.phase === 'run', cost = this.ventCost();
    const show = run && (state.round >= VENT_FROM || state.helpVent === state.round);   // öğretildiği levele kadar gizli
    this.ventBtn.setVisible(show).setAlpha(state.res.money >= cost ? 1 : 0.5);
    if (show) this.btnIntro('vent', VENT_FROM, this.ventBtn, 28 * D);
    const up = cost > 0 && state.ventN > 0, pk = cost ? `${cost}💎` : yazi('kosu.bedava'), key = pk + up;
    if (key !== this.ventPk) { this.ventPk = key; this.ventUp = up; this.ventTxt = pk; this.ventBtn.setPill(pk, { up }); }
  }
  // yeni düğme ilk göründüğü levelde bir kez: küçük büyüme + amber halka. say: ne işe yaradığı
  btnIntro(key, from, k, r, say = null) {
    const seen = META.btnSeen = META.btnSeen || {}; if (seen[key]) return;
    seen[key] = 1; saveMeta();
    if (state.round !== from) return;   // eski oyuncu düğmeyi zaten tanıyor
    k.setScale(0.3); this.tweens.add({ targets: k, scale: 1, duration: 300, ease: 'Back.out' });
    const h = this.add.graphics().setPosition(k.x, k.y).setDepth(7).lineStyle(4 * D, PAL.warn, 1).strokeCircle(0, 0, r + 6 * D);
    this.tweens.add({ targets: h, alpha: 0, delay: 3000, duration: 300, onComplete: () => h.destroy() });
    const tell = () => {   // mini oyun ya da başka balon varken bekler
      if (state.phase !== 'run' || !k.visible) return;
      if (this.mg || this.dialog || this.taskBub) { this.time.delayedCall(400, tell); return; }
      uiTip(this, k.x, k.y - r - 6 * D, say, 600, false, 3000);
    };
    if (say) this.time.delayedCall(600, tell);
  }
  // fiyat arttı: rakam hemen değişir (hızlı basan eski fiyatı görmesin), ❄ efektinden sonra hap bir kez büyür ve parlar (300 ms, döngü yok)
  ventPulse() {
    const id = this.ventSeq = (this.ventSeq || 0) + 1, b = this.ventBtn;
    this.time.delayedCall(300, () => {
      if (id !== this.ventSeq || !b.scene || state.phase !== 'run' || !this.ventUp) return;
      b.setPill(this.ventTxt, { up: true, flash: true });
      const p = b.pill, live = () => p.scene && b.pill === p;   // arada fiyat değişip hap yenilendiyse bırak
      this.tweens.add({ targets: p, scale: 1.3, duration: 120, ease: 'Back.out', onComplete: () => {
        if (live()) this.tweens.add({ targets: p, scale: 1, duration: 180, onComplete: () => { if (live()) b.setPill(this.ventTxt, { up: true }); } });
      } });
    });
  }

  // ---------- dokunma ----------
  onDown(p) {
    if (this.dialog || this.shop) return;
    if (state.phase === 'end' || state.phase === 'boom') return;
    // kart açıkken dokunuş onu kapatır; başka yere dokunulduysa o dokunuşun işi de yapılır, aynı kareye dokunulduysa yalnız kapanır
    const same = this.bilgiAcik() && !this.pickMod && this.infoCell >= 0 && this.infoCell === this.cellAt(p.x, p.y);
    if (this.infoUntil && !this.pickMod) this.bilgiKapat();
    if (this.mg) { const f = this['mgDown_' + this.mg.type]; if (f) f.call(this, this.mg, p); return; }
    if (state.phase === 'build' && p.y > this.slotTop) {
      const slot = this.slots.find(s => Math.abs(p.x - s.x) < s.r);
      if (slot && (state.kit[slot.type] || 0) > 0) {
        this.startDrag(slot.type, -1, p);
        this.tweens.add({ targets: slot.vis, scale: 0.85, duration: 60, yoyo: true });
        return;
      }
    }
    if (p.y > this.slotTop) {
      const slot = this.slots.find(s => Math.abs(p.x - s.x) < s.r);
      if (slot) return;   // makine bilgisi sadece ilk seferde ya da makineye basılı tutunca
    }
    const i = this.cellAt(p.x, p.y);
    if (i >= 0 && this.isSteam(i)) { sfx.tap(); this.steamInfo(); return; }
    if (i >= 0 && !state.grid[i] && this.tileAt(i) && !this.mg) { if (same) return; sfx.tap(); this.tileInfo(this.tileAt(i), i); return; }
    if (i < 0 && !this.mg) { const R = this.trackAt(p.x, p.y); if (R) { sfx.tap(); this.trackInfo(R); return; } }
    if (i >= 0 && state.grid[i]) { this.pending = { i, x: p.x, y: p.y, t: this.time.now, same }; this.pendingInfo = false; }
  }

  startDrag(type, from, p) {
    this.pendingInfo = false;
    if (this.infoUntil && !this.pickMod) this.bilgiKapat();
    const ghost = drawMachine(this, type, this.cell * 0.86).setDepth(30);
    ghost.setPosition(p.x, this.ghostY(p.y));
    this.tweens.add({ targets: ghost, angle: { from: -4, to: 4 }, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.drag = { type, from, ghost, rot: null, heat: 0 };
    if (from >= 0) {
      this.drag.rot = state.rot[from]; this.drag.heat = state.heat[from] || 0; this.drag.mod = state.mod[from];
      state.rot[from] = null; state.heat[from] = 0; state.mod[from] = null;
      this.setAlert(this.cells[from], null);
      this.cells[from].destroy();
      this.cells[from] = null;
      state.grid[from] = null;
      this.trashBg.setVisible(true);
      this.trashText.setVisible(true);
    }
    sfx.pick();
    this.showDragBadges(type);
    this.biDragStart(type);
    this.updateHighlight(p);
  }

  onMove(p) {
    if (this.dialog || this.shop) return;
    if (this.mg) { const f = this['mgMove_' + this.mg.type]; if (f) f.call(this, this.mg, p); return; }
    if (this.pending && !this.drag) {
      // makineler yalnızca inşa evresinde taşınır
      if (state.phase === 'build' && Phaser.Math.Distance.Between(p.x, p.y, this.pending.x, this.pending.y) > 10 * D) {
        const { i } = this.pending;
        const type = state.grid[i];
        this.pending = null;
        if (this.isFixed(i)) { this.fixedShake(i); return; }
        this.startDrag(type, i, p);
      }
      return;
    }
    if (!this.drag) return;
    this.drag.ghost.setPosition(p.x, this.ghostY(p.y));
    this.updateHighlight(p);
    this.followDragBadge();
  }

  updateHighlight(p) {
    const g = this.hl; g.clear();
    const i = this.dropCell(p);
    this.fanHov = this.drag.type === 'fan' && this.free(i) ? i : null;
    this.hoverDragBadge(i); this.wallHover(i); this.iceHover(i); this.railHover(i);
    if (i < 0) return;
    const c = i % COLS, r = Math.floor(i / COLS), s = this.cell, gap = Math.max(2, s * 0.04);
    const ok = this.free(i);
    // hedef kare: beyaz çerçeve (yeşil = en iyi kare), geçersizse kırmızı
    g.fillStyle(ok ? 0xffffff : C.bad, ok ? 0.1 : 0.18).fillRoundedRect(this.gx + c * s + gap, this.gy + r * s + gap, s - gap * 2, s - gap * 2, s * 0.14);
    g.lineStyle(3 * D, ok ? 0xffffff : C.bad, ok ? 0.8 : 1).strokeRoundedRect(this.gx + c * s + gap, this.gy + r * s + gap, s - gap * 2, s - gap * 2, s * 0.14);
  }

  onUp(p) {
    if (this.dialog || this.shop) return;
    if (this.mg) { const f = this['mgUp_' + this.mg.type]; if (f) f.call(this, this.mg, p); return; }
    if (this.pending && !this.drag) {
      const { i, same } = this.pending, v = this.cells[i];
      this.pending = null;
      if (same) { this.pendingInfo = false; return; }
      if (v) {
        this.tweens.killTweensOf(v); v.setScale(1);
        this.tweens.add({ targets: v, scaleX: 1.1, scaleY: 0.88, duration: 55, yoyo: true });
        this.sparks.explode(5, p.x, p.y);
        sfx.tap();
        if (state.phase === 'run' && isCold(v.type)) { if (!this.pendingInfo) this.popWord(MACHINES[v.type].name, '#ffffff', '#3a2205', 700, i); }   // Otomaton ve bölmenin mini oyunu yok: adı, basılı tutunca kartı
        else if (state.phase === 'run') {
          if (this.wrenchSel && this.useWrench(i)) return;
          if ((state.heat[i] || 0) >= RULES.tapAt) this.openMinigame(i);
          else if (!META.coldTipSeen) { META.coldTipSeen = true; saveMeta(); this.popWord(yazi('kosu.soguk'), '#bfe3ff', '#1f3b6e', 500); }
        }
        if (state.phase === 'build' && this.pickMod) { this.attachMod(i); return; }
        if (state.phase === 'build' && !this.pendingInfo && this.isFixed(i)) { v.setScale(1); this.fixedShake(i); return; }
        if (state.phase === 'build' && !this.pendingInfo) {
          // dokununca döndür (bilgi kartı sadece basılı tutunca)
          if (v.type !== 'wall') state.rot[i] = (this.rotOf(i) + 1) % 4;
          sfx.turn();
          this.refreshPhase();
        }
        this.pendingInfo = false;
      }
      return;
    }
    if (!this.drag) return;
    const { type, from, ghost } = this.drag;
    this.drag_rot = this.drag.rot; this.drag_heat = this.drag.heat; this.drag_mod = this.drag.mod || null;
    this.drag = null;
    const goldI = this.dragB ? this.dragB.goldI : -1;
    this.fanHov = null; this.hideDragBadges(); this.wallHover(-1); this.iceHover(-1); this.railHover(-1);
    this.tweens.killTweensOf(ghost);
    this.hl.clear();
    this.trashBg.setVisible(false);
    this.trashText.setVisible(false);

    const i = this.dropCell(p);
    if (this.free(i)) {
      ghost.destroy();
      state.grid[i] = type;
      state.rot[i] = this.drag_rot; state.heat[i] = this.drag_heat; state.mod[i] = from >= 0 ? this.drag_mod : null;
      if (from < 0) state.kit[type]--;
      this.helpDrop(i, type);
      this.spawnCell(i, type, true);
      sfx.place();
      this.biDrop(i, true, goldI);
    } else if (from >= 0 && i < 0) {
      // kaldırılan makine, üstündeki Halka ya da Plaka ile kite geri döner
      state.kit[type]++; if (this.drag_mod) state.kit[this.drag_mod] = (state.kit[this.drag_mod] || 0) + 1;
      this.tweens.add({ targets: ghost, scale: 0, angle: 90, alpha: 0, duration: 200, onComplete: () => ghost.destroy() });
      sfx.trash();
    } else if (from >= 0) {
      ghost.destroy();
      state.grid[from] = type;
      state.rot[from] = this.drag_rot; state.heat[from] = this.drag_heat; state.mod[from] = this.drag_mod;
      this.spawnCell(from, type, false);
      this.cameras.main.shake(80, 0.004);
      sfx.bad();
    } else {
      if (i >= 0) { this.cameras.main.shake(80, 0.004); sfx.bad(); }
      this.tweens.add({ targets: ghost, alpha: 0, scale: 0.5, duration: 150, onComplete: () => ghost.destroy() });
    }
    if (this.bi && this.bi.step === 2) this.biDrop(i, false, goldI);
    this.refreshPhase();
  }
}

// kural çekirdeği ve parçalar sahneye eklenir; parçalar çekirdeğin boş fx* kancalarının üstüne yazar
mixin(Build, SimCore, ShopPart, FlowPart, BilgiPart, PlacementPart, HeatPart, DialogPart, MinigamePart, PreviewPart, BadgeIntroPart, EgitimPart, AutoPart, FusePart, WallPart, ShiftPart, IcePart, RailPart, DailyPart, WrenchPart, ContPart);
