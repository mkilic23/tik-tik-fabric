import Phaser from 'phaser';
import { SET } from '../audio';
import { AUTO_LV, LEVELS } from '../data/levels';
import { RULES, WRENCH_FROM } from '../data/rules';
import { guideHandIcon } from '../draw';
import { META, levelTime, saveMeta, state } from '../state';
import { isCold } from '../sim/core';
import { COLS, D, FS, PAL, ROWS } from '../theme';
import { iconText, pervane, tip as uiTip } from '../ui';
import { compId } from '../data/companion';
import { yazi } from '../dil';
import { compBadge } from './companion';
import { mix } from './gridart';

const POLL = 250;   // tutorial() saniyede 4 kez sorar; süreli adımlar bununla sayılır (sahne açılırken saat sıçrar)
const INK = 0x1c1440, BRASS = 0xd9a441, ICE = 0x9fd8ff, CREAM = '#fff3dc', KEYW = '#ffcf4a';

// 🔩 perçinli çelik levha: eğitim adımları, bilgi kartı ve rozet tanıtımı (tasarim/egitim/levha-ve-fan.md §3)
export function celikLevha(g, x, y, w, h, frame = BRASS) {
  const R = 12 * D, up = 0x3e4452, lo = 0x2c3140, N = 6;
  g.fillStyle(0x0b0f1c, 0.35).fillRoundedRect(x, y + 4 * D, w, h, R);
  g.fillStyle(INK, 1).fillRoundedRect(x - 2 * D, y - 2 * D, w + 4 * D, h + 4 * D, R + 2 * D);
  g.fillStyle(frame, 1).fillRoundedRect(x, y, w, h, R);
  const ix = x + 3 * D, iy = y + 3 * D, iw = w - 6 * D, ih = h - 6 * D, r = R - 3 * D, b = (ih - 2 * r) / N;
  g.fillStyle(up, 1).fillRoundedRect(ix, iy, iw, ih, r);
  for (let n = 0; n < N; n++) g.fillStyle(mix(up, lo, (n + 1) / N), 1).fillRect(ix, iy + r + n * b, iw, b + 1);
  g.fillStyle(lo, 1).fillRoundedRect(ix, y + h - 3 * D - 2 * r, iw, 2 * r, { tl: 0, tr: 0, bl: r, br: r } as any);
  g.fillStyle(0xffffff, 0.12).fillRect(ix + r, iy + 1 * D, iw - 2 * r, 1.5 * D);
  [[x + 9 * D, y + 9 * D], [x + w - 9 * D, y + 9 * D], [x + 9 * D, y + h - 9 * D], [x + w - 9 * D, y + h - 9 * D]].forEach(([cx, cy]) => {
    g.fillStyle(INK, 1).fillCircle(cx, cy, 4 * D).fillStyle(BRASS, 1).fillCircle(cx, cy, 3 * D).fillStyle(0xfff0c0, 0.9).fillCircle(cx - 1 * D, cy - 1 * D, 1.1 * D);
  });
}
// koyu daire içinde küçük pervane (Fan alanı ve soğuyan makine)
export function pervaneRozeti(g, x, y, r) {
  g.fillStyle(0x0b0f1c, 0.8).fillCircle(x, y, r);
  pervane(g, r * 0.86, ICE, x, y);
}

// Build sahnesinin bir parçası: 👆 eğitim. Her adım el + tek kısa levha; adım yapılınca ✓ damgası ve sıradaki.
// Yapılan adım META.eg'e yazılır, bir daha çıkmaz. Yeni adım: egKur (kurulum) ya da egKos (koşu) içine, yazısı dil dosyasında egitim.*
export class EgitimPart {
  [key: string]: any;

  egReset() { this.lev = null; this.egT = {}; this.fanHov = null; this.fanSon = {}; this.guideKey = null; this.guideHand = null; this.guideFlash = null; this.guideChain = null; }
  egBildi(k) { return !!(META.eg || {})[k]; }
  // adım yapıldı: bir daha gösterilmez, levha ✓ ile kapanır
  egOgren(k) { if (this.egBildi(k)) return; (META.eg = META.eg || {})[k] = 1; saveMeta(); if (this.lev && this.lev.adim === k) this.lev.ok = true; }
  // süreli adım: ekranda ms kadar kalır, sonra öğrenilmiş sayılır
  egSure(k, ms) { if (this.egBildi(k)) return false; if ((this.egT[k] = (this.egT[k] || 0) + POLL) > ms) { this.egOgren(k); return false; } return true; }

  tutorial() {
    this.slots.forEach(s => s.ring.setVisible(false));
    this.goRing.setVisible(false);
    const info = this.infoUntil && this.time.now < this.infoUntil;   // makine bilgi kartı açık
    if (!info && !this.pickMod) this.banner.setVisible(false);
    if (this.mg) { if (this.lev && (this.lev.adim === 'dokun' || this.lev.adim === 'orta')) this.egOgren(this.lev.adim); }
    if (this.dialog || this.mg || this.choice || this.shop || this.resultBox) { this.setGuide(null); return; }
    let g = this.guideSpec();
    if (g && g.say && info && !this.pickMod) g = { ...g, key: g.key + '|kart', say: null };   // kart ve levha aynı yerde: kart kapanınca levha döner
    if (g && g.ring) { const sl = this.slots.find(s => s.type === g.ring); if (sl) sl.ring.setVisible(true); }
    if (g && g.go) this.goRing.setVisible(true);
    if (g && g.say && this.pickMod) this.banner.setVisible(false);
    this.setGuide(g);
    this.egDurum();
    if (state.phase === 'run' && state.round === 0 && !state.tutorialDone && state.time < levelTime() - 20) { state.tutorialDone = true; META.tutorialDone = true; saveMeta(); }
  }
  // koşuda ilk kez enerjisiz ya da önü kapalı kalan makine: üstünde bir kez kısa not
  egDurum() {
    if (state.phase !== 'run') return;
    this.cells.forEach((v, i) => {
      const k = !v ? null : v.stalled === 'blocked' ? 'onuDolu' : v.stalled === 'power' && !this.suppliers(i).length ? 'enerjiYok' : null;
      if (!k || this.egBildi(k)) return;
      this.egOgren(k); uiTip(this, v.x, v.y - this.cell * 0.3, k === 'onuDolu' ? yazi('egitim.onuDolu') : yazi('egitim.enerjiYok'));
    });
  }

  // ---------- yardımcılar ----------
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
  // hiçbir mavi okun önü boş değil: Krank'ı çevirt, çevirmek yetmiyorsa taşıt. Her adım durumu iyileştirir (beslenen makine + boş ok), yoksa null
  krankAc() {
    const mk = (j) => state.grid[j] === 'press' || state.grid[j] === 'mint';
    // i karesinde r yönünde duran Krank'ın değeri; from: taşınırsa boşalacak kare
    const deger = (i, r, from) => { let bes = 0, bos = 0; this.crankPorts(i, r).forEach(d => { const j = this.nb(i, d); if (j < 0) return; if (j === from || this.free(j)) bos = 0.5; else if (mk(j) && (j !== from) && !this.suppliers(j).some(c => c !== from)) bes++; }); return bes + bos; };
    let g: any = null, art = 0;
    state.grid.forEach((t, i) => {
      if (t !== 'crank' || this.isFixed(i)) return;
      const simdi = deger(i, this.rotOf(i), i);
      for (let r = 0; r < 4; r++) { const a = deger(i, r, i) - simdi; if (a > art) { art = a; g = { key: 'krankD' + i, adim: 'krankAc', tap: this.cellCenter(i), cells: [i], red: i, say: yazi('egitim.krankCevir') }; } }
    });
    if (g) return g;
    state.grid.forEach((t, i) => {
      if (t !== 'crank' || this.isFixed(i)) return;
      const r = this.rotOf(i), simdi = deger(i, r, i);
      for (let j = 0; j < COLS * ROWS; j++) { if (!this.free(j)) continue; const a = deger(j, r, i) - simdi; if (a > art) { art = a; g = { key: 'krankT' + i + '>' + j, adim: 'krankAc', drag: [this.cellCenter(i), this.cellCenter(j)], cells: [j], red: i, say: yazi('egitim.tasi') }; } }
    });
    return g;
  }
  // önü kapalı makine: bir yanı açıksa çevirt, dört yanı da doluysa taşıt
  onuAc(i) {
    if ([0, 1, 2, 3].some(d => { const j = this.nb(i, d); return j < 0 || !state.grid[j]; })) return { key: 'blk' + i, tap: this.cellCenter(i), red: i, say: yazi('egitim.cevir') };
    const j = this.isFixed(i) ? -1 : this.portCell();
    return j < 0 ? null : { key: 'blkT' + i + '>' + j, drag: [this.cellCenter(i), this.cellCenter(j)], cells: [j], red: i, say: yazi('egitim.tasi') };
  }
  slotPos(t) { const s = this.slots.find(x => x.type === t); return s ? { x: s.x, y: s.y } : null; }
  // Fan'ı nişanlat: koy → çevir. puan(i, r): i karesindeki Fan r yönündeyken ne kadar iyi (1 ve üstü: işe yarıyor)
  fanAdim(adim, puan, sayKoy, sayCevir) {
    if (this.egBildi(adim)) return null;
    if (this.drag) return this.drag.type === 'fan' ? { key: adim + 'S', adim, say: sayKoy } : null;
    const f = Math.floor, best = (i) => { let q = { r: 0, p: -1 }; for (let r = 0; r < 4; r++) { const p = puan(i, r); if (p > q.p) q = { r, p }; } return q; };
    let hedef = -1, hp = 0;
    for (let i = 0; i < COLS * ROWS; i++) { if (!this.free(i)) continue; const b = best(i), p = b.p - (b.r ? 0 : 0.05) + (this.fanArea(i, 0).length === 4 ? 0.02 : 0); if (b.p >= 1 && p > hp) { hp = p; hedef = i; } }   // eşitse çevrilmesi gereken kare: dönmeyi de öğrensin
    const fans = state.grid.map((t, i) => (t === 'fan' ? i : -1)).filter(i => i >= 0);
    if (fans.some(i => puan(i, this.rotOf(i)) >= 1 && f(puan(i, this.rotOf(i))) >= f(best(i).p))) { this.egOgren(adim); return null; }
    const don = fans.find(i => best(i).p >= 1);
    if (don != null) return { key: adim + 'D' + don, adim, tap: this.cellCenter(don), cells: [don], say: sayCevir };
    if (hedef < 0) return null;
    const from = fans.length ? this.cellCenter(fans[0]) : state.kit.fan > 0 ? this.slotPos('fan') : null;
    return from && { key: adim + 'K' + hedef, adim, drag: [from, this.cellCenter(hedef)], cells: [hedef], ring: fans.length ? null : 'fan', say: sayKoy };
  }

  // ---------- adımlar ----------
  guideSpec() {
    if (this.bi) return state.phase === 'build' ? this.biGuide() : null;   // rozet tanıtımı
    const th = this.tileHint;   // özel kare tanıtımı: süre, el ilk göründüğünde başlar
    if (th) { th.left -= POLL; if (th.left > 0 && state.phase === 'build') return th.g; this.tileHint = null; }
    if (state.round === AUTO_LV && state.phase === 'build' && !META.autoTaught) { const ag = this.autoGuide(); if (ag) return ag; }
    const fg = this.fuseGuide() || this.wallGuide() || this.iceGuide() || this.railGuide(); if (fg) return fg;
    return state.phase === 'build' ? this.egKur() : state.phase === 'run' ? this.egKos() : null;
  }
  egKur() {
    const n = state.round, k = state.kit || {}, L = LEVELS[n], yeni = !META.bits[n] && !L.daily;   // geçilmiş levelde yalnız öğrenilmemiş adımlar
    const prods = state.grid.map((t, i) => (t === 'press' || t === 'mint' ? i : -1)).filter(i => i >= 0);
    if (state.grid.includes('crank')) this.egOgren('krank');
    if (state.grid.some((t, i) => t === 'press' && this.suppliers(i).length)) this.egOgren('pres');
    if (state.grid.includes('mint')) this.egOgren('basici');
    ['ring', 'plate'].forEach(m => { if (state.mod.includes(m)) this.egOgren(m); });
    // Fan sürüklenirken levhası kalır, el çekilir
    const fan = () => (n === 2 ? this.fanAdim('fan', (i, r) => this.fanArea(i, r).filter(j => j !== i && state.grid[j] && state.grid[j] !== 'fan' && !isCold(state.grid[j])).length, yazi('egitim.fanKoy'), yazi('egitim.fanCevir')) : null);
    if (this.drag) return fan() || this.buharAdim();
    if (this.pickMod || (n === 4 && this.modChips)) { const m = this.modAdim(); if (m || this.pickMod) return m; }
    // sorunlar önce: enerji almayan ya da çıkışı kapalı makine
    const bak = (n <= 5 && yeni), dead = prods.find(i => !this.suppliers(i).length), blk = prods.find(i => this.outputBlocked(i));
    if (dead != null && (bak || (!this.egBildi('enerjiYok') && !this.kitLeft()))) { const j = this.isFixed(dead) ? -1 : this.portCell(); if (j >= 0) return { key: 'dead' + dead + '>' + j, drag: [this.cellCenter(dead), this.cellCenter(j)], cells: [j], red: dead, say: yazi('egitim.pres') }; if (!(k.crank > 0)) { const q = this.krankAc(); if (q) return q; } }
    if (blk != null && (bak || (!this.egBildi('onuDolu') && !this.kitLeft()))) { const q = this.onuAc(blk); if (q) return q; }
    // sıradaki makine: el ilk üç levelde hep, sonra yalnız yeni makinede. Yazı yalnız ilk görüşte
    const el = (t, adim) => yeni && (k[t] || 0) > 0 && (n <= 2 || !this.egBildi(adim)), next = el('press', 'pres') ? 'press' : el('mint', 'basici') ? 'mint' : null, pc = next ? this.portCell() : -1;
    if (next && pc >= 0) { const adim = next === 'press' ? 'pres' : 'basici'; return { key: next + pc, adim, drag: [this.slotPos(next), this.cellCenter(pc)], cells: [pc], ring: next, say: this.egBildi(adim) ? null : next === 'press' ? yazi('egitim.pres') : yazi('egitim.basici') }; }
    if (next && pc < 0 && !(k.crank > 0)) { const q = this.krankAc(); if (q) return q; }
    if (el('crank', 'krank')) { const c = this.suggestCrank(); if (c >= 0) return { key: 'crank' + c, adim: 'krank', drag: [this.slotPos('crank'), this.cellCenter(c)], cells: [c], ring: 'crank', say: this.egBildi('krank') ? null : yazi('egitim.krank') }; }
    if (!((k.crank || 0) + (k.press || 0) + (k.mint || 0))) { const f = fan(); if (f) return f; }
    { const b = this.buharAdim(); if (b) return b; }
    if (n > 5 || this.kitLeft() || !state.grid.some(Boolean)) return null;
    if (bak && (dead != null || blk != null)) return null;   // sorun sürerken görev ve Başlat gösterilmez
    // 3. yıldız: görev çipi (L1'de çok şey var, L2'de anlatılır)
    if (n === 1 && this.tc && this.taskChip.visible && this.egSure('gorev', 4500)) return { key: 'gorev', adim: 'gorev', tap: { x: this.taskChip.x + (SET.left ? 14 * D : this.tc.hit.width - 14 * D), y: this.taskChip.y + this.tc.h / 2 - 4 * D }, up: true, say: yazi('egitim.gorev') };
    // bilgi kartına nasıl bakılır
    if (n === 5 && !META.holdTipSeen) { const i = prods[0] ?? state.grid.findIndex(Boolean); if (this.egSure('basili', 5000)) return { key: 'basili' + i, adim: 'basili', tap: this.cellCenter(i), cells: [i], say: yazi('egitim.basiliTut') }; }
    if (!yeni) return null;
    const bw = Math.min(this.W * 0.38, 170 * D);
    return { key: 'go', tap: { x: this.goBtn.x - bw * 0.42, y: this.goBtn.y + 6 * D }, angle: 35, go: true, say: n === 0 ? yazi('egitim.baslat') : null };
  }
  // L5: Halka, sonra Plaka. Önce düğme, sonra makine; Halka'nın hızlandıracağı komşular da çevrelenir
  modAdim() {
    const k = state.kit, pick = this.pickMod, m = pick || ['ring', 'plate'].find(x => (k[x] || 0) > 0 && !this.egBildi(x));
    if (!m || this.egBildi(m)) return null;
    const ok = state.grid.map((t, i) => (t && t !== 'crank' && !isCold(t) && !state.mod[i] ? i : -1)).filter(i => i >= 0);
    if (!ok.length || (!pick && this.kitLeft())) return null;   // önce makineler yerleşsin
    const say = m === 'ring' ? yazi('egitim.halka') : yazi('egitim.plaka');
    if (!pick) {
      const z = this.modChips.list.filter(o => o.type === 'Zone')[m === 'ring' ? 0 : (k.ring || 0) > 0 ? 1 : 0];
      return z ? { key: 'chip' + m, adim: m, tap: { x: z.x, y: z.y }, say } : null;
    }
    const yan = (i) => [0, 1, 2, 3].map(d => this.nb(i, d)).filter(j => j >= 0 && ['press', 'mint', 'crank'].includes(state.grid[j]));
    const i = ok.reduce((a, b) => ((m === 'ring' ? yan(b).length > yan(a).length : state.grid[a] === 'fan') ? b : a));
    return { key: 'mod' + m + i, adim: m, tap: this.cellCenter(i), cells: [i], yan: m === 'ring' ? yan(i) : [], say };
  }
  // buharlı ilk level: önce tehlike, makineler yerleşince Fan'la kapatma
  buharAdim() {
    const st = (state.steam || [])[0], k = state.kit; if (st == null || this.egBildi('buhar') || !state.grid.includes('fan') && !(k.fan > 0)) return null;
    if (!this.drag && this.egSure('buharNe', 4500)) return { key: 'buharNe', adim: 'buharNe', tap: this.cellCenter(st), cells: [st], say: yazi('egitim.buhar') };
    if (!this.drag && !state.grid.includes('fan') && (k.crank || 0) + (k.press || 0) + (k.mint || 0)) return null;
    return this.fanAdim('buhar', (i, r) => { const a = this.fanArea(i, r); return a.includes(st) ? 1 + a.filter(j => j !== i && state.grid[j]).length * 0.1 : 0; }, yazi('egitim.buharFan'), yazi('egitim.buharCevir'));
  }
  egKos() {
    const n = state.round, L = LEVELS[n], el = levelTime() - state.time, yeni = !META.bits[n];
    const ust = () => ({ x: this.bar.x + this.bar.w * 0.3, y: this.bar.y + this.bar.h * 0.7 });
    if (el < 1) return null;   // BAŞLA! yazısı bitsin
    if (n === 0 && this.egSure('hedef', 4500)) return { key: 'hedef', adim: 'hedef', tap: ust(), up: true, say: yazi('egitim.hedef') };
    if (L.order && L.order[0].res === 'spark' && L.order[1].res === 'money' && this.egSure('sira', 4500)) return { key: 'sira', adim: 'sira', tap: ust(), up: true, say: yazi('egitim.sira') };
    if (state.goldLeft > 0 && this.cells[state.goldI] && this.egSure('altin', 4500)) return { key: 'altin' + state.goldI, adim: 'altin', cells: [state.goldI], say: yazi('egitim.altin') };
    let hot = -1, hh = 0, nh = 0;
    state.grid.forEach((t, i) => { const h = state.heat[i] || 0; if (t && h >= RULES.needAt) { nh++; if (h > hh) { hh = h; hot = i; } } });
    if (n === 3 && state.task && state.task.vents) this.egOgren('vana');
    if (n === 3 && (hh >= 0.85 || nh > 1) && state.res.money >= this.ventCost() && !this.egBildi('vana')) return { key: 'vent', adim: 'vana', tap: { x: this.ventBtn.x, y: this.ventBtn.y }, say: yazi('egitim.vana') };
    // 🔧 ilk kez: önce düğme, sonra ısınan makine. Harcamak istemeyen için süreli
    if (n === WRENCH_FROM && yeni && hot >= 0 && !this.wrenchUsed && this.wrenchHave() && !this.egBildi('anahtar') && this.egSure('anahtar', 12000))
      return this.wrenchSel ? { key: 'anahtarHedef' + hot, adim: 'anahtar', tap: this.cellCenter(hot), cells: [hot], say: yazi('egitim.anahtarHedef') }
        : { key: 'anahtar', adim: 'anahtar', tap: { x: this.wrB.k.x, y: this.wrB.k.y }, say: yazi('egitim.anahtar') };
    if (n === 5 && state.pressure >= 30 && this.egSure('kazan', 4500)) return { key: 'boil', adim: 'kazan', tap: { x: this.fac.x + this.fac.w * 0.4, y: this.fac.y + this.fac.h * 0.75 }, up: true, say: yazi('egitim.kazan') };
    if (hot >= 0 && n <= 1) {
      const adim = !this.egBildi('dokun') ? 'dokun' : !this.egBildi('orta') ? 'orta' : null;
      if (adim || yeni) return { key: 'hot' + hot + adim, adim, tap: this.cellCenter(hot), cells: [hot], say: adim === 'dokun' ? yazi('egitim.dokun') : adim ? yazi('egitim.orta') : null };
    }
    return null;
  }
  // Otomaton tanıtımı: el Otomaton'u bir Pres'in yanına koydurur, sonra okunu Pres'e çevirtir
  autoGuide() {
    if (this.drag) return null;
    const ai = state.grid.findIndex(t => t === 'auto');
    if (ai >= 0) {
      const j = this.autoTarget(ai);
      if (j >= 0) { META.autoTaught = true; this.egOgren('oto'); saveMeta(); return null; }
      if (state.grid.some((t, q) => t === 'press' && Math.abs(q % COLS - ai % COLS) + Math.abs(Math.floor(q / COLS) - Math.floor(ai / COLS)) === 1))
        return { key: 'autorot' + ai, adim: 'oto', tap: this.cellCenter(ai), cells: [ai], say: yazi('egitim.otoCevir') };
      return null;
    }
    if (!(state.kit.auto > 0)) return null;
    const p0 = state.grid.findIndex(t => t === 'press'); if (p0 < 0) return null;
    let best = -1;
    for (let d = 0; d < 4; d++) { const j = this.nb(p0, d); if (j >= 0 && this.free(j) && d !== this.rotOf(p0)) { best = j; break; } }
    const sl = this.slotPos('auto');
    if (best < 0 || !sl) return null;
    return { key: 'auto' + best, adim: 'oto', drag: [sl, this.cellCenter(best)], cells: [best], ring: 'auto', say: yazi('egitim.oto') };
  }

  // ---------- çizim ----------
  // el işareti: dokun (tap) ya da sürükle (drag); hedef kareye amber halka, etkilenenlere ince halka; yazı levhada
  setGuide(g) {
    const key = g ? g.key : null;
    if (key === this.guideKey) return;
    this.guideKey = key; this.guideG = g;
    if (this.guideChain) { this.guideChain.stop(); this.guideChain = null; }
    if (this.guideHand) { this.tweens.killTweensOf(this.guideHand); this.guideHand.destroy(); this.guideHand = null; }
    if (this.guideFlash) { this.guideFlash.destroy(); this.guideFlash = null; }
    this.levha(g);
    if (!g) return;
    const s = this.cell, gap = Math.max(2, s * 0.04), f = this.guideFlash = this.add.graphics().setDepth(27.5);
    const halka = (j, w, col, a, o) => f.lineStyle(w, col, a).strokeRoundedRect(this.gx + (j % COLS) * s + gap - o, this.gy + Math.floor(j / COLS) * s + gap - o, s - gap * 2 + o * 2, s - gap * 2 + o * 2, s * 0.14 + o);
    (g.yan || []).forEach(j => halka(j, 2 * D, PAL.warn, 0.6, 1 * D));
    (g.cells || []).forEach(j => halka(j, 3 * D, PAL.warn, 1, 2 * D));
    if (g.red != null) halka(g.red, 4 * D, PAL.bad, 1, 0);
    if (!g.drag && !g.tap) return;
    if (g.tap && g.up && this.lev && g.tap.y < this.lev.y && this.lev.y - g.tap.y < 56 * D) return;   // kısa ekran: el levhanın yazısını örterdi, levhanın oku yeter
    const h = this.guideHand = guideHandIcon(this, 0, 0, Math.round(Math.min(this.W * 0.12, 48 * D)), !!SET.left).setDepth(120);   // Solak: sol el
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
  // eğitim levhası: ızgaranın hemen üstünde, eşlikçi portresi + tek kısa yazı (*yıldızlı* sözcük sarı). Aynı yazı sürerken yerinde kalır
  levha(g) {
    const say = g && g.say, old = this.lev, at = g && (g.tap || (g.drag && g.drag[1])), px = at ? at.x : null;
    if (old && old.say === say && old.px === px) { old.adim = g.adim; return; }
    const same = old && say && old.adim === g.adim && !old.ok;
    if (old) { this.lev = null; this.levhaKapat(old, !!same); }
    if (!say) return;
    this.dropWaitTip();
    const W = this.W, m = 16 * D, w = W - m * 2, top = Math.max(this.bar.y + this.bar.h, this.fac ? this.fac.y + this.fac.h : 0) + 6 * D;
    const alt = this.gy - top < 90 * D ? 19 * D : 28 * D, h = Phaser.Math.Clamp(this.gy - alt - top, 44 * D, 72 * D), y = this.gy - alt - h,   // kısa ekranda çerçeveye yanaşır, üst bilgiyi örtmez
      ps = Math.min(56 * D, h);
    const k = this.add.container(0, y).setDepth(41), b = this.add.graphics(); k.add(b);
    // işaretçi: hedefin x'inde; hedef yukarıdaysa (✦ çubuğu, kazan) üst kenarda
    if (px != null) {
      const x = Phaser.Math.Clamp(px, m + 20 * D, W - m - 20 * D), up = g.up && at.y < this.gy, e = up ? -1 : 1, y0 = up ? 2 * D : h - 2 * D;
      b.fillStyle(INK, 1).fillTriangle(x - 13 * D, y0, x + 13 * D, y0, x, y0 + e * 17 * D).fillStyle(BRASS, 1).fillTriangle(x - 9 * D, y0, x + 9 * D, y0, x, y0 + e * 12 * D);
    }
    celikLevha(b, m, 0, w, h);
    k.add(compBadge(this, m + ps / 2 + 8 * D, h / 2 - (ps > h - 12 * D ? 6 * D : 0), ps, compId(), { tag: false }));
    const x0 = m + ps + 18 * D, room = m + w - 18 * D - x0;
    // tek satır 22'den 18'e küçülür; sığmazsa iki satır
    const words = [], bol = String(say).replace(/\.$/, '').split('*'); bol.forEach((q, n) => q.split(/\s+/).filter(Boolean).forEach((o, c) => words.push({ o, hi: n % 2 === 1, yap: c === 0 && n > 0 && !/^\s/.test(q) && !/\s$/.test(bol[n - 1]) && !!bol[n - 1] })));   // yap: önceki parçaya bitişik (ör. nokta)
    let row: any = null;
    for (const [size, max] of [[FS.l, 1], [20 * D, 1], [18 * D, 1], [20 * D, 2], [18 * D, 2], [FS.s, 3]] as any) {
      if (row) row.k.destroy();
      row = this.levhaYazi(words, size, room);
      if (row.n <= max && row.h <= h - 8 * D) break;
    }
    row.k.setPosition(x0, h / 2 - row.h / 2); k.add(row.k);
    this.lev = { k, y, say, px, adim: g.adim, h, x: m + w };
    if (SET.motion !== false && !same) { k.setAlpha(0).setY(y - 14 * D); this.tweens.add({ targets: k, y, alpha: 1, duration: 180, ease: 'Quad.out' }); }
  }
  levhaYazi(words, size, room) {
    const k = this.add.container(0, 0), lh = size * 1.18, sp = size * 0.26; let x = 0, n = 0;
    words.forEach(({ o, hi, yap }) => {
      const t: any = iconText(this, 0, 0, o, size, hi ? KEYW : CREAM), w = t.tw, gap = x && !yap ? sp : 0;
      if (x && x + gap + w > room) { x = 0; n++; } else x += gap;
      t.setPosition(x + w / 2, n * lh + lh / 2); x += w; k.add(t);
    });
    return { k, n: n + 1, h: (n + 1) * lh };
  }
  // yapılan adımda sağ uçta ✓ damgası, sonra söner; adım değişmeden yazı değişiyorsa hemen kalkar
  levhaKapat(o, now = false) {
    const sil = () => { if (o.k.scene) o.k.destroy(); };
    this.tweens.killTweensOf(o.k);
    if (now) { sil(); return; }
    o.k.setAlpha(1);
    if (o.ok) {
      const c = this.add.graphics().setPosition(o.x - 26 * D, o.h / 2), r = 17 * D;
      c.fillStyle(INK, 1).fillCircle(0, 0, r + 2 * D).fillStyle(PAL.good, 1).fillCircle(0, 0, r).lineStyle(4 * D, 0xffffff, 1).beginPath().moveTo(-r * 0.45, 0).lineTo(-r * 0.1, r * 0.38).lineTo(r * 0.5, -r * 0.35).strokePath();
      o.k.add(c); this.tweens.add({ targets: c, scale: { from: 1.6, to: 1 }, duration: 140, ease: 'Back.out' });
    }
    this.tweens.add({ targets: o.k, alpha: 0, delay: o.ok ? 450 : 0, duration: 150, onComplete: sil });
  }

  // ---------- ❄ Fan'ın soğuttuğu üç kare ----------
  // g: makinelerin altı, top: üstü. Fan'ın kendi karesi boyanmaz (kendini soğutmaz)
  // çevrilince yeni kareler hemen yanar, eski kareler kısa sürede söner: "çevirdim, soğuttuğu yer değişti"
  drawFanTurn(g, i) {
    const r = this.rotOf(i), o = this.fanSon[i] || (this.fanSon[i] = { r, eski: r, t: -1e9 });
    if (o.r !== r) { o.eski = o.r; o.r = r; o.t = this.time.now; }
    const a = 1 - (this.time.now - o.t) / 350;
    if (a > 0) this.drawFanFade(g, i, o.eski, r, a);
    this.drawFanArea(g, this.portL, i, r);
  }
  drawFanFade(g, i, eski, r, a) {
    const s = this.cell, gap = Math.max(2, s * 0.04), w = s - gap * 2, yeni = this.fanArea(i, r);
    this.fanArea(i, eski).forEach(j => {
      if (j === i || yeni.includes(j)) return;
      const x = this.gx + (j % COLS) * s + gap, y = this.gy + Math.floor(j / COLS) * s + gap;
      g.fillStyle(ICE, 0.3 * a).fillRoundedRect(x, y, w, w, s * 0.14).lineStyle(2 * D, ICE, 0.9 * a).strokeRoundedRect(x + 1 * D, y + 1 * D, w - 2 * D, w - 2 * D, s * 0.14);
    });
  }
  drawFanArea(g, top, i, r) {
    const s = this.cell, gap = Math.max(2, s * 0.04), w = s - gap * 2;
    this.fanArea(i, r).forEach(j => {
      if (j === i) return;
      const x = this.gx + (j % COLS) * s + gap, y = this.gy + Math.floor(j / COLS) * s + gap;
      g.fillStyle(ICE, 0.18).fillRoundedRect(x, y, w, w, s * 0.14);
      top.lineStyle(2 * D, ICE, 0.9).strokeRoundedRect(x + 1 * D, y + 1 * D, w - 2 * D, w - 2 * D, s * 0.14);
      pervaneRozeti(top, x + w - 11 * D, y + 11 * D, 8 * D);
    });
    this.fanOk(top, i, r);
  }
  // alana bakan köşede çift ok »
  fanOk(g, i, r) {
    const s = this.cell, o = this.cellCenter(i), sx = (r === 0 || r === 3) ? 1 : -1, sy = (r === 0 || r === 1) ? 1 : -1, a = 13 * D;
    [[6.5 * D, 0x0b0f1c], [3.5 * D, ICE]].forEach(([w, col]) => [0.34, 0.44].forEach(f => {
      const tx = o.x + sx * s * f, ty = o.y + sy * s * f, yon = Math.atan2(-sy, -sx);   // uç köşeye bakar, kollar geriye açılır
      const kol = (k) => [tx + Math.cos(yon + k) * a, ty + Math.sin(yon + k) * a], [x1, y1] = kol(0.95), [x2, y2] = kol(-0.95);
      g.lineStyle(w, col, 1).beginPath().moveTo(x1, y1).lineTo(tx, ty).lineTo(x2, y2).strokePath();
    }));
  }
  // koşuda çalışan bir Fan'ın soğuttuğu makine: sol üstte pervane (orada modül ya da karo ikonu varsa üst ortada)
  drawCooled(g) {
    if (state.phase !== 'run') return;
    const s = this.cell;
    state.grid.forEach((t, i) => {
      if (!t || t === 'fan' || isCold(t) || !this.cooled(i)) return;
      const c = this.cellCenter(i), orta = state.mod[i] || ['cool', 'hot', 'main', 'ice', 'chain'].includes(this.tileAt(i));
      pervaneRozeti(g, orta ? c.x : c.x - s * 0.5 + 13 * D, c.y - s * 0.5 + 13 * D, 8.5 * D);
    });
  }
}
