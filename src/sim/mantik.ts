// ---------- oyuncu gözüyle kontrol: bot kazansa bile levelde saçma görünecek bir şey var mı ----------
// Zorluk bandı bunu göremez (bot boşta makineyle de kazanır). Boş liste = temiz. Üretici ve L61+ kontrolü bunu sert şart sayar.
import { RULES } from '../data/rules';
import { applyLayout, idleCells, powerShort } from './bot';
import { Headless } from './headless';
import { CHAIN_GAIN, MAX_IDLE_WIN, chainGain, idleWinRate, layoutFor, playOnce } from './measure';

export const MAX_TEMPO = 0.58;                                    // tamir/sn: L1-60'ın en yükseği (L55), eller bundan hızlısına yetişmez
export const MAX_DEMAND = { T: 1.34, B: 1.15, N: 1.15, H: 1.34, P: 1.34 };   // enerji talebi / arzı: fazlası makineleri durup kaldırır
const HOT = ['crank', 'press', 'mint'];

// kit + çakılı makineler: fabrikada toplam ne var
export function fullKit(d) { const k = { ...d.kit }; (d.fixed || []).forEach(([, t]) => { k[t] = (k[t] || 0) + 1; }); return k; }
// kitteki makinelerin istediği enerji, Krank'ların verdiğinin kaç katı (ana hatlar Krank'la dolu sayılır)
export function demandRatio(L) {
  const main = L.grid.join('').split('m').length - 1, k = fullKit(L);
  return (k.press / 1.5 + (k.mint || 0) / 2.5) / (k.crank + Math.min(main, k.crank) * (RULES.tileMain - 1));
}
// oynatmadan görülenler: kit, görev ve yardım düzeni
export function kitIssues(L) {
  const out = [], k = fullKit(L), t = L.task.type;
  if (powerShort(k)) out.push('Krank yetmiyor');
  if (demandRatio(L) > MAX_DEMAND[L.kind] + 0.005) out.push(`enerji talebi x${demandRatio(L).toFixed(2)}`);
  if ((t === 'money' || L.order) && !k.mint) out.push('💎 isteniyor, Basıcı yok');
  if (t === 'cool' && (L.gold || L.boss === 'heat' || L.boss === 'final')) out.push('kızmasın görevi altın saat ya da sıcak dalgayla çelişir');
  if (L.par >= L.time) out.push('★süre levelin süresinden kısa değil');
  return out;
}
export function helpIssues(L, lay) {
  const s: any = new Headless(L), out = []; if (idleCells(s, lay).length) out.push('yardımda boşta makine');
  applyLayout(s, lay); const g = s.st.grid;
  g.forEach((t, i) => {
    if (t === 'fan' && !s.fanArea(i).some(j => HOT.includes(g[j]))) out.push('Fan kimseyi soğutmuyor');
    if (t === 'auto' && s.autoTarget(i) < 0) out.push('Otomaton kimseye bakmıyor');
    if (t === 'wall' && ![0, 1, 2, 3].some(d => HOT.includes(g[s.nb(i, d)]))) out.push('Bölme kimseye değmiyor');
  });
  const T = Object.keys(L.tiles).filter(i => L.tiles[i] === 'chain');
  if (T.some(i => !HOT.includes(g[i]))) out.push('zincir karosu boş');
  if (Object.keys(L.track).length && !g.some((t, i) => t && s.trackOf(i))) out.push('raya bakan makine yok');
  return out;
}
// L151+: ray ve zincir levelleri dokunmadan kazanılmasın, zincir süs kalmasın
export function newTileIssues(L, { boss = null } = {}) {
  const out = [], idle = 'TB'.includes(L.kind) ? 0 : idleWinRate(L, L.help, { boss }); if (idle > MAX_IDLE_WIN) out.push(`dokunmadan kazanılıyor ${idle.toFixed(2)}`);
  if (!'TB'.includes(L.kind) && Object.values(L.tiles).includes('chain')) { const c = chainGain(L, { boss }); if (c.gain < CHAIN_GAIN) out.push(`zincir önemsiz ${c.gain.toFixed(2)}`); }
  return out;
}
// oynatarak: tamir temposu, Sigorta'nın işe yarayıp yaramadığı, tamir sınırının mümkün olup olmadığı
export function playIssues(L, { boss = null, n = 0, seeds = 8, runs = 4 } = {}) {
  let rep = 0, secs = 0, min = 1e9, fired = 0; const out = [];
  for (let sd = 0; sd < seeds; sd++) for (let r = 0; r < runs; r++) {
    const at = (mode) => playOnce(L, layoutFor(L, mode, sd, n, boss).lay, { boss, goal: L.goal, seed: sd * 97 + r });
    const o = at('akilli'), k = o.done.repairs || 0; rep += k; secs += L.time - o.left; min = Math.min(min, k);
    if (L.kit.fuse) { const q = at('saf'); fired += +(q.maxP >= 100 || q.boom); }
  }
  if (rep / secs > MAX_TEMPO) out.push(`tamir temposu ${(rep / secs).toFixed(2)}`);
  if (L.kit.fuse && !fired) out.push('Sigorta hiç atmıyor');
  if (L.task.type === 'maxRep' && L.task.n <= min) out.push('tamir sınırı mümkün değil');
  return out;
}
