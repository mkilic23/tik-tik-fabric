
import { yazi } from '../dil';
export const MACHINES = {
  crank: { name: yazi('makine.krank.ad'),  sym: '⚡', color: 0x4fd6e0, dark: 0x1f8a93 },
  press: { name: yazi('makine.pres.ad'),   sym: '✦', color: 0xffd84a, dark: 0xb88a12 },
  mint:  { name: yazi('makine.basici.ad'), sym: '💎', color: 0x7fd47a, dark: 0x3d8a3a },
  fan:   { name: yazi('makine.fan.ad'),    sym: '',  color: 0x8fb4ff, dark: 0x3e62b0 },
  auto:  { name: yazi('makine.otomaton.ad'), sym: '🔧', color: 0xb48cff, dark: 0x6a48b0 },
  fuse:  { name: yazi('makine.sigorta.ad'), sym: '⚡', color: 0xff5fa8, dark: 0xa8306a },
  wall:  { name: yazi('makine.bolme.ad'), sym: '', color: 0xe8e2d4, dark: 0x6a7080 },
};
export const ORDER = ['crank', 'press', 'mint', 'fan', 'auto', 'fuse', 'wall'];
// her türün gövde rengi: acele anında makineler rengiyle ayırt edilir
export const BODY = {
  crank: { dark: 0x1d4a57, mid: 0x2f7484, base: 0x3f97a8, hi: 0x8fe0ea },
  press: { dark: 0x7a5a12, mid: 0xb3861d, base: 0xd9a82c, hi: 0xffe08a },
  mint:  { dark: 0x1f5a2e, mid: 0x2f8a46, base: 0x45a85c, hi: 0xa3e6a8 },
  fan:   { dark: 0x2b3f7a, mid: 0x4563ad, base: 0x5b82cf, hi: 0xb5cdff },
  auto:  { dark: 0x3e2a73, mid: 0x6a4fb0, base: 0x9274d6, hi: 0xd8c8ff },
  fuse:  { dark: 0x6e1f45, mid: 0xa8306a, base: 0xff5fa8, hi: 0xffb3d6 },
  wall:  { dark: 0x4a5060, mid: 0x6a7080, base: 0xe8e2d4, hi: 0xfff8ea },
};
export const ALERT_SYM = { crank: '⚡', press: '✦', mint: '💎', fan: '❄', auto: '🔧', fuse: '⚡', wall: '' };
// oyuncuya gösterilen tarif ve açıklama
export const INFO = {
  crank: { recipe: yazi('makine.krank.tarif'), title: yazi('makine.krank.baslik'),     body: yazi('makine.krank.bilgi'), pair: true },
  press: { recipe: '⚡ → ✦',   title: yazi('makine.pres.baslik'),          body: yazi('makine.pres.bilgi'), pair: true },
  mint:  { recipe: '⚡ → 💎',   title: yazi('makine.basici.baslik'),            body: yazi('makine.basici.bilgi'), pair: true },
  auto:  { recipe: yazi('makine.otomaton.tarif'), title: yazi('makine.otomaton.baslik'), body: yazi('makine.otomaton.bilgi') },
  fuse:  { recipe: '→ 🛡', title: yazi('makine.sigorta.baslik'), body: yazi('makine.sigorta.bilgi') },
  wall:  { recipe: '', title: yazi('makine.bolme.baslik'), body: yazi('makine.bolme.bilgi') },
  fan:   { recipe: yazi('makine.fan.tarif'), title: yazi('makine.fan.baslik'),     body: yazi('makine.fan.bilgi') },
};

// sabit kareler (Y4): zemin sanatı + bilgi
export const TILES = {
  cool: { name: yazi('karo.serin.ad'), icon: '❄', color: 0x9fd8ff, title: yazi('karo.serin.baslik'), body: yazi('karo.serin.bilgi') },
  hot:  { name: yazi('karo.sicak.ad'), icon: '🔥', color: 0xff8a3c, title: yazi('karo.sicak.baslik'), body: yazi('karo.sicak.bilgi') },
  main: { name: yazi('karo.anaHat.ad'), icon: '⚡', color: 0x4fd6e0, title: yazi('karo.anaHat.baslik'), body: yazi('karo.anaHat.bilgi') },
  // Vardiya Karosu: koşunun ortasında (level flip) ilk hali ikinciye döner (sim/core.ts tileNow)
  hotcool: { name: yazi('karo.vardiya.ad'), icon: '⏱', color: 0xff8a3c, title: yazi('karo.vardiya.baslik'), body: yazi('karo.vardiya.onceSicak'), shift: ['hot', 'cool'] },
  coolhot: { name: yazi('karo.vardiya.ad'), icon: '⏱', color: 0x9fd8ff, title: yazi('karo.vardiya.baslik'), body: yazi('karo.vardiya.onceSerin'), shift: ['cool', 'hot'] },
  ice: { name: yazi('karo.buz.ad'), icon: '🧊', color: 0xbfe8ff, title: yazi('karo.buz.baslik'), body: yazi('karo.buz.bilgi') },
  chain: { name: yazi('karo.zincir.ad'), icon: '⛓', color: 0xd9a441, title: yazi('karo.zincir.baslik'), body: yazi('karo.zincir.bilgi') },
};

// 🎞 Makine hareketi (05-hareketli-makineler.md): sadece çalışırken, tek update() döngüsünde transform hesaplanır (tween yok)
// kind: hareket türü; pivotX/Y: görselde dönme/ezilme noktası (0-1); amp: genlik (derece ya da oran); period: 1 döngü (sn, hız 1'de)
// part*: parça görselleri (m_<tip>_body + m_<tip>_part) geldiğinde yalnız parçanın hareketi
// Parçalar tools/parcalar.py ile tek görselden ayrıldı; partPX/PY = parcalar.py'nin yazdığı pivot. partBehind: parça gövdenin arkasında (fan pervanesi kafesin arkası)
export const ANIM = {
  fan:   { kind: 'spin',    pivotX: 0.5, pivotY: 0.5,  amp: 360, period: 0.6, hotPeriod: 0.4, part: 'spin', partPX: 0.549, partPY: 0.492, partAmp: 360, partBehind: true },
  press: { kind: 'press',   pivotX: 0.5, pivotY: 1.0,  amp: 0.10, squash: 0.04, period: 0.8, part: 'slide', partPX: 0.512, partPY: 0.176, partAmp: 0.10 },
  crank: { kind: 'ratchet', pivotX: 0.5, pivotY: 0.45, amp: 7, period: 0.5, part: 'spin', partPX: 0.522, partPY: 0.489, partAmp: 360, partPeriod: 1.1 },
  mint:  { kind: 'tick',    pivotX: 0.5, pivotY: 1.0,  amp: 2, squash: 0.05, period: 0.7, part: 'drop', partPX: 0.529, partPY: 0.054, partAmp: 0.09, partPeriod: 0.9 },
  auto:  { kind: 'sway',    pivotX: 0.5, pivotY: 1.0,  amp: 4, busyAmp: 8, period: 1.6, busyPeriod: 0.6, part: 'swing', partPX: 0.342, partPY: 0.166, partAmp: 6, partBusyAmp: 12 },
  fuse:  { kind: 'glow',    pivotX: 0.5, pivotY: 0.5,  amp: 0.6, period: 1.2, glowX: 0.82, glowY: 0.55 },
};
