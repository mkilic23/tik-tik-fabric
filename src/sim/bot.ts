// ---------- botlar: yerleşim (saf / akıllı) ve insana benzer oynayış ----------
// Yerleşim = [kare, makine, yön] listesi. sim: SimCore (sahne ya da Headless); ızgarası deneme için kullanılır.

import { RULES } from '../data/rules';
import { isCold } from './core';

export const KIT_TYPES = ['crank', 'press', 'mint', 'fan', 'auto', 'fuse', 'wall'];
// küçük üreteç: aynı tohum aynı yerleşimi verir
export function lcg(seed) { let s = seed; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

const isProd = (t) => t === 'press' || t === 'mint';
const full = (sim, lay) => { const f = sim.lvl().fixed; return f && f.length ? [...lay, ...f] : lay; };   // çakılı makineler her düzende var
export function applyLayout(sim, lay) { sim.st.grid.fill(null); sim.st.rot.fill(null); full(sim, lay).forEach(([i, t, r]) => { sim.st.grid[i] = t; sim.st.rot[i] = r; }); }
// düzende hiç çalışmayacak üreticiler: enerjisiz ya da çıkışı kapalı
export function idleCells(sim, lay) { applyLayout(sim, lay); return full(sim, lay).filter(([i, t]) => isProd(t) && (!sim.suppliers(i).length || sim.outputBlocked(i))).map(x => x[0]); }
// Krank iki komşuyu besler: kitte bundan fazla enerji isteyen makine varsa fazlası hangi düzende olursa olsun çalışmaz
export const powerShort = (kit) => Math.max(0, (kit.press || 0) + (kit.mint || 0) - 2 * (kit.crank || 0));
export function freeCells(sim) { const f = []; for (let i = 0; i < sim.st.grid.length; i++) if (sim.free(i)) f.push(i); return f; }
function randomLayout(items, free, R) {
  const used = new Set();
  return items.map(t => { let i; do { i = free[Math.floor(R() * free.length)]; } while (used.has(i)); used.add(i); return [i, t, Math.floor(R() * 4)]; });
}
// küçük değişiklik: bir makineyi döndür, taşı ya da başkasıyla yer değiştir
function mutate(lay, free, R) {
  const nx = lay.map(x => [...x]), k = Math.floor(R() * nx.length);
  if (R() < 0.5) { nx[k][2] = Math.floor(R() * 4); return nx; }
  const i = free[Math.floor(R() * free.length)], o = nx.findIndex(x => x[0] === i);
  if (o >= 0) { const tmp = nx[o][0]; nx[o][0] = nx[k][0]; nx[k][0] = tmp; } else nx[k][0] = i;
  return nx;
}
// düzenin puanı: tahmini ✦ hızı, biraz 💎, Fan altındaki makineler, Otomaton'un hedefi ve Sigorta'nın yeri.
// Sıralı siparişte ✦ ve 💎 adımları sırayla biter: puan, bütün siparişin ne kadar çabuk bittiği (hız cinsinden).
export function scoreLayout(sim, lay) {
  applyLayout(sim, lay);
  const e = sim.estimate(), o = sim.lvl().order; let side = 0;
  const hot = (i, t) => RULES.heatRate[t] * (1 + (sim.walled(i) ? 0 : RULES.nbHeat * sim.sameNb(i))) * sim.tileHeat(i) * (sim.cooled(i) ? RULES.fanCool : 1);
  lay.forEach(([i, t]) => {
    if (t !== 'fan' && sim.cooled(i)) side += 0.01;
    if (t === 'auto') { const j = sim.autoTarget(i); if (j >= 0) side += 0.02 + hot(j, sim.st.grid[j]) * 0.5; }   // kolu en çok ısınan komşuya baksın
    if (sim.walled(i) && t !== 'fan' && !isCold(t)) side += 0.004 + 0.012 * sim.sameNb(i);                          // bölme en sık bloğun yanına
    if (sim.tileAt(i) === 'chain' && t !== 'fan' && !isCold(t)) for (let d = 0; d < 4; d++) { const j = sim.nb(i, d); if (j >= 0 && ['crank', 'press', 'mint'].includes(sim.st.grid[j])) side += hot(j, sim.st.grid[j]) * 0.5; }   // zincirdeki makinenin yanına en çok ısınanlar
    if (t === 'fuse') side -= hot(i, t) * 0.2;                                                                    // serin köşede dursun
  });
  if (sim.gem && lay.some(([i, t]) => t === 'mint' && sim.suppliers(i).length && !sim.outputBlocked(i))) side += 1;   // 💎 görevine oynayan: en az bir Basıcı çalışsın
  if (sim.full) side -= 0.5 * full(sim, lay).filter(([i, t]) => isProd(t) && (!sim.suppliers(i).length || sim.outputBlocked(i))).length;   // yardım düzeni: hiçbir makine boşa durmasın
  if (sim.full) side -= 0.3 * lay.filter(([i, t]) => t === 'fan' && !sim.fanArea(i).some(j => ['crank', 'press', 'mint'].includes(sim.st.grid[j]))).length;   // Fan da birini soğutsun
  if (Array.isArray(o)) {
    let all = 0, secs = 0;
    o.forEach(x => { all += x.n; secs += x.n / ((x.res === 'money' ? e.money : e.spark) + 0.01); });
    return all / secs + side;
  }
  return e.spark + e.money * 0.3 + side;
}
// akıllı: puanı en yükseğe çıkaran tepe tırmanma
export function smartLayout(sim, items, R, reps = 10, iters = 1500) {
  applyLayout(sim, []); const free = freeCells(sim); let best = [], bs = -1;
  if (!items.length || free.length < items.length) return best;
  for (let rep = 0; rep < reps; rep++) {
    let cur = randomLayout(items, free, R), cs = scoreLayout(sim, cur);
    for (let it = 0; it < iters; it++) { const nx = mutate(cur, free, R), ns = scoreLayout(sim, nx); if (ns >= cs) { cur = nx; cs = ns; } }
    if (cs > bs) { bs = cs; best = cur; }
  }
  return best;
}
// hazır düzene tek tek makine ekler: puanı en çok artıran boş kare ve yön (yer yoksa eklenmez)
export function addMachines(sim, lay, extra) {
  let cur = lay;
  for (const t of extra) {
    applyLayout(sim, cur); let best = null, bs = -Infinity;
    for (const i of freeCells(sim)) for (let r = 0; r < 4; r++) { const nx = [...cur, [i, t, r]], s = scoreLayout(sim, nx); if (s > bs) { bs = s; best = nx; } }
    if (best) cur = best;
  }
  return cur;
}
// saf: rastgele ama çalışan yerleşim (her üretici enerjili, çıkışı açık)
export function naiveLayout(sim, items, R) {
  applyLayout(sim, []); const free = freeCells(sim), need = full(sim, items.map(t => [0, t, 0])).filter(x => isProd(x[1])).length;
  const working = (lay) => { applyLayout(sim, lay); return full(sim, lay).filter(([i, t]) => isProd(t) && sim.suppliers(i).length && !sim.outputBlocked(i)).length; };
  let best = null, bw = -1;
  for (let k = 0; k < 4000; k++) { const l = randomLayout(items, free, R), w = working(l); if (w > bw) { bw = w; best = l; } if (w === need) break; }
  for (let it = 0; it < 3000 && bw < need; it++) { const nx = mutate(best, free, R), w = working(nx); if (w >= bw) { best = nx; bw = w; } }
  return best;
}
export function kitItems(kit, types) { const items = []; types.forEach(t => { for (let k = 0; k < (kit[t] || 0); k++) items.push(t); }); return items; }

// insana benzer oynayış: 0,7'yi geçen en sıcak makineye 0,6 sn sonra dokunur, 1 sn mini oyun;
// %40 Mükemmel, %40 İyi, %20 Kötü. Görev 💎 ise önce Basıcı'ya dokunur (❄ hiç kullanmaz, 💎 harcamaz). each(sim) her adımdan sonra çağrılır.
// Yavaş oyuncu: { react: 1.2, ice: 80 } = 1,2 sn sonra dokunur, basınç %80'i geçince parası yeterse ❄ basar.
export const SLOW = { react: 1.2, ice: 80 };
function payIce(sim) { const c = sim.ventPrice(); if (sim.st.phase !== 'run' || sim.st.res.money < c) return; sim.st.res.money -= c; sim.ventAll(); }
// hiç tamir etmeyen, en sıcak makine 0,6'yı geçince sadece ❄ basan oyuncu: kazanabiliyorsa çekirdek döngü atlanıyordur
export function playIce(sim, dt = 0.1) { while (sim.st.phase === 'run') { sim.step(dt); if (Math.max(...sim.st.heat) > 0.6) payIce(sim); } }
export function playHuman(sim, R, each = (_s) => {}, dt = 0.1, { react = 0.6, ice = 0 } = {}) {
  const st = sim.st, gem = sim.lvl().task && sim.lvl().task.type === 'money'; let tgt = -1, wait = 0;
  const step = () => { sim.step(dt); each(sim); if (ice && st.pressure > ice) payIce(sim); return st.phase === 'run'; };
  while (step()) {
    if (tgt < 0) {
      let bh = 0; st.grid.forEach((t, i) => { const h = st.heat[i] + (gem && t === 'mint' ? 1 : 0) + (sim.tileAt(i) === 'chain' && t !== 'fan' ? 0.5 : 0); if (t && st.heat[i] >= 0.7 && h > bh) { bh = h; tgt = i; } });
      wait = react; continue;
    }
    wait -= dt; if (wait > 0) continue;
    sim.mg = { i: tgt };
    for (let k = 0; k < 10 && step(); k++);
    const x = R(); sim.mg = null;
    if (st.phase === 'run') sim.applyGrade(tgt, sim.crewGrade(x < 0.4 ? 'perfect' : x < 0.8 ? 'good' : 'bad'));
    tgt = -1;
  }
}
