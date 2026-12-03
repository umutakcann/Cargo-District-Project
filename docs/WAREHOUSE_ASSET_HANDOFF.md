# Cargo District — dış 3B üretim için depo teslim tanımı

Bu belge Blender veya başka bir model üretim aracıyla çalışırken kullanılacak entegrasyon tarifidir. Hazır GLB veya Blender dosyası teslim edilmiş değildir.

## Görsel yön
Gerçekçi oranlı, okunabilir, mobil odaklı stilizasyon. Krem kaporta, petrol mavisi kabin, koyu çelik raf, doğal ahşap ve kraft koli. Sarı yalnız güvenlik/iş ekipmanında sınırlı kullanılır. Aşırı parlak plastik, kübik insan ve oyuncak tekerlek kullanılmaz.

## Öncelikli varlıklar
1. Forklift: lastik, ayrı jant, operatör, mast, piston, güvenlik kafesi, direksiyon. Hareketli taşıyıcı ve yük ayrı düğümlerde. Yerel ön yön -Z, taban Y=0. Mevcut sahneyle uyum için gövde genişliği yaklaşık 0.5, yüksekliği 0.9, çatallar dahil uzunluğu 1.1 sahne birimi.
2. Depo raf modülü: 0.97 genişlik × 2.12 yükseklik × 0.95 derinlik. Kolon/çapraz bağlantı/etiket, üç yük katı; raf gövdesi ile palet yükleri ayrı nesneler. Stok sıfırsa koli görünmez.
3. Palet: 0.4 × 0.1 × 0.36 civarı; yük ayrı. Koli/ambalaj etiketleri okunurluğu bozmayacak ayrıntıda. Profesyonel dış markalar/logolar yok.
4. Panelvan/orta kamyon/tır: mevcut araç sınıfları korunur. Şehir modeli +X ön yönlüdür; depo sunumunda 2.25 ölçek ve Y ekseninde π/2 dönüş kullanılır. Yeni modele bağlanırken araç pivotu, arka rampa mesafesi ve şehir ölçeği ayrı doğrulanmalıdır.
5. Depo işçisi: yaklaşık 0.65 yükseklik, ayrı yürüme ve paketleme klipleri. Oturan forklift sürücüsü ayrı poz/rig. Çokgen blok gövde yerine orantılı karakter.

## Teknik teslim ve kabul
- GLB dosyaları ve mümkünse düzenlenebilir kaynak; yalnız sahip olunan/lisansı belgelenmiş varlıklar.
- PBR temel renk, normal, roughness/metalness; saydamlık yalnız gerekli yüzeylerde. Doku çözünürlüğü ve LOD hedefleri gerçek telefonda ölçülerek kesinleştirilir.
- Pivotlar: forklift taşıyıcısı dikey Y; tekerleklerde aks merkezleri; yük aynı taşıyıcıya bağlanabilecek ayrı düğüm. Çatalların kaldırılması koliyi stoktan düşürmez; stok sadece simülasyonda değişir.
- Materyal sayısı ve çizim çağrısı bütçesi kod modelleriyle karşılaştırılır. Başlangıç hedefi forkliftte 30 görünür mesh altında; bu hedef cihaz performansı garantisi değildir.
- İçe aktardıktan sonra 3 kamera açısı, aynı ışık, düşük/orta/yüksek kalite, duraklatma ve azaltılmış hareket kontrol edilir. Hareketli çatallar, yük görünürlüğü, aktif rampa ve kayıtla devam sınanır.
- Kamera önden görünce iyi duran tek düzlem/sprite teslimi kabul edilmez; gerçek 3B geometri gerekir.
