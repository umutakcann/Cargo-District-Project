# 3.13 — açık mavi panel teması, kayıt adı düzeltmesi, bina içi görünümü kapalı

## DEVİR_KAYDI #16 (sade Türkçe özet)
**Ne değişti?**
1. Oyun içi paneller (üst çubuk, yan menü, kartlar, butonlar) soluk kahve/sarıdan **açık mavi + beyaz** temaya geçti. Aksiyon butonları koyu mavi, uyarı/silme coral. Sadece renk değişti; yerleşim aynı. (`src/ui/toy.css`)
2. **Hata düzeltmesi:** oyun içinde "Kayıtlı Şehirler" panelinde kayıt adı koyu zeminde koyu yazıyla görünmüyordu. Panelin içinde açık yazı rengi geri verildi.
3. Bina/depo seçilince çatının kalkıp içinin görünmesi **kapatıldı** (`CUTAWAY_ON=false`, `src/render/renderer.ts`). Geri açmak için `true` yapmak yeterli.

**Durum sözcükleri:** kodda var · emülasyonda: birim testleri + ekran görüntüsü · cihazda doğrulanmadı · Unity'ye taşınmadı.

**Test:** birim testleri (vitest) çalıştırıldı. Tarayıcı (e2e) paketleri bu teslimde çalıştırılmadı; `v310` kesit testi artık bekleneni değiştirdiği için güncellenmeli.

**Sırada:** küçük başlangıç + her şeyin zaman alması, hareketli deniz, yeni bina modeli, çalışmayan e2e paketleri.
