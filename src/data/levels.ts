// ---------- leveller ----------
// Leveller data/packs/*.json içinde durur; her level bağımsızdır (kendi ızgarası ve kitiyle sıfırdan başlar).
// Oyun sırasında level üretilmez: paketteki level herkeste aynıdır. Yayınlanmış levelin id'si değişmez, silinmez;
// yeni level en sona eklenir (npm run uret). Hedefler botla ölçülür (npm run kalibre -- --hedef).
//
// Paketteki bir level:
//   id     kalıcı kimlik (kayıt ve istatistik bununla tutulur)
//   kind   T öğretici, B nefes, N normal, H zor/patron, P bulmaca (bandı sim/measure.ts BANDS)
//   area   AREAS sırası (tema)
//   grid   satırlar: '.' kare, '#' kapalı, c ❄ serin, h 🔥 sıcak, m ⚡ ana hat (en fazla 6x6)
//   kit, time (sn), money (başlangıç 💎), heat (ısınma çarpanı), boom (patlama geri sayımı), goal (✦)
//   task   ★3 görevi: perfect (en az n Mükemmel), money (en az n 💎), cool (hiçbiri kızmasın),
//          pressure (basınç %n'i geçmesin), maxRep (en fazla n tamir)
//   hard, boss ('heat' | 'jolt' | 'final'), idea (levelin fikri)
//   order  📋 sıralı sipariş adımları   race  🏁 Rıza hedefe sürenin bu kadarında varır
//   help   💡 yardım düzeni [kare, makine, yön] (npm run kalibre -- --yardim)
//   gold   ✨ altın saat aralığı (sn)     steam 💨 sızıntı sayısı
import pack1 from './packs/pack-001.json';

const PACKS: any[] = [pack1];
export const AREAS = [
  { name: "Nuri Usta'nın Atölyesi", short: 'Atölye',  sky: 0x5a4cc0, glow: 0xffb070 },
  { name: 'Şehir Siparişi',         short: 'Şehir',   sky: 0x2f78c0, glow: 0x9fe8f0 },
  { name: 'Fenerler Festivali',     short: 'Festival', sky: 0x8a3aa8, glow: 0xffe066 },
];
export const PER_AREA = 10;
const TILE = { c: 'cool', h: 'hot', m: 'main' };

// paketteki kayıttan oyunun kullandığı level nesnesi
export function buildLevel(d): any {
  const mask = new Array(36).fill(false), tiles = {};
  d.grid.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '#') return; mask[r * 6 + c] = true; if (TILE[ch]) tiles[r * 6 + c] = TILE[ch]; }));
  return {
    ...d, kit: { crank: 0, press: 0, mint: 0, fan: 0, ...d.kit }, mask, tiles, cols: d.grid[0].length, rows: d.grid.length, puzzle: d.kind === 'P',
    hard: !!d.hard, boss: d.boss || null, order: d.order || null, race: d.race || 0, gold: d.gold || 0, steam: d.steam || 0,
  };
}
export const LEVELS: any[] = PACKS.flatMap(p => p.levels.map(buildLevel));
export const NLEV = LEVELS.length;   // yayındaki level sayısı (Günlük Vardiya hariç, bkz. data/daily.ts DAILY)
export const LCLASS = LEVELS.map(L => L.kind);
export const levelIndex = (id) => LEVELS.findIndex(L => L && L.id === id);
export const AUTO_LV = levelIndex('p1-19');   // 🔧 Otomaton tanıtım leveli
export const FUSE_LV = levelIndex('p1-21');   // 🛡 Sigorta Kutusu tanıtım leveli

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
  if (L.order) t.push('📋 Sıralı sipariş');
  if (L.race) t.push('🏁 Rıza yarışı');
  if (L.steam) t.push('💨 x' + L.steam);
  if (L.gold) t.push('✨ Altın saat');
  const tl = { cool: '❄', hot: '🔥', main: '⚡' };
  Object.values(L.tiles || {}).forEach((x: any) => t.push(tl[x]));
  return t.join('   ');
}

// kitin kısa yazısı: "2 Krank · 3 Pres · 1 Fan"
export function kitText(L) {
  const nm = { crank: 'Krank', press: 'Pres', mint: 'Basıcı', fan: 'Fan', auto: 'Otomaton', fuse: 'Sigorta', ring: 'Halka', plate: 'Plaka' };
  return Object.keys(nm).filter(k => L.kit[k]).map(k => `${L.kit[k]} ${nm[k]}`).join(' · ');
}

// görevin yazısı
export function taskText(t) {
  if (t.type === 'perfect') return `En az ${t.n} Mükemmel tamir yap`;
  if (t.type === 'money') return `Bu levelde en az ${t.n} 💎 üret`;
  if (t.type === 'cool') return 'Hiçbir makine tamamen kızmasın';
  if (t.type === 'pressure') return `Basınç %${t.n}'i hiç geçmesin`;
  if (t.type === 'maxRep') return `En fazla ${t.n} tamirle bitir`;
  return '';
}
// görevin kısa yazısı (level penceresinde ikonla birlikte)
export function taskShort(t) {
  if (t.type === 'perfect') return `${t.n}`;
  if (t.type === 'money') return `${t.n}`;
  if (t.type === 'cool') return 'kimse kızmasın';
  if (t.type === 'pressure') return `≤ %${t.n}`;
  if (t.type === 'maxRep') return `≤ ${t.n} tamir`;
  return '';
}
// görevin durumu: s = level içi sayaçlar (state.task)
export function taskState(t, s) {
  s = s || {};
  if (t.type === 'perfect') return { ok: (s.perfect || 0) >= t.n, failed: false, prog: `${Math.min(s.perfect || 0, t.n)}/${t.n} Mükemmel` };
  if (t.type === 'money') return { ok: (s.earned || 0) >= t.n, failed: false, prog: `${Math.min(s.earned || 0, t.n)}/${t.n} 💎` };
  if (t.type === 'cool') return { ok: !s.hot, failed: !!s.hot, prog: s.hot ? 'Bir makine kızdı ✗' : 'Kimse kızmadı' };
  if (t.type === 'pressure') return { ok: (s.maxP || 0) <= t.n, failed: (s.maxP || 0) > t.n, prog: `En yüksek basınç %${Math.round(s.maxP || 0)} / %${t.n}` };
  if (t.type === 'maxRep') return { ok: (s.repairs || 0) <= t.n, failed: (s.repairs || 0) > t.n, prog: `${s.repairs || 0}/${t.n} tamir` };
  return { ok: false, failed: false, prog: '' };
}
