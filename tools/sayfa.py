# Gemini sayfasını (düz eflatun/yeşil zemin, NxM ızgara) tek tek şeffaf PNG'lere böl.
# Kullanım: python3 tools/sayfa.py sayfa.jpeg SÜTUN SATIR ad1 ad2 ... [--out klasör] [--kontur] [--olcek]
# --olcek: kukla parçaları (gövde + kollar) aynı oranla küçülür (ilk parça 512 px boy), kare tuvale konmaz.
# Boş geçilecek hücre için ad yerine "-" yaz.
import sys, os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
a = sys.argv[1:]
out = '/mnt/project-files/images/temiz'
if '--out' in a: i = a.index('--out'); out = a[i + 1]; del a[i:i + 2]
kontur = '--kontur' in a
if kontur: a.remove('--kontur')
olcek = '--olcek' in a
if olcek: a.remove('--olcek')
src, C, R, names = a[0], int(a[1]), int(a[2]), a[3:]
im = Image.open(src).convert('RGB'); px = np.asarray(im).astype(np.float32); H, W = px.shape[:2]
key = np.median(np.concatenate([px[:8].reshape(-1, 3), px[-8:].reshape(-1, 3), px[:, :8].reshape(-1, 3), px[:, -8:].reshape(-1, 3)]), 0)
print('zemin', key, im.size)
hi = key > 128   # zemin renginin parlak kanalları (eflatun: R,B · yeşil: G)
# renk taşması: parlak kanalların en küçüğü − sönük kanalların en büyüğü; zeminde ~1, nesnede ~0
sp = px[..., hi].min(2) - px[..., ~hi].max(2)
k = float(key[hi].min() - key[~hi].max())
alpha = 1 - np.clip((sp / k - 0.12) / 0.6, 0, 1)
# mor/pembe nesnelerin içi delinmesin: saydamlık yalnız gerçek zemine 5 px yakınken geçerli
near = nd.binary_dilation(sp / k > 0.6, iterations=5); alpha = np.where(near, alpha, 1)
# taşma temizliği: parlak kanalları sönük kanala doğru çek (kenar halkası kalmasın)
rgb = px.copy(); ex = np.clip(sp, 0, None)[..., None] * hi
edge = near & nd.binary_dilation(alpha < 0.98, iterations=3)
rgb = np.where(edge[..., None], rgb - ex, rgb)
solid = alpha > 0.5
lab, n = nd.label(solid, structure=np.ones((3, 3)))
sz = nd.sum(solid, lab, range(1, n + 1)); com = nd.center_of_mass(solid, lab, range(1, n + 1)) if n else []
cell = {}
for i in range(n):
  if sz[i] < 0.00004 * W * H: continue
  cell.setdefault((min(R - 1, int(com[i][0] * R / H)), min(C - 1, int(com[i][1] * C / W))), []).append(i + 1)
for j, name in enumerate(names):
  ids = cell.get((j // C, j % C))
  if name == '-' : continue
  if not ids: print('BOŞ HÜCRE', name); continue
  m = nd.binary_dilation(np.isin(lab, ids), iterations=3)
  al = np.where(m, alpha, 0)
  ys, xs = np.where(al > 0.05); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
  if y0 <= 1 or x0 <= 1 or y1 >= H - 1 or x1 >= W - 1: print('KENARA DEĞİYOR', name)
  o = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al * 255]).astype(np.uint8)[y0:y1, x0:x1], 'RGBA')
  if olcek:
    if olcek is True: olcek = 512 / o.height
    o = o.resize((round(o.width * olcek), round(o.height * olcek)), Image.LANCZOS); os.makedirs(out, exist_ok=True); o.save(os.path.join(out, name + '.png'))
    print(name, o.size); continue
  S = int(max(o.size) * 1.08); c = Image.new('RGBA', (S, S)); c.paste(o, ((S - o.width) // 2, (S - o.height) // 2))
  if kontur:   # ince koyu lacivert dış kontur (#1c1440)
    t = max(3, round(S * 0.016)); A = c.getchannel('A')
    d = nd.distance_transform_edt(np.asarray(A) < 128); ring = np.clip(t + 0.5 - d, 0, 1) * 255
    b = Image.new('RGBA', c.size, (0x1c, 0x14, 0x40, 0)); b.putalpha(Image.fromarray(ring.astype(np.uint8))); c = Image.alpha_composite(b, c)
  c = c.resize((512, 512), Image.LANCZOS); os.makedirs(out, exist_ok=True); c.save(os.path.join(out, name + '.png'))
  print(name, o.size)
