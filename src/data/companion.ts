// ---------- 🧑‍🔧 Eşlikçi: profilde seçilen resim oyuncunun yanındaki usta (arastirma/eslikci-karakter.md) ----------
// Metinlerde {ad} = oyuncunun ismi (yalnız hitap, virgülle, ek almaz), {ben} = konuşan eşlikçinin adı, {win} = kazanma ünlemi
import { META } from '../state';
import { buyuk, yazi } from '../dil';

export const COMP = {
  nuri:    { ben: yazi('kisi.nuri.ad'),     hitap: yazi('kisi.nuri.hitap'), boom: yazi('kisi.nuri.patladi'),                win: yazi('kisi.nuri.kazandi') },
  cirak:   { ben: yazi('kisi.cirak.ad'),         hitap: yazi('kisi.cirak.hitap'), boom: yazi('kisi.cirak.patladi'), win: yazi('kisi.cirak.kazandi') },
  tamirci: { ben: yazi('kisi.tamirci.ad'),  hitap: '',      boom: yazi('kisi.tamirci.patladi'),        win: yazi('kisi.tamirci.kazandi') },
  tuccar:  { ben: yazi('kisi.tuccar.ad'),        hitap: yazi('kisi.tuccar.hitap'), boom: yazi('kisi.tuccar.patladi'),         win: yazi('kisi.tuccar.kazandi') },
  auto:    { ben: yazi('kisi.otomaton.ad'),      hitap: '',      boom: yazi('kisi.otomaton.patladi'),           win: yazi('kisi.otomaton.kazandi') },
  gear:    { ben: yazi('kisi.disli.ad'),         hitap: '',      boom: yazi('kisi.disli.patladi'),        win: yazi('kisi.disli.kazandi') },
  boiler:  { ben: yazi('kisi.kazan.ad'),         hitap: '',      boom: yazi('kisi.kazan.patladi'),         win: yazi('kisi.kazan.kazandi') },
  cat:     { ben: yazi('kisi.kedi.ad'), hitap: '',      boom: yazi('kisi.kedi.patladi'),              win: yazi('kisi.kedi.kazandi') },
  riza:    { ben: yazi('kisi.riza.ad'),    hitap: yazi('kisi.riza.hitap'), boom: yazi('kisi.riza.patladi'), win: yazi('kisi.riza.kazandi') },
};
// Paslı Rıza eşlikçiyken tekrar oynanan levellerde kendi ağzından (level numarası 0'dan)
export const RIZA_LINES = {
  14: yazi('kisi.riza.level15'),
  16: yazi('kisi.riza.level17'),
  17: yazi('kisi.riza.level18'),
  26: yazi('kisi.riza.level27'),
};

// oyuncu isim girmediyse kayıtta '' durur; eski sürümler 'Usta' yazıyordu, o da boş sayılır
export const cleanName = (n) => { const s = (n || '').trim(); return s === 'Usta' || s === 'Boss' ? '' : s; };
export const compId = () => (META.profile && META.profile.avatar) || 'nuri';
export const comp = (who = compId()) => COMP[who] || COMP.nuri;
// oyuncunun ismi; boşsa eşlikçinin hitabı ('' olabilir)
export function playerName(who = compId()) {
  return cleanName(META.profile && META.profile.name) || comp(who).hitap;
}
export const hasName = () => !!cleanName(META.profile && META.profile.name);
// yer tutucuları doldur; hitap yoksa "{ad}, " / ", {ad}" kısmı cümleden düşer
export function fillLine(line, who = compId()) {
  if (!line) return line;
  const c = comp(who), ad = playerName(who);
  let s = String(line).replace(/\{ben\}/g, c.ben).replace(/\{win\}/g, c.win);
  if (!ad) s = s.replace(/\{ad\},\s*/g, '').replace(/,\s*\{ad\}/g, '').replace(/\s*\{ad\}/g, '');
  else s = s.replace(/\{ad\}/g, ad);
  s = s.trim();
  return buyuk(s.charAt(0)) + s.slice(1);
}
