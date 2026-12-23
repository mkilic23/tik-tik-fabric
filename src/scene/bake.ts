// ---------- uzun sabit çizimi parça parça basmak (harita) ----------
// Çizim komutları önce kaydedilir; her parçaya (RenderTexture) yalnız ona değen komutlar ve nesneler basılır.
// Böylece harita açılırken sadece ekrandaki parçanın bedeli ödenir, gerisi kaydırdıkça gelir.
import { D } from '../theme';

const ys = (P) => { let a = Infinity, b = -Infinity; P.forEach(p => { a = Math.min(a, p.y); b = Math.max(b, p.y); }); return [a, b]; };
// komutun dikey aralığı
const SPAN = {
  fillRect: (_x, y, _w, h) => [y, y + h], fillRoundedRect: (_x, y, _w, h) => [y, y + h], strokeRect: (_x, y, _w, h) => [y, y + h], strokeRoundedRect: (_x, y, _w, h) => [y, y + h],
  fillCircle: (_x, y, r) => [y - r, y + r], strokeCircle: (_x, y, r) => [y - r, y + r], fillEllipse: (_x, y, _w, h) => [y - h / 2, y + h / 2], strokeEllipse: (_x, y, _w, h) => [y - h / 2, y + h / 2],
  fillTriangle: (_a, y1, _b, y2, _c, y3) => [Math.min(y1, y2, y3), Math.max(y1, y2, y3)], strokeTriangle: (_a, y1, _b, y2, _c, y3) => [Math.min(y1, y2, y3), Math.max(y1, y2, y3)],
  lineBetween: (_a, y1, _b, y2) => [Math.min(y1, y2), Math.max(y1, y2)], fillPoints: ys, strokePoints: ys,
};
const STATE = { fillStyle: 'fill', fillGradientStyle: 'fill', lineStyle: 'line' }, LONG = 60;

// Graphics gibi kullanılır ama çizmez, kaydeder
export class Recorder {
  [key: string]: any;
  ops = []; fill = null; line = null;
  constructor(public g) {}
  // y0..y1 aralığına değen komutları gerçek Graphics'e çizer
  replay(y0, y1) {
    const g = this.g; let f = null, l = null; g.clear();
    this.ops.forEach(o => {
      const pad = o.line ? o.line.a[0] : 0; if (o.y1 + pad < y0 || o.y0 - pad > y1) return;
      if (o.fill && o.fill !== f) { f = o.fill; g[f.m](...f.a); }
      if (o.line && o.line !== l) { l = o.line; g[l.m](...l.a); }
      let a = o.a;
      if (o.m === 'strokePoints' && a[0].length > LONG) {   // uzun yol: yalnız bu parçadan geçen kısmı
        const P = a[0], hit = (p) => p.y >= y0 - pad - 8 * D && p.y <= y1 + pad + 8 * D, i = P.findIndex(hit); if (i < 0) return;
        let j = i; while (j < P.length && hit(P[j])) j++;
        a = [P.slice(Math.max(0, i - 1), j + 1)];
      }
      g[o.m](...a);
    });
  }
}
Object.keys(STATE).forEach(m => { Recorder.prototype[m] = function (...a) { this[STATE[m]] = { m, a }; return this; }; });
Object.keys(SPAN).forEach(m => { Recorder.prototype[m] = function (...a) { const [y0, y1] = (SPAN[m] as any)(...a), s = m[0] === 'f'; this.ops.push({ m, a, y0, y1, fill: s ? this.fill : null, line: s ? null : this.line }); return this; }; });

// basılacak her şeyin sırası: kayıtlı çizimler ve hazır nesneler (yazı, görsel, kapı). Ekranda hiç görünmez
export class Stage {
  k; recs = []; objs = [];
  constructor(public M) { this.k = M.make.container({}, false); }
  recorder(): any { const g = this.M.add.graphics(); this.k.add(g); const r = new Recorder(g); this.recs.push(r); return r; }
  // r: nesnenin y'sinden en çok bu kadar uzağa çizdiği yer
  add(o, r = 60 * D) { this.k.add(o); this.objs.push({ o, r }); return o; }
  bake(y0, y1, w) {
    this.recs.forEach(r => r.replay(y0, y1));
    this.objs.forEach(({ o, r }) => o.setVisible(o.y + r >= y0 && o.y - r <= y1));
    const rt = this.M.add.renderTexture(0, y0, Math.ceil(w), Math.ceil(y1 - y0)).setOrigin(0, 0);
    rt.draw(this.k, 0, -y0); this.recs.forEach(r => r.g.clear());
    return rt;
  }
  destroy() { this.k.destroy(); }
}
