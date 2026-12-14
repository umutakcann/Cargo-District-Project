# İkon envanteri (TASARIM-1, 3.40.0)

OTOMATİK ÜRETİLDİ — `node tools/ikon-vitrin.mjs`. Vitrin: `docs/ikon/vitrin.png`.

## Kural
- **Kaynak:** Cargo District Design Pack V1 (`art/design-pack-v1/`, özgün PNG/SVG'ler dokunulmadan saklanır).
- **Arayüz ikonları:** `src/ui/icons.tsx` (üretici `tools/ui-icons.mjs`). Paketteki 19 ikon ilgili adlara bağlı; kalanlar aynı sade çizgi stilinde (Lucide, ISC). 24×24, çizgi 2, yuvarlak uç.
- **Ürün/mahsul:** `src/ui/ProductIcon.tsx` → `src/assets/items/*.webp` (128 px, paketteki 512 px görsellerden `tools/design-pack.py`).
- **Ürün = şekil + renk:** her ürünün ayrı silueti var; adı her zaman yazıyla da verilir.
- **Etiket:** alt çubuk düğmelerinde ikonun altında kısa etiket var (`dock-label`).
- **Rozet:** yalnız oyuncudan eylem bekleniyorsa.

## Ürün ve mahsul görselleri (8)
| Dosya | Anlam |
|---|---|
| `raw_food` | Ham gıda |
| `processed_food` | İşlenmiş gıda |
| `goods` | Ticari ürün |
| `materials` | Yapı malzemesi |
| `wheat` | Buğday |
| `corn` | Mısır |
| `sunflower` | Ayçiçeği |
| `olive` | Zeytin |

## Arayüz ikonları (101)
| İkon | Kaynak | Kullanıldığı dosyalar |
|---|---|---|
| `ArrowBigUpDash` | lucide | ui/ActionMenu.tsx, ui/BuildingDialogs.tsx |
| `ArrowLeft` | pack:back | ui/Operations.tsx |
| `ArrowRight` | lucide | ui/CityLab.tsx, ui/ContractsPanel.tsx, ui/FleetPanel.tsx, ui/LivingDistrict.tsx |
| `ArrowUpCircle` | lucide | ui/BuildUI.tsx |
| `ArrowUpRight` | lucide | ui/InfoPanel.tsx |
| `BadgeCheck` | lucide | ui/Store.tsx |
| `Banknote` | lucide | ui/Economy36.tsx |
| `Building2` | pack:company | ui/CityLab.tsx, ui/Hud.tsx, ui/LivingDistrict.tsx, ui/MainMenu.tsx |
| `Camera` | pack:photo_mode | ui/PhotoMode.tsx |
| `Check` | lucide | ui/BuildUI.tsx, ui/BuildingDialogs.tsx, ui/CityLab.tsx, ui/CompanyPanel.tsx, ui/DailyRoute.tsx, ui/Economy36.tsx, ui/FreePlay.tsx, ui/Hud.tsx, ui/Residents.tsx |
| `ChevronDown` | lucide | ui/ContractsPanel.tsx, ui/MainMenu.tsx |
| `CircleAlert` | lucide | ui/CityLayer.tsx, ui/Hud.tsx, ui/Saves.tsx |
| `CircleCheck` | lucide | ui/CityLayer.tsx, ui/Hud.tsx, ui/InfoPanel.tsx, ui/Saves.tsx |
| `CircleX` | lucide | ui/BuildingDialogs.tsx, ui/InfoPanel.tsx |
| `Clock` | pack:time | ui/BuildingDialogs.tsx, ui/ContractsPanel.tsx, ui/DailyRoute.tsx, ui/Economy36.tsx |
| `Cloud` | lucide | ui/Hud.tsx |
| `CloudRain` | lucide | ui/Hud.tsx |
| `Coins` | pack:money | ui/BuildingDialogs.tsx |
| `Compass` | lucide | ui/CityLab.tsx, ui/DistrictCard.tsx |
| `Copy` | lucide | ui/MainMenu.tsx, ui/Overlays.tsx |
| `CornerDownRight` | lucide | ui/BuildUI.tsx |
| `Crosshair` | lucide | ui/Hud.tsx, ui/InfoPanel.tsx |
| `Download` | lucide | ui/MainMenu.tsx, ui/PhotoMode.tsx, ui/Saves.tsx |
| `Eraser` | lucide | ui/BuildUI.tsx |
| `Eye` | lucide | ui/BuildUI.tsx, ui/Collections.tsx, ui/FleetPanel.tsx |
| `EyeOff` | lucide | ui/BuildUI.tsx, ui/FleetPanel.tsx |
| `Factory` | lucide | ui/BuildUI.tsx |
| `FerrisWheel` | lucide | ui/DistrictCard.tsx |
| `FileText` | pack:contracts | ui/Hud.tsx, ui/MainMenu.tsx |
| `Flame` | lucide | ui/BuildUI.tsx, ui/DailyRoute.tsx, ui/Economy36.tsx, ui/InfoPanel.tsx |
| `FlaskConical` | lucide | ui/CityLab.tsx, ui/Store.tsx |
| `Flower2` | lucide | ui/BuildUI.tsx |
| `FolderOpen` | lucide | ui/Overlays.tsx |
| `Gift` | lucide | ui/ContractsPanel.tsx, ui/Economy36.tsx, ui/Overlays.tsx |
| `GraduationCap` | lucide | ui/BuildUI.tsx |
| `Hammer` | pack:build | ui/DepotWorksCard.tsx, ui/Hud.tsx |
| `Hand` | lucide | ui/BuildUI.tsx |
| `HardDrive` | lucide | ui/MainMenu.tsx, ui/Saves.tsx |
| `HeartPulse` | lucide | ui/BuildUI.tsx |
| `History` | lucide | ui/MainMenu.tsx |
| `Home` | lucide | ui/Overlays.tsx |
| `House` | lucide | ui/BuildUI.tsx, ui/InfoPanel.tsx |
| `Info` | pack:info | ui/ActionMenu.tsx, ui/CityLayer.tsx, ui/Hud.tsx, ui/Overlays.tsx |
| `Landmark` | lucide | ui/BuildUI.tsx, ui/Economy36.tsx |
| `Languages` | lucide | ui/MainMenu.tsx |
| `ListChecks` | lucide | ui/Economy36.tsx |
| `Loader2` | lucide | ui/Saves.tsx, ui/Store.tsx |
| `LocateFixed` | lucide | ui/Hud.tsx |
| `Lock` | lucide | ui/BuildUI.tsx, ui/CompanyPanel.tsx, ui/FleetPanel.tsx, ui/InfoPanel.tsx |
| `Mail` | lucide | ui/Overlays.tsx |
| `Map` | lucide | ui/BuildUI.tsx |
| `MapPin` | lucide | ui/FleetPanel.tsx, ui/LivingDistrict.tsx |
| `Menu` | lucide | ui/Hud.tsx |
| `MessageCircle` | pack:inbox | ui/CityLayer.tsx, ui/Hud.tsx |
| `Milestone` | pack:road | ui/BuildUI.tsx |
| `Moon` | lucide | ui/Collections.tsx, ui/Economy36.tsx, ui/Hud.tsx, ui/PhotoMode.tsx |
| `MoreHorizontal` | lucide | ui/ActionMenu.tsx, ui/MainMenu.tsx |
| `Move` | lucide | ui/ActionMenu.tsx, ui/BuildUI.tsx, ui/InfoPanel.tsx |
| `Navigation2` | lucide | ui/Hud.tsx |
| `OctagonAlert` | lucide | ui/Hud.tsx |
| `Package` | lucide | ui/BuildingDialogs.tsx, ui/ContractsPanel.tsx, ui/LivingDistrict.tsx, ui/Operations.tsx |
| `Paintbrush` | lucide | ui/CityLayer.tsx, ui/Collections.tsx |
| `Pause` | pack:pause | ui/FleetPanel.tsx, ui/Hud.tsx, ui/Operations.tsx, ui/Overlays.tsx |
| `Pencil` | lucide | ui/FleetPanel.tsx, ui/MainMenu.tsx |
| `Plane` | lucide | ui/CityLab.tsx, ui/Operations.tsx |
| `Play` | pack:play | ui/DailyRoute.tsx, ui/FleetPanel.tsx, ui/Hud.tsx, ui/MainMenu.tsx, ui/Operations.tsx, ui/Overlays.tsx |
| `Plus` | lucide | ui/FleetPanel.tsx, ui/MainMenu.tsx |
| `Recycle` | lucide | ui/BuildUI.tsx, ui/DistrictCard.tsx, ui/FleetPanel.tsx, ui/InfoPanel.tsx |
| `RefreshCw` | lucide | ui/ContractsPanel.tsx, ui/MainMenu.tsx, ui/Overlays.tsx |
| `Repeat2` | lucide | ui/AirRouteCard.tsx |
| `RotateCcw` | lucide | ui/Collections.tsx, ui/DailyRoute.tsx, ui/Hud.tsx, ui/Store.tsx |
| `RotateCw` | lucide | ui/ActionMenu.tsx, ui/BuildUI.tsx, ui/Hud.tsx, ui/Operations.tsx |
| `Route` | lucide | ui/BuildUI.tsx, ui/ContractsPanel.tsx, ui/DailyRoute.tsx, ui/FleetPanel.tsx |
| `Save` | lucide | ui/Overlays.tsx |
| `Settings` | pack:settings | ui/MainMenu.tsx, ui/Overlays.tsx |
| `Shield` | lucide | ui/BuildUI.tsx |
| `ShieldCheck` | lucide | ui/MainMenu.tsx, ui/Overlays.tsx |
| `Ship` | lucide | ui/Operations.tsx, ui/PortPanel.tsx |
| `ShoppingBag` | lucide | ui/CompanyPanel.tsx, ui/MainMenu.tsx, ui/Overlays.tsx |
| `ShoppingBasket` | lucide | ui/BuildUI.tsx |
| `Smartphone` | lucide | ui/Overlays.tsx |
| `Smile` | lucide | ui/InfoPanel.tsx |
| `Sprout` | pack:field | ui/BuildUI.tsx, ui/DistrictCard.tsx, ui/InfoPanel.tsx |
| `Star` | pack:reputation | ui/ContractsPanel.tsx, ui/DailyRoute.tsx, ui/Hud.tsx |
| `Sun` | lucide | ui/Collections.tsx, ui/Hud.tsx, ui/PhotoMode.tsx |
| `Target` | lucide | ui/CompanyPanel.tsx, ui/FreePlay.tsx, ui/Hud.tsx |
| `Ticket` | lucide | ui/BuildUI.tsx |
| `Trash2` | lucide | ui/BuildUI.tsx, ui/CityLayer.tsx, ui/FleetPanel.tsx, ui/MainMenu.tsx, ui/Overlays.tsx |
| `Trees` | lucide | ui/BuildUI.tsx |
| `Truck` | pack:fleet | ui/ActionMenu.tsx, ui/BuildUI.tsx, ui/CityLab.tsx, ui/Collections.tsx, ui/DepotWorksCard.tsx, ui/Hud.tsx, ui/InfoPanel.tsx, ui/LivingDistrict.tsx, ui/PortPanel.tsx |
| `Undo2` | lucide | ui/BuildUI.tsx, ui/CityLayer.tsx, ui/Collections.tsx, ui/PhotoMode.tsx, ui/Saves.tsx |
| `Upload` | pack:share | ui/DailyRoute.tsx, ui/MainMenu.tsx, ui/PhotoMode.tsx, ui/Saves.tsx |
| `Users` | lucide | ui/BuildingDialogs.tsx, ui/InfoPanel.tsx, ui/LivingDistrict.tsx, ui/Operations.tsx |
| `UtensilsCrossed` | lucide | ui/DistrictCard.tsx |
| `Volume2` | lucide | ui/MainMenu.tsx |
| `VolumeX` | lucide | ui/MainMenu.tsx |
| `Wand2` | lucide | ui/Collections.tsx |
| `Warehouse` | pack:warehouse | ui/BuildUI.tsx, ui/InfoPanel.tsx |
| `Wrench` | lucide | ui/InfoPanel.tsx, ui/Overlays.tsx |
| `X` | pack:close | ui/ActionMenu.tsx, ui/BuildUI.tsx, ui/BuildingDialogs.tsx, ui/CityLayer.tsx, ui/Hud.tsx, ui/MainMenu.tsx, ui/PhotoMode.tsx, ui/components.tsx |
| `Zap` | lucide | ui/ContractsPanel.tsx |

Paketteki `speed_2x` bağlanmadı: hız düğmeleri metin (1×/2×/3×) gösteriyor; dosya `art/design-pack-v1/assets/ui_icons/` altında duruyor.

## Setin dışındaki SVG'ler (4)
| Dosya | Çizim | Karar |
|---|---|---|
| `src/ui/Residents.tsx` | Sakin yüzleri (dolgulu karakter çizimi) ve ilerleme halkası | istisna: ikon değil, karakter/gösterge |
| `src/ui/ActionMenu.tsx` | Forklift (eylem menüsü) | aday: pakete eklenebilir |
| `src/ui/MainMenu.tsx` | Marka silueti (şehir + vinç) | istisna: logo |
| `src/ui/Guide.tsx` | Rehber oku | istisna: dinamik çizim |

## Kullanılmayan ikonlar (0)
yok

## Uygulama ikonu adayları (Design Pack V1, 1024 px)
| Aday | Dosya |
|---|---|
| A · Kamyon | `art/design-pack-v1/assets/app_icons/A_truck.png` |
| B · Sevkiyatçı | `art/design-pack-v1/assets/app_icons/B_dispatcher.png` |
| C · Depo | `art/design-pack-v1/assets/app_icons/C_warehouse.png` |

**Seçilen yayın ikonu: C · Depo** (kullanıcı onayı, 3.40.0). Kaynak: `assets/icon-only.png`, `assets/icon-foreground.png` (%62, Android güvenli alan), `assets/icon-background.png` (#061243), `assets/splash*.png`; Android/iOS dosyaları `npm run assets` ile üretildi. Önizleme: `docs/ikon/uygulama_ikonu_C.png`. Mağazaya gönderim yok.
