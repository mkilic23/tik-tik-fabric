#!/usr/bin/env python3
# Kum saatinin camındaki sahte saydamlık damalarını tek renk cama çevirir, sol alttaki delik camı doldurur.
# Kullanım: python3 tools/kumsaati.py kaynak.png cikti.png   (kaynak: /mnt/project-files/images/urun_sure_damali.png, 512x512; koordinatlar bu görsele özel)
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as N
im = np.array(Image.open(sys.argv[1]).convert('RGBA')).astype(np.float32)
assert im.shape[:2] == (512, 512), 'koordinatlar 512x512 içindir'
rgb, a = im[..., :3], im[..., 3] / 255
CAM = np.array([176, 181, 184], np.float32)   # iki dama tonunun ortası
OX, OY = 102, 76
# 1) damalar: iki tona yakın pikseller, yalnız camın iki bölgesinde
d = np.minimum(np.abs(rgb - [181, 185, 187]).max(-1), np.abs(rgb - [167, 171, 175]).max(-1))
yer = np.zeros(d.shape, bool)
yer[OY + 58:OY + 100, OX + 105:OX + 219] = True
yer[OY + 165:OY + 268, OX + 155:OX + 222] = True
m = (d < 11) & yer & (a > .99)
m = N.binary_opening(m, iterations=1)
lab, n = N.label(m); boy = N.sum(m, lab, range(1, n + 1))
m = np.isin(lab, [i + 1 for i, b in enumerate(boy) if b > 120])
m = N.binary_closing(m, iterations=3) & yer & (d < 22)
# parlamanın yanında ton açılıyor: orada renksiz ve beyaz olmayan her piksel damadır
yan = np.zeros(d.shape, bool); yan[OY + 60:OY + 90, OX + 105:OX + 130] = True
m |= yan & (rgb.max(-1) - rgb.min(-1) < 14) & (rgb.min(-1) > 160) & (rgb.max(-1) < 222)
s = N.gaussian_filter(m.astype(np.float32), .8)[..., None]
rgb = rgb * (1 - s) + CAM * s
# 2) sol alt delik: aynı cam rengi + kumun üstündeki parlama şeridinin devamı
lab, n = N.label(a < .99)
delik = lab == lab[OY + 240, OX + 100]
assert 500 < delik.sum() < 9000, 'delik bulunamadı'
x = np.arange(512)[None, :] - OX
serit = np.clip((x - 78) / 3, 0, 1) * np.clip((107 - x) / 3, 0, 1) * .28
dolgu = CAM + (np.array([235, 240, 240]) - CAM) * np.broadcast_to(serit, a.shape)[..., None]
k = delik[..., None]
rgb = np.where(k, rgb * a[..., None] + dolgu * (1 - a[..., None]), rgb); a = np.where(delik, 1, a)
Image.fromarray(np.dstack([rgb, a * 255]).clip(0, 255).astype(np.uint8)).save(sys.argv[2])
