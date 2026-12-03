# Cargo District — Ajan Rehberi

Bu dosya yalnızca **Cargo District** içindir. Roller `.claude/agents/cd-*.md` dosyalarındadır; genel "agency-agents"
koleksiyonundan (MIT, AgentLand Contributors) seçilip bu oyunun koduna, komutlarına ve kurallarına göre yeniden yazıldı.

Ayrı ajan çalıştırılamayan ortamda roller **sırayla** uygulanır ve teslimde bu açıkça yazılır; bağımsız ajan
çalıştırıldığı söylenmez.

## Proje özeti

- TypeScript + Three.js (3B sahne) + React 19 (arayüz) + Vite; mobil Capacitor 8 (Android/iOS), PC Electron.
- `src/sim` simülasyon ve kayıt (kayıt biçimi `SAVE_VERSION`, `src/sim/sim.ts`) · `src/game` oyun mantığı ·
  `src/render` sahne · `src/ui` arayüz + `styles.css` · `src/services` reklam/satın alma/telemetri · `src/config` denge.
- Sürüm: `package.json` `version` + `release.json` `build` (tek kaynak; `npm run version:sync`).
- Dil: arayüz metinleri `src/i18n/tr.ts` ve `en.ts`; ekleme `python3 tools/i18n_add.py anahtarlar.json`.

## Değişmez kurallar (her rol)

1. İstemcide gizli anahtar yok; sahte/mock servisler açıkça etiketli. **Reklam kimlikleri profile göre:**
   - *Geliştirme ve test* (`dev`, `test` profilleri, `?debug=1`, e2e): yalnız Google **test** reklam kimlikleri; gerçek kimlik kullanılmaz.
   - *Production* (`prod` profili): kullanıcının kendi AdMob hesabındaki **gerçek** uygulama/birim kimlikleri; kaynağa yazılmaz
     (`.env.prod.local`, `~/.gradle/gradle.properties`, Xcode Release ayarı) ve `npm run release:check -- --profile=prod`
     ile doğrulanmadan prod derlemesi yapılmaz. Prod'da test kimliği veya boş kimlik **hatadır**; ajan kimlik uydurmaz.
2. Satın alma hakkı **kayıt dosyasına yazılmaz**; kaydı düzenlemek ücretli içerik açmaz. Ürün bilgisi yoksa sahte fiyat
   veya başarılı satın alma gösterilmez. Test mağazası satın alması gerçek satın alma diye raporlanmaz.
3. Eski kayıtlar açılır: kayıt biçimi değişirse `src/sim/save.ts` içinde geçiş yazılır ve birim testi eklenir.
   Kazanılmış ilerleme, para, stok ve sahiplik kaybolmaz.
4. Görsel animasyon ekonomiyi değiştirmez; asıl durum simülasyondan gelir. Duraklatma, arka plan,
   "Hareketi azalt" ve düşük efekt ayarlarına her yeni görsel uyar.
5. Durumlar yalnız renkle anlatılmaz (simge + metin); dokunma hedefi en az 44 px; telefon yatay, küçük telefon,
   tablet ve büyük metinde taşma yok.
6. Ölçülmeyen şey "doğrulandı" diye yazılmaz. Durum sözcükleri ayrı tutulur: **kodda var** · **emülasyonda test edildi**
   · **cihazda doğrulandı** · **mağazaya gönderildi**. Chromium + SwiftShader testi gerçek cihaz testi değildir; FPS
   ölçümü gerçek cihaz olmadan "doğrulanmış" sayılmaz.
7. Test kurulumundaki kısayollar (para ekleme, inşaatı anında bitirme, stok tazeleme, kademe atama) testte yorumla
   işaretlenir ve teslim raporunda listelenir.
8. Önceki derlemeler ve kayıtlar korunur; kullanıcı adına şirket/alan adı uydurulmaz; yayın ve ücretli işlem
   yetkisiz yapılmaz.
9. En küçük gerekli değişiklik: görev dışı düzeltme ayrı bir "sonraki iş" olarak raporlanır, sessizce yapılmaz.

## Akış (cd-orchestrator yönetir)

```
1 Plan        cd-orchestrator          kapsam, kabul ölçütleri, rol seçimi, risk
2 Tasarım     cd-game-designer         kural/denge/akış (oyun mantığı değişiyorsa)
3 Uygulama    cd-engineer              sim/game/ui (en küçük fark)  ·  cd-technical-artist  render
4 Test        cd-test-engineer         birim + seçili e2e (npm run e2e -- --changed)
5 Uzman kapı  cd-mobile-a11y · cd-performance · cd-release   (yalnız ilgiliyse)
6 Son kapı    cd-reality-checker       iddia ↔ dosya ↔ test sonucu; varsayılan "EKSİK VAR"
```

Rol seçimi (değişen yola göre):

| Değişen | Zorunlu roller | Ek kapı |
|---|---|---|
| `src/sim/**`, `src/config/**` | engineer, game-designer, test-engineer | save değişirse geçiş testi |
| `src/game/**` | engineer, test-engineer | — |
| `src/ui/**`, `styles.css`, `i18n` | engineer, test-engineer | mobile-a11y |
| `src/render/**` | technical-artist, test-engineer | performance |
| `src/services/**`, `products.json` | engineer, test-engineer | release (para/hak kuralları) |
| `android/**`, `ios/**`, `release.json`, `scripts/**` | release | — |
| Her teslim | orchestrator, reality-checker | — |

Bir rol bir aşamada "EKSİK VAR" derse iş bir önceki aşamaya döner (en fazla 3 tur; sonra kullanıcıya açık sorun olarak bildirilir).

## Komutlar

| Amaç | Komut |
|---|---|
| Tip denetimi | `npm run typecheck` |
| Birim testleri | `npm test` |
| Tek dosya oynanabilir derleme (e2e için gerekli) | `npm run build:single` |
| Değişikliğe göre e2e planı | `npm run e2e:plan` (git farkından) |
| Seçili e2e'yi çalıştır | `npm run e2e -- --changed` · belirli: `npm run e2e -- v20_actions ui_v20` · hepsi: `npm run e2e -- --all` |
| E2E özeti (teslim kanıtı) | `test-results/e2e-summary.json` |
| Sürüm tutarlılığı | `node scripts/version-sync.mjs --check` |
| Mağaza ön kontrolü | `npm run release:check -- --profile=prod` |
| Ajan dosyası denetimi | `npm run agents:check` |

E2E süreleri yazılım GPU'sunda uzundur (paket başına ~5–15 dk): önce `--changed`, teslimden önce etkilenen tam küme.
Bekleme duvar saatiyle değil kare sayısıyla yapılır (`__cd.renderer.frameNo`).

## Devir kaydı (her teslimin sonunda)

Kullanıcı başka bir şablon verirse o kullanılır; yoksa bu:

```
## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | GG.AA.YYYY · X.Y.Z (build N) · kayıt biçimi vN |
| İstek | (tek cümle) |
| Uygulanan roller | (sırayla; "ayrı ajan çalıştırılmadı" / "ajan çalıştırıldı") |
| Değişen dosyalar | (yol + bir satır neden) |
| Gerçekten çalıştırılan testler | (komut → sonuç, ör. npm test → 191/191; e2e özeti) |
| Çalıştırılmayanlar | (neden) |
| Test kısayolları | (varsa) |
| Durum | kodda var / emülasyonda test edildi / cihazda doğrulandı / mağazaya gönderildi |
| Açık riskler | |
| Sonraki iş | (kanıtıyla) |
```
