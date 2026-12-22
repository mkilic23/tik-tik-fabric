// ---------- botlar: yerleşim (saf / akıllı) ve insana benzer oynayış ----------
// Yerleşim = [kare, makine, yön] listesi. sim: SimCore (sahne ya da Headless); ızgarası deneme için kullanılır.

// küçük üreteç: aynı tohum aynı yerleşimi verir
export function lcg(seed) { let s = seed; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

const isProd = (t) => t === 'press' || t === 'mint';
export function applyLayout(sim, lay) { sim.st.grid.fill(null); sim.st.rot.fill(null); lay.forEach(([i, t, r]) => { sim.st.grid[i] = t; sim.st.rot[i] = r; }); }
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
// düzenin puanı: tahmini ✦ hızı, biraz 💎 ve Fan altındaki makineler.
// Sıralı siparişte ✦ ve 💎 adımları sırayla biter: puan, bütün siparişin ne kadar çabuk bittiği (hız cinsinden).
export function scoreLayout(sim, lay) {
  applyLayout(sim, lay);
  const e = sim.estimate(), o = sim.lvl().order; let cool = 0;
  lay.forEach(([i, t]) => { if (t !== 'fan' && sim.cooled(i)) cool++; });
  if (Array.isArray(o)) {
    let all = 0, secs = 0;
    o.forEach(x => { all += x.n; secs += x.n / ((x.res === 'money' ? e.money : e.spark) + 0.01); });
    return all / secs + cool * 0.01;
  }
  return e.spark + e.money * 0.3 + cool * 0.01;
}
// akıllı: puanı en yükseğe çıkaran tepe tırmanma
export function smartLayout(sim, items, R, reps = 10, iters = 1500) {
  const free = freeCells(sim); let best = [], bs = -1;
  if (!items.length || free.length < items.length) return best;
  for (let rep = 0; rep < reps; rep++) {
    let cur = randomLayout(items, free, R), cs = scoreLayout(sim, cur);
    for (let it = 0; it < iters; it++) { const nx = mutate(cur, free, R), ns = scoreLayout(sim, nx); if (ns >= cs) { cur = nx; cs = ns; } }
    if (cs > bs) { bs = cs; best = cur; }
  }
  return best;
}
// saf: rastgele ama çalışan yerleşim (her üretici enerjili, çıkışı açık)
export function naiveLayout(sim, items, R) {
  const free = freeCells(sim), need = items.filter(isProd).length;
  const working = (lay) => { applyLayout(sim, lay); return lay.filter(([i, t]) => isProd(t) && sim.suppliers(i).length && !sim.outputBlocked(i)).length; };
  let best = null, bw = -1;
  for (let k = 0; k < 4000; k++) { const l = randomLayout(items, free, R), w = working(l); if (w > bw) { bw = w; best = l; } if (w === need) break; }
  for (let it = 0; it < 3000 && bw < need; it++) { const nx = mutate(best, free, R), w = working(nx); if (w >= bw) { best = nx; bw = w; } }
  return best;
}
export function kitItems(kit, types) { const items = []; types.forEach(t => { for (let k = 0; k < (kit[t] || 0); k++) items.push(t); }); return items; }

// insana benzer oynayış: 0,7'yi geçen en sıcak makineye 0,6 sn sonra dokunur, 1 sn mini oyun;
// %40 Mükemmel, %40 İyi, %20 Kötü. each(sim) her adımdan sonra çağrılır.
export function playHuman(sim, R, each = (_s) => {}, dt = 0.1) {
  const st = sim.st; let tgt = -1, wait = 0;
  const step = () => { sim.step(dt); each(sim); return st.phase === 'run'; };
  while (step()) {
    if (tgt < 0) {
      let bh = 0; st.grid.forEach((t, i) => { if (t && st.heat[i] >= 0.7 && st.heat[i] > bh) { bh = st.heat[i]; tgt = i; } });
      wait = 0.6; continue;
    }
    wait -= dt; if (wait > 0) continue;
    sim.mg = { i: tgt };
    for (let k = 0; k < 10 && step(); k++);
    const x = R(); sim.mg = null;
    if (st.phase === 'run') sim.applyGrade(tgt, x < 0.4 ? 'perfect' : x < 0.8 ? 'good' : 'bad');
    tgt = -1;
  }
}
