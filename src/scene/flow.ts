import { GOLD, LEVELS, RES_SYM, goalText, taskState, taskText } from '../data/levels';
import Phaser from 'phaser';
import { Music, beep, boomSound, buzz, sfx } from '../audio';
import { INFO, MACHINES } from '../data/machines';
import { BOSS, DIRS, PROD, RES, RULES } from '../data/rules';
import { STORY } from '../data/story';
import { BTN_BRASS, BTN_GO, makeButton, taskIcon } from '../draw';
import { LIFE, META, bitCount, canPlay, giveLifeBack, levelTime, lifeFree, restoreStart, saveMeta, saveRun, setupLevel, starBits, starsFor, state, takeLife } from '../state';
import { C, COLS, D, FONT, ROWS } from '../theme';

// Build sahnesinin bir parçası: yöntemler sahneye eklenir (bkz. scene/Build.ts)
export class FlowPart {
  [key: string]: any;

  // ---------- açıklama kartı ----------
  setBanner(title, body, accent) {
    const { w, h } = this.bannerSize, g = this.bannerG;
    g.clear();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(0, 4 * D, w, h, 16 * D);
    g.fillStyle(0x232c4a, 0.97).fillRoundedRect(0, 0, w, h, 16 * D);
    g.lineStyle(2 * D, accent || C.brass, 1).strokeRoundedRect(0, 0, w, h, 16 * D);
    this.bannerT1.setText(title);
    this.bannerT2.setText(body);
    this.banner.setVisible(true);
  }
  showInfo(type) {
    const m = MACHINES[type], info = INFO[type];
    this.setBanner(info.title + '   ' + info.recipe, info.body, m.color);
    this.infoUntil = this.time.now + 2800;
  }
  tutorial() {
    // göster, anlatma: ilk 6 levelde el işareti ve yanıp sönen kare yol gösterir
    this.slots.forEach(s => s.ring.setVisible(false));
    this.goRing.setVisible(false);
    if (!(this.infoUntil && this.time.now < this.infoUntil) && !this.pickMod) this.banner.setVisible(false);
    if (this.dialog || this.mg || this.choice || this.shop) { this.setGuide(null); return; }
    const g = this.guideSpec();
    if (g && g.ring) { const sl = this.slots.find(s => s.type === g.ring); if (sl) sl.ring.setVisible(true); }
    if (g && g.go) this.goRing.setVisible(true);
    this.setGuide(g);
    if (state.phase === 'run' && state.round === 0 && !state.tutorialDone && state.time < levelTime() - 20) { state.tutorialDone = true; META.tutorialDone = true; saveMeta(); }
  }
  // boş kare önerisi: Krank için sağı ve altı boş, ortaya yakın kare
  suggestCrank() {
    let best = -1, bs = -1e9;
    const cx = (this.gcols - 1) / 2, cy = (this.grows - 1) / 2;
    for (let i = 0; i < COLS * ROWS; i++) {
      if (!this.free(i)) continue;
      const r = this.nb(i, 1), d = this.nb(i, 2);
      const sc = (r >= 0 && this.free(r) ? 3 : 0) + (d >= 0 && this.free(d) ? 3 : 0) - Math.hypot(i % COLS - cx, Math.floor(i / COLS) - cy) * 0.5;
      if (sc > bs) { bs = sc; best = i; }
    }
    return best;
  }
  // bir Krank'ın okunun gösterdiği boş kare (çıkışı da boş olan önce)
  portCell() {
    let best = -1, bs = -1;
    state.grid.forEach((t, i) => {
      if (t !== 'crank') return;
      this.crankPorts(i).forEach(d => {
        const j = this.nb(i, d); if (j < 0 || !this.free(j)) return;
        const up = this.nb(j, 0), sc = up >= 0 && this.free(up) ? 2 : up < 0 ? 0 : 1;
        if (sc > bs) { bs = sc; best = j; }
      });
    });
    return best;
  }
  guideSpec() {
    const n = state.round, k = state.kit || {};
    if (n > 5) return null;   // el işareti sadece öğretici levellerde (1-6)
    const slotPos = t => { const s = this.slots.find(x => x.type === t); return s ? { x: s.x, y: s.y } : null; };
    if (state.phase === 'build') {
      if (this.pickMod) {
        const ms = state.grid.map((t, i) => (t && t !== 'crank' && !state.mod[i] ? i : -1)).filter(i => i >= 0);
        const tgt = ms.length ? ms[0] : -1;
        return tgt >= 0 ? { key: 'mod' + tgt, tap: this.cellCenter(tgt), cells: ms } : null;
      }
      if (n > 5) return null;
      const prods = state.grid.map((t, i) => (t === 'press' || t === 'mint' ? i : -1)).filter(i => i >= 0);
      // sorunlar önce: enerji almayan ya da çıkışı kapalı makine
      const dead = prods.find(i => !this.suppliers(i).length);
      if (dead != null) { const j = this.portCell(); if (j >= 0) return { key: 'dead' + dead + '>' + j, drag: [this.cellCenter(dead), this.cellCenter(j)], cells: [j], red: dead }; }
      const blk = prods.find(i => this.outputBlocked(i));
      if (blk != null) return { key: 'blk' + blk, tap: this.cellCenter(blk), red: blk };
      // sıradaki kit parçası
      const nextProd = (k.press || 0) > 0 ? 'press' : (k.mint || 0) > 0 ? 'mint' : null;
      const pc = nextProd ? this.portCell() : -1;
      if (nextProd && pc >= 0) return { key: nextProd + pc, drag: [slotPos(nextProd), this.cellCenter(pc)], cells: [pc], ring: nextProd };
      if ((k.crank || 0) > 0) { const c = this.suggestCrank(); if (c >= 0) return { key: 'crank' + c, drag: [slotPos('crank'), this.cellCenter(c)], cells: [c], ring: 'crank' }; }
      if ((k.fan || 0) > 0) {
        let best = -1, bs = -1;
        for (let i = 0; i < COLS * ROWS; i++) { if (!this.free(i)) continue; let c = 0; for (let d = 0; d < 4; d++) { const j = this.nb(i, d); if (j >= 0 && state.grid[j]) c++; } if (c > bs) { bs = c; best = i; } }
        if (best >= 0) return { key: 'fan' + best, drag: [slotPos('fan'), this.cellCenter(best)], cells: [best], ring: 'fan' };
      }
      if (this.modChips && this.modChips.list.length) { const z = this.modChips.list.find(o => o.type === 'Zone'); if (z) return { key: 'chip', tap: { x: z.x, y: z.y } }; }
      if (state.grid.some(Boolean)) { const bw = Math.min(this.W * 0.38, 170 * D); return { key: 'go', tap: { x: this.goBtn.x - bw * 0.42, y: this.goBtn.y + 6 * D }, angle: 35, go: true }; }
      return null;
    }
    if (state.phase === 'run') {
      if (n > 5 && state.serviceTaught) return null;
      // ısınan makineye dokun
      let hot = -1, hh = 0;
      state.grid.forEach((t, i) => { const h = state.heat[i] || 0; if (t && h >= RULES.needAt && h > hh) { hh = h; hot = i; } });
      if (n === 3 && hh >= 0.9 && !(state.task && state.task.vents) && state.res.money >= this.ventCost()) return { key: 'vent', tap: { x: this.ventBtn.x, y: this.ventBtn.y } };
      if (n === 5 && state.pressure >= 30 && !state.boilShown) { this.time.delayedCall(2500, () => { state.boilShown = true; }); const tk = LEVELS[n].task, ny = tk.type === 'pressure' ? this.facLevel(tk.n / 100) : this.fac.y + this.fac.h * 0.6; return { key: 'boil', tap: { x: this.fac.x - 6 * D, y: ny + 2 * D }, angle: 35 }; }
      if (hot >= 0 && (n <= 1 || !state.serviceTaught)) return { key: 'hot' + hot, tap: this.cellCenter(hot), cells: [hot] };
    }
    return null;
  }
  // el işareti: dokun (tap) ya da sürükle (drag); hedef kareler yanıp söner
  setGuide(g) {
    const key = g ? g.key : null;
    if (key === this.guideKey) return;
    this.guideKey = key;
    if (this.guideChain) { this.guideChain.stop(); this.guideChain = null; }
    if (this.guideHand) { this.tweens.killTweensOf(this.guideHand); this.guideHand.destroy(); this.guideHand = null; }
    if (this.guideFlash) { this.tweens.killTweensOf(this.guideFlash); this.guideFlash.destroy(); this.guideFlash = null; }
    if (!g) return;
    const s = this.cell, gap = Math.max(2, s * 0.04);
    const f = this.add.graphics().setDepth(7);
    (g.cells || []).forEach(j => { const x = this.gx + (j % COLS) * s, y = this.gy + Math.floor(j / COLS) * s; f.fillStyle(0xffe066, 0.35).fillRoundedRect(x + gap, y + gap, s - gap * 2, s - gap * 2, s * 0.14); f.lineStyle(3 * D, 0xffe066, 1).strokeRoundedRect(x + gap, y + gap, s - gap * 2, s - gap * 2, s * 0.14); });
    if (g.red != null) { const j = g.red, x = this.gx + (j % COLS) * s, y = this.gy + Math.floor(j / COLS) * s; f.lineStyle(4 * D, 0xff5a4a, 1).strokeRoundedRect(x + gap, y + gap, s - gap * 2, s - gap * 2, s * 0.14); }
    this.tweens.add({ targets: f, alpha: { from: 1, to: 0.25 }, duration: 450, yoyo: true, repeat: -1 });
    this.guideFlash = f;
    const hs = Math.round(Math.min(this.W * 0.12, 48 * D));
    const h = this.add.text(0, 0, '👆', { fontFamily: FONT, fontSize: hs + 'px' }).setOrigin(0.35, 0.05).setDepth(120);
    this.guideHand = h;
    if (g.drag && g.drag[0] && g.drag[1]) {
      const [a, b] = g.drag;
      h.setPosition(a.x, a.y);
      this.guideChain = this.tweens.chain({ targets: h, loop: -1, tweens: [
        { alpha: 1, scale: { from: 1.15, to: 1 }, duration: 250 },
        { x: b.x, y: b.y, duration: 800, ease: 'Sine.easeInOut' },
        { alpha: 0, duration: 250, delay: 250 },
        { x: a.x, y: a.y, duration: 10 },
      ] });
    } else if (g.tap) {
      h.setPosition(g.tap.x, g.tap.y).setAngle(g.angle || 0);
      this.tweens.add({ targets: h, y: g.tap.y + 12 * D, scale: 0.9, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  // ---------- tur akışı ----------
  canFinish() { return state.phase === 'run' && this.goalMet(); }
  // hedef: sıralı siparişte bütün adımlar, yoksa ✦ hedefi
  goalMet() {
    const L = LEVELS[state.round];
    if (L.order) return !!state.ord && state.ord.step >= L.order.length;
    return state.res.spark >= RULES.goals[state.round];
  }
  goalFrac() {
    const L = LEVELS[state.round];
    if (!L.order) return Math.min(1, state.res.spark / RULES.goals[state.round]);
    const o = state.ord; if (!o) return 0;
    if (o.step >= L.order.length) return 1;
    return (o.step + Math.min(1, this.orderGot() / L.order[o.step].n)) / L.order.length;
  }
  // 📋 sıralı sipariş: şu anki adımda üretilen miktar
  prodOf(res) { return res === 'money' ? (state.task ? state.task.earned : 0) : state.res.spark; }
  orderGot() { const L = LEVELS[state.round], o = state.ord; if (!o || o.step >= L.order.length) return 0; return Math.max(0, this.prodOf(L.order[o.step].res) - o.base); }
  tickOrder() {
    const L = LEVELS[state.round], o = state.ord;
    if (!L.order || !o || o.step >= L.order.length) return;
    const cur = L.order[o.step], got = this.orderGot();
    if (got < cur.n) return;
    o.step++;
    if (o.step < L.order.length) {
      // bu adımda üretilen fazlalık sadece bir sonraki adıma taşınır, en fazla o adımın yarısı
      const nx0 = L.order[o.step], now = this.prodOf(nx0.res);
      const extra = nx0.res === cur.res ? got - cur.n : now - (o.nextBase ?? now);
      o.base = now - Math.min(Math.max(0, extra), Math.floor(nx0.n / 2));
      o.nextBase = o.step + 1 < L.order.length ? this.prodOf(L.order[o.step + 1].res) : null;
      const nx = L.order[o.step];
      this.popWord(`📋 ${o.step}/${L.order.length} ✓`, '#bff6ff', '#1f5a6e', 900);
      [659, 880, 1175].forEach((f, k) => setTimeout(() => beep(f, 0.09, 'triangle', 0.14), k * 80)); buzz([15, 20, 15]);
    }
  }
  // 🏁 Mükemmel tamir Rıza'yı geri iter (çubuğunda kısa bir "−" görünür)
  pushRival() {
    if (state.rival == null || state.goalHitT != null || state.phase !== 'run') return;
    const goal = RULES.goals[state.round];
    state.rival = Math.max(0, state.rival - goal * RULES.rivalPush);
    const b = this.bar, x = b.x + b.w * state.rival / goal, y = b.y + b.h + 7 * D;
    const t = this.add.text(x, y, '−', { fontFamily: FONT, fontSize: Math.round(22 * D) + 'px', fontStyle: '700', color: '#ff8a7c', stroke: '#0b0f1c', strokeThickness: 4 * D }).setOrigin(0.5).setDepth(60);
    this.tweens.add({ targets: t, x: x - 18 * D, alpha: 0, duration: 700, onComplete: () => t.destroy() });
    if (!state.pushTaught) { state.pushTaught = true; this.popWord('RIZA ◀', '#ffb3ab', '#7a1a12', 700); }
  }
  // 🏁 Paslı Rıza yarışı: onun çubuğu ilerler; hedefe senden önce ulaşırsa level kaybedilir
  tickRace(dt) {
    const L = LEVELS[state.round];
    if (!L.race || state.rival == null || state.goalHitT != null || this.dialog) return;
    const goal = RULES.goals[state.round], t = levelTime() - state.time;
    const wob = 1 + 0.35 * Math.sin(t * 0.45) * Math.sin(t * 0.17 + 1);   // bazen hızlanır, bazen yavaşlar
    state.rival = Math.min(goal, state.rival + goal / (levelTime() * L.race) * wob * dt);
    if (state.rival >= goal) { state.rivalWon = true; this.endRound(); }
  }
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
    // hedef bütün kite göre hesaplanır: kitte makine kaldıysa bir kez uyar
    if (this.kitLeft() > 0 && !this.kitWarned) {
      this.kitWarned = true; sfx.bad();
      this.popWord(`+${this.kitLeft()} MAKİNE`, '#ffe3a8', '#7a4a05', 900); this.slots.forEach(s => s.ring.setVisible((state.kit[s.type] || 0) > 0));
      return;
    }
    // can: Başlat'ta düşer, kazanırsan geri gelir. Can yoksa level penceresine dön (orada doldurulabilir)
    if (!canPlay(state.round)) { sfx.bad(); saveRun(); state.lifeAsk = state.round; this.scene.start('menu', { tab: 'home' }); return; }
    takeLife(state.round);
    // kaybedince ya da yıldız için tekrar: bu düzene dönülür
    state.startLayout = JSON.parse(JSON.stringify({ grid: state.grid, rot: state.rot, mod: state.mod, kit: state.kit, steam: state.steam, money: state.res.money }));
    state.pressure = 0; this.hotWord = false; state.boilShown = false;
    state.phase = 'run';
    Music.reset();
    state.time = levelTime();
    state.res.spark = 0;
    state.res.energy = 0;
    state.buf.fill(0);
    state.task = { perfect: 0, repairs: 0, earned: 0, hot: false, maxP: 0 };
    // her görev türünün ilk oynanışında açıklama balonu bir kez kendiliğinden
    const tt = LEVELS[state.round].task.type;
    META.taskSeen = META.taskSeen || {};
    if (!META.taskSeen[tt]) { META.taskSeen[tt] = 1; saveMeta(); this.time.delayedCall(300, () => this.showTaskBubble(2500)); }
    state.goalHitT = null; state.keepGoing = null;   // hedef tutunca görev seçimi
    state.goldI = -1; state.goldLeft = 0; state.goldT = LEVELS[state.round].gold ? LEVELS[state.round].gold * 0.5 : null;   // 3. yıldız görevi sayaçları
    state.boomT = this.boomDelay();
    // her makine biraz farklı ısınır, böylece uyarılar aynı anda gelmez
    this.cells.forEach((v, i) => {
      if (!v) return;
      v.t = 0; v.boost = null; v.stalled = false; v.svc = 'ok';
      v.rateJ = Phaser.Math.FloatBetween(0.8, 1.2);
      state.heat[i] = Math.max(state.heat[i] || 0, Phaser.Math.FloatBetween(0, 0.25));
    });
    state.joltT = BOSS[state.round] && BOSS[state.round].jolt;
    // 3. yıldız görevi: başta gösterilir, tur boyunca alttaki yazıda ilerler
    const L = LEVELS[state.round];
    state.ord = L.order ? { step: 0, base: 0, nextBase: 0 } : null;          // 📋 sıralı sipariş
    state.rival = L.race ? 0 : null; state.rivalWon = false;     // 🏁 Rıza yarışı
    // başta tek kelime: patron, sipariş, yarış ya da BAŞLA
    this.popWord(BOSS[state.round] ? '☠ ' + BOSS[state.round].name.toUpperCase() : L.order ? '📋 SIRALI' : L.race ? '🏁 YARIŞ!' : 'BAŞLA!', '#ffffff', BOSS[state.round] || L.race ? '#8a1a14' : '#2e8a52', 800);
    beep(392, 0.12, 'triangle', 0.2); setTimeout(() => beep(523, 0.12, 'triangle', 0.2), 110); setTimeout(() => beep(784, 0.2, 'triangle', 0.2), 220);
    buzz(30);
    this.refreshPhase();
  }

  endRound(bonus = 0) {
    if (this.mg) { this.mg.panel.destroy(); this.mgCleanup(this.mg); this.mg = null; }
    this.countText.setVisible(false); this.pText.setVisible(true);
    this.cells.forEach(v => { if (v) { this.setAlert(v, null); v.setAlpha(1); v.svc = 'ok'; } });
    const goal = RULES.goals[state.round];
    const won = this.goalMet() && !state.rivalWon;
    const frac = this.goalFrac();
    const delta = 0;
    state.phase = 'end';
    state.result = { won, spark: state.res.spark, goal, frac, rival: !!state.rivalWon, ord: state.ord ? state.ord.step : null, bonus, delta, round: state.round, last: state.round === RULES.goals.length - 1 };
    if (won) {
      // level geçildi: yıldız, hurda ve kumbara
      const R = state.result, n = state.round;
      // süre yıldızı hedefin tutulduğu ana göre (göreve devam etmek onu kaybettirmez)
      R.starTime = (state.goalHitT ?? state.time) / levelTime() >= RULES.timeStar;
      R.starTask = taskState(LEVELS[n].task, state.task).ok && !state.task.boomed;
      R.nearBoom = !!state.task.boomed;
      R.stars = starsFor(R.starTime ? levelTime() : 0, levelTime(), R.starTask);
      // yıldızlar ayrı ayrı saklanır, denemeler arasında birleşir
      const old = starBits(n), first = old === 0;
      const bits = old | 1 | (R.starTime ? 2 : 0) | (R.starTask ? 4 : 0);
      R.newStars = bitCount(bits) - bitCount(old);
      R.bits = bits;
      META.bits[n] = bits; META.stars[n] = bitCount(bits);
      // hurda: ilk geçişte 2 (+5 patron, +5 her 5. level), her yeni yıldız +1
      R.scrap = (first ? 2 + (BOSS[n] ? 5 : 0) + ((n + 1) % 5 === 0 ? 5 : 0) : 0) + R.newStars;
      META.scrap += R.scrap;
      // can geri verilir; patron leveli ilk geçişte 30 dk sınırsız can
      giveLifeBack();
      if (first && BOSS[n]) { META.infUntil = Date.now() + LIFE.bossInf; R.inf = true; }
      // sıradaki level açılır
      if (n >= (META.unlocked || 0)) META.unlocked = Math.min(n + 1, LEVELS.length - 1);
      R.last = n === LEVELS.length - 1;
      saveMeta();
    }
    this.refreshPhase();
    if (state.result.last && won) this.showDialog(STORY.win, () => this.showResult());
    else this.showResult();
    if (won) { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.14, 'triangle', 0.2), i * 100)); buzz([20, 40, 20]); }
    else { beep(220, 0.3, 'sawtooth', 0.15); setTimeout(() => beep(150, 0.4, 'sawtooth', 0.15), 200); buzz(120); }
  }

  // ---------- patlama ----------
  explode() {
    if (this.boomed) return;
    this.boomed = true;
    if (this.mg) { this.mg.panel.destroy(); this.mgCleanup(this.mg); this.mg = null; }
    state.phase = 'boom';
    state.pressure = 100;
    this.countText.setVisible(false);
    this.cells.forEach(v => { if (v) this.setAlert(v, null); });
    this.banner.setVisible(false); this.infoUntil = 0;
    state.result = Object.assign(state.result || {}, { boom: true, round: state.round });
    this.updateHud(true);
    this.refreshPhase();
    const W = this.W, H = this.H;
    // önce titreme ve siren, sonra BUM
    this.cells.forEach(v => { if (v) this.tweens.add({ targets: v, x: v.x + 3 * D, duration: 40, yoyo: true, repeat: 8 }); });
    [880, 660, 880, 660].forEach((f, k) => setTimeout(() => beep(f, 0.12, 'square', 0.12), k * 130));
    this.cameras.main.shake(600, 0.004);
    this.time.delayedCall(600, () => {
      boomSound(); buzz([200, 60, 300]);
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
      this.gridG.setAlpha(0.5);
      this.time.delayedCall(1500, () => this.showDialog(STORY.boom, () => this.showResult()));
    });
  }

  showResult() {
    if (this.resultBox) this.resultBox.destroy();
    const W = this.W, H = this.H, R = state.result;
    const k = this.add.container(0, 0).setDepth(100);
    const dim = this.add.rectangle(0, 0, W, H, 0x05070d, 0.72).setOrigin(0).setInteractive();
    const cw = Math.min(W - this.pad * 2, 360 * D), ch = cw * 1.02;
    const cx = W / 2, cy = H * 0.45;
    const good = R.won && !R.boom;
    const g = this.add.graphics();
    g.fillStyle(C.copperDark, 1).fillRoundedRect(cx - cw / 2, cy - ch / 2 + 6 * D, cw, ch, 22 * D);
    g.fillStyle(0x1d2540, 1).fillRoundedRect(cx - cw / 2, cy - ch / 2, cw, ch, 22 * D);
    g.lineStyle(3 * D, good ? 0x5fd38a : R.boom ? 0xff8a3c : 0xe0564a, 1).strokeRoundedRect(cx - cw / 2, cy - ch / 2, cw, ch, 22 * D);
    const n = R.round + 1;
    let title, big, sub, label, style, action;
    if (R.boom || !R.won) {
      title = R.boom ? 'FABRİKA PATLADI!' : R.rival ? 'Paslı Rıza kazandı!' : 'Hedef tutmadı';
      big = R.boom ? `Level ${n}` : R.ord != null ? `📋 Sipariş ${R.ord}/${LEVELS[R.round].order.length}` : `✦ ${R.spark} / ${R.goal}`;
      sub = R.boom ? 'Sıcak makineler kazana buhar bastı, kazan %100 oldu.\nIsınanı erken soğut: Mükemmel tamir kazanı da boşaltır.'
        : R.rival ? 'Rıza siparişi senden önce bitirdi.\nTekrar dene: kırmızı çubuktan önce hedefe ulaş!'
        : `Kurduğun düzen korunur, makineler soğuk başlar.\nYerleşimi değiştirip tekrar dene.`;
      if (state.lifeTaken) sub += `\n❤ ${META.lives} kaldı`;
      label = '↻  Tekrar dene'; style = BTN_GO; action = 'retry';
    } else {
      title = R.last ? 'Bütün leveller bitti!' : `Level ${n} geçildi!`;
      big = '★'.repeat(R.stars) + '☆'.repeat(3 - R.stars);
      const extra = [];
      if (R.bonus) extra.push(`Erken bitirme: +${R.bonus} 💎`);
      extra.push(`+${R.scrap} 🔩 hurda`);
      if (R.inf) extra.push('❤ ∞ 30 dk');
      const chk = ok => ok ? '✓' : '✗';
      sub = `★ Hedef ✓   ★ Süre ${chk(R.starTime)}   ★ Görev ${chk(R.starTask)}\n` + extra.join('   ') + '\n' + (R.nearBoom ? 'Basınç patladı: görev yıldızı kaçtı.' : R.last ? 'Festival fenerleri senin sayende yanıyor!' : (BOSS[R.round + 1] ? `Sonraki: ☠ Patron leveli (${goalText(LEVELS[R.round + 1])})` : `Sonraki: Level ${n + 1} (${goalText(LEVELS[R.round + 1])})`));
      label = R.last ? 'Haritaya dön' : 'Sonraki level  ▶'; style = BTN_GO; action = R.last ? 'map' : 'next';
      if (R.bits !== 7) sub = sub.replace('\n', `\nToplam: ${'★'.repeat(bitCount(R.bits))}${'☆'.repeat(3 - bitCount(R.bits))}${R.newStars ? `  (+${R.newStars} yeni)` : ''}\n`);
    }
    const t1 = this.add.text(cx, cy - ch * 0.36, title, { fontFamily: FONT, fontSize: Math.round(cw * (R.boom ? 0.088 : 0.09)) + 'px', fontStyle: '700', color: good ? '#7fe3a5' : R.boom ? '#ffb36b' : '#ff8a7c' }).setOrigin(0.5);
    const t2 = this.add.text(cx, cy - ch * 0.2, big, { fontFamily: FONT, fontSize: Math.round(cw * (good ? 0.12 : 0.08)) + 'px', fontStyle: '700', color: '#ffd84a' }).setOrigin(0.5);
    const t3 = this.add.text(cx, cy - ch * 0.01, sub, { fontFamily: FONT, fontSize: Math.round(cw * 0.042) + 'px', fontStyle: '500', color: C.dim, align: 'center', lineSpacing: 4 * D, wordWrap: { width: cw - 28 * D } }).setOrigin(0.5);
    const bh = Math.min(ch * 0.16, 52 * D);
    const btn = makeButton(this, cx, cy + ch * 0.2, cw * 0.72, bh, label, style, () => this.afterResult(action));
    k.add([dim, g, t1, t2, t3, btn]);
    // 3. yıldızın altında görevin ikonu + değeri (başarısızsa gri)
    if (good) {
      const tk = LEVELS[R.round].task, s = state.task || {};
      const val = tk.type === 'perfect' ? `${Math.min(s.perfect || 0, tk.n)}/${tk.n}` : tk.type === 'money' ? `${Math.min(s.earned || 0, tk.n)}/${tk.n}`
        : tk.type === 'cool' ? (R.starTask ? '✓' : '✗') : tk.type === 'pressure' ? `%${Math.round(s.maxP || 0)}` : `${s.repairs || 0}/${tk.n}`;
      t2.y -= 12 * D;
      const sx = t2.x + t2.width / 3, sy = t2.y + t2.height / 2 + 6 * D, isz = 18 * D;
      const vt = this.add.text(0, sy, val, { fontFamily: FONT, fontSize: Math.round(14 * D) + 'px', fontStyle: '700', color: R.starTask ? '#ffe3a8' : '#8a8fa0' }).setOrigin(0, 0.5);
      const ic = taskIcon(this, tk.type, 0, sy, isz, !R.starTask), w = ic.iw + 4 * D + vt.width;
      ic.x = sx - w / 2 + ic.iw / 2;
      vt.setX(sx - w / 2 + ic.iw + 4 * D);
      k.add([ic, vt]);
    }
    // ikinci sıra: yıldız için tekrar ve harita
    const y2 = cy + ch * 0.2 + bh * 1.2, sw = cw * 0.4;
    const canAgain = good && R.bits !== 7;
    const mapAct = 'map';
    if (canAgain) {
      k.add(makeButton(this, cx - sw / 2 - 5 * D, y2, sw, bh * 0.8, '↻ Yıldız için', { base: 0x8fb4ff, dark: 0x3e62b0, text: '#0d1a33' }, () => this.afterResult('again')));
      if (action !== 'map' && action !== 'replayEnd') k.add(makeButton(this, cx + sw / 2 + 5 * D, y2, sw, bh * 0.8, '⌂  Harita', BTN_BRASS, () => this.afterResult('map')));
    } else if (action !== 'map' && action !== 'replayEnd') k.add(makeButton(this, cx, y2, cw * 0.5, bh * 0.8, '⌂  Harita', BTN_BRASS, () => this.afterResult(mapAct)));
    // kaybedince can kırılır: kalp iki yarıya ayrılıp düşer, yerinde "−1" kalır
    if (!good && state.lifeTaken) {
      const hx = cx + cw / 2 - 34 * D, hy = cy - ch / 2 + 34 * D, r = 18 * D;
      const half = (sd) => {
        const h = this.add.graphics().setPosition(hx, hy);
        h.fillStyle(0xe0564a, 1).fillCircle(sd * r * 0.5, -r * 0.3, r * 0.56).fillTriangle(sd * r * 1.03, -r * 0.12, 0, -r * 0.12, 0, r);
        h.fillStyle(0xe0564a, 1).fillTriangle(0, -r * 0.55, 0, r, sd * r * 0.3, -r * 0.1);
        return h;
      };
      const L = half(-1), Rh = half(1);
      L.setScale(0); Rh.setScale(0);
      const m1 = this.add.text(hx, hy, '−1 ❤', { fontFamily: FONT, fontSize: Math.round(r * 1.1) + 'px', fontStyle: '700', color: '#ff8a7c', stroke: '#1d2540', strokeThickness: 4 * D }).setOrigin(0.5).setAlpha(0);
      k.add([L, Rh, m1]);
      this.tweens.add({ targets: [L, Rh], scale: 1, duration: 160, delay: 250, ease: 'Back.out', onComplete: () => {
        buzz(40); beep(300, 0.12, 'triangle', 0.14); setTimeout(() => beep(180, 0.2, 'triangle', 0.14), 90);
        this.tweens.add({ targets: L, x: hx - r * 0.5, y: hy + r * 0.9, angle: -25, alpha: 0, duration: 380, ease: 'Quad.in' });
        this.tweens.add({ targets: Rh, x: hx + r * 0.5, y: hy + r * 0.9, angle: 25, alpha: 0, duration: 380, ease: 'Quad.in' });
        this.tweens.add({ targets: m1, alpha: 1, scale: { from: 1.5, to: 1 }, duration: 260, delay: 220 });
      } });
    }
    k.setAlpha(0); this.tweens.add({ targets: k, alpha: 1, duration: 200 });
    this.resultBox = k;
  }

  // sonuç ekranından: 'next' sonraki level, 'retry'/'again' aynı level (Başlat anındaki düzen), 'map' harita
  afterResult(action = 'next') {
    const R = state.result;
    if (this.resultBox) { this.resultBox.destroy(); this.resultBox = null; }
    this.boomed = false;
    const passed = R && R.won && !R.boom;
    if ((action === 'retry' || action === 'again') && !canPlay(state.round)) { restoreStart(); saveRun(); state.lifeAsk = state.round; this.scene.start('menu', { tab: 'home' }); return; }
    if (action === 'retry' || action === 'again') { restoreStart(); state.retry = true; saveRun(); this.scene.restart(); return; }
    if (!passed || action === 'map' || R.last) {
      restoreStart(); saveRun();
      this.scene.start('menu', { tab: R && R.last && passed ? 'home' : 'map' });
      return;
    }
    // sonraki level: sıfırdan, Nuri Usta önce hikâyeyi anlatır
    setupLevel(R.round + 1);
    // Nuri Usta levelde en fazla 1 balon: bölüm başı > patron > levelin hikâyesi
    const ch = state.round % RULES.roundsPer === 0 && STORY.chapter[this.chapter()];
    const one = (ch && ch[0]) || (BOSS[state.round] && BOSS[state.round].lines[0]) || (STORY.rounds[state.round] && STORY.rounds[state.round][0]);
    const lines = one ? [one] : [];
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
    if (beat !== this.lastBeat) { this.lastBeat = beat; if (beat % 2 === 0 && !count) { beep(p > 85 ? 980 : 740, 0.08, 'square', 0.07); buzz(10); } }
  }

  // ---------- üretim ----------
  produce(i, v) {
    const p = PROD[v.type];
    if (!p.out) return false;
    const mult = state.phase === 'run' && state.goldI === i && state.goldLeft > 0 ? GOLD.mult : 1;   // ✨ altın saat
    const s = this.cell, c = this.cellCenter(i);
    let px = c.x, py = c.y - s * 0.3, dx = 0, dy = -1;
    if (v.type === 'crank') {
      // Krank enerjiyi kendinde biriktirir, oklarındaki makineler alır
      if (state.buf[i] >= RULES.bufMax) { v.stalled = 'full'; return false; }
      state.buf[i] = Math.min(RULES.bufMax, state.buf[i] + mult);
    } else {
      if (this.outputBlocked(i)) { v.stalled = 'blocked'; return false; }
      const sup = this.suppliers(i).filter(j => state.buf[j] > 0);
      if (!sup.length) { v.stalled = 'power'; return false; }
      sup.sort((a, b) => state.buf[b] - state.buf[a]);
      state.buf[sup[0]]--;
      this.flowEnergy(sup[0], i);
      state.res[p.out] += mult;
      if (p.out === 'money' && state.task) state.task.earned += mult;
      [dx, dy] = DIRS[this.rotOf(i)];
      px = c.x + dx * s * 0.42; py = c.y + dy * s * 0.42;
    }
    v.stalled = false;
    const pop = this.add.text(px, py, `+${mult} ${RES[p.out].sym}`, {
      fontFamily: FONT, fontSize: Math.round(s * 0.15) + 'px', fontStyle: '700', color: RES[p.out].color,
      stroke: '#0b0f1c', strokeThickness: 3 * D,
    }).setOrigin(0.5).setDepth(60);
    this.tweens.add({ targets: pop, x: px + dx * s * 0.3, y: py + dy * s * 0.3, alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => pop.destroy() });
    this.tweens.add({ targets: v, scaleY: 0.93, scaleX: 1.04, duration: 60, yoyo: true });
    Music.note(v.type, i);
    return true;
  }

}
