#!/usr/bin/env python3
"""Uygulama (ana ekran) ikonları: temiz/ görselinden tam dolu kare ikon üretir (tasarım ajanı, 2026-12-22).
python3 tools/ikon.py <temiz klasörü> <çıktı klasörü>
icon-180/192/512: iOS ve genel. icon-maskable-512: Android'in yuvarlak kesimi için küçük çizim."""
import math, sys
from PIL import Image, ImageDraw, ImageFilter

S = 1024
IC, DIS, GOLGE = (0x7a, 0x52, 0xd0), (0x4a, 0x2c, 0x9a), (30, 14, 70)


def zemin():
    """Ortası açık mor gradyan + çok soluk ışınlar; köşeler dolu (yuvarlamayı telefon yapar)."""
    k = S // 4
    m = Image.radial_gradient('L').resize((int(k * 1.5),) * 2).crop((k // 4, k // 4, k // 4 + k, k // 4 + k))
    bg = Image.composite(Image.new('RGB', (k, k), DIS), Image.new('RGB', (k, k), IC), m).resize((S, S), Image.BICUBIC)
    r = Image.new('L', (S, S), 0)
    d = ImageDraw.Draw(r)
    for i in range(12):
        a = math.radians(i * 30 - 7.5)
        b = a + math.radians(15)
        d.polygon([(S / 2, S / 2)] + [(S / 2 + math.cos(t) * S, S / 2 + math.sin(t) * S) for t in (a, b)], fill=11)
    bg.paste((255, 255, 255), (0, 0), r)
    return bg


def uret(temiz, boy):
    """boy: kazanın (buhar dahil) yüksekliği, karenin oranı olarak; merkezin %2 altında durur."""
    bg = zemin()
    im = Image.open(f'{temiz}/portre_kazan.png').convert('RGBA')
    im = im.crop(im.getbbox())
    o = S * boy / im.height
    im = im.resize((round(im.width * o), round(im.height * o)), Image.LANCZOS)
    x, y = round((S - im.width) / 2), round((S - im.height) / 2 + S * 0.02)
    alt, w = y + im.height, im.width * 0.8
    g = Image.new('L', (S, S), 0)
    ImageDraw.Draw(g).ellipse((S / 2 - w / 2, alt - S * 0.045, S / 2 + w / 2, alt + S * 0.03), fill=round(255 * 0.35))
    bg.paste(GOLGE, (0, 0), g.resize((S // 4,) * 2).filter(ImageFilter.GaussianBlur(3)).resize((S, S)))
    bg.paste(im, (x, y), im)
    return bg


if __name__ == '__main__':
    temiz, cikti = sys.argv[1], sys.argv[2]
    im = uret(temiz, 0.76)
    for n in (180, 192, 512):
        im.resize((n, n), Image.LANCZOS).save(f'{cikti}/icon-{n}.png', optimize=True)
    uret(temiz, 0.66).resize((512, 512), Image.LANCZOS).save(f'{cikti}/icon-maskable-512.png', optimize=True)
