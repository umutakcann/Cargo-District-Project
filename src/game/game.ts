import { dispatchFromDepot, prioritizeDepotVehicle } from '../sim/depotControl';
import { markNewsSeen, type NewsAction } from '../sim/narratorNews';
import { firstSessionShield } from './adShield';
import { foundingPhase, foundingConnected, foundingRoadExit } from '../sim/founding';
import { deliveryIntroOn, startDeliveryIntro, tickDeliveryIntro } from '../sim/deliveryIntro';
import { cityInteractionBlocked } from './uiBlocking';
import { DEFAULT_SEED, GOALS, SIM_DT, SIM_SECONDS_PER_GAME_HOUR, type GoalId, type GrowthId, type VehicleTypeId } from '../config/balance';
import { effectiveAppearance, type Appearance } from '../config/cosmetics';
import { SELLABLE, productById, type EntitlementId, type ProductId } from '../config/catalog';
import { AudioEngine, type Sfx } from '../audio/AudioEngine';
import { setLang, tm } from '../i18n';
import { haptic, type HapticKind } from '../platform/haptics';
import { bindLifecycle } from '../platform/lifecycle';
import { isDesktopApp, isNative } from '../platform/platform';
import { composePhoto, PHOTO_MAX_EDGE, type PhotoFrame } from '../render/photoFrame';
import { dailyShareText } from './shareCard';
import { viewport } from '../platform/viewport';
import { GameRenderer, type Selection } from '../render/renderer';
import { QUALITY } from '../render/quality';
import {
  DEFAULT_INTERSTITIAL, DEFAULT_REWARDED, addActive, canOfferRewarded, decideInterstitial, initialPolicyState, recordInterstitial,
  recordRewarded, type AdPolicyState, type InterstitialOpportunity,
} from '../services/ads/AdPolicy';
import type { RewardPlacement } from '../services/ads/AdService';
import { MockAdService } from '../services/ads/MockAdService';
import { createServices, type Services } from '../services';
import type { ImportCheck } from '../services/SaveService';
import { SlotStore, SlotWriteError, slotKey, MAX_SLOTS, type SlotError, type SlotMeta, type BackupInfo } from '../services/SlotStore';
import type { PurchaseResult, StoreProductInfo } from '../services/purchases/PurchaseService';
import type { Settings } from '../services/SettingsService';
import { accrueOffline, canClaimOffline, claimOffline, markSeen } from '../sim/offline';
import { claimOrder as simClaimOrder, refreshOrders } from '../sim/orders';
import { repayLoan as simRepayLoan, takeLoan as simTakeLoan } from '../sim/loan';
import { tickWelcome, type ResidentId } from '../sim/residents';
import { restyle as restyleCityObject, removeObject, restoreObject } from '../sim/cityEdits';
import { acceptContract, assignVehicle, canAccept, canAssign, canClaimSponsor, canRefreshOffers, claimSponsorBonus, recommendVehicleType, refreshOffers, sponsorAmount, type Check } from '../sim/contracts';
import { upgradeDepot, type UpgradeKind } from '../sim/build';
import {
  applyRoad, applyRoadRemoval, buyParcel, tileBlockReason, cancelConstruction, checkPlacement, defOf, demolish, footprint, moveBuilding, moveInfo, parcelInfo, placeBuilding, planRoad, preferredRoadFlip, planRoadRemoval, startBridge,
  suggestPlacement, suggestRoadStart, undoInfo, undoLast, type PlacementInfo, type RoadPlan, type Rot,
  siteActivity,
} from '../sim/city';
import { BUILDS, type BuildDefId, type RoadKindId } from '../config/city';
import { CityNews } from './cityNews';
import { gameHour } from '../sim/traffic';
import { CHAPTER1, chapterFlag, currentTask, bridgeOf, eastParcels, mainDepot, riverMarkets, type ChapterTask } from '../sim/chapter';
import { previewCoverage, repairHouse, roadReach } from '../sim/services';
import { canBeSource, createLine, deleteLine, destCap, lineDefaults, planLine, productsBetween, setLineActive, updateLine, type LineDraft, type LinePlan } from '../sim/lines';
import { LINES } from '../config/city';
import type { ProductId as CargoId } from '../config/balance';
import { PRODUCTS } from '../config/balance';
import { buyVehicle, sellVehicle, sendHome } from '../sim/fleet';
import { COLLECTIONS, applyLivery, applyTheme, decorAt, eligible, moveDecor, onPlaced, placeDecor, pruneDecor, removeDecor, renderLivery, renderLook, rotateDecor, setThemeDefault, type CosmeticsHost, type LookPreview, type ThemeId } from './cosmetics';
import { decorAllowed } from '../sim/looks';
import { FIELD_SIZE, fieldAt, fieldPlaceReason, plantField, removeField, type CropId } from '../sim/fields';
import { buildingActions, hasActionMenu, type ActionId } from './actions';
import { cancelHouseUpgrade, startHouseUpgrade } from '../sim/upgrade';
import { Sim } from '../sim/sim';
import { msg, type Building, type DaySummary, type GameEvent, type GameNotification, type Msg, type Point } from '../sim/types';
import { planBatchAssign } from './cardView';
import { weekTheme as themeForKey, type WeekTheme } from './weekTheme';
import { dailyOver, dailyScore, dailySeed, dailyStart, dailyStreak, dailyStreakInfo, parseRecords, recordResult, type DailyRecords, type DailyScore, type DailyStart } from './dailyRoute';

export type Screen = 'boot' | 'menu' | 'game';
export type Panel = 'none' | 'contracts' | 'fleet' | 'company';
export type Speed = 1 | 2 | 4;
export type Overlay = 'none' | 'pause' | 'settings' | 'store' | 'privacy' | 'collection' | 'saves' | 'cities';

export type Modal =
  | { kind: 'confirm-new'; seed: number }
  | { kind: 'load-error'; error: string; id?: string }
  /** 3.2 yuva işlemleri: silme onayı, yeniden adlandırma/farklı kaydet adı, ana menüye dönüşte kayıt hatası, yedekten dönüş */
  | { kind: 'slot-delete'; id: string }
  | { kind: 'slot-name'; mode: 'rename' | 'copy' | 'saveAs'; id: string | null; name: string }
  | { kind: 'menu-save-failed'; error: SlotError }
  | { kind: 'slot-backups'; id: string; list: BackupInfo[] }
  | { kind: 'slot-import'; saveText: string; name: string; playMs: number; day: number; cash: number; savedAt: string; migratedFrom: number | null }
  | { kind: 'bankrupt' }
  | { kind: 'rewarded'; placement: RewardPlacement; contractId?: string }
  | { kind: 'purchase-result'; product: ProductId; result: PurchaseResult }
  | { kind: 'message'; title: Msg; body: Msg }
  | { kind: 'depotChoice' }
  /** v1.9 içe aktarma onayı: doğrulanmış dosyanın özeti; onaylanınca mevcut şehir yedeklenip değiştirilir */
  | { kind: 'import-confirm'; check: Extract<ImportCheck, { ok: true }> }
  /** v2.0 yıkım önizlemesi (kaybolacak içerik, etkilenen bağlantılar, iade) ve onay */
  | { kind: 'demolish'; id: string }
  /** v2.0 konut yükseltme önizlemesi: sonraki görünüm, kazanımlar, giderler, malzeme; onay */
  | { kind: 'upgrade'; id: string }
  /** 3.6 dönüş: çevrimdışı hat geliri teklifi */
  | { kind: 'offline' }
  /** 3.12 Günün Rotası: başlangıç açıklaması ve bitiş sonucu */
  | { kind: 'daily-intro' }
  /** 3.24 ilk teslimat makbuzu: kayıtlı sonuçlar (brüt ödeme, masraf, net) + sıradaki yatırım seçimi */
  | { kind: 'first-receipt'; contractId: string }
  | { kind: 'daily-result'; result: DailyScore; best: number; record: boolean; streak: number };

/** Oyuncunun kapatabileceği olay kartları (gün özeti, hedef, seviye). Oyunu durdurmaz. */
export type EventCard =
  | { id: number; kind: 'day'; summary: DaySummary }
  | { id: number; kind: 'goal'; goal: GoalId }
  | { id: number; kind: 'level'; level: number }
  | { id: number; kind: 'growth'; buildingId: string; growth: GrowthId }
  | { id: number; kind: 'resident'; resident: ResidentId; contractId: string | null };

type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;

export interface Toast extends GameNotification {
  action?: { label: Msg; run: () => void };
}

/** İnşa aracı (Aşama 1). Yerleştirme nişangâhla, yol/arazi dokunmayla seçilir; her işlem ayrı onay ister. */
export type BuildTool =
  | { kind: 'place'; def: BuildDefId; rot: Rot; moveId?: string; mode?: 'move' | 'rotate' }
  | { kind: 'road'; road: RoadKindId; a: Point | null; b: Point | null; flip: boolean }
  | { kind: 'remove'; a: Point | null; b: Point | null; flip: boolean }
  | { kind: 'upgrade'; a: Point | null; b: Point | null; flip: boolean }
  | { kind: 'land'; selected: number | null }
  /** v1.8: haritada dokunarak dağıtım hattı (kaynak → hedef) */
  | { kind: 'line'; sourceId: string | null; destId: string | null; product: CargoId | null; vehicleId: string | null; backhaul: boolean; note: Msg | null }
  /** v1.9: dekor yerleştir / seç / taşı / döndür / kaldır (yalnızca görsel) */
  | { kind: 'decor'; item: string | null; rot: number; selected: string | null; moving: boolean; note: Msg | null }
  /** 3.33: oyuncu tarlası (3×3). İlk dokunuş önizler, "Ek" onaylar; mevcut tarlaya dokunmak onu seçer. */
  | { kind: 'field'; crop: CropId | null; at: Point | null; selected: string | null; note: Msg | null };

export type BuildTab = 'roads' | 'homes' | 'services' | 'logistics' | 'farm' | 'land' | 'decor';
/** Yerleştirme önizlemesinde hizmet kapsamı */
export interface CoverageInfo { houses: number; range: number; access: 'road' | 'walk' }

export const BUILD_TUTORIAL_STEPS = ['road', 'land', 'place', 'haul', 'wait'] as const;

export const TUTORIAL_STEPS = ['pan', 'openContracts', 'accept', 'assign', 'follow', 'deliver', 'upgrade', 'goal'] as const;

/** SOS-1 (3.36.0) fotoğraf modu oturumu. Kayda yazılmaz. hour: null = oyunun kendi saati. */
export interface PhotoState { hour: number | null; frame: PhotoFrame; shot: { url: string; w: number; h: number } | null; note: Msg | null; busy: boolean }

export interface UIState {
  /** SOS-1 fotoğraf modu (null/undefined = kapalı) */
  photo?: PhotoState | null;
  /** 3.12 Günün Rotası oturumu (kayda yazılmaz; null = normal şehir) */
  daily?: DailyStart | null;
  /** 3.8 rehber tanışması: gösterilen balon (0..2); null = tanışma yok/bitti. Kayda yazılmaz. */
  guideIntro?: number | null;
  /** 3.10: Sözleşmeler paneli bir kez bu sekmeyle açılsın (sakin isteği kabul edilince 'active') */
  contractsTabHint?: 'open' | 'active' | 'history';
  operations?: {id:string;view:'warehouse'|'air'|'port';station?:'stock'|'docks'|'works'} | null;
  screen: Screen;
  selection: Selection;
  /** v2.0: seçili binanın bilgi kartı açık mı (oyuncu binalarında önce işlem menüsü görünür; "Bilgi" kartı açar) */
  infoOpen: boolean;
  panel: Panel;
  overlay: Overlay;
  mode: 'select' | 'build';
  buildTile: { x: number; y: number } | null;
  placement: PlacementInfo | null;
  tool: BuildTool | null;
  buildTab: BuildTab;
  roadPlan: RoadPlan | null;
  coverage: CoverageInfo | null;
  /** Filo paneli sekmesi ve açık hat düzenleyici */
  fleetTab: 'vehicles' | 'lines' | 'buy';
  lineEdit: { id: string | null; draft: LineDraft } | null;
  /** v1.8: haritada hat önizlemesi ve hatların haritada görünmesi */
  linePlan: LinePlan | null;
  showLines: boolean;
  toasts: Toast[];
  /** 3.34: oturum bildirim kutusu (son 30; kayda yazılmaz) */
  inbox: { list: Toast[]; unread: number; open: boolean };
  cards: EventCard[];
  modal: Modal | null;
  paused: boolean;
  speed: Speed;
  following: string | null;
  saveInfo: { exists: boolean; savedAt: string | null };
  /** Yeni oyun öncesinde arşivlenen önceki oyun */
  archiveInfo: { exists: boolean; savedAt: string | null };
  lastSaved: Date | null;
  saveError: boolean;
  storeProducts: StoreProductInfo[] | null;
  /** v1.9 "Şehrimde dene" önizlemesi (yalnızca bellekte; kayda, ekonomiye, sahipliğe dokunmaz) */
  lookPreview: LookPreview | null;
  /** v2.0 yaya kartı (atmosfer + mahalle bilgisi; kişisel ihtiyaç simülasyonu yoktur) */
  pedCard: { slot: number; lines: Msg[]; title: Msg; note: Msg; x: number; z: number; until: number } | null;
  /** 3.11 dokunulan şehir nesnesi ("d:12") ya da az önce kaldırılan (removed: true) */
  objCard?: { key: string; removed?: boolean } | null;
  /** v1.9 koleksiyon ekranında öne çıkan paket (satın alma sonrası "Uygula" akışı) */
  collectionFocus: ProductId | null;
  /** v1.9 son satın alma sonucu koleksiyon ekranında gösterilir */
  collectionNote: Msg | null;
  storeBusy: ProductId | 'restore' | null;
  mockAd: { kind: 'rewarded' | 'interstitial'; seconds: number; resolve: (r: 'completed' | 'closed_early') => void } | null;
  adsReady: boolean;
  /** Telefon dikeyde: yatay öneri ekranı (engellemez, 'dikeyde devam et' ile kapatılabilir) */
  orientationPrompt: boolean;
  /** Oyuncu bu oturumda dikeyde devam etmeyi seçti */
  portraitAccepted: boolean;
  /** Grafik bağlamı kayboldu, yeniden kuruluyor */
  gfxLost: boolean;
  bootPhase: 'start' | 'settings' | 'save-info' | 'menu' | 'mounted' | 'failed';
  /** 2.8: grafik bağlamı kaybolup yeniden kurulamadı (kayıt alındı; oyuncuya yeniden yükleme sunulur) */
  gfxFailed: boolean;
  lastError: string | null;
  recovered: 'backup' | 'safe' | 'legacy' | null;
  /** v1.9 kayıt durumu: oyuncunun anlayacağı biçimde (yalnızca bu cihaz; bulut kaydı yok) */
  saving: boolean;
  preImport: boolean;
  /** 3.2 kayıt yuvaları: durum ayrı ('unreadable' okuma hatasıdır, "kayıt yok" değildir) */
  slots: SlotMeta[];
  slotsStatus: 'loading' | 'ok' | 'empty' | 'unreadable';
  slotsError: string | null;
  lastPlayed: string | null;
  /** oynanan şehrin yuvası (yeni şehirde ilk kayda kadar da kimliği vardır) */
  active: (Pick<SlotMeta, 'id' | 'name' | 'createdAt'> & Partial<SlotMeta>) | null;
  saveErrorKind: SlotError | null;
  thumbs: Record<string, string>;
  /** son başarılı kaydın türü (oyuncuya: "elle kaydedildi" / "otomatik") */
  lastSaveKind: 'auto' | 'manual' | null;
  /** 3.2: Şirket paneli hangi sekmeyle açılsın (üst çubuktaki para → Finans) */
  companyTab?: 'district' | 'projects' | 'goals' | 'finance' | 'look';
}

export class Game {
  services: Services;
  sim: Sim;
  renderer: GameRenderer | null = null;
  audio = new AudioEngine();
  settings!: Settings;
  ui: UIState = {
    screen: 'boot', selection: null, infoOpen: false, panel: 'none', overlay: 'none', mode: 'select', buildTile: null, placement: null, tool: null, buildTab: 'homes', roadPlan: null, coverage: null, fleetTab: 'vehicles', lineEdit: null, linePlan: null, showLines: readShowLines(),
    toasts: [], inbox: { list: [], unread: 0, open: false }, cards: [], modal: null, paused: false, speed: 1, following: null, saveInfo: { exists: false, savedAt: null }, archiveInfo: { exists: false, savedAt: null },
    lastSaved: null, saveError: false, storeProducts: null, storeBusy: null, mockAd: null, adsReady: false, orientationPrompt: false, portraitAccepted: false, gfxLost: false, gfxFailed: false, bootPhase: 'start', lastError: null, recovered: null, saving: false, preImport: false,
    slots: [], slotsStatus: 'loading', slotsError: null, lastPlayed: null, active: null, saveErrorKind: null, thumbs: {}, lastSaveKind: null,
    lookPreview: null, pedCard: null, collectionFocus: null, collectionNote: null,
  };
  version = 0;
  private listeners = new Set<() => void>();
  private container: HTMLElement | null = null;
  private acc = 0;
  private last = 0;
  private lastRender = 0;
  private raf = 0;
  private running = false;
  private uiTimer = 0;
  private pauseReasons = new Set<string>();
  private toastTimers = new Map<number, number>();
  private seq = 1;
  private autosaveTimer = 0;
  private saveDebounce: number | null = null;
  private policy: AdPolicyState = initialPolicyState();
  private activeAcc = 0;
  private lastInteract = 0;
  private policySaveTimer = 0;
  private camStart = { x: 0, z: 0, zoom: 0, yaw: 0 };
  private unbindLifecycle: (() => void) | null = null;
  private bootPromise: Promise<void> | null = null;

  constructor(services?: Services) {
    this.services = services ?? createServices();
    this.sim = Sim.newGame(DEFAULT_SEED);
  }

  /** v2.0 yayaya dokunuldu: kısa atmosfer kartı + ilişkili mahalle bilgisi (yayalar görseldir) */
  showPed(slot: number) {
    const info = this.renderer?.pedInfo(slot);
    if (!info) return;
    const lines: Msg[] = [];
    let title = msg('ped.cityTitle'), note = msg('ped.cityNote');
    if (info.kind === 'district') {
      title = msg('ped.title');
      note = msg('ped.note');
      const dest = this.sim.building(info.dest ?? null), home = this.sim.building(info.home ?? null);
      if (info.going === 'back' && home) lines.push(msg('ped.goingHome', { home: home.name }));
      else if (info.going === 'park' && dest) lines.push(msg('ped.inPark', { dest: dest.name }));
      else if (dest) lines.push(msg('ped.going', { dest: dest.name }));
      if (home) {
        const d = home.district === 'east' ? 'east' : 'west';
        const hs = this.sim.state.buildings.filter((b) => b.kind === 'house' && b.builtBy && (b.district === 'east' ? 'east' : 'west') === d);
        const pop = Math.round(hs.reduce((a, b) => a + (b.residents ?? 0), 0));
        const sat = hs.length ? Math.round(hs.reduce((a, b) => a + (b.sat ?? 0), 0) / hs.length) : 0;
        lines.push(msg('ped.district', { district: msg(`district.${d}`), pop, sat }));
      }
    }
    this.ui.pedCard = { slot, lines, title, note, x: info.x, z: info.z, until: performance.now() + 6000 };
    this.sfx('tap');
    this.bump();
  }

  /** v2.0 şehir haberleri (konuşma baloncukları) */
  readonly news = new CityNews(DEFAULT_SEED);
  /** Balonlar inşa önizlemesini, onay çubuğunu ve pencereleri kapatmasın */
  newsBlocked() {
    return this.ui.mode !== 'select' || !!this.ui.tool || !!this.ui.modal || this.ui.overlay !== 'none' || this.ui.panel !== 'none' || !!this.ui.lookPreview;
  }

  /** v1.9 inşaat sesi yoğunluğu: kameraya en yakın aktif şantiye/iskele; uzaklaştıkça ve uzaklaştırınca azalır. */
  private constructionLoudness() {
    const r = this.renderer;
    if (!r) return 0;
    const inside=this.ui.operations && this.sim.building(this.ui.operations.id);
    if(inside?.depotWorks?.phase==='work')return 0.8;
    const c = r.cam.target, zoom = r.cam.zoom;
    let best = 0;
    for (const b of this.sim.state.buildings) {
      // v2.0: yalnızca gerçekten çalışılan şantiye/yükseltme (malzeme beklenirken sessiz); köprü dahil
      if (siteActivity(this.sim, b) !== 'working') continue;
      const d = Math.hypot(b.x + b.w / 2 - c.x, b.y + b.h / 2 - c.z);
      const reach = zoom * 1.3;
      const v = Math.max(0, 1 - d / reach) * Math.min(1, 9 / zoom);
      if (v > best) best = v;
    }
    return best;
  }

  // ------------------------------------------------------------------ v1.9 koleksiyonlar
  /** Kozmetik ana bilgisayarı: sahiplik EntitlementService'ten, seçim kayıttan, önizleme UI durumundan. */
  readonly cos: CosmeticsHost = ((self: Game): CosmeticsHost => ({
    get sim() { return self.sim; },
    has: (e: string) => self.services.entitlements.has(e as EntitlementId),
    get preview() { return self.ui.lookPreview; },
    changed: (save = false) => {
      self.renderer?.refreshLooks();
      if (save) self.scheduleSave(true);
      self.bump();
    },
  }))(this);
  applyTheme(theme: ThemeId, target: Parameters<typeof applyTheme>[2]) {
    const r = applyTheme(this.cos, theme, target);
    if (!r.ok && r.reason) this.info('warning', r.reason);
    else if (r.ok) { this.sfx('build'); this.info('success', msg(target.kind === 'free' ? 'look.revertedN' : 'look.appliedN', { n: r.n })); this.services.analytics.track('collection_applied', { theme, target: target.kind, n: r.n }); }
    return r;
  }
  setThemeDefault(theme: ThemeId, on: boolean) { setThemeDefault(this.cos, theme, on); }
  applyLivery(livery: string | null, target: Parameters<typeof applyLivery>[2]) {
    const r = applyLivery(this.cos, livery, target);
    if (!r.ok && r.reason) this.info('warning', r.reason);
    else this.info('success', msg(livery ? 'look.appliedN' : 'look.revertedN', { n: r.n }));
    return r;
  }
  /** "Şehrimde dene": mağazadan çıkıp mevcut binalarda temayı geçici gösterir. Simülasyon duraklar; çıkınca her şey eski haline döner. */
  startPreview(product: ProductId) {
    const c = COLLECTIONS[product];
    if (!c) return;
    const theme = c.theme && eligible(this.cos, c.theme).length ? c.theme : null;
    const livery = c.liveries[0] ?? null;
    if (!theme && !(livery && this.sim.state.vehicles.length)) { this.info('warning', msg('look.previewNeedsBuilding')); return; }
    this.ui.lookPreview = { product, theme, livery, night: false };
    this.pauseReasons.add('preview');
    this.ui.overlay = 'none';
    this.ui.panel = 'none';
    this.select(null);
    if (this.ui.mode === 'build') this.setMode('select');
    const focus = theme ? eligible(this.cos, theme)[0] : null;
    if (focus && this.renderer) { this.renderer.cam.focus(focus.x + focus.w / 2, focus.y + focus.h / 2); this.renderer.cam.zoomTo(9); }
    this.renderer?.refreshLooks();
    this.services.analytics.track('store_preview', { product });
    this.bump();
  }
  setPreviewNight(night: boolean) {
    if (!this.ui.lookPreview) return;
    this.ui.lookPreview.night = night;
    if (this.renderer) this.renderer.previewHour = night ? 22 : 12;
    this.bump();
  }
  endPreview(toStore = true) {
    if (!this.ui.lookPreview) return;
    this.ui.lookPreview = null;
    this.pauseReasons.delete('preview');
    if (this.renderer) this.renderer.previewHour = null;
    this.renderer?.refreshLooks();
    if (toStore) this.setOverlay('store');
    else this.bump();
  }
  // ------------------------------------------------------------------ SOS-1 (3.36.0) fotoğraf modu ve paylaşım
  /** Fotoğraf modu: simülasyon durur, seçim/paneller kapanır, arayüz ve dünya etiketleri gizlenir; kamera serbest. */
  startPhoto() {
    if (this.ui.screen !== 'game' || !this.renderer || this.ui.photo || this.ui.operations) return;
    if (this.ui.lookPreview) this.endPreview(false);
    this.ui.overlay = 'none';
    this.ui.panel = 'none';
    this.ui.paused = false;
    if (this.ui.mode === 'build') this.setMode('select');
    this.select(null);
    this.ui.following = null;
    this.pauseReasons.add('photo');
    this.renderer.setLabelsHidden(true);
    this.ui.photo = { hour: null, frame: 'polaroid', shot: null, note: null, busy: false };
    this.services.analytics.track('photo_mode', { step: 'open' });
    this.bump();
  }
  setPhotoHour(hour: number | null) {
    if (!this.ui.photo) return;
    this.ui.photo.hour = hour;
    if (this.renderer) this.renderer.previewHour = hour;
    this.bump();
  }
  setPhotoFrame(frame: PhotoFrame) {
    if (!this.ui.photo) return;
    this.ui.photo.frame = frame;
    this.bump();
  }
  private photoBlob: Blob | null = null;
  /** Çizim tamponundan PNG üretir (en çok PHOTO_MAX_EDGE). Sonuç önizleme penceresinde gösterilir. */
  async takePhoto() {
    const p = this.ui.photo, r = this.renderer;
    if (!p || !r || p.busy) return;
    p.busy = true; p.note = null; this.bump();
    try {
      const src = r.capturePhoto(PHOTO_MAX_EDGE);
      if (!src) throw new Error('capture');
      const cap = tm(msg('photo.caption', { day: this.sim.state.day }));
      const c = composePhoto(src, p.frame, cap);
      const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
      if (!blob || !this.ui.photo) throw new Error('blob');
      this.clearPhotoShot();
      this.photoBlob = blob;
      this.ui.photo.shot = { url: URL.createObjectURL(blob), w: c.width, h: c.height };
      this.sfx('open');
      this.services.analytics.track('photo_mode', { step: 'shot', frame: p.frame });
    } catch {
      if (this.ui.photo) this.ui.photo.note = msg('photo.failed');
    } finally {
      if (this.ui.photo) this.ui.photo.busy = false;
      this.bump();
    }
  }
  private clearPhotoShot() {
    const s = this.ui.photo?.shot;
    if (s) URL.revokeObjectURL(s.url);
    if (this.ui.photo) this.ui.photo.shot = null;
    this.photoBlob = null;
  }
  /** Önizlemeyi kapat, yeniden çekime dön. */
  discardPhoto() { this.clearPhotoShot(); this.bump(); }
  private photoName() { return `cargo-district-${new Date().toISOString().slice(0, 10)}-gun${this.sim.state.day}.png`; }
  /** Sistem paylaşım sayfası (dosya paylaşımı destekleniyorsa); yoksa kaydetmeye düşer. */
  async sharePhoto(): Promise<'shared' | 'saved' | 'hint' | 'cancel'> {
    const p = this.ui.photo, blob = this.photoBlob;
    if (!p?.shot || !blob) return 'cancel';
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    try {
      const file = new File([blob], this.photoName(), { type: 'image/png' });
      if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], text: '#CargoDistrict' });
        this.services.analytics.track('photo_mode', { step: 'share' });
        return 'shared';
      }
    } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') return 'cancel';
    }
    return this.savePhoto();
  }
  /** Tarayıcı/PC: PNG indirir. Yerel uygulamada dosya eklentisi yok: görsele basılı tutma ipucu gösterilir. */
  savePhoto(): 'saved' | 'hint' {
    const p = this.ui.photo;
    if (!p?.shot) return 'hint';
    if (!isNative) {
      try {
        const a = document.createElement('a');
        a.href = p.shot.url; a.download = this.photoName(); a.rel = 'noopener';
        document.body.appendChild(a); a.click(); a.remove();
        p.note = msg('photo.saved');
        this.services.analytics.track('photo_mode', { step: 'save' });
        this.bump();
        return 'saved';
      } catch { /* ipucuna düş */ }
    }
    p.note = msg('photo.holdHint');
    this.bump();
    return 'hint';
  }
  endPhoto() {
    if (!this.ui.photo) return;
    this.clearPhotoShot();
    this.ui.photo = null;
    this.pauseReasons.delete('photo');
    if (this.renderer) { this.renderer.previewHour = null; this.renderer.setLabelsHidden(false); }
    this.acc = 0;
    this.bump();
  }
  /** Günün Rotası sonucunu paylaş: sistem paylaşımı → pano → metni göster. Kişisel veri ve URL içermez. */
  async shareDaily(): Promise<{ how: 'shared' | 'copied' | 'cancel' | 'failed'; text: string }> {
    const m = this.ui.modal, d = this.ui.daily;
    if (m?.kind !== 'daily-result') return { how: 'failed', text: '' };
    const text = dailyShareText({ key: d?.key ?? this.dailyInfo().key, result: m.result, streak: m.streak, record: m.record });
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ text });
        this.services.analytics.track('daily_shared', { how: 'share' });
        return { how: 'shared', text };
      }
    } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') return { how: 'cancel', text };
    }
    try {
      await navigator.clipboard.writeText(text);
      this.services.analytics.track('daily_shared', { how: 'clipboard' });
      return { how: 'copied', text };
    } catch {
      return { how: 'failed', text };
    }
  }
  openCollection(focus: ProductId | null = null) {
    this.ui.collectionFocus = focus;
    this.setOverlay('collection');
  }
  // dekor aracı
  startDecor(item: string | null) {
    this.setMode('build');
    this.ui.buildTab = 'decor';
    this.setTool({ kind: 'decor', item, rot: 0, selected: null, moving: false, note: null });
  }
  // 3.33 · tarla aracı
  startField(crop: CropId | null) {
    this.setMode('build');
    this.ui.buildTab = 'farm';
    this.setTool({ kind: 'field', crop, at: null, selected: null, note: null });
  }
  private fieldBlock = (x: number, y: number) => tileBlockReason(this.sim, x, y);
  /** Önizleme sebebi (yol bitişiği yalnız uyarı: tarla yolsuz da büyür ama hasat bekler). */
  fieldPreviewReason() {
    const tool = this.ui.tool;
    if (tool?.kind !== 'field' || !tool.crop || !tool.at) return null;
    return fieldPlaceReason(this.sim, tool.crop, tool.at.x, tool.at.y, this.fieldBlock);
  }
  private fieldTap(t: Point) {
    const tool = this.ui.tool;
    if (tool?.kind !== 'field') return;
    tool.note = null;
    const hit = fieldAt(this.sim, t.x, t.y);
    if (hit) { tool.selected = hit.id; tool.at = null; this.sfx('tap'); }
    else if (tool.crop) {
      const n = this.sim.map.size;
      tool.at = { x: Math.max(0, Math.min(n - FIELD_SIZE, t.x - 1)), y: Math.max(0, Math.min(n - FIELD_SIZE, t.y - 1)) };
      tool.selected = null; this.sfx('tap');
    } else tool.selected = null;
    this.refreshFieldMarks();
    this.bump();
  }
  fieldAction(a: 'plant' | 'remove' | 'deselect' | 'crop', crop?: CropId) {
    const tool = this.ui.tool;
    if (tool?.kind !== 'field') return;
    tool.note = null;
    if (a === 'crop' && crop) { tool.crop = crop; tool.selected = null; }
    else if (a === 'plant' && tool.crop && tool.at) {
      const r = plantField(this.sim, tool.crop, tool.at.x, tool.at.y, this.fieldBlock);
      if (!r.ok) tool.note = r.reason ?? null;
      else { tool.at = null; tool.selected = r.id ?? null; this.sfx('build'); this.haptic('light'); this.scheduleSave(true); }
    } else if (a === 'remove' && tool.selected) { removeField(this.sim, tool.selected); tool.selected = null; this.scheduleSave(true); }
    else { tool.selected = null; tool.at = null; }
    this.refreshFieldMarks();
    this.bump();
  }
  private refreshFieldMarks() {
    const tool = this.ui.tool;
    if (!this.renderer) return;
    if (tool?.kind !== 'field') { this.renderer.setMarks(null); return; }
    const marks: { x: number; y: number; color: number; s?: number; h?: number }[] = [];
    if (tool.at && tool.crop) {
      for (let dy = 0; dy < FIELD_SIZE; dy++) for (let dx = 0; dx < FIELD_SIZE; dx++) {
        const x = tool.at.x + dx, y = tool.at.y + dy;
        const bad = !!fieldAt(this.sim, x, y) || !!this.fieldBlock(x, y);
        marks.push({ x, y, color: bad ? 0xe0483c : 0x3cc46a, s: 0.92, h: 0.04 });
      }
    } else if (tool.selected) {
      const f = this.sim.state.fields?.find((q) => q.id === tool.selected);
      if (f) for (let dy = 0; dy < FIELD_SIZE; dy++) for (let dx = 0; dx < FIELD_SIZE; dx++) marks.push({ x: f.x + dx, y: f.y + dy, color: 0xffc531, s: 0.95, h: 0.04 });
    }
    this.renderer.setMarks(marks.length ? marks : null);
  }
  private decorTap(t: Point) {
    const tool = this.ui.tool;
    if (tool?.kind !== 'decor') return;
    tool.note = null;
    if (tool.moving && tool.selected) {
      const r = moveDecor(this.cos, tool.selected, t.x, t.y);
      if (!r.ok) tool.note = r.reason ?? null;
      else { tool.moving = false; this.sfx('build'); }
    } else {
      const hit = decorAt(this.sim, t.x, t.y);
      if (hit) { tool.selected = hit.id; this.sfx('tap'); }
      else if (tool.item) {
        const r = placeDecor(this.cos, tool.item, t.x, t.y, tool.rot);
        if (!r.ok) tool.note = r.reason ?? null;
        else { tool.selected = null; this.sfx('build'); this.haptic('light'); }
      } else tool.selected = null;
    }
    this.refreshDecorMarks();
    this.bump();
  }
  decorAction(a: 'move' | 'rotate' | 'remove' | 'deselect') {
    const tool = this.ui.tool;
    if (tool?.kind !== 'decor' || !tool.selected) return;
    if (a === 'move') tool.moving = !tool.moving;
    else if (a === 'rotate') rotateDecor(this.cos, tool.selected);
    else if (a === 'remove') { removeDecor(this.cos, tool.selected); tool.selected = null; tool.moving = false; }
    else { tool.selected = null; tool.moving = false; }
    this.refreshDecorMarks();
    this.bump();
  }
  private refreshDecorMarks() {
    const tool = this.ui.tool;
    if (!this.renderer) return;
    if (tool?.kind !== 'decor' || !tool.selected) { this.renderer.setMarks(null); return; }
    const d = this.sim.state.looks.decor.find((q) => q.id === tool.selected);
    if (!d) { this.renderer.setMarks(null); return; }
    const size = d.item === 'med_plaza' ? 2 : 1;
    const marks: { x: number; y: number; color: number; s?: number }[] = [];
    for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) marks.push({ x: d.x + dx, y: d.y + dy, color: tool.moving ? 0x58b7e8 : 0xffc531, s: 0.95 });
    this.renderer.setMarks(marks);
  }
  private bindCosmetics() {
    const r = this.renderer;
    if (!r) return;
    r.lookOf = (b) => renderLook(this.cos, b);
    r.liveryOf = (id) => renderLivery(this.cos, id);
    r.decorList = () => this.sim.state.looks?.decor ?? [];
    r.decorAllowed = (item) => decorAllowed(item, this.cos.has);
    r.refreshLooks();
  }

  // ------------------------------------------------------------------ abonelik
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getVersion = () => this.version;
  bump() {
    this.version++;
    this.listeners.forEach((f) => f());
  }

  // ------------------------------------------------------------------ açılış
  /** 2.8: açılış aşaması dinleyicisi (App açılış ekranında aşamayı gösterir) */
  onBootPhase: ((p: UIState['bootPhase']) => void) | null = null;
  setBootPhase(p: UIState['bootPhase']) { this.ui.bootPhase = p; this.onBootPhase?.(p); }

  boot() {
    this.bootPromise ??= this.doBoot();
    return this.bootPromise;
  }

  private async doBoot() {
    const s = this.services;
    this.setBootPhase('settings');
    try {
      this.settings = await s.settings.load();
    } catch (e) {
      // Depo okunamazsa (gizli sekme, engellenmiş site verisi) varsayılan ayarlarla açılır
      this.noteError(e);
      this.settings = s.settings.value;
    }
    setLang(this.settings.lang);
    this.audio.setVolumes(this.settings.musicVolume, this.settings.sfxVolume, this.settings.ambienceVolume ?? 0.6);
    s.analytics.consent = this.settings.analyticsConsent;
    s.crash.consent = this.settings.analyticsConsent;
    try {
      const errs = await s.kv.get('cd.errors');
      if (errs) this.errorLog = (JSON.parse(errs) as { t: string; m: string }[]).slice(-30);
    } catch {
      /* boş kayıt */
    }
    try {
      const raw = await s.kv.get('cd.adpolicy');
      if (raw) this.policy = { ...initialPolicyState(), ...JSON.parse(raw) };
    } catch {
      /* varsayılan politika durumu */
    }
    this.setBootPhase('save-info');
    // 3.2: menü, kayıt listesi okunduktan SONRA açılır; okuma hatası "kayıt yok" sayılmaz
    await this.refreshSlots();
    await this.loadDailyRecords();
    this.setBootPhase('menu');
    this.ui.screen = 'menu';
    this.bump();
    // Mağaza ve haklar oyunu bekletmez; arka planda uzlaştırılır
    void (async () => {
      try {
        await s.purchases.init();
      } catch {
        /* mağaza başlatılamadı */
      }
      s.entitlements.onChange(() => this.onEntitlementsChanged());
      await s.entitlements.init().catch(() => undefined);
    })();
    // Rıza → reklam SDK'sı. İlk açılışta reklam gösterilmez; yalnızca hazırlanır.
    void (async () => {
      const consent = await s.consent.init();
      if (s.ads instanceof MockAdService) s.ads.presenter = { present: (kind, seconds) => this.presentMockAd(kind, seconds) };
      s.ads.onReadyChange(() => {
        this.ui.adsReady = s.ads.isRewardedReady();
        this.bump();
      });
      await s.ads.init(consent.canRequestAds).catch(() => undefined);
      this.ui.adsReady = s.ads.isRewardedReady();
      this.bump();
    })();
  }

  private onEntitlementsChanged() {
    // iade/iptal edilen kozmetik seçiliyse ücretsiz varsayılana dön (seçim kayıtta kalır; hak geri gelirse yeniden görünür)
    const eff = this.appearance();
    this.renderer?.applyAppearance(eff);
    this.renderer?.refreshLooks();
    this.bump();
  }

  /** Mağaza ve reklam bu sürümde var mı? (PC sürümünde yok) */
  get commerceEnabled() {
    return !isDesktopApp;
  }

  appearance(): Appearance {
    return effectiveAppearance(this.settings.appearance, (e) => this.services.entitlements.has(e));
  }

  // ------------------------------------------------------------------ yaşam döngüsü
  mount(container: HTMLElement) {
    this.container = container;
    this.createRenderer();
    this.unbindLifecycle = bindLifecycle({
      onBackground: () => this.onBackground(),
      onForeground: () => this.onForeground(),
      onBack: () => this.back(),
    });
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('pointerdown', this.onAnyPointer, { capture: true });
    window.addEventListener('error', this.onWindowError);
    window.addEventListener('unhandledrejection', this.onRejection);
    // Yön: tek kaynak görünen alanın ölçümü (CSS medya sorgusu ile çelişki olmasın diye)
    this.unbindViewport = viewport.subscribe(() => this.onViewport());
    this.onViewport();
    this.setBootPhase('mounted');
    this.start();
  }

  private createRenderer() {
    if (!this.container) return;
    const q = this.qualityProfile();
    this.renderer = new GameRenderer(
      this.container,
      this.sim,
      {
        onOperationStation: (station) => this.operationsStation(station),
        onPick: (p) => !cityInteractionBlocked(this.ui) && !this.ui.photo && (p?.type === 'ped' ? this.showPed(Number(p.id)) : p?.type === 'object' ? this.showObject(p.id) : (this.ui.pedCard = null, this.setObjCard(null), this.select(p))),
        onBuildTile: (t) => { if (!cityInteractionBlocked(this.ui)) this.buildTileChanged(t); },
        onToolTap: (t) => { if (!cityInteractionBlocked(this.ui)) this.toolTap(t); },
        onCancel: () => this.back(),
        onInteract: () => (this.lastInteract = performance.now()),
        onContextLost: () => this.onContextLost(),
        onContextRestored: () => this.onContextRestored(),
      },
      { quality: q, appearance: this.settings ? this.appearance() : effectiveAppearance({ livery: 'standard', facade: 'standard', logo: 'box', showFounderBadge: false }, () => false), reducedMotion: this.settings?.reducedMotion ?? false, ambient: this.settings?.cityLife ?? true, lowFx: this.settings?.effects === 'reduced', weather: this.settings?.weather ?? true, dayNight: this.settings?.dayNight ?? true },
    );
    this.renderer.setAttract(this.ui.screen !== 'game');
    if(this.ui.operations)this.renderer.setOperations({id:this.ui.operations.id,view:this.ui.operations.view==='air'?'air':'warehouse'});
    this.renderer.applyDecorEdits(this.sim.state.cityEdits); // 3.11
    this.bindCosmetics();
    this.applyToolToRenderer(); // inşa aracı, trafik ve hat katmanları
    this.captureCamStart();
  }

  /** Kalite profili + ayrıntılı grafik ayarları (gölge, efekt, sivil yoğunluğu) */
  private qualityProfile() {
    const st = this.settings;
    const base = QUALITY[st?.quality ?? 'medium'];
    const q = { ...base, ambient: { ...base.ambient } };
    if (st?.shadows === 'off') { q.shadows = 'off'; q.shadowMapSize = 0; }
    if (st?.effects === 'reduced') q.particles = 0;
    if (st?.crowd === 'low') q.ambient = { cars: Math.ceil(q.ambient.cars / 2), peds: Math.ceil(q.ambient.peds / 2), smoke: Math.ceil(q.ambient.smoke / 2) };
    return q;
  }

  /** Kalite profili değişince renderer yeniden kurulur (kenar yumuşatma bağlamla birlikte seçilir). */
  private rebuildRenderer() {
    this.renderer?.dispose();
    this.renderer = null;
    this.createRenderer();
    (this.renderer as GameRenderer | null)?.setSelection(this.ui.selection);
  }

  private unbindViewport: (() => void) | null = null;

  /** Görünüm alanı değişti: renderer yeniden ölçülür; telefon dikeydeyse öneri gösterilir. */
  private onViewport() {
    const v = viewport.info;
    this.renderer?.requestResize();
    const prompt = v.phone && v.orientation === 'portrait' && !this.ui.portraitAccepted;
    if (prompt !== this.ui.orientationPrompt) {
      this.ui.orientationPrompt = prompt;
      // Öneri ekranı açıkken oyun zamanı işlemez; yataya dönünce kaldığı yerden devam eder
      if (prompt) this.pauseReasons.add('orientation');
      else this.pauseReasons.delete('orientation');
      this.bump();
    }
  }

  /** Oyuncu dikeyde oynamayı seçti (ör. telefonun döndürme kilidi açık veya uygulama dönmüyor). */
  continuePortrait() {
    this.ui.portraitAccepted = true;
    this.ui.orientationPrompt = false;
    this.pauseReasons.delete('orientation');
    this.bump();
  }

  /**
   * Hata kaydı: kullanıcı sürümünde tanılama paneli kapalıdır, ancak son hatalar cihazda saklanır
   * (Ayarlar → Hata kaydı: kopyala/temizle). Kişisel veri içermez; yalnızca hata metni ve zaman.
   */
  errorLog: { t: string; m: string }[] = [];
  private lastDropSfx = 0;
  private errorSaveTimer = 0;
  noteError(e: unknown) {
    const m = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    this.ui.lastError = m.slice(0, 300);
    console.warn('[cargo-district]', m);
    this.errorLog.push({ t: new Date().toISOString(), m: `${m.slice(0, 300)} · ${this.ui.screen}/${this.ui.mode}` });
    this.services.crash?.report(e, this.ui.screen); // yalnızca DSN + izin varsa uzağa gider
    if (this.errorLog.length > 30) this.errorLog = this.errorLog.slice(-30);
    clearTimeout(this.errorSaveTimer);
    this.errorSaveTimer = window.setTimeout(() => {
      void this.services.kv.set('cd.errors', JSON.stringify(this.errorLog)).catch(() => undefined);
    }, 500);
  }
  clearErrorLog() {
    this.errorLog = [];
    void this.services.kv.set('cd.errors', '[]').catch(() => undefined);
    this.bump();
  }
  private onWindowError = (e: ErrorEvent) => this.noteError(e.error ?? e.message);
  private onRejection = (e: PromiseRejectionEvent) => this.noteError(e.reason);

  /** WebGL bağlamı kaybolduğunda (bellek baskısı, döndürme, arka plan) renderer baştan kurulur. */
  private gfxTimer = 0;
  onContextLost() {
    this.ui.gfxLost = true;
    this.noteError(`webglcontextlost (${document.visibilityState})`);
    // grafik bağlamı kaybı oyun durumunu etkilemez; yine de kayıt hemen alınır (güvenlik)
    if (this.ui.screen === 'game') void this.saveNow();
    // Tarayıcı bağlamı geri vermezse kısa süre sonra yeni bağlamla yeniden kurmayı dene (tek sefer)
    clearTimeout(this.gfxTimer);
    this.gfxTimer = window.setTimeout(() => {
      if (this.ui.gfxLost && document.visibilityState === 'visible') this.onContextRestored();
    }, 2000);
    this.bump();
  }
  onContextRestored() {
    clearTimeout(this.gfxTimer);
    this.ui.gfxLost = false;
    try {
      this.rebuildRenderer();
      this.ui.gfxFailed = false;
    } catch (e) {
      // 2.8: yeniden kurulamadıysa sessiz siyah ekran yerine açık durum + yeniden yükleme (kayıt onContextLost'ta alındı)
      this.noteError(e);
      this.ui.gfxFailed = true;
    }
    this.bump();
  }

  unmount() {
    this.stop();
    this.unbindViewport?.();
    this.unbindViewport = null;
    this.unbindLifecycle?.();
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('pointerdown', this.onAnyPointer, { capture: true });
    window.removeEventListener('error', this.onWindowError);
    window.removeEventListener('unhandledrejection', this.onRejection);
    this.renderer?.dispose();
    this.renderer = null;
    this.audio.dispose();
  }

  private start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.lastRender = 0;
    this.raf = requestAnimationFrame(this.frame);
  }
  private stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private onAnyPointer = () => {
    this.audio.unlock();
    this.lastInteract = performance.now();
  };

  private onBackground() {
    // Kapanışa güvenilmez: arka plana geçişte kaydet, çizimi ve sesi durdur
    if (this.ui.screen === 'game') {
      void this.saveNow();
      if (!this.ui.paused) {
        this.ui.paused = true;
        if (this.ui.overlay === 'none' && !this.ui.modal) this.ui.overlay = 'pause';
      }
    }
    this.pauseReasons.add('background');
    this.audio.suspend('background');
    void this.persistPolicy();
    this.stop();
    this.bump();
  }

  private onForeground() {
    this.pauseReasons.delete('background');
    this.audio.resume('background');
    // Birikmiş kare süresi atılır: simülasyon arka planda geçen süre kadar sıçramaz
    this.acc = 0;
    this.start();
    if (this.ui.screen === 'game') this.checkReturn();
    // 2.8: arka planda kaybolan grafik bağlamı ön plana dönüşte geri gelmediyse yeniden kurmayı dene
    if (this.ui.gfxLost) { clearTimeout(this.gfxTimer); this.gfxTimer = window.setTimeout(() => { if (this.ui.gfxLost) this.onContextRestored(); }, 600); }
    void this.services.entitlements.reconcile().catch(() => undefined);
    this.bump();
  }

  /** Android geri tuşu ve ESC. true: olay tüketildi. */
  back(): boolean {
    const u = this.ui;
    if (u.mockAd) return true;
    if (u.photo) { if (u.photo.shot) this.discardPhoto(); else this.endPhoto(); return true; }
    if (u.modal) {
      if (u.modal.kind === 'bankrupt') return true;
      this.closeModal();
      return true;
    }
    if (u.overlay === 'settings' || u.overlay === 'store' || u.overlay === 'privacy') {
      this.setOverlay(u.screen === 'game' ? 'pause' : 'none');
      return true;
    }
    if (u.overlay === 'pause') {
      this.resumeFromPause();
      return true;
    }
    if(u.operations){this.closeOperations();return true;}
    if (u.screen !== 'game') return false; // ana menüde: uygulamayı simge durumuna küçült
    if (u.mode === 'build') {
      if (u.tool) this.setTool(null);
      else this.setMode('select');
      return true;
    }
    if (u.cards.length) {
      this.dismissCard(u.cards[0].id, false);
      return true;
    }
    if (u.selection) {
      this.select(null);
      return true;
    }
    if (u.panel !== 'none') {
      this.setPanel(u.panel);
      return true;
    }
    this.openPause();
    return true;
  }

  private onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    if (e.code === 'Escape') this.back();
    if (e.code === 'Space' && !cityInteractionBlocked(this.ui)) {
      e.preventDefault();
      this.togglePause();
    }
  };

  get simRunning() {
    return this.ui.screen === 'game' && !this.ui.paused && this.pauseReasons.size === 0 && this.ui.overlay === 'none' && !this.ui.mockAd && !this.sim.state.bankrupt;
  }

  private frame = (now: number) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);
    const rawDt = (now - this.last) / 1000;
    this.last = now;
    const dt = Math.min(0.1, Math.max(0, rawDt)); // uzun duraklama sonrası sıçrama yok
    if (this.simRunning) {
      this.acc += dt * this.ui.speed;
      let steps = 0;
      while (this.acc >= SIM_DT && steps < 60) {
        this.sim.step(SIM_DT);
        this.acc -= SIM_DT;
        steps++;
      }
      if (steps >= 60) this.acc = 0; // çok yavaş cihazda birikmeyi bırak
    }
    this.trackActivePlay(dt);
    // kare hızı hedefi: simülasyondan bağımsız olarak çizimi sınırla
    const minFrame = this.settings?.fps === 60 ? 0 : 1000 / 31;
    const shouldRender = now - this.lastRender >= minFrame;
    if (shouldRender && this.renderer) {
      const rdt = this.lastRender ? Math.min(0.1, (now - this.lastRender) / 1000) : dt;
      this.lastRender = now;
      // şehir hayatı simülasyonla birlikte durur; hızlandırmada en fazla 2 kat
      this.renderer.ambientRate = this.simRunning ? Math.min(this.ui.speed, 2) : 0;
      this.renderer.render(Math.min(1, this.acc / SIM_DT), rdt);
      this.audio.setTraffic(this.ui.screen === 'game' ? this.renderer.movingVehicles() : 0);
      // 3.0 çevre sesi kameranın baktığı yere göre (depo içi açıkken şehir çevresi kısılır)
      { const sc = this.ui.screen === 'game' && !this.ui.operations ? this.renderer.soundscape() : { sea: 0, green: 0, near: 0, night: 0 };
        this.audio.setScene(sc.sea, sc.green, sc.night, sc.near); }
      if (this.ui.screen === 'game' && this.simRunning) this.audio.construction(this.constructionLoudness());
      const operation=this.ui.operations;
      this.audio.warehouse(!!operation&&operation.view==='warehouse'&&this.simRunning&&this.sim.state.vehicles.some(v=>v.targetBuildingId===operation.id&&!v.waitingForDock&&(v.state==='loading'||v.state==='unloading')));
    }
    // v2.0 şehir haberleri: yalnızca oyun akarken; kamera dışı kaynak yok; inşa önizlemesi/pencere açıkken yeni balon yok
    if (this.ui.screen === 'game' && this.simRunning && this.renderer && this.settings?.cityNews !== false) {
      const r = this.renderer;
      this.news.tick(this.sim, dt, {
        onScreen: (x, z) => r.isOnScreen(x, z),
        max: window.innerWidth >= 1000 && window.innerHeight >= 600 ? 3 : 2,
        blocked: this.newsBlocked(),
        selected: this.ui.selection?.type === 'building' ? this.ui.selection.id : null,
        hour: gameHour(this.sim.state.time),
      });
    }
    // 3.10 hoş geldin etkinliği: sakinler sırayla uğrar (oyun katmanı; simülasyon adımına girmez)
    if (this.ui.screen === 'game' && this.simRunning) this.tickResidents();
    const ev = this.sim.drainEvents();
    if (ev.money.length) this.renderer?.showMoney(ev.money);
    for (const n of ev.notifications) this.pushToast(n);
    for (const g of ev.game) this.onGameEvent(g);
    if (this.ui.following && !this.renderer?.isFollowing) this.ui.following = null;
    if (this.ui.screen === 'game') {
      this.updateTutorial();
      this.orderTimer -= dt;
      if (this.ui.daily) this.tickDaily();
      else if (this.orderTimer <= 0) { this.orderTimer = 5; this.applyWeekTheme(); if (refreshOrders(this.sim, this.todayKey())) { this.dirty = true; this.bump(); } }
      this.autosaveTimer += dt;
      if (!this.pauseReasons.has('background')) this.playMs += dt * 1000;
      // 3.2: değişiklik varsa ≈45 sn'de bir (simülasyon akıyorsa durum değişiyordur; duraklatmada yalnız işlem yapıldıysa)
      if (this.autosaveTimer > 45 && (this.simRunning || this.dirty)) {
        this.autosaveTimer = 0;
        void this.saveNow();
      }
    }
    this.uiTimer -= dt;
    if (this.uiTimer <= 0 || ev.notifications.length || ev.money.length || ev.game.length) {
      this.uiTimer = 0.2;
      this.bump();
    }
  };

  private trackActivePlay(dt: number) {
    const recentInput = performance.now() - this.lastInteract < 20_000;
    if (this.ui.screen === 'game' && !this.pauseReasons.has('background') && !this.ui.mockAd && (this.simRunning || recentInput)) {
      this.activeAcc += dt;
      if (this.activeAcc >= 1) {
        this.policy = addActive(this.policy, this.activeAcc);
        this.activeAcc = 0;
      }
    }
    this.policySaveTimer += dt;
    if (this.policySaveTimer > 30) {
      this.policySaveTimer = 0;
      void this.persistPolicy();
    }
  }

  private async persistPolicy() {
    try {
      await this.services.kv.set('cd.adpolicy', JSON.stringify(this.policy));
    } catch {
      /* yok say */
    }
  }

  // ------------------------------------------------------------------ olaylar
  private onGameEvent(e: GameEvent) {
    const a = this.services.analytics;
    const p = this.sim.state.progress;
    switch (e.type) {
      case 'contract_accepted':
        if (this.sim.state.contracts.filter((c) => c.acceptedAt !== null).length === 1) a.track('first_contract_accepted', { t: Math.round(this.sim.state.time) });
        this.sfx('confirm');
        break;
      case 'contract_assigned':
        this.sfx('confirm');
        break;
      case 'contract_completed': {
        this.renderer?.deliveryBurst(e.x, e.y);
        this.sfx('cash');
        this.haptic('light');
        if (p.totalDeliveries === 1) a.track('first_delivery_completed', { sim_seconds: Math.round(p.firstDeliveryAt ?? 0) });
        this.scheduleSave();
        // tamamlanan sözleşmenin bildirimine isteğe bağlı sponsor bonusu eylemi eklenir
        const c = this.sim.contract(e.id);
        const toast = this.ui.toasts.find((x) => x.key === `done-${e.id}`);
        if (this.commerceEnabled && c && toast && canClaimSponsor(this.sim, c).ok) {
          toast.action = { label: msg('sponsor.toastAction', { amount: sponsorAmount(c) }), run: () => this.openRewarded('sponsor_bonus', c.id) };
        }
        break;
      }
      case 'contract_failed':
        a.track('contract_failed', { day: this.sim.state.day });
        this.sfx('error');
        this.haptic('warning');
        this.scheduleSave();
        break;
      case 'vehicle_purchased':
        a.track('vehicle_purchased', { type: e.vehicleType, level: p.level });
        this.sfx('build');
        this.scheduleSave(true);
        break;
      case 'vehicle_sold':
      case 'depot_upgraded':
        this.sfx('build');
        this.scheduleSave(true);
        break;
      case 'unloaded': {
        // ürün simgesi araçtan binaya süzülür (birleşik: her boşaltma bir kez)
        const v = this.sim.vehicle(e.vehicleId);
        const b = this.sim.building(e.buildingId);
        if (v && b && this.renderer) {
          const text = e.product === 'materials' ? tm(msg('fx.materials', { n: e.amount })) : `+${e.amount}`;
          this.renderer.flyCargo({ x: v.pos.x + 0.5, y: v.pos.y + 0.5 }, { x: b.x + b.w / 2, y: b.y + b.h / 2 }, PRODUCTS[e.product].color, text);
          // ölçülü teslimat sesi: yalnızca ekrandaki boşaltmalarda ve en sık 1,5 sn'de bir (yoğun anlarda ses yığılmaz)
          const now = performance.now();
          if (now - this.lastDropSfx > 1500 && this.renderer.isOnScreen(b.x + b.w / 2, b.y + b.h / 2)) {
            this.lastDropSfx = now;
            this.sfx('drop');
          }
        }
        if (e.internal) this.scheduleSave();
        break;
      }
      case 'backhaul_sold': {
        a.playtest.finishBackhaul('completed');
        // dönüş yükü depoda satıldı: gelir simgesi (efekt yalnızca görsel; para simülasyonda bir kez yazıldı)
        const v = this.sim.vehicle(e.vehicleId);
        if (v && this.renderer) this.renderer.flyCargo({ x: v.pos.x, y: v.pos.y }, { x: v.pos.x, y: v.pos.y - 1 }, '#9aa3a8', `♻ +$${Math.round(e.income)}`);
        this.scheduleSave();
        break;
      }
      case 'backhaul_cancelled': a.playtest.finishBackhaul('cancelled'); break;
      case 'identity': {
        a.track('district_identity', { district: e.district, identity: e.identity ?? 'none' });
        if (e.identity) { this.sfx('level'); this.haptic('success'); }
        this.scheduleSave(true);
        break;
      }
      case 'resident_thanks': {
        const name = msg(`resident.${e.resident}.name`);
        this.info('success', msg('resident.thanks', { name, line: msg(`resident.${e.resident}.thanks`) }));
        this.sfx('level');
        break;
      }
      case 'freeplay_tier':
        a.track('freeplay_tier', { id: e.id });
        this.sfx('level');
        this.scheduleSave(true);
        break;
      case 'construction_started':
        a.track('construction_started', { level: p.level });
        this.scheduleSave(true);
        break;
      case 'construction_completed': {
        a.track('construction_completed', { kind: e.kind, minutes: Math.round(this.activeAcc / 60) });
        const b = this.sim.building(e.id);
        if (b) this.renderer?.deliveryBurst(b.x + b.w / 2, b.y + b.h / 2);
        this.sfx('level');
        this.haptic('success');
        const bt = this.sim.state.buildTutorial;
        if (bt.active && BUILD_TUTORIAL_STEPS[bt.step] === 'wait') this.advanceBuildTutorial();
        this.scheduleSave(true);
        break;
      }
      case 'bridge_opened': {
        const b = bridgeOf(this.sim);
        if (b) this.renderer?.deliveryBurst(b.x + 0.5, b.y + 0.5);
        this.sfx('level');
        this.haptic('success');
        this.scheduleSave(true);
        break;
      }
      case 'house_level': {
        a.track('house_level', { level: e.level, up: e.up });
        const b = this.sim.building(e.id);
        if (b && e.up) this.renderer?.deliveryBurst(b.x + b.w / 2, b.y + b.h / 2);
        if (e.up) { this.sfx('level'); this.haptic('success'); }
        this.scheduleSave(true);
        break;
      }
      case 'fire':
        a.track('fire_event', { covered: e.covered });
        this.sfx('error');
        this.haptic('warning');
        this.scheduleSave(true);
        break;
      case 'chapter_done': {
        a.track('chapter_completed', { chapter: e.id, minutes: Math.round(this.activeAcc / 60) });
        const pl = e.id === 'ch2' ? this.sim.state.buildings.find((b) => b.kind === 'plaza') : undefined;
        if (pl) { this.renderer?.deliveryBurst(pl.x + 1, pl.y + 1); this.renderer?.setBeacon(pl.x + 1, pl.y + 1, 8); }
        this.sfx('level');
        this.haptic('success');
        this.scheduleSave(true);
        break;
      }
      case 'chapter_task':
        a.track('chapter_task', { task: e.id, minutes: Math.round(this.activeAcc / 60) });
        this.sfx('cash');
        this.scheduleSave(true);
        break;
      case 'road_built':
        if (!this.sim.state.progress.firstRoadAt) {
          this.sim.state.progress.firstRoadAt = this.sim.state.time;
          a.track('first_road_built', { sim_seconds: Math.round(this.sim.state.time) });
        }
        this.scheduleSave(true);
        break;
      case 'road_removed':
      case 'land_bought':
        this.scheduleSave(true);
        break;
      case 'depot_built':
        a.track('depot_built', { level: p.level });
        this.sfx('build');
        this.haptic('medium');
        this.scheduleSave(true);
        break;
      case 'goal_completed':
        a.track('goal_completed', { goal: e.id });
        this.pushCard({ kind: 'goal', goal: e.id });
        this.scheduleSave();
        break;
      case 'business_grew': {
        a.track('business_grew', { growth: e.growth, minutes: Math.round(this.activeAcc / 60), day: this.sim.state.day });
        const b = this.sim.building(e.id);
        if (b) this.renderer?.deliveryBurst(b.x + b.w / 2, b.y + b.h / 2);
        this.pushCard({ kind: 'growth', buildingId: e.id, growth: e.growth });
        this.sfx('level');
        this.haptic('success');
        this.scheduleSave(true);
        break;
      }
      case 'level_up':
        a.track('level_up', { level: e.level });
        this.pushCard({ kind: 'level', level: e.level });
        this.sfx('level');
        this.haptic('success');
        this.scheduleSave();
        break;
      case 'day_end':
        a.track('day_end', { day: e.summary.day, net: e.summary.net, deliveries: e.summary.deliveries });
        this.pushCard({ kind: 'day', summary: e.summary });
        this.scheduleSave();
        {
          // 3.6: eksi nakit uyarısına "Banka" kısayolu
          const neg = this.ui.toasts.find((x) => x.key === 'neg-cash');
          if (neg) neg.action = { label: msg('loan.toastAction'), run: () => this.openCompany('finance') };
        }
        break;
      case 'loan_rescue':
        a.track('loan_rescue', { day: this.sim.state.day });
        this.sfx('error');
        this.scheduleSave(true);
        break;
      case 'bankrupt':
        this.ui.modal = { kind: 'bankrupt' };
        break;
    }
  }

  sfx(s: Sfx) {
    this.audio.play(s);
  }
  haptic(k: HapticKind) {
    haptic(k, this.settings?.haptics ?? false);
  }

  // ------------------------------------------------------------------ bildirimler ve kartlar
  pushToast(n: GameNotification) {
    // hedef ve seviye için ayrı kart gösterilir; aynı olay iki kez ekranı kaplamasın
    if (n.key.startsWith('goal-') || n.key.startsWith('lvl-')) return;
    // yoğun teslimatlar tek bildirimde birleşir (ekranı kaplamasın)
    if (n.text.k === 'n.delivered' || n.text.k === 'n.deliveredEarly' || n.text.k === 'n.batchDelivered') {
      const prev = this.ui.toasts.find((x) => (x.text.k === 'n.delivered' || x.text.k === 'n.deliveredEarly' || x.text.k === 'n.batchDelivered') && !x.action);
      if (prev && prev.key !== n.key) {
        const cnt = (k: Msg) => (k.k === 'n.batchDelivered' ? Number(k.p?.n ?? 1) : 1);
        const amt = (k: Msg) => Number(k.p?.amount ?? 0);
        n = { ...n, key: 'batch-delivered', text: msg('n.batchDelivered', { n: cnt(prev.text) + cnt(n.text), amount: amt(prev.text) + amt(n.text) }) };
        clearTimeout(this.toastTimers.get(prev.id));
        this.ui.toasts = this.ui.toasts.filter((x) => x.id !== prev.id);
      }
    }
    const list = this.ui.toasts.filter((x) => x.key !== n.key);
    const toast: Toast = { ...n };
    // sorun bildirimlerine çözüm: ilgili ekrana götürür (satın alma yapmaz)
    if (n.key.startsWith('full-')) {
      const id = n.key.slice(5);
      toast.action = { label: msg('issue.inspectDepot'), run: () => this.selectAndFocus({ type: 'building', id }) };
    } else if (n.key.startsWith('line-nr-') || n.key.startsWith('line-ms-')) {
      toast.action = { label: msg('lines.tab'), run: () => { this.ui.panel = 'fleet'; this.setFleetTab('lines'); } };
    }
    list.push(toast);
    // 3.34: bildirim kutusuna da yazılır; ekranda dikeyde 1, yatayda en çok 2 bildirim
    const box = this.ui.inbox;
    box.list = [toast, ...box.list.filter((x) => x.key !== toast.key || x.text.k !== toast.text.k)].slice(0, 30);
    if (!box.open) box.unread = Math.min(99, box.unread + 1);
    const maxToasts = typeof window !== 'undefined' && window.innerHeight > window.innerWidth ? 1 : 2;
    while (list.length > maxToasts) {
      const old = list.shift()!;
      clearTimeout(this.toastTimers.get(old.id));
    }
    this.ui.toasts = list;
    const timer = window.setTimeout(() => this.dismissToast(n.id), n.kind === 'error' ? 6000 : n.kind === 'success' ? 7000 : 4000);
    this.toastTimers.set(n.id, timer);
  }
  toggleInbox(open = !this.ui.inbox.open) {
    this.ui.inbox.open = open;
    if (open) { this.ui.inbox.unread = 0; this.ui.toasts = []; }
    this.sfx('tap');
    this.bump();
  }
  dismissToast(id: number) {
    this.ui.toasts = this.ui.toasts.filter((n) => n.id !== id);
    clearTimeout(this.toastTimers.get(id));
    this.toastTimers.delete(id);
    this.bump();
  }
  private info(kind: GameNotification['kind'], text: Msg) {
    this.pushToast({ id: 100000 + this.seq++, kind, text, key: text.k + JSON.stringify(text.p ?? {}), time: this.sim.state.time });
    this.bump();
  }
  private report(r: Check) {
    if (!r.ok) {
      this.info('error', r.reason);
      this.sfx('error');
    }
    this.bump();
    return r;
  }

  private pushCard(c: DistributiveOmit<EventCard, 'id'>) {
    // kartlar birikmez: aynı türden eskisinin yerine geçer, en fazla 2 kart
    const card = { ...c, id: this.seq++ } as EventCard;
    this.ui.cards = [...this.ui.cards.filter((x) => x.kind !== card.kind), card].slice(-2);
    if (card.kind === 'day') window.setTimeout(() => this.ui.cards.some((x) => x.id === card.id) && this.dismissCard(card.id, false), 25_000);
  }

  // ------------------------------------------------------------------ 3.10 sakinler
  private tickResidents() {
    const st = tickWelcome(this.sim);
    if (!st) return;
    if (st.kind === 'visit') {
      // Sims dersi: karar kartı açıkken zaman durur
      this.pushCard({ kind: 'resident', resident: st.resident, contractId: st.contractId });
      this.pauseReasons.add('resident');
      this.sfx('open');
    } else {
      this.info('success', msg('welcome.done', { amount: st.reward }));
      this.sim.moneyPop(st.reward, this.sim.ownedDepots()[0] ? { x: this.sim.ownedDepots()[0].x + 1, y: this.sim.ownedDepots()[0].y + 1 } : { x: 36, y: 36 });
      this.sfx('level');
    }
    this.scheduleSave(true);
    this.bump();
  }

  /** Sakin kartında "Kabul et": isteği kabul eder, kartı kapatır, Sözleşmeler › Aktif'i açar. */
  acceptResidentRequest(cardId: number, contractId: string) {
    const r = this.accept(contractId);
    this.dismissCard(cardId, false);
    if (r.ok) { this.ui.contractsTabHint = 'active'; this.setPanel('contracts'); }
    return r;
  }

  /** Kartı kapat. Oyuncu kapattıysa (byPlayer) bu bir doğal ara noktasıdır. */
  dismissCard(id: number, byPlayer = true) {
    const card = this.ui.cards.find((c) => c.id === id);
    this.ui.cards = this.ui.cards.filter((c) => c.id !== id);
    if (!this.ui.cards.some((c) => c.kind === 'resident')) this.pauseReasons.delete('resident'); // 3.10
    this.bump();
    if (!card || !byPlayer) return;
    if (card.kind === 'day') void this.interstitialOpportunity('day_summary_closed');
    else if (card.kind === 'goal') void this.interstitialOpportunity('goal_result_closed');
  }

  // ------------------------------------------------------------------ ekranlar
  setOverlay(o: Overlay) {
    this.ui.overlay = o;
    if (o === 'store') void this.loadStoreProducts();
    this.sfx('open');
    this.bump();
  }
  openPause() {
    this.setOverlay('pause');
  }
  resumeFromPause() {
    this.ui.overlay = 'none';
    this.ui.paused = false;
    this.acc = 0;
    this.bump();
  }

  // ------------------------------------------------------------------ 3.2 kayıt yuvaları
  /** Kayıt listesini oku (açılışta ve menüye dönüşte). */
  async refreshSlots() {
    const r = await this.services.slots.list().catch((e) => ({ status: 'unreadable' as const, slots: [] as [], lastPlayed: null, error: String(e) }));
    this.ui.slotsStatus = r.status;
    this.ui.slots = r.slots;
    this.ui.lastPlayed = r.lastPlayed;
    this.ui.slotsError = r.status === 'unreadable' ? r.error : null;
    if (r.status === 'unreadable') this.noteError(`slots unreadable: ${r.error}`);
    const last = r.slots.find((x) => x.id === r.lastPlayed) ?? r.slots[0];
    this.ui.saveInfo = { exists: r.slots.length > 0, savedAt: last?.savedAt ?? null };
    this.ui.archiveInfo = { exists: false, savedAt: null };
    for (const m of r.slots) if (!this.ui.thumbs[m.id]) { const th = await this.services.slots.thumb(m.id); if (th) this.ui.thumbs[m.id] = th; }
    this.bump();
    return r;
  }
  /** Devam Et: son oynanan şehir (kimliğiyle). */
  async continueGame(id?: string) {
    const target = id ?? this.ui.lastPlayed ?? this.ui.slots[0]?.id;
    if (!target) { this.ui.modal = { kind: 'load-error', error: this.ui.slotsStatus === 'unreadable' ? 'unreadable' : 'missing' }; this.bump(); return false; }
    if (this.ui.screen === 'game' && this.ui.active && this.ui.active.id !== target) {
      // başka şehre geçmeden önce açık şehir kaydedilir; kaydedilemezse geçiş yapılmaz
      if (!(await this.saveNow('manual'))) { this.ui.modal = { kind: 'menu-save-failed', error: this.ui.saveErrorKind ?? 'write' }; this.bump(); return false; }
    }
    const r = await this.services.slots.load(target);
    if (!r.ok) { this.ui.modal = { kind: 'load-error', error: r.error, id: target }; this.bump(); return false; }
    this.ui.recovered = r.source === 0 ? null : 'backup';
    this.ui.active = { ...r.meta };
    this.playMs = r.meta.playMs ?? 0;
    this.enterGame(r.sim);
    this.dirty = false;
    void this.services.slots.setLastPlayed(target).catch(() => undefined);
    this.ui.lastPlayed = target;
    if (r.source !== 0) this.info('warning', msg('n.recoveredBackup'));
    if (r.migratedFrom) this.info('info', msg(r.migratedFrom < 3 ? 'n.migratedKept' : 'n.migrated'));
    this.bump();
    return true;
  }
  openSlotName(mode: 'rename' | 'copy' | 'saveAs', id: string | null, name: string) { this.ui.modal = { kind: 'slot-name', mode, id, name }; this.bump(); }
  askDeleteSlot(id: string) { this.ui.modal = { kind: 'slot-delete', id }; this.bump(); }
  /** Ana menü ses düğmesi: müzik ve efektleri birlikte kapat/aç (önceki düzeyler hatırlanır) */
  private mutedFrom: { musicVolume: number; sfxVolume: number; ambienceVolume: number } | null = null;
  toggleMuteAll() {
    const s = this.settings;
    if (!s) return;
    if (s.musicVolume === 0 && s.sfxVolume === 0) {
      const m = this.mutedFrom ?? { musicVolume: 0.45, sfxVolume: 0.8, ambienceVolume: 0.6 };
      this.updateSettings(m); this.mutedFrom = null;
    } else {
      this.mutedFrom = { musicVolume: s.musicVolume, sfxVolume: s.sfxVolume, ambienceVolume: s.ambienceVolume ?? 0.6 };
      this.updateSettings({ musicVolume: 0, sfxVolume: 0, ambienceVolume: 0 });
    }
  }
  /** Ayarlar ve test için: oynanan yuvanın güncel kayıt anahtarı */
  activeSaveKey() { const id = this.ui.active?.id ?? this.ui.lastPlayed; return id ? slotKey(id, 0) : null; }

  async renameSlot(id: string, name: string) {
    const ok = await this.services.slots.rename(id, name).catch(() => false);
    if (ok && this.ui.active?.id === id) this.ui.active = { ...this.ui.active, name: name.replace(/\s+/g, ' ').trim().slice(0, 32) };
    this.ui.modal = null;
    await this.refreshSlots();
    if (!ok) this.info('warning', msg('slots.renameFailed'));
  }
  async duplicateSlot(id: string, name: string) {
    this.ui.modal = null;
    if (this.ui.active?.id === id && this.ui.screen === 'game') await this.saveNow('manual');
    const m = await this.services.slots.duplicate(id, name).catch((e) => { this.ui.saveErrorKind = e instanceof SlotWriteError ? e.kind : 'write'; return null; });
    await this.refreshSlots();
    if (m) this.info('success', msg('slots.copied', { name: m.name }));
    else this.info('warning', msg(this.ui.saveErrorKind === 'limit' ? 'slots.limit' : this.ui.saveErrorKind === 'quota' ? 'save.err.quota' : 'slots.copyFailed', { n: MAX_SLOTS }));
  }
  async deleteSlot(id: string) {
    this.ui.modal = null;
    const name = this.ui.slots.find((s) => s.id === id)?.name ?? '';
    const ok = await this.services.slots.remove(id).catch(() => false);
    if (ok && this.ui.active?.id === id) this.ui.active = null;
    await this.refreshSlots();
    this.info(ok ? 'success' : 'warning', msg(ok ? 'slots.deleted' : 'slots.deleteFailed', { name }));
  }
  async openBackups(id: string) {
    const list = await this.services.slots.backups(id);
    this.ui.modal = { kind: 'slot-backups', id, list };
    this.bump();
  }
  async restoreBackup(id: string, index: 1 | 2 | 3) {
    this.ui.modal = null;
    const ok = await this.services.slots.restoreBackup(id, index).catch(() => false);
    await this.refreshSlots();
    if (ok && this.ui.screen === 'game' && this.ui.active?.id === id) { const r = await this.services.slots.load(id); if (r.ok) { this.enterGame(r.sim); this.ui.active = { ...r.meta }; } }
    this.info(ok ? 'success' : 'warning', msg(ok ? 'slots.backupRestored' : 'slots.backupFailed'));
  }
  /** Farklı kaydet: açık şehir yeni bir yuvaya (ad verilerek) yazılır; oyun o yuvada sürer. */
  async saveAs(name: string) {
    this.ui.modal = null;
    if (this.ui.screen !== 'game') return false;
    const prev = this.ui.active;
    this.ui.active = { ...this.services.slots.newMeta(name), playMs: this.playMs, origin: 'copy' };
    const ok = await this.saveNow('manual');
    if (!ok) this.ui.active = prev;
    await this.refreshSlots();
    return ok;
  }
  /** Yuvayı dosyaya dışa aktar */
  async exportSlot(id: string) {
    if (this.ui.active?.id === id && this.ui.screen === 'game') await this.saveNow('manual');
    const text = await this.services.slots.exportText(id).catch(() => null);
    const meta = this.ui.slots.find((s) => s.id === id);
    if (!text) { this.info('warning', msg('save.exportNone')); return 'none' as const; }
    const safe = (meta?.name ?? 'sehir').toLocaleLowerCase('tr').replace(/[^a-z0-9ğüşöçı]+/gi, '-').replace(/^-|-$/g, '') || 'sehir';
    return this.deliverText(text, `cargo-district-${safe}-${new Date().toISOString().slice(0, 10)}.cdsave.json`);
  }

  // ------------------------------------------------------------------ v1.9 dışa / içe aktarma (yalnızca cihazda; bulut yok)
  /** Dışa aktar: tarayıcı/PC'de dosya indirir; mobilde kayıt metnini panoya kopyalar. Sahiplik bilgisi içermez. */
  async exportSave(): Promise<'file' | 'clipboard' | 'none'> {
    const id = this.ui.active?.id ?? this.ui.lastPlayed;
    if (!id) { this.info('warning', msg('save.exportNone')); return 'none'; }
    return this.exportSlot(id);
  }
  private async deliverText(text: string, name: string): Promise<'file' | 'clipboard' | 'none'> {
    if (!isNative) {
      try {
        const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url; a.download = name; a.rel = 'noopener';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        this.lastExport = text;
        this.info('success', msg('save.exportedFile', { name }));
        return 'file';
      } catch { /* panoya düş */ }
    }
    try {
      await navigator.clipboard.writeText(text);
      this.lastExport = text;
      this.info('success', msg('save.exportedClipboard'));
      return 'clipboard';
    } catch {
      this.lastExport = text;
      this.info('warning', msg('save.exportFailed'));
      return 'none';
    }
  }
  /** Son dışa aktarılan metin (panoya kopyalanamazsa ekranda gösterilir) */
  lastExport: string | null = null;
  /** İçe aktarma 1. adım: doğrula, özet göster (hiçbir şey yazılmaz) */
  previewImport(text: string) {
    // 3.2: içe aktarma her zaman YENİ yuva oluşturur; mevcut şehirlerin hiçbiri değişmez
    const p = SlotStore.parseImport(text);
    const c = p.ok ? this.services.save.checkImport(p.saveText) : ({ ok: false, error: p.error } as const);
    if (!p.ok || !c.ok) {
      this.ui.modal = { kind: 'message', title: msg('save.importTitle'), body: msg(`save.importErr.${c.ok ? 'unknown' : c.error}`) };
      this.bump();
      return false;
    }
    this.ui.modal = { kind: 'slot-import', saveText: c.json, name: p.name ?? '', playMs: p.playMs, day: c.day, cash: c.cash, savedAt: c.savedAt, migratedFrom: c.migratedFrom };
    this.bump();
    return true;
  }
  async confirmImport(name?: string) {
    const m = this.ui.modal;
    if (m?.kind !== 'slot-import') return;
    this.ui.modal = null;
    const { deserialize } = await import('../sim/save');
    const r = deserialize(m.saveText);
    if (!r.ok) { this.ui.modal = { kind: 'message', title: msg('save.importTitle'), body: msg('save.importErr.corrupt') }; this.bump(); return; }
    const finalName = (name ?? m.name).trim() || (await this.services.slots.suggestName(this.slotBaseName()));
    try {
      const meta = await this.services.slots.save(r.sim, { ...this.services.slots.newMeta(finalName.slice(0, 32)), playMs: m.playMs, origin: 'import' }, 'manual');
      await this.refreshSlots();
      this.info('success', msg('slots.imported', { name: meta.name }));
    } catch (e) {
      this.ui.modal = { kind: 'message', title: msg('save.importTitle'), body: msg(e instanceof SlotWriteError && e.kind === 'limit' ? 'slots.limit' : 'save.importErr.write', { n: MAX_SLOTS }) };
    }
    this.bump();
  }
  async undoImport() { /* 3.2: içe aktarma mevcut şehri değiştirmediği için geri alma gerekmez */ }
  private slotBaseName() { return tm({ k: 'slots.baseName' }); }

  requestNewGame(seed = DEFAULT_SEED) {
    // 3.2: yeni şehir yeni yuvaya yazılır; mevcut kayıtlar silinmez → silme onayı gerekmez. Yuva sınırı dolduysa bildirilir.
    if (this.ui.slots.length >= MAX_SLOTS) { this.ui.modal = { kind: 'message', title: msg('menu.new'), body: msg('slots.limit', { n: MAX_SLOTS }) }; this.bump(); return; }
    void this.newGame(seed);
  }

  async newGame(seed = DEFAULT_SEED) {
    if (this.ui.screen === 'game' && this.ui.active) {
      if (!(await this.saveNow('manual'))) { this.ui.modal = { kind: 'menu-save-failed', error: this.ui.saveErrorKind ?? 'write' }; this.bump(); return; }
    }
    const name = await this.services.slots.suggestName(this.slotBaseName()).catch(() => `${this.slotBaseName()} ${this.ui.slots.length + 1}`);
    this.ui.modal = null;
    this.ui.active = this.services.slots.newMeta(name);
    this.playMs = 0;
    const sim = Sim.newGameFounding(seed);
    this.enterGame(sim);
    this.goToLand();
    this.renderer?.cam.zoomTo(11);
    this.startGuideIntro();
    this.services.analytics.track('tutorial_started');
    void this.saveNow().then(() => this.refreshSlots());
  }

  private enterGame(sim: Sim) {
    this.services.analytics.startPlaytestVisit();
    this.closeOperations();
    this.ui.daily = null; // 3.12: normal şehre girişte günlük oturum biter (startDaily sonra yeniden kurar)
    this.sim = sim;
    this.acc = 0;
    this.ui.screen = 'game';
    this.ui.overlay = 'none';
    this.ui.selection = null;
    this.ui.following = null;
    this.ui.panel = 'none';
    this.ui.toasts = [];
    this.ui.inbox = { list: [], unread: 0, open: false };
    this.ui.cards = [];
    this.ui.paused = false;
    this.ui.speed = 1;
    if (this.ui.mode === 'build') this.setMode('select');
    if (this.renderer) {
      this.renderer.setSim(sim);
      this.renderer.applyDecorEdits(sim.state.cityEdits); // 3.11
      this.renderer.setSelection(null);
      this.renderer.followVehicle(null);
      this.renderer.setAttract(false);
      this.renderer.applyAppearance(this.appearance());
      this.renderer.refreshLooks();
    }
    pruneDecor(this.sim);
    this.applyWeekTheme();
    this.captureCamStart();
    this.checkReturn();
    this.bump();
  }

  // ------------------------------------------------------------------ CANLI-1 (3.37.0) haftalık tema
  /** Bu haftanın teması; Günün Rotası'nda null (puanlar aynı kuralla karşılaştırılsın). */
  weekTheme(): WeekTheme | null {
    return this.ui.daily ? null : themeForKey(this.todayKey());
  }
  private applyWeekTheme() {
    const th = this.weekTheme();
    this.sim.weekBoost = th ? { product: th.product, mul: th.mul } : null;
  }

  // ------------------------------------------------------------------ 3.6 ekonomi: dönüş, günlük siparişler, kredi
  private orderTimer = 0;
  /** Cihazın yerel takvim günü (YYYY-MM-DD) */
  todayKey(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  /** Kayıt açıldı / uygulama ön plana geldi: çevrimdışı teklif ve günün siparişleri. */
  private checkReturn() {
    if (this.ui.daily) return; // 3.12 günlük oturumda çevrimdışı gelir ve günlük sipariş yok
    if (refreshOrders(this.sim, this.todayKey())) this.dirty = true;
    const pending = accrueOffline(this.sim, Date.now());
    if (pending > 0 && !this.ui.modal && !this.sim.state.bankrupt) {
      this.ui.modal = { kind: 'offline' };
      this.services.analytics.track('offline_offered', { hours: Math.round(this.sim.state.offline.pendingHours) });
    }
  }
  /** Çevrimdışı teklifini reklamsız toplar (pencereyi kapatmak da bunu yapar: teklif kaybolmaz). */
  collectOffline() {
    if (this.ui.modal?.kind === 'offline') this.ui.modal = null;
    if (!canClaimOffline(this.sim).ok) { this.bump(); return; }
    const r = claimOffline(this.sim);
    if (r.ok) { this.sfx('cash'); this.haptic('success'); this.scheduleSave(true); }
    this.bump();
  }
  claimOrder(id: string) {
    const r = simClaimOrder(this.sim, id);
    if (!r.ok) return this.report(r);
    this.sfx('cash');
    this.haptic('success');
    this.services.analytics.track('order_claimed', { all: !!r.bonus });
    this.scheduleSave(true);
    this.bump();
  }
  takeLoan(amount: number) {
    const r = simTakeLoan(this.sim, amount);
    if (!r.ok) return this.report(r);
    this.sfx('cash');
    this.services.analytics.track('loan_taken', {});
    this.scheduleSave(true);
    this.bump();
  }
  repayLoan(full: boolean) {
    const r = simRepayLoan(this.sim, full);
    if (!r.ok) return this.report(r);
    this.sfx('confirm');
    this.scheduleSave(true);
    this.bump();
  }

  async toMainMenu(force = false) {
    this.endPhoto();
    this.closeOperations();
    if (!force && this.ui.screen === 'game' && !this.ui.daily) {
      const ok = await this.saveNow('manual');
      if (!ok) { this.ui.modal = { kind: 'menu-save-failed', error: this.ui.saveErrorKind ?? 'write' }; this.bump(); return false; }
    }
    this.ui.modal = null;
    if (this.ui.daily) { this.ui.daily = null; this.ui.active = this.dailyPrevActive; this.dailyPrevActive = null; }
    this.ui.screen = 'menu';
    this.ui.overlay = 'none';
    this.ui.panel = 'none';
    this.ui.selection = null;
    this.renderer?.setSelection(null);
    if (this.ui.mode === 'build') this.setMode('select');
    if (this.renderer) this.renderer.setAttract(true);
    await this.refreshSlots();
    this.bump();
    return true;
  }

  /** Ayarlar → reklam gizlilik seçenekleri. Değişen rıza reklam servisine hemen iletilir. */
  async openAdPrivacyOptions() {
    const st = await this.services.consent.showPrivacyOptions();
    await this.services.ads.setCanRequestAds(st.canRequestAds).catch((e) => this.noteError(e));
    this.ui.adsReady = this.services.ads.isRewardedReady();
    this.bump();
  }

  /** 3.2: eski "önceki oyun" arşivi yuvalara dönüştürüldü (Kayıtlı Şehirler'de "Önceki şehir"). */
  async restorePreviousGame() { this.setOverlay('cities'); }

  closeModal() {
    this.ui.modal = null;
    this.bump();
  }

  // ------------------------------------------------------------------ kayıt
  /** Olay tabanlı kayıt: kısa gecikmeyle birleştirilir (art arda olaylar tek yazım olur). */
  scheduleSave(immediate = false) {
    this.dirty = true;
    if (this.saveDebounce !== null) clearTimeout(this.saveDebounce);
    this.saveDebounce = window.setTimeout(() => {
      this.saveDebounce = null;
      void this.saveNow();
    }, immediate ? 200 : 1500);
  }

  /** Oynanan şehri kendi yuvasına kaydeder. Başarı yalnız depolama doğrulandıktan sonra bildirilir. */
  async saveNow(kind: 'auto' | 'manual' = 'auto') {
    if (this.ui.screen !== 'game' || !this.ui.active) return false;
    this.ui.saving = true;
    this.bump();
    const thumb = kind === 'manual' || this.now() - this.lastThumbAt > 5 * 60_000 ? this.captureThumb() : null;
    if (thumb) this.lastThumbAt = this.now();
    markSeen(this.sim, Date.now()); // 3.6: oyundayken geçen süre çevrimdışı sayılmaz
    try {
      const meta = await this.services.slots.save(this.sim, { ...this.ui.active, playMs: Math.round(this.playMs) }, kind, thumb);
      this.ui.active = { ...meta };
      this.ui.saveError = false;
      this.ui.saveErrorKind = null;
      this.ui.lastSaved = meta.savedAt ? new Date(meta.savedAt) : new Date();
      this.ui.lastSaveKind = kind;
      this.ui.saveInfo = { exists: true, savedAt: meta.savedAt };
      this.ui.lastPlayed = meta.id;
      if (thumb) this.ui.thumbs[meta.id] = thumb;
      const i = this.ui.slots.findIndex((x) => x.id === meta.id);
      this.ui.slots = i >= 0 ? this.ui.slots.map((x) => (x.id === meta.id ? meta : x)) : [meta, ...this.ui.slots];
      if (this.ui.slotsStatus === 'empty') this.ui.slotsStatus = 'ok';
      this.dirty = false;
      if (kind === 'manual') this.info('success', msg('save.savedNow', { name: meta.name }));
      return true;
    } catch (e) {
      const k = e instanceof SlotWriteError ? e.kind : 'write';
      this.ui.saveError = true;
      this.ui.saveErrorKind = k;
      this.services.analytics.track('save_error', { code: k });
      this.noteError(e);
      if (kind === 'manual') this.info('warning', msg(`save.err.${k}` as 'save.err.write', { n: MAX_SLOTS }));
      return false;
    } finally {
      this.ui.saving = false;
      this.bump();
    }
  }
  private playMs = 0;
  private dirty = false;
  private lastThumbAt = 0;
  private now() { return Date.now(); }
  /** Küçük şehir önizlemesi (JPEG, ≈200×112). Grafik yoksa null. */
  captureThumb(): string | null {
    try { return this.renderer?.captureThumb() ?? null; } catch { return null; }
  }

  // ------------------------------------------------------------------ seçim / mod
  // ------------------------------------------------------------------ 3.11 her nesne ayrı ve dokunulabilir
  private setObjCard(c: UIState['objCard']) {
    this.ui.objCard = c;
    this.renderer?.setObjectFrame(c && !c.removed ? c.key : null);
  }
  showObject(key: string) {
    this.ui.pedCard = null;
    this.select(null);
    this.setObjCard({ key });
    this.sfx('tap');
    this.bump();
  }
  closeObject() { this.setObjCard(null); this.bump(); }
  restyleObject() {
    const c = this.ui.objCard; if (!c || c.removed) return;
    restyleCityObject(this.sim, c.key);
    this.renderer?.applyDecorEdits(this.sim.state.cityEdits);
    this.sfx('tap'); this.scheduleSave(); this.bump();
  }
  removeCityObject() {
    const c = this.ui.objCard; if (!c || c.removed) return;
    removeObject(this.sim, c.key);
    this.renderer?.applyDecorEdits(this.sim.state.cityEdits);
    this.setObjCard({ key: c.key, removed: true });
    this.sfx('tap'); this.scheduleSave(); this.bump();
  }
  restoreCityObject() {
    const c = this.ui.objCard; if (!c) return;
    restoreObject(this.sim, c.key);
    this.renderer?.applyDecorEdits(this.sim.state.cityEdits);
    this.setObjCard({ key: c.key });
    this.sfx('tap'); this.scheduleSave(); this.bump();
  }

  select(sel: Selection) {
    if (sel && this.ui.photo) return; // SOS-1: fotoğraf modunda haritaya dokunmak seçim yapmaz
    this.ui.selection = sel;
    // UI-2 (3.35.0): her bina önce küçük bağlamsal kartla açılır (ad, tek satır durum, ≤3 eylem); ayrıntılı kart "Bilgi" ile.
    // Şantiyenin malzeme durumu ve "Malzeme taşı" artık kartta. Araç vb. diğer seçimler doğrudan bilgi kartını açar.
    const sb = sel?.type === 'building' ? this.sim.building(sel.id) : undefined;
    this.ui.infoOpen = !!sel && !(sb && hasActionMenu(this.sim, sb));
    // konut kartını açmak "mahallenin ihtiyacını gör" görevini tamamlar
    if (sel?.type === 'building' && this.sim.building(sel.id)?.kind === 'house') chapterFlag(this.sim, 'sawNeed');
    this.renderer?.setSelection(sel);
    if (sel) this.sfx('tap');
    if (this.ui.following && (!sel || sel.id !== this.ui.following)) this.follow(null);
    this.bump();
  }
  /** Bilgi kartını kapat: işlem menüsü olan binada seçim (ve menü) kalır; diğerlerinde seçim kalkar. */
  closeInfo() {
    const sel = this.ui.selection;
    const b = sel?.type === 'building' ? this.sim.building(sel.id) : undefined;
    if (b && hasActionMenu(this.sim, b)) { this.ui.infoOpen = false; this.bump(); }
    else this.select(null);
  }
  /** v2.0 işlem menüsünden bilgi kartı (aç/kapat) */
  toggleInfo(open?: boolean) {
    this.ui.infoOpen = open ?? !this.ui.infoOpen;
    this.sfx('tap');
    this.bump();
  }
  /** v2.0 işlem menüsü: bir işleme dokunuldu (pasifse nedeni bildirilir) */
  openOperations(id:string) {
    const b=this.sim.building(id); if(!b || b.kind!=='depot' || !b.owned)return;
    this.ui.operations={id,view:'warehouse'};this.ui.infoOpen=false;this.ui.panel='none';
    this.renderer?.setOperations({id,view:'warehouse'});this.sfx('open');this.bump();
  }
  closeOperations(){this.ui.operations=null;this.renderer?.setOperations(null);this.bump();}
  operationsView(view:'warehouse'|'air'|'port'){if(this.ui.operations){this.ui.operations.view=view;this.renderer?.setOperations({id:this.ui.operations.id,view:view==='air'?'air':'warehouse'});this.bump();}}
  operationsStation(station:'stock'|'docks'|'works'){if(this.ui.operations){this.ui.operations.station=station;this.renderer?.focusOperations(station);this.bump();}}
  dispatchDepot(depotId: string, contractId: string, vehicleId: string) {
    const r = this.report(dispatchFromDepot(this.sim, depotId, contractId, vehicleId));
    if (r.ok) this.operationsChanged();
    return r;
  }
  prioritizeDepot(depotId: string, vehicleId: string) {
    const r = this.report(prioritizeDepotVehicle(this.sim, depotId, vehicleId));
    if (r.ok) this.operationsChanged();
    return r;
  }
  cityLabChanged(){this.scheduleSave(true);this.bump();}
  operationsChanged(){this.scheduleSave(true);this.bump();}
  runAction(id: string, action: ActionId) {
    if (cityInteractionBlocked(this.ui)) return;
    const b = this.sim.building(id);
    if (!b) return;
    const a = buildingActions(this.sim, b).find((x) => x.id === action);
    if (!a) return;
    if (a.reason) { this.report({ ok: false, reason: a.reason }); return; }
    if (action === 'interior') return this.openOperations(id);
    if (action === 'info') return this.toggleInfo();
    if (action === 'move') return this.startMove(id);
    if (action === 'rotate') return this.startRotate(id);
    if (action === 'haul') { this.haulToSite(id); return; }
    if (action === 'remove') {
      if (b.kind === 'site') { this.ui.modal = { kind: 'demolish', id }; this.bump(); return; }
      this.ui.modal = { kind: 'demolish', id };
      this.sfx('open');
      this.bump();
      return;
    }
    if (action === 'upgrade') {
      if (b.kind === 'house') { this.ui.modal = { kind: 'upgrade', id }; this.sfx('open'); this.bump(); return; }
      // depo: kapasite yükseltmesi bilgi kartındadır
      this.toggleInfo(true);
    }
  }
  /** v2.0 konut yükseltmesini başlat (onay penceresinden; koşullar yeniden denetlenir) */
  confirmUpgrade(id: string) {
    const r = this.report(startHouseUpgrade(this.sim, id));
    if (r.ok) {
      this.ui.modal = null;
      this.sfx('build');
      this.haptic('medium');
      this.scheduleSave(true);
    }
    this.bump();
    return r;
  }
  cancelUpgrade(id: string) {
    const r = this.report(cancelHouseUpgrade(this.sim, id));
    if (r.ok) this.scheduleSave(true);
    this.bump();
    return r;
  }
  /** v2.0 yıkım/iptal onayı (önizleme penceresinden) */
  confirmDemolish(id: string) {
    const b = this.sim.building(id);
    if (!b) return;
    this.ui.modal = null;
    if (b.kind === 'site') this.cancelSite(id);
    else this.demolishBuilding(id);
  }

  /** "Göster / incele" eylemleri (görev, bildirim, haber balonu): seçer, odaklanır ve bilgi kartını açar. */
  selectAndFocus(sel: Selection) {
    this.select(sel);
    if (sel) this.ui.infoOpen = true;
    if (!sel || !this.renderer) return;
    if (sel.type === 'building') this.renderer.focusBuilding(sel.id);
    else this.renderer.focusVehicle(sel.id);
  }
  openCompany(tab: 'district' | 'projects' | 'goals' | 'finance' | 'look') { this.ui.companyTab = tab; this.setPanel('none'); this.setPanel('company'); }
  setPanel(p: Panel) {
    this.ui.panel = this.ui.panel === p ? 'none' : p;
    if (this.ui.mode === 'build') this.setMode('select');
    // dar ekranda panel ile bilgi kartı birlikte haritayı kapatmasın
    if (this.ui.panel !== 'none' && window.innerWidth < 900) this.select(null);
    this.sfx('open');
    this.bump();
  }
  setMode(m: 'select' | 'build') {
    if (this.ui.tool?.kind === 'line') this.services.analytics.playtest.endLine('cancelled');
    this.ui.mode = m;
    this.ui.placement = null;
    this.ui.buildTile = null;
    this.ui.tool = null;
    this.ui.roadPlan = null;
    if (m === 'build') {
      this.ui.panel = 'none';
      this.select(null);
      // inşa aracına ilk girişte kısa öğretici kendiliğinden açılır (atlanabilir, menüden yeniden başlatılabilir)
      // v1.6: yönlendirmeyi Bölüm 1 görevleri yapar; ayrı inşa öğreticisi yalnızca menüden istenirse açılır
      const bt = this.sim.state.buildTutorial;
      const task = currentTask(this.sim);
      if (!bt.active && task) {
        const byTask: Partial<Record<string, BuildTab>> = {
          road: 'roads', houseSite: 'homes', market: 'homes', needMarket: 'homes', rRoad: 'roads', rHomes: 'homes', rLand: 'land',
          rPark: 'services', rSchool: 'services', rFun: 'services', rDepot: 'logistics', rLine2: 'homes',
        };
        this.ui.buildTab = byTask[task.id] ?? this.ui.buildTab;
      }
      if (bt.active) {
        const tabFor: Record<string, BuildTab> = { road: 'roads', land: 'land', place: 'homes' };
        this.ui.buildTab = tabFor[BUILD_TUTORIAL_STEPS[bt.step]] ?? this.ui.buildTab;
      }
    }
    this.applyToolToRenderer();
    this.bump();
  }

  /** İnşa menüsünden bir araç seç (null: menüye dön). */
  setTool(tool: BuildTool | null) {
    if (this.ui.tool?.kind === 'line') this.services.analytics.playtest.endLine('cancelled');
    if (tool?.kind === 'line') this.services.analytics.playtest.openLine();
    if (this.ui.mode !== 'build') {
      this.ui.mode = 'build';
      this.ui.panel = 'none';
      this.select(null);
    }
    this.ui.tool = tool;
    this.ui.placement = null;
    this.ui.buildTile = null;
    this.ui.roadPlan = null;
    this.ui.coverage = null;
    this.ui.linePlan = null;
    if (tool?.kind === 'place') this.ui.buildTab = BUILDS[tool.def].category ?? this.ui.buildTab;
    this.applyToolToRenderer();
    this.sfx('tap');
    this.bump();
  }
  setBuildTab(tab: BuildTab) {
    this.ui.buildTab = tab;
    if (tab === 'land') this.setTool({ kind: 'land', selected: null });
    else if (tab === 'farm') this.startField(null);
    else if (this.ui.tool?.kind === 'land' || this.ui.tool?.kind === 'field') this.setTool(null); // arazi kartını kapat → menüye dön
    else this.bump();
  }

  private applyToolToRenderer() {
    const r = this.renderer;
    if (!r) return;
    const tool = this.ui.tool;
    // trafik katmanı yol araçlarında görünür (yükseltme/güzergâh kararı için)
    r.setTrafficOverlay(this.ui.mode === 'build' && (tool?.kind === 'road' || tool?.kind === 'upgrade' || tool?.kind === 'remove'));
    // hat güzergâhları: seçim modunda ve hat aracında (gizlenebilir)
    r.setLinesVisible(this.ui.showLines && (this.ui.mode !== 'build' || tool?.kind === 'line'));
    if (this.ui.mode !== 'build') {
      r.setMode('select');
      r.setPreview(null, false);
      r.setCoverage(null);
      return;
    }
    r.setCoverage(null);
    if (tool?.kind === 'place') {
      r.setMode('build', footprint(tool.def, tool.rot));
    } else {
      r.setMode('tool');
      r.setPreview(null, false);
    }
    r.setMarks(null);
    r.setRoadPlan(null, null, null);
    this.refreshParcels();
  }

  /** Kamerayı oyuncunun arazisine götürür (sahip olunan son parsel). */
  goToLand() {
    const owned = this.sim.state.land.owned;
    const p = this.sim.map.parcels.find((x) => x.id === owned[owned.length - 1]);
    if (p && this.renderer) this.renderer.cam.focus((p.x0 + p.x1 + 1) / 2, (p.y0 + p.y1 + 1) / 2);
  }

  private refreshParcels() {
    const tool = this.ui.tool;
    if (!this.renderer || this.ui.mode !== 'build') return;
    // tüm inşa araçlarında sahip olunan arazi yeşil çerçeveyle görünür; arazi aracında satın alınabilirler de
    const land = tool?.kind === 'land';
    const buyable = land ? new Set(this.sim.map.parcels.filter((p) => parcelInfo(this.sim, p.id).can.ok).map((p) => p.id)) : new Set<number>();
    this.renderer.showParcels({ owned: this.sim.state.land.owned, buyable, selected: land ? tool.selected : null, ownedOnly: !land });
  }

  private buildTileChanged(t: { x: number; y: number } | null) {
    this.ui.buildTile = t;
    this.refreshPlacement();
  }
  private refreshPlacement() {
    const tool = this.ui.tool;
    const t = this.ui.buildTile;
    if (tool?.kind !== 'place') return;
    this.ui.placement = t ? checkPlacement(this.sim, tool.def, t.x, t.y, tool.rot, tool.moveId) : null;
    const p = this.ui.placement;
    // v2.0: hayalet model (binanın kendi modeli, yarı saydam) + kutu çerçevesi + giriş oku
    this.renderer?.setGhostBuilding(p ? this.ghostOf(tool, p) : null, !!p?.ok);
    this.renderer?.setPreview(p ? { x: p.x, y: p.y, w: p.w, h: p.h, access: p.access } : null, !!p?.ok);
    // hizmet kapsamı: yol üzerinden erişilen yol hücreleri (veya yürüme halkası) ve kapsanan konutlar
    const cov = p ? previewCoverage(this.sim, tool.def, p) : null;
    this.ui.coverage = cov ? { houses: cov.houses.length, range: cov.range, access: cov.access } : null;
    if (this.renderer) {
      // ayak izi: her hücre uygun (yeşil) / geçersiz (kırmızı); giriş hücresi: yola bağlı (sarı) / bağlı değil (kırmızı)
      const foot: { x: number; y: number; color: number; s?: number; h?: number }[] = [];
      if (p) {
        for (let yy = p.y; yy < p.y + p.h; yy++) for (let xx = p.x; xx < p.x + p.w; xx++) foot.push({ x: xx, y: yy, color: tileBlockReason(this.sim, xx, yy, false, tool.moveId) ? 0xe0483c : 0x3cc46a, s: 0.92, h: 0.02 });
        const n = this.sim.map.size, a = p.access;
        const road = a.x >= 0 && a.y >= 0 && a.x < n && a.y < n && this.sim.map.tiles[a.y * n + a.x] === 'road' && this.sim.connected(a);
        const entryValid = road || (foundingPhase(this.sim) === 'depot' && tool.def === 'depot' && p.ok);
        foot.push({ x: a.x, y: a.y, color: entryValid ? 0x33c5be : 0xe0483c, s: 0.6, h: 0.03 });
      }
      if (!p || !cov) {
        this.renderer.setCoverage(null);
        this.renderer.setMarks(foot.length ? foot : null);
      } else {
        const marks: { x: number; y: number; color: number; s?: number; h?: number }[] = [...foot];
        if (cov.access === 'road') for (const q of roadReach(this.sim, p.access, cov.range)) marks.push({ ...q, color: 0x58b7e8, s: 0.55 });
        for (const id of cov.houses) {
          const h = this.sim.building(id)!;
          for (let yy = h.y; yy < h.y + h.h; yy++) for (let xx = h.x; xx < h.x + h.w; xx++) marks.push({ x: xx, y: yy, color: 0x3cc46a, s: 0.95 });
        }
        this.renderer.setMarks(marks);
        this.renderer.setCoverage(cov.access === 'walk' ? { x: p.x + p.w / 2, z: p.y + p.h / 2, r: cov.range } : null);
      }
    }
    this.bump();
  }

  /** Hayalet model için geçici bina: taşımada binanın kendisi (aynı görünüm), yenide kademe 1 tamamlanmış hâli. */
  private ghostOf(tool: Extract<BuildTool, { kind: 'place' }>, p: PlacementInfo): Building | null {
    if (tool.moveId) {
      const b = this.sim.building(tool.moveId);
      return b ? { ...b, x: p.x, y: p.y, w: p.w, h: p.h, rot: tool.rot, access: p.access } : null;
    }
    const d = BUILDS[tool.def];
    if (tool.def === 'bridge') return null;
    return {
      id: `ghost-${tool.def}`, kind: d.kind, name: msg(`build.${tool.def}`), x: p.x, y: p.y, w: p.w, h: p.h, access: p.access, rot: tool.rot,
      owned: d.kind === 'depot', builtBy: 'player', level: 1, residents: 6, stock: {}, reserved: {}, incoming: 0, capacityLevel: 0, dockLevel: 0, dockUsers: [], dockQueue: [],
    } as Building;
  }

  /** Binayı 90° döndür: ayak izi ve giriş birlikte döner. */
  rotateGhost() {
    const tool = this.ui.tool;
    if (tool?.kind !== 'place') return;
    tool.rot = ((tool.rot + 1) % 4) as Rot;
    const f = footprint(tool.def, tool.rot);
    this.renderer?.setGhostSize(f.w, f.h);
    this.sfx('tap');
    // nişangâh hücresi bir sonraki karede yeniden bildirilir; o ana kadar mevcut hücreyle doğrula
    this.refreshPlacement();
  }

  /** İnşa onayı: ayrı düğmeyle (dokunma yerleştirmez). */
  confirmBuild() {
    const tool = this.ui.tool;
    const p = this.ui.placement;
    if (tool?.kind !== 'place' || !p) return;
    if (tool.moveId) {
      const id = tool.moveId;
      const m = moveBuilding(this.sim, id, p.x, p.y, tool.rot);
      if (!m.ok) return this.report(m);
      this.sfx('build');
      this.setMode('select');
      this.select({ type: 'building', id });
      this.scheduleSave(true);
      return;
    }
    const r = placeBuilding(this.sim, tool.def, p.x, p.y, tool.rot);
    if (r.ok && r.id) {
      onPlaced(this.cos, r.id, tool.def);
      if (this.sim.state.buildings.filter((b) => b.builtBy === 'player').length === 1) this.services.analytics.track('first_building_placed', { def: tool.def, sim_seconds: Math.round(this.sim.state.time) });
      if (pruneDecor(this.sim)) this.renderer?.refreshLooks();
      this.sfx('build');
      this.haptic('medium');
      if (this.sim.state.buildTutorial.active && BUILD_TUTORIAL_STEPS[this.sim.state.buildTutorial.step] === 'place') this.advanceBuildTutorial();
      this.setMode('select');
      if (foundingPhase(this.sim) === 'roads') this.ui.selection = null;
      else this.select({ type: 'building', id: r.id });
      this.scheduleSave(true);
    } else this.report(r);
  }

  /** Yol/arazi aracında haritaya dokunma. */
  private toolTap(t: Point) {
    const tool = this.ui.tool;
    if (!tool) return;
    if (tool.kind === 'line') return this.lineTap(t);
    if (tool.kind === 'decor') return this.decorTap(t);
    if (tool.kind === 'field') return this.fieldTap(t);
    if (tool.kind === 'land') {
      const p = this.sim.map.parcelOf[t.y * this.sim.map.size + t.x];
      tool.selected = p >= 0 ? p : null;
      this.refreshParcels();
      this.sfx('tap');
      this.bump();
      return;
    }
    if (tool.kind === 'road' || tool.kind === 'remove' || tool.kind === 'upgrade') {
      if (!tool.a || tool.b) {
        tool.a = t;
        tool.b = null;
      } else tool.b = t;
      this.sfx('tap');
      this.refreshRoadPlan();
    }
  }

  private refreshRoadPlan() {
    const tool = this.ui.tool;
    if (tool?.kind !== 'road' && tool?.kind !== 'remove' && tool?.kind !== 'upgrade') return;
    if (!tool.a) {
      this.ui.roadPlan = null;
      this.renderer?.setMarks(null);
      this.renderer?.setRoadPlan(null, null, null);
      this.bump();
      return;
    }
    const b = tool.b ?? tool.a;
    // 3.24: iki uç arasındaki L güzergâhı geçersiz ama diğer köşeden dönen güzergâh geçerliyse onu seç
    // (oyuncu "çevir" düğmesini aramadan bağlayabilsin; elle çevirme yine çalışır).
    if (tool.kind === 'road' && tool.b) tool.flip = preferredRoadFlip(this.sim, tool.a, tool.b, tool.road, tool.flip);
    const plan = tool.kind === 'road' ? planRoad(this.sim, tool.a, b, tool.road, tool.flip)
      : tool.kind === 'upgrade' ? planRoad(this.sim, tool.a, b, 'main', tool.flip, true)
      : planRoadRemoval(this.sim, tool.a, b, tool.flip);
    this.ui.roadPlan = tool.b ? plan : null;
    // 3.7: güzergâh hücreleri durum renginde akan desenle, uç noktaları nabız atan halkayla (renderer RoadPlanView)
    this.renderer?.setMarks(null);
    this.renderer?.setRoadPlan(tool.b ? plan.tiles.map((x) => ({ x: x.x, y: x.y, state: x.state })) : null, tool.a, tool.b);
    this.bump();
  }

  flipRoad() {
    const tool = this.ui.tool;
    if (tool?.kind !== 'road' && tool?.kind !== 'remove' && tool?.kind !== 'upgrade') return;
    tool.flip = !tool.flip;
    this.refreshRoadPlan();
  }
  restartRoad() {
    const tool = this.ui.tool;
    if (tool?.kind !== 'road' && tool?.kind !== 'remove' && tool?.kind !== 'upgrade') return;
    tool.a = tool.b = null;
    this.refreshRoadPlan();
  }
  confirmRoad() {
    const tool = this.ui.tool;
    if ((tool?.kind !== 'road' && tool?.kind !== 'remove' && tool?.kind !== 'upgrade') || !tool.a || !tool.b) return;
    // 3.7 döşeme dalgası için güzergâh (uygulamadan önce; yalnız değişen hücreler)
    const before = tool.kind === 'road' ? planRoad(this.sim, tool.a, tool.b, tool.road, tool.flip)
      : tool.kind === 'upgrade' ? planRoad(this.sim, tool.a, tool.b, 'main', tool.flip, true)
      : planRoadRemoval(this.sim, tool.a, tool.b, tool.flip);
    const fxTiles = before.tiles.filter((x) => x.state === 'new' || x.state === 'upgrade' || x.state === 'remove').map((x) => ({ x: x.x, y: x.y }));
    const r = tool.kind === 'road' ? applyRoad(this.sim, tool.a, tool.b, tool.road, tool.flip)
      : tool.kind === 'upgrade' ? applyRoad(this.sim, tool.a, tool.b, 'main', tool.flip, true)
      : applyRoadRemoval(this.sim, tool.a, tool.b, tool.flip);
    if (!r.ok) return this.report(r);
    this.renderer?.roadBuilt(fxTiles, tool.kind === 'remove');
    this.sfx('build');
    this.haptic('light');
    if (tool.kind === 'road' && this.sim.state.buildTutorial.active && BUILD_TUTORIAL_STEPS[this.sim.state.buildTutorial.step] === 'road') this.advanceBuildTutorial();
    // aynı araçla devam: bitiş noktası yeni başlangıç olur (zincirleme yol çizimi)
    tool.a = tool.kind === 'road' ? tool.b : null;
    tool.b = null;
    this.refreshRoadPlan();
    this.scheduleSave(true);
  }

  buyLand() {
    const tool = this.ui.tool;
    if (tool?.kind !== 'land' || tool.selected === null) return;
    const r = this.report(buyParcel(this.sim, tool.selected));
    if (r.ok) {
      this.sfx('cash');
      this.haptic('medium');
      if (this.sim.state.buildTutorial.active && BUILD_TUTORIAL_STEPS[this.sim.state.buildTutorial.step] === 'land') this.advanceBuildTutorial();
      this.refreshParcels();
      this.scheduleSave(true);
    }
    this.bump();
  }

  /** Son inşa işlemini geri al (güvenliyse; değilse neden bildirilir). */
  undo() {
    const r = this.report(undoLast(this.sim));
    if (r.ok) {
      this.sfx('tap');
      if (this.ui.tool && (this.ui.tool.kind === 'road' || this.ui.tool.kind === 'remove' || this.ui.tool.kind === 'upgrade')) {
        this.ui.tool.a = this.ui.tool.b = null;
        this.refreshRoadPlan();
      }
      if (this.ui.selection && !this.sim.building(this.ui.selection.id) && !this.sim.vehicle(this.ui.selection.id)) this.select(null);
      this.refreshParcels();
      this.refreshPlacement();
      this.scheduleSave(true);
    }
    this.bump();
    return r;
  }
  undoStatus() {
    return undoInfo(this.sim);
  }
  repair(id: string) {
    const r = this.report(repairHouse(this.sim, id));
    if (r.ok) {
      this.sfx('build');
      this.scheduleSave(true);
    }
    return r;
  }

  cancelSite(id: string) {
    const r = this.report(cancelConstruction(this.sim, id));
    if (r.ok) {
      this.select(null);
      this.scheduleSave(true);
    }
    return r;
  }
  demolishBuilding(id: string) {
    const r = this.report(demolish(this.sim, id));
    if (r.ok) {
      this.select(null);
      this.scheduleSave(true);
    }
    return r;
  }
  /** Şantiye: bekleyen malzeme sevkiyatına boşta aracı ata. */
  haulToSite(id: string) {
    const c=this.sim.state.contracts.find(c=>c.internal&&!c.lineId&&c.destId===id&&c.status==='accepted'&&!c.vehicleId);
    if(!c)return this.report({ok:false,reason:msg('r.haulNothing')});
    const v=this.sim.state.vehicles.find(v=>canAssign(this.sim,c,v).ok);
    if(!v)return this.report({ok:false,reason:msg('info.noIdleVehicle')});
    const r = this.assign(c.id,v.id);
    if (r.ok && this.sim.state.buildTutorial.active && BUILD_TUTORIAL_STEPS[this.sim.state.buildTutorial.step] === 'haul') this.advanceBuildTutorial();
    return r;
  }

  // ---------------------------------------------------------------- taşıma, köprü, hatlar, bölüm

  /** Bina taşıma: yerleştirme aracı aynı bina türüyle, mevcut yönüyle açılır; onaylanınca taşınır. */
  startMove(id: string) {
    const b = this.sim.building(id);
    if (!b) return;
    const info = moveInfo(this.sim, b);
    if (!info.ok) return this.report({ ok: false, reason: info.reason! });
    // hayalet binanın bulunduğu yerden başlar (kamera binaya odaklanır ve yaklaşır); yeni konuma dokunarak veya kaydırarak taşınır
    this.renderer?.cam.focus(b.x + b.w / 2, b.y + b.h / 2);
    if (this.renderer && this.renderer.cam.zoom > 9) this.renderer.cam.zoomTo(8);
    this.setTool({ kind: 'place', def: defOf(b)!, rot: (b.rot ?? 0) as Rot, moveId: id, mode: 'move' });
  }
  /** Yerleştirme/taşıma/döndürme iptali: taşımada bina yerinde kalır ve yeniden seçilir (menü açık). */
  cancelPlace() {
    const tool = this.ui.tool;
    const id = tool?.kind === 'place' ? tool.moveId : undefined;
    if (id) { this.setMode('select'); this.select({ type: 'building', id }); }
    else this.setTool(null);
  }
  /** v2.0 yerinde 90° döndürme: hayalet aynı yerde bir sonraki yönde açılır; para yalnızca onayda kesilir. */
  startRotate(id: string) {
    const b = this.sim.building(id);
    if (!b) return;
    const info = moveInfo(this.sim, b);
    if (!info.ok) return this.report({ ok: false, reason: info.reason! });
    const rot = (((b.rot ?? 0) + 1) % 4) as Rot;
    this.renderer?.cam.focus(b.x + b.w / 2, b.y + b.h / 2);
    if (this.renderer && this.renderer.cam.zoom > 9) this.renderer.cam.zoomTo(8);
    this.setTool({ kind: 'place', def: defOf(b)!, rot, moveId: id, mode: 'rotate' });
    const f = footprint(defOf(b)!, rot);
    this.renderer?.setGhostSize(f.w, f.h);
    // nişangâh bir sonraki karede bildirilir; o ana kadar binanın kendi köşesiyle doğrula
    this.buildTileChanged({ x: b.x, y: b.y });
  }

  startBridgeProject() {
    const r = this.report(startBridge(this.sim));
    if (r.ok) {
      this.sfx('build');
      this.haptic('medium');
      this.scheduleSave(true);
    }
    return r;
  }

  // ------------------------------------------------------------------ v1.8 haritada hat kurma

  /** Haritada dokunarak hat kurma aracını açar (isteğe bağlı kaynak/hedef önseçimi). */
  startLineTool(pre: { sourceId?: string; destId?: string } = {}) {
    this.ui.lineEdit = null;
    const free = this.sim.state.vehicles.find((v) => !v.lineId && !v.contractId && !v.back) ?? this.sim.state.vehicles.find((v) => !v.lineId) ?? null;
    // hedef önseçilmişse (market/eğlence kartından) en uygun kaynak önerilir; oyuncu haritada değiştirebilir
    const src = pre.sourceId ?? (pre.destId ? lineDefaults(this.sim, pre.destId).sourceId || null : null);
    this.setTool({ kind: 'line', sourceId: src, destId: null, product: null, vehicleId: free?.id ?? null, backhaul: false, note: null });
    if (pre.destId) this.lineTapBuilding(this.sim.building(pre.destId) ?? null);
    this.refreshLinePlan();
  }
  private buildingAt(t: Point) {
    return this.sim.state.buildings.find((b) => t.x >= b.x && t.x < b.x + b.w && t.y >= b.y && t.y < b.y + b.h) ?? null;
  }
  private lineTap(t: Point) {
    this.lineTapBuilding(this.buildingAt(t));
  }
  private lineTapBuilding(b: Building | null) {
    const tool = this.ui.tool;
    if (tool?.kind !== 'line') return;
    tool.note = null;
    if (!b) {
      tool.note = msg('tool.line.tapBuilding');
    } else if (!tool.sourceId) {
      if (canBeSource(this.sim, b) && b.id !== tool.destId) {
        tool.sourceId = b.id;
        // hedef zaten seçiliyse bu kaynaktan ürün alabiliyor mu?
        if (tool.destId) {
          const prods = productsBetween(this.sim, b.id, tool.destId);
          if (prods.length) tool.product = prods.includes('processed_food') ? 'processed_food' : prods[0];
          else { tool.destId = null; tool.product = null; }
        }
      } else tool.note = msg('tool.line.notSource', { name: b.name });
    } else if (b.id === tool.sourceId) {
      // seçili kaynağa yeniden dokunmak yalnızca kaynağı bırakır (hedef seçili kalır; başka kaynağa dokunulabilir)
      tool.sourceId = null;
      tool.product = null;
      tool.note = msg('tool.line.sourceCleared');
    } else {
      const prods = productsBetween(this.sim, tool.sourceId, b.id);
      if (prods.length) {
        tool.destId = b.id;
        tool.product = tool.product && prods.includes(tool.product) ? tool.product : prods.includes('processed_food') ? 'processed_food' : prods[0];
        // ambalaj biriktiren hedefte dönüş yükü varsayılan olarak önerilir (oyuncu kapatabilir)
        tool.backhaul = b.builtBy === 'player' && (b.kind === 'market' || b.kind === 'fun');
      } else if (canBeSource(this.sim, b)) {
        tool.sourceId = b.id;
        tool.destId = null;
        tool.product = null;
        tool.note = msg('tool.line.sourceChanged', { name: b.name });
      } else tool.note = msg('tool.line.notDest', { name: b.name, src: this.sim.building(tool.sourceId)!.name });
    }
    this.sfx('tap');
    this.refreshLinePlan();
  }
  private refreshLinePlan() {
    const tool = this.ui.tool;
    if (tool?.kind !== 'line') { this.ui.linePlan = null; return; }
    const plan = tool.sourceId && tool.destId && tool.product ? planLine(this.sim, tool.sourceId, tool.destId, tool.product, tool.vehicleId) : null;
    this.ui.linePlan = plan;
    const marks: { x: number; y: number; color: number; s?: number; h?: number }[] = [];
    if (plan) for (const p of plan.path) marks.push({ x: p.x, y: p.y, color: 0xffc531, s: 0.42, h: 0.1 });
    const mark = (id: string | null, color: number) => {
      const b = id ? this.sim.building(id) : null;
      if (!b) return;
      for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) marks.push({ x, y, color, s: 0.92, h: 0.06 });
    };
    mark(tool.sourceId, 0x3c8ce0);
    mark(tool.destId, 0x3cc46a);
    this.renderer?.setMarks(marks);
    this.bump();
  }
  setLineProduct(p: CargoId) {
    const tool = this.ui.tool;
    if (tool?.kind !== 'line') return;
    tool.product = p;
    this.refreshLinePlan();
  }
  /** Hat aracı için araç seçimi: hatta olmayan araçlar arasında sırayla (yoksa "araç yok") */
  cycleLineVehicle() {
    const tool = this.ui.tool;
    if (tool?.kind !== 'line') return;
    const list = this.sim.state.vehicles.filter((v) => !v.lineId);
    const ids: (string | null)[] = [...list.map((v) => v.id), null];
    const i = ids.indexOf(tool.vehicleId);
    tool.vehicleId = ids[(i + 1) % ids.length];
    this.sfx('tap');
    this.refreshLinePlan();
  }
  toggleLineBackhaulDraft() {
    const tool = this.ui.tool;
    if (tool?.kind !== 'line') return;
    tool.backhaul = !tool.backhaul;
    this.bump();
  }
  restartLine() {
    const tool = this.ui.tool;
    if (tool?.kind !== 'line') return;
    this.services.analytics.playtest.openLine();
    tool.sourceId = tool.destId = null;
    tool.product = null;
    tool.note = null;
    this.refreshLinePlan();
  }
  confirmLineTool() {
    const tool = this.ui.tool;
    const plan = this.ui.linePlan;
    if (tool?.kind !== 'line' || !plan || !tool.sourceId || !tool.destId || !tool.product) return;
    const dst = this.sim.building(tool.destId)!;
    const cap = plan.cap;
    // onay anında güncel koşullar yeniden doğrulanır (createLine → validateLine)
    const r = createLine(this.sim, {
      sourceId: tool.sourceId, destId: tool.destId, product: tool.product, vehicleId: tool.vehicleId,
      maxLoad: cap, targetStock: Math.min(LINES.defaultTarget, dst.kind === 'depot' ? LINES.defaultTarget : destCap(dst, tool.product)), minLoad: Math.min(LINES.defaultMinLoad, cap),
      backhaul: tool.backhaul,
    });
    if (!this.report(r).ok) return;
    this.services.analytics.track('line_created', { product: tool.product, via: 'map' });
    this.services.analytics.playtest.endLine('confirmed');
    this.sfx('confirm');
    this.haptic('light');
    this.scheduleSave(true);
    this.setMode('select');
  }
  setShowLines(on: boolean) {
    this.ui.showLines = on;
    try { localStorage.setItem('cd.showLines', on ? '1' : '0'); } catch { /* yalnızca tercih */ }
    this.applyToolToRenderer();
    this.bump();
  }
  /** Hat kartından dönüş yükünü aç/kapat */
  setLineBackhaul(id: string, on: boolean) {
    const l = this.sim.state.lines.find((x) => x.id === id);
    if (!l) return;
    l.backhaul = on;
    l.backSkip = null;
    this.scheduleSave();
    this.bump();
  }

  setFleetTab(tab: UIState['fleetTab']) {
    this.ui.fleetTab = tab;
    this.ui.lineEdit = null;
    this.bump();
  }
  /** Dağıtım hattı düzenleyicisini açar (yeni: hedef önerilebilir; var olan: id). */
  openLineEditor(destId: string | null = null, lineId: string | null = null) {
    const line = lineId ? this.sim.state.lines.find((l) => l.id === lineId) : null;
    const draft: LineDraft = line
      ? { sourceId: line.sourceId, destId: line.destId, product: line.product, vehicleId: line.vehicleId, maxLoad: line.maxLoad, targetStock: line.targetStock, minLoad: line.minLoad, backhaul: !!line.backhaul }
      : lineDefaults(this.sim, destId);
    if (this.ui.mode === 'build') this.setMode('select');
    this.ui.panel = 'fleet';
    this.ui.fleetTab = 'lines';
    this.ui.lineEdit = { id: line?.id ?? null, draft };
    if (window.innerWidth < 900) this.select(null);
    this.bump();
  }
  editLineDraft(patch: Partial<LineDraft>) {
    if (!this.ui.lineEdit) return;
    this.ui.lineEdit.draft = { ...this.ui.lineEdit.draft, ...patch };
    this.bump();
  }
  saveLine() {
    const e = this.ui.lineEdit;
    if (!e) return;
    const r = e.id ? updateLine(this.sim, e.id, e.draft) : createLine(this.sim, e.draft);
    if (!this.report(r).ok) return;
    if (!e.id) this.services.analytics.track('line_created', { product: e.draft.product });
    this.sfx('confirm');
    this.ui.lineEdit = null;
    this.scheduleSave(true);
    this.bump();
  }
  cancelLineEdit() {
    this.ui.lineEdit = null;
    this.bump();
  }
  toggleLine(id: string) {
    const l = this.sim.state.lines.find((x) => x.id === id);
    if (!l) return;
    setLineActive(this.sim, id, !l.active);
    this.scheduleSave();
    this.bump();
  }
  removeLine(id: string) {
    deleteLine(this.sim, id);
    this.ui.lineEdit = null;
    this.scheduleSave(true);
    this.bump();
  }

  /**
   * "Haritada göster": görevin aracını açar ve haritada uygun bölgeyi gösterir (kamera + işaret).
   * Yalnızca yönlendirir; hiçbir şey satın almaz veya kurmaz.
   */
  chapterFocus(task: ChapterTask) {
    const sim = this.sim;
    const mineOf = (k: string) => sim.state.buildings.find((b) => b.builtBy === 'player' && (b.kind === k || b.construction?.def === k));
    const look = (x: number, z: number, beacon = true) => {
      this.renderer?.cam.focus(x, z);
      if (beacon) this.renderer?.setBeacon(x, z);
    };
    const eastIds = eastParcels(sim).map((p) => p.id);
    const place = (def: BuildDefId, parcels?: number[]) => {
      const spot = suggestPlacement(sim, def, parcels);
      this.setTool({ kind: 'place', def, rot: spot?.rot ?? 0 });
      if (spot) {
        this.renderer?.setGhostSize(spot.w, spot.h);
        look(spot.x + spot.w / 2, spot.y + spot.h / 2, false);
      } else if (parcels?.length) {
        const p = sim.map.parcels.find((q) => q.id === parcels[0])!;
        look((p.x0 + p.x1 + 1) / 2, (p.y0 + p.y1 + 1) / 2);
      }
    };
    const road = (parcels?: number[]) => {
      this.setTool({ kind: 'road', road: 'local', a: null, b: null, flip: false });
      const st = suggestRoadStart(sim, parcels);
      if (st) look(st.x + 0.5, st.y + 0.5);
    };
    // Bölüm 2 hizmetleri: Nehir Mahallesi konutlarının yanına (yoksa doğu arazisine)
    const nearEast = (def: BuildDefId) => place(def, eastIds.length ? eastIds : undefined);
    switch (task.focus) {
      case 'roadTool': return road();
      case 'buildHouse': return place('house');
      case 'buildMarket': return place('market');
      case 'site': {
        const b = sim.state.buildings.find((x) => x.construction && x.construction.def !== 'bridge') ?? mineOf('house');
        if (b) this.selectAndFocus({ type: 'building', id: b.id });
        else this.chapterFocus(CHAPTER1[1]);
        return;
      }
      case 'house': {
        const b = mineOf('house');
        if (b) this.selectAndFocus({ type: 'building', id: b.id });
        return;
      }
      case 'market': case 'lines': {
        const m = sim.state.buildings.find((b) => b.builtBy === 'player' && b.kind === 'market');
        if (m && !sim.state.lines.some((l) => l.destId === m.id)) return this.openLineEditor(m.id);
        if (m) return this.selectAndFocus({ type: 'building', id: m.id });
        return this.openLineEditor();
      }
      case 'depot': {
        const d = sim.ownedDepots()[0];
        if (d) this.selectAndFocus({ type: 'building', id: d.id });
        return;
      }
      case 'bridge': {
        const b = bridgeOf(sim);
        if (b) { this.selectAndFocus({ type: 'building', id: b.id }); this.renderer?.setBeacon(b.x + 0.5, b.y + 0.5); }
        return;
      }
      case 'eastLand': {
        this.ui.buildTab = 'land';
        this.setTool({ kind: 'land', selected: null });
        const p = sim.map.parcels.filter((q) => q.x0 >= sim.map.eastX && !q.corner && !sim.state.land.owned.includes(q.id))
          .sort((a, b) => Math.abs((a.y0 + a.y1) / 2 - sim.map.bridge.y) - Math.abs((b.y0 + b.y1) / 2 - sim.map.bridge.y))[0];
        if (p) {
          (this.ui.tool as { kind: 'land'; selected: number | null }).selected = p.id;
          this.refreshParcels();
          look((p.x0 + p.x1 + 1) / 2, (p.y0 + p.y1 + 1) / 2);
        }
        this.bump();
        return;
      }
      case 'eastRoad': return road(eastIds.length ? eastIds : undefined);
      case 'eastHouse': return place('house', eastIds.length ? eastIds : undefined);
      case 'buildPark': return nearEast('park');
      case 'buildSchool': return nearEast('school');
      case 'buildFun': return nearEast('fun');
      case 'upgradeHouse': {
        // gelişmeye en yakın konutun kartı: eksik hizmetler orada yazılır
        // v2.0: yükseltilebilir konut varsa önizleme penceresi açılır; yoksa gelişmeye en yakın konutun kartı (eksikler orada)
        const hs = sim.state.buildings.filter((b) => b.builtBy === 'player' && b.kind === 'house');
        const h = hs.sort((a, b) => (b.upgrade ? 1 : 0) - (a.upgrade ? 1 : 0) || (b.dev?.ready ? 1 : 0) - (a.dev?.ready ? 1 : 0) || (b.dev?.up ?? 0) - (a.dev?.up ?? 0) || (b.x >= sim.map.eastX ? 1 : 0) - (a.x >= sim.map.eastX ? 1 : 0))[0];
        if (!h) return;
        this.selectAndFocus({ type: 'building', id: h.id });
        if (h.dev?.ready && !h.upgrade) { this.ui.modal = { kind: 'upgrade', id: h.id }; this.bump(); }
        else this.toggleInfo(true);
        return;
      }
      case 'funLine': {
        const f = mineOf('fun');
        if (f && !f.construction) return this.openLineEditor(f.id);
        if (f) return this.selectAndFocus({ type: 'building', id: f.id });
        return nearEast('fun');
      }
      case 'secondLine': {
        // Nehir Mahallesine hizmet veren kendi marketin varsa ona hat; yoksa nehir konutlarının yanına market yeri öner
        const m = riverMarkets(sim)[0];
        if (m && !m.construction) return this.openLineEditor(m.id);
        const site = sim.state.buildings.find((b) => b.construction?.def === 'market' && b.x >= sim.map.eastX - 1);
        if (site) return this.selectAndFocus({ type: 'building', id: site.id });
        return nearEast('market');
      }
      case 'depotChoice':
        this.ui.modal = { kind: 'depotChoice' };
        this.bump();
        return;
    }
  }

  /** Katalogdaki köprü projesi: köprü kartını açar ve gösterir */
  focusBridge() {
    const b = bridgeOf(this.sim);
    if (!b) return;
    this.setMode('select');
    this.selectAndFocus({ type: 'building', id: b.id });
    this.renderer?.setBeacon(b.x + 0.5, b.y + 0.5);
  }

  /** Depo kararı (Bölüm 2): doğuya yeni depo veya ana depoyu genişletme */
  chooseDepot(choice: 'east' | 'expand') {
    this.ui.modal = null;
    if (choice === 'east') {
      const eastIds = eastParcels(this.sim).map((p) => p.id);
      const spot = suggestPlacement(this.sim, 'depot', eastIds.length ? eastIds : undefined);
      this.setTool({ kind: 'place', def: 'depot', rot: spot?.rot ?? 0 });
      if (spot) {
        this.renderer?.setGhostSize(spot.w, spot.h);
        this.renderer?.cam.focus(spot.x + spot.w / 2, spot.y + spot.h / 2);
      }
    } else {
      const d = mainDepot(this.sim);
      if (d) this.selectAndFocus({ type: 'building', id: d.id });
    }
    this.bump();
  }

  // ---------------------------------------------------------------- şehir kurma öğreticisi
  startBuildTutorial() {
    this.sim.state.buildTutorial = { step: 0, active: true, completed: false, offered: true };
    this.ui.buildTab = 'roads';
    this.bump();
  }
  skipBuildTutorial() {
    this.sim.state.buildTutorial.active = false;
    this.bump();
  }
  advanceBuildTutorial() {
    const bt = this.sim.state.buildTutorial;
    bt.step++;
    if (bt.step >= BUILD_TUTORIAL_STEPS.length) {
      bt.active = false;
      bt.completed = true;
      this.sim.notify('success', msg('btut.done'), 'btut-done', 0);
    }
    this.bump();
  }

  follow(id: string | null) {
    this.ui.following = id;
    this.renderer?.followVehicle(id);
    this.bump();
  }
  rotate(dir: 1 | -1) {
    this.renderer?.rotate(dir);
  }
  /** 2.9: kamerayı başlangıç yönüne çevir (konum korunur) */
  resetView() {
    this.renderer?.resetView();
  }
  recenter() {
    this.follow(null);
    this.renderer?.recenter();
  }

  // ------------------------------------------------------------------ zaman
  togglePause() {
    this.ui.paused = !this.ui.paused;
    this.bump();
  }
  setSpeed(s: Speed) {
    this.ui.speed = s;
    this.ui.paused = false;
    this.bump();
  }

  // ------------------------------------------------------------------ oyun eylemleri
  accept(id: string) { return this.report(acceptContract(this.sim, id)); }
  /** UI-3 (3.38.0): seçili araçları bekleyen işlere toplu ata (plan: cardView.planBatchAssign). Döner: atanan sayısı. */
  batchAssign(vehicleIds: string[]) {
    const plan = planBatchAssign(this.sim, vehicleIds);
    let n = 0;
    for (const p of plan) if (this.assign(p.contractId, p.vehicleId).ok) n++;
    if (n > 0) this.info('success', msg('fleet.batchDone', { n }));
    else { this.info('error', msg('fleet.batchNone')); this.sfx('error'); }
    this.bump();
    return n;
  }
  assign(contractId: string, vehicleId: string) {
    const r = this.report(assignVehicle(this.sim, contractId, vehicleId));
    // 3.24: rehberli ilk teslimatta panel kapanır, kamera minibüsü izler: yükün gerçekten yola çıktığı görülür
    if (r.ok && deliveryIntroOn(this.sim.state) && this.sim.state.tutorial.active && this.sim.state.progress.totalDeliveries === 0) {
      this.setPanel('none');
      this.follow(vehicleId);
      this.renderer?.cam.zoomTo(6.5); // orta mesafe: araç sınıfı ve kasadaki yük plakası okunur
    }
    return r;
  }
  /** 3.24 makbuzdaki "sıradaki yatırım" seçimi: yalnız ilgili aracı açar; para harcamaz */
  investChoice(kind: 'house' | 'land' | 'contracts') {
    this.closeModal();
    if (kind === 'contracts') { this.setPanel('contracts'); return; }
    if (kind === 'land') { this.goToLand(); return; }
    const task = CHAPTER1.find((x) => x.id === 'houseSite');
    if (task) this.chapterFocus(task);
  }
  buy(type: VehicleTypeId, depotId: string) { return this.report(buyVehicle(this.sim, type, depotId)); }
  sell(id: string) {
    const r = this.report(sellVehicle(this.sim, id));
    if (r.ok && this.ui.selection?.id === id) this.select(null);
    return r;
  }
  sendHome(id: string) { return this.report(sendHome(this.sim, id)); }

  /**
   * Bilgi kartındaki "Teslimat başlat": bu işletmeyi içeren açık (veya kabul edilmiş ama araçsız)
   * sözleşmeyi kabul eder ve uygun boşta araca atar. Sözleşme yoksa veya araç yoksa nedenini söyler.
   */
  quickDeliveryCheck(buildingId: string): Check {
    const sim = this.sim;
    const cs = sim.state.contracts.filter((c) => (c.sourceId === buildingId || c.destId === buildingId) && (c.status === 'open' || (c.status === 'accepted' && !c.vehicleId)));
    if (!cs.length) return { ok: false, reason: msg('info.noOpenContract') };
    if (!sim.state.vehicles.some((v) => v.state === 'idle' && !v.contractId)) return { ok: false, reason: msg('info.noIdleVehicle') };
    return { ok: true };
  }
  quickDelivery(buildingId: string): Check {
    const sim = this.sim;
    const pre = this.quickDeliveryCheck(buildingId);
    if (!pre.ok) return this.report(pre);
    const cs = sim.state.contracts
      .filter((c) => (c.sourceId === buildingId || c.destId === buildingId) && (c.status === 'open' || (c.status === 'accepted' && !c.vehicleId)))
      .sort((a, b) => (a.status === 'accepted' ? -1 : 0) - (b.status === 'accepted' ? -1 : 0) || b.payment - a.payment);
    let last: Check = { ok: false, reason: msg('info.noIdleVehicle') };
    for (const c of cs) {
      if (c.status === 'open') {
        if (!canAccept(sim, c).ok) continue;
      }
      const rec = recommendVehicleType(sim, c);
      const vs = sim.state.vehicles
        .filter((v) => v.state === 'idle' && !v.contractId)
        .sort((a, b) => (a.type === rec ? -1 : 0) - (b.type === rec ? -1 : 0));
      if (c.status === 'open') {
        // kabul etmeden önce atanabilecek bir araç var mı? (sözleşme boşa kabul edilmesin)
        const probe = { ...c, status: 'accepted' as const, deadline: sim.state.time + c.durationHours * SIM_SECONDS_PER_GAME_HOUR };
        if (!vs.some((v) => canAssign(sim, probe, v).ok)) {
          last = { ok: false, reason: msg('info.noIdleVehicle') };
          continue;
        }
        const r = this.accept(c.id);
        if (!r.ok) { last = r; continue; }
      }
      for (const v of vs) {
        if (!canAssign(sim, c, v).ok) continue;
        const r = this.assign(c.id, v.id);
        if (r.ok) {
          this.selectAndFocus({ type: 'vehicle', id: v.id });
          return r;
        }
        last = r;
      }
    }
    return this.report(last);
  }
  upgrade(depotId: string, kind: UpgradeKind) { const r=this.report(upgradeDepot(this.sim, depotId, kind));if(r.ok){this.sfx('build');this.scheduleSave(true);}return r; }

  // ------------------------------------------------------------------ ayarlar
  async updateSettings(patch: Partial<Settings>) {
    const prev = this.settings;
    this.settings = await this.services.settings.update(patch);
    if (patch.lang) setLang(patch.lang);
    if (patch.musicVolume !== undefined || patch.sfxVolume !== undefined || patch.ambienceVolume !== undefined) this.audio.setVolumes(this.settings.musicVolume, this.settings.sfxVolume, this.settings.ambienceVolume ?? 0.6);
    if (patch.analyticsConsent) { this.services.analytics.consent = patch.analyticsConsent; this.services.crash.consent = patch.analyticsConsent; }
    const gfx = (['quality', 'reducedMotion', 'shadows', 'effects', 'crowd'] as const).some((k) => patch[k] !== undefined && patch[k] !== prev[k]);
    if (gfx) this.rebuildRenderer();
    if (patch.appearance) this.renderer?.applyAppearance(this.appearance());
    if (patch.cityLife !== undefined) this.renderer?.setAmbient(patch.cityLife);
    if (this.renderer && (patch.weather !== undefined || patch.dayNight !== undefined)) { this.renderer.opts.weather = this.settings.weather; this.renderer.opts.dayNight = this.settings.dayNight; }
    this.bump();
  }

  // ------------------------------------------------------------------ ödüllü reklam
  rewardedStatus(placement: RewardPlacement, contractId?: string): Check {
    if (placement === 'sponsor_bonus') {
      const c = this.sim.contract(contractId ?? null);
      if (!c) return { ok: false, reason: msg('r.notFound') };
      const chk = canClaimSponsor(this.sim, c);
      if (!chk.ok) return chk;
    } else if (placement === 'offline_double') {
      const chk = canClaimOffline(this.sim);
      if (!chk.ok) return chk;
    } else {
      const chk = canRefreshOffers(this.sim);
      if (!chk.ok) return chk;
    }
    if (!canOfferRewarded(DEFAULT_REWARDED, this.policy, Date.now())) return { ok: false, reason: msg('ad.dailyLimit') };
    if (!this.services.consent.state.canRequestAds) return { ok: false, reason: msg('ad.unavailableConsent') };
    if (!this.services.ads.isRewardedReady()) return { ok: false, reason: msg('ad.notReady') };
    return { ok: true };
  }

  /** Oyuncunun açıkça başlattığı ödüllü reklam: önce ödül ve isteğe bağlılık gösterilir. */
  openRewarded(placement: RewardPlacement, contractId?: string) {
    this.ui.modal = { kind: 'rewarded', placement, contractId };
    this.services.analytics.track('rewarded_ad_offered', { placement });
    this.bump();
  }

  async watchRewarded(placement: RewardPlacement, contractId?: string) {
    const chk = this.rewardedStatus(placement, contractId);
    if (!chk.ok) return this.report(chk);
    this.ui.modal = null;
    // reklam süresince simülasyon ve ses durur: sözleşme süresi reklam yüzünden işlemez
    this.pauseReasons.add('ad');
    this.audio.suspend('ad');
    this.bump();
    let res;
    try {
      res = await this.services.ads.showRewarded(placement);
    } finally {
      this.pauseReasons.delete('ad');
      this.audio.resume('ad');
      this.acc = 0;
    }
    if (res.status === 'earned') {
      this.policy = recordRewarded(this.policy, Date.now());
      void this.persistPolicy();
      const r = placement === 'sponsor_bonus' ? claimSponsorBonus(this.sim, contractId!, res.rewardId)
        : placement === 'offline_double' ? claimOffline(this.sim, res.rewardId)
        : refreshOffers(this.sim, res.rewardId);
      if (r.ok) {
        this.services.analytics.track('rewarded_ad_completed', { placement });
        this.haptic('success');
        this.scheduleSave(true);
      } else this.report(r);
    } else if (placement === 'offline_double') {
      // 3.6: reklam tamamlanmadıysa teklif kaybolmaz; çarpansız tutar verilir
      this.services.analytics.track('ad_failed', { placement, reason: res.status });
      this.collectOffline();
      this.info('info', msg('offline.adFallback'));
    } else if (res.status === 'dismissed') {
      this.services.analytics.track('ad_failed', { placement, reason: 'dismissed' });
      this.info('info', msg('ad.dismissedNoReward'));
    } else {
      this.services.analytics.track('ad_failed', { placement, reason: res.status });
      this.info('warning', msg('ad.failed'));
    }
    this.bump();
  }

  // ------------------------------------------------------------------ geçiş reklamı
  private playerBusy() {
    return this.ui.mode === 'build' || this.ui.panel !== 'none' || this.ui.overlay !== 'none' || !!this.ui.modal || !!this.ui.selection;
  }

  /** Geçiş reklamı kararı (gösterilmeden): neden gösterilmeyeceğini döner (test ve tanılama için). */
  interstitialDecision(op: InterstitialOpportunity) {
    return this.decide(op);
  }
  private decide(op: InterstitialOpportunity) {
    return decideInterstitial(DEFAULT_INTERSTITIAL, this.policy, {
      opportunity: op,
      // öğretici, şehir kurma öğreticisi ve Bölüm 1 boyunca geçiş reklamı yok (ilk oturumda baskı kurulmaz)
      tutorialActive: (this.sim.state.tutorial.active && !this.sim.state.tutorial.completed) || this.sim.state.buildTutorial.active || !this.sim.state.chapter.completed
        || !!firstSessionShield(this.sim, !!this.pendingReceipt || this.ui.modal?.kind === 'first-receipt'),
      hasNoAds: this.services.entitlements.has('no_ads'),
      canRequestAds: this.services.consent.state.canRequestAds,
      adReady: this.services.ads.isInterstitialReady(),
      playerBusy: this.playerBusy(),
      nowMs: Date.now(),
    });
  }

  async interstitialOpportunity(op: InterstitialOpportunity) {
    const d = this.decide(op);
    if (!d.show) return false; // uygun değilse atla; sonraya biriktirme
    this.pauseReasons.add('ad');
    this.audio.suspend('ad');
    this.bump();
    let shown = false;
    try {
      shown = (await this.services.ads.showInterstitial()).shown;
    } finally {
      this.pauseReasons.delete('ad');
      this.audio.resume('ad');
      this.acc = 0;
    }
    if (shown) {
      this.policy = recordInterstitial(this.policy, Date.now());
      void this.persistPolicy();
      this.services.analytics.track('interstitial_shown', { opportunity: op });
    }
    this.bump();
    return shown;
  }

  /** Tarayıcı demosunda sahte reklam katmanını gösterir. */
  private presentMockAd(kind: 'rewarded' | 'interstitial', seconds: number) {
    return new Promise<'completed' | 'closed_early'>((resolve) => {
      this.ui.mockAd = { kind, seconds, resolve: (r) => { this.ui.mockAd = null; this.bump(); resolve(r); } };
      this.bump();
    });
  }

  // ------------------------------------------------------------------ mağaza
  async loadStoreProducts() {
    this.ui.storeProducts = null;
    this.bump();
    this.ui.storeProducts = await this.services.purchases.getProducts(SELLABLE.map((p) => p.id));
    this.bump();
  }

  async buyProduct(id: ProductId) {
    if (this.ui.storeBusy) return;
    if (this.ui.lookPreview) this.endPreview(false);
    this.ui.storeBusy = id;
    this.bump();
    this.services.analytics.track('purchase_started', { product: id });
    const result = await this.services.purchases.purchase(id);
    this.ui.storeBusy = null;
    if (result.status === 'success' || result.status === 'already_owned') {
      await this.services.entitlements.reconcile();
      if (result.status === 'success') {
        this.services.analytics.track('purchase_completed', { product: id });
        this.haptic('success');
        this.sfx('level');
      }
      // koleksiyon paketi: doğrudan "Uygula" akışı (hak mağazadan doğrulandıysa)
      if (COLLECTIONS[id] && this.owns(id)) {
        this.ui.collectionNote = msg(result.status === 'success' ? 'collection.thanks' : 'purchase.already_owned');
        this.openCollection(id);
        return;
      }
    } else if (result.status === 'error') {
      this.services.analytics.track('purchase_failed', { product: id, code: result.code });
    } else if (result.status === 'cancelled') {
      this.services.analytics.track('purchase_failed', { product: id, code: 'cancelled' });
    } else if (result.status === 'pending') {
      this.services.analytics.track('purchase_pending', { product: id });
    }
    this.ui.modal = { kind: 'purchase-result', product: id, result };
    this.bump();
  }

  async restorePurchases() {
    if (this.ui.storeBusy) return;
    this.ui.storeBusy = 'restore';
    this.bump();
    const r = await this.services.purchases.restore();
    this.ui.storeBusy = null;
    if (r.ok) {
      const n = r.entitlements.active.length;
      this.services.analytics.track('purchase_restored', { n });
      this.ui.modal = { kind: 'message', title: msg('store.restoreTitle'), body: n ? msg('store.restoreOk', { n }) : msg('store.restoreNone') };
    } else {
      this.ui.modal = { kind: 'message', title: msg('store.restoreTitle'), body: msg(`store.err.${r.code}`) };
    }
    this.bump();
  }

  owns(id: ProductId) {
    return productById(id).grants.every((g) => this.services.entitlements.has(g));
  }

  // ------------------------------------------------------------------ 3.12 Günün Rotası
  /** günlük oturumdan önce açık olan şehrin yuva bilgisi (oturumda kayıt yapılmaz; menüye dönünce geri gelir) */
  private dailyPrevActive: UIState['active'] = null;
  dailyRecords: DailyRecords = { days: {} };
  async loadDailyRecords() {
    try { this.dailyRecords = parseRecords(await this.services.kv.get('cd.daily')); } catch { /* boş */ }
    this.bump();
  }
  dailyInfo() {
    const key = this.todayKey();
    const si = dailyStreakInfo(this.dailyRecords, key);
    return { key, best: this.dailyRecords.days[key]?.best ?? null, tries: this.dailyRecords.days[key]?.tries ?? 0, streak: si.streak, restUsedThisWeek: si.restUsedThisWeek };
  }
  /** Bugünün şehrini açar. Açık şehir önce kaydedilir (kaydedilemezse oturum başlamaz); günlük oturum hiçbir yuvaya yazmaz. */
  async startDaily() {
    if (this.ui.screen === 'game' && this.ui.active && !this.ui.daily) {
      if (!(await this.saveNow('manual'))) { this.ui.modal = { kind: 'menu-save-failed', error: this.ui.saveErrorKind ?? 'write' }; this.bump(); return; }
    }
    if (!this.ui.daily) this.dailyPrevActive = this.ui.active;
    const key = this.todayKey();
    const sim = Sim.newGame(dailySeed(key));
    // rehber ve öğretici kapalı: herkes aynı başlangıçtan, aynı kurallarla
    if (!sim.state.chapter.flags.includes('guideOff')) sim.state.chapter.flags.push('guideOff');
    sim.state.tutorial.active = false;
    this.ui.active = null; // kayıt kapalı (saveNow yuva yoksa yazmaz)
    this.playMs = 0;
    this.enterGame(sim);
    this.ui.guideIntro = null;
    this.ui.daily = dailyStart(sim, key);
    this.applyWeekTheme();
    this.ui.paused = true;
    this.ui.modal = { kind: 'daily-intro' };
    this.services.analytics.track('daily_started', { key });
    this.bump();
  }
  beginDaily() {
    if (this.ui.modal?.kind === 'daily-intro') this.ui.modal = null;
    this.ui.paused = false;
    this.bump();
  }
  private tickDaily() {
    const d = this.ui.daily;
    if (!d || this.ui.modal?.kind === 'daily-result' || !dailyOver(this.sim, d)) return;
    const result = dailyScore(this.sim, d);
    const { record } = recordResult(this.dailyRecords, d.key, result.score);
    void this.services.kv.set('cd.daily', JSON.stringify(this.dailyRecords)).catch(() => undefined);
    this.ui.paused = true;
    this.ui.modal = { kind: 'daily-result', result, best: this.dailyRecords.days[d.key].best, record, streak: dailyStreak(this.dailyRecords, d.key) };
    this.services.analytics.track('daily_finished', { key: d.key, score: result.score });
    this.sfx('cash');
    this.bump();
  }
  /** Canlı puan (üst şeritte) */
  dailyLive() {
    const d = this.ui.daily;
    return d ? dailyScore(this.sim, d) : null;
  }

  // ------------------------------------------------------------------ öğretici
  skipTutorial() {
    const t = this.sim.state.tutorial;
    t.active = false;
    if (this.ui.guideIntro != null) { this.ui.guideIntro = null; this.ui.paused = this.guidePausedBefore; }
    this.bump();
  }
  /** 3.8 rehber tanışması: oyun durur, üç balon; sonra öğretici adımları. */
  private guidePausedBefore = false;
  startGuideIntro() {
    this.guidePausedBefore = this.ui.paused;
    this.ui.guideIntro = 0;
    this.ui.paused = true;
    this.bump();
  }
  guideNext() {
    if (this.ui.guideIntro == null) return;
    this.sfx('tap');
    if (this.ui.guideIntro >= 2) { this.ui.guideIntro = null; this.ui.paused = this.guidePausedBefore; this.captureCamStart(); }
    else this.ui.guideIntro++;
    this.bump();
  }
  /** Rehberi kapat: Bölüm 1 yönlendirmesi (görev çipi kalır) ve varsa eski öğretici. Kayıtta bölüm bayrağı olarak durur. */
  guideSkip() {
    this.sfx('tap');
    const f = this.sim.state.chapter.flags;
    if (!f.includes('guideOff')) f.push('guideOff');
    this.skipTutorial();
    this.scheduleSave(true);
  }
  restartTutorial() {
    const t = this.sim.state.tutorial;
    t.active = true;
    t.step = 0;
    t.completed = false;
    this.sim.state.chapter.flags = this.sim.state.chapter.flags.filter((x) => x !== 'guideOff' && x !== 'deliveryIntro318');
    this.captureCamStart();
    this.startGuideIntro();
    this.services.analytics.track('tutorial_started', { restart: true });
    this.bump();
  }
  private captureCamStart() {
    const c = this.renderer?.cam;
    if (c) this.camStart = { x: c.target.x, z: c.target.z, zoom: c.zoom, yaw: c.yaw };
  }
  /** 3.31 anlatıcı haberi: kapat (bir kez görülür) ya da ilgili ekranı aç. */
  newsDone(id: string, go: NewsAction = null) {
    markNewsSeen(this.sim, id); this.sfx('tap');
    if (go === 'farm') {
      const f = this.sim.state.fields?.find((q) => q.sample) ?? this.sim.state.fields?.[0];
      this.startField('wheat');
      const tool = this.ui.tool;
      if (f && tool?.kind === 'field') { tool.selected = f.id; this.refreshFieldMarks(); this.renderer?.cam.focus(f.x + 1.5, f.y + 1.5); }
    } else if (go) {
      const depotId = go === 'port' ? this.sim.state.port?.depotId ?? this.sim.ownedDepots()[0]?.id : this.sim.ownedDepots()[0]?.id;
      if (depotId) { this.openOperations(depotId); this.operationsView(go); }
    }
    this.scheduleSave(true); this.bump();
  }
  focusFounding() {
    const phase = foundingPhase(this.sim);
    if (phase === 'depot') {
      const spot = suggestPlacement(this.sim, 'depot');
      this.setTool({ kind: 'place', def: 'depot', rot: spot?.rot ?? 0 });
      if (spot) this.renderer?.cam.focus(spot.x + spot.w / 2, spot.y + spot.h / 2);
      else this.goToLand();
    } else if (phase === 'roads') {
      const d = this.sim.ownedDepots()[0];
      const exit = foundingRoadExit(this.sim);
      // 3.24: başlangıç ucu depo girişinde hazır; oyuncu yalnız bölge yolunun ucuna dokunur, önizler ve onaylar
      this.setTool({ kind: 'road', road: 'local', a: null, b: null, flip: false });
      if (d) { const tool = this.ui.tool; if (tool?.kind === 'road') { tool.a = { ...d.access }; this.refreshRoadPlan(); } }
      if (d) this.renderer?.cam.focus(exit ? (d.access.x + exit.x) / 2 + .5 : d.access.x + .5, exit ? (d.access.y + exit.y) / 2 + .5 : d.access.y + .5);
    }
  }
  /** 3.24: ilk teslimat makbuzu, sözleşmeyi taşıyan araç dönüşünü bitirince (masraf kesinleşince) bir kez açılır. */
  private pendingReceipt: string | null = null;
  private tickReceipt() {
    const id = this.pendingReceipt;
    if (!id || this.ui.modal) return;
    const busy = this.sim.state.vehicles.some((v) => v.state === 'returning' && (v.contractId === id || v.contractId == null));
    if (busy) return;
    this.pendingReceipt = null;
    this.ui.following = null;
    this.renderer?.followVehicle(null);
    this.ui.modal = { kind: 'first-receipt', contractId: id };
    this.sfx('cash');
    this.bump();
  }
  private updateTutorial() {
    this.tickReceipt();
    if (foundingPhase(this.sim) === 'roads' && foundingConnected(this.sim)) {
      this.sim.state.chapter.flags.push('foundingConnected');
      if (!this.sim.state.chapter.flags.includes('guideOff')) {
        startDeliveryIntro(this.sim.state);
        this.setMode('select');
      }
      this.scheduleSave(true);
      this.bump();
    }
    const t = this.sim.state.tutorial;
    if (!t.active || t.completed || !this.renderer) return;
    const s = this.sim.state;
    if (deliveryIntroOn(s)) {
      if (tickDeliveryIntro(s, this.ui.panel === 'contracts')) {
        if (t.completed) {
          this.services.analytics.track('tutorial_completed', { sim_seconds: Math.round(s.time) });
          // 3.24: ilk teslimatın makbuzu kendiliğinden açılır (reklam yok); kayıtlı sözleşme sonucundan okunur
          // Dönüş yolunun masrafı da sözleşmeye yazılır: makbuz araç depoya dönüp hesap kesinleşince açılır (tickReceipt).
          const done = s.contracts.filter((c) => !c.internal && c.status === 'completed').sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))[0];
          if (done) this.pendingReceipt = done.id;
          else this.info('success', msg('intro318.done'));
        }
        this.scheduleSave(true);
        this.bump();
      }
      return;
    }
    const cam = this.renderer.cam;
    const any = (st: string[]) => s.contracts.some((c) => st.includes(c.status));
    const step = TUTORIAL_STEPS[t.step];
    const done: Record<(typeof TUTORIAL_STEPS)[number], () => boolean> = {
      pan: () => this.ui.panel !== 'none' || Math.hypot(cam.target.x - this.camStart.x, cam.target.z - this.camStart.z) > 3 || Math.abs(cam.zoom - this.camStart.zoom) > 2 || Math.abs(cam.yaw - this.camStart.yaw) > 1,
      openContracts: () => this.ui.panel === 'contracts',
      accept: () => any(['accepted', 'in_transit', 'completed']),
      assign: () => any(['in_transit', 'completed']),
      follow: () => this.ui.selection?.type === 'vehicle' || !!this.ui.following,
      deliver: () => s.progress.totalDeliveries >= 1,
      upgrade: () => s.progress.upgradesBought >= 1,
      goal: () => this.ui.panel === 'company',
    };
    if (done[step]()) {
      t.step++;
      if (t.step >= TUTORIAL_STEPS.length) {
        t.completed = true;
        t.active = false;
        this.services.analytics.track('tutorial_completed', { sim_seconds: Math.round(s.time) });
        this.info('success', msg('guide.done'));
      }
      this.bump();
    }
  }

  goalList() {
    return GOALS;
  }
}

function readShowLines() {
  try { return localStorage.getItem('cd.showLines') !== '0'; } catch { return true; }
}

