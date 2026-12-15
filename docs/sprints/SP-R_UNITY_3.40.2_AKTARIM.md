# SP-R · Unity aktarımı: web 3.37.0 → 3.40.2

**İstek:** "Oyunun en güncel sürümünü ver, her şeyi bir Unity projesi oluşturup eksiksiz aktar."
**Sonuç:** `unity/CargoDistrict` web 3.36.0 seviyesinden 3.40.2 seviyesine getirildi. Web sürümü değişmedi (3.40.2, build 53); kayıt biçimi v15 (değişmedi — haftalık tema kayda yazılmaz).

## Yapılanlar
| Web | Unity'de |
|---|---|
| 3.37.0 CANLI-1 | `Sim.WeekBoost` + `Contracts.Generate` ödeme çarpanı · `Game/Core/LiveOps.cs` (`WeekTheme`, `DailyStreak`) · oyun açılışında, kayıt açılışında, ön plana dönüşte ve 5 sn'de bir tema simülasyona verilir · Sözleşmeler'de tema bandı ve "Tema +%20" etiketi · çevrimdışı pencerede reklamla 2× kaldırıldı, tutar + süre + çalışan hat sayısı |
| 3.38.0 UI-3 | `Game/Core/CardView.cs` (net, süzgeç, ürün listesi, gruplar, toplu atama planı) · `GameController.BatchAssign` · sözleşme kartı: ürün görseli, tek net satırı, kısa/uzun iş, "Ayrıntı +/–", kabul · ürün/yakın/uzak/kârlı çipleri, boş durumda "Süzgeci kaldır" · filo: Hepsi/Boşta/İşte/Hatta çipleri, "Seç" modu, "Boştakileri seç", "Bekleyen işlere ata" |
| 3.39–3.40 IKON-1/TASARIM-1 | `Resources/Items` (8 ürün/mahsul PNG), `Resources/Icons` (20 paket ikonu, beyaz PNG) · alt çubuk ikonları, üst şeritte para ve duraklat/oynat ikonu, panel kapat ikonu, tarla ve hat kartlarında görseller · `Editor/AppIconSetup.cs` uygulama ikonu C |
| 3.40.2 | Ana menü başlığı Baloo 2 ExtraBold, büyük harf, DISTRICT #48E0CE, iki katman gölge; zemin #061243; ana menüde uygulama ikonu · gövde yazı tipi Nunito, panel başlıkları Baloo 2 |
| Araçlar | `tools/unity-art.mjs` (yeni): varlık üretimi · `tools/unity-i18n.mjs` yeniden çalıştırıldı (2129 → 2163 anahtar) |

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 15.12.2026 · Unity projesi = web 3.40.2 (build 53) · kayıt biçimi v15 (değişmedi) |
| İstek | "Oyunun en güncel sürümünü ver, her şeyi bir Unity projesi oluşturup eksiksiz aktar" |
| Uygulanan roller | orkestratör → geliştirici → test → gerçeklik denetimi sırayla tek ajanda; ayrı ajan çalıştırılmadı |
| Değişen dosyalar | `unity/CargoDistrict/Assets/CargoDistrict/Sim/{Sim,Contracts}.cs` · `Game/Core/{LiveOps,CardView}.cs` (yeni) · `Game/Core/GameController.cs` · `Game/UI/{UiKit,UiRoot,UiScreens}.cs` · `Editor/AppIconSetup.cs` (yeni) · `Resources/{Items,Icons,Fonts}/**`, `Resources/AppIcon.png` (yeni) · `Resources/i18n/{tr,en}.json` · `unity/dotnet/Tests/{SimOpsParityTests,CardViewParityTests}.cs`, `CargoDistrict.Sim.Tests.csproj` · `tests/unity/parity.dump.test.ts` · `tools/unity-art.mjs` (yeni) · `unity/{PORT_STATUS,UNITY_KURULUM}.md` · `DEVAM.md` |
| Gerçekten çalıştırılan testler | `CD_PARITY_OUT=/tmp/parity npx vitest run tests/unity` → 5 geçti · `cd unity/dotnet && dotnet test Tests` → 13 geçti / 0 kaldı (yeni: tema açık/kapalı/değişen ops senaryosu, `CardView_MatchesTypeScript`, `WeekTheme_And_Streak_MatchTypeScript`) · `dotnet build UnityCheck` → 0 hata, 0 uyarı · `npm run typecheck` → 0 hata · `npx vitest run` → 507 geçti / 5 atlandı |
| Testin hata yakaladığı doğrulandı | C#'ta geçici bozmalar: tema çarpanı ×1,01 → `ModuleOps_MatchTypeScript` kaldı; toplu atama sırası ters + "yakın" sınırı ≥ → `CardView_MatchesTypeScript` kaldı; hafta kaydırması +4 → `WeekTheme_And_Streak_MatchTypeScript` kaldı. Hepsi geri alındı, tekrar 13/13 geçti |
| Çalıştırılmayanlar | **Unity Editor bu ortamda yok:** proje Unity'de açılmadı, sahne oynatılmadı, ekran görüntüsü alınmadı. `Editor/AppIconSetup.cs` derlenmedi (UnityEditor başvurusu yok; API Unity 6 belgesinden doğrulandı). UnityCheck başvuruları Unity 2021.3 / UGUI 2018.3 — Unity 6 ile birebir değil. Cihaz yok |
| Test kısayolları | Karşılaştırma senaryosu: nakit 200.000, seviye 6, 300 sn simülasyon, 30 teklif üretimi, 3 minibüs anında hazır (`readyAt` silinir), ilk 4 teklif kabul. Ops senaryosunda tema elle verilir (raw_food → 500 sn goods → 700 sn kapalı) |
| Durum | kodda var · .NET'te TS ile karşılaştırıldı; Unity'de çalıştırılmadı; cihazda doğrulanmadı |
| Açık riskler | Arayüz yerleşimi (çip genişlikleri, iki satıra kırılan ürün adları, başlık genişliği) yalnız kodda; Unity'de ilk açılışta gözle kontrol gerekir (`UNITY_KURULUM.md` §7). Nunito/Baloo'da olmayan işaretler (→ ★ ≈ ✓ ✕ ▶) `K.Safe` ile › * ~ + x › olarak gösterilir. Unity'de Günün Rotası ekranı yok; tema her zaman açık (webde yalnız Günün Rotası'nda kapalı). `.meta` dosyaları depoda yok, Unity ilk açılışta üretir |
| Sonraki iş | Evde Unity 6'da açılış + kontrol listesi · S1 AYAR-1 + KAYIT-1 (`docs/KALAN_GELISTIRME_PLANI.md`) |
