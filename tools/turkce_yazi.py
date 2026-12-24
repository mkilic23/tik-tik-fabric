"""Fredoka'da olmayan ş Ş ğ Ğ İ harflerini Fredoka'nın kendi parçalarından üretir (OFL).
python3 turkce_ek.py Fredoka[wdth,wght].ttf çıktıKlasörü  ->  fredoka-tr-500.woff2, fredoka-tr-700.woff2"""
import sys, copy
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools import subset
src, out = sys.argv[1:3]
for w in (500, 700):
    f = instantiateVariableFont(TTFont(src), {'wght': w, 'wdth': 100}); gs = f.getGlyphSet()
    def kutu(n):
        b = BoundsPen(gs); gs[n].draw(b); return b.bounds
    def ciz(pen, n, dx=0, dy=0):
        r = DecomposingRecordingPen(gs); gs[n].draw(r); r.replay(TransformPen(pen, (1, 0, 0, 1, dx, dy)))
    orta = lambda b: (b[0] + b[2]) / 2
    cc, ce, ii = kutu('ccedilla'), kutu('cedilla'), kutu('i')
    c = kutu('c'); br, da = kutu('breve'), kutu('dotaccent')
    yeni = {}
    def yap(ad, taban, isaret, dx, dy):
        p = TTGlyphPen(None); ciz(p, taban); ciz(p, isaret, round(dx), round(dy)); yeni[ad] = (p.glyph(), f['hmtx'][taban])
    x = kutu('x')[3]; bosluk = kutu('dieresis')[1]
    for ad, t in (('scedilla', 's'), ('Scedilla', 'S')):
        b = kutu(t); yap(ad, t, 'cedilla', orta(b) - orta(ce), cc[1] - ce[1] + (b[1] - c[1]))
    ust = kutu('odieresis')[3] - (kutu('dieresis')[3] - kutu('dieresis')[1])   # küçük harfte işaretin tabanı
    buyuk = kutu('Odieresis')[3] - (kutu('dieresis')[3] - kutu('dieresis')[1])
    for ad, t, i, y in (('gbreve', 'g', 'breve', ust), ('Gbreve', 'G', 'breve', buyuk), ('Idotaccent', 'I', 'dotaccent', buyuk)):
        b, m = kutu(t), kutu(i); yap(ad, t, i, orta(b) - orta(m), y - m[1])
    for ad, (g, h) in yeni.items():
        f['glyf'][ad] = g; f['hmtx'][ad] = h
    f.setGlyphOrder(f['glyf'].glyphOrder)
    kod = {0x15f: 'scedilla', 0x15e: 'Scedilla', 0x11f: 'gbreve', 0x11e: 'Gbreve', 0x130: 'Idotaccent'}
    for t in f['cmap'].tables:
        if t.isUnicode(): t.cmap.update(kod)
    for n in f['name'].names:
        if n.nameID in (1, 3, 4, 6, 16): n.string = 'FredokaTR-%d' % w
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = []; o.name_IDs = ['*']
    s = subset.Subsetter(o); s.populate(unicodes=list(kod)); s.subset(f); subset.save_font(f, f'{out}/fredoka-tr-{w}.woff2', o)
