# SP-M · 3.36.0 (build 47) · SOS-1: Günün Rotası paylaşımı + fotoğraf modu
07.12.2026 · Kaynak plan: `docs/arastirma/RAKIP_ANALIZI_VE_GELISTIRME_PAKETI.md` (modül SOS-1, bulgu 4)

## İstek
"Onaylıyorum" (geliştirme paketindeki sıradaki modül SOS-1). Önce CD Studio aracı için GPT istemi verildi: `docs/araclar/GPT_PROMPT_CD_STUDIO.md`.

## Ürün gereksinimi (PRD özeti)
| Alan | Karar |
|---|---|
| Sorun | Oyunda paylaşılabilir bir an yoktu. Günün Rotası skoru yalnız cihazda kalıyordu; şehrin güzel bir görüntüsünü arayüzsüz almanın yolu yoktu. |
| Hedef | (1) Sonucu tek dokunuşla, sonucu açık etmeyen kısa bir emoji özetiyle paylaşmak. (2) Arayüzsüz, saat ve çerçeve seçilebilen PNG fotoğraf. |
| Desen kaynağı | Wordle tarzı emoji sonuç özeti; şehir kurma oyunlarındaki fotoğraf modu (arayüzü gizle, saat seç). Görünüm kopyalanmadı: oyunun kendi paleti ve özgün çerçeveler (#102C40 / #FFF5DC / #48E0CE). |
| Gizlilik | Paylaşım metninde URL, kullanıcı adı, cihaz bilgisi yok. Fotoğrafta yalnız oyun görüntüsü ve "Cargo District · Gün N". |
| Kapsam dışı | Yerel uygulamada (iOS/Android) dosya olarak görsel paylaşımı: Capacitor Share/Filesystem eklentisi kurulu değil. Bu sürümde yerel uygulamada görsel önizlemede gösterilir ve "basılı tut" ipucu yazılır. Eklenti açık iş. Küresel skor tablosu sunucu istediği için yok. |

## Tasarım kuralları
1. **Paylaşım metni** (`dailyShareText`):
   - satırlar: başlık + tarih, 📦 × teslimat (en çok 10, fazlası "+n"), ❌ × başarısız (varsa), puan · ⭐ rekor · 🔥 seri, `#CargoDistrict`;
   - şehir düzeni, rota ya da teklif ayrıntısı yok.
2. **Paylaş düğmesi** (Gün bitti penceresi): sistem paylaşım sayfası varsa o; yoksa panoya kopyalar; o da olmazsa metni seçilebilir kutuda gösterir. Vazgeçilirse sessiz kalır.
3. **Fotoğraf modu** (duraklat menüsü › Fotoğraf modu):
   - simülasyon durur (`pauseReasons: photo`); seçim, paneller, takip kapanır;
   - üst arayüz ve dünya etiketleri gizlenir; harita sürüklenir ve yakınlaşır; haritaya dokunmak seçim yapmaz; olay kartları bekler;
   - saat: Şimdi / Sabah 07 / Öğle 12 / Akşam 19:30 / Gece 22 (`renderer.previewHour`, çıkınca geri alınır);
   - çerçeve: Yok / Polaroid / Kartpostal; alt yazı "Cargo District · Gün N".
4. **Çekim**: çizim tamponu bir kez yüksek piksel oranıyla çizilir ve aynı görevde kopyalanır; uzun kenar en çok 2048 px; PNG.
5. **Önizleme**: Yeniden çek / Kaydet (tarayıcı ve PC: indirme) / Paylaş (dosya paylaşımı destekleniyorsa sistem sayfası, yoksa kaydetmeye düşer).
6. Geri tuşu / Esc: önizlemede yeniden çekime, fotoğraf modunda oyuna döner. Ana menüye çıkışta mod kapanır.
7. Dokunma hedefleri: çipler 44 px yükseklik, kapat 48 px, deklanşör 64 px, önizleme düğmeleri 48 px.

## Ölçüm (tarayıcıda gözlendi; `tools/kanit/sos1_photo_share.cjs`, Chromium, dpr 2)
| Kontrol | 390×844 dikey | 896×414 yatay |
|---|---|---|
| Arayüz gizli / dünya etiketleri gizli | evet / evet | evet / evet |
| Simülasyon durdu (1,5 sn'de oyun saati değişmedi) | evet | evet |
| Harita sürüklendi / dokunuş seçim yapmadı | evet / evet | evet / evet |
| En küçük dokunma hedefi | 44 px | 44 px |
| PNG çıktı (Polaroid · Kartpostal · Yok) | 850×1856 · 834×1836 · 780×1688 (89–108 KB) | 1866×1006 · 1850×985 · 1792×828 (224–249 KB) |
| Çıkışta arayüz, etiketler, saat ve simülasyon geri geldi | evet | evet |
| Konsol hatası | 0 | 0 |

Günün Rotası (dikey): 3 teslimat, 1 başarısız fikstüründe panoya yazılan metin:
```
Cargo District · Günün Rotası 2026-12-07
📦📦📦
❌
Puan 1.200 · ⭐ Rekor · 🔥 1 gün seri
#CargoDistrict
```
Bu tarayıcıda `navigator.share` yok; pano yolu denendi. Sistem paylaşım sayfası denenmedi.

Görseller: `docs/kanit/3.36.0/` (`*_01_foto_modu`, `*_02_saat_*`, `*_03_onizleme_*`, `*_04_cikti_*`, `390p_06_gunun_rotasi_paylas`), ham ölçüm `sos1_rapor.json`.

## Kalite güvencesi
- Birim: `tests/sos1_336.test.ts` (9 test). Kapsadığı kurallar:
  - paylaşım metni: satırlar, emoji üst sınırı, URL/kişisel veri yok, EN çevirisi, anahtar sızıntısı yok;
  - çerçeve yerleşimi: uzun kenar ≤ 2048, görsel tuvalin içinde, en-boy oranı korunur, küçük görüntü büyütülmez;
  - fotoğraf modunda olay kartları bekler.
- Kayıt şeması değişmedi (SAVE_VERSION 15). Fotoğraf modu oturum durumudur; kayda yazılmaz.
- Reklam ve satın alma akışına dokunulmadı.

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 07.12.2026 · 3.36.0 (build 47) · kayıt biçimi v15 (değişmedi) |
| İstek | SOS-1: Günün Rotası paylaşım kartı + fotoğraf modu. Öncesinde CD Studio için GPT istemi. |
| Uygulanan roller | orchestrator → ürün (PRD) → geliştirici → test → reality-checker; ayrı ajan çalıştırılmadı, roller sırayla uygulandı |
| Değişen dosyalar | `src/game/shareCard.ts` (yeni) · `src/render/photoFrame.ts` (yeni) · `src/ui/PhotoMode.tsx` (yeni) · `src/render/renderer.ts` (`capturePhoto`, `setLabelsHidden`) · `src/game/game.ts` (fotoğraf modu, `shareDaily`, geri tuşu, seçim engeli) · `src/game/uiBlocking.ts` · `src/ui/App.tsx` · `src/ui/Overlays.tsx` (duraklat menüsü girişi) · `src/ui/DailyRoute.tsx` (Paylaş) · `src/ui/toy.css` · `src/services/AnalyticsService.ts` (2 olay adı) · `src/i18n/tr.ts`, `en.ts` (31 anahtar) · `tests/sos1_336.test.ts` · `tools/kanit/sos1_photo_share.cjs` · `docs/araclar/GPT_PROMPT_CD_STUDIO.md` · sürüm dosyaları |
| Gerçekten çalıştırılan testler | `npx tsc --noEmit` → temiz · `npx vitest run` → 70 dosya / 488 test geçti · `npm run build:single` → tamam · `tools/kanit/sos1_photo_share.cjs` 390×844 ve 896×414 → tüm kontroller evet, konsol hatası 0 |
| Çalıştırılmayanlar | Gerçek cihaz testi (cihaz yok). Sistem paylaşım sayfası (`navigator.share`) bu tarayıcıda yok; denenmedi. Yerel uygulamada basılı tutup kaydetme denenmedi. Python e2e paketleri bu değişiklik için çalıştırılmadı (dokunulan akış yok; QA-324-E2E açık). |
| Test kısayolları | Öğretici ve rehber kapatıldı; kurulum debug kancasıyla hızlandırıldı; `sim.step` ile zaman ileri sarıldı; Günün Rotası sonucunda teslimat/başarısız sayıları ve kasa elle artırıldı ve gün sonu `sim.step` döngüsüyle getirildi; pano yazımı sahte `navigator.clipboard` ile yakalandı. |
| Durum | kodda var · tarayıcıda gözlendi (Chromium, 390×844 ve 896×414) · cihazda doğrulanmadı |
| Açık riskler | Yerel uygulamada görsel dosya paylaşımı yok (eklenti gerekli). Çekim anında piksel oranı geçici yükseltilir; çok düşük bellekli cihazda bir karelik gecikme olabilir (ölçülmedi). Önizleme saatleri havayı kapatır (yağmur/bulut fotoğrafta görünmez; "Şimdi" seçilirse görünür). |
| Sonraki iş | CANLI-1 (araştırma paketi sırası). Ayrı iş: Capacitor Share + Filesystem ile yerel görsel paylaşımı. |
