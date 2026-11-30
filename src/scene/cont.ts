import { beep, buzz, sfx } from '../audio';
import { alertCard } from '../alert';
import { CONT_COST, CONT_SECS } from '../data/rewards';
import { LEVELS, RES_SYM } from '../data/levels';
import { RULES } from '../data/rules';
import { BTN_BRASS, BTN_GO, makeButton, noTimeBadge } from '../draw';
import { META, saveMeta, state } from '../state';
import { D, FONT } from '../theme';

// "Az kaldı!" kartı için çizilmiş kronometre + yeşil "+15" + hedef çubuğu (şu an / hedef)
function artWatch(scene, s, f, now, goal) {
  const k = scene.add.container(0, 0), g = scene.add.graphics(), r = s * 0.3, cy = -s * 0.12;
  g.fillStyle(0x7e8798, 1).fillRoundedRect(-r * 0.22, cy - r * 1.32, r * 0.44, r * 0.3, 3 * D);
  g.fillStyle(0x7e8798, 1).fillCircle(0, cy + 3 * D, r * 1.04);
  g.fillStyle(0xc9ced8, 1).fillCircle(0, cy, r * 1.04);
  g.fillStyle(0xffffff, 1).fillCircle(0, cy, r * 0.84);
  g.lineStyle(3 * D, 0x2a2f40, 1).lineBetween(0, cy, 0, cy - r * 0.62).lineBetween(0, cy, r * 0.42, cy + r * 0.12);
  g.fillStyle(0x2a2f40, 1).fillCircle(0, cy, 3 * D);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.fillStyle(0x8e97b8, 1).fillCircle(Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7, 1.6 * D); }
  k.add(g);
  k.add(scene.add.text(r * 1.25, cy - r * 0.55, `+${CONT_SECS}`, { fontFamily: FONT, fontSize: Math.round(s * 0.26) + 'px', fontStyle: '700', color: '#5fd38a', stroke: '#1f5a32', strokeThickness: 4 * D }).setOrigin(0, 0.5));
  // hedef çubuğu
  const bw = s * 1.9, bh = 14 * D, by = s * 0.36, b = scene.add.graphics();
  b.fillStyle(0x0b0f1c, 1).fillRoundedRect(-bw / 2, by, bw, bh, bh / 2);
  b.fillStyle(0xe0a72a, 1).fillRoundedRect(-bw / 2, by, Math.max(bh, bw * Math.min(1, f)), bh, bh / 2);
  k.add([b, scene.add.text(0, by + bh / 2, `${now} / ${goal}`, { fontFamily: FONT, fontSize: Math.round(11 * D) + 'px', fontStyle: '700', color: '#ffffff', stroke: '#0b0f1c', strokeThickness: 3 * D }).setOrigin(0.5)]);
  return k;
}

// Build sahnesinin parçası: süre bitip hedef tutmayınca, kaybetme kartından ÖNCE bir kez "Devam et +15 sn"
export class ContPart {
  [k: string]: any;
  // hedefe doğru ilerleme (sipariş levelinde o anki adım)
  contNow() {
    const L = LEVELS[state.round], o = state.ord, st = Array.isArray(L.order) && o ? L.order[o.step] : null;
    return st ? { now: Math.min(this.orderGot(), st.n), tgt: st.n, st } : { now: state.res.spark, tgt: RULES.goals[state.round], st: null };
  }
  // son 5 sn'nin hızı için 0.5 sn'de bir örnek
  contSample(dt) {
    this.contT = (this.contT || 0) + dt;
    if (this.contT < 0.5) return; this.contT = 0;
    const h = this.contH = this.contH || [];
    h.push({ t: state.time, v: this.contNow().now });
    if (h.length > 11) h.shift();
  }
  // kart sadece alınabilirken ve gerçekten "az kaldığında": %70'e varıldıysa ya da son 5 sn'deki hızla 15 sn'de eksiğin %80'i kapanıyorsa
  canCont() {
    const L = LEVELS[state.round];
    if (state.contUsed || L.daily || state.rivalWon || this.goalMet() || state.phase !== 'run' || META.scrap < CONT_COST) return false;
    const { now, tgt } = this.contNow(), miss = tgt - now;
    if (now / tgt >= 0.7) return true;
    const h = this.contH || [];
    if (h.length < 2) return false;
    const a = h[0], b = h[h.length - 1], dtS = a.t - b.t;
    const rate = dtS > 0 ? Math.max(0, (b.v - a.v) / dtS) : 0;
    return rate * CONT_SECS >= miss * 0.8;
  }
  askCont() {
    state.contUsed = true;
    const { now, tgt, st: ordStep } = this.contNow(), miss = Math.max(1, tgt - now);
    const sym = ordStep ? RES_SYM[ordStep.res] : '✦';
    const can = META.scrap >= CONT_COST;
    const ex = this.add.container(0, 0);
    if (!can) ex.add(this.add.text(0, -6 * D, `🔩 ${META.scrap}/${CONT_COST}`, { fontFamily: FONT, fontSize: Math.round(13 * D) + 'px', fontStyle: '700', color: '#8e97b8' }).setOrigin(0.5));
    let api;
    const give = makeButton(this, 0, can ? 6 * D : 26 * D, 120 * D, 36 * D, 'Bırak', BTN_BRASS, () => { sfx.tap(); api.close(); });
    give.label.setFontSize(Math.round(16 * D));
    ex.add(give);
    ex.add(noTimeBadge(this, 118 * D, can ? 6 * D : 26 * D, 26 * D));   // süre yıldızı gider
    api = alertCard(this, {
      title: 'Az kaldı!', depth: 120,
      art: (sc, s) => artWatch(sc, s, now / tgt, now, tgt),
      line: `${sym} ${miss} eksik`,
      primary: `Devam · 🔩 ${CONT_COST}`, style: can ? BTN_GO : { base: 0x3a4466, dark: 0x252d47, text: '#8e97b8' },
      extra: ex, extraH: can ? 48 * D : 68 * D,
      onPrimary: (close) => {
        if (META.scrap < CONT_COST) { sfx.bad(); return; }
        META.scrap -= CONT_COST; saveMeta();
        state.pressure = Math.min(state.pressure, 80);   // parayla alınmış patlama olmasın: kazan en fazla %80'e iner (ısı aynı)
        this.contGo = true; close();
      },
      onClose: () => {
        this.choice = null;
        if (this.contGo) { this.contGo = false; this.doCont(); }
        else this.endRound();
      },
    });
    this.choice = api.k;
    [440, 392].forEach((f, i) => setTimeout(() => beep(f, 0.12, 'triangle', 0.15), i * 110)); buzz(20);
  }
  // kronometre üst bardaki ⏱ hapına uçar, süre 15'e sayar, oyun sürer
  doCont() {
    const tt = this.timeText, W = this.W;
    const ic = this.add.text(W / 2, this.H * 0.45, '⏱', { fontFamily: FONT, fontSize: Math.round(40 * D) + 'px' }).setOrigin(0.5).setDepth(130);
    this.tweens.add({ targets: ic, x: tt.x, y: tt.y, scale: 0.5, duration: 300, ease: 'Quad.in', onComplete: () => ic.destroy() });
    const o = { t: 0 };
    this.choice = ic;   // sayma bitene kadar oyun durur
    this.tweens.add({ targets: o, t: CONT_SECS, duration: 300, delay: 300, onUpdate: () => { state.time = o.t; this.updateHud(false); }, onComplete: () => {
      state.time = CONT_SECS; this.choice = null; beep(880, 0.08, 'triangle', 0.15);
      tt.setScale(1.3); this.tweens.add({ targets: tt, scale: 1, duration: 160 });
    } });
    sfx.pick();
  }
}
