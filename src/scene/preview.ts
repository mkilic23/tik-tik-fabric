import { LEVELS } from '../data/levels';
import Phaser from 'phaser';
import { MACHINES } from '../data/machines';
import { DEFAULT_ROT, RULES } from '../data/rules';
import { META, TEST, saveMeta, state } from '../state';
import { COLS, D, FONT, PAL, FS } from '../theme';
import { drawMachine, makeButton, noTimeBadge } from '../draw';
import { compBadge } from './companion';
import { sfx } from '../audio';

// Build sahnesinin bir parçası: kurulumda canlı önizleme (tahmin çubuğu, sürükleme rozetleri, komşuluk bağları, ısı boyası)
export const BADGE_LV = 8;   // rozetlerin Nuri Usta ile tanıtıldığı level (L9, nefes leveli)
export class PreviewPart {
  [key: string]: any;

  // tahmin çubuğu Başlat'ın hemen üstünde; levelde ✦ hedefi varsa ve L5'ten sonra
  makeEstBar() {
    const L = LEVELS[state.round];
    const bw = Math.min(this.W * 0.38, 170 * D), h = 22 * D;
    const x = this.goBtn.x - bw / 2, y = this.goBtn.y - this.goBh / 2 - 4 * D - h;
    const k = this.add.container(x, y).setDepth(7);
    const bg = this.add.graphics(), fill = this.add.graphics(), mark = this.add.graphics();
    const t = this.add.text(bw / 2, h / 2, '', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#ffffff', stroke: '#0b0f1c', strokeThickness: 4 * D }).setOrigin(0.5);
    bg.fillStyle(0x0b0f1c, 0.85).fillRoundedRect(0, 0, bw, h, h / 2);
    const gx = bw / 1.3;   // hedef çizgisi: ölçek 0..%130
    mark.fillStyle(0xffffff, 1).fillRect(gx - 1 * D, -2 * D, 2 * D, h + 4 * D).fillTriangle(gx - 5 * D, -8 * D, gx + 5 * D, -8 * D, gx, -2 * D);
    const star = this.add.text(-4 * D, h / 2, '✦', { fontFamily: FONT, fontSize: Math.round(FS.l) + 'px', fontStyle: '700', color: '#ffd84a', stroke: '#0b0f1c', strokeThickness: 4 * D }).setOrigin(1, 0.5);
    k.add([bg, fill, mark, t, star]);
    this.est = { k, fill, t, bw, h, gx, cur: 0, shown: -1, on: false };   // kurulumda tahmin çubuğu gösterilmez (yetişir mi gerilimi kalsın); tahmin sadece kaybetme teşhisinde
    k.setVisible(false);
  }
  // düzenin tahmini ✦ sayısı (hedef birimiyle): teorik hız x süre x oynama verimi
  estSpark() { return this.estimate().spark * LEVELS[state.round].time * RULES.playEff; }
  drawEstBar(instant = false) {
    const e = this.est; if (!e) return;
    const show = e.on && state.phase === 'build';
    e.k.setVisible(show);
    if (!show) return;
    const goal = RULES.goals[state.round], v = this.estSpark();
    const to = v;
    e.t.setText(`${Math.round(v)} / ${goal}`);   // yazı ortada ve sabit (✦ dışarıda solda); sadece dolgu kayar
    if (instant || e.shown < 0) { e.shown = to; this.paintEst(to, goal); return; }
    if (Math.round(to) === Math.round(e.shown)) return;
    if (this.estTw) this.estTw.stop();
    const o = { v: e.shown };
    this.estTw = this.tweens.add({ targets: o, v: to, duration: 200, onUpdate: () => { e.shown = o.v; this.paintEst(o.v, goal); }, onComplete: () => { e.shown = to; this.paintEst(to, goal); } });
  }
  paintEst(v, goal) {
    const e = this.est, f = Math.min(1.3, v / goal), w = e.bw * f / 1.3;
    const col = f >= 1 ? 0x5fd38a : f >= 0.85 ? 0xffd84a : 0xe0564a;
    e.fill.clear();
    if (w > 1) e.fill.fillStyle(col, 1).fillRoundedRect(0, 0, Math.max(e.h, w), e.h, e.h / 2);

  }

  // makinenin ısınma çarpanı (komşuluk, Halka, Plaka); Fan alanındaysa boya yok
  heatMult(i) {
    let m = 1 + RULES.nbHeat * this.sameNb(i);
    if (this.hasRingNear(i)) m *= RULES.ringHeat;
    if (state.mod[i] === 'plate') m *= RULES.plateHeat;
    m *= this.tileHeat(i);
    return m;
  }
  // komşuluk bağları + kurulumda ısı riski boyası (sabit çizim, grid değişince yeniden)
  drawBonds() {
    if (!this.bondG) { this.bondG = this.add.graphics().setDepth(27); this.riskG = this.add.graphics().setDepth(4); }
    const g = this.bondG, rg = this.riskG, s = this.cell, build = state.phase === 'build';
    g.clear(); rg.clear();
    g.setAlpha(build ? 1 : 0.5);
    const len = s * 0.3, th = 6 * D;
    state.grid.forEach((t, i) => {
      if (!t || t === 'fan' || t === 'auto') return;
      [1, 2].forEach(d => {   // sağ ve alt komşu (her bağ bir kez)
        const j = this.nb(i, d); if (j < 0 || state.grid[j] !== t) return;
        const a = this.cellCenter(i), b = this.cellCenter(j), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const w = d === 1 ? len : th, h = d === 1 ? th : len;
        g.fillStyle(0x0b0f1c, 1).fillRoundedRect(mx - w / 2 - 2 * D, my - h / 2 - 2 * D, w + 4 * D, h + 4 * D, 5 * D);
        g.fillStyle(MACHINES[t].color, 1).fillRoundedRect(mx - w / 2, my - h / 2, w, h, 3 * D);
      });
      if (build && !this.cooled(i)) {
        const m = this.heatMult(i), a = m >= 1.45 ? 0.26 : m >= 1.3 ? 0.18 : m >= 1.15 ? 0.1 : 0;
        if (a) { const gap = Math.max(2, s * 0.04), c = i % COLS, r = Math.floor(i / COLS); rg.fillStyle(0xff8a3c, a).fillRoundedRect(this.gx + c * s + gap, this.gy + r * s + gap, s - gap * 2, s - gap * 2, s * 0.14); }
      }
    });
  }
  drawPreview(instant = false) { this.drawBonds(); this.drawEstBar(instant); this.drawHelp(); }

  // ---------- yardım (3 kayıp sonrası): botun en iyi düzeni hayalet olarak ----------
  helpOn() { return !!(state.help && state.help[state.round]) && state.phase === 'build'; }
  // akıllı botun yerleşimi: tahmini hızı en yükseğe çıkaran tepe tırmanma (levelde bir kez hesaplanır)
  helpLayout() {
    const n = state.round; state.helpLay = state.helpLay || {};
    if (state.helpLay[n]) return state.helpLay[n];
    const g0 = state.grid.slice(), r0 = state.rot.slice(), m0 = state.mod.slice();
    const items = [];
    ['crank', 'press', 'mint', 'fan'].forEach(t => { const c = (state.kit[t] || 0) + g0.filter(x => x === t).length; for (let k = 0; k < c; k++) items.push(t); });
    state.grid.fill(null); state.rot.fill(null); state.mod.fill(null);
    const free = []; for (let i = 0; i < state.grid.length; i++) if (this.free(i)) free.push(i);
    let rs = 777 + n * 101; const R = () => { rs = (rs * 9301 + 49297) % 233280; return rs / 233280; };
    const apply = (lay) => { state.grid.fill(null); state.rot.fill(null); lay.forEach(([i, t, r]) => { state.grid[i] = t; state.rot[i] = r; }); };
    const est = (lay) => { apply(lay); const e = this.estimate(); let cool = 0; lay.forEach(([i, t]) => { if (t !== 'fan' && this.cooled(i)) cool++; }); return e.spark + e.money * 0.3 + cool * 0.01; };
    const rnd = () => { const used = new Set(); return items.map(t => { let i; do { i = free[Math.floor(R() * free.length)]; } while (used.has(i)); used.add(i); return [i, t, Math.floor(R() * 4)]; }); };
    let best = [], bs = -1;
    if (items.length && free.length >= items.length) {
      for (let rep = 0; rep < 6; rep++) {
        let cur = rnd(), cs = est(cur);
        for (let it = 0; it < 900; it++) {
          const nx = cur.map(x => [...x]), k = Math.floor(R() * nx.length);
          if (R() < 0.5) nx[k][2] = Math.floor(R() * 4);
          else { const i = free[Math.floor(R() * free.length)]; const o = nx.findIndex(x => x[0] === i); if (o >= 0) { const tmp = nx[o][0]; nx[o][0] = nx[k][0]; nx[k][0] = tmp; } else nx[k][0] = i; }
          const ns = est(nx); if (ns >= cs) { cur = nx; cs = ns; }
        }
        if (cs > bs) { bs = cs; best = cur; }
      }
    }
    for (let i = 0; i < g0.length; i++) { state.grid[i] = g0[i]; state.rot[i] = r0[i]; state.mod[i] = m0[i]; }
    best.forEach(x => { if (x[1] === 'fan') x[2] = null; });
    return (state.helpLay[n] = best);
  }
  // hayalet siluetler (alfa 0.35, kesikli beyaz çerçeve, sol altta 💡) ve "💡 Hepsini koy" düğmesi
  drawHelp() {
    if (this.helpK) { this.helpK.destroy(); this.helpK = null; }
    if (!this.helpOn()) { if (this.helpBtn) this.helpBtn.setVisible(false); return; }
    const lay = this.helpLayout(), s = this.cell;
    const k = this.helpK = this.add.container(0, 0).setDepth(9);
    const g = this.add.graphics(); k.add(g);
    let left = 0;
    lay.forEach(([i, t]) => {
      if (state.grid[i]) return;
      left++;
      const p = this.cellCenter(i), gap = Math.max(2, s * 0.04) + 2 * D;
      const m = drawMachine(this, t, s * 0.78, false).setPosition(p.x, p.y).setAlpha(0.35);
      k.add(m);
      // kesikli çerçeve
      const x0 = p.x - s / 2 + gap, y0 = p.y - s / 2 + gap, w = s - gap * 2, dl = 7 * D, sp = 5 * D;
      g.lineStyle(2 * D, 0xffffff, 0.85);
      for (let a = 0; a < w; a += dl + sp) {
        const b = Math.min(w, a + dl);
        g.lineBetween(x0 + a, y0, x0 + b, y0).lineBetween(x0 + a, y0 + w, x0 + b, y0 + w).lineBetween(x0, y0 + a, x0, y0 + b).lineBetween(x0 + w, y0 + a, x0 + w, y0 + b);
      }
      k.add(this.add.text(x0 + 3 * D, y0 + w - 2 * D, '💡', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px' }).setOrigin(0, 1));
    });
    if (!this.helpBtn) {
      const bw = 108 * D, bh = 22 * D;
      const rx = this.goBtn.x + bw / 2;   // Başlat'ın üstünde ortalı
      const y = this.goBtn.y - this.goBh / 2 - 6 * D - bh / 2;
      this.helpBtn = makeButton(this, rx - bw / 2, y, bw, bh, '💡 Hepsini koy', { base: 0xffd84a, dark: 0xb8860b, text: '#3a2a00' }, () => this.placeAllHelp()).setDepth(28);
      this.helpBtn.add(noTimeBadge(this, bw / 2 - 4 * D, -bh / 2 + 2 * D, 16 * D));   // bedeli: süre yıldızı yok
    }
    this.helpBtn.setVisible(left > 0 && ((META.loseRow || {})[state.round] || 0) >= 6);
  }
  // makine hayalet kareye kondu: makine botun yönünü alır, kare 150 ms yeşil parlar
  helpDrop(i, type) {
    if (!this.helpOn()) return;
    const h = this.helpLayout().find(x => x[0] === i && x[1] === type); if (!h) return;
    if (type !== 'fan') state.rot[i] = h[2];
    const p = this.cellCenter(i), s = this.cell;
    const f = this.add.graphics().setDepth(26).fillStyle(0x5fd38a, 0.6).fillRoundedRect(p.x - s / 2 + 2 * D, p.y - s / 2 + 2 * D, s - 4 * D, s - 4 * D, s * 0.14);
    this.tweens.add({ targets: f, alpha: 0, duration: 150, onComplete: () => f.destroy() });
  }
  // tepsideki (ve yanlış yerdeki) makineleri hayalet yerlere koy
  placeAllHelp() {
    if (!this.helpOn()) return;
    state.helpAuto = state.round;   // bu levelde en fazla 2 yıldız
    const lay = this.helpLayout();
    const want = {}; lay.forEach(([i, t]) => { want[i] = t; });
    const lift = (i) => {   // makineyi kaldır, kite (ve modülünü kite) geri ver
      const t = state.grid[i]; state.kit[t] = (state.kit[t] || 0) + 1;
      if (state.mod[i]) state.kit[state.mod[i]] = (state.kit[state.mod[i]] || 0) + 1;
      if (this.cells[i]) { this.setAlert(this.cells[i], null); this.cells[i].destroy(); this.cells[i] = null; }
      state.grid[i] = null; state.rot[i] = null; state.mod[i] = null; state.heat[i] = 0;
    };
    // hayalet yerinde olmayan makineler kite döner
    state.grid.forEach((t, i) => { if (t && want[i] !== t && this.cells[i]) lift(i); });
    lay.forEach(([i, t, r]) => {
      if (state.grid[i] === t) { if (t !== 'fan') state.rot[i] = r; return; }
      if (!(state.kit[t] > 0)) return;
      state.grid[i] = t; state.rot[i] = r; state.heat[i] = 0; state.kit[t]--;
      this.spawnCell(i, t, true);
    });
    sfx.place();
    this.refreshPhase();
  }

  // ---------- sürüklerken gölge rozetler: sürükleme başında bir kez hesaplanır ----------
  // rozet adayları: her boş kare için o kareye koyunca tahmindeki ✦ farkı; gösterilecekler (en iyi 3 + gerçekten zarar verenler)
  dragCands(type) {
    const L = LEVELS[state.round];
    const k = (v) => v * L.time * RULES.playEff;
    const base = k(this.estimate().spark);
    const cand = [];
    for (let i = 0; i < 36; i++) {
      if (!this.free(i)) continue;
      state.grid[i] = type;
      let best = -1e9;
      for (let r = 0; r < (type === 'fan' ? 1 : 4); r++) { state.rot[i] = r; best = Math.max(best, k(this.estimate().spark)); }
      state.grid[i] = null; state.rot[i] = null;
      cand.push({ i, d: Math.round(best - base), nb: this.sameNb(i, type) });
    }
    // sadece en iyi 3 pozitif kare yeşil rozet alır (en iyisi altın çerçeveli); kırmızı sadece zarar verende
    const pos = cand.filter(c => c.d > 0).sort((a, b) => b.d - a.d).slice(0, 3);
    const top = pos.length ? pos[0].d : 0;
    const show = [...pos, ...cand.filter(c => c.d < 0 && -c.d > 0.2 * Math.max(top, 1))];
    return { cand, show, top, best: pos.length ? pos[0].i : -1 };
  }
  // tam rozet modu: tanıtım levelleri (L9-10) ve yardım modu. Diğer levellerde sadece parmağın altındaki kare + gerçek zararlar
  fullBadges() { return state.round === BADGE_LV || state.round === BADGE_LV + 1 || this.helpOn(); }
  makeDragBadge(i, d) {
    const p = this.cellCenter(i), s = this.cell;
    const col = d < 0 ? PAL.bad : d > 0 ? PAL.good : 0x8a8fa0;
    const t = this.add.text(0, 0, d > 0 ? `+${d}` : d < 0 ? `−${-d}` : '0', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5);
    const w = Math.max(28 * D, t.width + 12 * D), h = 20 * D;
    const bg = this.add.graphics().fillStyle(0x0b0f1c, 0.5).fillRoundedRect(-w / 2, -h / 2 + 2 * D, w, h, h / 2).fillStyle(col, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    return { bk: this.add.container(p.x, p.y - s * 0.3, [bg, t]), y: p.y - s * 0.3 };
  }
  showDragBadges(type) {
    this.hideDragBadges(true);
    if (state.phase !== 'build' || type === 'fan') return;   // Fan ✦ katmaz: rozet yok
    if (state.round < BADGE_LV && !this.helpOn()) return;   // rozetler tanıtım levelinden itibaren
    const { cand, show, top } = this.dragCands(type);
    if (!cand.length) return;
    const full = this.fullBadges();
    const k2 = this.add.container(0, 0).setDepth(32).setAlpha(0);
    const gold = this.add.graphics(); k2.add(gold);
    const s = this.cell, items = {};
    let goldI = -1;
    show.filter(c => full || c.d < 0).forEach(c => {   // kırmızı (gerçek zarar) her zaman; pozitifler sadece tam modda
      const p = this.cellCenter(c.i);
      const it = this.makeDragBadge(c.i, c.d);
      k2.add(it.bk);
      // aynı türden komşu kazanacaksa sağ alt köşede alevler (tam modda rozetli karelerde)
      if (full) { const fg = this.add.graphics(); this.drawFlames(fg, c.i, c.nb); k2.add(fg); }
      // en iyi kare: yeşil çerçeve (Altın saatle karışmasın)
      if (full && c.d > 0 && c.d === top && goldI < 0) { const gap = Math.max(2, s * 0.04); goldI = c.i; gold.setPosition(p.x, p.y).lineStyle(3 * D, PAL.good, 1).strokeRoundedRect(-s / 2 + gap, -s / 2 + gap, s - gap * 2, s - gap * 2, s * 0.14); if (PAL.cb) { const cx = s / 2 - gap - 2 * D, cy = -s / 2 + gap + 2 * D; gold.fillStyle(PAL.good, 1).fillCircle(cx, cy, 8 * D).lineStyle(2.5 * D, 0xffffff, 1).beginPath().moveTo(cx - 4 * D, cy).lineTo(cx - 1 * D, cy + 3 * D).lineTo(cx + 4 * D, cy - 3 * D).strokePath(); } }
      items[c.i] = it;
    });
    this.tweens.add({ targets: k2, alpha: 1, duration: 100 });
    const hf = this.add.graphics(); k2.add(hf);   // parmağın altındaki karenin alevleri
    const nbOf = {}, dOf = {}; cand.forEach(c => { nbOf[c.i] = c.nb; dOf[c.i] = c.d; });
    this.dragB = { k: k2, items, hover: -1, hf, nbOf, dOf, full, gold, goldI, hb: null };
  }
  // parmağın altındaki karede rozet 0.6 kare yukarı kayar (parmak kapatmasın); sade modda rozet sadece burada çıkar
  hoverDragBadge(i) {
    const b = this.dragB; if (!b || b.hover === i) return;
    if (b.items[b.hover]) b.items[b.hover].bk.y = b.items[b.hover].y;
    if (b.hb) { b.hb.destroy(); b.hb = null; }
    b.hover = i;
    if (b.items[i]) b.items[i].bk.y = b.items[i].y - this.cell * 0.6;
    else if (!b.full && b.dOf[i] != null) { const it = this.makeDragBadge(i, b.dOf[i]); b.k.add(it.bk); b.hb = it.bk; this.followDragBadge(); }
    b.hf.clear();
    if ((!b.items[i] || !b.full) && b.nbOf[i]) this.drawFlames(b.hf, i, b.nbOf[i]);
  }
  // sade modda parmağın altındaki karenin rozeti sürüklenen makinenin sağ üst köşesinde durur
  followDragBadge() {
    const b = this.dragB; if (!b || !b.hb || !this.drag) return;
    const gh = this.drag.ghost, s = this.cell;
    b.hb.setPosition(gh.x + s * 0.38, gh.y - s * 0.4);
  }
  drawFlames(g, i, n) {
    const p = this.cellCenter(i), s = this.cell;
    for (let f = 0; f < n; f++) {
      const fx = p.x + s * 0.36 - f * 11 * D, fy = p.y + s * 0.34, r = 5 * D;
      g.fillStyle(0xff8a3c, 1).fillCircle(fx, fy, r).fillTriangle(fx - r, fy - 1, fx + r, fy - 1, fx, fy - r * 2.4).fillStyle(0xffd84a, 1).fillCircle(fx, fy + 1 * D, r * 0.5);
    }
  }
  hideDragBadges(now = false) {
    const b = this.dragB; if (!b) return;
    this.dragB = null;
    if (now) { b.k.destroy(); return; }
    this.tweens.add({ targets: b.k, alpha: 0, duration: 100, onComplete: () => b.k.destroy() });
  }
}
// kullanılmayan içe aktarma uyarısı olmasın
void Phaser; void DEFAULT_ROT;

// ---------- rozet tanıtımı (Nuri Usta eşliğinde, BADGE_LV): Build sahnesine eklenir ----------
export class BadgeIntroPart {
  [key: string]: any;
  badgeIntroOn() { return state.round === BADGE_LV && (!META.badgeSeen || TEST) && state.phase === 'build'; }
  // levele girince: Nuri 1 Krank + 1 Pres koymuş olur (kitten, taşınabilir); balon + sürükleme eli
  startBadgeIntro() {
    if (this.bi || !this.badgeIntroOn()) return;
    if (!state.grid.some(Boolean)) {
      [[1, 'crank', 1], [7, 'press', 2]].forEach(([i, t, r]: any) => {
        if (!this.free(i) || !(state.kit[t] > 0)) return;
        state.grid[i] = t; state.rot[i] = r; state.kit[t]--; this.spawnCell(i, t, true);
      });
      this.refreshPhase();
    }
    this.bi = { step: 1, bub: null, leg: null };
    this.biBubble('Makineyi tut, kareler sana yol gösterir.');
  }
  // üst bant: HUD'un altı ile ızgaranın üstü arası (ızgarayı örtmez)
  biBand() {
    const top = Math.max(this.bar.y + this.bar.h, this.fac ? this.fac.y + this.fac.h : 0) + 6 * D;
    return { top, bottom: this.gy - 6 * D };
  }
  // eşlikçi portresi (56D) + yanında içerik (balon yazısı ya da lejant)
  biFrame(content, h) {
    const band = this.biBand(), pad = this.pad, ps = 56 * D;
    const cy = Math.max(band.top + h / 2, Math.min((band.top + band.bottom) / 2, band.bottom - h / 2));
    const k = this.add.container(0, 0).setDepth(125).setAlpha(0);
    const g = compBadge(this, pad + ps * 0.5, cy - 8 * D, ps); k.add(g);   // eşlikçi portresi
    const bx = pad + ps + 10 * D, bw = Math.min(this.W - bx - pad, Math.max(content.w + 24 * D, 0));
    const bg = this.add.graphics();
    bg.fillStyle(0x000000, 0.3).fillRoundedRect(bx, cy - h / 2 + 3 * D, bw, h, 14 * D);
    bg.fillStyle(0xfff6e4, 1).fillRoundedRect(bx, cy - h / 2, bw, h, 14 * D).fillTriangle(bx + 2, cy - 7 * D, bx + 2, cy + 7 * D, bx - 10 * D, cy);
    bg.lineStyle(2 * D, 0xe0b450, 1).strokeRoundedRect(bx, cy - h / 2, bw, h, 14 * D);
    k.add(bg);
    content.k.setPosition(bx + 12 * D, cy - h / 2); k.add(content.k);
    this.tweens.add({ targets: k, alpha: 1, duration: 150 });
    return k;
  }
  biClear(which) {
    const o = this.bi && this.bi[which]; if (!o) return;
    this.bi[which] = null;
    this.tweens.add({ targets: o, alpha: 0, duration: 150, onComplete: () => o.destroy() });
  }
  biBubble(text, ms = 0) {
    this.biClear('bub');
    const t = this.add.text(0, 0, text, { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#2a1a05', wordWrap: { width: this.W - this.pad * 2 - 56 * D - 40 * D } });
    const h = t.height + 18 * D; t.setY(9 * D);
    const c = this.add.container(0, 0, [t]);
    this.bi.bub = this.biFrame({ k: c, w: t.width }, h);
    if (ms) this.time.delayedCall(ms, () => { if (this.bi) { this.biClear('bub'); this.bi = null; } });
  }
  // resimli lejant: 4 satır, her satırda gerçek rozetin küçük kopyası + 1-2 kelime
  biLegend() {
    if (this.bi.leg) return;
    this.biClear('bub');
    this.bi.leg = this.legendCard(true);
  }
  legendArt(scene, helpTag = false) {
    const rh = 26 * D, k = scene.add.container(0, 0), fs = Math.round(FS.s) + 'px';
    const rows: any[] = [['g', 'daha çok ✦'], ['gold', 'en iyi kare'], ['r', 'zarar'], ['f', 'ısınır']];
    let mw = 0;
    rows.forEach(([kind, word], n) => {
      const y = n * rh + rh / 2, g = scene.add.graphics(); k.add(g);
      if (kind === 'g' || kind === 'r') {
        const w = 34 * D, h = 18 * D, col = kind === 'g' ? 0x5fd38a : 0xe0564a;
        g.fillStyle(col, 1).fillRoundedRect(0, y - h / 2, w, h, h / 2);
        k.add(scene.add.text(w / 2, y, kind === 'g' ? '+12' : '−8', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5));
      } else if (kind === 'gold') {
        g.lineStyle(3 * D, 0x5fd38a, 1).strokeRoundedRect(7 * D, y - 10 * D, 20 * D, 20 * D, 4 * D);
      } else {
        const fx = 17 * D, fy = y + 3 * D, r = 6 * D;
        g.fillStyle(0xff8a3c, 1).fillCircle(fx, fy, r).fillTriangle(fx - r, fy - 1, fx + r, fy - 1, fx, fy - r * 2.4).fillStyle(0xffd84a, 1).fillCircle(fx, fy + 1 * D, r * 0.5);
      }
      const t = scene.add.text(44 * D, y, word, { fontFamily: FONT, fontSize: fs, fontStyle: '700', color: '#2a1a05' }).setOrigin(0, 0.5);
      k.add(t); mw = Math.max(mw, 44 * D + t.width);
      if (helpTag && kind === 'gold') { const tg = scene.add.text(t.x + t.width + 6 * D, y + 1 * D, 'yardımda', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#8a8fa0' }).setOrigin(0, 0.5); k.add(tg); mw = Math.max(mw, tg.x + tg.width); }
    });
    return { k, w: mw, h: rows.length * rh };
  }
  legendCard(withNuri) {
    const a = this.legendArt(this);
    a.k.setY(6 * D);
    return withNuri ? this.biFrame({ k: a.k, w: a.w }, a.h + 12 * D) : a;
  }
  // sürükleme başladı (Pres): lejant gelir, altın çerçeve bir kez büyüyüp küçülür
  biDragStart(type) {
    if (!this.bi || type === 'fan') return;
    this.bi.step = 2;
    this.setGuide(null);   // sürüklerken el gizlenir; iptal edilirse geri gelir
    this.biLegend();
    const b = this.dragB;
    if (b && b.goldI >= 0) this.tweens.add({ targets: b.gold, scale: 1.08, duration: 150, yoyo: true });
  }
  // bırakınca: en iyi kareyse "Usta işi!", başka kareyse "Olur. Yeşil kare daha iyiydi." (2 sn)
  biDrop(i, placed, goldI) {
    if (!this.bi || this.bi.step !== 2) return;
    if (!placed) { this.bi.step = 1; return; }   // iptal: lejant kalır, el yeniden görünür
    this.biClear('leg');
    META.badgeSeen = true; saveMeta();
    this.bi.step = 3;
    const s = this.cell;
    if (i === goldI) {
      this.biBubble('Usta işi!', 2000);
      const p = this.cellCenter(i), f = this.add.graphics().setDepth(26).fillStyle(0x5fd38a, 0.6).fillRoundedRect(p.x - s / 2 + 2 * D, p.y - s / 2 + 2 * D, s - 4 * D, s - 4 * D, s * 0.14);
      this.tweens.add({ targets: f, alpha: 0, duration: 300, onComplete: () => f.destroy() });
    } else {
      this.biBubble('Olur. Yeşil kare daha iyiydi.', 2000);
      if (goldI >= 0) {
        const p = this.cellCenter(goldI), gap = Math.max(2, s * 0.04);
        const f = this.add.graphics().setDepth(26).lineStyle(3 * D, 0x5fd38a, 1).strokeRoundedRect(p.x - s / 2 + gap, p.y - s / 2 + gap, s - gap * 2, s - gap * 2, s * 0.14).setAlpha(0);
        this.tweens.add({ targets: f, alpha: 1, duration: 200, yoyo: true, hold: 300, onComplete: () => f.destroy() });
      }
    }
  }
  // öğretici el: tepsideki Pres'ten altın kareye sürükleme
  biGuide() {
    if (!this.bi || this.bi.step !== 1 || this.drag || !(state.kit.press > 0)) return null;
    const sl = this.slots.find(x => x.type === 'press'); if (!sl) return null;
    const d = this.dragCands('press'); if (d.best < 0) return null;
    return { key: 'bintro' + d.best, drag: [{ x: sl.x, y: sl.y }, this.cellCenter(d.best)], cells: [] };
  }
}
