// ---------- 📅 Günlük Vardiya ----------
// Her gün aynı tohumlu level: tohum = yerel tarih (YYYY-MM-DD), sunucu yok, herkeste aynı çıkar.
// Taban, 2. bölgenin ölçülmüş levellerinden biri (yeni makine tanıtmayanlar); ızgara tohuma göre aynalanabilir.
// Can harcamaz, sınırsız denenir. Hurda: günün en iyi yıldızına göre, sadece artış kadar.
import { LEVELS, NLEV } from './levels';

export const DAILY = NLEV;                       // LEVELS[DAILY] = bugünün vardiyası (oynanırken kurulur)
export const DAILY_UNLOCK = 10;                  // L10 (ilk patron) geçilince açılır
const POOL = [10, 11, 12, 13, 14, 16, 17];       // L11-L18 (bulmaca ve Otomaton tanıtımı hariç)
export const DAILY_SCRAP = [0, 3, 5, 8];         // ★ sayısına göre toplam hurda
export const DAILY_CHEST = 10;                   // 7. gün sandığı
const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

export function dayKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export function dayLabel(d = new Date()) { return `${d.getDate()} ${AY[d.getMonth()]}`; }
function prevKey(key) { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1)); }
// gece yarısına kalan ms
export function msToMidnight(now = new Date()) { const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1); return t.getTime() - now.getTime(); }
function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

// bugünün levelini LEVELS[DAILY]'ye kurar
export function makeDaily(key = dayKey()) {
  if (LEVELS[DAILY] && LEVELS[DAILY].daily === key) return LEVELS[DAILY];
  const h = hash('vardiya' + key), base = POOL[h % POOL.length], flip = (h >>> 8) & 1;
  const B = LEVELS[base], L = JSON.parse(JSON.stringify(B));
  if (flip) {   // yatay ayna: kapalı kareler ve sabit kareler birlikte
    const m = new Array(36).fill(false), t = {};
    L.mask.forEach((b, i) => { if (b) m[Math.floor(i / 6) * 6 + (L.cols - 1 - i % 6)] = true; });
    Object.keys(L.tiles || {}).forEach(k => { const i = +k; t[Math.floor(i / 6) * 6 + (L.cols - 1 - i % 6)] = L.tiles[k]; });
    L.mask = m; L.tiles = t;
  }
  L.daily = key; L.base = base; L.boss = null; L.hard = false;
  LEVELS[DAILY] = L;
  return L;
}

// kayıt: META.daily = { key, best (bugünkü en iyi ★), streak, last (seriye sayılan son gün), chest }
export function dailyInfo(META, key = dayKey()) {
  const d = META.daily || {};
  const best = d.key === key ? d.best || 0 : 0, played = d.key === key && !!d.played;
  // seri: son sayılan gün bugün ya da dün değilse kopmuştur
  const alive = d.last === key || d.last === prevKey(key);
  return { best, played, streak: alive ? d.streak || 0 : 0, today: d.last === key };
}
// vardiya bitti: en iyi yıldız ve seri güncellenir; kazanılan hurda ve sandık döner
export function dailyFinish(META, stars, key = dayKey()) {
  const d = META.daily = META.daily || {};
  if (d.key !== key) { d.key = key; d.best = 0; d.played = false; }
  const old = d.best || 0, nb = Math.max(old, stars);
  const scrap = DAILY_SCRAP[nb] - DAILY_SCRAP[old];
  d.best = nb; d.played = true;
  let dot = false, chest = false;
  if (d.last !== key) {
    d.streak = d.last === prevKey(key) ? (d.streak || 0) + 1 : 1;
    d.last = key; dot = true;
    if (d.streak % 7 === 0) chest = true;
  }
  const total = scrap + (chest ? DAILY_CHEST : 0);
  META.scrap += total;
  return { scrap, chest, dot, streak: d.streak, best: nb };
}
// noktalarda gösterilecek dolu sayısı (7'lik tur)
export function streakDots(streak) { return streak <= 0 ? 0 : ((streak - 1) % 7) + 1; }
