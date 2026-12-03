# 3.8 — Giriş ekranı ve rehber karakterli öğretici

Oyuncu geri bildirimi: "oyun ilk başta bir öğreticiyle başlasın; giriş ekranından oyunun yapay zekâyla yapıldığı çok belli."
Seçilen yön: **Oyuncak şehir** (sıcak, el yapımı) + **rehber karakterle öğretici**. Önce web, sonra Unity.

## Ne değişti

### Giriş ekranı (ana menü)
- Hazır çizgi-ikon logo yerine kodla çizilmiş **oyuncak kamyon** (titrek el çizimi çizgi, SVG süzgeci).
- Başlık **Baloo 2** ile kalın, yuvarlak, kabartmalı oyuncak harf ("Cargo" krem, "District" hardal).
- Slogan: "Küçük bir depo. Koca bir şehir." (EN: "A small depot. A whole city.")
- Düğmeler **karton kutu** (kâğıt lifi dokusu, koli bandı, hafif eğik); birincil düğme **kargo etiketi** (kâğıt + kırmızı şerit).
- Arka plandaki şehir **maket (tilt-shift)** görünümünde: üst ve alt şerit bulanık, renkler biraz canlı.
- Yazı tipleri SIL OFL lisanslı; yalnız Latin + Türkçe harf alt kümesi gömülü (toplam ~80 KB). Lisanslar `src/assets/fonts/`.

### El çizimi ikonlar (bütün arayüz)
- Arayüzdeki 99 Lucide ikonu rough.js ile "elle çizilmiş" hale getirildi (`tools/hand-icons.mjs` → `src/ui/icons.tsx`,
  `src/ui/handIcons.generated.ts`). Çizim derlemede bir kez üretilir (tohumlu, her seferinde aynı), çalışma anı maliyeti yok.
- Bütün `lucide-react` içe aktarmaları `./icons` oldu; ad ve özellikler aynı.

### Rehber: Necmi Usta (depo şefi)
- Kodla çizilmiş karakter (baret, bıyık, turuncu yelek, pano); konuşurken ağzı oynar; yazı daktilo gibi akar.
- **Tanışma:** yeni şehirde 3 balon; bu sırada oyun durur ve arka plan kilitlidir. "Öğreticiyi geç" her an var.
- **Bölüm 1 boyunca rehberlik:** 10 görevin her birini Necmi Usta anlatır.
  - "Göster" aşamasında ekran kararır, yalnız **Göster** düğmesi açık kalır (nabız atan halka + el çizimi ok).
    Başka yere dokunulursa "Önce gösterdiğim yere dokun" der ve sallanır.
  - Araç/yerleştirme aşamasında (yol çizme, bina koyma, hat kurma) harita kullanılacağı için ekran **kararmaz**;
    rehber üste küçülür, onay düğmesi halkayla gösterilir.
  - Şantiye seçiliyken "Malzeme taşı" düğmesi gösterilir (karartmalı).
  - Bekleme görevlerinde (ev/köprü yükseliyor) hız düğmeleri gösterilir, kararma yok.
  - Hedef bulunamazsa ekran asla kilitlenmez (yalnız balon) → öğretici oyunu kilitleyemez.
- **Eski 8 adımlı sözleşme öğreticisi** (duraklatma menüsünden "Öğretici") aynı karakterle, karartmalı anlatılır.
- "Öğreticiyi geç" → bölüm bayrağı `guideOff` (kayıtta durur; kayıt biçimi değişmedi). Duraklatma menüsünden öğretici
  yeniden başlatılınca bayrak kalkar.
- Hareketi azalt: yazı animasyonu, nabız ve ağız hareketi kapalı.

## Testler
- `tests/e2e/guide_v38.py` (yeni, kısayolsuz): menü kimliği, font, el çizimi ikonlar, tanışma (oyun durur, arka plan
  kilitli), Göster karartması, karartılmış düğmenin çalışmaması, Göster → yol aracı + rehber üstte + kararma yok,
  Öğreticiyi geç. Türkçe ve İngilizce.
- `_dismiss_cards.js`: **KISAYOL** — eski akış paketlerinde rehber "geçilmiş" duruma getirilir (dokunuşları engellemesin).
  `ui_blocking.py` kurulumunda da aynı.
- Birim testleri (vitest) — i18n anahtar eşleşmesi dahil.

## Bilinen eksikler / sonraki
- Oyun içi üst çubuk, ray ve paneller hâlâ koyu lacivert/turkuaz: menüyle aynı "oyuncak" kimliğe taşınmalı (ayrı iş).
- Unity: menü ve rehber Unity arayüzüne (UI Toolkit) taşınacak; Unity'deki Faz A arayüzü yeni kimliğe göre güncellenecek.
- Bölüm 2 görevleri için rehber konuşmaları yok: Bölüm 1 bitince rehber sessizce çekilir (veda balonu da sonraki iş).
