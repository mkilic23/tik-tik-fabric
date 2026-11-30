import { RULES } from './data/rules';
import { SET } from './audio';
import { AREAS, LEVELS, NLEV, PER_AREA } from './data/levels';
import { DAILY, makeDaily } from './data/daily';
import { COLS, ROWS, savedTheme } from './theme';
import { SKIN } from './draw';

// Oyun durumu (ekran döndürülünce korunur)
export const state: any = { theme: savedTheme };

// ---------- test modu ----------
// ?test=1 adresle ya da Ayarlar'daki düğmeyle açılır. Bütün leveller açık, her level boş fabrikayla
// başlar; kayıtlar sadece bellekte tutulur, gerçek kayda hiç yazılmaz.
export const TEST = (() => {
  try {
    const q = new URLSearchParams(location.search).get('test');
    if (q === '1') localStorage.setItem('tiktik-test', '1');
    if (q === '0') localStorage.removeItem('tiktik-test');
    return localStorage.getItem('tiktik-test') === '1';
  } catch (e) { return false; }
})();
export function setTestMode(on) { try { if (on) localStorage.setItem('tiktik-test', '1'); else localStorage.removeItem('tiktik-test'); } catch (e) {} }
const mem = {};
function lsGet(k) { if (TEST && k in mem) return mem[k]; try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { if (TEST) { mem[k] = v; return; } try { localStorage.setItem(k, v); } catch (e) {} }
function lsDel(k) { if (TEST) { mem[k] = null; return; } try { localStorage.removeItem(k); } catch (e) {} }

// ---------- kalıcı ilerleme (hurda, yıldızlar, açılımlar, mühendisler) ve kayıt ----------
// Leveller bağımsızdır: her level kendi ızgarası ve kitiyle sıfırdan başlar. META.unlocked = açık olan
// en yüksek level (0'dan). stars/bits: her levelin en iyi yıldızları.
export const META: any = { scrap: 0, lv: { money: 0, place: 0, shield: 0, offer: 0 }, eng: { cirak: true }, pick: 'cirak', runs: 0, stars: [], bits: [], boost: { time: 2, cool: 2, cash: 2 }, tutorialDone: false, seenIntro: false, unlocked: null, infoSeen: {} };
let oldRound = null;
try {
  const m = JSON.parse(lsGet('tiktik-meta') || 'null');
  if (m) {
    Object.assign(META, m);
    META.lv = Object.assign({ money: 0, place: 0, shield: 0, offer: 0 }, m.lv);
    META.eng = Object.assign({ cirak: true }, m.eng);
    if (!Array.isArray(META.stars)) META.stars = [];
    if (!Array.isArray(META.bits)) META.bits = [];
    META.boost = Object.assign({ time: 2, cool: 2, cash: 2 }, m.boost);
    META.infoSeen = META.infoSeen || {};
  }
  const r = JSON.parse(lsGet('tiktik-run') || 'null');
  if (r && typeof r.round === 'number') oldRound = r.round;
} catch (e) {}
// eski kayıtlardan geçiş: açık level = eski fabrikanın leveli ya da geçilen son level + 1
if (META.unlocked == null) {
  let u = 0;
  META.stars.forEach((s, i) => { if (s) u = Math.max(u, i + 1); });
  if (oldRound != null) u = Math.max(u, oldRound);
  META.unlocked = Math.min(u, NLEV - 1);
}
export function saveMeta() { SKIN.id = (META.cos && META.cos.skin) || 'copper'; lsSet('tiktik-meta', JSON.stringify(META)); }
SKIN.id = (META.cos && META.cos.skin) || 'copper';

// kurulum kaydı: oynanan levelin o anki düzeni (kurulum aşamasında yazılır)
export const RUN_KEYS = ['v', 'grid', 'rot', 'mod', 'round', 'res', 'kit', 'timeBonus', 'steam', 'steamR', 'boostCool'];
export function saveRun() {
  if (state.phase !== 'build') return;
  try { const o: any = {}; RUN_KEYS.forEach(k => { o[k] = state[k]; }); o.v = 2; lsSet('tiktik-run', JSON.stringify(o)); } catch (e) {}
}
export function clearRun() { lsDel('tiktik-run'); }
// açılışta: yarım kalan kurulumu geri yükle (sadece yeni biçimdeki kayıtlar)
export function loadRun() {
  try {
    const o = JSON.parse(lsGet('tiktik-run') || 'null');
    if (!o || o.v !== 2 || !Array.isArray(o.grid) || o.grid.length !== COLS * ROWS || !(o.round < NLEV)) return false;
    setupLevel(o.round);
    RUN_KEYS.forEach(k => { if (o[k] !== undefined && k !== 'v') state[k] = JSON.parse(JSON.stringify(o[k])); });
    state.res.spark = 0; state.res.energy = 0;
    return true;
  } catch (e) { return false; }
}

// bir leveli sıfırdan kur: boş ızgara, levelin kiti ve parası
export function setupLevel(n) {
  const L = LEVELS[n], N = COLS * ROWS;
  state.round = n;
  state.phase = 'build';
  state.grid = new Array(N).fill(null);
  state.rot = new Array(N).fill(null);     // makine yönleri
  state.heat = new Array(N).fill(0);       // makine ısıları (0-1)
  state.buf = new Array(N).fill(0);        // Krank'ta biriken enerji
  state.mod = new Array(N).fill(null);     // takılı modüller
  state.kit = Object.assign({ crank: 0, press: 0, mint: 0, fan: 0, auto: 0, fuse: 0 }, L.kit);
  state.kit.fan += META.lv.place;          // Fazla Tezgâh: her levelde +1 Fan
  state.eng = META.pick;
  state.res = { spark: 0, energy: 0, money: L.money + META.lv.money + (state.eng === 'tuccar' ? 5 : 0) + (TEST ? 10 : 0) };
  state.timeBonus = 0; state.time = L.time; state.boostCool = false;
  state.result = null; state.pressure = 0; state.boomT = L.boom;
  state.steam = []; state.steamR = -1;     // buhar sızıntıları (level başında kurulur)
  state.offers = null; state.shopOpen = false; state.rerolls = 0; state.places = 0;
  state.replay = null; state.startLayout = null;
  state.needIntro = n === 0 && !META.seenIntro;
  state.tutorialDone = META.tutorialDone;
}
// kaybedince ya da yıldız için tekrar: Başlat'a basıldığı andaki düzene dön (ısı sıfır)
export function restoreStart() {
  const s = state.startLayout;
  if (!s) { setupLevel(state.round); return; }
  const L = LEVELS[state.round], N = COLS * ROWS;
  ['grid', 'rot', 'mod', 'kit', 'steam'].forEach(k => { state[k] = JSON.parse(JSON.stringify(s[k])); });
  state.steamR = state.round;
  state.heat = new Array(N).fill(0); state.buf = new Array(N).fill(0);
  state.phase = 'build'; state.result = null; state.pressure = 0; state.boomT = L.boom;
  state.res = { spark: 0, energy: 0, money: s.money };
  state.time = levelTime();
}
// eski API (tekrar oynama artık ayrı bir mod değil)
export function startReplay(n) { setupLevel(n); }
export function endReplay() { state.replay = null; }
// yıldız bitleri: 1 hedef, 2 süre, 4 görev. Denemeler arasında birleşir.
export function starBits(n) {
  if (META.bits[n] != null) return META.bits[n];
  const s = META.stars[n] || 0;        // eski kayıtlar: sayıdan tahmin
  return s >= 3 ? 7 : s === 2 ? 3 : s === 1 ? 1 : 0;
}
export function bitCount(b) { return (b & 1) + ((b >> 1) & 1) + ((b >> 2) & 1); }
// Usta Tamirci: mükemmel alanı çarpanı
export function PW() { return (state.eng === 'tamirci' ? 1.6 : 1) * (SET.easy ? 1.4 : 1); }
// 🐢 Kolay mod: İyi bölgesi de %40 geniş
export function GW() { return SET.easy ? 1.4 : 1; }
// ★1 hedef, ★2 süre, ★3 levelin görevi
export function starsFor(timeLeft, total, taskOk) { return 1 + (timeLeft / total >= RULES.timeStar ? 1 : 0) + (taskOk ? 1 : 0); }
// şu anki levelin süresi
export function levelTime(r = state.round) { return LEVELS[r].time + (r === state.round ? state.timeBonus || 0 : 0); }
// açık olan levele git
export function newRun() { setupLevel(Math.min(META.unlocked || 0, NLEV - 1)); }
// 📅 Günlük Vardiya: bugünün levelini kur (Nuri sadece ilk vardiyada tek satır söyler)
export function setupDaily() {
  const L = makeDaily(); RULES.goals[DAILY] = L.goal;
  setupLevel(DAILY);
  state.storyLines = META.dailySeen ? [] : ['Her gün yeni iş!'];
  META.dailySeen = true; saveMeta();
}
export function newArea(a) { setupLevel(a * PER_AREA); }

// açılış: yarım kalan kurulum varsa yüklenir, yoksa açık level kurulur
if (!loadRun()) newRun();

// ---------- can sistemi ----------
// 5 can, 30 dakikada +1 (oyun kapalıyken de dolar). Başlat'a basınca can düşer, level kazanılırsa geri verilir:
// böylece süre bitince, patlayınca ya da koşu sırasında çıkınca can gitmiş olur. Kurulumda çıkmak bedava.
// İlk 10 level, geçilmiş levelleri yıldız için tekrar oynamak ve test modu can harcamaz.
export const LIFE = { max: 5, regen: 30 * 60 * 1000, freeUntil: 10, refill: 10, bossInf: 30 * 60 * 1000 };
if (typeof META.lives !== 'number') { META.lives = LIFE.max; META.lifeT = Date.now(); }
export function lifeTick(now = Date.now()) {
  if (!(META.lifeT <= now)) META.lifeT = now;           // saat geri alındıysa sayaç baştan
  if (META.lives >= LIFE.max) { META.lifeT = now; return; }
  const k = Math.floor((now - META.lifeT) / LIFE.regen);
  if (k > 0) { META.lives = Math.min(LIFE.max, META.lives + k); META.lifeT += k * LIFE.regen; if (META.lives >= LIFE.max) META.lifeT = now; saveMeta(); }
}
export function infLeft(now = Date.now()) { return Math.max(0, (META.infUntil || 0) - now); }
// bir sonraki canın gelmesine kalan ms (dolu ise 0)
export function lifeWait(now = Date.now()) { lifeTick(now); return META.lives >= LIFE.max ? 0 : LIFE.regen - (now - META.lifeT); }
export function lifeFree(n) { return TEST || n === DAILY || n < LIFE.freeUntil || (META.bits[n] || 0) > 0 || infLeft() > 0; }
export function canPlay(n) { lifeTick(); return lifeFree(n) || META.lives > 0; }
export function takeLife(n) {
  if (lifeFree(n)) { state.lifeTaken = false; return; }
  lifeTick(); if (META.lives >= LIFE.max) META.lifeT = Date.now();
  META.lives = Math.max(0, META.lives - 1); state.lifeTaken = true; saveMeta();
}
export function giveLifeBack() { if (!state.lifeTaken) return; state.lifeTaken = false; lifeTick(); META.lives = Math.min(LIFE.max, META.lives + 1); saveMeta(); }
export function refillLives() { if (META.scrap < LIFE.refill) return false; META.scrap -= LIFE.refill; META.lives = LIFE.max; META.lifeT = Date.now(); saveMeta(); return true; }
export function fmtMs(ms) { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
