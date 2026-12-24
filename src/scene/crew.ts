// ---------- 👷 Ustalar = fabrikanın vardiya tezgâhı ----------
// Dükkan ile aynı duvar ve raf. Her katta iki usta tezgâhın arkasında durur; tezgâhın önünde pirinç isim levhası,
// altında artısı (▲) ve eksisi (▼) yazan karton, en altta durumu (fiyat, Seç ya da ✓). Seçili ustanın lambası yanar. Sayfa statik.
import Phaser from 'phaser';
import { sfx } from '../audio';
import { assetImage } from '../assets';
import { ENG, RANKS, rankOf } from '../data/progress';
import { META } from '../state';
import { D, FRAME, FS, UI } from '../theme';
import { fit, icon as uiIcon, pill as uiPill, txt as uiTxt } from '../ui';
import { avatarBadge } from './profile';
import { shelfBoard, shelfRails, tag, wallBg } from './shelf';
import { yazi } from '../dil';

const INK = FRAME.dark, CARD = 72 * D;   // etki kartonunun boyu
export const crewPick = () => META.pick || 'cirak';
export const crewLocked = (key) => !!ENG[key].lock && !META.eng[key] && (META.unlocked || 0) < ENG[key].lock;
export const crewWins = (key) => (META.engWin && META.engWin[key]) || 0;
// ustalık renkleri: çelik (rozetsiz), bronz, gümüş, altın
export const RANK_COL = [[0x8a92a4, 0x5a6274], [0xe0965a, 0x94552a], [0xdfe6f0, 0x8a94a8], [0xffd84a, 0xb07a10]];

// yön oku: ▲ yeşil artı, ▼ kırmızı eksi
export function arrow(g, x, y, up, r = 8 * D) {
  const s = up ? 1 : -1;
  g.fillStyle(INK, 1).fillTriangle(x - r * 1.5, y + s * r * 1.1, x + r * 1.5, y + s * r * 1.1, x, y - s * r * 1.45);
  g.fillStyle(up ? UI.go : UI.danger, 1).fillTriangle(x - r, y + s * r * 0.8, x + r, y + s * r * 0.8, x, y - s * r * 0.9);
}
// ustalık madalyası: kurdeleli yuvarlak, içinde rütbe sayısı
export function medal(sc, x, y, rank, r = 13 * D) {
  const k = sc.add.container(x, y), g = sc.add.graphics(), [hi, lo] = RANK_COL[rank];
  g.fillStyle(INK, 1).fillCircle(0, 0, r + 2.5 * D).fillStyle(lo, 1).fillCircle(0, 0, r).fillStyle(hi, 1).fillCircle(0, 0, r * 0.78);
  k.add([g, uiIcon(sc, 'crown', r * 1.15)]);
  return k;
}

export function pageCrew(M) {
  const W = M.W, H = M.H, pad = 10 * D;
  wallBg(M);
  const top = M.header(yazi('sekme.ustalar')), bot = H - M.barH;
  const sc = M.add.container(0, 0), A = (o) => { sc.add(o); return o; };
  const back = M.add.container(0, 0); sc.add(back);
  const L = pad + 14 * D, iw = W - L * 2, cw = iw / 2, S = Math.min(cw * 0.86, 132 * D);
  const keys = Object.keys(ENG), sel = crewPick();
  let y = top + 14 * D;
  for (let r = 0; r * 2 < keys.length; r++) {
    const list = keys.slice(r * 2, r * 2 + 2), bodyY = y + 24 * D + S, light = M.add.graphics(), front = M.add.graphics();
    back.add(light);
    // lambalar ve gövdeler tezgâhın arkasında
    list.forEach((key, i) => {
      const x = L + cw * (i + 0.5), on = key === sel, locked = crewLocked(key);
      if (on) light.fillStyle(0xffe9a0, 0.3).fillTriangle(x - 14 * D, y + 14 * D, x + 14 * D, y + 14 * D, x + cw * 0.46, bodyY).fillTriangle(x - 14 * D, y + 14 * D, x - cw * 0.46, bodyY, x + cw * 0.46, bodyY);
      light.lineStyle(2 * D, INK, 1).lineBetween(x, y - 14 * D, x, y);
      light.fillStyle(INK, 1).fillTriangle(x - 20 * D, y + 14 * D, x + 20 * D, y + 14 * D, x, y - 6 * D);
      light.fillStyle(on ? 0x2f8a6a : 0x4a5060, 1).fillTriangle(x - 16.5 * D, y + 12 * D, x + 16.5 * D, y + 12 * D, x, y - 3 * D);
      light.fillStyle(on ? 0xfff0b0 : 0x2a2f3c, 1).fillCircle(x, y + 15 * D, 6 * D);
      const im = assetImage(M, 'body_' + key, S), b: any = im || avatarBadge(M, 0, 0, S * 0.8, key, 'copper');
      if (im) { im.setScale(im.scale * Math.min(1, cw * 0.94 / im.displayWidth)); if (locked) im.setTintFill(0x1c1440).setAlpha(0.85); }
      b.setPosition(x, bodyY - (im ? im.displayHeight / 2 : S * 0.4) + 8 * D); A(b); if (b.syncMask) b.syncMask();
      if (locked) A(uiIcon(M, 'lock', 44 * D)).setPosition(x, bodyY - S * 0.42);
    });
    const { tagY, faceY } = shelfBoard(M, A, bodyY + 10 * D);
    A(front);
    list.forEach((key, i) => {
      const e = ENG[key], x = L + cw * (i + 0.5), on = key === sel, own = !!META.eng[key], locked = crewLocked(key), rank = rankOf(crewWins(key));
      // isim levhası tezgâhın ön yüzünde; rengi ustalık rütbesi
      const t = fit(uiTxt(M, 0, 0, e.name, FS.s, UI.dark).setOrigin(0.5), cw - 44 * D), nw = Math.max(92 * D, t.width + 28 * D), nh = 30 * D, [hi, lo] = RANK_COL[rank];
      front.fillStyle(INK, 1).fillRoundedRect(x - nw / 2 - 2.5 * D, faceY - nh / 2 - 2.5 * D, nw + 5 * D, nh + 5 * D, 8 * D);
      front.fillStyle(lo, 1).fillRoundedRect(x - nw / 2, faceY - nh / 2, nw, nh, 6 * D).fillStyle(rank ? hi : 0xe8dcc0, 1).fillRoundedRect(x - nw / 2 + 2.5 * D, faceY - nh / 2 + 2 * D, nw - 5 * D, nh - 6 * D, 4 * D);
      [-1, 1].forEach(s => front.fillStyle(lo, 1).fillCircle(x + s * (nw / 2 - 7 * D), faceY - 1 * D, 2.5 * D));
      A(t.setPosition(x, faceY));
      if (rank) A(medal(M, x + nw / 2 + 2 * D, faceY - 12 * D, rank));
      // etki kartonu: her satır ok + ikon + sayı, büyük punto
      const g = A(M.add.graphics()), ew = cw - 10 * D, eh = CARD, ey = tagY + 12 * D;
      front.lineStyle(2 * D, 0x5a4030, 1).lineBetween(x - ew * 0.3, tagY - 4 * D, x - ew * 0.3, ey + 4 * D).lineBetween(x + ew * 0.3, tagY - 4 * D, x + ew * 0.3, ey + 4 * D);
      g.fillStyle(INK, 1).fillRoundedRect(x - ew / 2 - 2 * D, ey - 2 * D, ew + 4 * D, eh + 4 * D, 9 * D).fillStyle(0xf3e2c0, 1).fillRoundedRect(x - ew / 2, ey, ew, eh, 7 * D);
      const lines = (e.fx.length ? e.fx : [['', 'star', yazi('usta.cirak.kisa')]]).map(([d, ic, v]) => {
        const c = M.add.container(0, 0), ag = M.add.graphics(), ax = d ? 26 * D : 0, vt = uiTxt(M, ax + 36 * D, 0, v, FS.l, UI.dark).setOrigin(0, 0.5);
        if (d) arrow(ag, 9 * D, 0, d === 'up', 7 * D); c.add([ag, uiIcon(M, ic, 28 * D).setPosition(ax + 16 * D, 0), vt]); c.pw = ax + 36 * D + vt.width; return c;
      });
      const lw = Math.max(...lines.map(c => c.pw)), k = Math.min(1, (ew - 12 * D) / lw);
      lines.forEach((c, n) => A(c.setScale(k).setPosition(x - lw * k / 2, ey + eh / 2 + (n - (lines.length - 1) / 2) * 32 * D)));
      // durum
      const sy = ey + eh - 4 * D;
      if (locked) A(uiPill(M, x, sy + 28 * D, 'lock', yazi('genel.lv', { n: e.lock + 1 }), { h: 32 * D, size: FS.s, alpha: 1 }));
      else A(tag(M, x, sy, e.cost, on ? { on: true, label: yazi('usta.secili') } : own ? { label: yazi('usta.sec') } : { can: META.scrap >= e.cost }));
      const h = sy + 50 * D - y, z = A(M.add.zone(x, y + h / 2, cw - 4 * D, h).setInteractive());
      z.on('pointerup', () => { const p = M.input.activePointer; if ((M.drag && M.drag.moved) || p.y < top || p.y > bot) return; if (locked) { M.lockTip(e.lock + 1); return; } sfx.tap(); M.engAsk(key); });
    });
    y = tagY + 12 * D + CARD + 72 * D;
  }
  shelfRails(M, back, top, y);
  M.scrollBox = { k: sc, base: 0, min: -Math.max(0, y - bot), max: 0 };
  M.setScroll(M.crewScroll || 0);
}

// ustalık satırı (Pano): madalya + dolan çubuk + kazanılan / sıradaki
export function rankRow(sc, key) {
  const k = sc.add.container(0, 0), g = sc.add.graphics(), wins = crewWins(key), rank = rankOf(wins), next = RANKS[rank], w = 150 * D, h = 18 * D;
  const from = rank ? RANKS[rank - 1] : 0, f = next ? Phaser.Math.Clamp((wins - from) / (next - from), 0, 1) : 1, col = RANK_COL[Math.min(3, rank + 1)];
  g.fillStyle(INK, 1).fillRoundedRect(-w / 2 - 2 * D, -h / 2 - 2 * D, w + 4 * D, h + 4 * D, h / 2 + 2 * D).fillStyle(0xb8a888, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  if (f > 0) g.fillStyle(col[0], 1).fillRoundedRect(-w / 2, -h / 2, Math.max(h, w * f), h, h / 2);
  k.add([g, medal(sc, -w / 2 - 8 * D, 0, Math.min(3, rank + 1), 15 * D), uiTxt(sc, 6 * D, 0, next ? `${wins}/${next}` : String(wins), FS.s).setOrigin(0.5)]);
  return k;
}
