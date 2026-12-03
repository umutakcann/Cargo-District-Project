# PC'de düzenleme ve PC sürümü rehberi

Bu rehber, Cargo District kaynak kodunu kendi bilgisayarında (Windows, macOS veya Linux) açıp
düzenlemen, oyunu denemen ve PC sürümünü paketlemen için adım adım yol gösterir.

---

## 1. Bir kere kurulacaklar

| Program | Neden | Nereden |
|---|---|---|
| **Node.js 22 LTS** (veya daha yeni) | Derleme, test, geliştirme sunucusu | https://nodejs.org → "LTS" sürümünü indir, kur |
| **Visual Studio Code** | Kodu düzenlemek için editör | https://code.visualstudio.com |
| Git (isteğe bağlı) | Değişiklik geçmişi, geri alma | https://git-scm.com |

Kurulumdan sonra bir terminal aç (Windows'ta "PowerShell" veya VS Code içinde `Terminal → New Terminal`)
ve kontrol et:

```bash
node -v    # v22.x.x veya üstü görmelisin
npm -v
```

## 2. Projeyi aç

1. `cargo-district-kaynak.zip` dosyasını bir klasöre çıkar (ör. `Belgeler\cargo-district`).
   Yolda Türkçe karakter veya boşluk olmaması sorun çıkma ihtimalini azaltır.
2. VS Code → `File → Open Folder…` → bu klasörü seç.
3. VS Code terminalinde bağımlılıkları indir (ilk sefer birkaç dakika sürer, internet gerekir):

```bash
npm install
```

## 3. Oyunu düzenlerken canlı çalıştır

```bash
npm run dev
```

Tarayıcıda **http://localhost:5173** adresini aç. Bir dosyayı kaydettiğin anda oyun kendini yeniler.
Durdurmak için terminalde `Ctrl + C`.

İpucu: `http://localhost:5173/?debug=1` ile açarsan tarayıcı konsolunda `__cd` test kancası olur
(ör. `__cd.newGame()`, `__cd.skipTutorial()`).

Tarayıcıda reklam ve mağaza **sahte (test)** servislerdir; ekranda öyle etiketlenir. Gerçek para hiçbir
yerde dönmez.

## 4. Neyi nereden değiştiririm?

| İstediğin | Dosya | Not |
|---|---|---|
| Başlangıç parası, araç fiyatları, hız, kapasite, yakıt, maaş | `src/config/balance.ts` | `startCash`, `VEHICLE_TYPES` … Tüm denge tek yerde |
| Seviye XP eşikleri, seviyeyle açılanlar | `src/config/balance.ts` | `LEVEL_XP`, `LEVEL_UNLOCKS` |
| Hedefler (görevler) ve ödülleri | `src/config/balance.ts` | `GOALS` (metinleri i18n dosyalarında `goal.<id>`) |
| Sözleşme türleri, ödeme çarpanları | `src/config/balance.ts` | `CONTRACTS` |
| Büyüyen işletmelerin hedef ve ödülleri | `src/config/balance.ts` | `GROWTH` |
| Şehir kurma: bina/yol/arazi fiyatları, inşaat süreleri, şehir geliri | `src/config/city.ts` | `BUILDS`, `ROADS`, `LAND`, `CITY` |
| Bölüm 1 ve 2 görevleri ve ödülleri | `src/sim/chapter.ts` | `CHAPTER1`, `CHAPTER2`, `CHAPTER2_REWARD` (metinler `ch1.*`, `ch2.*`) |
| Hizmet binaları (park, okul, eğlence, itfaiye, sağlık, polis): bedel, menzil, kapasite, gider | `src/config/city.ts` | `BUILDS.park` … `service: { range, capacity, upkeep, satisfaction }` |
| Konut kademeleri, memnuniyet, yangın, eğlence merkezi | `src/config/city.ts` | `HOUSING`, `FIRE`, `FUN`; kurallar `src/sim/services.ts` |
| Geri alma süresi | `src/config/city.ts` | `UNDO.windowSec` |
| Konut, hizmet binaları ve meydan modelleri | `src/render/cityModels.ts` | `buildHome` (3 kademe), `buildPark`, `buildSchool` … |
| Dağıtım hatları | `src/sim/lines.ts` + `src/config/city.ts` | `LINES`, perakende fiyatı `RETAIL`; hat önizleme tahmini `planLine`; hat renkleri `LINE_COLORS` |
| Mahalle kimliği (gastronomi/turizm) | `src/config/city.ts` → `IDENTITY`, `FRESH` (hesap `src/sim/identity.ts`) | Eşikler, önde kalma süresi, etkiler, taze gıda talebi/fiyatı |
| Dönüş yükü (ambalaj) | `src/config/city.ts` → `PACKAGING` (kurallar `src/sim/backhaul.ts`) | Birikim oranı, sınır, geri dönüşüm fiyatı, en az yük |
| Kimlik süsleri ve koli yığını (görsel) | `src/render/cityModels.ts` → `identityDecor` | Yalnızca görünüm |
| Köprü bedeli ve malzemesi | `src/config/city.ts` | `BUILDS.bridge` |
| Şehir dekoru (evler, dükkânlar, parklar) | `src/sim/decor.ts` | Bölge/mahalle tarzları |
| Trafik kapasitesi, yoğun saatler, bina çekimi | `src/config/city.ts` → `TRAFFIC` (hesap `src/sim/traffic.ts`) | Yerel/ana yol kapasitesi, saat çarpanları |
| Sivil trafik, yayalar, duman | `src/render/ambient.ts` + `src/render/quality.ts` (`ambient` sınırları) | Yalnızca görsel |
| Müşteri binaları (fabrika, market, otel…) | `src/config/balance.ts` + `src/sim/world.ts` | Tanım + haritadaki yer |
| Türkçe metinler | `src/i18n/tr.ts` | Anahtar adlarını değiştirme, yalnızca metni |
| İngilizce metinler | `src/i18n/en.ts` | Yeni anahtar eklersen ikisine de ekle (test kontrol eder) |
| Arayüz renkleri, yazı boyutları, düzen | `src/ui/styles.css` | En üstteki `:root { --… }` değişkenleri |
| Oyun dünyası renkleri (çim, yol, arsa) | `src/render/worldRenderer.ts` | `0x7db24c` çim; yol tonları `buildRoads` (mahalle/ticaret/sanayi); arsa tonları `buildLots` |
| Işık, gökyüzü, sis, parlaklık | `src/render/renderer.ts` | `toneMappingExposure`, `HemisphereLight`, `DirectionalLight`, `Fog` |
| 3D modeller (depo, kamyon, binalar) | `src/render/models.ts` | Basit kutu/silindir şekilleri, renk kodları |
| Grafik kalite profilleri (düşük/orta/yüksek) | `src/render/quality.ts` | Gölge, çözünürlük, görüş mesafesi, FPS |
| Kaplama/cephe/logo seçenekleri | `src/config/cosmetics.ts` | |
| Mağaza ürünleri | `src/config/products.json` | Fiyat **yazılmaz**, mağazadan gelir |
| Reklam/mağaza kimlikleri, destek e-postası | `.env` (örnek: `.env.example`) | Kodun içine gizli anahtar yazma |

Renkler `0xRRGGBB` biçimindedir (CSS'teki `#RRGGBB` ile aynı). Bir renk seçici sitesinden kodu alıp
`#` yerine `0x` yazman yeterli.

**Görüntü daha da canlı/karanlık olsun istersen:** `src/render/renderer.ts` içinde
`toneMappingExposure` değerini 0.9–1.2 arasında dene; sisi tamamen kaldırmak için `this.scene.fog = …`
satırının başına `//` koy.

## 5. Değişiklikten sonra kontrol

```bash
npm test          # 151 test: simülasyon, şehir kurma, hizmetler, trafik, mahalle kimliği, dönüş yükü, Bölüm 1–2, geri alma, kayıt, reklam kuralları, satın alma, çeviri
npm run typecheck # yazım/tip hatası var mı
```

Hata çıkarsa mesaj hangi dosya ve satırda olduğunu söyler. Denge değerlerini değiştirdiğinde bazı
testler beklenen sayılar yüzünden kırılabilir; bu normaldir, testi yeni değere göre güncelle.

## 6. PC sürümü (Windows / macOS / Linux)

PC sürümü Electron ile paketlenir ve **reklamsız, mağazasız** tam sürümdür: tüm kozmetik paketler açıktır,
çevrimdışı çalışır. Kayıt dosyası bilgisayarda (uygulama veri klasöründe) tutulur.

Klavye: `WASD`/oklar kamera · fare tekerleği yakınlaştır · `Q`/`E` döndür · `Boşluk` duraklat ·
`Esc` geri · `F11` tam ekran.

```bash
npm run desktop       # derler ve PC penceresinde açar (deneme için)
npm run desktop:win   # Windows: release/ klasörüne Setup.exe + taşınabilir .zip
npm run desktop:mac   # macOS'ta çalıştır: .dmg
npm run desktop:linux # Linux: .AppImage
```

Notlar:
- Her işletim sisteminin paketini **o sistemde** üretmek en sorunsuz yoldur (Windows paketini Windows'ta).
- Kod imzalama sertifikası olmadığı için Windows ilk açılışta "Windows bilgisayarınızı korudu"
  (SmartScreen) uyarısı gösterebilir: `Ek bilgi → Yine de çalıştır`. Satışa çıkarmadan önce bir
  kod imzalama sertifikası alınması önerilir.
- Pencere boyutu, tam ekran gibi ayarlar: `electron/main.cjs`. Paket adı/simgesi: `electron-builder.yml`.
- Steam vb. bir mağazada satmak ayrı hesap ve entegrasyon ister; bu projede yapılmadı.

## 7. Mobil sürüm (hatırlatma)

```bash
npm run cap:sync      # web derlemesini Android/iOS projelerine kopyalar
npm run android:open  # Android Studio (Windows'ta olur)
npm run ios:open      # Xcode (yalnızca Mac)
```

Ayrıntılar: [MOBILE_BUILD.md](MOBILE_BUILD.md), yayın listesi: [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md).

## 8. Sık karşılaşılan sorunlar

| Belirti | Çözüm |
|---|---|
| `npm` tanınmıyor | Node.js kurulumundan sonra terminali/VS Code'u kapatıp aç |
| `npm install` hata veriyor | Node sürümünü kontrol et (22+). `node_modules` klasörünü silip tekrar dene |
| Oyun boş/siyah ekran | Tarayıcı konsolunu aç (F12) ve kırmızı hatayı oku; çoğu zaman yazım hatası |
| Kayıt bozuldu | Oyun yedekten otomatik kurtarır. Tarayıcıda baştan başlamak için menüden "Yeni oyun" ya da F12 → Application → Local Storage → `cd.` ile başlayan kayıtları sil |
| Port 5173 dolu | `npm run dev -- --port 5180` |
