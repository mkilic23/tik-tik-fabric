// ---------- müzik: fabrika = enstrüman ----------
// Hazır bir parça çalınmaz. Kısa enstrüman notaları telefonda, vuruş vuruş sıralanır; bu yüzden basınç yükselince
// tempo takılmadan artar ve her üretim sesi bir sonraki 8'lik vuruşa, o anki akora oturur. Besteler bize ait.
import { LOADED, OUT, SET, clip, note } from './audio';

const KEY = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (s: string) => 12 * (+s.slice(-1) + 1) + KEY[s[0]] + (s[1] === 'b' ? -1 : s[1] === '#' ? 1 : 0);
// akor: bas notası + pizzicato sesleri + makinelerin çalabildiği notalar (0-11, hep beş sesli dizi içinden)
const CHORD = {
  F: { bass: 41, pizz: [60, 65, 69], safe: [5, 9, 0] }, C: { bass: 48, pizz: [60, 64, 67], safe: [0, 7] },
  Dm: { bass: 50, pizz: [62, 65, 69], safe: [2, 5, 9] }, Bb: { bass: 46, pizz: [58, 62, 65], safe: [2, 5] },
  G: { bass: 43, pizz: [59, 62, 67], safe: [7, 2] },
};
const tune = (s: string) => s.split('|').map(b => b.trim().split(/\s+/).map(x => x === '-' ? 0 : midi(x)));
// 8 ölçü, ölçüde 8 vuruş ('-' = önceki nota sürer ya da susar)
const SONG = {
  atolye: { ch: 'F C Dm Bb F C Bb C'.split(' '), mel: tune('A4 - C5 - D5 C5 A4 - | G4 - - E4 G4 - - - | A4 - F4 - D4 F4 A4 - | Bb4 - A4 - F4 - - - | A4 - C5 - D5 C5 A4 - | G4 - C5 - E5 - D5 C5 | D5 - Bb4 - F4 - G4 A4 | G4 - - - C4 - - -') },
  sehir: { ch: 'Dm Dm G G Bb C Dm Dm'.split(' '), mel: tune('D4 - F4 G4 - A4 - - | C5 - A4 - G4 F4 - - | G4 - B4 - D5 - B4 - | A4 - G4 - - - - - | F4 - Bb4 - D5 - C5 - | E4 - G4 - C5 - Bb4 - | A4 - F4 - D4 - - - | - - - - A4 C5 - -') },
  festival: { ch: 'F Bb C F Dm Bb C F'.split(' '), mel: tune('C5 C5 A4 - F4 - A4 - | D5 D5 Bb4 - F4 - Bb4 - | E5 - D5 C5 G4 - C5 - | A4 - - - C5 - - - | D5 - F5 - D5 A4 - - | Bb4 - D5 - F5 - D5 - | C5 - Bb4 - G4 - E4 - | F4 - - - - - - -') },
  liman: { ch: 'Dm C Bb C Dm C Bb Dm'.split(' '), mel: tune('A4 - A4 A4 - F4 A4 - | G4 - E4 - C4 - - - | F4 - F4 F4 - D4 F4 - | E4 - G4 - - - - - | A4 - A4 C5 - A4 F4 - | G4 - E4 - G4 - C5 - | D5 - C5 - Bb4 - A4 - | D4 - - - - - - -') },
};
// bölge (data/areas.ts sırası) → parça, ezgi çalgısı, ton kayması. Yeni bölgeler baştan döner
const AREA = [
  { song: 'atolye', lead: 'marimba', up: 0 }, { song: 'sehir', lead: 'klarnet', up: 0 }, { song: 'festival', lead: 'akordeon', up: 2 },
  { song: 'liman', lead: 'akordeon', up: -2 }, { song: 'sehir', lead: 'marimba', up: -3 }, { song: 'atolye', lead: 'celesta', up: 2 },
  { song: 'festival', lead: 'celesta', up: -2 },
];
const HOME = { song: 'atolye', lead: 'klarnet', up: 0 };
const LEADV = { marimba: 0.34, klarnet: 0.17, akordeon: 0.17, celesta: 0.26 };
// mod: menü (tam ezgi, sakin), kurulum (seyrek), koşu (davul + makineler)
const MODE = { menu: { bpm: 92, vol: 0.55 }, build: { bpm: 96, vol: 0.42 }, run: { bpm: 108, vol: 0.62 } };

export const Music = {
  mode: null as null | 'menu' | 'build' | 'run', part: HOME, step: 0, next: 0, grid: [] as { t: number; ch: any }[],
  pressure: 0, fans: 0, duck: false, hot: false, lite: false, used: {} as Record<string, number>, timer: null as any, lv: -1,

  // sahne değişince: aynı mod ve bölge sürüyorsa müzik kesilmez. mode null = sus (sonuç ezgisi duyulsun)
  play(mode: null | 'menu' | 'build' | 'run', area = 0) {
    const part = mode === 'menu' ? HOME : AREA[area % AREA.length];
    if (mode === this.mode && part === this.part) return;
    if (mode && (mode === 'run' || part !== this.part || !this.mode)) { this.step = 0; }
    this.mode = mode; if (mode) this.part = part;
    this.pressure = 0; this.fans = 0; this.duck = false; this.hot = false; this.grid = []; this.used = {};
    if (!this.timer) this.timer = setInterval(() => this.pump(), 50);
  },
  bpm() { return this.mode ? MODE[this.mode].bpm + (this.mode === 'run' ? Math.max(0, Math.min(100, this.pressure) - 50) * 0.5 : 0) : 100; },
  // önümüzdeki 0.2 sn'nin vuruşlarını sıraya koy
  pump() {
    const ctx = OUT.ctx; if (!ctx || ctx.state !== 'running' || !LOADED.all) return;
    const lv = this.mode && SET.music ? MODE[this.mode].vol * (this.duck ? 0.55 : 1) : 0;
    if (lv !== this.lv) { this.lv = lv; OUT.music.gain.setTargetAtTime(lv, ctx.currentTime, lv ? 0.15 : 0.08); }
    if (!lv) return;
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.06;
    while (this.next < ctx.currentTime + 0.2) this.beat(this.next);
  },
  // tek bir 8'lik vuruş
  beat(t: number) {
    const S = SONG[this.part.song], n = this.step, i = n % 8, bar = Math.floor(n / 8) % 8, turn = Math.floor(n / 64), up = this.part.up;
    const ch = CHORD[S.ch[bar]], run = this.mode === 'run', menu = this.mode === 'menu';
    this.hot = run && this.pressure >= (this.hot ? 74 : 80);   // 80'de başlar, 74'ün altında durur: sınırda titremez
    const hot = this.hot;
    const eighth = 60 / this.bpm() / 2, swing = i % 2 ? 0.1 * eighth : 0;   // hafif aksak: oyuncaksı
    const at = t + swing;
    this.grid.push({ t: at, ch }); if (this.grid.length > 12) this.grid.shift();
    if (n % 8 === 0) this.used = {};
    // bas: 1 ve 3; koşuda 4'ün ardına küçük adım
    if (i === 0) note('bas', ch.bass + up, 0.5, at);
    else if (i === 4) note('bas', ch.bass + (bar % 2 ? 0 : ch.bass > 45 ? -5 : 7) + up, 0.38, at);
    else if (run && i === 7) note('bas', ch.bass + up, 0.22, at);
    // pizzicato: zayıf vuruşlarda akor
    if (this.mode === 'build' ? i === 2 : i === 2 || i === 6) (this.lite ? ch.pizz.slice(1, 2) : ch.pizz).forEach((p, k) => note('pizz', p + up, 0.17, at + k * 0.008));
    // davul: kısık; saat gibi tıklayan ses yok
    if (run) { if (i === 0 || i === 4) clip('d_kik', 0.42, 1, at, 'music'); if (i === 2 || i === 6) clip('d_rim', 0.1, 1, at, 'music'); }
    if (run || menu) clip('d_marakas', i % 2 ? 0.07 : 0.11, 1, at, 'music');
    if (bar === 0 && i === 0 && turn) clip('d_zil', 0.12, 1, at, 'music');
    // ezgi: menüde iki turda bir çalar; koşuda seyrek ve kısık (makineler öne çıksın), kazan kızınca susar
    const m = S.mel[bar][i];
    if (m && (menu ? turn % 3 !== 2 : run && turn % 2 === 1 && !hot)) {
      let len = 1; while (i + len < 8 && !S.mel[bar][i + len]) len++;
      note(this.part.lead, m + up + (this.part.lead === 'celesta' ? 12 : 0), LEADV[this.part.lead] * (run ? 0.6 : 1), at, 'music', Math.min(0.5, len * eighth * 0.9));
    }
    // gerilim: basınç 80'i geçince timpani
    if (hot) note('timpani', 45 + (i % 4 === 3 ? -2 : 0) + up, i % 2 ? 0.16 : 0.3, at);
    // Fan'lar: iki vuruşta bir hafif hava
    if (run && this.fans && i % 4 === 0) clip('pervane', 0.1 + Math.min(0.1, this.fans * 0.03), 0.55, at, 'music');
    this.step++; this.next = t + eighth;
  },
  // üretim sesi: makine türü çalgıyı, ızgaradaki yeri notayı belirler
  note(type: string, i: number) {
    const ctx = OUT.ctx; if (!SET.music || this.mode !== 'run' || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime + 0.005, g = this.grid.find(x => x.t >= now) || this.grid[this.grid.length - 1]; if (!g) return;
    const key = type + g.t.toFixed(3); this.used[key] = (this.used[key] || 0) + 1;
    if (this.used[key] > 2) return;                       // aynı vuruşta aynı türden en fazla 2 ses
    const pc = g.ch.safe[i % g.ch.safe.length], up = this.part.up, hi = (i >> 2) % 2 * 12;
    if (type === 'crank') { clip('mk_krank', 0.3, 1, g.t, 'music'); note('pizz', 48 + pc + up, 0.42, g.t); }
    else if (type === 'press') { clip('mk_pres', 0.26, 1, g.t, 'music'); note('marimba', 60 + pc + hi + up, 0.36, g.t); }
    else if (type === 'mint') { clip('mk_basici', 0.24, 1, g.t, 'music'); note('celesta', 72 + pc + hi + up, 0.4, g.t); }
  },
  // koşu sırasında her karede; lite = telefon zorlanıyor (FPS koruması), daha az nota
  tick(fans: number, pressure: number, duck: boolean, lite = false) { this.lite = lite; this.fans = fans; this.pressure = pressure; this.duck = duck; },
};
