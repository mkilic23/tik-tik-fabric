import { assetImage, hasAsset } from '../assets';
import { SET, buzz, sfx } from '../audio';
import { CHAIN_LV, LEVELS, TRAIN2_LV, TRAIN_LV } from '../data/levels';
import { DIRS, RULES } from '../data/rules';
import { META, saveMeta, state } from '../state';
import { COLS, D, FONT, FS, PAL } from '../theme';
import { icon as uiIcon } from '../ui';
import { mix } from './gridart';
import { yazi } from '../dil';

const INK = 0x1c1440, BRASS = 0xd9a441, SOON = 2.5, SLIDE = 400;   // SOON: gelmeden bu kadar sn önce sinyal sarıya döner
const LINE = { 1: { col: 0x2e6a8a, light: 0x8cc4e4, icon: 'gift' }, 2: { col: 0xe08a3a, light: 0xffd0a0, icon: 'gem' } };

// Build sahnesinin bir parçası: 🚂 Ray Karosu ve ⛓ Zincir Karosu (tasarim/mekanik/ray-ve-zincir.md). Kuralları sim/core.ts train() ve chain().
// Ray, zincir ve duran tren bir kez çizilir; yalnız sinyal ve sayaç değişince yenilenir. Hatlar ızgarada hep yataydır, tren soldan girer.
export class RailPart {
  [key: string]: any;

  // yan yana ray kareleri tek hat: { k: tren, cells }
  railRuns() {
    const T = LEVELS[state.round].track || {}, out = [];
    Object.keys(T).map(Number).sort((a, b) => a - b).forEach(i => {
      const last = out[out.length - 1];
      if (last && last.k === T[i] && last.cells[last.cells.length - 1] === i - 1 && i % COLS) last.cells.push(i); else out.push({ k: T[i], cells: [i] });
    });
    return out;
  }
  drawRails() {
    this.rails = this.railRuns();
    this.rails.forEach(R => {
      const a = this.shiftBox(R.cells[0]), w = a.w, x1 = this.shiftBox(R.cells[R.cells.length - 1]).x + w, cy = a.y + w / 2, L = LINE[R.k];
      Object.assign(R, { x: a.x, y: a.y, w, x1, cy });
      const g = this.add.graphics().setDepth(this.gridG.depth + 0.1);
      const box = this.add.container(0, 0).setDepth(g.depth), cw = (x1 - a.x) / R.cells.length, tiled = hasAsset(this, 'tile_rail');
      if (tiled) box.setMask(this.make.graphics({}).fillStyle(0xffffff, 1).fillRoundedRect(a.x, a.y, x1 - a.x, w, w * 0.14).createGeometryMask());   // hattın köşeleri plakalar gibi yuvarlak
      if (tiled) R.cells.forEach((_, c) => box.add(assetImage(this, 'tile_rail', w).setDisplaySize(cw + 1, w).setPosition(a.x + cw * (c + 0.5), cy)));   // kare boşluğunun üstünden kesintisiz
      else this.railBed(g, R.cells.length, a, x1, cy);
      const cap = this.add.graphics().setDepth(g.depth + 0.01);
      // çıkış ucunda kırmızı-beyaz tampon
      const bw = 7 * D, bh = w * 0.6, bx = x1 - bw - 1 * D;
      for (let k = 0; k < 4; k++) cap.fillStyle(k % 2 ? 0xffffff : 0xd8402e, 1).fillRect(bx, cy - bh / 2 + bh * k / 4, bw, bh / 4);
      cap.lineStyle(1.5 * D, INK, 1).strokeRect(bx, cy - bh / 2, bw, bh);
      // hat rozeti (hangi tren) ve yanında sayaç: kurulumda ilk trenin saniyesi, koşuda gelmesine ya da gitmesine kalan
      const top = this.add.container(0, 0).setDepth(27), px = a.x + 12 * D, py = a.y + 12 * D, pill = this.add.graphics();
      R.sig = this.add.graphics(); R.txt = this.add.text(px + 13 * D, py, '', { fontFamily: FONT, fontSize: Math.round(FS.s * 0.8) + 'px', fontStyle: '700', color: '#ffffff' }).setOrigin(0, 0.5);
      R.one = R.cells.length === 1; pill.fillStyle(0x0b0f1c, 0.9).fillRoundedRect(px, py - 9 * D, (R.one ? 30 : 47) * D, 18 * D, 9 * D);
      const b = this.add.graphics().fillStyle(INK, 1).fillCircle(px, py, 11.5 * D).fillStyle(L.col, 1).fillCircle(px, py, 10 * D);
      R.tag = [pill, b, uiIcon(this, L.icon, 14 * D).setPosition(px, py)]; top.add([R.sig, pill, R.txt, R.tag[1], R.tag[2]]);
      R.badge = { x: px, y: py }; R.key = ''; R.car = null; R.top = top;
    });
  }
  // görsel yoksa: çakıl, traversler ve iki ray
  railBed(g, len, a, x1, cy) {
    const w = a.w;
    g.fillStyle(0x3a3436, 1).fillRoundedRect(a.x, a.y, x1 - a.x, w, w * 0.14);
    for (let n = 0; n < len * 14; n++) { const q = (n * 0.618034) % 1, z = (n * 0.754878 + 0.31) % 1; g.fillStyle(0x6a6266, 0.5).fillCircle(a.x + 5 * D + q * (x1 - a.x - 10 * D), a.y + 5 * D + z * (w - 10 * D), (1 + n % 2) * D); }
    const n = len * 3, st = (x1 - a.x) / n;
    for (let k = 0; k < n; k++) g.fillStyle(0x7a5232, 1).fillRect(a.x + st * (k + 0.5) - w * 0.07, cy - w * 0.36, w * 0.14, w * 0.72).lineStyle(1.5 * D, INK, 1).strokeRect(a.x + st * (k + 0.5) - w * 0.07, cy - w * 0.36, w * 0.14, w * 0.72);
    [-1, 1].forEach(q => { const y = cy + q * w * 0.22; g.fillStyle(INK, 1).fillRect(a.x, y - 3 * D, x1 - a.x, 6 * D).fillStyle(0x9aa4b4, 1).fillRect(a.x, y - 2 * D, x1 - a.x, 4 * D).fillStyle(0xffffff, 0.9).fillRect(a.x, y - 2 * D, x1 - a.x, 1 * D); });
  }
  // her karede: hal değişmediyse iş yok
  tickRails() {
    if (!this.rails) { this.drawRails(); this.drawChains(); }
    const run = state.phase === 'run';
    this.chains.forEach(o => { const a = state.grid[o.i] ? 0.85 : 1; if (o.g.alpha !== a) { o.g.setAlpha(a); o.ic.y = a < 1 ? o.up : 0; o.sol.setVisible(a === 1); } });   // makine varken halkalar geri çekilir, ikon üste çıkar (altta durum lambası var)
    this.rails.forEach(R => {
      const t = this.train(R.k), here = run && t.here, st = here ? 'peron' : run && t.left <= SOON ? 'geliyor' : 'bos', secs = run ? Math.ceil(t.left) : RULES.trainFirst + (R.k === 2 ? RULES.trainStay : 0);
      if (state.phase === 'build' || run) R.txt.setText(R.one ? String(secs) : yazi('sayi.sn', { n: secs }));   // tek karelik rayda yer dar
      if (st === R.key) return;
      const was = R.key; R.key = st; this.railSignal(R, st);
      if (R.one) { R.tag.forEach(o => o.setVisible(!here)); R.txt.x = R.badge.x + (here ? -7 : 13) * D; R.txt.setStroke('#0b0f1c', here ? 5 * D : 0); }   // tren tek karedeyse üstünü örtmesin: yalnız sayı kalır
      if (st === 'geliyor') this.railOnce(R, () => sfx.train());
      if (here) { this.trainIn(R); this.railOnce(R, () => { sfx.trainIn(); this.trainWord(R); }); } else if (was === 'peron') this.trainOut(R);
    });
  }
  // aynı trenin birkaç hattı varsa ses ve yazı bir kez
  railOnce(R, f) { if (this.rails.find(x => x.k === R.k) === R) f(); }
  railSignal(R, st) {
    const g = R.sig, x = R.x + 9 * D, y = R.y + R.w - 13 * D, L = LINE[R.k];
    g.clear().fillStyle(0xffffff, 0.5).fillRoundedRect(x - 5.5 * D, y - 10.5 * D, 11 * D, 21 * D, 4 * D).fillStyle(0x0b0f1c, 1).fillRoundedRect(x - 4.5 * D, y - 9.5 * D, 9 * D, 19 * D, 3 * D);
    // renk körü için lambanın yeri de değişir: kırmızı üstte, sarı ortada, yeşil altta
    const [col, dy] = st === 'peron' ? [PAL.good, 5.5] : st === 'geliyor' ? [PAL.warn, 0] : [PAL.bad, -5.5];
    g.fillStyle(col as number, 1).fillCircle(x, y + (dy as number) * D, 3.4 * D);
    if (st === 'geliyor') for (let k = 0; k < 3; k++) { const q = R.x + R.w * (0.42 + k * 0.17), h = R.w * 0.15; [[6 * D, INK], [3.5 * D, L.light]].forEach(([w, c]) => g.lineStyle(w, c, 0.7).beginPath().moveTo(q, R.cy - h).lineTo(q + h * 0.8, R.cy).lineTo(q, R.cy + h).strokePath()); }
  }
  // tren: kare başına bir araç, önde (çıkış ucunda) lokomotif. Kayarken hattın dışı maskelenir
  trainIn(R) {
    if (R.car) R.car.destroy();
    const k = this.add.container(0, 0).setDepth(9), n = R.cells.length, h = R.w * 0.8, L = LINE[R.k]; R.car = k;
    R.cells.forEach((i, c) => {
      const im = assetImage(this, c === n - 1 ? 'train_loco' : 'train_wagon', 1);
      if (im) {   // açık gri görsel trenin rengine boyanır; vagonun beyaz dairesine trenin ikonu
        const last = c === n - 1, x = this.shiftBox(i).x + R.w / 2, s = R.w * 1.06, y = R.cy + (last ? -0.06 : 0.04) * R.w;
        k.add(im.setScale(s / im.width).setPosition(x, y).setTint(mix(L.col, 0xffffff, 0.3)));
        if (!last) { const cy = y - im.displayHeight * 0.14; k.add([this.add.graphics().fillStyle(0xffffff, 1).fillCircle(x, cy, R.w * 0.14), uiIcon(this, L.icon, R.w * 0.24).setPosition(x, cy)]); }
        return;
      }
      const loco = c === n - 1, g = this.add.graphics(), cx = this.shiftBox(i).x + R.w / 2, w = R.w * (loco ? 0.8 : 0.92), x = cx - w / 2 - (loco ? R.w * 0.04 : 0), y = R.cy - h / 2, r = loco ? { tl: 6 * D, bl: 6 * D, tr: h * 0.46, br: h * 0.46 } : 6 * D;
      if (c) g.fillStyle(INK, 1).fillRect(x - R.w * 0.2, R.cy - 3 * D, R.w * 0.24, 6 * D);
      g.fillStyle(L.col, 1).fillRoundedRect(x, y, w, h, r).lineStyle(2.5 * D, INK, 1).strokeRoundedRect(x, y, w, h, r);
      g.fillStyle(L.light, 0.9).fillRect(x + 7 * D, y + 5 * D, w * (loco ? 0.5 : 0.84), 2 * D);
      if (loco) {
        g.fillStyle(0xffe066, 1).lineStyle(1.5 * D, INK, 1); [-1, 1].forEach(q => g.fillCircle(x + w - 7 * D, R.cy + q * h * 0.16, 3.5 * D).strokeCircle(x + w - 7 * D, R.cy + q * h * 0.16, 3.5 * D));
        g.fillStyle(mix(L.col, 0, 0.45), 1).fillCircle(x + w * 0.74, R.cy, h * 0.12).strokeCircle(x + w * 0.74, R.cy, h * 0.12);   // baca, üstten
      }
      const ix = x + w * (loco ? 0.4 : 0.5); g.fillStyle(0xffffff, 1).fillCircle(ix, R.cy, h * 0.24).lineStyle(1.5 * D, INK, 1).strokeCircle(ix, R.cy, h * 0.24);
      k.add([g, uiIcon(this, L.icon, h * 0.36).setPosition(ix, R.cy)]);
    });
    this.trainSlide(R, k, -1, 0);
  }
  trainOut(R) { const k = R.car; R.car = null; if (k) this.trainSlide(R, k, 0, 1, () => k.destroy()); }
  trainSlide(R, k, a, b, done = null) {
    if (SET.motion === false) { if (done) done(); return; }
    const len = R.x1 - R.x, m = this.make.graphics({}).fillStyle(0xffffff, 1).fillRect(R.x, R.y, len, R.w);
    k.x = a * len; k.setMask(m.createGeometryMask());
    this.tweens.add({ targets: k, x: b * len, duration: SLIDE, ease: a ? 'Quad.out' : 'Quad.in', onComplete: () => { k.clearMask(true); m.destroy(); if (done) done(); } });
  }
  // ilk tren ve ilk ikinci tren: bir kez kısa yazı
  trainWord(R) {
    const two = R.k === 2, key = two ? 'train2Seen' : 'trainSeen'; if (META[key]) return;
    META[key] = true; saveMeta(); this.popWord(two ? yazi('ray.yeniTren') : '🚂 ×2', '#ffffff', '#1f3b6e', 800, R.cells[0]);
  }
  trackAt(x, y) { return (this.rails || []).find(R => x >= R.x && x <= R.x1 && y >= R.y && y <= R.y + R.w); }
  trackInfo(R) {
    const s = RULES.trainStay, f = RULES.trainFirst + (R.k === 2 ? s : 0);
    this.bilgiKarti((R.k === 2 ? yazi('ray.ad2') : yazi('ray.ad')).replace(/^\S+\s/, ''), yazi('ray.tanitim'), { renk: LINE[R.k].col, haplar: [[LINE[R.k].icon, yazi('ray.saat', { n: f })], [R.k === 2 ? 'train2' : 'train', yazi('ray.kalis', { s })]], art: q => uiIcon(this, R.k === 2 ? 'train2' : 'train', q) });
  }
  // tren perondayken ona bakan makine: çift ok ve raya bakan kenarda şerit, trenin renginde
  trainPort(g, i) {
    if (this.trainMult(i) <= 1) return false;
    const L = LINE[this.trackOf(i)], s = this.cell, a = s * 0.12, o = this.cellCenter(i), [dx, dy] = DIRS[this.rotOf(i)], px = -dy, py = dx;
    const ex = o.x + dx * s * 0.47, ey = o.y + dy * s * 0.47, hw = s * 0.4;
    g.lineStyle(5 * D, INK, 0.9).lineBetween(ex - px * hw, ey - py * hw, ex + px * hw, ey + py * hw).lineStyle(3 * D, L.col, 1).lineBetween(ex - px * hw, ey - py * hw, ex + px * hw, ey + py * hw);
    const tri = (cx, cy, q, c, al) => g.fillStyle(c, al).fillTriangle(cx + dx * q, cy + dy * q, cx - dx * q * 0.5 + px * q * 0.9, cy - dy * q * 0.5 + py * q * 0.9, cx - dx * q * 0.5 - px * q * 0.9, cy - dy * q * 0.5 - py * q * 0.9);
    [0.24, 0.39].forEach(d => { const cx = o.x + dx * s * d, cy = o.y + dy * s * d; tri(cx, cy, a * 1.5, INK, 1); tri(cx, cy, a * 1.15, L.col, 1); });
    return true;
  }

  // ---------- ⛓ zincir karosu ----------
  drawChains() {
    const T = LEVELS[state.round].tiles || {}, link = (g, x, y, an) => {   // 10x6D halka, an açısında
      const P: any = Array.from({ length: 16 }, (_, k) => { const t = k * Math.PI / 8, a = Math.cos(t) * 5 * D, b = Math.sin(t) * 3 * D; return { x: x + a * Math.cos(an) - b * Math.sin(an), y: y + a * Math.sin(an) + b * Math.cos(an) }; });
      g.lineStyle(4 * D, INK, 1).strokePoints(P, true, true).lineStyle(2 * D, BRASS, 1).strokePoints(P, true, true);
    };
    this.chains = [];
    Object.keys(T).filter(k => T[k] === 'chain').map(Number).forEach(i => {
      const { x, y, w } = this.shiftBox(i), c = this.cellCenter(i), g = this.add.graphics().setDepth(27), sol = this.add.graphics().setDepth(27), m = 3 * D;
      this.add.graphics().setDepth(this.gridG.depth + 0.1).fillStyle(0x3e4452, 0.6).fillRoundedRect(x, y, w, w, w * 0.14);
      g.lineStyle(3 * D, INK, 1).strokeRect(x + m, y + m, w - m * 2, w - m * 2).lineStyle(1.5 * D, BRASS, 1).strokeRect(x + m, y + m, w - m * 2, w - m * 2);
      // yan karelere kısa zincir: serinlik dört komşuya gider
      DIRS.forEach(([dx, dy], d) => { const j = this.nb(i, d); if (j < 0 || this.isSteam(j)) return; [0.5, 0.58].forEach((q, k) => link(g, c.x + dx * this.cell * q, c.y + dy * this.cell * q, (dx ? 0 : Math.PI / 2) + k * Math.PI / 2)); });
      const L = this.cell * 0.2, th = 3.5 * D;
      [[INK, 1.5 * D], [BRASS, 0]].forEach(([col, e]) => [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + w, 1, -1], [x + w, y + w, -1, -1]].forEach(([cx, cy, sx, sy]) => {
        (sx > 0 && sy < 0 ? sol : g).fillStyle(col, 1).fillRect((sx > 0 ? cx : cx - L) - e, (sy > 0 ? cy : cy - th) - e, L + e * 2, th + e * 2).fillRect((sx > 0 ? cx : cx - th) - e, (sy > 0 ? cy : cy - L) - e, th + e * 2, L + e * 2);
      }));
      [[m, w / 2, Math.PI / 2], [w - m, w / 2, Math.PI / 2], [w / 2, m, 0], [w / 2, w - m, 0], [m, m, Math.PI / 4], [w - m, w - m, Math.PI / 4], [w - m, m, -Math.PI / 4]].forEach(([a, b, an]) => link(g, x + a, y + b, an));   // sol alt köşe ikonun yeri
      const ix = x + 12 * D, iy = y + w - 12 * D, dot = this.add.graphics().fillStyle(0x0b0f1c, 0.9).fillCircle(ix, iy, 10 * D);
      this.chains.push({ i, g, sol, up: 24 * D - w, ic: this.add.container(0, 0, [dot, uiIcon(this, 'chain', 15 * D).setPosition(ix, iy)]).setDepth(27.1) });
    });
  }
  // tamir zincire yayıldı: kenar bir kez parlar, dört yana serinlik gider
  fxChain(i, near) {
    const { x, y, w } = this.shiftBox(i), c = this.cellCenter(i), s = this.cell, flash = this.add.graphics().setDepth(28.6).lineStyle(6 * D, 0xffffff, 1).strokeRoundedRect(x + 2 * D, y + 2 * D, w - 4 * D, w - 4 * D, w * 0.1);
    this.time.delayedCall(120, () => flash.destroy());
    near.forEach(j => { if (this.cells[j]) this.setAlert(this.cells[j], null); });
    if (near.length) { sfx.chain(); buzz(15); }
    const cool = (j) => {
      const b = this.shiftBox(j), g = this.add.graphics().setDepth(28.6).fillStyle(0x9fd8ff, 0.5).fillRoundedRect(b.x, b.y, w, w, w * 0.14), q = this.cellCenter(j), f = uiIcon(this, 'snow', FS.s).setPosition(q.x, q.y - s * 0.36).setDepth(61);
      this.tweens.add({ targets: g, alpha: 0, duration: 300, onComplete: () => g.destroy() });
      this.tweens.add({ targets: f, y: f.y - 8 * D, alpha: { from: 1, to: 0 }, duration: 600, ease: 'Quad.in', onComplete: () => f.destroy() });
    };
    near.forEach(j => {
      if (SET.motion === false) { cool(j); return; }
      const to = this.cellCenter(j), p = uiIcon(this, 'snow', 14 * D).setPosition(c.x, c.y).setDepth(61);
      this.tweens.add({ targets: p, x: to.x, y: to.y, duration: 250, onComplete: () => { p.destroy(); cool(j); } });
    });
  }

  // sürüklerken: raya bakacak Pres / Basıcı için ×2, zincir karosu için ❄×4
  railHover(i) {
    let key = '', at = i, ic = '', tx = '', k = 0;
    if (i >= 0 && this.drag && this.free(i)) {
      const t = this.drag.type, d = this.drag.rot;
      const was = [state.grid[i], state.rot[i]]; state.grid[i] = t; state.rot[i] = d; k = this.trackOf(i); state.grid[i] = was[0]; state.rot[i] = was[1];
      if (k) { ic = LINE[k].icon; tx = '×2'; } else if (this.tileAt(i) === 'chain' && ['crank', 'press', 'mint'].includes(t)) { ic = 'chain'; tx = '❄×4'; }
      if (ic) key = i + ic;
    }
    if (key === this.railHovKey) return;
    this.railHovKey = key; if (this.railHov) { this.railHov.destroy(); this.railHov = null; }
    if (!key) return;
    const { x, y, w } = this.shiftBox(at), h = 28 * D, pw = (k ? 58 : 76) * D, g = this.add.graphics();
    g.fillStyle(0x0b0f1c, 0.4).fillRoundedRect(-pw / 2, -h / 2 + 2 * D, pw, h, h / 2).fillStyle(0xfff3d6, 1).fillRoundedRect(-pw / 2, -h / 2, pw, h, h / 2);
    if (k) g.fillStyle(LINE[k].col, 1).fillCircle(-pw / 2 + 14 * D, 0, 11 * D);
    const kids: any[] = [g, uiIcon(this, ic, 16 * D).setPosition(-pw / 2 + 14 * D, 0)];
    if (!k) kids.push(uiIcon(this, 'snow', 16 * D).setPosition(-pw / 2 + 36 * D, 0));
    kids.push(this.add.text(-pw / 2 + (k ? 28 : 46) * D, 0, tx.replace('❄', ''), { fontFamily: FONT, fontSize: Math.round(FS.s) + 'px', fontStyle: '700', color: '#2a1a05' }).setOrigin(0, 0.5));
    this.railHov = this.add.container(x + w / 2, y + w + h * 0.6, kids).setDepth(33);
  }

  // ---------- tanıtımlar: L151 ray, L171 zincir ----------
  railGuide() {
    if (state.phase !== 'build' || this.drag || this.dialog) return null;
    if (state.round === TRAIN_LV && !META.trainTaught) {
      if (state.grid.some((t, i) => t && this.trackOf(i))) { META.trainTaught = true; saveMeta(); return null; }
      const R = this.rails && this.rails[0]; if (!R) return null;
      const turn = state.grid.findIndex((t, i) => t && [0, 1, 2, 3].some(d => this.trackOf(i, d)));   // rayın yanında ama başka yöne bakıyor
      if (turn >= 0) return { key: 'cevir' + turn, tap: this.cellCenter(turn), cells: [turn], say: yazi('ray.cevir') };
      return { key: 'ray', tap: { x: R.badge.x + 6 * D, y: R.badge.y + 8 * D }, say: yazi('ray.tanitim') };
    }
    if (state.round === TRAIN2_LV && !META.train2Taught) {
      const R = this.rails && this.rails.find(x => x.k === 2); if (!R) return null;
      this.fixT += 250; if (this.fixT > 5000) { META.train2Taught = true; saveMeta(); return null; }   // tutorial() 0,25 sn'de bir sorar
      return { key: 'ray2', tap: { x: R.badge.x + 6 * D, y: R.badge.y + 8 * D }, say: yazi('ray.ikinci', { n: RULES.trainFirst + RULES.trainStay }) };
    }
    if (state.round === CHAIN_LV && !META.chainTaught) {
      const T = LEVELS[CHAIN_LV].tiles, z = Object.keys(T).map(Number).filter(i => T[i] === 'chain');
      if (z.some(i => state.grid[i])) { META.chainTaught = true; saveMeta(); return null; }
      const h = this.helpBase().find(x => z.includes(x[0]) && state.kit[x[1]] > 0), i = h ? h[0] : z[0], sl = this.slots.find(x => (h ? x.type === h[1] : state.kit[x.type] > 0));
      if (i == null || !sl) return null;
      const c = this.cellCenter(i);
      return { key: 'zincir' + i, drag: [{ x: sl.x, y: sl.y }, c], cells: [i], ring: sl.type, say: yazi('karo.zincir.tanitim') };
    }
    return null;
  }
}
