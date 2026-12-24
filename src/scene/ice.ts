import { assetImage, hasAsset } from '../assets';
import { SET, buzz, sfx } from '../audio';
import { TILES } from '../data/machines';
import { FIXED_LV, ICE_LV, LEVELS } from '../data/levels';
import { META, saveMeta, state } from '../state';
import { COLS, D, FS } from '../theme';
import { icon as uiIcon, iconText } from '../ui';
import { yazi } from '../dil';

const INK = 0x1c1440, CRACKS = [[[0.3, 0], [0.42, 0.24], [0.34, 0.46], [0.5, 0.7], [0.44, 1]], [[1, 0.2], [0.74, 0.34], [0.8, 0.58], [0.58, 0.72], [0.62, 1]]];

// Build sahnesinin bir parçası: 🧊 Buz Karosu ve 🔩 Çakılı Makine (tasarim/mekanik/buz-ve-cakili.md). Kuralı sim/core.ts tickIce.
// Döngü ve tween yok: karo sadece hali değişince (boş, donmuş, erimiş) ya da buz alçaldıkça (0,25 sn'de bir) yeniden çizilir.
export class IcePart {
  [key: string]: any;

  // makine şu an buzun içinde mi (kurulumda buz karosuna konan makine de donmuş görünür)
  iced(i) { return !!state.grid[i] && this.tileAt(i) === 'ice' && (state.phase === 'build' || this.frozen(i)); }
  melted(i) { return state.phase !== 'build' && !!state.grid[i] && !this.frozen(i); }
  // buz hızı üretime ve Sigorta'ya işler; Fan ve Otomaton sadece donar
  speeds(t) { return t !== 'fan' && t !== 'auto' && t !== 'wall'; }
  iceLeft(i) { return state.phase === 'build' ? 1 : Math.ceil((state.ice?.[i] || 0) / this.iceUnits() * 40) / 40; }
  // buzu eriten çalışan komşuların yönleri (koşuda)
  warmSides(i) { return state.phase === 'run' ? [0, 1, 2, 3].filter(d => this.warms(i, d)) : []; }

  drawIce(force = false) {
    if (force) { (this.iceV || []).forEach(o => o && o.k.forEach(x => x.destroy())); this.iceV = []; this.iceAt = 0; }
    if (!force && this.time.now < this.iceAt && this.icePh === state.phase) return;
    this.iceAt = this.time.now + (state.phase === 'run' ? 250 : 60); this.icePh = state.phase;
    const tiles = LEVELS[state.round].tiles || {};
    Object.keys(tiles).forEach(k => { if (tiles[k] === 'ice') this.iceTile(+k); });
  }
  iceTile(i) {
    const wet = this.melted(i), on = this.iced(i), left = on ? this.iceLeft(i) : 1, warm = on ? this.warmSides(i) : [];
    const key = wet ? 'wet' : on ? `on${left}|${warm}` : 'bos', old = this.iceV[i];
    if (old && old.key === key) return;
    if (old) old.k.forEach(x => x.destroy());
    const { x, y, w } = this.shiftBox(i), rr = w * 0.14, g = this.add.graphics().setDepth(this.gridG.depth + 0.1), t = this.add.container(0, 0).setDepth(27), b = this.add.graphics(), low = this.add.container(0, 0).setDepth(g.depth);
    t.add(b);
    if (wet) {   // ıslak zemin ve su birikintisi
      g.fillStyle(0x6fb4dc, 0.35).fillRoundedRect(x, y, w, w, rr).fillStyle(0xbfe8ff, 0.5).fillEllipse(x + w * 0.76, y + w * 0.86, w * 0.36, w * 0.16);
      g.fillStyle(0xffffff, 0.6).fillEllipse(x + w * 0.7, y + w * 0.84, w * 0.1, w * 0.03);
    } else {
      g.fillStyle(0xbfe8ff, 0.5).fillRoundedRect(x, y, w, w, rr);
      this.iceBlock(on ? b : g, x, y, w, on ? 0.92 : 0.78, left, on ? 0.5 : hasAsset(this, 'tile_ice') ? 0.9 : 0.55, on ? t : low);
      if (on) this.iceWarm(b, x, y, w, warm);
    }
    // köşe parantezleri: beyaz, lacivert konturlu (Serin karodan ayrılsın)
    const L = this.cell * 0.22, th = 3 * D, o = 1.5 * D;
    [[0x2a5a8a, o], [0xffffff, 0]].forEach(([c, e]) => {
      b.fillStyle(c, 1);
      [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + w, 1, -1], [x + w, y + w, -1, -1]].forEach(([cx, cy, sx, sy]) => {
        if (state.grid[i] && sx > 0 && sy < 0) return;   // durum lambasının yeri
        b.fillRect((sx > 0 ? cx : cx - L) - e, (sy > 0 ? cy : cy - th) - e, L + e * 2, th + e * 2).fillRect((sx > 0 ? cx : cx - th) - e, (sy > 0 ? cy : cy - L) - e, th + e * 2, L + e * 2);
      });
    });
    const ix = x + 12 * D, iy = state.grid[i] ? y + 12 * D : y + w - 12 * D;   // makine varken üstte: altta durum lambası var
    if (!state.grid[i] || (wet && this.speeds(state.grid[i]))) { b.fillStyle(0x0b0f1c, 0.9).fillCircle(ix, iy, 10 * D); t.add(uiIcon(this, wet ? 'fast' : 'ice', FS.s).setPosition(ix, iy)); }
    if (on) t.bringToTop(b);   // çatlak, ılık kenar ve köşeler buzun üstünde
    this.iceV[i] = { key, k: [g, low, t] };
  }
  // buz bloğu: k = karenin oranı, left = kalan boy (üstten aşağı alçalır)
  iceBlock(g, x, y, w, k, left, a, box = null) {
    const s = w * k, bx = x + (w - s) / 2, bot = y + (w + s) / 2, h = Math.max(8 * D, s * left), top = bot - h, r = Math.min(s * 0.12, h / 2);
    const im = box && assetImage(this, 'tile_ice', s);
    if (im) {   // görsel: eridikçe üstten kırpılır, üst kenara parlak çizgi
      const cut = im.height * (1 - h / s); im.setDisplaySize(s, s).setPosition(bx + s / 2, bot - s / 2).setAlpha(a).setCrop(0, cut, im.width, im.height - cut); box.add(im);
      if (left < 1) g.fillStyle(0xffffff, 0.95).fillRect(bx + r, top, s - r * 2, 3 * D);
    } else {
      g.fillStyle(0xdff4ff, a).fillRoundedRect(bx, top, s, h, r).lineStyle(1.5 * D, 0x2a5a8a, 0.7).strokeRoundedRect(bx, top, s, h, r);
      g.fillStyle(0x6fb4dc, 0.9).fillRect(bx + r, bot - 3 * D, s - r * 2, 3 * D).fillStyle(0xffffff, 0.95).fillRect(bx + r, top, s - r * 2, 3 * D);
      const d = Math.min(s * 0.28, h * 0.5);
      g.lineStyle(2 * D, 0xffffff, 0.7).lineBetween(bx + s * 0.12, top + 6 * D, bx + s * 0.12 + d, top + 6 * D + d).lineBetween(bx + s * 0.26, top + 6 * D, bx + s * 0.26 + d * 0.6, top + 6 * D + d * 0.6);
    }
    CRACKS.slice(0, left <= 0.2 ? 2 : left <= 0.5 ? 1 : 0).forEach(P => { g.lineStyle(2 * D, 0xffffff, 1).beginPath(); P.forEach(([px, py], n) => (n ? g.lineTo(bx + px * s, top + py * h) : g.moveTo(bx + px * s, top + py * h))); g.strokePath(); });
  }
  // çalışan komşuya bakan kenarda ılık şerit
  iceWarm(g, x, y, w, sides) {
    const t = 3 * D, m = w * 0.24;
    g.fillStyle(0xff8a3c, 0.6);
    sides.forEach(d => (d % 2 ? g.fillRect(x + m, d === 1 ? y + w - t * 2 : y + t, w - m * 2, t) : g.fillRect(d === 0 ? x + w - t * 2 : x + t, y + m, t, w - m * 2)));
  }
  // buz bitti: 6 kırık, tek halka, nabız ve "×1,5"
  fxMelt(i) {
    this.iceAt = 0; const v = this.cells[i]; if (!v) return;   // boş karoda kırılacak bir şey yok
    const c = this.cellCenter(i), s = this.cell;
    sfx.melt(); buzz(15);
    if (SET.motion !== false) for (let n = 0; n < 6; n++) {
      const a = n * Math.PI / 3 + 0.3, r = s * 0.13, q = this.add.graphics().setPosition(c.x + Math.cos(a) * s * 0.28, c.y + Math.sin(a) * s * 0.28).setDepth(61);
      q.fillStyle(0xdff4ff, 0.95).fillTriangle(-r, r * 0.7, r, r * 0.4, r * 0.1, -r).lineStyle(1.5 * D, 0x2a5a8a, 1).strokeTriangle(-r, r * 0.7, r, r * 0.4, r * 0.1, -r);
      this.tweens.add({ targets: q, x: q.x + Math.cos(a) * 26 * D, y: q.y + Math.sin(a) * 26 * D, angle: 50, alpha: 0, duration: 300, onComplete: () => q.destroy() });
    }
    const ring = this.add.graphics().setPosition(c.x, c.y).setDepth(60).setScale(0.05).lineStyle(4 * D, 0xffffff, 1).strokeCircle(0, 0, s * 0.65);
    this.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 250, onComplete: () => ring.destroy() });
    this.pulse(v, 1.14, 60);
    if (!this.speeds(v.type)) return;
    this.popW = null; this.popWord('⏩ ×1,5', '#ffffff', '#1f3b6e', 800, i);   // aynı anda eriyen iki buzun yazısı birbirini silmesin
  }
  // sürüklerken buz karosunun üstünde krem hap: 🧊 → ×1,5
  iceHover(i) {
    const on = i >= 0 && this.drag && this.speeds(this.drag.type) && this.free(i) && this.tileAt(i) === 'ice' ? i : -1;
    if (on === this.iceHovI) return;
    this.iceHovI = on; if (this.iceHov) { this.iceHov.destroy(); this.iceHov = null; }
    if (on < 0) return;
    const { x, y, w } = this.shiftBox(i), t = iconText(this, 0, 0, '🧊 → ×1,5', FS.s, '#2a1a05'), pw = ((t as any).tw || 60 * D) + 20 * D, h = 28 * D, g = this.add.graphics();
    g.fillStyle(0x0b0f1c, 0.4).fillRoundedRect(-pw / 2, -h / 2 + 2 * D, pw, h, h / 2).fillStyle(0xfff3d6, 1).fillRoundedRect(-pw / 2, -h / 2, pw, h, h / 2);
    this.iceHov = this.add.container(x + w / 2, y + w + h * 0.6, [g, t]).setDepth(33);
  }

  // ---------- 🔩 çakılı makine ----------
  isFixed(i) { return LEVELS[state.round].fixed.some(f => f[0] === i); }
  drawFixed() {
    (this.fixV || []).forEach(o => o && [o.bg, o.top].forEach(x => x.destroy())); this.fixV = [];
    LEVELS[state.round].fixed.forEach(([i]) => {
      const { x, y, w } = this.shiftBox(i), h = w / 2, rr = w * 0.14, tile = this.tileAt(i);
      const bg = this.add.graphics().setPosition(x + h, y + h).setDepth(this.gridG.depth + 0.2), top = this.add.graphics().setPosition(x + h, y + h).setDepth(26.5);
      if (!tile) bg.fillStyle(0x5a6070, 1).fillRoundedRect(-h, -h, w, w, rr);   // sabit karenin deseni görünür kalsın: orada yalnız çerçeve
      bg.lineStyle(3 * D, 0x8a94a6, 1).strokeRoundedRect(-h + 2.5 * D, -h + 2.5 * D, w - 5 * D, w - 5 * D, rr).lineStyle(2 * D, INK, 1).strokeRoundedRect(-h, -h, w, w, rr);
      this.bolts(top, h, 0xc8d0dc);
      this.fixV[i] = { bg, top, h };
    });
  }
  // sol alt köşe lambanın yeri: cıvata üç köşede
  bolts(g, h, col) {
    const o = h - 9 * D, r = 5.5 * D;
    [[-o, -o], [o, -o], [o, o]].forEach(([cx, cy]) => {
      const P = Array.from({ length: 6 }, (_, n) => ({ x: cx + Math.cos(n * Math.PI / 3) * r, y: cy + Math.sin(n * Math.PI / 3) * r }));
      g.fillStyle(col, 1).fillPoints(P as any, true).lineStyle(1.5 * D, INK, 1).strokePoints(P as any, true, true);
      g.fillStyle(0xffffff, 0.8).fillEllipse(cx - r * 0.2, cy - r * 0.55, r * 0.9, r * 0.3).lineStyle(1.5 * D, INK, 1).lineBetween(cx - r * 0.45, cy, cx + r * 0.45, cy).lineBetween(cx, cy - r * 0.45, cx, cy + r * 0.45);
    });
  }
  // yerinden oynatılmak istendi: ±4D üç gidiş geliş, cıvatalar bir kez parlar; yazı yok
  fixedShake(i) {
    const o = this.fixV && this.fixV[i], v = this.cells[i]; if (!o || !v || o.tw) return;
    sfx.tunk(); buzz(30);
    const c = this.cellCenter(i), { x } = this.shiftBox(i), glow = this.add.graphics().setPosition(o.top.x, o.top.y).setDepth(26.6), p = { k: 0 };
    this.bolts(glow, o.h, 0xffffff); this.time.delayedCall(120, () => glow.destroy());
    const put = (d) => { if (v.scene) v.x = c.x + d; o.bg.x = o.top.x = x + o.h + d; };
    o.tw = this.tweens.add({ targets: p, k: 1, duration: 240, onUpdate: () => put(Math.sin(p.k * Math.PI * 6) * 4 * D), onComplete: () => { put(0); o.tw = null; } });
  }

  // ---------- tanıtımlar: L101 buz karosu, L121 çakılı makine ----------
  iceGuide() {
    if (state.phase !== 'build' || this.drag || this.dialog) return null;
    if (state.round === ICE_LV && !META.iceTaught) {
      const tiles = LEVELS[ICE_LV].tiles || {}, ice = Object.keys(tiles).map(Number).filter(i => tiles[i] === 'ice');
      if (ice.some(i => state.grid[i])) { META.iceTaught = true; saveMeta(); return null; }
      const h = this.helpBase().find(x => ice.includes(x[0]) && state.kit[x[1]] > 0), i = h ? h[0] : ice[0], sl = this.slots.find(x => (h ? x.type === h[1] : state.kit[x.type] > 0));
      if (i == null || !sl) return null;
      const c = this.cellCenter(i);
      return { key: 'ice' + i, drag: [{ x: sl.x, y: sl.y }, c], cells: [i], ring: sl.type, say: yazi('karo.buz.tanitim') };
    }
    if (state.round === FIXED_LV && !META.fixedTaught) {
      const i = LEVELS[FIXED_LV].fixed[0][0], c = this.cellCenter(i);
      const was = this.fixT; this.fixT += 250;   // tutorial() 0,25 sn'de bir sorar; sahne açılırken saat sıçradığı için saate bakılmaz
      if (was < 1000 && this.fixT >= 1000) this.fixedShake(i);
      if (this.fixT > 4500) { META.fixedTaught = true; saveMeta(); return null; }
      return { key: 'fix' + i, tap: { x: c.x + (SET.left ? -1 : 1) * this.cell * 0.15, y: c.y + this.cell * 0.25 }, angle: -20, say: yazi('makine.cakili.tanitim') };
    }
    return null;
  }
}
