// ---------- ekransız koşu: aynı kurallar, Phaser ve tarayıcı yok ----------
// Kalibrasyon (tools/kalibre.mjs), level üretici ve testler kullanır. Oyuna girmez.
import { STEAM_SPOTS, inPar, taskState, tookSecs } from '../data/levels';
import { RULES } from '../data/rules';
import { COLS, ROWS, SimCore } from './core';

const N = COLS * ROWS;

// küçük tohumlu rastgele (mulberry32)
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class Headless extends SimCore {
  L: any; B: any; G: number; R: () => number;
  // L: level (LEVELS biçimi), boss: BOSS[n], goal: hedef (1e9 = sonuna kadar oyna)
  constructor(L, { boss = null, goal = 1e9, seed = 1 } = {}) {
    super();
    this.L = L; this.B = boss; this.G = goal; this.R = rng(seed);
    this.reset();
  }
  lvl() { return this.L; }
  goal() { return this.G; }
  bossFx() { return this.B; }
  shieldLv() { return 0; }
  isEasy() { return false; }
  runTime() { return this.L.time; }
  rnd() { return this.R(); }

  // boş ızgara, levelin kiti ve buhar sızıntıları
  reset() {
    const L = this.L, z = () => new Array(N).fill(null);
    this.st = { phase: 'build', grid: z(), rot: z(), mod: z(), heat: new Array(N).fill(0), buf: new Array(N).fill(0), kit: { ...L.kit }, eng: 'cirak', res: { spark: 0, energy: 0, money: L.money }, pressure: 0, time: L.time, steam: [] };
    this.cells = z(); this.mg = null; this.boom = false;
    (L.fixed || []).forEach(([i, t, r]) => { this.st.grid[i] = t; this.st.rot[i] = r; this.cells[i] = { type: t }; });   // 🔩 çakılı makineler
    this.placeSteam(STEAM_SPOTS);
  }
  place(lay) {
    lay.forEach(([i, t, r]) => { this.st.grid[i] = t; this.st.rot[i] = r; this.st.kit[t]--; this.cells[i] = { type: t }; });
  }
  start() { this.beginRun(this.L.time); }
  // bir adım (sn); sıra scene/Build.ts update() ile aynı
  step(dt) {
    const st = this.st;
    this.tickProduction(dt); this.tickRules(dt);
    if (st.phase !== 'run') return;
    this.tickPressure(dt);
    if (st.phase !== 'run') return;
    if (this.goalMet()) {
      if (st.goalHitT == null) st.goalHitT = st.time;
      const ts = taskState(this.L.task, st.task);
      if (ts.ok || ts.failed) { this.onEnd(); return; }   // görev bitmediyse oyuncu göreve devam eder
    }
    if (st.time <= 0) { st.time = 0; this.onEnd(); }
  }
  onBoom() {
    if (this.st.goalHitT != null) this.st.task.boomed = true; else this.boom = true;
    this.st.phase = 'end';
  }
  onEnd() { this.st.phase = 'end'; }
  won() { return !this.boom && !this.st.rivalWon && this.goalMet(); }
  // ★1 hedef, ★2 süre, ★3 görev (boş = kaybetti)
  stars() {
    if (!this.won()) return { goal: false, time: false, task: false };
    return { goal: true, time: inPar(this.L, tookSecs(this.L.time, this.st.goalHitT)), task: taskState(this.L.task, this.st.task).ok && !this.st.task.boomed };
  }
}
