# Görseller (B7)

Bu klasöre konan PNG/WebP dosyaları oyuna otomatik takılır. Dosya adı = anahtar.

- `ic_<isim>.png` → çizilmiş ikonun yerine geçer (örn. `ic_scrap.png`, `ic_heart.png`, `ic_star.png`)
- `m_<tip>.png` → makine gövdesi (örn. `m_crank.png`, `m_press.png`)
- `tab_<sekme>.png` → alt menü ikonu (`tab_shop`, `tab_eng`, `tab_home`, `tab_map`, `tab_stats`)
- `shop_<ürün>.png` → dükkan rafındaki ürün (`shop_cool`, `shop_time`, `shop_wrench`, `shop_pack`)

Kaynak 512 px kare, şeffaf zemin. Dosya yoksa kod çizimi kullanılır, yani görseller parça parça gelebilir.
Toplam bütçe ≤ 1.2 MB (build tek dosyaya gömer).

Kullanıcı görselleri: `python3 tools/gorseller.py <şeffaf png klasörü>` dosyaları kırpar, küçültür (256 px, raf_* 1024 px), webp q85 yapıp buraya yazar. Dosya adı → anahtar eşlemesi betikte (MAP).
Ek anahtarlar: `ic_settings` (⚙ düğmesi), `shop_today` (Bugün ve paket kasası), `shop_cos` (görünüm kutusu), `shop_bank` (kumbara yükseltmesi), `shop_shelf` (raf: üst 140 px dikme döşenir, alt 216 px köşebent + tabla), `shop_sign` (kat levhası).
Makine görselleri ızgarada sabittir (dönmez); ısı tint ile (0xffffff → 0xff8a6a) gösterilir. SKIN görünümlerinde kod çizimi kullanılır.
