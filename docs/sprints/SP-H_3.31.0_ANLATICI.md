# SP-H · 3.31.0 (build 41) · Anlatıcı: Artie Sterling
04.12.2026 · kayıt şeması değişmedi (haber "görüldü" bilgisi mevcut `chapter.flags` içinde `news:<id>`) · ses yok (ileride eklenecek).

## Kullanıcı isteği
Başlangıç hikâyesini ve yeni öğeleri kullanıcının verdiği karakter (Artie Sterling, Lojistik Koordinatörü) anlatsın; oyun ekranında az yer kaplasın; karakter oyuna optimize olsun.

## Yapılanlar
| Konu | Sonuç | Durum sözcüğü |
|---|---|---|
| Görsel optimizasyonu | Kullanıcının beyaz zeminli görselinden (896×1200 JPEG) arka plan kenardan taşma dolgusuyla çıkarıldı, kenarlar yumuşatıldı. `src/assets/narrator/`: büst 192 px **8 KB**, bel üstü 336 px **17 KB**, bulanık liman arka planı **2 KB** (WebP). Tek dosya HTML +≈56 KB. | kodda var |
| Kart tasarımı | Yüklenen kart/çerçeve görsellerinde dama deseni JPEG'e işlenmiş (gerçek saydamlık yok) → çerçeve görsel olarak gömülmedi, CSS ile yeniden yapıldı: camgöbeği parıltılı kenar, "Kargo Bölgesi · İletişim Merkezi" başlığı, palet #102C40 / #FFF5DC / #48E0CE. | tarayıcıda gözlendi |
| Tanışma (hikâye) | Ned (kodla çizilmiş SVG) kaldırıldı. Yeni şehirde 3 balonluk giriş Artie'nin iletişim kartıyla: solda bel üstü portre + liman gecesi, sağda ad/unvan, daktilo metin, ilerleme noktaları. Dar dikey ekranda portre gizlenir, yalnız küçük büst kalır. | tarayıcıda gözlendi |
| Rehber adımları | Kuruluş ve Bölüm 1 balonlarında 60 px büst (eski Ned 104×120 px idi) + koyu telsiz balonu; konuşurken sinyal ışığı yanıp söner (hareketi azalt açıkken durur). | tarayıcıda gözlendi |
| Yeni öğe haberleri | `src/sim/narratorNews.ts`: liman açılabilir (kıyı + seviye 2), hava kargo açılabilir (seviye 2), ilk gemi döndü, ilk uçak indi. Her biri **bir kez**; kuruluş ve ilk teslimat öğreticisi sırasında, panel/kart/işlem ekranı/yol çizimi açıkken beklemede. "Göster" ilgili işlem sekmesini açar. Oyunu durdurmaz. | birim test + tarayıcıda gözlendi |
| Metinler (TR/EN) | Ad/unvan, giriş satırları (`found319.hello`, `intro318.hello`, `guide.intro1`) ve 4 haber metni. | kodda var |
| Dokunma hedefleri | 896×414, 667×375, 390×844'te rehber/haber düğmelerinde 44 px altı 0; konsol hatası 0. | tarayıcıda gözlendi |

## Test
typecheck temiz · vitest **67 dosya / 461 test geçti** (yeni `tests/narrator331.test.ts`: susma koşulları, tek sefer, kayıttan sonra geri gelmeme, kıyı/seviye koşulları).
**Test kısayolu (kanıt betiği `tools/kanit/artie_shot.cjs`):** haber görüntüsü için öğretici kapatıldı ve seviye 2'ye çekildi.

## Devir kaydı
- Yeni: `src/sim/narratorNews.ts`, `src/assets/narrator/*.webp`, `tests/narrator331.test.ts`, `tools/kanit/artie_shot.cjs`, `docs/art/narrator/artie_cutout_preview.jpg`.
- Değişen: `src/ui/Guide.tsx` (Foreman → Narrator, iletişim kartı, NewsCard), `src/game/game.ts` (`newsDone`), `src/ui/toy.css`, i18n.
- Ses: karttaki hoparlör düğmesi **eklenmedi** (ses dosyası yok; olmayan özelliğin düğmesi gösterilmez). Ses gelince `Narrator`/`comms-card` içine tek düğme ve satır başına ses dosyası bağlanır.
- Açık: eski Python e2e (`tests/e2e/guide_v38.py`) Ned görünümünü varsayıyor (zaten bayat, QA-324-E2E).
