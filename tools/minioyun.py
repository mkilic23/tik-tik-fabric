# Mini oyun parçaları: Pres ve Fan'ın makine görsellerinden büyük parçalar + aynı üslupta çizilen küçük parçalar.
# Kullanım: python3 tools/minioyun.py [/mnt/project-files/images/temiz] [/mnt/project-files/images/parcalar]
# Çıktı: src/assets/mg_press, mg_blank, mg_cage, mg_blades (.webp)
import sys, os, math
from PIL import Image, ImageDraw, ImageFilter, ImageChops
SRC = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/images/temiz'
PAR = sys.argv[2] if len(sys.argv) > 2 else '/mnt/project-files/images/parcalar'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'assets')
INK = (28, 12, 56, 255); S = 4
def save(im, key, mx):
  im = im.crop(im.getchannel('A').getbbox()); im.thumbnail((mx, mx), Image.LANCZOS)
  p = os.path.join(OUT, key + '.webp'); im.save(p, 'WEBP', quality=82, method=6); print(f'{key:14s}{im.size} {os.path.getsize(p) // 1024} KB')
def canvas(w, h): im = Image.new('RGBA', (w * S, h * S), (0, 0, 0, 0)); return im, ImageDraw.Draw(im)
def sc(*v): return [x * S for x in v]
def outline(im, w):   # çizimin çevresine makinelerdeki gibi koyu kontur
  a = im.getchannel('A'); q = a.resize((im.width // 2, im.height // 2)).filter(ImageFilter.MaxFilter(w * S // 2 * 2 // 2 | 1)).resize(im.size).filter(ImageFilter.GaussianBlur(S * .5))
  base = Image.new('RGBA', im.size, INK); base.putalpha(q); return Image.alpha_composite(base, im)
def grad(size, top, bot):
  g = Image.linear_gradient('L').resize(size); return Image.composite(Image.new('RGBA', size, bot), Image.new('RGBA', size, top), g)
def masked(im, mask, top, bot):   # maskeye dikey renk geçişi
  box = mask.getbbox(); g = Image.new('RGBA', im.size, (0, 0, 0, 0)); g.paste(grad((box[2] - box[0], box[3] - box[1]), top, bot), box[:2])
  im.paste(g, (0, 0), mask)
def mask(im, f): m = Image.new('L', im.size, 0); f(ImageDraw.Draw(m)); return m
def bolt(d, x, y, r):
  d.ellipse(sc(x - r - 1.6, y - r - 1.6, x + r + 1.6, y + r + 1.6), fill=INK); d.ellipse(sc(x - r, y - r, x + r, y + r), fill=(176, 128, 48, 255))
  d.ellipse(sc(x - r * .75, y - r * .8, x + r * .45, y + r * .4), fill=(250, 214, 130, 255))

# --- Pres köprüsü: makinenin üst bloğu, bacaklar ve piston kesildi, sütun aralarındaki beyaz boşluklar açıldı ---
im = Image.open(os.path.join(SRC, 'makine_pres.png')).convert('RGBA')
keep = Image.new('L', im.size, 0); ImageDraw.Draw(keep).polygon([(100, 0), (410, 0), (410, 153), (391, 154), (177, 174), (120, 156), (100, 150)], fill=255)
for p in ((227, 97), (296, 87)):   # iki beyaz pencere
  t = im.convert('RGB'); ImageDraw.floodfill(t, p, (255, 0, 255), thresh=70)
  hole = ImageChops.difference(t, Image.new('RGB', im.size, (255, 0, 255))).convert('L').point(lambda v: 255 if v == 0 else 0).filter(ImageFilter.MaxFilter(3))
  keep = ImageChops.subtract(keep, hole)
im.putalpha(ImageChops.multiply(im.getchannel('A'), keep.filter(ImageFilter.GaussianBlur(.6))))
# baskı diski: köprünün altından çıkan kısa mil + geniş disk, tek görselde birleşir (ortası x=256)
die, d = canvas(512, 260); X = 256
d.rectangle(sc(X - 20, 150, X - 8, 212), fill=(120, 84, 24, 255)); d.rectangle(sc(X - 8, 150, X + 20, 212), fill=(190, 146, 68, 255)); d.rectangle(sc(X + 6, 150, X + 11, 206), fill=(232, 208, 120, 255))
d.ellipse(sc(X - 70, 224, X + 70, 250), fill=(140, 100, 34, 255)); d.rectangle(sc(X - 70, 212, X - 30, 237), fill=(140, 100, 34, 255)); d.rectangle(sc(X - 30, 212, X + 70, 237), fill=(190, 146, 68, 255)); d.rectangle(sc(X + 34, 212, X + 50, 241), fill=(232, 208, 120, 255))
d.ellipse(sc(X - 30, 224, X + 62, 250), fill=(190, 146, 68, 255)); d.ellipse(sc(X - 70, 199, X + 70, 225), fill=(214, 172, 92, 255))
d.rectangle(sc(X - 20, 180, X - 8, 211), fill=(120, 84, 24, 255)); d.rectangle(sc(X - 8, 180, X + 20, 211), fill=(190, 146, 68, 255)); d.arc(sc(X - 24, 200, X + 24, 218), 0, 180, fill=INK, width=4 * S)
die = outline(die, 7).resize((512, 260), Image.LANCZOS)
c = Image.new('RGBA', (512, 270)); c.paste(die, (0, 0)); c.alpha_composite(im.crop((0, 0, 512, 260)))
bb = c.getchannel('A').getbbox(); print('mg_press disk ortası', round((256 - bb[0]) / (bb[2] - bb[0]), 3), 'köprü/boy', round((bb[3] - bb[1]) / (bb[2] - bb[0]), 3)); save(c, 'mg_press', 320)

# --- Metal parça: banttaki perçinli çelik plaka (üstten) ---
im, d = canvas(130, 76); RR = lambda im, x0, y0, x1, y1, r: mask(im, lambda m: m.rounded_rectangle(sc(x0, y0, x1, y1), r * S, fill=255))
im.paste(Image.new('RGBA', im.size, (96, 108, 134, 255)), (0, 0), RR(im, 10, 14, 120, 66, 9)); masked(im, RR(im, 10, 9, 120, 59, 9), (226, 233, 244, 255), (168, 178, 196, 255))
im = outline(im, 5); d = ImageDraw.Draw(im); d.polygon([tuple(sc(*p)) for p in ((44, 11), (62, 11), (40, 57), (22, 57))], fill=(255, 255, 255, 255))
d.line(sc(18, 12, 112, 12), fill=(255, 255, 255, 255), width=3 * S)
for x in (21, 109):
  for y in (20, 48): bolt(d, x, y, 5)
save(im, 'mg_blank', 192)

# --- Fan: kafes (önde) ve pervane (arkada), aynı 512 tuvalden; pervanenin merkezi (280,252) ---
cage = Image.open(os.path.join(PAR, 'makine_fan_govde.png')).convert('RGBA'); bl = Image.open(os.path.join(PAR, 'makine_fan_pervane.png')).convert('RGBA')
b = cage.getchannel('A').getbbox(); print('mg_cage pivot', round((280 - b[0]) / (b[2] - b[0]), 3), round((252 - b[1]) / (b[3] - b[1]), 3), 'pervane/kafes', round((bl.getbbox()[2] - bl.getbbox()[0]) / (b[2] - b[0]), 3))
save(cage, 'mg_cage', 448); save(bl, 'mg_blades', 336)
