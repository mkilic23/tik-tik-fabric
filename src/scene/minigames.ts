import { fit, hasEmoji, icon as uiIcon, iconText, pill as uiPill } from '../ui';
import Phaser from 'phaser';
import { SET, buzz, sfx } from '../audio';
import { ALERT_SYM, MACHINES } from '../data/machines';
import { assetImage } from '../assets';
import { GRADES, MG_TEXT, RULES } from '../data/rules';
import { GW, META, PW, saveMeta, state } from '../state';
import { C, D, FONT, PAL, ROWS, FS, UI } from '../theme';
import { yazi } from '../dil';
import { hintPill, lamp, panelStyle, pressBelt, stampStar, steelPanel, titlePlate } from './mgpanel';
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
    if (at >= 0) { const half = (t.tw || t.width) / 2, l = this.gx + half, r = this.gx + this.gcols * this.cell - half; t.x = l < r ? Phaser.Math.Clamp(this.cellCenter(at).x, l, r) : cx; }   // karenin ortasında, ızgaradan taşmadan
    if (at < 0) fit(t, this.W * 0.92, 2);
    this.popW = t;
    this.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.out' });
    this.tweens.add({ targets: t, alpha: 0, y: cy - 14 * D, delay: ms - 200, duration: 200, onComplete: () => { t.destroy(); if (this.popW === t) this.popW = null; } });
  }

  // ---------- mini oyun paneli ----------
  openMinigame(i) {
    if (this.mg || this.wrFly) return;   // 🔧 makineye uçarken (0,2 sn) yeni oyun açılmaz
    if (this.mgLast) { this.mgLast(); this.mgLast = null; }   // biten oyunun paneli hâlâ sönüyorsa hemen kalksın, oyuncu beklemesin
    if (this.waitTip && this.waitTip.scene) { this.waitTip.destroy(); META.waitN = (META.waitN || 0) + 1; META.waitSeen = META.waitN >= 3; saveMeta(); }   // okunmadan panel açıldı: ipucunu örtmesin, sonraki beklemede yine çıksın (toplam en fazla 3 kez)
    this.waitTip = null;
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
    const PS = panelStyle();
    // ok ucu makineye
    const tipX = mc.x - this.pad, up = mc.y < py, covers = mc.y + s * 0.4 > py && mc.y - s * 0.4 < py + ph;
    g.fillStyle(PS.edge, 1);
    if (covers) { /* panel makinenin üstünde: ok yok */ }
    else if (up) g.fillTriangle(tipX - 14 * D, 2, tipX + 14 * D, 2, tipX, -14 * D);
    else g.fillTriangle(tipX - 14 * D, ph - 2, tipX + 14 * D, ph - 2, tipX, ph + 14 * D);
    steelPanel(g, pw, ph, PS);
    const timer = this.add.graphics(), low = ph < 240 * D, tw = pw * 0.22, side = 22 * D;   // low: kısa ekranda başlık daha alçak
    const plH = low ? 30 * D : 36 * D, plY = low ? 8 * D : 12 * D;
    const covHud = py < hudBottom, dar = pw < 340 * D, capRoom = covHud && !dar ? Math.max(0, 130 * D - tw) : 0;   // panel HUD'u örterse süre ve kazan hapları başlığın yanına gelir; dar ekranda alt alta durur
    panel.add(g);
    titlePlate(this, panel, MG_TEXT[v.type], SET.left ? pw - side : side, plY, plH, pw - side * 2 - tw - 12 * D - capRoom, SET.left);   // Solak: başlık sağda, süre ve kazan solda
    panel.add(timer);
    const mg: any = {
      i, v, type: v.type, panel, pw, ph, timer, t: 0, limit: RULES.mgTime * (SET.easy ? 1.5 : 1), done: false, dim, vDepth, low,
      tm: { x: SET.left ? side : pw - side - tw, y: low ? 10 * D : 14 * D, w: tw },
      cx: pw / 2, cy: ph * 0.58, gfx: this.add.graphics(), parts: {},
      local: (p) => ({ x: p.x - this.pad, y: p.y - py }),
    };
    panel.add(mg.gfx);
    // panel HUD'u örtüyorsa kazanın yüzdesi / patlama geri sayımı süre çubuğunun altında küçük rozet olarak
    if (covHud) {
      const bg = this.add.graphics(), bt = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0.5);
      const bk = this.add.container(0, mg.tm.y + 27 * D, [bg, bt]);
      panel.add(bk);
      mg.pBadge = { bg, bt, bk, right: mg.tm.x + tw, left: SET.left ? mg.tm.x : null, key: '' };
      const tg = this.add.graphics(), tt = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0, 0.5), tk = this.add.container(0, bk.y + (dar ? 28 * D : 0), [tg, uiIcon(this, 'clock', 16 * D), tt]);
      panel.add(tk); mg.tBadge = { dar, tg, tt, tk, sec: -1, w: 0 };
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

  // tool: anahtar gibi araçların sonucu ustadan etkilenmez
  closeMinigame(grade, tool = false) {
    const mg = this.mg; if (!mg || mg.done) return;
    if (!tool) grade = this.crewGrade(grade);
    mg.done = true;
    ((window as any).__grades = (window as any).__grades || []).push(mg.type + ':' + grade + '@' + mg.t.toFixed(2));
    const v = mg.v, i = mg.i;
    state.serviceTaught = true;
    // sonuç
    const R = GRADES[grade];
    const c = this.cellCenter(i);
    const pop = this.add.text(c.x, c.y - 12 * D, R.label, {
      fontFamily: FONT, fontSize: Math.round(Math.min(this.W * 0.09, (grade === 'perfect' ? 34 : 28) * D)) + 'px', fontStyle: '700', color: R.color,
      stroke: '#0b0f1c', strokeThickness: 5 * D,
    }).setOrigin(0.5).setDepth(90).setScale(0.4);
    pop.x = Phaser.Math.Clamp(c.x, pop.width / 2 + 8 * D, this.W - pop.width / 2 - 8 * D);   // kenardaki makinede ekrandan taşmasın
    this.tweens.add({ targets: pop, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: pop, y: pop.y - 40 * D, alpha: 0, delay: 650, duration: 400, onComplete: () => pop.destroy() });
    if (grade === 'perfect') {
      sfx.perfect();
      buzz([15, 30, 25]); this.cameras.main.shake(90, 0.005);
      this.sparks.explode(13, c.x, c.y);
      if (v.scene) this.pulse(v, 1.14, 80);   // Mükemmel: daha güçlü vuruş (160 ms)
    } else if (grade === 'good') { sfx.good(); buzz(15); this.sparks.explode(5, c.x, c.y); }
    else { sfx.fail(); buzz([10, 30, 10]); }

    { const gem = this.crew().gem?.[grade], had = state.res.money;
      this.applyGrade(i, grade); this.setAlert(v, null);
      if (gem) this.gemPop(c, state.res.money - had); }
    if (v.type === 'fan' && R.mult > 1) this.fanArea(i).forEach(j => { if (this.cells[j] && j !== i) { const nc = this.cellCenter(j); this.sparks.explode(4, nc.x, nc.y); } });

    // sonuç hemen işlendi; panel yalnız görüntü olarak kısa süre kalır (Pres'in vuruşu, Fan'ın rüzgârı görünsün)
    const panel = mg.panel, end = mg.gfx && this['mgEnd_' + mg.type], wait = end ? end.call(this, mg, grade) : 120;
    this.tweens.add({ targets: panel, alpha: 0, scale: 0.9, duration: 140, delay: wait, onComplete: () => panel.destroy() });
    this.mgCleanup(mg, true, wait);
    this.mgLast = () => { [panel, mg.dim].forEach(o => { if (o && o.scene) { this.tweens.killTweensOf(o); o.destroy(); } }); };
    this.mg = null;
  }

  // Atölye kedisi: tamirden gelen ya da giden 💎 (sonuç yazısının altında)
  gemPop(c, n) {
    if (!n) return;
    const p = uiPill(this, c.x, c.y + 26 * D, 'gem', n > 0 ? `+${n}` : `−${-n}`, { h: 28 * D, size: FS.s, alpha: 1 }).setDepth(90);
    this.tweens.add({ targets: p, y: p.y - 26 * D, alpha: 0, delay: 600, duration: 400, onComplete: () => p.destroy() });
  }

  // karartmayı kaldır, makinenin katmanını geri ver
  mgCleanup(mg, fade = false, wait = 120) {
    if (!mg) return;
    if (mg.v && mg.v.scene) mg.v.setDepth(mg.vDepth);
    const d = mg.dim; if (!d || !d.scene) return;
    if (fade) this.tweens.add({ targets: d, alpha: 0, duration: 140, delay: wait, onComplete: () => d.destroy() });
    else d.destroy();
  }

  // kalan süre hapı: kazan hapının yanında; son 10 saniyede kırmızı ve her saniye bir kez büyür
  mgTime(mg) {
    const t = mg.tBadge, b = mg.pBadge, sec = Math.max(0, Math.ceil(state.time)), hot = sec <= 10;
    if (sec !== t.sec) {
      t.sec = sec; t.tt.setText(String(sec));
      const h = 24 * D, w = t.w = t.tt.width + 34 * D;
      t.tk.list[1].setX(-w / 2 + 15 * D); t.tt.setX(-w / 2 + 26 * D);
      t.tg.clear().fillStyle(hot ? PAL.bad : 0x0b0f1c, hot ? 1 : 0.85).fillRoundedRect(-w / 2, -h / 2, w, h, 12 * D);
      if (hot) { this.tweens.killTweensOf(t.tk); t.tk.setScale(1.08); this.tweens.add({ targets: t.tk, scale: 1, duration: 200 }); }
    }
    const yan = t.dar ? 0 : b.w + 6 * D;
    t.tk.setX(b.left != null ? b.left + yan + t.w / 2 : b.right - yan - t.w / 2);
  }
  mgBadge(mg) {
    const b = mg.pBadge; if (!b) return;
    this.mgPct(mg, b); this.mgTime(mg);
  }
  mgPct(mg, b) {
    const p = Math.floor(state.pressure || 0), cd = p >= 100 && this.lastCount != null;
    const key = cd ? `⚠ ${this.lastCount}` : yazi('sayi.yuzde', { n: p });
    if (key === b.key) return;
    const first = !b.key; b.key = key;
    b.bt.setText(key).setColor(cd ? '#ffffff' : p > 85 ? '#ff8a7c' : p > 65 ? '#ffb36b' : '#7cc8ff');
    const h = 24 * D, w = Math.max(52 * D, b.bt.width + 16 * D), x = b.left != null ? b.left : b.right - w;
    b.w = w; b.bk.setX(x + w / 2);
    b.bg.clear().fillStyle(cd ? 0xe0564a : 0x0b0f1c, cd ? 1 : 0.85).fillRoundedRect(-w / 2, -h / 2, w, h, 12 * D);
    if (!first) { this.tweens.killTweensOf(b.bk); b.bk.setScale(1.15); this.tweens.add({ targets: b.bk, scale: 1, duration: 120 }); }
  }

  mgUpdate(dt) {
    const mg = this.mg; if (!mg) return;
    mg.t += dt;
    this.mgBadge(mg);
    const f = Math.max(0, 1 - mg.t / mg.limit);
    const tg = mg.timer; tg.clear();
    const { x: tx, y: ty, w } = mg.tm;
    tg.fillStyle(UI.ink, 1).fillRoundedRect(tx - 2 * D, ty - 2 * D, w + 4 * D, 14 * D, 7 * D);
    tg.fillStyle(f > 0.35 ? PAL.good : PAL.bad, 1).fillRoundedRect(tx, ty, Math.max(10 * D, w * f), 10 * D, 5 * D);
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
    mg.hint = hintPill(this, mg, PAL.cb ? yazi('mini.krank.ipucuMavi') : yazi('mini.krank.ipucu'), true);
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
        sfx.hit(gr !== 'bad'); buzz(20);
        this.cameras.main.shake(70, 0.004);
        this.time.delayedCall(220, () => { if (this.mg === mg) this.closeMinigame(gr); });
      }
    }
  }
  mgDown_crank(mg) {
    if (mg.thrown) return;
    mg.thrown = true; sfx.throw();
  }

  // --- Pres: bantta gidip gelen metal parça, bölge pres başının altındayken dokun ---
  mgInit_press(mg) {
    mg.bw = mg.pw * 0.8; mg.bx = (mg.pw - mg.bw) / 2; mg.bh = Math.min(56 * D, mg.ph * 0.2);
    mg.zone = Phaser.Math.FloatBetween(0.28, 0.72);
    mg.speed = 1 / 1.1; mg.pos = 0;
    const zx = mg.bx + mg.bw * mg.zone, top = mg.ph - (mg.low ? 50 : 58) * D - mg.bh, roof = (mg.low ? 47 : 58) * D;
    mg.by = top;
    // sabit parçalar bir kez çizilir: tavana giden çubuk ve bant
    const st = this.add.graphics(); mg.panel.addAt(st, mg.panel.getIndex(mg.gfx));
    pressBelt(st, 24 * D, top, mg.pw - 48 * D, mg.bh, { x: zx, good: mg.bw * 0.12 * GW(), perfect: mg.bw * 0.045 * PW() });
    if (PAL.cb) dots(st, zx - mg.bw * 0.045 * PW(), top, mg.bw * 0.09 * PW(), mg.bh);
    const k = Math.min(1.15, mg.bh / (56 * D)), pw = Math.min(40 * D * k, mg.bw * 0.24 * GW() * 0.6);   // parça bölgeyi örtmesin: en çok %60'ı
    mg.piece = this.add.container(0, top + mg.bh / 2); mg.panel.add(mg.piece);
    mg.pieceW = pw;
    const im = assetImage(this, 'mg_blank', pw);
    if (im) mg.piece.add(im); else mg.piece.add(this.add.graphics().fillStyle(UI.ink, 1).fillRoundedRect(-pw / 2 - 2 * D, -13 * D, pw + 4 * D, 26 * D, 6 * D).fillStyle(0xb8c0cc, 1).fillRoundedRect(-pw / 2, -11 * D, pw, 22 * D, 4 * D));
    mg.pieceIm = im;
    mg.line = this.add.graphics(); mg.panel.add(mg.line);   // ölçüm çizgisi: ölçülen nokta tam burası
    const lb = top + mg.bh;   // altta da eş ok
    mg.line.fillStyle(UI.ink, 1).fillTriangle(-9 * D, lb + 15 * D, 9 * D, lb + 15 * D, 0, lb + 1 * D).fillRect(-3 * D, top - 5 * D, 6 * D, mg.bh + 10 * D).fillTriangle(-9 * D, top - 15 * D, 9 * D, top - 15 * D, 0, top - 1 * D);
    mg.line.fillStyle(PAL.warn, 1).fillTriangle(-6 * D, lb + 13 * D, 6 * D, lb + 13 * D, 0, lb + 4 * D).fillRect(-1.5 * D, top - 4 * D, 3 * D, mg.bh + 8 * D).fillTriangle(-6 * D, top - 13 * D, 6 * D, top - 13 * D, 0, top - 4 * D);
    // pres başı: bölgenin tam üstünde, bandın 18D yukarısında bekler
    const room = top - 18 * D - roof - 8 * D, hw = Math.min(80 * D, room / 0.88);
    mg.head = this.add.container(zx, top - 18 * D); mg.headY = mg.head.y; mg.panel.add(mg.head);
    const rod = mg.rod = this.add.graphics().setPosition(zx, roof); mg.panel.addAt(rod, mg.panel.getIndex(mg.gfx));
    mg.drawRod = () => { if (!rod.scene) return; const L = mg.head.y - hw * 0.6 - roof; rod.clear().fillStyle(UI.ink, 1).fillRect(-7 * D, 0, 14 * D, L).fillStyle(0x6a7080, 1).fillRect(-5 * D, 0, 10 * D, L).fillStyle(0xaab2c4, 1).fillRect(-3 * D, 0, 3 * D, L); };
    mg.drawRod();
    const hd = assetImage(this, 'mg_press', hw);
    if (hd) mg.head.add(hd.setOrigin(0.5, 1)); else mg.head.add(this.add.graphics().fillStyle(UI.ink, 1).fillRoundedRect(-hw / 2 - 2 * D, -hw * 0.62, hw + 4 * D, hw * 0.62, 6 * D).fillStyle(0xf2c044, 1).fillRoundedRect(-hw / 2, -hw * 0.6, hw, hw * 0.58, 5 * D));
    const cap = this.add.graphics(); mg.panel.addAt(cap, mg.panel.getIndex(mg.gfx));   // tavan mesnedi
    cap.fillStyle(UI.ink, 1).fillRoundedRect(zx - 18 * D, roof - 6 * D, 36 * D, 12 * D, 4 * D).fillStyle(0xd9a441, 1).fillRoundedRect(zx - 16 * D, roof - 4 * D, 32 * D, 8 * D, 3 * D);
    mg.hint = hintPill(this, mg, PAL.cb ? yazi('mini.pres.ipucuMavi') : yazi('mini.pres.ipucu'));
    this.mgStep_press(mg);
  }
  mgStep_press(mg) {
    mg.pos = (Math.sin(mg.t * Math.PI * 2 * mg.speed - Math.PI / 2) + 1) / 2;
    mg.piece.x = mg.line.x = mg.bx + mg.bw * mg.pos;
  }
  // vuruş (yalnız görüntü): 90 ms iner, damgalar, 140 ms çıkar
  mgEnd_press(mg, grade) {
    const y1 = mg.by + mg.bh / 2 - 4 * D, hx = mg.head.x, miss = grade === 'bad';
    mg.line.setVisible(false);
    this.tweens.add({ targets: mg.head, y: y1, duration: 90, ease: 'Quad.easeIn', onUpdate: mg.drawRod, onComplete: () => {
      if (!mg.panel.scene) return;
      const s = this.add.graphics(); mg.piece.add(s);
      if (miss) {
        mg.piece.setAngle(12); if (mg.pieceIm) mg.pieceIm.setTint(0x8a86a0);
        const f = this.add.graphics(); mg.panel.add(f);
        [-150, -120, -60, -30].forEach(a => { const c = Math.cos(a * Math.PI / 180), n = Math.sin(a * Math.PI / 180); f.lineStyle(3 * D, C.spark, 1).lineBetween(hx + c * 30 * D, y1 + n * 8 * D, hx + c * 46 * D, y1 + n * 24 * D); });
        this.tweens.add({ targets: f, alpha: 0, duration: 200 });
      } else if (grade === 'perfect') {
        stampStar(s, 11 * D, C.spark);
        const o = this.add.graphics().setPosition(mg.piece.x, mg.piece.y).lineStyle(4 * D, 0xffffff, 1).strokeCircle(0, 0, 24 * D).setScale(0.5); mg.panel.add(o);
        this.tweens.add({ targets: o, scale: 1.6, alpha: 0, duration: 220 });
      } else s.fillStyle(0x5a6478, 1).fillRoundedRect(-7 * D, -7 * D, 14 * D, 14 * D, 3 * D).fillStyle(0x3e4658, 1).fillRoundedRect(-5 * D, -5 * D, 10 * D, 10 * D, 2 * D);
      this.tweens.add({ targets: mg.head, y: mg.headY, duration: 140, ease: 'Quad.easeOut', onUpdate: mg.drawRod });
    } });
    return 210;
  }
  mgDown_press(mg) {
    const d = Math.abs(mg.pos - mg.zone);
    this.closeMinigame(d < 0.045 * PW() ? 'perfect' : d < 0.12 * GW() ? 'good' : 'bad');
  }

  // --- Basıcı: elmas düşerken kayan kalıbı tam altında durdur (tek dokunuş) ---
  mgInit_mint(mg) {
    mg.floor = mg.ph * (mg.low ? 0.6 : 0.66); mg.dy0 = 50 * D;
    mg.fx = mg.cx + Phaser.Math.FloatBetween(-0.22, 0.22) * mg.pw;   // elmasın düştüğü yer
    mg.mw = Math.min(100 * D, mg.pw * 0.28);
    mg.A = mg.pw * 0.28; mg.om = Math.PI * 2 / 1.4; mg.ph0 = Phaser.Math.FloatBetween(0, 6);
    mg.T = 1.2; mg.gv = 2 * (mg.floor - mg.dy0) / (mg.T * mg.T);
    mg.mold = assetImage(this, 'mg_mold', mg.mw); if (mg.mold) { mg.mold.setDisplaySize(mg.mw, mg.mw * 0.56); mg.panel.addAt(mg.mold.setPosition(mg.cx, mg.floor + mg.mw * 0.23), mg.panel.getIndex(mg.gfx)); }
    mg.locked = false; mg.landed = false; mg.mx = mg.cx;
    mg.hint = hintPill(this, mg, yazi('mini.basici.ipucu'));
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
        sfx.mint(gr !== 'bad'); buzz(20);
        mg.result = gr;
        this.time.delayedCall(220, () => { if (this.mg === mg) this.closeMinigame(gr); });
      }
    } else if (mg.result !== 'bad') this.drawGem(g, mg.fx, mg.floor, r);
    else { this.drawGem(g, mg.fx - r * 0.6, mg.floor + r * 0.3, r * 0.45, 0.7); this.drawGem(g, mg.fx + r * 0.7, mg.floor + r * 0.4, r * 0.4, 0.7); }
  }
  mgDown_mint(mg) {
    if (mg.locked || mg.landed) return;
    mg.locked = true; sfx.clamp();
  }

  // --- Fan: 5 hızlı dokunuş; kafesin arkasındaki pervane her dokunuşta hızlanır ---
  mgInit_fan(mg) {
    mg.taps = 0; mg.need = 5; mg.rps = 0.3; mg.rot = 0; mg.lit = -1;
    // kısa ekranda lambalar fanın altına değil sağına dizilir, fan küçülmesin
    const top = (mg.low ? 42 : 52) * D, bot = mg.ph - (mg.low ? 42 : 76) * D, s = mg.fs = Math.min(160 * D, bot - top);
    mg.fx = mg.cx + s * 0.05; mg.fy = (top + bot) / 2;
    const at = mg.panel.getIndex(mg.gfx);
    mg.blades = assetImage(this, 'mg_blades', s * 0.75);
    const cage = assetImage(this, 'mg_cage', s);
    if (mg.blades && cage) { mg.panel.addAt(mg.blades.setPosition(mg.fx, mg.fy), at); mg.panel.addAt(cage.setOrigin(0.55, 0.492).setPosition(mg.fx, mg.fy), at + 1); }
    else { if (mg.blades) mg.blades.destroy(); if (cage) cage.destroy(); mg.blades = null; }
    mg.lamps = this.add.graphics(); mg.panel.add(mg.lamps);
    mg.hint = hintPill(this, mg, yazi('mini.fan.ipucu'));
    this.mgStep_fan(mg, 0);
  }
  drawLamps(mg, lit) {
    if (mg.lit === lit) return; mg.lit = lit;
    const g = mg.lamps.clear(), n = mg.need;
    for (let k = 0; k < n; k++) {
      const q = k - (n - 1) / 2;
      if (mg.low) lamp(g, mg.fx + mg.fs * 0.5 + 34 * D, mg.fy - q * Math.min(24 * D, mg.fs / n), 7 * D, k < lit);
      else lamp(g, mg.cx + q * 30 * D, mg.ph - 58 * D, 8 * D, k < lit);
    }
  }
  mgStep_fan(mg, dt) {
    mg.rps += (0.3 + 2.7 * mg.taps / mg.need - mg.rps) * Math.min(1, dt * 12);
    mg.rot += mg.rps * Math.PI * 2 * dt;
    this.drawLamps(mg, mg.taps);
    if (mg.blades) { mg.blades.setRotation(mg.rot); return; }
    const g = mg.gfx, R = mg.fs / 2, x = mg.fx, y = mg.fy;   // görsel yoksa kod çizimi
    g.clear();
    g.fillStyle(C.brassDark, 1).fillCircle(x, y + 3 * D, R).fillStyle(C.brass, 1).fillCircle(x, y, R).fillStyle(0x10162a, 1).fillCircle(x, y, R * 0.86);
    for (let k = 0; k < 4; k++) {
      const a = mg.rot + k * Math.PI / 2;
      g.fillStyle(0x8fb4ff, 1).fillTriangle(x, y, x + Math.cos(a - 0.35) * R * 0.78, y + Math.sin(a - 0.35) * R * 0.78, x + Math.cos(a + 0.45) * R * 0.78, y + Math.sin(a + 0.45) * R * 0.78);
    }
    g.fillStyle(C.brass, 1).fillCircle(x, y, R * 0.16);
  }
  // kapanış (yalnız görüntü): Mükemmel'de rüzgâr, süre bitince pervane durur ve lambalar söner
  mgEnd_fan(mg, grade) {
    const bad = mg.taps < mg.need;
    this.drawLamps(mg, bad ? 0 : mg.need);
    if (mg.blades) this.tweens.add({ targets: mg.blades, rotation: mg.rot + (bad ? 0.5 : Math.PI * 2), duration: 340, ease: 'Quad.easeOut' });
    if (grade !== 'perfect') return 160;
    const dir = mg.low ? -1 : 1;   // kısa ekranda sağda lambalar var: rüzgâr sola eser
    const w = this.add.graphics().setPosition(mg.fx + (mg.low ? -mg.fs * 0.6 : mg.fs * 0.36), mg.fy - (mg.low ? mg.fs * 0.12 : 0)); mg.panel.addAt(w, mg.panel.getIndex(mg.lamps));
    [-1, 0, 1].forEach(k => {
      const y = k * mg.fs * 0.2, L = mg.fs * (k ? 0.3 : 0.4);
      w.lineStyle(5 * D, 0xffffff, 1).beginPath().moveTo(0, y);
      for (let i = 1; i <= 12; i++) w.lineTo(dir * L * i / 12, y + Math.sin(i / 12 * Math.PI * 2) * 6 * D);
      w.strokePath();
    });
    this.tweens.add({ targets: w, x: w.x + dir * 34 * D, alpha: { value: 0, ease: 'Cubic.easeIn' }, duration: 300 });
    return 210;
  }
  mgDown_fan(mg) {
    mg.taps++; sfx.fan(mg.taps); buzz(8);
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
