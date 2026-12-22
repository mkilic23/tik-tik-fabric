// ---------- leveller: 3 bölge x 10 level, hepsi bağımsız ----------
// Her level kendi ızgarası (şekli) ve kendi makine kitiyle sıfırdan başlar; fabrika taşınmaz.
// Hedef kitten hesaplanır: kitteki makineler neredeyse hep çalışırsa tutar (teorik üretimin 'tight' kadarı).
export const AREAS = [
  { name: "Nuri Usta'nın Atölyesi", short: 'Atölye',  heat: 0.6,  boom: 6, sky: 0x5a4cc0, glow: 0xffb070 },
  { name: 'Şehir Siparişi',         short: 'Şehir',   heat: 0.78, boom: 5, sky: 0x2f78c0, glow: 0x9fe8f0 },
  { name: 'Fenerler Festivali',     short: 'Festival', heat: 0.92, boom: 4, sky: 0x8a3aa8, glow: 0xffe066 },
];
export const PER_AREA = 10;
// ızgara şekilleri: '.' kare, '#' kapalı kare (sol üstten başlar, en fazla 6x6)
const SH = {
  a: ['....', '....', '....', '....'],
  b: ['#..#', '....', '....', '#..#'],
  c: ['.....', '.....', '.....', '.....'],
  d: ['.....', '.....', '.....', '.....', '.....'],
  e: ['#...#', '.....', '..#..', '.....', '#...#'],
  f: ['......', '......', '......', '......', '......'],
  g: ['......', '..##..', '......', '......', '.#..#.'],
  h: ['......', '......', '......', '......', '......', '......'],
  i: ['......', '.#..#.', '......', '......', '.#..#.', '......'],
  j: ['...###', '....##', '......', '......', '......', '......'],
};
// [şekil, süre, Krank, Pres, Basıcı, Fan, başlangıç 💎]  (Pres + Basıcı en fazla 2 x Krank: her Krank 2 makine besler)
const DEF = [
  // 1-6 öğretici merdiven: her level tek bir şey öğretir
  ['a', 60, 1, 1, 0, 0, 5], ['a', 60, 1, 2, 0, 0, 5], ['a', 60, 1, 2, 0, 1, 5], ['c', 60, 2, 2, 1, 0, 6], ['b', 60, 2, 3, 0, 1, 5],
  ['d', 90, 2, 3, 1, 1, 5], ['e', 90, 2, 3, 1, 1, 5], ['d', 120, 2, 3, 1, 1, 5], ['d', 90, 3, 4, 0, 1, 5], ['d', 120, 3, 4, 1, 2, 10],
  ['d', 60, 2, 2, 2, 1, 5], ['e', 90, 3, 4, 1, 1, 5], ['f', 60, 3, 4, 1, 2, 5], ['f', 90, 3, 4, 2, 2, 5], ['d', 60, 3, 4, 2, 1, 5],
  ['f', 90, 3, 5, 1, 2, 5], ['g', 90, 3, 5, 1, 2, 5], ['h', 120, 4, 5, 1, 3, 5], ['i', 90, 3, 4, 2, 2, 5], ['h', 120, 4, 6, 2, 2, 10],
  ['j', 60, 4, 5, 3, 2, 5], ['h', 60, 4, 6, 1, 2, 5], ['h', 60, 4, 6, 2, 3, 5], ['h', 90, 4, 5, 3, 3, 5], ['h', 60, 4, 5, 3, 2, 5],
  ['i', 90, 4, 7, 1, 2, 5], ['h', 90, 5, 7, 2, 3, 5], ['h', 120, 5, 7, 2, 2, 5], ['j', 90, 5, 7, 2, 3, 5], ['h', 120, 5, 8, 2, 3, 10],
];
// sıkılık (hedef / teorik üretim): testere dişi, her bölgede 2-3 levelde bir yükselir,
// nefes levellerinde düşer; 0,65'ten 0,92'ye çıkar. İnsana benzer botla ölçüldü (bkz. KALIB).
const TIGHT = [
  0.67, 0.65, 0.67, 0.63, 0.56, 0.72, 0.90, 0.87, 0.72, 0.83,
  0.82, 0.74, 0.81, 0.89, 0.75, 0.85, 0.93, 0.84, 0.83, 0.90,
  0.83, 0.78, 0.86, 0.82, 0.82, 0.85, 0.79, 0.80, 0.72, 0.72,
];
export const HEAT_LOAD = 8.5;   // makine sayısı x ısınma çarpanı en fazla bu (insana benzer botla ölçüldü)
export const KALIB = 1.2;   // tamir sonrası hızlanmalar gerçek hızı teorik hızın ~1,2 katına çıkarıyor (insana benzer bot ölçümü)
export const LEVELS = [];
export const NLEV = DEF.length;   // gerçek level sayısı (LEVELS[NLEV] = Günlük Vardiya, bkz. data/daily.ts)
DEF.forEach(([sh, time, C, P, M, F, money], n) => {
  const a = Math.floor(n / PER_AREA), i = n % PER_AREA, A = AREAS[a];
  const rows = SH[sh as string];
  const mask = new Array(36).fill(false);
  rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '.') mask[r * 6 + c] = true; }));
  // teorik ✦/sn: Pres 1,5 sn'de bir, Krank saniyede 1 enerji verir, Basıcı 2,5 sn'de 1 enerji harcar
  const rate = Math.max(0.3, Math.min((P as number) / 1.5, (C as number) - (M as number) * 0.4));
  const tight = TIGHT[n];
  LEVELS.push({
    id: 'p1-' + String(n + 1).padStart(2, '0'),   // kalıcı kimlik (istatistik): level yer değiştirse de aynı kalır
    area: a, idx: i, time, mask, cols: rows[0].length, rows: rows.length,
    kit: { crank: C, press: P, mint: M, fan: F }, money, rate, tight,
    // ısı yükü sınırı: çok makineli levellerde makine başına ısınma düşer (tek elle yetişilebilsin)
    heat: +Math.min(A.heat * (1 + 0.025 * i), HEAT_LOAD / ((C as number) + (P as number) + (M as number) + (F as number))).toFixed(3),
    boom: A.boom,
    boss: i === PER_AREA - 1 ? ['heat', 'jolt', 'final'][a] : null,
  });
});

// ---------- her levelin fikri ve 3. yıldız görevi ----------
// ★1 = hedefi tuttur, ★2 = sürenin RULES.timeStar kadarı kala bitir, ★3 = levelin özel görevi.
// Görev türleri: perfect (en az n Mükemmel tamir), money (en az n 💎 üret), cool (hiçbir makine
// tamamen kızmasın), pressure (basınç %n'i geçmesin), maxRep (en fazla n tamir).
const PLAN = [
  // Bölge 1: öğrenme
  ['Krank enerjiyi, Pres kıvılcımı yapar. Pres\'i Krank\'ın okunun önüne koy ve başlat.', { type: 'perfect', n: 1 }],
  ['Isınma ve tamir: ısınan makineye dokun. Mükemmel tamir ısıyı tamamen siler.', { type: 'perfect', n: 3 }],
  ['Fan tanıtımı: 2x2 alanındaki makineleri soğutur. Yan yana makineler ısıyı birbirine geçirir. Kimse kızmasın.', { type: 'cool' }],
  ['Basıcı 💎 üretir. 💎 ile ❄ Soğut düğmesi bütün makineleri birden serinletir.', { type: 'money', n: 5 }],
  ['Modüller: Halka komşularını hızlandırır, Plaka takıldığı makineyi yavaş ısıtır. İkisini de doğru makineye tak.', { type: 'perfect', n: 4 }],
  ['Basınç: sıcak makine çoğaldıkça kazan dolar. 🔥 sayacına bak, basıncı aşağıda tut.', { type: 'pressure', n: 60 }],
  ['Zor vardiya: makineler çabuk ısınıyor, borudan yine buhar sızıyor. Hiçbiri kızmasın.', { type: 'cool' }],
  ['İlk ✨ Altın saat: ara ara bir makine parlar, 10 saniye 3 kat üretir. Parlayan Basıcı bol 💎 getirir!', { type: 'money', n: 8 }],
  ['Mükemmel serisi: ellerini ısıt!', { type: 'perfect', n: 8 }],
  ['Nuri Usta\'nın ilk sınavı. Fan\'ları en sıcak köşeye koy.', { type: 'pressure', n: 70 }],
  // Bölge 2: öncelik ve zamanlama
  ['Sıralı sipariş: şehir önce ✦, sonra 💎, sonra yine ✦ istiyor. Üstteki çubuk sıradakini gösterir.', { type: 'money', n: 6 }],
  ['Az dokun: makineleri iyi yerleştiren az tamir eder.', { type: 'maxRep', n: 14 }],
  ['Belediye siparişi: basınç düşük kalsın.', { type: 'pressure', n: 55 }],
  ['Sıralı sipariş ve bir buhar sızıntısı: tamirleri tam zamanında yap.', { type: 'perfect', n: 8 }],
  ['Nefes leveli: kasaya biraz para koy.', { type: 'money', n: 10 }],
  ['Usta işi: tamirleri tam zamanında yap.', { type: 'perfect', n: 8 }],
  ['Paslı Rıza ile yarış! Aynı siparişi ondan önce bitir. Basınç düşük, kafa soğuk!', { type: 'pressure', n: 60 }],
  ['Uzun vardiya: iki buhar sızıntısı var. Fan\'ları akıllı kullan, kimse kızmasın.', { type: 'cool' }],
  ['Büyük sıralı sipariş: sırayla üret, en fazla 18 tamirle bitir.', { type: 'maxRep', n: 18 }],
  ['Paslı Rıza vidaları gevşetmiş! Ani ısınmalara mükemmel tamirle cevap ver.', { type: 'perfect', n: 10 }],
  // Bölge 3: her şey bir arada
  ['Festival hazırlığı: fener başına 💎 lazım.', { type: 'money', n: 12 }],
  ['Fener ustalığı: mükemmel tamir serisi.', { type: 'perfect', n: 10 }],
  ['Festival yaklaşıyor: basıncı düşük tut.', { type: 'pressure', n: 55 }],
  ['Kalabalık fabrika ve iki sızıntı. Basıcılarla kasayı doldur.', { type: 'money', n: 12 }],
  ['✨ Altın saat festivali: sık sık altın saat! Festival kasası dolsun.', { type: 'money', n: 15 }],
  ['Az dokun: iyi kurulmuş fabrika kendi kendine çalışır.', { type: 'maxRep', n: 20 }],
  ['İki sızıntılı vardiya: Fan\'larla kapat, basınç %50\'yi geçmesin.', { type: 'pressure', n: 50 }],
  ['Uzun vardiya: ustalığını göster.', { type: 'perfect', n: 14 }],
  ['Finalden önce son prova: kimse kızmasın.', { type: 'cool' }],
  ['Fenerler Gecesi! Paslı Rıza da son kez yarışmak istiyor. Festivalin bütün fenerleri bizden.', { type: 'pressure', n: 75 }],
];
LEVELS.forEach((L, i) => { L.idea = PLAN[i][0]; L.task = PLAN[i][1]; });
// zor leveller (hedefleri de daha sıkı ayarlı): arka plan kırmızıya döner, girişte ZOR LEVEL rozeti
const HARD = [6, 9, 16, 19, 22, 27, 29];
LEVELS.forEach((L, i) => { L.hard = HARD.includes(i); });
// kitle gelen modüller (level 5 tanıtır; sonra ara ara)
const MODKIT = { 4: { ring: 1, plate: 1 } };
LEVELS.forEach((L, i) => { Object.assign(L.kit, MODKIT[i] || {}); });
// 🔧 Otomaton (Y6): L19'da tanıtılır, L20'de patronla, 3. bölgede karışık
export const AUTO_LV = 18;   // Otomaton tanıtım leveli (L19)
const AUTOKIT = { 18: 1, 19: 1, 20: 1, 22: 1, 24: 1, 26: 1, 28: 1, 29: 1 };
LEVELS.forEach((L, i) => { if (AUTOKIT[i]) L.kit.auto = AUTOKIT[i]; });
// 🛡 Sigorta Kutusu: L21 tanıtım, L23 bükülme, L25+ karışık
export const FUSE_LV = 20;
const FUSEKIT = { 20: 1, 22: 1, 24: 1, 26: 1, 28: 1, 29: 1 };
LEVELS.forEach((L, i) => { if (FUSEKIT[i]) L.kit.fuse = FUSEKIT[i]; });

// ✨ Altın saat: her 'every' saniyede bir rastgele bir makine 'dur' saniye parlar, çıktısı 'mult' kat olur
export const GOLD = { dur: 10, mult: 3 };
const GOLD_EVERY = { 7: 35, 12: 30, 17: 35, 21: 30, 24: 15, 27: 30 };   // level (0'dan) -> aralık (sn)
LEVELS.forEach((L, i) => { L.gold = GOLD_EVERY[i] || 0; });

// 💨 Buhar sızıntısı: levelin başında boş bir kareye konur; çevresindeki 8 karedeki makineler
// RULES.steamHeat kat hızlı ısınır. Bir Fan'ın 2x2 alanı sızıntıyı kapsarsa buhar kesilir.
const STEAM = { 6: 1, 13: 1, 17: 2, 23: 2, 26: 2 };   // level (0'dan) -> sızıntı sayısı
LEVELS.forEach((L, i) => { L.steam = STEAM[i] || 0; });
// sızıntı için tercih edilen kareler (ortaya yakın), sonra geri kalanlar
export const STEAM_SPOTS = [14, 21, 15, 20, 9, 26, 13, 22, 8, 27, 16, 19];
for (let i = 0; i < 36; i++) if (!STEAM_SPOTS.includes(i)) STEAM_SPOTS.push(i);

// ---------- Y3 sıkı ızgaralar: kullanılabilir kare = kit + boşluk (+ buhar sızıntısı kareleri) ----------
// T öğretici, B nefes, N normal, H zor (patronlar dahil), P bulmaca (her bölgede 1: kit + 1 kare)
export const PUZZLE = [7, 15, 25];
const BREATH = [8, 11, 14, 21, 28];
export const LCLASS = LEVELS.map((L, i) => i < 6 ? 'T' : PUZZLE.includes(i) ? 'P' : HARD.includes(i) || L.boss ? 'H' : BREATH.includes(i) ? 'B' : 'N');
const SLACK = { T: 7, B: 4, N: 4, H: 2, P: 1 };
LEVELS.forEach((L, n) => {
  const cls = LCLASS[n];
  let slack = SLACK[cls];
  if (cls === 'N' && L.area > 0) slack = 3;
  if (cls === 'H' && L.area > 0 && !L.boss) slack = 1;
  const k = L.kit, target = k.crank + k.press + k.mint + k.fan + (k.auto || 0) + (k.fuse || 0) + slack + L.steam;
  L.puzzle = cls === 'P';
  const m = L.mask.slice(), on = () => m.reduce((a, b, i) => (b ? [...a, i] : a), []);
  const nbs = (i) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => { const c = i % 6 + dx, r = Math.floor(i / 6) + dy; return c >= 0 && c < 6 && r >= 0 && r < 6 ? r * 6 + c : -1; }).filter(j => j >= 0 && m[j]);
  const connected = () => { const a = on(); if (!a.length) return true; const seen = new Set([a[0]]), q = [a[0]]; while (q.length) { const i = q.pop(); nbs(i).forEach(j => { if (!seen.has(j)) { seen.add(j); q.push(j); } }); } return seen.size === a.length; };
  const cx = (L.cols - 1) / 2, cy = (L.rows - 1) / 2;
  while (on().length > target) {
    // kenardaki (az komşulu), merkezden uzak kareyi sil; ızgara tek parça kalsın
    const cand = on().map(i => ({ i, nb: nbs(i).length, d: Math.hypot(i % 6 - cx, Math.floor(i / 6) - cy) + ((i * 7) % 5) * 0.01 })).sort((a, b) => a.nb - b.nb || b.d - a.d);
    let done = false;
    for (const c of cand) { m[c.i] = false; if (connected()) { done = true; break; } m[c.i] = true; }
    if (!done) break;
  }
  // boş kalan kenar satır/sütunları kırp
  const a = on(), c0 = Math.min(...a.map(i => i % 6)), c1 = Math.max(...a.map(i => i % 6)), r0 = Math.min(...a.map(i => Math.floor(i / 6))), r1 = Math.max(...a.map(i => Math.floor(i / 6)));
  const mm = new Array(36).fill(false);
  a.forEach(i => { mm[(Math.floor(i / 6) - r0) * 6 + (i % 6 - c0)] = true; });
  L.mask = mm; L.cols = c1 - c0 + 1; L.rows = r1 - r0 + 1; L.cells = a.length;
});

// ---------- Y4 sabit kareler: ❄ serin, 🔥 sıcak, ⚡ ana hat (levelde 0-2 tane) ----------
// L12 ❄, L13 ⚡, L15 🔥 tanıtır; sonra karışık. Yerleri ızgara kırpıldıktan sonra sabit kuralla seçilir
// (ortaya yakın kareler; iki kare yan yana değil). Buhar sızıntısı bu karelere konmaz.
// ısı ayarı (bot ölçümü: tanıtım/nefes levelinde akıllı bot hiç patlamamalı, zor levelde en fazla 1/5)
const HEAT_ADJ = { 14: 0.9, 26: 0.93 };
LEVELS.forEach((L, n) => { if (HEAT_ADJ[n]) L.heat = +(L.heat * HEAT_ADJ[n]).toFixed(3); });
const TILE_LV = { 11: ['cool'], 12: ['main'], 14: ['hot'], 17: ['cool'], 19: ['main'], 20: ['cool', 'hot'], 22: ['main'], 23: ['hot'], 24: ['main', 'cool'], 26: ['hot', 'cool'], 28: ['main'], 29: ['hot', 'main'] };
LEVELS.forEach((L, n) => {
  L.tiles = {};
  const want = TILE_LV[n]; if (!want) return;
  const cx = (L.cols - 1) / 2, cy = (L.rows - 1) / 2;
  const cells = L.mask.map((b, i) => (b ? i : -1)).filter(i => i >= 0)
    .map(i => ({ i, d: Math.hypot(i % 6 - cx, Math.floor(i / 6) - cy) + ((i * 7 + n * 3) % 5) * 0.13 }))
    .sort((a, b) => a.d - b.d);
  const used = [];
  want.forEach(t => {
    const c = cells.find(c => !used.some(u => Math.abs(u % 6 - c.i % 6) + Math.abs(Math.floor(u / 6) - Math.floor(c.i / 6)) <= 1));
    if (c) { used.push(c.i); L.tiles[c.i] = t; }
  });
});

// 📋 Sıralı sipariş: hedef sırayla tamamlanan 3 adım (önce ✦, sonra 💎, sonra yine ✦)
const ORDER = { 10: 0.35, 13: 0.4, 18: 0.4 };   // level (0'dan) -> ✦ adımı = hedefin bu kadarı
LEVELS.forEach((L, i) => {
  L.order = null;
  if (!ORDER[i]) return;
  L.order = true;   // adımlar hedefle birlikte en altta hesaplanır
});
// 🏁 Paslı Rıza yarışı: Rıza'nın çubuğu, sürenin 'pace' kadarında hedefe ulaşır; ondan önce bitirmelisin
const RACE = { 16: 0.85, 29: 0.88 };   // her Mükemmel tamir Rıza'yı hedefin %2'si kadar geri iter
LEVELS.forEach((L, i) => { L.race = RACE[i] || 0; });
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

// hedefler kalibrasyon botuyla ölçüldü (tools/kalibre.cjs saf,akilli, 3 tohum): T/B ikisi de kazanır,
// N'de saf zar zor ★1, akıllı ★2; H/P'de saf kaybeder, akıllı kazanır. Kit/ızgara değişirse yeniden ölç.
// L11 ve L19 %7 artırıldı (saf bot sürenin %80'inde hedefe varıyordu). 2026-11-30: sabit kareler ve Otomaton sonrası 13 level yeniden ölçüldü.
const GOALS = [30, 46, 45, 60, 77, 117, 180, 280, 175, 360, 65, 145, 169, 180, 105, 308, 307, 384, 177, 535, 179, 165, 242, 264, 187, 390, 358, 624, 284, 636];
LEVELS.forEach((L, n) => {
  L.goal = GOALS[n] ?? Math.max(8, Math.round(L.rate * L.time * L.tight * KALIB));
  if (L.order) {
    const s = Math.max(4, Math.round(L.goal * 0.45)), m = Math.max(3, Math.round(L.kit.mint * 0.4 * L.time * 0.3));
    L.order = [{ res: 'spark', n: s }, { res: 'money', n: m }, { res: 'spark', n: s }];
  }
});
