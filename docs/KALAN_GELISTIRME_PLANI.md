# Cargo District — kalan geliştirme aşamaları ve sprintler

**Tarih:** 15.12.2026 · **Bugünkü sürüm:** 3.40.2 (build 53) · **Kayıt biçimi:** v15
**Kaynaklar:** `docs/arastirma/RAKIP_ANALIZI_VE_GELISTIRME_PAKETI.md` (24 modül), `docs/arastirma/SHIPPING_MANAGER_ANALIZI_VE_GELISTIRME_RAPORU.md`, `docs/RELEASE_CHECKLIST.md`, `DEVAM.md`.

> Sürüm numaraları ve sprint sayıları **plan**dır, tarih taahhüdü değildir. Efor: **S** ≈ 1 gün · **M** ≈ 2–3 gün · **L** ≈ 4+ gün (tek ajan, bu ortamda).
> "Kim" sütunu: **Ben** = bu ortamda yapılabilir · **Sen** = hesap, cihaz veya karar gerektirir · **Birlikte** = ikisi.

---

## Özet: 4 aşama

| Aşama | Hedef | Sürüm aralığı | Sprint | Çıkış koşulu |
|---|---|---|---|---|
| **1 · Yayın adayı** | Oyun kapısını kapatmak | 3.41 → 3.47 | 8 | 1.0 RC: P1 modeller oyunda, ayarlar/kayıt/adil ekonomi tamam, telefonda ölçüldü |
| **2 · Kapalı test** | Teknik + hesap kapıları | 3.48 → 1.0.0 | 5 | Play kapalı test kanalında, Google'ın kapalı test şartı tamam, kritik hata 0 |
| **3 · Yayın ve ilk ay** | Herkese açık + hızlı düzeltme | 1.0.x → 1.1 | 3 | Herkese açık yayın (ayrı onayla), ilk ay çökme/yorum takibi |
| **4 · Büyüme** | Yayın sonrası içerik | 1.1 → 1.5+ | 12+ | Yol haritasının kalan modülleri, Unity kararı |

Paralel iz: **Model üretimi** (sen, ComfyUI) ve **Unity aktarımı** (evde, Unity açıkken).

---

## Aşama 1 · Yayın adayı (3.41 → 3.47)

| Sprint | Sürüm | Modül | Kapsam | Kabul | Efor | Kim |
|---|---|---|---|---|---|---|
| **S1** | 3.41 | **AYAR-1 + KAYIT-1** | Sekmeli ayarlar (Ses / Görüntü / Oynanış / Erişilebilirlik / Kayıt / Hakkında); pil ön ayarı (FPS 30, gölge kapalı); yazı boyutu önizlemesi; rehberi sıfırla; son yedek zamanı; tek dokunuş dışa aktarma; iOS ana ekran kaydı uyarısı; 7 günde bir kapatılabilir yedek hatırlatması | Her ayar ≤2 dokunuş; en büyük yazıda taşma yok; pil ön ayarında FPS 30 (tarayıcıda gözlendi); hatırlatma ilk yol/ilk sevkiyat/kayıt kurtarmada çıkmaz | M | Ben |
| **S2** | 3.42 | **LOJ-1 Hat karnesi** + **MOD-1 kayıt alanı** | Hat başına 7 günlük gelir/maliyet/net, sefer, boşta oranı; listede tek satır + çubuk; kural tabanlı tek öneri; gün sonunda en iyi/en zayıf hat. Aynı sürümde Rahat/Usta için kayıt alanı (tek kayıt biçimi atlaması) | Net değer defterle birebir (test); **SAVE_VERSION 16**, eski v15 kayıt açılır (geçiş testi); 10 hatta panel akıcı | M | Ben |
| **S3** | 3.43 | **LOJ-2 "Bunu hat yap"** | Tamamlanan sözleşme fişinden aynı rota ile hat taslağı; 3. elle tekrarda bir kez öneri kartı | Fişten hat ≤2 dokunuş; öneri oturumda ≤1; rehber akışında yok | M | Ben |
| **S4** | 3.44 | **ADIL-1** + **MOD-1 Rahat/Usta** | `docs/ADIL_EKONOMI.md`; mağaza ürünlerinin yalnız kozmetik/reklam alanına dokunduğunu doğrulayan test. Rahat: süre cezası yok, kredi faizi yok, günde 1 reklamsız teklif yenileme | Test kırmızıysa ürün eklenemez; Rahatta ceza 0 (test); Günün Rotası her zaman Usta | M | Ben |
| **S5** | 3.45 | **ERI-1 (temel)** | Kontrast denetimi (ikincil metin ≥4,5:1); eksik aria etiketleri; renk körü paletleri (3); sol el düzeni ertelendi | 3 palet ekran görüntüsü; aria eksik düğme 0 | M | Ben |
| **S6** | 3.46 | **MODEL-1 P1 modelleri** | ComfyUI listesindeki ilk 9 nesne (depo, minibüs, orta kamyon, ev, market, çiftlik, buğday, zeytin, palet): ölçek/yön kontrolü, oyuna bağlama, LOD, eski kod modelleri yedek olarak kalır | Önce/sonra görüntüleri; FPS düşüşü ölçülür ve raporlanır; düşük kalitede kod modeline dönüş | M–L | **Birlikte** (GLB'ler senden) |
| **S7** | 3.47 | **PERF-1 + MAGAZA-1** | Telefon boyutunda performans ölçümü (düşük/orta/yüksek), ısınma riski; yeni modellerle mağaza ekran görüntülerinin yeniden çekilmesi (TR/EN, telefon + tablet); mağaza metni güncellemesi | Ölçüm tablosu; mağaza görselleri yeni sürümden; cihaz ölçümü yapılana kadar "cihazda doğrulandı" yazılmaz | M | Ben + **Sen** (gerçek telefon ölçümü) |
| **S8** | 3.47.x | **RC-1 Yayın adayı denetimi** | Bayat e2e testlerinin kuruluş akışına uyarlanması (QA-324-E2E); tam regresyon; gece pencere ışıkları (küçük risk); sürüm notu; **1.0 RC** etiketi | Tüm testler yeşil; e2e kuruluş → ilk sevkiyat → kayıt → yükleme akışı geçer | M | Ben |

**Aşama 1 çıktısı:** 1.0 RC (web + Android/iOS proje dosyaları), güncel mağaza görselleri, ölçüm raporu.

---

## Aşama 2 · Kapalı test (3.48 → 1.0.0)

| Sprint | Modül | Kapsam | Kabul | Efor | Kim |
|---|---|---|---|---|---|
| **S9** | **HESAP-1** | Play Console geliştirici hesabı; kalıcı paket adı kararı; imza anahtarı (keystore) oluşturma ve **yedekleme**; destek e-postası, şirket adı; gizlilik politikasının bir web adresinde yayımlanması | Paket adı `capacitor.config.ts` / `build.gradle`'a işlenir; keystore iki ayrı yerde yedekli | S | **Sen** (ben belge + kod tarafı) |
| **S10** | **ANDROID-1 İlk derleme** | `bundleRelease` ilk Gradle eşitlemesi (senin bilgisayarında veya CI'da); Billing Library ve hedef API seviyesinin Play şartını karşıladığının kontrolü; ilk .aab | İmzalı .aab üretilir; uygulama telefonda açılır, kayıt/yükleme çalışır | M | **Birlikte** |
| **S11** | **SERVIS-1 Reklam + satın alma** | AdMob uygulama ve reklam birimleri, AB onay (UMP) mesajı; RevenueCat projesi + Play bağlantısı; mağazada 3 ürün; test reklamları ve lisans testiyle tüm satın alma durumları (başarı, iptal, bekleyen, geri yükleme, iade) | Her durum cihazda denenir ve kaydedilir; fiyatlar yalnız mağazadan gelir | M | **Birlikte** (hesaplar sen, bağlama ben) |
| **S12** | **FORM-1 Play formları** | Yaş derecelendirme anketi; Data safety formu; reklam kimliği beyanı; mağaza kaydı (TR/EN metin, görseller, öne çıkan görsel) | Play Console'da tüm zorunlu bölümler yeşil | S | **Sen** (taslaklar `docs/store/` altında hazır) |
| **S13** | **KAPALI-TEST** | İç test kanalı → kapalı test kanalı; test kullanıcıları (iPhone'a eklediğin grup aday); Google'ın yeni hesaplar için istediği kapalı test süresi ve kişi sayısı (Play Console'da güncel şartı kontrol et); geri bildirim formu; haftalık düzeltme sürümleri | Kapalı test şartı tamam; kritik/çökme hatası 0; ilk 30 dk akışında takılan oyuncu yok | L (takvim süresi) | **Birlikte** |

**Aşama 2 çıktısı:** 1.0.0 — kapalı testten geçmiş, herkese açık yayına hazır sürüm.

---

## Aşama 3 · Yayın ve ilk ay (1.0.x → 1.1)

| Sprint | Kapsam | Kim |
|---|---|---|
| **S14 · YAYIN** | Herkese açık yayın (**yalnız senin ayrı onayınla**); kademeli dağıtım (%10 → %50 → %100) | **Sen** onay, ben kontrol listesi |
| **S15 · İLK-AY-1** | Çökme ve ANR takibi, ilk yorumlara göre düzeltme sürümleri (1.0.1, 1.0.2) | Birlikte |
| **S16 · EKO-1 Piyasa dalgası** | Oyun saatine bağlı kısa fırsat pencereleri; ilk içerik güncellemesi olarak 1.1 | Ben |

---

## Aşama 4 · Büyüme (1.1 → 1.5+)

Yol haritasındaki kalan modüller, önerilen sırayla:

| # | Modül | Kapsam (kısa) | Efor |
|---|---|---|---|
| 17 | **MENU-1** | Devam kartında önizleme, canlı arka plan, Rahat etiketi, açılış ≤1 sn | M |
| 18 | **MAG-1** | Mağaza vitrini: 3B önizleme, "şehrimde dene", sahip etiketi (ADIL-1 yeşil olmalı) | M |
| 19 | **HIS-1** | Haptik, düğme animasyonu, ilk teslimat kutlaması, gün sonu sayı sayma | S |
| 20 | **MODEL-2 P2 modelleri** | ComfyUI listesinde P2 (21 nesne) | L (senin üretim hızına bağlı) |
| 21 | **UI-4** | Ürün akış çizgisi, katman düğmesi, harita durum balonları | L |
| 22 | **HARITA-1** | Geri al (son 5), alan seçerek yıkım, "aynısından" tarla | M |
| 23 | **UI-5 / UI-6 / UI-7** | Kamera pusulası; şirket paneli; panel ve tek el düzeni | S + S + M |
| 24 | **FTUE-1** | Bağlamsal açılım: yeni sistemler ilk ihtiyaçta, ilk 10 dk'da ≤3 yeni sistem | M |
| 25 | **CANLI-2** | Cihaz bildirimleri: günde ≤1, tür bazlı aç/kapa (yalnız uygulama sürümünde) | M |
| 26 | **SOS-2** | Timelapse ve şehir kodu + QR | L |
| 27 | **TARIM-2** | Diğer traktör tipleri, tarla dengesi, ham gıdanın şehirde işlenmesi | M |
| 28 | **LIMAN-2** | Liman görevi/öğretici ipucu, karışık yük (birden çok ürün/sefer) | M |
| 29 | **ARTIE-SES** | Satır başına ses dosyası + kartta hoparlör (ses dosyaları senden) | S |
| 30 | **MODEL-3 P3 modelleri** | Kalan 17 nesne, cila | L |
| 31 | **iOS-1** | Xcode ile ilk derleme (Mac gerekli), StoreKit sandbox, TestFlight, App Store formları | L (Mac + Apple hesabı) |

---

## Paralel iz A · Model üretimi (sen)

| Tur | Nesneler | Nereye bağlanır |
|---|---|---|
| P1 (9 + 5) | İlk akşam listesi + tır, fabrika, işleme tesisi, mısır, ayçiçeği | S6 MODEL-1 |
| P2 (21) | Forklift, traktör, uçak, depo 2, AVM, otel, hizmet binaları, apartman… | Aşama 4 · MODEL-2 |
| P3 (17) | Gemi, römorkör, depo 3, terminal, vinç, küçük dekorlar | Aşama 4 · MODEL-3 |

Liste ve istemler: `docs/araclar/comfyui_istemler/ISTEMLER.md`, `docs/araclar/CargoDistrict_ComfyUI_Model_Listesi.pdf`.

## Paralel iz B · Unity aktarımı (evde)

Unity projesi web'in **3.36.0** seviyesinde. Aktarılacaklar sprint belgelerinde listeli:

| Belge | İçerik |
|---|---|
| `docs/sprints/SP-N_3.37.0_CANLI1_GUNLUK_RITIM.md` | Seri + haftalık mola, haftalık tema, çevrimdışı özet |
| `docs/sprints/SP-O_3.38.0_UI3_SOZLESME_FILO_KARTLARI.md` | Filtre çipleri, net satırı, toplu atama |
| `docs/sprints/SP-P_3.39.0_IKON1_IKON_SEMBOL.md` | İkon envanteri |
| `docs/sprints/SP-Q_3.40.0_TASARIM1_DESIGN_PACK.md` | Design Pack sprite bağlama, PlayerSettings ikonu (C · Depo) |

**Karar noktası (Aşama 2 başında):** mağazaya **web + Capacitor** sürümüyle mi, **Unity** sürümüyle mi çıkılacak? Bugünkü durumda web sürümü çok daha ileride ve test edilmiş; Unity'ye geçiş yayını geciktirir. Öneri: 1.0'ı Capacitor ile çıkar, Unity'yi 2.0 adayı olarak sürdür.

---

## Senin tarafındaki işlerin kısa listesi

1. ComfyUI ile P1 modelleri (S6'dan önce)
2. Gerçek telefonda performans ölçümüne yardım (S7)
3. Play Console hesabı, paket adı, keystore, gizlilik politikası adresi (S9)
4. AdMob + RevenueCat hesapları (S11)
5. Play formları (S12)
6. Kapalı test kullanıcıları (S13)
7. Yayın onayı (S14)
8. Unity mi Capacitor mı kararı

## Değişmeyen kurallar (her sprintte)

Gerçek hesap/ödeme/mağaza gönderimi senin açık onayın olmadan yapılmaz · fiyat, sertifika, anahtar, reklam kimliği, yaş derecelendirmesi uydurulmaz · haklar düzenlenebilir kayıttan türemez · ilk yol / ilk sevkiyat / kayıt kurtarmada reklam yok · kayıt biçimi yalnız yeni kalıcı veri varsa artar (S2'de 16) · durum dili: kodda var / emülasyonda test edildi / tarayıcıda gözlendi / cihazda doğrulandı · her teslimde devir kaydı.
