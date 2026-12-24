import { avatarBadge } from './profile';
import { celikLevha } from './egitim';
import { RIZA_LINES, comp, compId, fillLine, hasName } from '../data/companion';
import { NAME_HELLO, askName, compBadge, drawCompanion } from './companion';
import { RIB, panoFrame, panoX } from '../alert';
import { fit, hideTip, icon as uiIcon, iconImg, tip as uiTip, iconText, pill as uiPill, ribbon as uiRibbon } from '../ui';
import { AUTO_LV, LEVELS, NLEV, RES_SYM, goalText, inPar, taskState, taskText, tookSecs } from '../data/levels';
import Phaser from 'phaser';
import { assetImage } from '../assets';
import { VERSION } from '../version';
import { levelLose, levelStart, levelWin } from '../analytics';
import { SET, buzz, sfx } from '../audio';
import { Music } from '../music';
import { INFO, MACHINES } from '../data/machines';
import { BOSS, DIRS, PROD, RES, RULES } from '../data/rules';
import { STORY } from '../data/story';
import { BTN_BRASS, BTN_GO, drawGear, makeButton, noTimeBadge, taskIcon } from '../draw';
import { LIFE, META, bitCount, canPlay, giveLifeBack, levelRef, levelTime, lifeFree, restoreStart, saveMeta, saveRun, setupLevel, starBits, starsFor, state, takeLife } from '../state';
import { C, COLS, D, FONT, FS, ROWS, UI } from '../theme';
import { CONT_SECS, giveReward, mapChest } from '../data/rewards';
import { buyuk, yazi } from '../dil';

// Build sahnesinin bir parçası: yöntemler sahneye eklenir (bkz. scene/Build.ts)
export class FlowPart {
  [key: string]: any;

  // ---------- açıklama kartı ----------
  // row: açıklamanın altındaki satır (haplar)
  setBanner(title, body, accent, row = null) {
    const { w, h: h0, y, top } = this.bannerSize, g = this.bannerG, t1 = this.bannerT1, t2 = this.bannerT2;
    t1.setFontSize(Math.round(Math.min(this.W * 0.042, 17 * D))).setText(title); fit(t1, w - 40 * D);
    t2.setText(body);
    // uzun açıklama başlığa binmesin: kutu yukarı doğru büyür
    if (this.bannerRow) this.bannerRow.destroy();
    this.bannerRow = row; if (row) this.banner.add(row);
    const rh = row ? 28 * D : 0, need = t1.height + t2.height + rh + 18 * D, big = need > h0, h = Math.max(h0, need);
    t1.setY(big ? 8 * D + t1.height / 2 : h0 * 0.3); t2.setY(big ? h - 8 * D - rh - t2.height / 2 : h0 * 0.66);
    if (row) row.setPosition(20 * D, h - 8 * D - 12 * D);
    this.banner.setY(Math.max(top, y - (h - h0)));
    g.clear();
    celikLevha(g, 0, 0, w, h, accent || undefined);
    this.banner.setVisible(true);
  }
  // aynı tür komşu etkisi: kısa yazı + hız ve ısı hapları
  pairRow() {
    const k = this.add.container(0, 0), t = this.add.text(0, 0, yazi('makine.ayniTur'), { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '500', color: C.cream }).setOrigin(0, 0.5);
    k.add(t); let x = t.width + 8 * D;
    [['fast', 20], ['flame', 15]].forEach(([ic, n]) => { const p = uiPill(this, 0, 0, ic, yazi('sayi.artiYuzde', { n }), { h: 24 * D, size: 13 * D, alpha: 1 }); p.setPosition(x + p.pw / 2, 0); x += p.pw + 6 * D; k.add(p); });
    (k as any).ww = x - 6 * D;
    return k;
  }
  showInfo(type) {
    const m = MACHINES[type], info: any = INFO[type], row: any = info.pair ? this.pairRow() : null;
    if (row && row.ww > this.bannerSize.w - 40 * D) row.setScale((this.bannerSize.w - 40 * D) / row.ww);
    this.setBanner(info.title + '   ' + info.recipe, info.body, m.color, row);
    this.infoUntil = this.time.now + 2800;
  }

  // ---------- tur akışı ----------
  canFinish() { return state.phase === 'run' && this.goalMet(); }
  fxOrderStep() {
    this.popWord(`📋 ${state.ord.step}/${LEVELS[state.round].order.length} ✓`, '#bff6ff', '#1f5a6e', 900);
    sfx.star(); buzz([15, 20, 15]);
  }
  // 🏁 Rıza geri itildi: çubuğunda kısa bir "−" görünür
  fxRivalPushed() {
    const b = this.bar, x = b.x + b.w * state.rival / RULES.goals[state.round], y = b.y + b.h + 7 * D;
    const t = this.add.text(x, y, '−', { fontFamily: FONT, fontSize: Math.round(FS.l) + 'px', fontStyle: '700', color: '#ff8a7c', stroke: '#0b0f1c', strokeThickness: 4 * D }).setOrigin(0.5).setDepth(60);
    this.tweens.add({ targets: t, x: x - 18 * D, alpha: 0, duration: 700, onComplete: () => t.destroy() });
    if (!state.pushTaught) { state.pushTaught = true; this.popWord(yazi('kosu.riza'), '#ffb3ab', '#7a1a12', 700); }
  }
  onEnd() { this.endRound(); }   // Rıza hedefe önce vardı
  // erken bitirme bonusu hedefin tutulduğu ana göre (göreve devam etmek bonusu azaltmaz)
  earlyBonus() { return 0; }   // para artık leveller arasında taşınmıyor: erken bitirme bonusu yok
  finishEarly() {
    if (!this.canFinish()) return;
    const bonus = this.earlyBonus();
    state.res.money += bonus;
    this.endRound(bonus);
  }

  startRound() {
    if (state.phase !== 'build') return;
    if (this.pickMod) { this.cameras.main.shake(80, 0.004); sfx.bad(); return; }
    state.shopOpen = false;
    if (!state.grid.some(Boolean)) { this.cameras.main.shake(80, 0.004); sfx.bad(); return; }
    if (this.bi) { this.biClear('bub'); this.biClear('leg'); this.bi = null; }   // tanıtım balonları kapanır
    this.tileHint = null;
    // hedef bütün kite göre hesaplanır: kitte makine kaldıysa bir kez uyar
    if (this.kitLeft() > 0 && !this.kitWarned) {
      this.kitWarned = true; sfx.bad();
      this.popWord(yazi('kosu.makineKaldi', { n: this.kitLeft() }), '#ffe3a8', '#7a4a05', 900); this.slots.forEach(s => s.ring.setVisible((state.kit[s.type] || 0) > 0));
      return;
    }
    // can: Başlat'ta düşer, kazanırsan geri gelir. Can yoksa level penceresine dön (orada doldurulabilir)
    if (!canPlay(state.round)) { sfx.bad(); saveRun(); state.lifeAsk = state.round; this.scene.start('menu', { tab: 'home' }); return; }
    takeLife(state.round);
    const Ls = LEVELS[state.round];
    levelStart(levelRef(), { ver: VERSION, goal: Ls.order ? Ls.order.map(o => o.n) : RULES.goals[state.round], ...(Ls.daily ? { base: LEVELS[Ls.base].id, twist: Ls.twist } : {}),
      easy: !!SET.easy, help: !!(state.help && state.help[state.round]), boost: [state.boostCool && 'cool', state.timeBonus && 'time'].filter(Boolean) });
    state.estStart = this.estSpark();   // teşhis: kurulumdaki tahmin
    // kaybedince ya da yıldız için tekrar: bu düzene dönülür
    state.startLayout = JSON.parse(JSON.stringify({ grid: state.grid, rot: state.rot, mod: state.mod, kit: state.kit, steam: state.steam, money: state.res.money }));
    this.hotWord = false; state.boilShown = false;
    Music.play('run', LEVELS[state.round].area);
    this.beginRun(levelTime());
    // her görev türünün ilk oynanışında açıklama balonu bir kez kendiliğinden
    const tt = LEVELS[state.round].task.type;
    META.taskSeen = META.taskSeen || {};
    // L1'de aynı anda iki yazı olmasın: görev L2'de anlatılır
    if (!META.taskSeen[tt] && state.round > 0) { META.taskSeen[tt] = 1; saveMeta(); this.time.delayedCall(300, () => this.showTaskBubble(2500)); }
    const L = LEVELS[state.round];
    // başta tek kelime: patron, sipariş, yarış ya da BAŞLA
    this.popWord(BOSS[state.round] ? '☠ ' + buyuk(BOSS[state.round].name) : L.order ? yazi('kosu.sirali') : L.race ? yazi('kosu.yaris') : yazi('kosu.basla'), '#ffffff', BOSS[state.round] || L.race ? '#8a1a14' : '#2e8a52', 800);
    sfx.start();
    buzz(30);
    this.refreshPhase();
  }

  // koşu bitti: müzik susar, sonuç ezgisi duyulur, sonra sakin menü müziği
  hushMusic(ms) { Music.play(null); this.time.delayedCall(ms, () => { if (state.phase !== 'run') Music.play('menu'); }); }

  endRound(bonus = 0) {
    this.hushMusic(2800);
    if (this.mg) { this.mg.panel.destroy(); this.mgCleanup(this.mg); this.mg = null; }
    this.countText.setVisible(false); this.pText.setVisible(true);
    this.cells.forEach(v => { if (v) { this.setAlert(v, null); v.setAlpha(1); v.svc = 'ok'; } });
    const goal = RULES.goals[state.round];
    const won = this.goalMet() && !state.rivalWon;
    const frac = this.goalFrac();
    const delta = 0;
    state.phase = 'end';
    state.result = { won, spark: state.res.spark, goal, frac, rival: !!state.rivalWon, ord: state.ord ? state.ord.step : null, bonus, delta, round: state.round, last: state.round === NLEV - 1 };
    this.trackEnd(won ? null : state.rivalWon ? 'rival' : 'time');
    // Rekorlar sayaçları: toplam ✦, Mükemmel tamir, oynanan vardiya (patlama boom()'da)
    { const st = META.st = META.st || {}; st.spark = (st.spark || 0) + (state.res.spark || 0); st.perfect = (st.perfect || 0) + ((state.task && state.task.perfect) || 0); if (LEVELS[state.round].daily) st.daily = (st.daily || 0) + 1; }
    if (LEVELS[state.round].daily) {   // 📅 vardiya: ilerleme yok, sadece günün yıldızı, hurda ve seri
      const R = state.result;
      if (won) {
        R.starTime = inPar(LEVELS[state.round], tookSecs(levelTime(), state.goalHitT ?? state.time));
        R.starTask = taskState(LEVELS[state.round].task, state.task).ok && !state.task.boomed;
        R.stars = starsFor(R.starTime, R.starTask);
      }
      this.dailyEnd(won ? R.stars : 0);
    } else if (won) {
      // level geçildi: yıldız, hurda ve kumbara
      const R = state.result, n = state.round;
      // süre yıldızı hedefin tutulduğu ana göre (göreve devam etmek onu kaybettirmez)
      // "Hepsini koy" kullanıldıysa süre yıldızı yok (level en fazla 2 yıldız)
      R.took = tookSecs(levelTime(), state.goalHitT ?? state.time) + (state.contUsed ? CONT_SECS : 0);   // hedefe varış süresi; Devam et: +15 sn gerçek süreye eklenir
      R.starTime = inPar(LEVELS[n], R.took) && state.helpAuto !== n && !state.contUsed;   // Devam et: süre yıldızı gider
      R.starTask = taskState(LEVELS[n].task, state.task).ok && !state.task.boomed;
      R.nearBoom = !!state.task.boomed;
      // level rekoru
      META.best = META.best || {};
      R.record = META.best[n] != null && R.took < META.best[n];
      if (META.best[n] == null || R.took < META.best[n]) { META.best[n] = R.took; META.bestEasy = META.bestEasy || {}; META.bestEasy[n] = !!SET.easy; }
      R.stars = starsFor(R.starTime, R.starTask);
      // yıldızlar ayrı ayrı saklanır, denemeler arasında birleşir
      const old = starBits(n), first = old === 0;
      const bits = old | 1 | (R.starTime ? 2 : 0) | (R.starTask ? 4 : 0);
      R.newStars = bitCount(bits) - bitCount(old);
      R.first = first;
      R.bits = bits;
      META.bits[n] = bits; META.stars[n] = bitCount(bits);
      // hurda: ilk geçişte 2 (+5 patron, +5 her 5. level), her yeni yıldız +1
      R.scrap = (first ? 2 + (BOSS[n] ? 5 : 0) : 0) + R.newStars;
      META.scrap += R.scrap;
      // 🗺 harita sandığı (her 5 levelde, ilk geçişte): 🔩 5 / güçlendirici x2 / kozmetik parça sırayla
      R.chestGot = first && (n + 1) % 5 === 0 ? giveReward(META, mapChest(n)) : null;
      // can geri verilir; patron leveli ilk geçişte 30 dk sınırsız can
      giveLifeBack();
      if (first && BOSS[n]) { META.infUntil = Math.max(Date.now(), META.infUntil || 0) + LIFE.bossInf; R.inf = true; }
      // sıradaki level açılır
      if (n >= (META.unlocked || 0)) { META.unlocked = Math.min(n + 1, NLEV - 1); R.opened = true; }
      R.last = n === NLEV - 1;
      // yardım biter, kayıp serisi sıfırlanır
      META.loseRow = META.loseRow || {}; META.loseRow[n] = 0;
      if (state.help) delete state.help[n];
      if (state.helpVent === n) state.helpVent = -1;
      if (state.helpAuto === n) { R.helpAuto = true; state.helpAuto = -1; }
      saveMeta();
    } else this.countLoss();
    this.refreshPhase();
    if (state.result.daily) { this.dailyResult(); if (won) { sfx.win(); buzz([20, 40, 20]); } return; }
    if (won && LEVELS[state.result.round].id === 'p1-30' && state.result.first) this.showDialog(STORY.win, () => this.showResult(), { who: 'nuri', guest: true });   // final hep Nuri'den
    else this.showResult();
    if (won) { sfx.win(); buzz([20, 40, 20]); }
    else { sfx.lose(); buzz(120); }
  }

  // level hunisi: koşunun sonucu (why = null ise kazanıldı)
  trackEnd(why) {
    const t = state.task || {}, ex = { left: Math.round(state.time), frac: +this.goalFrac().toFixed(2), rep: t.repairs || 0, perf: t.perfect || 0, maxP: Math.round(t.maxP || 0), cont: !!state.contUsed };
    if (state.fuseN) (ex as any).fuse = state.fuseN;
    if (t.vents) (ex as any).vent = t.vents;
    if (why) levelLose(levelRef(), why, ex); else levelWin(levelRef(), ex);
  }

  // aynı levelde üst üste kayıp sayısı (3., 6.… kayıpta yardım teklifi)
  countLoss() {
    META.loseRow = META.loseRow || {};
    META.loseRow[state.round] = (META.loseRow[state.round] || 0) + 1;
    saveMeta();
  }

  // ---------- patlama ----------
  explode() {
    if (this.boomed) return;
    this.boomed = true;
    if (this.mg) { this.mg.panel.destroy(); this.mgCleanup(this.mg); this.mg = null; }
    state.phase = 'boom';
    { const st = META.st = META.st || {}; st.boom = (st.boom || 0) + 1; st.perfect = (st.perfect || 0) + ((state.task && state.task.perfect) || 0); }
    state.pressure = 100;
    this.countText.setVisible(false);
    this.cells.forEach(v => { if (v) this.setAlert(v, null); });
    this.banner.setVisible(false); this.infoUntil = 0;
    state.result = Object.assign(state.result || {}, { boom: true, round: state.round, spark: state.res.spark, goal: RULES.goals[state.round] });
    this.trackEnd('boom');
    if (LEVELS[state.round].daily) this.dailyEnd(0); else this.countLoss();
    this.updateHud(true);
    this.refreshPhase();
    const W = this.W, H = this.H;
    // önce titreme ve siren, sonra BUM
    this.cells.forEach(v => { if (v) this.tweens.add({ targets: v, x: v.x + 3 * D, duration: 40, yoyo: true, repeat: 8 }); });
    this.hushMusic(3600); sfx.siren();
    this.cameras.main.shake(600, 0.004);
    this.time.delayedCall(600, () => {
      sfx.boom(); buzz([200, 60, 300]);
      this.cameras.main.shake(700, 0.03);
      const flash = this.add.rectangle(0, 0, W, H, 0xfff2c4, 1).setOrigin(0).setDepth(95);
      this.tweens.add({ targets: flash, alpha: 0, duration: 500, onComplete: () => flash.destroy() });
      const cx = this.gx + this.cell * this.gcols / 2, cy = this.gy + this.cell * this.grows / 2;
      if (!this.textures.exists('smoke')) {
        const t = this.make.graphics({ add: false });
        t.fillStyle(0xffffff, 1).fillCircle(32, 32, 32);
        t.generateTexture('smoke', 64, 64); t.destroy();
      }
      const fire = this.add.particles(0, 0, 'spark', {
        speed: { min: 200 * D, max: 900 * D }, angle: { min: 0, max: 360 }, lifespan: 900,
        scale: { start: 1.4 * D, end: 0 }, tint: [0xffd84a, 0xff8a3c, 0xffffff, 0xe0564a], gravityY: 500 * D,
        blendMode: 'ADD', emitting: false,
      }).setDepth(92);
      const smoke = this.add.particles(0, 0, 'smoke', {
        speed: { min: 30 * D, max: 160 * D }, angle: { min: 0, max: 360 }, lifespan: 1800,
        scale: { start: 0.6 * D, end: 2.2 * D }, alpha: { start: 0.5, end: 0 }, tint: [0x3a3f52, 0x55596b, 0x2a2e3c],
        emitting: false,
      }).setDepth(91);
      fire.explode(120, cx, cy);
      this.cells.forEach((v, i) => {
        if (!v) return;
        fire.explode(14, v.x, v.y); smoke.explode(4, v.x, v.y);
        const a = Math.atan2(v.y - cy, v.x - cx) + Phaser.Math.FloatBetween(-0.5, 0.5);
        const dist = Phaser.Math.FloatBetween(0.6, 1.1) * Math.max(W, H);
        this.tweens.add({ targets: v, x: v.x + Math.cos(a) * dist, y: v.y + Math.sin(a) * dist - H * 0.2, angle: Phaser.Math.Between(-540, 540), scale: 1.4, duration: 1100, ease: 'Quad.easeOut' });
      });
      smoke.explode(18, cx, cy);
      this.gridG.setAlpha(0.5); if (this.cellBg) this.cellBg.setAlpha(0.5);
      this.boomRoof();
      this.time.delayedCall(1500, () => this.showDialog([META.cos && META.cos.boom === 'confetti' && compId() === 'nuri' ? yazi('sonuc.konfeti') : comp().boom], () => this.showResult(), { soot: true }));
    });
  }

  // komik patlama: kazanın çatısı fırlar, vidalar ve dişliler yay çizip düşer (tek seferlik)
  boomRoof() {
    const fa = this.fac, roofY = fa.y + fa.h * 0.45;
    const pts = this.factoryPts(fa.x, fa.y, fa.w, fa.h).filter(p => p.y <= roofY + 1);
    const roof: any = fa.im ? this.add.container(0, 0).setDepth(96) : this.add.graphics().setDepth(96);
    const poly = [...pts, new Phaser.Math.Vector2(fa.x + fa.w, roofY), new Phaser.Math.Vector2(fa.x, roofY)].map(p => new Phaser.Math.Vector2(p.x - fa.x - fa.w / 2, p.y - roofY));
    if (fa.im) {   // görselin çatı kısmı fırlar, gövdesi yerinde kalır
      const im = assetImage(this, 'hud_boiler', 1); im.setDisplaySize(fa.w, fa.h).setPosition(0, fa.h * 0.05).setCrop(0, 0, im.width, im.height * 0.45); roof.add(im);
    } else roof.fillStyle(0x8a90a6, 1).fillPoints(poly, true).lineStyle(2.5 * D, 0x0b0f1c, 1).strokePoints(poly, true);
    roof.setPosition(fa.x + fa.w / 2, roofY);
    // çatısız kazan: üst kısım arka planla örtülür, kırık kenar çizgisi kalır
    this.add.image(0, 0, this.hallRT.texture).setOrigin(0).setDepth(4).setCrop(fa.x - 3 * D, fa.y - 3 * D, fa.w + 6 * D, roofY - fa.y + 3 * D);   // salonun aynı parçası
    this.add.graphics().setDepth(4)
      .lineStyle(2.5 * D, 0x8a90a6, 1).beginPath().moveTo(fa.x, roofY).lineTo(fa.x + fa.w * 0.25, roofY - 4 * D).lineTo(fa.x + fa.w * 0.5, roofY + 2 * D).lineTo(fa.x + fa.w * 0.75, roofY - 5 * D).lineTo(fa.x + fa.w, roofY).strokePath();
    this.tweens.add({ targets: roof, y: -fa.h * 2, x: roof.x - fa.w * 0.6, angle: -40, duration: 400, ease: 'Back.easeIn', onComplete: () => roof.destroy() });
    // tek seferlik patlama bulutu (konfeti kozmetiğinde konfeti saçılması)
    const bim = assetImage(this, META.cos && META.cos.boom === 'confetti' ? 'fx_confetti' : 'fx_boom', fa.w * 1.7);
    if (bim) {
      const bs = bim.scale; bim.setPosition(fa.x + fa.w / 2, roofY).setDepth(95).setScale(bs * 0.3);
      this.tweens.add({ targets: bim, scale: bs, duration: 180, ease: 'Back.out' });
      this.tweens.add({ targets: bim, alpha: 0, scale: bs * 1.15, delay: 420, duration: 300, onComplete: () => bim.destroy() });
    }
    if (META.cos && META.cos.boom === 'confetti') {   // 🎉 Konfeti: vidalar yerine 18 renkli parça, dönerek düşer
      const cols = [0xff7ab8, 0x4fd6e0, 0xffd84a, 0x5fd38a];
      for (let k = 0; k < 18; k++) {
        const p = this.add.rectangle(fa.x + fa.w * (0.15 + 0.04 * k), roofY, 6 * D, 10 * D, cols[k % 4]).setDepth(96);
        const vx = (k - 8.5) * 16 * D, vy = -(240 + (k * 37 % 5) * 40) * D, gy = 900 * D, x0 = p.x, y0 = p.y, o = { t: 0 };
        this.tweens.add({ targets: o, t: 1, duration: 900, onUpdate: () => { p.setPosition(x0 + vx * o.t, y0 + vy * o.t + gy * o.t * o.t / 2); p.angle = o.t * 720 * (k % 2 ? 1 : -1); }, onComplete: () => p.destroy() });
      }
      return;
    }
    for (let k = 0; k < 6; k++) {
      const p = this.add.graphics().setDepth(96).setPosition(fa.x + fa.w * (0.2 + 0.12 * k), roofY);
      const r = (5 + (k % 3) * 2) * D;
      if (k % 2) { drawGear(p, 0, 0, r); } else { p.fillStyle(0xc9cfdc, 1).fillCircle(0, 0, r * 0.8).lineStyle(2 * D, 0x5a6070, 1).lineBetween(-r * 0.5, 0, r * 0.5, 0); }
      const vx = (k - 2.5) * 40 * D, vy = -(260 + (k % 3) * 60) * D, gy = 900 * D, x0 = p.x, y0 = p.y, o = { t: 0 };
      this.tweens.add({ targets: o, t: 1.2, duration: 1200, onUpdate: () => { p.setPosition(x0 + vx * o.t, y0 + vy * o.t + gy * o.t * o.t / 2); p.angle = o.t * 400 * (k % 2 ? 1 : -1); }, onComplete: () => p.destroy() });
    }
  }
  // kaybedince teşhis kartı: mini harita (en çok kızan makine kırmızı çerçeve + 🔥) ve tahmin çubuğu
  diagCard(k, cx, y0) {
    const L = LEVELS[state.round], q = 22 * D, gw = L.cols * q, gh = L.rows * q, x0 = cx - gw / 2;
    const g = this.add.graphics(); k.add(g);
    const hot = state.hotT || [];
    let hi = -1, hv = 0; hot.forEach((v, i) => { if (state.grid[i] && v > hv) { hv = v; hi = i; } });
    g.fillStyle(0x0b0f1c, 0.7).fillRoundedRect(x0 - 5 * D, y0 - 5 * D, gw + 10 * D, gh + 10 * D, 7 * D);
    for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) {
      const i = r * COLS + c; if (!L.mask[i]) continue;
      const x = x0 + c * q, y = y0 + r * q;
      g.fillStyle(0x2a3456, 1).fillRoundedRect(x + 1 * D, y + 1 * D, q - 2 * D, q - 2 * D, 3 * D);
      const t = state.grid[i];
      if (t && MACHINES[t]) g.fillStyle(MACHINES[t].color, 1).fillCircle(x + q / 2, y + q / 2, 7 * D);
    }
    if (hi >= 0) {
      const x = x0 + (hi % COLS) * q, y = y0 + Math.floor(hi / COLS) * q;
      g.lineStyle(2.5 * D, 0xe0564a, 1).strokeRoundedRect(x, y, q, q, 3 * D);
      k.add(uiIcon(this, 'flame', 16 * D).setPosition(x + q + 9 * D, y - 2 * D));
    }
    // tahmin çubuğu (küçük): kurulumdaki tahmin hedefin altındaysa kırmızı, üstündeyse yeşil + 🔧
    const goal = RULES.goals[state.round], est = state.estStart;
    let y = y0 + gh + 14 * D;
    if (est != null && !L.order) {
      const bw = Math.min(170 * D, this.W * 0.42), h = 16 * D, bx = cx - bw / 2 + 26 * D, f = Math.min(1.3, est / goal), ok = est >= goal;
      const b = this.add.graphics(); k.add(b);
      b.fillStyle(0x0b0f1c, 0.85).fillRoundedRect(bx, y, bw, h, h / 2);
      if (f > 0) b.fillStyle(ok ? 0x5fd38a : 0xe0564a, 1).fillRoundedRect(bx, y, Math.max(h, bw * f / 1.3), h, h / 2);
      b.fillStyle(0xffffff, 1).fillRect(bx + bw / 1.3 - 1 * D, y - 2 * D, 2 * D, h + 4 * D);
      k.add(this.add.text(bx + bw / 2, y + h / 2, `${Math.round(est)} / ${goal}`, { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#ffffff', stroke: '#0b0f1c', strokeThickness: 3 * D }).setOrigin(0.5));
      // etiket: küçük ızgara ikonu + "Düzen" (kurduğun düzenin tavanı)
      const ig = this.add.graphics(); k.add(ig);
      const lx = bx - 62 * D, s3 = 4 * D;
      for (let a = 0; a < 3; a++) for (let c2 = 0; c2 < 3; c2++) ig.fillStyle(0x5b6b9a, 1).fillRect(lx + c2 * (s3 + 1 * D), y + h / 2 - 6.5 * D + a * (s3 + 1 * D), s3, s3);
      k.add(fit(this.add.text(lx + 16 * D, y + h / 2, yazi('sonuc.duzen'), { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#3a2a1a' }).setOrigin(0, 0.5), 43 * D));
      if (ok) k.add(this.add.text(bx + bw + 6 * D, y + h / 2, '🔧', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px' }).setOrigin(0, 0.5));
      y += h;
    }
    return y;
  }
  // kazanınca 3 istatistik hapı: ⏱ süre (rekor altın kenar), Mükemmel n, kazan + en yüksek basınç
  statPills(k, cx, y, R) {
    const s = state.task || {}, h = 26 * D, fs = Math.round(FS.s) + 'px';
    const pills = [];
    const mk = (parts, gold) => {
      const c = this.add.container(0, y); let x = 10 * D;
      parts.forEach(p => { p.setPosition(x + (p.iw ? p.iw / 2 : 0), 0); if (!p.iw) p.setOrigin(0, 0.5); x += (p.iw || p.width) + 4 * D; c.add(p); });
      const w = x + 6 * D, g = this.add.graphics();
      g.fillStyle(0x0b0f1c, 0.7).fillRoundedRect(0, -h / 2, w, h, h / 2);
      if (gold) g.lineStyle(2 * D, 0xf2b234, 1).strokeRoundedRect(0, -h / 2, w, h, h / 2);
      c.addAt(g, 0); c.w = w; pills.push(c); k.add(c);
    };
    const txt = (t, col = '#ffffff') => this.add.text(0, 0, t, { fontFamily: FONT, fontSize: fs, fontStyle: '700', color: col });
    mk([txt(yazi('sayi.sureSn', { n: R.took }))], R.record);
    mk([txt(yazi('genel.mukemmel'), '#7fe3a5'), txt(`${s.perfect || 0}`)], false);
    mk([taskIcon(this, 'pressure', 0, 0, 16 * D), txt(yazi('sayi.yuzde', { n: Math.round(s.maxP || 0) }))], false);
    const gap = 6 * D, tw = pills.reduce((a, p) => a + p.w, 0) + gap * 2;
    let x = cx - tw / 2; pills.forEach(p => { p.x = x; x += p.w + gap; });
  }

  showResult() {
    if (state.result && state.result.daily) { this.dailyResult(); return; }
    if (this.resultBox) this.resultBox.destroy();
    this.setGuide(null);   // el sonuç penceresinin yazılarının üstüne gelmesin
    const W = this.W, H = this.H, R = state.result;
    const k = this.add.container(0, 0).setDepth(100);
    const dim = this.add.rectangle(0, 0, W, H, 0x05070d, 0.72).setOrigin(0).setInteractive();
    const good = R.won && !R.boom;
    const cw = Math.min(W - this.pad * 2, 360 * D), cx = W / 2;
    const n = R.round + 1;
    // üst üste 3. kayıpta yardım teklifi (reddedilirse sonraki 3 kayıpta yine)
    META.loseRow = META.loseRow || {};
    const offerHelp = !good && (META.loseRow[R.round] || 0) >= 3 && (META.loseRow[R.round] % 3 === 0) && !(state.help && state.help[R.round]);
    let title, big, sub, label, style, action; const pills: any[] = [];
    if (!good) {
      title = R.boom ? yazi('sonuc.patladi') : R.rival ? yazi('sonuc.rizaKazandi') : yazi('sonuc.hedefTutmadi');
      big = R.boom ? yazi('genel.level', { n }) : R.ord != null ? `📋 ${R.ord}/${LEVELS[R.round].order.length}` : `✦ ${R.spark} / ${R.goal}`;
      sub = ''; if (state.lifeTaken) pills.push(['heart', META.lives]);
      label = yazi('sonuc.tekrarDene'); style = BTN_GO; action = 'retry';
    } else {
      title = R.last ? yazi('sonuc.sonLevel') : yazi('sonuc.tamam');
      big = '★'.repeat(R.stars) + '☆'.repeat(3 - R.stars);
      if (R.bonus) pills.push(['💎', `+${R.bonus}`]);
      pills.push(['scrap', `+${R.scrap}`]);
      if (R.inf) pills.push(['heart', yazi('sonuc.sinirsizCan', { n: 30 })]);
      if (R.chestGot) pills.push(['🎁', R.chestGot.join(' ')]);
      sub = '';
      label = R.last ? yazi('sonuc.haritayaDon') : yazi('sonuc.sonrakiLevel'); style = BTN_GO; action = R.last ? 'map' : 'next';
    }
    // kart: alertCard stili (bakır çerçeve, pirinç başlık levhası, krem resim alanı); içerik yukarıdan aşağı dizilir
    const card = this.add.container(cx, 0);
    const frame = this.add.graphics(); card.add(frame);
    const L0 = -cw / 2, iw = cw - 32 * D, cTop = 44 * D;
    let y = cTop + 14 * D;
    const inner = this.add.container(0, 0); card.add(inner);
    let missed: any[] = [];
    let t2: any;
    if (good) {   // (ox: dar ekranda yıldızlar portreye binmesin) üç yıldız ayrı çizilir: ★1 hedef, ★2 süre, ★3 görev; kaçanın altında sebep rozeti (sade 6)
      const ss = 46 * D, sp = 54 * D, ox = Math.max(0, 54 * D + 6 * D + sp + ss / 2 - iw / 2), on = [true, !!R.starTime, !!R.starTask];
      t2 = { height: ss, width: sp * 3 };
      on.forEach((o, j) => inner.add(uiIcon(this, o ? 'star' : 'starOff', ss).setPosition(ox + (j - 1) * sp, y + ss / 2)));
      const by = y + ss + 18 * D;
      if (!on[1]) missed.push({ x: ox, ic: 'clock', tip: R.helpAuto ? yazi('sonuc.hepsiniKoydun') : state.contUsed ? yazi('sonuc.devamEttin', { n: CONT_SECS }) : yazi('sonuc.sureYetmedi', { a: R.took, n: LEVELS[R.round].par }) });
      if (!on[2]) {
        const t = LEVELS[R.round].task, ts = state.task || {};
        if (R.nearBoom) missed.push({ x: ox + sp, ic: 'flame', red: true, tip: yazi('sonuc.basincCikti') });
        else {
          const m = { perfect: ['check', yazi('sonuc.mukemmel', { a: ts.perfect || 0, n: t.n })], money: ['gem', `💎 ${ts.earned || 0} → ${t.n}`], cool: ['cool', yazi('sonuc.makineKizdi')], pressure: ['pressure', yazi('sonuc.basinc', { a: Math.round(ts.maxP || 0), n: t.n })], maxRep: ['wrench', yazi('sonuc.tamir', { a: ts.repairs || 0, n: t.n })] }[t.type] || ['clipboard', taskText(t)];
          missed.push({ x: ox + sp, ic: m[0], tip: m[1] });
        }
      }
      missed.forEach(b => {
        const bg = this.add.graphics().fillStyle(b.red ? 0xe0564a : 0x1c1440, 1).fillCircle(b.x, by, 14 * D);
        const ic = (b.ic === 'cool' || b.ic === 'pressure') ? taskIcon(this, b.ic, b.x, by, 16 * D) : uiIcon(this, b.ic, 18 * D).setPosition(b.x, by);
        const z = this.add.zone(b.x, by - 30 * D, sp, 96 * D).setInteractive();
        b.show = () => { const mtx = bg.getWorldTransformMatrix(); uiTip(this, mtx.tx + b.x, mtx.ty + by - 6 * D, b.tip, 700, true); };   // rozetin altında: yıldızları örtmesin
        z.on('pointerup', b.show);
        inner.add([bg, ic, z]);
      });
      if (missed.length && !META.winTipSeen) { META.winTipSeen = 1; saveMeta(); this.time.delayedCall(450, () => { if (this.resultBox === k) missed[0].show(); }); }
    } else {
      t2 = this.add.text(0, y, big, { fontFamily: FONT, fontSize: Math.round(26 * D) + 'px', fontStyle: '700', color: '#3a2205' }).setOrigin(0.5, 0);
      inner.add(t2);
    }
    let av = null;
    if (good) { av = avatarBadge(this, -iw / 2 + 32 * D, y + t2.height / 2, 44 * D); inner.add(av); }   // küçük profil resmi (sade 3d)
    y += t2.height + 6 * D;
    if (good) {
      y += missed.length ? 24 * D : 4 * D;   // kutu içeriğe göre; tip balonu üstte katman olarak açılır
    } else if (offerHelp) {   // eşlikçi portresi + "{ad}, yardım edeyim mi?"
      const pg = compBadge(this, -iw * 0.3, y + 26 * D, 56 * D); inner.add(pg);
      const bt = this.add.text(-iw * 0.08, y + 26 * D, fillLine(yazi('yardim.soru')), { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#3a2205', wordWrap: { width: iw * 0.5 } }).setOrigin(0, 0.5);
      const bw2 = bt.width + 20 * D, bh2 = bt.height + 14 * D, bx = bt.x - 10 * D, byy = bt.y - bh2 / 2;
      const bb = this.add.graphics().fillStyle(0xffffff, 1).fillRoundedRect(bx, byy, bw2, bh2, 12 * D).fillTriangle(bx + 2, byy + bh2 * 0.4, bx + 2, byy + bh2 * 0.75, bx - 12 * D, byy + bh2 * 0.7);
      inner.add([bb, bt]); y += 72 * D;
    } else if (R.boom) {   // patlama: solda büyük isli eşlikçi, sağda mini harita
      const S = 62 * D, fy = y + S * 1.85;
      const cimg = drawCompanion(this, compId(), S, true).setPosition(-iw / 2 + S * 0.85, fy); inner.add(cimg);
      y = Math.max(this.diagCard(inner, iw * 0.2, y + 8 * D), fy) + 4 * D;
    } else {      // teşhis: mini harita (en çok kızan makine) + kurulumdaki tahmin çubuğu
      y = this.diagCard(inner, 0, y) + 4 * D;
    }
    const cBot = y + 12 * D;
    if (av) av.y = (cTop + cBot) / 2;   // portre krem kutuda dikey ortalı
    y = cBot + 14 * D;
    if (good) { this.statPills(card, 0, y + 13 * D, R); card.list.slice(-3).forEach((o: any) => { o.x -= 0; }); y += 26 * D + 12 * D; }
    if (pills.length) {   // ödüller: yan yana haplar (cümle yok)
      const gp = 8 * D, room = cw - 24 * D, rows: any[] = [];   // karta sığmayan hap alt satıra iner (320'de patron ödülleri)
      pills.forEach(([ic, v]) => {
        const p: any = uiPill(this, 0, 0, ic, v, { h: 34 * D, size: FS.l, alpha: 1 });
        let r = rows[rows.length - 1];
        if (!r || r.w + gp + p.pw > room) rows.push(r = { w: -gp, ps: [] });
        r.w += gp + p.pw; r.ps.push(p); card.add(p);
      });
      rows.forEach(r => {
        let px = -r.w / 2; r.ps.forEach(p => { p.setPosition(px + p.pw / 2, y + 17 * D); px += p.pw + gp; });
        y += 34 * D + gp;
      });
      y += 14 * D - gp;
    }
    const bh = 72 * D;   // B2: ana 72D, ikincil 56D
    const GOLD_BTN = { base: 0xf2c94c, dark: 0x9a7424, text: '#3a2205' };
    if (offerHelp) {
      card.add(makeButton(this, 0, y + bh / 2, cw * 0.72, bh, yazi('yardim.dugme'), GOLD_BTN, () => { state.help = state.help || {}; state.help[R.round] = true; state.helpVent = R.round; this.afterResult('retry'); }));
      y += bh + 14 * D;
      const sw = cw * 0.38;
      card.add(makeButton(this, -sw / 2 - 9 * D, y + 28 * D, sw, 56 * D, yazi('sonuc.tekrar'), BTN_GO, () => this.afterResult('retry')));
      card.add(makeButton(this, sw / 2 + 9 * D, y + 28 * D, sw, 56 * D, yazi('sonuc.harita'), BTN_BRASS, () => this.afterResult('map')));
      y += 56 * D;
    } else {
      card.add(makeButton(this, 0, y + bh / 2, cw * 0.72, bh, label, style, () => this.afterResult(action)));
      y += bh + 14 * D;
      const sw = cw * 0.38, canAgain = good && R.bits !== 7;
      if (canAgain) {
        card.add(makeButton(this, -sw / 2 - 9 * D, y + 28 * D, sw, 56 * D, yazi('sonuc.tekrar'), BTN_BRASS, () => this.afterResult('again')));
        if (missed.length) {   // koyu yuvarlak içinde açık konturlu yıldız, düğmenin sağ üst köşesinde
          const bx = -9 * D - 9 * D, byy = y + 3 * D;
          card.add([this.add.graphics().fillStyle(0x1c1440, 1).fillCircle(bx, byy, 11 * D), uiIcon(this, 'starLine', 15 * D).setPosition(bx, byy)]);
        }   // kaçan yıldız: Tekrar biraz öne çıksın
        if (action !== 'map') card.add(makeButton(this, sw / 2 + 9 * D, y + 28 * D, sw, 56 * D, yazi('sonuc.harita'), BTN_BRASS, () => this.afterResult('map')));
        y += 56 * D;
      } else if (action !== 'map') { card.add(makeButton(this, 0, y + 28 * D, cw * 0.5, 56 * D, yazi('sonuc.harita'), BTN_BRASS, () => this.afterResult('map'))); y += 56 * D; }
    }
    const ch = y + 24 * D;
    // çerçeve: Pano (pirinç kenar, mor gövde), krem içerik kutusu, kurdele rengi sonuca göre
    panoFrame(frame, L0, 0, cw, ch);
    frame.fillStyle(UI.creamLo, 1).fillRoundedRect(-iw / 2, cTop, iw, cBot - cTop, 16 * D);
    frame.fillStyle(UI.cream, 1).fillRoundedRect(-iw / 2, cTop + 2 * D, iw, cBot - cTop - 2 * D, 16 * D);
    const th = 56 * D, rc = RIB[good ? 'win' : R.boom ? 'boom' : 'lose'];
    card.add(uiRibbon(this, 0, 0, cw * 0.8, title, th, rc[0], rc[1], FS.h));
    card.add(panoX(this, -L0 - 10 * D, 6 * D, () => this.afterResult('map')));
    card.y = Math.max(th / 2 + 8 * D, H * 0.46 - ch / 2);
    k.add([dim, card]);
    // kaybedince can kırılır: kalp iki yarıya ayrılıp düşer, yerinde "−1" kalır
    if (!good && state.lifeTaken) {
      const hx = -L0 - 30 * D, hy = cTop + 26 * D, r = 16 * D;
      const half = (sd) => {
        const h = this.add.graphics().setPosition(hx, hy);
        h.fillStyle(0xe0564a, 1).fillCircle(sd * r * 0.5, -r * 0.3, r * 0.56).fillTriangle(sd * r * 1.03, -r * 0.12, 0, -r * 0.12, 0, r);
        h.fillStyle(0xe0564a, 1).fillTriangle(0, -r * 0.55, 0, r, sd * r * 0.3, -r * 0.1);
        return h;
      };
      const Lh = half(-1), Rh = half(1);
      Lh.setScale(0); Rh.setScale(0);
      const m1: any = iconText(this, hx, hy, '−1 ❤', FS.l, '#e0564a', { stroke: '#f6ecdb', strokeThickness: 4 * D }).setAlpha(0);
      card.add([Lh, Rh, m1]);
      this.tweens.add({ targets: [Lh, Rh], scale: 1, duration: 160, delay: 250, ease: 'Back.out', onComplete: () => {
        buzz(40); sfx.heart();
        this.tweens.add({ targets: Lh, x: hx - r * 0.5, y: hy + r * 0.9, angle: -25, alpha: 0, duration: 380, ease: 'Quad.in' });
        this.tweens.add({ targets: Rh, x: hx + r * 0.5, y: hy + r * 0.9, angle: 25, alpha: 0, duration: 380, ease: 'Quad.in' });
        this.tweens.add({ targets: m1, alpha: 1, scale: { from: 1.5, to: 1 }, duration: 260, delay: 220 });
      } });
    }
    card.setScale(0.85); this.tweens.add({ targets: card, scale: 1, duration: 160, ease: 'Back.out', onUpdate: () => av && av.syncMask(), onComplete: () => av && av.syncMask() });
    k.setAlpha(0); this.tweens.add({ targets: k, alpha: 1, duration: 150 });
    this.resultBox = k;
    // L2 kazanılınca bir kez: eşlikçi ismini sorar (X = geç); kaydedilirse hemen isimle hitap eder
    if (good && R.round === 1 && !META.nameAsked && !hasName()) this.time.delayedCall(500, () => { if (this.resultBox === k) askName(this, (saved) => { if (saved) this.showDialog([NAME_HELLO], null); }); });
  }

  // sonuç ekranından: 'next' sonraki level, 'retry'/'again' aynı level (Başlat anındaki düzen), 'map' harita
  afterResult(action = 'next') {
    const R = state.result;
    if (this.resultBox) { this.resultBox.destroy(); this.resultBox = null; }
    hideTip();
    this.boomed = false;
    const passed = R && R.won && !R.boom;
    if ((action === 'retry' || action === 'again') && !canPlay(state.round)) { restoreStart(); saveRun(); state.lifeAsk = state.round; this.scene.start('menu', { tab: 'home' }); return; }
    if (action === 'retry' || action === 'again') { restoreStart(); state.retry = true; saveRun(); this.scene.restart(); return; }
    if (!passed || action === 'map' || R.last) {
      const at = R && !R.opened ? R.round : null;   // yeni level açıldıysa harita ona gider, yoksa oynanan levelde açılır
      restoreStart(); saveRun();
      this.scene.start('menu', { tab: R && R.last && passed ? 'home' : 'map', at });
      return;
    }
    // sonraki level: sıfırdan, Nuri Usta önce hikâyeyi anlatır
    setupLevel(R.round + 1);
    // Nuri Usta levelde en fazla 1 balon: bölüm başı > patron > levelin hikâyesi
    const ch = state.round > 0 && LEVELS[state.round].area !== LEVELS[state.round - 1].area && STORY.chapter[LEVELS[state.round].area];
    const one = (ch && ch[0]) || (BOSS[state.round] && BOSS[state.round].lines[0]) || (STORY.rounds[state.round] && STORY.rounds[state.round][0]);
    const rz = compId() === 'riza' && RIZA_LINES[state.round];   // Rıza eşlikçiyken tekrar oynanan levellerde kendi ağzından
    const lines = rz ? [rz] : one ? [one] : [];
    state.storyLines = lines;
    saveRun();
    this.scene.restart();
  }

  drawDanger(dtMs) {
    // basınç yükselince ekran kenarı kırmızı parlar; geri sayımda güçlenir
    const p = state.pressure, g = this.dangerG;
    g.clear();
    if (p < 65 || state.phase !== 'run') return;
    const count = p >= 100;
    this.dangerT = (this.dangerT || 0) + dtMs * (count ? 0.016 : p > 85 ? 0.012 : 0.007);
    const a = count ? 0.55 + 0.35 * Math.sin(this.dangerT) : (0.25 + 0.25 * Math.sin(this.dangerT)) * ((p - 60) / 40);
    const W = this.W, H = this.H, steps = 6, w = (count ? 34 : 22) * D;
    for (let k = 0; k < steps; k++) {
      const t = w * (k + 1) / steps;
      g.fillStyle(0xff3a2a, a * (1 - k / steps) * 0.35);
      g.fillRect(0, 0, W, t); g.fillRect(0, H - t, W, t); g.fillRect(0, 0, t, H); g.fillRect(W - t, 0, t, H);
    }
    const beat = Math.floor(this.dangerT / Math.PI);
    if (beat !== this.lastBeat) { this.lastBeat = beat; if (beat % 2 === 0 && !count) { sfx.pulse(p > 85); buzz(10); } }
  }

  // tek seferlik ölçek vuruşu (tekrar eden tween yok); üst üste gelirse öncekini keser
  pulse(v, sc, half) {
    if (v.pulseTw) { v.pulseTw.stop(); v.setScale(1); }
    v.pulseTw = this.tweens.add({ targets: v, scale: sc, duration: half, yoyo: true, ease: 'Quad.easeOut', onComplete: () => { v.pulseTw = null; v.setScale(1); } });
  }
  // ---------- üretim: uçan "+1", vuruş ve nota (kural sim/core.ts produce) ----------
  fxProduce(i, v, mult, from) {
    const p = PROD[v.type], s = this.cell, c = this.cellCenter(i);
    let px = c.x, py = c.y - s * 0.3, dx = 0, dy = -1;
    if (from >= 0) {
      this.flowEnergy(from, i);
      [dx, dy] = DIRS[this.rotOf(i)];
      px = c.x + dx * s * 0.42; py = c.y + dy * s * 0.42;
    }
    const fz = Math.round(s * 0.15), pt = this.add.text(0, 0, `+${mult}`, { fontFamily: FONT, fontSize: fz + 'px', fontStyle: '700', color: RES[p.out].color, stroke: '#0b0f1c', strokeThickness: 3 * D }).setOrigin(1, 0.5);
    const pi = iconImg(this, RES[p.out].sym, fz * 1.1).setOrigin(0, 0.5).setX(2 * D);   // çizilmiş ikon (önbellekli doku)
    const pop = this.add.container(px, py, [pt, pi]).setDepth(60), tr = this.trainMult(i) > 1 && mult === RULES.trainMult ? this.trackOf(i) : 0;
    if (tr) pop.add(iconImg(this, tr === 2 ? 'train2' : 'train', fz * 1.1).setOrigin(0, 0.5).setX(4 * D + fz * 1.1));   // 🚂 iki kat üretim
    this.tweens.add({ targets: pop, x: px + dx * s * 0.3, y: py + dy * s * 0.3, alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => pop.destroy() });
    this.pulse(v, 1.08, 60);   // üretim vuruşu: tek seferlik 1→1.08→1 (120 ms)
    Music.note(v.type, i);
  }

}
