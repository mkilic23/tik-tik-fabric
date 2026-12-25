// ---------- 💥 patlama görünümleri: kazan patlayınca (flow.ts) ve dükkân önizlemesinde (Menu.buyCosAsk) aynı tek seferlik efekt ----------
import { assetImage } from '../assets';
import { META } from '../state';
import { D } from '../theme';

export const boomId = () => (META.cos && META.cos.boom) || 'smoke';
const CLOUD = { confetti: 'fx_confetti', foam: 'fx_foam' };

// son level geçildi: bütün ekrana tek seferlik konfeti (tek tween yürütür)
export function confettiRain(scene, depth = 105) {
  const W = scene.scale.width, H = scene.scale.height, cols = [0xff7ab8, 0x4fd6e0, 0xffd84a, 0x5fd38a], rnd = (a, b) => a + Math.random() * (b - a);
  const list = Array.from({ length: 56 }, (_, k) => ({ x: rnd(0, W), y: rnd(-0.7, -0.03) * H, v: rnd(0.55, 0.85) * H, sw: rnd(8, 22) * D, f: rnd(2, 4), sp: rnd(-300, 300), r: scene.add.rectangle(-99, -99, 7 * D, 11 * D, cols[k % 4]).setDepth(depth) }));
  const o = { t: 0 };
  scene.tweens.add({ targets: o, t: 3, duration: 3000, onUpdate: () => list.forEach(p => p.r.setPosition(p.x + Math.sin(o.t * p.f) * p.sw, p.y + p.v * o.t).setAngle(p.sp * o.t)), onComplete: () => list.forEach(p => p.r.destroy()) });
}

// (x, y) = patlamanın çıktığı yer, w = kazanın genişliği. Efekt 0,8 sn sürer ve kazanın çevresinde kalır, ızgaraya inmez. top: parçalar bu çizginin üstünde görünmez. Vidalı varsayılan patlamada false döner
export function boomBurst(scene, id, x, y, w, depth = 95, top = -Infinity) {
  const im = assetImage(scene, CLOUD[id] || 'fx_boom', w * 1.7);
  if (im) {
    const s = im.scale; im.setPosition(x, y).setDepth(depth).setScale(s * 0.3);
    scene.tweens.add({ targets: im, scale: s, duration: 180, ease: 'Back.out' });
    scene.tweens.add({ targets: im, alpha: 0, scale: s * 1.15, delay: 420, duration: 300, onComplete: () => im.destroy() });
  }
  // tek tween bütün parçaları yürütür: x = x0 + vx t, y = y0 + vy t + g t²/2
  const fly = (list, dur, gy, each = (_p, _t) => {}) => { const o = { t: 0 }; scene.tweens.add({ targets: o, t: dur / 1000, duration: dur, onUpdate: () => list.forEach(p => { if (!p.o.scene) return; p.o.setPosition(p.x + p.vx * o.t, p.y + p.vy * o.t + gy * o.t * o.t / 2); if (p.o.y < top) p.o.setVisible(false); each(p, o.t / (dur / 1000)); }), onComplete: () => list.forEach(p => p.o.destroy()) }); };
  if (id === 'confetti') {   // 11 renkli parça, dönerek düşer
    const cols = [0xff7ab8, 0x4fd6e0, 0xffd84a, 0x5fd38a];
    fly(Array.from({ length: 11 }, (_, k) => ({ k, x: x + w * (0.07 * k - 0.35), y, vx: (k - 5) * 22 * D, vy: -(240 + (k * 37 % 5) * 40) * D, o: scene.add.rectangle(x, y, 6 * D, 10 * D, cols[k % 4]).setDepth(depth + 1) })), 800, 900 * D, (p, t) => { p.o.angle = t * 648 * (p.k % 2 ? 1 : -1); });
    return true;
  }
  if (id === 'foam') {   // sabun köpükleri: yayılır, yükselir, sonunda söner
    fly(Array.from({ length: 10 }, (_, k) => {
      const r = (6 + (k * 7 % 5) * 3) * D, a = -Math.PI * (0.05 + 0.1 * k), v = (50 + (k * 53 % 7) * 11) * D, g = scene.add.graphics().setPosition(x, y).setDepth(depth + 1);
      g.fillStyle(0xbfe8ff, 0.45).fillCircle(0, 0, r).lineStyle(2 * D, 0xffffff, 0.9).strokeCircle(0, 0, r).fillStyle(0xffffff, 0.95).fillCircle(-r * 0.35, -r * 0.38, r * 0.22);
      return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, o: g };
    }), 800, -160 * D, (p, t) => { p.o.setScale(0.5 + 0.7 * Math.min(1, t * 2)).setAlpha(t > 0.75 ? (1 - t) * 4 : 1); });
    return true;
  }
  if (id === 'firework') {   // üç roketin çiçeği: ortada büyük, iki yanda küçük
    [[0, -0.5, 1, 0xffd84a], [-0.75, -0.15, 0.7, 0x4fd6e0], [0.75, -0.25, 0.7, 0xff6a8a]].forEach(([dx, dy, k, c]) => {
      fly(Array.from({ length: 16 }, (_, i) => {
        const a = (i % 8) / 8 * Math.PI * 2 + (i < 8 ? 0 : Math.PI / 8), v = (i < 8 ? 120 : 70) * k * D;
        return { x: x + dx * w, y: y + dy * w, vx: Math.cos(a) * v, vy: Math.sin(a) * v, o: scene.add.rectangle(x, y, 12 * k * D, 5 * k * D, i < 8 ? c : 0xffffff).setAngle(a * 180 / Math.PI).setDepth(depth + 1) };
      }), 800, 120 * D, (p, t) => { p.o.setAlpha(t > 0.6 ? (1 - t) * 2.5 : 1); });
    });
    return true;
  }
  return false;
}
