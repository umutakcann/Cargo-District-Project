# Cargo District 2.6.0 — kullanıcının Tripo forklift modeli
16.10.2026 · build 9 · kayıt biçimi v11 (değişmedi)

## Kapsam ve kabul ölçütleri
- Yüklenen electric forklift 3d model.glb geometrisi depo içinde kullanılacak.
- Telefona uygun türev hazırlanacak, orijinal dosya korunacak.
- Renksiz model gövde/lastik/metal bölgelerinde malzeme rengi alacak.
- Var olan gerçek rampa işi, palet görünürlüğü, duraklatma ve azaltılmış hareket korunacak.

## Kaynak ve dönüşüm
Orijinal: 44.611.028 bayt, 929.298 nokta, 1.858.891 üçgen. Tek ağ/ilkel, tek beyaz varsayılan malzeme, UV ve doku yok. Bağımsız tekerlek veya çatal pivoları yok.
`tools/prepare-forklift.mjs <original.glb>` yerel Three.js MeshoptSimplifier ile türev üretir. Kaynak SHA256 türev JSON içinde tutulur. Orijinal değiştirilmedi ve oyun paketine konmadı.
Türev: 17.973 üçgen, 8.852 nokta, 480.277 bayt JSON; hesaplanan göreli sadeleştirme hatası 0.001307. Bu metrik algısal kalite veya cihaz FPS ölçümü değildir.
Model doğrudan HTML paketine gömülür; ek indirme/CDN/GLB yükleme bağımlılığı yok. Bir forklift ve üç malzeme grubu. Normal ve zemin hizası yeniden hesaplanır, ön yön mevcut palet rotasına -Z olarak uyarlanır.

## Uygulama
`importedForklift.ts` kullanıcı geometrisini gerçek BufferGeometry olarak kurar. Turkuaz boyalı gövde, koyu kauçuk/kabin, metal çatal/mast/jant için elle belirlenmiş konumsal bölgeler kullanılır. Bu sınıflandırma yalnız bu modele özeldir; gerçek UV/PBR doku üretimi değildir, bölge sınırları yakından görülebilir. Geometri ve renk bölgeleri çevrimdışı Matplotlib yüzey önizlemesinde incelendi; oyun ekranı görüntüsü değildir.
`warehouseAssets.ts` bu modeli ve oturan operatörü yük grubuyla birleştirir. Depodaki gerçek iş durumuna göre mevcut taşıma yolu ve palet görünürlüğü kullanılır; ekonomi/stoğa yazılmaz. Monolitik modelin çatalı ve tekerlekleri bağımsız hareket etmez. Hayali bir kaldırma yapıp yükü havada bırakmamak için bu modelde palet yüksekliği sabittir. Önceki prosedürel çatal kaldırma animasyonu bu model için devre dışıdır. Gerçek kaldırma/dönme için sonraki adım parça ayırma/rigdir.
Yeni modele ait malzemeler sahne kapanırken temizlenir; ortak malzemeler korunur.

## Doğrulama
- `npm run typecheck`: geçti.
- `npm test`: 28 dosya, 250/250 geçti.
- Yeni testler: türev üçgen/indeks/normal bütçesi, yön ve zemin hizası, üç malzeme, gerçek modelin depo forkliftine bağlanması, sabit çatal/yük ilişkisi.
- Mevcut depo testleri: gerçek rampa işi, bekleyen araç, yükün iş bitince gizlenmesi, stok değişmemesi, duraklatma/azaltılmış hareket ve sınırlı nesne sayıları geçti.
- İlk test turunda zemindeki sadeleştirme sonrası 0.000288 boşluk bulundu ve model gerçek minimum Y ile sıfıra oturtuldu. Lastik örnek testi yanlışlıkla jant merkezini ölçüyordu; örnek nokta kauçuk banda taşındı.
- Test kısayolları: mevcut depo testinde araç yükleme durumu/ilerleme sayacı fikstürle atanır. Yeni geometri testinde simülasyon kısayolu yok.
- Tarayıcı, GPU, dokunmatik ve fiziksel telefon testi yapılmadı: Sites ortamında control-browser aracı yok. Alternatif tarayıcı başlatılmadı. Gerçek FPS veya mağaza hazırlığı iddiası yok.

## Devir kaydı
| Alan | Kayıt |
|---|---|
| Tarih / sürüm | 16.10.2026 · 2.6.0 (9) · kayıt v11 |
| İstek | Kullanıcının forkliftini depoya ekleme ve renklendirme |
| Roller | Orchestrator, technical-artist, test-engineer, performance, release, reality-checker sırayla uygulandı; ayrı ajan çalıştırılmadı |
| Değişenler | assets/forklift.json, importedForklift, warehouseAssets, OperationsScene, dönüşüm aracı, model testleri, sürüm dosyaları |
| Durum | Kodda var; birim doğrulaması yapıldı; cihazda doğrulanmadı; mağazaya gönderilmedi |
| Son kapı | EKSİK VAR: gerçek oyun görüntüsü/telefon performansı ve bağımsız çatal-tekerlek animasyonu doğrulanmış değil |
| Sonraki iş | Dokulu ve ayrılmış model veya kaynak modelde rig; ardından aynı kamera açısından cihaz görüntüsü |
