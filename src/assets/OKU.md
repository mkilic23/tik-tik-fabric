# Görseller (B7)

Bu klasöre konan PNG/WebP dosyaları oyuna otomatik takılır. Dosya adı = anahtar.

- `ic_<isim>.png` → çizilmiş ikonun yerine geçer (örn. `ic_scrap.png`, `ic_heart.png`, `ic_star.png`)
- `m_<tip>.png` → makine gövdesi (örn. `m_crank.png`, `m_press.png`)
- `tab_<sekme>.png` → alt menü ikonu (`tab_shop`, `tab_eng`, `tab_home`, `tab_map`, `tab_stats`)
- `shop_<ürün>.png` → dükkan rafındaki ürün (`shop_cool`, `shop_time`, `shop_wrench`, `shop_pack`)

Kaynak 512 px kare, şeffaf zemin. Dosya yoksa kod çizimi kullanılır, yani görseller parça parça gelebilir.
Toplam bütçe ≤ 2.5 MB (build tek dosyaya gömer).
