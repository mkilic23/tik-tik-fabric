# Kullanıcı görsellerini (şeffaf PNG) oyuna hazırla: küçült + webp q85 → src/assets/<anahtar>.webp
# Kullanım: python3 tools/gorseller.py /mnt/project-files/images/temiz
import sys, os
from PIL import Image
SRC = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/images/temiz'
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets')
MAP = {
  'ikon_yildiz': 'ic_star', 'ikon_can': 'ic_heart', 'ikon_hurda': 'ic_scrap', 'ikon_elmas': 'ic_gem', 'ikon_ayar': 'ic_settings',
  'nav_dukkan': 'tab_shop', 'nav_ustalar': 'tab_eng', 'nav_atolye': 'tab_home', 'nav_harita': 'tab_map', 'nav_rekorlar': 'tab_stats',
  'makine_krank': 'm_crank', 'makine_pres': 'm_press', 'makine_basici': 'm_mint', 'makine_fan': 'm_fan', 'makine_otomaton': 'm_auto', 'makine_sigorta': 'm_fuse',
  'urun_sogutucu': 'shop_cool', 'urun_sure': 'shop_time', 'urun_anahtar': 'shop_wrench', 'urun_kumbara': 'shop_bank', 'urun_kasa': 'shop_today', 'urun_gorunum': 'shop_cos',
  'raf_modul': 'shop_shelf', 'raf_levha': 'shop_sign',
  # sıradaki görseller (tasarim/gemini-gorseller.md): geldiğinde otomatik takılır
  'ikon_kivilcim': 'ic_sparkle', 'ikon_saat': 'ic_clock', 'ikon_buz': 'ic_snow', 'ikon_anahtar': 'ic_wrench', 'ikon_tik': 'ic_check',
  'ikon_kafatasi': 'ic_skull', 'ikon_kirik_can': 'ic_broken', 'ikon_alev': 'ic_flame', 'ikon_simsek': 'ic_bolt', 'ikon_buhar': 'ic_steam',
  'ikon_bayrak': 'ic_flag', 'ikon_pano': 'ic_clipboard', 'ikon_parca': 'ic_puzzle', 'ikon_hediye': 'ic_gift', 'ikon_kalkan': 'ic_shield',
  'ikon_vana': 'ic_valve', 'ikon_tac': 'ic_crown', 'ikon_kilit': 'ic_lock', 'ikon_tamir': 'ic_repair',
  'urun_konfeti': 'shop_confetti', 'urun_krom': 'shop_chrome', 'urun_kopuk': 'shop_foam', 'urun_havai': 'shop_firework', 'kopuk_efekt': 'fx_foam', 'urun_festival': 'shop_festival', 'urun_tezgah': 'shop_bench', 'urun_sigorta': 'shop_shield', 'urun_vana': 'shop_valve',
  'kare_soguk': 'tile_cool', 'kare_sicak': 'tile_hot', 'kare_ana': 'tile_main', 'kare_bos': 'tile_empty',
  'ikon_takvim': 'ic_calendar', 'ikon_kalem': 'ic_pencil', 'ikon_termometre': 'ic_thermo', 'ikon_kazan_gosterge': 'ic_gauge', 'ikon_enerjiyok': 'ic_unplug',
  'el_rehber': 'ic_hand', 'patlama': 'fx_boom', 'konfeti_efekt': 'fx_confetti', 'urun_branda': 'shop_tarp', 'etiket_fiyat': 'shop_tag',
  'mg_cark': 'mg_wheel', 'mg_bicak': 'mg_bolt', 'mg_kalip': 'mg_mold', 'mg_dugmeler': 'mg_buttons', 'parca_halka': 'ic_ring', 'parca_plaka': 'ic_plate',
  'ayar_ses': 'set_sound', 'ayar_muzik': 'set_music', 'ayar_titresim': 'set_vib', 'ayar_bildirim': 'set_bell', 'ayar_kolay': 'set_easy', 'ayar_renkkoru': 'set_cb', 'ayar_solak': 'set_left',
  'ikon_buzkup': 'ic_ice', 'ikon_tren': 'ic_train', 'ikon_tren2': 'ic_train2', 'ikon_zincir': 'ic_chain', 'ikon_seker': 'ic_candy', 'ikon_kupa': 'ic_trophy', 'ikon_pascark': 'ic_rustgear',
  'parca_yalitim': 'm_wall', 'kare_buz': 'tile_ice', 'kare_ray': 'tile_rail', 'tren_loko': 'train_loco', 'tren_vagon': 'train_wagon', 'dugme_yuvarlak': 'btn_round',
  'hud_kazan': 'hud_boiler', 'hud_level': 'hud_level', 'hud_sayac': 'hud_timer',
}
# önek eşlemeleri: portre_nuri → por_nuri, makine_krank_krom → m_crank_chrome, arka_salon → bg_salon ...
PREFIX = [('portre_', 'por_'), ('govde_', 'body_'), ('cerceve_', 'frame_'), ('arka_', 'bg_'), ('harita_dugum', 'node'), ('sandik_', 'chest_'), ('work_', 'work_'), ('home_', 'home_')]
MTYPE = {'krank': 'crank', 'pres': 'press', 'basici': 'mint', 'fan': 'fan', 'otomaton': 'auto', 'sigorta': 'fuse'}
SKIN = {'krom': 'chrome', 'festival': 'festival'}
SMALL = {v for v in MAP.values() if v[:3] in ('ic_', 'set')} - {'ic_star', 'ic_heart', 'ic_scrap', 'ic_gem', 'ic_settings', 'ic_broken', 'ic_hand'}   # küçük çizilen ikonlar 192 px
BIG = ('shop_shelf', 'shop_sign')   # 1024 px genişlik; arka_* de büyük kalır
# parça görselleri (05 §B): gövde + hareketli parça aynı tuvalde → ikisi aynı kutuyla kırpılır ki üst üste tam otursun
PARTS = {'fan_pervane': 'fan', 'pres_basi': 'press', 'krank_cark': 'crank', 'krank_kol': 'crank', 'otomaton_kol': 'auto', 'basici_huni_elmas': 'mint'}
# Türkçe dosya adı → oyundaki kimlik
IDS = {'por_otomaton': 'por_auto', 'por_disli': 'por_gear', 'por_kazan': 'por_boiler', 'por_kedi': 'por_cat',
  'body_otomaton': 'body_auto', 'body_disli': 'body_gear', 'body_kazan': 'body_boiler', 'body_kedi': 'body_cat',
  'frame_bakir': 'frame_copper', 'frame_krom': 'frame_chrome', 'frame_altin': 'frame_gold', 'frame_zor': 'frame_hard',
  'chest_kapali': 'chest_closed', 'chest_acik': 'chest_open', 'chest_buyuk': 'chest_big',
  'bg_atolye_ev': 'bg_home', 'arka_dukkan': 'bg_shop', 'bg_salon_atolye': 'bg_hall_0', 'bg_salon_sehir': 'bg_hall_1', 'bg_salon_festival': 'bg_hall_2', 'bg_salon_liman': 'bg_hall_3', 'bg_salon_dokum': 'bg_hall_4', 'bg_salon_sera': 'bg_hall_5', 'bg_salon_kule': 'bg_hall_6', 'bg_salon_buz': 'bg_hall_7', 'bg_salon_riza': 'bg_hall_8', 'bg_salon_gar': 'bg_hall_9', 'bg_salon_seker': 'bg_hall_10', 'bg_salon_fuar': 'bg_hall_11', 'bg_dukkan': 'bg_shop',
  'node_kilitli': 'node_locked'}
def key_of(name):
  k = key_of0(name); return IDS.get(k, k)
def key_of0(name):
  if name in MAP: return MAP[name]
  if name.startswith('makine_') and name.endswith('_govde') and name[7:-6] in MTYPE: return f'm_{MTYPE[name[7:-6]]}_body'
  if name.startswith('makine_') and name[7:] in PARTS: return f'm_{PARTS[name[7:]]}_part'
  if name.startswith('makine_'):
    parts = name[7:].rsplit('_', 1)
    if len(parts) == 2 and parts[0] in MTYPE and parts[1] in SKIN: return f'm_{MTYPE[parts[0]]}_{SKIN[parts[1]]}'
  for a, b in PREFIX:
    if name.startswith(a): return b + name[len(a):]
  return None

tot = 0
from PIL import ImageOps, ImageEnhance, ImageChops, ImageDraw
def save(im, key):
  global tot
  mx = 1024 if key in BIG else 1280 if key.startswith('bg_') else 512 if key.startswith('body_') else 320 if key.startswith('por_') else 192 if key in SMALL else 256
  im = im.copy()
  if key.startswith('work_'): im = im.resize((round(im.width * .65), round(im.height * .65)), Image.LANCZOS)   # usta gövdesi ve kolları hep aynı oranda küçülür
  else: im.thumbnail((mx, mx), Image.LANCZOS)
  o = os.path.join(OUT, key + '.webp')
  im.save(o, 'WEBP', quality=85, method=6)
  n = os.path.getsize(o); tot += n
  print(f'{key:20s} {im.size} {n//1024} KB')
def mul(im, rgb):   # renk çarpımı (alfa korunur)
  r, g, b, a = im.split(); c = Image.new('RGB', im.size, rgb)
  return Image.merge('RGBA', (*ImageChops.multiply(Image.merge('RGB', (r, g, b)), c).split(), a))
def chrome(im):   # gri + kontrast 1.35 + S-eğrisi (açıklar %20 açık, koyular %10 koyu) + soğuk 0xe6eeff + %35 orijinal; koyu kontur (L<40) korunur
  a = im.getchannel('A'); rgb = im.convert('RGB'); L = ImageOps.grayscale(rgb)
  g = ImageEnhance.Contrast(L.convert('RGB')).enhance(1.35)
  curve = [min(255, int(v + (255 - v) * 0.2 * ((v - 128) / 127))) if v >= 128 else max(0, int(v * (1 - 0.1 * ((128 - v) / 128)))) for v in range(256)]
  g = g.point(curve * 3)
  g = ImageChops.multiply(g, Image.new('RGB', im.size, (0xe6, 0xee, 0xff)))
  g = Image.blend(g, rgb, 0.35)
  keep = L.point(lambda v: 255 if v < 40 else 0)   # kontur maskesi
  g = Image.composite(rgb, g, keep); g.putalpha(a); return g
def festival(im):   # orijinal + mor-altın 0x8a5ab8 çarpımı %25 + hafif sıcak parlaklık
  a = im.getchannel('A'); rgb = im.convert('RGB')
  m = ImageChops.multiply(rgb, Image.new('RGB', im.size, (0x8a, 0x5a, 0xb8)))
  f = Image.blend(rgb, m, 0.25); f = ImageEnhance.Brightness(f).enhance(1.08)
  f = ImageChops.multiply(f, Image.new('RGB', im.size, (255, 246, 230))); f.putalpha(a); return f
def boiler(im):   # fabrika göstergesi: pencere büyür (su okunsun), baca yarı saydam olur (son %15 orada dolar)
  fr = im.crop((76, 236, 436, 420)); wall = im.crop((56, 300, 57, 301)).getpixel((0, 0)); d = ImageDraw.Draw(im)
  d.rectangle((66, 238, 446, 424), fill=wall)
  X, Y, W, H, c = 62, 222, 394, 226, 34   # yeni dış kutu ve köşe payı
  fw, fh = fr.size; o = Image.new('RGBA', (W, H))
  for (a, b, x, w) in ((0, c, 0, c), (c, fw - c, c, W - 2 * c), (fw - c, fw, W - c, c)):
    for (e, f, y, h) in ((0, c, 0, c), (c, fh - c, c, H - 2 * c), (fh - c, fh, H - c, c)): o.paste(fr.crop((a, e, b, f)).resize((w, h), Image.LANCZOS), (x, y))
  im.paste(o, (X, Y))
  a = im.getchannel('A'); ImageDraw.Draw(a).polygon([(78, 56), (126, 56), (134, 176), (72, 176)], fill=175); im.putalpha(a)
  return im
done = set()
names = sorted(f[:-4] for f in os.listdir(SRC) if f.endswith('.png'))
for src in names:
  key = key_of(src)
  if not key: print('eşlemesi yok:', src); continue
  if key in ('tile_empty', 'shop_tag', 'mg_buttons'): continue   # tasarım kararı: bunlar kodla çiziliyor, dosyaya boşuna yük olmasın
  im = Image.open(os.path.join(SRC, src + '.png')).convert('RGBA')
  if key == 'tile_rail': im = im.crop((24, 24, im.width - 24, im.height - 24))   # kenar gölgesi yan yana dizilince dikiş çizgisi olmasın
  if key == 'hud_boiler': im = boiler(im)
  if key.endswith('_body') or key.endswith('_part'):   # çiftin ortak kutusu (gövde ∪ parça)
    other = key[:-5] + ('_part' if key.endswith('_body') else '_body')
    pair = [n for n in names if key_of(n) == other]
    box = im.getchannel('A').getbbox()
    if pair:
      b2 = Image.open(os.path.join(SRC, pair[0] + '.png')).getchannel('A').getbbox()
      box = (min(box[0], b2[0]), min(box[1], b2[1]), max(box[2], b2[2]), max(box[3], b2[3]))
    im = im.crop(box); W0, H0 = im.size; sq = max(W0, H0)   # kareye yerleştir (iki parça aynı ölçekle küçülsün)
    c = Image.new('RGBA', (sq, sq)); c.paste(im, ((sq - W0) // 2, (sq - H0) // 2)); im = c
  else: im = im.crop(im.getchannel('A').getbbox())   # şeffaf kenarı kırp (çizimde boyut = görselin kendisi)
  save(im, key); done.add(key)
  if key == 'hud_level':   # zor (kırmızı) ve günlük (camgöbeği) kalkan: mavi yüz renk çevirmeyle, pirinç kenar aynı
    for nm, hue, sat in (('hard', 0, 1.25), ('daily', 128, 1.0)):
      h, s, v = im.convert('RGB').convert('HSV').split(); m = h.point(lambda x: 255 if 135 <= x <= 185 else 0)
      r = Image.merge('HSV', (h.point(lambda x: hue), s.point(lambda x: min(255, int(x * sat))), v)).convert('RGB')
      o = Image.composite(r, im.convert('RGB'), m); o.putalpha(im.getchannel('A')); save(o, key + '_' + nm)
  if key.endswith('_body') or key.endswith('_part'):   # Krom/Festival parça varyantları: m_<tip>_body_chrome ...
    for sk, fn in (('chrome', chrome), ('festival', festival)): save(fn(im), key + '_' + sk)
# gerçek Krom/Festival görseli gelene kadar makine PNG'lerinden otomatik varyant
for src in names:
  key = key_of(src)
  if not key or not key.startswith('m_') or key.count('_') != 1 or key == 'm_wall': continue   # bölme görünüm almaz
  im = Image.open(os.path.join(SRC, src + '.png')).convert('RGBA'); im = im.crop(im.getchannel('A').getbbox())
  for sk, fn in (('chrome', chrome), ('festival', festival)):
    if key + '_' + sk not in done: save(fn(im), key + '_' + sk)
print('toplam', tot // 1024, 'KB')
