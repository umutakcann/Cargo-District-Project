# Shipping Manager analizi → Cargo District geliştirme raporu

**Tarih:** 14.12.2026 · **Oyun sürümü:** 3.40.2 (build 53) · **Durum:** öneri (kodda yok)
**Yöntem:** Trophy Games'in *Shipping Manager* oyunu (iOS / Android / Steam) mağaza sayfaları, resmi yardım merkezi ve oyuncu yorumları üzerinden incelendi. **Oyun oynanmadı.** Aynı adı taşıyan eski bir Xombat sürümü de var; bazı yorumlar ona ait olabilir.
**Amaç:** Görünüşü veya içeriği kopyalamak değil; tür içinde oyuncuyu *neyin bağladığını* ve *neyin kaçırdığını* anlayıp Cargo District'in kendi sistemlerine çevirmek.

---

## 1. Özet

| | |
|---|---|
| **Onların gücü** | "Birkaç saatte bir gir, birkaç dakika oyna" ritmi; gerçek liman/harita hissi; az sayıda ama sürekli tekrarlanan karar (yakıtı ne zaman al, hangi hızla git) |
| **Onların zayıflığı** | İlerleme ikinci para birimine (puan) kilitli; seferler elle tek tek gönderiliyor; kararların sonucu belirsiz; yönetim derinliği az; çökme/kayıt kaybı |
| **Bizim durumumuz** | Ritim için temel hazır (çevrimdışı gelir, Günün Rotası, seri, haftalık tema). Otomasyon var (hatlar), ama **hattın ne kazandırdığı görünmüyor**. Satış yalnız kozmetik + test servisi — bu farkı korumak en büyük avantajımız |
| **Öneri** | 6 yeni modül. İkisi (LOJ-1, LOJ-2) sıraya AYAR-1'in hemen arkasına girer; biri (MOD-1) ERI-1 ile birleşir; KAYIT-1 AYAR-1'in içine katlanır |

---

## 2. Shipping Manager'ın yapısı

| Konu | Gözlem | Kaynak |
|---|---|---|
| Tür | Gerçek dünya haritasında konteyner/tanker şirketi; kısa aralıklı yönetim | Steam, App Store |
| Harita | 400 gerçek liman, çok sayıda gerçek gemi tipi | App Store, Steam |
| Ana döngü | Gemi al → rota seç → gönder → varışta para → yeni gemi | Yardım merkezi |
| Yakıt | Ton fiyatı her 30 dakikada değişir; "ucuzken al" önerilir | Yardım merkezi |
| CO2 | Kota satın alınarak gemi emisyonu "sıfırlanır" | Yardım merkezi |
| Hız | Hız ↑ → seyir süresi ↓, yakıt tüketimi ↑ | Yardım merkezi |
| Bakım | Gemiler denizde kalmak için düzenli bakım ister | App Store |
| Modlar | Kolay / Gerçekçi (yakıt fiyatı, kanal vergisi gerçekçide) | App Store |
| Para kazanma | Reklamsız; 2,99–99,99 $ "Para ve Puan" paketleri; puan ikinci para birimi | App Store |

### 2.1 Oyuncuların sevdikleri
1. **Kısa ziyaret ritmi.** "Kurduktan sonra birkaç saatte bir birkaç dakikalığına girmek için harika."
2. **Gerçeklik hissi.** Gerçek limanlar ve harita övülüyor.
3. **Sayılarla uğraşma keyfi.** Yakıt zamanlaması, hız/yakıt dengesi gibi küçük ama tekrarlı kararlar.
4. **Süren güncellemeler.**

### 2.2 Oyuncuların şikâyetleri (önem sırasıyla)
| # | Şikâyet | Neden önemli |
|---|---|---|
| Ş1 | **Puan duvarı.** Çok fazla şey puana bağlı; yakıt kapasitesi yalnız ödeme/reklamla artıyor | İlerleme parayla kilitlenince oyun "yönetim oyunu" değil "mikro ödeme oyunu" algılanıyor |
| Ş2 | **Elle gönderme.** Sefer planlanamıyor; her gemi için girip tek tek göndermek gerekiyor | "Vazgeçme sebebi" olarak anılıyor; otomasyon eksikliği ritmi angaryaya çeviriyor |
| Ş3 | **Belirsiz değerlendirme.** Rotanın iyi mi kötü mü olduğu anlaşılmıyor; liman seçimi rastgele hissettiriyor | Karar–sonuç bağı kopunca oyuncu öğrenemiyor |
| Ş4 | **Sığ yönetim.** Kararların etkisi zayıf; "yavaş ve idari" | Tekrar eden kararların anlamlı olması gerekiyor |
| Ş5 | **Teknik.** Çökme; Facebook girişine bağlı kayıt kaybı | Kayıt güveni kırılınca oyuncu geri gelmiyor |

---

## 3. Cargo District ile karşılaştırma

| Alan | Shipping Manager | Cargo District 3.40.2 | Değerlendirme |
|---|---|---|---|
| Geri gelme ritmi | Kısa ziyaret, sefer bekleme | Çevrimdışı gelir özeti (`src/sim/offline.ts`), Günün Rotası + seri + haftalık mola (`src/game/dailyRoute.ts`), haftalık tema (`src/game/weekTheme.ts`) | **Güçlü.** Bildirime gerek kalmadan geri gelme sebebi var |
| Otomasyon | Yok (elle gönderme) | Sürekli dağıtım hatları (`src/sim/lines.ts`): stok eşiğine göre kendiliğinden sefer, dönüş yükü | **Güçlü ama görünmez.** Hat sefer ve miktar sayıyor (`trips`, `moved`) ama **ne kazandırdığını** göstermiyor |
| Karar → sonuç | Belirsiz | Sözleşme kartında tahmini / gerçek net (UI-3), sefer fişi (`src/sim/receipt.ts`) | Sözleşmede iyi; **hatta yok** |
| Dalgalı ekonomi | Yakıt fiyatı 30 dk'da değişir | Yalnız haftalık tema (bir ürün grubuna ×1,2) | Hafif bir "fırsat anı" eksik |
| Zorluk seçimi | Kolay / Gerçekçi | Yok (Rahat mod etiketi MENU-1'de planlı, süre baskısını kapatma ERI-1 F101'de planlı) | Birleştirilmeli |
| Bakım | Zorunlu bakım | Yok | **Eklenmemeli** (bkz. §6) |
| Para kazanma | Puan + nakit paketleri; ilerleme satılıyor | Kozmetik + kurucu paketi; haklar kayıttan türemez; ilk yol/sevkiyat/kayıt kurtarmada reklam yok | **Farkımız.** Korunmalı ve testle kilitlenmeli |
| Kayıt güveni | Sosyal girişe bağlı kayıt kaybı | Cihazda kayıt, dışa/içe aktarma var | İyi; ama iPhone ana ekran kaydının Safari'den ayrı olduğu oyunda söylenmiyor |

---

## 4. Yeni modüller

Biçim mevcut yol haritasıyla aynı (`docs/arastirma/RAKIP_ANALIZI_VE_GELISTIRME_PAKETI.md` §4). Efor: S ≈ 1 sprint günü, M ≈ 2–3, L ≈ 4+.

### 19. LOJ-1 · Hat karnesi (efor M, bağımlılık: UI-3)
**Çözdüğü:** Ş3 — otomasyonun sonucu görünmüyor.
- **Kapsam:**
  - Her hat için son 7 oyun günü: sefer sayısı, taşınan birim, **gelir, maliyet, net**, araç boşta bekleme oranı.
  - Hat listesinde tek satır: `+$1.240/gün · 9 sefer · %18 boşta` ve küçük 7 günlük çubuk.
  - Kural tabanlı tek öneri (harici YZ yok): "araç %40 boşta → eşiği yükselt", "hedef dolu → ikinci hedef ekle", "net negatif → ürünü değiştir". Öneri ilgili ayara götürür ve dayandığı sayıyı gösterir.
  - Gün sonu özetinde "en iyi hat / en zayıf hat" satırı.
- **Veri:** `DeliveryLine`'a günlük halka tampon (7 gün × {gelir, maliyet, sefer, boşta sn}). Gelir, mevcut defter kategorilerinden hat kimliğiyle ayrıştırılır (`onLineDelivered`). **Yeni kalıcı veri → SAVE_VERSION 15 → 16**, eski kayıtta boş tamponla açılır (sanitize testi).
- **Kabul:** 10 hatlı şehirde hat paneli < 16 ms; net değeri defter toplamıyla birebir (test); eski v15 kayıt açılır; öneri her durumda ya dolu ya "her şey yolunda"; konsol hatası 0.
- **Yapılmayacak:** Kesin gelecek kâr tahmini (yalnız geçmiş veri gösterilir).

### 20. LOJ-2 · "Bunu hat yap" ve tekrarlı sefer (efor M, bağımlılık: LOJ-1)
**Çözdüğü:** Ş2 — tekrarlayan işi oyuncuya her seferinde yaptırmamak.
- **Kapsam:**
  - Tamamlanan sözleşme fişinde **"Bunu düzenli yap"**: aynı kaynak → hedef → ürün → araç ile hat taslağı açar (`lineDefaults` + `planLine`); oyuncu tek dokunuşla onaylar.
  - Hat ilk kez kurulduğunda Artie'den bir satır: "Bu hat sen yokken de çalışır."
  - Sözleşme panelinde, aynı rotayı 3. kez elle yapan oyuncuya bir kez öneri kartı (kapatılabilir, tekrar gösterilmez).
  - Hat sayısı sınırı veya hattın satın alma ile açılması **yok**.
- **Kabul:** Fişten hat ≤ 2 dokunuş; taslak `validateLine` ile doğrulanır; öneri kartı oturum başına ≤ 1; rehber/ilk yol akışında gösterilmez; testler.

### 21. EKO-1 · Piyasa dalgası (efor S–M, bağımlılık: CANLI-1)
**Çözdüğü:** Ş4 — tekrarlanan kararlara küçük, anlamlı bir zamanlama boyutu.
- **Kapsam:**
  - Oyun gününde 1–2 kez, 2 oyun saatlik **fırsat penceresi:** "Liman talebi: ticari ürün ×1,3" ya da "Toptan malzeme %15 ucuz".
  - Yalnız **fırsat**, hiç ceza yok: kaçırınca oyuncu bir şey kaybetmez.
  - Haftalık temayla aynı mekanizma (`sim.weekBoost` benzeri, kaydedilmeyen çarpan); çarpan RNG çekiminden sonra uygulanır (C# eşlik testi bozulmaz).
  - Günün Rotası'nda kapalı (adil karşılaştırma).
  - Gerçek saatle **değil**, oyun saatiyle — "30 dakikada bir gir" baskısı yaratmaz.
- **Kabul:** Pencere üst çubukta tek çip + kalan süre; kayıt biçimi değişmez; Günün Rotası'nda çarpan 1; TS↔C# eşlik testleri geçer.

### 22. MOD-1 · Rahat / Usta seçimi (efor M, bağımlılık: AYAR-1; ERI-1 F101 ile birleşir)
**Çözdüğü:** Kolay/Gerçekçi modun sevilen yanı, ama erişilebilirlik odaklı.
- **Kapsam:**
  - Şehir başına seçim (yeni şehirde sorulur, Ayarlar > Oynanış'tan değiştirilebilir):
    - **Rahat:** sözleşme süre cezası yok (süre yalnız bonus için); kredi faizi yok (`src/sim/loan.ts`); günde 1 teklif yenileme reklam izlemeden (bugün yenileme ödüllü reklama bağlı, `refreshOffers`).
    - **Usta:** bugünkü denge (varsayılan).
  - Seçim kayıtta (şehir başına) → **SAVE_VERSION etkisi**: LOJ-1 ile aynı sürüm atlamasına katılır.
  - Ana menü devam kartında "Rahat" etiketi (MENU-1'deki plan).
  - Liderlik/karşılaştırma içeriği (Günün Rotası) her zaman Usta kurallarıyla.
- **Kabul:** Rahat modda başarısız sözleşmede ceza 0 (test); mod değişimi kayıt/yükleme sonrası korunur; Günün Rotası'nda mod etkisi yok.

### 23. ADIL-1 · Adil ekonomi kilidi (efor S, bağımlılık: —)
**Çözdüğü:** Ş1 — farkımızı belgeye değil teste bağlamak.
- **Kapsam:**
  - `docs/ADIL_EKONOMI.md`: satılabilecekler (kozmetik, kurucu paketi, reklamsız), **satılmayacaklar** (hat sayısı, araç kapasitesi, yakıt/enerji, bekleme süresi kısaltma, ikinci para birimi).
  - Test: mağaza katalogundaki her ürünün etkisi yalnız kozmetik/reklam alanlarına dokunur; sim'de satın alma kontrolü olan ilerleme kapısı 0.
  - Reklamlı ödül tavanı: günde en fazla N (mevcut değer), ilerleme yolunu kısaltmaz, yalnız kolaylık sağlar.
- **Kabul:** Test kırmızıysa yeni ürün eklenemez; mağaza sayfasında "Oyunun tamamı ücretsiz oynanır" satırı (dil dosyasında, uydurma fiyat yok).

### 24. KAYIT-1 · Kayıt güveni (efor S, bağımlılık: AYAR-1 — **AYAR-1'in içine katlanır**)
**Çözdüğü:** Ş5.
- **Kapsam:** Ayarlar > Kayıt: son yedek zamanı (F039), "Yedeği dışa aktar" tek dokunuş; iOS ana ekran uygulamasında bir kez bilgi: "Bu uygulamanın kayıtları Safari'den ayrıdır"; 7 günde bir hafif yedek hatırlatması (kapatılabilir).
- **Kabul:** Hatırlatma ilk yol / ilk sevkiyat / kayıt kurtarma ekranlarında çıkmaz; standalone algısı yalnız `navigator.standalone` / `display-mode` ile.

---

## 5. Kaçınılacaklar (Shipping Manager'dan ders)

| Yapmayacağız | Neden |
|---|---|
| İkinci para birimi (puan/elmas) | Ş1: ilerlemeyi satılabilir kılar, güveni kırar |
| Zorunlu araç bakımı / yıpranma | Ş4: "idari angarya" hissi; derinlik değil iş yükü katar |
| Gerçek saatle dalgalanan fiyat (30 dk) | Oyuncuyu saat başı girmeye zorlar; bizim ritmimiz oyun saatine bağlı |
| Seferi elle tekrar göndermeye zorlamak | Ş2: hatlar var, bunu geri almayız |
| Sosyal girişe bağlı kayıt | Ş5: kayıt cihazda + dışa aktarma kalır |
| Gerçek marka/liman/gemi adları veya Shipping Manager görünümü | Kendi kurgusal kıyı şehrimiz ve görsel dilimiz (Design Pack V1) |
| Kapasiteyi reklamla açmak | Reklam yalnız isteğe bağlı kolaylık; ilk yol/ilk sevkiyat/kayıt kurtarmada hiç yok |

---

## 6. Ölçüm (oyuncu testi için)

Telemetri hâlâ yerel (`docs/TELEMETRY.md`); ilk kullanıcı testlerinde elle sorulacak / gözlenecek:

| Metrik | Hedef | Modül |
|---|---|---|
| İlk 30 dakikada hat kuran oyuncu oranı | ≥ %50 | LOJ-2 |
| "Hattım ne kazandırıyor?" sorusuna doğru cevap | ≥ %80 | LOJ-1 |
| 2. gün geri gelme (5–10 kişilik test) | Gözlem | CANLI-1 + EKO-1 |
| "Bu oyun para istiyor" algısı | En fazla 1 kişi | ADIL-1 |
| Kayıt kaybı bildirimi | 0 | KAYIT-1 |

---

## 7. Yol haritasına etkisi

Yeni sıra (✓ bitti):

| Sıra | Modül | Not |
|---|---|---|
| ✓ | UI-2, SOS-1, CANLI-1, UI-3, IKON-1, TASARIM-1 | 3.34–3.40 |
| 1 | **AYAR-1** + KAYIT-1 | KAYIT-1 kapsamı AYAR-1'e katıldı |
| 2 | **LOJ-1** Hat karnesi | **SAVE_VERSION 16** (MOD-1 ile birlikte tek atlama) |
| 3 | **LOJ-2** Bunu hat yap | |
| 4 | **ADIL-1** Adil ekonomi kilidi | MAG-1'den önce olmalı |
| 5 | ERI-1 + **MOD-1** Rahat/Usta | F101 (süre baskısı) MOD-1'in Rahat'ı olarak uygulanır |
| 6 | **EKO-1** Piyasa dalgası | |
| 7 | MENU-1 | Rahat etiketi MOD-1'den gelir |
| 8 | MAG-1 | ADIL-1 testleri yeşil olmalı |
| 9+ | HIS-1, UI-4, HARITA-1, UI-5, UI-6, UI-7, FTUE-1, CANLI-2, SOS-2 | Sıra değişmedi |

**Unity:** LOJ-1 / MOD-1 kayıt alanları C# `SaveData`'ya da eklenmeli; EKO-1 çarpanı eşlik testine girer. Sim tarafı web'de bitince port listesine yazılır (`unity/PORT_STATUS.md`).

---

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 14.12.2026 · 3.40.2 (kod değişmedi) |
| İstek | "Shipping Manager'ı analiz et" → "detaylı bir geliştirme raporu hazırla ve roadmap'imize ekle" |
| Uygulanan roller | orkestratör → araştırma → gerçeklik denetimi tek ajanda; ayrı ajan çalıştırılmadı |
| Değişen dosyalar | `docs/arastirma/SHIPPING_MANAGER_ANALIZI_VE_GELISTIRME_RAPORU.md` (yeni), `docs/arastirma/RAKIP_ANALIZI_VE_GELISTIRME_PAKETI.md` (modül 19–24 + yeni sıra), `docs/ROADMAP.md` (güncel yol haritasına işaret), `DEVAM.md` (sıradaki iş) |
| Gerçekten çalıştırılanlar | Web araması (mağaza sayfaları, yardım merkezi, yorumlar); depodaki sistemlerin kod okuması (`lines.ts`, `offline.ts`, `receipt.ts`, `contracts.ts`) |
| Çalıştırılmayanlar | Shipping Manager oynanmadı; oyuncu testi yapılmadı; kod değişikliği yok |
| Durum | öneri — kodda yok |
| Açık riskler | Yorumların bir kısmı eski Xombat sürümüne ait olabilir; yorumlar örneklem, istatistik değil. LOJ-1 + MOD-1 kayıt biçimini değiştirir (geçiş testi şart) |
| Sonraki iş | AYAR-1 (+KAYIT-1) |

## Kaynaklar
- [App Store — Shipping Manager](https://apps.apple.com/us/app/-/id1660521701) · [App Store yorumları](https://apps.apple.com/us/app/shipping-manager-2027/id1660521701?see-all=reviews)
- [Google Play — Shipping Manager](https://play.google.com/store/apps/details?id=com.trophygames.shippingmanager4)
- [Steam — Shipping Manager](https://store.steampowered.com/app/2445660/Shipping_Manager/) · [Steam yorumları](https://steamcommunity.com/app/2445660/reviews/?browsefilter=toprated&l=english)
- [Trophy Games yardım merkezi — Get started](https://trophy-games.helpshift.com/hc/en/17-shipping-manager/section/133-get-started)
- [TapTap — oyuncu yazısı](https://www.taptap.io/post/7102861)
- [AppGrooves — Xombat sürümü](https://appgrooves.com/app/shipping-manager-by-xombat-development)
