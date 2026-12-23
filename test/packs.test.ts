import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS, NLEV, STEAM_SPOTS } from '../src/data/levels';
import { areaOf } from '../src/data/areas';
import { BOSS } from '../src/data/rules';
import { BANDS, MIN_HELP, heatLoad, layoutWinRate } from '../src/sim/measure';
import { KIT_TYPES, idleCells, kitItems, powerShort } from '../src/sim/bot';
import { MAX_IDLE, MAX_KIT } from '../src/sim/uret';
import { Headless } from '../src/sim/headless';
import { fullKit, helpIssues, kitIssues } from '../src/sim/mantik';

// ısı yükü istisnaları, gerekçesiyle. L64: yayında, Altın saat bol 💎 veriyor, 8,5 yükte sadece ❄ ile 0,75 kazanılıyordu; 9,3'te 0,17
const HOTTER = { 'p3-14': 9.35, 'p3-50': 8.8, 'p4-20': 9.3, 'p4-30': 9.4, 'p4-50': 9.1 };   // L100, L120, L130, L150: patronda Sigorta'nın atması için biraz daha sıcak
const items0 = (L) => kitItems(L.kit, KIT_TYPES).length;
test('level kimlikleri tekildir, ilk paketin sırası değişmemiştir', () => {
  assert.equal(new Set(LEVELS.map(L => L.id)).size, NLEV);
  for (let n = 0; n < 30; n++) assert.equal(LEVELS[n].id, 'p1-' + String(n + 1).padStart(2, '0'));
});
test('temalar level sırasına uyar; 30. levelden sonra her 10. level zor, her 20. patron', () => {
  LEVELS.slice(0, NLEV).forEach((L, n) => {
    assert.equal(L.area, areaOf(n), L.id);
    if (n < 30) return;
    assert.equal(!!L.boss, (n + 1) % 20 === 0, L.id + ' patron'); if ((n + 1) % 10 === 0) assert.ok(L.hard, L.id + ' zor');
  });
});
LEVELS.forEach((L, n) => test(`L${n + 1} (${L.id}) oynanabilir`, () => {
  assert.ok(BANDS[L.kind], 'tür'); assert.ok(L.rows <= 6 && L.cols <= 6); assert.ok(L.grid.every(r => r.length === L.cols && /^[.#chmsri]+$/.test(r)));
  assert.ok(L.goal > 0 && L.time >= 30 && L.par > 0 && L.par <= L.time && L.heat > 0 && L.boom > 0 && ['perfect', 'money', 'cool', 'pressure', 'maxRep'].includes(L.task.type));
  assert.ok((L.kit.crank + L.kit.press + L.kit.mint + L.kit.fan) * L.heat <= (HOTTER[L.id] || heatLoad(L.kit)) + 0.02, 'ısı yükü');
  if (n >= 30 && L.kind === 'B') assert.ok(items0(L) <= MAX_KIT.B, 'nefes kiti büyük');
  assert.equal(powerShort(fullKit(L)), 0, `Krank yetmiyor: ${JSON.stringify(fullKit(L))}`);
  if (L.boss) assert.ok(BOSS[n], 'patron etkisi');
  if (L.order) assert.ok(fullKit(L).mint > 0, 'sipariş 💎 ister');
  if (L.task.type === 'money') assert.ok(fullKit(L).mint > 0, 'para görevi Basıcı ister');
  // kit ve sızıntılar ızgaraya sığar; yardım düzeni kitin tamamını boş karelere koyar
  const s: any = new Headless(L), items = kitItems(L.kit, KIT_TYPES);
  assert.equal(s.st.steam.length, L.steam, 'sızıntı yeri');
  L.fixed.forEach(([i, t, r]) => assert.ok(L.mask[i] && KIT_TYPES.includes(t) && r >= 0 && r < 4 && !L.help.some(x => x[0] === i), 'çakılı makine yeri'));
  const free = L.mask.filter(Boolean).length - L.steam - L.fixed.length; assert.ok(items.length < free, `boş kare ${free - items.length}`);
  assert.deepEqual(L.help.map(x => x[1]).sort(), [...items].sort());
  assert.equal(new Set(L.help.map(x => x[0])).size, items.length); assert.ok(L.help.every(([i]) => s.free(i)));
  // hayalette gösterilen: boşa duran üretici çıkarılmış hali. O da kazandırmalı ve içinde boşa duran kalmamalı
  const idle = idleCells(s, L.help), shown = L.help.filter(x => !idle.includes(x[0]));
  assert.ok(idle.length <= (n < 30 ? 1 : MAX_IDLE), `kitin tamamı çalışmıyor, boşta ${idle.length}`); assert.equal(idleCells(s, shown).length, 0);
  if (idle.length) { const w = layoutWinRate(L, shown, { boss: BOSS[n] }); assert.ok(w >= MIN_HELP, `hayalet düzen kazanma ${w}`); }
}));
// oyuncu gözüyle saçma görünen durum olmasın (oynatarak bakılanlar kalibre --kontrol'de)
LEVELS.slice(60, NLEV).forEach((L, k) => test(`L${61 + k} kiti, görevi ve yardımı mantıklı`, () => assert.deepEqual([...kitIssues(L), ...helpIssues(L, L.help)], [])));
test('Sigorta tanıtımında (L21) kazan bir kez taşar ve Sigorta atar', () => {
  const L = LEVELS[20], s: any = new Headless(L); s.place(L.help); s.start(); for (let k = 0; k < 400 && s.st.phase === 'run' && !s.st.fuseN; k++) s.step(0.1);
  assert.equal(s.st.fuseN, 1);
});
