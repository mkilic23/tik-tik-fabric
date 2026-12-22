import { GOLD, LEVELS } from '../data/levels';
import { SET, beep, buzz } from '../audio';
import { BOSS, RULES } from '../data/rules';
import { META, levelTime, saveMeta, state } from '../state';
import { D, FONT, FS } from '../theme';
import { iconText } from '../ui';

// Build sahnesinin bir parçası: ısı, basınç ve altın saatin sesi ve görüntüsü. Kurallar sim/core.ts'te.
export class HeatPart {
  [key: string]: any;

  // çekirdeğin sahneden istedikleri
  lvl() { return LEVELS[state.round]; }
  goal() { return RULES.goals[state.round]; }
  bossFx() { return BOSS[state.round]; }
  shieldLv() { return META.lv.shield; }
  isEasy() { return !!SET.easy; }
  runTime() { return levelTime(); }

  fxGold(i) {
    const c = this.cellCenter(i);
    const t: any = iconText(this, c.x, c.y - this.cell * 0.55, `✨ x${GOLD.mult}`, Math.min(this.cell * 0.24, FS.l), '#ffe066', { stroke: '#5a3a00', strokeThickness: 5 * D }).setDepth(92).setScale(0.3);
    this.tweens.add({ targets: t, scale: 1, duration: 220, ease: 'Back.out' });
    this.tweens.add({ targets: t, y: t.y - this.cell * 0.4, alpha: 0, delay: 1100, duration: 600, onComplete: () => t.destroy() });
    [784, 988, 1175, 1568].forEach((f, k) => setTimeout(() => beep(f, 0.1, 'triangle', 0.13), k * 70)); buzz([15, 30, 15]);
    if (!META.goldSeen) { META.goldSeen = true; saveMeta(); }
  }
  drawGold() {
    const g = this.goldG, r = this.goldR; if (!g) return;
    g.clear(); r.clear();
    const i = state.goldI;
    if (state.phase !== 'run' || !(state.goldLeft > 0) || i < 0 || !this.cells[i]) return;
    const c = this.cellCenter(i), s = this.cell, pulse = 0.5 + 0.5 * Math.sin(this.time.now / 120);
    g.fillStyle(0xffd84a, 0.18 + 0.12 * pulse).fillCircle(c.x, c.y, s * (0.62 + 0.06 * pulse));
    g.fillStyle(0xfff2a0, 0.25).fillCircle(c.x, c.y, s * 0.42);
    const f = state.goldLeft / GOLD.dur;
    r.lineStyle(4 * D, 0x5a3a00, 0.6).strokeCircle(c.x, c.y, s * 0.5);
    r.lineStyle(4 * D, 0xffd84a, 1).beginPath().arc(c.x, c.y, s * 0.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f).strokePath();
  }

  fxJolt(i) {
    const c = this.cellCenter(i);
    this.cameras.main.shake(140, 0.006); beep(140, 0.15, 'sawtooth', 0.15); buzz([30, 30, 30]);
    const t = this.add.text(c.x, c.y - this.cell * 0.2, 'Vida gevşedi!', { fontFamily: FONT, fontSize: Math.round(this.cell * 0.2) + 'px', fontStyle: '700', color: '#ff8a7c', stroke: '#0b0f1c', strokeThickness: 4 * D }).setOrigin(0.5).setDepth(90);
    this.tweens.add({ targets: t, y: t.y - this.cell * 0.5, alpha: 0, duration: 1100, onComplete: () => t.destroy() });
    const v = this.cells[i]; if (v) this.tweens.add({ targets: v, angle: { from: -8, to: 8 }, duration: 50, yoyo: true, repeat: 3, onComplete: () => v.setAngle(0) });
  }
  fxSpread(i) {
    if (META.spreadSeen) return;
    META.spreadSeen = true; saveMeta(); this.popWord('ISI!', '#ffb36b', '#7a1a12', 800, i);
  }
  // makinenin durumu değişti: iyi / tamir istiyor / kızdı
  fxService(v, i, svc) {
    this.setAlert(v, svc === 'ok' ? null : svc);
    if (svc === 'need') {
      beep(660, 0.06, 'triangle', 0.12); setTimeout(() => beep(660, 0.06, 'triangle', 0.12), 120); buzz(15);
      if (!this.hotWord) { this.hotWord = true; this.popWord('SICAK!', '#ffe3a8', '#a0300f', 800, i); }
    } else if (svc === 'broken') {
      beep(120, 0.25, 'sawtooth', 0.12); buzz(60); this.cameras.main.shake(100, 0.003);
    }
  }
  fxPressure() {
    if (META.boilSeen || state.pressure < 30) return;
    META.boilSeen = true; saveMeta();
    this.popWord('BASINÇ!', '#ffb36b', '#7a1a12', 800);
  }
  // patlama geri sayımı: kazanın üstünde büyük sayı
  fxCountdown(n) {
    if (n !== this.lastCount) { this.lastCount = n; beep(1100, 0.12, 'square', 0.15); buzz(40); }
    this.countText.setText(`${n}`).setVisible(!(this.mg && this.mg.pBadge)).setScale(1 + (Math.max(0, state.boomT) % 1) * 0.35); this.pText.setVisible(false);
  }
  fxCalm() { this.lastCount = null; this.countText.setVisible(false); this.pText.setVisible(true); }
  onBoom() {
    this.countText.setVisible(false);
    // hedef zaten tutulmuşsa (göreve devam ediliyordu) patlama yok: level kazanılır, görev yıldızı kaçar
    if (state.goalHitT != null) { state.task.boomed = true; this.finishEarly(); }
    else this.explode();
  }
}
