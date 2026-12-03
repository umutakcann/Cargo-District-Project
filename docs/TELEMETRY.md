# Hata raporlama ve ölçüm (v1.9)

**Bu yayın adayında uzak raporlama KAPALIDIR**: `VITE_CRASH_DSN` ve `VITE_ANALYTICS_ENDPOINT` tanımlı değil.
Uygulama anahtarsız normal çalışır; Ayarlar › Gizlilik ve destek ekranı "Uzak hata raporlama bu derlemede kapalı"
yazar. Cihazdaki olay tamponu ve hata kaydı **uzak analitik değildir**, cihaz dışına çıkmaz.

## Etkinleştirme

| Değişken (.env.prod.local) | Etki | Ek koşul |
|---|---|---|
| `VITE_CRASH_DSN=https://<anahtar>@<host>/<proje>` | Sentry uyumlu "envelope" uç noktasına hata raporu | Oyuncu izni (`analyticsConsent = granted`) |
| `VITE_ANALYTICS_ENDPOINT=https://…` | İzinli olayların toplu JSON POST'u | Oyuncu izni |

Etkinleştirince: gizlilik politikasının 5. maddesi, Play Veri güvenliği formu (Kilitlenme günlükleri/Tanılama) ve
iOS `PrivacyInfo.xcprivacy` (Crash Data) güncellenmelidir (`docs/store/PRIVACY_AND_DATA_v1.9.md`).

## Toplanan alanlar

| Kanal | Alanlar | Temizleme |
|---|---|---|
| Hata raporu | tür, mesaj (≤300 kr), yığın izi (≤12 satır), sürüm (`cargo-district@1.9.0`), profil, platform, dil (2 harf), ekran, oturum kimliği (rastgele, saklanmaz), zaman | e-posta deseni `<email>`; URL'lerden yalnızca dosya adı:satır:sütun; aynı hata 60 sn'de bir; oturumda en çok 20 |
| Analitik | olay adı, en çok 12 parametre (sayı yuvarlanır, metin ≤40 kr), sürüm, platform, oturum kimliği, zaman | yalnızca izinli olay listesi (`REMOTE_EVENTS`) |
| **Asla** | kayıt dosyası, şirket adı, para/ilerleme ayrıntısı, ödeme bilgisi, satın alma makbuzu, reklam kimliği, cihaz kimliği, konum, e-posta | — |

## Olaylar

| Olay | Ne zaman | Parametreler |
|---|---|---|
| tutorial_started / tutorial_completed | öğretici | restart / sim_seconds |
| first_road_built | ilk oyuncu yolu | sim_seconds |
| first_building_placed | ilk oyuncu binası | def, sim_seconds |
| first_delivery_completed | ilk teslimat | sim_seconds |
| chapter_completed | bölüm sonu | chapter, minutes |
| save_error | kayıt yazılamadı | code (≤24 kr) |
| rewarded_ad_offered / rewarded_ad_completed / ad_failed / interstitial_shown | reklam akışı | placement, reason / opportunity |
| purchase_started / completed / failed / pending / restored | satın alma akışı | product, code / n |
| store_preview, collection_applied, freeplay_tier (yalnızca cihazda) | koleksiyon/serbest oyun | product / id |

Kanıt: `src/services/CrashReporter.ts`, `src/services/HttpAnalyticsSink.ts`, `src/services/AnalyticsService.ts`,
`tests/telemetry.test.ts` (izin yok → gönderim yok; temizleme; yinelenen hata engeli).
