import { WALL_LV } from '../data/levels';
import { DIRS, PROD } from '../data/rules';
import { META, saveMeta, state } from '../state';
import { COLS, D } from '../theme';
import { icon as uiIcon } from '../ui';
import { yazi } from '../dil';

const COLD = 0xdcecf2, INK = 0x1c1440;

// Build sahnesinin bir parçası: 🧱 Yalıtım Bölmesi (tasarim/mekanik/yalitim-ve-vardiya.md). Kuralı sim/core.ts walled():
// bölmeye değen makine komşularından ısı almaz. Hepsi sabit çizim, düzen değişince yenilenir.
export class WallPart {
  [key: string]: any;

  // karenin çevresine kesikli krem çerçeve: "sarılmış" makine
  dashCell(g, i, alpha = 0.9, inset = 0) {
    const s = this.cell, c = this.cellCenter(i), m = Math.max(2, s * 0.04) + inset, r = s * 0.14, h = s / 2 - m, on = 8 * D, step = 13 * D;
    // açık temada krem çizgi krem zeminde kaybolmasın: altına 1,5D koyu kontur
    const pass = state.theme === 'light' ? [[5 * D, INK], [2 * D, COLD]] : [[2 * D, COLD]];
    pass.forEach(([lw, col]) => {
      g.lineStyle(lw, col, alpha);
      for (let a = -h + r; a < h - r; a += step) {
        const b = Math.min(h - r, a + on);
        g.lineBetween(c.x + a, c.y - h, c.x + b, c.y - h).lineBetween(c.x + a, c.y + h, c.x + b, c.y + h);
        g.lineBetween(c.x - h, c.y + a, c.x - h, c.y + b).lineBetween(c.x + h, c.y + a, c.x + h, c.y + b);
      }
      [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sy, q]) => g.beginPath().arc(c.x + sx * (h - r), c.y + sy * (h - r), r, q * Math.PI / 2, (q + 1) * Math.PI / 2).strokePath());
    });
  }
  // contalar, yalıtılan makinelerin çerçevesi ve bölmeye bakan Krank okunda dur işareti
  drawWalls() {
    if (!this.wallG || !this.wallG.scene) { this.wallG = this.add.graphics().setDepth(27.5); this.wallKey = ''; }
    const show = state.phase === 'build' || state.phase === 'run';
    const key = show && state.grid.includes('wall') ? state.grid.map((t, i) => (t ? t + (t === 'crank' ? this.rotOf(i) : '') : '')).join() : '';
    if (key === this.wallKey) return;
    this.wallKey = key;
    const g = this.wallG, s = this.cell; g.clear();
    if (!key) return;
    state.grid.forEach((t, i) => {
      if (t && t !== 'wall' && this.walled(i)) this.dashCell(g, i, 0.9, PROD[t].cost && !this.suppliers(i).length ? 4 * D : 0);   // enerjisiz makinenin kırmızı çerçevesiyle karışmasın
      const c = this.cellCenter(i);
      if (t === 'wall') for (let d = 0; d < 4; d++) {
        const j = this.nb(i, d); if (j < 0 || !state.grid[j] || state.grid[j] === 'wall') continue;
        const [dx, dy] = DIRS[d], x = c.x + dx * s * 0.46, y = c.y + dy * s * 0.46, w = dx ? 4 * D : s * 0.6, h = dx ? s * 0.6 : 4 * D, o = 1.5 * D;
        g.fillStyle(INK, 1).fillRoundedRect(x - w / 2 - o, y - h / 2 - o, w + o * 2, h + o * 2, 3 * D).fillStyle(COLD, 1).fillRoundedRect(x - w / 2, y - h / 2, w, h, 2 * D);
      }
      if (t === 'crank') this.crankPorts(i).forEach(d => {
        const j = this.nb(i, d); if (j < 0 || state.grid[j] !== 'wall') return;
        const x = c.x + DIRS[d][0] * s * 0.42, y = c.y + DIRS[d][1] * s * 0.42, k = 2.6 * D;
        g.fillStyle(INK, 1).fillCircle(x, y, 7.5 * D).fillStyle(0x6a7080, 1).fillCircle(x, y, 6 * D);
        g.lineStyle(2 * D, 0xffffff, 1).lineBetween(x - k, y - k, x + k, y + k).lineBetween(x - k, y + k, x + k, y - k);
      });
    });
  }
  // üstü çizili alev: bu makine sıklık ısısı almayacak
  noHeatBadge(k, i) {
    const s = this.cell, c = this.cellCenter(i), x = c.x + s * 0.26, y = c.y + s * 0.28, r = 14 * D;
    const g = this.add.graphics().fillStyle(0x0b0f1c, 0.4).fillCircle(x, y + 2 * D, r).fillStyle(0xfff3d6, 1).fillCircle(x, y, r);
    const l = this.add.graphics(), a = 8 * D;
    l.lineStyle(5 * D, 0xfff3d6, 1).lineBetween(x - a, y + a, x + a, y - a).lineStyle(3 * D, INK, 1).lineBetween(x - a, y + a, x + a, y - a);
    k.add([g, uiIcon(this, 'flame', 16 * D).setPosition(x, y), l]);
  }
  // sürüklerken: bölmenin dört komşusu ya da bölmenin yanına gelen makine
  wallHover(i) {
    const type = this.drag && this.drag.type, key = i >= 0 && type && this.free(i) ? type + i : '';
    if (key === this.wallHovKey) return;
    this.wallHovKey = key;
    if (this.wallHov) { this.wallHov.destroy(); this.wallHov = null; }
    if (!key || (type !== 'wall' && (type === 'auto' || !this.walled(i)))) return;
    const k = this.wallHov = this.add.container(0, 0).setDepth(33), g = this.add.graphics(); k.add(g);
    if (type !== 'wall') { this.dashCell(g, i); if (this.sameNb(i, type)) this.noHeatBadge(k, i); return; }
    for (let d = 0; d < 4; d++) {
      const j = this.nb(i, d); if (j < 0) continue;
      const t = state.grid[j], m = t && t !== 'wall' && t !== 'auto';
      this.dashCell(g, j, m ? 0.9 : 0.5);
      if (m) this.noHeatBadge(k, j);
    }
  }
  // tanıtım leveli: yardım düzeninin bölmeye komşu bloğu hazır gelir, el bölmeyi bloğun yanına sürükletir
  wallSetup() {
    if (state.round !== WALL_LV || META.wallTaught || state.phase !== 'build' || state.grid.some(Boolean)) return;
    const lay = this.helpBase(), w = lay.find(x => x[1] === 'wall'); if (!w) return;
    const near = lay.filter(([i, t]) => t !== 'wall' && Math.abs(i % COLS - w[0] % COLS) + Math.abs(Math.floor(i / COLS) - Math.floor(w[0] / COLS)) === 1);
    const feed = lay.filter(([i, t]) => t === 'crank' && !near.some(x => x[0] === i) && near.some(x => Math.abs(i % COLS - x[0] % COLS) + Math.abs(Math.floor(i / COLS) - Math.floor(x[0] / COLS)) === 1));
    [...near, ...feed].forEach(([i, t, r]) => { if (!this.free(i) || !(state.kit[t] > 0)) return; state.grid[i] = t; state.rot[i] = r; state.kit[t]--; this.spawnCell(i, t, true); });
    this.refreshPhase();
  }
  wallGuide() {
    if (state.round !== WALL_LV || META.wallTaught || state.phase !== 'build' || this.drag) return null;
    if (state.grid.some((t, i) => t && t !== 'wall' && this.walled(i))) { META.wallTaught = true; saveMeta(); return null; }
    const sl = this.slots.find(x => x.type === 'wall'), w = this.helpBase().find(x => x[1] === 'wall');
    if (!sl || !w || !(state.kit.wall > 0)) return null;
    let j = w[0]; if (!this.free(j)) j = state.grid.findIndex((t, i) => this.free(i) && [0, 1, 2, 3].some(d => { const q = this.nb(i, d); return q >= 0 && state.grid[q]; }));
    if (j < 0) return null;
    const c = this.cellCenter(j);
    return { key: 'wall' + j, drag: [{ x: sl.x, y: sl.y }, c], cells: [j], ring: 'wall', bubble: yazi('makine.bolme.tanitim'), tap: c, by: this.gy - 10 * D };
  }
}
