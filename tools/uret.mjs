// Level üretici: plandaki her satır için aday dener, botla eler, geçenlerden pakete yazar.
//   npm run uret -- 2                 tools/uret/pack-002.json planından src/data/packs/pack-002.json
//   npm run uret -- 2 p2-04,p2-10     sadece bu levelleri yeniden üretir (paketteki diğerleri kalır)
//   --aday 3    satır başına kaç geçen aday aranır (en önemlisi seçilir)   --deneme 40   en çok kaç tohum
//   --tohum 0   başlangıç tohumu (aynı tohum aynı paketi verir)             --rapor dosya.md   ölçüm tablosu
// Yayınlanmış bir leveli yeniden üretme: oyuncunun yıldızı level kimliğine bağlıdır.
import { build } from 'esbuild';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { listPacks, packPath, savePack } from './paket.mjs';

if (!isMainThread) {
  const { tryCandidate } = await import(workerData.mod);
  parentPort.on('message', ({ slot, seed }) => parentPort.postMessage({ slot, seed, r: tryCandidate(slot, seed, workerData.prev) }));
} else {
  const a = process.argv.slice(2), num = (f, d) => (a.includes(f) ? +a[a.indexOf(f) + 1] : d), t0 = Date.now();
  const no = +a[0], plan = JSON.parse(readFileSync(new URL(`uret/pack-${String(no).padStart(3, '0')}.json`, import.meta.url), 'utf8')), file = packPath(no);
  const only = a[1] && !a[1].startsWith('--') ? a[1].split(',') : null, want = num('--aday', 3), tries = num('--deneme', 40), first = num('--tohum', 0);
  const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).levels : [];
  const prev = listPacks().filter(p => p.file < file).flatMap(p => p.data.levels);
  const dir = mkdtempSync(join(tmpdir(), 'tiktik-uret-')), out = join(dir, 'uret.mjs');
  await build({ entryPoints: [fileURLToPath(new URL('../src/sim/uret.ts', import.meta.url))], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'warning' });
  const mod = pathToFileURL(out).href, { nearest, MAX_SAME } = await import(mod);
  const S = plan.levels.map((s, i) => ({ ...s, n: prev.length + i })).filter(s => !only || only.includes(s.id)).map(slot => ({ slot, next: first, pass: [], why: {}, run: 0 }));
  // sıradaki iş: en az adayı olan satırdan; elle yapılmış ızgarada tohum sadece ısıyı değiştirir, 1 aday yeter
  const need = s => (s.slot.grid ? 1 : want), open = s => s.pass.length < need(s) && s.next < first + tries;
  const take = () => { const s = S.filter(open).sort((x, y) => x.run - y.run || x.pass.length - y.pass.length)[0]; if (!s) return null; s.run++; return { slot: s.slot, seed: s.next++ }; };
  await Promise.all(Array.from({ length: availableParallelism() }, () => new Promise((ok, bad) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { mod, prev } });
    const next = () => { const j = take(); if (j) w.postMessage(j); else { w.terminate(); ok(); } };
    w.on('message', ({ slot, seed, r }) => { const s = S.find(x => x.slot.id === slot.id); s.run--; if (r.level) s.pass.push({ seed, ...r }); else { const k = r.why.split(' ')[0]; s.why[k] = (s.why[k] || 0) + 1; } next(); });
    w.on('error', bad); next();
  })));
  rmSync(dir, { recursive: true, force: true });
  // sırayla seç: öncekilere ve pakette seçilenlere benzemeyen, yerleşimi en önemli aday
  const levels = [], rows = [];
  for (const { id } of plan.levels) {
    const s = S.find(x => x.slot.id === id), keep = old.find(L => L.id === id), before = [...prev, ...levels];
    // arkadan gelip yerinde kalacak levellere de bakılır: aday onları tekrar durumuna düşürmesin
    const later = plan.levels.slice(plan.levels.findIndex(x => x.id === id) + 1).filter(x => !S.some(y => y.slot.id === x.id)).map(x => old.find(L => L.id === x.id)).filter(Boolean);
    const clash = L => later.some((q, i) => nearest(q, [...before, L, ...later.slice(0, i)]).v > MAX_SAME);
    if (!s) { if (keep) levels.push(keep); continue; }
    const c = s.pass.sort((x, y) => y.stats.importance - x.stats.importance || x.seed - y.seed).map(x => ({ ...x, near: nearest(x.level, before) })).find(x => x.near.v <= MAX_SAME && !clash(x.level));
    const elenen = Object.entries(s.why).map(([k, v]) => `${k} ${v}`).join(', ') || '-';
    if (!c) { console.log(`${id}  ✗ aday yok (denenen ${s.next - first}; elenen: ${elenen}; geçen ${s.pass.length})`); if (keep) levels.push(keep); continue; }
    levels.push(c.level);
    const L = c.level, r = c.stats.rates, pc = x => `%${Math.round(x * 100)}`;
    rows.push([id, L.kind, L.grid.join(' / '), Object.entries(L.kit).map(([k, v]) => `${v} ${k}`).join(', '), L.order ? L.order.map(o => o.n).join('→') : L.goal, `${L.task.type} ${L.task.n ?? ''}`, pc(r.saf.win), pc(r.akilli.win), pc(c.stats.importance), pc(r.akilli.time), pc(r.akilli.task), pc(r.akilli.boom), pc(c.stats.help), `${c.near.id} ${pc(c.near.v)}`, elenen]);
    console.log(rows.at(-1).join(' | '));
  }
  savePack({ file, data: { id: plan.id, levels } });
  if (a.includes('--rapor')) writeFileSync(a[a.indexOf('--rapor') + 1], ['| Level | Tür | Izgara | Kit | Hedef | Görev | Saf kazanma | Akıllı kazanma | Yerleşim önemi | Akıllı ★süre | Akıllı ★görev | Akıllı patlama | Yardım | En benzer | Elenen adaylar |', '|' + '---|'.repeat(15), ...rows.map(r => `| ${r.join(' | ')} |`)].join('\n') + '\n');
  console.log(`${levels.length}/${plan.levels.length} level, ${Math.round((Date.now() - t0) / 1000)} sn → ${file}`);
}
