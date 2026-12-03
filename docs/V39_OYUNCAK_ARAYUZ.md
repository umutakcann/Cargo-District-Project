# 3.9 (taslak) — Oyun içi arayüz oyuncak kimliğe geçti

4.0 yol haritasının "Görünüş" adımı. Giriş ekranındaki maket şehir kimliği oyunun içine taşındı; koyu lacivert/turkuaz
"şablon" görünüm kalktı. Yalnız görünüş: oyun kuralları, kayıt, dokunma hedefleri değişmedi.

## Ne değişti (src/ui/toy.css, 3.9 bölümü)
- **Yöntem:** styles.css'in renk değişkenleri (--ink, --paper, --card…) oyun ekranında (`.hud.screen-game`) kâğıt/karton
  paletine çevrildi; koyu renk sabit yazılmış bileşenler tek tek ezildi. Bileşen kodu değişmedi.
- **Üst çubuk:** kraft kâğıt şerit, kesikli ayraçlar, sayılar Baloo 2; seçili hız hardal sarısı.
- **Sol ray:** karton; seçili düğme kâğıt etiket gibi hafif eğik kalkar; İnşa kırmızı çerçeveli; rozetler domates kırmızısı.
- **Paneller/pencereler:** panoya kıskaçlı kâğıt (üstte metal kıskaç), başlıklar Baloo 2; sekmeler kâğıt, seçili sekme hardal.
- **Kartlar, bildirimler, hedef çipi, kamera düğmeleri, inşa çubuğu:** krem kâğıt, kahve metin, hafif gölge.
- **Düğmeler:** birincil hardal, ikincil kâğıt, tehlikeli domates kırmızısı; basınca aşağı iner.
- **Haritadaki etiketler:** bina adları kâğıt etiket (senin binaların hardal), harita notları krem; uyarılar kırmızı not.
- **Okunurluk:** koyu kahve (#3b2a1a) metin, krem (#fffaf0) zemin; kontrast oranı 7:1'in üstünde.

## Testler
- `ui_v20.py`: 3.2'nin "üst çubuk koyu lacivert / kart koyu mavi-gri / seçili hız turkuaz" denetimleri bilinçli tasarım
  değişikliği olarak 3.9 kimliğine güncellendi (kraft üst çubuk, krem kart, hardal hız). Diğer denetimler (taşma,
  dokunulabilirlik, eski sarı renk yasağı) aynı.
- guide_v38, ui_blocking, economy_v36, touch_regression, save_slots tekrar koşuldu.

## Bilinen eksikler / sonraki
- Ses kimliği (3.9'un ikinci yarısı) bu turda yok: müziğin kaynağı (müzisyen / lisanslı) kararı bekleniyor.
- Bazı az kullanılan ekranlar (mağaza, koleksiyon, operasyon görünümü) yalnız değişkenlerle döndü; tek tek gözden geçirilmeli.
- Unity arayüzü (Faz A) hâlâ eski lacivert temada; bu kimliğe göre güncellenecek.
