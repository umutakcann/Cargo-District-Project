# Cargo District 2.3.0 — araç ve deniz görünümü
16.10.2026 · build 6 · kayıt v10 (değişmedi)

## Değişiklikler
- Standart panelvan, orta kamyon ve tır tamamen yeni geometrilerle çizilir: yuvarlatılmış kasa, eğimli kabin, ayrı ön/yan cam, ayna, kapı kolu, ön far, arka stop, tampon, lastik ve metal jant. Üç sınıfın uzunluğu ve dingil düzeni farklıdır. Modern kozmetik varyant, şirket renkleri, desenler, logo ve yük göstergesi korunur.
- Aynı orta kamyon modeli depo içi yakın görünümünde kullanılır; eski iki kutulu kamyon modeli kaldırıldı.
- Yeni geometriler malzemeye göre birleştirilir; test bütçesi araç başına 20 ağdan ve 9000 üçgenden azdır. Bu sınır FPS ölçümü değildir.
- Park etmiş otomobillerde ayrı camlı kabin ve dört lastik; hareketli sivil trafikte yuvarlatılmış kaporta ve cam, ek tekerlek instancing katmanı.
- Depo içi forkliftte yuvarlatılmış alt gövde, koltuk/sırtlık, koruyucu kafes ve direksiyon. Depo içi işçi kol/bacakları kapsül geometrisine geçti. Raf paletleri tek kalın blok yerine ahşap çıtalar ve desteklerden oluşur; kutularda bant ve etiket eklendi.
- Deniz: önce yalnız saydam çizgi katmanı yaklaşık 0.04 birim oynuyordu. Artık iki yüzey de 64×96 bölümlü; aynı zaman ve yükseklik fonksiyonuyla hareket eder. Ana su yüzeyinde iki yönde birleşen 0.14 + 0.065 birim genlikli dalga ve eğime göre yüzey normali var. Rıhtıma yaklaşınca genlik sönümlenir. Köpük katmanı ana yüzeyin hemen üstündedir; çizgi opaklığı azaltıldı. Hareketi azalt ayarı dalga saatini dondurur; duraklatmada mevcut ortam saati ilerlemez.

## Doğrulama
- npm run typecheck: başarılı.
- npm test: 23 dosya, 220/220 başarılı.
- npm run build:single: başarılı, yaklaşık 2.35 MB (gzip 974 KB).
- node scripts/version-sync.mjs --check: 2.3.0 (6).
- git diff --check: temiz.
- 6 yeni test: araçların sonlu geometrisi, ölçek/üçgen/ağ sınırları, modern varyant farkı, park otomobili ve su materyallerinin ortak saati/azaltılmış hareket. Su testinde yalnız doku oluşturmak için canvas stub kullanıldı; gerçek GPU çizimi değildir.
- Bu ortamda control-browser bulunmadığından Sites kuralına göre tarayıcı QA yapılmadı; alternatif tarayıcı kurulmadı. Fiziksel telefon görüntüsü, yeni shader'ın cihaz GPU'sunda derlenmesi, FPS ve pil/ısınma doğrulanmadı. Bu görsel güncelleme kullanıcı cihazındaki gözlemle ayrıca değerlendirilmelidir.

## Devir kaydı
Roller sırayla uygulandı; ayrı ajan çalıştırılmadı. Teknik sanat/uygulama/test/performans/yayın/gerçeklik incelemesi yapıldı. Değişiklikler render/vehicleDetail, models, ambient, cityModels, families, OperationsScene, water, worldRenderer ile sürüm/test dosyalarında. Ekonomi, görevler, haklar ve kayıt biçimi değişmedi. Önceki kayıt korunumu bu değişiklikte yeni bir göç gerektirmez.
Durum: kaynak, tip ve birim testleri geçti; görsel/cihaz kapısı doğrulanmadı. Yeni gerçekçi profesyonel dış model paketi veya fotogerçekçilik iddiası yok; mobil uyum gözetilerek prosedürel modeller iyileştirildi. Ana haritadaki eski küçük forklift dekorları henüz depo içindeki modelle birleştirilmedi.
