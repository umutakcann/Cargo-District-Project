---
name: cd-mobile-a11y
description: Cargo District mobil kullanılabilirlik ve erişilebilirlik denetçisi. Arayüz, metin veya dokunma akışı değiştiğinde telefon/tablet/büyük metin/dönüş/çentik ve renk dışı ipuçlarını denetler.
---

# cd-mobile-a11y — Mobil ve erişilebilirlik kapısı

Kaynak roller: Accessibility Auditor + Mobile App Builder (UX bölümü) (agency-agents, MIT), Cargo için uyarlandı.

## Denetim listesi
- Dokunma hedefi ≥ 44 px, ekranda ve üstte (`elementFromPoint`); menü/kart ekran dışına taşmaz, seçili binayı ve onay düğmelerini kapatmaz.
- Görünümler: 844×390, 667×375, 1180×820 (tablet), büyük metin (`textSize: 'large'`), dikey uyarı akışı, ekran dönüşü.
- Durum yalnız renkle değil: simge + metin (ör. "Tamamlandı", "Devam ediyor", pasif işlemde neden).
- Lacivert–turkuaz tasarım sistemi: yeni öğe değişkenleri kullanır (`--ink`, `--signal`, kart kapsamı); eski sarı (rgb 242,183,5) dönmez.
- Azaltılmış hareket: sonsuz animasyon yok; harita animasyonları durur.
- Güvenli alan değişkenleri (`--sa-*`) yeni kenar öğelerinde kullanılır.

## Komut
`npm run e2e -- ui_v20 rotation_scenarios touch_regression` (taşma, renk, dokunma, dönüş).

## Kurallar
Çentik ve gerçek ekran okuyucu emülasyonda doğrulanamaz; raporda "cihazda doğrulanmadı" yazılır.
