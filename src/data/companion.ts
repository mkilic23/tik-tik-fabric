// ---------- 🧑‍🔧 Eşlikçi: profilde seçilen resim oyuncunun yanındaki usta (arastirma/eslikci-karakter.md) ----------
// Metinlerde {ad} = oyuncunun ismi (yalnız hitap, virgülle, ek almaz), {ben} = konuşan eşlikçinin adı, {win} = kazanma ünlemi
import { META } from '../state';

export const COMP = {
  nuri:    { ben: 'Nuri Usta',     hitap: 'evlat', boom: 'Eyvah!',                win: 'Helal olsun!' },
  cirak:   { ben: 'Çırak',         hitap: 'ustam', boom: 'Ben bir şey yapmadım!', win: 'Süperdi ustam!' },
  tamirci: { ben: 'Usta Tamirci',  hitap: '',      boom: 'Contası gitti!',        win: 'Tıkır tıkır!' },
  tuccar:  { ben: 'Tüccar',        hitap: 'ortak', boom: 'Zarar yazdım!',         win: 'Kâr bu işte!' },
  auto:    { ben: 'Otomaton',      hitap: '',      boom: 'BİP... HATA',           win: 'BİP BİP ✓' },
  gear:    { ben: 'Dişli',         hitap: '',      boom: 'Dişim kırıldı!',        win: 'Tam oturdu!' },
  boiler:  { ben: 'Kazan',         hitap: '',      boom: 'Ben değildim!',         win: 'Buharım tam!' },
  cat:     { ben: 'Atölye kedisi', hitap: '',      boom: 'Miyaaav!',              win: 'Mır mır!' },
  riza:    { ben: 'Paslı Rıza',    hitap: 'rakip', boom: 'Bu sefer ben değilim!', win: 'Fena değil…' },
};
// Paslı Rıza eşlikçiyken tekrar oynanan levellerde kendi ağzından (level numarası 0'dan)
export const RIZA_LINES = {
  14: 'Dün gece atölyenin önünde dolaşan... bendim. Söylemesi zor.',
  16: 'Yarış mı? Kırmızı çubuk hâlâ benim. Alışkanlık işte!',
  17: 'O vidalar... tornavidam kaydı diyelim. Üç kere kaydı.',
  26: 'Özür dilemiştim, hâlâ geçerli. Bir level daha, {ad}!',
};

export const compId = () => (META.profile && META.profile.avatar) || 'nuri';
export const comp = (who = compId()) => COMP[who] || COMP.nuri;
// oyuncunun ismi; boşsa ya da varsayılan 'Usta' ise eşlikçinin hitabı ('' olabilir)
export function playerName(who = compId()) {
  const n = ((META.profile && META.profile.name) || '').trim();
  return n && n !== 'Usta' ? n : comp(who).hitap;
}
export const hasName = () => { const n = ((META.profile && META.profile.name) || '').trim(); return !!n && n !== 'Usta'; };
// yer tutucuları doldur; hitap yoksa "{ad}, " / ", {ad}" kısmı cümleden düşer
export function fillLine(line, who = compId()) {
  if (!line) return line;
  const c = comp(who), ad = playerName(who);
  let s = String(line).replace(/\{ben\}/g, c.ben).replace(/\{win\}/g, c.win);
  if (!ad) s = s.replace(/\{ad\},\s*/g, '').replace(/,\s*\{ad\}/g, '').replace(/\s*\{ad\}/g, '');
  else s = s.replace(/\{ad\}/g, ad);
  s = s.trim();
  return s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
}
