# SP-U2 — Unity aşama 2–4: görüntü, arayüz, ses, test mağazası/reklam

**İstek:** "tamam proje açık şuan bütün geliştirmeler sırayla uygula ben yatıyorum" — kalan aşamaları sırayla uygula.

**Ne yapıldı**
- **Aşama 2 — görüntü ve giriş.** Zemin/parsel, yollar (şerit çizgisi, köprü), su, dekor; binalar, şantiye evreleri,
  depo rampaları, yangın; araçlar (yük plakası ürün rengi, ara değerlemeli hareket); gün/gece ışığı;
  kamera (kaydır, iki parmakla yakınlaştır/döndür, sağ fare, tekerlek), dokunarak seçim; inşa/yol/kaldır/tarla hayaletleri.
- **Aşama 3 — arayüz** (UGUI, kodla kurulur, 390×844 referans, güvenli alan, ≥44 dokunma hedefi, palet #102C40/#FFF5DC/#48E0CE):
  üst şerit, alt menü + uyarı rozetleri, Sözleşmeler (açık/aktif, kabul, önerilen araca ata, yenile),
  Filo (araçlar: takip/depoya gönder/sat; araç al), İnşa (yollar, binalar, arazi ve tarla), Şirket (seviye, bugün, banka;
  ayarlar: dil, ses, kaydet, yeni şehir), seçim kartı (depo yükseltme, kat ekleme, parsel alma, tarla, araç),
  araç onay çubuğu, kuruluş/ilk sevkiyat rehberi, bildirimler, sakin ziyareti, ilk teslimat makbuzu, çevrimdışı gelir,
  gün sonu ve anlatıcı haberi kartları. TR/EN metinler web'den üretilen 2129 anahtar.
- **Aşama 4.** 8 ses efekti web tarifleriyle sentezlenir. Test mağazası (haklar yalnız test defterinden) ve test reklamı
  (AdPolicy kuralları); teklif yenileme ve çevrimdışı ikiye katlama ödüllü test reklamına bağlı; gün sonu kapanınca
  geçiş reklamı yalnız politika izin verirse.

Ayrıntı ve taşınmayanlar: `unity/PORT_STATUS.md`. Kurulum: `unity/UNITY_KURULUM.md`.

### Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 07.12.2026 · web 3.36.0 (değişmedi) · Unity aşama 2–4 · kayıt biçimi v15 (değişmedi; yeni kalıcı veri yok — ayarlar ve test defteri PlayerPrefs'te) |
| İstek | Kalan aşamaları (görüntü/kamera/dokunma, arayüz, ses ve mağaza/reklam test servisleri) sırayla uygula. |
| Uygulanan roller | orchestrator → geliştirici → test → reality-checker, sırayla tek oturumda. Ayrı ajan çalıştırılmadı. |
| Değişen dosyalar | Yeni: `unity/CargoDistrict/Assets/CargoDistrict/Game/**` (Core 5, View 8, UI 2, Audio 1, Platform 3 dosya + asmdef), `Resources/i18n/{tr,en}.json`, `unity/dotnet/UnityCheck/UnityCheck.csproj`, `unity/dotnet/Tests/AdPolicyTests.cs`, `unity/UNITY_KURULUM.md`, bu belge. Değişen: `unity/dotnet/CargoDistrict.sln`, `unity/dotnet/Tests/CargoDistrict.Sim.Tests.csproj`, `unity/PORT_STATUS.md`. Simülasyon C# kodu ve web kodu değişmedi. |
| Gerçekten çalıştırılan testler | `dotnet build UnityCheck` → 0 hata, 0 uyarı (Unity 2021.3 başvuru DLL'leri). `CD_PARITY_OUT=… npx vitest run tests/unity` → 4/4 (dökümler yeniden üretildi). `CD_PARITY_OUT=… dotnet test` → 11/11 (7 karşılaştırma + 4 reklam politikası). |
| Çalıştırılmayanlar | Unity Editor'de derleme ve Play (Unity yok). Cihaz derlemesi. Görsel kontrol / ekran görüntüsü. Ses dinleme. Web test takımının tamamı (web kodu değişmediği için). |
| Test kısayolları | Test mağazası/reklam geliştirici senaryo düğmeleri yalnız Editor/Development derlemesinde. Test reklamında rıza varsayılan açık (`CanRequestAds = true`); gerçek SDK'da rıza akışına bağlanmalı. Yeni şehir tohumu saatten türetilir. |
| Durum | kodda var · reklam politikası .NET'te test edildi · Unity'de derlenmedi · tarayıcıda/cihazda doğrulanmadı |
| Açık riskler | Unity 6 API farkları (başvuru DLL'leri 2021.3/UGUI 2018.3). `LegacyRuntime.ttf` yazı tipi bulunamazsa metin görünmez. Input System etkin ve paket yoksa giriş çalışmaz. URP/Standard shader cihaz derlemesinde atılabilir (Always Included Shaders). Paneller 0,5 sn'de bir imza değişince yeniden kurulur; çok kalabalık listelerde kare düşebilir. |
| Sonraki iş | Unity'de ilk açılış ve `UNITY_KURULUM.md` §7 kontrol listesi; çıkan derleme hatalarını düzelt. Ardından taşınmayan ekranlar (hatlar, hava/liman, girişimler, siparişler, ana menü, kayıt içe/dışa aktarma) ve GLB modeller. |

## Ek: kalan ekranlar (aşama 3b)

**İstek:** "devam et".

**Eklenenler** (`Game/UI/UiScreens.cs`)
- Şirket → **Görevler**: Bölüm 1–2 görevleri (geçerli görev, açıklama, ilerleme, ödül), şirket hedefleri, serbest oyun kademeleri.
- Şirket → **Sipariş**: günlük siparişler, ilerleme, topla, seri bonusu.
- Şirket → **Atölye**: proje seçimi (tempo), devam eden proje hedefleri, ödül al, projeyi bırak (iki adımlı); araştırma.
- Filo → **Hatlar**: hat listesi (durum, sefer, duraklat/çalıştır, düzenle, sil) ve yeni/düzenle formu
  (ürün, kaynak, hedef, araç, en çok/en az yük, hedef stok, dönüş yükü, günlük plan tahmini, doğrulama).
- Depo kartı: hava bağlantısı aç, hava sevkiyatı (aşama adı), liman aç / rıhtıma gönder / gemiyi kaldır / otomatik kalkış.
- **Ana menü** açılışta (oyun duraklar): Devam Et / Başla, yeni şehir (kayıt varsa iki dokunuşla onay), dil.
- **Kayıt dışa/içe aktarma**: dosya + pano; içe aktarma önce doğrular, özet gösterir, onayla mevcut şehri ayrı yuvaya
  yedekler; "içe aktarmayı geri al".

### Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 08.12.2026 · web 3.36.0 (değişmedi) · Unity aşama 3b · kayıt biçimi v15 (değişmedi) |
| İstek | "devam et" — taşınmayan ekranları ekle. |
| Uygulanan roller | geliştirici → test → reality-checker, tek oturumda sırayla. Ayrı ajan çalıştırılmadı. |
| Değişen dosyalar | Yeni: `Game/UI/UiScreens.cs`. Değişen: `Game/UI/UiRoot.cs` (partial, sekmeler, imzalar, menü/kart engeli), `Game/Core/GameController.cs` (LoadedExisting, ExportText, ImportSave, UndoImport), `Game/Core/SaveStore.cs` (ham yazma/okuma, içe aktarma yuvaları), `unity/PORT_STATUS.md`, bu belge. |
| Gerçekten çalıştırılan testler | `dotnet build UnityCheck` → 0 hata, 0 uyarı. `CD_PARITY_OUT=… dotnet test` → 11/11. |
| Çalıştırılmayanlar | Unity Editor'de derleme ve Play; görsel kontrol; cihaz. Yeni ekranlar için otomatik test yok (UGUI; Unity olmadan çalıştırılamaz). |
| Test kısayolları | Yok (yeni kısayol eklenmedi). |
| Durum | kodda var · Unity'de derlenmedi · cihazda doğrulanmadı |
| Açık riskler | Şirket panelinde 5 sekme dar ekranda sıkışabilir (yazı 12). Pano erişimi mobilde platforma göre sınırlı olabilir. Hat formunda seçim "›" ile döngüsel; çok kaynaklı haritada yavaş. |
| Sonraki iş | Unity'de ilk açılış ve kontrol listesi; ardından dekor/görünüm, şehir yuvaları, haritada hat çizme, GLB modeller. |
