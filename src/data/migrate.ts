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
];
export const META_V = MIGRATE.length;

// kaydı bugünkü sürüme taşır. ctx: { nlev: level sayısı, oldRound: sürümsüz tiktik-run kaydındaki level }
// Daha yeni bir sürümün kaydı (v > META_V) geri taşınmaz, olduğu gibi okunur.
export function migrateMeta(raw, ctx) {
  let m = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : blank();
  for (let v = m.v || 0; v < META_V; v++) { m = MIGRATE[v](m, ctx); m.v = v + 1; }
  // yeni level paketi geldiyse: son leveli geçmiş oyuncuya sıradaki level açılır
  m.unlocked = Math.min(Math.max(0, m.unlocked || 0), ctx.nlev - 1);
  while (m.unlocked < ctx.nlev - 1 && (m.stars[m.unlocked] || 0) > 0) m.unlocked++;
  return m;
}
