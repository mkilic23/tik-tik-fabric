import assert from 'node:assert/strict';
import { test } from 'node:test';

// tarayıcı deposu yerine bellek; modül yüklenmeden önce kurulur (önceki oturumdan yarım kalan koşu ile)
const db: Record<string, string> = { 'tiktik-huni': JSON.stringify({ v: 1, lv: { a: { n: 0, s: 1, w: 0, l: { time: 0, boom: 0, rival: 0 }, q: 0 } }, ev: [], open: { id: 'a', n: 0, t: 1 } }) };
(globalThis as any).localStorage = { getItem: (k) => db[k] ?? null, setItem: (k, v) => { db[k] = v; }, removeItem: (k) => { delete db[k]; } };
(globalThis as any).location = { search: '' };

test('level hunisi', async () => {
  const A = await import('../src/analytics');
  const L = { id: 'b', n: 1 };
  assert.equal(A.funnel()[0].quit, 1, 'koşu ortasında kapanan oturum yarıda bırakma sayılır');
  A.levelStart(L); A.levelLose(L, 'boom');
  A.levelStart(L); A.levelLose(L, 'time');
  A.levelStart(L); A.levelQuit(L, 'menu');
  A.levelStart(L); A.levelWin(L);
  A.levelStart(L); A.levelWin(L);
  assert.deepEqual(A.funnel()[1], { id: 'b', level: 2, start: 5, win: 2, time: 1, boom: 1, rival: 0, quit: 1, triesToClear: 4 });
  assert.ok(A.funnelText('v1').split('\n').includes('L2: 5 / 2 / 1 / 1 / 0 / 1 / 4'));
  const C = { id: 'c', n: 2 };
  A.levelStart(C); A.levelLose(C, 'boom', { vent: 2, rep: 1 }); A.levelStart(C); A.levelWin(C, { vent: 3, rep: 0 }); A.levelStart(C); A.levelWin(C, { vent: 1, rep: 4 });
  assert.equal(A.funnel()[2].vent, 6); assert.equal(A.funnel()[2].iceOnly, 1);
  assert.ok(A.funnelText('v1').includes('(❄ 6 kez, 1 kez sadece ❄ ile geçildi)'));
  for (let i = 0; i < 400; i++) A.levelStart(L);
  assert.equal(A.events().length, 300, 'olay günlüğü sınırlı kalır');
  assert.equal(JSON.parse(db['tiktik-huni']).lv.b.s, 405);
});
