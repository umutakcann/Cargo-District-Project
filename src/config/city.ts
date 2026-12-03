import { DEPOT } from './balance';

/**
 * Şehir kurma dengesi (Aşama 1): oyuncunun yerleştirdiği binalar, yollar, arazi ve şehir geliri.
 * Değerler başlangıç tahminidir; oyuncu testleriyle ayarlanmalıdır.
 */

export type BuildDefId = 'house' | 'market' | 'depot' | 'bridge' | ServiceId;
/** v1.7: şehir hizmetleri */
export type ServiceId = 'park' | 'school' | 'clinic' | 'fire' | 'police' | 'fun';
export const SERVICE_IDS: ServiceId[] = ['park', 'school', 'clinic', 'fire', 'police', 'fun'];

/** İnşa kataloğu kategorileri */
export type BuildCategory = 'homes' | 'services' | 'logistics';

export interface ServiceDef {
  /** Erişim: yol üzerinden (rota uzunluğu, hücre) veya yürüme (kuş uçuşu, hücre) */
  access: 'road' | 'walk';
  range: number;
  /** Hizmet verebileceği en çok sakin (yoksa sınırsız) */
  capacity?: number;
  /** Günlük işletme gideri */
  upkeep: number;
  /** Memnuniyete katkısı (puan) */
  satisfaction: number;
}

export interface BuildDef {
  id: BuildDefId;
  kind: 'house' | 'market' | 'depot' | 'bridge' | ServiceId;
  category?: BuildCategory;
  /** Köprü tamamlanmadan açılmaz (Bölüm 2 içeriği) */
  afterBridge?: boolean;
  service?: ServiceDef;
  /** Döndürülmemiş ayak izi (hücre). Ön cephe ve giriş +Y (güney) tarafındadır. */
  w: number;
  h: number;
  /** İnşaat başında ödenen para (yatırım) */
  cost: number;
  /** Araçla taşınması gereken yapı malzemesi (birim) */
  materials: number;
  unlockLevel: number;
  /** Eski kayıtlar için: temel aşaması süresi (v4'ten itibaren temel ve iskelet teslim edilen malzemeyle ilerler) */
  foundationSec: number;
  /** Malzemenin tamamı teslim edildikten sonra son işler süresi (sim-saniye) */
  frameSec: number;
  /** Konut kapasitesi (nüfus) */
  residents?: number;
  /** İptal/yıkımda paranın geri dönen oranı */
  refundRatio: number;
}

export const BUILDS: Record<BuildDefId, BuildDef> = {
  house: { id: 'house', kind: 'house', category: 'homes', w: 2, h: 2, cost: 900, materials: 16, unlockLevel: 1, foundationSec: 10, frameSec: 8, residents: 14, refundRatio: 0.3 },
  market: { id: 'market', kind: 'market', category: 'homes', w: 2, h: 2, cost: 2000, materials: 20, unlockLevel: 1, foundationSec: 14, frameSec: 10, refundRatio: 0.3 },
  depot: { id: 'depot', kind: 'depot', category: 'logistics', w: 2, h: 2, cost: Math.round(DEPOT.buildCost * 0.7), materials: 30, unlockLevel: DEPOT.buildUnlockLevel, foundationSec: 16, frameSec: 12, refundRatio: 0.3 },
  // köprü: yerleştirilmez, haritadaki sabit geçiş noktasında proje olarak başlatılır (bkz. bridge.ts)
  bridge: { id: 'bridge', kind: 'bridge', w: 1, h: 1, cost: 5500, materials: 100, unlockLevel: 1, foundationSec: 0, frameSec: 15, refundRatio: 0 },
  // v1.7 şehir hizmetleri: köprüden sonra (Nehir Mahallesi) aşamalı açılır; hiçbiri birinci kademe konut için zorunlu değildir
  park: {
    id: 'park', kind: 'park', category: 'services', afterBridge: true, w: 2, h: 2, cost: 700, materials: 8, unlockLevel: 1, foundationSec: 0, frameSec: 6, refundRatio: 0.3,
    service: { access: 'walk', range: 5, upkeep: 30, satisfaction: 10 },
  },
  school: {
    id: 'school', kind: 'school', category: 'services', afterBridge: true, w: 3, h: 2, cost: 2600, materials: 24, unlockLevel: 1, foundationSec: 0, frameSec: 10, refundRatio: 0.3,
    service: { access: 'road', range: 20, capacity: 100, upkeep: 180, satisfaction: 10 },
  },
  fun: {
    id: 'fun', kind: 'fun', category: 'services', afterBridge: true, w: 3, h: 2, cost: 3200, materials: 28, unlockLevel: 1, foundationSec: 0, frameSec: 10, refundRatio: 0.3,
    service: { access: 'road', range: 24, upkeep: 220, satisfaction: 10 },
  },
  fire: {
    id: 'fire', kind: 'fire', category: 'services', afterBridge: true, w: 2, h: 2, cost: 2200, materials: 20, unlockLevel: 3, foundationSec: 0, frameSec: 10, refundRatio: 0.3,
    service: { access: 'road', range: 22, upkeep: 150, satisfaction: 5 },
  },
  clinic: {
    id: 'clinic', kind: 'clinic', category: 'services', afterBridge: true, w: 2, h: 2, cost: 2800, materials: 24, unlockLevel: 3, foundationSec: 0, frameSec: 10, refundRatio: 0.3,
    service: { access: 'road', range: 22, capacity: 140, upkeep: 200, satisfaction: 10 },
  },
  police: {
    id: 'police', kind: 'police', category: 'services', afterBridge: true, w: 2, h: 2, cost: 2200, materials: 20, unlockLevel: 4, foundationSec: 0, frameSec: 10, refundRatio: 0.3,
    service: { access: 'road', range: 22, upkeep: 150, satisfaction: 10 },
  },
};

/** Katalogda kategori sırası */
export const CATALOG: Record<BuildCategory, BuildDefId[]> = {
  homes: ['house', 'market'],
  services: ['park', 'school', 'fun', 'fire', 'clinic', 'police'],
  logistics: ['depot'],
};

/**
 * Konut gelişimi (v1.7). Her kademe bir öncekinin koşullarını da ister.
 * 1 Mahalle evi: koşulsuz · 2 Bahçeli konut: market + park + okul · 3 Konforlu konut: + sağlık + itfaiye + polis
 */
export const HOUSING = {
  capacity: [0, 14, 22, 30] as const,
  /** Koşullar bu kadar süre (sim-saniye) kesintisiz sağlanınca bir üst kademeye geçer */
  upgradeSec: 25,
  /**
   * v2.0 oyuncu onaylı yükseltme: para (onayda bir kez), araçla teslim edilen yapı malzemesi ve iş süresi (sim-saniye).
   * İnşaat sürerken sakinler evde kalır, kapasite mevcut kademede kalır, memnuniyet geçici olarak düşer (gürültü);
   * kademe düşüş sayacı inşaat bitene kadar işlemez.
   */
  upgrade: { 2: { cost: 600, materials: 10, workSec: 12 }, 3: { cost: 1400, materials: 18, workSec: 16 } } as const,
  upgradeSatPenalty: 5,
  /** Yükseltme iptalinde paranın geri dönen oranı (teslim edilen malzeme depoya döner) */
  upgradeRefund: 0.5,
  /** Koşul kaybolursa bu süre sonunda bir kademe geriler (telafi süresi) */
  downgradeSec: 90,
  /** Temel memnuniyet ve vergi çarpanı: vergi × (0,8 + 0,4 × memnuniyet/100) */
  baseSatisfaction: 40,
  marketSatisfaction: 20,
};

/** Yangın olayları: seyrek, anlaşılır, telafi edilebilir. */
export const FIRE = {
  /** Yangınlar Nehir Mahallesi bölümü başladıktan ve en az bu kadar konut varken olur */
  minHouses: 3,
  /** İki yangın arasındaki en kısa süre (sim-saniye; 2 oyun günü) */
  cooldownSec: 1440,
  /** Bekleme süresi dolduktan sonra saniye başına yangın olasılığı (tüm şehir için) */
  chancePerSec: 1 / 900,
  /** İtfaiye kapsamındaysa söndürme süresi; kapsam dışındaysa yangın hasara dönüşür */
  extinguishSec: 12,
  burnSec: 20,
  /** Hasarlı konut onarım bedeli; onarılana kadar kapasite yarıya iner */
  repairCost: 400,
};

/** Eğlence merkezi: düzenli ürün (tüketim malı) tedariki ister, ziyaretçi bileti gelir üretir. */
export const FUN = {
  product: 'goods' as const,
  maxStock: 60,
  /** Saatte en çok ziyaretçi */
  visitorsPerHour: 24,
  /** Erişimdeki her sakinin saatlik ziyaret talebi */
  visitsPerResident: 0.12,
  baseVisitorsPerHour: 2,
  /** Ziyaretçi başına tüketilen ürün */
  goodsPerVisitor: 0.25,
  ticket: 30,
};

/** Geri alma: son inşa işlemi bu süre içinde (sim-saniye) ve güvenliyse geri alınabilir */
export const UNDO = { windowSec: 90 };

export type RoadKindId = 'local' | 'main';

/** Yol türleri: hız farkı gerçekten uygulanır (rota maliyeti ve araç hızı). Kapasite: TRAFFIC. */
export const ROADS: Record<RoadKindId, { code: 1 | 2; costPerTile: number; speed: number; unlockLevel: number; refundRatio: number }> = {
  local: { code: 1, costPerTile: 40, speed: 1, unlockLevel: 1, refundRatio: 0.3 },
  main: { code: 2, costPerTile: 120, speed: 1.6, unlockLevel: 3, refundRatio: 0.3 },
};

/**
 * v1.7 trafik: hücre yükü = bölge tabanı × saat çarpanı + yakındaki binaların çekimi (yol boyunca azalarak).
 * Yük kapasiteyi aşarsa hız düşer: (kapasite/yük)^exponent, en az minFactor. Değerler başlangıç tahminidir.
 */
export const TRAFFIC = {
  capacity: { local: 6, main: 16 },
  zoneBase: { residential: 1.2, commercial: 3, industrial: 2.2 },
  rush: [
    { from: 7, to: 9, mul: 1.45 },
    { from: 17, to: 19, mul: 1.55 },
    { from: 23, to: 24, mul: 0.5 },
    { from: 0, to: 6, mul: 0.5 },
  ],
  /** bina türüne göre çekim (araç eşdeğeri, erişim hücresinde) */
  attraction: { farm: 1.2, processor: 1.8, factory: 1.8, market: 1.6, mall: 2.6, hotel: 1.6, depot: 1.8, materials: 1.6, clinic: 1.4, fire: 0.6, police: 0.6 },
  /** yayılma adımı ve adım başına azalma */
  spread: 3,
  decay: 0.65,
  exponent: 1.2,
  minFactor: 0.5,
};

export const LAND = {
  /** Halka parsellerinin boyutu (hücre) */
  parcelSize: 12,
  basePrice: 2500,
  /** Her satın alınan parselde fiyat artışı */
  stepPrice: 1500,
  cornerMul: 1.3,
};

/** Temel ve iskelet aşamaları teslim edilen malzeme oranıyla ilerler: ilk %40 temel, kalanı iskelet. */
export const STAGES = { foundationShare: 0.4 };

/** Yerleştirilebilir binalar (köprü hariç) */
export const PLACEABLE: BuildDefId[] = ['house', 'market', 'depot', 'park', 'school', 'fun', 'fire', 'clinic', 'police'];

/** Oyuncu marketi: ürünü toptan alır (tesisten yüklerken), nüfusa perakende satar. */
export const RETAIL = {
  /** Perakende fiyatı = birim değeri × bu çarpan */
  priceMul: 2.5,
  /** Konut olmasa da gelen az sayıdaki müşteri (birim/saat) */
  baseDemandPerHour: 2,
};

/** Nüfus yerleşimi: konut tamamlanınca kademeli dolar. */
export const POPULATION = {
  /** Bir kişinin yerleşme/ayrılma aralığı (sim-saniye) */
  stepSec: 4,
  /** Markette ürün yoksa veya market yoksa ulaşılabilecek doluluk oranı */
  unservedShare: 0.5,
};

/** Bina taşıma: inşa bedelinin bu oranı (malzeme gerekmez) */
export const MOVE = { costShare: 0.25 };

/** Dağıtım hattı varsayılanları */
export const LINES = {
  defaultTarget: 40,
  defaultMinLoad: 5,
};

export const CITY = {
  /** Konut başına günlük şehir geliri (kira/vergi payı), market erişimi tamsa */
  taxPerResidentPerDay: 20, // 3.11: 12 → 20 (konut 3–5 günde kendini öder; şehir kurmak para yakmasın)
  /** Markete yol mesafesi bu kadar hücreden azsa konut "hizmet alıyor" sayılır */
  marketRangeTiles: 16,
  /** Market erişimi olmayan konutun gelir çarpanı */
  noMarketTaxMul: 0.5,
  /** Erişimdeki her sakin markete saatte bu kadar ek talep getirir (birim/saat) */
  demandPerResident: 0.3,
  /** Ana depoda başlangıç yapı malzemesi (ilk inşaat kilitlenmesin) */
  starterMaterials: 40,
};

// ------------------------------------------------------------------ v1.8 Paket 1

/**
 * Mahalle kimliği: düzenli teslimatlar mahallenin uzmanlığını belirler. Puanlar son ~1 oyun gününün teslimatlarından
 * (azalan toplam, τ = tauSec) hesaplanır; aday kimlik holdSec boyunca önde kalınca kimlik olur, yön zamanla değişebilir.
 * İki kimliğin artısı ve bedeli farklıdır; "en iyi" yoktur. Değerler başlangıç tahminidir.
 */
export const IDENTITY = {
  tauSec: 720,
  minHouses: 2,
  /** Tam gastronomi puanı için sakin başına günlük taze gıda */
  freshPerResidentDay: 2.4,
  /** Turizm puanı: park payı + eğlence tedariki payı */
  parkShare: 0.3,
  funShare: 0.7,
  formAt: 60,
  lead: 15,
  loseAt: 40,
  holdSec: 240,
  firstReward: 1500,
  gastro: { foodDemandMul: 1.25, priceMul: 1.15, packagingMul: 1.5, satisfaction: 5 },
  tour: { visitorsMul: 1.4, ticketMul: 1.2, satisfaction: 8 },
};

/** Taze gıda: oyuncu marketleri çiftlik ürününü de taze satar (gastronomi kimliğinin kaynağı). */
export const FRESH = {
  product: 'raw_food' as const,
  demandPerResidentHour: 0.1,
  baseDemandPerHour: 0.5,
  priceMul: 2.2,
  maxStock: 40,
};

/**
 * Ambalaj: satılan ürünle markette ve eğlence merkezinde birikir (sonlu kaynak). Hat aracı dönüşte alıp depoya getirir;
 * depoda geri dönüşüme birim fiyatla satılır. Birikim nuisanceAt'i aşarsa o marketin mahallesinde memnuniyet düşer.
 */
export const PACKAGING = {
  perFoodSold: 0.25,
  perVisitor: 0.15,
  max: 40,
  nuisanceAt: 25,
  nuisanceSat: -6,
  price: 8,
  minLoad: 2,
};

/** v1.8 hat renkleri (haritada ve listede aynı renk; hat numarasına göre) */
export const LINE_COLORS = [0xe8a33c, 0x3c8ce0, 0xd0507a, 0x2fb36a, 0x9a6ad8, 0x22b0b8, 0xe0603c, 0xa8b030];
export const lineColor = (num: number) => LINE_COLORS[(Math.max(1, num) - 1) % LINE_COLORS.length];
