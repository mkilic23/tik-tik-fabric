import { beep, buzz } from '../audio';
import { dailyFinish, dailyInfo } from '../data/daily';
import { CALENDAR, rewardIcon, rewardText } from '../data/rewards';
import { LEVELS } from '../data/levels';
import { BTN_BRASS, BTN_GO, makeButton } from '../draw';
import { META, newRun, restoreStart, saveMeta, saveRun, state } from '../state';
import { C, D, FONT } from '../theme';
import { drawPieces } from './cosui';
import { chestPreview, drawBigChest, drawCalBox, drawCalStrip } from './dailyui';

// Build sahnesinin bir parçası: 📅 Günlük Vardiya sonucu. Can gitmez; hurda günün en iyi yıldızına göre artış kadar;
// günün ilk vardiyası seri noktasını doldurur, 7. günde sandık açılır.
export class DailyPart {
  [k: string]: any;
  dailyEnd(stars) {
    const f = dailyFinish(META, stars);
    Object.assign(state.result, { daily: true, dScrap: f.scrap, chest: f.chest, dot: f.dot, streak: f.streak, dBest: f.best, dDay: f.day, dGot: f.got, dPiece: f.piece });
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
    // 📅 takvim: günün ilk vardiyasında bugünün kutusu büyük (7. gün büyük sandık), sonra şerit
    let big = null, gotY = 0;
    if (R.dot && R.dDay) {
      if (R.chest) {
        const pv = chestPreview(this, 0, y + 6 * D, 13 * D); card.add(pv);
        big = drawBigChest(this, 0, y + 72 * D, 110 * D); card.add(big); y += 120 * D;
      } else {
        const r = CALENDAR[R.dDay - 1];
        big = drawCalBox(this, 0, y + 32 * D, 56 * D, 64 * D, rewardIcon(r), rewardText(r), 'today'); card.add(big); y += 72 * D;
      }
      gotY = y + (R.chest ? 18 : 10) * D; y += R.chest ? 54 * D : 26 * D;
    }
    const strip = drawCalStrip(this, 0, y + 19 * D, dailyInfo(META), 32 * D, 38 * D, 3 * D); card.add(strip); y += 42 * D;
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
    // ödül alma anı (tek sefer): ikon kutudan yukarı uçar, kutu ✓ alır, kazanılanlar alta dizilir
    if (big) this.time.delayedCall(350, () => this.dailyReward(card, big, gotY, R));
    card.setScale(0.85); this.tweens.add({ targets: card, scale: 1, duration: 160, ease: 'Back.out' });
    k.setAlpha(0); this.tweens.add({ targets: k, alpha: 1, duration: 150 });
    this.resultBox = k;
  }

  dailyReward(card, big, gotY, R) {
    const labels = (R.dGot || []).filter(t => !/açıldı/.test(t));   // açılış ayrıca parça göstergesinde gösterilir
    const showLabels = (d0) => labels.forEach((t, i) => {
      const per = labels.length > 3 ? 2 : labels.length, row = Math.floor(i / per), col = i % per, n = Math.min(per, labels.length - row * per);
      const x = (col - (n - 1) / 2) * 110 * D, yy = gotY + row * 20 * D;
      const tx = this.add.text(x, yy, t, { fontFamily: FONT, fontSize: Math.round(13 * D) + 'px', fontStyle: '700', color: '#3a2205' }).setOrigin(0.5).setAlpha(0).setScale(0.6);
      card.add(tx);
      this.tweens.add({ targets: tx, alpha: 1, scale: 1, y: { from: yy + 14 * D, to: yy }, duration: 200, delay: d0 + i * 150, ease: 'Back.out' });
    });
    if (!R.chest) {
      const fly = this.add.text(big.x, big.y - 6 * D, rewardIcon(CALENDAR[R.dDay - 1]), { fontFamily: FONT, fontSize: Math.round(26 * D) + 'px' }).setOrigin(0.5);
      card.add(fly);
      this.tweens.add({ targets: fly, y: big.y - 60 * D, alpha: { from: 1, to: 0 }, duration: 300, ease: 'Quad.out', onComplete: () => {
        fly.destroy();
        const c = this.add.graphics(), w = 56 * D, h = 64 * D;
        c.fillStyle(0x2e8a52, 1).fillCircle(w / 2 - 6 * D, -h / 2 + 6 * D, 11 * D);
        c.lineStyle(3 * D, 0xffffff, 1).beginPath().moveTo(w / 2 - 11 * D, -h / 2 + 6 * D).lineTo(w / 2 - 7 * D, -h / 2 + 10 * D).lineTo(w / 2 - 1 * D, -h / 2 + 2 * D).strokePath();
        big.add(c);
      } });
      beep(784, 0.1, 'triangle', 0.2);
      showLabels(250);
      return;
    }
    // 🎁 büyük sandık (~900 ms): 2 sallanma, kapak arkaya açılır, ışık yelpazesi belirir, içerik sırayla fırlar
    this.tweens.add({ targets: big, angle: { from: -5, to: 5 }, duration: 30, yoyo: true, repeat: 1, onComplete: () => big.setAngle(0) });
    this.time.delayedCall(130, () => {
      const lid = big.lid, glow = big.glow;
      this.tweens.add({ targets: lid, scaleY: 0.3, y: lid.y - 8 * D, duration: 150, ease: 'Quad.out' });
      glow.setVisible(true).setAlpha(0); this.tweens.add({ targets: glow, alpha: 1, duration: 300 });
      [523, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.12, 'triangle', 0.2), i * 90)); buzz([15, 30, 15]);
    });
    labels.forEach((t, i) => this.time.delayedCall(300 + i * 150, () => {
      const pop = this.add.text(big.x, big.y - 10 * D, t.split(' ')[0], { fontFamily: FONT, fontSize: Math.round(20 * D) + 'px' }).setOrigin(0.5);
      card.add(pop);
      this.tweens.add({ targets: pop, y: big.y - 70 * D, alpha: { from: 1, to: 0 }, duration: 260, ease: 'Quad.out', onComplete: () => pop.destroy() });
    }));
    showLabels(450);
    // 🧩 parça en son çıkar ve sandığın yanındaki parça göstergesine uçar; 4. parçaysa birleşir + "Açıldı!"
    const P = R.dPiece;
    if (P && P.id) {
      const gx = big.x + 92 * D, gy = big.y - 4 * D;
      const gauge = drawPieces(this, P.id, P.n - 1, 16 * D).setPosition(gx - 12 * D, gy); card.add(gauge);
      this.time.delayedCall(300 + labels.length * 150, () => {
        const pc = this.add.text(big.x, big.y - 10 * D, '🧩', { fontFamily: FONT, fontSize: Math.round(20 * D) + 'px' }).setOrigin(0.5); card.add(pc);
        this.tweens.add({ targets: pc, x: gauge.x, y: gauge.y, duration: 300, ease: 'Quad.inOut', onComplete: () => {
          pc.destroy();
          const g2 = drawPieces(this, P.id, P.n, 16 * D).setPosition(gauge.x, gauge.y); card.add(g2); gauge.destroy();
          if (P.unlocked) {
            g2.merge();
            const ok = this.add.text(g2.x + 6 * D, g2.y - 30 * D, 'Açıldı!', { fontFamily: FONT, fontSize: Math.round(15 * D) + 'px', fontStyle: '700', color: '#ffffff', stroke: '#2e8a52', strokeThickness: 5 * D }).setOrigin(0.5).setScale(0.4);
            card.add(ok); this.tweens.add({ targets: ok, scale: 1, duration: 200, delay: 200, ease: 'Back.out' });
          }
        } });
      });
    }
  }

  afterDaily(action) {
    if (this.resultBox) { this.resultBox.destroy(); this.resultBox = null; }
    this.boomed = false;
    if (action === 'retry') { restoreStart(); state.retry = true; this.scene.restart(); return; }
    newRun(); saveRun();
    this.scene.start('menu', { tab: 'home' });
  }
}
