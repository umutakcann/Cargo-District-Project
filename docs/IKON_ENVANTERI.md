# İkon envanteri (IKON-1, 3.39.0)

OTOMATİK ÜRETİLDİ — `node tools/ikon-vitrin.mjs`. Vitrin: `docs/ikon/vitrin.png`.

## Kural
- **Tek kaynak:** arayüz ikonları `src/ui/icons.tsx` (üretici `tools/hand-icons.mjs`), ürün/mahsul sembolleri `src/ui/ProductIcon.tsx` (üretici `tools/symbol-icons.mjs`).
- **Tek çizgi:** 24×24 ızgara, çizgi 1.9, yuvarlak uç; rough.js el çizimi (aynı ayarlar).
- **Ürün = renk + şekil:** renk tek başına bilgi taşımaz; her ürün ve mahsulün ayrı silueti var.
- **Etiket:** alt çubuk düğmelerinde ikonun altında kısa etiket var (`dock-label`).
- **Rozet:** kırmızı/turuncu rozet yalnız oyuncudan eylem bekleniyorsa (toplanacak sipariş, araç bekleyen iş, boşta araç). Bilgi için rozet yok; bilgi metin/ipucu ile verilir.

## Ürün ve mahsul sembolleri (8)
| Sembol | Anlam | Renk |
|---|---|---|
| `ProductRawFood` | Ham gıda | #7fb04a |
| `ProductProcessedFood` | İşlenmiş gıda | #e0a23a |
| `ProductGoods` | Ticari ürün | #4f8fd6 |
| `ProductMaterials` | Yapı malzemesi | #c08a55 |
| `CropWheat` | Buğday (tarla) | metin rengi |
| `CropCorn` | Mısır (tarla) | metin rengi |
| `CropSunflower` | Ayçiçeği (tarla) | metin rengi |
| `CropOlive` | Zeytin (tarla) | metin rengi |

## Arayüz ikonları (100)
| İkon | Kullanıldığı dosyalar |
|---|---|
| `ArrowBigUpDash` | ui/ActionMenu.tsx, ui/BuildingDialogs.tsx |
| `ArrowLeft` | ui/Operations.tsx |
| `ArrowRight` | ui/CityLab.tsx, ui/ContractsPanel.tsx, ui/FleetPanel.tsx, ui/LivingDistrict.tsx |
| `ArrowUpCircle` | ui/BuildUI.tsx |
| `ArrowUpRight` | ui/InfoPanel.tsx |
| `BadgeCheck` | ui/Store.tsx |
| `Banknote` | ui/Economy36.tsx |
| `Building2` | ui/CityLab.tsx, ui/Hud.tsx, ui/LivingDistrict.tsx, ui/MainMenu.tsx |
| `Check` | ui/BuildUI.tsx, ui/BuildingDialogs.tsx, ui/CityLab.tsx, ui/CompanyPanel.tsx, ui/DailyRoute.tsx, ui/Economy36.tsx, ui/FreePlay.tsx, ui/Hud.tsx, ui/Residents.tsx |
| `ChevronDown` | ui/ContractsPanel.tsx, ui/MainMenu.tsx |
| `CircleAlert` | ui/CityLayer.tsx, ui/Hud.tsx, ui/Saves.tsx |
| `CircleCheck` | ui/CityLayer.tsx, ui/Hud.tsx, ui/InfoPanel.tsx, ui/Saves.tsx |
| `CircleX` | ui/BuildingDialogs.tsx, ui/InfoPanel.tsx |
| `Clock` | ui/BuildingDialogs.tsx, ui/ContractsPanel.tsx, ui/DailyRoute.tsx, ui/Economy36.tsx |
| `Cloud` | ui/Hud.tsx |
| `CloudRain` | ui/Hud.tsx |
| `Coins` | ui/BuildingDialogs.tsx |
| `Compass` | ui/CityLab.tsx, ui/DistrictCard.tsx |
| `Copy` | ui/MainMenu.tsx, ui/Overlays.tsx |
| `CornerDownRight` | ui/BuildUI.tsx |
| `Crosshair` | ui/Hud.tsx, ui/InfoPanel.tsx |
| `Download` | ui/MainMenu.tsx, ui/PhotoMode.tsx, ui/Saves.tsx |
| `Eraser` | ui/BuildUI.tsx |
| `Eye` | ui/BuildUI.tsx, ui/Collections.tsx, ui/FleetPanel.tsx |
| `EyeOff` | ui/BuildUI.tsx, ui/FleetPanel.tsx |
| `Factory` | ui/BuildUI.tsx |
| `FerrisWheel` | ui/DistrictCard.tsx |
| `FileText` | ui/Hud.tsx, ui/MainMenu.tsx |
| `Flame` | ui/BuildUI.tsx, ui/DailyRoute.tsx, ui/Economy36.tsx, ui/InfoPanel.tsx |
| `FlaskConical` | ui/CityLab.tsx, ui/Store.tsx |
| `Flower2` | ui/BuildUI.tsx |
| `FolderOpen` | ui/Overlays.tsx |
| `Gift` | ui/ContractsPanel.tsx, ui/Economy36.tsx, ui/Overlays.tsx |
| `GraduationCap` | ui/BuildUI.tsx |
| `Hammer` | ui/DepotWorksCard.tsx, ui/Hud.tsx |
| `Hand` | ui/BuildUI.tsx |
| `HardDrive` | ui/MainMenu.tsx, ui/Saves.tsx |
| `HeartPulse` | ui/BuildUI.tsx |
| `History` | ui/MainMenu.tsx |
| `Home` | ui/Overlays.tsx |
| `House` | ui/BuildUI.tsx, ui/InfoPanel.tsx |
| `Info` | ui/ActionMenu.tsx, ui/CityLayer.tsx, ui/Hud.tsx, ui/Overlays.tsx |
| `Landmark` | ui/BuildUI.tsx, ui/Economy36.tsx |
| `Languages` | ui/MainMenu.tsx |
| `ListChecks` | ui/Economy36.tsx |
| `Loader2` | ui/Saves.tsx, ui/Store.tsx |
| `LocateFixed` | ui/Hud.tsx |
| `Lock` | ui/BuildUI.tsx, ui/CompanyPanel.tsx, ui/FleetPanel.tsx, ui/InfoPanel.tsx |
| `Mail` | ui/Overlays.tsx |
| `Map` | ui/BuildUI.tsx |
| `MapPin` | ui/FleetPanel.tsx, ui/LivingDistrict.tsx |
| `Menu` | ui/Hud.tsx |
| `MessageCircle` | ui/CityLayer.tsx, ui/Hud.tsx |
| `Milestone` | ui/BuildUI.tsx |
| `Moon` | ui/Collections.tsx, ui/Economy36.tsx, ui/Hud.tsx, ui/PhotoMode.tsx |
| `MoreHorizontal` | ui/ActionMenu.tsx, ui/MainMenu.tsx |
| `Move` | ui/ActionMenu.tsx, ui/BuildUI.tsx, ui/InfoPanel.tsx |
| `Navigation2` | ui/Hud.tsx |
| `OctagonAlert` | ui/Hud.tsx |
| `Package` | ui/BuildingDialogs.tsx, ui/ContractsPanel.tsx, ui/LivingDistrict.tsx, ui/Operations.tsx |
| `Paintbrush` | ui/CityLayer.tsx, ui/Collections.tsx |
| `Pause` | ui/FleetPanel.tsx, ui/Hud.tsx, ui/Operations.tsx, ui/Overlays.tsx |
| `Pencil` | ui/FleetPanel.tsx, ui/MainMenu.tsx |
| `Plane` | ui/CityLab.tsx, ui/Operations.tsx |
| `Play` | ui/DailyRoute.tsx, ui/FleetPanel.tsx, ui/Hud.tsx, ui/MainMenu.tsx, ui/Operations.tsx, ui/Overlays.tsx |
| `Plus` | ui/FleetPanel.tsx, ui/MainMenu.tsx |
| `Recycle` | ui/BuildUI.tsx, ui/DistrictCard.tsx, ui/FleetPanel.tsx, ui/InfoPanel.tsx |
| `RefreshCw` | ui/ContractsPanel.tsx, ui/MainMenu.tsx, ui/Overlays.tsx |
| `Repeat2` | ui/AirRouteCard.tsx |
| `RotateCcw` | ui/Collections.tsx, ui/DailyRoute.tsx, ui/Hud.tsx, ui/Store.tsx |
| `RotateCw` | ui/ActionMenu.tsx, ui/BuildUI.tsx, ui/Hud.tsx, ui/Operations.tsx |
| `Route` | ui/BuildUI.tsx, ui/ContractsPanel.tsx, ui/DailyRoute.tsx, ui/FleetPanel.tsx |
| `Save` | ui/Overlays.tsx |
| `Settings` | ui/MainMenu.tsx, ui/Overlays.tsx |
| `Shield` | ui/BuildUI.tsx |
| `ShieldCheck` | ui/MainMenu.tsx, ui/Overlays.tsx |
| `Ship` | ui/Operations.tsx, ui/PortPanel.tsx |
| `ShoppingBag` | ui/CompanyPanel.tsx, ui/MainMenu.tsx, ui/Overlays.tsx |
| `ShoppingBasket` | ui/BuildUI.tsx |
| `Smartphone` | ui/Overlays.tsx |
| `Smile` | ui/InfoPanel.tsx |
| `Sprout` | ui/BuildUI.tsx, ui/DistrictCard.tsx, ui/InfoPanel.tsx |
| `Star` | ui/ContractsPanel.tsx, ui/DailyRoute.tsx, ui/Hud.tsx |
| `Sun` | ui/Collections.tsx, ui/Hud.tsx, ui/PhotoMode.tsx |
| `Target` | ui/CompanyPanel.tsx, ui/FreePlay.tsx, ui/Hud.tsx |
| `Ticket` | ui/BuildUI.tsx |
| `Trash2` | ui/BuildUI.tsx, ui/CityLayer.tsx, ui/FleetPanel.tsx, ui/MainMenu.tsx, ui/Overlays.tsx |
| `Trees` | ui/BuildUI.tsx |
| `Truck` | ui/ActionMenu.tsx, ui/BuildUI.tsx, ui/CityLab.tsx, ui/Collections.tsx, ui/DepotWorksCard.tsx, ui/Hud.tsx, ui/InfoPanel.tsx, ui/LivingDistrict.tsx, ui/PortPanel.tsx |
| `Undo2` | ui/BuildUI.tsx, ui/CityLayer.tsx, ui/Collections.tsx, ui/PhotoMode.tsx, ui/Saves.tsx |
| `Upload` | ui/DailyRoute.tsx, ui/MainMenu.tsx, ui/PhotoMode.tsx, ui/Saves.tsx |
| `Users` | ui/BuildingDialogs.tsx, ui/InfoPanel.tsx, ui/LivingDistrict.tsx, ui/Operations.tsx |
| `UtensilsCrossed` | ui/DistrictCard.tsx |
| `Volume2` | ui/MainMenu.tsx |
| `VolumeX` | ui/MainMenu.tsx |
| `Wand2` | ui/Collections.tsx |
| `Warehouse` | ui/BuildUI.tsx, ui/InfoPanel.tsx |
| `Wrench` | ui/InfoPanel.tsx, ui/Overlays.tsx |
| `X` | ui/ActionMenu.tsx, ui/BuildUI.tsx, ui/BuildingDialogs.tsx, ui/CityLayer.tsx, ui/Hud.tsx, ui/MainMenu.tsx, ui/PhotoMode.tsx, ui/components.tsx |
| `Zap` | ui/ContractsPanel.tsx |

## Setin dışındaki SVG'ler (5)
| Dosya | Çizim | Karar |
|---|---|---|
| `src/ui/Residents.tsx` | Sakin yüzleri (dolgulu karakter çizimi) ve ilerleme halkası | istisna: ikon değil, karakter/gösterge |
| `src/ui/ActionMenu.tsx` | Forklift (eylem menüsü) | aday: sembol setine taşınabilir |
| `src/ui/PhotoMode.tsx` | Fotoğraf makinesi | aday: sembol setine taşınabilir |
| `src/ui/MainMenu.tsx` | Marka silueti (şehir + vinç) | istisna: logo |
| `src/ui/Guide.tsx` | Rehber oku | istisna: dinamik çizim |

## Kullanılmayan ikonlar (0)
yok

## Uygulama ikonu adayları (1024 px taslak)
| Aday | Dosya | Fikir |
|---|---|---|
| A | `docs/ikon/app_A_kamyon.svg` / `.png` | Kamyon önden: tek nesne, büyük siluet |
| B | `docs/ikon/app_B_artie.svg` / `.png` | Anlatıcı Artie: kulaklıklı, sade yüz (karakter) |
| C | `docs/ikon/app_C_depo.svg` / `.png` | Depo + minibüs: oyunun ana döngüsü |

Mağaza testi (A/B) yayın sonrası yapılır; bu taslaklar mağazaya gönderilmedi. Simge üretimi: seçilen PNG `assets/icon.png` olarak konur ve `npm run assets` çalıştırılır.
