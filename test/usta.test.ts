import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/data/levels';
import { ENG, RANKS, rankOf } from '../src/data/progress';
import { COSMETICS, buyCos, cosLocked, dailyOffer, shelfIds } from '../src/data/rewards';
import { BOSS, CREW } from '../src/data/rules';
import { playHuman } from '../src/sim/bot';
import { Headless } from '../src/sim/headless';

// orta (0,6 sn) ve yavaş (1,6 sn) oyuncu, yardım düzeniyle; 💎 yettikçe ❄ basar
const winRate = (eng, react) => {
  let w = 0, n = 0;
  for (let k = 5; k < LEVELS.length; k += 6) for (let r = 0; r < 4; r++) {
    const L: any = LEVELS[k], s: any = new Headless(L, { boss: BOSS[k], goal: L.goal, seed: r * 17 + 3 }); s.st.eng = eng; if (eng === 'tuccar') s.st.res.money += 5;
    s.place(L.help); s.start(); playHuman(s, s.R, undefined, 0.1, { react, ice: 80 }); w += +s.stars().goal; n++;
  }
  return w / n;
};
test('ustalar level geçmeyi kolaylaştırmaz, oynanamaz da yapmaz', () => {
  for (const react of [0.6, 1.6]) { const base = winRate('cirak', react); for (const e of Object.keys(CREW)) { const d = winRate(e, react) - base; assert.ok(d <= 0.04 && d >= -0.2, `${e} tepki ${react}: ${d.toFixed(2)}`); } }
});
test('her ustanın artısının bir bedeli var', () => {
  for (const [k, e] of Object.entries(ENG)) if (!['cirak', 'tamirci'].includes(k)) assert.deepEqual(e.fx.map(f => f[0]), ['up', 'down'], k);
});
test('Otomaton: sonuç hep İyi; Kedi: 💎 sıfırın altına inmez', () => {
  const s: any = new Headless(LEVELS[40]); s.st.eng = 'auto'; assert.equal(s.crewGrade('perfect'), 'good'); assert.equal(s.crewGrade('bad'), 'good');
  s.st.eng = 'cat'; s.place(LEVELS[40].help); s.start(); s.st.res.money = 1; const i = s.st.grid.indexOf('press');
  s.applyGrade(i, 'bad'); assert.equal(s.st.res.money, 0); s.applyGrade(i, 'perfect'); assert.equal(s.st.res.money, 1);
});
test('ustalık rozeti', () => assert.deepEqual([0, RANKS[0] - 1, RANKS[0], RANKS[1], RANKS[2] + 5].map(rankOf), [0, 0, 1, 2, 3]));
test('raf: yalnız sıradaki kilitli ürün görünür, kilitli ürün günün teklifi olmaz', () => {
  for (const u of [0, 20, 45, 199]) {
    const M: any = { unlocked: u, scrap: 0 };
    for (const kind of ['skin', 'boom']) assert.ok(shelfIds(M, kind).filter(id => cosLocked(M, id)).length <= 1);
    for (let d = 1; d < 29; d++) { const o = dailyOffer(M, `2026-12-${d}`); assert.ok(o && !cosLocked(M, o.id) && o.price < COSMETICS[o.id].cost); }
  }
  assert.equal(shelfIds({ unlocked: 199 }, 'skin').length, 11);
  const M: any = { unlocked: 0, scrap: 100, cos: { own: { festival: true } } }; assert.ok(!cosLocked(M, 'festival')); assert.ok(buyCos(M, 'chrome', 30)); assert.equal(M.scrap, 70);
});
