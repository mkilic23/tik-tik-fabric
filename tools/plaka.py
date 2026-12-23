#!/usr/bin/env python3
# Izgara plakaları: sayfa.py çıktısını kenara kadar kırpar, köşeleri ızgaranın yarıçapına (%14) yuvarlar, 256 px webp yazar.
# Kullanım: python3 tools/sayfa.py sayfa_plakalar.jpeg 2 2 plaka_koyu plaka_acik plaka_koyu_x plaka_acik_x --out /tmp/plaka
#           python3 tools/plaka.py /tmp/plaka      (kaynak: /mnt/project-files/images/sayfalar/sayfa_plakalar.jpeg)
import os, sys
from PIL import Image, ImageChops, ImageDraw, ImageEnhance
KEY = {'plaka_koyu': 'cell_dark', 'plaka_acik': 'cell_light', 'plaka_koyu_x': 'cell_dark_x', 'plaka_acik_x': 'cell_light_x'}
out = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets')
for n, k in KEY.items():
  im = Image.open(os.path.join(sys.argv[1], n + '.png')).convert('RGBA')
  im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 200 else 0).getbbox()).resize((1024, 1024), Image.LANCZOS)
  if n == 'plaka_koyu': im = ImageEnhance.Brightness(im).enhance(1.35)   # bölüm tonu çarpınca kararıyor; kapalı kareden net ayrılsın
  m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, 1023, 1023), 143, fill=255)
  base = Image.new('RGBA', im.size, im.getpixel((512, 8))); base.alpha_composite(im); base.putalpha(m)
  base.resize((256, 256), Image.LANCZOS).save(os.path.join(out, k + '.webp'), 'WEBP', quality=88, method=6)
  print(k, os.path.getsize(os.path.join(out, k + '.webp')) // 1024, 'KB')
