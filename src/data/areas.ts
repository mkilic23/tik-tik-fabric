// ---------- temalar ve bölümler (tasarim/harita-1000/01-bolum-haritasi.md) ----------
// Tema: level aralığının renkleri; harita (scene/map.ts), oyun salonu (scene/hallbg.ts) ve menü aynı tablodan okur.
// Bölüm = 20 level. İlk 40 levelde tema 10'da bir değişir, sonra tema = bölüm. Yeni pakete yeni satır eklenir.
export const AREAS: any[] = [
  { from: 0, to: 9, name: "Nuri Usta'nın Atölyesi", short: 'Atölye', icon: 'wrench', sky: 0x5a4cc0, glow: 0xffb070, wall: [0xc9a88a, 0xa8826a], bench: 0x5a3a28,
    map: { wall: 0x7a3e2c, mortar: 0x4a2219, acc: 0xe0904a, pipe: 0xb8733a, pipeD: 0x7a4520, glow: 0xffb070, gear: 0xb87a52, kind: 'brick' } },
  { from: 10, to: 19, name: 'Şehir Siparişi', short: 'Şehir', icon: 'bolt', sky: 0x2f78c0, glow: 0x9fe8f0, wall: [0xa8b8cc, 0x8698b0], bench: 0x3a4a60,
    map: { wall: 0x2e4e72, mortar: 0x1b3150, acc: 0x9fe8f0, pipe: 0x8fa2b8, pipeD: 0x4e5d72, glow: 0x9fe8f0, gear: 0x7a96b8, kind: 'steel', panel: 0x3a5f88, rivet: 0x9fb6d0, lamps: true } },
  { from: 20, to: 29, name: 'Fenerler Festivali', short: 'Festival', icon: 'flag', sky: 0x8a3aa8, glow: 0xffe066, wall: [0xc0a8d8, 0x9c84bc], bench: 0x4a3466,
    map: { wall: 0x56306e, mortar: 0x341a48, acc: 0xffe066, pipe: 0xc9a040, pipeD: 0x806020, glow: 0xffe066, gear: 0x9a74b0, kind: 'brick', lanterns: true } },
  { from: 30, to: 39, name: 'Liman Deposu', short: 'Liman', icon: 'valve', sky: 0x3f7f8c, glow: 0xdcecf2, wall: [0x9cb8bc, 0x6f8f98], bench: 0x34525c,
    map: { wall: 0x2f4a55, mortar: 0x1e323a, acc: 0xe08a3a, pipe: 0x3e5f6a, pipeD: 0x24393f, glow: 0xdcecf2, gear: 0x55747c, kind: 'steel', panel: 0x3d5e6a, rivet: 0x86a3aa, pipeW: 1.4, crates: true } },
  { from: 40, to: 59, name: 'Döküm Ocağı', short: 'Döküm', icon: 'flame', sky: 0x8a3a22, glow: 0xff8a3a, wall: [0x9a6a52, 0x6e4434], bench: 0x4e2e24,
    map: { wall: 0x452a22, mortar: 0x2a1a16, acc: 0xff8a3a, pipe: 0x4c3c3e, pipeD: 0x34282a, glow: 0xffb070, gear: 0x8a5a42, kind: 'brick', steam: true, ember: 0xc8481a } },
  { from: 60, to: 79, name: 'Çiçek Serası', short: 'Sera', icon: 'leaf', sky: 0x3f8a5a, glow: 0xf6f0a0, wall: [0xa8c8a0, 0x7ea47a], bench: 0x2e4a32,
    map: { wall: 0x2a4a34, mortar: 0x18301f, acc: 0xff7aa8, pipe: 0xb89a48, pipeD: 0x6e5a24, glow: 0xf6f0a0, gear: 0x6f9a6a, kind: 'steel', panel: 0x35604a, rivet: 0xb8d8b0, plants: true } },
  { from: 80, to: 99, name: 'Saat Kulesi', short: 'Kule', icon: 'clock', sky: 0x4a4a7c, glow: 0xffd98a, wall: [0xb0a898, 0x857c6c], bench: 0x3e3226,
    map: { wall: 0x463e58, mortar: 0x241f30, acc: 0xd9a441, pipe: 0xa8743a, pipeD: 0x6a4420, glow: 0xffd98a, gear: 0xb08a4a, kind: 'steel', panel: 0x564c6e, rivet: 0xd9a441, lamps: true, clocks: true } },
];
export const areaOf = (n) => { const a = AREAS.findIndex(A => n <= A.to); return a < 0 ? AREAS.length - 1 : a; };
export const CHAPTER = 20;
export const chapterOf = (n) => Math.floor(n / CHAPTER);
export const chapterArea = (c) => AREAS[areaOf(c * CHAPTER)];   // iki temalı bölümde ilk temanın adı ve rozeti
