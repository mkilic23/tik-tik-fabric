// ---------- oyunun kural çekirdeği (Phaser yok) ----------
// Üretim, ısı, basınç, yerleşim, sipariş ve yarış kuralları sadece burada. İki kullanan var:
//  - scene/Build.ts: yöntemler sahneye eklenir, fx* kancaları ses ve çizimi yapar
//  - sim/headless.ts: ekransız koşu (kalibrasyon, level üretici, testler)
// Kullanan sınıfın sağladıkları: st (durum), cells (kare başına makine nesnesi ya da null), lvl(), goal(), bossFx(),
// shieldLv() ve isEasy(); rnd() ile rastgelelik (testte tohumlu).
import { GOLD } from '../data/levels';
import { CREW, DEFAULT_ROT, DIRS, GRADES, PROD, RULES } from '../data/rules';

export const COLS = 6, ROWS = 6;   // ızgara her zaman 6x6 tutulur, levelin şekli maskeyle verilir
// ısınmayan, tamir istemeyen parçalar
export const isCold = (t) => t === 'auto' || t === 'wall';
const MELTS = ['crank', 'press', 'mint'];   // yanındaki buzu eriten makineler
export const SHIFT = { hotcool: ['hot', 'cool'], coolhot: ['cool', 'hot'] };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class SimCore {
  [key: string]: any;

  rnd() { return Math.random(); }
  between(a, b) { return a + this.rnd() * (b - a); }
  pickOne(list) { return list[Math.floor(this.rnd() * list.length)]; }

  // sahne kancaları: ekransız koşuda boş
  fxGold(_i) {}
  fxJolt(_i) {}
  fxSpread(_i) {}
  fxService(_v, _i, _svc) {}
  fxPressure() {}
  fxCountdown(_n) {}
  fxCalm() {}
  fxFuse(_i) {}
  fxFuseReady(_i) {}
  fxAutoStart(_v, _i) {}
  fxAutoStop(_v, _i) {}
  fxAutoDone(_v, _i, _j) {}
  fxOrderStep() {}
  fxMelt(_i) {}
  fxChain(_i, _near) {}
  fxRivalPushed() {}
  fxProduce(_i, _v, _mult, _from) {}
  onBoom() {}
  onEnd() {}

  // =====================================================================
  // YERLEŞİM: yönler, bağlantılar, Fan alanı
  // =====================================================================
  nb(i, d) {
    const c = i % COLS + DIRS[d][0], r = Math.floor(i / COLS) + DIRS[d][1];
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return -1;
    const j = r * COLS + c;
    return this.active(j) ? j : -1;
  }
  // aynı türden yan komşu sayısı (en fazla RULES.nbMax); Fan sayılmaz
  sameNb(i, type = this.st.grid[i]) {
    if (!type || type === 'fan' || isCold(type)) return 0;
    let n = 0;
    for (let d = 0; d < 4; d++) { const j = this.nb(i, d); if (j >= 0 && this.st.grid[j] === type) n++; }
    return Math.min(n, RULES.nbMax);
  }
  // 🧱 Yalıtım Bölmesi: yanındaki makine komşularından ısı almaz (sıklık ısısı ve kızgın komşu), hız bonusu kalır
  walled(i) { for (let d = 0; d < 4; d++) { const j = this.nb(i, d); if (j >= 0 && this.st.grid[j] === 'wall') return true; } return false; }
  hasRingNear(i) {
    for (let d = 0; d < 4; d++) { const j = this.nb(i, d); if (j >= 0 && this.st.grid[j] && this.st.mod[j] === 'ring') return true; }
    return false;
  }
  // düzenin teorik üretimi (✦/sn ve 💎/sn): komşuluk, Halka, enerji ve tıkalı çıkışlar hesaba katılır
  estimate() {
    const g = this.st.grid, out = { spark: 0, money: 0 }, users = {};
    const spd = (i) => (1 + RULES.nbSpeed * this.sameNb(i)) * (this.hasRingNear(i) ? RULES.ringSpeed : 1) * (g[i] === 'crank' && this.tileAt(i) === 'main' ? RULES.tileMain : 1) * this.iceShare(i);
    const cons = [];
    g.forEach((t, i) => {
      if ((t !== 'press' && t !== 'mint') || this.outputBlocked(i)) return;
      const sup = this.suppliers(i); if (!sup.length) return;
      cons.push({ i, t, sup, need: spd(i) / PROD[t].every });
      sup.forEach(j => users[j] = (users[j] || 0) + 1);
    });
    // her Krank enerjisini beslediği makineler arasında paylaştırır
    cons.forEach(c => {
      const avail = c.sup.reduce((a, j) => a + spd(j) / PROD.crank.every / users[j], 0);
      out[c.t === 'press' ? 'spark' : 'money'] += Math.min(c.need, avail) * (this.trackOf(c.i) ? (1 + RULES.trainMult) / 2 : 1);   // tren sürenin yarısında peronda
    });
    return out;
  }
  // 🧊 Buz Karosu: üstündeki makine donmuş başlar. Buz saniyede 1 birim, çalışan her yan komşu için 1 birim daha erir;
  // eriyince makine RULES.iceFast hızla çalışır. Fan, Otomaton ve Sigorta komşusu buzu eritmez (ısınan üretici eritir).
  iceUnits() { return Math.min(RULES.iceMax, this.lvl().time * RULES.iceTime); }
  frozen(i) { return !!this.st.ice && this.st.ice[i] > 0; }
  meltRate(i) {
    return 1 + [0, 1, 2, 3].filter(d => this.warms(i, d)).length;
  }
  // d yönündeki komşu çalışıyor ve buzu eritiyor mu
  warms(i, d) {
    const st = this.st, j = this.nb(i, d); if (j < 0 || !MELTS.includes(st.grid[j])) return false;
    return !(st.phase === 'run' ? this.frozen(j) || st.heat[j] >= 1 : this.tileAt(j) === 'ice');
  }
  // buz karesindeki makinenin bütün koşudaki ortalama hız çarpanı (düzen tahmini için)
  iceShare(i) { return this.tileAt(i) === 'ice' ? RULES.iceFast * Math.max(0, 1 - this.iceUnits() / this.meltRate(i) / this.lvl().time) : 1; }
  tickIce(dt) {
    const ice = this.st.ice; if (!ice) return;
    const left = Object.keys(ice).map(Number).filter(i => ice[i] > 0), rate = left.map(i => this.meltRate(i));   // önce hepsinin hızı: sıra sonucu değiştirmesin
    left.forEach((i, k) => { ice[i] = Math.max(0, ice[i] - rate[k] * dt); if (!ice[i]) this.fxMelt(i); });
  }
  // sabit kare (❄ cool / 🔥 hot / ⚡ main) ya da undefined
  tileAt(i) { const t = this.lvl().tiles; return t ? t[i] : undefined; }
  // karenin o anki hali: Vardiya Karosu koşunun ilk yarısında birinci, sonra ikinci halinde (kurulumda kendisi)
  tileNow(i) {
    const t = this.tileAt(i), s = SHIFT[t]; if (!s) return t;
    return this.st.phase === 'build' || this.st.halfT == null ? t : s[this.st.time > this.st.halfT ? 0 : 1];
  }
  // levelin şeklindeki açık kare mi (kapalı kareler ve ızgara dışı yok sayılır)
  active(i) { const m = this.lvl().mask; return i >= 0 && !!m && !!m[i]; }
  rotOf(i) { return this.st.rot[i] ?? DEFAULT_ROT[this.st.grid[i]] ?? 0; }
  crankPorts(i, r = this.rotOf(i)) { return [r, (r + 1) % 4]; }
  suppliers(i) {
    // bu makineye enerji veren Krank'lar: Krank'ın oku bu kareyi gösteriyor olmalı
    const out = [];
    for (let d = 0; d < 4; d++) {
      const j = this.nb(i, d);
      if (j < 0 || this.st.grid[j] !== 'crank') continue;
      const back = (d + 2) % 4;              // Krank'tan bu makineye yön
      if (this.crankPorts(j).includes(back)) out.push(j);
    }
    return out;
  }
  // 🚂 Ray Karosu: oku raya bakan Pres ve Basıcı, o rayın treni perondayken RULES.trainMult kat üretir. Takvim sabit, rastgelelik yok
  // makinenin baktığı hat: 0 yok, 1 't', 2 'u'
  trackOf(i, d = this.rotOf(i)) {
    const t = this.st.grid[i], T = this.lvl().track; if (!T || (t !== 'press' && t !== 'mint')) return 0;
    const c = i % COLS + DIRS[d][0], r = Math.floor(i / COLS) + DIRS[d][1];
    return c < 0 || c >= COLS || r < 0 || r >= ROWS ? 0 : T[r * COLS + c] || 0;
  }
  // k hattının treni: { here: peronda mı, left: o halin bitmesine kalan sn }
  train(k) {
    const S = RULES.trainStay, e = this.runTime() - this.st.time + (this.st.contT || 0) - RULES.trainFirst - (k === 2 ? S : 0);
    if (e < 0) return { here: false, left: -e };
    const u = e % (2 * S); return { here: u < S, left: u < S ? S - u : 2 * S - u };
  }
  trainMult(i) { const k = this.trackOf(i); return k && this.st.phase === 'run' && this.train(k).here ? RULES.trainMult : 1; }
  // 💨 buhar sızıntısı
  isSteam(i) { return !!this.st.steam && this.st.steam.includes(i); }
  free(i) { return this.active(i) && !this.st.grid[i] && !this.isSteam(i); }
  steamCapped(s) { return this.st.grid.some((t, j) => t === 'fan' && !this.frozen(j) && (this.st.heat[j] || 0) < 1 && this.fanArea(j).includes(s)); }
  nearSteam(i) {
    const c = i % COLS, r = Math.floor(i / COLS);
    return (this.st.steam || []).some(s => Math.abs(s % COLS - c) <= 1 && Math.abs(Math.floor(s / COLS) - r) <= 1 && !this.steamCapped(s));
  }
  // levelin sızıntılarını boş karelere koyar; birbirinden en az 2 kare uzak: tek Fan ikisini birden kapatamasın
  placeSteam(spots) {
    const st = this.st, want = this.lvl().steam || 0;
    st.steam = [];
    const far = i => st.steam.every(s => Math.max(Math.abs(s % COLS - i % COLS), Math.abs(Math.floor(s / COLS) - Math.floor(i / COLS))) >= 2);
    for (const i of spots) { if (st.steam.length >= want) break; if (this.free(i) && far(i) && !this.tileAt(i)) st.steam.push(i); }
  }
  outputBlocked(i) { const n = this.nb(i, this.rotOf(i)); return n >= 0 && !!this.st.grid[n]; }
  fanArea(i, r = this.rotOf(i)) {
    const sx = (r === 0 || r === 3) ? 1 : -1, sy = (r === 0 || r === 1) ? 1 : -1;
    const c0 = i % COLS, r0 = Math.floor(i / COLS), out = [];
    [[0, 0], [sx, 0], [0, sy], [sx, sy]].forEach(([dx, dy]) => {
      const c = c0 + dx, rr = r0 + dy;
      if (c >= 0 && c < COLS && rr >= 0 && rr < ROWS && this.active(rr * COLS + c)) out.push(rr * COLS + c);
    });
    return out;
  }
  cooled(i) {
    return this.st.grid.some((t, j) => t === 'fan' && !this.frozen(j) && j !== i && (this.st.heat[j] || 0) < 1 && this.fanArea(j).includes(i));
  }

  // =====================================================================
  // KOŞU
  // =====================================================================
  // ❄ fiyatı: aynı koşuda her basışta artar, son fiyat tekrarlanır
  ventPrice() { const c = this.isEasy() ? RULES.ventCostsEasy : RULES.ventCosts; return c[Math.min(this.st.ventN || 0, c.length - 1)]; }
  ventAll(paid = true) { if (paid) this.st.ventN = (this.st.ventN || 0) + 1; this.st.heat = this.st.heat.map(h => Math.max(0, h - RULES.ventCool)); }
  boomDelay() { return this.lvl().boom + 2 * this.shieldLv() + (this.crew().boom || 0); }
  // seçili ustanın etkileri; tamirin sonucu (Otomaton hep İyi yapar)
  crew() { return CREW[this.st.eng] || {}; }
  crewGrade(grade) { return this.crew().grade || grade; }
  // Başlat: sayaçlar sıfırlanır, makineler hafif farklı ısıyla başlar (uyarılar aynı anda gelmesin)
  beginRun(time) {
    const st = this.st, L = this.lvl(), B = this.bossFx();
    st.phase = 'run'; st.time = time; st.halfT = time * (1 - (L.flip || 0.5)); st.pressure = 0;
    st.res.spark = 0; st.res.energy = 0; st.buf.fill(0);
    st.autoP = {}; st.fuseC = {}; st.fuseUsed = {}; st.fuseN = 0; st.fuseDrop = 0; st.fuseHold = 0;
    st.task = { perfect: 0, repairs: 0, earned: 0, hot: false, maxP: 0 };   // 3. yıldız görevi sayaçları
    st.ventN = 0;   // bu koşuda parası ödenen ❄ sayısı
    st.hotT = new Array(COLS * ROWS).fill(0);   // teşhis: makine başına kızgın kalma süresi
    st.goalHitT = null; st.keepGoing = null; st.contUsed = false; st.contT = 0;   // hedef tutunca görev seçimi; Devam et levelde 1 kez
    st.goldI = -1; st.goldLeft = 0; st.goldT = L.gold ? L.gold * 0.5 : null;
    st.boomT = this.boomDelay();
    this.cells.forEach((v, i) => {
      if (!v) return;
      v.t = 0; v.boost = null; v.stalled = false; v.svc = 'ok';
      v.rateJ = this.between(0.8, 1.2);
      st.heat[i] = Math.max(st.heat[i] || 0, this.between(0, 0.25));
      if (st.grid[i] === 'wall') st.heat[i] = 0;
    });
    st.ice = {}; Object.entries(L.tiles || {}).forEach(([k, t]) => { if (t === 'ice') { st.ice[k] = this.iceUnits(); st.heat[k] = 0; } });
    st.joltT = B && B.jolt;
    st.ord = L.order ? { step: 0, base: 0, nextBase: 0 } : null;   // 📋 sıralı sipariş
    st.rival = L.race ? 0 : null; st.rivalWon = false;             // 🏁 Rıza yarışı
  }
  // zaman ve üretim: önce Krank'lar, sonra tüketiciler
  tickProduction(dt) {
    const st = this.st;
    st.time -= dt;
    ['crank', 'press', 'mint'].forEach(type => {
      this.cells.forEach((v, i) => {
        if (!v || v.type !== type) return;
        v.t = (v.t || 0) + dt * this.speedOf(v, i);
        const every = PROD[type].every;
        if (v.t >= every) { v.t -= every; this.produce(i, v); }
      });
    });
    st.res.energy = st.buf.reduce((a, b) => a + b, 0);
  }
  // ısı ve level kuralları (basınç hariç: o mini oyundan sonra işler, bkz. tickPressure)
  tickRules(dt) {
    this.tickIce(dt);
    this.tickHeat(dt);
    this.tickAuto(dt);
    this.tickFuse(dt);
    this.tickJolt(dt);
    this.tickGold(dt);
    this.tickOrder();
    this.tickRace(dt);
  }
  speedOf(v, i) {
    if (v.svc === 'broken' || this.frozen(i)) return 0;
    let m = this.tileAt(i) === 'ice' ? RULES.iceFast : 1;
    if (this.hasRingNear(i)) m *= RULES.ringSpeed;
    m *= 1 + RULES.nbSpeed * this.sameNb(i, v.type);   // aynı türden komşular hızlandırır
    if (v.type === 'crank' && this.tileAt(i) === 'main') m *= RULES.tileMain;   // ⚡ ana hat
    const C = this.crew(); m *= (C.speed || 1) * (v.type === 'crank' ? C.crank || 1 : v.type === 'press' || v.type === 'mint' ? C.maker || 1 : 1);
    if (v.boost && this.st.time > v.boost.until) m *= v.boost.mult; // süre geri sayıyor: time > until iken aktif
    return m;
  }
  produce(i, v) {
    const st = this.st, p = PROD[v.type];
    if (!p.out) return false;
    const mult = Math.max(st.phase === 'run' && st.goldI === i && st.goldLeft > 0 ? GOLD.mult : 1, this.trainMult(i));   // ✨ altın saat, 🚂 tren: en büyük çarpan geçerli
    let from = -1;
    if (v.type === 'crank') {
      // Krank enerjiyi kendinde biriktirir, oklarındaki makineler alır
      if (st.buf[i] >= RULES.bufMax) { v.stalled = 'full'; return false; }
      st.buf[i] = Math.min(RULES.bufMax, st.buf[i] + mult);
    } else {
      if (this.outputBlocked(i)) { v.stalled = 'blocked'; return false; }
      const sup = this.suppliers(i).filter(j => st.buf[j] > 0);
      if (!sup.length) { v.stalled = 'power'; return false; }
      sup.sort((a, b) => st.buf[b] - st.buf[a]);
      from = sup[0]; st.buf[from]--;
      st.res[p.out] += mult;
      if (p.out === 'money' && st.task) st.task.earned += mult;
    }
    v.stalled = false;
    this.fxProduce(i, v, mult, from);
    return true;
  }
  // bakım bitti: ısı düşer, hızlanma verilir (Fan alanındaki makineleri hızlandırır)
  applyGrade(i, grade) {
    const st = this.st, v = this.cells[i], R = GRADES[grade];
    if (st.task) { st.task.repairs++; if (grade === 'perfect') st.task.perfect++; }
    if (grade === 'perfect' || (this.crew().grade && st.task && st.task.repairs % 2 === 0)) this.pushRival();   // Otomaton Mükemmel yapamaz: iki tamirde bir iter
    const gem = this.crew().gem?.[grade] || 0; if (gem) st.res.money = Math.max(0, st.res.money + gem);
    const hot = (st.heat[i] || 0) >= RULES.needAt;
    st.heat[i] = Math.min(st.heat[i] || 0, RULES.afterGrade[grade]);   // Mükemmel tamamen soğutur
    v.svc = 'ok';
    if (hot && grade !== 'bad') this.chain(i);
    if (R.mult <= 1) return;
    const secs = R.secs * (this.crew().boost ?? 1);
    const boost = (o) => { o.boost = { mult: R.mult, until: st.time - secs }; };
    if (v.type === 'fan') this.fanArea(i).forEach(j => { if (this.cells[j] && j !== i) boost(this.cells[j]); });
    else boost(v);
  }

  // ⛓ Zincir Karosu: üstündeki makine uyarı verdikten sonra tamir edilince yan komşuları da serinler (onlar tamir sayılmaz)
  chain(i) {
    if (this.tileAt(i) !== 'chain') return;
    const st = this.st, near = [0, 1, 2, 3].map(d => this.nb(i, d)).filter(j => j >= 0 && st.grid[j] && !isCold(st.grid[j]) && !this.frozen(j));
    near.forEach(j => { st.heat[j] = Math.min(st.heat[j] || 0, RULES.afterGrade.good); if (this.cells[j]) this.cells[j].svc = 'ok'; });
    this.fxChain(i, near);
  }
  // ---------- ısı ----------
  // kurulumda Vardiya Karosu iki yarının ortalamasıdır (düzen puanı için)
  tileHeat(i) { const t = this.tileNow(i); return SHIFT[t] ? (RULES.tileCool + RULES.tileHot) / 2 : t === 'cool' ? RULES.tileCool : t === 'hot' ? RULES.tileHot : 1; }
  tickHeat(dt) {
    // mini oyun sırasında da ısınır (yarı hızda); sadece Nuri Usta konuşurken durur
    if (this.dialog) return;
    if (this.mg) dt *= RULES.mgSlow;
    const st = this.st, L = this.lvl(), B = this.bossFx();
    this.cells.forEach((v, i) => {
      if (!v || isCold(v.type) || this.frozen(i)) return;   // donmuş makine ısınmaz
      let h = st.heat[i] || 0;
      if (h < 1) {
        let rate = RULES.heatRate[v.type] * (v.rateJ || 1);
        if (v.stalled) rate *= RULES.idleHeat;
        if (v.type !== 'fan' && this.cooled(i)) rate *= RULES.fanCool;
        if (this.nearSteam(i)) rate *= RULES.steamHeat;
        const wall = this.walled(i);
        if (!wall) rate *= 1 + RULES.nbHeat * this.sameNb(i, v.type);   // sık kurulan blok daha çok ısınır
        if (st.boostCool) rate *= 0.75;   // ❄ güçlendirici
        // kızgın komşular ısıyı yayar
        let spread = 0;
        if (!wall) for (let d = 0; d < 4; d++) { const j = this.nb(i, d); if (j >= 0 && st.grid[j]) spread += Math.max(0, (st.heat[j] || 0) - RULES.spreadFrom) / (1 - RULES.spreadFrom); }
        if (spread > 0) {
          rate += spread * RULES.spreadHeat;
          if (spread >= 0.9 && st.phase === 'run') this.fxSpread(i);
        }
        if (v.boost && st.time > v.boost.until) rate *= 1.25;
        if (this.hasRingNear(i)) rate *= RULES.ringHeat;
        if (st.mod[i] === 'plate') rate *= RULES.plateHeat;
        rate *= this.tileHeat(i) * (this.isEasy() ? 0.8 : 1);   // ❄ serin / 🔥 sıcak kare; 🐢 Kolay mod: %20 yavaş ısınma
        rate *= L.heat * ((B && B.heat) || 1);
        h = Math.min(1, h + rate * dt);
        st.heat[i] = h;
      }
      if (h >= 1 && st.task && st.phase === 'run') st.task.hot = true;
      if (h >= RULES.needAt && st.hotT && st.phase === 'run') st.hotT[i] += dt;
      const svc = h >= 1 ? 'broken' : h >= RULES.needAt ? 'need' : 'ok';
      if (svc !== v.svc) { v.svc = svc; this.fxService(v, i, svc); }
    });
  }
  // patron: gevşek vidalar, ara ara bir makine aniden ısınır
  tickJolt(dt) {
    const st = this.st, B = this.bossFx();
    if (!B || !B.jolt || this.mg || this.dialog) return;
    st.joltT = (st.joltT ?? B.jolt) - dt;
    if (st.joltT > 0) return;
    st.joltT = B.jolt;
    const list = st.grid.map((t, i) => (t && !isCold(t) && !this.frozen(i) && st.heat[i] < 1 ? i : -1)).filter(i => i >= 0);
    if (!list.length) return;
    const i = this.pickOne(list);
    st.heat[i] = Math.min(1, st.heat[i] + B.joltAmt);
    this.fxJolt(i);
  }
  // ✨ Altın saat: aralıklarla rastgele bir üretim makinesi parlar, kısa süre çok üretir
  tickGold(dt) {
    const st = this.st, L = this.lvl();
    if (!L.gold || st.phase !== 'run') return;
    if (st.goldLeft > 0) {
      st.goldLeft -= dt;
      if (st.goldLeft <= 0) { st.goldI = -1; st.goldLeft = 0; }
      return;
    }
    st.goldT = (st.goldT ?? L.gold * 0.5) - dt;
    if (st.goldT > 0) return;
    const list = [];
    // sadece şu an gerçekten üretebilen Pres/Basıcı (çıkışı açık, enerjisi gelen) parlar
    st.grid.forEach((t, i) => {
      if ((t === 'press' || t === 'mint') && !this.frozen(i) && (st.heat[i] || 0) < 1 && !this.outputBlocked(i) && this.suppliers(i).some(j => (st.heat[j] || 0) < 1)) list.push(i);
    });
    if (!list.length) { st.goldT = 3; return; }
    st.goldI = this.pickOne(list); st.goldLeft = GOLD.dur; st.goldT = L.gold;
    this.fxGold(st.goldI);
  }

  // ---------- basınç ----------
  // basınç makinelerin ısısını izler: ısınan makine çoğaldıkça hedef basınç yükselir, basınç ona
  // birkaç saniyede yetişir (çıkarken hızlı, inerken yavaş). Fan basıncı sadece alanındaki makineleri soğutarak düşürür.
  pressureTarget() {
    let sum = 0, n = 0;
    this.st.grid.forEach((t, i) => {
      if (!t || isCold(t) || this.frozen(i)) return;
      const h = this.st.heat[i] || 0;
      if (t === 'fan') { if (h >= 1) { sum += 1.2; n++; } return; }
      sum += h >= 1 ? 1.2 : clamp((h - RULES.boilFrom) / (0.9 - RULES.boilFrom), 0, 1);
      n++;
    });
    if (!n) return 0;
    return 100 * RULES.boilGain * Math.pow(sum / n, 0.8);
  }
  tickBoiler(dt) {
    const st = this.st, target = this.pressureTarget(), p = st.pressure || 0;
    if (st.fuseDrop > 0) {   // 🛡 sigorta attı: kazan 400 ms'de %70'e iner
      st.pressure = p + (RULES.fuseTo - p) * Math.min(1, dt / st.fuseDrop);
      st.fuseDrop = Math.max(0, st.fuseDrop - dt); st.pTarget = Math.min(100, target); return;
    }
    if (this.lvl().fuseDemo && !st.fuseN && this.fuseReady().length) {   // tanıtım leveli: Sigorta dolunca kazan bir kez taşar, oyuncu ne işe yaradığını görür
      st.pTarget = 100; st.pressure = Math.min(100, p + 45 * dt); this.fxPressure(); return;
    }
    if (st.fuseHold > 0) st.fuseHold = Math.max(0, st.fuseHold - dt);
    st.pTarget = Math.min(100, target);
    const k = target > p ? RULES.boilUp * (st.fuseHold > 0 ? 0.5 : 1) : RULES.boilDown;   // sigorta sonrası 4 sn yarı hızla yükselir
    st.pressure = clamp(p + (target - p) * Math.min(1, k * dt), 0, 100);
    this.fxPressure();
  }
  tickPressure(dt) {
    const st = this.st;
    if (!this.dialog) this.tickBoiler(this.mg ? dt * RULES.mgSlow : dt);
    if (st.task) st.task.maxP = Math.max(st.task.maxP, st.pressure);
    if (st.pressure >= 100 && !this.dialog && (st.boomT ?? this.boomDelay()) >= this.boomDelay() - 0.001 && this.tryFuse()) return;   // 🛡 sigorta: geri sayım başlamadan
    if (st.pressure >= 100 && !this.dialog) {
      st.boomT = (st.boomT ?? this.boomDelay()) - (this.mg ? dt * RULES.mgSlow : dt);
      this.fxCountdown(Math.max(1, Math.ceil(st.boomT)));
      if (st.boomT <= 0) this.onBoom();
    } else {
      st.boomT = this.boomDelay();
      this.fxCalm();
    }
  }

  // ---------- 🔧 Otomaton: ok yönündeki komşusu tamir isteyince RULES.autoTime saniyede "İyi" tamir kadar soğutur ----------
  autoTarget(i) { const j = this.nb(i, this.rotOf(i)); return j >= 0 && this.st.grid[j] && !isCold(this.st.grid[j]) ? j : -1; }
  tickAuto(dt) {
    const st = this.st; st.autoP = st.autoP || {};
    this.cells.forEach((v, i) => {
      if (!v || v.type !== 'auto') return;
      const j = this.autoTarget(i);
      const busy = j >= 0 && !this.frozen(i) && (st.heat[j] || 0) >= RULES.needAt && !(this.mg && this.mg.i === j);
      if (!busy) { if (st.autoP[i] != null) { delete st.autoP[i]; this.fxAutoStop(v, i); } return; }
      if (st.autoP[i] == null) { st.autoP[i] = 0; this.fxAutoStart(v, i); }
      st.autoP[i] += dt / RULES.autoTime;
      if (st.autoP[i] >= 1) {
        st.heat[j] = Math.min(st.heat[j] || 0, RULES.afterGrade.good);
        if (this.cells[j]) this.cells[j].svc = 'ok';
        this.chain(j);
        delete st.autoP[i];
        this.fxAutoDone(v, i, j); this.fxAutoStop(v, i);
      }
    });
  }

  // ---------- 🛡 Sigorta: çalıştıkça dolar; doluyken kazan %100'e varınca geri sayım başlamadan atar ----------
  fuseReady() { const st = this.st; return st.grid.map((t, i) => (t === 'fuse' && (st.fuseC?.[i] || 0) >= 1 && (st.heat[i] || 0) < 1 ? i : -1)).filter(i => i >= 0); }
  tickFuse(dt) {
    const st = this.st; st.fuseC = st.fuseC || {};
    this.cells.forEach((v, i) => {
      if (!v || v.type !== 'fuse') return;
      const was = st.fuseC[i] || 0;
      if (st.phase === 'run' && v.svc !== 'broken' && !this.dialog) st.fuseC[i] = Math.min(1, was + dt * this.speedOf(v, i) / RULES.fuseCharge);
      if (was < 1 && st.fuseC[i] >= 1) this.fxFuseReady(i);
    });
  }
  // true dönerse patlama önlendi
  tryFuse() {
    const st = this.st, list = this.fuseReady(); if (!list.length) return false;
    const i = list[0];
    st.fuseC[i] = 0; st.fuseUsed = st.fuseUsed || {}; st.fuseUsed[i] = true; st.fuseN = (st.fuseN || 0) + 1;
    st.boomT = this.boomDelay();
    st.fuseDrop = 0.4; st.fuseHold = RULES.fuseHold;       // 400 ms'de %70'e iner, sonra yavaş yükselir
    st.heat = st.heat.map(h => h * (1 - RULES.fuseCool));  // ısı da %30 düşer, hedef basınç gerçekten iner
    this.fxFuse(i);
    return true;
  }

  // ---------- hedef, sipariş, yarış ----------
  // hedef: sıralı siparişte bütün adımlar, yoksa ✦ hedefi
  goalMet() {
    const L = this.lvl(), st = this.st;
    if (L.order) return !!st.ord && st.ord.step >= L.order.length;
    return st.res.spark >= this.goal();
  }
  goalFrac() {
    const L = this.lvl(), o = this.st.ord;
    if (!L.order) return Math.min(1, this.st.res.spark / this.goal());
    if (!o) return 0;
    if (o.step >= L.order.length) return 1;
    return (o.step + Math.min(1, this.orderGot() / L.order[o.step].n)) / L.order.length;
  }
  // 📋 sıralı sipariş: şu anki adımda üretilen miktar
  prodOf(res) { return res === 'money' ? (this.st.task ? this.st.task.earned : 0) : this.st.res.spark; }
  orderGot() { const L = this.lvl(), o = this.st.ord; if (!o || o.step >= L.order.length) return 0; return Math.max(0, this.prodOf(L.order[o.step].res) - o.base); }
  tickOrder() {
    const L = this.lvl(), o = this.st.ord;
    if (!L.order || !o || o.step >= L.order.length) return;
    const cur = L.order[o.step], got = this.orderGot();
    if (got < cur.n) return;
    o.step++;
    if (o.step >= L.order.length) return;
    // bu adımda üretilen fazlalık sadece bir sonraki adıma taşınır, en fazla o adımın yarısı
    const nx = L.order[o.step], now = this.prodOf(nx.res);
    const extra = nx.res === cur.res ? got - cur.n : now - (o.nextBase ?? now);
    o.base = now - Math.min(Math.max(0, extra), Math.floor(nx.n / 2));
    o.nextBase = o.step + 1 < L.order.length ? this.prodOf(L.order[o.step + 1].res) : null;
    this.fxOrderStep();
  }
  // 🏁 Mükemmel tamir Rıza'yı geri iter
  pushRival() {
    const st = this.st;
    if (st.rival == null || st.goalHitT != null || st.phase !== 'run') return;
    st.rival = Math.max(0, st.rival - this.goal() * RULES.rivalPush);
    this.fxRivalPushed();
  }
  // 🏁 Paslı Rıza yarışı: onun çubuğu ilerler; hedefe senden önce ulaşırsa level kaybedilir
  tickRace(dt) {
    const L = this.lvl(), st = this.st;
    if (!L.race || st.rival == null || st.goalHitT != null || this.dialog) return;
    const goal = this.goal(), T = this.runTime(), t = T - st.time;
    const wob = 1 + 0.35 * Math.sin(t * 0.45) * Math.sin(t * 0.17 + 1);   // bazen hızlanır, bazen yavaşlar
    st.rival = Math.min(goal, st.rival + goal / (T * L.race) * wob * dt);
    if (st.rival >= goal) { st.rivalWon = true; this.onEnd(); }
  }
}

// yöntemleri başka bir sınıfa ekler (Build sahnesi zaten Phaser.Scene'den türüyor)
export function mixin(target, ...parts) {
  for (const P of parts) for (const n of Object.getOwnPropertyNames(P.prototype)) {
    if (n !== 'constructor') Object.defineProperty(target.prototype, n, Object.getOwnPropertyDescriptor(P.prototype, n)!);
  }
}
