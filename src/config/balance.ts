// Tüm denge değerleri tek yerde. Simülasyon süresi saniye cinsindendir (sim-saniye).
// 1× hızda 1 gerçek saniye = 1 sim-saniye = 2 oyun dakikası.

export const SIM_DT = 0.1; // sabit simülasyon adımı (sim-saniye)
export const GAME_MINUTES_PER_SIM_SECOND = 2;
export const SIM_SECONDS_PER_GAME_HOUR = 60 / GAME_MINUTES_PER_SIM_SECOND; // 30
export const SIM_SECONDS_PER_DAY = 24 * SIM_SECONDS_PER_GAME_HOUR; // 720 (1× hızda 12 dk)
export const START_HOUR = 6;

/** Oynanabilir harita (şehir + çevresindeki satın alınabilir araziler). */
export const MAP_SIZE = 72;
/** Hazır şehrin boyutu ve haritadaki konumu (v2 kayıtları bu kadar kaydırılarak taşınır). */
export const CITY_SIZE = 48;
export const CITY_OFFSET = 12;
export const DEFAULT_SEED = 20261008;

export type ProductId = 'raw_food' | 'processed_food' | 'goods' | 'materials';

export const PRODUCTS: Record<ProductId, { unitValue: number; color: string }> = {
  raw_food: { unitValue: 6, color: '#7fb04a' },
  processed_food: { unitValue: 10, color: '#e0a23a' },
  goods: { unitValue: 14, color: '#4f8fd6' },
  // yapı malzemesi: yalnızca inşaat için taşınır (iç sevkiyat); tesisten alınırken birim fiyatı ödenir
  materials: { unitValue: 12, color: '#c08a55' },
};

export type VehicleTypeId = 'van' | 'medium' | 'truck';

export interface VehicleTypeDef {
  id: VehicleTypeId;
  capacity: number; // birim
  speed: number; // hücre / sim-saniye
  price: number;
  costPerTile: number; // mesafeye bağlı gider
  dailyCost: number; // günlük sabit gider
  unlockLevel: number;
}

/** 3.15: satın alınan araç depoya hemen gelmez; teslim süresi (simülasyon sn; 1 sn = 2 oyun dakikası). Kısa / orta / uzun kademe. */
export const VEHICLE_DELIVERY_SEC: Record<VehicleTypeId, number> = { van: 15, medium: 40, truck: 90 };

export const VEHICLE_TYPES: Record<VehicleTypeId, VehicleTypeDef> = {
  // 3.11 denge: günlük sabit gider arttı (boşta araç bedava değil; eski van 60 · orta 120 · tır 220).
  // Hücre başı gider: minibüs eski değerde (0,6) — artınca dağıtım hatları zarar ediyor, yalnız şehir kuran oyuncu 1. bölümü
  // bitiremiyordu. Orta kamyon (1,1 → 1,8) ve tır (1,9 → 3,4) pahalılaştı: az yükü büyük araçla taşımak zarar ettirebilir.
  van: { id: 'van', capacity: 10, speed: 2.4, price: 4000, costPerTile: 0.6, dailyCost: 150, unlockLevel: 1 },
  medium: { id: 'medium', capacity: 25, speed: 1.8, price: 9500, costPerTile: 1.8, dailyCost: 280, unlockLevel: 2 },
  truck: { id: 'truck', capacity: 50, speed: 1.35, price: 19000, costPerTile: 3.4, dailyCost: 500, unlockLevel: 5 },
};

export const VEHICLE_RESALE_RATIO = 0.6;

export const LOADING = {
  baseTime: 1.5, // her yükleme/boşaltmada sabit süre (sim-saniye)
  businessRate: 3, // birim / sim-saniye (işletmelerde)
};

export interface DepotLevel {
  storage: number;
  fleetSlots: number;
}
export interface DepotDockLevel {
  docks: number;
  rate: number;
}

export const DEPOT = {
  buildCost: 7000,
  buildUnlockLevel: 3,
  dailyCost: 200, // 3.11: 120 → 200
  footprint: { w: 2, h: 2 },
  capacityLevels: [
    { storage: 60, fleetSlots: 4 },
    { storage: 120, fleetSlots: 6 },
    { storage: 200, fleetSlots: 9 },
  ] as DepotLevel[],
  capacityUpgradeCost: [0, 5000, 9000],
  dockLevels: [
    { docks: 1, rate: 2.5 },
    { docks: 2, rate: 3.5 },
    { docks: 3, rate: 5 },
  ] as DepotDockLevel[],
  dockUpgradeCost: [0, 3500, 7500],
  /** Yükseltme seviyesi i'ye geçmek için gereken şirket seviyesi. */
  upgradeUnlockLevel: [1, 1, 4],
  value: 5000,
};

export const ECONOMY = {
  startCash: 8000,
  startReputation: 50,
  bankruptDaysAllowed: 2,
  companyValueGoal: 45000,
};

export type ContractKind = 'standard' | 'express' | 'bulk';

/**
 * 3.11 "parayı şehre bağla": şehir büyüdükçe ekonomi canlanır. Açık teklif sınırı ve yeni teklif aralığı nüfusa bağlı.
 * Nüfus 0: en çok 3 açık teklif, 34 sn'de bir yeni teklif · nüfus ~250: 10 teklif, ~16 sn. Konut kurmak iş akışını büyütür.
 */
export const CITY_DEMAND = {
  baseOpen: 2,
  residentsPerOpen: 30,
  maxOpen: 10,
  baseInterval: 60,
  intervalPerResident: 0.16,
  minInterval: 14,
};

export const CONTRACTS = {
  maxOpen: 6, // eski sabit; 3.11'den beri açık teklif sınırı nüfusa bağlı (bkz. offerFlow, CITY_DEMAND)
  generateInterval: 25,
  openLifetimeHours: 8,
  // 3.11 denge: kâr marjı daraldı (eski 0,6 / 4) — uzak kaynak, yanlış araç ya da çok sefer artık zarar ettirebilir
  ratePerUnitTile: 0.42,
  flatPerUnit: 3,
  /** 3.11 müşteri pazarlığı: teklif fiyatı ±bu oranda oynar (bazı teklifler kötü) */
  payVariance: 0.3,
  /** 3.11 itibar fiyatı etkiler: itibar 0 → ×0,75 · 50 → ×1 · 100 → ×1,25 */
  repPayRange: 0.25,
  /** 3.11 itibar 30'un altındayken yeni teklif bu kat daha seyrek gelir */
  lowRepGenMul: 2,
  lowRep: 30,
  penaltyRatio: 0.6,
  repGain: 2, // 3.11: 4 → 2
  repLoss: 12, // 3.11: 7 → 12
  onTimeBonusRatio: 0.15, // sürenin ilk earlyRatio kısmında tamamlanırsa ("erken teslim")
  /** 3.11 erken teslim: işin "par" süresinin (minibüsün beklemesiz ideal süresi) bu katından hızlı teslim. Eski kayıtlardaki
   * par'sız işler için sürenin earlyRatio kısmı. (Eski kural: sürenin yarısı — dikkatli oyuncuda işlerin %90+'ı erkendi.) */
  earlyParMul: 0.95,
  earlyRatio: 0.4,
  tiers: [
    { minRep: 0, qty: [10, 20] },
    { minRep: 55, qty: [20, 45] },
    { minRep: 65, qty: [40, 90] },
    { minRep: 78, qty: [80, 160] },
  ],
  hoursPerTrip: 1.4,
  minHours: 3, // 3.11: 6 → 3 (kısa işlerde süre çok gevşekti)
  kinds: {
    // 3.11: süreler sıkılaştı (1,9/1,25/2,2 → 1,5/1,05/1,8), cezalar arttı (0,35/0,5/0,3 → 0,6/0,85/0,5)
    standard: { payMul: 1, penaltyRatio: 0.6, timeMul: 1.5, chance: 1, unlockLevel: 1, xpMul: 1 },
    express: { payMul: 1.7, penaltyRatio: 0.85, timeMul: 1.05, chance: 0.25, unlockLevel: 3, xpMul: 1.5 },
    bulk: { payMul: 0.9, penaltyRatio: 0.5, timeMul: 1.8, chance: 0.18, unlockLevel: 5, xpMul: 1.3 },
  } as Record<ContractKind, { payMul: number; penaltyRatio: number; timeMul: number; chance: number; unlockLevel: number; xpMul: number }>,
  bulkMinQty: 50,
  premiumCustomerMul: 1.25, // otel gibi premium müşteriler
};

/** Ödüllü reklam karşılığı oyun içi ödüller (simülasyon kuralları). */
export const REWARDS = {
  sponsorRatio: 0.4, // tamamlanan sözleşme ödemesinin oranı
  sponsorCap: 2500,
  sponsorWindowHours: 12, // tamamlandıktan sonra teklifin geçerli olduğu oyun saati
  refreshPerDay: 3, // oyun günü başına teklif yenileme
};

export interface BusinessDef {
  kind: 'farm' | 'processor' | 'factory' | 'market' | 'mall' | 'hotel' | 'depot' | 'materials' | 'house' | 'site' | 'bridge'
    | 'park' | 'school' | 'clinic' | 'fire' | 'police' | 'fun' | 'plaza';
  w: number;
  h: number;
  produces?: ProductId;
  productionPerHour?: number;
  consumes?: ProductId;
  consumptionPerHour?: number;
  maxStock: number;
  unlockLevel?: number;
  premium?: boolean;
}

export const BUSINESS_DEFS: Record<BusinessDef['kind'], BusinessDef> = {
  farm: { kind: 'farm', w: 4, h: 4, produces: 'raw_food', productionPerHour: 14, maxStock: 140 },
  processor: { kind: 'processor', w: 3, h: 3, produces: 'processed_food', productionPerHour: 12, consumes: 'raw_food', consumptionPerHour: 12, maxStock: 120 },
  factory: { kind: 'factory', w: 3, h: 3, produces: 'goods', productionPerHour: 12, maxStock: 140, unlockLevel: 2 },
  market: { kind: 'market', w: 2, h: 2, consumes: 'processed_food', consumptionPerHour: 4, maxStock: 80 },
  mall: { kind: 'mall', w: 4, h: 3, consumes: 'goods', consumptionPerHour: 6, maxStock: 160, unlockLevel: 3 },
  hotel: { kind: 'hotel', w: 3, h: 2, consumes: 'processed_food', consumptionPerHour: 6, maxStock: 90, unlockLevel: 4, premium: true },
  depot: { kind: 'depot', w: 2, h: 2, maxStock: 60 },
  materials: { kind: 'materials', w: 3, h: 3, produces: 'materials', productionPerHour: 10, maxStock: 140 },
  house: { kind: 'house', w: 2, h: 2, maxStock: 0 },
  site: { kind: 'site', w: 2, h: 2, maxStock: 999 },
  bridge: { kind: 'bridge', w: 1, h: 1, maxStock: 0 },
  // v1.7 şehir hizmetleri (oyuncu inşa eder; boyutlar config/city.ts BUILDS ile aynı)
  park: { kind: 'park', w: 2, h: 2, maxStock: 0 },
  school: { kind: 'school', w: 3, h: 2, maxStock: 0 },
  clinic: { kind: 'clinic', w: 2, h: 2, maxStock: 0 },
  fire: { kind: 'fire', w: 2, h: 2, maxStock: 0 },
  police: { kind: 'police', w: 2, h: 2, maxStock: 0 },
  fun: { kind: 'fun', w: 3, h: 2, consumes: 'goods', maxStock: 60 },
  // Bölüm 2 ödülü: Nehir Meydanı (sabit konumda, bölüm tamamlanınca açılır)
  plaza: { kind: 'plaza', w: 2, h: 2, maxStock: 0 },
};

// ------------------------------------------------------------------ şirket seviyesi

/** Seviye i'ye ulaşmak için gereken toplam XP (index 0 = seviye 1). */
// 3.11: eğri ≈3,5 kat yavaşladı (eski: 0,100,260,480,800,1250,1850,2600,3500,4600) — her seviye sindirilebilsin
export const LEVEL_XP = [0, 300, 850, 1650, 2800, 4400, 6500, 9100, 12300, 16000];
export const MAX_LEVEL = LEVEL_XP.length;

export const XP = {
  deliveryBase: 10,
  perUnit: 0.5,
  earlyMul: 1.5,
};

/** Seviye atlandığında açılan özellikler (arayüzde ve kilit mantığında kullanılır). */
export const LEVEL_UNLOCKS: Record<number, string[]> = {
  2: ['vehicle.medium'],
  3: ['depot.build', 'contract.express'],
  4: ['customer.hotel', 'upgrade.level3'],
  5: ['vehicle.truck', 'contract.bulk'],
};

// ------------------------------------------------------------------ hedefler

export type GoalId =
  | 'first_delivery'
  | 'first_upgrade'
  | 'five_contracts'
  | 'first_medium'
  | 'early_10'
  | 'efficient_day'
  | 'profit_day'
  | 'second_depot'
  | 'hotel_delivery'
  | 'serve_region'
  | 'profit_streak'
  | 'company_value';

export interface GoalDef {
  id: GoalId;
  reward: number;
  xp: number;
  category: 'start' | 'delivery' | 'fleet' | 'profit' | 'region' | 'growth';
  target?: number;
}

export const GOALS: GoalDef[] = [
  { id: 'first_delivery', reward: 500, xp: 50, category: 'start' },
  { id: 'first_upgrade', reward: 800, xp: 40, category: 'start' },
  { id: 'five_contracts', reward: 1500, xp: 80, category: 'delivery', target: 5 },
  { id: 'first_medium', reward: 1000, xp: 60, category: 'fleet' },
  { id: 'early_10', reward: 2000, xp: 120, category: 'delivery', target: 10 },
  { id: 'efficient_day', reward: 1500, xp: 100, category: 'fleet', target: 0.6 },
  { id: 'profit_day', reward: 1500, xp: 100, category: 'profit', target: 3000 },
  { id: 'second_depot', reward: 2000, xp: 120, category: 'growth' },
  { id: 'hotel_delivery', reward: 1500, xp: 100, category: 'region' },
  { id: 'serve_region', reward: 3000, xp: 200, category: 'region' },
  { id: 'profit_streak', reward: 3000, xp: 200, category: 'profit', target: 3 },
  { id: 'company_value', reward: 5000, xp: 300, category: 'growth', target: ECONOMY.companyValueGoal },
];

// ------------------------------------------------------------------ teslimatla büyüyen işletmeler

export type GrowthId = 'market' | 'workshop' | 'hub';

export interface GrowthDef {
  id: GrowthId;
  /** İlerlemeyi sayan ürün ('any': depo — kendi araçlarının boşalttığı tüm ürünler) */
  product: ProductId | 'any';
  /** Bir sonraki aşama için toplam boşaltılan birim */
  target: number;
  /** Aşama 1 etkileri */
  rateMul: number; // üretim/tüketim hızı
  stockMul: number; // stok kapasitesi
  qtyMul: number; // bu işletmeyle ilgili yeni sözleşmelerin miktarı
  payMul: number; // ödeme çarpanı
  weightMul: number; // sözleşme üretiminde seçilme ağırlığı
  depotStorage?: number;
  fleetSlots?: number;
}

/**
 * İlk uygulama: üç işletme, birer büyüme aşaması.
 * Denge hedefi: ilk büyüme 10–15 dk aktif oyunda (tests/e2e ve tests/growth.test.ts ölçer; tahmindir).
 */
export const GROWTH: Record<GrowthId, GrowthDef> = {
  // Mahalle Market → Mahalle Süpermarketi: daha büyük, düzenli siparişler
  market: { id: 'market', product: 'processed_food', target: 50, rateMul: 1.8, stockMul: 1.6, qtyMul: 1.5, payMul: 1.12, weightMul: 1.5 },
  // Akdere Gıda Atölyesi → Akdere Üretim Tesisi: daha hızlı üretim, büyük sevkiyatlar
  workshop: { id: 'workshop', product: 'raw_food', target: 80, rateMul: 1.6, stockMul: 1.5, qtyMul: 1.4, payMul: 1.05, weightMul: 1.3 },
  // Merkez Depo → Bölgesel Dağıtım Merkezi: daha fazla depolama ve araç yeri
  hub: { id: 'hub', product: 'any', target: 200, rateMul: 1, stockMul: 1, qtyMul: 1, payMul: 1, weightMul: 1, depotStorage: 80, fleetSlots: 2 },
};

// ------------------------------------------------------------------ 3.6 ekonomi: çevrimdışı hat geliri, günlük siparişler, kredi

/**
 * Çevrimdışı hat geliri. Oyun kapalıyken simülasyon çalışmaz; bunun yerine son oyun günlerindeki **pasif net gelirin**
 * (market satışı + eğlence bileti + geri dönüşüm + şehir geliri − toptan alım − hat araçlarının günlük gideri)
 * yumuşatılmış ortalamasından sınırlı bir pay ödenir. Stok, araç ve sözleşmeler değişmez.
 * Sınır: en fazla capHours gerçek saat sayılır → en çok capHours × dayShare = 2 oyun günü pasif net.
 * Karşılaştırma: aynı 8 saat oyunda geçse ≈ 40 oyun günü olurdu; çevrimdışı oran ≈ %5.
 */
export const OFFLINE = {
  minMinutes: 10, // bundan kısa ayrılıkta teklif yok
  capHours: 8,
  dayShare: 0.25, // her gerçek saat = pasif net günlük ortalamanın %25'i
  emaWeight: 0.5, // gün sonu ortalaması: yeni gün ağırlığı
  adMul: 2, // isteğe bağlı ödüllü reklamla
};

export type OrderKind = 'deliver' | 'early' | 'line_trips' | 'sales' | 'express';

/**
 * Günlük sipariş panosu: her **takvim günü** (cihazın yerel tarihi) 3 sipariş. İlerleme sipariş açıldıktan sonraki
 * gerçek olaylardan sayılır. Ödül elle toplanır; gün dönünce tamamlanmış ama toplanmamış ödül kendiliğinden verilir.
 * Üçü de toplanınca seri bonusu. Seri yalnız ardışık günlerde artar, bir gün atlanırsa 1'den başlar.
 */
export const ORDERS = {
  perDay: 3,
  levelMul: 0.15, // ödül çarpanı: 1 + 0.15·(seviye−1)
  kinds: {
    deliver: { target: [3, 6], money: 600, xp: 40, unlockLevel: 1 },
    early: { target: [2, 3], money: 700, xp: 50, unlockLevel: 1 },
    line_trips: { target: [4, 8], money: 600, xp: 40, unlockLevel: 1 },
    sales: { target: [800, 0], money: 700, xp: 50, unlockLevel: 1 }, // hedef: max(800, pasif ortalamanın %60'ı) — 100'e yuvarlanır
    express: { target: [1, 2], money: 900, xp: 60, unlockLevel: 3 },
  } as Record<OrderKind, { target: [number, number]; money: number; xp: number; unlockLevel: number }>,
  allBonus: 800,
  streakStep: 200,
  streakMax: 7, // bonus = allBonus + streakStep·min(seri, 7)
};

/**
 * Banka kredisi. İflas yerine: nakit eksiye düşerse oyun bitmez.
 * - Limit: max(minLimit, assetRatio × nakit dışı şirket varlığı), en çok maxLimit; 1000'e aşağı yuvarlanır.
 * - Çekilen anapara + faiz (feeRatio) borca yazılır; her gün sonu borcun 1/installmentDays'i kesilir.
 *   Kesinti içindeki faiz payı gider ('loan_interest'); anapara payı kâr/gider sayılmaz (nakit hareketi).
 * - Erken ödeme serbest, ek ücret yok; kalan faiz de silinir (yalnız ödenen faiz gider olur).
 * - İki gün üst üste eksi nakit: banka **acil kredi** verir (açık + rescueBuffer, rescueFee faiz) ve borca ekler.
 *   Toplam borç hardCapMul × limit'i aşacaksa şirket iflas eder (eski kural; nadir son durum).
 * - Şirket değeri borç düşülerek hesaplanır (kredi "şirket değeri" hedefini şişirmez).
 */
export const LOAN = {
  minLimit: 5000,
  assetRatio: 0.5,
  maxLimit: 40000,
  feeRatio: 0.1,
  installmentDays: 8,
  rescueBuffer: 2000,
  rescueFee: 0.2,
  hardCapMul: 1.5,
  options: [0.25, 0.5, 1], // kullanılabilir limitin oranları
};
