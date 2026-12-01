import { DEFAULT_ROT, DIRS, PROD, RULES } from '../data/rules';
import { state } from '../state';
import { LEVELS } from '../data/levels';
import { COLS, D, PAL, ROWS } from '../theme';

// Build sahnesinin bir parçası: yöntemler sahneye eklenir (bkz. scene/Build.ts)
export class PlacementPart {
  [key: string]: any;

  // =====================================================================
  // YERLEŞİM: yönler, bağlantılar, Fan alanı
  // =====================================================================
  nb(i, d) {
    const c = i % COLS + DIRS[d][0], r = Math.floor(i / COLS) + DIRS[d][1];
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return -1;
    const j = r * COLS + c;
    return this.active(j) ? j : -1;
  }
  // aynı türden yan komşu sayısı (en fazla RULES.nbMax); Fan sayılmaz
  sameNb(i, type = state.grid[i]) {
    if (!type || type === 'fan' || type === 'auto') return 0;
    let n = 0;
    for (let d = 0; d < 4; d++) { const j = this.nb(i, d); if (j >= 0 && state.grid[j] === type) n++; }
    return Math.min(n, RULES.nbMax);
  }
  // düzenin teorik üretimi (✦/sn ve 💎/sn): komşuluk, Halka, enerji ve tıkalı çıkışlar hesaba katılır
  estimate() {
    const g = state.grid, out = { spark: 0, money: 0 }, users = {};
    const spd = (i) => (1 + RULES.nbSpeed * this.sameNb(i)) * (this.hasRingNear(i) ? RULES.ringSpeed : 1) * (g[i] === 'crank' && this.tileAt(i) === 'main' ? RULES.tileMain : 1);
    const cons = [];
    g.forEach((t, i) => {
      if ((t !== 'press' && t !== 'mint') || this.outputBlocked(i)) return;
      const sup = this.suppliers(i); if (!sup.length) return;
      cons.push({ i, t, sup, need: spd(i) / PROD[t].every });
      sup.forEach(j => users[j] = (users[j] || 0) + 1);
    });
    // her Krank enerjisini beslediği makineler arasında paylaştırır
    cons.forEach(c => {
      const avail = c.sup.reduce((a, j) => a + spd(j) / PROD.crank.every / users[j], 0);
      out[c.t === 'press' ? 'spark' : 'money'] += Math.min(c.need, avail);
    });
    return out;
  }
  // sabit kare (❄ cool / 🔥 hot / ⚡ main) ya da undefined
  tileAt(i) { const t = LEVELS[state.round].tiles; return t ? t[i] : undefined; }
  // levelin şeklindeki açık kare mi (kapalı kareler ve ızgara dışı yok sayılır)
  active(i) { const m = LEVELS[state.round].mask; return i >= 0 && !!m && !!m[i]; }
  rotOf(i) { return state.rot[i] ?? DEFAULT_ROT[state.grid[i]] ?? 0; }
  crankPorts(i) { const r = this.rotOf(i); return [r, (r + 1) % 4]; }
  suppliers(i) {
    // bu makineye enerji veren Krank'lar: Krank'ın oku bu kareyi gösteriyor olmalı
    const out = [];
    for (let d = 0; d < 4; d++) {
      const j = this.nb(i, d);
      if (j < 0 || state.grid[j] !== 'crank') continue;
      const back = (d + 2) % 4;              // Krank'tan bu makineye yön
      if (this.crankPorts(j).includes(back)) out.push(j);
    }
    return out;
  }
  // 💨 buhar sızıntısı
  isSteam(i) { return !!state.steam && state.steam.includes(i); }
  free(i) { return this.active(i) && !state.grid[i] && !this.isSteam(i); }
  steamCapped(s) { return state.grid.some((t, j) => t === 'fan' && (state.heat[j] || 0) < 1 && this.fanArea(j).includes(s)); }
  nearSteam(i) {
    const c = i % COLS, r = Math.floor(i / COLS);
    return (state.steam || []).some(s => Math.abs(s % COLS - c) <= 1 && Math.abs(Math.floor(s / COLS) - r) <= 1 && !this.steamCapped(s));
  }
  outputBlocked(i) { const n = this.nb(i, this.rotOf(i)); return n >= 0 && !!state.grid[n]; }
  fanArea(i) {
    const r = this.rotOf(i);
    const sx = (r === 0 || r === 3) ? 1 : -1, sy = (r === 0 || r === 1) ? 1 : -1;
    const c0 = i % COLS, r0 = Math.floor(i / COLS), out = [];
    [[0, 0], [sx, 0], [0, sy], [sx, sy]].forEach(([dx, dy]) => {
      const c = c0 + dx, rr = r0 + dy;
      if (c >= 0 && c < COLS && rr >= 0 && rr < ROWS && this.active(rr * COLS + c)) out.push(rr * COLS + c);
    });
    return out;
  }
  cooled(i) {
    return state.grid.some((t, j) => t === 'fan' && j !== i && (state.heat[j] || 0) < 1 && this.fanArea(j).includes(i));
  }

  drawPorts(g, i) {
    // oklar makinelerin üstünde ayrı bir katmanda çizilir (komşu makine örtmesin)
    const s = this.cell, a = s * 0.11, o = this.cellCenter(i), type = state.grid[i];
    const arrow = (d, col) => {
      const [dx, dy] = DIRS[d], px = -dy, py = dx;
      const cx = o.x + dx * s * 0.42, cy = o.y + dy * s * 0.42;
      g.fillStyle(0x0b0f1c, 0.9).fillTriangle(cx + dx * a * 1.25, cy + dy * a * 1.25, cx - dx * a * 0.55 + px * a * 1.05, cy - dy * a * 0.55 + py * a * 1.05, cx - dx * a * 0.55 - px * a * 1.05, cy - dy * a * 0.55 - py * a * 1.05);
      g.fillStyle(col, 1).fillTriangle(cx + dx * a, cy + dy * a, cx - dx * a * 0.4 + px * a * 0.8, cy - dy * a * 0.4 + py * a * 0.8, cx - dx * a * 0.4 - px * a * 0.8, cy - dy * a * 0.4 - py * a * 0.8);
    };
    if (type === 'crank') this.crankPorts(i).forEach(d => arrow(d, 0x4fd6e0));
    else if (type === 'press') arrow(this.rotOf(i), 0xffd84a);
    else if (type === 'mint') arrow(this.rotOf(i), 0x7fd47a);
    else if (type === 'auto') arrow(this.rotOf(i), 0xb48cff);
    else if (type === 'fan') {
      const r = this.rotOf(i);
      const sx = (r === 0 || r === 3) ? 1 : -1, sy = (r === 0 || r === 1) ? 1 : -1;
      const cx = o.x + sx * s * 0.42, cy = o.y + sy * s * 0.42;
      g.lineStyle(s * 0.06, 0x0b0f1c, 0.9).strokeCircle(cx, cy, s * 0.1);
      g.fillStyle(0x8fb4ff, 1).fillCircle(cx, cy, s * 0.08);
      g.fillStyle(0xffffff, 0.7).fillCircle(cx - s * 0.02, cy - s * 0.02, s * 0.03);
    }
  }

  drawHeat(v, i) {
    const g = v.heatG; if (!g) return;
    const h = state.heat[i] || 0, s = this.cell;
    // durum lambası (sol alt köşe, statik; sadece durum değişince yeniden çizilir): çalışıyor / boşta / bozuk-kızgın
    const run = state.phase === 'run', st = !run ? 'off' : (v.svc === 'broken' || h >= 1) ? 'bad' : v.stalled ? 'off' : 'on';
    const key = st + (PAL.cb ? 'c' : '');
    if (v.lampSt !== key) {
      v.lampSt = key;
      if (!v.lampG) { v.lampG = this.add.graphics(); v.add(v.lampG); }
      const L = v.lampG, cb = !!PAL.cb, r = (cb ? 7 : 5) * D, lx = -s * 0.5 + r + 6 * D, ly = s * 0.5 - r - 6 * D;
      L.clear();
      L.fillStyle(0x1c1440, 1).fillCircle(lx, ly, r + 3 * D).fillStyle(0xd9a441, 1).fillCircle(lx, ly, r + 1.5 * D);
      L.fillStyle(st === 'on' ? PAL.good : st === 'bad' ? PAL.bad : 0x4a4458, 1).fillCircle(lx, ly, r);
      if (st === 'on' && !cb) L.fillStyle(0xffffff, 0.9).fillCircle(lx - r * 0.35, ly - r * 0.35, r * 0.3);
      if (cb && st === 'on') L.fillStyle(0xffffff, 1).fillTriangle(lx - r * 0.35, ly - r * 0.5, lx - r * 0.35, ly + r * 0.5, lx + r * 0.5, ly);
      if (cb && st === 'bad') L.lineStyle(1.8 * D, 0xffffff, 1).lineBetween(lx - r * 0.4, ly - r * 0.4, lx + r * 0.4, ly + r * 0.4).lineBetween(lx - r * 0.4, ly + r * 0.4, lx + r * 0.4, ly - r * 0.4);
    }
    // görsel: enerjisizken soluk, değilse ısıyla kırmızımsı ton
    if (v.img) { const f = Math.min(1, h); [v.img, v.part].forEach(o => o && o.setTint(run && v.stalled === 'power' ? 0x8a86a0 : 0xff0000 | (Math.round(255 - 117 * f) << 8) | Math.round(255 - 149 * f))); }
    if (v.type === 'auto') { g.clear(); return; }   // Otomaton ısınmaz: çubuk yok   // görsel: ısıyla kırmızımsı ton
    const w = s * 0.56, bh = s * 0.075, x = -w / 2 + 7 * D, y = s * 0.29;   // lambaya yer: çubuk biraz sağda
    g.clear();
    g.fillStyle(0x0b0f1c, 0.95).fillRoundedRect(x - 2 * D, y - 2 * D, w + 4 * D, bh + 4 * D, (bh + 4 * D) / 2);
    if (h > 0.01) {
      let col = h < 0.5 ? PAL.good : h < RULES.needAt ? PAL.warn : h < 1 ? PAL.hot : PAL.bad;
      if (h >= 1 && Math.floor(this.time.now / 200) % 2) col = 0xffffff;
      const fw = Math.max(bh, w * Math.min(1, h));
      g.fillStyle(col, 1).fillRoundedRect(x, y, fw, bh, bh / 2);
      if (PAL.cb && h >= RULES.needAt) {   // Renk körü: ! eşiğinden sonra çapraz çizgiler, kızgınken sağ uçta ▲
        g.lineStyle(1.5 * D, 0x0b0f1c, 0.8);
        for (let k = 1; k <= 3; k++) { const xx = x + fw * k / 4; g.lineBetween(xx - bh * 0.5, y + bh, xx + bh * 0.5, y); }
        if (h >= 1) g.fillStyle(0xffffff, 1).fillTriangle(x + w + 4 * D, y + bh + 2 * D, x + w + 12 * D, y + bh + 2 * D, x + w + 8 * D, y - 5 * D);
      }
    }
    // ! eşiği çizgisi
    g.fillStyle(0xffffff, 0.35).fillRect(x + w * RULES.needAt - 1 * D, y - 1 * D, 2 * D, bh + 2 * D);
  }

  // inşa ve üretim sırasında bağlantıları göster
  drawLinks() {
    const g = this.linkG; g.clear();
    this.portL.clear();
    if (state.phase !== 'build' && state.phase !== 'run') return;
    state.grid.forEach((t, i) => { if (t && this.cells[i]) this.drawPorts(this.portL, i); });
    this.drawMods(this.portL);
    const s = this.cell, gap = Math.max(2, s * 0.04);
    const cellRect = (j) => ({ x: this.gx + (j % COLS) * s, y: this.gy + Math.floor(j / COLS) * s });
    state.grid.forEach((t, i) => {
      if (!t) return;
      if (t === 'fan' && state.phase === 'build') {
        this.fanArea(i).forEach(j => { const r = cellRect(j); g.fillStyle(0x8fb4ff, 0.12).fillRoundedRect(r.x + gap, r.y + gap, s - gap * 2, s - gap * 2, s * 0.14); });
      }
      if (t === 'press' || t === 'mint') {
        const sup = this.suppliers(i);
        sup.forEach(j => {
          const a = this.cellCenter(i), b = this.cellCenter(j);
          g.lineStyle(s * 0.09, 0x4fd6e0, 0.25).lineBetween(a.x, a.y, b.x, b.y);
          g.lineStyle(s * 0.035, 0x4fd6e0, 0.9).lineBetween(a.x, a.y, b.x, b.y);
        });
        const r = cellRect(i);
        // makinede tek durum işareti: ısı uyarısı varken enerji/çıkış işareti gösterilmez
        if (state.phase === 'run' && this.cells[i] && this.cells[i].svc && this.cells[i].svc !== 'ok') return;
        if (!sup.length) {
          g.lineStyle(3 * D, PAL.bad, state.phase === 'build' ? 0.9 : 0.5).strokeRoundedRect(r.x + gap, r.y + gap, s - gap * 2, s - gap * 2, s * 0.14);
          if (PAL.cb) {   // Renk körü: ortada kesik şimşek
            const c0 = this.cellCenter(i), z = s * 0.08, c = { x: c0.x - s * 0.3, y: c0.y + s * 0.26 }, pl = this.portL;   // sol alt köşe, makinenin üstünde
            pl.fillStyle(0x0b0f1c, 0.85).fillCircle(c.x, c.y, z * 2.1);
            pl.lineStyle(3 * D, PAL.bad, 1).beginPath().moveTo(c.x + z * 0.6, c.y - z * 1.6).lineTo(c.x - z * 0.5, c.y + z * 0.1).lineTo(c.x + z * 0.5, c.y - z * 0.1).lineTo(c.x - z * 0.6, c.y + z * 1.6).strokePath();
            pl.lineStyle(2.5 * D, 0xffffff, 1).lineBetween(c.x - z * 1.2, c.y + z * 1.0, c.x + z * 1.2, c.y - z * 1.0);
          }
        }
        if (this.outputBlocked(i)) {
          const [dx, dy] = DIRS[this.rotOf(i)], c = this.cellCenter(i);
          const x = c.x + dx * s * 0.5, y = c.y + dy * s * 0.5, k = s * 0.09;
          g.lineStyle(4 * D, PAL.bad, 1).lineBetween(x - k, y - k, x + k, y + k).lineBetween(x - k, y + k, x + k, y - k);
        }
      }
    });
  }

}
