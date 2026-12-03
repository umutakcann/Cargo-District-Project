# v1.7 brifi: uyum tablosu (şehir kurma özgürlüğü, hizmetler, Nehir Mahallesi, mobil)

Doğrulama v1.7 kaynağı üzerinde yapıldı; önceki raporların "tamamlandı" ifadelerine dayanılmadı. Her madde koddaki yeri ve
onu doğrulayan testle birlikte yazıldı.

**Durum:** ✔ uygulandı ve test edildi · ◐ kısmen (eksik kısım yazılı) · ✖ yok · ⊘ bu ortamda doğrulanamaz

**Test kısaltmaları:**
- **B**: birim testleri (`tests/*.test.ts`, Node).
- **E2**: `tests/e2e/bolum2_success.py`: Bölüm 2 başarı senaryosu, telefon yatay emülasyonunda dokunmayla ve masaüstünde fareyle.
- **M**: `tests/e2e/mobile_stability.py`: telefon yatay emülasyonu (844×390, dokunma).
- **R**: `tests/e2e/rotation_scenarios.py`, **T**: `touch_regression.py`, **E1**: `bolum1_success.py`.

Tarayıcı testleri masaüstü Chromium + SwiftShader (yazılımla çizim) üzerinde koşar. **Emülatör veya fiziksel cihaz testi yapılmadı.**

## 1. İnşa araçları
| Madde | Durum | Kod | Doğrulama |
|---|---|---|---|
| Kolay erişilen "İnşa" düğmesi | ✔ | `ui/Hud.tsx` `Dock`: rayın ilk düğmesi | M |
| Kategorili katalog | ✔ | `config/city.ts` `CATALOG`; Yol · Konut · Hizmet · Lojistik · Arazi | M |
| Yol: başlangıç, güzergâh, maliyet, bağlantı, engel | ✔ | `sim/city.ts` `planRoad`; sarı uç işaretleri, durum renkli hücreler, "ağa bağlı / değil" | E2 |
| Dokunarak başlangıç–bitiş; kamera hareketi yol döşemez | ✔ | `render/renderer.ts` dokunma eşiği 12 px / 450 ms, ikinci parmak dokunmayı iptal eder | M, T |
| Onaydan önce para kesilmez; iptal seçimi temizler | ✔ | `applyRoad`, `restartRoad`, `setTool(null)` | E2 |
| Yerleştirme: ayak izi, giriş yönü, yol bağlantısı, hizmet kapsamı | ✔ | `checkPlacement`, `previewCoverage`, `roadReach` | E2 (park ve okul) |
| Yol yükseltme, silme, taşıma, döndürme | ✔ | yükseltme aracı, kaldırma aracı, `moveBuilding`, `rotateGhost` | B, E2 |
| Geri alma; güvenli değilse nedeni | ✔ | `undoInfo` / `undoLast` (90 sim-sn): ödül alındı, araç yolda, malzeme teslim edildi… | B, E2 (tam iade) |
| Görev "Göster": aracı açar, uygun bölgeyi gösterir | ✔ | `game.chapterFocus`, `suggestPlacement`, `suggestRoadStart` | E2 |
| **Kabul**: yeni oyuncu yol çizip bağlı bina kurar; kayıttan dönünce korunur | ✔ (emülasyon) | | E1, E2 (kaydet/yükle) |

## 2. Altı hizmet yapısı
| Madde | Durum | Kod | Doğrulama |
|---|---|---|---|
| Park (yürüme erişimi, memnuniyet) | ✔ | `BUILDS.park`, `services.ts` | B, E2 |
| Okul (kapasite, gider, gelişmiş konut koşulu) | ✔ | `BUILDS.school` (100 sakin, ₺180/gün) | B, E2 |
| Sağlık merkezi (kapasite, erişim, gelişim) | ✔ | `BUILDS.clinic` (140 sakin) | B |
| İtfaiye (yol üzerinden; seyrek, anlaşılır, telafi edilebilir olay) | ✔ | `tickFires`, `repairHouse` | B, E2 (onarım) |
| Polis (bölgesel güvenlik, konut kartında etkisi) | ✔ | `BUILDS.police` | B |
| Eğlence merkezi (ürün teslimi, ziyaretçi kapasitesi, gider, gelir) | ✔ | `FUN`, hat hedefi olabilir | B, E2 (bilet geliri) |
| Her yapıda ayrı model, önizleme, maliyet, işlev, durum ekranı, kayıt | ✔ | `render/cityModels.ts`, `ui/InfoPanel.tsx`, kayıt v5 | B (kayıt), E2 |
| Hizmet erişiminde yol bağlantısı | ✔ | `serviceDistance` (yol rotası) | B |
| "Bu bina neden gelişmiyor?" | ✔ | konut kartı: kademe, ✓/✗ hizmetler, "Kur" düğmesi, gerileme sayacı | E2 |
| Aşamalı açılış, başta zorunlu değil | ✔ | köprüden sonra; itfaiye/sağlık sv3, polis sv4; 1. kademe hiçbirini istemez | M (kilit nedeni yazılı) |

## 3. Görünüm
| Madde | Durum | Kod | Doğrulama |
|---|---|---|---|
| Tekrarı azalt; çatı/cephe/bahçe/yükseklik çeşitlemesi | ◐ | konut kimliğine ve dekor evinin konumuna bağlı çeşitleme | Ekran görüntüsü; sanatçı gözüyle değerlendirme yapılmadı |
| Konut gelişimi en az 3 görsel aşama | ✔ | `cityModels.buildHome(level)` | E2 (model imzası L2) |
| Lojistikte rampa, palet, park cebi, belirgin giriş | ✔ | depo modeli, giriş okları | Ekran görüntüsü |
| Mahalle / ticaret / sanayi yollarının ayrışması | ✔ | `worldRenderer.roadZones` | Ekran görüntüsü |
| Düzenlenebilir alan ile arka plan şehrin ayrışması | ✔ | sahip olunan arazi yeşil ton + kazık; boş arsalar 2×2 kullanım çeşitlemesi | Ekran görüntüsü |
| Tutarlı ölçekte ağaç, kaldırım, aydınlatma | ◐ | mevcut dekor; ölçek denetimi gözle yapıldı | — |
| Sivil hareketi sınırlı ve kaliteye bağlı | ✔ | `quality.ts` `ambient`, Ayarlar → Sivil yoğunluğu | M |
| Tanılama paneli varsayılan kapalı, hata kaydı korunur | ✔ | `?debug` yoksa panel yok; son 30 hata cihazda | M |

## 4. Sevkiyat
| Madde | Durum | Kod | Doğrulama |
|---|---|---|---|
| Yük alma / yola çıkma / varış / boşaltma ayırt edilir | ✔ | durum halkaları (ekrandaysa), palet gidiş-gelişi | Ekran görüntüsü |
| Palet, yükleme animasyonu, ürün simgesi, ölçülü ses | ✔ | `renderer.ts` palet ve `flyCargo`; ses en sık 1,5 sn | — |
| Tekrarlayan bildirimler birleşir; ekran dışı efekt yok | ✔ | `pushToast` toplama, `onScreen` | Kod incelemesi |
| Seçili araçta yük, hedef, güzergâh, bekleme nedeni (trafik dahil) | ✔ | `InfoPanel.VehicleInfo`, rota şeridi | — |
| Efektler para/stok değiştirmez | ✔ | efekt kodu (renderer) durumu yalnızca okur; para/stok yalnızca `sim` içinde | Kod incelemesi |

## 5. Bölüm 2 · Nehir Mahallesi
| Madde | Durum | Kod | Doğrulama |
|---|---|---|---|
| Köprü tamamlanınca başlar | ✔ | `sim/chapter.ts` `CHAPTER2` | E2 |
| Yeni arazi ve yol bağlantısı | ✔ | görev 1–2 | E2 |
| Okul ve parkla gelişen konut | ✔ | görev 4–6 | E2 |
| Düzenli tedarik isteyen eğlence merkezi | ✔ | görev 7–8 | E2 |
| İkinci dağıtım hattı | ✔ | görev 9 | E2 |
| Depo konumu/kapasitesi tercihi | ✔ | görev 10: doğuya depo **veya** ana depoyu genişlet | E2 |
| Görünen gelişim ödülü | ✔ | Nehir Meydanı | E2 |
| İhtiyacı fark ettirme; önceki doğru işlemi tanıma | ✔ | koşullar durumdan okunur | B |
| Bölüm süresi | ⊘ | İnsan oyuncuyla ölçülmedi; süre iddia edilmiyor | — |

## 6. Mobil ve kararlılık
| Madde | Durum | Kod | Doğrulama |
|---|---|---|---|
| Yatay açılış, oyunda dönüş | ✔ (emülasyon) | `platform/viewport.ts` | R, M |
| Arka plandan dönüş | ✔ (emülasyon) | `platform/lifecycle.ts`: kayıt, duraklatma, zaman sıçramaz | M |
| `webglcontextlost`: kaynak, kayıt güvenliği, kurtarma | ✔ (taklit) | Kendi tetiklediğimiz kayıp (kalite değişiminde eski bağlam) artık kayda düşmez; gerçek kayıpta kayıt + yeniden kurulum | M (`WEBGL_lose_context`) |
| Küçük yatay ekranda arayüz şehri kaplamaz | ✔ | kalıcı arayüz %19 (844×390) | M |
| İnşa onayı parmak/panel altında kalmaz | ✔ | onay ≥44 px, üstü açık | M |
| Tek parmak / sürükleme / iki parmak karışmaz | ✔ (emülasyon) | | M, T |
| Kalite: gölge, efekt, sivil yoğunluğu | ✔ | Ayarlar → Ayrıntılı grafik | M |
| FPS ve bellek | ⊘ | Ölçülmedi: SwiftShader sonuçları telefonu temsil etmez | — |

## 7. Gelir
| Madde | Durum | Kod | Doğrulama |
|---|---|---|---|
| Yol, temel hizmet, kayıt, hat ücretsiz | ✔ | ödeme kontrolü yok | B |
| Satılık içerik tamamlanmış ve önizlemeli | ✔ | araç kaplamaları ve depo cepheleri; dekor teması hazır olmadığı için satılmıyor | — |
| Ödüllü reklam isteğe bağlı; yüklenmezse oyun sürer | ✔ | `services/ads` | B |
| İnşa ve sevkiyat yönetimi sırasında geçiş reklamı yok | ✔ | `interstitialDecision` → `player_busy` | M |
| Gerçek mağaza doğrulaması | ⊘ | Test reklam kimlikleri ve sahte satın alma; mağaza ortamında denenmedi | — |

## Kullanıcının somut eksik listesi
| Eksik | v1.7 |
|---|---|
| Serbest yerleştirilebilir yalnızca 3 bina | 9 yapı (konut, market, depo + 6 hizmet). Köprü bilerek sabit noktada |
| Telefonda rahat kullanım doğrulanmalı | Emülasyonda ölçüldü (M, T, R). **Fiziksel cihazda doğrulanmadı** |
| İkinci bölüm yok | Bölüm 2 · Nehir Mahallesi, 10 görev |
| Trafik kapasitesi modeli yok | ✔ Kapasite, yoğun saatler, bina çekimi, yavaşlama, rota bulucu etkisi, katman ve önizleme (`sim/traffic.ts`, B: `traffic.test.ts`, M). Oyuncu kamyonları yüke katılmaz |
| Okul / eğlence yol haritasında | Oynanabilir. Hava/deniz/demiryolu bilerek yok (menü de yok) |
| Tekrar eden diziler, boş bloklar, büyük arayüz | Konut çeşitlemesi, boş arsalarda 2×2 kullanım çeşitlemesi, kalıcı arayüz %19. Görsel kalite gözle değerlendirildi; oyuncu testi yok |
