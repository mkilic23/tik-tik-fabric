import { yazi } from '../dil';
export const UPG = {
  money:  { name: yazi('yukseltme.kumbara.ad'),       desc: yazi('yukseltme.kumbara.bilgi'),        cost: [8, 14, 20] },
  place:  { name: yazi('yukseltme.tezgah.ad'),  desc: yazi('yukseltme.tezgah.bilgi'),       cost: [12, 24] },
  shield: { name: yazi('yukseltme.sigorta.ad'),       desc: yazi('yukseltme.sigorta.bilgi'),    cost: [15] },
  offer:  { name: yazi('yukseltme.vana.ad'),     desc: yazi('yukseltme.vana.bilgi'),               cost: [20] },
};
export const ENG = {
  cirak:   { name: yazi('kisi.cirak.ad'),        cost: 0,  color: 0xcf7a3e, desc: yazi('usta.cirak.bilgi') },
  tamirci: { name: yazi('kisi.tamirci.ad'), cost: 15, color: 0x5fd38a, desc: yazi('usta.tamirci.bilgi') },
  tuccar:  { name: yazi('kisi.tuccar.ad'),       cost: 15, color: 0xe0b450, desc: yazi('usta.tuccar.bilgi') },
};
// level öncesi güçlendiriciler: level penceresinde seçilir, o levelin denemesinde kullanılır
export const BOOST = {
  time: { name: yazi('sayi.artiSn', { n: 15 }),     icon: '⏱', color: 0x8fb4ff, desc: yazi('guclendirici.sure.bilgi'), cost: 3 },
  cool: { name: yazi('guclendirici.soguk.ad'), icon: '❄', color: 0x7fd4e0, desc: yazi('guclendirici.soguk.bilgi'), cost: 3 },
  cash: { name: yazi('guclendirici.para.ad'),      icon: '💎', color: 0x7fd47a, desc: yazi('guclendirici.para.bilgi'), cost: 3 },
};
