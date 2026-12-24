// ---------- 🎞 Makine hareketi: tek döngü, tween yok (05-hareketli-makineler.md) ----------
// Sadece görselli (PNG) makineler; kod çizimli görünümler kendi tick'iyle hareket eder.
import { SET } from '../audio';
import { ANIM } from '../data/machines';
import { state } from '../state';
import { D } from '../theme';

// hücreye yerleştikten sonra bir kez: pivotu ayarla, taban transform'u sakla
export function prepAnim(v, cell) {
  const A = ANIM[v.type], im = v.img; if (!A || !im) return;
  const bx = im.x, by = im.y, dw = im.displayWidth, dh = im.displayHeight;
  const piv = (o, px, py) => { o.setOrigin(px, py); o.x = bx + (px - 0.5) * dw; o.y = by + (py - 0.5) * dh; return { x: o.x, y: o.y, sx: o.scaleX, sy: o.scaleY }; };
  if (v.part) { v.partBase = piv(v.part, A.partPX, A.partPY); v.base = { x: bx, y: by, sx: im.scaleX, sy: im.scaleY }; }
  else v.base = piv(im, A.pivotX, A.pivotY);
  v.cellS = cell; v.animT = Math.random(); v.animOn = false;
}
const ease = (u) => u * u * (3 - 2 * u);
function reset(v) {
  const o = v.part || v.img, b = v.part ? v.partBase : v.base; if (!o || !b) return;
  o.setAngle(0).setScale(b.sx, b.sy).setPosition(b.x, b.y); o.setAlpha(1);
  if (v.glow) v.glow.setAlpha(0);
  v.animOn = false;
}
// tek kare: running = makine şu an çalışıyor mu, speed = gerçek üretim hızı çarpanı
function step(v, dt, speed, heat, busy) {
  const A = ANIM[v.type], o = v.part || v.img, b = v.part ? v.partBase : v.base; if (!A || !o || !b) return;
  const per = v.type === 'fan' ? A.period + (A.hotPeriod - A.period) * Math.min(1, heat) : busy && A.busyPeriod ? A.busyPeriod : v.part && A.partPeriod ? A.partPeriod : A.period;
  v.animT = (v.animT + dt * speed / per) % 1000; v.animOn = true;
  poseMachine(v, v.animT % 1, busy);
}
// u (0-1) anındaki duruş; ana ekrandaki fabrika (homefab.ts) da bunu kullanır
export function poseMachine(v, u, busy = false) {
  const A = ANIM[v.type], o = v.part || v.img, b = v.part ? v.partBase : v.base; if (!A || !o || !b) return;
  const kind = v.part ? A.part : A.kind, amp = v.part ? (busy && A.partBusyAmp ? A.partBusyAmp : A.partAmp) : busy && A.busyAmp ? A.busyAmp : A.amp;
  if (kind === 'spin') o.setAngle((u * amp) % 360);
  else if (kind === 'press') { const d = u < 0.25 ? ease(u / 0.25) : 1 - ease((u - 0.25) / 0.75); o.setScale(b.sx * (1 + A.squash * d), b.sy * (1 - amp * d)); }
  else if (kind === 'ratchet') { const e = u < 0.3 ? ease(u / 0.3) : 1 - ease((u - 0.3) / 0.7); o.setAngle(-amp + 2 * amp * e); }
  else if (kind === 'tick') { const d = u < 0.2 ? Math.sin(Math.PI * u / 0.2) : 0; o.y = b.y + amp * D * d; o.setScale(b.sx, b.sy * (1 - A.squash * d)); }
  else if (kind === 'sway' || kind === 'swing') o.setAngle(amp * Math.sin(2 * Math.PI * u));
  else if (kind === 'slide') { const d = u < 0.25 ? ease(u / 0.25) : 1 - ease((u - 0.25) / 0.75); o.y = b.y + amp * v.cellS * d; }
  else if (kind === 'drop') {   // elmas önce belirir, sonra huniye düşüp kaybolur
    if (u < 0.3) { o.y = b.y; o.setAlpha(u / 0.3); }
    else { const f = (u - 0.3) / 0.7; o.y = b.y + amp * v.cellS * f * f; o.setAlpha(f < 0.6 ? 1 : 1 - (f - 0.6) / 0.4); }
  }
  else if (kind === 'glow') {
    if (!v.glow) {   // şarj tüpünün üstünde küçük pembe parıltı (tek nesne, makine başına)
      const g = v.scene.add.graphics(), r = v.cellS * 0.07, im = v.img;
      g.fillStyle(0xffb3e0, 1).fillCircle(0, 0, r).fillStyle(0xffffff, 1).fillCircle(0, 0, r * 0.45);
      g.setPosition(im.x - im.displayWidth * im.originX + A.glowX * im.displayWidth, im.y - im.displayHeight * im.originY + A.glowY * im.displayHeight);
      v.add(g); v.glow = g;
    }
    v.glow.setAlpha(amp * Math.sin(Math.PI * u));
  }
}
// Build.update içinden her kare
export function animMachines(sc, dtMs) {
  const dt = dtMs / 1000;
  // FPS koruması: 2 sn boyunca ortalama < 45 ise yalnız ızgara merkezine en yakın 6 makine hareket eder
  const fps = sc.game.loop.actualFps, now = performance.now(), rdt = sc.fpsLast ? Math.min(0.5, (now - sc.fpsLast) / 1000) : 0;   // gerçek süre (oyun saati yavaşlayabilir)
  sc.fpsLast = now;
  sc.lowFpsT = state.phase === 'run' && fps < 45 ? (sc.lowFpsT || 0) + rdt : 0;
  if (sc.lowFpsT >= 2 && !sc.motionLimited) sc.motionLimited = true;
  const run = state.phase === 'run' && !sc.mg && !sc.dialog && !sc.choice;
  let allow = null;
  if (sc.motionLimited) {
    const c = sc.cellCenter ? sc.cellCenter(Math.floor(state.grid.length / 2)) : { x: 0, y: 0 };
    allow = new Set(sc.cells.map((v, i) => v && v.img ? [i, Math.hypot(v.x - c.x, v.y - c.y)] : null).filter(Boolean).sort((a, b) => a[1] - b[1]).slice(0, 6).map(a => a[0]));
  }
  sc.cells.forEach((v, i) => {
    if (!v || !v.img || !v.base) return;
    const heat = state.heat[i] || 0;
    const on = SET.motion !== false && run && v.svc !== 'broken' && heat < 1 && !v.stalled && !sc.frozen(i) && (!allow || allow.has(i));
    if (!on) { if (v.animOn) reset(v); return; }
    const gold = state.goldI === i && state.goldLeft > 0 ? 1.3 : 1;
    const busy = v.type === 'auto' && state.autoP && state.autoP[i] != null;
    const sp = v.type === 'fuse' ? 1 + 1.5 * ((state.fuseC && state.fuseC[i]) || 0) : sc.speedOf(v, i) * gold;
    step(v, dt, sp, heat, busy);
  });
}
