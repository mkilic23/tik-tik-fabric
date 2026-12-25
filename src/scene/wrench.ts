import { isCold } from '../sim/core';
import { buzz, sfx, SET } from '../audio';
import { WRENCH_COST } from '../data/rewards';
import { RULES, WRENCH_FROM } from '../data/rules';
import { META, saveMeta, state } from '../state';
import { D, FONT, UI } from '../theme';
import { icon as uiIcon } from '../ui';
import { badge } from '../draw';
import { assetImage } from '../assets';
import { yazi } from '../dil';

// 🔧 çizilmiş İngiliz anahtarı (45° eğik): gövde 0xc9ced8, gölge 0x7e8798, ağızda küçük parlama. s = boy
export function drawWrench(scene, s, rim = false) {
  const k = scene.add.container(0, 0);
  if (rim) {   // altın kenarlı yuvarlak zemin (görev çipindeki anahtardan ayrılsın)
    const b = scene.add.graphics();
    b.fillStyle(0x000000, 0.3).fillCircle(0, 2 * D, s * 0.62);
    b.fillStyle(0xe0b450, 1).fillCircle(0, 0, s * 0.62);
    b.fillStyle(0x2a3456, 1).fillCircle(0, 0, s * 0.54);
    k.add(b);
  }
  const im = assetImage(scene, 'ic_wrench', s * (rim ? 0.86 : 1)); if (im) { k.add(im); return k; }
  const g = scene.add.graphics(), L = s * 0.78, w = s * 0.16, hr = s * 0.2;
  const part = (col, dy) => {
    g.fillStyle(col, 1).fillRoundedRect(-w / 2, -L / 2 + hr * 0.6 + dy, w, L - hr * 1.2, w / 2);
    g.fillCircle(0, -L / 2 + hr * 0.5 + dy, hr).fillCircle(0, L / 2 - hr * 0.3 + dy, w * 0.75);
  };
  part(0x7e8798, 2 * D); part(0xc9ced8, 0);
  // ağız: üstte açık çentik
  g.fillStyle(rim ? 0x2a3456 : 0x000000, rim ? 1 : 0).fillRect(-hr * 0.32, -L / 2 - hr * 0.6, hr * 0.64, hr * 0.9);
  g.fillStyle(0xffffff, 0.75).fillCircle(-hr * 0.55, -L / 2 + hr * 0.45, hr * 0.18);
  g.fillStyle(0x7e8798, 1).fillCircle(0, L / 2 - hr * 0.3, w * 0.3);
  g.setAngle(45);
  k.add(g);
  return k;
}

// Build sahnesinin parçası: koşuda bir makineyi anında Mükemmel tamir eder (levelde 1 kez, görev sayılmaz)
export class WrenchPart {
  [k: string]: any;
  makeWrenchBtn(x, y, r) {
    const k = this.add.container(x, y).setDepth(6);
    const ring = this.add.graphics();
    const bgc = this.add.graphics();   // ❄ ile aynı yuvarlak Kart-düğme
    const face = assetImage(this, 'btn_round', r * 2 + 8 * D);
    if (face) bgc.fillStyle(UI.ink, 0.5).fillCircle(0, 4 * D, r + 3 * D);
    else bgc.fillStyle(UI.ink, 1).fillCircle(0, 4 * D, r + 2 * D).fillCircle(0, 0, r + 2 * D).fillStyle(UI.card, 1).fillCircle(0, 0, r).fillStyle(UI.cardHi, 1).fillEllipse(0, -r * 0.62, r * 1.1, 6 * D);
    const icon = uiIcon(this, 'wrench', r * (face ? 1.04 : 1.12));
    const cnt = badge(this, r * 0.8, -r * 0.78, '', 14 * D, UI.ink);
    k.add(face ? [bgc, face] : bgc);
    const done = this.add.graphics();
    done.fillStyle(0x2e8a52, 1).fillCircle(r * 0.7, -r * 0.7, r * 0.34);
    done.lineStyle(3 * D, 0xffffff, 1).beginPath().moveTo(r * 0.52, -r * 0.7).lineTo(r * 0.66, -r * 0.56).lineTo(r * 0.9, -r * 0.86).strokePath();
    const sic = uiIcon(this, 'scrap', 16 * D).setPosition(r * 0.55 - 20 * D, -r * 0.78);   // fiyat rozetinin solunda çizilmiş 🔩
    k.add([ring, icon, cnt, sic, done]);
    const hit = this.add.zone(0, 0, r * 2.2, r * 2.2).setInteractive();
    hit.on('pointerup', () => this.tapWrench());
    k.add(hit);
    this.wrB = { k, ring, icon, cnt, done, r, sic };
    this.wrenchSel = false; this.wrenchUsed = false; this.wrMarks = [];
    this.updateWrench();
  }
  wrenchHave() { return (META.wrench || 0) > 0 || META.scrap >= WRENCH_COST; }
  updateWrench() {
    const b = this.wrB; if (!b) return;
    const run = state.phase === 'run';
    const show = run && state.round >= WRENCH_FROM;   // ilk zor levele kadar gizli
    b.k.setVisible(show);
    if (show) this.btnIntro('wrench', WRENCH_FROM, b.k, b.r);
    if (!run) { this.wrenchSel = false; this.clearWrMarks(); }
    const n = META.wrench || 0, key = [run, n, this.wrenchUsed, this.wrenchSel, this.wrenchHave()].join();
    if (key === b.key) return; b.key = key;
    b.cnt.setText(this.wrenchUsed ? '' : n > 0 ? `x${n}` : `${WRENCH_COST}`);
    b.sic.setVisible(!this.wrenchUsed && n <= 0);
    b.cnt.x = n > 0 ? b.r * 0.8 : b.r * 0.55;
    b.done.setVisible(this.wrenchUsed);
    b.icon.setAlpha(this.wrenchUsed ? 0.4 : this.wrenchHave() ? 1 : 0.5);
    b.ring.clear();
    if (this.wrenchSel) b.ring.lineStyle(4 * D, 0xffd84a, 1).strokeCircle(0, 0, b.r * 1.05);
  }
  tapWrench() {
    if (state.phase !== 'run' || this.mg || this.dialog) return;
    if (this.wrenchUsed || !this.wrenchHave()) { sfx.bad(); return; }
    this.wrenchSel = !this.wrenchSel;
    sfx.tap();
    if (this.wrenchSel && !META.wrenchHint && !(this.lev && this.lev.adim === 'anahtar')) {   // ilk kullanımda tek seferlik alt yazı
      META.wrenchHint = true; saveMeta();
      this.popWord(yazi('anahtar.dokun'), '#ffffff', '#5a6378', 900);
    }
    this.updateWrench(); this.drawWrMarks();
  }
  clearWrMarks() { (this.wrMarks || []).forEach(m => m.destroy()); this.wrMarks = []; }
  // tamir isteyen makinelerin üstünde küçük anahtar (seçiliyken, 0.25 sn'de bir yenilenir)
  drawWrMarks() {
    this.clearWrMarks();
    if (!this.wrenchSel) return;
    state.grid.forEach((t, i) => {
      if (!t || isCold(t) || !this.cells[i] || (state.heat[i] || 0) < RULES.tapAt) return;
      const c = this.cellCenter(i), m = drawWrench(this, this.cell * 0.3, true).setPosition(c.x + this.cell * 0.3, c.y - this.cell * 0.3).setDepth(60);
      this.wrMarks.push(m);
    });
  }
  wrenchTick(dt) {
    if (!this.wrenchSel) return;
    this.wrT = (this.wrT || 0) + dt;
    if (this.wrT > 0.25) { this.wrT = 0; this.drawWrMarks(); }
  }
  // makineye dokunuldu: anahtar uçar (200 ms), makine Mükemmel alır; görev sayaçları değişmez
  useWrench(i) {
    const v = this.cells[i];
    if (!v || isCold(v.type) || (state.heat[i] || 0) < RULES.tapAt) return false;
    this.wrenchSel = false; this.wrenchUsed = true; this.clearWrMarks(); this.egOgren('anahtar');
    if ((META.wrench || 0) > 0) META.wrench--; else META.scrap -= WRENCH_COST;
    saveMeta();
    const c = this.cellCenter(i), b = this.wrB;
    const fly = drawWrench(this, b.r * 1.4).setPosition(b.k.x, b.k.y).setDepth(95);
    this.wrFly = true;
    this.tweens.add({ targets: fly, x: c.x, y: c.y, angle: 360, duration: 200, ease: 'Quad.in', onComplete: () => {
      fly.destroy(); this.wrFly = false;
      const t = state.task ? { r: state.task.repairs, p: state.task.perfect } : null;
      this.mg = { i, v, type: v.type, t: 0, done: false, panel: this.add.container(0, 0), dim: null, vDepth: v.depth };
      this.closeMinigame('perfect', true);
      if (t) { state.task.repairs = t.r; state.task.perfect = t.p; }
    } });
    sfx.wrench(); buzz(10);
    this.updateWrench();
    return true;
  }
}
// solak modda ❄ düğmesinin sağına, normalde soluna
export const wrenchSide = () => (SET.left ? 1 : -1);
