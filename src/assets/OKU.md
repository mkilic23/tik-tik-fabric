# Görseller (B7)

Bu klasöre konan PNG/WebP dosyaları oyuna otomatik takılır. Dosya adı = anahtar.

- `ic_<isim>.png` → çizilmiş ikonun yerine geçer (örn. `ic_scrap.png`, `ic_heart.png`, `ic_star.png`)
- `m_<tip>.png` → makine gövdesi (örn. `m_crank.png`, `m_press.png`)
- `tab_<sekme>.png` → alt menü ikonu (`tab_shop`, `tab_eng`, `tab_home`, `tab_map`, `tab_stats`)
- `shop_<ürün>.png` → dükkan rafındaki ürün (`shop_cool`, `shop_time`, `shop_wrench`, `shop_pack`)

Kaynak 512 px kare, şeffaf zemin. Dosya yoksa kod çizimi kullanılır, yani görseller parça parça gelebilir.
Build hepsini tek dosyaya gömer: v1.11'de yaklaşık 5 MB (gzip 3 MB). Kullanılmayan görseli buraya koyma.

Kullanıcı görselleri: `python3 tools/gorseller.py <şeffaf png klasörü>` dosyaları kırpar, küçültür (256 px, raf_* 1024 px), webp q85 yapıp buraya yazar. Dosya adı → anahtar eşlemesi betikte (MAP).
Ek anahtarlar: `ic_settings` (⚙ düğmesi), `shop_today` (Bugün ve paket kasası), `shop_cos` (görünüm kutusu), `shop_bank` (kumbara yükseltmesi), `shop_shelf` (raf: üst 140 px dikme döşenir, alt 216 px köşebent + tabla), `shop_sign` (kat levhası).
Makine görselleri ızgarada sabittir (dönmez); ısı tint ile (0xffffff → 0xff8a6a) gösterilir. SKIN görünümlerinde kod çizimi kullanılır.

## Gemini görselleri (v1.10, v1.11)
Gemini'nin magenta zeminli 3x3 sayfası `tools/sayfa.py` ile parçalara ayrılır, sonra `tools/gorseller.py`. Tam ekran arka planlar `tools/arka.py <ad>[:parlaklık]`.

- `por_<id>` portre, `body_<id>` atölyedeki eşlikçi, `frame_<id>` profil çerçevesi
- `set_*` ayar düğmeleri, `chest_closed|open|big`, `tile_cool|hot|main`, `node|node_locked|node_boss` (harita için hazır, henüz bağlı değil)
- `hud_level`, `hud_level_hard`, `hud_level_daily` (son ikisi otomatik renk çevirme), `hud_timer`
- `hud_boiler` basınç göstergesi (pencere ve baca boşluğu saydam, dolgu arkadan kodla çizilir; ölçüler Build.ts WIN / CHIM)
- `btn_round` yuvarlak düğme çerçevesi, `tile_ice` buz bloğu, `tile_rail` ray (yan yana döşenir), `train_loco|wagon` (nötr çelik, rengi kod verir), `m_wall` Yalıtım Bölmesi
- `ic_ice|train|train2|chain|candy|trophy|rustgear` ikonlar
- `bg_shop` Dükkan ve Ustalar duvarı. Bölüm görünümleri (Liman, Döküm...) dosya istemez: `src/skin.ts` makine görselini gerektiğinde boyar
- `mg_wheel`, `mg_bolt`, `mg_mold` mini oyun parçaları; `mg_press` (pres başı), `mg_blank` (banttaki metal parça), `mg_cage` + `mg_blades` (Fan kafesi ve pervanesi) `tools/minioyun.py` ile makine görsellerinden üretilir. `ic_ring`, `ic_plate` Halka ve Plaka (`scene/modart.ts` her yerde aynı çizimi kullanır), `fx_boom`, `fx_confetti`, `fx_foam` patlama bulutları (`scene/boomfx.ts`), `shop_confetti|foam|firework` patlama ürünleri, `ic_hand` öğretici el (parmak aşağı bakar, kod çevirir)
- `bg_home` atölye odası (tezgâh çizgisi yüksekliğin %63'ünde), `bg_hall_<alan>` oyun salonu, alan = AREAS sırası: 5 Çiçek Serası, 6 Saat Kulesi, 7 Buz Fabrikası, 8 Rıza'nın Eski Fabrikası, 9 Tren Garı, 10 Şeker Fabrikası, 11 Büyük Fuar (yoksa kod çizimi)
- `cell_dark`, `cell_light` ızgara plakası (koyu / açık tema), `_x` = kullanılamayan kare. Nötr gri/krem tek görsel; bölümün tonu, kenar süsü, perçini ve çerçevesi `data/areas.ts` renklerinden kodla gelir (`scene/gridart.ts`), yeni bölüm görsel istemez. `tools/plaka.py` ile üretilir.

## Canlı fabrika (ana ekran, scene/homefab.ts)
`hf_*` görselleri tek boyanmış 1080x1920 resimden kesilir: `hf_bg` arka plan, kalanı hareketli parçalar, brandalar (`hf_ortu_*`) ve Nuri'nin yerinde duran eşlikçiler (`hf_govde_*`). Elle eklenmez; `python3 tools/fabrika.py <klasör>` klasördeki `yerler.json` ile görselleri ve `data/homefab.ts` içindeki yerleri birlikte yazar. Brandaların kenarında zemin parçası var, yerinden oynatılmaz. Biri bile eksikse eski sade oda görünür.
