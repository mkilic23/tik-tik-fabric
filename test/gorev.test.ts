import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/data/levels';
import { easeTask, playRates, taskIssue } from '../src/sim/measure';

test('★3 oranı kazanılan koşuda sayılır: hedefle çakışan görev elenir', () => {
  const free = { ...LEVELS[7], task: { type: 'cool' } }, few = { seeds: 2, runs: 2, n: 7 };
  assert.ok(playRates(free, few).akilli.task > 0);
  assert.equal(playRates({ ...free, goal: 1e6 }, few).akilli.task, 0);   // görev tutsa da hedef tutmadı
  const gem = { ...LEVELS[7], task: { type: 'money', n: 1 } };          // Basıcı çalışınca hedef yetişmiyor
  assert.ok(taskIssue(gem, playRates(gem, { n: 7 })));
});
test('görev kolaylaştırma doğru yöne gider', () => {
  assert.deepEqual([easeTask({ type: 'maxRep', n: 20 }).n, easeTask({ type: 'perfect', n: 8 }).n, easeTask({ type: 'pressure', n: 50 }).n], [21, 7, 55]);
  assert.equal(easeTask({ type: 'cool' }), null);
});
