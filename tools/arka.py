#!/usr/bin/env python3
# Tam ekran arka plan görselleri (Gemini JPEG) → images/temiz + src/assets/bg_*.webp
# Kullanım: python3 tools/arka.py arka_salon_atolye[:parlaklık[:renk[:alfa]]] ...  (renk = bölgeyi ayıran çarpım katmanı, ör. b8c8e0:.35)
# v1.11: arka_salon_atolye:1.1 arka_salon_sehir:1.3:b8c8e0:.35 arka_salon_festival:1.4:d0b8e8:.3 arka_salon_liman:1.25:9cc4d4:.35 arka_salon_dokum:1.3:e8a890:.35
# L61-100: arka_salon_sera:1.3:c8e0b8:.35 arka_salon_kule:1.5:a4b4dc:.55
# L101-160: arka_salon_buz:1.17:c8dcf0:.35 arka_salon_riza:1.35:d4cc90:.35 arka_salon_gar:1.0
# L161-200: arka_salon_seker:.88:e8c8e0:.35 arka_salon_fuar:1.45:c8d0f4:.25
#   (kaynak: /mnt/project-files/images/sayfalar/<ad>.jpeg)
import os, sys, subprocess, tempfile
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter
P = '/mnt/project-files/images'
d = tempfile.mkdtemp()
for a in sys.argv[1:]:
  n, b, col, al = (a.split(':') + [''] * 3)[:4]
  im = Image.open(f'{P}/sayfalar/{n}.jpeg').convert('RGB')
  im = im.resize((900, round(900 * im.height / im.width)), Image.LANCZOS)
  if n == 'arka_salon_fuar':   # altın arma ekranın en parlak şeyi olmasın: yalnız orada parlaklık -%15, doygunluk -%10
    W, H = im.size; m = Image.new('L', im.size, 0); R = W * .2
    ImageDraw.Draw(m).ellipse((W * .5 - R, H * .257 - R, W * .5 + R, H * .257 + R), fill=255); m = m.filter(ImageFilter.GaussianBlur(W * .02))
    im = Image.composite(ImageEnhance.Brightness(ImageEnhance.Color(im).enhance(.9)).enhance(.85), im, m)
  if b: im = ImageEnhance.Brightness(im).enhance(float(b))
  if col: im = Image.blend(im, ImageChops.multiply(im, Image.new('RGB', im.size, '#' + col)), float(al or .35))
  im.save(f'{d}/{n}.png'); im.save(f'{P}/temiz/{n}.png')
subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), 'gorseller.py'), d], check=True)
