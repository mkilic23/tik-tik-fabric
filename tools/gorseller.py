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
}
tot = 0
for src, key in MAP.items():
  p = os.path.join(SRC, src + '.png')
  if not os.path.exists(p): print('yok:', p); continue
  im = Image.open(p).convert('RGBA')
  im = im.crop(im.getchannel('A').getbbox())   # şeffaf kenarı kırp (çizimde boyut = görselin kendisi)
  mx = 1024 if key in ('shop_shelf', 'shop_sign') else 256
  im.thumbnail((mx, mx), Image.LANCZOS)
  o = os.path.join(OUT, key + '.webp')
  im.save(o, 'WEBP', quality=85, method=6)
  n = os.path.getsize(o); tot += n
  print(f'{key:12s} {im.size} {n//1024} KB')
print('toplam', tot // 1024, 'KB')
