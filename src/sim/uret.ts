// ---------- level üretici: şablondan aday çıkarır, botla ayarlar ve eler ----------
// Oyuna girmez; tools/uret.mjs iş parçacıklarında çağırır. Üretilen paket elle gözden geçirilir ve dosyada sabit durur.
import { LEVELS, buildLevel } from '../data/levels';
import { BOSS_KIND } from '../data/rules';
import { MAX_ICE, WALL_GAIN, heatLoad, iceRate, MIN_GAP, MIN_HELP, bandIssues, bestLayout, layoutFor, layoutWinRate, measureLevel, measurePar, parIssue, playOnce, playRates, solutions, taskIssue } from './measure';
import { idleCells, powerShort } from './bot';
import { MAX_DEMAND, fullKit, demandRatio, helpIssues, kitIssues, newTileIssues, playIssues } from './mantik';
import { Headless, rng } from './headless';

// yerleşim önemi: akıllı düzen saf düzenden en az bu kadar fazla üretmeli (1 - saf/akıllı). Bulmacada daha yüksek
export const MIN_IMPORTANCE = { B: 0.18, N: 0.18, H: 0.18, P: 0.26 };
// çözüm darlığı: tek denemelik 24 akıllı aramanın kaçı bulmacayı çözüyor. Üstü kolay, altı deneme yanılma
export const SOLVED = [3, 8];
export const solvedIssue = (won: number) => (won < SOLVED[0] ? 'çözüm az' : won > SOLVED[1] ? 'çözüm çok' : null);
export const MAX_KIT = { B: 11, T: 11 };   // nefes ve tanıtım levelinde en çok bu kadar makine (eller yetişsin)
const SAME_TASK = 2, TASK_SPAN = 5;   // art arda 5 levelde aynı görev türü en çok 2 kez
export const MAX_SAME = 0.8;          // son 30 levelden birine bu kadar benzeyen aday tekrar sayılır
const SAME_GRID = 8;                 // aynı ızgara bu kadar level içinde bir daha gelmez
export const MAX_IDLE = 0;            // yardım düzeninde kitin tamamı çalışmalı
const MAX_TASK = 0.95;               // ★3: akıllı bot görevi en çok bu oranda tutturmalı, bedava olmasın (nefes levelinde olabilir); en azı measure.ts minTask
const RATIO = { T: ['saf', 0.69], B: ['saf', 0.69], N: ['saf', 0.96], H: ['akilli', 0.9], P: ['akilli', 0.9] };
const SLACK = { T: [4, 6], B: [4, 6], N: [3, 5], H: [2, 3], P: [1, 2] };   // kit yerleşince boş kalan kare

// ızgara kütüphanesi (çevrilip aynalanarak kullanılır)
const MASKS = [
  ['....', '....', '....', '....', '#..#'], ['#...#', '.....', '.....', '#...#'], ['..##', '....', '....', '....', '##..'],
  ['.....', '.###.', '.....', '.....'], ['#..##', '#..##', '.....', '.....', '#..##'], ['...##', '...##', '.....', '##...', '##...'],
  ['..#..', '.....', '.....', '..#..', '#...#'], ['######', '......', '......', '......', '#....#'], ['.....', '.....', '..###', '.....', '.....'],
  ['#....#', '......', '..##..', '......', '#....#'], ['..##..', '......', '......', '..##..'], ['....', '.##.', '....', '.##.', '....'],
  ['#...#', '.....', '..#..', '.....', '#...#'], ['....##', '....##', '......', '##....'], ['.#.#.', '.....', '.....', '.....', '#.#.#'],
  ['#####', '.....', '.....', '.....', '##.##'], ['...#', '....', '....', '....', '#...'], ['......', '#....#', '#....#', '......'],
  ['...#..', '...#..', '......', '..#...', '..#...'], ['##...', '#....', '.....', '....#', '...##'], ['.....', '....#', '...##', '....#', '.....'],
  ['##..##', '......', '......', '##..##', '##..##'], ['..#..', '.....', '.....', '..#..'], ['#...', '....', '....', '...#', '..##'], ['.....', '.....', '##.##', '.....', '.....'],
  ['..##..', '......', '#....#', '......'], ['#..#', '....', '....', '....', '....', '#..#'], ['...##', '....#', '.....', '#....', '##...'], ['.....', '#...#', '#...#', '.....', '..#..'],
  ['......', '.####.', '......', '......'], ['.....', '#...#', '.....', '#...#', '.....'], ['###..', '.....', '.....', '..###'], ['...#..', '......', '#....#', '..##..'],
  ['..#...', '..#...', '......', '...#..', '...#..'], ['.....', '.#...', '.....', '...#.', '.....'], ['#...##', '......', '......', '##...#'], ['......', '.#..#.', '......', '.#..#.'], ['##..', '....', '....', '....', '..##', '..##'],
  ['.....', '.....', '#.#.#', '.....', '.....'], ['...', '...', '...', '...', '...', '...'], ['..#..', '.....', '#...#', '.....', '..#..'], ['....##', '......', '......', '##....'], ['....', '#..#', '....', '....', '#..#', '....'],
  // küçükler (bulmaca)
  ['...', '...', '#.#', '...', '...'], ['##.##', '#...#', '.....', '#...#', '##.##'], ['....', '.##.', '.##.', '....'], ['.....', '.#.#.', '.....'],
  ['..##', '....', '....', '##..'], ['..#..', '..#..', '.....', '#...#'], ['.....', '.....', '#...#'], ['....', '...#', '..##', '...#', '....'],
].map(m => m.filter(r => /[^#]/.test(r)));
const free = (g) => g.join('').replace(/[#tu]/g, '').length;
const flipH = (g) => g.map(r => [...r].reverse().join('')), flipV = (g) => [...g].reverse();
const turn = (g) => [...g[0]].map((_, c) => g.map(r => r[c]).join(''));

// ---------- tekrar filtresi: ızgara (ayna ve dönmelerle), kit ve modifikatörler ----------
const cells = (g) => { const s = new Set<string>(); g.forEach((r, y) => [...r].forEach((ch, x) => { if (!'#tu'.includes(ch)) s.add(x + ',' + y); })); return s; };
function maskSame(a, b) {
  const A = cells(a); let best = 0;
  for (const t of [b, turn(b)]) for (const v of [t, flipV(t)]) for (const w of [v, flipH(v)]) { const B = cells(w); let k = 0; A.forEach(c => { k += +B.has(c); }); best = Math.max(best, k / (A.size + B.size - k)); }
  return best;
}
const mods = (d) => [d.order && 'order', d.race && 'race', d.gold && 'gold', d.steam && 'steam', d.boss, (d.fixed || []).length && 'fixed', ...['c', 'h', 'm', 's', 'r', 'i', 't', 'u', 'z'].filter(x => d.grid.join('').includes(x)), d.kit.auto && 'auto', d.kit.fuse && 'fuse', d.kit.wall && 'wall'].filter(Boolean);
export function similarity(a, b) {
  const K = ['crank', 'press', 'mint', 'fan', 'auto', 'fuse', 'wall'], n = (d, k) => d.kit[k] || 0;
  const diff = K.reduce((s, k) => s + Math.abs(n(a, k) - n(b, k)), 0), all = K.reduce((s, k) => s + Math.max(n(a, k), n(b, k)), 0);
  const x = mods(a), y = mods(b), both = x.filter(m => y.includes(m)).length, any = new Set([...x, ...y]).size;
  return 0.4 * maskSame(a.grid, b.grid) + 0.3 * (1 - diff / all) + 0.3 * (any ? both / any : 1);
}
const kitDiff = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].reduce((s, k) => s + Math.abs((a[k] || 0) - (b[k] || 0)), 0);
// en çok benzediği level (önceki 30, nefes levelinde 100 içinde); aynı ızgara son 8 levelde ya da neredeyse aynı kitle geldiyse doğrudan tekrar (v = 1)
export function nearest(d, prev) {
  const last = prev.slice('TB'.includes(d.kind) ? -100 : -30);   // nefes levellerinin kiti küçük, birbirine çabuk benzer: daha geriye bak
  return last.map((p, i) => ({ id: p.id, v: maskSame(d.grid, p.grid) > 0.9 && (i >= last.length - SAME_GRID || kitDiff(d.kit, p.kit) <= 2) ? 1 : similarity(d, p) })).sort((a, b) => b.v - a.v)[0] || { id: '-', v: 0 };
}

// leveli araya koyunca ne o öncekilerin tekrarı olmalı ne de sonrakiler onun; tekrar varsa kimliği döner
export function clash(d, before, later = []) {
  const near = nearest(d, before); if (near.v > MAX_SAME) return near.id;
  const q = later.find((x, i) => { const m = nearest(x, [...before, d, ...later.slice(0, i)]); return m.id === d.id && m.v > MAX_SAME; }); return q ? q.id : null;
}

// görev çeşidi: d'nin girdiği her 5'li pencerede aynı tür en çok 2 kez (komşular belli olunca, son seçimde bakılır)
export function taskClash(d, before, later = []) {
  const row = [...before.slice(1 - TASK_SPAN), d, ...later.slice(0, TASK_SPAN - 1)];
  for (let i = 0; i + TASK_SPAN <= row.length; i++) { const w = row.slice(i, i + TASK_SPAN); if (w.includes(d) && w.filter(x => x.task.type === d.task.type).length > SAME_TASK) return true; }
  return false;
}

// ---------- aday: plan satırı + tohum -> ızgara, kit, ısı ----------
// plan satırı: { id, kind, area, time, idea, task:[denenecek türler], cells:[en az, en çok], tiles:'ch', auto, fuse, wall (bölme sayısı), hot (ısı çarpanı), flip (Vardiya Karosu sürenin ne kadarında döner; yoksa yarısı. Erken biten nefes levellerinde 0.3), steam, gold, race, boss, hard, order,
//                grid + kit (elle yapılmış level: kütüphane kullanılmaz, sadece hedef ve görev ayarlanır) }
export function candidate(slot, seed) {
  const R = rng(seed * 7919 + 17), int = (a, b) => a + Math.floor(R() * (b - a + 1)), pick = (x) => x[int(0, x.length - 1)];
  const { grid: G, kit: K, cells: size, tiles, auto, fuse, wall = 0, hot: boost = 1, task, ...rest } = slot;
  let grid = G, kit = K;
  if (!grid) {
    const fit = MASKS.filter(m => free(m) >= size[0] && free(m) <= size[1]);
    grid = pick(fit); if (R() < 0.5) grid = flipH(grid); if (R() < 0.5) grid = flipV(grid); if (R() < 0.3) grid = turn(grid);
    for (const ch of tiles || '') {   // sabit kare: kenardan içeride, en az 3 açık komşulu
      const spots = []; grid.forEach((r, y) => [...r].forEach((c, x) => { if (c === '.' && [[0, 1], [1, 0], [0, -1], [-1, 0]].filter(([dx, dy]) => /[^#]/.test((grid[y + dy] || '')[x + dx] || '#')).length >= 3) spots.push([x, y]); }));
      const p = pick(spots); if (p) grid = grid.map((r, y) => (y === p[1] ? r.slice(0, p[0]) + ch + r.slice(p[0] + 1) : r));
    }
  }
  if (!kit) {
    const total = Math.min(MAX_KIT[slot.kind] || 99, free(grid) - (slot.steam || 0) - int(...(SLACK[slot.kind] as [number, number])));
    const fan = int(2, 3), mint = slot.order ? int(2, 3) : int(1, 3), extra = (auto ? 1 : 0) + (fuse ? 1 : 0) + wall, work = total - fan - mint - extra;
    const crank = Math.max(Math.round(work * (0.38 + R() * 0.08)), Math.ceil((work + mint) / 3));   // her Krank iki makine besler
    kit = { crank, press: work - crank, mint, fan, ...(auto ? { auto: 1 } : {}), ...(fuse ? { fuse: 1 } : {}), ...(wall ? { wall } : {}) };
  }
  const F = fullKit({ ...slot, kit }), hot = F.crank + F.press + (F.mint || 0);   // ısınan makine arttıkça tek tek daha yavaş ısınırlar
  const heat = slot.heat || +Math.min(7.4 * boost / (hot + 1) * (0.94 + R() * 0.12), heatLoad(kit, slot.kind, grid.join('').includes('z')) / (hot + (F.fan || 0))).toFixed(3);
  return { ...rest, grid, kit, money: 5, heat, boom: 4, goal: 1, task: { type: G && K ? task[0] : pick(task), n: 1 } };
}

const mid = (x, q = 0.5) => [...x].sort((a, b) => a - b)[Math.floor((x.length - 1) * q)];
function setOrder(d, base, k, rev = false) {   // ✦ → 💎 → ✦ (planda order: 2 ise 💎 → ✦ → 💎); her adım aynı süreyi alacak gibi
  const a = Math.max(5, Math.round(base.spark / 3 * k)), b = Math.max(3, Math.round(base.money / 3 * k));
  const S = { res: 'spark', n: a }, M = { res: 'money', n: b };
  d.order = rev ? [M, S, { ...M }] : [S, M, { ...S }]; d.goal = d.order.reduce((t, x) => t + x.n, 0);
}
// ★3 görevini akıllı botun yaptığından ayarla
function setTask(d, type, boss) {
  const L = buildLevel({ ...d, task: { type, n: 1e9 } }), v = [];
  for (let sd = 0; sd < 6; sd++) { const { lay } = layoutFor(L, type === 'money' ? 'gem' : 'akilli', sd, 0, boss); for (let r = 0; r < 4; r++) v.push(playOnce(L, lay, { boss, goal: d.goal, seed: sd * 331 + r * 17 + 3 }).done); }
  if (type === 'perfect') d.task = { type, n: Math.max(2, Math.round(mid(v.map(x => x.perfect || 0)) * 0.85)) };
  else if (type === 'money') d.task = { type, n: Math.max(4, Math.round(mid(v.map(x => x.earned || 0)) * 0.9)) };
  else if (type === 'pressure') d.task = { type, n: Math.min(90, Math.ceil(mid(v.map(x => x.maxP || 0), 0.6) / 5) * 5) };
  else if (type === 'maxRep') d.task = { type, n: mid(v.map(x => x.repairs || 0), 0.6) };
  else d.task = { type };
}
// bir adayı ayarla ve ölç; elenirse { why }, geçerse { level, stats }
export function tryCandidate(slot, seed, before = LEVELS, later = []) {
  const { n = seed, ...plan } = slot, d: any = candidate(plan, seed), boss = slot.boss ? BOSS_KIND[slot.boss] : null;   // n: level sırası, ölçüm tohumları kalibre ile aynı olsun
  const items = Object.values(d.kit as Record<string, number>).reduce((a, b) => a + b, 0), room = free(d.grid) - (d.steam || 0) - items - (d.fixed || []).length, F = fullKit(d);
  if (powerShort(F)) return { why: 'enerji yetmez' };
  if (demandRatio(d) > MAX_DEMAND[d.kind] + 0.005) return { why: 'enerji yetmez' };
  if (F.crank < 2 || F.press < 3 || room < 1) return { why: 'kit' };
  const hand = !!slot.grid, same = hand ? null : clash(d, before, later); if (same) return { why: 'tekrar ' + same };
  // yerleşim önemi hedefsiz üretimden: önce ucuz ölçüm, umut veren adaya tam ölçüm. Elle yapılmış nefes ve tanıtım leveli muaf
  const min = hand && 'TB'.includes(d.kind) ? -1 : MIN_IMPORTANCE[d.kind];
  const raw = { ...d, order: null, race: 0 }, imp = (m) => 1 - m.saf.s10 / m.akilli.s10;
  const both = (seeds, runs) => ({ saf: measureLevel(buildLevel(raw), 'saf', { boss, n, seeds, runs }), akilli: measureLevel(buildLevel(raw), 'akilli', { boss, n, seeds, runs }) });
  if (imp(both(4, 1)) < min - 0.06) return { why: 'yerleşim önemsiz' };
  const m = both(8, 4), importance = imp(m);
  if (importance < min) return { why: 'yerleşim önemsiz' };
  const [mode, ratio] = RATIO[d.kind]; let k = ratio as number, rates, base;
  if (d.order) {
    const O = buildLevel({ ...d, order: [{ res: 'spark', n: 1e6 }], goal: 1e6 }), w = [];
    for (let sd = 0; sd < 8; sd++) w.push(playOnce(O, layoutFor(O, 'saf', sd, n, boss).lay, { seed: sd + 1 }));
    base = { spark: mid(w.map(x => x.s10)), money: mid(w.map(x => x.done.earned || 0)) };
  }
  const apply = () => { if (d.order) setOrder(d, base, k, slot.order === 2); else d.goal = Math.round(m[mode as string].s10 * k); };
  let issues, solved = null;
  if (d.order) {   // siparişin formülü yok: saf botun yarı yarıya kazandığı boyu ikiye bölerek ara
    let lo = 0.6, hi = 2.4;
    for (let t = 0; t < 6; t++) { k = (lo + hi) / 2; apply(); if (playRates(buildLevel(d), { boss, n, seeds: 8, runs: 2 }).saf.win > 0.5) lo = k; else hi = k; }
  }
  const easy = d.kind === 'B' || d.kind === 'T', gapOk = () => easy || rates.akilli.win - rates.saf.win >= MIN_GAP;
  for (let t = 0; t < 6; t++) {   // hedefi banda oturt
    apply(); rates = playRates(buildLevel(d), { boss, n, seeds: 8, runs: 3 });
    issues = bandIssues(d.kind, rates); if ('HP'.includes(d.kind) && rates.saf.win > 0.25) issues.push('bant payı');   // tam ölçümde oynasa da bandda kalsın
    solved = d.kind === 'P' && !issues.length && gapOk() ? solutions(buildLevel(d), { boss, n }) : null;
    const off = solved && solvedIssue(solved.won);
    if (!issues.length && gapOk() && !off) break;
    if (off) issues.push(off);
    if (off === 'çözüm az') { k *= 0.985; continue; }
    if (rates.akilli.win < (d.kind === 'N' ? 0.85 : 0.7) || rates.saf.win < (easy ? 0.9 : 0)) k *= 0.95; else if (!easy) k *= 1.04; else break;
  }
  if (issues.length) return { why: issues[0].includes('çözüm') ? 'çözüm' : 'bant' };
  if (solved) {   // bandın kenarında durmasın: çözüm sayısı ortaya (4-6) en yakın hedefi seç, eşitlikte ilk bulunana yakın olan
    const g0 = d.goal, mid = (SOLVED[0] + SOLVED[1] - 1) / 2; let best = { g: g0, s: solved };
    for (let g = Math.round(g0 * 0.98); g <= Math.round(g0 * 1.02); g++) {
      const s = solutions(buildLevel({ ...d, goal: g }), { boss, n }), a = Math.abs(s.won - mid), b = Math.abs(best.s.won - mid);
      if (a < b || (a === b && Math.abs(g - g0) < Math.abs(best.g - g0))) best = { g, s };
    }
    d.goal = best.g; solved = best.s;
  }
  d.par = measurePar(buildLevel(d), { boss, n });
  let ok = false;
  for (const type of [d.task.type, ...slot.task.filter(x => x !== d.task.type)]) {
    if (kitIssues({ ...d, task: { type } }).length) continue;   // görev kitle ya da olayla çelişiyor
    setTask(d, type, boss); rates = playRates(buildLevel(d), { boss, n, seeds: 8, runs: 6 });
    if (!taskIssue(d, rates) && rates.akilli.task <= (easy ? 1 : MAX_TASK)) { ok = true; break; }
  }
  if (!ok) return { why: 'görev' };
  if (bandIssues(d.kind, rates).length || parIssue(d.kind, rates)) return { why: parIssue(d.kind, rates) ? 'par' : 'bant' };
  const gap = +(rates.akilli.win - rates.saf.win).toFixed(2);
  if (!easy && gap < MIN_GAP) return { why: 'fark az' };
  let wallGain = null;
  if (d.kit.wall) {   // aynı level bölmesiz: akıllı bot daha çok patlamalı
    const { wall, ...kit } = d.kit; wallGain = +(playRates(buildLevel({ ...d, kit }), { boss, n, seeds: 8, runs: 6 }).akilli.boom - rates.akilli.boom).toFixed(2);
    if (d.kind !== 'T' && wallGain < WALL_GAIN) return { why: 'bölme önemsiz' };
  }
  const L = buildLevel(d); d.help = bestLayout(L, { boss, n, tries: 8, runs: 12 });
  const help = layoutWinRate(L, d.help, { boss }); if (help < MIN_HELP || idleCells(new Headless(L), d.help).length > MAX_IDLE) return { why: help < MIN_HELP ? 'yardım' : 'boşta' };
  if (!easy && iceRate(L, d.help, { boss }) > MAX_ICE) return { why: 'sadece ❄' };
  const odd = [...kitIssues(d), ...helpIssues(L, d.help), ...playIssues(L, { boss, n }), ...(n >= 150 ? newTileIssues(buildLevel(d), { boss, n }) : [])]; if (odd.length) return { why: 'mantık: ' + odd[0] };
  return { level: d, stats: { importance: +importance.toFixed(2), gap, rates, saf: m.saf.s10, akilli: m.akilli.s10, help, solved, wallGain } };
}
