import { hasEmoji, icon as uiIcon, iconText } from '../ui';
import Phaser from 'phaser';
import { SET, beep, buzz, sfx } from '../audio';
import { ALERT_SYM, MACHINES } from '../data/machines';
import { assetImage } from '../assets';
import { GRADES, MG_TEXT, RULES } from '../data/rules';
import { GW, META, PW, saveMeta, state } from '../state';
import { C, D, FONT, PAL, ROWS, FS } from '../theme';
// Renk körü: Mükemmel bölgesine noktalı desen
function dots(g, x, y, w, h) { const r = Math.max(1.2 * D, Math.min(w, h) * 0.12); g.fillStyle(0x0b0f1c, 0.75); for (let yy = y + r * 2; yy < y + h - r; yy += r * 3.2) for (let xx = x + r * 2; xx < x + w - r; xx += r * 3.2) g.fillCircle(xx, yy, r); }

// Build sahnesinin bir parçası: yöntemler sahneye eklenir (bkz. scene/Build.ts)
export class MinigamePart {
  [key: string]: any;

  // =====================================================================
  // BAKIM VE MİNİ OYUNLAR
  // =====================================================================
  setAlert(v, kind) {
    if (v.alert) { v.alert.destroy(); v.alert = null; }
    if (!kind) return;
    const s = this.cell;
    const a = this.add.container(v.x + s * 0.3, v.y - s * 0.36).setDepth(45);
    const g = this.add.graphics();
    // balon makinenin renginde ve simgesiyle: hangi mini oyunun geleceği belli olur
    const col = MACHINES[v.type].color, R = s * 0.19, broken = kind === 'broken';
    g.fillStyle(0x000000, 0.35).fillCircle(0, 2 * D, R);
    g.fillStyle(broken ? 0xe0564a : 0xffc23d, 1).fillCircle(0, 0, R);
    g.fillStyle(col, 1).fillCircle(0, 0, R * 0.74);
    g.lineStyle(2 * D, 0x2a1405, 1).strokeCircle(0, 0, R);
    const t = uiIcon(this, ALERT_SYM[v.type], s * 0.24);
    const tag = this.add.text(R * 0.75, -R * 0.75, broken ? '✕' : '!', { fontFamily: FONT, fontSize: Math.round(s * 0.17) + 'px', fontStyle: '700', color: '#ffffff', stroke: broken ? '#7a1a12' : '#7a4a05', strokeThickness: 4 * D }).setOrigin(0.5);
    a.add([g, t, tag]);
    this.tweens.add({ targets: a, y: a.y - s * 0.06, duration: kind === 'broken' ? 180 : 320, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    v.alert = a;
  }

  speedOf(v, i) {
    if (v.svc === 'broken') return 0;
    let m = 1;
    if (this.hasRingNear(i)) m *= RULES.ringSpeed;
    m *= 1 + RULES.nbSpeed * this.sameNb(i, v.type);   // aynı türden komşular hızlandırır
    if (v.type === 'crank' && this.tileAt(i) === 'main') m *= RULES.tileMain;   // ⚡ ana hat
    if (state.eng === 'tuccar') m *= 0.85;
    if (v.boost && state.time > v.boost.until) m *= v.boost.mult; // süre geri sayıyor: time > until iken aktif
    return m;
  }

  // tek kelimelik uyarı: ızgaranın ortasında büyür, kısa durur, kaybolur (cümle yok)
  // tek kelimelik uyarı: ilgili makinenin hemen üstünde (at = kare) ya da hedef çubuğu ile ızgara
  // arasında; en fazla 0,8 sn görünür, dokunulan alanı kapatmaz (dokunmayı da engellemez)
  popWord(word, color = '#ffe3a8', stroke = '#7a1a12', ms = 800, at = -1) {
    ms = Math.min(ms, 800);
    let cx = this.W / 2, cy = (this.bar.y + this.bar.h + this.gy) / 2, size = Math.min(this.W * 0.075, 30 * D);
    if (at >= 0) { const c = this.cellCenter(at); cx = Phaser.Math.Clamp(c.x, this.W * 0.2, this.W * 0.8); cy = c.y - this.cell * 0.62; size = Math.min(this.cell * 0.3, 24 * D); }
    if (this.popW) { this.popW.destroy(); this.popW = null; }
    // emoji varsa çizilmiş ikonla (cihazdan bağımsız); vurgu boyu en fazla 34D
    size = Math.min(size, FS.pop);
    const t: any = hasEmoji(word) ? iconText(this, cx, cy, word, size, color, { stroke, strokeThickness: 6 * D }).setDepth(105).setScale(0.3) : this.add.text(cx, cy, word, { fontFamily: FONT, fontSize: Math.round(size) + 'px', fontStyle: '700', color, stroke, strokeThickness: 6 * D }).setOrigin(0.5).setDepth(105).setScale(0.3);
    this.popW = t;
    this.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.out' });
    this.tweens.add({ targets: t, alpha: 0, y: cy - 14 * D, delay: ms - 200, duration: 200, onComplete: () => { t.destroy(); if (this.popW === t) this.popW = null; } });
  }
  flashTip(title, body, accent, ms, done) {
    this.setBanner(title, body, accent);
    this.infoUntil = this.time.now + ms;
    if (done) this.time.delayedCall(ms, done);
  }

  // ---------- mini oyun paneli ----------
  openMinigame(i) {
    if (this.mg) return;
    const v = this.cells[i];
    const W = this.W, s = this.cell;
    // panel her levelde aynı boyda ve her zaman makinenin ÜSTÜNDE (ok aşağı). Normalde HUD'un 8D altında;
    // makine yüksekteyse yukarı kayar, gerekirse HUD'un üstüne biner (mini oyun ~1 sn).
    const pw = W - this.pad * 2, ph = Math.min(290 * D, this.H * 0.34);
    const mc = this.cellCenter(i), cellTop = mc.y - s / 2;
    const hudBottom = Math.max(this.bar.y + this.bar.h, this.fac ? this.fac.y + this.fac.h : 0) + 8 * D;
    let py = Phaser.Math.Clamp(cellTop - 8 * D - ph, 8 * D, hudBottom);
    // yedek: en üstte bile hücreyi örtüyorsa tepsinin üstüne al
    if (py + ph > cellTop) py = Math.max(8 * D, this.trayTop - ph - 8 * D);
    // panelin dışındaki ızgaraya hafif karartma; seçili makine üstte kalır
    const gw = s * this.gcols, gh = s * this.grows;
    const dim = this.add.rectangle(this.gx, this.gy, gw, gh, 0x000000, 0.25).setOrigin(0).setDepth(79).setAlpha(0);
    this.tweens.add({ targets: dim, alpha: 1, duration: 120 });
    const vDepth = v.depth; v.setDepth(79.5);
    const panel = this.add.container(this.pad, py).setDepth(80);
    const g = this.add.graphics();
    const m = MACHINES[v.type];
    // ok ucu makineye
    const tipX = mc.x - this.pad, up = mc.y < py, covers = mc.y + s * 0.4 > py && mc.y - s * 0.4 < py + ph;
    g.fillStyle(0x2a3456, 1);
    if (covers) { /* panel makinenin üstünde: ok yok */ }
    else if (up) g.fillTriangle(tipX - 14 * D, 2, tipX + 14 * D, 2, tipX, -14 * D);
    else g.fillTriangle(tipX - 14 * D, ph - 2, tipX + 14 * D, ph - 2, tipX, ph + 14 * D);
    g.fillStyle(0x000000, 0.4).fillRoundedRect(0, 6 * D, pw, ph, 20 * D);
    g.fillStyle(0x232c4a, 1).fillRoundedRect(0, 0, pw, ph, 20 * D);
    g.lineStyle(3 * D, 0x2a3456, 1).strokeRoundedRect(0, 0, pw, ph, 20 * D);
    g.lineStyle(2 * D, m.color, 0.9).strokeRoundedRect(3 * D, 3 * D, pw - 6 * D, ph - 6 * D, 17 * D);
    const title = this.add.text(16 * D, 20 * D, MG_TEXT[v.type], { fontFamily: FONT, fontSize: Math.round(Math.min(W * 0.042, 17 * D)) + 'px', fontStyle: '700', color: '#ffe3a8' }).setOrigin(0, 0.5);
    const timer = this.add.graphics();
    if (title.width > pw - 200 * D) title.setScale((pw - 200 * D) / title.width);
    if (SET.left) title.setOrigin(1, 0.5).setX(pw - 16 * D);   // Solak: başlık sağda, süre ve kazan solda
    panel.add([g, title, timer]);
    const mg: any = {
      i, v, type: v.type, panel, pw, ph, timer, t: 0, limit: RULES.mgTime * (SET.easy ? 1.5 : 1), done: false, dim, vDepth,
      cx: pw / 2, cy: ph * 0.58, gfx: this.add.graphics(), parts: {},
      local: (p) => ({ x: p.x - this.pad, y: p.y - py }),
    };
    panel.add(mg.gfx);
    // panel HUD'u örtüyorsa kazanın yüzdesi / patlama geri sayımı başlıkta küçük rozet olarak
    if (py < hudBottom) {
      const bg = this.add.graphics(), bt = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5);
      const bk = this.add.container(0, 20 * D, [bg, bt]);
      panel.add(bk);
      mg.pBadge = { bg, bt, bk, right: pw - 16 * D - pw * 0.3 - 8 * D, left: SET.left ? 16 * D + pw * 0.3 + 8 * D : null, key: '' };
      this.mgBadge(mg);
    }
    this.mg = mg;
    panel.setScale(0.85).setAlpha(0);
    this.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 120, ease: 'Back.easeOut' });
    sfx.pick();
    this['mgInit_' + v.type](mg);
    // alt yazı sadece ilk 2 seferde (sadelik)
    META.mgHint = META.mgHint || {};
    if (mg.hint && (META.mgHint[v.type] || 0) >= 2) mg.hint.setVisible(false);
    META.mgHint[v.type] = (META.mgHint[v.type] || 0) + 1; saveMeta();
  }

  closeMinigame(grade) {
    const mg = this.mg; if (!mg || mg.done) return;
    mg.done = true;
    ((window as any).__grades = (window as any).__grades || []).push(mg.type + ':' + grade + '@' + mg.t.toFixed(2));
    const v = mg.v, i = mg.i;
    if (state.task) { state.task.repairs++; if (grade === 'perfect') state.task.perfect++; }
    if (grade === 'perfect') this.pushRival();
    state.serviceTaught = true;
    // sonuç
    const R = GRADES[grade];
    const c = this.cellCenter(i);
    const pop = this.add.text(c.x, c.y - 12 * D, R.label, {
      fontFamily: FONT, fontSize: Math.round(Math.min(this.W * 0.09, (grade === 'perfect' ? 34 : 28) * D)) + 'px', fontStyle: '700', color: R.color,
      stroke: '#0b0f1c', strokeThickness: 5 * D,
    }).setOrigin(0.5).setDepth(90).setScale(0.4);
    this.tweens.add({ targets: pop, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: pop, y: pop.y - 40 * D, alpha: 0, delay: 650, duration: 400, onComplete: () => pop.destroy() });
    if (grade === 'perfect') {
      [784, 988, 1318].forEach((f, k) => setTimeout(() => beep(f, 0.09, 'triangle', 0.2), k * 60));
      buzz([15, 30, 25]); this.cameras.main.shake(90, 0.005);
      this.sparks.explode(13, c.x, c.y);
      if (v.scene) this.pulse(v, 1.14, 80);   // Mükemmel: daha güçlü vuruş (160 ms)
    } else if (grade === 'good') { beep(660, 0.1, 'triangle', 0.18); buzz(15); this.sparks.explode(5, c.x, c.y); }
    else { beep(200, 0.15, 'sawtooth', 0.1); buzz([10, 30, 10]); }

    // bakım ısıyı düşürür: Mükemmel tamamen soğutur
    state.heat[i] = Math.min(state.heat[i] || 0, RULES.afterGrade[grade]);
    v.svc = 'ok'; this.setAlert(v, null);
    const applyBoost = (target) => { if (R.mult > 1) target.boost = { mult: R.mult, until: state.time - R.secs }; };
    if (v.type === 'fan') {
      // fan: 2x2 alanındaki makineleri hızlandırır
      this.fanArea(i).forEach(j => {
        const n = this.cells[j];
        if (n && j !== i && R.mult > 1) { applyBoost(n); const nc = this.cellCenter(j); this.sparks.explode(4, nc.x, nc.y); }
      });
    } else applyBoost(v);

    const panel = mg.panel;
    this.tweens.add({ targets: panel, alpha: 0, scale: 0.9, duration: 140, delay: 120, onComplete: () => panel.destroy() });
    this.mgCleanup(mg, true);
    this.mg = null;
  }

  // karartmayı kaldır, makinenin katmanını geri ver
  mgCleanup(mg, fade = false) {
    if (!mg) return;
    if (mg.v && mg.v.scene) mg.v.setDepth(mg.vDepth);
    const d = mg.dim; if (!d || !d.scene) return;
    if (fade) this.tweens.add({ targets: d, alpha: 0, duration: 140, delay: 120, onComplete: () => d.destroy() });
    else d.destroy();
  }

  mgBadge(mg) {
    const b = mg.pBadge; if (!b) return;
    const p = Math.floor(state.pressure || 0), cd = p >= 100 && this.lastCount != null;
    const key = cd ? `⚠ ${this.lastCount}` : `%${p}`;
    if (key === b.key) return;
    const first = !b.key; b.key = key;
    b.bt.setText(key).setColor(cd ? '#ffffff' : p > 85 ? '#ff8a7c' : p > 65 ? '#ffb36b' : '#7cc8ff');
    const h = 24 * D, w = Math.max(52 * D, b.bt.width + 16 * D), x = b.left != null ? b.left : b.right - w;
    b.bk.setX(x + w / 2);
    b.bg.clear().fillStyle(cd ? 0xe0564a : 0x0b0f1c, cd ? 1 : 0.85).fillRoundedRect(-w / 2, -h / 2, w, h, 12 * D);
    if (!first) { this.tweens.killTweensOf(b.bk); b.bk.setScale(1.15); this.tweens.add({ targets: b.bk, scale: 1, duration: 120 }); }
  }

  mgUpdate(dt) {
    const mg = this.mg; if (!mg) return;
    mg.t += dt;
    this.mgBadge(mg);
    const f = Math.max(0, 1 - mg.t / mg.limit);
    const tg = mg.timer; tg.clear();
    const tx = SET.left ? 16 * D : mg.pw - 16 * D - mg.pw * 0.3;
    tg.fillStyle(0x0b0f1c, 1).fillRoundedRect(tx, 14 * D, mg.pw * 0.3, 10 * D, 5 * D);
    tg.fillStyle(f > 0.35 ? PAL.good : PAL.bad, 1).fillRoundedRect(tx, 14 * D, Math.max(10 * D, mg.pw * 0.3 * f), 10 * D, 5 * D);
    this['mgStep_' + mg.type](mg, dt);
    if (this.mg === mg && mg.t >= mg.limit) this.closeMinigame('bad');
  }
  grade(mg, perfectT, goodT) { return mg.t <= perfectT ? 'perfect' : mg.t <= goodT ? 'good' : 'bad'; }

  // --- Krank: dönen çarka bıçak fırlat, yeşil hedef alttayken dokun ---
  mgInit_crank(mg) {
    mg.R = Math.min(mg.ph * 0.21, mg.pw * 0.22);
    mg.wx = mg.cx; mg.wy = mg.ph * 0.43;
    mg.dir = Math.random() < 0.5 ? 1 : -1;
    mg.zoneRel = Phaser.Math.FloatBetween(0, Math.PI * 2);    // hedefin çark üzerindeki yeri
    mg.wa = Math.PI / 2 - mg.zoneRel + Math.PI;               // hedef üstten başlar
    mg.base = Math.PI * 2 / 1.4; mg.phase = Phaser.Math.FloatBetween(0, 6);
    mg.thrown = false; mg.kt = 0; mg.hit = false;
    mg.wheel = assetImage(this, 'mg_wheel', mg.R * 2.04); if (mg.wheel) mg.panel.addAt(mg.wheel.setPosition(mg.wx, mg.wy), mg.panel.getIndex(mg.gfx));
    mg.bolt = assetImage(this, 'mg_bolt', mg.R * 0.95); if (mg.bolt) mg.panel.add(mg.bolt.setOrigin(0.5, 0.98).setPosition(mg.wx, mg.wy + mg.R * 1.75).setRotation(Math.PI));   // cıvatanın ucu (altta) = (0,0)
    mg.kStart = mg.wy + mg.R * 1.75;                           // bıçak ucu başlangıçta
    mg.hint = this.add.text(16 * D, mg.ph - 18 * D, 'Yeşil alta gelince fırlat', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', color: C.dim }).setOrigin(0, 0.5);
    mg.panel.add(mg.hint);
  }
  drawKnife(g, tx, ty, a, R) {
    // a: uçtan sapa doğru yön
    const bolt = this.mg && this.mg.bolt;
    if (bolt) { bolt.setPosition(tx, ty).setRotation(a + Math.PI / 2); return; }
    const c = Math.cos(a), s = Math.sin(a), px = -s, py = c;
    const Lb = R * 0.62, Lh = R * 0.42, w = R * 0.13;
    const bx = tx + c * Lb, by = ty + s * Lb;
    g.fillStyle(0xdfe6f5, 1).fillTriangle(tx, ty, bx + px * w, by + py * w, bx - px * w, by - py * w);
    g.fillStyle(0x9aa6c2, 1).fillTriangle(tx, ty, bx, by, bx - px * w, by - py * w);
    g.lineStyle(w * 1.1, C.brass, 1).lineBetween(bx + px * w * 1.6, by + py * w * 1.6, bx - px * w * 1.6, by - py * w * 1.6);
    g.lineStyle(w * 1.3, C.copperDark, 1).lineBetween(bx, by, bx + c * Lh, by + s * Lh);
    g.fillStyle(C.copper, 1).fillCircle(bx + c * Lh, by + s * Lh, w * 0.8);
  }
  mgStep_crank(mg, dt) {
    if (!mg.hit) mg.wa += mg.dir * mg.base * (1 + 0.45 * Math.sin(mg.t * 3.2 + mg.phase)) * dt;
    const g = mg.gfx, R = mg.R, x = mg.wx, y = mg.wy;
    g.clear();
    // çark: görsel varsa dönen ahşap hedef, yoksa kod çizimi
    if (mg.wheel) mg.wheel.setPosition(x, y).setRotation(mg.wa);
    else {
    g.fillStyle(C.brassDark, 1).fillCircle(x, y + 4 * D, R);
    g.fillStyle(C.brass, 1).fillCircle(x, y, R);
    g.fillStyle(0x10162a, 1).fillCircle(x, y, R * 0.8);
    for (let k = 0; k < 6; k++) { const a = mg.wa + k * Math.PI / 3; g.lineStyle(R * 0.08, C.copperDark, 1).lineBetween(x, y, x + Math.cos(a) * R * 0.78, y + Math.sin(a) * R * 0.78); }
    g.fillStyle(C.copper, 1).fillCircle(x, y, R * 0.18);
    }
    // hedef (geniş koyu yeşil: iyi, dar açık yeşil: mükemmel)
    const z = mg.wa + mg.zoneRel;
    const arc = (half, col) => { g.lineStyle(R * 0.2, col, 1); g.beginPath(); g.arc(x, y, R * 0.9, z - half, z + half, false); g.strokePath(); };
    arc(0.42 * GW(), PAL.goodDark); arc(0.16 * PW(), PAL.goodLight);
    if (PAL.cb) for (let a = -0.16 * PW(); a <= 0.16 * PW() + 1e-6; a += 0.08) g.fillStyle(0x0b0f1c, 0.8).fillCircle(x + Math.cos(z + a) * R * 0.9, y + Math.sin(z + a) * R * 0.9, R * 0.035);   // Mükemmel: noktalı
    // alttaki nişan işareti
    g.fillStyle(0xffffff, 0.5).fillTriangle(x - 7 * D, y + R + 8 * D, x + 7 * D, y + R + 8 * D, x, y + R + 1 * D);
    // bıçak
    if (mg.hit) {
      const a = mg.wa + mg.knRel, tx = x + Math.cos(a) * R * 0.82, ty = y + Math.sin(a) * R * 0.82;
      this.drawKnife(g, tx, ty, a, R);
    } else {
      if (mg.thrown) mg.kt = Math.min(1, mg.kt + dt / 0.09);
      const ty = Phaser.Math.Linear(mg.kStart, y + R * 0.82, mg.kt);
      this.drawKnife(g, x, ty, Math.PI / 2, R);
      if (mg.kt >= 1) {
        mg.hit = true; mg.knRel = Math.PI / 2 - mg.wa;
        const d = Math.abs(Phaser.Math.Angle.Wrap(Math.PI / 2 - z));
        const gr = d < 0.16 * PW() ? 'perfect' : d < 0.42 * GW() ? 'good' : 'bad';
        beep(gr === 'bad' ? 160 : 520, 0.07, 'square', 0.18); buzz(20);
        this.cameras.main.shake(70, 0.004);
        this.time.delayedCall(220, () => { if (this.mg === mg) this.closeMinigame(gr); });
      }
    }
  }
  mgDown_crank(mg) {
    if (mg.thrown) return;
    mg.thrown = true; beep(1200, 0.04, 'triangle', 0.1);
  }

  // --- Pres: ritim çubuğu ---
  mgInit_press(mg) {
    mg.bw = mg.pw * 0.8; mg.bx = (mg.pw - mg.bw) / 2; mg.bh = Math.min(44 * D, mg.ph * 0.2);
    mg.zone = Phaser.Math.FloatBetween(0.28, 0.72);
    mg.speed = 1 / 1.1; mg.pos = 0;
    mg.hint = this.add.text(mg.cx, mg.ph - 18 * D, PAL.cb ? 'İbre mavi bölgedeyken dokun' : 'İbre yeşil bölgedeyken dokun', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', color: C.dim }).setOrigin(0.5);
    mg.panel.add(mg.hint);
  }
  mgStep_press(mg) {
    mg.pos = (Math.sin(mg.t * Math.PI * 2 * mg.speed - Math.PI / 2) + 1) / 2;
    const g = mg.gfx, y = mg.cy - mg.bh / 2;
    g.clear();
    g.fillStyle(0x0b0f1c, 1).fillRoundedRect(mg.bx, y, mg.bw, mg.bh, mg.bh * 0.3);
    g.fillStyle(PAL.goodDark, 1).fillRect(mg.bx + mg.bw * (mg.zone - 0.12 * GW()), y + 4 * D, mg.bw * 0.24 * GW(), mg.bh - 8 * D);
    g.fillStyle(PAL.goodLight, 1).fillRect(mg.bx + mg.bw * (mg.zone - 0.045 * PW()), y + 4 * D, mg.bw * 0.09 * PW(), mg.bh - 8 * D);
    if (PAL.cb) dots(g, mg.bx + mg.bw * (mg.zone - 0.045 * PW()), y + 4 * D, mg.bw * 0.09 * PW(), mg.bh - 8 * D);
    const nx = mg.bx + mg.bw * mg.pos;
    g.fillStyle(0xffd84a, 1).fillTriangle(nx - 10 * D, y - 14 * D, nx + 10 * D, y - 14 * D, nx, y + 2 * D);
    g.fillStyle(0xffffff, 1).fillRect(nx - 2 * D, y, 4 * D, mg.bh);
  }
  mgDown_press(mg) {
    const d = Math.abs(mg.pos - mg.zone);
    this.closeMinigame(d < 0.045 * PW() ? 'perfect' : d < 0.12 * GW() ? 'good' : 'bad');
  }

  // --- Basıcı: elmas düşerken kayan kalıbı tam altında durdur (tek dokunuş) ---
  mgInit_mint(mg) {
    mg.floor = mg.ph * 0.7; mg.dy0 = 50 * D;
    mg.fx = mg.cx + Phaser.Math.FloatBetween(-0.22, 0.22) * mg.pw;   // elmasın düştüğü yer
    mg.mw = Math.min(100 * D, mg.pw * 0.28);
    mg.A = mg.pw * 0.28; mg.om = Math.PI * 2 / 1.4; mg.ph0 = Phaser.Math.FloatBetween(0, 6);
    mg.T = 1.2; mg.gv = 2 * (mg.floor - mg.dy0) / (mg.T * mg.T);
    mg.mold = assetImage(this, 'mg_mold', mg.mw); if (mg.mold) { mg.mold.setDisplaySize(mg.mw, mg.mw * 0.56); mg.panel.addAt(mg.mold.setPosition(mg.cx, mg.floor + mg.mw * 0.23), mg.panel.getIndex(mg.gfx)); }
    mg.locked = false; mg.landed = false; mg.mx = mg.cx;
    mg.hint = this.add.text(16 * D, mg.ph - 18 * D, 'Kalıp elmasın altına gelince dokun', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', color: C.dim }).setOrigin(0, 0.5);
    mg.panel.add(mg.hint);
  }
  drawGem(g, x, y, r, a = 1) {
    g.fillStyle(0x1f8a93, a).fillTriangle(x - r, y - r * 0.25, x + r, y - r * 0.25, x, y + r);
    g.fillStyle(0x8ff0f5, a).fillTriangle(x - r, y - r * 0.25, x, y - r * 0.25, x, y + r);
    g.fillStyle(0xc9fbff, a).fillTriangle(x - r * 0.55, y - r * 0.7, x + r * 0.55, y - r * 0.7, x, y - r * 0.25);
    g.fillStyle(0x4fd6e0, a).fillTriangle(x - r, y - r * 0.25, x - r * 0.55, y - r * 0.7, x, y - r * 0.25).fillTriangle(x + r, y - r * 0.25, x + r * 0.55, y - r * 0.7, x, y - r * 0.25);
  }
  mgStep_mint(mg) {
    if (!mg.locked) mg.mx = mg.cx + Math.sin(mg.t * mg.om + mg.ph0) * mg.A;
    const t = Math.min(mg.t, mg.T);
    const gy = mg.dy0 + 0.5 * mg.gv * t * t;
    const g = mg.gfx, r = 14 * D, my = mg.floor + r * 0.4;
    g.clear();
    // ray
    g.fillStyle(0x0b0f1c, 1).fillRoundedRect(mg.cx - mg.A - mg.mw / 2, mg.mold ? my + mg.mw * 0.45 : my + r * 0.9, mg.A * 2 + mg.mw, 8 * D, 4 * D);
    // düşüş çizgisi
    g.fillStyle(0xffffff, 0.08).fillRect(mg.fx - 1 * D, mg.dy0, 2 * D, mg.floor - mg.dy0);
    // kalıp: görsel varsa pirinç kalıp, üstünde yeşil bölgeler
    const x0 = mg.mx - mg.mw / 2;
    if (mg.mold) mg.mold.setPosition(mg.mx, my + mg.mw * 0.17).setTint(mg.locked ? 0xffffff : 0xe6dccb);
    else {
    g.fillStyle(C.copperDark, 1).fillRoundedRect(x0, my - r * 0.9 + 3 * D, mg.mw, r * 1.8, 8 * D);
    g.fillStyle(mg.locked ? C.copperHi : C.copper, 1).fillRoundedRect(x0, my - r * 0.9, mg.mw, r * 1.8, 8 * D);
    g.fillStyle(0x10162a, 1).fillRoundedRect(mg.mx - mg.mw * 0.3, my - r * 0.6, mg.mw * 0.6, r * 1.1, 5 * D);
    }
    g.fillStyle(PAL.goodDark, 1).fillRect(mg.mx - mg.mw * 0.28 * GW(), my - r * 0.75, mg.mw * 0.56 * GW(), 4 * D);
    g.fillStyle(PAL.goodLight, 1).fillRect(mg.mx - mg.mw * 0.09 * PW(), my - r * 0.75, mg.mw * 0.18 * PW(), 4 * D);
    // elmas
    if (!mg.landed) {
      this.drawGem(g, mg.fx, gy, r);
      if (mg.t >= mg.T) {
        mg.landed = true;
        const d = mg.locked ? Math.abs(mg.fx - mg.mx) / (mg.mw / 2) : 9;
        const gr = d < 0.3 * PW() ? 'perfect' : d < 0.8 * GW() ? 'good' : 'bad';
        beep(gr === 'bad' ? 150 : 700, 0.08, gr === 'bad' ? 'sawtooth' : 'triangle', 0.18); buzz(20);
        mg.result = gr;
        this.time.delayedCall(220, () => { if (this.mg === mg) this.closeMinigame(gr); });
      }
    } else if (mg.result !== 'bad') this.drawGem(g, mg.fx, mg.floor, r);
    else { this.drawGem(g, mg.fx - r * 0.6, mg.floor + r * 0.3, r * 0.45, 0.7); this.drawGem(g, mg.fx + r * 0.7, mg.floor + r * 0.4, r * 0.4, 0.7); }
  }
  mgDown_mint(mg) {
    if (mg.locked || mg.landed) return;
    mg.locked = true; beep(420, 0.05, 'square', 0.15);
  }

  // --- Fan: 5 hızlı dokunuş ---
  mgInit_fan(mg) {
    mg.taps = 0; mg.need = 5; mg.spin = 0; mg.rot = 0;
    mg.hint = this.add.text(mg.cx, mg.ph - 18 * D, 'Hızlıca 5 kez dokun', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', color: C.dim }).setOrigin(0.5);
    mg.panel.add(mg.hint);
  }
  mgStep_fan(mg, dt) {
    mg.spin = Math.max(0, mg.spin - dt * 6); mg.rot += (1 + mg.spin * 3) * dt * 4;
    const g = mg.gfx, R = Math.min(mg.ph * 0.3, mg.pw * 0.25);
    g.clear();
    g.fillStyle(C.brassDark, 1).fillCircle(mg.cx, mg.cy + 3 * D, R);
    g.fillStyle(C.brass, 1).fillCircle(mg.cx, mg.cy, R);
    g.fillStyle(0x10162a, 1).fillCircle(mg.cx, mg.cy, R * 0.86);
    for (let k = 0; k < 4; k++) {
      const a = mg.rot + k * Math.PI / 2;
      g.fillStyle(0x8fb4ff, 1).fillTriangle(mg.cx, mg.cy, mg.cx + Math.cos(a - 0.35) * R * 0.78, mg.cy + Math.sin(a - 0.35) * R * 0.78, mg.cx + Math.cos(a + 0.45) * R * 0.78, mg.cy + Math.sin(a + 0.45) * R * 0.78);
    }
    g.fillStyle(C.brass, 1).fillCircle(mg.cx, mg.cy, R * 0.16);
    // dokunuş noktaları
    for (let k = 0; k < mg.need; k++) {
      const x = mg.cx + (k - (mg.need - 1) / 2) * 22 * D, y = mg.cy + R + 18 * D;
      g.fillStyle(k < mg.taps ? 0x8fb4ff : 0x2a3456, 1).fillCircle(x, y, 7 * D);
    }
  }
  mgDown_fan(mg) {
    mg.taps++; mg.spin = 1; beep(500 + mg.taps * 90, 0.05, 'square', 0.12); buzz(8);
    if (mg.taps >= mg.need) this.closeMinigame(this.grade(mg, 1.1 * PW(), 1.9 * GW()));
  }

  flowEnergy(from, to) {
    // Krank'tan bu makineye uçan ⚡
    const f = this.cellCenter(from), tc = this.cellCenter(to);
    const bolt = this.add.text(f.x, f.y, '⚡', { fontFamily: FONT, fontSize: Math.round(this.cell * 0.24) + 'px', color: '#4fd6e0', stroke: '#0b0f1c', strokeThickness: 3 * D }).setOrigin(0.5).setDepth(55);
    this.tweens.add({ targets: bolt, x: tc.x, y: tc.y, duration: 320, ease: 'Sine.easeIn', onComplete: () => {
      bolt.destroy();
      this.sparks.explode(2, tc.x, tc.y);
    } });
  }

}
