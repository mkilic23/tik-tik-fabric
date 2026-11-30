
export const MACHINES = {
  crank: { name: 'Krank',  sym: '⚡', color: 0x4fd6e0, dark: 0x1f8a93 },
  press: { name: 'Pres',   sym: '✦', color: 0xffd84a, dark: 0xb88a12 },
  mint:  { name: 'Basıcı', sym: '💎', color: 0x7fd47a, dark: 0x3d8a3a },
  fan:   { name: 'Fan',    sym: '',  color: 0x8fb4ff, dark: 0x3e62b0 },
  auto:  { name: 'Otomaton', sym: '🔧', color: 0xb48cff, dark: 0x6a48b0 },
  fuse:  { name: 'Sigorta', sym: '⚡', color: 0xff5fa8, dark: 0xa8306a },
};
export const ORDER = ['crank', 'press', 'mint', 'fan', 'auto', 'fuse'];
// her türün gövde rengi: acele anında makineler rengiyle ayırt edilir
export const BODY = {
  crank: { dark: 0x1d4a57, mid: 0x2f7484, base: 0x3f97a8, hi: 0x8fe0ea },
  press: { dark: 0x7a5a12, mid: 0xb3861d, base: 0xd9a82c, hi: 0xffe08a },
  mint:  { dark: 0x1f5a2e, mid: 0x2f8a46, base: 0x45a85c, hi: 0xa3e6a8 },
  fan:   { dark: 0x2b3f7a, mid: 0x4563ad, base: 0x5b82cf, hi: 0xb5cdff },
  auto:  { dark: 0x3e2a73, mid: 0x6a4fb0, base: 0x9274d6, hi: 0xd8c8ff },
  fuse:  { dark: 0x6e1f45, mid: 0xa8306a, base: 0xff5fa8, hi: 0xffb3d6 },
};
export const ALERT_SYM = { crank: '⚡', press: '✦', mint: '💎', fan: '❄', auto: '🔧', fuse: '⚡' };
// oyuncuya gösterilen tarif ve açıklama
export const INFO = {
  crank: { recipe: '→ ⚡ (2 yön)', title: 'Krank: enerji üretir',     body: 'Enerjiyi sadece mavi okların gösterdiği 2 komşuya verir. Dokun: döndür.\nAynı tür yan komşu: +%20 hız / +%15 ısı.' },
  press: { recipe: '⚡ → ✦',   title: 'Pres: kıvılcım yapar',          body: 'Krank\'ın okundan enerji alır. ✦ sarı oktan çıkar; ok boş kareyi göstermeli.\nAynı tür yan komşu: +%20 hız / +%15 ısı.' },
  mint:  { recipe: '⚡ → 💎',   title: 'Basıcı: para yapar',            body: 'Krank\'ın okundan enerji alır. 💎 yeşil oktan çıkar; ok boş kareyi göstermeli.\nAynı tür yan komşu: +%20 hız / +%15 ısı.' },
  auto:  { recipe: '🔧 → komşu', title: 'Otomaton: komşusunu tamir eder', body: 'Mor okun gösterdiği komşu ısınınca onu kendisi tamir eder. Isınmaz, mini oyunu yok. Dokun: döndür.' },
  fuse:  { recipe: '→ 🛡', title: 'Sigorta: patlamayı 1 kez önler', body: 'Çalıştıkça tüpü dolar. Doluyken kazan %100 olursa sigorta atar, basınç %70\'e iner. Kızgınken çalışmaz.' },
  fan:   { recipe: '2×2 soğutur', title: 'Fan: 2×2 alanı soğutur',     body: 'Mavi noktanın köşesindeki 2×2 alan yarı hızda ısınır. Dokun: alanı döndür.' },
};

// sabit kareler (Y4): zemin sanatı + bilgi
export const TILES = {
  cool: { name: 'Serin', icon: '❄', color: 0x9fd8ff, title: '❄ Serin kare', body: 'Üstündeki makine %40 yavaş ısınır.' },
  hot:  { name: 'Sıcak', icon: '🔥', color: 0xff8a3c, title: '🔥 Sıcak kare', body: 'Üstündeki makine %40 hızlı ısınır.' },
  main: { name: 'Ana hat', icon: '⚡', color: 0x4fd6e0, title: '⚡ Ana hat', body: 'Üstündeki Krank %50 fazla enerji verir.' },
};
