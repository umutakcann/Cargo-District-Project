# Unity taşıma durumu (aşamalı)

Hedef: Unity 6 (6000.x), URP. Simülasyon motordan bağımsız C# (`Assets/CargoDistrict/Sim`, asmdef `noEngineReferences`).
Aynı `.cs` dosyaları `unity/dotnet/Sim` (.NET Standard 2.1, C# 9) ile burada derlenir ve TS çıktısıyla karşılaştırılır.

## Kurallar (TS ile birebir sonuç için)
- Tüm sayılar `double` (JS number). Yuvarlama `Js.Round` (C# `Math.Round` değil). `|0`, `>>>0` → `Js.ToInt32` / `Js.ToUint32`, `Math.imul` → `Js.Imul`.
- JS nesne anahtar sırası gereken yerde `JsMap<T>` (ekleme sırası; tamsayı anahtarlar önce).
- `Array.sort` kararlıdır → `Js.StableSortBy` (C# `List.Sort` kararsız).
- Rastgele çağrı sırası aynı kalmalı (argümanlar soldan sağa değerlendirilir; C# de öyle).
- JSON alan adları TS ile aynı (camelCase) → kayıtlar iki sürüm arasında taşınabilir (`SimJson`).
- Birleşim türleri dizge (`"farm"`, `"to_pickup"` …).

## Karşılaştırma testi
```
CD_PARITY_OUT=/tmp/parity npx vitest run tests/unity      # depo kökünde: TS çıktısı
cd unity/dotnet && CD_PARITY_OUT=/tmp/parity dotnet test  # C# karşılaştırma
```

## Modüller
Aşama 1 (simülasyon) tamamlandı: `src/sim/*.ts` içindeki 42 modülün tamamı ve iki config dosyası C#'a taşındı (yaklaşık 7.900 satır).

| TS | C# |
|---|---|
| config/balance.ts, config/city.ts | Config/Balance.cs, Config/CityConfig.cs, Config/Cosmetics.cs |
| rng, types, decor, world | Rng.cs, Types.cs, Decor.cs, World.cs |
| sim.ts | Sim.cs (`SAVE_VERSION` 15) |
| save.ts | Save.cs (zarf, FNV-1a özet, v1→v15 geçişleri, onarım) |
| pathfinding, traffic, growth, economy, goals | aynı adlı .cs |
| contracts, fleet, city, build + depotControl | Contracts.cs, Fleet.cs, City.cs, DepotOps.cs |
| services, upgrade, depotWorks, lines, backhaul | aynı adlı .cs |
| logistics, port, fields, founding, chapter, freeplay | aynı adlı .cs |
| identity, ventures, looks, offline, orders, loan | aynı adlı .cs |
| residents, neighborhood + cityLife, cityEdits | Residents.cs, Neighborhood.cs, CityEditsOps.cs |
| receipt, deliveryIntro, alerts, narratorNews, journey | Views.cs |

## Doğrulama (bu ortamda .NET 8 ile çalıştırıldı)
| Test | Kapsam | Sonuç |
|---|---|---|
| `RngTests` | Mulberry32 dizisi | TS ile bit düzeyinde aynı |
| `WorldParityTests` | 4 tohum × 6 düzen: harita, dekor, binalar | aynı |
| `SimParityTests.BotPlaythrough…` | 4 senaryo (klasik 2, küçük başlangıç 2). Aynı deterministik bot iki dilde 4 oyun günü oynar. Her 240 sn'de tam durum karşılaştırılır (13 nokta). 3. günün sonunda TS kaydı C#'ta açılır ve devam edilir. | 52 noktanın hepsi aynı · onarım listeleri aynı |
| `SimParityTests.Save_RoundTrip…` | kaydet → aç → kaydet → aç değişmez; bozuk özet, bozuk JSON, ileri sürüm reddedilir | geçti |
| `JsNumberFormatting…` | JSON sayı biçimi JSON.stringify ile aynı | geçti |
| `SimOpsParityTests.ModuleOps…` | 4 senaryo: klasik, küçük başlangıç, kuruluş (düzen 6) ×2. TS senaryosu ~900 işlemi adım numarasıyla kaydeder, C# aynı adımda oynatır. Her işlemin sonucu ve 13 noktada tam durum karşılaştırılır; TS kaydından devam da test edilir. | hepsi aynı |
| `SimOpsParityTests.LegacyAndBrokenSaves…` | 2 tohum × 22 kayıt: v1–v14 geçişleri, v15, onarım gerektiren kayıt, değiştirilmiş özet, ileri sürüm, yarım dosya, bozuk şekil, yolsuz araç, v13+düzen 5. Açılış sonucu, onarım listesi, açılan durum ve 360 sn sonrası karşılaştırılır. | hepsi aynı |

**İşlem senaryosunun kapsadığı akışlar** (başarılı yolları da dahil):
- kuruluş: depo ve yol;
- hava bağlantısı, uçuş, hava rotası (kur/durdur);
- liman: açma, rıhtıma aktarma, gemi seferi;
- tarla ekimi ve hasat;
- dağıtım hattı (dönüş yüküyle), kapatma/açma;
- kredi alma/ödeme;
- günlük siparişler ve ödülleri;
- girişim başlatma/ödül, araştırma;
- sakinlerin hoş geldin ziyaretleri;
- şehir düzenlemesi (stil/kaldır/geri getir), dekor;
- parsel satın alma, geri alma (undo).

**Testin hata yakaladığı doğrulandı.** C# koduna geçici olarak iki kasıtlı hata eklendi:
- gemi gelirine +1;
- v13 geçişinde katsayı değişikliği.

Her ikisi de ilgili testte yakalandı, sonra geri alındı.

**Hâlâ karşılaştırılmayanlar:**
- Konut yükseltmesinin başarılı yolu. Hizmet koşulları senaryoda sağlanmadı; yalnız reddedilen yol test edildi.
- Çevrimdışı gelirin pozitif tutarlı yolu. Bu senaryoda tutar 0 çıktı.
- Klasik ve küçük haritada dekor yerleştirme. Uygun yer bulunamadı; kuruluş haritalarında test edildi.
- İflas ve kurtarma kredisi.

## Bilinen farklar / kurallar
- **Infinity.** TS'de `JSON.stringify` Infinity'yi `null` yazar. C# bunu `double` alanlara `+Infinity` olarak geri okur ve yine `null` yazar. Etkilenen alan: iç sevkiyatların `expiresAt` değeri. Bu sözleşmeler açık durumda olmadığından son kullanma kuralı onlara uygulanmaz.
- **Kayıt özeti.** Özet, kayıt dosyasındaki ham `state` metni üzerinden hesaplanır.
  - `serialize` ile yazılan dosyada bu metin `JSON.stringify` çıktısıyla aynıdır.
  - Elle yeniden biçimlenmiş (girintili) bir dosyada C# önce yeniden biçimlendirip dener; sayı yazımı farklıysa özet tutmayabilir. TS böyle bir dosyayı kabul eder.
- **Sayı yazımı.** Sayılar `Js.NumberToString` ile yazılır. En kısa basamak dizisi 15→17 hassasiyet denenerek bulunur. Bu, JS'nin en kısa gösterimiyle çok nadir durumlarda son basamakta ayrışabilir; değer yine aynı double'a döner.
- **Unity'de derleme.** Kod Unity Editor'de henüz derlenmedi; bu ortamda Unity yok. Yalnız .NET Standard 2.1 / C# 9 ile derlendi.
  - Bu ortamda derlenebilmesi Unity 6'nın da derleyeceğinin kanıtı sayılmamalı.
  - `init`, `record` ve `with` kullanılmadı.

## Unity'de açma
1. Unity Hub → Add → `unity/CargoDistrict`. Unity 6 (6000.x) seçin. `ProjectSettings/` ilk açılışta oluşur; depoda yoktur, çünkü sürüm numarası uydurulmadı.
2. Paketler `Packages/manifest.json` içinden gelir: Newtonsoft JSON, URP, Test Framework.
3. Simülasyon `CargoDistrict.Sim` asmdef'indedir (motor referansı yok). Oyun katmanı `CargoDistrict.Game`; herhangi bir sahnede Play yeterli.

## Aşama 2–4 (oyun katmanı) — kodda var, Unity'de derlenmedi
Kurulum ve ilk açılış kontrol listesi: `unity/UNITY_KURULUM.md`.

| Parça | Dosyalar | Durum |
|---|---|---|
| Döngü, kayıt, dil | `Game/Core/GameController.cs`, `SaveStore.cs`, `Loc.cs`, `Bootstrap.cs` | kodda var |
| Araç (inşa/yol/kaldır/tarla, seçim) | `Game/Core/ToolController.cs` | kodda var |
| Görüntü: zemin, yol, su, dekor, bina, şantiye, yangın, araç, gün/gece | `Game/View/*` | kodda var |
| Kamera ve dokunma | `Game/View/CameraRig.cs`, `PointerInput.cs` | kodda var |
| Arayüz: üst şerit, alt menü, Sözleşmeler, Filo, İnşa, Şirket, seçim kartı, onay çubuğu, rehber, bildirim, sakin/makbuz/çevrimdışı/gün sonu/haber kartları | `Game/UI/UiKit.cs`, `UiRoot.cs` | kodda var |
| Görevler (Bölüm 1–2), şirket hedefleri, serbest oyun; günlük siparişler; Şehir Atölyesi (proje + araştırma); dağıtım hatları (liste, yeni/düzenle formu); depo kartında hava kargo ve liman; ana menü; kayıt dışa/içe aktarma ve geri alma | `Game/UI/UiScreens.cs`, `Core/GameController.cs`, `Core/SaveStore.cs` | kodda var |
| Ses efektleri (8 efekt, web tarifleriyle sentez) | `Game/Audio/Sfx.cs` | kodda var |
| Test mağazası, test reklamı, reklam politikası | `Game/Platform/*` | kodda var · politika .NET'te test edildi (4 test) |

**Derleme denetimi:** `cd unity/dotnet && dotnet build UnityCheck` → 0 hata, 0 uyarı. Başvuru DLL'leri Unity 2021.3
(UnityEngine.Modules) ve UGUI 2018.3 NuGet paketleri; Unity 6 ile birebir aynı değildir.

**Taşınmayan / sadeleştirilen (dürüst liste):**
- Şehir yuvaları (birden çok kayıtlı şehir), günlük meydan okuma, "önceki oyuna dön".
- Haritada hat çizme (hatlar yalnız formdan kurulur), hava rotası otomasyonu kartı, hava/kara karşılaştırma kartı, depo içi operasyon sahnesi.
- Şehir düzenleme, dekor yerleştirme, görünüm/kaplama seçimi; satın alınan kozmetiklerin görüntüye uygulanması.
- Müzik, ortam sesi, titreşim; grafik kalitesi ayarı; fotoğraf modu; geçmiş sekmesi.
- Web'deki GLB araç/bina modelleri: Unity'de basit kutu/silindir geometrisi.
- Kayıt içe aktarma dosya seçici yok: `persistentDataPath/cargo_import.json` dosyası ya da pano kullanılır.

## Sonraki aşamalar
- Unity Editor'de ilk açılış, derleme hatalarının giderilmesi, kontrol listesi (`UNITY_KURULUM.md` §7).
- Yukarıdaki taşınmayan ekranlar; GLB modellerin içe aktarılması.
- Gerçek mağaza/reklam SDK'sı — hesap ve onay gerektirir, bu çalışmada yapılmadı.

Web sürümü bu aşamalar bitene kadar ana sürüm olarak kalır.


## Web 3.37.0–3.40.2 aktarımı (15.12.2026) — Unity artık web 3.40.2 seviyesinde
Ayrıntı ve devir kaydı: `docs/sprints/SP-R_UNITY_3.40.2_AKTARIM.md`.

| Web sürümü | Parça | Unity dosyası | Durum |
|---|---|---|---|
| 3.37.0 CANLI-1 | `Sim.WeekBoost` + sözleşme ödeme çarpanı | `Sim/Sim.cs`, `Sim/Contracts.cs` | kodda var · TS ile karşılaştırıldı (ops senaryosu, tema açık/kapalı/değişen) |
| 3.37.0 | Haftalık tema (pazartesi–pazar, 3 tema) + gün serisi/mola günü kuralı | `Game/Core/LiveOps.cs` | kodda var · 12 tarih + 30 seri durumu TS ile aynı |
| 3.37.0 | Tema bandı (Sözleşmeler), teklifte "Tema +%20", çevrimdışı pencerede reklamla 2× kaldırıldı + çalışan hat özeti | `Game/UI/UiRoot.cs`, `Game/Core/GameController.cs` | kodda var · Unity'de çalıştırılmadı |
| 3.38.0 UI-3 | Net satırı, süzgeçler, ürün listesi, araç grupları, toplu atama planı | `Game/Core/CardView.cs` | kodda var · 3 şehirde TS ile aynı sonuç; plan simülasyonu değiştirmiyor |
| 3.38.0 | Sözleşme kartı (tek net satırı, katlı ayrıntı, çipler), filo çipleri, seçim modu, toplu atama | `Game/UI/UiRoot.cs`, `GameController.BatchAssign` | kodda var · Unity'de çalıştırılmadı |
| 3.39–3.40 IKON-1/TASARIM-1 | Ürün/mahsul görselleri, alt çubuk/üst şerit/kapat ikonları (paket SVG → beyaz PNG, boyanır) | `Resources/{Items,Icons}`, `Game/UI/UiKit.cs` (`Icon`, `IconOn`, `Item`, `Chip`) | kodda var · Unity'de çalıştırılmadı |
| 3.40.0 | Uygulama ikonu C · Depo → Player Settings | `Editor/AppIconSetup.cs` (ilk açılışta boşsa kendiliğinden; menü: Cargo District → Uygulama ikonunu ata) | kodda var · bu ortamda derlenmedi (UnityEditor başvurusu yok) |
| 3.40.1/3.40.2 | Ana menü: marka laciverti #061243, ikon, başlık Baloo 2 ExtraBold büyük harf, DISTRICT #48E0CE, katmanlı gölge, kısa ekranda küçük başlık | `Game/UI/UiScreens.cs` | kodda var · Unity'de çalıştırılmadı |
| 3.40 | Yazı tipleri: Nunito (gövde), Baloo 2 (başlık), OFL lisanslarıyla | `Resources/Fonts/*.ttf` | kodda var · yazı tipinde olmayan → ★ ≈ ✓ ✕ ▶ işaretleri `K.Safe` ile karşılığa çevrilir |
| 3.40.1 PWA | Ana ekran/manifest | — | Unity'ye ait değil (web'e özgü) |

**Varlıkların yeniden üretimi:** `node tools/unity-art.mjs` (SVG→PNG, öğe PNG'leri, woff2→ttf; python3 `fonttools` + `brotli` gerekir).
**Dil dosyaları:** `node --experimental-strip-types tools/unity-i18n.mjs unity/CargoDistrict/Assets/CargoDistrict/Resources/i18n` (2163 anahtar).

**Hâlâ taşınmayan (3.37–3.40'tan):** Günün Rotası ekranı Unity'de hiç yok; mola günü kuralı yalnız mantık olarak hazır. Ikon kümesindeki `speed_2x` bağlanmadı (webde de bağlı değil). Android uyarlanabilir ikon katmanları ve iOS boyut seti Unity'nin Player Settings ekranında ayrıca ayarlanmalı.
