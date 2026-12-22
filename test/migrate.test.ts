import assert from 'node:assert/strict';
import { test } from 'node:test';
import { META_V, migrateMeta } from '../src/data/migrate';

const ctx = { nlev: 30, oldRound: null };

test('kayıt yoksa boş kayıt bugünkü sürümde kurulur', () => {
  const m = migrateMeta(null, ctx);
  assert.equal(m.v, META_V); assert.equal(m.unlocked, 0); assert.deepEqual(m.boost, { time: 2, cool: 2, cash: 2 });
});
test('sürümsüz kayıt hiçbir şey kaybetmeden taşınır', () => {
  const old = { scrap: 41, lv: { shield: 1 }, eng: { tamirci: true }, pick: 'tamirci', stars: [3, 2, 1], bits: [7, 3, 1], unlocked: 3, best: { 0: 22 }, cos: { skin: 'chrome' }, daily: { key: '2026-12-01', streak: 4 }, lives: 2 };
  const m = migrateMeta(JSON.parse(JSON.stringify(old)), ctx);
  assert.deepEqual([m.scrap, m.pick, m.stars, m.bits, m.unlocked, m.best, m.cos, m.daily, m.lives], [41, 'tamirci', [3, 2, 1], [7, 3, 1], 3, { 0: 22 }, { skin: 'chrome' }, { key: '2026-12-01', streak: 4 }, 2]);
  assert.deepEqual(m.lv, { money: 0, place: 0, shield: 1, offer: 0 });
  assert.equal(m.eng.cirak, true); assert.equal(m.eng.tamirci, true);
});
test('unlocked alanı olmayan eski kayıtta açık level yıldızlardan ve yarım kalan koşudan bulunur', () => {
  assert.equal(migrateMeta({ stars: [1, 1] }, ctx).unlocked, 2);
  assert.equal(migrateMeta({ stars: [1, 1] }, { nlev: 30, oldRound: 6 }).unlocked, 6);
});
test('taşıma ikinci kez çalışınca kaydı değiştirmez', () => {
  const a = migrateMeta({ stars: [1, 2], scrap: 5 }, ctx);
  assert.deepEqual(migrateMeta(JSON.parse(JSON.stringify(a)), ctx), a);
});
test('yeni paket gelince son leveli geçen oyuncuya sıradaki level açılır, geçmeyene açılmaz', () => {
  const all = new Array(30).fill(1);
  assert.equal(migrateMeta({ v: 1, stars: all, bits: all, unlocked: 29 }, { nlev: 50, oldRound: null }).unlocked, 30);
  assert.equal(migrateMeta({ v: 1, stars: all.slice(0, 29), bits: [], unlocked: 29 }, { nlev: 50, oldRound: null }).unlocked, 29);
});
test('daha yeni sürümün kaydı geri taşınmaz', () => {
  const m = migrateMeta({ v: META_V + 3, stars: [], unlocked: 2, yeni: 1 }, ctx);
  assert.equal(m.v, META_V + 3); assert.equal(m.yeni, 1);
});
