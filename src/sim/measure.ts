// ---------- bir levelin bot ölçümü ----------
import { tookSecs } from '../data/levels';
import { Headless } from './headless';
import { KIT_TYPES, SLOW, idleCells, kitItems, lcg, naiveLayout, playHuman, playIce, scoreLayout, smartLayout } from './bot';

export type Mode = 'saf' | 'akilli' | 'gem' | 'tam';   // tam: akıllı, ama boşta makine bırakmaz (yardım düzeni). gem: akıllı, ama 💎 görevi için en az bir Basıcı'yı çalıştırır
const median = (x) => [...x].sort((a, b) => a - b)[Math.floor((x.length - 1) / 2)];

// Yerleşim hedefe ve süreye bağlı değildir: üretici hedefi ayarlarken aynı arama tekrarlanmasın diye saklanır
const CACHE = new Map<string, any>();
export function layoutFor(L, mode: Mode, seed, n = 0, boss = null) {
  const key = JSON.stringify([L.grid, L.kit, L.fixed, L.time, L.steam, L.order, L.daily ? [L.mask, L.tiles] : 0, mode, seed, n]);
  let c = CACHE.get(key);
  if (!c) {
    const sim: any = new Headless(L, { boss }), items = kitItems(L.kit, KIT_TYPES); sim.gem = mode === 'gem'; sim.full = mode === 'tam';
    const R = lcg(12345 + n * 101 + seed * 7 + (mode === 'saf' ? 0 : 5000));
    const lay = mode === 'saf' ? naiveLayout(sim, items, R) : smartLayout(sim, items, R);
    scoreLayout(sim, lay);
    c = { lay, est: sim.estimate().spark };
    if (CACHE.size > 500) CACHE.clear();
    CACHE.set(key, c);
  }
  return { lay: c.lay.map(x => [...x]), est: c.est };
}
// tek koşu; goal verilmezse süre bitene kadar üretir
export function playOnce(L, lay, { boss = null, goal = 1e9, seed = 1 } = {}) {
  const sim = new Headless(L, { boss, goal, seed });
  sim.place(lay); sim.start();
  let s8 = null;
  playHuman(sim, sim.R, (s) => { if (s8 == null && L.time - s.st.time >= 0.8 * L.time) s8 = s.st.res.spark; });
  const st = sim.st;
  return { s8: s8 ?? st.res.spark, s10: st.res.spark, boom: sim.boom, maxP: st.task.maxP, stars: sim.stars(), left: st.goalHitT, done: st.task, rival: !!st.rivalWon };
}
// hiç tamir etmeyip sadece ❄ basan oyuncunun yardım düzeniyle kazanma oranı. N, H ve P'de sınırı aşarsa mini oyunlar atlanabiliyordur
export const MAX_ICE = 0.2;
export function iceRate(L, lay, { boss = null, runs = 24 } = {}) {
  let w = 0; for (let r = 0; r < runs; r++) { const s: any = new Headless(L, { boss, goal: L.goal, seed: r * 17 + 3 }); s.place(lay); s.start(); playIce(s); w += +s.stars().goal; }
  return w / runs;
}
// yavaş oyuncunun (bot.ts SLOW) yardım düzeniyle kazanma oranı. İlk patronda (L10) duvar olmasın diye en az MIN_SLOW aranır
export const MIN_SLOW = 0.6;
export function slowRate(L, lay, { boss = null, runs = 48 } = {}) {
  let w = 0; for (let r = 0; r < runs; r++) { const s: any = new Headless(L, { boss, goal: L.goal, seed: r * 17 + 3 }); s.place(lay); s.start(); playHuman(s, s.R, undefined, 0.1, SLOW); w += +s.stars().goal; }
  return w / runs;
}
// hiç dokunmayan oyuncunun yardım düzeniyle kazanma oranı (L151+, N, H ve P'de en çok MAX_IDLE_WIN)
export const MAX_IDLE_WIN = 0.1;
export function idleWinRate(L, lay, { boss = null, runs = 24 } = {}) {
  let w = 0; for (let r = 0; r < runs; r++) { const s: any = new Headless(L, { boss, goal: L.goal, seed: r * 17 + 3 }); s.place(lay); s.start(); while (s.st.phase === 'run') s.step(0.1); w += +s.stars().goal; }
  return w / runs;
}
// ⛓ Zincir Karosu işe yarıyor mu: sınırdaki oyuncu (❄ kullanmaz, yardım düzeniyle yaklaşık %60 kazanacak kadar yavaş) zincir düz kare olunca en az CHAIN_GAIN kaybetmeli
export const CHAIN_GAIN = 0.15;
export function reactRate(L, lay, react, { boss = null, runs = 48 } = {}) {
  let w = 0; for (let r = 0; r < runs; r++) { const s: any = new Headless(L, { boss, goal: L.goal, seed: r * 17 + 3 }); s.place(lay); s.start(); playHuman(s, s.R, undefined, 0.1, { react }); w += +s.stars().goal; }
  return w / runs;
}
export function chainGain(L, { boss = null } = {}) {
  const P = { ...L, tiles: Object.fromEntries(Object.entries(L.tiles).filter(([, t]) => t !== 'chain')) };
  // tepki 0,1 sn'lik adımlarla yavaşlar; kazanma %60'ın altına indiği yerde iki adımın arası ölçülür
  const at = (r) => ({ react: r, win: reactRate(L, L.help, r, { boss }), plain: reactRate(P, L.help, r, { boss }) });
  let a = at(0.2), b = a;
  for (let r = 3; r <= 60 && b.win >= 0.6; r += r < 14 ? 1 : 2) { a = b; b = at(r / 10); }
  const k = a.win > b.win ? (a.win - 0.6) / (a.win - b.win) : 0, mix = (x, y) => x + (y - x) * Math.min(1, Math.max(0, k));
  return { react: mix(a.react, b.react), win: mix(a.win, b.win), gain: mix(a.win - a.plain, b.win - b.plain) };
}
// eski tarayıcı ölçümüyle aynı satır: hedefsiz koşu, ✦ sürenin %80'inde ve sonunda (ortanca)
export function measureLevel(L, mode: Mode, { boss = null, n = 0, seeds = 5, runs = 1 } = {}) {
  const s8 = [], s10 = [], est = [], maxP = []; let boom = 0;
  for (let sd = 0; sd < seeds; sd++) {
    const { lay, est: e } = layoutFor(L, mode, sd, n, boss); est.push(e);
    for (let r = 0; r < runs; r++) { const o = playOnce(L, lay, { boss, seed: (sd + 1) * 7919 + n * 13 + r * 104729 }); s8.push(o.s8); s10.push(o.s10); maxP.push(o.maxP); boom += +o.boom; }
  }
  return { s8: median(s8), s10: median(s10), min10: Math.min(...s10), boom, runs: s10.length, est: +median(est).toFixed(2), maxP: Math.round(median(maxP)) };
}

// 💡 yardım düzeni: akıllı yerleşimlerden, gerçek hedefle en çok kazandıran (pakette 'help' olarak saklanır)
export function bestLayout(L, { boss = null, n = 0, tries = 12, runs = 24 } = {}) {
  let best = null, bs = -1;
  for (const mode of ['tam', 'akilli'] as Mode[]) for (let sd = 0; sd < tries; sd++) {   // hepsi çalışarak kazanılamıyorsa akıllı düzen
    const { lay } = layoutFor(L, mode, sd, n, boss); let s = -runs * 0.5 * idleCells(new Headless(L), lay).length;   // boşa makine bırakmayan düzen önce gelir
    for (let r = 0; r < runs; r++) { const o = playOnce(L, lay, { boss, goal: L.goal, seed: sd * 1009 + r * 31 + 5 }); s += o.stars.goal ? 1 + o.left / L.time : 0; }
    if (s > bs) { bs = s; best = lay; }
  }
  return best;
}
export function layoutWinRate(L, lay, { boss = null, runs = 40 } = {}) {
  let w = 0; for (let r = 0; r < runs; r++) w += +playOnce(L, lay, { boss, goal: L.goal, seed: 900001 + r * 7 }).stars.goal;
  return w / runs;
}

// çözüm darlığı: birbirinden bağımsız tek denemelik aramaların kaçı hedefi tutturuyor (won) ve
// kaç farklı düzenle (distinct; Fan'ın yeri ve yönler sayılmaz). Az = gerçekten bulunması gereken bir çözüm var
export function solutions(L, { boss = null, n = 0, tries = 24 } = {}) {
  const items = kitItems(L.kit, KIT_TYPES), keys = new Set<string>(); let won = 0;
  for (let t = 0; t < tries; t++) {
    const lay = smartLayout(new Headless(L, { boss }), items, lcg(777 + n * 101 + t * 13), 1, 1500);
    let w = 0; for (let r = 0; r < 3; r++) w += +playOnce(L, lay, { boss, goal: L.goal, seed: t * 71 + r * 7 + 11 }).stars.goal;
    if (w >= 2) { won++; keys.add(lay.filter(x => x[1] !== 'fan').map(x => x[0] + x[1]).sort().join()); }
  }
  return { won, distinct: keys.size, tries };
}

// ---------- zorluk bandı: level sınıfına göre botlar ne yapmalı ----------
// T öğretici (yeni mekaniği tanıtan leveller dahil), B nefes: iki bot da kazanır. N normal: saf bot ucu ucuna, akıllı bot rahat kazanır.
// H zor/patron, P bulmaca: saf bot kaybeder, akıllı bot kazanır. Akıllı bot en fazla 1/5 patlar.
export const BANDS = {
  T: { saf: [0.9, 1], akilli: [0.9, 1] },
  B: { saf: [0.9, 1], akilli: [0.9, 1] },
  N: { saf: [0.15, 0.95], akilli: [0.85, 1] },
  H: { saf: [0, 0.3], akilli: [0.7, 1] },
  P: { saf: [0, 0.3], akilli: [0.7, 1] },
};
export const HEAT_LOAD = 8.5;   // (Krank + Pres + Basıcı + Fan) x ısınma çarpanı en fazla bu
export const WALL_LOAD = 11;    // bölmeli levelde sınır: yalıtılan makineler komşudan ısı almadığı için biraz daha sıcak olabilir
export const HARD_LOAD = 9.5;   // zor ve patron levelinde sınır (denetçi 2026-12-23); tamir temposu ve patlama bandı ayrıca aranır
export const CHAIN_LOAD = 13;   // zincirli level: bir tamir beş makineyi serinletir
export const heatLoad = (kit, kind = 'N', chain = false) => (chain ? CHAIN_LOAD : kit.wall ? WALL_LOAD : kind === 'H' ? HARD_LOAD : HEAT_LOAD);
export const WALL_GAIN = 0.15;  // bölme, akıllı botun patlamasını en az bu kadar düşürmeli (yoksa süs kalır). Tanıtım leveli hariç
export const MAX_BOOM = 0.2;
// kötü düzenin bedeli "yetişmedi" olmalı, "uçtu" değil: saf bot en çok bu oranda patlar
export const NAIVE_BOOM = { T: 0.05, B: 0.05, N: 0.2, P: 0.2, H: 0.35 };
export const MIN_GAP = 0.2;    // N, H, P: akıllı ve saf botun kazanma oranı farkı (yerleşim önemli mi)
export const MIN_HELP = 0.8;   // yardım düzeni en az bu oranda kazandırmalı
// levelin kendi hedefiyle kazanma oranları
export function playRates(L, { boss = null, n = 0, seeds = 8, runs = 6 } = {}) {
  const out: any = {};
  for (const mode of (L.task.type === 'money' ? ['saf', 'akilli', 'gem'] : ['saf', 'akilli']) as Mode[]) {
    const c = { win: 0, boom: 0, rival: 0, time: 0, task: 0 }, total = seeds * runs;
    for (let sd = 0; sd < seeds; sd++) {
      const { lay } = layoutFor(L, mode, sd, n, boss);
      for (let r = 0; r < runs; r++) {
        const o = playOnce(L, lay, { boss, goal: L.goal, seed: (sd + 1) * 7919 + n * 13 + r * 104729 + 1 });
        c.win += +o.stars.goal; c.time += +o.stars.time; c.task += +o.stars.task; c.boom += +o.boom; c.rival += +o.rival;
      }
    }
    out[mode] = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, +(v / total).toFixed(2)]));
  }
  if (out.gem) { out.akilli.task = out.gem.task; delete out.gem; }   // 💎 görevinin oranı ona göre kurulmuş düzenle ölçülür (kazanmak da şart)
  return out;
}
// ★2 süresi (par): botun 'rate' oranında yetiştiği tam saniye (playRates ile aynı koşular).
// Neden iki farklı bot: öğretici ve nefes levelinde (T, B) yıldız rahat olsun, yeni oyuncu 3 yıldız alabilsin diye saf bot ölçü alınır;
// N, H, P'de süre yıldızı ustalık ister, ölçü akıllı bottur. Kısa levelde 1 sn oranı çok oynatır, aralık o yüzden geniş.
const EASY_PAR = { mode: 'saf', rate: 0.6, band: [0.4, 0.85] }, SKILL_PAR = { mode: 'akilli', rate: 0.4, band: [0.25, 0.65] };
export const PAR = { T: EASY_PAR, B: EASY_PAR, N: SKILL_PAR, H: SKILL_PAR, P: SKILL_PAR };
export function measurePar(L, { boss = null, n = 0, seeds = 8, runs = 6 } = {}) {
  const v = [], total = seeds * runs, { mode, rate } = PAR[L.kind];
  for (let sd = 0; sd < seeds; sd++) {
    const { lay } = layoutFor(L, mode as Mode, sd, n, boss);
    for (let r = 0; r < runs; r++) { const o = playOnce(L, lay, { boss, goal: L.goal, seed: (sd + 1) * 7919 + n * 13 + r * 104729 + 1 }); if (o.stars.goal) v.push(tookSecs(L.time, o.left)); }
  }
  let par = L.time, best = 9;
  for (const p of new Set(v)) { const d = Math.abs(v.filter(x => x <= p).length / total - rate); if (d < best) { best = d; par = p; } }
  return par;
}
export function parIssue(cls, r) { const { mode, band } = PAR[cls], x = r[mode].time; return x < band[0] || x > band[1] ? `${mode} ★süre ${x}` : null; }
// Oran aynı düzende, aynı koşuda ölçülür: hedef tutmadıysa görev de sayılmaz (Headless.stars). Böylece hedefle çakışan görev yakalanır (eski L8).
// ★3: akıllı bot görevi en az bu oranda tutturmalı, yoksa yıldız duvara döner. 💎 oranı Basıcı çalıştıran düzenle ölçülür, sınırı daha yüksek
export const minTask = (task) => (task.type === 'money' ? 0.4 : 0.3);
export const taskIssue = (L, r) => (r.akilli.task < minTask(L.task) ? `akıllı ★görev ${r.akilli.task}` : null);
// görevi bir adım kolaylaştırır (hedef ve süre aynı kalır); 'cool' görevinin eşiği yok
export function easeTask(t) {
  if (t.type === 'pressure') return t.n < 95 ? { ...t, n: t.n + 5 } : null;
  if (t.type === 'maxRep') return { ...t, n: t.n + 1 };
  return t.n > 1 ? { ...t, n: t.n - 1 } : null;
}
// banttan çıkanlar (boş liste = uygun)
export function bandIssues(cls, r) {
  const b = BANDS[cls], out = [];
  for (const m of ['saf', 'akilli']) if (r[m].win < b[m][0] || r[m].win > b[m][1]) out.push(`${m} kazanma ${r[m].win} (olması gereken ${b[m][0]}-${b[m][1]})`);
  if (r.akilli.boom > MAX_BOOM) out.push(`akıllı patlama ${r.akilli.boom}`);
  if (r.saf.boom > NAIVE_BOOM[cls]) out.push(`saf patlama ${r.saf.boom}`);
  return out;
}
