import Phaser from 'phaser';
import { SET, beep, buzz } from '../audio';
import { FUSE_LV } from '../data/levels';
import { RULES } from '../data/rules';
import { META, saveMeta, state } from '../state';
import { C, D, FONT, FS } from '../theme';
import { icon as uiIcon } from '../ui';
import { assetImage } from '../assets';

// Build sahnesinin bir parçası: 🛡 Sigorta Kutusu. Çalıştıkça tüpü dolar; doluyken (ve kızgın değilken)
// kazan %100'e varınca geri sayım başlamadan sigorta atar: basınç %70'e iner.
const BTN = [
  { col: 0xffd84a, sh: 'tri', f: 523 },
  { col: 0x4fd6e0, sh: 'cir', f: 659 },
  { col: 0xff5fa8, sh: 'sq', f: 784 },
];
export class FusePart {
  [key: string]: any;
  fuseReady() { return state.grid.map((t, i) => (t === 'fuse' && (state.fuseC?.[i] || 0) >= 1 && (state.heat[i] || 0) < 1 ? i : -1)).filter(i => i >= 0); }
  tickFuse(dt) {
    state.fuseC = state.fuseC || {};
    this.cells.forEach((v, i) => {
      if (!v || v.type !== 'fuse') return;
      const was = state.fuseC[i] || 0;
      if (state.phase === 'run' && v.svc !== 'broken' && !this.dialog) state.fuseC[i] = Math.min(1, was + dt * this.speedOf(v, i) / RULES.fuseCharge);
      if (was < 1 && state.fuseC[i] >= 1 && !META.fuseReadySeen) {   // ilk dolunca: "Hazır!" + el kalkanı gösterir
        META.fuseReadySeen = true; saveMeta();
        this.popWord('Hazır!', '#ffb3d6', '#6e1f45', 800, i);
        const sp = this.shieldPos();
        this.tileHint = { until: this.time.now + 1500, g: { key: 'shield', tap: { x: sp.x + 4 * D, y: sp.y + 8 * D }, angle: 35 } };
      }
    });
  }
  // her karede: tüpler ve kazandaki kalkan
  drawFuse() {
    state.fuseC = state.fuseC || {};
    this.cells.forEach((v, i) => { if (v && v.setCharge) v.setCharge(state.fuseC[i] || 0, !!(state.fuseUsed && state.fuseUsed[i])); });
    const n = state.phase === 'run' || state.phase === 'build' ? this.fuseReady().length : 0;
    if (n === this.shieldN) return;
    this.shieldN = n;
    if (this.shieldK) { this.shieldK.destroy(); this.shieldK = null; }
    if (!n) return;
    const p = this.shieldPos();
    this.shieldK = this.add.container(p.x, p.y).setDepth(60);
    this.shieldK.add(this.drawShield(0, 0, 22 * D));
    if (n > 1) this.shieldK.add(this.add.text(13 * D, 2 * D, 'x' + n, { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#ffffff', stroke: '#6e1f45', strokeThickness: 3 * D }).setOrigin(0, 0.5));
  }
  shieldPos() { const f = this.fac; return { x: f.x + 13 * D, y: f.y + f.h - 13 * D }; }
  drawShield(x, y, s, half = 0) {
    if (!half) { const im = assetImage(this, 'ic_shield', s * 1.3); if (im) return im.setPosition(x, y); }
    const g = this.add.graphics().setPosition(x, y), w = s * 0.5, h = s * 0.55;
    const pts = [{ x: -w, y: -h }, { x: w, y: -h }, { x: w, y: h * 0.1 }, { x: 0, y: h }, { x: -w, y: h * 0.1 }];
    const poly = half < 0 ? [{ x: -w, y: -h }, { x: 0, y: -h }, { x: 0, y: h }, { x: -w, y: h * 0.1 }] : half > 0 ? [{ x: 0, y: -h }, { x: w, y: -h }, { x: w, y: h * 0.1 }, { x: 0, y: h }] : pts;
    g.fillStyle(0x6e1f45, 1).fillPoints(poly.map(p => ({ x: p.x * 1.15, y: p.y * 1.12 })) as any, true);
    g.fillStyle(0xff5fa8, 1).fillPoints(poly as any, true);
    if (!half) g.fillStyle(0xffd84a, 1).fillPoints([{ x: s * 0.06, y: -h * 0.7 }, { x: -s * 0.14, y: h * 0.05 }, { x: 0, y: h * 0.05 }, { x: -s * 0.06, y: h * 0.7 }, { x: s * 0.14, y: -h * 0.05 }, { x: 0, y: -h * 0.05 }] as any, true);
    return g;
  }
  // kazan %100: hazır sigorta varsa geri sayım başlamadan atar; true dönerse patlama önlendi
  tryFuse() {
    const list = this.fuseReady(); if (!list.length) return false;
    const i = list[0];
    state.fuseC[i] = 0; state.fuseUsed = state.fuseUsed || {}; state.fuseUsed[i] = true;
    state.boomT = this.boomDelay(); this.lastCount = null;
    if (this.tileHint && this.tileHint.g.key === 'shield') this.tileHint = null;
    this.fuseScene(i);
    return true;
  }
  // ~900 ms tek seferlik sahne: flaş, kalkan çatlar, şimşek kutudan kazana, fişek fırlar, su %70'e iner, "SİGORTA!"
  fuseScene(i) {
    const W = this.W, H = this.H, c = this.cellCenter(i), sp = this.shieldPos();
    beep(1300, 0.08, 'square', 0.15); setTimeout(() => beep(400, 0.25, 'sawtooth', 0.12), 90); buzz([20, 40, 60]);
    const fl = this.add.rectangle(0, 0, W, H, 0xffd6ea, 0.35).setOrigin(0).setDepth(140);
    this.tweens.add({ targets: fl, alpha: 0, duration: 120, onComplete: () => fl.destroy() });
    // kalkan ikiye çatlar ve düşer
    if (this.shieldK) { this.shieldK.destroy(); this.shieldK = null; this.shieldN = -1; }
    [-1, 1].forEach(sd => {
      const h = this.drawShield(sp.x, sp.y, 22 * D, sd).setDepth(61);
      this.tweens.add({ targets: h, x: sp.x + sd * 10 * D, y: sp.y + 26 * D, angle: sd * 25, alpha: 0, duration: 250, onComplete: () => h.destroy() });
    });
    // zikzak şimşek
    const z = this.add.graphics().setDepth(62);
    z.lineStyle(4 * D, 0xff5fa8, 1).beginPath().moveTo(c.x, c.y);
    for (let k = 1; k < 6; k++) { const t = k / 6; z.lineTo(Phaser.Math.Linear(c.x, sp.x, t) + (k % 2 ? 12 : -12) * D, Phaser.Math.Linear(c.y, sp.y, t)); }
    z.lineTo(sp.x, sp.y).strokePath();
    this.tweens.add({ targets: z, alpha: 0, duration: 300, onComplete: () => z.destroy() });
    // fişek fırlar, ikiye ayrılıp düşer + 6 kıvılcım
    this.sparks.explode(6, c.x, c.y);
    [-1, 1].forEach(sd => {
      const f = this.add.rectangle(c.x, c.y - this.cell * 0.2, 6 * D, 9 * D, 0xffb3d6).setStrokeStyle(1.5 * D, 0x6e1f45).setDepth(62);
      this.tweens.add({ targets: f, x: c.x + sd * this.cell * 0.4, y: c.y - this.cell * 0.6, angle: sd * 120, duration: 220, ease: 'Quad.out', onComplete: () => this.tweens.add({ targets: f, y: c.y + this.cell * 0.3, alpha: 0, duration: 300, ease: 'Quad.in', onComplete: () => f.destroy() }) });
    });
    // kazan suyu %70'e
    state.fuseDrop = 0.4; state.fuseHold = RULES.fuseHold;   // 400 ms'de %70'e iner, sonra 4 sn yükselmez
    state.heat = state.heat.map(h => h * (1 - RULES.fuseCool));   // ısı da %30 düşer, hedef basınç gerçekten iner
    this.fuseWave();
    this.popWord('SİGORTA!', '#ffb3d6', '#6e1f45', 800);
  }

  // sigorta sonrası: ızgarada soldan sağa mavi serinlik dalgası (400 ms) + kazan yanında 4 sn ❄
  fuseWave() {
    const x0 = this.gx, y0 = this.gy, w = this.cell * this.gcols, h = this.cell * this.grows, bw = this.cell * 1.2;
    const band = this.add.rectangle(x0 - bw, y0, bw, h, 0x9fd8ff, 0.4).setOrigin(0).setDepth(27);
    this.tweens.add({ targets: band, x: x0 + w, duration: 400, onComplete: () => band.destroy() });
    const sp = this.shieldPos();
    if (this.fuseSnow) this.fuseSnow.destroy();
    const t = this.fuseSnow = uiIcon(this, 'snow', 18 * D).setPosition(sp.x, sp.y - 26 * D).setDepth(61);
    this.time.delayedCall(RULES.fuseHold * 1000, () => this.tweens.add({ targets: t, alpha: 0, duration: 150, onComplete: () => { t.destroy(); if (this.fuseSnow === t) this.fuseSnow = null; } }));
  }

  // ---------- mini oyun: "Sırayı bas!" (3 düğme sırayla yanar, aynı sırayla bas) ----------
  mgInit_fuse(mg) {
    const first = !META.fuseMg;
    META.fuseMg = (META.fuseMg || 0) + 1; saveMeta();
    mg.seq = Phaser.Utils.Array.Shuffle([0, 1, 2]).slice(0, 2);   // 2 adım: mini oyun ~1 sn
    mg.step = first ? 0.3 : 0.2; mg.show = mg.step * mg.seq.length; mg.sc = 0;
    mg.limit = 1.6 * (SET.easy ? 1.5 : 1); mg.idx = 0; mg.err = 0; mg.pressT = [0, 0, 0]; mg.badT = [0, 0, 0]; mg.lastLit = -1;
    const r = 36 * D, gap = 20 * D;
    mg.btn = [0, 1, 2].map(k => ({ x: mg.cx + (k - 1) * (r * 2 + gap), y: mg.ph * 0.55, r }));
    mg.nums = first ? mg.btn.map(() => { const t = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: Math.round(FS.l) + 'px', fontStyle: '700', color: '#ffffff', stroke: '#0b0f1c', strokeThickness: 4 * D }).setOrigin(0.5).setVisible(false); mg.panel.add(t); return t; }) : null;
    mg.hint = this.add.text(mg.cx, mg.ph - 18 * D, 'Yanan sırayla bas', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', color: C.dim }).setOrigin(0.5);
    mg.panel.add(mg.hint);
  }
  mgStep_fuse(mg, dt) {
    mg.sc += dt;
    const showing = mg.sc < mg.show;
    if (showing) mg.t = 0;   // süre çubuğu gösterme bittikten sonra başlar
    const lit = showing ? mg.seq[Math.floor(mg.sc / mg.step)] : -1;
    if (lit !== mg.lastLit) { mg.lastLit = lit; if (lit >= 0) beep(BTN[lit].f, 0.12, 'triangle', 0.18); }
    const g = mg.gfx; g.clear();
    mg.btn.forEach((b, k) => {
      mg.pressT[k] = Math.max(0, mg.pressT[k] - dt); mg.badT[k] = Math.max(0, mg.badT[k] - dt);
      const on = lit === k, sc = on ? 1.15 : mg.pressT[k] > 0 ? 0.9 : 1, r = b.r * sc;
      const col = mg.badT[k] > 0 ? 0xe0564a : BTN[k].col;
      g.fillStyle(0x000000, 0.35).fillCircle(b.x, b.y + 5 * D, r);
      g.fillStyle(Phaser.Display.Color.IntegerToColor(col).darken(on ? 0 : 35).color, 1).fillCircle(b.x, b.y, r);
      if (on) g.fillStyle(0xffffff, 0.35).fillCircle(b.x, b.y, r * 0.8);
      g.lineStyle(3 * D, 0x0b0f1c, 1).strokeCircle(b.x, b.y, r);
      const s = r * 0.45; g.fillStyle(0x0b0f1c, 0.85);
      if (BTN[k].sh === 'tri') g.fillTriangle(b.x - s, b.y + s * 0.8, b.x + s, b.y + s * 0.8, b.x, b.y - s);
      else if (BTN[k].sh === 'cir') g.fillCircle(b.x, b.y, s * 0.9);
      else g.fillRect(b.x - s * 0.8, b.y - s * 0.8, s * 1.6, s * 1.6);
      if (mg.nums) { const ord = mg.seq.indexOf(k); mg.nums[k].setPosition(b.x, b.y - r - 14 * D).setText(String(ord + 1)).setVisible(ord >= 0 && showing && Math.floor(mg.sc / mg.step) >= ord); }
    });
  }
  mgDown_fuse(mg, p) {
    if (mg.sc < mg.show || mg.done) return;
    const q = mg.local(p), k = mg.btn.findIndex(b => Phaser.Math.Distance.Between(q.x, q.y, b.x, b.y) < b.r * 1.15);
    if (k < 0) return;
    if (k === mg.seq[mg.idx]) { mg.idx++; mg.pressT[k] = 0.08; beep(BTN[k].f, 0.1, 'triangle', 0.18); buzz(8); }
    else { mg.err++; mg.badT[k] = 0.12; beep(160, 0.1, 'sawtooth', 0.1); buzz([10, 20, 10]); }
    if (mg.err >= 2) { this.time.delayedCall(120, () => { if (this.mg === mg) this.closeMinigame('bad'); }); return; }
    if (mg.idx >= mg.seq.length) this.time.delayedCall(120, () => { if (this.mg === mg) this.closeMinigame(mg.err ? 'good' : 'perfect'); });
  }
  // L21 tanıtımı: el Sigorta'yı tepsiden ızgaraya sürükletir, Nuri tek satır söyler
  fuseGuide() {
    if (state.round !== FUSE_LV || state.phase !== 'build' || !(state.kit.fuse > 0) || this.drag) return null;
    const sl = this.slots.find(x => x.type === 'fuse'); if (!sl) return null;
    let j = -1; for (let i = 0; i < 36; i++) if (this.free(i)) { j = i; break; }
    if (j < 0) return null;
    const c = this.cellCenter(j);
    return { key: 'fuse' + j, drag: [{ x: sl.x, y: sl.y }, c], cells: [j], ring: 'fuse', bubble: 'Sigorta kazanı bir kez kurtarır.', tap: c, by: this.gy - 10 * D };
  }
}
