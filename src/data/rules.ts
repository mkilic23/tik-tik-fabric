import { LEVELS } from './levels';
import { yazi } from '../dil';

// ---------- oyun kuralları (denge için tek yer) ----------
// koşudaki yardım düğmelerinin ilk göründüğü level indeksleri: ❄ Level 4'te öğretilir, 🔧 ilk zor levelde (Level 7) gelir
export const VENT_FROM = 3, WRENCH_FROM = 6;
export const RULES = {
  roundTime: 60,                       // varsayılan; her levelin süresi LEVELS içinde
  goals: LEVELS.map(l => l.goal),      // level hedefleri (✦), bkz. data/levels.ts
  startPlaces: 3,                      // 1. levelde yerleştirme hakkı
  placesPerRound: 2,                   // her yeni levelde eklenen hak
  startMoney: 10,
  heatRate: { crank: 0.045, press: 0.04, mint: 0.035, fan: 0.01, auto: 0, fuse: 0.01, wall: 0 }, // saniyede ısınma (0-1). Fan yavaş ısınır: bakımı, soğuttuğundan pahalı olmasın
  idleHeat: 0.4,                       // çalışamayan makine bu oranda ısınır
  rivalPush: 0.02,                     // Mükemmel tamir Rıza'yı hedefin bu kadarı geri iter
  steamHeat: 1.8,                      // buhar sızıntısının yanındaki makineler bu kat hızlı ısınır
  // basınç: makinelerin ısısını izler (ısı 0,35'ten sonra sayılır, 0,9'da tam; kızgın makine 1,2 sayılır)
  boilFrom: 0.35,
  boilGain: 1.3,                       // makinelerin ortalaması ~%75 ısındıysa basınç %100'e varır
  boilUp: 0.35, boilDown: 0.15,        // basınç hedefine saniyede bu oranla yaklaşır (çıkarken hızlı)
  spreadFrom: 0.6, spreadHeat: 0.06,   // bu ısının üstündeki makine yan komşularını ısıtır (tam kızgınken +0.06/sn)
  playEff: 1.13,                       // tahmin çubuğu: gerçek ✦ / teorik ✦ (akıllı bot ölçümü, tamir hızlanmaları dahil)
  nbSpeed: 0.2, nbHeat: 0.15, nbMax: 3, // aynı türden her yan komşu: hız +%20, ısınma +%15 (en fazla 3 komşu)
  mgSlow: 0.5,                         // mini oyun açıkken ısı, kazan ve geri sayım bu hızda işler
  fanCool: 0.5,                        // Fan'ın 2x2 alanındaki makineler yarı hızda ısınır
  needAt: 0.7,                         // bu ısıda ! çıkar
  tapAt: 0.35,                         // bu ısının üstünde bakım yapılabilir
  afterGrade: { perfect: 0, good: 0.15, bad: 0.35 }, // bakımdan sonra kalan ısı
  carryHeat: 0.6,                      // tur arasında ısının bu kadarı kalır
  missHeat: 0.6,                       // hedefin eksik oranı x 0.6 = eklenen ısı
  winCool: 0.1,                        // hedef tutunca ek soğuma
  // ❄ soğutma: tüm makineler -%25 ısı. Fiyat (💎) aynı koşuda her basışta artar, sonuncusu tekrarlanır: kurtarır ama tamirin yerini tutmaz
  ventCosts: [5, 10, 18, 28], ventCostsEasy: [5, 8, 12, 18], ventCool: 0.25,
  bufMax: 4,                           // Krank'ın biriktirebildiği enerji
  mgTime: 4,                           // mini oyun süre sınırı
  bonusEvery: 3,                       // hedef tutunca: kalan her 3 sn = +1 💎 bonus
  ringSpeed: 1.3, ringHeat: 1.2,       // Halka komşularına: hız ve ısınma çarpanı
  plateHeat: 0.6,                      // Plaka: ısınma çarpanı
  rerollCost: 2,                       // dükkan yenileme (her yenilemede +1)
  tileCool: 0.6, tileHot: 1.4,         // ❄ serin kare: %40 yavaş ısınır; 🔥 sıcak kare: %40 hızlı ısınır
  tileMain: 1.5,                       // ⚡ ana hat: üstündeki Krank %50 fazla enerji verir
  fuseCharge: 25, fuseTo: 70, fuseHold: 4, fuseCool: 0.4,          // Sigorta: çalışırken bu kadar saniyede dolar; patlamayı önleyince basınç %70'e iner
  iceMax: 20, iceTime: 0.25, iceFast: 1.5,   // Buz Karosu: erimesi en çok 20 sn ve sürenin dörtte biri; eriyince makine bu kadar hızlı
  trainFirst: 5, trainStay: 10, trainMult: 2,   // Ray Karosu: ilk tren kaçıncı saniyede gelir, kaç saniye kalır (sonra o kadar yok), oku ona bakan makine kaç kat üretir
  autoTime: 4.5,                         // Otomaton: ok yönündeki komşusunu bu kadar saniyede tamir eder (İyi tamir kadar)
};
// ustaların koşudaki etkisi: her artının bir bedeli var (ölçüm: test/usta.test.ts). Çırak ve Tamirci burada yok (Tamirci: state.ts PW)
// speed: bütün makinelerin hızı, crank: yalnız Krank, maker: Pres ve Basıcı, boost: tamir hızlandırmasının süresi (çarpan), ice: ❄ soğutmasının gücü (çarpan),
// grade: her tamirin sonucu sabit, gem: tamirden gelen 💎
export const CREW: Record<string, { speed?: number; crank?: number; maker?: number; boost?: number; ice?: number; grade?: string; gem?: Record<string, number> }> = {
  tuccar: { speed: 0.98 },
  riza: { speed: 1.06, boost: 0.2 },
  gear: { crank: 1.35, maker: 0.96 },
  cat: { gem: { perfect: 1, bad: -2 } },
  auto: { grade: 'good' },
  boiler: { ice: 1.5, speed: 0.99 },
};
// her makine: kaç saniyede bir çalışır, ne harcar, ne üretir
export const PROD = {
  crank: { every: 1.0, cost: null,     out: 'energy' },
  press: { every: 1.5, cost: 'energy', out: 'spark' },
  mint:  { every: 2.5, cost: 'energy', out: 'money' },
  fan:   { every: 0,   cost: null,     out: null },
  auto:  { every: 0,   cost: null,     out: null },
  fuse:  { every: 0,   cost: null,     out: null },
  wall:  { every: 0,   cost: null,     out: null },
};
// dükkan teklifleri
export const SHOP = {
  ring:  { name: yazi('modul.halka.uzun'), cost: 6, mod: true, color: 0xe0b450, desc: yazi('modul.halka.bilgi') },
  plate: { name: yazi('modul.plaka.uzun'),    cost: 5, mod: true, color: 0x9fb0c8, desc: yazi('modul.plaka.bilgi') },
  place: { name: yazi('teklif.yer.ad'),     cost: 4, color: 0x5fd38a, desc: yazi('teklif.yer.bilgi') },
  ice:   { name: yazi('teklif.buz.ad'),         cost: 6, color: 0x8fb4ff, desc: yazi('teklif.buz.bilgi') },
};
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];  // 0 yukarı, 1 sağ, 2 aşağı, 3 sol
export const DEFAULT_ROT = { crank: 1, press: 0, mint: 0, fan: 0, auto: 1, fuse: 0, wall: 0 };
// patron etkileri (her bölgenin 10. leveli)
export const BOSS_KIND = {
  heat: { name: yazi('patron.sicak.ad'), desc: yazi('patron.sicak.bilgi'), heat: 1.2,
        lines: [yazi('patron.sicak.soz')] },
  jolt: { name: yazi('patron.vida.ad'), desc: yazi('patron.vida.bilgi'), jolt: 10, joltAmt: 0.35,
        lines: [yazi('patron.vida.soz')] },
  final: { name: yazi('patron.final.ad'), desc: yazi('patron.final.bilgi'), heat: 1.1, jolt: 12, joltAmt: 0.3,
        lines: [yazi('patron.final.soz')] },
};
// patron levelleri: level numarası (0'dan) -> patron etkisi
export const BOSS = {};
LEVELS.forEach((l, i) => { if (l.boss) BOSS[i] = BOSS_KIND[l.boss]; });
export const GRADES = {
  perfect: { label: yazi('not.mukemmel'), color: '#7fe3a5', mult: 2,   secs: 6 },
  good:    { label: yazi('not.iyi'),       color: '#ffe3a8', mult: 1.4, secs: 4 },
  bad:     { label: yazi('not.kotu'),      color: '#ff8a7c', mult: 1,   secs: 0 },
};
export const MG_TEXT = { crank: yazi('mini.krank.baslik'), press: yazi('mini.pres.baslik'), mint: yazi('mini.basici.baslik'), fan: yazi('mini.fan.baslik'), fuse: yazi('mini.sigorta.baslik') };
export const RES = {
  spark:  { sym: '✦', color: '#ffd84a' },
  energy: { sym: '⚡', color: '#4fd6e0' },
  money:  { sym: '💎', color: '#7fd47a' },
};
