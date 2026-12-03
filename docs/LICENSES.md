# Varlık lisansları (v1.9)

## Oyun içi görsel ve ses varlıkları

Oyundaki **tüm** 3D modeller, dokular ve sesler bu projede kodla üretilmiştir. Dışarıdan model, doku, görsel veya ses
dosyası **kullanılmamıştır**; bu yüzden üçüncü taraf varlık lisansı yoktur.

| Varlık | Kaynak | Dosya |
|---|---|---|
| Ücretsiz bina, araç, şehir modelleri | Özgün, Three.js geometrileriyle kodla | `src/render/models.ts`, `cityModels.ts`, `worldRenderer.ts` |
| **Akdeniz Mahallesi**: 3 konut cephesi × 3 kademe, market, 5 dekor (saksı, zeytin ağacı, taş bank, lamba, meydan) | Özgün, kodla (v1.9) | `src/render/collections.ts` |
| **Modern Lojistik**: modern depo, rampa, tabela, park alanı; 3 modern araç gövdesi | Özgün, kodla (v1.9) | `src/render/collections.ts`, `src/render/models.ts` (`buildVehicleModern`) |
| Kurucu Paketi, Endüstriyel Filo | Özgün, kodla (önceki sürümler) | `src/config/cosmetics.ts`, `models.ts` |
| Pencere/ışık haritaları, su dokusu, logo, hat rozetleri | Canvas ile kodla çizilir | `models.ts` (`litTexture`), `worldRenderer.ts` (`waterTexture`), `renderer.ts` (`lineBadgeTexture`) |
| Bulut ve yağmur | Kodla (ikosahedron kümeleri, çizgi parçaları) | `src/render/weather.ts` |
| Müzik, efektler, inşaat sesi | Web Audio ile sentezlenir | `src/audio/AudioEngine.ts` |
| Simgeler (arayüz) | lucide-react | ISC lisansı — npm paketi |
| Yazı tipleri (Barlow, Barlow Condensed) | @fontsource paketleri | SIL Open Font License 1.1 |

## Yazılım bağımlılıkları (çalışma zamanı)

| Paket | Lisans |
|---|---|
| three | MIT |
| react, react-dom | MIT |
| @capacitor/* | MIT |
| @capacitor-community/admob | MIT |
| @revenuecat/purchases-capacitor | MIT |
| lucide-react | ISC |
| @fontsource/barlow, barlow-condensed | OFL-1.1 (yazı tipi), MIT (paket) |

Tam liste: `npx license-checker --production --summary` (ağ gerekmez; node_modules üzerinden). Native SDK'lar
(Google Mobile Ads, RevenueCat Android/iOS, Play Billing) kendi lisans koşullarına tabidir.
