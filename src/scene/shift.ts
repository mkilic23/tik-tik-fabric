import { hasAsset } from '../assets';
import { SET, sfx } from '../audio';
import { TILES } from '../data/machines';
import { SHIFT_LV } from '../data/levels';
import { SHIFT } from '../sim/core';
import { state } from '../state';
import { COLS, D, FS } from '../theme';
import { icon as uiIcon } from '../ui';
import { yazi } from '../dil';

const FILL = { hot: 'rgba(138,42,34,0.8)', cool: 'rgba(159,216,255,0.5)' }, ICON = { hot: 'flame', cool: 'snow' };

// Build sahnesinin bir parçası: ⏱ Vardiya Karosu (tasarim/mekanik/yalitim-ve-vardiya.md §2). Koşunun yarısında bir halden ötekine geçer;
// kuralı sim/core.ts tileNow(). Döngü yok: kurulum, ilk yarı ve ikinci yarı için birer kez çizilir, geçişte 300 ms çapraz geçiş.
export class ShiftPart {
  [key: string]: any;

  shiftStage() { return state.phase === 'build' || state.halfT == null ? 'plan' : state.time > state.halfT ? 'ilk' : 'son'; }
  drawShift(force = false) {
    const cells = state.grid.map((_, i) => i).filter(i => SHIFT[this.tileAt(i)]), key = cells.length ? this.shiftStage() + state.round + '|' + cells.filter(i => state.grid[i]) : '';
    if (!force && key === this.shiftKey) return;
    const was = this.shiftKey, old = this.shiftV; this.shiftKey = key; this.shiftV = null;
    const flip = !force && key.startsWith('son') && (was || '').startsWith('ilk');
    if (cells.length) {
      const bg = this.add.container(0, 0).setDepth(this.gridG.depth + 0.1), top = this.add.container(0, 0).setDepth(28.5); this.shiftV = [bg, top];
      cells.forEach(i => this.shiftTile(bg, top, i, this.shiftStage()));
      if (flip) {
        sfx.shift();
        this.shiftV.forEach(k => this.tweens.add({ targets: k.setAlpha(0), alpha: 1, duration: 300 }));
        cells.forEach(i => { const t = TILES[SHIFT[this.tileAt(i)][1]]; this.shiftFlash(i); this.popW = null; this.popWord(`${t.icon} ${t.name}`, '#ffffff', '#1f3b6e', 800, i); });   // her karonun kendi yazısı, biri ötekini silmesin
      }
    }
    if (old) { if (flip) this.tweens.add({ targets: old, alpha: 0, duration: 300, onComplete: () => old.forEach(k => k.destroy()) }); else old.forEach(k => k.destroy()); }
  }
  // köşe parantezleri: sol ikisi a, sağ ikisi b renginde
  shiftCorners(x, y, w, a, b, lamp = false) {
    const g = this.add.graphics(), L = this.cell * 0.22, th = 3 * D;
    [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + w, 1, -1], [x + w, y + w, -1, -1]].filter(([, , sx, sy]) => !(lamp && sx > 0 && sy < 0)).forEach(([cx, cy, sx, sy]) => g.fillStyle(sx > 0 ? a : b, 1).fillRect(sx > 0 ? cx : cx - L, sy > 0 ? cy : cy - th, L, th).fillRect(sx > 0 ? cx : cx - th, sy > 0 ? cy : cy - L, th, L));
    return g;
  }
  shiftBox(i) { const s = this.cell, gap = Math.max(2, s * 0.04); return { x: this.gx + (i % COLS) * s + gap, y: this.gy + Math.floor(i / COLS) * s + gap, w: s - gap * 2 }; }
  shiftFlash(i) { const { x, y, w } = this.shiftBox(i), g = this.shiftCorners(x, y, w, 0xffffff, 0xffffff).setDepth(28.6); this.tweens.add({ targets: g, alpha: 0, duration: 300, onComplete: () => g.destroy() }); }
  shiftTile(bg, top, i, stage) {
    const { x, y, w } = this.shiftBox(i), [a, b] = SHIFT[this.tileAt(i)], now = stage === 'son' ? b : a, plan = stage === 'plan';
    bg.add(this.add.image(x + w / 2, y + w / 2, this.shiftTexture(plan ? [a, b] : [now, now], Math.round(w))).setDisplaySize(w, w));
    top.add(this.shiftCorners(x, y, w, TILES[now].color, TILES[plan ? b : now].color, !!state.grid[i]));   // makine varken sol alt köşe durum lambasının
    const ix = x + 12 * D, iy = y + w - 12 * D;
    if (!state.grid[i]) top.add([   // makine varken orada durum lambası var; üst hap zaten aynı ikonu gösterir
      this.add.graphics().fillStyle(0x0b0f1c, 0.9).fillCircle(ix, iy, 10 * D), uiIcon(this, plan ? 'clock' : ICON[now], FS.s).setPosition(ix, iy)]);
    // üst hap: [ilk › sonraki]; ikinci yarıda tek ikon
    const one = stage === 'son', pw = (one ? 22 : 46) * D, ph = 18 * D, cx = x + w / 2, cy = y + ph * 0.35;
    top.add(this.add.graphics().fillStyle(0x0b0f1c, 0.85).fillRoundedRect(cx - pw / 2, cy - ph / 2, pw, ph, ph / 2));
    top.add(uiIcon(this, ICON[now], 14 * D).setPosition(one ? cx : cx - 13 * D, cy));
    if (one) return;
    const ar = this.add.graphics().lineStyle(2 * D, 0xffffff, 0.9).beginPath().moveTo(cx - 2 * D, cy - 3.5 * D).lineTo(cx + 2 * D, cy).lineTo(cx - 2 * D, cy + 3.5 * D).strokePath();
    top.add([ar, uiIcon(this, ICON[b], 14 * D).setPosition(cx + 13 * D, cy).setAlpha(plan ? 1 : 0.45)]);
  }
  // zemin plakası: sol üst yarı ilk hal, sağ alt yarı ikinci hal (tek hal ise düz). Bir kez pişirilir
  shiftTexture([a, b], w) {
    const key = `shift_${a}_${b}_${w}`; if (this.textures.exists(key)) return key;
    const tx = this.textures.createCanvas(key, w, w), c = tx.getContext();
    const part = (t, pts) => {
      c.save(); c.beginPath(); pts.forEach(([px, py], n) => (n ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath(); c.clip();
      if (hasAsset(this, 'tile_' + t)) c.drawImage(this.textures.get('asset_tile_' + t).getSourceImage(), 0, 0, w, w); else { c.fillStyle = FILL[t]; c.fillRect(0, 0, w, w); }
      c.restore();
    };
    part(a, [[0, 0], [w, 0], [0, w]]); part(b, [[w, 0], [w, w], [0, w]]);
    if (a !== b) { c.strokeStyle = 'rgba(11,15,28,0.6)'; c.lineWidth = 2 * D; c.beginPath(); c.moveTo(w, 0); c.lineTo(0, w); c.stroke(); } else { part(a, [[0, 0], [w, 0], [w, w], [0, w]]); }
    tx.refresh(); return key;
  }
  // L81 tanıtımı: el sağ alttan üst hapın alt kenarını gösterir, hapı örtmez
  shiftGuide(i) {
    const { x, y, w } = this.shiftBox(i);
    return { key: 'shift' + i, tap: { x: x + w / 2 + (SET.left ? -1 : 1) * 14 * D, y: y + 18 * D }, angle: -35, say: state.round === SHIFT_LV ? yazi('karo.vardiya.tanitim') : null };
  }
}
