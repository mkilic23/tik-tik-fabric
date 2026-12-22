import assert from 'node:assert/strict';
import { test } from 'node:test';
import { META_V, migrateMeta, packMeta } from '../src/data/migrate';

const id = (n) => 'p1-' + String(n + 1).padStart(2, '0');
const P1 = Array.from({ length: 30 }, (_, n) => id(n)), ctx = { ids: P1, oldRound: null };
const trip = (m, ids = P1, back = ids) => migrateMeta(JSON.parse(JSON.stringify(packMeta(m, ids))), { ids: back, oldRound: null });

test('kayıt yoksa boş kayıt bugünkü sürümde kurulur', () => {
  const m = migrateMeta(null, ctx);
  assert.equal(m.v, META_V); assert.equal(m.unlocked, 0); assert.deepEqual(m.boost, { time: 2, cool: 2, cash: 2 });
});
test('sürümsüz kayıt hiçbir şey kaybetmeden taşınır', () => {
  const old = { scrap: 41, lv: { shield: 1 }, eng: { tamirci: true }, pick: 'tamirci', stars: [3, 2, 1], bits: [7, 3, 1], unlocked: 3, best: { 0: 22 }, bestEasy: { 0: true, 1: false }, loseRow: { 3: 4 }, cos: { skin: 'chrome' }, daily: { key: '2026-12-01', streak: 4 }, lives: 2 };
  const m = migrateMeta(JSON.parse(JSON.stringify(old)), ctx);
  assert.deepEqual([m.scrap, m.pick, m.stars, m.bits, m.unlocked, m.best, m.loseRow, m.cos, m.daily, m.lives], [41, 'tamirci', [3, 2, 1], [7, 3, 1], 3, { 0: 22 }, { 3: 4 }, { skin: 'chrome' }, { key: '2026-12-01', streak: 4 }, 2]);
  assert.ok(m.bestEasy[0] && !m.bestEasy[1]);
  assert.deepEqual(m.lv, { money: 0, place: 0, shield: 1, offer: 0 });
  assert.equal(m.eng.cirak, true); assert.equal(m.eng.tamirci, true);
});
test('unlocked alanı olmayan eski kayıtta açık level yıldızlardan ve yarım kalan koşudan bulunur', () => {
  assert.equal(migrateMeta({ stars: [1, 1] }, ctx).unlocked, 2);
  assert.equal(migrateMeta({ stars: [1, 1] }, { ids: P1, oldRound: 6 }).unlocked, 6);
});
test('kaydet ve aç aynı ilerlemeyi verir', () => {
  const a = migrateMeta({ stars: [1, 2, 0, 3], bits: [1, 3, 0, 7], unlocked: 4, scrap: 5 }, ctx), b = trip(a);
  assert.deepEqual(b, a);
});
test('araya level girince ve sıra değişince yıldızlar kendi levelinde kalır', () => {
  const a = migrateMeta({ stars: [1, 2, 3], bits: [1, 3, 7], unlocked: 3 }, ctx), ids = [P1[1], 'yeni', P1[0], ...P1.slice(2)];
  const b = trip(a, P1, ids);
  assert.deepEqual([b.stars[0], b.stars[1], b.stars[2], b.stars[3]], [2, undefined, 1, 3]);
  assert.equal(ids[b.unlocked], P1[3]);
});
test('bu sürümde olmayan levelin ilerlemesi kaybolmaz', () => {
  const ids = [...P1, 'p2-01'], a = migrateMeta({ stars: new Array(30).fill(1), bits: new Array(30).fill(1), unlocked: 29 }, { ids, oldRound: null });
  a.stars[30] = 3; a.bits[30] = 7;
  const old = trip(a, ids, P1);
  assert.equal(old.unlocked, 29);
  assert.equal(trip(old, P1, ids).stars[30], 3);
});
test('yeni paket gelince son leveli geçen oyuncuya sıradaki level açılır, geçmeyene açılmaz', () => {
  const all = new Array(30).fill(1), ids = [...P1, 'p2-01', 'p2-02'];
  assert.equal(migrateMeta({ v: 1, stars: all, bits: all, unlocked: 29 }, { ids, oldRound: null }).unlocked, 30);
  assert.equal(migrateMeta({ v: 1, stars: all.slice(0, 29), bits: [], unlocked: 29 }, { ids, oldRound: null }).unlocked, 29);
});
test('daha yeni sürümün kaydı geri taşınmaz', () => {
  const m = migrateMeta({ v: META_V + 3, prog: {}, at: 'p1-03', yeni: 1 }, ctx);
  assert.equal(m.v, META_V + 3); assert.equal(m.yeni, 1); assert.equal(m.unlocked, 2);
});
