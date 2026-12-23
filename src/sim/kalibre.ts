// ---------- kalibrasyonun bir işi (tools/kalibre.mjs bunu iş parçacıklarında çağırır) ----------
import { LCLASS, LEVELS } from '../data/levels';
import { BOSS } from '../data/rules';
import { dailyFor } from '../data/daily';
import { helpIssues, kitIssues, newTileIssues, playIssues } from './mantik';
import { MIN_IMPORTANCE, solvedIssue } from './uret';
import { MAX_ICE, MIN_GAP, MIN_SLOW, iceRate, MIN_HELP, bandIssues, bestLayout, easeTask, layoutWinRate, measureLevel, measurePar, parIssue, playRates, slowRate, solutions, taskIssue } from './measure';

// "sadece ❄ ile kazanılmaz" kuralının istisnaları, her biri gerekçesiyle. Üretici bu listeye bakmaz; paket başına 2'yi geçerse kural yeniden düşünülür
const ICE_OK = {
  'p1-25': 'L25: yayında, ısı yükü sınırında (8,5), Altın saat bol 💎 veriyor; sadece ❄ 0,92',
};

export const COUNT = LCLASS.length;
// sınıfın kuralına göre önerilen hedef: T/B saf botun ürettiğinin 0,69'u, N 0,96'sı, H/P akıllı botun 0,90'ı
// (bu oranlar elle ayarlanmış ilk 30 levelden ölçüldü). Sıralı siparişte öneri yok.
const RATIO = { T: ['saf', 0.69], B: ['saf', 0.69], N: ['saf', 0.96], H: ['akilli', 0.9], P: ['akilli', 0.9] };
export function suggestGoal(cls, m) { const [mode, k] = RATIO[cls]; return Math.round(m[mode as string].s10 * (k as number)); }

// key: level sırası (0'dan) ya da 'd10:press' = Günlük Vardiya, taban L11 + bükülme ('none' = bükülmesiz)
export function job(key: string, { goals = false, help = false, par = false, task = false, seeds = 8, runs = 6 } = {}) {
  const daily = key[0] === 'd', [b, tw] = key.slice(1).split(':');
  let L = daily ? dailyFor(+b, tw === 'none' ? null : tw) : LEVELS[+key];
  const n = daily ? +b : +key, boss = daily ? null : BOSS[n], cls = LCLASS[n];
  if (par && !daily) L = { ...L, par: measurePar(L, { boss, n, seeds, runs }) };
  let rates = playRates(L, { boss, n, seeds, runs });
  // eşik ne kadar inerse insin oran gelmiyorsa görev o levele uymuyordur: paket değişmez, hata olarak kalır
  if (task && !daily && taskIssue(L, rates)) for (let t = easeTask(L.task), k = 0; t && k < 40; t = easeTask(t), k++) {
    const X = { ...L, task: t }, r = playRates(X, { boss, n, seeds, runs }); if (!taskIssue(X, r)) { L = X; rates = r; break; }
  }
  const out: any = { key, id: daily ? key : L.id, level: n + 1, cls, goal: L.goal, par: L.par, task: L.task, order: !!L.order, rates, issues: bandIssues(cls, rates) };
  // üretilen levellerde (31+) yerleşim önemli olmalı; elle ayarlanmış ilk 30'da aranmaz
  if (!daily && n >= 30 && !'TB'.includes(cls) && rates.akilli.win - rates.saf.win < MIN_GAP) out.issues.push(`bot farkı ${(rates.akilli.win - rates.saf.win).toFixed(2)}`);
  if (parIssue(cls, rates)) out.issues.push(parIssue(cls, rates));
  if (!daily && taskIssue(L, rates)) out.issues.push(taskIssue(L, rates));
  if (!daily) {
    if (help && !L.fixedHelp) out.help = bestLayout(L, { boss, n }); // fixedHelp: tanıtım düzeni elle kuruldu
    const lay = out.help || L.help;
    out.helpWin = lay ? layoutWinRate(L, lay, { boss }) : 0;
    if (n >= 60 && lay) out.issues.push(...kitIssues(L), ...helpIssues(L, lay), ...playIssues(L, { boss, n }));   // oyuncu gözüyle saçmalık (mantik.ts)
    if (n >= 150 && lay) out.issues.push(...newTileIssues({ ...L, help: lay }, { boss, n }));   // ray ve zincir süs kalmasın
    if (n >= 10 && lay && !'TB'.includes(cls) && !ICE_OK[L.id]) { const x = iceRate(L, lay, { boss }); if (x > MAX_ICE) out.issues.push(`sadece ❄ ile kazanma ${x.toFixed(2)}`); }
    if (L.id === 'p1-10' && lay) { const x = slowRate(L, lay, { boss }); if (x < MIN_SLOW) out.issues.push(`yavaş oyuncu ${x.toFixed(2)}`); }   // ilk patron
    if (n >= (cls === 'P' ? 60 : 100) && !'TB'.includes(cls)) {   // akıllı düzen saf düzenden belirgin fazla üretmeli
      const raw = { ...L, order: null, race: 0 }, s10 = (mode) => measureLevel(raw, mode, { boss, n, seeds: 8, runs: 4 }).s10, imp = 1 - s10('saf') / s10('akilli');
      if (imp < MIN_IMPORTANCE[cls]) out.issues.push(`yerleşim önemi ${imp.toFixed(3)}`);
    }
    if (n >= 60 && cls === 'P') {   // bulmaca: çözüm dar ama bulunabilir
      const { won, tries } = solutions(L, { boss, n });
      if (solvedIssue(won)) out.issues.push(`${solvedIssue(won)} ${won}/${tries}`);
    }
    if (out.helpWin < MIN_HELP) out.issues.push(`yardım düzeni ${out.helpWin}`);
  }
  if (goals) {
    const m = { saf: measureLevel(L, 'saf', { boss, n, seeds, runs }), akilli: measureLevel(L, 'akilli', { boss, n, seeds, runs }) };
    out.m = m; out.suggest = L.order ? null : suggestGoal(cls, m);
  }
  return out;
}
