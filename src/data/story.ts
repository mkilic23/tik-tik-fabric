import { yazi } from '../dil';
export const STORY = {
  intro: [
    yazi('hikaye.giris'),
  ],
  win: [
    yazi('hikaye.festivalSonu'),
  ],
  end: [
    yazi('hikaye.son'),
  ],
  again: [
    yazi('hikaye.yeniden'),
  ],
  // her levelden önce eşlikçinin anlattıkları (level numarası 0'dan); {ad} = oyuncunun ismi, {ben} = eşlikçi, {win} = kazanma ünlemi
  rounds: {
    10: [yazi('hikaye.level11')],
    11: [yazi('hikaye.level12')],
    14: [yazi('hikaye.level15')],
    16: [yazi('hikaye.level17')],
    17: [yazi('hikaye.level18')],
    21: [yazi('hikaye.level22')],
    26: [yazi('hikaye.level27')],
  },
  chapter: [
    null,
    [yazi('hikaye.bolge.sehir')],
    [yazi('hikaye.bolge.festival')],
    [yazi('hikaye.bolge.liman')],
    [yazi('hikaye.bolge.dokum')],
    [yazi('hikaye.bolge.sera')],
    [yazi('hikaye.bolge.kule')],
  ],
  boom: [yazi('hikaye.patladi')],
};
