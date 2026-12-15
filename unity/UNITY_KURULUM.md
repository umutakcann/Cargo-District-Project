# Cargo District — Unity'de açma ve oynama (aşama 2–4)

> Durum: **kodda var.** Bu kod Unity Editor'de **henüz derlenmedi ve çalıştırılmadı**; bu ortamda Unity yok.
> Oyun kodu (`Assets/CargoDistrict/Game`) .NET'te Unity 2021.3 başvuru DLL'lerine karşı uyarısız derleniyor
> (`unity/dotnet/UnityCheck`). Unity 6'da API farkı çıkarsa ilk açılışta Console'da görünür.

## 1. Projeyi aç
1. Unity Hub → **Add** → `unity/CargoDistrict` klasörünü seç → Unity **6000.x** ile aç.
   `ProjectSettings/` ilk açılışta oluşur (sürüm numarası uydurulmadığı için depoda yok).
2. Paketler `Packages/manifest.json`'dan iner: Newtonsoft JSON, URP, UGUI, Test Framework.
3. **Sahne gerekmez.** Herhangi bir sahnede (boş `SampleScene` dahil) **Play**'e bas.
   `Bootstrap` (`[RuntimeInitializeOnLoadMethod(AfterSceneLoad)]`) kamera, ışık, şehir, araçlar, arayüz ve
   EventSystem'i kodla kurar; sahnedeki eski kamera ve yön ışığını kapatır.
   Otomatik başlamasın istiyorsan sahneye `CargoDistrictNoAutoStart` adında boş bir nesne koy.

## 2. Giriş (dokunma/fare)
- Varsayılan: eski Input Manager (`ENABLE_LEGACY_INPUT_MANAGER`).
- Player Settings → **Active Input Handling** "Input System Package (New)" ise:
  `com.unity.inputsystem` paketini kur. Asmdef bunu görünce `CD_INPUTSYSTEM` tanımlar ve yeni sistemi kullanır.
  Paket kurulmadan yalnız "New" seçiliyse giriş çalışmaz → "Both" seç ya da paketi kur.
- Kontroller: tek parmak/sol fare = kaydır ve dokun-seç; iki parmak = yakınlaştır, döndür, kaydır;
  sağ fare = döndür; tekerlek = yakınlaştır; klavye `Esc` iptal, `R` döndür, `Space` duraklat.

## 3. Görüntü (shader)
- URP boru hattı atanmışsa malzemeler `Universal Render Pipeline/Lit` kullanır, atanmamışsa `Standard`.
- **Cihaz derlemesinde** malzemeler kodla üretildiği için shader'lar derlemeden atılabilir:
  Project Settings → Graphics → **Always Included Shaders** listesine kullandığın boru hattının shader'ını ekle
  (URP: `Universal Render Pipeline/Lit`; yerleşik: `Standard`).

## 4. Kayıt
- Ana kayıt `Application.persistentDataPath/cargo_main.json`, bir önceki kayıt `cargo_main.bak.json`.
  Önce geçici dosyaya yazılır, sonra yerine taşınır. Biçim web ile aynı (**SAVE_VERSION 15**);
  web'den dışa aktarılan kayıt dosyası bu ada kopyalanırsa açılır (dosyayla elle denenmedi).
- Ana kayıt açılamazsa yedek açılır, bildirim çıkar ve bir sonraki başarılı kayda kadar reklam önerilmez.
- Otomatik kayıt 45 sn'de bir, uygulama arka plana geçince ve kapanırken.

## 5. Mağaza ve reklam — yalnız TEST servisleri
- `Platform/TestStore`: gerçek ödeme yok, fiyat yerine "TEST" yazar; haklar PlayerPrefs'teki **test defterinden**
  gelir, **kayıt dosyasından asla türemez**. Ürün kimlikleri `src/config/products.json` ile aynı; fiyat içermez.
- `Platform/TestAds`: ekranda "TEST REKLAMI (simülasyon)" yazan tam ekran kart. Reklam kimliği / hesap yok.
  Sıklık kuralları web'deki `AdPolicy.ts` ile aynı ve .NET testli (`AdPolicyTests`).
  Kuruluş (ilk yol), ilk sevkiyat rehberi ve kayıt kurtarma sırasında reklam önerilmez.
- Geliştirici senaryo düğmeleri (dev: …) yalnız Editor/Development derlemesinde, Şirket → Ayarlar'da görünür.
- Gerçek SDK (AdMob, RevenueCat/Unity IAP) bağlanmadı; bunun için hesap, ürün kimliği onayı ve rıza akışı gerekir.

## 5b. Görseller ve yazı tipleri (web 3.40 tasarım paketi)
- Çalışma anında `Resources/` altından yüklenir; içe aktarma ayarı gerekmez: `Resources/Items/*.png` (ürün/mahsul), `Resources/Icons/*.png` (beyaz arayüz ikonları, kodda boyanır), `Resources/Fonts/*.ttf` (Nunito, Baloo 2; OFL), `Resources/AppIcon.png` (ana menü).
- Kaynaklar: `Art/` (paket orijinalleri). Yeniden üretmek için depo kökünde `node tools/unity-art.mjs`.
- Uygulama ikonu: proje ilk açıldığında Player Settings ikonu boşsa `Art/AppIcons/C_warehouse.png` atanır; elle: menü **Cargo District → Uygulama ikonunu ata**.

## 6. Dil
- TR/EN metinler `Resources/i18n/{tr,en}.json` (web'den üretilir:
  `node --experimental-strip-types tools/unity-i18n.mjs unity/CargoDistrict/Assets/CargoDistrict/Resources/i18n`).
- Dil seçimi Şirket → Ayarlar; PlayerPrefs `cd.lang`.

## 7. İlk açılışta kontrol listesi (Unity'de yapılmalı, burada yapılamadı)
- [ ] Console'da derleme hatası yok.
- [ ] Ana menüde ikon, "CARGO DISTRICT" başlığı (DISTRICT turkuaz) ve lacivert zemin görünüyor.
- [ ] Sözleşmeler: üstte "Bu hafta: …" bandı, süzgeç çipleri, kartta tek net satırı ve "Ayrıntı +" çalışıyor.
- [ ] Filo → Araçlar: çipler, "Seç" → araç işaretle → "Bekleyen işlere ata".
- [ ] Alt çubukta 4 ikon, üst şeritte para ikonu ve duraklat/oynat ikonu; Player Settings'te uygulama ikonu dolu.
- [ ] Play → kuruluş haritası görünüyor; rehber "depoyu yerleştir" diyor; depo hayaleti dokunulan yerde.
- [ ] Yol çiz → onayla → ilk sözleşme rehberi → kabul et → ata → araç yükü götürüyor → makbuz kartı.
- [ ] Dil değiştir; kaydet/yeniden aç; Android/iOS'ta 44 pt dokunma hedefleri ve güvenli alan.
