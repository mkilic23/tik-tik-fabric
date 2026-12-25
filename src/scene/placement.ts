import { DIRS, RULES } from '../data/rules';
import { SET } from '../audio';
import { META, saveMeta, state } from '../state';
import { COLS, D, PAL } from '../theme';
import { tip as uiTip } from '../ui';
import { yazi } from '../dil';

// Build sahnesinin bir parçası: okların, ısı çubuklarının ve bağlantıların çizimi. Kurallar sim/core.ts'te.
export class PlacementPart {
  [key: string]: any;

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
    else if (this.trainPort(g, i)) return;   // 🚂 tren perondayken çift ok
    else if (type === 'press') arrow(this.rotOf(i), 0xffd84a);
    else if (type === 'mint') arrow(this.rotOf(i), 0x7fd47a);
    else if (type === 'auto') arrow(this.rotOf(i), 0xb48cff);
    else if (type === 'fan') { if (state.phase === 'run') this.fanOk(g, i, this.rotOf(i)); }   // kurulumda alanıyla birlikte çizilir
  }

  // enerjisi geçici bitti, sırasını bekliyor: besleyen Krank'ı var. Hiç beslenmeyen makine gri kalır
  waiting(v, i) { return v.stalled === 'power' && this.suppliers(i).length > 0; }
  // beklemeye girerken lamba bir kez büyür; ilk görüşte kısa bilgi
  waitFx(v) {
    const L = v.lampG, s = this.cell, r = (PAL.cb ? 7 : 5) * D, lx = -s * 0.5 + r + 6 * D, ly = s * 0.5 - r - 6 * D, o = { k: 1 };
    if (L && SET.motion !== false) this.tweens.add({ targets: o, k: 1.15, duration: 60, yoyo: true, onUpdate: () => { if (L.scene) L.setScale(o.k).setPosition(lx * (1 - o.k), ly * (1 - o.k)); } });
    if (!META.waitSeen && !this.mg && !this.dialog && !this.lev) { META.waitSeen = true; saveMeta(); this.waitTip = uiTip(this, v.x + lx, v.y + ly - r, yazi('kurulum.enerjiSirasi')); }
  }
  // okunmadan mini oyun ya da eğitim levhası açıldı: balon onu örtmesin, sonraki beklemede yine çıksın (toplam en fazla 3 kez)
  dropWaitTip() {
    if (this.waitTip && this.waitTip.scene) { this.waitTip.destroy(); META.waitN = (META.waitN || 0) + 1; META.waitSeen = META.waitN >= 3; saveMeta(); }
    this.waitTip = null;
  }
  drawHeat(v, i) {
    if (v.type === 'wall') return;   // bölme ısınmaz: lamba ve çubuk yok
    const g = v.heatG; if (!g) return;
    const h = state.heat[i] || 0, s = this.cell;
    // durum lambası (sol alt köşe, statik; sadece durum değişince yeniden çizilir): çalışıyor / boşta / bozuk-kızgın
    const run = state.phase === 'run', ice = this.iced(i), st = ice ? 'frozen' : !run ? 'off' : (v.svc === 'broken' || h >= 1) ? 'bad' : v.stalled ? (this.waiting(v, i) ? 'wait' : 'off') : 'on';
    const key = st + (PAL.cb ? 'c' : '');
    if (v.lampSt !== key) {
      if (st === 'wait' && v.lampSt) this.waitFx(v);
      v.lampSt = key;
      if (!v.lampG) { v.lampG = this.add.graphics(); v.add(v.lampG); }
      const L = v.lampG, cb = !!PAL.cb, r = (cb ? 7 : 5) * D, lx = -s * 0.5 + r + 6 * D, ly = s * 0.5 - r - 6 * D;
      L.clear();
      L.fillStyle(0x1c1440, 1).fillCircle(lx, ly, r + 3 * D).fillStyle(0xd9a441, 1).fillCircle(lx, ly, r + 1.5 * D);
      L.fillStyle(st === 'on' ? PAL.good : st === 'bad' ? PAL.bad : st === 'wait' ? PAL.warn : ice ? 0x5aa8dc : 0x4a4458, 1).fillCircle(lx, ly, r);
      if (st === 'on' && !cb) L.fillStyle(0xffffff, 0.9).fillCircle(lx - r * 0.35, ly - r * 0.35, r * 0.3);
      if (cb && st === 'on') L.fillStyle(0xffffff, 1).fillTriangle(lx - r * 0.35, ly - r * 0.5, lx - r * 0.35, ly + r * 0.5, lx + r * 0.5, ly);
      if (st === 'wait') { const bw = (cb ? 1.8 : 1.3) * D, bh = (cb ? 6 : 4.4) * D, gp = (cb ? 1 : 0.8) * D; L.fillStyle(0x1c1440, 1).fillRect(lx - gp - bw, ly - bh / 2, bw, bh).fillRect(lx + gp, ly - bh / 2, bw, bh); }   // duraklat işareti
      if (ice) { L.lineStyle(1.4 * D, 0xffffff, 1); for (let n = 0; n < 3; n++) { const a = n * Math.PI / 3, x = Math.cos(a) * r * 0.75, y = Math.sin(a) * r * 0.75; L.lineBetween(lx - x, ly - y, lx + x, ly + y); } }   // kar yıldızı
      if (cb && st === 'bad') L.lineStyle(1.8 * D, 0xffffff, 1).lineBetween(lx - r * 0.4, ly - r * 0.4, lx + r * 0.4, ly + r * 0.4).lineBetween(lx - r * 0.4, ly + r * 0.4, lx + r * 0.4, ly - r * 0.4);
    }
    // görsel: enerjisizken soluk, değilse ısıyla kırmızımsı ton
    if (v.img) { const f = Math.min(1, h); [v.img, v.part].forEach(o => o && o.setTint(ice ? 0xa8d4f0 : run && v.stalled === 'power' ? (st === 'wait' ? 0xd8cfb0 : 0x8a86a0) : 0xff0000 | (Math.round(255 - 117 * f) << 8) | Math.round(255 - 149 * f))); }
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
    if (state.phase !== 'build' && state.phase !== 'run') { if (this.modIc && this.modIc.scene) this.modIc.setVisible(false); return; }
    state.grid.forEach((t, i) => { if (t && this.cells[i]) this.drawPorts(this.portL, i); });
    this.drawMods(this.portL); this.drawCooled(this.portL);
    if (this.fanHov != null) this.drawFanArea(g, this.portL, this.fanHov, (this.drag && this.drag.rot) || 0);   // sürüklenen Fan: bırakılırsa soğutacağı kareler
    const s = this.cell, gap = Math.max(2, s * 0.04);
    const cellRect = (j) => ({ x: this.gx + (j % COLS) * s, y: this.gy + Math.floor(j / COLS) * s });
    state.grid.forEach((t, i) => {
      if (!t) return;
      if (t === 'fan' && state.phase === 'build') {
        this.drawFanTurn(g, i);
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
