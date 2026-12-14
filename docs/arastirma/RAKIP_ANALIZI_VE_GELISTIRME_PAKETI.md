# Cargo District — Rakip Analizi, Oyuncu Algısı ve Geliştirme Paketi

Hazırlanma: 2026-12-07 · Temel sürüm: 3.34.0 · Veri seti: `CargoDistrict_Rakip_Analizi.xlsx` (aynı klasör)

Kapsam: 25 oyun/oyun kümesi, 109 özellik satırı, 22 kaçınılacak desen, 18 geliştirme modülü, 92 kaynak.

> Durum sözcükleri: “Cargo District durumu” sütunu 3.34.0 koduna göre **kodda var** düzeyindedir. Cihazda doğrulama yapılmadı. Mağaza yorum kümeleri nitel örneklemdir, oran değildir. Fiyat, sertifika, yaş derecelendirmesi ve reklam kimliği uydurulmadı.

## 1. On ana bulgu

1. **Rakiplerin zayıf noktası bizim kalemiz.** Mobil tycoon rakiplerinin 1 yıldızlı yorumları ağırlıkla zorunlu reklam, reklamla kilitlenen ilerleme ve kaybolan kayıtlar. Cargo District’in reklam kalkanı, kayıt kurtarma ve dışa aktarma özellikleri bu kümeye karşı en güçlü farklılaştırıcı: mağaza metninde ve ilk ekranlarda açıkça söylenmeli. Kaynak: [S01](https://play.google.com/store/apps/details?id=com.tummygames.citytransportationtycoon), [S02](https://apps.apple.com/gb/app/transport-tycoon-empire-city/id1600499589), [S03](https://apps.apple.com/gb/app/logitycoon-transport-game/id1344487988), [S04](https://play.google.com/store/apps/details?id=com.freight.terminal.tycoon), [S05](https://play.google.com/store/apps/details?id=tycoon.train.truck.station.building.simulator.manager.games.aldagames.com)
2. **Adil model tek başına övgü nedeni.** Pocket City incelemeleri “bekleme süresi olmayan” ve reklamsız yapıyı öne çıkarıyor; SimCity BuildIt eleştirilerinin merkezinde zamanlayıcı ve depo duvarı var. Tek seferlik kozmetik + isteğe bağlı küçük bonus çizgisini koruyalım. Kaynak: [S06](https://toucharcade.com/2023/04/18/pocket-city-2-review-mobile-iphone-ipad-premium-city-builder/), [S08](https://www.pocketgamer.com/pocket-city/pocket-city-review-an-addictive-city-builder-without-the-wait-time/), [S09](https://www.deconstructoroffun.com/blog//2015/02/simcity-buildit-nice-town-but-would-you.html), [S10](https://forums.ea.com/discussions/simcity-buildit-en/serious-concerns-about-the-2-0-update-monetization-and-player-trust/13108382)
3. **Harita arayüzün kendisi olmalı.** Mini Metro, Mini Motorways, Townscaper ve Dorfromantik’in en çok övülen yanı minimal arayüz. 3.34.0 HUD’u sadeleştirdi; sıradaki kazanç yapı kartları (UI-2) ve görevleri haritada rozetle göstermek. Kaynak: [S14](https://www.pcgamer.com/townscapers-developer-on-how-its-radically-casual-design-is-inspiring-a-new-wave-of-low-stress-builders-to-adapt-the-blueprint), [S15](https://www.digitaltrends.com/?p=3063350), [S54](https://dinopoloclub.com/2021/12/09/challenge-city-update-mini-motorways-ramps-up-with-all-new-challenge-mode/), [S83](https://store.steampowered.com/app/287980/Mini_Metro/)
4. **En ucuz büyüme: spoiler vermeyen paylaşım.** Wordle’ın emoji ızgarası paylaşımı oyunu viral yaptı. Günün Rotası zaten herkes için aynı; yalnızca paylaşım kartı eksik. Fotoğraf modu ile birlikte SOS-1 en yüksek getiri/efor oranına sahip modül. Kaynak: [S18](https://techcrunch.com/?p=2256733), [S19](https://news.northeastern.edu/2022/01/21/what-makes-wordle-so-g-r-e-a-t/), [S56](https://www.paradoxinteractive.com/games/cities-skylines-ii/features/cinematic-camera-photo-mode)
5. **Alışkanlık, baskı olmadan.** Duolingo verisine göre 7 günlük seriye ulaşanların devam etme olasılığı 2,4 kat. Seri dondurma gibi affedici mekanikler seriyi baskı değil keyif yapıyor. Günün Rotası serisi + haftalık mola günü öneriyoruz. Kaynak: [S28](https://blog.duolingo.com/how-duolingo-streak-builds-habit), [S29](https://blog.duolingo.com/improving-the-streak)
6. **Önce oynat, sonra anlat.** Royal Match ve Apple’ın onboarding rehberi: hafif eğitim, yap-göster, özellikleri ihtiyaç anında aç. Tarla, operasyon ve liman ilk ihtiyaçta Artie ile tanıtılmalı. Kaynak: [S21](https://funovus.com/blogs/royal-match-dominates-match-3-what-can-all-designers-learn), [S23](https://start.playtestcloud.com/blog/perfecting-the-first-time-user-experience-in-mobile-games), [S24](https://developer.apple.com/app-store/onboarding-for-games/)
7. **Erişilebilirlikte en büyük boşluk renk.** Renk körü modu yok ve bazı ürünler yalnız renkle ayrılıyor. Xbox yönergeleri renk + şekil + metin ister. İkon sistemi (IKON-1) ve erişilebilirlik paketi (ERI-1) birlikte çözülmeli. Kaynak: [S32](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102), [S33](https://devdocs.xbox.com/gaming/accessibility/xbox-accessibility-guidelines/101), [S34](https://unity.com/blog/video-game-accessibility-basics)
8. **Mağazada güven = şeffaflık.** Önizleme, açık içerik listesi, geri yükleme ve gerçek para fiyatı. Sahte geri sayım, ara para birimi ve şans kutusu akademik çalışmalarda karanlık örüntü olarak sınıflanıyor. Kaynak: [S30](https://arxiv.org/abs/2412.05039), [S31](https://arxiv.org/html/2512.17819), [S36](https://80.lv/articles/how-do-you-design-in-app-purchases-window), [S37](https://www.pocketgamer.biz/prevent-ui-ux-dark-patterns-f2p-mobile-games)
9. **Etkinlik = mevcut döngüye tema.** Township etkinlikleri yeni bir oyun değil, teslimat döngüsünün süsü. “Hasat Haftası” gibi temalar sözleşme panosunu tazeler; FOMO yerine kaçırılan ödül sonra da kazanılabilir. Kaynak: [S11](https://www.deconstructoroffun.com/blog/2020/10/13/how-playrix-township-became-a-billion-dollar-game), [S12](https://medium.com/game-design-post/township-leads-the-way-in-the-events-with-mini-games-trend-9faf960b2546), [S73](https://www.deconstructoroffun.com/blog/2022/6/4/battle-passes-analysis)
10. **His ve cila ucuz ama etkili.** Balatro sayıların büyümesini kutluyor; Hay Day teslimatı dokunsal kılıyor. Gün sonu sayı sayma, birleşik uçan para ve anlamlı haptik HIS-1’de toplanıyor; hepsi “hareketi azalt” ayarına uymalı. Kaynak: [S60](https://www.avclub.com/balatro-hones-the-art-of-making-numbers-go-up), [S71](https://www.deconstructoroffun.com/blog//2013/01/behind-success-of-hay-day.html), [S86](https://developer.apple.com/design/human-interface-guidelines/playing-haptics)

## 2. Alan bazında öneriler

### Ana ekran / HUD

| ID | Özellik | Algı | Bizde | Öneri | Öncelik | Modül |
|---|---|---|---|---|---|---|
| F001 | Haritanın ekranın en az %70’ini kapladığı sade HUD (Mini Metro, Mini Motorways, Townscaper) | Sevilen | Kısmen | Dikeyde üst çubuk + alt çubuk dışında kalıcı panel bırakma; ölçüm: harita oranı ≥%70 | P1 | UI-7 |
| F002 | Üst çubukta en fazla 4 sayı (nakit, gün/saat, hız, gelen kutusu) (Pocket City 2, Hay Day) | Sevilen | Var | 3.34.0 kuralını koru; yeni sayı eklenecekse ikon+rozet olarak gelen kutusuna | P2 | — |
| F003 | Bağlamsal eylem kartı (dokun → 2–3 birincil eylem) (Clash Royale, Township) | Sevilen | Kısmen | UI-2: yapı kartı tek satır, birincil eylemler sağda sabit | P0 | UI-2 |
| F004 | Yerleştirme önizlemesinde etki tahmini (+kâr, +mahalle) (Islanders) | Sevilen | Kısmen | Yol/depo/tarla önizlemesinde yeşil/kırmızı + tahmini etki rozeti | P1 | UI-2 |
| F005 | Tek dokunuşla hız döngüsü (1×/2×/4×) (Mini Motorways, Transport Fever 2) | Sevilen | Var | 3.34.0’da eklendi; uzun basışta duraklat | P3 | — |
| F006 | Pusula/kamera tek düğme (Pocket City 2, CS2) | Karışık | Kısmen | UI-5: tek pusula düğmesi; dikeyde panel açıkken gizle | P2 | UI-5 |
| F007 | Haritada görev rozetleri (panel yerine) (Dorfromantik) | Sevilen | Kısmen | Sözleşme hedefi alıcının üstünde küçük rozet + ilerleme halkası | P1 | UI-3 |
| F008 | Ürün/hat renk kodu tüm ekranlarda aynı (Mini Metro) | Sevilen | Kısmen | Ürün paleti tek kaynaktan (config); renk körü için ikon eşliği zorunlu | P1 | UI-4 |
| F009 | Üretim zinciri akış katmanı (shapez, Township) | Sevilen | Yok | UI-4: ürüne dokun → kaynak→depo→alıcı akış çizgisi | P1 | UI-4 |
| F010 | Sen yokken özeti (geri dönüş kartı) (Idle oyunlar) | Sevilen | Yok | Açılışta “Sen yokken: 12 teslimat, +₺…” kartı; reklamla katlama YOK | P1 | CANLI-1 |
| F011 | Şirket paneli: 3 sayı kartı + sıradaki adım (Royal Match (otomatik öneri)) | Sevilen | Kısmen | UI-6 | P1 | UI-6 |
| F012 | Bildirim yığını yerine gelen kutusu (Hay Day (Daily Dirt), Township) | Sevilen | Var | 3.34.0’da eklendi; kategorilere ayır (Teslimat/Şehir/Artie) | P2 | UI-7 |
| F013 | Tek elle oynanabilirlik (alt yarıda birincil eylemler) (Fortnite mobil rehberi) | Sevilen | Kısmen | Tüm birincil eylemler alt %40’ta; üst köşede yalnız bilgi | P1 | UI-7 |

### İlk giriş / FTUE

| ID | Özellik | Algı | Bizde | Öneri | Öncelik | Modül |
|---|---|---|---|---|---|---|
| F014 | İlk 30 saniyede oynamaya başlama (Royal Match) | Sevilen | Var | Kuruluş akışı korunuyor; ilk yolun önünde metin kartı 1 cümleyi geçmesin | P0 | — |
| F015 | Yap-göster eğitim (oku değil, yap) (Royal Match, Apple onboarding) | Sevilen | Var | Rehber vurgusu (keepGuide) korunsun; her adımda tek eylem | P1 | — |
| F016 | Özellikleri bağlamında açma (progressive disclosure) (Royal Match, Township) | Sevilen | Kısmen | Tarla, operasyon, hava/liman ilk ihtiyaç anında Artie haberi + kısa vurgu | P1 | FTUE-1 |
| F017 | Anlatıcı karakter (kısa, atlanabilir) (Hay Day, Township, Duolingo) | Sevilen | Var | Artie: en fazla 2 satır, “sonra” düğmesi, gelen kutusuna düşsün | P2 | — |
| F018 | İlk başarı anı: ilk teslimat kutlaması (Balatro, Royal Match) | Sevilen | Var | FirstReceipt kartı var; ses+haptik tırmanışı ekle | P2 | HIS-1 |
| F019 | Eğitimi atla / tekrar izle (Apple onboarding) | Sevilen | Kısmen | Ayarlar > Yardım: rehberi sıfırla; ilk açılışta “Deneyimliyim” atlama | P2 | FTUE-1 |
| F020 | İzin isteklerini ilk açılışta sormamak (Google Play bildirim rehberi) | Sevilen | Var | Bildirim izni ancak 3. günden sonra ve “sevkiyat hazır” bağlamında | P1 | CANLI-2 |
| F021 | Hesap/oturum açma zorunlu değil (Pocket City 2) | Sevilen | Var | Hesap yok; yerel kayıt + dışa aktar korunsun | P0 | — |
| F022 | Yükleme ekranında oyun ipucu / sahne (Fortnite, Apple launching) | Karışık | Kısmen | Açılış = ilk ekranın sade taslağı, logo animasyonu ≤1 sn | P2 | MENU-1 |
| F023 | İlk girişte dil ve yazı boyutu sorusu (Erişilebilirlik rehberleri) | Sevilen | Kısmen | Cihaz dilini otomatik al; ilk açılışta tek kart: dil + yazı boyutu önizlemesi | P2 | AYAR-1 |

### Ana menü

| ID | Özellik | Algı | Bizde | Öneri | Öncelik | Modül |
|---|---|---|---|---|---|---|
| F024 | Tek büyük “Devam et” birincil düğmesi (Pocket City 2, Royal Match) | Sevilen | Var | Devam düğmesinde şehir adı + gün + küçük önizleme | P2 | MENU-1 |
| F025 | Canlı arka plan (menü arkasında kendi şehrin) (Cities: Skylines, Dorfromantik) | Sevilen | Kısmen | Menü arka planı son kayıtlı şehrin yavaş kamera turu (düşük kalite modunda statik) | P2 | MENU-1 |
| F026 | Kayıt yuvaları: önizleme + son oynama (Pocket City 2, CS2) | Sevilen | Kısmen | Yuva kartına küçük ekran görüntüsü, gün, nakit | P2 | MENU-1 |
| F027 | Haber/duyuru kartı menüde (Hay Day Daily Dirt) | Sevilen | Kısmen | Menüde tek “Yenilikler” kartı (Artie); kapanınca bir daha çıkmaz | P3 | CANLI-1 |
| F028 | Alt sekme çubuğu (Şehir / Günün Rotası / Koleksiyon / Mağaza / Ayarlar) (Clash Royale, Supercell) | Sevilen | Yok | Menüyü dikey liste yerine alt sekmeye taşı (dikeyde) | P2 | MENU-1 |
| F029 | Menüde reklam/teklif açılır penceresi (Mobil tycoon rakipleri) | Sevilen değil | Yok (iyi) | Açılışta teklif penceresi KOYMA | P0 | — |
| F030 | Hızlı oyun modları girişi (Günün Rotası, Serbest) (Mini Motorways) | Sevilen | Var | Günün Rotası kartında rekor + kalan süre | P2 | CANLI-1 |

### Ayarlar

| ID | Özellik | Algı | Bizde | Öneri | Öncelik | Modül |
|---|---|---|---|---|---|---|
| F031 | Ayarları kategorilere böl (Ses, Görüntü, Oynanış, Erişilebilirlik, Gizlilik, Hakkında) (Xbox XAG, Unity) | Sevilen | Kısmen | Sekmeli ayarlar; arama gerekmez | P1 | AYAR-1 |
| F032 | Yazı boyutu ölçeği + önizleme (Xbox XAG 102) | Sevilen | Var | Önizleme satırı ekle; en büyük boyutta taşma testi | P1 | AYAR-1 |
| F033 | Renk körü modu (palet + ikon) (Xbox XAG, Unity) | Sevilen | Yok | Deuteranopi/protanopi/tritanopi paletleri; ürün ikonları her zaman görünür | P1 | ERI-1 |
| F034 | Hareketi azalt (Xbox XAG, Apple) | Sevilen | Var | Kamera sallanması, zıplama, parçacık azaltma kapsamını belgelendir | P2 | — |
| F035 | Ayrı ses kanalları (müzik/efekt/ortam) (Unity, Roblox) | Sevilen | Var | Korunsun | P3 | — |
| F036 | Haptik aç/kapa + yoğunluk (Apple HIG, Android) | Sevilen | Var | Yoğunluk (hafif/normal) ekle | P3 | HIS-1 |
| F037 | Pil/performans ön ayarı (Pil Tasarrufu / Dengeli / Kalite) (Pocket City 2 (ısınma şikâyeti)) | Sevilen | Kısmen | Tek seçimli ön ayar: FPS 30, gölge kapalı, kalabalık az | P1 | AYAR-1 |
| F038 | Sol el / sağ el düzeni (Fortnite mobil) | Karışık | Yok | Birincil eylem çubuğunu aynala | P3 | ERI-1 |
| F039 | Kayıt yedekleme/dışa aktarma açıkça görünür (Pocket City 2, rakip şikâyetleri) | Sevilen | Var | Ayarlar > Kayıt: son yedek zamanı göster | P1 | AYAR-1 |
| F040 | Gizlilik: veri toplanmıyor açıklaması (Apple/Google mağaza kuralları) | Sevilen | Var | Sade dille tek ekran | P3 | — |
| F041 | Destek: hata kaydını kopyala (—) | Sevilen | Var | Korunsun; “sorun bildir” metni ekle | P3 | — |

### Mağaza

| ID | Özellik | Algı | Bizde | Öneri | Öncelik | Modül |
|---|---|---|---|---|---|---|
| F042 | Tek seferlik, açık fiyatlı kozmetik paketler (Pocket City 2, premium oyunlar) | Sevilen | Var | Fiyatlar mağaza sistemiyle gelmeli, uydurulmaz | P1 | — |
| F043 | Satın almadan önce önizleme (3D döndür) (Xsolla, 80.lv) | Sevilen | Kısmen | Kozmetik kartında 3D döner önizleme + “şehrimde dene” (geçici) | P1 | MAG-1 |
| F044 | Paket içeriği açıkça listelenmiş (80.lv) | Sevilen | Var | Her pakette içerik listesi + “zaten sahip” etiketi | P2 | MAG-1 |
| F045 | Satın alımları geri yükle görünür (Apple kuralları) | Sevilen | Var | Korunsun | P0 | — |
| F046 | Sahte indirim / geri sayım / “sadece bugün” (F2P geneli) | Sevilmeyen | Yok (iyi) | KOYMA | P0 | — |
| F047 | Sanal para katmanı (elmas→para) (SimCity BuildIt, Hay Day) | Sevilmeyen | Yok (iyi) | Doğrudan gerçek para fiyatı; ara para birimi yok | P0 | — |
| F048 | Şans kutusu / loot box (Monopoly Go, Clash Royale) | Sevilmeyen | Yok (iyi) | KOYMA | P0 | — |
| F049 | Reklamları kaldır tek seferlik ürün (Rakip yorumlar) | Sevilen | Var | remove_ads ürünü tanımlı; fiyat mağazadan | P1 | — |
| F050 | Destekçi/kurucu paketi (geliştiriciyi destekle) (Indie premium oyunlar) | Sevilen | Var | founder_pack: hikâye metni ekle (kim, neden) | P2 | MAG-1 |
| F051 | Mağazayı akış ortasında açma (F2P) | Sevilmeyen | Yok (iyi) | Mağaza yalnız oyuncu isteğiyle açılır | P0 | — |
| F052 | Battle pass / sezon kartı (Fortnite, F2P) | Karışık | Yok | Şimdilik yok; ileride ücretsiz, süresi dolmayan “Sezon defteri” düşünülebilir | P3 | İleri |

### Menüler / paneller

| ID | Özellik | Algı | Bizde | Öneri | Öncelik | Modül |
|---|---|---|---|---|---|---|
| F053 | Alttan açılan panel (bottom sheet), yarım/tam yükseklik (Google Maps desenleri, Hay Day) | Sevilen | Kısmen | Tüm paneller 2 yükseklik: %45 ve %90; sürükle-kapat | P1 | UI-7 |
| F054 | Filtre çipleri (ürün/mesafe/kâr) (Transport Fever 2 şikâyeti) | Sevilen | Yok | UI-3: sözleşme ve filo listelerinde çip filtreler | P1 | UI-3 |
| F055 | Toplu işlem (tüm kamyonları yükselt / hatta ata) (Transport Fever 2) | Sevilen | Yok | Filo panelinde çoklu seçim | P2 | UI-3 |
| F056 | Kart başına tek kâr satırı (Mini Motorways (sadelik)) | Sevilen | Kısmen | UI-3 | P1 | UI-3 |
| F057 | Geri tuşu / dışarı dokun kapat tutarlılığı (Mobil UX) | Sevilen | Kısmen | Her panel: X, geri tuşu, dışarı dokun aynı davranış; testle doğrula | P1 | UI-7 |
| F058 | Derin menü yerine en fazla 2 seviye (Clash Royale) | Sevilen | Kısmen | Bilgi mimarisi haritası çıkar; 3. seviye varsa birleştir | P2 | UI-7 |
| F059 | Boş durum ekranları (öneri + eylem) (Mobil UX) | Sevilen | Kısmen | Her boş liste: 1 cümle + 1 düğme | P2 | UI-7 |

### Semboller / ikonlar

| ID | Özellik | Algı | Bizde | Öneri | Öncelik | Modül |
|---|---|---|---|---|---|---|
| F060 | Tek ikon seti, tek çizgi kalınlığı (Supercell, Pixune örnekleri) | Sevilen | Kısmen | lucide + el çizimi ikonlar karışık; envanter çıkar, tek stile indir | P1 | IKON-1 |
| F061 | İkon + etiket (sadece ikon değil) (XAG, Unity mobil UI) | Sevilen | Kısmen | Alt çubukta kısa etiket; dar ekranda uzun basışta ipucu | P1 | IKON-1 |
| F062 | Ürün ikonları: renk + şekil (Mini Metro, XAG) | Sevilen | Kısmen | Her ürün ayrı siluet (buğday başağı, mısır koçanı, zeytin dalı…) | P1 | IKON-1 |
| F063 | Rozet/sayaç dili (kırmızı nokta = eylem gerekli) (Supercell) | Sevilen | Kısmen | Rozet yalnız eylem gerekirse; bilgi için rozet yok | P2 | IKON-1 |
| F064 | Uygulama ikonu: tek nesne, büyük siluet, karakter/araç (AppTweak, AppsFlyer, Towerlands testi) | Sevilen | Kısmen | 3 aday: kamyon önden, Artie yüzü, depo+kamyon; mağaza testi yayın sonrası | P2 | IKON-1 |
| F065 | Durum ikonları (bozuk yol, depo dolu, bekleyen hasat) (Township, Hay Day) | Sevilen | Kısmen | Haritada tek tip konuşma balonu ikonları | P1 | UI-4 |

### Bildirimler

| ID | Özellik | Algı | Bizde | Öneri | Öncelik | Modül |
|---|---|---|---|---|---|---|
| F066 | Bağlamsal izin isteği (önce değer) (Google Play, Flaregames) | Sevilen | Yok | İleride (cihaz sürümü): “Sevkiyat hazır olunca haber verelim mi?” | P2 | CANLI-2 |
| F067 | Günde en fazla 1 bildirim, oyuncu kontrollü (OneSignal, Google) | Sevilen | Yok | Ayarlarda tür bazlı aç/kapa | P2 | CANLI-2 |
| F068 | Suçlayıcı / baskıcı bildirim dili (Duolingo eleştirileri) | Sevilmeyen | — | Artie dili davetkâr: “Kamyonlar hazır, keyfin olunca gel” | P1 | CANLI-2 |

### Ekonomi / ilerleme

| ID | Özellik | Algı | Bizde | Öneri | Öncelik | Modül |
|---|---|---|---|---|---|---|
| F069 | Bekleme süresi duvarı (para ile hızlandır) (SimCity BuildIt) | Sevilmeyen | Yok (iyi) | Asla ödemeli hızlandırma yok; hız düğmesi ücretsiz | P0 | — |
| F070 | Depo sınırını para kapısı yapma (SimCity BuildIt) | Sevilmeyen | Yok (iyi) | Depo kapasitesi oyun içi yükseltme ile | P0 | — |
| F071 | Sipariş panosu (kamyon/tekne siparişleri) (Hay Day, Township) | Sevilen | Var | Sözleşmeler; ödül önizlemesi ve “kısa/uzun” etiketleri | P2 | UI-3 |
| F072 | Koleksiyon albümü (setleri tamamla) (Monopoly Go, Animal Crossing) | Sevilen | Var | Koleksiyonlar mevcut; set tamamlama ödülü kozmetik + Artie kutlaması | P2 | CANLI-1 |
| F073 | Kart takası (sosyal) (Monopoly Go) | Sevilen | Yok | Hesap gerekmeyen kod ile kozmetik tasarım paylaşımı (ileride) | P3 | İleri |
| F074 | Tatmin edici sayı büyümesi (juice) (Balatro) | Sevilen | Kısmen | Gün sonu özetinde sayı sayma + ses tırmanışı | P2 | HIS-1 |
| F075 | Başarısızlık olmayan rahat mod (Townscaper, Dorfromantik) | Sevilen | Var | Serbest Oyun menüde “Rahat mod” etiketiyle öne çıksın | P2 | MENU-1 |
| F076 | Zorluk / mücadele modları (Mini Motorways Challenge City) | Sevilen | Kısmen | Şehir Laboratuvarı’ndan kurallı haftalık senaryolar | P2 | CANLI-1 |
| F077 | Rastgele olaylar (fırtına, festival) (Township, CS) | Karışık | Kısmen | Olayları fırsat olarak çerçevele (festival = ekstra sipariş) | P3 | CANLI-1 |
| F078 | Reklamla ilerleme kilidi (Mobil tycoon rakipleri) | Sevilmeyen | Yok (iyi) | KOYMA; ödüllü reklam olacaksa isteğe bağlı küçük bonus | P0 | — |
| F079 | İsteğe bağlı ödüllü reklam (YouGov, Unity) | Karışık | Kısmen | adShield: ilk yol/ilk sevkiyat/kayıt kurtarmada asla; günde tavan | P1 | — |
| F080 | Çevrimdışı ilerleme (Idle oyunlar) | Sevilen | Kısmen | Sınırlı çevrimdışı gelir (örn. 2 saate kadar) + özet kartı | P2 | CANLI-1 |

### Sosyal / viral

| ID | Özellik | Algı | Bizde | Öneri | Öncelik | Modül |
|---|---|---|---|---|---|---|
| F081 | Spoiler vermeyen emoji sonuç kartı (Wordle) | Sevilen | Yok | Günün Rotası: 📦🟩🟩🟨⬜ + kâr yüzdesi + #CargoDistrict; Web Share API / panoya kopyala | P0 | SOS-1 |
| F082 | Herkes aynı günlük meydan okuma (Wordle, Mini Motorways) | Sevilen | Var | Günün Rotası tohumu tarihe bağlı; korunsun | P1 | — |
| F083 | Fotoğraf modu (HUD gizle, filtre, kadraj) (Cities: Skylines II) | Sevilen | Yok | HUD gizle + saat/hava seç + çerçeve + kaydet | P1 | SOS-1 |
| F084 | Kısa zaman atlama klibi (timelapse) (CS, TikTok trendleri) | Sevilen | Yok | Gün 1 → bugün otomatik kare dizisi (yerel kayıt, en fazla 30 kare) | P2 | SOS-2 |
| F085 | Şehir kodu paylaşımı (tohum + düzen) (Townscaper) | Sevilen | Kısmen | Dışa aktar/yapıştır var; kısa kod + QR | P3 | SOS-2 |
| F086 | Tatmin edici “an”lar (ASMR, temizlik) (TikTok hiper-casual) | Sevilen | Kısmen | Hasat dalgası, kamyon konvoyu, depo dolma animasyonu | P2 | HIS-1 |
| F087 | Yayıncı dostu kaotik anlar (Vampire Survivors) | Sevilen | Kısmen | Büyük teslimat dalgası / trafik sıkışması kurtarma görsel olarak okunur olsun | P3 | SOS-2 |
| F088 | Yanıltıcı reklam (oyunda olmayan mekanik) (Mobil F2P) | Sevilmeyen | — | Tanıtım klipleri yalnız gerçek oynanıştan | P0 | — |

### Canlı içerik / günlük

| ID | Özellik | Algı | Bizde | Öneri | Öncelik | Modül |
|---|---|---|---|---|---|---|
| F089 | Günlük seri + affedici koruma (Duolingo) | Sevilen | Yok | Günün Rotası serisi; haftada 1 ücretsiz “mola günü” | P1 | CANLI-1 |
| F090 | Etkinlikleri çekirdek döngüye bağlama (Township) | Sevilen | Kısmen | Haftalık tema: “Hasat Haftası” = tahıl sözleşmeleri ×1,2 | P2 | CANLI-1 |
| F091 | Şehir gazetesi / haberler (Hay Day Daily Dirt) | Sevilen | Var | Artie haberleri + cityNews; haftalık özet sayfası | P3 | — |
| F092 | Mevsimler ve mevsimlik süs (Stardew, Animal Crossing) | Sevilen | Kısmen | Mevsim döngüsü (görsel + ürün verimi küçük etki) | P2 | İleri |
| F093 | Süresi dolan FOMO etkinlik ödülleri (F2P) | Sevilmeyen | — | Kaçırılan ödüller sonra yeniden kazanılabilir | P0 | — |
| F094 | Haftalık meydan okuma tablosu (yerel) (Mini Motorways) | Sevilen | Kısmen | Haftalık en iyi skorlar yerel; çevrimiçi lider tablosu hesap gerektirir → şimdilik yok | P3 | CANLI-1 |

### Ses / his (juice, haptik)

| ID | Özellik | Algı | Bizde | Öneri | Öncelik | Modül |
|---|---|---|---|---|---|---|
| F095 | Anlamlı haptik (başarı/uyarı/hata ayrı) (Apple HIG, Android) | Sevilen | Var | Haptik haritası belgesi: hangi olay hangi tür | P2 | HIS-1 |
| F096 | Dokunuş geri bildirimi (basılma animasyonu) (Royal Match) | Sevilen | Kısmen | Tüm düğmeler basılınca %96 ölçek + ses | P2 | HIS-1 |
| F097 | Teslimatta para sesi + uçan sayı (Hay Day, idle) | Sevilen | Kısmen | Uçan “+₺” etiketleri birleştirilsin (yığılma yok) | P2 | HIS-1 |
| F098 | Sakin ortam müziği (Townscaper, Dorfromantik) | Sevilen | Var | Gece/gündüz geçişinde müzik değişimi | P3 | İleri |

### Erişilebilirlik

| ID | Özellik | Algı | Bizde | Öneri | Öncelik | Modül |
|---|---|---|---|---|---|---|
| F099 | Minimum dokunma hedefi 44 px (Apple HIG, XAG) | Sevilen | Var | ui_tour denetimi her sürümde | P0 | — |
| F100 | Kontrast oranı ≥4,5:1 (XAG 102) | Sevilen | Kısmen | #FFF5DC / #102C40 iyi; ikincil metinleri ölç | P1 | ERI-1 |
| F101 | Zamana bağlı baskıyı kapatma (XAG) | Sevilen | Kısmen | Sözleşme süreleri “rahat” modda kapanabilir | P2 | ERI-1 |
| F102 | Ekran okuyucu etiketleri (aria) (Roblox, Unity) | Sevilen | Kısmen | Menü ve mağaza düğmelerinde aria-label denetimi | P2 | ERI-1 |
| F103 | Altyazı/metin her sesli içerik için (XAG) | Sevilen | Var | Artie metin tabanlı; korunsun | P3 | — |

### Harita araçları

| ID | Özellik | Algı | Bizde | Öneri | Öncelik | Modül |
|---|---|---|---|---|---|---|
| F104 | Sürükle-çiz yol (tek hareket) (Mini Motorways, shapez) | Sevilen | Var | Korunsun; uzun yolda kaydırma kenar desteği | P2 | — |
| F105 | Geri al (son 5 işlem) (Townscaper, shapez) | Sevilen | Kısmen | Yol/tarla/yıkım için geri al düğmesi (para iadesi) | P1 | HARITA-1 |
| F106 | Izgara/geçerli alan vurgusu (Islanders, Pocket City) | Sevilen | Var | Tarla için 3×3 önizleme mevcut | P3 | — |
| F107 | Toplu yıkım / alan seçimi (Pocket City 2) | Sevilen | Yok | Buldozer: sürükle-seç | P2 | HARITA-1 |
| F108 | Tarla şablonları (kopyala-yapıştır) (Factorio/shapez blueprint) | Sevilen | Yok | Son tarla ayarını hatırla; “aynısından” düğmesi | P3 | HARITA-1 |
| F109 | Katman görünümleri (trafik, depo doluluğu, mahalle) (Cities: Skylines, Pocket City) | Sevilen | Kısmen | Tek “katman” düğmesi; 3 katman | P2 | UI-4 |

## 3. Kaçınılacaklar

| Desen | Nerede | Bizim kuralımız |
|---|---|---|
| Zorunlu geçiş reklamı (interstitial) akış ortasında | Mobil tycoon rakipleri | adShield: ilk yol, ilk sevkiyat, kayıt kurtarma sırasında reklam yok; zorunlu reklam yok |
| Reklamla kilitlenen ilerleme | City Transportation Tycoon, LogiTycoon | İlerleme asla reklama bağlı değil |
| Bekleme süresi + ödemeli hızlandırma | SimCity BuildIt | Hız düğmesi ücretsiz; zamanlayıcı satılmaz |
| Depo sınırını para kapısı yapmak | SimCity BuildIt | Kapasite oyun içi yükseltme |
| Ara sanal para birimi (elmas) | F2P geneli | Gerçek para fiyatı doğrudan; fiyat uydurulmaz |
| Şans kutusu / loot box | Monopoly Go, F2P | Yok |
| Sahte indirim / geri sayım / “son şans” | F2P mağazaları | Yok |
| FOMO etkinlik ödülleri (bir daha gelmez) | Battle pass sistemleri | Kaçırılan içerik sonra kazanılabilir |
| Açılışta teklif pop-up’ı | F2P geneli | Mağaza yalnız oyuncu isteğiyle |
| Kapatma düğmesini gizlemek / küçük X | F2P reklam ve teklifler | Tüm kapatma hedefleri ≥44 px, sağ üst sabit |
| Suçlayıcı bildirim dili | Alışkanlık uygulamaları | Artie davetkâr dil kullanır |
| Bağlamsız izin isteği (ilk açılış) | Mobil oyunlar | İzin yalnız bağlamda ve değer görüldükten sonra |
| Uzun zorunlu eğitim | Mobil oyunlar | Yap-göster, atlanabilir |
| Hesap/kayıt duvarı | Mobil oyunlar | Gerçek hesap yok |
| İlerleme kaybı / bozuk kayıt | LogiTycoon, rakip yorumlar | Kayıt sanitize + dışa aktar + kurtarma reklamsız |
| Yanıltıcı tanıtım reklamları | Mobil F2P (ASA kararları) | Yalnız gerçek oynanış görüntüsü |
| Ekranı kapatan bildirim yığını | Mobil kurucular | Dikeyde tek toast + gelen kutusu (3.34.0) |
| Etiketsiz ikonlar | Mobil UI | İkon + kısa etiket |
| Sadece renkle anlam | Genel | Renk + şekil + ikon |
| Isınma/pil tüketimi kontrolsüz | Pocket City 2, 3D mobil | Pil tasarrufu ön ayarı |
| Diğer oyunların görünümünü kopyalamak | — | Desen alınır, görünüm alınmaz |
| Hak sahipliğini düzenlenebilir kayıttan türetmek | — | Haklar mağaza sisteminden |

## 4. Geliştirme paketi (önerilen sıra)

### 1. UI-2 · Seçim ve eylem kartı (efor M, bağımlılık: 3.34.0)

- **Kapsam:** Yapıya dokun → tek satır kart (ad, durum, 2–3 birincil eylem); Bilgi/Taşı/Döndür/Kaldır ikincil menüde; önizlemede etki rozeti
- **Kabul:** Her yapı tipinde kart ≤1 satır başlık; birincil eylem ≤2 dokunuş; 390×844’te haritanın ≥%60’ı görünür; tüm hedefler ≥44 px

### 2. SOS-1 · Paylaşım kartı + fotoğraf modu (efor M, bağımlılık: Günün Rotası)

- **Kapsam:** Günün Rotası emoji sonuç kartı (panoya kopyala / Web Share); fotoğraf modu: HUD gizle, saat/hava, çerçeve, PNG kaydet
- **Kabul:** Paylaşım metni kişisel veri içermez; Web Share yoksa panoya kopyalama; fotoğraf modunda HUD tamamen gizli; konsol hatası 0

### 3. CANLI-1 · Günlük ritim (efor M, bağımlılık: SOS-1)

- **Kapsam:** Günün Rotası serisi + haftalık mola günü; “sen yokken” özeti; haftalık tema; koleksiyon set ödülü
- **Kabul:** Seri sayacı yeniden açılışta korunur (sanitize testli); mola günü haftada 1; özet kartında reklam yok

### 4. UI-3 · Sözleşme ve filo kartları (efor M, bağımlılık: UI-2)

- **Kapsam:** Birincil eylem sağda sabit, tek kâr satırı, filtre çipleri, çoklu seçim
- **Kabul:** 50 sözleşmede filtre <100 ms; kart başına tek sayı satırı; çoklu seçim + toplu ata

### 5. IKON-1 · İkon ve sembol sistemi (efor M, bağımlılık: —)

- **Kapsam:** İkon envanteri; tek çizgi kalınlığı; ürün siluetleri; rozet kuralı; uygulama ikonu 3 aday
- **Kabul:** Tüm ikonlar tek kaynakta listelenmiş; her ürünün ayrı silueti; alt çubukta etiket; ikon adayları 1024 px taslak

### 6. AYAR-1 · Ayarlar yeniden düzeni (efor M, bağımlılık: —)

- **Kapsam:** Sekmeler (Ses/Görüntü/Oynanış/Erişilebilirlik/Kayıt/Hakkında); pil ön ayarı; yazı önizlemesi; son yedek zamanı; rehberi sıfırla
- **Kabul:** Her ayar ≤2 dokunuşta; en büyük yazıda taşma yok; pil ön ayarı FPS’i 30’a düşürür (tarayıcıda gözlendi)

### 7. ERI-1 · Erişilebilirlik paketi (efor M, bağımlılık: IKON-1)

- **Kapsam:** Renk körü paletleri; kontrast denetimi; rahat modda süre baskısı kapalı; aria etiketleri; sol el düzeni
- **Kabul:** 3 palet simülasyon ekran görüntüsü; ikincil metin kontrastı ≥4,5:1; aria eksik düğme 0

### 8. MENU-1 · Ana menü ve açılış (efor M, bağımlılık: AYAR-1)

- **Kapsam:** Devam kartında önizleme; canlı arka plan; alt sekmeler (dikey); Rahat mod etiketi; açılış ≤1 sn
- **Kabul:** Devam tek dokunuş; menüde teklif pop-up’ı yok; düşük kalite modunda statik arka plan

### 9. MAG-1 · Mağaza vitrini (efor M, bağımlılık: IKON-1)

- **Kapsam:** 3D önizleme, “şehrimde dene” (geçici), içerik listesi, sahip etiketi, kurucu paketi hikâyesi
- **Kabul:** Fiyat yalnız mağaza sisteminden (uydurma yok); test modu bandı korunur; sahiplik kayıttan türetilmez; geri yükle görünür

### 10. HIS-1 · His ve cila (efor S, bağımlılık: —)

- **Kapsam:** Haptik haritası, düğme basılma animasyonu, ilk teslimat kutlaması, gün sonu sayı sayma, birleşik uçan para
- **Kabul:** Hareketi azalt açıkken animasyonlar kısalır; haptik kapalıyken titreşim 0; cihazda doğrulanmadan “cihazda doğrulandı” yazılmaz

### 11. UI-4 · Zincir ve katman görünümü (efor L, bağımlılık: UI-3)

- **Kapsam:** Ürüne dokun → akış çizgisi; katman düğmesi (trafik/depo/mahalle); harita durum balonları
- **Kabul:** Akış çizgisi ürün rengi + desen; katman değişimi <1 kare gecikme hissi; 60 yapıda FPS düşüşü ölçülür

### 12. HARITA-1 · Harita araçları (efor M, bağımlılık: —)

- **Kapsam:** Geri al (son 5), alan seçerek yıkım, “aynısından” tarla
- **Kabul:** Geri al parayı iade eder; kayıt sonrası geri al yığını temizlenir; testler

### 13. UI-5 · Kamera pusulası (efor S, bağımlılık: —)

- **Kapsam:** Dört düğme → tek pusula
- **Kabul:** Dokun: kuzey; basılı tut: döndür; dikeyde panel açıkken gizli

### 14. UI-6 · Şirket paneli (efor S, bağımlılık: UI-2)

- **Kapsam:** 3 sayı kartı + sıradaki adım
- **Kabul:** Sıradaki adım her durumda dolu; boş durum metni

### 15. UI-7 · Panel ve tek el düzeni (efor M, bağımlılık: UI-2)

- **Kapsam:** Bottom sheet iki yükseklik; kapanma tutarlılığı; gelen kutusu kategorileri; boş durumlar
- **Kabul:** Tüm paneller X/geri/dışarı dokun ile kapanır (testli); birincil eylemler alt %40’ta

### 16. FTUE-1 · Bağlamsal açılım (efor M, bağımlılık: MENU-1)

- **Kapsam:** Tarla/operasyon/hava/liman ilk ihtiyaçta Artie + vurgu; “deneyimliyim” atlama
- **Kabul:** Yeni oyuncu ilk 10 dk’da en fazla 3 yeni sistemle karşılaşır (emülasyonda test)

### 17. CANLI-2 · Bildirimler (cihaz sürümü) (efor M, bağımlılık: Mağaza/cihaz)

- **Kapsam:** Bağlamsal izin; günde ≤1; tür bazlı aç/kapa; davetkâr dil
- **Kabul:** Yalnız Capacitor yapısında; tarayıcıda devre dışı; cihazda doğrulanana kadar “kodda var”

### 18. SOS-2 · Timelapse ve şehir kodu (efor L, bağımlılık: SOS-1)

- **Kapsam:** Gün kareleri → klip; kısa şehir kodu + QR
- **Kabul:** Kare deposu kayıt dosyasından ayrı; 30 kare tavanı; kod içe aktarılınca kozmetik hak vermez

### 19. LOJ-1 · Hat karnesi (efor M, bağımlılık: UI-3) — *3.40.2 eki, Shipping Manager analizi*

- **Kapsam:** Hat başına son 7 oyun günü gelir/maliyet/net, sefer, boşta oranı; listede tek satır + 7 günlük çubuk; kural tabanlı tek öneri; gün sonunda en iyi/en zayıf hat
- **Kabul:** Net defterle birebir (test); 10 hatta panel <16 ms; SAVE_VERSION 16, eski kayıt boş tamponla açılır

### 20. LOJ-2 · "Bunu hat yap" (efor M, bağımlılık: LOJ-1)

- **Kapsam:** Tamamlanan sözleşme fişinden aynı rota ile hat taslağı; 3. elle tekrarda bir kez öneri kartı; hat sayısı satılmaz
- **Kabul:** Fişten hat ≤2 dokunuş; öneri oturum başına ≤1; rehber akışında gösterilmez

### 21. EKO-1 · Piyasa dalgası (efor S–M, bağımlılık: CANLI-1)

- **Kapsam:** Oyun gününde 1–2 kez 2 oyun saatlik fırsat penceresi (talep ×1,3 / toptan %15 ucuz); yalnız fırsat, ceza yok; oyun saatine bağlı
- **Kabul:** Kayıt biçimi değişmez; Günün Rotası'nda kapalı; TS↔C# eşlik testleri geçer

### 22. MOD-1 · Rahat / Usta (efor M, bağımlılık: AYAR-1; ERI-1 F101 ile birleşir)

- **Kapsam:** Şehir başına seçim; Rahat: süre cezası yok, kredi faizi yok, günde 1 reklamsız teklif yenileme; Usta: bugünkü denge
- **Kabul:** Rahatta ceza 0 (test); mod kayıtta korunur (SAVE_VERSION 16, LOJ-1 ile tek atlama); Günün Rotası her zaman Usta

### 23. ADIL-1 · Adil ekonomi kilidi (efor S, bağımlılık: —)

- **Kapsam:** `docs/ADIL_EKONOMI.md` (satılabilir / satılmaz listesi); mağaza ürünlerinin yalnız kozmetik/reklam alanına dokunduğunu doğrulayan test; ikinci para birimi yok
- **Kabul:** Test kırmızıyken yeni ürün eklenemez; MAG-1'den önce biter

### 24. KAYIT-1 · Kayıt güveni (efor S, AYAR-1'e katıldı)

- **Kapsam:** Son yedek zamanı, tek dokunuş dışa aktarma, iOS ana ekran kaydının Safari'den ayrı olduğu bilgisi, 7 günde bir kapatılabilir hatırlatma
- **Kabul:** İlk yol / ilk sevkiyat / kayıt kurtarmada hatırlatma yok

### Güncel sıra (3.40.2)

UI-2 ✓ → SOS-1 ✓ → CANLI-1 ✓ → UI-3 ✓ → IKON-1 ✓ → TASARIM-1 ✓ → **AYAR-1 (+KAYIT-1)** → **LOJ-1** → **LOJ-2** → **ADIL-1** → ERI-1 (+**MOD-1**) → **EKO-1** → MENU-1 → MAG-1 → HIS-1 → UI-4 → HARITA-1 → UI-5 → UI-6 → UI-7 → FTUE-1 → CANLI-2 → SOS-2.
Gerekçe ve ayrıntı: `docs/arastirma/SHIPPING_MANAGER_ANALIZI_VE_GELISTIRME_RAPORU.md`.

## 5. Oyun profilleri

- **Pocket City 2** (Şehir kurma (mobil), Premium, reklamsız). Sevilen: Tek seferlik ödeme; bekleme süresi yok; dokunmatik kontroller ve doğrudan inşa; üçüncü şahıs karakterle şehirde dolaşma. Şikâyet: Büyük şehirde ısınma ve pil; menü derinliği yeni oyuncuyu yorabiliyor. Ders: Adil para modeli tek başına övgü sebebi; performans/pil ayarı görünür olmalı. Kaynak: [S06](https://toucharcade.com/2023/04/18/pocket-city-2-review-mobile-iphone-ipad-premium-city-builder/), [S07](https://gamingonphone.com/reviews/pocket-city-2-game-review), [S08](https://www.pocketgamer.com/pocket-city/pocket-city-review-an-addictive-city-builder-without-the-wait-time/)
- **SimCity BuildIt** (Şehir kurma F2P, F2P + IAP + zamanlayıcı). Sevilen: Tanınan marka, sosyal ticaret, canlı şehir hissi. Şikâyet: Depo sınırı, zamanlayıcı duvarları, 2.0 güncellemesiyle güven kaybı, “ödemeden ilerleyemiyorum” algısı. Ders: Depo/zamanlayıcıyı para kapısına çevirme; güncellemelerde oyuncu güvenini koru. Kaynak: [S09](https://www.deconstructoroffun.com/blog//2015/02/simcity-buildit-nice-town-but-would-you.html), [S10](https://forums.ea.com/discussions/simcity-buildit-en/serious-concerns-about-the-2-0-update-monetization-and-player-trust/13108382)
- **Township** (Çiftlik + kasaba F2P, F2P + IAP + etkinlik). Sevilen: Etkinliklerin çekirdek döngüye bağlanması; mini oyun etkinlikleri; tren/uçak/liman teslimatları. Şikâyet: Reklamlarda gösterilen oyunun gerçek oyunla uyuşmaması; geç oyunda bekleme. Ders: Etkinlikler yeni bir mod değil, mevcut teslimat döngüsünün süsü olsun. Kaynak: [S11](https://www.deconstructoroffun.com/blog/2020/10/13/how-playrix-township-became-a-billion-dollar-game), [S12](https://medium.com/game-design-post/township-leads-the-way-in-the-events-with-mini-games-trend-9faf960b2546), [S13](https://gameanalytics.com/blog/mid-core-success-part-2-retention)
- **Hay Day** (Çiftlik + ticaret, F2P + IAP). Sevilen: Kamyon/tekne siparişleri, oyuncular arası pazar, Daily Dirt gazetesi, sevimli geri bildirim. Şikâyet: Geç seviyede bekleme süreleri, elmas baskısı. Ders: Sipariş panosu + gazete = CD sözleşmeleri + Artie haberleri; dokunsal hasat hissi. Kaynak: [S69](https://hayday.fandom.com/wiki/Daily_Dirt), [S70](https://apps.apple.com/gb/app/hay-day/id506627515), [S71](https://www.deconstructoroffun.com/blog//2013/01/behind-success-of-hay-day.html)
- **Mini Motorways** (Ulaşım bulmaca, Premium / Apple Arcade). Sevilen: Minimal UI, renkli akış, günlük/haftalık görevler, Challenge City. Şikâyet: Oturum kaybı sonrası baştan başlama bazılarına sert gelebilir. Ders: Günün Rotası için skor tablosu + kurallı mücadele modları; minimal HUD. Kaynak: [S54](https://dinopoloclub.com/2021/12/09/challenge-city-update-mini-motorways-ramps-up-with-all-new-challenge-mode/), [S55](https://dinopoloclub.com/2023/05/04/buckle-up-for-new-daily-challenges-with-the-extra-for-experts-update/)
- **Mini Metro** (Ulaşım bulmaca, Premium). Sevilen: Harita=arayüz; sade renk dili; günlük mücadele. Şikâyet: Derinlik isteyenlere sığ gelebilir. Ders: Ürün/hat renk kodu tüm arayüzde tutarlı olmalı. Kaynak: [S83](https://store.steampowered.com/app/287980/Mini_Metro/)
- **Transport Tycoon (mobil)** (Ulaşım tycoon, Premium). Sevilen: Derin simülasyon, klasik his. Şikâyet: Küçük ekranda menü yoğunluğu, ince dokunuş gerektiren araçlar. Ders: Derinliği koru ama araçları büyük dokunma hedefli yap. Kaynak: [S80](https://toucharcade.com/2013/10/07/transport-tycoon-review-all-aboard-for-a-great-ride/), [S81](https://marco.org/2013/10/03/transport-tycoon-ios-review), [S82](https://www.makeuseof.com/tag/management-geeks-rejoice-as-transport-tycoon-arrives-on-ios/)
- **Transport Fever 2** (Ulaşım tycoon (PC), Premium). Sevilen: Gerçekçi hatlar, mod desteği. Şikâyet: Araç yöneticisinin hantallığı, toplu işlem eksikliği. Ders: Filo panelinde toplu işlem ve filtre şart. Kaynak: [S91](https://steamcommunity.com/app/1066780/discussions/0/3855581440180045799)
- **City Transportation Tycoon / Transport Tycoon Empire / LogiTycoon / Freight Terminal Tycoon** (Mobil tycoon (F2P), F2P + yoğun reklam). Sevilen: Kolay başlangıç, idle gelir. Şikâyet: Zorunlu reklamlar, reklamla kilitlenen ilerleme, hatalar, “para tuzağı” yorumları, ilerleme kaybı. Ders: Rakiplerin 1 yıldızlı yorumlarının çoğu reklam ve kayıp ilerleme: CD’nin reklam kalkanı ve kayıt kurtarma büyük farklılaştırıcı. Kaynak: [S01](https://play.google.com/store/apps/details?id=com.tummygames.citytransportationtycoon), [S02](https://apps.apple.com/gb/app/transport-tycoon-empire-city/id1600499589), [S03](https://apps.apple.com/gb/app/logitycoon-transport-game/id1344487988), [S04](https://play.google.com/store/apps/details?id=com.freight.terminal.tycoon), [S05](https://play.google.com/store/apps/details?id=tycoon.train.truck.station.building.simulator.manager.games.aldagames.com)
- **Truckers of Europe 3** (Kamyon sürüş sim, F2P + reklam). Sevilen: Araç detayı, Avrupa haritası. Şikâyet: Reklam yoğunluğu, performans. Ders: Araç kozmetiği satılabilir değer; reklam frekansı rahatsız ediyor. Kaynak: [S66](https://apps.apple.com/app/id1630315603)
- **Townscaper** (Oyuncak kurucu, Premium). Sevilen: Hedefsiz, başarısızlık yok, her dokunuşta güzel sonuç. Şikâyet: Hedef isteyenler için kısa. Ders: Serbest Oyun modu “başarısız olmayan” rahat mod olarak öne çıkarılmalı. Kaynak: [S14](https://www.pcgamer.com/townscapers-developer-on-how-its-radically-casual-design-is-inspiring-a-new-wave-of-low-stress-builders-to-adapt-the-blueprint)
- **Dorfromantik** (Rahat kurucu/bulmaca, Premium). Sevilen: Sakin, net görev rozetleri, kaossuz şehir. Şikâyet: Uzun vadeli içerik sınırlı. Ders: Görevleri haritada küçük rozetlerle göster, panelde değil. Kaynak: [S15](https://www.digitaltrends.com/?p=3063350), [S16](https://www.gamesradar.com/have-you-tried-a-city-builder-without-the-chaos-of-well-cities-in-dorfromantik)
- **Islanders** (Minimal kurucu, Premium). Sevilen: Yerleştirme önizlemesinde puan gösterimi. Şikâyet: Kısa. Ders: Yerleştirme önizlemesinde “+kâr/+mahalle” tahmini göster. Kaynak: [S17](https://nodal.gg/game/islanders-1046030)
- **shapez (mobil)** (Fabrika/otomasyon, Premium). Sevilen: Mobilde fabrika oyunu: büyük dokunma hedefleri, sezgisel bant çizimi. Şikâyet: Karmaşıklık artınca ekran dar. Ders: Üretim zinciri görselleştirmesi (UI-4) için referans desen. Kaynak: [S44](https://www.pocketgamer.com/shapez/launches-on-mobile), [S45](https://apps.apple.com/us/app/shapez-mobile/id6450830779)
- **Stardew Valley / Animal Crossing** (Rahat yaşam sim, Premium). Sevilen: Koleksiyon, mevsimler, karakter ilişkileri, kendi hızında oynama. Şikâyet: Bazı görevler yavaş. Ders: Koleksiyon albümü ve mevsimlik süs; Artie ile karakter bağı. Kaynak: [S58](https://www.nintendolife.com/news/2021/03/soapbox_why_do_people_love_games_like_stardew_valley_and_animal_crossing), [S59](https://uxdesign.cc/the-calm-and-charm-of-cosy-games-in-a-chaotic-world-7f29dbd8f4d9)
- **Cities: Skylines II** (Şehir kurma (PC), Premium + DLC). Sevilen: Fotoğraf modu, sinematik kamera, topluluk paylaşımı (Hall of Fame). Şikâyet: Çıkıştaki performans sorunları. Ders: Fotoğraf modu + paylaşım kartı organik büyüme kanalı. Kaynak: [S56](https://www.paradoxinteractive.com/games/cities-skylines-ii/features/cinematic-camera-photo-mode), [S57](https://github.com/toverux/HallOfFame)
- **Royal Match** (Match-3, F2P + IAP). Sevilen: Çok hafif eğitim, anında oynama, yükseltmeleri otomatik öne çıkarma, cilalı his. Şikâyet: Zor seviyeler ve can sistemi. Ders: İlk dakikada oyna, açıklama sonra; yeni özelliği bağlamında aç. Kaynak: [S21](https://funovus.com/blogs/royal-match-dominates-match-3-what-can-all-designers-learn), [S22](https://www.gamigion.com/?p=24385), [S23](https://start.playtestcloud.com/blog/perfecting-the-first-time-user-experience-in-mobile-games)
- **Monopoly Go** (Parti/zar, F2P + IAP). Sevilen: Albüm/kart takası, arkadaş etkinlikleri, sosyal paylaşım. Şikâyet: Agresif para kurgusu, kumar benzeri mekanikler eleştirisi. Ders: Albüm fikri iyi; şans kutusu ve FOMO kısmı alınmamalı. Kaynak: [S25](https://www.pocketgamer.biz/feature/82065/deconstructing-monopoly-go), [S26](https://www.pocketgamer.biz/what-monopoly-go-can-teach-developers-about-building-lasting-player-communities/), [S27](https://www.fastcompany.com/91150220/addictive-design-mobile-game-monopoly-go-scopely)
- **Wordle** (Günlük bulmaca, Ücretsiz). Sevilen: Günde bir bulmaca, herkes aynı bulmaca, spoiler vermeyen emoji ızgarası paylaşımı. Şikâyet: —. Ders: Günün Rotası sonucunu spoiler vermeyen emoji kartıyla paylaş. Kaynak: [S18](https://techcrunch.com/?p=2256733), [S19](https://news.northeastern.edu/2022/01/21/what-makes-wordle-so-g-r-e-a-t/), [S20](https://medium.com/ipg-media-lab/five-lessons-that-marketers-can-learn-from-wordle-ad513845378d)
- **Duolingo** (Öğrenme (oyunlaştırma), Freemium). Sevilen: Seri, seri dondurma, yumuşak hatırlatmalar; 7 günlük seri yapan kullanıcı 2,4 kat daha çok devam ediyor. Şikâyet: Bazen baskıcı bildirim tonu. Ders: Günlük seri + affedici “seri koruması”, suçlamayan bildirim dili. Kaynak: [S28](https://blog.duolingo.com/how-duolingo-streak-builds-habit), [S29](https://blog.duolingo.com/improving-the-streak)
- **Balatro** (Roguelike kart, Premium). Sevilen: Sayıların büyümesinin görsel/işitsel coşkusu, kombinasyon keşfi. Şikâyet: —. Ders: Teslimat/kâr anında sayı sayma animasyonu ve ses tırmanışı. Kaynak: [S60](https://www.avclub.com/balatro-hones-the-art-of-making-numbers-go-up)
- **Vampire Survivors** (Roguelite, Ucuz premium). Sevilen: Düşük fiyat, yayıncıların paylaştığı kaotik anlar, kilit açma kataloğu. Şikâyet: —. Ders: Paylaşılabilir “an” üret: büyük teslimat dalgası, şehir zaman atlama klibi. Kaynak: [S61](https://howtomarketagame.com/2022/01/31/vampire-survivors-success-an-opportunity-in-the-steam-marketplace/), [S62](https://www.superjumpmagazine.com/vampire-survivors-a-study-of-an-indie-phenomenon/)
- **Clash Royale / Supercell oyunları** (Strateji, F2P). Sevilen: Alt sekme çubuğu, net hiyerarşi, ikon + sayı rozetleri. Şikâyet: Kutu açma eleştirisi. Ders: Ana menüde alt sekme düzeni ve tutarlı ikon dili. Kaynak: [S84](https://discover.therookies.co/2020/02/24/game-design-ux-best-practices-detailed-breakdown-of-clash-royale/), [S85](https://pixune.com/blog/best-examples-mobile-game-ui-design/)
- **Idle/incremental türü** (Idle, F2P + reklam). Sevilen: Çevrimdışı kazanç, sürekli büyüme hissi. Şikâyet: Reklamla çarpan, anlamsız tıklama. Ders: Uygulamaya geri dönüşte “sen yokken” özeti (reklamsız). Kaynak: [S42](https://en.wikipedia.org/wiki/Idle_game), [S43](https://www.adjust.com/blog/how-to-make-an-idle-game)
- **TikTok viral hiper-casual** (Hiper-casual, Reklam). Sevilen: Tatmin edici (ASMR/temizlik) klipler viral oluyor. Şikâyet: Yanıltıcı reklam cezaları (ASA). Ders: Reklam/klip gerçek oynanıştan olmalı; sipariş akışının tatmin edici anlarını yakala. Kaynak: [S67](https://appmagic.rocks/blog/tiktok-trends-mobile-games), [S68](https://digiday.com/marketing/how-mobile-game-publisher-homa-worked-with-tiktok-to-create-a-viral-hit-inspired-by-cleantok), [S75](https://www.asa.org.uk/news/don-t-hate-the-player-hate-the-game-play-misleading-gameplay-in-videogame-ads.html), [S76](https://mobilegamer.biz/asa-bans-misleading-mobile-game-ads-from-king-scopely-dark-war-survival-publisher-and-more/)

## 6. Kaynaklar

- S01 · [City Transportation Tycoon – Google Play yorumları](https://play.google.com/store/apps/details?id=com.tummygames.citytransportationtycoon) · Kullanıcı yorumu · güvenilirlik Orta
- S02 · [Transport Tycoon Empire: City – App Store yorumları](https://apps.apple.com/gb/app/transport-tycoon-empire-city/id1600499589) · Kullanıcı yorumu · güvenilirlik Orta
- S03 · [LogiTycoon – App Store yorumları](https://apps.apple.com/gb/app/logitycoon-transport-game/id1344487988) · Kullanıcı yorumu · güvenilirlik Orta
- S04 · [Freight Terminal Tycoon – Google Play](https://play.google.com/store/apps/details?id=com.freight.terminal.tycoon) · Kullanıcı yorumu · güvenilirlik Orta
- S05 · [Train/Truck Station Tycoon – Google Play](https://play.google.com/store/apps/details?id=tycoon.train.truck.station.building.simulator.manager.games.aldagames.com) · Kullanıcı yorumu · güvenilirlik Düşük
- S06 · [TouchArcade – Pocket City 2 incelemesi](https://toucharcade.com/2023/04/18/pocket-city-2-review-mobile-iphone-ipad-premium-city-builder/) · Basın incelemesi · güvenilirlik Yüksek
- S07 · [GamingOnPhone – Pocket City 2 incelemesi](https://gamingonphone.com/reviews/pocket-city-2-game-review) · Basın incelemesi · güvenilirlik Orta
- S08 · [Pocket Gamer – Pocket City incelemesi](https://www.pocketgamer.com/pocket-city/pocket-city-review-an-addictive-city-builder-without-the-wait-time/) · Basın incelemesi · güvenilirlik Yüksek
- S09 · [Deconstructor of Fun – SimCity BuildIt analizi](https://www.deconstructoroffun.com/blog//2015/02/simcity-buildit-nice-town-but-would-you.html) · Sektör analizi · güvenilirlik Yüksek
- S10 · [EA Forum – SimCity BuildIt 2.0 güncellemesi ve oyuncu güveni](https://forums.ea.com/discussions/simcity-buildit-en/serious-concerns-about-the-2-0-update-monetization-and-player-trust/13108382) · Topluluk · güvenilirlik Orta
- S11 · [Deconstructor of Fun – Township nasıl milyar dolarlık oyun oldu](https://www.deconstructoroffun.com/blog/2020/10/13/how-playrix-township-became-a-billion-dollar-game) · Sektör analizi · güvenilirlik Yüksek
- S12 · [Game Design Post – Township mini oyun etkinlikleri](https://medium.com/game-design-post/township-leads-the-way-in-the-events-with-mini-games-trend-9faf960b2546) · Sektör analizi · güvenilirlik Orta
- S13 · [GameAnalytics – Mid-core başarı: elde tutma](https://gameanalytics.com/blog/mid-core-success-part-2-retention) · Sektör analizi · güvenilirlik Orta
- S14 · [PC Gamer – Townscaper geliştiricisi ve düşük stresli kurucular](https://www.pcgamer.com/townscapers-developer-on-how-its-radically-casual-design-is-inspiring-a-new-wave-of-low-stress-builders-to-adapt-the-blueprint) · Geliştirici röportajı · güvenilirlik Yüksek
- S15 · [Digital Trends – Dorfromantik röportajı](https://www.digitaltrends.com/?p=3063350) · Geliştirici röportajı · güvenilirlik Yüksek
- S16 · [GamesRadar – Dorfromantik: kaossuz şehir kurma](https://www.gamesradar.com/have-you-tried-a-city-builder-without-the-chaos-of-well-cities-in-dorfromantik) · Basın · güvenilirlik Orta
- S17 · [Nodal – Islanders oyun profili](https://nodal.gg/game/islanders-1046030) · Veri/profil · güvenilirlik Orta
- S18 · [TechCrunch – Wordle paylaşım ızgarası](https://techcrunch.com/?p=2256733) · Basın · güvenilirlik Yüksek
- S19 · [Northeastern – Wordle neden bu kadar sevildi](https://news.northeastern.edu/2022/01/21/what-makes-wordle-so-g-r-e-a-t/) · Akademik yorum · güvenilirlik Yüksek
- S20 · [IPG Media Lab – Wordle’dan beş ders](https://medium.com/ipg-media-lab/five-lessons-that-marketers-can-learn-from-wordle-ad513845378d) · Sektör analizi · güvenilirlik Orta
- S21 · [Funovus – Royal Match neden lider](https://funovus.com/blogs/royal-match-dominates-match-3-what-can-all-designers-learn) · Sektör analizi · güvenilirlik Orta
- S22 · [Gamigion – Royal Match analizi](https://www.gamigion.com/?p=24385) · Sektör analizi · güvenilirlik Orta
- S23 · [PlaytestCloud – Mobil oyunlarda ilk deneyim (FTUE)](https://start.playtestcloud.com/blog/perfecting-the-first-time-user-experience-in-mobile-games) · Sektör analizi · güvenilirlik Yüksek
- S24 · [Apple – Oyunlar için onboarding](https://developer.apple.com/app-store/onboarding-for-games/) · Resmi platform rehberi · güvenilirlik Yüksek
- S25 · [PocketGamer.biz – Monopoly Go çözümlemesi](https://www.pocketgamer.biz/feature/82065/deconstructing-monopoly-go) · Sektör analizi · güvenilirlik Yüksek
- S26 · [PocketGamer.biz – Monopoly Go ve kalıcı topluluk](https://www.pocketgamer.biz/what-monopoly-go-can-teach-developers-about-building-lasting-player-communities/) · Sektör analizi · güvenilirlik Orta
- S27 · [Fast Company – Monopoly Go bağımlılık tasarımı](https://www.fastcompany.com/91150220/addictive-design-mobile-game-monopoly-go-scopely) · Basın · güvenilirlik Yüksek
- S28 · [Duolingo Blog – Seri (streak) alışkanlığı nasıl kurar](https://blog.duolingo.com/how-duolingo-streak-builds-habit) · Birincil veri (şirket) · güvenilirlik Yüksek
- S29 · [Duolingo Blog – Seriyi iyileştirmek](https://blog.duolingo.com/improving-the-streak) · Birincil veri (şirket) · güvenilirlik Yüksek
- S30 · [arXiv 2412.05039 – Oyunlarda karanlık örüntüler](https://arxiv.org/abs/2412.05039) · Akademik · güvenilirlik Yüksek
- S31 · [arXiv 2512.17819 – Mobil oyun karanlık örüntüleri](https://arxiv.org/html/2512.17819) · Akademik · güvenilirlik Yüksek
- S32 · [Xbox Erişilebilirlik Yönergeleri 102 (metin)](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102) · Resmi platform rehberi · güvenilirlik Yüksek
- S33 · [Xbox Erişilebilirlik Yönergeleri 101](https://devdocs.xbox.com/gaming/accessibility/xbox-accessibility-guidelines/101) · Resmi platform rehberi · güvenilirlik Yüksek
- S34 · [Unity – Oyun erişilebilirliği temelleri](https://unity.com/blog/video-game-accessibility-basics) · Motor rehberi · güvenilirlik Yüksek
- S35 · [Roblox – Erişilebilirlik](https://create.roblox.com/docs/production/publishing/accessibility) · Resmi platform rehberi · güvenilirlik Yüksek
- S36 · [80.lv – Uygulama içi satın alma penceresi tasarımı](https://80.lv/articles/how-do-you-design-in-app-purchases-window) · Sektör analizi · güvenilirlik Orta
- S37 · [PocketGamer.biz – F2P oyunlarda karanlık UI/UX örüntülerinden kaçınma](https://www.pocketgamer.biz/prevent-ui-ux-dark-patterns-f2p-mobile-games) · Sektör analizi · güvenilirlik Yüksek
- S38 · [Xsolla – Oyuncular için e-ticaret iyi uygulamaları](https://xsolla.com/blog/ecommerce-best-practices-for-gamers) · Sektör analizi · güvenilirlik Orta
- S39 · [YouGov – Ödüllü reklamlar en kabul edilen format](https://yougov.com/articles/34758-rewarded-ads-are-most-acceptable-format) · Anket · güvenilirlik Yüksek
- S40 · [Unity – Ödüllü reklamların IAP ve elde tutmaya etkisi](https://unity.com/blog/understanding-the-impact-of-rewarded-ads-on-iap-retention-and-engagement) · Sektör verisi · güvenilirlik Orta
- S41 · [Game Developer – Oyuncular video reklamla ödemeyi tercih ediyor (anket)](https://www.gamedeveloper.com/business/survey-video-ads-are-the-1-way-players-prefer-to-pay-for-mobile-games) · Anket · güvenilirlik Orta
- S42 · [Wikipedia – Idle (incremental) oyun](https://en.wikipedia.org/wiki/Idle_game) · Ansiklopedi · güvenilirlik Orta
- S43 · [Adjust – Idle oyun nasıl yapılır](https://www.adjust.com/blog/how-to-make-an-idle-game) · Sektör analizi · güvenilirlik Orta
- S44 · [Pocket Gamer – shapez mobilde](https://www.pocketgamer.com/shapez/launches-on-mobile) · Basın · güvenilirlik Orta
- S45 · [App Store – shapez mobile](https://apps.apple.com/us/app/shapez-mobile/id6450830779) · Mağaza sayfası · güvenilirlik Orta
- S46 · [Smashing Magazine – A/B testlerinin ASO’ya öğrettikleri](https://www.smashingmagazine.com/2015/08/ab-testing-taught-app-store-optimization) · Vaka · güvenilirlik Orta
- S47 · [Asodesk – Towerlands ikon A/B testi](https://asodesk.com/blog/from-angry-guy-yelling-to-game-graphics-a-b-testing-of-the-towerlands-app-icon/) · Vaka · güvenilirlik Orta
- S48 · [AppTweak – Uygulama ikonu tasarımı](https://www.apptweak.com/en/aso-blog/how-to-design-an-app-icon) · Sektör rehberi · güvenilirlik Orta
- S49 · [AppsFlyer – Uygulama ikonu tasarım ipuçları](https://www.appsflyer.com/blog/tips-strategy/app-icon-design/) · Sektör rehberi · güvenilirlik Orta
- S50 · [Game Developer – Sürükleyici oyun girişi tasarlamak](https://www.gamedeveloper.com/design/how-to-create-immersive-game-intros) · Tasarım makalesi · güvenilirlik Orta
- S51 · [Epic – Fortnite’ta mobil için tasarım](https://dev.epicgames.com/documentation/fortnite/designing-for-mobile-in-fortnite) · Resmi rehber · güvenilirlik Yüksek
- S52 · [Apple HIG – Uygulama açılışı (launching)](https://developer.apple.com/design/human-interface-guidelines/launching) · Resmi platform rehberi · güvenilirlik Yüksek
- S53 · [GDevelop – Mobil UX hataları](https://gdevelop.io/blog/mobile-ux-mistakes) · Tasarım makalesi · güvenilirlik Orta
- S54 · [Dinosaur Polo Club – Mini Motorways Challenge City](https://dinopoloclub.com/2021/12/09/challenge-city-update-mini-motorways-ramps-up-with-all-new-challenge-mode/) · Birincil (geliştirici) · güvenilirlik Yüksek
- S55 · [Dinosaur Polo Club – Mini Motorways günlük görevler](https://dinopoloclub.com/2023/05/04/buckle-up-for-new-daily-challenges-with-the-extra-for-experts-update/) · Birincil (geliştirici) · güvenilirlik Yüksek
- S56 · [Paradox – Cities: Skylines II sinematik kamera / fotoğraf modu](https://www.paradoxinteractive.com/games/cities-skylines-ii/features/cinematic-camera-photo-mode) · Birincil (yayıncı) · güvenilirlik Yüksek
- S57 · [GitHub – HallOfFame (CS2 ekran görüntüsü paylaşım modu)](https://github.com/toverux/HallOfFame) · Topluluk projesi · güvenilirlik Orta
- S58 · [Nintendo Life – İnsanlar neden Stardew/Animal Crossing seviyor](https://www.nintendolife.com/news/2021/03/soapbox_why_do_people_love_games_like_stardew_valley_and_animal_crossing) · Basın · güvenilirlik Orta
- S59 · [UX Collective – Cozy oyunların sakinliği](https://uxdesign.cc/the-calm-and-charm-of-cosy-games-in-a-chaotic-world-7f29dbd8f4d9) · Tasarım makalesi · güvenilirlik Orta
- S60 · [AV Club – Balatro ve “sayıları büyütme” sanatı](https://www.avclub.com/balatro-hones-the-art-of-making-numbers-go-up) · Basın · güvenilirlik Orta
- S61 · [How To Market A Game – Vampire Survivors başarısı](https://howtomarketagame.com/2022/01/31/vampire-survivors-success-an-opportunity-in-the-steam-marketplace/) · Pazarlama analizi · güvenilirlik Yüksek
- S62 · [SUPERJUMP – Vampire Survivors olgusu](https://www.superjumpmagazine.com/vampire-survivors-a-study-of-an-indie-phenomenon/) · Basın · güvenilirlik Orta
- S63 · [Google Play Dev – Oyunlarda bildirim optimizasyonu](https://medium.com/googleplaydev/optimizing-notifications-in-games-5efd6ba89701) · Resmi platform · güvenilirlik Yüksek
- S64 · [OneSignal – Oyun geliştiriciler için push](https://onesignal.com/blog/push-notifications-messaging-for-game-developers/) · Sektör rehberi · güvenilirlik Orta
- S65 · [Flaregames – Push iznine teşvik](https://medium.com/flaregames-blog/encouraging-mobile-gamers-to-opt-in-for-push-notifications-3dde706bc8c7) · Vaka · güvenilirlik Orta
- S66 · [App Store – Truckers of Europe 3](https://apps.apple.com/app/id1630315603) · Mağaza sayfası/yorumlar · güvenilirlik Orta
- S67 · [AppMagic – TikTok trendleri ve mobil oyunlar](https://appmagic.rocks/blog/tiktok-trends-mobile-games) · Pazar verisi · güvenilirlik Orta
- S68 · [Digiday – Homa ve TikTok viral oyun](https://digiday.com/marketing/how-mobile-game-publisher-homa-worked-with-tiktok-to-create-a-viral-hit-inspired-by-cleantok) · Basın · güvenilirlik Orta
- S69 · [Hay Day Wiki – Daily Dirt gazetesi](https://hayday.fandom.com/wiki/Daily_Dirt) · Topluluk wiki · güvenilirlik Orta
- S70 · [App Store – Hay Day](https://apps.apple.com/gb/app/hay-day/id506627515) · Mağaza sayfası · güvenilirlik Orta
- S71 · [Deconstructor of Fun – Hay Day başarısının ardında](https://www.deconstructoroffun.com/blog//2013/01/behind-success-of-hay-day.html) · Sektör analizi · güvenilirlik Yüksek
- S72 · [Wikipedia – Battle pass](https://en.wikipedia.org/wiki/Battle_pass) · Ansiklopedi · güvenilirlik Orta
- S73 · [Deconstructor of Fun – Battle pass analizi](https://www.deconstructoroffun.com/blog/2022/6/4/battle-passes-analysis) · Sektör analizi · güvenilirlik Yüksek
- S74 · [OSF – Battle pass araştırması](https://www.sciencegate.app/document/10.31219/osf.io/vnmeq) · Akademik ön baskı · güvenilirlik Orta
- S75 · [ASA (UK) – Yanıltıcı oyun reklamları](https://www.asa.org.uk/news/don-t-hate-the-player-hate-the-game-play-misleading-gameplay-in-videogame-ads.html) · Düzenleyici kurum · güvenilirlik Yüksek
- S76 · [MobileGamer.biz – ASA yanıltıcı reklam yasakları](https://mobilegamer.biz/asa-bans-misleading-mobile-game-ads-from-king-scopely-dark-war-survival-publisher-and-more/) · Basın · güvenilirlik Yüksek
- S77 · [Mobidictum – Türkiye Oyun Sektörü Raporu 2025](https://mobidictum.com/tr/turkiye-oyun-sektoru-raporu-2025/) · Pazar raporu · güvenilirlik Yüksek
- S78 · [AppMagic – Türkiye mobil oyun görünümü 2026](https://appmagic.rocks/blog/turkiye-mobile-gaming-landscape-2026/) · Pazar verisi · güvenilirlik Yüksek
- S79 · [Mobidictum – Türkiye oyun oturumları 2025’te zirvede](https://mobidictum.com/tr/turkiye-oyun-oturumlari-2025te-zirveye-ulasti/) · Pazar verisi · güvenilirlik Orta
- S80 · [TouchArcade – Transport Tycoon (mobil) incelemesi](https://toucharcade.com/2013/10/07/transport-tycoon-review-all-aboard-for-a-great-ride/) · Basın incelemesi · güvenilirlik Yüksek
- S81 · [Marco Arment – Transport Tycoon iOS incelemesi](https://marco.org/2013/10/03/transport-tycoon-ios-review) · Uzman blog · güvenilirlik Orta
- S82 · [MakeUseOf – Transport Tycoon iOS’ta](https://www.makeuseof.com/tag/management-geeks-rejoice-as-transport-tycoon-arrives-on-ios/) · Basın · güvenilirlik Orta
- S83 · [Steam – Mini Metro](https://store.steampowered.com/app/287980/Mini_Metro/) · Mağaza sayfası/yorumlar · güvenilirlik Orta
- S84 · [The Rookies – Clash Royale UX çözümlemesi](https://discover.therookies.co/2020/02/24/game-design-ux-best-practices-detailed-breakdown-of-clash-royale/) · Tasarım analizi · güvenilirlik Orta
- S85 · [Pixune – En iyi mobil oyun UI örnekleri](https://pixune.com/blog/best-examples-mobile-game-ui-design/) · Tasarım derlemesi · güvenilirlik Düşük
- S86 · [Apple HIG – Haptik](https://developer.apple.com/design/human-interface-guidelines/playing-haptics) · Resmi platform rehberi · güvenilirlik Yüksek
- S87 · [Android – Haptik ilkeleri](https://developer.android.com/develop/ui/views/haptics/haptics-principles) · Resmi platform rehberi · güvenilirlik Yüksek
- S88 · [Waterloo Haptic Experience Lab](https://uwaterloo.ca/haptic-experience-lab/node/48) · Akademik · güvenilirlik Orta
- S89 · [Game Developer – Hibrit türlerde UI tasarımı](https://www.gamedeveloper.com/art/designing-ui-for-hybrid-genre-games) · Tasarım makalesi · güvenilirlik Orta
- S90 · [Unity – Mobil UI iyi uygulamaları (1)](https://blog.unity.com/en/games/mobile-ui-design-best-practices-part-1) · Motor rehberi · güvenilirlik Yüksek
- S91 · [Steam – Transport Fever 2 araç yöneticisi tartışması](https://steamcommunity.com/app/1066780/discussions/0/3855581440180045799) · Topluluk · güvenilirlik Orta
- S92 · [S. Stankovic – Simülasyon oyunlarının tür tuhaflıkları](https://stanislav-stankovic.medium.com/simulation-games-quirks-of-genre-adda9939aa3b) · Tasarım makalesi · güvenilirlik Orta
