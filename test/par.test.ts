import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, inPar, tookSecs } from '../src/data/levels';
import { DAILY_POOL, TWISTS, dailyFor } from '../src/data/daily';
import { starsFor } from '../src/state';

test('★2: ekranda görünen saniye par süresine yetiyorsa verilir', () => {
  assert.equal(tookSecs(90, 11.4), 79); assert.equal(tookSecs(60, 60), 1);
  assert.ok(inPar({ par: 79 }, tookSecs(90, 10.6))); assert.ok(!inPar({ par: 79 }, tookSecs(90, 10.4)));
  assert.equal(starsFor(false, false), 1); assert.equal(starsFor(true, false), 2); assert.equal(starsFor(true, true), 3);
});
test('Günlük Vardiya: her taban ve bükülmede par süreye sığar', () => {
  for (const b of DAILY_POOL) for (const tw of [null, ...Object.keys(TWISTS)]) { const L = dailyFor(b, tw); assert.ok(L.par > 0 && L.par < L.time, `${b} ${tw}`); if (!tw) assert.equal(L.par, LEVELS[b].par); }
});
