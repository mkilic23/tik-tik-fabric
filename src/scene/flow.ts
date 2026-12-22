import { avatarBadge } from './profile';
import { RIZA_LINES, comp, compId, fillLine, hasName } from '../data/companion';
import { NAME_HELLO, askName, compBadge, drawCompanion } from './companion';
import { RIB, panoFrame, panoX } from '../alert';
import { hideTip, icon as uiIcon, iconImg, tip as uiTip, iconText, pill as uiPill, ribbon as uiRibbon } from '../ui';
import { AUTO_LV, GOLD, LEVELS, NLEV, RES_SYM, goalText, taskState, taskText } from '../data/levels';
import Phaser from 'phaser';
import { assetImage } from '../assets';
import { VERSION } from '../version';
import { levelLose, levelStart, levelWin } from '../analytics';
import { Music, SET, beep, boomSound, buzz, sfx } from '../audio';
import { INFO, MACHINES } from '../data/machines';
import { BOSS, DIRS, PROD, RES, RULES } from '../data/rules';
import { STORY } from '../data/story';
import { BTN_BRASS, BTN_GO, drawGear, guideHandIcon, makeButton, noTimeBadge, taskIcon } from '../draw';
import { LIFE, META, bitCount, canPlay, giveLifeBack, levelRef, levelTime, lifeFree, restoreStart, saveMeta, saveRun, setupLevel, starBits, starsFor, state, takeLife } from '../state';
import { C, COLS, D, FONT, FS, ROWS, UI } from '../theme';
import { CONT_SECS, giveReward, mapChest } from '../data/rewards';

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
    if (this.dialog || this.mg || this.choice || this.shop || this.resultBox) { this.setGuide(null); return; }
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
    if (this.bi) return state.phase === 'build' ? this.biGuide() : null;   // rozet tanıtımı
    if (this.tileHint) { if (this.time.now < this.tileHint.until) return this.tileHint.g; this.tileHint = null; }   // sabit kare tanıtımı
    if (n === AUTO_LV && state.phase === 'build' && !META.autoTaught) { const ag = this.autoGuide(); if (ag) return ag; }
    { const fg = this.fuseGuide(); if (fg) return fg; }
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
      let pc = nextProd ? this.portCell() : -1;
      // L4: ikinci Pres'i birincinin yanına koydur (komşuluk öğretimi)
      if (n === 3 && nextProd === 'press' && !state.nbTaught) {
        const p0 = state.grid.findIndex(t => t === 'press');
        if (p0 >= 0) {
          let bs = -1;
          for (let d = 0; d < 4; d++) {
            const j = this.nb(p0, d); if (j < 0 || !this.free(j) || d === this.rotOf(p0)) continue;   // ilk Pres'in çıkışını kapatma
            state.grid[j] = 'press'; const sc = (this.suppliers(j).length ? 2 : 0) + (this.outputBlocked(j) ? 0 : 1); state.grid[j] = null;
            if (sc > bs) { bs = sc; pc = j; }
          }
        }
      }
      if (nextProd && pc >= 0) return { key: nextProd + pc, drag: [slotPos(nextProd), this.cellCenter(pc)], cells: [pc], ring: nextProd };
      if ((k.crank || 0) > 0) { const c = this.suggestCrank(); if (c >= 0) return { key: 'crank' + c, drag: [slotPos('crank'), this.cellCenter(c)], cells: [c], ring: 'crank' }; }
      if ((k.fan || 0) > 0) {
        let best = -1, bs = -1;
        for (let i = 0; i < COLS * ROWS; i++) { if (!this.free(i)) continue; let c = 0; for (let d = 0; d < 4; d++) { const j = this.nb(i, d); if (j >= 0 && state.grid[j]) c++; } if (c > bs) { bs = c; best = i; } }
        if (best >= 0) return { key: 'fan' + best, drag: [slotPos('fan'), this.cellCenter(best)], cells: [best], ring: 'fan' };
      }
      if (this.modChips && this.modChips.list.length) { const z = this.modChips.list.find(o => o.type === 'Zone'); if (z) return { key: 'chip', tap: { x: z.x, y: z.y } }; }
      // L5: tahmin çubuğunu göster (parmak ucu hedef çizgisinde)
      if (n === 4 && this.est && this.est.on && !state.barTaught && state.grid.some(Boolean) && this.kitLeft() === 0) {
        if (!this.barT) this.barT = this.time.delayedCall(3200, () => { state.barTaught = true; this.barT = null; });
        const e = this.est; return { key: 'bar', tap: { x: e.k.x + e.gx, y: e.k.y + e.h + 2 * D }, angle: 35, bubble: 'Çizgiyi geç', by: e.k.y - 12 * D };
      }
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
  // Otomaton tanıtımı: el Otomaton'u bir Pres'in yanına koydurur, sonra okunu Pres'e çevirtir
  autoGuide() {
    const ai = state.grid.findIndex(t => t === 'auto');
    if (ai >= 0) {
      const j = this.autoTarget(ai);
      if (j >= 0) { META.autoTaught = true; saveMeta(); return null; }
      if (state.grid.some((t, q) => t === 'press' && Math.abs(q % COLS - ai % COLS) + Math.abs(Math.floor(q / COLS) - Math.floor(ai / COLS)) === 1))
        return { key: 'autorot' + ai, tap: this.cellCenter(ai), cells: [ai] };
      return null;
    }
    if (!(state.kit.auto > 0)) return null;
    const p0 = state.grid.findIndex(t => t === 'press'); if (p0 < 0) return null;
    let best = -1;
    for (let d = 0; d < 4; d++) { const j = this.nb(p0, d); if (j >= 0 && this.free(j) && d !== this.rotOf(p0)) { best = j; break; } }
    const sl = this.slots.find(x => x.type === 'auto');
    if (best < 0 || !sl) return null;
    return { key: 'auto' + best, drag: [{ x: sl.x, y: sl.y }, this.cellCenter(best)], cells: [best], ring: 'auto' };
  }
  // el işareti: dokun (tap) ya da sürükle (drag); hedef kareler yanıp söner
  setGuide(g) {
    const key = g ? g.key : null;
    if (key === this.guideKey) return;
    this.guideKey = key;
    if (this.guideChain) { this.guideChain.stop(); this.guideChain = null; }
    if (this.guideHand) { this.tweens.killTweensOf(this.guideHand); this.guideHand.destroy(); this.guideHand = null; }
    if (this.guideFlash) { this.tweens.killTweensOf(this.guideFlash); this.guideFlash.destroy(); this.guideFlash = null; }
    if (this.guideBub) { this.guideBub.destroy(); this.guideBub = null; }
    if (!g) return;
    if (g.bubble) {   // tek kısa satır balon
      const t = this.add.text(0, 0, g.bubble, { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#2a1a05' }).setOrigin(0.5);
      const w = t.width + 24 * D, h = t.height + 12 * D, bx = Phaser.Math.Clamp(g.tap.x, w / 2 + 8 * D, this.W - w / 2 - 8 * D);
      const bg = this.add.graphics().fillStyle(0x000000, 0.3).fillRoundedRect(-w / 2, -h + 3 * D, w, h, h / 2).fillStyle(0xfff3d6, 1).fillRoundedRect(-w / 2, -h, w, h, h / 2).fillTriangle(g.tap.x - bx - 7 * D, -1, g.tap.x - bx + 7 * D, -1, g.tap.x - bx, 8 * D);
      t.setY(-h / 2);
      this.guideBub = this.add.container(bx, g.by, [bg, t]).setDepth(121);
    }
    const s = this.cell, gap = Math.max(2, s * 0.04);
    const f = this.add.graphics().setDepth(7);
    (g.cells || []).forEach(j => { const x = this.gx + (j % COLS) * s, y = this.gy + Math.floor(j / COLS) * s; f.fillStyle(0xffe066, 0.35).fillRoundedRect(x + gap, y + gap, s - gap * 2, s - gap * 2, s * 0.14); f.lineStyle(3 * D, 0xffe066, 1).strokeRoundedRect(x + gap, y + gap, s - gap * 2, s - gap * 2, s * 0.14); });
    if (g.red != null) { const j = g.red, x = this.gx + (j % COLS) * s, y = this.gy + Math.floor(j / COLS) * s; f.lineStyle(4 * D, 0xff5a4a, 1).strokeRoundedRect(x + gap, y + gap, s - gap * 2, s - gap * 2, s * 0.14); }
    this.tweens.add({ targets: f, alpha: { from: 1, to: 0.25 }, duration: 450, yoyo: true, repeat: -1 });
    this.guideFlash = f;
    const hs = Math.round(Math.min(this.W * 0.12, 48 * D));
    const h = guideHandIcon(this, 0, 0, hs, !!SET.left).setDepth(120);   // Solak: sol el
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
      h.setPosition(g.tap.x, g.tap.y).setAngle((g.angle || 0) * (SET.left ? -1 : 1));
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
    const t = this.add.text(x, y, '−', { fontFamily: FONT, fontSize: Math.round(FS.l) + 'px', fontStyle: '700', color: '#ff8a7c', stroke: '#0b0f1c', strokeThickness: 4 * D }).setOrigin(0.5).setDepth(60);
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
    if (this.bi) { this.biClear('bub'); this.biClear('leg'); this.bi = null; }   // tanıtım balonları kapanır
    state.autoP = {}; this.tileHint = null; state.fuseC = {}; state.fuseUsed = {}; state.fuseDrop = 0; state.fuseHold = 0;
    // hedef bütün kite göre hesaplanır: kitte makine kaldıysa bir kez uyar
    if (this.kitLeft() > 0 && !this.kitWarned) {
      this.kitWarned = true; sfx.bad();
      this.popWord(`+${this.kitLeft()} MAKİNE`, '#ffe3a8', '#7a4a05', 900); this.slots.forEach(s => s.ring.setVisible((state.kit[s.type] || 0) > 0));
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
    state.pressure = 0; this.hotWord = false; state.boilShown = false;
    state.phase = 'run';
    Music.reset();
    state.time = levelTime();
    state.res.spark = 0;
    state.res.energy = 0;
    state.buf.fill(0);
    state.task = { perfect: 0, repairs: 0, earned: 0, hot: false, maxP: 0 };
    state.hotT = new Array(36).fill(0);   // teşhis: makine başına kızgın kalma süresi
    // her görev türünün ilk oynanışında açıklama balonu bir kez kendiliğinden
    const tt = LEVELS[state.round].task.type;
    META.taskSeen = META.taskSeen || {};
    if (!META.taskSeen[tt]) { META.taskSeen[tt] = 1; saveMeta(); this.time.delayedCall(300, () => this.showTaskBubble(2500)); }
    state.goalHitT = null; state.keepGoing = null; state.contUsed = false;   // hedef tutunca görev seçimi; Devam et levelde 1 kez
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
    state.result = { won, spark: state.res.spark, goal, frac, rival: !!state.rivalWon, ord: state.ord ? state.ord.step : null, bonus, delta, round: state.round, last: state.round === NLEV - 1 };
    this.trackEnd(won ? null : state.rivalWon ? 'rival' : 'time');
    // Rekorlar sayaçları: toplam ✦, Mükemmel tamir, oynanan vardiya (patlama boom()'da)
    { const st = META.st = META.st || {}; st.spark = (st.spark || 0) + (state.res.spark || 0); st.perfect = (st.perfect || 0) + ((state.task && state.task.perfect) || 0); if (LEVELS[state.round].daily) st.daily = (st.daily || 0) + 1; }
    if (LEVELS[state.round].daily) {   // 📅 vardiya: ilerleme yok, sadece günün yıldızı, hurda ve seri
      const R = state.result;
      if (won) {
        R.starTime = (state.goalHitT ?? state.time) / levelTime() >= RULES.timeStar;
        R.starTask = taskState(LEVELS[state.round].task, state.task).ok && !state.task.boomed;
        R.stars = starsFor(R.starTime ? levelTime() : 0, levelTime(), R.starTask);
      }
      this.dailyEnd(won ? R.stars : 0);
    } else if (won) {
      // level geçildi: yıldız, hurda ve kumbara
      const R = state.result, n = state.round;
      // süre yıldızı hedefin tutulduğu ana göre (göreve devam etmek onu kaybettirmez)
      // "Hepsini koy" kullanıldıysa süre yıldızı yok (level en fazla 2 yıldız)
      R.starTime = (state.goalHitT ?? state.time) / levelTime() >= RULES.timeStar && state.helpAuto !== n && !state.contUsed;   // Devam et: süre yıldızı gider
      R.starTask = taskState(LEVELS[n].task, state.task).ok && !state.task.boomed;
      R.nearBoom = !!state.task.boomed;
      // hedefe varış süresi ve level rekoru
      R.took = Math.max(1, Math.round(levelTime() - (state.goalHitT ?? state.time) + (state.contUsed ? CONT_SECS : 0)));   // Devam et: +15 sn gerçek süreye eklenir
      META.best = META.best || {};
      R.record = META.best[n] != null && R.took < META.best[n];
      if (META.best[n] == null || R.took < META.best[n]) { META.best[n] = R.took; META.bestEasy = META.bestEasy || {}; META.bestEasy[n] = !!SET.easy; }
      R.stars = starsFor(R.starTime ? levelTime() : 0, levelTime(), R.starTask);
      // yıldızlar ayrı ayrı saklanır, denemeler arasında birleşir
      const old = starBits(n), first = old === 0;
      const bits = old | 1 | (R.starTime ? 2 : 0) | (R.starTask ? 4 : 0);
      R.newStars = bitCount(bits) - bitCount(old);
      R.bits = bits;
      META.bits[n] = bits; META.stars[n] = bitCount(bits);
      // hurda: ilk geçişte 2 (+5 patron, +5 her 5. level), her yeni yıldız +1
      R.scrap = (first ? 2 + (BOSS[n] ? 5 : 0) : 0) + R.newStars;
      META.scrap += R.scrap;
      // 🗺 harita sandığı (her 5 levelde, ilk geçişte): 🔩 5 / güçlendirici x2 / kozmetik parça sırayla
      R.chestGot = first && (n + 1) % 5 === 0 ? giveReward(META, mapChest(n)) : null;
      // can geri verilir; patron leveli ilk geçişte 30 dk sınırsız can
      giveLifeBack();
      if (first && BOSS[n]) { META.infUntil = Date.now() + LIFE.bossInf; R.inf = true; }
      // sıradaki level açılır
      if (n >= (META.unlocked || 0)) META.unlocked = Math.min(n + 1, NLEV - 1);
      R.last = n === NLEV - 1;
      // yardım biter, kayıp serisi sıfırlanır
      META.loseRow = META.loseRow || {}; META.loseRow[n] = 0;
      if (state.help) delete state.help[n];
      if (state.helpVent === n) state.helpVent = -1;
      if (state.helpAuto === n) { R.helpAuto = true; state.helpAuto = -1; }
      saveMeta();
    } else this.countLoss();
    this.refreshPhase();
    if (state.result.daily) { this.dailyResult(); if (won) { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.14, 'triangle', 0.2), i * 100)); buzz([20, 40, 20]); } return; }
    if (state.result.last && won) this.showDialog(STORY.win, () => this.showResult(), { who: 'nuri', guest: true });   // final hep Nuri'den
    else this.showResult();
    if (won) { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.14, 'triangle', 0.2), i * 100)); buzz([20, 40, 20]); }
    else { beep(220, 0.3, 'sawtooth', 0.15); setTimeout(() => beep(150, 0.4, 'sawtooth', 0.15), 200); buzz(120); }
  }

  // level hunisi: koşunun sonucu (why = null ise kazanıldı)
  trackEnd(why) {
    const t = state.task || {}, ex = { left: Math.round(state.time), frac: +this.goalFrac().toFixed(2), rep: t.repairs || 0, perf: t.perfect || 0, maxP: Math.round(t.maxP || 0), cont: !!state.contUsed };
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
      this.boomRoof();
      this.time.delayedCall(1500, () => this.showDialog([META.cos && META.cos.boom === 'confetti' && compId() === 'nuri' ? 'Eyvah… ama güzel!' : comp().boom], () => this.showResult(), { soot: true }));
    });
  }

  // komik patlama: kazanın çatısı fırlar, vidalar ve dişliler yay çizip düşer (tek seferlik)
  boomRoof() {
    const fa = this.fac, roofY = fa.y + fa.h * 0.45;
    const pts = this.factoryPts(fa.x, fa.y, fa.w, fa.h).filter(p => p.y <= roofY + 1);
    const roof = this.add.graphics().setDepth(96);
    const poly = [...pts, new Phaser.Math.Vector2(fa.x + fa.w, roofY), new Phaser.Math.Vector2(fa.x, roofY)].map(p => new Phaser.Math.Vector2(p.x - fa.x - fa.w / 2, p.y - roofY));
    roof.fillStyle(0x8a90a6, 1).fillPoints(poly, true).lineStyle(2.5 * D, 0x0b0f1c, 1).strokePoints(poly, true);
    roof.setPosition(fa.x + fa.w / 2, roofY);
    // çatısız kazan: üst kısım arka planla örtülür, kırık kenar çizgisi kalır
    const bgc = this.bgTopC ?? 0x1a1030;
    this.add.graphics().setDepth(4).fillStyle(bgc, 1).fillRect(fa.x - 3 * D, fa.y - 3 * D, fa.w + 6 * D, roofY - fa.y + 3 * D)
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
      k.add(this.add.text(lx + 16 * D, y + h / 2, 'Düzen', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#3a2a1a' }).setOrigin(0, 0.5));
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
    mk([txt(`⏱ ${R.took} sn`)], R.record);
    mk([txt('Mükemmel', '#7fe3a5'), txt(`${s.perfect || 0}`)], false);
    mk([taskIcon(this, 'pressure', 0, 0, 16 * D), txt(`%${Math.round(s.maxP || 0)}`)], false);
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
      title = R.boom ? 'Patladı!' : R.rival ? 'Rıza kazandı' : 'Hedef tutmadı';
      big = R.boom ? `Level ${n}` : R.ord != null ? `📋 ${R.ord}/${LEVELS[R.round].order.length}` : `✦ ${R.spark} / ${R.goal}`;
      sub = ''; if (state.lifeTaken) pills.push(['heart', META.lives]);
      label = '↻  Tekrar dene'; style = BTN_GO; action = 'retry';
    } else {
      title = R.last ? 'Bitti!' : 'Tamam!';
      big = '★'.repeat(R.stars) + '☆'.repeat(3 - R.stars);
      if (R.bonus) pills.push(['💎', `+${R.bonus}`]);
      pills.push(['scrap', `+${R.scrap}`]);
      if (R.inf) pills.push(['heart', '∞ 30 dk']);
      if (R.chestGot) pills.push(['🎁', R.chestGot.join(' ')]);
      sub = '';
      label = R.last ? 'Haritaya dön' : 'Sonraki level  ▶'; style = BTN_GO; action = R.last ? 'map' : 'next';
    }
    // kart: alertCard stili (bakır çerçeve, pirinç başlık levhası, krem resim alanı); içerik yukarıdan aşağı dizilir
    const card = this.add.container(cx, 0);
    const frame = this.add.graphics(); card.add(frame);
    const L0 = -cw / 2, iw = cw - 32 * D, cTop = 44 * D;
    let y = cTop + 14 * D;
    const inner = this.add.container(0, 0); card.add(inner);
    let missed: any[] = [];
    let t2: any;
    if (good) {   // üç yıldız ayrı çizilir: ★1 hedef, ★2 süre, ★3 görev; kaçanın altında sebep rozeti (sade 6)
      const ss = 46 * D, sp = 54 * D, on = [true, !!R.starTime, !!R.starTask];
      t2 = { height: ss, width: sp * 3 };
      on.forEach((o, j) => inner.add(uiIcon(this, o ? 'star' : 'starOff', ss).setPosition((j - 1) * sp, y + ss / 2)));
      const by = y + ss + 18 * D;
      const lt = levelTime(), tgt = Math.floor(lt * (1 - RULES.timeStar));
      if (!on[1]) missed.push({ x: 0, ic: 'clock', tip: R.helpAuto ? '🧩 Hepsini koy' : state.contUsed ? `⏱ Devam et +${CONT_SECS} sn` : `⏱ ${R.took} sn → ${tgt} sn` });
      if (!on[2]) {
        const t = LEVELS[R.round].task, ts = state.task || {};
        if (R.nearBoom) missed.push({ x: sp, ic: 'flame', red: true, tip: '🔥 Basınç 100\'e çıktı' });
        else {
          const m = { perfect: ['check', `✓ ${ts.perfect || 0} → ${t.n} Mükemmel`], money: ['gem', `💎 ${ts.earned || 0} → ${t.n}`], cool: ['cool', 'Bir makine kızdı'], pressure: ['pressure', `Basınç %${Math.round(ts.maxP || 0)} → %${t.n}`], maxRep: ['wrench', `🔧 ${ts.repairs || 0} tamir → ${t.n}`] }[t.type] || ['clipboard', taskText(t)];
          missed.push({ x: sp, ic: m[0], tip: m[1] });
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
      const bt = this.add.text(-iw * 0.08, y + 26 * D, fillLine('{ad}, yardım edeyim mi?'), { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#3a2205', wordWrap: { width: iw * 0.5 } }).setOrigin(0, 0.5);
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
      const ps = pills.map(([ic, v]) => uiPill(this, 0, 0, ic, v, { h: 34 * D, size: FS.l, alpha: 1 })), gp = 8 * D, tw = ps.reduce((a, p) => a + p.pw, 0) + gp * (ps.length - 1);
      let px = -tw / 2; ps.forEach(p => { p.setPosition(px + p.pw / 2, y + 17 * D); px += p.pw + gp; card.add(p); });
      y += 34 * D + 14 * D;
    }
    const bh = 72 * D;   // B2: ana 72D, ikincil 56D
    const GOLD_BTN = { base: 0xf2c94c, dark: 0x9a7424, text: '#3a2205' };
    if (offerHelp) {
      card.add(makeButton(this, 0, y + bh / 2, cw * 0.72, bh, '💡 Yardım', GOLD_BTN, () => { state.help = state.help || {}; state.help[R.round] = true; state.helpVent = R.round; this.afterResult('retry'); }));
      y += bh + 14 * D;
      const sw = cw * 0.38;
      card.add(makeButton(this, -sw / 2 - 9 * D, y + 28 * D, sw, 56 * D, '↻ Tekrar', BTN_GO, () => this.afterResult('retry')));
      card.add(makeButton(this, sw / 2 + 9 * D, y + 28 * D, sw, 56 * D, '⌂  Harita', BTN_BRASS, () => this.afterResult('map')));
      y += 56 * D;
    } else {
      card.add(makeButton(this, 0, y + bh / 2, cw * 0.72, bh, label, style, () => this.afterResult(action)));
      y += bh + 14 * D;
      const sw = cw * 0.38, canAgain = good && R.bits !== 7;
      if (canAgain) {
        card.add(makeButton(this, -sw / 2 - 9 * D, y + 28 * D, sw, 56 * D, '↻ Tekrar', BTN_BRASS, () => this.afterResult('again')));
        if (missed.length) {   // koyu yuvarlak içinde açık konturlu yıldız, düğmenin sağ üst köşesinde
          const bx = -9 * D - 9 * D, byy = y + 3 * D;
          card.add([this.add.graphics().fillStyle(0x1c1440, 1).fillCircle(bx, byy, 11 * D), uiIcon(this, 'starLine', 15 * D).setPosition(bx, byy)]);
        }   // kaçan yıldız: Tekrar biraz öne çıksın
        if (action !== 'map') card.add(makeButton(this, sw / 2 + 9 * D, y + 28 * D, sw, 56 * D, '⌂  Harita', BTN_BRASS, () => this.afterResult('map')));
        y += 56 * D;
      } else if (action !== 'map') { card.add(makeButton(this, 0, y + 28 * D, cw * 0.5, 56 * D, '⌂  Harita', BTN_BRASS, () => this.afterResult('map'))); y += 56 * D; }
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
        buzz(40); beep(300, 0.12, 'triangle', 0.14); setTimeout(() => beep(180, 0.2, 'triangle', 0.14), 90);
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
      restoreStart(); saveRun();
      this.scene.start('menu', { tab: R && R.last && passed ? 'home' : 'map' });
      return;
    }
    // sonraki level: sıfırdan, Nuri Usta önce hikâyeyi anlatır
    setupLevel(R.round + 1);
    // Nuri Usta levelde en fazla 1 balon: bölüm başı > patron > levelin hikâyesi
    const ch = state.round % RULES.roundsPer === 0 && STORY.chapter[this.chapter()];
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
    if (beat !== this.lastBeat) { this.lastBeat = beat; if (beat % 2 === 0 && !count) { beep(p > 85 ? 980 : 740, 0.08, 'square', 0.07); buzz(10); } }
  }

  // tek seferlik ölçek vuruşu (tekrar eden tween yok); üst üste gelirse öncekini keser
  pulse(v, sc, half) {
    if (v.pulseTw) { v.pulseTw.stop(); v.setScale(1); }
    v.pulseTw = this.tweens.add({ targets: v, scale: sc, duration: half, yoyo: true, ease: 'Quad.easeOut', onComplete: () => { v.pulseTw = null; v.setScale(1); } });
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
    const fz = Math.round(s * 0.15), pt = this.add.text(0, 0, `+${mult}`, { fontFamily: FONT, fontSize: fz + 'px', fontStyle: '700', color: RES[p.out].color, stroke: '#0b0f1c', strokeThickness: 3 * D }).setOrigin(1, 0.5);
    const pi = iconImg(this, RES[p.out].sym, fz * 1.1).setOrigin(0, 0.5).setX(2 * D);   // çizilmiş ikon (önbellekli doku)
    const pop = this.add.container(px, py, [pt, pi]).setDepth(60);
    this.tweens.add({ targets: pop, x: px + dx * s * 0.3, y: py + dy * s * 0.3, alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => pop.destroy() });
    this.pulse(v, 1.08, 60);   // üretim vuruşu: tek seferlik 1→1.08→1 (120 ms)
    Music.note(v.type, i);
    return true;
  }

}
