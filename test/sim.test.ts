import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Headless } from '../src/sim/headless';
import { RULES } from '../src/data/rules';

// 6x6 boş ızgara, tek kural değişkenli küçük leveller
const level = (o = {}) => ({ mask: new Array(36).fill(true), kit: { crank: 9, press: 9, mint: 9, fan: 9, auto: 9, fuse: 9, wall: 9 }, money: 5, time: 60, heat: 1, boom: 5, tiles: {}, task: { type: 'perfect', n: 99 }, ...o });
const make = (lay, o = {}, opt = {}) => { const s: any = new Headless(level(o), opt); s.place(lay); return s; };
const run = (s, sec) => { for (let k = 0; k < sec * 10 && s.st.phase === 'run'; k++) s.step(0.1); };
// Krank 14 (sağa ve aşağı verir) → Pres 15
const PAIR = [[14, 'crank', 1], [15, 'press', 0]];

test('Krank sadece okunun gösterdiği iki komşuyu besler', () => {
  const s = make([[14, 'crank', 1], [15, 'press', 0], [20, 'press', 1], [13, 'press', 0]]);
  assert.deepEqual([s.suppliers(15), s.suppliers(20), s.suppliers(13)], [[14], [14], []]);
});
test('çıkışı kapalı Pres üretmez', () => {
  const s = make([...PAIR, [9, 'fan', 0]]); s.start(); run(s, 6);
  assert.equal(s.st.res.spark, 0); assert.equal(s.cells[15].stalled, 'blocked');
});
test('üretim hızı: Pres 1,5 saniyede bir ✦', () => {
  const s = make(PAIR, { heat: 0 }); s.start(); run(s, 30);
  assert.ok(Math.abs(s.st.res.spark - 20) <= 1, `üretilen ${s.st.res.spark}`);
});
test('aynı türden komşu hızı %20 artırır, tahmin de bunu görür', () => {
  assert.ok(Math.abs(make([...PAIR, [16, 'press', 0]]).speedOf({ type: 'press' }, 15) - 1.2) < 1e-9);
});
test('Fan 2x2 alanını soğutur ve sızıntıyı kapatır', () => {
  const s = make([...PAIR, [8, 'fan', 0]]);
  assert.deepEqual(s.fanArea(8).sort((a, b) => a - b), [8, 9, 14, 15]);
  assert.equal(s.cooled(14), true);
  s.st.steam = [9]; assert.equal(s.nearSteam(15), false);
  s.st.heat[8] = 1; assert.equal(s.nearSteam(15), true, 'kızgın Fan çalışmaz');
});
test('tamir: Mükemmel ısıyı siler, İyi 0,15 bırakır', () => {
  const s = make(PAIR); s.start();
  s.st.heat[15] = 0.9; s.applyGrade(15, 'good'); assert.equal(s.st.heat[15], RULES.afterGrade.good);
  s.st.heat[15] = 0.9; s.applyGrade(15, 'perfect'); assert.equal(s.st.heat[15], 0);
  assert.deepEqual([s.st.task.repairs, s.st.task.perfect], [2, 1]);
});
test('bakımsız fabrika patlar; sigorta bir kez kurtarır', () => {
  const lay = [[14, 'crank', 1], [15, 'press', 0], [20, 'press', 2]];
  const a = make(lay, { heat: 2, time: 200 }); a.start(); run(a, 200);
  const b = make([...lay, [33, 'fuse', 0]], { heat: 1.2, time: 400 }); b.start(); b.st.fuseC[33] = 1; [14, 15, 20].forEach(i => { b.st.heat[i] = 1; }); b.st.pressure = 100; b.step(0.1);
  assert.equal(a.boom, true); assert.equal(b.st.fuseUsed[33], true); assert.equal(b.boom, false);
  run(b, 0.5); assert.ok(b.st.pressure <= 75, `basınç ${b.st.pressure}`);
});
test('hedef tutulduktan sonra patlama leveli kaybettirmez, görev yıldızını götürür', () => {
  const s = make(PAIR, { heat: 0, task: { type: 'cool' } }, { goal: 1 }); s.L.task = { type: 'perfect', n: 99 };
  s.start(); run(s, 5); s.st.pressure = 100; s.st.boomT = 0.01; s.st.heat.fill(1); s.step(0.1); run(s, 10);
  assert.deepEqual([s.won(), s.stars().task], [true, false]);
});
test('sıralı sipariş: fazlalık sonraki adıma en fazla yarısı kadar taşınır', () => {
  const s = make([...PAIR, [20, 'mint', 1]], { heat: 0, order: [{ res: 'spark', n: 4 }, { res: 'money', n: 6 }, { res: 'spark', n: 4 }] }); s.start();
  s.st.task.earned = 20; s.st.res.spark = 4; s.st.ord.nextBase = 0; s.tickOrder();
  assert.equal(s.st.ord.step, 1); assert.equal(s.orderGot(), 3);
});
test('yarış: Rıza hedefe önce varırsa level kaybedilir, Mükemmel tamir onu geri iter', () => {
  const s = make(PAIR, { heat: 0, race: 0.5 }, { goal: 1000 }); s.start(); run(s, 10);
  const before = s.st.rival; s.applyGrade(15, 'perfect'); assert.ok(Math.abs(before - s.st.rival - 1000 * RULES.rivalPush) < 1e-6);
  run(s, 60); assert.deepEqual([s.st.rivalWon, s.won()], [true, false]);
});
test('bölmeye değen makine komşusundan ısı almaz, hız bonusu kalır; bölme ısınmaz', () => {
  const lay = [[14, 'crank', 1], [15, 'press', 0], [16, 'press', 0]], a = make(lay), b = make([...lay, [22, 'wall', 0]]);   // 22: sadece 16'nın altı
  a.start(); b.start(); run(a, 3); run(b, 3);
  assert.ok(b.walled(16) && !b.walled(15));
  assert.ok(b.st.heat[16] < a.st.heat[16], 'yalıtılan daha serin'); assert.equal(b.speedOf({ type: 'press' }, 16), a.speedOf({ type: 'press' }, 16));
  assert.equal(b.st.heat[22] || 0, 0);
});
test('Vardiya Karosu yarıda değişir: önce sıcak sonra serin (ya da tersi), kurulumda ortalama', () => {
  const s = make(PAIR, { tiles: { 14: 'hotcool', 15: 'coolhot' }, time: 20 });
  assert.equal(s.tileHeat(14), 1); s.start(); run(s, 5);
  assert.deepEqual([s.tileHeat(14), s.tileHeat(15)], [RULES.tileHot, RULES.tileCool]); run(s, 6);
  assert.deepEqual([s.tileHeat(14), s.tileHeat(15)], [RULES.tileCool, RULES.tileHot]);
});
test('❄ fiyatı her basışta artar, yeni koşuda başa döner, bedava ❄ sayılmaz', () => {
  const s = make(PAIR, { time: 20 }); s.start(); const seen = [];
  for (let k = 0; k < 5; k++) { seen.push(s.ventPrice()); s.ventAll(); }
  assert.deepEqual(seen, [5, 10, 18, 28, 28]);
  s.st.phase = 'build'; s.start(); assert.equal(s.ventPrice(), 5); s.ventAll(false); assert.equal(s.ventPrice(), 5);
  s.isEasy = () => true; s.ventAll(); assert.equal(s.ventPrice(), 8);
});
test('Buz Karosu: makine donmuş başlar, çalışan komşu buzu hızlandırır, eriyince makine hızlı çalışır', () => {
  const s = make(PAIR, { tiles: { 15: 'ice' }, time: 60, heat: 0 }), full = Math.min(RULES.iceMax, 60 * RULES.iceTime);
  const v = s.cells[15]; s.start(); assert.equal(s.iceUnits(), full); assert.equal(s.speedOf(v, 15), 0);
  run(s, 1); assert.ok(Math.abs(full - s.st.ice[15] - 2) < 0.3, 'Krank yanında: saniyede 2 birim'); assert.equal(s.st.res.spark, 0);
  run(s, full / 2); assert.equal(s.frozen(15), false); assert.ok(Math.abs(s.speedOf(v, 15) - RULES.iceFast) < 1e-9);
});
test('Çakılı Makine: baştan yerinde durur ve komşusunu besler', () => {
  const s = make([[15, 'press', 0]], { fixed: [[14, 'crank', 1]] });
  assert.equal(s.st.grid[14], 'crank'); assert.deepEqual(s.suppliers(15), [14]);
});
