// ---------- temalar ve bölümler (tasarim/harita-1000/01-bolum-haritasi.md) ----------
// Tema: level aralığının renkleri; harita (scene/map.ts), oyun salonu (scene/hallbg.ts) ve menü aynı tablodan okur.
// Bölüm = 20 level. İlk 40 levelde tema 10'da bir değişir, sonra tema = bölüm. Yeni pakete yeni satır eklenir.
// sign: bölüm tabelasında adın yerine yazılır (bölüm iki temalıysa)
import { yazi } from '../dil';
export const AREAS: any[] = [
  { from: 0, to: 9, name: yazi('bolge.atolye.ad'), short: yazi('bolge.atolye.kisa'), icon: 'wrench', sky: 0x5a4cc0, glow: 0xffb070, wall: [0xc9a88a, 0xa8826a], bench: 0x5a3a28,
    map: { wall: 0x7a3e2c, mortar: 0x4a2219, acc: 0xe0904a, pipe: 0xb8733a, pipeD: 0x7a4520, glow: 0xffb070, gear: 0xb87a52, kind: 'brick' } },
  { from: 10, to: 19, name: yazi('bolge.sehir.ad'), short: yazi('bolge.sehir.kisa'), icon: 'bolt', sky: 0x2f78c0, glow: 0x9fe8f0, wall: [0xa8b8cc, 0x8698b0], bench: 0x3a4a60,
    map: { wall: 0x2e4e72, mortar: 0x1b3150, acc: 0x9fe8f0, pipe: 0x8fa2b8, pipeD: 0x4e5d72, glow: 0x9fe8f0, gear: 0x7a96b8, kind: 'steel', panel: 0x3a5f88, rivet: 0x9fb6d0, lamps: true } },
  { from: 20, to: 29, name: yazi('bolge.festival.ad'), short: yazi('bolge.festival.kisa'), sign: yazi('bolge.festival.kisa'), icon: 'flag', sky: 0x8a3aa8, glow: 0xffe066, wall: [0xc0a8d8, 0x9c84bc], bench: 0x4a3466,
    map: { wall: 0x56306e, mortar: 0x341a48, acc: 0xffe066, pipe: 0xc9a040, pipeD: 0x806020, glow: 0xffe066, gear: 0x9a74b0, kind: 'brick', lanterns: true } },
  { from: 30, to: 39, name: yazi('bolge.liman.ad'), short: yazi('bolge.liman.kisa'), icon: 'valve', sky: 0x3f7f8c, glow: 0xdcecf2, wall: [0x9cb8bc, 0x6f8f98], bench: 0x34525c,
    map: { wall: 0x2f4a55, mortar: 0x1e323a, acc: 0xe08a3a, pipe: 0x3e5f6a, pipeD: 0x24393f, glow: 0xdcecf2, gear: 0x55747c, kind: 'steel', panel: 0x3d5e6a, rivet: 0x86a3aa, pipeW: 1.4, crates: true } },
  { from: 40, to: 59, name: yazi('bolge.dokum.ad'), short: yazi('bolge.dokum.kisa'), icon: 'flame', sky: 0x8a3a22, glow: 0xff8a3a, wall: [0x9a6a52, 0x6e4434], bench: 0x4e2e24,
    map: { wall: 0x452a22, mortar: 0x2a1a16, acc: 0xff8a3a, pipe: 0x4c3c3e, pipeD: 0x34282a, glow: 0xffb070, gear: 0x8a5a42, kind: 'brick', steam: true, ember: 0xc8481a } },
  { from: 60, to: 79, name: yazi('bolge.sera.ad'), short: yazi('bolge.sera.kisa'), icon: 'leaf', sky: 0x3f8a5a, glow: 0xf6f0a0, wall: [0xa8c8a0, 0x7ea47a], bench: 0x2e4a32,
    map: { wall: 0x2a4a34, mortar: 0x18301f, acc: 0xff7aa8, pipe: 0xb89a48, pipeD: 0x6e5a24, glow: 0xf6f0a0, gear: 0x6f9a6a, kind: 'steel', panel: 0x35604a, rivet: 0xb8d8b0, plants: true } },
  { from: 80, to: 99, name: yazi('bolge.kule.ad'), short: yazi('bolge.kule.kisa'), icon: 'clock', sky: 0x4a4a7c, glow: 0xffd98a, wall: [0xb0a898, 0x857c6c], bench: 0x3e3226,
    map: { wall: 0x463e58, mortar: 0x241f30, acc: 0xd9a441, pipe: 0xa8743a, pipeD: 0x6a4420, glow: 0xffd98a, gear: 0xb08a4a, kind: 'steel', panel: 0x564c6e, rivet: 0xd9a441, lamps: true, clocks: true } },
  { from: 100, to: 119, name: yazi('bolge.buz.ad'), short: yazi('bolge.buz.kisa'), icon: 'ice', sky: 0x5a9ad0, glow: 0xe6f6ff, wall: [0xc8dcea, 0x98b4c8], bench: 0x3e5a70,
    map: { wall: 0x4e6e8c, mortar: 0xc8dcea, acc: 0x7fe0ff, pipe: 0xa8c4d8, pipeD: 0x5e7a90, glow: 0xe6f6ff, gear: 0x7a9ab4, kind: 'brick', icicles: true } },
  { from: 120, to: 139, name: yazi('bolge.riza.ad'), short: yazi('bolge.riza.kisa'), icon: 'rustgear', sky: 0x6a5a3a, glow: 0xffc070, wall: [0xa89070, 0x7a6448], bench: 0x3a2e20,
    map: { wall: 0x3e3428, mortar: 0x241c14, acc: 0xc8582a, pipe: 0x8a5a34, pipeD: 0x5a3a20, glow: 0xffc070, gear: 0x8a6a4a, kind: 'steel', panel: 0x4e4234, rivet: 0xb07040, crates: true, plaques: true } },
  { from: 140, to: 159, name: yazi('bolge.gar.ad'), short: yazi('bolge.gar.kisa'), icon: 'train', sky: 0x3a4a6a, glow: 0xffe0a0, wall: [0xd8d0b8, 0xa8a088], bench: 0x2e3a34,
    map: { wall: 0x3a3a44, mortar: 0x1c1c22, acc: 0xd8402e, pipe: 0x6a6a74, pipeD: 0x3e3e46, glow: 0xffe0a0, gear: 0x7a7a84, kind: 'steel', panel: 0x4a4a54, rivet: 0xc8a040, lamps: true, signals: true } },
  { from: 160, to: 179, name: yazi('bolge.seker.ad'), short: yazi('bolge.seker.kisa'), icon: 'candy', sky: 0xc0608a, glow: 0xfff0f6, wall: [0xe8b8c8, 0xc08ca0], bench: 0x6a3450,
    map: { wall: 0x7a4466, mortar: 0x4e2a42, acc: 0x7fe8c8, pipe: 0xf4e8ec, pipeD: 0xc04a6a, glow: 0xfff0f6, gear: 0xc07a98, kind: 'brick', jars: true } },
  { from: 180, to: 199, name: yazi('bolge.fuar.ad'), short: yazi('bolge.fuar.kisa'), icon: 'trophy', sky: 0x2a3a8a, glow: 0xffe39a, wall: [0x8aa0d8, 0x5a6eb0], bench: 0x24306a,
    map: { wall: 0x1e2a6a, mortar: 0x121a48, acc: 0xffd84a, pipe: 0xd9a441, pipeD: 0x9a7424, glow: 0xffe39a, gear: 0xd9a441, kind: 'steel', panel: 0x2a3880, rivet: 0xffd84a, lamps: true, banners: true } },
];
export const areaOf = (n) => { const a = AREAS.findIndex(A => n <= A.to); return a < 0 ? AREAS.length - 1 : a; };
export const CHAPTER = 20;
export const chapterOf = (n) => Math.floor(n / CHAPTER);
export const chapterArea = (c) => AREAS[areaOf(c * CHAPTER)];   // iki temalı bölümde ilk temanın adı ve rozeti
