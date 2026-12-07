# GPT için prompt: "CD Studio" geliştirme ve içerik yönetim aracı

Aşağıdaki metnin tamamını kopyalayıp GPT'ye ver. Gerekirse depo ZIP'ini (`teslim/CargoDistrict_X_kaynak.zip`) de ekle.

---

Sen kıdemli bir oyun araçları (tools) mühendisisin. "Cargo District" adlı mobil lojistik ve şehir kurma oyunu için **CD Studio** adında bir geliştirme ve içerik yönetim aracı yapacaksın. Araç oyunun kendisi değil. Ekibin oyunu daha kolay geliştirmesi, varlıkları (asset) ve mekanikleri tek yerden görmesi, gruplaması ve yeni dosya yüklemesi için kullanılacak.

## 1. Oyun hakkında bilmen gerekenler
- **Teknoloji:** TypeScript, React 19, Three.js, Vite. Tek dosya HTML derlemesi (`npm run build:single` → `dist-single/index.html`). Testler Vitest; tarayıcı kanıtları Playwright (Node). Mobil paketleme Capacitor (iOS/Android).
- **Klasörler** (depo kökünden):
  - `src/sim/*.ts`: oyun mekanikleri. Örnek dosyalar: `contracts.ts` (sözleşmeler), `fleet.ts` (araçlar), `fields.ts` (tarlalar), `port.ts` (liman), `economy.ts`, `growth.ts`, `services.ts`, `traffic.ts`, `founding.ts`, `chapter.ts` (görevler), `narratorNews.ts` (anlatıcı haberleri), `save.ts` (kayıt; şema sürümü `SAVE_VERSION`).
  - `src/config/*.ts|json`: denge ve katalog. Örnek dosyalar: `balance.ts`, `city.ts` (`BUILDS`: inşa edilebilir yapılar), `catalog.ts`, `cosmetics.ts`, `products.json` (mağaza ürünleri).
  - `src/assets/`:
    - `cars/*.json`, `props/*.json`, `semiTruck.json`, `forklift.json`, `people.json`: model verileri;
    - `audio/sfx.json`, `narrator/*.webp` (anlatıcı Artie görselleri), `fonts/*.woff2`, `coast/`.
  - `src/render/*.ts`: Three.js çizim. `models.ts`, `cityModels.ts` ve `collections.ts` modelleri kodla üretir.
  - `src/i18n/tr.ts` ve `en.ts`: tüm metinler, `'anahtar': 'metin'` biçiminde.
  - `src/ui/*.tsx`: arayüz. `icons.tsx` simgeleri içerir.
  - `docs/`: sprint kayıtları (`docs/sprints/`), kanıt görselleri (`docs/kanit/<sürüm>/`), lisanslar (`docs/LICENSES.md`, `docs/lisanslar/`), araştırma (`docs/arastirma/`).
- **Kurallar** (araç bunları bozmamalı):
  - Kayıt şeması yalnız yeni kalıcı veri gerekiyorsa değişir.
  - Satın alma hakları düzenlenebilir kayıttan türetilmez.
  - Fiyat, sertifika, yaş derecelendirmesi veya reklam kimliği uydurulmaz.
  - Dokunma hedefleri en az 44 px.
  - Arayüz paleti: panel `#102C40`, metin `#FFF5DC`, eylem `#48E0CE`.

## 2. Ürün hedefi
Tek bir web uygulaması. Yerelde çalışır, internet gerektirmez. Ekibin şu sorulara 10 saniyede cevap bulmasını sağlar:
- "Oyunda hangi varlıklar var, nerede kullanılıyor, lisansı ne, boyutu ne?"
- "Hangi mekanikler var, hangi dosyada, hangi sayıları kullanıyor, hangi testler kapsıyor?"
- "Yeni bir model, görsel, ses ya da çeviri eklemek istiyorum: nereye, hangi adla, hangi kontrollerle?"

## 3. Kapsam: modüller
1. **Varlık kataloğu (Assets)**
   - Depoyu tarar ve her varlığı bir kayda dönüştürür. Alanlar:
     - kimlik, tür (model / doku / görsel / ses / yazı tipi / ikon / veri), yol, boyut (KB), boyutlar (görsel ise piksel);
     - kaynak (kodla üretilmiş / dış paket / kullanıcı yüklemesi) ve lisans;
     - kullanıldığı dosyalar (import ve isim araması ile), etiketler, durum (kullanımda / kullanılmıyor / taslak).
   - Kodla üretilen modeller için (`models.ts` vb. içindeki `build*` fonksiyonları) sanal kayıt oluşturur: fonksiyon adı, dosya, satır.
   - Görünümler:
     - ızgara: önizleme küçük resmi; JSON modeller için basit Three.js önizlemesi;
     - tablo: sıralama ve filtre.
2. **Mekanik haritası (Mechanics)**
   - `src/sim/*.ts` içindeki dışa aktarılan fonksiyonları, sabitleri ve tipleri listeler.
   - `src/config/balance.ts` içindeki sayıları düzenlenebilir olmayan bir tablo olarak gösterir: ad, değer, birim (yorumdan), kullanan dosyalar.
   - Her mekaniği bir **gruba** bağlar: Lojistik, Şehir, Tarım, Liman, Ekonomi, Görevler/Anlatıcı, Kayıt, Arayüz.
   - Hangi `tests/*.test.ts` dosyasının bu mekaniği içe aktardığını gösterir. Bu bir test kapsamı göstergesidir; kapsam yüzdesi uydurulmaz.
3. **Gruplama ve etiketler**
   - Kullanıcı kendi koleksiyonlarını oluşturabilir. Örnek: "Akdeniz teması", "Liman güncellemesi", "Mağaza paketi: Kurucu".
   - Bir varlık veya mekanik birden çok gruba girebilir.
   - Gruplar `tools/cd-studio/data/groups.json` dosyasında saklanır ve git ile takip edilir.
4. **Dosya yükleme (Upload)**
   - Sürükle-bırak alanı. Desteklenen türler:
     - görsel: png, webp, jpg;
     - ses: mp3, wav, ogg;
     - model: glb, gltf, json;
     - yazı tipi: woff2.
   - Yüklemeden önce doğrulama:
     - uzantı ve gerçek MIME türü uyuşmalı;
     - boyut sınırları türe göre: görsel ≤ 512 KB, ses ≤ 1 MB, model ≤ 2 MB;
     - görsel en büyük kenarı ≤ 2048 px;
     - dosya adı kuralı: küçük harf, ASCII, tire (`k_container_d.json`);
     - aynı içerik zaten varsa uyarı (sha256 karşılaştırması).
   - **Zorunlu alanlar:** lisans (açılır liste: kendi yapımımız, CC0, CC-BY [atıf metni zorunlu], satın alınmış [fatura no], diğer [açıklama]), kaynak bağlantısı, kısa açıklama, grup.
   - Hedef klasörü türe göre önerir (`src/assets/props/`, `src/assets/narrator/` vb.). Dosyayı yazar ve `docs/LICENSES.md`'ye satır ekleme önerisini **diff olarak** gösterir; otomatik yazmaz.
   - Görseli isteğe bağlı olarak webp'ye dönüştürür ve boyut kazancını gösterir.
   - Lisansı boş ya da belirsiz dosya yüklenmez.
5. **Metinler (i18n)**
   - `tr.ts` ve `en.ts` anahtarlarını yan yana gösterir.
   - Eksik çeviriyi, kullanılmayan anahtarı (kodda `t('…')` / `msg('…')` araması) ve `{param}` uyuşmazlığını işaretler.
   - Yeni anahtar ekleme formu `tools/i18n_add.py` ile aynı biçimde yazar.
6. **Sürüm ve kanıt panosu**
   - `package.json` sürümünü, `docs/sprints/` kayıtlarını ve `docs/kanit/<sürüm>/` görsellerini zaman çizelgesinde gösterir.
   - Her sprint kaydındaki "Devir kaydı" tablosunu okur ve özetler. Özetteki durum sözcükleri: kodda var / emülasyonda test edildi / tarayıcıda gözlendi / cihazda doğrulandı.
7. **Sağlık denetimi (Health)**
   - Kullanılmayan varlıklar, lisanssız varlıklar ve 300 KB'tan büyük varlıklar.
   - Tek dosya HTML'in toplam boyutu ve en büyük 20 katkı (dist-single derlendiyse).
   - Eksik çeviriler ve 44 px altı dokunma hedefi uyarısı. Bu uyarı varsa `tools/kanit/ui_tour.cjs` çıktısından okunur; kendisi ölçmez.

## 4. Mimari
- `tools/cd-studio/` altında ayrı bir Vite + React + TypeScript uygulaması. Oyunun `package.json` bağımlılıklarını değiştirme; kendi `package.json`'ı olsun.
- Küçük bir Node sunucusu (`tools/cd-studio/server.ts`, yalnız `127.0.0.1`):
  - depo taraması: `fast-glob` ve TypeScript AST için `ts-morph` ya da `typescript` derleyici API'si;
  - dosya okuma ve yazma;
  - yükleme.
- **Güvenlik:**
  - Yalnız depo kökü altına yazar; yol geçişi (`..`) reddedilir.
  - Var olan dosyanın üzerine yazmadan önce onay ister.
  - Yükleme sonrası `git status` özetini gösterir.
  - Commit ve push yapmaz.
- **Veri:**
  - Tarama sonucu `tools/cd-studio/data/index.json`. Yeniden üretilebilir, `.gitignore`'a eklenir.
  - Kullanıcı verisi (gruplar, etiketler, notlar) `tools/cd-studio/data/*.json`, git ile takip edilir.
- **Komutlar:**
  - `npm run studio`: tarama + sunucu + arayüz;
  - `npm run studio:scan`: yalnız tarama, CI için JSON üretir.

## 5. Arayüz
- **Sol menü:** Varlıklar, Mekanikler, Gruplar, Yükle, Metinler, Sürümler, Sağlık.
- **Üstte genel arama** (Ctrl+K): varlık, mekanik, i18n anahtarı ve dosya yolu arar.
- Her kayıt için sağda detay paneli:
  - önizleme ve meta veriler;
  - "kullanıldığı yerler" listesi (dosya:satır bağlantıları; `vscode://file/...` açılır);
  - gruplar ve notlar.
- Oyunun paletini kullan: panel `#102C40`, metin `#FFF5DC`, vurgu `#48E0CE`. Koyu tema, yüksek kontrast (≥ 4,5:1).
- Klavye ile tam kullanım; tüm düğmeler ≥ 44 px.

## 6. Kabul kriterleri (hepsi test edilebilir)
1. `npm run studio:scan` depoyu 10 saniyenin altında tarar ve `index.json` üretir. `src/assets` altındaki her dosya listede olmalı (test: sayım karşılaştırması).
2. `src/sim` içindeki her dışa aktarılan fonksiyon mekanik listesinde görünür ve en az bir gruba atanmıştır; atanmamışlar "Grupsuz" altında.
3. **Yükleme:** lisans alanı boşsa yükleme düğmesi pasif ve nedeni yazılı. Aynı dosya ikinci kez yüklenirse çift kayıt uyarısı çıkar. Depo dışına yazma girişimi sunucu tarafında reddedilir; bunun birim testi olmalı.
4. i18n ekranı, `tr.ts`'de olup `en.ts`'de olmayan anahtarları doğru listeler (test: bilinen bir eksik anahtar fikstürü).
5. Araç oyunun kaynak kodunda hiçbir dosyayı kullanıcı onayı olmadan değiştirmez (test: tarama sonrası `git diff` boş).
6. Vitest birim testleri ve tarama + yükleme için en az bir Playwright uçtan uca testi.

## 7. Teslim
- Önce kısa bir mimari ve ekran taslağı (metin + basit ASCII çizim) göster, sonra kodu yaz.
- Kodu dosya dosya ver. Her dosyanın tam yolu ve tam içeriği olsun; "…" ile kısaltma yapma.
- `tools/cd-studio/README.md` dosyasını Türkçe yaz: kurulum, komutlar, klasör yapısı, güvenlik notları.
- Sonunda nasıl denendiğini yaz. Çalıştırmadığın bir şeyi "test edildi" diye yazma. Bilmediğin bir dosya içeriğini uydurma; tarama koduyla çözülecek yerleri öyle belirt.

---
