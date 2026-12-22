// ---------- kayıt sürümü ve taşıma zinciri ----------
// META.v = kaydın biçimi. Biçim değişince MIGRATE'in sonuna bir adım eklenir; var olan adım değiştirilmez.
// Adım k, v=k kaydını v=k+1 yapar. Bilinmeyen alanlar olduğu gibi kalır.
const blank = () => ({ scrap: 0, lv: { money: 0, place: 0, shield: 0, offer: 0 }, eng: { cirak: true }, pick: 'cirak', runs: 0, stars: [], bits: [], boost: { time: 2, cool: 2, cash: 2 }, tutorialDone: false, seenIntro: false, unlocked: null, infoSeen: {} });

const MIGRATE = [
  // 0 → 1: sürümsüz kayıtlar. Eksik alanlar tamamlanır; açık level eski fabrikanın leveli ya da geçilen son level + 1
  (m, ctx) => {
    const b = blank();
    m = { ...b, ...m, lv: { ...b.lv, ...m.lv }, eng: { ...b.eng, ...m.eng }, boost: { ...b.boost, ...m.boost } };
    if (!Array.isArray(m.stars)) m.stars = [];
    if (!Array.isArray(m.bits)) m.bits = [];
    m.infoSeen = m.infoSeen || {};
    if (m.unlocked == null) {
      let u = 0;
      m.stars.forEach((s, i) => { if (s) u = Math.max(u, i + 1); });
      if (ctx.oldRound != null) u = Math.max(u, ctx.oldRound);
      m.unlocked = u;
    }
    return m;
  },
  // 1 → 2: level ilerlemesi sıra numarası yerine kalıcı level kimliğiyle tutulur (araya level girerse yıldızlar kaymaz).
  // v1'de yalnız ilk paketin 30 leveli vardı; kimlikleri burada sabittir.
  (m) => {
    const id = (n) => 'p1-' + String(n + 1).padStart(2, '0'), prog = {};
    const put = (k, src) => Object.keys(src || {}).forEach(n => { if (+n < 30 && src[n]) (prog[id(+n)] = prog[id(+n)] || {})[k] = src[n] === true ? 1 : src[n]; });
    put('s', m.stars); put('b', m.bits); put('t', m.best); put('e', m.bestEasy); put('l', m.loseRow);
    const { stars, bits, best, bestEasy, loseRow, unlocked, ...rest } = m;
    return { ...rest, prog, at: id(Math.min(29, unlocked)) };
  },
];
export const META_V = MIGRATE.length;

// Oyun içinde ilerleme sıra numarasıyla okunur (META.stars[n], bits, best, bestEasy, loseRow, unlocked);
// depoda prog = { levelId: { s yıldız, b yıldız bitleri, t en iyi süre, e kolay modda, l üst üste kayıp } } ve at = açık son level.
const FIELDS = { s: 'stars', b: 'bits', t: 'best', e: 'bestEasy', l: 'loseRow' };

// depodaki kaydı bugünkü sürüme taşır ve oyunun kullandığı biçime açar.
// ctx: { ids: yayındaki level kimlikleri sırayla, oldRound: sürümsüz tiktik-run kaydındaki level }
// Daha yeni bir sürümün kaydı (v > META_V) geri taşınmaz, olduğu gibi okunur.
export function migrateMeta(raw, ctx) {
  let m = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : blank();
  for (let v = m.v || 0; v < META_V; v++) { m = MIGRATE[v](m, ctx); m.v = v + 1; }
  const { prog = {}, at, ...out } = m, ids = ctx.ids;
  Object.assign(out, { stars: [], bits: [], best: {}, bestEasy: {}, loseRow: {} });
  ids.forEach((id, n) => { const r = prog[id]; if (r) for (const k in FIELDS) if (r[k]) out[FIELDS[k]][n] = r[k]; });
  // bu sürümde olmayan levellerin ilerlemesi atılmaz, kayıtta aynen durur
  out.progOther = Object.fromEntries(Object.entries(prog).filter(([id]) => !ids.includes(id)));
  out.unlocked = Math.max(0, ids.indexOf(at));
  // açık levelin kimliği artık yoksa: geçilen son levelin bir sonrası
  if (!ids.includes(at)) out.stars.forEach((s, n) => { if (s) out.unlocked = Math.min(n + 1, ids.length - 1); });
  // yeni level paketi geldiyse: son leveli geçmiş oyuncuya sıradaki level açılır
  while (out.unlocked < ids.length - 1 && (out.stars[out.unlocked] || 0) > 0) out.unlocked++;
  return out;
}
// oyundaki META'dan depoya yazılacak kayıt
export function packMeta(META, ids) {
  const { stars, bits, best, bestEasy, loseRow, unlocked, progOther, ...rest } = META, src = { stars, bits, best, bestEasy, loseRow };
  const prog = { ...progOther };
  ids.forEach((id, n) => { const r = {}; for (const k in FIELDS) { const v = (src[FIELDS[k]] || {})[n]; if (v) r[k] = v === true ? 1 : v; } if (Object.keys(r).length) prog[id] = r; });
  return { ...rest, prog, at: ids[Math.min(unlocked || 0, ids.length - 1)] };
}
