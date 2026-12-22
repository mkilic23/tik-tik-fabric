import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS, NLEV, buildLevel } from '../src/data/levels';
import { MAX_SAME, candidate, nearest, similarity } from '../src/sim/uret';

const slot = { id: 'x', kind: 'N', area: 3, time: 60, cells: [17, 21], tiles: 'c', auto: 1, task: ['perfect'], idea: '' };
test('aday üretimi tekrarlanabilir: aynı tohum aynı level', () => {
  for (let s = 0; s < 20; s++) { const a = candidate(slot, s); assert.deepEqual(a, candidate(slot, s)); const L = buildLevel(a); assert.ok(L.rows <= 6 && L.cols <= 6); assert.equal(Object.values(L.tiles).length, 1); }
});
test('tekrar filtresi: ayna ve dönme aynı ızgara sayılır, farklı ızgara sayılmaz', () => {
  const a = { ...candidate(slot, 1), grid: ['...#', '....', '##..'] }, ayna = { ...a, id: 'y', grid: a.grid.map(r => [...r].reverse().join('')) }, baska = { ...a, id: 'z', kit: { crank: 1, press: 9 }, grid: ['......', '......'] };
  assert.equal(similarity(a, ayna), 1); assert.ok(similarity(a, baska) < 0.7); assert.equal(nearest(a, [ayna, baska]).id, 'y');
});
test('üretilen levellerin hiçbiri öncekilerin tekrarı değil', () => {
  const bad = LEVELS.slice(0, NLEV).map((L, n) => ({ id: L.id, n, ...{ near: nearest(L, LEVELS.slice(0, n)) } })).filter(x => x.n >= 30 && x.near.v > MAX_SAME);
  // yayındaki beş eski benzerlik (L34, L39, L65, L75, L79): kural bunlardan sonra sıkılaştı (nefes levelinde 100 level geriye bakılır). Liste büyümez, düzeldikçe silinir
  const OLD = ['p2-04 ~ p1-13', 'p2-09 ~ p1-14', 'p3-15 ~ p2-01', 'p3-25 ~ p2-01', 'p3-29 ~ p3-19'];
  assert.deepEqual(bad.map(x => `${x.id} ~ ${x.near.id}`).filter(x => !OLD.includes(x)), []);
});
test('üretilen levellerde görev türü art arda 5 levelde en çok 2 kez, bulmaca en çok 2', () => {
  const T = LEVELS.slice(30, NLEV).map(L => L.task.type);
  for (let i = 0; i + 5 <= T.length; i++) T.slice(i, i + 5).forEach((t, _, w) => assert.ok(w.filter(x => x === t).length <= 2, `L${31 + i}-${35 + i} ${t}`));
  assert.ok(LEVELS.slice(30, 50).filter(L => L.kind === 'P').length <= 2);
});
