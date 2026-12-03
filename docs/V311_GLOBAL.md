# 3.11c Global kimlik: Türkiye'ye özgü isimler ve ₺ kaldırıldı (09.11.2026)

**İstek:** "Amca, teyze olmasın; oyun Türk yapımı olduğunu belli etmesin, global'e hitap etsin. Her şey dahil, Türkçe karakter kullanma. Para birimi her dilde $."

**Sırayla uygulanan roller:** Tasarımcı → Geliştirici → Test.

## Ne değişti

**Müşteri karakterleri.** Kayıt uyumu için iç kimlikler (`ayse`, `kemal`, `zeynep`) aynı kaldı; oyuncu bu kimlikleri hiç görmüyor.

| Eski | Yeni | Görev |
|---|---|---|
| Ayşe Teyze / Auntie Ayşe | **Rosa** | Köşe dükkânının sahibi |
| Kemal Usta / Master Kemal | **Marco** | Gıda atölyesinin şefi |
| Zeynep Hanım / Ms. Zeynep | **Nora** | AVM mağaza müdürü |

- Türkiye'ye özgü sözler, yerel bir tat taşımayan yeni sözlerle değiştirildi:
  - "evladım"
  - "çayım demli"
  - "sesi kısık horoz"
  - "bayram yeri"
- Rosa'nın portresindeki başörtüsü kaldırıldı, yerine topuz saç kondu (`bun` aksesuarı).

**Rehber.** Necmi Usta artık **Ned**; iki dilde de aynı ad. Kask ve bıyık görünümü aynı kaldı.

**Yer adları:**

| Eski | Yeni (İngilizce) | Yeni (Türkçe) |
|---|---|---|
| Yeşilova | Greenvale Farm | Greenvale Çiftliği |
| Akdere | Clearbrook Food Works | Clearbrook Gıda Atölyesi |
| Akdere (gelişim adı) | Clearbrook Production Plant | Clearbrook Üretim Tesisi |
| Demirhan | Ironwood Factory | Ironwood Fabrikası |
| Kordon | Seafront Hotel | Seafront Otel |

- Bu adların geçtiği öğretici, hedef ve kilit açma metinleri de güncellendi.
- Tarif eden adlar zaten her dilde çevriliydi; değişmedi: Merkez Depo / Central Depot, Liman AVM / Harbor Mall, Nehir Mahallesi / River Quarter.

**Para birimi: her dilde $.**
- `money()` ve `signed()` işlevleri `$` gösteriyor.
- Değişen yerler: haritada uçan para yazıları, geri dönüşüm yazısı, Türkçe ve İngilizce metinlerdeki 28'er `₺`.
- Sayı biçimi dile göre kalıyor: Türkçede `$8.000`, İngilizcede `$8,000`.
- Mağaza fiyatları zaten bu işlevden geçmiyor; satın alma fiyatları mağazanın kendi yerel fiyatıyla gösteriliyor.

**Dil seçimi.** Zaten cihaz diline göre seçiliyordu: Türkçe dışındaki her cihazda İngilizce açılıyor. Değiştirilmedi.

## Eski kayıtlar

Bina adları kayıtta metin olarak değil anahtar olarak tutuluyor (`place.farm` gibi). Bu yüzden eski kayıtlar açıldığında yeni adlar kendiliğinden görünüyor.

1.0 sürümünden kalan, adı düz metin olarak tutulan eski kayıtlar yine eski Türkçe adlardan çevriliyor; bu yüzden `save.ts` içindeki o eşleme tablosu bilerek bırakıldı.

## Testler

**Birim testleri (Vitest): 370/370.** Değişen yerler:
- `chapter.test`: yalnız ekrana yazdırılan rapor.

**E2E** (Chromium + SwiftShader, 844×390; gerçek cihaz değildir):

| Test | Değişen |
|---|---|
| `v310` | teşekkür baloncuğunda "Rosa" aranıyor |
| `bolum1_success` | görev ödülünde "$300" aranıyor |
| `collections_v19` | sahte fiyat denetimi `$` için yapılıyor |
| `guide_v38` | yalnız açıklama satırı |

Sonuçlar:

| Test | Sonuç |
|---|---|
| `v310` | 50/50 |
| `guide_v38` | 24/24 |
| `bolum1_success` | 63/63 |
| `collections_v19` | 24/24 |

## Unity

Unity sürümü bu değişiklikleri **almadı**. Unity'deki metin listesi (`Resources/Dil`) ve `₺` kullanan kodlar aynı şekilde güncellenmeli.

## DEVİR_KAYDI #14

Commit: `3.11c global identity`.

Sonraki adımlar:
- Aynı değişiklikleri Unity'ye taşımak.
- Mağaza metinleri ve ekran görüntülerini yeniden üretmek; eski görüntülerde ₺ ve eski adlar var.
