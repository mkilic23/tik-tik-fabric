import { yazi } from '../dil';
import { CREW } from './rules';
export const UPG = {
  money:  { name: yazi('yukseltme.kumbara.ad'),       desc: yazi('yukseltme.kumbara.bilgi'),        cost: [8, 14, 20] },
  place:  { name: yazi('yukseltme.tezgah.ad'),  desc: yazi('yukseltme.tezgah.bilgi'),       cost: [12, 24] },
  shield: { name: yazi('yukseltme.sigorta.ad'),       desc: yazi('yukseltme.sigorta.bilgi'),    cost: [15] },
  offer:  { name: yazi('yukseltme.vana.ad'),     desc: yazi('yukseltme.vana.bilgi'),               cost: [20] },
};
// ustalar: lock = açılacağı level indeksi (0'dan). fx: [yön, ikon, kısa değer, açıklama]; koşudaki etkileri data/rules.ts CREW
const pc = (x) => Math.round(Math.abs(x - 1) * 100);
const slow = (k) => ['down', 'clock', yazi('sayi.eksiYuzde', { n: pc(CREW[k].speed) }), yazi('usta.yavas', { n: pc(CREW[k].speed) })];
export const ENG: Record<string, { name: string; cost: number; lock?: number; fx: string[][] }> = {
  cirak:   { name: yazi('kisi.cirak.ad'), cost: 0, fx: [] },
  tamirci: { name: yazi('kisi.tamirci.ad'), cost: 15, fx: [['up', 'check', 'x1.6', yazi('usta.tamirci.arti')]] },
  tuccar:  { name: yazi('kisi.tuccar.ad'), cost: 15, fx: [['up', 'gem', '+5', yazi('usta.tuccar.arti')], slow('tuccar')] },
  cat:     { name: yazi('kisi.kedi.ad'), cost: 20, lock: 10, fx: [['up', 'gem', `+${CREW.cat.gem.perfect}`, yazi('usta.kedi.arti', { n: CREW.cat.gem.perfect })], ['down', 'gem', `−${-CREW.cat.gem.bad}`, yazi('usta.kedi.eksi', { n: -CREW.cat.gem.bad })]] },
  auto:    { name: yazi('kisi.otomaton.ad'), cost: 25, lock: 19, fx: [['up', 'repair', yazi('usta.otomaton.iyi'), yazi('usta.otomaton.arti')], ['down', 'sparkle', '✕', yazi('usta.otomaton.eksi')]] },
  gear:    { name: yazi('kisi.disli.ad'), cost: 30, lock: 25, fx: [['up', 'bolt', yazi('sayi.artiYuzde', { n: pc(CREW.gear.crank) }), yazi('usta.disli.arti', { n: pc(CREW.gear.crank) })], ['down', 'sparkle', yazi('sayi.eksiYuzde', { n: pc(CREW.gear.maker) }), yazi('usta.disli.eksi', { n: pc(CREW.gear.maker) })]] },
  riza:    { name: yazi('kisi.riza.ad'), cost: 40, lock: 30, fx: [['up', 'clock', yazi('sayi.artiYuzde', { n: pc(CREW.riza.speed) }), yazi('usta.riza.arti', { n: pc(CREW.riza.speed) })], ['down', 'repair', yazi('sayi.eksiYuzde', { n: pc(CREW.riza.boost) }), yazi('usta.riza.eksi', { n: pc(CREW.riza.boost) })]] },
  boiler:  { name: yazi('kisi.kazan.ad'), cost: 50, lock: 50, fx: [['up', 'snow', yazi('sayi.artiYuzde', { n: pc(CREW.boiler.ice) }), yazi('usta.kazan.arti', { n: pc(CREW.boiler.ice) })], slow('boiler')] },
};
// 🏅 ustalık: bir ustayla kazanılan leveller rozet verir (bronz, gümüş, altın). Yalnız görünüş, oyunun gücü değişmez
export const RANKS = [10, 40, 100];
export const rankOf = (wins) => RANKS.filter(n => wins >= n).length;
// level öncesi güçlendiriciler: level penceresinde seçilir, o levelin denemesinde kullanılır
export const BOOST_FROM = 4;   // ilk göründüğü level indeksi (Level 5)
export const BOOST = {
  time: { name: yazi('sayi.artiSn', { n: 15 }),     icon: '⏱', color: 0x8fb4ff, desc: yazi('guclendirici.sure.bilgi'), cost: 3 },
  cool: { name: yazi('guclendirici.soguk.ad'), icon: '❄', color: 0x7fd4e0, desc: yazi('guclendirici.soguk.bilgi'), cost: 3 },
  cash: { name: yazi('guclendirici.para.ad'),      icon: '💎', color: 0x7fd47a, desc: yazi('guclendirici.para.bilgi'), cost: 3 },
};
