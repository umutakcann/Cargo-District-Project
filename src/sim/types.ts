import type { BusinessDef, ContractKind, GoalId, ProductId, VehicleTypeId } from '../config/balance';

export type TileType = 'grass' | 'road' | 'lot' | 'water';
export type Zone = 'industrial' | 'commercial' | 'residential' | 'green' | 'lots';

export interface Point {
  x: number;
  y: number;
}

/**
 * Yerelleştirilebilir mesaj. Simülasyon dil bilmez; arayüz `k` anahtarını
 * çeviri tablosundan, `p` parametrelerini (iç içe Msg olabilir) yerine koyar.
 */
export interface Msg {
  k: string;
  p?: Record<string, string | number | Msg>;
}
export const msg = (k: string, p?: Msg['p']): Msg => (p ? { k, p } : { k });

/** Statik, seed'den yeniden üretilebilen harita verisi (kayda yazılmaz). */
export interface MapData {
  seed: number;
  size: number;
  tiles: TileType[];
  decor: DecorItem[];
  blocks: Block[];
  /** Yol türü (0 yok, 1 yerel, 2 ana yol). Oyuncunun yol düzenlemeleri kayıttan uygulanır. */
  roadKind: Uint8Array;
  /** Seed'den üretilen ilk yol türü (oyuncunun kaldırabileceği yolları ayırt etmek için) */
  baseRoad: Uint8Array;
  /** Seed'den üretilen ilk hücre türleri (kaldırılan yolun altı eski haline döner: çim veya parsel) */
  baseTiles: TileType[];
  /** Yol ağı her değiştiğinde artar (çizim yeniden kurulur) */
  roadsVersion: number;
  /** Kalıcı şehir dekoru (ev, dükkân, hangar…) olan hücreler: üzerine inşa edilemez. Ağaçlar engel değildir. */
  blocked: Uint8Array;
  /** Satın alınabilir arazi parselleri ve hücre → parsel eşlemesi (-1: şehir merkezi) */
  parcels: Parcel[];
  parcelOf: Int16Array;
  /** Şehir merkezi kutusu */
  city: { x0: number; y0: number; x1: number; y1: number };
  /** v4: nehir geçişi (köprü projesi) ve köprünün batı ucundaki yol hücresi */
  bridge: { x: number; y: number; access: Point };
  /** v4: nehrin doğusu (köprüyle açılan mahalle) bu x'ten başlar */
  eastX: number;
  /** v1.7: trafik yükü ve hız çarpanı (türetilir, kayda yazılmaz) */
  traffic?: import('./traffic').TrafficState;
  /** v2.0: arazi düzeni sürümü (1: v1.x şehir dekoru, 2: meydanlı/yürüyüş bağlantılı yeni düzen — yalnızca yeni oyunlar) */
  layout: 1 | 2 | 3 | 4 | 5 | 6;
}

export interface Parcel {
  id: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  gx: number;
  gy: number;
  corner: boolean;
  unlockLevel: number;
  /** Bilgi amaçlı uygunluklar (Aşama 1'de yalnızca gösterilir; ilgili tesisler sonraki aşamalarda) */
  coastal: boolean;
  industrial: boolean;
  airport: boolean;
  starter: boolean;
}

export interface Construction {
  def: import('../config/city').BuildDefId;
  /** Gereken ve araçla gerçekten boşaltılan malzeme (çift sayım yok: yalnızca boşaltmada artar) */
  required: number;
  delivered: number;
  phase: 'materials' | 'foundation' | 'frame';
  /** Aşama sayacı (sim-saniye) */
  phaseTime: number;
  /** Ödenen para (iade hesabı için) */
  paid: number;
  startedAt: number;
}

export interface Block {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  zone: Zone;
  /** Mahalle karakteri: aynı bölge türünde farklı görünüm (ör. bahçeli evler / apartmanlar) */
  style?: 'garden' | 'slate' | 'apartments' | 'downtown' | 'yards' | 'farm' | 'park' | 'lots';
}

export type DecorKind =
  | 'house' | 'apartment' | 'shop' | 'cafe' | 'tower' | 'shed' | 'tree' | 'field'
  | 'fence' | 'pool' | 'path' | 'plaza' | 'yard' | 'container' | 'tank' | 'pallet' | 'dock'
  | 'bench' | 'lamp' | 'parked' | 'water' | 'fountain' | 'hedge' | 'flag'
  /** 3.12 kır tarlası (1×1, kaldırılabilir: oyuncu üstüne yol/bina yapabilir) */
  | 'crop';

export interface DecorItem {
  kind: DecorKind;
  x: number;
  y: number;
  w: number;
  h: number;
  height: number;
  color: number;
  /** Yön (radyan): bina önü / tente / çatı sırtı yönü */
  rot: number;
  /** 0..1 arası sabit değer: düşük kalitede dekor seyreltme için. */
  lod: number;
  /** Türe göre biçim çeşidi (çatı tipi, ağaç türü, simge kule vb.) */
  variant?: number;
  /** İkincil renk (çatı, tente, tabela) */
  color2?: number;
}

export type StockMap = Partial<Record<ProductId, number>>;

export interface Building {
  airLink?: boolean;
  renovationAt?: number;
  depotWorks?: import('./depotWorks').DepotWorks;
  id: string;
  kind: BusinessDef['kind'];
  name: Msg;
  x: number;
  y: number;
  w: number;
  h: number;
  access: Point;
  owned: boolean;
  stock: StockMap;
  reserved: StockMap;
  incoming: number;
  capacityLevel: number;
  dockLevel: number;
  dockUsers: string[];
  /** Teslimatla büyüyebilen işletme: toplam boşaltılan birim ve aşama (yalnızca seçili 3 işletmede) */
  growth?: { id: import('../config/balance').GrowthId; delivered: number; stage: number };
  dockQueue: string[];
  /** Döndürme (0: giriş güneyde, 1: doğuda, 2: kuzeyde, 3: batıda). Oyuncunun yerleştirdiği binalarda tutulur. */
  rot?: 0 | 1 | 2 | 3;
  /** Oyuncunun inşa ettiği bina (yıkılabilir) */
  builtBy?: 'player';
  /** İnşaat halindeki bina (kind = 'site'); tamamlanınca def'in türüne dönüşür */
  construction?: Construction;
  /** Tamamlanmış konutta oturan nüfus */
  residents?: number;
  /** Hizmet verilen konutlardan gelen ek talep (birim/saat, türetilir) */
  demand?: number;
  /** Konut: yol mesafesinde market var mı (türetilir) */
  served?: boolean;
  /** Konut: hizmet veren markette ürün var mı (türetilir; yoksa yerleşim yarıda kalır) */
  supplied?: boolean;
  /** Bölge (köprüyle açılan doğu mahallesi) */
  district?: 'east';
  /** Köprü: tamamlandı ve geçilebilir */
  open?: boolean;
  /** Oyuncu marketi: talebin karşılanma oranı (0–1, yaklaşık son bir oyun saatinin ortalaması) */
  service?: number;
  /** Oyuncu marketi: bugünkü satış (birim, ₺) */
  sales?: { units: number; revenue: number };
  /** v1.7 konut: gelişim kademesi (1–3) ve kademe geçiş sayaçları (sim-saniye) */
  level?: 1 | 2 | 3;
  /** Kademe gelişimi: up = koşulların kesintisiz sağlandığı süre, down = telafi süresi.
   *  v2.0: up süresi dolunca konut kendiliğinden yükselmez; ready=true ("Yükseltilebilir") olur, oyuncu onaylar. */
  dev?: { up: number; down: number; ready?: boolean };
  /** v2.0 oyuncunun başlattığı konut yükseltmesi (malzeme teslimatı + iş süresi). Yeni bina inşaatından ayrıdır. */
  upgrade?: HouseUpgrade;
  /** v1.7 konut: memnuniyet (0–100, türetilir) */
  sat?: number;
  /** v1.7 konut: hizmet durumu (türetilir): hizmet veren bina kimliği, 'full' (erişimde ama dolu) veya null */
  svc?: Partial<Record<ServiceKind, string | 'full' | null>>;
  /** v1.7 hizmet binası: hizmet verilen sakin sayısı (türetilir) */
  users?: number;
  /** v1.7 konut: yangın (yanıyor: itfaiye bekleniyor; hasarlı: onarım bekliyor) */
  fire?: { phase: 'burning' | 'damaged'; t: number; covered: boolean };
  /** v1.8 oyuncu marketi / eğlence merkezi: biriken ambalaj (birim) ve bir araca ayrılmış kısmı */
  packaging?: number;
  packagingReserved?: number;
}

/** v1.8 mahalle kimliği */
export type DistrictId = 'west' | 'east';
export type IdentityId = 'gastro' | 'tour';
export interface DistrictState {
  /** Son ~1 oyun gününde mahalle marketlerine teslim edilen taze gıda (azalan toplam) */
  fresh: number;
  /** Son ~1 oyun gününde mahalle eğlence merkezlerine teslim edilen tüketim malı (azalan toplam) */
  fun: number;
  /** Uzmanlık puanları (0–100, türetilir) */
  gastro: number;
  tour: number;
  /** Kazanılmış kimlik ve oluşmakta olan (aday) kimlik; aday bu kadar süre (sim-sn) önde kalınca kimlik olur */
  identity: IdentityId | null;
  pending: IdentityId | null;
  hold: number;
  /** İlk kez kazanılan kimlik ödülleri (tek sefer) */
  rewarded: IdentityId[];
}

/** v1.8 boş dönüş yükü (araçta) */
export interface BackLoad {
  kind: 'packaging';
  fromId: string;
  /** Yüklenen (loaded=true) veya ayrılmış (loaded=false) miktar */
  amount: number;
  loaded: boolean;
  lineId: string | null;
}

/** v1.7 konut gelişimini etkileyen hizmetler (market dahil) */
export type ServiceKind = 'market' | 'park' | 'school' | 'clinic' | 'fire' | 'police' | 'fun' | 'plaza';

/** Sürekli dağıtım hattı: kaynaktan hedefe atanmış araçla tekrar eden iç sevkiyat. */
export interface HouseUpgrade {
  to: 2 | 3;
  required: number;
  delivered: number;
  phase: 'materials' | 'work';
  phaseTime: number;
  /** Ödenen para (iptalde kısmi iade için) */
  paid: number;
  startedAt: number;
}

export interface DeliveryLine {
  id: string;
  num: number;
  sourceId: string;
  destId: string;
  product: ProductId;
  vehicleId: string | null;
  /** Sefer başına en çok yük (araç kapasitesiyle de sınırlı) */
  maxLoad: number;
  /** Hedef stok eşiği: hedefte (yoldakiyle birlikte) bu kadar varsa sefer yapılmaz */
  targetStock: number;
  /** Bu kadar yük toplanamıyorsa hareket etme */
  minLoad: number;
  active: boolean;
  status: LineStatus;
  trips: number;
  moved: number;
  /** v1.8: dönüşte hedeften ambalaj al (depoda geri dönüşüme satılır) */
  backhaul?: boolean;
  backTrips?: number;
  backUnits?: number;
  backIncome?: number;
  /** v1.8: son seferde dönüş yükü neden alınmadı (arayüz açıklaması) */
  backSkip?: Msg | null;
}
export type LineStatus = 'running' | 'paused' | 'waitingStock' | 'destFull' | 'noRoute' | 'noVehicle' | 'vehicleBusy' | 'missing' | 'backhaul';

/** Bölüm (görev zinciri) durumu */
export interface ChapterState {
  id: 'ch1' | 'ch2';
  /** Ödülü verilmiş görevler (tek sefer) */
  claimed: string[];
  /** Arayüz kaynaklı bayraklar (ör. konutun ihtiyacına bakıldı) */
  flags: string[];
  completed: boolean;
}

export type VehicleState = 'idle' | 'to_pickup' | 'loading' | 'to_delivery' | 'unloading' | 'returning' | 'no_route' | 'collecting';

export interface Vehicle {
  id: string;
  num: number; // türüne göre sıra numarası (ad: "Panelvan 3")
  type: VehicleTypeId;
  homeDepotId: string;
  cargo: number;
  cargoProduct: ProductId | null;
  contractId: string | null;
  state: VehicleState;
  targetBuildingId: string | null;
  path: Point[];
  pathIndex: number;
  segProgress: number;
  pos: { x: number; y: number; heading: number };
  prevPos: { x: number; y: number; heading: number };
  actionTimer: number;
  actionTotal: number;
  actionAmount: number;
  waitingForDock: boolean;
  distance: number;
  income: number;
  expense: number;
  noRoute: Msg | null;
  lastContractId: string | null;
  /** Rota bulunamadığında beklenen görev durumu: yol yeniden bağlanınca kaldığı yerden sürer */
  resume?: VehicleState;
  /** Bu araca atanmış dağıtım hattı (araç başka işe otomatik atanmaz) */
  lineId?: string | null;
  /** v1.8: dönüş yükü (ambalaj). collecting durumunda yükleme (loaded=false) veya depoda boşaltma (loaded=true) sürer */
  back?: BackLoad | null;
  /** 3.15: araç teslim edilene kadar (state.time) görev alamaz. Yoksa hazır sayılır (eski kayıtlar). */
  readyAt?: number;
}

export type ContractStatus = 'open' | 'accepted' | 'in_transit' | 'completed' | 'failed' | 'expired';

export interface Contract {
  id: string;
  kind: ContractKind;
  sourceId: string;
  destId: string;
  product: ProductId;
  quantity: number;
  payment: number;
  penalty: number;
  durationHours: number;
  createdAt: number;
  expiresAt: number;
  acceptedAt: number | null;
  deadline: number | null;
  status: ContractStatus;
  vehicleId: string | null;
  reservedRemaining: number;
  loaded: number;
  delivered: number;
  paid: boolean;
  routeTiles: number;
  estimate: { cost: number; profit: number; trips: number; vehicleType: VehicleTypeId } | null;
  actualCost: number;
  actualRevenue: number;
  liquidated: number;
  finishedAt: number | null;
  warned: boolean;
  early: boolean;
  /** 3.11 "par" süre (oyun saati): en hızlı aracın (minibüs) beklemesiz ideal süresi. Bundan hızlı teslim = erken. Eski kayıtlarda yok. */
  parHours?: number;
  sponsorClaimed: boolean;
  xpGained: number;
  /** İç sevkiyat (inşaat malzemesi, dağıtım hattı): ödeme, ceza, XP ve süre sınırı yoktur */
  internal?: boolean;
  depotWorkSupply?: boolean;
  /** Bu sevkiyatı üreten dağıtım hattı */
  lineId?: string;
  /** 3.10: isteği veren isimli sakin (sim/residents.ts) */
  residentId?: string;
}

export type LedgerCategory =
  | 'contract'
  | 'bonus'
  | 'sponsor'
  | 'goal'
  | 'vehicle_sale'
  | 'vehicle_purchase'
  | 'depot_build'
  | 'depot_upgrade'
  | 'distance'
  | 'daily_vehicle'
  | 'daily_depot'
  | 'penalty'
  | 'construction'
  | 'materials'
  | 'land'
  | 'roads'
  | 'city_tax'
  | 'refund'
  | 'market_sales'
  | 'wholesale'
  | 'chapter'
  | 'bridge'
  | 'move'
  | 'upkeep'
  | 'fun_tickets'
  | 'repair'
  | 'recycling'
  | 'identity'
  | 'orders'
  | 'offline'
  | 'loan'
  | 'loan_repay'
  | 'loan_interest';

export interface DayStats {
  income: number;
  expense: number;
  byCategory: Partial<Record<LedgerCategory, number>>;
  deliveries: number;
  early: number;
  failed: number;
  busyVehicleTime: number;
  totalVehicleTime: number;
}

export interface DaySummary {
  day: number;
  income: number;
  expense: number;
  net: number;
  deliveries: number;
  early: number;
  failed: number;
  utilization: number | null;
  vehicles: number;
  /** 3.12 gün sonu raporu: en büyük gelir ve gider kalemleri (tutar işaretli) ve tek cümlelik neden/öneri anahtarı */
  top?: { cat: LedgerCategory; amount: number }[];
  tip?: DayTip;
}
export type DayTip = 'failed' | 'idle' | 'fixed' | 'noJobs' | 'invest' | 'early' | 'good';

export interface GameNotification {
  id: number;
  kind: 'success' | 'info' | 'warning' | 'error';
  text: Msg;
  key: string;
  time: number;
}

export interface MoneyEvent {
  id: number;
  amount: number;
  x: number;
  y: number;
}

/** Oyun katmanının tepki verdiği olaylar: otomatik kayıt, analitik, ses, efekt. */
export type GameEvent =
  | { type: 'contract_accepted'; id: string }
  | { type: 'contract_assigned'; id: string }
  | { type: 'contract_completed'; id: string; x: number; y: number; early: boolean }
  | { type: 'contract_failed'; id: string }
  | { type: 'vehicle_purchased'; vehicleType: VehicleTypeId }
  | { type: 'vehicle_sold' }
  | { type: 'depot_built' }
  | { type: 'depot_upgraded'; kind: 'capacity' | 'dock' }
  | { type: 'goal_completed'; id: GoalId }
  | { type: 'level_up'; level: number }
  | { type: 'day_end'; summary: DaySummary }
  | { type: 'business_grew'; id: string; growth: import('../config/balance').GrowthId }
  | { type: 'construction_started'; id: string }
  | { type: 'construction_completed'; id: string; kind: Building['kind'] }
  | { type: 'road_built'; tiles: number }
  | { type: 'road_removed'; tiles: number }
  | { type: 'land_bought'; parcel: number }
  | { type: 'unloaded'; vehicleId: string; buildingId: string; product: ProductId; amount: number; internal: boolean }
  | { type: 'bridge_opened' }
  | { type: 'chapter_task'; id: string }
  | { type: 'line_trip'; id: string }
  | { type: 'house_level'; id: string; level: number; up: boolean }
  | { type: 'upgrade_ready'; id: string; to: number }
  | { type: 'building_moved'; id: string; rotated: boolean }
  | { type: 'building_demolished'; id: string; kind: string }
  | { type: 'upgrade_started'; id: string; to: number }
  | { type: 'upgrade_materials_done'; id: string }
  | { type: 'fire'; id: string; covered: boolean }
  | { type: 'chapter_done'; id: 'ch1' | 'ch2' }
  | { type: 'freeplay_tier'; id: string }
  | { type: 'resident_thanks'; resident: string; contractId: string }
  | { type: 'identity'; district: DistrictId; identity: IdentityId | null }
  | { type: 'backhaul_sold'; vehicleId: string; amount: number; income: number }
  | { type: 'backhaul_cancelled' }
  | { type: 'loan_rescue'; amount: number }
  | { type: 'order_done'; id: string }
  | { type: 'bankrupt' };

export interface TutorialState {
  step: number;
  active: boolean;
  completed: boolean;
  /** Şehir kurma öğreticisi ilk inşa girişinde bir kez otomatik önerildi */
  offered?: boolean;
}

export interface Progress {
  xp: number;
  level: number;
  totalDeliveries: number;
  earlyDeliveries: number;
  failedContracts: number;
  profitStreak: number;
  bestDayProfit: number;
  bestUtilization: number;
  servedCustomers: string[];
  upgradesBought: number;
  refreshesToday: number;
  /** Ödüllü reklam ödül kimlikleri: aynı ödül iki kez verilmez. */
  claimedRewards: string[];
  firstDeliveryAt: number | null;
  /** İlk oyuncu yolu (ölçüm için) */
  firstRoadAt?: number | null;
}

export interface GameState {
  logistics?: import('./logistics').LogisticsState;
  /** 3.30 liman zinciri (isteğe bağlı; yalnız kıyı şehirlerinde açılır). */
  port?: import('./port').PortState;
  /** 3.33 oyuncu tarlaları (isteğe bağlı) */
  fields?: import('./fields').FieldPlot[];
  version: number;
  seed: number;
  /** v2.0: şehir dekor düzeni. Eski kayıtlar 1 (aynı dünya), yeni oyunlar 2. Oyuncunun yolları/binaları etkilenmez. */
  layout?: 1 | 2 | 3 | 4 | 5 | 6;
  time: number;
  day: number;
  cash: number;
  reputation: number;
  buildings: Building[];
  vehicles: Vehicle[];
  contracts: Contract[];
  nextId: number;
  nextContractGen: number;
  today: DayStats;
  yesterday: DayStats;
  lastSummary: DaySummary | null;
  negativeDays: number;
  bankrupt: boolean;
  goals: Record<GoalId, boolean>;
  completedContracts: number;
  progress: Progress;
  tutorial: TutorialState;
  rngState: number;
  /** v3: satın alınmış arazi parselleri */
  /** 3.26: since = parselin satın alındığı andaki şehir ölçümü (önce/sonra kartı). Eski kayıtlarda yok. */
  land: { owned: number[]; since?: Record<number, import('./neighborhood').CitySnap> };
  /** v3: oyuncunun yol düzenlemeleri (hücre → son yol türü; 0 = kaldırıldı). Harita seed'den üretilip bunlar uygulanır. */
  roadEdits: { i: number; k: 0 | 1 | 2 }[];
  /** v3: şehir kurma öğreticisi */
  buildTutorial: TutorialState;
  /** v4: dağıtım hatları */
  /** 3.16: sıfırdan başlayan yeni oyun (SimCity BuildIt tarzı): 1 depo, 1 araç, kilitli binalar haritada görünmez. Eski kayıtlarda yok = false. */
  smallStart?: boolean;
  lines: DeliveryLine[];
  /** v4: bölüm 1 görevleri */
  chapter: ChapterState;
  /** v4: köprü durumu (none: başlatılmadı, building: inşaatta, done: açık) */
  bridge: 'none' | 'building' | 'done';
  /** v5: Bölüm 2 · Nehir Mahallesi */
  chapter2: ChapterState;
  /** v5: son yangının zamanı (seyreklik için) */
  lastFireAt: number;
  /** v6: mahalle kimlikleri */
  districts: Record<DistrictId, DistrictState>;
  /** v7: serbest oyun hedefleri — talep edilmiş kademeler (tek sefer ödül) */
  freePlay: { claimed: string[] };
  ventures: import('./ventures').VentureState;
  /** v7: kozmetik GÖRÜNÜM SEÇİMLERİ (satın alma hakkı değildir; hak EntitlementService'te). Hak yoksa ücretsiz görünüm çizilir. */
  looks: CityLooks;
  /** v12 (3.6): çevrimdışı hat geliri */
  offline: import('./offline').OfflineState;
  /** v12 (3.6): günlük sipariş panosu */
  orders: import('./orders').OrdersState;
  /** v12 (3.6): banka kredisi */
  loan: import('./loan').LoanState;
  /** 3.10: isimli sakinler ve hoş geldin etkinliği (isteğe bağlı; oyun katmanı oluşturur) */
  residents?: import('./residents').ResidentsState;
  /** 3.11: oyuncunun şehir dekorunda yaptığı görünüm düzenlemeleri (isteğe bağlı; yalnız görüntü) */
  cityEdits?: import('./cityEdits').CityEdits;
}

/** v7 görünüm seçimleri: bina ve araç bazında tema, yerleştirilmiş dekorlar. Yalnızca görsel. */
export interface CityLooks {
  /** bina id → tema id (ör. 'med' Akdeniz, 'modern' Modern Lojistik) */
  buildings: Record<string, string>;
  /** araç id → kaplama id */
  vehicles: Record<string, string>;
  /** yerleştirilmiş dekorlar (paket dekoru dahil). Kaldırmak hakkı etkilemez. */
  decor: PlacedDecor[];
  /** yeni inşa edilen uygun binalara otomatik uygulanacak tema (bina türü → tema) */
  defaults: Record<string, string>;
}
export interface PlacedDecor { id: string; item: string; x: number; y: number; rot: number }

export interface SimEvents {
  notifications: GameNotification[];
  money: MoneyEvent[];
  game: GameEvent[];
}
