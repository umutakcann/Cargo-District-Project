# Bölüm 1 brifi: uyum tablosu (v1.6.1)

Bu tablo, "Yeni Mahalle" brifinin her maddesinin kaynak koddaki karşılığını ve doğrulamasını gösterir. Doğrulama
v1.6.1 kaynağı üzerinde yeniden yapıldı; önceki turun "tamamlandı" açıklamasına dayanılmadı.

**Durum:**
- ✔: uygulandı ve test edildi.
- ◐: kısmen uygulandı (eksik kısım yazılı).
- ✖: yok.

**Test kısaltmaları:**
- **B**: birim testleri (`tests/*.test.ts`).
- **E**: tarayıcı başarı senaryosu (`tests/e2e/bolum1_success.py`). Telefon emülasyonunda dokunmayla ve masaüstünde fareyle çalışır; gerçek cihazda değildir.

## 2. Şehir kurma araçları
| Madde | Durum | Kod | Doğrulama |
|---|---|---|---|
| Yol aracı menüden erişilebilir | ✔ | `ui/BuildUI.tsx` (İnşa → Yol); görev çipindeki "Göster" | E |
| Dokunma ve fare haritaya ulaşıyor | ✔ | `render/renderer.ts` `onToolTap` | E, dokunma ve fare ayrı ayrı |
| İnşa modu ile kamera sürüklemesi çakışmıyor | ✔ | dokunma eşiği (12/6 px) | `touch_regression.py` |
| Önizleme ve onay görünüyor | ✔ | `setMarks`, `.build-bar`; kısa ekranda tek satır | E, `paket1_acceptance.py` |
| Para yalnızca onayda kesiliyor | ✔ | `applyRoad` / `placeBuilding` | E: nakit önizlemede değişmiyor |
| Yol görsele ve rota grafiğine birlikte işleniyor | ✔ | `setRoadEdit`, `refreshRoads`, `invalidateRoutes` | E: araç oyuncu yolundan geçiyor |
| Kaydet/yükle | ✔ | `roadEdits` | B, E |
| Yol çizme ve silme | ✔ | `sim/city.ts` `planRoad` / `planRoadRemoval` | B |
| Bina yerleştirme ve döndürme | ✔ | `checkPlacement`, `entranceFor` | B, E |
| Uygun koşullarda bina taşıma | ✔ | `moveInfo` / `moveBuilding` | B |
| Arazi açma | ✔ | `parcelInfo` / `buyParcel` | B, E |
| Geçersiz işlemde nedenin yazılması | ✔ | `r.notOwned`, `r.overlap`, `r.disconnected`, `r.noMoney`, `r.entranceNoRoad`… | E |
| İptal edilen önizleme kalıntı bırakmıyor | ✔ | `applyToolToRenderer` | E |
| Yatay açılış tam ekran veya yön kilidine bağlı değil | ✔ | Kodda `screen.orientation.lock` veya `requestFullscreen` yok; `platform/viewport.ts` | `rotation_scenarios.py` |

## 3. Bölüm 1 · Yeni Mahalle
| Madde | Durum | Kod | Doğrulama |
|---|---|---|---|
| Başlangıç: depo, 2 araç, kısa yol, dış malzeme noktası, boş parseller, nehir karşısında mahalle | ✔ | `sim/world.ts`, `sim/sim.ts` | B |
| Sistemler sırayla tanıtılıyor | ◐ | Tek ana hedef (görev çipi); Hatlar sekmesi baştan görünür ama market yoksa "Yeni hat" kapalı ve nedeni yazar | E |
| 10 görev; koşul, ilerleme, ödül ve "Göster" | ✔ | `sim/chapter.ts`, `ui/Hud.tsx` (`ChapterChip`) | E |
| Önce yapılan iş algılanıyor, sıra kilitlemiyor | ✔ | Koşullar oyunun durumundan okunur | B: kapasite görevi sıradan önce |

## 4. Malzemeli inşaat
| Madde | Durum | Kod | Doğrulama |
|---|---|---|---|
| Alan → temel → iskelet → tamamlanmış bina | ✔ | `siteStage`, `models.ts` `buildSite` | B |
| Gerçek stoktan ayrılma, gerçek rota, boşaltmada sayım, çift sayım yok | ✔ | `planSupply`, `fleet.finishAction`, `onSiteUnload` | B |
| Aşamalar teslimat miktarına bağlı | ✔ | `STAGES.foundationShare` | B |
| Malzeme modeli genişletilebilir | ◐ | `Construction.def` ve `PRODUCTS` hazır; kereste ve çelik yok | — |
| Çıkmaz yok | ✔ | 40 başlangıç malzemesi ve dış tedarikçi | Bot ölçümü |

## 5. Konut, nüfus ve market
| Madde | Durum | Kod | Doğrulama |
|---|---|---|---|
| Kapasite, kademeli yerleşim, artan ihtiyaç | ✔ | `updateServices` | B |
| Market stoğu, nüfusa göre tüketim, erişim ve bulunabilirlik | ✔ | `economy.ts` (oyuncu marketi), `serviceOf` | B |
| Neden-sonuç gösterimi | ✔ | `HouseDetails`, `PlayerMarketDetails` | E |
| Mahalle büyüdükçe görsel yoğunluk | ✔ *(v1.6.1)* | Doluluk ve hizmet kademesi: yanan pencere, araba, bahçe, market otoparkı | E: modelin değiştiği doğrulandı |

## 6. Sürekli dağıtım hattı
| Madde | Durum | Kod | Doğrulama |
|---|---|---|---|
| En çok yük, hedef eşik, en az yük, çalıştır/duraklat, araç | ✔ | `sim/lines.ts`, `FleetPanel.tsx` | B, E |
| Bekleme durumları: ürün yok, hedef dolu, yol yok | ✔ | `tickLine` | B |
| Silmede rezervasyon temizleniyor, yük kaybolmuyor | ✔ | `deleteLine` | B |
| Kayıt sonrası devam | ✔ | | B, E |
| Sahiplik ekonomisi, çift gelir yok | ✔ | `isPlayerOwned`, toptan alım, market satışı | B |

## 7. Köprü
| Madde | Durum | Kod | Doğrulama |
|---|---|---|---|
| Para ve malzeme, görünür aşamalar, ilerleme paneli | ✔ | `startBridge`, `buildBridgeSite`, `BridgeInfo` | B, E |
| İnşaatta geçilemez, tamamlanınca gerçek yol, araçlar geçer | ✔ | `openBridge` | B, E: rota köprü hücresinden geçiyor |
| Yeni arazi ve müşteri açılıyor | ✔ | `isUnlocked`, `parcelInfo` | B, E |
| Yeni görev erişimi | ◐ | Bölüm 2 görevleri yok | — |

## 8. Tempo
| Madde | Durum | Not |
|---|---|---|
| Varsayılan hızda ölçüm | ◐ | Yalnızca otomatik oyuncuyla ölçüldü: sözleşmeli 10,7 dk, sözleşmesiz 16,8 dk. İnsan oyuncu ölçümü yok (oyuncu test planı hazır). |
| Uzun boş bekleme yok, iflasa sürüklemiyor | ◐ | İnşaatta son işler 8–15 sn. İflas için 2 gün eksi bakiye gerekiyor. Oyuncuyla doğrulanmadı. |
| İlerleme reklam veya satın alma gerektirmiyor | ✔ | Bölüm reklamsız tamamlandı (E). |

## 9. Efektler
| Madde | Durum | Kod |
|---|---|---|
| Rampada palet, ilerleme çubuğu, yumuşak dönüş, şerit, rota | ✔ | `renderer.ts` |
| Ürün simgesinin hedefe akışı, bildirim, ses, titreşim, birleşen bildirimler | ✔ | `flyCargo`, `pushToast` |
| Ekran dışında efekt üretilmiyor | ✔ *(v1.6.1)* | `onScreen` (E) |
| Hareket azaltma, simülasyondan bağımsız animasyon, yüklemede tekrar yok | ✔ | `reducedMotion`; para ve stok yalnızca simülasyonda |

## 10. Görünüm
| Madde | Durum |
|---|---|
| Kaldırım, ön bahçe ve giriş | ✔ |
| Market tabelası ve teslimat alanı | ✔ |
| Depo rampası ve park etmiş araçlar | ✔ |
| Nehir ve köprü | ✔ |
| Sınırlı sivil hayat | ✔ |
| Mahalle büyüdükçe yoğunluk | ✔ *(v1.6.1)* |

## 11. Arayüz ve sorun çözme
| Sorun | Çözüm düğmesi | Durum |
|---|---|---|
| Yol yok | Yol aracını aç | ✔ |
| Ürün yok | Dağıtım hattı oluştur | ✔ |
| Depo dolu | Depoyu incele (bildirimde ve hat kartında); depo kartında hat oluştur | ✔ *(v1.6.1)* |
| Araç yok | Filoyu aç (şantiye kartında); hat kartında araç seç | ✔ *(v1.6.1)* |
| Hat: yol yok / kaynakta ürün yok | Yol aracını aç / Kaynağı incele | ✔ *(v1.6.1)* |

## 12–15
| Madde | Durum | Not |
|---|---|---|
| Yol haritası | ✔ | `docs/ROADMAP.md` |
| Gelir modeli korundu; bölüm reklamsız tamamlanıyor; öğretici ve bölüm sırasında geçiş reklamı yok | ✔ | `AdPolicy`'ye gelen `tutorialActive` |
| Kayıt: bütün maddeler, v3 → v4 geçişi, özgün kayıt yedeği | ✔ | B |
| İstenen doğrulamalar (çift sayım, çift ödül, araç kaybı, silinen hedef, iç transfer, köprü kaydı, arka plan, ekran dönüşü) | ✔ | B, E, `touch_regression.py`, `rotation_scenarios.py` |
| Oyuncu test planı | ✔ | `docs/PLAYTEST_PLAN.md` (test yapılmadı) |

## Açıkça kalanlar
- İnsan oyuncu testi ve gerçek cihaz testi yok.
- Kereste ve çelik yok.
- Bölüm 2 yok.
- Dekor yerleştirme ve geri alma yok.
- Trafik modeli yok.
