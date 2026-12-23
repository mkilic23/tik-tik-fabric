// ---------- leveller ----------
// Leveller data/packs/*.json içinde durur; her level bağımsızdır (kendi ızgarası ve kitiyle sıfırdan başlar).
// Oyun sırasında level üretilmez: paketteki level herkeste aynıdır. Yayınlanmış levelin id'si değişmez, silinmez;
// yeni level en sona eklenir (npm run uret). Hedefler botla ölçülür (npm run kalibre -- --hedef).
//
// Paketteki bir level:
//   id     kalıcı kimlik (kayıt ve istatistik bununla tutulur)
//   kind   T öğretici, B nefes, N normal, H zor/patron, P bulmaca (bandı sim/measure.ts BANDS)
//   area   tema (data/areas.ts AREAS sırası; levelin sırasından gelen temayla aynı olmalı)
//   grid   satırlar: '.' kare, '#' kapalı, c ❄ serin, h 🔥 sıcak, m ⚡ ana hat, i 🧊 buz (en fazla 6x6)
//   kit, time (sn), money (başlangıç 💎), heat (ısınma çarpanı), boom (patlama geri sayımı), goal (✦)
//   par    ★2 süresi (sn): hedefe bu sürede varan yıldızı alır; botla ölçülür (npm run kalibre -- --par)
//   task   ★3 görevi: perfect (en az n Mükemmel), money (en az n 💎), cool (hiçbiri kızmasın),
//          pressure (basınç %n'i geçmesin), maxRep (en fazla n tamir)
//   hard, boss ('heat' | 'jolt' | 'final'), idea (levelin fikri)
//   order  📋 sıralı sipariş adımları   race  🏁 Rıza hedefe sürenin bu kadarında varır
//   help   💡 yardım düzeni [kare, makine, yön] (npm run kalibre -- --yardim)
//   fixed  🔩 Çakılı Makine [kare, makine, yön]: baştan yerinde durur, taşınmaz, dönmez, kitte sayılmaz
//   gold   ✨ altın saat aralığı (sn)     steam 💨 sızıntı sayısı
import { AREAS } from './areas';
import pack1 from './packs/pack-001.json';
import pack2 from './packs/pack-002.json';
import pack3 from './packs/pack-003.json';
import pack4 from './packs/pack-004.json';
import pack5 from './packs/pack-005.json';
import { yazi } from '../dil';
export { AREAS };

const PACKS: any[] = [pack1, pack2, pack3, pack4, pack5];
const TILE = { c: 'cool', h: 'hot', m: 'main', s: 'hotcool', r: 'coolhot', i: 'ice', z: 'chain' };   // s, r: Vardiya Karosu, koşunun yarısında değişir; i: Buz Karosu; z: Zincir Karosu
const TRACK = { t: 1, u: 2 };   // Ray Karosu: makine konmaz, t önce gelen tren, u arada gelen ikinci tren

// paketteki kayıttan oyunun kullandığı level nesnesi
export function buildLevel(d): any {
  const mask = new Array(36).fill(false), tiles = {}, track: any = {};
  d.grid.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '#') return; if (TRACK[ch]) { track[r * 6 + c] = TRACK[ch]; return; } mask[r * 6 + c] = true; if (TILE[ch]) tiles[r * 6 + c] = TILE[ch]; }));
  return {
    ...d, kit: { crank: 0, press: 0, mint: 0, fan: 0, ...d.kit }, mask, tiles, track, cols: d.grid[0].length, rows: d.grid.length, puzzle: d.kind === 'P',
    hard: !!d.hard, boss: d.boss || null, order: d.order || null, race: d.race || 0, gold: d.gold || 0, steam: d.steam || 0, flip: d.flip || 0.5, fixed: d.fixed || [],
  };
}
export const LEVELS: any[] = PACKS.flatMap(p => p.levels.map(buildLevel));
export const NLEV = LEVELS.length;   // yayındaki level sayısı (Günlük Vardiya hariç, bkz. data/daily.ts DAILY)
export const LCLASS = LEVELS.map(L => L.kind);
export const levelIndex = (id) => LEVELS.findIndex(L => L && L.id === id);
export const AUTO_LV = levelIndex('p1-19');   // 🔧 Otomaton tanıtım leveli
export const FUSE_LV = levelIndex('p1-21');   // 🛡 Sigorta Kutusu tanıtım leveli

export const SHIFT_LV = levelIndex('p3-31');  // 🕐 Vardiya Karosu tanıtım leveli
export const ICE_LV = levelIndex('p4-01');     // 🧊 Buz Karosu tanıtım leveli
export const TRAIN_LV = levelIndex('p5-01');   // 🚂 Ray Karosu tanıtım leveli (ikinci tren TRAIN2_LV)
export const TRAIN2_LV = levelIndex('p5-11');
export const CHAIN_LV = levelIndex('p5-21');   // ⛓ Zincir Karosu tanıtım leveli
export const FIXED_LV = levelIndex('p4-21');   // 🔩 Çakılı Makine tanıtım leveli
export const WALL_LV = levelIndex('p3-11');   // 🧱 Yalıtım Bölmesi tanıtım leveli

// ✨ Altın saat: levelin 'gold' aralığında rastgele bir makine 'dur' saniye parlar, çıktısı 'mult' kat olur
export const GOLD = { dur: 10, mult: 3 };
// 💨 sızıntı için tercih edilen kareler (ortaya yakın), sonra geri kalanlar
export const STEAM_SPOTS = [14, 21, 15, 20, 9, 26, 13, 22, 8, 27, 16, 19];
for (let i = 0; i < 36; i++) if (!STEAM_SPOTS.includes(i)) STEAM_SPOTS.push(i);

export const RES_SYM = { spark: '✦', money: '💎' };
// hedefin kısa yazısı: "✦ 40" ya da "✦6 → 💎3 → ✦6"
export function goalText(L) { return L.order ? L.order.map(o => RES_SYM[o.res] + o.n).join(' → ') : `✦ ${L.goal}`; }
// level penceresindeki küçük etiketler
export function levelTags(L) {
  const t = [];
  if (L.order) t.push(yazi('etiket.sirali'));
  if (L.race) t.push(yazi('etiket.riza'));
  if (L.steam) t.push('💨 x' + L.steam);
  if (L.gold) t.push(yazi('etiket.altin'));
  const tl = { cool: '❄', hot: '🔥', main: '⚡', hotcool: '🔥›❄', coolhot: '❄›🔥', ice: '🧊' };
  Object.values(L.tiles || {}).forEach((x: any) => t.push(tl[x]));
  return t.join('   ');
}

// kitin kısa yazısı: "2 Krank · 3 Pres · 1 Fan"
export function kitText(L) {
  const nm = { crank: yazi('makine.krank.ad'), press: yazi('makine.pres.ad'), mint: yazi('makine.basici.ad'), fan: yazi('makine.fan.ad'), auto: yazi('makine.otomaton.ad'), fuse: yazi('makine.sigorta.ad'), wall: yazi('makine.bolme.ad'), ring: yazi('modul.halka.ad'), plate: yazi('modul.plaka.ad') };
  return Object.keys(nm).filter(k => L.kit[k]).map(k => `${L.kit[k]} ${nm[k]}`).join(' · ');
}

// ★2: hedefe kaç sn'de varıldı (ekranda görünen tam sayı) ve levelin par süresine yetti mi
export const tookSecs = (total, left) => Math.max(1, Math.round(total - left));
export const inPar = (L, took) => took <= L.par;

// görevin yazısı
export function taskText(t) {
  if (t.type === 'perfect') return yazi('gorev.mukemmel', { n: t.n });
  if (t.type === 'money') return yazi('gorev.para', { n: t.n });
  if (t.type === 'cool') return yazi('gorev.kizmasin');
  if (t.type === 'pressure') return yazi('gorev.basinc', { n: t.n });
  if (t.type === 'maxRep') return yazi('gorev.tamir', { n: t.n });
  return '';
}
// görevin kısa yazısı (level penceresinde ikonla birlikte)
export function taskShort(t) {
  if (t.type === 'perfect') return `${t.n}`;
  if (t.type === 'money') return `${t.n}`;
  if (t.type === 'cool') return yazi('gorev.kizmasin.kisa');
  if (t.type === 'pressure') return yazi('gorev.basinc.kisa', { n: t.n });
  if (t.type === 'maxRep') return yazi('gorev.tamir.kisa', { n: t.n });
  return '';
}
// görevin durumu: s = level içi sayaçlar (state.task)
export function taskState(t, s) {
  s = s || {};
  if (t.type === 'perfect') return { ok: (s.perfect || 0) >= t.n, failed: false, prog: yazi('gorev.mukemmel.durum', { a: Math.min(s.perfect || 0, t.n), n: t.n }) };
  if (t.type === 'money') return { ok: (s.earned || 0) >= t.n, failed: false, prog: `${Math.min(s.earned || 0, t.n)}/${t.n} 💎` };
  if (t.type === 'cool') return { ok: !s.hot, failed: !!s.hot, prog: s.hot ? yazi('gorev.kizmasin.oldu') : yazi('gorev.kizmasin.durum') };
  if (t.type === 'pressure') return { ok: (s.maxP || 0) <= t.n, failed: (s.maxP || 0) > t.n, prog: yazi('gorev.basinc.durum', { a: Math.round(s.maxP || 0), n: t.n }) };
  if (t.type === 'maxRep') return { ok: (s.repairs || 0) <= t.n, failed: (s.repairs || 0) > t.n, prog: yazi('gorev.tamir.durum', { a: s.repairs || 0, n: t.n }) };
  return { ok: false, failed: false, prog: '' };
}
