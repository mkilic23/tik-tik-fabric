import { RULES } from '../data/rules';
import { state } from '../state';
import { D } from '../theme';

// Build sahnesinin bir parçası: 🔧 Otomaton. Mini oyunu yok; ok yönündeki komşusu tamir isteyince
// (ısı ≥ needAt) kolunu uzatır, RULES.autoTime saniyede "İyi" tamir kadar soğutur.
export class AutoPart {
  [key: string]: any;
  // hedef: ok yönündeki komşu makine (Otomaton değil)
  autoTarget(i) { const j = this.nb(i, this.rotOf(i)); return j >= 0 && state.grid[j] && state.grid[j] !== 'auto' ? j : -1; }
  tickAuto(dt) {
    state.autoP = state.autoP || {};
    this.cells.forEach((v, i) => {
      if (!v || v.type !== 'auto') return;
      const j = this.autoTarget(i);
      const busy = j >= 0 && (state.heat[j] || 0) >= RULES.needAt && !(this.mg && this.mg.i === j);
      if (!busy) { if (state.autoP[i] != null) { delete state.autoP[i]; this.autoReach(v, i, false); } return; }
      if (state.autoP[i] == null) { state.autoP[i] = 0; this.autoReach(v, i, true); }
      state.autoP[i] += dt / RULES.autoTime;
      if (state.autoP[i] >= 1) {
        state.heat[j] = Math.min(state.heat[j] || 0, RULES.afterGrade.good);
        const n = this.cells[j]; if (n) { n.svc = 'ok'; this.setAlert(n, null); }
        const c = this.cellCenter(j); this.sparks.explode(5, c.x, c.y);
        delete state.autoP[i]; this.autoReach(v, i, false);
      }
    });
  }
  // kol 150 ms'de uzanır / geri çekilir (tek seferlik)
  autoReach(v, i, on) {
    if (!v.setArm) return;
    const o = { f: v.armF };
    this.tweens.add({ targets: o, f: on ? 1.08 : 1, duration: 150, onUpdate: () => v.setArm(this.rotOf(i), o.f) });
  }
  // tamir sürerken: komşuya ince yeşil ışın + üstünde ilerleme halkası (her kare çizilir, tween yok)
  drawAuto() {
    if (!this.autoG) this.autoG = this.add.graphics().setDepth(28);
    const g = this.autoG; g.clear();
    this.cells.forEach((v, i) => { if (v && v.type === 'auto' && v.setArm && v.armDir !== this.rotOf(i)) v.setArm(this.rotOf(i)); });
    if (state.phase !== 'run' || !state.autoP) return;
    Object.keys(state.autoP).forEach(k => {
      const i = +k, j = this.autoTarget(i); if (j < 0) return;
      const a = this.cellCenter(i), b = this.cellCenter(j), s = this.cell;
      g.lineStyle(3 * D, 0x5fd38a, 0.9).lineBetween(a.x, a.y - s * 0.05, b.x, b.y);
      const r = s * 0.2, cx = b.x, cy = b.y - s * 0.05, p = Math.min(1, state.autoP[i]);
      g.lineStyle(5 * D, 0x0b0f1c, 0.7).strokeCircle(cx, cy, r);
      g.lineStyle(4 * D, 0x5fd38a, 1).beginPath().arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2).strokePath();
    });
  }
}
