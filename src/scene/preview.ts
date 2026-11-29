import { LEVELS } from '../data/levels';
import Phaser from 'phaser';
import { MACHINES } from '../data/machines';
import { DEFAULT_ROT, RULES } from '../data/rules';
import { state } from '../state';
import { COLS, D, FONT } from '../theme';

// Build sahnesinin bir parçası: kurulumda canlı önizleme (tahmin çubuğu, sürükleme rozetleri, komşuluk bağları, ısı boyası)
export class PreviewPart {
  [key: string]: any;

  // tahmin çubuğu Başlat'ın hemen üstünde; levelde ✦ hedefi varsa ve L5'ten sonra
  makeEstBar() {
    const L = LEVELS[state.round];
    const bw = Math.min(this.W * 0.38, 170 * D), h = 22 * D;
    const x = this.goBtn.x - bw / 2, y = this.goBtn.y - this.goBh / 2 - 4 * D - h;
    const k = this.add.container(x, y).setDepth(7);
    const bg = this.add.graphics(), fill = this.add.graphics(), mark = this.add.graphics();
    const t = this.add.text(bw / 2, h / 2, '', { fontFamily: FONT, fontSize: Math.round(13 * D) + 'px', fontStyle: '700', color: '#ffffff', stroke: '#0b0f1c', strokeThickness: 4 * D }).setOrigin(0.5);
    bg.fillStyle(0x0b0f1c, 0.85).fillRoundedRect(0, 0, bw, h, h / 2);
    const gx = bw / 1.3;   // hedef çizgisi: ölçek 0..%130
    mark.fillStyle(0xffffff, 1).fillRect(gx - 1 * D, -2 * D, 2 * D, h + 4 * D).fillTriangle(gx - 5 * D, -8 * D, gx + 5 * D, -8 * D, gx, -2 * D);
    k.add([bg, fill, mark, t]);
    this.est = { k, fill, t, bw, h, gx, cur: 0, shown: -1, on: !L.order && state.round >= 4 };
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
    e.t.setText(`✦ ~${Math.round(v)} / ${goal}`);
  }

  // makinenin ısınma çarpanı (komşuluk, Halka, Plaka); Fan alanındaysa boya yok
  heatMult(i) {
    let m = 1 + RULES.nbHeat * this.sameNb(i);
    if (this.hasRingNear(i)) m *= RULES.ringHeat;
    if (state.mod[i] === 'plate') m *= RULES.plateHeat;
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
      if (!t || t === 'fan') return;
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
  drawPreview(instant = false) { this.drawBonds(); this.drawEstBar(instant); }

  // ---------- sürüklerken gölge rozetler: sürükleme başında bir kez hesaplanır ----------
  showDragBadges(type) {
    this.hideDragBadges(true);
    if (state.phase !== 'build') return;
    const goal = RULES.goals[state.round], L = LEVELS[state.round];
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
    if (!cand.length || type === 'fan') return;   // Fan ✦ katmaz: rozet yok
    const top = Math.max(...cand.map(c => c.d));
    const k2 = this.add.container(0, 0).setDepth(32).setAlpha(0);
    const gold = this.add.graphics(); k2.add(gold);
    const s = this.cell, items = {};
    cand.forEach(c => {
      const p = this.cellCenter(c.i);
      const col = c.d <= 0 ? 0xe0564a : c.d >= top * 0.8 ? 0x5fd38a : 0x6a7088;
      const t = this.add.text(0, 0, c.d > 0 ? `+${c.d}` : c.d < 0 ? `−${-c.d}` : '0', { fontFamily: FONT, fontSize: Math.round(13 * D) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5);
      const w = Math.max(28 * D, t.width + 12 * D), h = 20 * D;
      const bg = this.add.graphics().fillStyle(0x0b0f1c, 0.5).fillRoundedRect(-w / 2, -h / 2 + 2 * D, w, h, h / 2).fillStyle(col, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
      const bk = this.add.container(p.x, p.y - s * 0.3, [bg, t]);
      k2.add(bk);
      // aynı türden komşu kazanacaksa sağ alt köşede alevler
      for (let f = 0; f < c.nb; f++) {
        const fx = p.x + s * 0.36 - f * 11 * D, fy = p.y + s * 0.34, r = 5 * D;
        const fg = this.add.graphics().fillStyle(0xff8a3c, 1).fillCircle(fx, fy, r).fillTriangle(fx - r, fy - 1, fx + r, fy - 1, fx, fy - r * 2.4).fillStyle(0xffd84a, 1).fillCircle(fx, fy + 1 * D, r * 0.5);
        k2.add(fg);
      }
      if (c.d > 0 && c.d === top) { const gap = Math.max(2, s * 0.04), cc = c.i % COLS, r = Math.floor(c.i / COLS); gold.lineStyle(3 * D, 0xf2b234, 1).strokeRoundedRect(this.gx + cc * s + gap, this.gy + r * s + gap, s - gap * 2, s - gap * 2, s * 0.14); }
      items[c.i] = { bk, y: p.y - s * 0.3 };
    });
    this.tweens.add({ targets: k2, alpha: 1, duration: 100 });
    this.dragB = { k: k2, items, hover: -1 };
  }
  // parmağın altındaki karede rozet 0.6 kare yukarı kayar (parmak kapatmasın)
  hoverDragBadge(i) {
    const b = this.dragB; if (!b || b.hover === i) return;
    if (b.items[b.hover]) b.items[b.hover].bk.y = b.items[b.hover].y;
    b.hover = i;
    if (b.items[i]) b.items[i].bk.y = b.items[i].y - this.cell * 0.6;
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
