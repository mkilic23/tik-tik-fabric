import { beep, buzz } from '../audio';
import { DAILY_CHEST, dailyFinish, streakDots } from '../data/daily';
import { LEVELS } from '../data/levels';
import { BTN_BRASS, BTN_GO, makeButton } from '../draw';
import { META, newRun, restoreStart, saveMeta, saveRun, state } from '../state';
import { C, D, FONT } from '../theme';
import { drawStreak } from './dailyui';

// Build sahnesinin bir parçası: 📅 Günlük Vardiya sonucu. Can gitmez; hurda günün en iyi yıldızına göre artış kadar;
// günün ilk vardiyası seri noktasını doldurur, 7. günde sandık açılır.
export class DailyPart {
  [k: string]: any;
  dailyEnd(stars) {
    const f = dailyFinish(META, stars);
    Object.assign(state.result, { daily: true, dScrap: f.scrap, chest: f.chest, dot: f.dot, streak: f.streak, dBest: f.best });
    saveMeta();
  }

  dailyResult() {
    if (this.resultBox) this.resultBox.destroy();
    const W = this.W, H = this.H, R = state.result, good = R.won && !R.boom;
    const k = this.add.container(0, 0).setDepth(100);
    const dim = this.add.rectangle(0, 0, W, H, 0x05070d, 0.72).setOrigin(0).setInteractive();
    const cw = Math.min(W - this.pad * 2, 360 * D), iw = cw - 40 * D, L0 = -cw / 2, cTop = 36 * D;
    const card = this.add.container(W / 2, 0), frame = this.add.graphics(); card.add(frame);
    let y = cTop + 14 * D;
    const st = good ? R.stars : 0;
    const t2 = this.add.text(0, y, '★'.repeat(st) + '☆'.repeat(3 - st), { fontFamily: FONT, fontSize: Math.round(44 * D) + 'px', fontStyle: '700', color: good ? '#f2b234' : '#b8ab90', stroke: good ? '#7a4a05' : undefined, strokeThickness: good ? 4 * D : 0 }).setOrigin(0.5, 0);
    card.add(t2); y += t2.height + 2 * D;
    if (!good) { const lt = this.add.text(0, y, R.boom ? 'Patladı!' : R.ord != null ? `📋 ${R.ord}/${LEVELS[R.round].order.length}` : `✦ ${R.spark} / ${R.goal}`, { fontFamily: FONT, fontSize: Math.round(15 * D) + 'px', fontStyle: '700', color: '#7a5a3a' }).setOrigin(0.5, 0); card.add(lt); y += lt.height + 4 * D; }
    // kazanılan hurda (artış yoksa gri +0)
    const sc = this.add.text(0, y + 4 * D, `🔩 +${R.dScrap}`, { fontFamily: FONT, fontSize: Math.round(22 * D) + 'px', fontStyle: '700', color: R.dScrap > 0 ? '#3a2205' : '#9a9080' }).setOrigin(0.5, 0);
    card.add(sc); y += sc.height + 14 * D;
    // seri: 7 nokta, bugünkü nokta dolarken 1.4→1
    const filled = streakDots(R.streak), row = drawStreak(this, 0, y + 10 * D, filled, 9 * D, 7 * D);
    card.add(row); y += 30 * D;
    const cBot = y + 6 * D;
    y = cBot + 16 * D;
    const bh = 52 * D;
    card.add(makeButton(this, 0, y + bh / 2, cw * 0.72, bh, '↻  Tekrar', BTN_GO, () => this.afterDaily('retry')));
    y += bh + 10 * D;
    card.add(makeButton(this, 0, y + bh * 0.4, cw * 0.44, bh * 0.8, '⌂  Atölye', BTN_BRASS, () => this.afterDaily('home')));
    y += bh * 0.8;
    const ch = y + 24 * D;
    frame.fillStyle(0x000000, 0.35).fillRoundedRect(L0, 8 * D, cw, ch, 22 * D);
    frame.fillStyle(0xb8733a, 1).fillRoundedRect(L0, 0, cw, ch, 22 * D);
    frame.fillStyle(0x232c4a, 1).fillRoundedRect(L0 + 6 * D, 6 * D, cw - 12 * D, ch - 12 * D, 17 * D);
    frame.lineStyle(2 * D, 0xe0904a, 1).strokeRoundedRect(L0 + 4 * D, 4 * D, cw - 8 * D, ch - 8 * D, 19 * D);
    [[L0 + 14 * D, 14 * D], [-L0 - 14 * D, 14 * D], [L0 + 14 * D, ch - 14 * D], [-L0 - 14 * D, ch - 14 * D]].forEach(([x, yy]) => frame.fillStyle(0x7a4a1a, 1).fillCircle(x, yy + 1 * D, 3.5 * D).fillStyle(0xe0b450, 1).fillCircle(x, yy, 3.5 * D));
    frame.fillStyle(0xd9c9aa, 1).fillRoundedRect(-iw / 2, cTop, iw, cBot - cTop, 16 * D);
    frame.fillStyle(0xf6ecdb, 1).fillRoundedRect(-iw / 2, cTop + 3 * D, iw, cBot - cTop - 3 * D, 16 * D);
    const tw = cw * 0.7, th = 44 * D, tg = this.add.graphics();
    tg.fillStyle(0x2a7a80, 1).fillRoundedRect(-tw / 2, -th / 2 + 4 * D, tw, th, 14 * D);
    tg.fillStyle(0x4fd6e0, 1).fillRoundedRect(-tw / 2, -th / 2, tw, th, 14 * D);
    tg.fillStyle(0xffffff, 0.25).fillRoundedRect(-tw / 2 + 8 * D, -th / 2 + 4 * D, tw - 16 * D, 7 * D, 4 * D);
    card.add([tg, this.add.text(0, 0, 'Vardiya bitti', { fontFamily: FONT, fontSize: Math.round(20 * D) + 'px', fontStyle: '700', color: '#ffffff', stroke: '#0f3434', strokeThickness: 5 * D }).setOrigin(0.5)]);
    card.y = Math.max(th / 2 + 8 * D, H * 0.46 - ch / 2);
    k.add([dim, card]);
    // bugünün noktası (tek sefer) ve 7. günde sandık: kapak açılır, 🔩 +10 yukarı uçar
    const dots = row.dots, di = filled - 1;
    if (R.dot && di >= 0) {
      const d = dots[di]; d.setScale(1.4);
      this.tweens.add({ targets: d, scale: 1, duration: 200, delay: 250, ease: 'Back.out' });
      if (R.chest && di === 6) this.time.delayedCall(500, () => {
        const lid = d.lid;
        this.tweens.add({ targets: lid, y: -9 * D, angle: -25, duration: 150, ease: 'Quad.out' });
        const fly = this.add.text(d.x, d.y - 10 * D, `🔩 +${DAILY_CHEST}`, { fontFamily: FONT, fontSize: Math.round(16 * D) + 'px', fontStyle: '700', color: '#ffd84a', stroke: '#3a2205', strokeThickness: 4 * D }).setOrigin(0.5);
        row.add(fly);
        this.tweens.add({ targets: fly, y: fly.y - 40 * D, alpha: { from: 1, to: 0 }, duration: 900, delay: 150, ease: 'Quad.out', onComplete: () => fly.destroy() });
        [523, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.12, 'triangle', 0.2), i * 90)); buzz([15, 30, 15]);
      });
    }
    card.setScale(0.85); this.tweens.add({ targets: card, scale: 1, duration: 160, ease: 'Back.out' });
    k.setAlpha(0); this.tweens.add({ targets: k, alpha: 1, duration: 150 });
    this.resultBox = k;
  }

  afterDaily(action) {
    if (this.resultBox) { this.resultBox.destroy(); this.resultBox = null; }
    this.boomed = false;
    if (action === 'retry') { restoreStart(); state.retry = true; this.scene.restart(); return; }
    newRun(); saveRun();
    this.scene.start('menu', { tab: 'home' });
  }
}
