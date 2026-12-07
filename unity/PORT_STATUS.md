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

Bot neyi çalıştırır: sözleşme kabulü ve araç atama, iç sevkiyatlar, araç alma, konut kurma, şantiye malzemesi, depo yükseltme (koşul sağlanınca), günlük devir, üretim, şehir hizmetleri, trafik.

**Karşılaştırma testinin kapsamadığı modüller.** Bunlar yalnız "kodda var" durumundadır:
- dağıtım hatları ve dönüş yükü;
- hava bağlantısı;
- liman ve gemi;
- tarlalar;
- girişimler, krediler, günlük siparişler, çevrimdışı gelir;
- sakinler, şehir düzenlemeleri, görünümler;
- v1–v14 kayıt geçişleri;
- kuruluş akışı (düzen 6).

Sonraki adım: bu akışlar için ayrı bot senaryoları eklemek.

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
3. Simülasyon `CargoDistrict.Sim` asmdef'indedir (motor referansı yok). Sahne, görüntü ve arayüz sonraki aşamalardır.

## Sonraki aşamalar
- **2 — Görüntü.** Harita, binalar, araçlar; kamera ve dokunmatik kontroller.
- **3 — Arayüz.** Sözleşmeler, filo, inşa ve öğretici; TR/EN metinler.
- **4 — Mağaza ve reklam.** Test servisleriyle; gerçek hesap ve kimlik kullanılmaz.

Web sürümü bu aşamalar bitene kadar ana sürüm olarak kalır.
