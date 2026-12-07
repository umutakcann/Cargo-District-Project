# Unity taşıma durumu (aşamalı)

Hedef: Unity 6 (6000.x), URP. Simülasyon motordan bağımsız C# (`Assets/CargoDistrict/Sim`, asmdef `noEngineReferences`).
Aynı `.cs` dosyaları `unity/dotnet/Sim` (.NET Standard 2.1, C# 9) ile burada derlenir ve TS çıktısıyla karşılaştırılır.

## Kurallar (TS ile birebir sonuç için)
- Tüm sayılar `double` (JS number). Yuvarlama `Js.Round` (C# `Math.Round` değil). `|0`, `>>>0` → `Js.ToInt32` / `Js.ToUint32`, `Math.imul` → `Js.Imul`.
- JS nesne anahtar sırası gereken yerde `JsMap<T>` (ekleme sırası; tamsayı anahtarlar önce).
- `Array.sort` kararlıdır → `Js.StableSortBy` (C# `List.Sort` kararsız).
- Rastgele çağrı sırası aynı kalmalı (argümanlar soldan sağa değerlendirilir; C# de öyle).
- JSON alan adları TS ile aynı (camelCase) → kayıtlar iki sürüm arasında taşınabilir (`SimJson`).
- Birleşim türleri dizge (`"farm"`, `"to_pickup"` …).

## Karşılaştırma testi
```
CD_PARITY_OUT=/tmp/parity npx vitest run tests/unity      # depo kökünde: TS çıktısı
cd unity/dotnet && CD_PARITY_OUT=/tmp/parity dotnet test  # C# karşılaştırma
```

## Modüller
| TS | C# | Durum |
|---|---|---|
| config/balance.ts | Config/Balance.cs | taşındı |
| config/city.ts | Config/CityConfig.cs | taşındı |
| sim/rng.ts | Rng.cs | taşındı · test: bit düzeyinde aynı |
| sim/types.ts | Types.cs | taşındı |
| sim/decor.ts | Decor.cs | taşındı · parity: 4 tohum × 6 düzen aynı |
| sim/world.ts | World.cs | taşındı · parity: 4 tohum × 6 düzen aynı |
| diğer sim/*.ts | — | sırada (bkz. `_Pending.cs` geçici türler) |
