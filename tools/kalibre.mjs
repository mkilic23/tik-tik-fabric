// Hedef kalibrasyonu ve denge kontrolü. Oyunun kural çekirdeğini (src/sim) tarayıcısız, paralel koşar.
//   npm run kalibre                      bütün leveller: botların kazanma ve patlama oranları, banttan çıkanlar
//   npm run kalibre -- 6,9,d10:press     seçili leveller (0'dan) ya da Günlük Vardiya (taban:bükülme)
//   npm run kalibre -- --hedef           ayrıca hedefsiz ölçüm (✦) ve önerilen hedef
//   npm run kalibre -- --yardim          yardım düzenlerini (💡) yeniden bulur ve pakete yazar; hedef ya da ızgara değişince koş
//   npm run kalibre -- --par             ★2 süresini (par) yeniden ölçer ve pakete yazar; hedef, süre ya da ızgara değişince koş
//   npm run kalibre -- --gorev           akıllı botun alamadığı ★3 görevinin eşiğini kolaylaştırır ve pakete yazar
//   npm run kalibre -- --kontrol         bandından çıkan level varsa hata koduyla biter (CI)
//   --tohum 8 --kosu 6                   yerleşim ve koşu sayısı
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { listPacks, savePack } from './paket.mjs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

if (!isMainThread) {
  const { job } = await import(workerData.mod);
  parentPort.on('message', k => parentPort.postMessage(job(k, workerData.opt)));
} else {
  const a = process.argv.slice(2), num = (f, d) => (a.includes(f) ? +a[a.indexOf(f) + 1] : d);
  const opt = { goals: a.includes('--hedef'), help: a.includes('--yardim'), par: a.includes('--par'), task: a.includes('--gorev'), seeds: num('--tohum', 8), runs: num('--kosu', 6) }, check = a.includes('--kontrol');
  const dir = mkdtempSync(join(tmpdir(), 'tiktik-kalibre-')), file = join(dir, 'kalibre.mjs');
  await build({ entryPoints: [fileURLToPath(new URL('../src/sim/kalibre.ts', import.meta.url))], outfile: file, bundle: true, platform: 'node', format: 'esm', logLevel: 'warning' });
  const mod = pathToFileURL(file).href, { COUNT } = await import(mod);
  const list = a[0] && !a[0].startsWith('--') ? a[0].split(',') : [...Array(COUNT).keys()].map(String), queue = [...list], res = {};
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), list.length) }, () => new Promise((ok, no) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { mod, opt } });
    const next = () => { if (queue.length) w.postMessage(queue.shift()); else { w.terminate(); ok(); } };
    w.on('message', r => { res[r.key] = r; next(); }); w.on('error', no); next();
  })));
  rmSync(dir, { recursive: true, force: true });
  if (opt.help || opt.par || opt.task) for (const pack of listPacks()) {
    let ch = 0; pack.data.levels.forEach(L => { const r = Object.values(res).find(x => x.id === L.id); if (r && r.help) { L.help = r.help; ch++; } if (r && opt.par) { L.par = r.par; ch++; } if (r && opt.task && r.task.n !== L.task.n) { console.log(`${L.id} ${r.task.type} ${L.task.n} → ${r.task.n}`); L.task = r.task; ch++; } });
    if (ch) savePack(pack);
  }
  let bad = 0;
  const pc = x => `%${Math.round(x * 100)}`;
  for (const k of list) {
    const r = res[k], f = x => `kazanma ${pc(x.win)} ★süre ${pc(x.time)} ★görev ${pc(x.task)} patlama ${pc(x.boom)}`;
    if (r.issues.length) bad++;
    console.log(`${r.id.padEnd(10)} L${String(r.level).padEnd(4)} ${r.cls} hedef ${String(r.goal).padEnd(4)} par ${String(r.par).padEnd(3)} | saf ${f(r.rates.saf)} | akıllı ${f(r.rates.akilli)}`
      + (r.helpWin != null ? ` | yardım ${pc(r.helpWin)}` : '') + (opt.goals ? ` | ✦ saf ${r.m.saf.s10} akıllı ${r.m.akilli.s10} öneri ${r.suggest ?? '-'}` : '') + (r.issues.length ? `  ✗ ${r.issues.join('; ')}` : ''));
  }
  console.log(bad ? `${bad} level bandının dışında` : 'Bütün leveller bandında');
  if (check && bad) process.exit(1);
}
