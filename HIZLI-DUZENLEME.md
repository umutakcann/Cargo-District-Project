# Cargo District — hızlı düzenleme rehberi

Oyun Unity/Unreal projesi değildir: TypeScript + Three.js + React. Kaynağın tamamı bu klasördedir ve düzenlenebilir.
Bir dosyayı kaydettiğinde tarayıcıdaki oyun birkaç saniye içinde kendini yeniler (derleme beklemesi yok).

## 1. Bir kez kur (5 dakika)
1. **Node.js 22 LTS** kur: https://nodejs.org
2. **VS Code** kur ve bu `Kaynak` klasörünü aç (Dosya → Klasör Aç). Önerilen eklentileri kur derse "Yükle" de.
3. Başlat:
   - **Windows:** `BASLAT-GELISTIRME.bat` dosyasına çift tıkla.
   - **macOS / Linux:** Terminal'de `./baslat-gelistirme.sh`
   - **VS Code içinden:** `Ctrl+Shift+B` → "Oyunu geliştirme modunda aç".

İlk açılışta paketler indirilir (internet gerekir, bir kez). Ardından tarayıcıda `http://localhost:5173/?debug=1` açılır.

## 2. Ne nerede? (en sık değişenler)

| Değiştirmek istediğin | Dosya |
|---|---|
| Para, araç fiyatı/kapasitesi/hızı, depo seviyeleri, başlangıç parası | `src/config/balance.ts` (`VEHICLE_TYPES`, `DEPOT`, `ECONOMY`, `LOADING`, `CONTRACTS`, `REWARDS`, `LEVEL_XP`) |
| Bina maliyetleri, hizmet menzilleri, konut kademeleri | `src/config/city.ts` |
| Ekrandaki tüm yazılar (Türkçe / İngilizce) | `src/i18n/tr.ts`, `src/i18n/en.ts` |
| Renkler, yazı tipleri, düğme boyutları | `src/ui/styles.css` (en üstteki `:root` değişkenleri) |
| Menüler, paneller, düğmeler | `src/ui/*.tsx` (ör. `Hud.tsx` üst çubuk, `BuildUI.tsx` inşa menüsü, `InfoPanel.tsx` bina kartı) |
| Bölüm görevleri | `src/sim/chapter.ts` · Şehir Atölyesi projeleri: `src/sim/ventures.ts` |
| Bina 3B modelleri | `src/render/families.ts`, `src/render/cityModels.ts`, `src/render/models.ts` |
| Araç modelleri | `src/render/vehicleDetail.ts` (panelvan, orta kamyon) · `src/render/importedTruck.ts` (tır) |
| Depo içi sahne, forklift, rampa kapıları | `src/render/OperationsScene.ts`, `warehouseAssets.ts`, `warehouseMotion.ts` |
| Su (deniz, kanal, havuz) | `src/render/water.ts`, `src/render/caustics.ts` |
| Simülasyon (stok, sevkiyat, ekonomi hesapları) | `src/sim/*.ts` — görsel katmandan ayrıdır |

Model önizleme sayfaları (geliştirme modunda): `http://localhost:5173/gallery.html` (binalar),
`http://localhost:5173/truck-preview.html?compare=1` (eski ve yeni tır).

## 3. Kendi 3B modelini eklemek
Tır nasıl eklendiyse aynı yol kullanılır: GLB dosyası araçla küçültülüp oyuna gömülür.
```
node tools/prepare-truck.mjs <model.glb>        # tır → src/assets/semiTruck.json
node tools/prepare-forklift.mjs <model.glb>     # forklift → src/assets/forklift.json
```
Başka bir araç modeli için `tools/prepare-truck.mjs` kopyalanıp parça numaraları (teker/boya listesi) değiştirilir.

## 4. Hızlı deneme kısayolları (yalnız geliştirme, `?debug=1`)
Tarayıcıda F12 → Console:
```
__cd.sim.state.cash = 100000          // para
__cd.sim.state.progress.level = 6     // şirket seviyesi
__cd.setSpeed(4)                      // 4× hız
__cd.togglePause()                    // duraklat / devam
```
Bu kısayollar yayın derlemesinde çalışmaz.

## 5. Değişikliği kontrol et ve oynanabilir HTML üret
- Hızlı kontrol: `npm run typecheck` ve `npm test` (VS Code: `Ctrl+Shift+P` → "Run Task").
- Tek dosyalık oyun: **Windows** `OYUN-HTML-URET.bat` · **macOS/Linux** `./oyun-html-uret.sh`
  → `dist-single/index.html` üretilir ve paket yapısındaysa `../Oyna/cargo-district.html` güncellenir.
- Geniş tarayıcı testleri (isteğe bağlı, Python + Playwright gerekir, ~1 saat): `npm run e2e -- --all`

## 6. Bir şey bozulursa
- Tarayıcıda kırmızı hata katmanı: dosya/satır gösterir; düzeltip kaydet.
- Paketler bozulduysa: `node_modules` klasörünü sil, başlatma dosyasını yeniden çalıştır.
- Geri almak için: önceki tam paketi (ZIP) sakla; Git kullanıyorsan `git init` ile kendi geçmişini başlat.
