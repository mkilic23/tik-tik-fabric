// Hedef kalibrasyon botu (iki yerleşim modu): node tools/kalibre.cjs [saf,akilli] [level listesi 0,1,..] [tohum sayısı]
// saf: rastgele ama çalışan (her üretici enerjili, çıkışı açık) yerleşim. akilli: tahmini hızı (estimate) en yükseğe çıkaran tepe tırmanma.
// Oyun "insana benzer" oynanır (ısı 0.7'yi geçen makineye 0.6 sn sonra dokunur; %40 Mükemmel, %40 İyi, %20 Kötü).
// Hedef sonsuz yapılır, ✦ sürenin %80'inde ve sonunda ölçülür. Çıktı: her satır bir JSON.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const modes = (process.argv[2] || 'saf,akilli').split(',');
// 'd10:press' = Günlük Vardiya, taban L11 + bükülme (LEVELS[DAILY] olarak kurulur)
const levels = process.argv[3] ? process.argv[3].split(',').map(x => (x[0] === 'd' ? x : Number(x))) : [...Array(30).keys()];
const seeds = +(process.argv[4] || 3);
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 390, height: 800 } })).newPage();
  if (process.env.NOFUSE) await p.addInitScript('globalThis.NOFUSE = 1');   // sigortasız karşılaştırma ölçümü
  p.on('pageerror', e => console.error('ERR', e.stack.slice(0, 600)));
  const html = fs.readFileSync(path.join(__dirname, '../dist/index.html'), 'utf8');
  await p.route(/http:\/\/x\/.*/, r => r.fulfill({ body: html, contentType: 'text/html' }));
  await p.goto('http://x/'); await p.waitForTimeout(2500);
  await p.evaluate(() => { const M = __g.META; M.seenIntro = true; M.tutorialDone = true; M.boilSeen = true; M.spreadSeen = true; M.infoSeen = { crank: 1, press: 1, mint: 1, fan: 1 }; M.goldSeen = true; M.taskSeen = { perfect: 1, money: 1, cool: 1, pressure: 1, maxRep: 1 }; });
  let first = true;
  for (const n0 of levels) {
    const tag = typeof n0 === 'string' ? n0 : null, n = tag ? 9999 : n0;
    const agg = {};
    for (const mode of modes) for (let sd = 0; sd < seeds; sd++) {
      await p.evaluate(([n, first, tag]) => { __g.META.lives = 5; __g.META.infUntil = Date.now() + 1e9; if (tag) { const [b, t] = tag.slice(1).split(':'); const L = __g.dailyFor(+b, t === 'none' ? null : t); __g.RULES.goals[__g.DAILY] = L.goal; } __g.setupLevel(n); if (globalThis.NOFUSE) { const k = __g.state.kit; delete k.fuse; } __g.state.tutorialDone = true; __g.state.storyLines = []; if (first) __menu.scene.start('build'); else __scene.scene.restart(); }, [n, first, tag]);
      first = false;
      await p.waitForTimeout(700);
      const r = await p.evaluate(([n, mode, sd]) => {
        const s = __scene, st = __g.state, L = __g.LEVELS[n];
        if (s.dialog) { s.dialog.destroy(); s.dialog = null; }
        const goal0 = __g.RULES.goals[n]; __g.RULES.goals[n] = 1e9;
        const items = []; Object.keys(st.kit).filter(t => ['crank', 'press', 'mint', 'fan', 'auto', 'fuse'].includes(t)).forEach(t => { for (let k = 0; k < st.kit[t]; k++) items.push(t); });
        const free = []; for (let i = 0; i < 36; i++) if (s.free(i)) free.push(i);
        let rs = 12345 + n * 101 + sd * 7 + (mode === 'saf' ? 0 : 5000); const R = () => { rs = (rs * 9301 + 49297) % 233280; return rs / 233280; };
        const apply = (lay) => { st.grid.fill(null); st.rot.fill(null); lay.forEach(([i, t, r]) => { st.grid[i] = t; st.rot[i] = r; }); };
        const prods = (lay) => lay.filter(([, t]) => t === 'press' || t === 'mint');
        const working = (lay) => { apply(lay); return prods(lay).filter(([i]) => s.suppliers(i).length && !s.outputBlocked(i)).length; };
        const rnd = () => { const used = new Set(); return items.map(t => { let i; do { i = free[Math.floor(R() * free.length)]; } while (used.has(i)); used.add(i); return [i, t, Math.floor(R() * 4)]; }); };
        const est = (lay) => { apply(lay); const e = s.estimate(); let cool = 0; lay.forEach(([i, t]) => { if (t !== 'fan' && s.cooled(i)) cool++; }); return e.spark + e.money * 0.3 + cool * 0.01; };
        let best = null;
        if (mode === 'saf') {
          // rastgele çalışan yerleşim: önce çok sayıda rastgele dene, olmazsa en çok çalışanı al
          let bw = -1; const need = prods(items.map(t => [0, t])).length;
          for (let k = 0; k < 4000; k++) { const l = rnd(), w = working(l); if (w > bw) { bw = w; best = l; } if (w === need) break; }
          if (bw < need) { // tepe tırmanma ile sadece "çalışırlığı" artır (yerleşim kalitesi yok)
            let cur = best, cs = bw;
            for (let it = 0; it < 3000 && cs < need; it++) { const nx = cur.map(x => [...x]), k = Math.floor(R() * nx.length);
              if (R() < 0.5) nx[k][2] = Math.floor(R() * 4); else { const i = free[Math.floor(R() * free.length)]; const o = nx.findIndex(x => x[0] === i); if (o >= 0) { const tmp = nx[o][0]; nx[o][0] = nx[k][0]; nx[k][0] = tmp; } else nx[k][0] = i; }
              const ns = working(nx); if (ns >= cs) { cur = nx; cs = ns; } }
            best = cur;
          }
        } else {
          let bs = -1;
          for (let rep = 0; rep < 10; rep++) {
            let cur = rnd(), cs = est(cur);
            for (let it = 0; it < 1500; it++) { const nx = cur.map(x => [...x]), k = Math.floor(R() * nx.length);
              if (R() < 0.5) nx[k][2] = Math.floor(R() * 4); else { const i = free[Math.floor(R() * free.length)]; const o = nx.findIndex(x => x[0] === i); if (o >= 0) { const tmp = nx[o][0]; nx[o][0] = nx[k][0]; nx[k][0] = tmp; } else nx[k][0] = i; }
              const ns = est(nx); if (ns >= cs) { cur = nx; cs = ns; } }
            if (cs > bs) { bs = cs; best = cur; }
          }
        }
        apply([]);
        best.forEach(([i, t, rot]) => { st.grid[i] = t; st.rot[i] = rot; st.kit[t]--; s.spawnCell(i, t, false); });
        const e = s.estimate();
        s.kitWarned = true; s.startRound(); if (s.dialog) { s.dialog.destroy(); s.dialog = null; }
        let seed = (sd + 1) * 7919 + n * 13; const rnd2 = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
        let steps = 0, wait = -1, tgt = -1, s8 = null, maxP = 0;
        const T = L.time;
        const step = () => { s.update(0, 100); steps++; maxP = Math.max(maxP, st.pressure); if (s8 == null && T - st.time >= 0.8 * T) s8 = st.res.spark; };
        while (st.phase === 'run' && steps < 4000) {
          if (s.choice) { s.choice.destroy(); s.choice = null; st.keepGoing = true; }
          step(); if (st.phase !== 'run') break;
          if (tgt < 0) { let bi = -1, bh = 0; st.grid.forEach((t, i) => { if (t && st.heat[i] >= 0.7 && st.heat[i] > bh) { bh = st.heat[i]; bi = i; } }); if (bi >= 0) { tgt = bi; wait = 0.6; } }
          else { wait -= 0.1; if (wait <= 0) { s.openMinigame(tgt); for (let k = 0; k < 10 && st.phase === 'run'; k++) step(); const x = rnd2(); if (s.mg) s.closeMinigame(x < 0.4 ? 'perfect' : x < 0.8 ? 'good' : 'bad'); tgt = -1; } }
        }
        const Rr = st.result || {};
        const spark = st.res.spark;
        __g.RULES.goals[n] = goal0;
        return { s8: s8 ?? spark, s10: spark, boom: !!Rr.boom, est: +e.spark.toFixed(2), maxP: Math.round(maxP), left: +st.time.toFixed(1) };
      }, [n, mode, sd]);
      if (process.env.DBG) console.log(mode, JSON.stringify(r));
      const a = agg[mode] = agg[mode] || { s8: [], s10: [], boom: 0, est: [], maxP: [] };
      a.s8.push(r.s8); a.s10.push(r.s10); a.boom += r.boom; a.est.push(r.est); a.maxP.push(r.maxP);
    }
    const med = x => { const y = [...x].sort((u, v) => u - v); return y[Math.floor((y.length - 1) / 2)]; };
    const row = { L: n + 1, tag, goal: await p.evaluate((n) => __g.RULES.goals[n], n) };
    for (const m in agg) { const a = agg[m]; row[m] = { s8: med(a.s8), s10: med(a.s10), min10: Math.min(...a.s10), boom: a.boom, est: med(a.est), maxP: med(a.maxP) }; }
    console.log(JSON.stringify(row));
  }
  await b.close();
})();
