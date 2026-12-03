# 17.10.2026 · 2.7.0 (build 10)

Referans: turkuaz su ve beyaz ışık ağı. Deniz, havuz, kanal ve gölette zamanla şekil değiştiren prosedürel caustic deseni eklendi. Deniz mevcut geometrik dalgasını korur. Havuz karoları artık kaymaz. Desen instanced yüzeylerde dünya konumundan hesaplanır. Tüm su türleri duraklatmada duran ortam saatini kullanır; azaltılmış hareket saati dondurur. Düşük efekt ayarı efekti kapatmaz.

GPU maliyeti: su pikseli başına sabit 9 komşulu hücre hesabı; yeni geometri/çizim çağrısı, ağ isteği veya kare başına doku yüklemesi yok. Telefon GPU maliyeti ölçülmedi; performans garantisi değildir.

| Alan | Kanıt / durum |
|---|---|
| Kod | src/render/caustics.ts, water.ts |
| Tür kontrolü | npm run typecheck geçti |
| Test | npm test: 28 dosya, 250/250 geçti; waterMotion.test.ts saat paylaşımı, instancing dönüşümü, duraklama/azaltılmış hareket ve sabit karo koordinatlarını kontrol eder |
| Derleme | npm run build:single başarılı |
| Görsel/GPU/touch/FPS | Çalıştırılmadı. Desteklenen tarayıcı kontrolü bu ortamda bulunmadığı için tarayıcı e2e ve önce/sonra görüntüsü yok |
| Kayıt | Simülasyon/kayıt kodu ve biçim v11 değişmedi |
| Test kısayolu | Birim testinde Canvas çizimleri taklit edilir; GPU render kanıtı değildir |
| Roller | Orchestrator, technical-artist, test-engineer, performance, release, reality-checker sırayla uygulandı; ayrı ajan çalıştırılmadı |
| Son kapı | EKSİK VAR: gerçek cihaz ve shader görüntüsü doğrulanmadı |

Unreal 0.1.1 ayrı teslimdir: yeni Tripo kamyonu native sevkiyat modeline bağlandı; native su materyali/parametreleri eklendi. Unreal derlemesi bu ortamda yapılmadı. Yeni kamyon modeli bu web güncellemesine aktarılmadı.
