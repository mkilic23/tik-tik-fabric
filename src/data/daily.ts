// ---------- 📅 Günlük Vardiya ----------
// Her gün aynı tohumlu level: tohum = yerel tarih (YYYY-MM-DD), sunucu yok, herkeste aynı çıkar.
// Taban, 2. bölgenin ölçülmüş levellerinden biri (yeni makine tanıtmayanlar); ızgara tohuma göre aynalanabilir.
// Can harcamaz, sınırsız denenir. Hurda: günün en iyi yıldızına göre, sadece artış kadar.
import { LEVELS } from './levels';
import { CALENDAR, giveReward } from './rewards';
import { yazi } from '../dil';

export const DAILY = 9999;                       // sabit yuva: LEVELS[DAILY] = bugünün vardiyası (oynanırken kurulur); level sayısı artınca kaymaz
export const DAILY_UNLOCK = 10;                  // L10 (ilk patron) geçilince açılır
const POOL = [10, 11, 12, 13, 14, 16, 17];       // L11-L18 (bulmaca ve Otomaton tanıtımı hariç)
// hurda ana ilerlemeyi desteklesin, önüne geçmesin: haftada en fazla 7x3 + 5 = 26 (bütün Atölye yükseltmeleri ~143)
export const DAILY_SCRAP = [0, 1, 2, 3];         // ★ sayısına göre toplam hurda
// günün bükülmesi: tabana tek kural değişikliği (her gün tohumla biri). goal = hedef çarpanı: 7 taban x 2 mod x 2 tohum bot ölçümünde bükülmesiz hâle göre üretim oranının medyanı (2026-11-30)
export const TWISTS = {
  gold:  { icon: '✨', name: yazi('vardiya.altin.uzun'), goal: 1.12 },
  steam: { icon: '💨', name: yazi('vardiya.buhar.uzun'), goal: 0.96 },
  tile:  { icon: '', name: yazi('vardiya.kare.uzun'), goal: 1 },
  press: { icon: '+1', name: yazi('vardiya.pres.uzun'), goal: 1.1 },
  rush:  { icon: '⏱', name: yazi('vardiya.acele.uzun'), goal: 0.84 },
};
// ★2 süresi: bükülme hedefe varış süresini tabana göre değiştirir, o yüzden ayrı ölçüldü (sim/measure.ts measurePar, 2026-12-22).
// Taban levelin hedefi ya da süresi değişirse yeniden ölç: npm run kalibre -- d10:gold par aralığını kontrol eder. Sabit kare tabanla aynı.
const TW_PAR = {
  10: { gold: 42, steam: 44, rush: 36 },
  11: { gold: 61, steam: 60, press: 55, rush: 53 },
  12: { gold: 55, steam: 53, press: 53, rush: 44 },
  13: { gold: 64, steam: 57, rush: 50 },
  14: { gold: 43, steam: 41, rush: 36 },
  16: { gold: 78, steam: 87, rush: 68 },
  17: { gold: 91, steam: 80, rush: 71 },
};
const TW_KEYS = Object.keys(TWISTS);
const AY = [yazi('ay.1'), yazi('ay.2'), yazi('ay.3'), yazi('ay.4'), yazi('ay.5'), yazi('ay.6'), yazi('ay.7'), yazi('ay.8'), yazi('ay.9'), yazi('ay.10'), yazi('ay.11'), yazi('ay.12')];

export function dayKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export const monthShort = (d = new Date()) => AY[d.getMonth()];
export function dayLabel(d = new Date()) { return yazi('ay.gun', { gun: d.getDate(), ay: monthShort(d) }); }
function prevKey(key) { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1)); }
// gece yarısına kalan ms
export function msToMidnight(now = new Date()) { const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1); return t.getTime() - now.getTime(); }
function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

// bugünün levelini LEVELS[DAILY]'ye kurar
export function twistIcon(L) { if (!L.twist) return ''; if (L.twist === 'tile') return ({ cool: '❄', hot: '🔥', main: '⚡' })[L.twistTile]; return TWISTS[L.twist].icon; }
export function twistWord(L) { if (L.twist === 'tile') return ({ cool: yazi('karo.serin.ad'), hot: yazi('karo.sicak.ad'), main: yazi('karo.anaHat.ad') })[L.twistTile]; return ({ gold: yazi('vardiya.altin.kisa'), steam: yazi('vardiya.buhar.kisa'), press: yazi('vardiya.pres.kisa'), rush: yazi('vardiya.acele.kisa') })[L.twist] || ''; }
export function makeDaily(key = dayKey()) {
  if (LEVELS[DAILY] && LEVELS[DAILY].daily === key) return LEVELS[DAILY];
  const h = hash('vardiya' + key), base = POOL[h % POOL.length], flip = (h >>> 8) & 1;
  let tw = TW_KEYS[(h >>> 12) % TW_KEYS.length];
  const L = buildDaily(base, flip, tw, h);
  L.daily = key;
  LEVELS[DAILY] = L;
  return L;
}
// kalibrasyon için: belli taban + bükülme (bot ölçümü)
export function dailyFor(base, tw) { const L = buildDaily(base, 0, tw || null, 7 << 16); L.daily = 'kalibre'; LEVELS[DAILY] = L; return L; }
export const DAILY_POOL = POOL;
function buildDaily(base, flip, tw, h) {
  const B = LEVELS[base], L = JSON.parse(JSON.stringify(B));
  if (flip) {   // yatay ayna: kapalı kareler ve sabit kareler birlikte
    const m = new Array(36).fill(false), t = {};
    L.mask.forEach((b, i) => { if (b) m[Math.floor(i / 6) * 6 + (L.cols - 1 - i % 6)] = true; });
    Object.keys(L.tiles || {}).forEach(k => { const i = +k; t[Math.floor(i / 6) * 6 + (L.cols - 1 - i % 6)] = L.tiles[k]; });
    L.mask = m; L.tiles = t;
  }
  L.id = 'gunluk'; L.base = base; L.boss = null; L.hard = false;
  // günün bükülmesi
  if (tw === 'press' && (L.kit.press + L.kit.mint >= L.kit.crank * 2 || base === 13 || base === 17)) tw = 'gold';   // yer yoksa ya da ölçümde dağınık çıktıysa (L14, L18) altın saat   // her Krank 2 makine besler: yer yoksa altın saat
  L.twist = tw;
  if (tw === 'gold') L.gold = 18;
  if (tw === 'steam') L.steam = Math.max(1, L.steam || 0);
  if (tw === 'tile') {   // ortaya yakın, mevcut sabit karelere bitişik olmayan 1 kare
    const types = ['cool', 'hot', 'main'], t = types[(h >>> 16) % 3];
    const cx = (L.cols - 1) / 2, cy = (L.rows - 1) / 2, used = Object.keys(L.tiles || {}).map(Number);
    const c = L.mask.map((b, i) => (b ? i : -1)).filter(i => i >= 0 && !used.some(u => Math.abs(u % 6 - i % 6) + Math.abs(Math.floor(u / 6) - Math.floor(i / 6)) <= 1))
      .sort((a, b) => Math.hypot(a % 6 - cx, Math.floor(a / 6) - cy) - Math.hypot(b % 6 - cx, Math.floor(b / 6) - cy))[(h >>> 20) % 3];
    if (c != null) { L.tiles = L.tiles || {}; L.tiles[c] = t; L.twistTile = t; } else L.twist = null;
  }
  if (tw === 'press') { L.kit.press += 1; L.heat = +(L.heat * 1.1).toFixed(3); }
  if (tw === 'rush') L.time = Math.round(L.time * 0.85);
  L.par = (TW_PAR[base] && TW_PAR[base][L.twist]) || B.par;
  const gm = L.twist ? TWISTS[L.twist].goal : 1;
  L.goal = Math.max(8, Math.round(L.goal * gm));
  if (Array.isArray(L.order)) L.order = L.order.map(o => ({ res: o.res, n: Math.max(2, Math.round(o.n * gm)) }));
  return L;
}

// kayıt: META.daily = { key, best (bugünkü en iyi ★), streak, last (seriye sayılan son gün), chest }
export function dailyInfo(META, key = dayKey()) {
  const d = META.daily || {};
  const best = d.key === key ? d.best || 0 : 0, played = d.key === key && !!d.played;
  // seri: son sayılan gün bugün ya da dün değilse kopmuştur
  const alive = d.last === key || d.last === prevKey(key);
  return { best, played, streak: alive ? d.streak || 0 : 0, today: d.last === key, cal: calDay(d) };
}
// vardiya bitti: en iyi yıldız ve seri güncellenir; kazanılan hurda ve sandık döner
export function dailyFinish(META, stars, key = dayKey()) {
  const d = META.daily = META.daily || {};
  if (d.key !== key) { d.key = key; d.best = 0; d.played = false; }
  const old = d.best || 0, nb = Math.max(old, stars);
  const scrap = DAILY_SCRAP[nb] - DAILY_SCRAP[old];
  d.best = nb; d.played = true;
  META.scrap += scrap;
  // 📅 günün ilk vardiyası: seri ilerler, takvimdeki o günün ödülü verilir (7. gün büyük sandık)
  let dot = false, day = 0, reward = null, got: any = [];
  if (d.last !== key) {
    d.streak = d.last === prevKey(key) ? (d.streak || 0) + 1 : 1;
    d.maxStreak = Math.max(d.maxStreak || 0, d.streak);
    // 📅 takvim günü seriden ayrı: sadece oynanınca ilerler, gün kaçırınca sıfırlanmaz (GDD §14, FOMO yok)
    const c0 = calDay(d); d.cal = (c0 >= 7 ? 0 : c0) + 1;
    d.last = key; dot = true;
    day = d.cal; reward = CALENDAR[day - 1];
    got = giveReward(META, reward);
  }
  return { scrap, dot, day, reward, got, piece: got.piece || null, chest: day === 7, streak: d.streak, best: nb };
}
// takvimde alınmış gün sayısı (eski kayıtlarda seriden türetilir)
export function calDay(d) { return d.cal != null ? d.cal : streakDots(d.streak || 0); }
// noktalarda gösterilecek dolu sayısı (7'lik tur)
export function streakDots(streak) { return streak <= 0 ? 0 : ((streak - 1) % 7) + 1; }
