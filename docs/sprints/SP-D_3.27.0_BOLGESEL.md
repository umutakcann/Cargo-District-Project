# SP-D · 3.27.0 (build 37) · Aşama D — Bölgesel lojistik
03.12.2026 · kayıt şeması değişmedi · temel: 3.26.0 (C)

## Çıkış ölçütü ve sonuç
"En az bir kara hattı ve bir aktarmalı sevkiyat normal kurallarla tamamlanır."
- **Kara hattı:** 3.23.0'dan gelen dağıtım hattı (`createLine`) kuruluş şehrinde en az bir sefer tamamlıyor — `tests/founding319.test.ts › one starter van builds and supplies a home and market, then runs the default distribution line` (bu turda yeniden geçti).
- **Aktarmalı sevkiyat (kara → depo → hava):** yeni `tests/regional327.test.ts` — oyunun kendi üreticisinden depoya normal sözleşme kamyonla taşınır ve ödenir; aynı ürün depodan uçağa verilir; bağlantı bedeli ve uçuş ücreti bir kez, gelir bir kez; **uçuş ortasında kaydet/yükle** ve teslim sonrası yeniden yükle ikinci ödeme üretmez. 2 seed.

## Oyuncu eskiden ne yapamıyordu → şimdi ne yapabiliyor → nereden dener?
| Eskiden | Şimdi | Nereden |
|---|---|---|
| Uçakla göndermenin kamyona göre iyi olup olmadığını görmenin yolu yoktu | **"Hava mı, kara mı?"** kartı: uçak (20 birim, net, birim başı, süre) ile bu depodan aynı ürün için açık en iyi kara sözleşmesi (sahip olunan araçla `estimate` gideri) yan yana; iyi olan vurgulanır. Kara alıcısı yoksa "yok" yazar, gelir uydurulmaz | Depo → Operasyon → Hava kargo |
| Kıyıdaki iskele liman gibi görünüyor ama işlevi belirsizdi | Kıyı şehrinde açıkça: "Liman: iskele şimdilik görsel. Gemi seferi ve gelir bu sürümde yok." | Aynı kart |

## Kabul tablosu
| Madde | Uygulandı | Otomatik test | Tarayıcıda gözlendi | Fiziksel cihaz | Ertelendi |
|---|---|---|---|---|---|
| Kara hattı sefer tamamlar | mevcut (3.23) | ✔ | — | ✘ | — |
| Kara→depo→hava aktarması, tek ödeme, ara kayıt | ✔ | ✔ | — | ✘ | — |
| Hava/kara karar kartı, kara alıcısı yoksa uydurma yok | ✔ | ✔ | ✔ D1 | ✘ | — |
| Liman zinciri (kamyon → rıhtım deposu → gemi) | ✘ | — | — | ✘ | **Ertelendi** — iskele görsel, satılabilir/açık özellik gibi sunulmuyor |

## Test
typecheck temiz · vitest **63 dosya / 451 test geçti** · build 3.27.0 (37) · tarayıcı `tools/kanit/air_shot.cjs` 0 sayfa hatası.
**Fikstür (açıkça):** aktarma testinde seviye 2 kilidi açıldı ve uçuşa yetecek stok 20'ye tamamlandı (kasaya para eklenmedi). Tarayıcıda yol ucu `toolTap`, operasyon ekranı `openOperations` ile açıldı.

## Riskler
- Uçak geliri sabit çarpanla hesaplanır (3.23 kuralı); karar kartı bunu değiştirmez, yalnız gösterir.
- Liman zinciri yok; brief'in deniz ayağı ertelendi. İlk çalışan rota hava.

## Devir kaydı
Roller sırayla tek oturumda. Kalan: **Aşama E · Atmosfer** — aynı sahnenin gün/gece ve düşük/yüksek kalite örnekleri; duraklatma ve ses kontrolü.
