// ---------- ses ve titreşim ----------
// Kayıtlar src/sesler/*.mp3 (kaynak ve lisans: src/sesler/OKU.md, üretim: tools/sesler.py). Müzik: music.ts
// ayarlar: ses efektleri, müzik, titreşim, bildirim (cihazda saklanır)
export const SET: any = { sfx: true, music: true, vib: true, notif: false, motion: true };   // motion false = Az hareket
try { Object.assign(SET, JSON.parse(localStorage.getItem('tiktik-set') || '{}')); } catch (e) {}
export function saveSet() { try { localStorage.setItem('tiktik-set', JSON.stringify(SET)); } catch (e) {} }
export function buzz(ms) { if (!SET.vib) return; try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

// ---------- kayıtları yükle ----------
const files = import.meta.glob('./sesler/*.mp3', { eager: true, import: 'default' }) as Record<string, string>;
type Clip = { buf: AudioBuffer; from: number };
const CLIP: Record<string, Clip> = {};
async function bytes(url: string): Promise<ArrayBuffer> {
  if (!url.startsWith('data:')) return (await fetch(url)).arrayBuffer();
  const s = atob(url.slice(url.indexOf(',') + 1)), a = new Uint8Array(s.length);   // fetch(data:) önizlemede engellenebilir
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return a.buffer;
}
// bazı tarayıcılar mp3'ün başındaki ~50 ms boşluğu bırakır: ses dokunuşla aynı anda çıksın diye atlanır
function lead(buf: AudioBuffer) {
  const d = buf.getChannelData(0), n = Math.min(d.length, buf.sampleRate * 0.12);
  for (let i = 0; i < n; i++) if (Math.abs(d[i]) > 0.01) return Math.max(0, i / buf.sampleRate - 0.001);
  return 0;
}
export const clips = () => Object.keys(CLIP);
// ilk dokunuşlarda duyulacaklar önce, müziğin notaları en son
const FIRST = ['dokun', 'al', 'koy', 'basla', 'olmaz', 'konus'];
const order = (k: string) => FIRST.includes(k) ? 0 : /^(n|d|mk)_/.test(k) ? 2 : 1;
const nameOf = (p: string) => p.replace(/^.*\//, '').replace('.mp3', '');
export const LOADED = { all: false };   // müzik bütün notalar hazır olunca başlar (yarım akor duyulmasın)
// oyun açılırken arka planda, tek tek çözülür (açılışı bekletmez, her dosyadan sonra oyuna nefes)
export async function loadSounds() {
  const OC = window.OfflineAudioContext || (window as any).webkitOfflineAudioContext;
  if (!OC) return;
  const dec = new OC(1, 1, 44100);
  for (const p of Object.keys(files).sort((a, b) => order(nameOf(a)) - order(nameOf(b)))) {
    try {
      const raw = await bytes(files[p]);
      const buf = await new Promise<AudioBuffer>((ok, no) => { const r: any = dec.decodeAudioData(raw, ok, no); if (r && r.catch) r.catch(no); });
      CLIP[nameOf(p)] = { buf, from: lead(buf) };
    } catch (e) { /* bu ses çalmaz, oyun sürer */ }
    await new Promise(r => setTimeout(r, 16));
  }
  LOADED.all = true;
}

// ---------- çıkış: efekt ve müzik kanalı → sınırlayıcı → hoparlör ----------
export const OUT: any = { ctx: null, sfx: null, music: null, dip: null };
export function wire(ctx) {
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -12; lim.knee.value = 10; lim.ratio.value = 6; lim.attack.value = 0.003; lim.release.value = 0.15;
  lim.connect(ctx.destination);
  OUT.ctx = ctx; OUT.sfx = ctx.createGain(); OUT.music = ctx.createGain();
  OUT.sfx.connect(lim); OUT.dip = ctx.createGain(); OUT.music.connect(OUT.dip).connect(lim); OUT.music.gain.value = 0;
}
export function audio() {
  if (!OUT.ctx) {
    try {
      const nav: any = navigator;
      if (nav.audioSession) nav.audioSession.type = 'ambient';   // iPhone: sessiz tuşuna uyar, çalan müziği kesmez
      wire(new (window.AudioContext || (window as any).webkitAudioContext)());
    } catch (e) { return null; }
  }
  return OUT.ctx;
}
// tarayıcı sesi ilk dokunuşta açar; arka planda susar, dönünce sürer
export function initAudio() {
  const wake = () => { const c = audio(); if (c && c.state !== 'running' && !document.hidden) c.resume().catch(() => {}); };
  ['pointerdown', 'pointerup', 'touchend', 'keydown'].forEach(e => window.addEventListener(e, wake, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => {
    const c = OUT.ctx; if (!c) return;
    (document.hidden ? c.suspend() : c.resume()).catch(() => {});
  });
  loadSounds();
}

// kaydı çal: bus 'sfx' | 'music', t = başlangıç anı (ctx saati), rate = hız/perde
export function clip(name: string, vol = 1, rate = 1, t = 0, bus = 'sfx', dur = 0) {
  const c = CLIP[name], ctx = OUT.ctx; if (!c || !ctx) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(), at = Math.max(t, ctx.currentTime);
  s.buffer = c.buf; s.playbackRate.value = rate; g.gain.value = vol;
  if (dur) { g.gain.setValueAtTime(vol, at + dur); g.gain.linearRampToValueAtTime(0, at + dur + 0.06); }
  s.connect(g).connect(OUT[bus]); s.start(at, c.from);
  if (dur) s.stop(at + dur + 0.08);
}
// enstrüman notası: en yakın kayıt perdesi kaydırılarak çalınır (n = MIDI numarası)
const ROOTS: Record<string, number[]> = {};
Object.keys(files).forEach(p => { const m = p.match(/n_([a-z]+)_(\d+)\.mp3$/); if (m) (ROOTS[m[1]] = ROOTS[m[1]] || []).push(+m[2]); });
export function note(inst: string, n: number, vol: number, t = 0, bus = 'music', dur = 0) {
  const r = ROOTS[inst].reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a);
  clip(`n_${inst}_${r}`, vol, Math.pow(2, (n - r) / 12), t, bus, dur);
}

// ---------- efektler ----------
const last: Record<string, number> = {};
let plays = 0;
// düğme işi kendi sesini (satın alma, olmaz…) çalmadıysa dokunma sesi: hiçbir düğme sessiz kalmaz, çift ses de olmaz
export function orTap(fn: () => void) { const n = plays; fn(); if (plays === n) sfx.tap(); }
// vary = her çalışta küçük perde farkı: sık duyulan sesler makineli tüfek gibi olmaz
function play(name: string, vol = 0.6, rate = 1, vary = 0) {
  plays++;
  if (!SET.sfx) return;
  const ctx = audio(); if (!ctx || ctx.state !== 'running') return;
  if (ctx.currentTime - (last[name] ?? -1) < 0.03) return;   // aynı anda iki kez istenirse bir kez
  last[name] = ctx.currentTime;
  clip(name, vol, rate * (1 + (Math.random() * 2 - 1) * vary));
}
// bilgi taşıyan ses: müzik kısa süre yarıya iner, uyarı her zaman üstte duyulur
function alertPlay(name: string, vol: number, ms = 250) {
  play(name, vol);
  const ctx = OUT.ctx; if (!SET.sfx || !ctx || !OUT.dip) return;
  const g = OUT.dip.gain, t = ctx.currentTime;
  g.cancelScheduledValues(t); g.setTargetAtTime(0.5, t, 0.015); g.setTargetAtTime(1, t + ms / 1000, 0.08);
}
const semi = (n) => Math.pow(2, n / 12);
export const sfx = {
  // arayüz ve kurulum
  pick:  () => { play('al', 0.5, 1, 0.04); buzz(8); },
  place: () => { play('koy', 0.7, 1, 0.05); buzz(18); },
  turn:  () => play('kilitle', 0.4, 1, 0.05),
  bad:   () => { play('olmaz', 0.5); buzz([10, 40, 10]); },
  tap:   () => { play('dokun', 0.4, 1, 0.05); buzz(10); },
  trash: () => { play('at', 0.5); buzz(25); },
  buy:   () => play('satin', 0.6),
  reward: () => play('odul', 0.5),
  star:  () => play('iyi', 0.45),
  talk:  () => play('konus', 0.12, 1, 0.18),
  ask:   () => play('soru', 0.5),
  wrench: () => play('anahtar', 0.5),
  // mini oyunlar
  perfect: () => play('mukemmel', 0.55),
  good:  () => play('iyi', 0.5),
  fail:  () => play('iska', 0.55, 0.9),
  throw: () => play('firlat', 0.4),
  hit:   (ok) => ok ? play('sapla', 0.65, 1, 0.04) : play('iska', 0.6),
  clamp: () => play('kilitle', 0.6),
  mint:  (ok) => ok ? play('mk_basici', 0.65) : play('iska', 0.6),
  fan:   (k) => play('pervane', 0.55, semi(k * 2 - 4)),
  tone:  (f) => { if (SET.sfx && audio() && OUT.ctx.state === 'running') note('marimba', 69 + 12 * Math.log2(f / 440), 0.5, 0, 'sfx'); },
  // koşu
  start: () => play('basla', 0.55),
  boss:  () => play('patron', 0.6),
  need:  () => alertPlay('zil_uyari', 0.5),
  broken: () => alertPlay('bozuk', 0.65, 400),
  shift: () => alertPlay('karo', 0.55, 300),   // Vardiya Karosu değişti
  melt:  () => play('buz', 0.55, 1, 0.05),      // buz kırıldı
  tunk:  () => play('cakili', 0.6),             // çakılı makine oynamadı
  train: () => play('tren', 0.45),              // tren geliyor
  trainIn: () => play('tren_gel', 0.45),        // tren perona girdi
  chain: () => play('zincir', 0.45),            // tamirin serinliği komşulara gitti
  jolt:  () => play('gevsek', 0.65),
  gold:  () => play('altin', 0.5),
  vent:  () => play('buhar', 0.45),
  fuse:  () => alertPlay('sigorta', 0.65, 500),
  pulse: (high) => play('nabiz', high ? 0.6 : 0.4, high ? 1.15 : 1),   // basınç yüksek: kalp atışı
  count: () => alertPlay('sayac', 0.6, 350),
  lastSec: () => play('sontik', 0.25),                                 // son 5 saniye: hafif tık, baskın değil
  siren: () => play('siren', 0.4),
  boom:  () => play('patla', 0.95),
  win:   () => play('kazan', 0.6),
  lose:  () => play('kaybet', 0.5),
  heart: () => play('kalp', 0.5),
};
