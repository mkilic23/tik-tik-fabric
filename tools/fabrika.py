# Ana ekrandaki fabrika resminin parçalarını oyuna hazırlar → src/assets/hf_*.webp + src/data/homefab.ts içindeki KUTU
# Kullanım: python3 tools/fabrika.py /mnt/project-files/tasarim/canli-fabrika/b
# Bütün koordinatlar 1080x1920'lik ana resmin pikselidir. Pres ve Basıcı'nın ön yüzü ile Krank kolu ana resimden çokgenle kesilir.
import sys, os, json
from PIL import Image, ImageDraw
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'src', 'assets')
box = {}
def save(im, key, q=86):
  p = os.path.join(OUT, f'hf_{key}.webp'); im.save(p, 'WEBP', quality=q, method=6); print(f'{key:12s} {im.size} {os.path.getsize(p)//1024} KB')
def fit(im, w, h, k=1.4):   # sahnedeki boyunun en çok k katı
  s = min(1, k * w / im.width, k * h / im.height); return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
bg = Image.open(f'{SRC}/b_arka.png').convert('RGB'); tam = Image.open(f'{SRC}/b_tam.png').convert('RGB')
save(bg, 'bg', 84)
def cut(im, pts, key):
  k = 4; xs = [p[0] for p in pts]; ys = [p[1] for p in pts]; x0, y0, x1, y1 = min(xs), min(ys), max(xs) + 1, max(ys) + 1
  m = Image.new('L', ((x1 - x0) * k, (y1 - y0) * k), 0); ImageDraw.Draw(m).polygon([((x - x0) * k, (y - y0) * k) for x, y in pts], fill=255)
  o = im.crop((x0, y0, x1, y1)).convert('RGBA'); o.putalpha(m.resize(o.size, Image.LANCZOS)); save(o, key); box[key] = [x0, y0, x1 - x0, y1 - y0]
cut(bg, [(424,792),(424,760),(432,748),(452,738),(450,658),(475,648),(491,655),(491,722),(510,714),(543,726),(543,696),(570,683),(588,690),(588,748),(601,753),(611,768),(611,858),(534,902),(478,868),(500,862),(514,852),(514,803),(506,795),(447,771),(439,773),(437,787)], 'pres_on')
cut(bg, [(374,1076),(374,1040),(378,985),(385,965),(400,950),(420,945),(445,944),(443,930),(428,918),(428,910),(440,905),(480,903),(500,908),(506,918),(500,932),(490,950),(489,965),(530,975),(552,985),(562,1010),(562,1058),(497,1092),(493,1110),(475,1122)], 'basici_on')
cut(tam, [(346,549),(344,535),(353,526),(383,495),(396,492),(400,503),(420,509),(447,517),(449,527),(440,528),(400,518),(388,511),(367,546),(357,552)], 'krank_kol')
Y = json.load(open(f'{SRC}/yerler.json'))
for n, b in Y.items():
  if n[0] == '_': continue
  im = Image.open(f'{SRC}/{n}.png').convert('RGBA'); save(fit(im, b['w'], b['h']), n); box[n] = [round(b['x'], 1), round(b['y'], 1), b['w'], b['h']]
for n, w in {'pervane': 140, 'plaka': 66, 'plaka_damga': 66, 'elmas': 30, 'parilti': 26}.items():
  im = Image.open(f'{SRC}/{n}.png').convert('RGBA'); save(fit(im, w, w, 1.6), n)
p = os.path.join(HERE, '..', 'src', 'data', 'homefab.ts')
open(p, 'w').write('// tools/fabrika.py yazar: parçaların ana resimdeki (1080x1920) yeri [x, y, genişlik, yükseklik]\nexport const BOX: Record<string, number[]> = ' + json.dumps(box, indent=2).replace('"', "'").replace('\n    ', ' ').replace('\n  ]', ']') + ';\n')
