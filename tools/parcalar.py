# Tek parça makine görsellerinden gövde + hareketli parça üret (05 §B, kullanıcı parça görseli getirene kadar).
# Kullanım: python3 tools/parcalar.py [/mnt/project-files/images/temiz] [/mnt/project-files/images/parcalar]
# Sonra:    python3 tools/gorseller.py /mnt/project-files/images/parcalar
# Çıktı sonunda her makine için pivot (gövde kutusuna göre 0..1) yazılır → data/machines.ts ANIM partPX/partPY.
import sys, os, math
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
SRC = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/images/temiz'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/mnt/project-files/images/parcalar'
os.makedirs(OUT, exist_ok=True)
def load(n): return Image.open(os.path.join(SRC, f'makine_{n}.png')).convert('RGBA')
def poly_mask(size, polys=(), circles=()):
  m = Image.new('L', size, 0); d = ImageDraw.Draw(m)
  for p in polys: d.polygon(p, fill=255)
  for (x, y, r) in circles: d.ellipse([x - r, y - r, x + r, y + r], fill=255)
  return np.array(m) > 0
def split(im, mask, feather=0.7):
  a = np.array(im); m = np.array(Image.fromarray(mask.astype('uint8') * 255).filter(ImageFilter.GaussianBlur(feather))) / 255.
  body = a.copy(); part = a.copy()
  body[..., 3] = (a[..., 3] * (1 - m)).astype('uint8'); part[..., 3] = (a[..., 3] * m).astype('uint8')
  return body, part
def inpaint(rgba, hole, r=6):   # deliği çevre renkleriyle doldur (alfa: deliğin çevresi opaksa opak)
  rgb = cv2.cvtColor(rgba[..., :3].copy(), cv2.COLOR_RGB2BGR); h = hole.astype('uint8') * 255
  out = cv2.cvtColor(cv2.inpaint(rgb, h, r, cv2.INPAINT_TELEA), cv2.COLOR_BGR2RGB)
  res = rgba.copy(); res[hole, :3] = out[hole]; res[hole, 3] = 255; return res
piv = {}
def save(n, body, part, pname, px, py):
  Image.fromarray(body).save(os.path.join(OUT, f'makine_{n}_govde.png'))
  Image.fromarray(part).save(os.path.join(OUT, f'makine_{n}_{pname}.png'))
  b1 = Image.fromarray(body).getchannel('A').point(lambda v: 255 if v > 0 else 0).getbbox(); b2 = Image.fromarray(part).getchannel('A').point(lambda v: 255 if v > 0 else 0).getbbox()
  box = (min(b1[0], b2[0]), min(b1[1], b2[1]), max(b1[2], b2[2]), max(b1[3], b2[3]))
  W0, H0 = box[2] - box[0], box[3] - box[1]; sq = max(W0, H0); ox = box[0] - (sq - W0) // 2; oy = box[1] - (sq - H0) // 2
  piv[n] = (round((px - ox) / sq, 3), round((py - oy) / sq, 3))

# --- Fan: kafes + çerçeve sabit (gövde, ÖNDE), içerideki pervane diski dönüyor (parça, ARKADA) ---
im = load('fan'); a = np.array(im).astype(int); R, G, B, A = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
L = (R * 299 + G * 587 + B * 114) // 1000; yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
cx, cy, rad = 280, 252, 178
d = np.hypot(xx - cx, yy - cy); inside = (d < rad) & (A > 200)
cage = ((B - R > 30) & (L >= 85)) | ((R - B > 40) & (L >= 70)) | ((L > 200) & (xx > 360))
cd = nd.binary_dilation(cage, iterations=2); lab, n = nd.label(cd, structure=np.ones((3, 3)))
sizes = nd.sum(cd, lab, range(1, n + 1)); keep = np.zeros(n + 1, bool); keep[1:] = sizes > 1500
cage = keep[lab] & cage
inter = nd.binary_opening(inside & ~nd.binary_dilation(cage, iterations=3), iterations=1)
body, _ = split(im, inter, 0.8)
S = 4; N = im.size[0] * S; p = Image.new('RGBA', (N, N), (0, 0, 0, 0)); dr = ImageDraw.Draw(p); C = (cx * S, cy * S); r = rad * S
# koyu disk üstünde açık mavi (0x8fb4ff) 5 kanat, 2D koyu kontur, her kanadın ön (dönüş yönündeki) kenarında beyaz parlama (alfa .5)
dr.ellipse([C[0] - r, C[1] - r, C[0] + r, C[1] + r], fill=(28, 24, 64, 255))
dr.ellipse([C[0] - r * .93, C[1] - r * .93, C[0] + r * .93, C[1] + r * .93], fill=(44, 46, 96, 255))
OUTW = 36   # 2D kontur (makine ≈80D'de 512 px → ~9 px; 4x süper örnekleme)
hl = Image.new('RGBA', (N, N), (0, 0, 0, 0)); dh = ImageDraw.Draw(hl)
for k in range(5):
  t0 = k * 2 * math.pi / 5; pts = []; lead = []
  for i in range(41):
    u = i / 40; ang = t0 + u * 0.95; rr = r * (0.22 + 0.68 * math.sin(math.pi * min(1, u * 1.05)) ** 0.6) if 0 < u < 1 else r * 0.22
    pts.append((C[0] + rr * math.cos(ang), C[1] + rr * math.sin(ang)))
    if 0.5 <= u <= 0.97: lead.append((C[0] + rr * 0.9 * math.cos(ang - 0.04), C[1] + rr * 0.9 * math.sin(ang - 0.04)))
  for i in range(21):
    u = 1 - i / 20; ang = t0 + u * 0.95 + 0.2; pts.append((C[0] + r * .2 * math.cos(ang), C[1] + r * .2 * math.sin(ang)))
  dr.polygon(pts, fill=(0x8f, 0xb4, 0xff, 255), outline=(28, 20, 64, 255), width=OUTW)
  dh.line(lead, fill=(255, 255, 255, 128), width=22, joint='curve')
p = Image.alpha_composite(p, hl); dr = ImageDraw.Draw(p)
dr.ellipse([C[0] - r * .24, C[1] - r * .24, C[0] + r * .24, C[1] + r * .24], fill=(201, 151, 66, 255), outline=(28, 20, 64, 255), width=OUTW)
part = np.array(p.resize(im.size, Image.LANCZOS))
save('fan', body, part, 'pervane', cx, cy)

# --- Krank: kol + topuz çark merkezinde tam tur döner; kolun altı dönel simetriyle doldurulur ---
im = load('krank'); cx, cy = 265, 250
m = poly_mask(im.size, [[(292, 232), (330, 212), (364, 230), (412, 318), (394, 354), (366, 348), (316, 290), (290, 262)]], [(440, 338, 44)])
yy, xx = np.mgrid[0:im.size[1], 0:im.size[0]]; al = np.array(im.getchannel('A'))
m = (nd.binary_dilation(m, iterations=2) | ((np.hypot(xx - cx, yy - cy) > 190) & (xx > 380) & (yy > 280) & (yy < 400))) & (al > 0)   # topuzun dış konturu da kola
body, part = split(im, m, 0.6)
hole = nd.binary_dilation(m, iterations=3); src = np.array(im)
pcx, pcy = 255, 240   # pirinç tabla + halkaların merkezi (ölçüldü)
gcx, gcy = 233, 226   # çark dişlerinin merkezi (ön yüz, ölçüldü)
ys, xs = np.nonzero(hole)
for y, x in zip(ys, xs):   # kolun altı (iç kısım): aynı yarıçapta, açıca en yakın açık pikselden
  ccx, ccy = (263, 247) if math.hypot(x - 263, y - 247) < 58 else (pcx, pcy)   # şimşekli iç disk kendi merkezinde
  r = math.hypot(x - ccx, y - ccy); t = math.atan2(y - ccy, x - ccx); best = None
  for sgn in (1, -1):
    for k in range(1, 200):
      tt = t + sgn * k * 0.01; xx2 = int(round(ccx + r * math.cos(tt))); yy2 = int(round(ccy + r * math.sin(tt)))
      if not (0 <= xx2 < 512 and 0 <= yy2 < 512): break
      if not hole[yy2, xx2]:
        if best is None or k < best[0]: best = (k, src[yy2, xx2])
        break
  if best is not None: body[y, x] = best[1]
rot = np.array(im.rotate(-62, center=(gcx, gcy), resample=Image.BICUBIC))   # 12 diş: 60° döndürülmüş çark (sağ üst dişler) aynı yere oturur
zone = nd.binary_dilation(hole, iterations=6) & (np.hypot(xx - gcx, yy - gcy) >= 160) & (yy < 400)
body[zone] = rot[zone]
med = np.array(Image.fromarray(body).filter(ImageFilter.MedianFilter(5))); sm = hole & ~zone; body[sm] = med[sm]   # dolgu çizgilerini yumuşat
save('krank', body, part, 'kol', cx, cy)

# --- Otomaton: kol omuzdan sallanır ---
im = load('otomaton')
m = poly_mask(im.size, [[(160, 45), (250, 20), (330, 22), (420, 140), (500, 190), (500, 340), (310, 345), (315, 230), (345, 195), (300, 140), (215, 118), (170, 100)]]) & (np.array(im.getchannel('A')) > 10)
bodyz = poly_mask(im.size, [[(0, 118), (200, 118), (215, 132), (305, 132), (305, 512), (0, 512)]], [(146, 128, 30)])   # gövde + boyun korunur
m = ~bodyz & (np.array(im.getchannel('A')) > 0)   # gövde dışında kalan her şey kol
body, part = split(im, m, 0.6)
save('otomaton', body, part, 'kol', 178, 95)

# --- Basıcı: huninin üstündeki elmas huniye düşer; elmasın arkası huniden doldurulur ---
im = load('basici')
m = poly_mask(im.size, [[(245, 22), (290, 18), (292, 40), (270, 62), (248, 42)]]) & (np.array(im.getchannel('A')) > 10)
body, part = split(im, nd.binary_dilation(m, iterations=1), 0.5)
hole = nd.binary_dilation(m, iterations=2) & (np.arange(im.size[1])[:, None] > 38)   # huni ağzı (elmasın altı) doldurulur, üstü boş
body = inpaint(body, hole, 5); body[nd.binary_dilation(m, iterations=2) & ~hole, 3] = 0
save('basici', body, part, 'huni_elmas', 270, 40)

# --- Pres: üst blok (köprü + miller + tabla + piston) iner-kalkar ---
im = load('pres')
m = poly_mask(im.size, [[(100, 0), (410, 0), (410, 165), (100, 165)], [(220, 160), (305, 160), (305, 218), (220, 218)]]) & (np.array(im.getchannel('A')) > 0)
body, part = split(im, m, 0.4)
ram = poly_mask(im.size, [[(222, 160), (303, 160), (303, 218), (222, 218)]])
body = inpaint(body, ram & (np.array(im.getchannel('A')) > 200), 6)
save('pres', body, part, 'basi', 262, 100)
for k, v in piv.items(): print(f'{k:10s} pivot {v}')
