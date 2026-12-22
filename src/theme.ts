// Tüm çizim cihazın gerçek piksel yoğunluğunda yapılır (D = devicePixelRatio), böylece keskin görünür.

export const D = Math.min(window.devicePixelRatio || 1, 3);
export { COLS, ROWS } from './sim/core';
export const C = {
  bgTop: 0x3346a0, bgBot: 0x1a2458,
  well: 0x0b0f1c, cell: 0x1c2440, cellHi: 0x2a3456, cellLo: 0x121829,
  panel: 0x1b2238, panelHi: 0x2c3654,
  ok: 0x5fd38a, bad: 0xe0564a,
  copperHi: 0xf0a76a, copper: 0xcf7a3e, copperMid: 0xb4622c, copperDark: 0x6e3518,
  brassHi: 0xfbe3a0, brass: 0xe0b450, brassDark: 0x9a7424,
  glass: 0x0d1220, spark: 0xffd84a,
  cream: '#f6ecdb', dim: '#8e97b8', faint: '#4a5272',
};
// tema: makineler aynı kalır; zemin, ızgara, tepsi ve üst bilgi değişir
export const THEMES = {
  dark:  { bgTop: 0x3346a0, bgBot: 0x1a2458, line: 0xffffff, lineA: 0.05, well: 0x151c44, frame: 0xb4622c, frameW: 3.5,
           cell: 0x32428a, cellHi: 0x5468c0, cellLo: 0x1f2a60, cellLine: 0x9aaaf0, panel: 0x26357a, panelHi: 0x4a5cb0,
           hud: '#ffffff', hudDim: '#b8c2f0', energy: '#5fe6f0', money: '#8fe88a', barBg: 0x141b44, barLine: 0x5a6cc0, barText: '#ffd84a', facLine: 0x9aaae0 },
  light: { bgTop: 0xfff4e0, bgBot: 0xffe3c7, line: 0x2b2340, lineA: 0.05, well: 0xf3d9bd, frame: 0x2b2340, frameW: 3,
           cell: 0xfff9ef, cellHi: 0xffffff, cellLo: 0xe8cfb3, cellLine: 0x2b2340, panel: 0xfff9ef, panelHi: 0x2b2340,
           hud: '#2b2340', hudDim: '#6b5f80', energy: '#1f8a93', money: '#2e8a52', barBg: 0xffffff, barLine: 0x2b2340, barText: '#2b2340', facLine: 0x2b2340 },
};
export let savedTheme = 'dark';
try { savedTheme = localStorage.getItem('tiktik-theme') === 'light' ? 'light' : 'dark'; } catch (e) {}
export const T: any = Object.assign({}, THEMES[savedTheme]);
export const FONT = '"Fredoka", system-ui, -apple-system, Segoe UI, Roboto, sans-serif';

// ---------- iyi/kötü renk token'ı (Renk körü ayarı Okabe-Ito paletine çevirir) ----------
const PAL_STD = { good: 0x5fd38a, goodDark: 0x2e8a52, goodLight: 0x7fe3a5, warn: 0xffc23d, hot: 0xff8a3c, bad: 0xe0564a };
const PAL_CB = { good: 0x56b4e9, goodDark: 0x2a6f9a, goodLight: 0xa8dcf5, warn: 0xf0e442, hot: 0xe69f00, bad: 0xd55e00 };
export const PAL: any = Object.assign({ cb: false }, PAL_STD);
export function applyPal(cb) { Object.assign(PAL, cb ? PAL_CB : PAL_STD, { cb: !!cb }); }
try { applyPal(!!JSON.parse(localStorage.getItem('tiktik-set') || '{}').cb); } catch (e) {}

// ---------- 🎨 sade tasarım sistemi v2: renk rolleri ve yazı boyutları (tasarim/sade-tasarim/00) ----------
export const UI = {
  brand: 0x2b2160, panel: 0x3a2e86, cream: 0xf3ead8, creamLo: 0xd9ccb0,
  ribbon: 0xd9a441, ribbonLo: 0x9a7424, hard: 0xa8303a, hardLo: 0x6a1a22, daily: 0x2aa6a6, dailyLo: 0x176a6a,
  go: 0x4cc96b, goLo: 0x2e8a4a, alt: 0xffc23d, altLo: 0xb07a10, danger: 0xe0564a, dangerLo: 0x8a2a22,
  ink: 0x1c1440, inkS: '#1c1440', dark: '#3a2205', card: 0x5a4bb0, cardHi: 0x7a6bd0, brass: 0xe0b450, brassLo: 0x9a7424,
};
// çerçeveli arayüz (tasarim/cerceveli-arayuz/01-spec.md B5): yazılar büyüdü, hiçbir yazı 16D'den küçük değil
export const FS = { h: 34 * D, l: 22 * D, s: 16 * D, pop: 40 * D };
export const FRAME = { dark: 0x1c1440, light: 0xfff6e3, brass: 0xd9a441, brassLo: 0x9a7424, brassRim: 0xc98f3a, cream: 0xfff3dc };
