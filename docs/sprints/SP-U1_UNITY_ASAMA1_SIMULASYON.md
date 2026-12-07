# SP-U1 · Unity taşıması — Aşama 1: simülasyon C#'a

**İstek:** "güncel oyunun herşeyini unity e aktar".
- Seçilen yol: aşamalı taşıma, Unity 6.
- Bu aşamada simülasyonun tamamı testleriyle C#'a taşındı.
- Web sürümü (3.36.0) ana sürüm olarak kalır; oyunda değişiklik yok.

## Ne yapıldı
- `unity/CargoDistrict`: Unity 6 proje iskeleti (paket listesi, `CargoDistrict.Sim` asmdef, motor referansı yok).
- `Assets/CargoDistrict/Sim`: `src/sim` altındaki 42 modül ve config C#'a taşındı (~7.900 satır).
  - TS ile aynı sonuç kuralları uygulandı: double sayılar, JS yuvarlama, kararlı sıralama, ekleme sıralı sözlük, aynı RNG çağrı sırası.
- **Kayıt biçimi ortak.**
  - Web kaydı Unity'de, Unity kaydı web'de açılabilir: alan adları, FNV-1a özet ve v15 zarfı aynı.
  - JSON sayıları `JSON.stringify` ile aynı yazılır.
- `unity/dotnet`: aynı `.cs` dosyalarını .NET ile derleyip test eden proje.
- `tests/unity/parity.dump.test.ts`:
  - TS çıktısını üretir;
  - yalnız `CD_PARITY_OUT` tanımlıyken çalışır, normal test koşusunda atlanır.
- Ayrıntılı modül listesi ve bilinen farklar: `unity/PORT_STATUS.md`.

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 07.12.2026 · web 3.36.0 (değişmedi) · Unity aşama 1 · kayıt biçimi v15 (değişmedi) |
| İstek | Güncel oyunun tamamını Unity'ye aktar. Aşama 1: proje iskeleti ve tüm simülasyon, testleriyle. |
| Uygulanan roller | orchestrator → geliştirici → test → reality-checker. Ayrı ajan çalıştırılmadı; roller sırayla uygulandı. |
| Değişen dosyalar | `unity/CargoDistrict/**` (Sim/*.cs, Config/*.cs, asmdef, manifest) · `unity/dotnet/**` (csproj, sln, Tests/*.cs) · `unity/PORT_STATUS.md` · `tests/unity/parity.dump.test.ts` · bu belge |
| Gerçekten çalıştırılan testler | `dotnet build Sim` → 0 hata, 0 uyarı. `CD_PARITY_OUT=… dotnet test` → 5/5 geçti: RNG, 24 dünya, 4 senaryoda 52 kontrol noktası, TS kaydını C#'ta açıp sürdürme, kayıt gidiş-dönüş, sayı biçimi. `npx tsc --noEmit` → temiz. `npx vitest run` → 70 dosya / 488 test geçti, 1 dosya (parity dökümü) atlandı. |
| Çalıştırılmayanlar | Unity Editor'de derleme (bu ortamda Unity yok). Hatlar, hava, liman, tarla, girişim, kredi, sipariş, çevrimdışı gelir, sakinler, şehir düzenlemesi, görünümler, v1–v14 kayıt geçişleri ve kuruluş akışı için TS↔C# karşılaştırması: bu modüller yalnız derleniyor, davranışları karşılaştırılmadı. |
| Test kısayolları | Karşılaştırma botu her 5 oyun saniyesinde bir bakar. Arayüz yok; işlemleri doğrudan simülasyon fonksiyonlarıyla yapar. Kayıt tarihi sabit (`new Date(0)`). |
| Durum | kodda var · .NET'te TS ile karşılaştırmalı test edildi · Unity'de derlenmedi · cihazda doğrulanmadı |
| Açık riskler | Unity 6 derleyicisinin C# 9 desteğinde fark çıkabilir. `Math.sin`/`atan2` gibi işlevler V8 ile .NET arasında son bitte ayrışabilir; test edilen senaryolarda ayrışma görülmedi. Kapsanmayan modüllerde gizli farklar olabilir. |
| Sonraki iş | Kapsanmayan akışlar için bot senaryoları. Ardından aşama 2: harita, bina ve araç görüntüsü, kamera ve dokunmatik kontroller. |

## Ek: eksik karşılaştırma testleri tamamlandı

**İstek:** "ilk adımın eksik karşılaştırma testlerini bitirelim".

**Eklenen testler**
- **İşlem kaydı ve oynatma.**
  - TS senaryosu, botun dokunmadığı modüllerde işlem yapar ve her işlemi adım numarasıyla kaydeder.
  - C# aynı işlemleri aynı adımda oynatır.
  - Hem işlem sonuçları hem oyun durumu karşılaştırılır.
- **Eski ve bozuk kayıtlar.** 2 tohum × 22 dosya.

Ayrıntılar `unity/PORT_STATUS.md` içinde.

### Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 07.12.2026 · web 3.36.0 (değişmedi) · Unity aşama 1 · kayıt biçimi v15 (değişmedi) |
| İstek | Aşama 1'in eksik TS↔C# karşılaştırma testlerini bitir. |
| Uygulanan roller | geliştirici → test → reality-checker. Ayrı ajan çalıştırılmadı. |
| Değişen dosyalar | `tests/unity/parity.dump.test.ts` (işlem ve kayıt dökümleri) · `unity/dotnet/Tests/SimOpsParityTests.cs` (yeni) · `unity/PORT_STATUS.md` · bu belge. Simülasyon C# kodu değişmedi. |
| Gerçekten çalıştırılan testler | `CD_PARITY_OUT=… npx vitest run tests/unity` → dökümler üretildi. `CD_PARITY_OUT=… dotnet test` → 7/7 geçti. Kasıtlı hata denemesi: gemi geliri +1 → `ModuleOps` kontrol 5'te yakaladı; v13 katsayısı → `LegacyAndBroken` yakaladı; ikisi de geri alındı ve testler yeniden geçti. `npx tsc --noEmit` → temiz. `npx vitest run` → 70 dosya / 488 test geçti, 4 test (dökümler) atlandı. |
| Çalıştırılmayanlar | Unity Editor'de derleme (Unity yok). ESLint (depoda ESLint 9 yapılandırması yok). |
| Test kısayolları | Fikstürler TS'de kayıtlı `set` işlemleriyle, iki dilde aynı uygulanır: kasa 200.000, seviye 3, havacılık rütbesi 1. Depoya stok yazılır: raw_food 60 (5. sn), goods 40 (760. sn), materials 200 (her 120 sn). Kuruluşta depo yeri öneriden, yol en kısa yoldan seçilir. Dekor sahiplik kontrolü atlanır (tüm ürünler sahipli). |
| Durum | kodda var · .NET'te TS ile karşılaştırmalı test edildi · Unity'de derlenmedi · cihazda doğrulanmadı |
| Açık riskler | Konut yükseltmesinin başarılı yolu, pozitif çevrimdışı gelir, iflas ve kurtarma kredisi karşılaştırılmadı. Unity 6 derleyici farkları. |
| Sonraki iş | Aşama 2: Unity'de harita, bina, araç görüntüsü, kamera ve dokunmatik. |
