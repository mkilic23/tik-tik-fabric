# DEVIR – Tık Tık Fabric (2026-12-16)

## 1. Hedef
Telefon için ücretsiz (ileride ücretliye çevrilebilir) bir fabrika oyunu: oyuncu makineleri ızgaraya yerleştirir, makineler ~1 sn'lik dokunma mini oyunlarıyla çalışır, kazan basıncı patlamadan hedef üretime ulaşılır. Phaser 3.80 + TypeScript + Vite, repo `mkilic23/tik-tik-fabric`. Claude kodlar, kullanıcı (Türkçe yazar, "repo" der) telefonda dener. Şu anki büyük hedef: kod çizimi yerine kullanıcının Gemini görselleriyle profesyonel görünüm; sonra 30 levelden 1000 levele çıkacak altyapı.

## 2. Gelinen nokta
- Son commit: `52103b1` (v1.07, makineler çalışırken hareket eder). Branch `claude/project-thread-2iqqvr`, `origin/main` ile aynı yerde. Çalışma ağacı temizdi.
- Bitenler: 30 level / 3 bölge, can sistemi, Günlük Vardiya, dükkan rafı, eşlikçi karakter, erişilebilirlik, Sade Tasarım v2, Çerçeveli Arayüz (01-05 spec'leri), kullanıcı görselleri (v1.03-1.06), makine hareketi (v1.07). Tasarım ajanı v1.07'yi onayladı.
- Yarım/bekleyen: 05 spec'inin B kısmı (makine parça görselleri `m_<tip>_body` + `m_<tip>_part`) kullanıcının görselleri gelince takılacak. `tasarim/gemini-gorseller.md` içinde 19 ✅, 101 ⬜ görsel var (ikonlar, krom/festival makineler, dükkan ürünleri vb.).
- 2026-12-01'den beri repoda yeni commit yok, `images/` klasörüne yeni görsel gelmemiş.

## 3. İlgili dosyalar
- `src/scene/Build.ts` – oyun sahnesi (kurulum + koşu), ana döngü.
- `src/scene/Menu.ts` – Atölye/Harita/Dükkan/Ustalar/Rekorlar, üst bar, Level penceresi.
- `src/scene/motion.ts` – makine hareket döngüsü (ANIM tablosu `src/data/machines.ts`).
- `src/scene/shelf.ts` – dükkan rafı. `src/data/rewards.ts` – sandık, kozmetik, fiyatlar.
- `src/draw.ts` – makine çizimi (görsel sırası: `m_tip_skin` → `m_tip` → kod çizimi).
- `src/assets.ts` + `src/assets/*.webp` – görseller; `tools/gorseller.py` kaynak PNG → webp (MAP burada).
- `src/ui.ts`, `src/theme.ts`, `src/alert.ts` – ortak arayüz parçaları, FS/PAL/FRAME token'ları, uyarı kartı.
- `src/data/levels.ts` – level tanımları; `tools/kalibre.cjs` – bot ile hedef kalibrasyonu.
- `/mnt/project-files/images/` ham Gemini JPEG'leri → `images/temiz-arkaplan.py` → `images/temiz/` şeffaf PNG.
- `/mnt/project-files/tasarim/` spec'ler (özellikle `cerceveli-arayuz/`, `gemini-gorseller.md`); `tasarim-belgesi.md` GDD; `yol-haritasi.md`.
- Önizleme: https://claude.ai/artifact/VaZPrMKMZA3yKajz1FHHFw (`npm run build` sonrası `dist/index.html` ile yeniden yayınlanır). Pages: https://mkilic23.github.io/tik-tik-fabric/

## 4. Ne değişti
- Bu oturumda kod değişmedi; yalnızca bu devir dosyası yazıldı (repo kökü + `/mnt/project-files/DEVIR.md`).
- Son kod değişikliği (v1.07, 52103b1): `motion.ts` tek döngü hareket, hız = `speedOf`, FPS koruması (2 sn <45 FPS → en yakın 6 makine), Ayarlar'da 4. anahtar "Az hareket" (`SET.motion`), `gorseller.py` body/part eşlemesi.

## 5. Başarısız olanlar ve nedeni
(Proje notlarından ve kullanıcı kararlarından; hepsi daha önce denenip reddedildi.)
- ❌ BAŞARISIZ: Haritada sürekli dönen tween/hareketli süsler. Neden: telefonda takılma. Harita statik, RenderTexture parçaları. Tekrar deneme.
- ❌ BAŞARISIZ: Başlat'tan önce tahmin çubuğu ("yetişir mi" göstergesi). Neden: kullanıcı gerilimi öldürdüğü için kaldırttı (v0.70). Tekrar deneme.
- ❌ BAŞARISIZ: Atölye Level düğmesinde süre/hedef alt satırı. Neden: kullanıcı tek satır "Level N" istedi (v0.93). Tekrar deneme.
- ❌ BAŞARISIZ: Üst barı iki satır yapmak. Neden: kullanıcı kararı tek satır, sayılar kesilmeden. Tekrar deneme.
- ❌ BAŞARISIZ: Kısa ekranda Atölye yan makinelerini gizlemek. Neden: kullanıcı her ekranda görünsün dedi (v0.97). Tekrar deneme.
- ❌ BAŞARISIZ: Kod çizimi ikon/makine sanatıyla yetinmek. Neden: kullanıcı yeterince iyi bulmadı; görseller Gemini'den gelir, `gorseller.py` ile girer. Yeni kod çizimi sanatına yatırım yapma.
- ❌ BAŞARISIZ: Phaser container'da `setPosition()` sonrası `.w` okumak. Neden: `.w` sıfırlanıyor; `ui.pill` için `k.pw` kullan. Tekrar deneme.
- ❌ BAŞARISIZ: Headless Playwright testlerinde `delayedCall`'ı beklemek. Neden: oyun saati ~8 kat yavaş; bölgelere doğrudan dokun.
- ❌ BAŞARISIZ: Kalibrasyon/test çıktısını `/tmp` altında saklamak. Neden: konteyner yeniden başlayınca silindi (kal7.txt kayboldu). Kalıcı şeyi `/mnt/project-files/` altına yaz.
- ❌ BAŞARISIZ: Uzak branch'e fetch/rebase etmeden push. Neden: kullanıcı hikâye metinlerini GitHub'da doğrudan düzenliyor. Önce `git fetch` + merge.

## 6. Sıradaki adım
1. `cd tik-tik-fabric && git fetch origin && git log --oneline -3 origin/main` ile 52103b1'den sonra kullanıcının commit'i var mı bak; `ls -lt /mnt/project-files/images/ | head` ile yeni görsel gelmiş mi kontrol et.
2. Yeni görsel varsa: `python3 /mnt/project-files/images/temiz-arkaplan.py` → `images/temiz/`, sonra `python3 tools/gorseller.py`, `npm run build`, ekran görüntüsünü tasarım ajanı thread'ine gönder, onay bekle, `gemini-gorseller.md`'de ✅ işaretle.
3. Parça görselleri (body/part) geldiyse 05 spec B kısmını doğrula (sadece parça oynar, tint ikisine de) ve tasarım ajanına video gönder.
4. Görsel bekleniyorsa: 1000 level planının 1. görevine geç (`arastirma/1000-level-plani.md`: analitik, headless sim, JSON level paketleri, üretici+bot, 20 levellik pencereli harita). Önce kullanıcıya/koordinatöre tasarım düzeltmelerinin bittiğini teyit ettir.
5. Her değişiklikte: inceleme thread'i her değişikliği görür, görsel/arayüz değişikliği önce tasarım ajanına gider; build sonrası önizleme artifact'ını yeniden yayınla.
