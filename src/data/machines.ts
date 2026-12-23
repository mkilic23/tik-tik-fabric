
export const MACHINES = {
  crank: { name: 'Krank',  sym: '⚡', color: 0x4fd6e0, dark: 0x1f8a93 },
  press: { name: 'Pres',   sym: '✦', color: 0xffd84a, dark: 0xb88a12 },
  mint:  { name: 'Basıcı', sym: '💎', color: 0x7fd47a, dark: 0x3d8a3a },
  fan:   { name: 'Fan',    sym: '',  color: 0x8fb4ff, dark: 0x3e62b0 },
  auto:  { name: 'Otomaton', sym: '🔧', color: 0xb48cff, dark: 0x6a48b0 },
  fuse:  { name: 'Sigorta', sym: '⚡', color: 0xff5fa8, dark: 0xa8306a },
  wall:  { name: 'Bölme', sym: '', color: 0xe8e2d4, dark: 0x6a7080 },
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
  crank: { recipe: '→ ⚡ (2 yön)', title: 'Krank: enerji üretir',     body: 'Enerjiyi sadece mavi okların gösterdiği 2 komşuya verir. Dokun: döndür.\nAynı tür yan komşu: +%20 hız / +%15 ısı.' },
  press: { recipe: '⚡ → ✦',   title: 'Pres: kıvılcım yapar',          body: 'Krank\'ın okundan enerji alır. ✦ sarı oktan çıkar; ok boş kareyi göstermeli.\nAynı tür yan komşu: +%20 hız / +%15 ısı.' },
  mint:  { recipe: '⚡ → 💎',   title: 'Basıcı: para yapar',            body: 'Krank\'ın okundan enerji alır. 💎 yeşil oktan çıkar; ok boş kareyi göstermeli.\nAynı tür yan komşu: +%20 hız / +%15 ısı.' },
  auto:  { recipe: '🔧 → komşu', title: 'Otomaton: komşusunu tamir eder', body: 'Mor okun gösterdiği komşu ısınınca onu kendisi tamir eder. Isınmaz, mini oyunu yok. Dokun: döndür.' },
  fuse:  { recipe: '→ 🛡', title: 'Sigorta: patlamayı 1 kez önler', body: 'Çalıştıkça tüpü dolar. Doluyken kazan %100 olursa sigorta atar, basınç %70\'e iner. Kızgınken çalışmaz.' },
  wall:  { recipe: '', title: 'Yalıtım Bölmesi', body: 'Bölmeye değen makine komşularından ısı kapmaz, hız bonusu kalır. Isınmaz, tamir istemez.' },
  fan:   { recipe: '2×2 soğutur', title: 'Fan: 2×2 alanı soğutur',     body: 'Mavi noktanın köşesindeki 2×2 alan yarı hızda ısınır. Dokun: alanı döndür.' },
};

// sabit kareler (Y4): zemin sanatı + bilgi
export const TILES = {
  cool: { name: 'Serin', icon: '❄', color: 0x9fd8ff, title: '❄ Serin kare', body: 'Üstündeki makine %40 yavaş ısınır.' },
  hot:  { name: 'Sıcak', icon: '🔥', color: 0xff8a3c, title: '🔥 Sıcak kare', body: 'Üstündeki makine %40 hızlı ısınır.' },
  main: { name: 'Ana hat', icon: '⚡', color: 0x4fd6e0, title: '⚡ Ana hat', body: 'Üstündeki Krank %50 fazla enerji verir.' },
  // Vardiya Karosu: koşunun ortasında (level flip) ilk hali ikinciye döner (sim/core.ts tileNow)
  hotcool: { name: 'Vardiya', icon: '⏱', color: 0xff8a3c, title: '⏱ Vardiya karosu', body: 'Önce sıcak, sonra serin.', shift: ['hot', 'cool'] },
  coolhot: { name: 'Vardiya', icon: '⏱', color: 0x9fd8ff, title: '⏱ Vardiya karosu', body: 'Önce serin, sonra sıcak.', shift: ['cool', 'hot'] },
  ice: { name: 'Buz', icon: '🧊', color: 0xbfe8ff, title: '🧊 Buz karosu', body: 'Donmuş başlar, eriyince hızlanır. Yanında çalışan makine buzu eritir.' },
  chain: { name: 'Zincir', icon: '⛓', color: 0xd9a441, title: '⛓ Zincir karosu', body: 'Isınınca tamir et, yanındaki makineler de serinler.' },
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
