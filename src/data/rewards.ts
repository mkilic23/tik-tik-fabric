// ---------- ödüller: vardiya takvimi, harita sandıkları, kozmetikler, dükkan malzemeleri ----------
// GDD §14: ganimet kutusu yok. Bütün sandıkların içeriği açılmadan önce görünür; çeşitlilik takvimden gelir.
import { BOOST } from './progress';
import { AREAS } from './areas';
import { yazi } from '../dil';

// kozmetikler: oyunun gücünü değiştirmez. Her biri hurdayla alınır; Krom, Festival ve patlamalar 4 parça toplanınca da açılır.
// lock: açılacağı level indeksi (0'dan). area: bölüm görünümünün teması (areas.ts); rengi ve süsü skin.ts'te
const bolum = (area, name, cost) => ({ name, kind: 'skin', cost, icon: '🎨', area, lock: AREAS[area].from });
export const COSMETICS: Record<string, { name: string; kind: string; cost: number; icon: string; lock?: number; area?: number }> = {
  chrome:   { name: yazi('gorunum.krom'),     kind: 'skin', cost: 30, icon: '✨' },
  festival: { name: yazi('gorunum.festival'), kind: 'skin', cost: 40, icon: '🏮', lock: 20 },
  liman: bolum(3, yazi('bolge.liman.kisa'), 45),
  dokum: bolum(4, yazi('bolge.dokum.kisa'), 60),
  sera:  bolum(5, yazi('bolge.sera.kisa'), 80),
  kule:  bolum(6, yazi('bolge.kule.kisa'), 80),
  buz:   bolum(7, yazi('bolge.buz.kisa'), 80),
  pas:   bolum(8, yazi('gorunum.pas'), 80),
  gar:   bolum(9, yazi('bolge.gar.kisa'), 80),
  seker: bolum(10, yazi('bolge.seker.kisa'), 80),
  fuar:  bolum(11, yazi('bolge.fuar.kisa'), 100),
  confetti: { name: yazi('gorunum.konfeti'), kind: 'boom', cost: 15, icon: '🎉' },
  foam:     { name: yazi('gorunum.kopuk'),   kind: 'boom', cost: 20, icon: '💨' },
  firework: { name: yazi('gorunum.havai'),   kind: 'boom', cost: 35, icon: '✨', lock: 30 },
};
export const PIECES = 4;
const PIECE_ORDER = ['chrome', 'confetti', 'festival', 'foam', 'firework'];   // parça her zaman sıradaki açılmamış kozmetiğe gider (önceden belli)
export const cosLocked = (META, id) => { const c = COSMETICS[id]; return !!c.lock && !(META.cos && META.cos.own && META.cos.own[id]) && (META.unlocked || 0) < c.lock; };
// rafta görünenler: açık olanların hepsi + sıradaki tek kilitli ürün
export function shelfIds(META, kind) {
  const ids = Object.keys(COSMETICS).filter(id => COSMETICS[id].kind === kind), next = ids.find(id => cosLocked(META, id));
  return ids.filter(id => !cosLocked(META, id) || id === next);
}

export function cosState(META) {
  META.cos = META.cos || {};
  const c = META.cos; c.own = c.own || {}; c.parts = c.parts || {}; c.skin = c.skin || 'copper'; c.boom = c.boom || 'smoke';
  return c;
}
export function nextPiece(META) { const c = cosState(META); return PIECE_ORDER.find(id => !c.own[id]) || null; }
// bir parça ver: 4'e varınca kozmetik açılır (hepsi açıksa 🔩 5 verilir)
export function givePiece(META) {
  const c = cosState(META), id = nextPiece(META);
  if (!id) { META.scrap += 5; return { id: null, scrap: 5 }; }
  c.parts[id] = (c.parts[id] || 0) + 1;
  let unlocked = false;
  if (c.parts[id] >= PIECES) { c.own[id] = true; c.parts[id] = PIECES; unlocked = true; }
  return { id, n: c.parts[id], unlocked };
}
export function buyCos(META, id, price) {
  const c = cosState(META);
  if (c.own[id] || META.scrap < price) return false;
  META.scrap -= price; c.own[id] = true; c.parts[id] = PIECES; return true;
}

// ödül: { scrap, boost: {time,cool,cash}, inf (dk), wrench, piece }
export function giveReward(META, r) {
  const out: any = [];
  if (r.scrap) { META.scrap += r.scrap; out.push(`🔩 +${r.scrap}`); }
  if (r.boost) Object.keys(r.boost).forEach(k => { META.boost[k] = (META.boost[k] || 0) + r.boost[k]; out.push(`${BOOST[k].icon} +${r.boost[k]}`); });
  if (r.inf) { META.infUntil = Math.max(Date.now(), META.infUntil || 0) + r.inf * 60000; out.push(yazi('odul.sinirsizCan', { n: r.inf })); }
  if (r.wrench) { META.wrench = (META.wrench || 0) + r.wrench; out.push(`🔧 +${r.wrench}`); }
  if (r.piece) { const p = givePiece(META); out.piece = p; out.push(p.id ? `🧩 ${COSMETICS[p.id].name} ${p.n}/${PIECES}` : `🔩 +${p.scrap}`); if (p.unlocked) out.push(yazi('odul.acildi', { ikon: COSMETICS[p.id].icon, ad: COSMETICS[p.id].name })); }
  return out;
}
// ödülün kısa ikonu (takvimde gösterilir)
export function rewardIcon(r) {
  if (r.piece) return '🎁';
  if (r.scrap) return '🔩';
  if (r.inf) return '❤️';
  if (r.wrench) return '🔧';
  if (r.boost) return BOOST[Object.keys(r.boost)[0]].icon;
  return '';
}
export function rewardText(r) {
  if (r.piece) return '';
  if (r.scrap) return `${r.scrap}`;
  if (r.inf) return `${r.inf}'`;
  if (r.wrench) return 'x1';
  if (r.boost) return r.boost.time ? '+15' : 'x1';
  return '';
}
// 📅 7 günlük vardiya takvimi: Günlük Vardiya'yı arka arkaya oynadıkça ilerler (gün = seri noktası)
export const CALENDAR = [
  { boost: { cool: 1 } },
  { scrap: 2 },
  { inf: 30 },
  { boost: { time: 1 } },
  { scrap: 3 },
  { wrench: 1 },
  { scrap: 5, boost: { cool: 1, cash: 1 }, piece: 1 },   // 7. gün büyük sandık
];

// 🗺 harita sandıkları (her 5 levelde, ilk geçişte): sırayla 🔩 5 / güçlendirici x2 / kozmetik parça
export function mapChest(n) {
  const k = Math.floor((n + 1) / 5) - 1;
  return [{ scrap: 5 }, { boost: { time: 1, cool: 1 } }, { piece: 1 }][((k % 3) + 3) % 3];
}

// 🛒 dükkan malzemeleri
export const WRENCH_COST = 4;          // 🔧 Anahtar: koşuda bir makineyi anında Mükemmel tamir eder, levelde 1 kez
export const CONT_COST = 6;            // Devam et: süre bitince bir kez +15 sn (süre yıldızı gider)
export const CONT_SECS = 15;
export const PACK_COST = 8;            // güçlendirici paketi: her türden 1
// günün teklifi: tarihe göre açılmamış bir kozmetik %30 indirimli (geri sayım yok)
export function dailyOffer(META, key) {
  const c = cosState(META), ids = Object.keys(COSMETICS).filter(id => !c.own[id] && !cosLocked(META, id));
  if (!ids.length) return null;
  let h = 0; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const id = ids[h % ids.length];
  return { id, price: Math.round(COSMETICS[id].cost * 0.7) };
}
