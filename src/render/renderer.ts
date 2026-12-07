import { foundingPhase, foundingRoadExit } from '../sim/founding';
import { quayTotal, shipPhase } from '../sim/port';
import { FieldsView } from './fieldsView';
import { cityLifeRoads, cityLifeDemand } from '../sim/cityLife';
import { depotWorkProgress } from '../sim/depotWorks';
import * as THREE from 'three';
import { OperationsScene } from './OperationsScene';
import { capacityOf } from '../sim/traffic';
import { DISTRICTS, districtActive, districtHouses } from '../sim/identity';
import { identityOf } from '../sim/identity';
import { HOUSING, lineColor } from '../config/city';
import { BUSINESS_DEFS, DEPOT, PRODUCTS, SIM_DT, VEHICLE_TYPES, type VehicleTypeId } from '../config/balance';
import { facadeById, liveryById, logoById, type Appearance } from '../config/cosmetics';
import { t, tm } from '../i18n';
import type { Sim } from '../sim/sim';
import type { Building, MoneyEvent, Vehicle } from '../sim/types';
import { CameraController } from './camera';
import { buildVehicle, logoTexture, setNightGlow, type VehicleStyle } from './models';
import { COMPANY_COLORS } from '../config/cosmetics';
import { missingFor } from '../sim/services';
import { WeatherView } from './weather';
import type { QualityProfile } from './quality';
import { RainRipples } from './water';
import { upgradeReady, upgradeStage } from '../sim/upgrade';
import { WorldRenderer, disposeObject } from './worldRenderer';
import { AmbientLife } from './ambient';
import { shoreX } from './coast';
import { SiteCrew, type SiteInfo } from './siteCrew';
import { siteActivity } from '../sim/city';
import { growthProgress } from '../sim/growth';
import { roadSpeedAt } from '../sim/pathfinding';
import { siteStage } from '../sim/city';

const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
import type { Point } from '../sim/types';
import { RoadBuildFx, RoadPlanView, type PlanState } from './roadFx';
import { Cutaway, cutawayKind } from './cutaway';
/** 3.13: kullanıcı isteği — bina seçilince çatı kalkıp içi görünmesin. true yapılırsa 3.10 kesiti geri gelir. */
const CUTAWAY_ON = false;

export type Selection = { type: 'building' | 'vehicle'; id: string } | null;
/** v2.0: yayaya dokunma da seçilebilir (seçim değil, kısa bilgi kartı) */
export type PickResult = Selection | { type: 'ped'; id: string } | { type: 'object'; id: string };

export interface RendererCallbacks {
  onPick: (p: PickResult) => void;
  onOperationStation?: (s:'stock'|'docks'|'works') => void;
  /** İnşa modunda nişangâhın altındaki hücre değişti. */
  onBuildTile: (t: { x: number; y: number } | null) => void;
  onCancel: () => void;
  /** Araç modunda (yol/arazi) haritaya dokunuldu: dokunulan hücre. */
  onToolTap?: (t: { x: number; y: number }) => void;
  /** Oyuncu haritayla etkileşti (aktif oynayış ölçümü için). */
  onInteract: () => void;
  /** WebGL bağlamı kayboldu / geri geldi */
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

export interface RendererOptions {
  quality: QualityProfile;
  appearance: Appearance;
  reducedMotion: boolean;
  /** Görsel şehir hayatı (sivil trafik, yayalar, duman). Simülasyonu etkilemez. */
  ambient?: boolean;
  /** Azaltılmış efekt: ürün uçuşu, parçacık ve durum halkaları gösterilmez (oyun durumu etkilenmez) */
  lowFx?: boolean;
  /** v1.9 hava efektleri (bulut, yağmur) — yalnızca görsel */
  weather?: boolean;
  /** v1.9 gece-gündüz döngüsü (false: sabit gündüz) */
  dayNight?: boolean;
}

interface VehicleView {
  group: THREE.Group;
  cargoPlate: THREE.Mesh;
  heading: number;
  shown: THREE.Vector3;
  type: VehicleTypeId;
  /** v1.9 kaplama imzası (araç bazında görünüm değişince yeniden kurulur) */
  sig?: string;
  /** Yükleme/boşaltmada araç ile bina arasında gidip gelen palet (görsel) */
  crate?: THREE.Mesh;
  /** 2.8: dönen aks ağları (içe aktarılmış tır) */
  wheels?: { mesh: THREE.Mesh; radius: number }[];
}

interface Burst {
  mesh: THREE.InstancedMesh;
  vel: THREE.Vector3[];
  pos: THREE.Vector3[];
  age: number;
  active: boolean;
}

const LANE = 0.2;
const TAP_SLOP_TOUCH = 12; // px: bunun altındaki hareket dokunma sayılır
const TAP_SLOP_MOUSE = 6;
const TAP_MAX_MS = 450;

export class GameRenderer {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  cam: CameraController;
  private world!: WorldRenderer;
  private vehicles = new Map<string, VehicleView>();
  private vehicleRoot = new THREE.Group();
  private raycaster = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private selection: Selection = null;
  /** 3.10 seçili binanın kesiti (çatı kalkar, iç görünür) */
  readonly cutaway = new Cutaway();
  private selBox: THREE.Group;
  private selFill: THREE.Mesh;
  private selRing: THREE.Mesh;
  private routeMesh: THREE.Mesh;
  private routePin: THREE.Mesh;
  private routeTimer = 0;
  private preview: THREE.Mesh;
  private previewEdges: THREE.LineSegments;
  private mode: 'select' | 'build' | 'tool' = 'select';
  private ghostSize = { w: 3, h: 3 };
  private ghostArrow: THREE.Mesh;
  private marks: THREE.InstancedMesh;
  /** v1.7 trafik katmanı (yol araçlarında): yoğun ve tıkalı yol hücreleri */
  private trafficLayer: THREE.InstancedMesh | null = null;
  private trafficOn = false;
  private trafficKey = '';
  /** v1.8 dağıtım hattı güzergâhları (renkli şeritler; çakışanlar yana kaydırılır) */
  private lineGroup = new THREE.Group();
  private linesOn = false;
  private linesKey = '';
  /** Yerleştirme önizlemesi: yürüme menzili halkası (park) */
  private covRing: THREE.Mesh;
  /** "Haritada göster": hedef bölgede kısa süre nabız atan işaret */
  private beacon: THREE.Group;
  /** 3.7 yol önizlemesi ve döşeme dalgası (görsel) */
  private roadPlan = new RoadPlanView();
  private roadFx = new RoadBuildFx();
  private beaconLeft = 0;
  /** Araç durum geçişleri: yola çıkış (yeşil) ve varış (sarı) halkaları */
  private pulses: { mesh: THREE.Mesh; age: number }[] = [];
  private vState = new Map<string, string>();
  private flyers: { el: HTMLDivElement; from: THREE.Vector3; to: THREE.Vector3; age: number }[] = [];
  private buildTile: { x: number; y: number } | null = null;
  private overlay: HTMLDivElement;
  private bars = new Map<string, HTMLDivElement>();
  private labels = new Map<string, HTMLDivElement>();
  /** 3.11 depoda boşta bekleyen aracın kalıcı park yeri */
  private parkSlots = new Map<string, { depot: string; slot: number }>();
  private labelFrame = 0;
  private moneyPool: HTMLDivElement[] = [];
  private bursts: Burst[] = [];
  private pointers = new Map<number, { x: number; y: number }>();
  private downAt: { x: number; y: number; t: number; touch: boolean } | null = null;
  private pinchDist = 0;
  private time = 0;
  private disposed = false;
  private cleanup: (() => void)[] = [];
  private sun: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private baseLight = { hemi: 1, sun: 2.6 };
  private ambient: AmbientLife | null = null;
  private foundingActive = false;
  private lifeLandKey = '';
  /** v2.0 yaşayan şantiye (yalnızca görsel) */
  crew: SiteCrew | null = null;
  private crewTimer = 0;
  /** Çizilen kare sayısı (testler gerçek kare ilerlemesini bekler) */
  frameNo = 0;
  private districtTimer = 0;
  private districtFor: AmbientLife | null = null;
  private smokeDirty = true;
  private forklifts: THREE.Object3D[] = [];
  /** Şehir hayatı hız çarpanı: simülasyon duraklatılınca 0 (oyun belirler) */
  ambientRate = 1;
  private operations: OperationsScene | null = null;
  /** 3.33 oyuncu tarlaları */
  readonly fieldsView = new FieldsView(() => this.opts.quality.decorDensity < 0.5);
  operationsTarget: {id:string;view:'warehouse'|'air'} | null = null;
  setOperations(target: {id:string;view:'warehouse'|'air'} | null) {
    const entering=target && (!this.operationsTarget || target.id!==this.operationsTarget.id);
    this.operationsTarget=target;
    if(target && !this.operations) this.operations=new OperationsScene(this.opts.quality.level);
    if(entering)this.operations?.enter();
    this.overlay.style.display=target?'none':'';
    this.pointers.clear(); this.downAt=null; this.cam.endDrag();
  }
  focusOperations(station:'stock'|'docks'|'works'){this.operations?.focus(station);}
  rotateOperations(d:number){this.operations?.rotate(d);}

  /** v2.0 ortam animasyon saati (duraklatmada durur) */
  animTime = 0;
  /** 3.16: su kendi saatiyle akar: duraklatmada da durmaz; azaltılmış harekette yalnız yavaşlar (donmaz) */
  waterClock = 0;
  private ripples: RainRipples | null = null;
  private rippleSpotsFor: unknown = null;
  private logoTex: THREE.Texture | null = null;
  private vehicleStyle: (t: VehicleTypeId) => VehicleStyle = () => ({ body: 0xffffff, cab: 0xffffff, accent: 0, trim: 0, pattern: 'stripe' });
  private styleSig = '';
  attract = false;
  /** 3.11 giriş ekranındaki saat (gün batımı: altın ışık + yanan pencereler/lambalar) */
  attractHour = 20.3;
  /** v1.9 kozmetik kancalar (oyun katmanı verir): bina teması, araç kaplaması, dekor listesi ve hak kontrolü */
  lookOf: (b: import('../sim/types').Building) => 'med' | 'modern' | null = () => null;
  liveryOf: (vehicleId: string) => string | null = () => null;
  decorList: () => import('../sim/types').PlacedDecor[] = () => [];
  decorAllowed: (item: string) => boolean = () => false;
  private animParts: THREE.Object3D[] = [];
  /** v1.9 görsel hava durumu */
  weather: WeatherView | null = null;
  get weatherKind() { return this.weather?.kind ?? 'clear'; }
  /** v1.9 mağaza önizlemesinde gündüz/gece (oyun saatini değiştirmez; null → oyun saati) */
  previewHour: number | null = null;

  constructor(private container: HTMLElement, private sim: Sim, private cb: RendererCallbacks, public opts: RendererOptions) {
    const q = opts.quality;
    this.renderer = new THREE.WebGLRenderer({ antialias: q.antialias, powerPreference: 'default', stencil: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatioCap) * q.renderScale);
    this.renderer.shadowMap.enabled = q.shadows !== 'off';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // Neutral ton eşleme renkleri ACES kadar soldurmaz; low-poly paletin doygunluğu korunur
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    const canvas = this.renderer.domElement;
    canvas.className = 'game-canvas';
    container.appendChild(canvas);
    // Bağlam kaybı: varsayılan davranış engellenir ki tarayıcı geri verebilsin; geri gelince oyun renderer'ı baştan kurar
    const lost = (e: Event) => {
      e.preventDefault();
      cb.onContextLost?.();
    };
    const restored = () => cb.onContextRestored?.();
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    this.cleanup.push(() => {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
    });

    this.overlay = document.createElement('div');
    this.overlay.className = 'world-overlay';
    container.appendChild(this.overlay);

    this.cam = new CameraController(container, { min: -2, max: sim.map.size + 9 }, q.viewDistance.maxZoom);

    // Pus yalnızca ufukta: yakın plan berrak kalır
    const sky = new THREE.Color(0xa9cde0);
    this.scene.background = sky;
    this.scene.fog = new THREE.Fog(sky, q.viewDistance.fogNear * 1.6, q.viewDistance.fogFar * 1.6);
    // Ortam ışığı düşük, güneş güçlü: gölgeli ve aydınlık yüzler belirgin ayrışır (soluk görünümü önler)
    // v2.0: sıcak ve daha güçlü dolgu ışığı (gölgedeki cepheler mavi-gri değil, kendi renginde okunur); güneş kameranın
    // sol-arkasından biraz daha önden gelir: iki görünen cephe de aydınlanır, gölgeler sağ-aşağı düşer (konsept görsellerle uyumlu)
    const hemi = (this.hemi = new THREE.HemisphereLight(0xfff4e2, 0x8c8a6a, q.shadows === 'off' ? 1.3 : 1.15));
    this.baseLight = { hemi: hemi.intensity, sun: q.shadows === 'off' ? 2.3 : 2.6 };
    this.sun = new THREE.DirectionalLight(0xfff0d6, this.baseLight.sun);
    const c = sim.map.size / 2;
    this.sun.position.set(c - 16, 42, c + 22);
    this.sun.target.position.set(c, 0, c);
    this.sun.castShadow = q.shadows !== 'off';
    if (q.shadowMapSize) this.sun.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize);
    const sc = this.sun.shadow.camera;
    sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 1; sc.far = 120;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(hemi, this.sun, this.sun.target, this.vehicleRoot, this.fieldsView.group);

    const accent = 0xffc531;
    // v2.0 seçim: binanın çevresinde ince turkuaz çerçeve (zeminde dört ince şerit) + hafif dolgu; 3B kutu yok
    const SEL = 0x2ad4c4;
    this.selBox = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: SEL, depthWrite: false }));
      bar.renderOrder = 6;
      this.selBox.add(bar);
    }
    this.selFill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: SEL, transparent: true, opacity: 0.16, depthWrite: false }));
    this.selFill.rotation.x = -Math.PI / 2;
    this.selRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 32), new THREE.MeshBasicMaterial({ color: SEL, transparent: true, opacity: 0.95, depthWrite: false }));
    this.selRing.rotation.x = -Math.PI / 2;
    this.routeMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    this.routePin = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 4), new THREE.MeshBasicMaterial({ color: accent }));
    this.routePin.rotation.x = Math.PI;
    for (const o of [this.selBox, this.selFill, this.selRing, this.routeMesh, this.routePin]) {
      o.visible = false;
      o.renderOrder = 5;
      this.scene.add(o);
    }
    this.scene.add(this.cutaway.group);
    this.preview = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x3cc46a, transparent: true, opacity: 0.4, depthWrite: false }));
    this.previewEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0x3cc46a }));
    this.preview.visible = this.previewEdges.visible = false;
    this.scene.add(this.preview, this.previewEdges);
    // giriş oku: hayaletin ön cephesinden yola doğru
    const arrowGeo = new THREE.ConeGeometry(0.42, 0.9, 3);
    arrowGeo.rotateX(Math.PI / 2);
    this.ghostArrow = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ color: 0xffc531, depthWrite: false }));
    this.ghostArrow.visible = false;
    this.ghostArrow.renderOrder = 6;
    this.scene.add(this.ghostArrow);
    // hücre işaretleri (yol planı önizlemesi)
    this.marks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }), 128);
    this.marks.count = 0;
    this.marks.frustumCulled = false;
    this.marks.renderOrder = 5;
    this.scene.add(this.marks);
    // hizmet kapsamı halkası (yürüme menzili)
    this.covRing = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 72), new THREE.MeshBasicMaterial({ color: 0x3cc46a, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    this.covRing.rotation.x = -Math.PI / 2;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.96, 72), new THREE.MeshBasicMaterial({ color: 0x3cc46a, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
    this.covRing.add(disc);
    this.covRing.visible = false;
    this.covRing.renderOrder = 5;
    this.scene.add(this.covRing);
    // hedef işareti: halka + ince ışık sütunu
    this.scene.add(this.roadPlan.mesh, this.roadFx.root);
    this.beacon = new THREE.Group();
    const bRing = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 40), new THREE.MeshBasicMaterial({ color: 0xffc531, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }));
    bRing.rotation.x = -Math.PI / 2;
    bRing.name = 'ring';
    const bCol = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffc531, transparent: true, opacity: 0.45, depthWrite: false }));
    bCol.position.y = 1.5;
    this.beacon.add(bRing, bCol);
    this.beacon.visible = false;
    this.beacon.renderOrder = 6;
    this.scene.add(this.beacon);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 28), new THREE.MeshBasicMaterial({ color: 0x5fd39a, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      m.renderOrder = 5;
      this.scene.add(m);
      this.pulses.push({ mesh: m, age: 99 });
    }

    this.initBursts(q.particles);
    this.applyAppearance(opts.appearance);
    this.setSim(sim, true);
    this.bindInput(canvas);
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(container);
    this.cleanup.push(() => ro.disconnect());
    this.resize();
  }

  setSim(sim: Sim, force = false) {
    // harita nesnesi değiştiyse (yeni oyun, kayıt yükleme) dünya yeniden kurulur: oyuncu yolları haritaya bağlıdır
    const seedChanged = force || sim.map !== this.sim.map || !this.world;
    this.sim = sim;
    if (seedChanged) {
      if (this.world) {
        this.scene.remove(this.world.root);
        this.world.dispose();
      }
      this.foundingActive = !!foundingPhase(sim);
      const exit = this.foundingActive ? foundingRoadExit(sim) : null;
      const plot = sim.state.chapter.flags.includes('coast324') ? sim.map.parcels.find((p) => p.starter) : null;
      const rx = foundingRoadExit(sim);
      this.world = new WorldRenderer(sim.map, this.opts.quality.decorDensity, this.foundingActive ? (exit ? exit.y * sim.map.size + exit.x : -1) : null, plot && plot.x0 === 0 ? { y0: plot.y0, y1: plot.y1, exitY: rx?.y ?? (plot.y0 + plot.y1) / 2 } : null);
      this.world.identityOf = (b) => identityOf(this.sim, b);
      this.world.lookOf = (b) => this.lookOf(b);
      this.world.companyColor = COMPANY_COLORS[this.opts.appearance.companyColor ?? 0] ?? COMPANY_COLORS[0];
      this.world.setDepotStyle(facadeById(this.opts.appearance.facade), this.logoTex, this.styleSig);
      this.scene.add(this.world.root);
      if (this.ambient) {
        this.scene.remove(this.ambient.root);
        this.ambient.dispose();
      }
      if (this.weather) { this.scene.remove(this.weather.root); this.weather.dispose(); }
      const q = this.opts.quality;
      this.weather = new WeatherView(sim.map.size, sim.map.seed, q.level === 'low' ? 0 : q.level === 'medium' ? 260 : 520, q.level === 'low' ? 4 : q.level === 'medium' ? 6 : 8);
      this.scene.add(this.weather.root);
      if (!this.ripples) { this.ripples = new RainRipples(q.level === 'low' ? 6 : q.level === 'medium' ? 12 : 18); this.scene.add(this.ripples.root); }
      this.rippleSpotsFor = null;
      this.ambient = new AmbientLife(sim.map, this.opts.quality.ambient, sim.map.seed, cityLifeRoads(sim));
      this.ambient.enabled = this.opts.ambient !== false;
      this.scene.add(this.ambient.root);
      if (this.crew) { this.scene.remove(this.crew.root); this.crew.dispose(); }
      this.crew = new SiteCrew(q.level === 'low' ? 6 : q.level === 'medium' ? 12 : 18, sim.map.seed);
      this.scene.add(this.crew.root);
      this.crewTimer = 0;
    } else {
      this.world.resetBuildings();
    }
    this.clearVehicles();
    for (const el of this.labels.values()) el.remove();
    this.labels.clear();
    this.world.syncBuildings(sim.state.buildings);
    this.smokeDirty = true;
    this.recenter(true);
  }

  private clearVehicles() {
    for (const v of this.vehicles.values()) {
      this.vehicleRoot.remove(v.group);
      disposeObject(v.group, false);
      if (v.crate) {
        this.vehicleRoot.remove(v.crate);
        v.crate.geometry.dispose();
      }
    }
    this.vehicles.clear();
    for (const el of this.bars.values()) el.remove();
    this.bars.clear();
  }

  /** Kozmetik görünüm: araç kaplaması, depo cephesi ve logo. Oyun değerlerini etkilemez. */
  applyAppearance(a: Appearance) {
    this.opts.appearance = a;
    const liv = liveryById(a.livery);
    const fac = facadeById(a.facade);
    const logo = logoById(a.logo);
    this.logoTex?.dispose();
    this.logoTex = logoTexture(logo.shape, fac.id === 'standard' ? 0x2e7d6b : fac.door, 0xffffff);
    const company = COMPANY_COLORS[a.companyColor ?? 0] ?? COMPANY_COLORS[0];
    this.vehicleStyle = (type) => ({ body: liv.body, cab: liv.cab, accent: liv.accentFromCompany ? company : liv.accent, trim: liv.trim, pattern: liv.pattern, model: liv.model, ...(liv.perType?.[type] ?? {}) });
    this.styleSig = `${a.livery}|${a.facade}|${a.logo}|${a.companyColor ?? 0}`;
    if (this.world) {
      this.world.companyColor = COMPANY_COLORS[a.companyColor ?? 0] ?? COMPANY_COLORS[0];
      this.world.setDepotStyle(fac, this.logoTex, this.styleSig);
      this.world.syncBuildings(this.sim.state.buildings);
      this.clearVehicles();
    }
  }

  /** Aracın çizim stili: araç bazında kaplama seçimi (hak süzülmüş) yoksa genel kaplama. Şirket rengi modern şeride uyar. */
  private styleFor(v: { id: string; type: VehicleTypeId }): VehicleStyle {
    const id = this.liveryOf(v.id);
    if (!id) return this.vehicleStyle(v.type);
    const liv = liveryById(id);
    const company = COMPANY_COLORS[this.opts.appearance.companyColor ?? 0] ?? COMPANY_COLORS[0];
    return { body: liv.body, cab: liv.cab, accent: liv.accentFromCompany ? company : liv.accent, trim: liv.trim, pattern: liv.pattern, model: liv.model, ...(liv.perType?.[v.type] ?? {}) };
  }

  /** Görünüm kancaları değişti (tema uygulandı, önizleme açıldı/kapandı): binalar ve araçlar yeniden kurulur. */
  refreshLooks() {
    if (!this.world) return;
    this.world.syncBuildings(this.sim.state.buildings);
    this.smokeDirty = true;
  }

  private resizeRetries = 0;
  private resizeRaf = 0;
  /** Son geçerli çizim alanı boyutu (teşhis paneli için) */
  size = { w: 0, h: 0, bw: 0, bh: 0, retries: 0 };

  /** Dışarıdan (görünüm alanı değişince) yeniden ölçüm iste. */
  requestResize() {
    this.resizeRetries = 0;
    this.resize();
  }

  private resize() {
    if (this.disposed) return;
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (w < 2 || h < 2) {
      // Döndürme sırasında kapsayıcı kısa süre 0 ölçülebilir: sınırlı sayıda sonraki karede yeniden dene (sonsuz döngü yok)
      if (this.resizeRetries < 30) {
        this.resizeRetries++;
        cancelAnimationFrame(this.resizeRaf);
        this.resizeRaf = requestAnimationFrame(() => this.resize());
      }
      this.size.retries = this.resizeRetries;
      return;
    }
    this.resizeRetries = 0;
    const q = this.opts.quality;
    const pr = Math.min(window.devicePixelRatio || 1, q.pixelRatioCap) * q.renderScale;
    if (Math.abs(this.renderer.getPixelRatio() - pr) > 1e-3) this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.cam.resize();
    const c = this.renderer.domElement;
    this.size = { w, h, bw: c.width, bh: c.height, retries: 0 };
  }

  // ------------------------------------------------------------------ giriş

  private bindInput(canvas: HTMLCanvasElement) {
    const rel = (e: PointerEvent | WheelEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    let operationDragged=false;
    const onDown = (e: PointerEvent) => {
      if(this.operationsTarget) {
        e.preventDefault();canvas.setPointerCapture(e.pointerId);const p=rel(e);this.pointers.set(e.pointerId,p);
        this.downAt={...p,t:e.timeStamp,touch:e.pointerType==='touch'};operationDragged=this.pointers.size>1;
        if(this.pointers.size===2){const [a,b]=[...this.pointers.values()];this.pinchDist=Math.hypot(a.x-b.x,a.y-b.y);}
        this.cb.onInteract();return;
      }
      canvas.setPointerCapture(e.pointerId);
      const p = rel(e);
      this.pointers.set(e.pointerId, p);
      this.cb.onInteract();
      this.attract = false;
      const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
      if (touch) {
        if (this.pointers.size === 1) {
          this.downAt = { ...p, t: e.timeStamp, touch: true }; // olay zamanı: yoğun karede bile dokunma süresi doğru ölçülür
        } else if (this.pointers.size === 2) {
          // ikinci parmak: dokunma iptal, sıkıştırma başlar
          this.cam.endDrag();
          this.downAt = null;
          const [a, b] = [...this.pointers.values()];
          this.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
          // 2.9: iki parmak hareketi başlar: açı ve orta nokta kaydedilir (döndürme + kaydırma + yakınlaştırma birlikte)
          this.twist = { angle: Math.atan2(b.y - a.y, b.x - a.x), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, accum: 0, rotating: false };
          this.gestureMulti = true;
        }
        return;
      }
      if (e.button === 1) {
        e.preventDefault();
        this.cam.startDrag(p.x, p.y);
      } else if (e.button === 0) {
        this.downAt = { ...p, t: e.timeStamp, touch: false };
      } else if (e.button === 2) {
        // 2.9: sağ tuşla sürükleme kamerayı döndürür; sürüklemeden bırakılırsa eskisi gibi "geri/iptal"
        this.rightDrag = { x: p.x, moved: false };
      }
    };
    const onMove = (e: PointerEvent) => {
      if(this.operationsTarget) {
        e.preventDefault();const old=this.pointers.get(e.pointerId);if(!old)return;const p=rel(e);this.pointers.set(e.pointerId,p);
        if(this.pointers.size===2){const [a,b]=[...this.pointers.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(d>0&&this.pinchDist>0)this.operations?.zoom(this.pinchDist/d);this.pinchDist=d;operationDragged=true;}
        else if(this.downAt&&(operationDragged||Math.hypot(p.x-this.downAt.x,p.y-this.downAt.y)>10)){operationDragged=true;this.operations?.rotate((p.x-old.x)*.008);}
        return;
      }
      const p = rel(e);
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.set(e.pointerId, p);
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pinchDist > 0 && d > 0) this.cam.zoomBy(this.pinchDist / d);
        this.pinchDist = d;
        if (this.twist) {
          const ang = Math.atan2(b.y - a.y, b.x - a.x), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          let da = ang - this.twist.angle;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          this.twist.angle = ang;
          // ölü bölge: yalnız sıkıştırırken parmakların hafif dönmesi kamerayı çevirmesin (≈5°)
          if (!this.twist.rotating) { this.twist.accum += da; if (Math.abs(this.twist.accum) > 0.09) { this.twist.rotating = true; da = this.twist.accum; } }
          // parmaklar ekranda saat yönünde dönünce şehir de parmaklarla birlikte saat yönünde döner
          if (this.twist.rotating) this.cam.rotateBy(da);
          this.cam.panPixels(mid.x - this.twist.mid.x, mid.y - this.twist.mid.y);
          this.twist.mid = mid;
          this.cam.follow = null;
        }
        return;
      }
      if (this.rightDrag && e.pointerType === 'mouse') {
        const dx = p.x - this.rightDrag.x;
        if (this.rightDrag.moved || Math.abs(dx) > 4) { this.rightDrag.moved = true; this.cam.rotateBy(dx * 0.008); this.rightDrag.x = p.x; }
        return;
      }
      if (this.cam.isDragging) {
        this.cam.drag(p.x, p.y);
        return;
      }
      if (this.downAt) {
        const slop = this.downAt.touch ? TAP_SLOP_TOUCH : TAP_SLOP_MOUSE;
        if (Math.hypot(p.x - this.downAt.x, p.y - this.downAt.y) > slop) {
          // eşik aşıldı: bu artık sürükleme, dokunma olarak değerlendirilmeyecek
          this.cam.startDrag(this.downAt.x, this.downAt.y);
          this.downAt = null;
          this.cam.drag(p.x, p.y);
        }
      }
    };
    const onUp = (e: PointerEvent) => {
      if(this.operationsTarget) {
        e.preventDefault();const had=this.pointers.delete(e.pointerId),p=rel(e);
        if(had&&!operationDragged&&this.downAt&&e.timeStamp-this.downAt.t<TAP_MAX_MS){
          const station=this.operations?.pickStation(p.x,p.y,this.size.w,this.size.h);
          if(station){this.operations?.focus(station);this.cb.onOperationStation?.(station);}
        }
        this.downAt=null;this.pinchDist=0;return;
      }
      const p = rel(e);
      const had = this.pointers.delete(e.pointerId);
      if (e.pointerType === 'mouse' && e.button === 2 && this.rightDrag) {
        const moved = this.rightDrag.moved;
        this.rightDrag = null;
        if (!moved) this.cb.onCancel();
        return;
      }
      // 2.9: hareketin herhangi bir anında iki parmak olduysa bırakış dokunma sayılmaz (seçim/yerleştirme/araç yok)
      if (had && this.downAt && this.pointers.size === 0 && !this.gestureMulti && e.timeStamp - this.downAt.t < TAP_MAX_MS) {
        if (this.mode === 'build') {
          // inşa modunda dokunma yerleştirmez: hayaleti oraya taşır (onay ayrı düğmeyle)
          const t = this.groundAt(p.x, p.y);
          if (t) this.cam.focus(t.x, t.z);
        } else if (this.mode === 'tool') {
          const t = this.groundAt(p.x, p.y);
          if (t) this.cb.onToolTap?.({ x: Math.floor(t.x), y: Math.floor(t.z) });
        } else this.cb.onPick(this.pick(p.x, p.y));
      }
      this.downAt = null;
      if (this.pointers.size === 0) { this.cam.endDrag(); this.gestureMulti = false; }
      if (this.pointers.size < 2) { this.pinchDist = 0; this.twist = null; }
      if (this.pointers.size === 1 && e.pointerType === 'touch') {
        // sıkıştırmadan tek parmağa dönüş: kalan parmakla kaydırmaya sıçramadan devam et
        const [rest] = [...this.pointers.values()];
        this.cam.startDrag(rest.x, rest.y);
      }
    };
    const onCancel = (e: PointerEvent) => {
      this.pointers.delete(e.pointerId);
      this.downAt = null;
      if (this.pointers.size === 0) { this.cam.endDrag(); this.gestureMulti = false; }
      this.pinchDist = 0;
      this.twist = null;
      this.rightDrag = null;
    };
    const onWheel = (e: WheelEvent) => {
      if(this.operationsTarget) {e.preventDefault();this.operations?.zoom(Math.exp(e.deltaY*.0012));return;}
      e.preventDefault();
      this.cb.onInteract();
      this.cam.zoomBy(Math.exp(e.deltaY * 0.0012));
    };
    const noMenu = (e: Event) => e.preventDefault();
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', noMenu);
    canvas.addEventListener('auxclick', noMenu);

    const isTyping = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    };
    const kd = (e: KeyboardEvent) => {
      if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        if (e.code.startsWith('Arrow')) e.preventDefault();
        if (!e.repeat) this.cam.keyDown(e.code);
        this.cb.onInteract();
      }
    };
    const ku = (e: KeyboardEvent) => this.cam.keyUp(e.code);
    const blur = () => this.cam.clearKeys();
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', blur);
    this.cleanup.push(() => {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', blur);
    });
  }

  private ndc(x: number, y: number) {
    // Dokunma koordinatları canvas'ın güncel sınırlarına göre (getBoundingClientRect ile aynı kaynak)
    const c = this.renderer.domElement;
    const w = c.clientWidth || this.container.clientWidth || 1, h = c.clientHeight || this.container.clientHeight || 1;
    return new THREE.Vector2((x / w) * 2 - 1, -(y / h) * 2 + 1);
  }

  private groundAt(x: number, y: number) {
    this.raycaster.setFromCamera(this.ndc(x, y), this.cam.camera);
    const hit = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.ground, hit) ? hit : null;
  }

  private pick(x: number, y: number): PickResult {
    this.raycaster.setFromCamera(this.ndc(x, y), this.cam.camera);
    const targets: THREE.Object3D[] = [this.vehicleRoot, ...[...this.world.buildingGroups.values()].filter(g => g.visible)];
    const hits = this.raycaster.intersectObjects(targets, true);
    // 3.11: şehrin kendi dekoru (ağaç, ev, lamba …) da dokunulabilir; en yakın isabet kazanır
    const dHits = this.world.decorPickables.length ? this.raycaster.intersectObjects(this.world.decorPickables, false) : [];
    let decorHit: { d: number; idx: number } | null = null;
    for (const h of dHits) { const idx = this.world.decorAtHit(h); if (idx !== null) { decorHit = { d: h.distance, idx }; break; } }
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.pick) o = o.parent;
      if (o?.userData.pick) { if (decorHit && decorHit.d < h.distance - 0.05) break; return o.userData.pick as PickResult; }
    }
    if (decorHit) return { type: 'object', id: `d:${decorHit.idx}` };
    // araçlar küçük: parmak boyutunda yakın dokunmayı da kabul et
    const g = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.ground, g)) {
      // v2.0 yaya: ekranda parmak boyutunda (≈ 22 px) yakın dokunma; araçtan daha yakınsa
      const ped = this.ambient?.pedNear(x, y, (px, py, pz) => this.screenOf(px, py, pz), 22) ?? null;
      if (ped !== null) {
        let vd = Infinity;
        for (const v of this.vehicles.values()) vd = Math.min(vd, Math.hypot(v.shown.x - g.x, v.shown.z - g.z));
        if (vd > 0.45) return { type: 'ped', id: String(ped) };
      }
      let best: string | null = null;
      let bd = 0.9;
      for (const [id, v] of this.vehicles) {
        const d = Math.hypot(v.shown.x - g.x, v.shown.z - g.z);
        if (d < bd) { bd = d; best = id; }
      }
      if (best) return { type: 'vehicle', id: best };
    }
    return null;
  }

  // ------------------------------------------------------------------ kamera düğmeleri

  /** 2.9: iki parmak döndürme durumu ve sağ tuş döndürme */
  private twist: { angle: number; mid: { x: number; y: number }; accum: number; rotating: boolean } | null = null;
  private gestureMulti = false;
  private rightDrag: { x: number; moved: boolean } | null = null;
  /** Kamera yönünü başlangıca döndür (pusula düğmesi) */
  /** 3.2 kayıt kartı önizlemesi: o anki kamera görüntüsü, 200×112 JPEG (≈5–9 KB). Çizim tamponu aynı görevde okunur. */
  captureThumb(): string | null {
    const src = this.renderer.domElement;
    this.renderer.render(this.scene, this.cam.camera);
    const W = 200, H = 112, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    if (!g || !src.width || !src.height) return null;
    const a = src.width / src.height, ta = W / H;
    const sw = a > ta ? src.height * ta : src.width, sh = a > ta ? src.height : src.width / ta;
    g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, W, H);
    const url = c.toDataURL('image/jpeg', 0.72);
    return url.length > 100 && url.length < 60_000 ? url : null;
  }
  /** SOS-1 fotoğraf modu: dünya etiket katmanı (isimler, simgeler, balonlar) gizlenir; fotoğrafa girmez. */
  setLabelsHidden(hidden: boolean) {
    this.overlay.style.display = hidden || this.operationsTarget ? 'none' : '';
  }
  /**
   * SOS-1 fotoğraf: çizim tamponunu en çok PHOTO_MAX_EDGE uzun kenara kadar yüksek çözünürlükte bir kez çizer ve
   * aynı görevde kopyalar (captureThumb deseni; preserveDrawingBuffer gerekmez). Sonra eski piksel oranına döner.
   */
  capturePhoto(maxEdge = 2048): HTMLCanvasElement | null {
    const src = this.renderer.domElement;
    const prev = this.renderer.getPixelRatio();
    const css = Math.max(1, src.clientWidth, src.clientHeight);
    const want = Math.min(maxEdge / css, Math.max(prev, Math.min(2, window.devicePixelRatio || 1)));
    const boosted = want > prev + 1e-3;
    try {
      if (boosted) this.renderer.setPixelRatio(want);
      this.renderer.render(this.scene, this.cam.camera);
      if (!src.width || !src.height) return null;
      const c = document.createElement('canvas');
      c.width = src.width; c.height = src.height;
      c.getContext('2d')?.drawImage(src, 0, 0);
      return c;
    } finally {
      if (boosted) { this.renderer.setPixelRatio(prev); this.renderer.render(this.scene, this.cam.camera); }
    }
  }
  resetView() {
    this.cam.resetYaw();
    this.cb.onInteract();
  }
  get cameraHeading() {
    return this.cam.heading;
  }

  rotate(dir: 1 | -1) {
    this.cam.keyDown(dir > 0 ? 'KeyQ' : 'KeyE');
    this.cb.onInteract();
  }
  /** 3.11 oyuncunun dekor düzenlemelerini çizime uygular */
  applyDecorEdits(e: Parameters<WorldRenderer['applyDecorEdits']>[0]) { this.world?.applyDecorEdits(e); }

  /** 3.11 seçili şehir nesnesinin turkuaz çerçevesi */
  private objFrame: THREE.Group | null = null;
  setObjectFrame(key: string | null) {
    if (this.objFrame) { this.scene.remove(this.objFrame); this.objFrame.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); this.objFrame = null; }
    if (!key || !key.startsWith('d:')) return;
    const b = this.world?.decorBox(Number(key.slice(2))); if (!b) return;
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0x2ad4c4 });
    const w = b.w + 0.16, h = b.h + 0.16, t = 0.045;
    for (const [x, z, sx, sz] of [[0, -h / 2, w, t], [0, h / 2, w, t], [-w / 2, 0, t, h], [w / 2, 0, t, h]] as const) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.03, sz), m); e.position.set(x, 0.03, z); g.add(e);
    }
    g.position.set(b.x, 0, b.z); g.rotation.y = b.rot;
    this.objFrame = g; this.scene.add(g);
  }

  /** 3.11 giriş ekranı kadrajı: liman, deniz, deniz feneri ve şehir ışıkları (referans 5). Oyuna dönünce eski kadraj geri gelir. */
  private camBeforeAttract: { x: number; z: number; zoom: number; yaw: number } | null = null;
  static readonly MENU_SHOT = { x: 60, z: 30, zoom: 10.5 };
  setAttract(on: boolean) {
    if (on === this.attract && (on || !this.camBeforeAttract)) return; // menüde dokunuş attract'ı kapatmış olabilir: kadraj yine geri gelir
    const c = this.cam;
    if (on) {
      this.camBeforeAttract = { x: c.target.x, z: c.target.z, zoom: c.zoom, yaw: c.yaw };
      c.focus(GameRenderer.MENU_SHOT.x, GameRenderer.MENU_SHOT.z);
      c.zoomTo(GameRenderer.MENU_SHOT.zoom);
    } else if (this.camBeforeAttract) {
      const b = this.camBeforeAttract;
      c.reset(b.x, b.z, true); c.zoomTo(b.zoom);
      this.camBeforeAttract = null;
    }
    this.attract = on;
  }
  recenter(instant = false) {
    const depot = this.sim.ownedDepots()[0];
    if (depot) this.cam.reset(depot.x + 1, depot.y + 1, instant);
    this.cam.follow = null;
  }

  // ------------------------------------------------------------------ durum

  setMode(mode: 'select' | 'build' | 'tool', size?: { w: number; h: number }) {
    this.mode = mode;
    if (size) this.ghostSize = size;
    this.world.setBuildMode(mode !== 'select');
    this.buildTile = null;
    if (mode !== 'build') this.preview.visible = this.previewEdges.visible = this.ghostArrow.visible = false;
    if (mode === 'select') {
      this.setMarks(null);
      this.setRoadPlan(null, null, null);
      this.setCoverage(null);
      this.world.showParcels(null);
    }
  }

  /** Yürüme menzili halkası (yerleştirme önizlemesi) */
  setCoverage(c: { x: number; z: number; r: number } | null) {
    this.covRing.visible = !!c && this.mode === 'build';
    if (c) {
      this.covRing.position.set(c.x, 0.07, c.z);
      this.covRing.scale.setScalar(c.r);
    }
  }

  /** "Haritada göster": kamerayı götürür ve hedefte birkaç saniye nabız atan işaret gösterir. */
  setBeacon(x: number, z: number, seconds = 6) {
    this.beacon.position.set(x, 0.06, z);
    this.beacon.visible = true;
    this.beaconLeft = seconds;
  }
  private updateBeacon(dt: number) {
    if (!this.beacon.visible) return;
    this.beaconLeft -= dt;
    if (this.beaconLeft <= 0) { this.beacon.visible = false; return; }
    const k = this.opts.reducedMotion ? 1 : 1 + 0.25 * Math.sin(this.time * 5);
    this.beacon.getObjectByName('ring')!.scale.setScalar(k);
  }

  /** Araç durum geçişi halkası (yalnızca ekrandaysa; görseldir, oyun durumunu değiştirmez) */
  private pulseAt(x: number, z: number, color: number) {
    if (this.opts.reducedMotion || this.opts.lowFx || !this.onScreen(x, z)) return;
    const p = this.pulses.find((q) => q.age >= 0.8);
    if (!p) return;
    p.age = 0;
    p.mesh.position.set(x, 0.09, z);
    (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    p.mesh.visible = true;
  }
  private updatePulses(dt: number) {
    for (const p of this.pulses) {
      if (p.age >= 0.8) { p.mesh.visible = false; continue; }
      p.age += dt;
      const k = p.age / 0.8;
      p.mesh.scale.setScalar(1 + k * 1.6);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k);
    }
  }

  /** Hayalet boyutu değişti (döndürme): nişangâh hücresi yeniden hesaplanır. */
  setGhostSize(w: number, h: number) {
    this.ghostSize = { w, h };
    this.buildTile = null;
  }

  /** Hücre işaretleri: yol planı (yeşil yeni, mavi yükseltme, kırmızı geçersiz, turuncu kaldırma). */
  setMarks(marks: { x: number; y: number; color: number; s?: number; h?: number }[] | null) {
    const list = marks ?? [];
    if (list.length > this.marks.instanceMatrix.count) {
      this.scene.remove(this.marks);
      const old = this.marks;
      this.marks = new THREE.InstancedMesh(old.geometry, old.material, list.length + 64);
      this.marks.frustumCulled = false;
      this.marks.renderOrder = 5;
      this.scene.add(this.marks);
      old.dispose();
    }
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    list.forEach((k, i) => {
      const sc = k.s ?? 0.9;
      m.makeScale(sc, 0.05, sc).setPosition(k.x + 0.5, k.h ?? 0.08, k.y + 0.5);
      this.marks.setMatrixAt(i, m);
      this.marks.setColorAt(i, c.setHex(k.color));
    });
    this.marks.count = list.length;
    this.marks.instanceMatrix.needsUpdate = true;
    if (this.marks.instanceColor) this.marks.instanceColor.needsUpdate = true;
  }

  setLinesVisible(on: boolean) {
    if (!this.lineGroup.parent) this.scene.add(this.lineGroup);
    this.linesOn = on;
    this.lineGroup.visible = on;
  }
  private updateLineRoutes() {
    if (!this.linesOn) return;
    const sim = this.sim;
    const lines = sim.state.lines;
    let key = `${sim.map.roadsVersion}`;
    for (const l of lines) {
      const a = sim.building(l.sourceId), b = sim.building(l.destId);
      key += `|${l.id}:${l.num}:${l.active ? 1 : 0}:${a ? `${a.access.x},${a.access.y}` : '-'}:${b ? `${b.access.x},${b.access.y}` : '-'}`;
    }
    if (key === this.linesKey) return;
    this.linesKey = key;
    for (const c of [...this.lineGroup.children]) {
      this.lineGroup.remove(c);
      const m = c as THREE.Mesh;
      m.geometry.dispose();
      const mm = m.material as THREE.MeshBasicMaterial;
      mm.map?.dispose();
      mm.dispose();
    }
    lines.forEach((l, idx) => {
      const a = sim.building(l.sourceId), b = sim.building(l.destId);
      if (!a || !b) return;
      const path = sim.path(a.access, b.access);
      if (!path || path.length < 2) return;
      const pts = path.map((p) => new THREE.Vector2(p.x + 0.5, p.y + 0.5));
      const color = lineColor(l.num);
      const lateral = -0.3 + (idx % 5) * 0.15;
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: l.active ? 0.85 : 0.35, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(lineRibbon(pts, 0.06, 0.085 + (idx % 5) * 0.003, lateral), mat);
      mesh.renderOrder = 4;
      this.lineGroup.add(mesh);
      // hedef ucu: küçük disk (yön okunur)
      const end = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 16), mat.clone());
      end.position.set(b.access.x + 0.5, 0.09, b.access.y + 0.5);
      end.renderOrder = 4;
      this.lineGroup.add(end);
      // v1.9 renge bağlı olmayan işaret: güzergâhın ortasında hat numarası; duraklatılmış hatta "II" ve kesikli kenar
      const mid = pts[Math.floor(pts.length / 2)];
      const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: lineBadgeTexture(l.num, color, !l.active), transparent: true, depthWrite: false }));
      badge.rotation.x = -Math.PI / 2;
      badge.position.set(mid.x, 0.12, mid.y);
      badge.renderOrder = 6;
      this.lineGroup.add(badge);
    });
  }

  /** Trafik katmanını aç/kapat (yalnızca görsel; değerler simülasyonun trafik hesabından okunur). */
  setTrafficOverlay(on: boolean) {
    if (this.trafficOn === on) return;
    this.trafficOn = on;
    this.trafficKey = '';
    if (this.trafficLayer) this.trafficLayer.visible = on;
  }
  private updateTrafficLayer() {
    if (!this.trafficOn) return;
    const tr = this.sim.map.traffic;
    if (!tr || tr.key === this.trafficKey) return;
    this.trafficKey = tr.key;
    const map = this.sim.map, n = map.size;
    const cells: { x: number; y: number; c: number }[] = [];
    for (let i = 0; i < n * n; i++) {
      if (map.tiles[i] !== 'road') continue;
      const cap = capacityOf(map.roadKind[i]);
      const f = tr.factor[i];
      const c = f < 0.7 ? 0xe8302a : f < 0.999 ? 0xff7a1a : tr.load[i] > cap * 0.85 ? 0xffd23f : 0;
      if (c) cells.push({ x: i % n, y: Math.floor(i / n), c });
    }
    if (!this.trafficLayer || this.trafficLayer.instanceMatrix.count < cells.length) {
      if (this.trafficLayer) { this.scene.remove(this.trafficLayer); this.trafficLayer.dispose(); }
      this.trafficLayer = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }), Math.max(64, cells.length + 32));
      this.trafficLayer.frustumCulled = false;
      this.trafficLayer.renderOrder = 4;
      this.scene.add(this.trafficLayer);
    }
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    cells.forEach((k, i) => {
      m.makeScale(0.5, 0.03, 0.5).setPosition(k.x + 0.5, 0.07, k.y + 0.5);
      this.trafficLayer!.setMatrixAt(i, m);
      this.trafficLayer!.setColorAt(i, col.setHex(k.c));
    });
    this.trafficLayer.count = cells.length;
    this.trafficLayer.visible = true;
    this.trafficLayer.instanceMatrix.needsUpdate = true;
    if (this.trafficLayer.instanceColor) this.trafficLayer.instanceColor.needsUpdate = true;
  }

  showParcels(state: { owned: number[]; buyable: Set<number>; selected: number | null; ownedOnly?: boolean } | null) {
    this.world.showParcels(state);
  }

  /** Yük boşaltma efekti: ürün rengi bir kutu simgesi araçtan hedefe süzülür, yanında kısa metin. */
  isOnScreen(x: number, z: number) {
    return this.onScreen(x, z);
  }
  /** Dünya noktası ekranda mı (kenarda küçük pay ile)? Ekran dışındaki olaylar için efekt üretilmez. */
  private onScreen(x: number, z: number) {
    const p = new THREE.Vector3(x, 0.5, z).project(this.cam.camera);
    return p.z < 1 && Math.abs(p.x) <= 1.1 && Math.abs(p.y) <= 1.1;
  }

  flyCargo(from: { x: number; y: number }, to: { x: number; y: number }, color: string, text: string) {
    if (this.opts.reducedMotion || this.opts.lowFx || this.flyers.length > 6 || !this.onScreen(to.x, to.y)) return;
    const el = document.createElement('div');
    el.className = 'cargo-fly';
    el.innerHTML = `<i style="background:${color}"></i><span>${esc(text)}</span>`;
    this.overlay.appendChild(el);
    this.flyers.push({ el, from: new THREE.Vector3(from.x, 0.6, from.y), to: new THREE.Vector3(to.x, 1.4, to.y), age: 0 });
  }

  private updateFlyers(dt: number) {
    for (const f of this.flyers) {
      f.age += dt;
      const k = Math.min(1, f.age / 0.9);
      const e = 1 - (1 - k) * (1 - k);
      const p = f.from.clone().lerp(f.to, e);
      p.y += Math.sin(k * Math.PI) * 0.8;
      const s = this.project(p);
      f.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`;
      f.el.style.opacity = String(k < 0.8 ? 1 : 1 - (k - 0.8) / 0.2 + 0.2);
    }
    this.flyers = this.flyers.filter((f) => {
      if (f.age < 1.4) return true;
      f.el.remove();
      return false;
    });
  }

  /** İnşa modunda ekran merkezindeki hücre (nişangâh). Parmak hayaleti kapatmaz. */
  private updateBuildTile() {
    if (this.mode !== 'build') return;
    const w = this.container.clientWidth, h = this.container.clientHeight;
    const g = this.groundAt(w / 2, h / 2);
    const { w: gw, h: gh } = this.ghostSize;
    const tile = g ? { x: Math.round(g.x - gw / 2), y: Math.round(g.z - gh / 2) } : null;
    if (tile?.x !== this.buildTile?.x || tile?.y !== this.buildTile?.y || !this.buildTile) {
      this.buildTile = tile;
      this.cb.onBuildTile(tile);
    }
  }

  /** v2.0 hayalet model: yerleştirilecek/taşınacak binanın kendi modeli (yarı saydam). null → kutu önizleme. */
  private ghost: THREE.Group | null = null;
  private ghostSig = '';
  setGhostBuilding(b: Building | null, ok: boolean) {
    const sig = b ? `${b.kind}|${b.level ?? 1}|${b.access.x - b.x},${b.access.y - b.y}|${b.w}x${b.h}|${this.lookOf(b) ?? ''}|${ok}|${b.id}` : '';
    if (sig !== this.ghostSig) {
      if (this.ghost) { this.scene.remove(this.ghost); disposeObject(this.ghost, false); this.ghost = null; }
      this.ghostSig = sig;
      if (b) {
        this.ghost = this.world.buildGhost(b, ok);
        this.scene.add(this.ghost);
      }
    }
    if (this.ghost && b) this.ghost.position.set(b.x + b.w / 2, 0.02, b.y + b.h / 2);
    if (this.ghost) this.ghost.visible = !!b && this.mode === 'build';
  }

  setPreview(t: { x: number; y: number; w?: number; h?: number; access?: { x: number; y: number } } | null, ok: boolean) {
    if (!t || this.mode !== 'build') {
      this.preview.visible = this.previewEdges.visible = this.ghostArrow.visible = false;
      if (this.ghost) this.ghost.visible = false;
      return;
    }
    const w = t.w ?? DEPOT.footprint.w, h = t.h ?? DEPOT.footprint.h;
    if (t.access) {
      const cx = t.x + w / 2, cz = t.y + h / 2;
      const ax = t.access.x + 0.5, az = t.access.y + 0.5;
      this.ghostArrow.position.set(ax, 0.35, az);
      this.ghostArrow.lookAt(ax + (ax - cx), 0.35, az + (az - cz));
      this.ghostArrow.rotateY(Math.PI);
      (this.ghostArrow.material as THREE.MeshBasicMaterial).color.setHex(ok ? 0xffc531 : 0xe0483c);
      this.ghostArrow.visible = true;
    } else this.ghostArrow.visible = false;
    const color = ok ? 0x3cc46a : 0xe0483c;
    (this.preview.material as THREE.MeshBasicMaterial).color.setHex(color);
    (this.previewEdges.material as THREE.LineBasicMaterial).color.setHex(color);
    const model = !!this.ghost && this.ghost.visible;
    for (const o of [this.preview, this.previewEdges]) {
      // hayalet model varken kutu yalnızca zemin ayak izi çerçevesi olarak kalır
      o.position.set(t.x + w / 2, model ? 0.04 : 0.45, t.y + h / 2);
      o.scale.set(w - 0.05, model ? 0.06 : 0.9, h - 0.05);
      o.visible = true;
    }
  }

  setSelection(sel: Selection) {
    this.selection = sel;
    this.routeTimer = 0;
  }

  followVehicle(id: string | null) {
    if (!id) {
      this.cam.follow = null;
      return;
    }
    this.cam.follow = () => {
      const v = this.vehicles.get(id);
      return v ? v.shown : null;
    };
  }
  get isFollowing() {
    return !!this.cam.follow;
  }

  focusBuilding(id: string) {
    const b = this.sim.building(id);
    if (b) this.cam.focus(b.x + b.w / 2, b.y + b.h / 2);
  }
  focusVehicle(id: string) {
    const v = this.sim.vehicle(id);
    if (v) this.cam.focus(v.pos.x, v.pos.y);
  }

  showMoney(events: MoneyEvent[]) {
    for (const e of events) {
      const el = this.moneyPool.pop() ?? document.createElement('div');
      el.className = `money-pop ${e.amount >= 0 ? 'pos' : 'neg'} ${this.opts.reducedMotion ? 'still' : ''}`;
      el.textContent = `${e.amount >= 0 ? '+' : '−'}$${Math.abs(e.amount).toLocaleString()}`;
      const p = this.project(new THREE.Vector3(e.x, 1.2, e.y));
      el.style.left = `${p.x}px`;
      el.style.top = `${p.y}px`;
      this.overlay.appendChild(el);
      setTimeout(() => {
        el.remove();
        if (this.moneyPool.length < 8) this.moneyPool.push(el);
      }, 1800);
    }
  }

  /** Kısa, ölçülü teslimat efekti: küçük koli parçacıkları (havuzlanmış). */
  deliveryBurst(x: number, z: number) {
    if (this.opts.reducedMotion || !this.onScreen(x, z)) return;
    const b = this.bursts.find((k) => !k.active);
    if (!b) return;
    b.active = true;
    b.age = 0;
    b.mesh.visible = true;
    for (let i = 0; i < b.pos.length; i++) {
      b.pos[i].set(x, 0.8, z);
      const a = (i / b.pos.length) * Math.PI * 2 + Math.random() * 0.4;
      b.vel[i].set(Math.cos(a) * (0.8 + Math.random() * 0.6), 2.2 + Math.random() * 1.2, Math.sin(a) * (0.8 + Math.random() * 0.6));
    }
  }

  private initBursts(count: number) {
    if (count <= 0) return;
    const geo = new THREE.BoxGeometry(0.09, 0.07, 0.09);
    const mtl = new THREE.MeshStandardMaterial({ color: 0xd8b67a, roughness: 0.8, flatShading: true });
    for (let k = 0; k < 4; k++) {
      const mesh = new THREE.InstancedMesh(geo, mtl, count);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.bursts.push({ mesh, vel: Array.from({ length: count }, () => new THREE.Vector3()), pos: Array.from({ length: count }, () => new THREE.Vector3()), age: 0, active: false });
    }
  }

  private updateBursts(dt: number) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (const b of this.bursts) {
      if (!b.active) continue;
      b.age += dt;
      const life = 0.9;
      const s = Math.max(0, 1 - b.age / life);
      for (let i = 0; i < b.pos.length; i++) {
        b.vel[i].y -= 7 * dt;
        b.pos[i].addScaledVector(b.vel[i], dt);
        if (b.pos[i].y < 0.05) { b.pos[i].y = 0.05; b.vel[i].multiplyScalar(0.4); }
        q.setFromEuler(new THREE.Euler(b.age * 6 + i, b.age * 4, 0));
        m.compose(b.pos[i], q, new THREE.Vector3(s, s, s));
        b.mesh.setMatrixAt(i, m);
      }
      b.mesh.instanceMatrix.needsUpdate = true;
      if (b.age >= life) {
        b.active = false;
        b.mesh.visible = false;
      }
    }
  }

  /**
   * v2.0 işlem menüsü konumu: binanın ekrandaki sınır kutusu (kapsayıcıya göre piksel). Binanın modeli yoksa null.
   */
  buildingScreenRect(id: string): { x0: number; y0: number; x1: number; y1: number } | null {
    const g = this.world.buildingGroups.get(id);
    if (!g) return null;
    // Kutu önbelleklenir: hareketli alt parçalar (zıplayan simge, işçi, vinç) menünün her karede kaymasına yol açmasın.
    let c = this.rectCache.get(g);
    if (!c || c.n !== g.children.length || this.time - c.t > 2) {
      const bx = new THREE.Box3().setFromObject(g);
      c = { box: bx, n: g.children.length, t: this.time };
      this.rectCache.set(g, c);
    }
    const box = c.box;
    if (box.isEmpty()) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      const p = this.project(this.tmpV.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
      x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
    }
    return { x0, y0, x1, y1 };
  }
  private rectCache = new WeakMap<THREE.Object3D, { box: THREE.Box3; n: number; t: number }>();
  private tmpV = new THREE.Vector3();

  /** v2.0 yaya bilgisi ve konumu (dokunma kartı için) */
  pedInfo(slot: number) {
    const a = this.ambient;
    if (!a) return null;
    const i = a.pedInfo(slot);
    const pos = a.pedPos(slot);
    return i && pos ? { ...i, ...pos } : null;
  }

  /** v2.0 dünya noktasının ekran konumu (CSS piksel; arayüz katmanları için) */
  screenOf(x: number, y: number, z: number) {
    return this.project(this.tmpV.set(x, y, z));
  }

  private project(v: THREE.Vector3) {
    const p = v.clone().project(this.cam.camera);
    return { x: ((p.x + 1) / 2) * this.container.clientWidth, y: ((1 - p.y) / 2) * this.container.clientHeight };
  }

  // ------------------------------------------------------------------ kare

  render(alpha: number, dt: number) {
    if (this.disposed) return;
    this.frameNo++;
    if(this.operationsTarget && this.operations){
      const b=this.sim.building(this.operationsTarget.id);
      if(b){this.operations.update(this.sim,b,this.operationsTarget.view,dt,this.ambientRate>0,!!this.opts.reducedMotion,this.size.w,this.size.h);this.renderer.render(this.operations.scene,this.operations.camera);return;}
      this.setOperations(null);
    }
    this.time += dt;
    // v2.0: ortam animasyonlarının saati yalnızca oyun akarken ilerler (duraklatma ve arka planda donar)
    if (this.attract || this.ambientRate > 0) this.animTime += dt;
    this.waterClock += dt * (this.opts.reducedMotion ? 0.25 : 1);
    if (this.attract) this.cam.orbit(dt * 0.06);
    this.cam.update(dt);
    let bChanged = false;
    if (this.world.syncBuildings(this.sim.state.buildings)) { this.smokeDirty = true; bChanged = true; }
    // 3.16: sıfırdan başlangıçta henüz açılmamış binalar haritada hiç görünmez
    const founding = !!foundingPhase(this.sim);
    if (founding !== this.foundingActive) {
      this.foundingActive = founding;
      const exit = founding ? foundingRoadExit(this.sim) : null;
      this.world.setFoundingExit(founding ? (exit ? exit.y * this.sim.map.size + exit.x : -1) : null);
    }
    if (this.sim.state.smallStart) for (const b of this.sim.state.buildings) { const g = this.world.buildingGroups.get(b.id); if (g) g.visible = this.sim.isUnlocked(b) && (!founding || b.builtBy === 'player'); }
    if (this.world.refreshRoads() || (this.sim.state.layout === 6 && this.lifeLandKey !== this.sim.state.land.owned.join(','))) {
      this.lifeLandKey = this.sim.state.land.owned.join(',');
      bChanged = true;
      // şehir hayatı yol ağına göre kurulur: yol değişince yeniden oluştur (yalnızca görsel)
      if (this.ambient) {
        this.scene.remove(this.ambient.root);
        this.ambient.dispose();
        this.ambient = new AmbientLife(this.sim.map, this.opts.quality.ambient, this.sim.map.seed, cityLifeRoads(this.sim));
        this.ambient.enabled = this.opts.ambient !== false;
        this.scene.add(this.ambient.root);
        this.smokeDirty = true;
      }
    }
    if (bChanged) this.world.refreshClearings(this.sim.state.buildings);
    this.world.syncOwned(this.sim.state.land.owned, this.mode === 'select' && !this.attract);
    if (this.smokeDirty) this.collectWorldAnchors();
    this.weather?.update(dt, this.sim.map.seed, this.sim.state.time, this.cam.target, this.cam.zoom, {
      enabled: this.opts.weather !== false && !this.attract && this.previewHour === null,
      still: !!this.opts.reducedMotion,
      lowFx: !!this.opts.lowFx,
      building: this.mode !== 'select',
      running: this.ambientRate > 0,
      night: this.nightLevel ?? 0,
    }, this.cam.camera);
    this.updateDaylight();
    if (this.ambient) {
      this.districtTimer -= dt;
      if (bChanged || this.districtTimer <= 0 || this.ambient !== this.districtFor) {
        this.districtTimer = 2;
        this.ambient.setCarDemand(cityLifeDemand(this.sim, this.opts.quality.ambient.cars));
        this.districtFor = this.ambient;
        this.ambient.setDistrict(this.sim.state.buildings.filter((b) => b.builtBy === 'player' && b.kind !== 'site' && b.kind !== 'bridge' && (this.sim.state.layout !== 6 || this.sim.connected(b.access))).map((b) => ({
          id: b.id, kind: b.kind, x: b.x, y: b.y, w: b.w, h: b.h, access: b.access, residents: b.residents ?? 0, open: b.kind !== 'plaza' || !!b.open,
        })));
      }
    }
    if (this.ambient) {
      // ekranın yerdeki izdüşümü: yatay yarı genişlik × (dikeyde eğim nedeniyle uzayan) yarı yükseklik
      const cc = this.cam.camera, hw = (cc.right - cc.left) / 2, hh = (cc.top - cc.bottom) / 2 / Math.sin(THREE.MathUtils.degToRad(55));
      this.ambient.setFocus(this.cam.target.x, this.cam.target.z, Math.hypot(hw, hh));
    }
    this.ambient?.update(dt, this.attract ? 1 : this.ambientRate, this.cam.zoom);
    if (this.crew) {
      this.crewTimer -= dt;
      if (bChanged || this.crewTimer <= 0) { this.crewTimer = 0.4; this.crew.sync(this.siteInfos()); }
      this.crew.root.visible = this.cam.zoom < 30;
      this.crew.update(dt, this.attract ? 1 : this.ambientRate, !!this.opts.reducedMotion, this.animTime);
    }
    this.animateForklifts(dt);
    this.world.syncDecor(this.decorList(), this.decorAllowed);
    this.animateCollections();
    // v2.0 su türleri: kanal yönlü akar, göl sakin, deniz hafif dalgalı, havuz parlar; azaltılmış harekette sabit,
    // duraklatmada donar; yağmurda görünür alanda sınırlı halka dalgacıkları
    this.world.water.update(this.waterClock, this.nightLevel, false);
    // 3.4 kıyı: tekneler ve fener ışığı su saatine bağlı (duraklatmada durur, azaltılmış harekette donar)
    this.world.coast?.update(this.world.water.waveTime.value, this.nightLevel);
    this.world.coastWest?.update(this.world.water.waveTime.value, this.nightLevel);
    this.fieldsView.update(this.sim.state.fields ?? [], this.sim.state.time);
    if (this.world.portShip) { const ps = this.sim.state.port; const sp = shipPhase(this.sim); this.world.updatePort(!!ps, sp.phase, sp.t, ps ? quayTotal(ps) : 0); }
    this.world.water.seaU.cdSunDir.value.copy(this.sun.position).sub(this.sun.target.position).normalize();
    if (this.ripples) {
      if (this.rippleSpotsFor !== this.world) { this.ripples.setSpots(this.world.waterSpots); this.rippleSpotsFor = this.world; }
      const live = (this.attract || this.ambientRate > 0) && !this.opts.reducedMotion && !this.opts.lowFx;
      this.ripples.update(dt, this.weather?.rain ?? 0, (x, z) => this.onScreen(x, z), live);
    }
    this.syncVehicles(alpha, dt);
    this.updateBuildTile();
    this.updateSelection(dt);
    this.updateBursts(dt);
    this.updateBeacon(dt);
    this.updateTrafficLayer();
    this.updateLineRoutes();
    this.updatePulses(dt);
    this.roadPlan.update(dt, !!this.opts.reducedMotion);
    this.roadFx.light = 0.55 + 0.45 * (1 - (this.nightLevel ?? 0));
    this.roadFx.update(dt);
    this.updateFlyers(dt);
    this.updateOverlays();
    this.renderer.render(this.scene, this.cam.camera);
  }

  /** v2.0 canlı şantiyeler: yeni bina inşaatı (köprü hariç) ve oyuncunun başlattığı konut yükseltmesi. */
  private siteInfos(): SiteInfo[] {
    const out: SiteInfo[] = [];
    for (const b of this.sim.state.buildings) {
      const act = siteActivity(this.sim, b);
      if (!act || b.construction?.def === 'bridge') continue;
      const up = b.kind === 'house' && !!b.upgrade;
      const stage = b.depotWorks ? Math.min(5,1+Math.floor(depotWorkProgress(b)*4)) : up ? upgradeStage(b).stage : siteStage(b).stage;
      out.push({ id: b.id, b, stage, activity: act, big: b.w * b.h >= 6 || (up && b.upgrade!.to === 3), upgrade: up, deckY: up ? 0.5 * (b.upgrade!.to - 1) + 0.02 : 0 });
    }
    return out;
  }

  /** Bina modellerindeki baca ve forklift parçalarının konumlarını toplar (bina değişince). */
  private collectWorldAnchors() {
    this.smokeDirty = false;
    const chimneys: THREE.Vector3[] = [];
    this.forklifts = [];
    for (const [id, g] of this.world.buildingGroups) {
      g.updateMatrixWorld(true);
      g.traverse((o) => {
        if (o.name === 'chimney') chimneys.push(o.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.12, 0)));
        if (o.name === 'forklift') { o.userData.buildingId = id; this.forklifts.push(o); }
      });
    }
    this.animParts = [];
    for (const g of this.world.buildingGroups.values()) g.traverse((o) => { if (o.name.startsWith('anim-')) this.animParts.push(o); });
    this.ambient?.setSmokeSources(chimneys);
  }

  setAmbient(on: boolean) {
    this.opts.ambient = on;
    if (this.ambient) this.ambient.enabled = on;
  }

  /**
   * v1.9 koleksiyon animasyonları (yalnızca görsel): tente ve çamaşır ipi hafifçe sallanır; Modern depoda yükleme
   * sürerken rampa ışıkları yanar (araç rampadayken). Azaltılmış hareket / düşük efekt: sallanma yok, ışık sabit.
   */
  private animateCollections() {
    const still = this.opts.reducedMotion || this.opts.lowFx;
    this.animParts.forEach((o, i) => {
      const base = (o.userData.baseRotX as number | undefined) ?? 0;
      o.rotation.x = still ? base : base + Math.sin(this.animTime * 1.7 + i * 1.3) * 0.05;
    });
    for (const [id, m] of this.world.rampMats) {
      const b = this.sim.building(id);
      const busy = !!b && (b.dockUsers?.length ?? 0) > 0;
      const target = busy ? (still ? 1.6 : 1.2 + 0.4 * Math.sin(this.time * 3)) : 0;
      m.emissiveIntensity += (target - m.emissiveIntensity) * 0.2;
    }
  }

  /** Depo avlusundaki forklift: palet alanı ile rampa arasında gidip gelir (görsel). */
  /**
   * 3.0 şehir forklifti gerçek depo durumuna bağlı: depoda rampayı kullanan araç (dockUsers) varken hazırlama paletinden
   * kapılara yük taşır (gidişte yük görünür, dönüşte boş); iş yokken hazırlama paletinin önünde boş bekler.
   * Duraklatmada ve azaltılmış harekette yerinde durur (yük görünürlüğü yine gerçek duruma göre).
   */
  private scapeAt = 0;
  private scapeCache = { sea: 0, green: 0, near: 0, night: 0 };
  /**
   * 3.0 ses sahnesi: kamera hedefinin kıyıya yakınlığı, çevresindeki yeşil alan oranı (yol/bina olmayan çim ve boş arsa),
   * yakınlaştırma ve gece düzeyi. Yarım saniyede bir hesaplanır (ızgara taraması 11×11 hücre).
   */
  soundscape() {
    const now = performance.now();
    if (now - this.scapeAt < 500) return { ...this.scapeCache, night: this.nightLevel };
    this.scapeAt = now;
    const t = this.cam.target, map = this.sim.map, n = map.size;
    // 3.4: doğal kıyıda kıyı çizgisi z'ye göre değişir
    const shore = this.world.coast ? shoreX(t.z, this.world.coast.spec) : this.world.water.seaU.cdShoreX.value;
    const sea = shore > 0 ? THREE.MathUtils.clamp(1 - (shore - t.x - 1.5) / 10, 0, 1) : 0;
    const taken = new Set<number>();
    for (const b of this.sim.state.buildings) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) taken.add(y * n + x);
    let g = 0, k = 0;
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      const x = Math.floor(t.x) + dx, y = Math.floor(t.z) + dy;
      k++;
      if (x < 0 || y < 0 || x >= n || y >= n) { g += 1; continue; } // harita dışı halka: ağaçlık/tarla
      const tt = map.tiles[y * n + x];
      if ((tt === 'grass' || tt === 'lot') && !taken.has(y * n + x)) g++;
    }
    this.scapeCache = { sea, green: g / k, near: THREE.MathUtils.clamp((14 - this.cam.zoom) / 9, 0, 1), night: this.nightLevel };
    return this.scapeCache;
  }

  private animateForklifts(dt: number) {
    const run = (this.ambientRate > 0 || this.attract) && !this.opts.reducedMotion;
    this.forklifts.forEach((f, i) => {
      const b = this.sim.building(f.userData.buildingId as string);
      const busy = !!b && b.kind === 'depot' && (b.dockUsers?.length ?? 0) > 0;
      const load = f.getObjectByName('forklift-load');
      const home = (f.userData.home as number) ?? 0, span = (f.userData.span as number) ?? 0.3;
      if (!busy) {
        f.position.x = home; f.rotation.y = Math.PI;
        if (load) load.visible = false;
        f.userData.t = 0;
        return;
      }
      if (run) f.userData.t = ((f.userData.t as number) ?? 0) + dt;
      const T = 7, p = ((((f.userData.t as number) ?? 0) / T) + i * 0.37) % 1;
      // 0–0.42 yüklü gidiş (hazırlama → kapı), 0.42–0.5 bırakma, 0.5–0.92 boş dönüş, 0.92–1 yük alma
      const door = -span + ((Math.floor((((f.userData.t as number) ?? 0) / T)) + i) % 3) * span; // sırayla üç kapı
      const ease = (u: number) => u * u * (3 - 2 * u);
      let x: number, carrying: boolean, dir: number;
      if (p < 0.42) { x = home + (door - home) * ease(p / 0.42); carrying = true; dir = -1; }
      else if (p < 0.5) { x = door; carrying = false; dir = -1; }
      else if (p < 0.92) { x = door + (home - door) * ease((p - 0.5) / 0.42); carrying = false; dir = 1; }
      else { x = home; carrying = true; dir = -1; }
      f.position.x = x;
      f.rotation.y = dir < 0 ? Math.PI : 0; // model önü +X: kapılara giderken çatal önde
      if (load) load.visible = carrying;
    });
  }

  /**
   * Gün saati ışığı (yalnızca görsel; simülasyondan ayrı). v1.9 gri görünüm düzeltmesi:
   * eski eğri 06:00'da (yeni oyunun başladığı saat) ve 19:00–05:00 arasında ışığı yalnızca kısıyordu; renkler
   * aynı tonda karardığı için sahne çamurlu gri görünüyordu. Yeni eğri: 04:30–06:30 şafak, 19:00–21:00 alacakaranlık;
   * gece ışık rengi ay ışığı mavisine döner, ortam ışığı korunur, gökyüzü koyu laciverttir (gri değil), pencereler,
   * lambalar ve tabelalar yanar. Okunabilirlik için güneş %30, ortam ışığı %72'nin altına inmez.
   */
  nightLevel = 0;
  private updateDaylight() {
    let hour = 11;
    if (this.attract) hour = this.attractHour; // 3.11 giriş ekranı: gün batımı, ışıklar yanıyor
    if (this.previewHour !== null) hour = this.previewHour;
    else if (!this.attract && this.opts.dayNight !== false) {
      const c = this.sim.gameClock();
      hour = c.hour + c.minute / 60;
    }
    const S = THREE.MathUtils.smoothstep;
    const day = S(hour, 4.5, 6.5) * (1 - S(hour, 19, 21));
    const golden = Math.max(0, 1 - Math.abs(day * 2 - 1)) * (hour > 3 ? 1 : 0); // geçişlerde sıcak ton
    const night = 1 - day;
    this.nightLevel = night;
    const T = this.tmpCol;
    this.sun.intensity = this.baseLight.sun * (0.32 + 0.68 * day);
    this.sun.color.setRGB(1, 0.94, 0.84).lerp(T.setRGB(1, 0.7, 0.48), golden).lerp(T.setRGB(0.62, 0.72, 1), night * (1 - golden));
    this.hemi.intensity = this.baseLight.hemi * (0.8 + 0.2 * day);
    this.hemi.color.setHex(0xfff4e2).lerp(T.setHex(0x8fa6e0), night);
    this.hemi.groundColor.setHex(0x8c8a6a).lerp(T.setHex(0x1f2f3c), night);
    const sky = this.scene.background as THREE.Color;
    sky.setRGB(0.66, 0.8, 0.88).lerp(T.setRGB(0.93, 0.7, 0.55), golden * 0.8).lerp(T.setRGB(0.1, 0.16, 0.32), night * (1 - golden * 0.5));
    (this.scene.fog as THREE.Fog | null)?.color.copy(sky);
    // hava: bulut örtüsü güneşi kısar, gökyüzünü maviye yakın bir griye çeker (renkleri soldurmadan); yağmurda daha koyu
    const cover = Math.max(0, (this.weather?.cover ?? 0) - 0.15) / 0.85, rain = this.weather?.rain ?? 0;
    if (cover > 0) {
      this.sun.intensity *= 1 - 0.3 * cover - 0.2 * rain;
      sky.lerp(T.setRGB(0.6, 0.68, 0.78), cover * 0.45 * day).lerp(T.setRGB(0.42, 0.5, 0.6), rain * 0.4 * day);
      (this.scene.fog as THREE.Fog | null)?.color.copy(sky);
    }
    this.world.lampMaterial.emissiveIntensity = 0.15 + 2.4 * Math.max(night, rain * 0.4);
    setNightGlow(Math.max(night, rain * 0.35));
  }
  private tmpCol = new THREE.Color();

  /** Yol üzerinde yumuşak dönüş: köşelerde yarım hücre önce başlayan eğri (konum + yön). */
  private smoothPath(path: Point[], P: number): { x: number; z: number; heading: number } {
    const last = path.length - 1;
    P = THREE.MathUtils.clamp(P, 0, Math.max(0, last));
    const i = Math.min(Math.floor(P), Math.max(0, last - 1));
    const f = P - i;
    const pt = (k: number) => path[Math.max(0, Math.min(last, k))];
    const lin = () => {
      const a = pt(i), b = pt(i + 1);
      return { x: a.x + (b.x - a.x) * f + 0.5, z: a.y + (b.y - a.y) * f + 0.5, heading: Math.atan2(b.y - a.y, b.x - a.x) };
    };
    if (last < 2) return lin();
    // köşe: i+1 noktasında yön değişiyorsa [i+0.5, i+1.5] aralığı eğridir
    let corner = -1;
    if (f >= 0.5 && i + 2 <= last) corner = i + 1;
    else if (f < 0.5 && i >= 1) { corner = i; }
    if (corner > 0 && corner + 1 <= last) {
      const a = pt(corner - 1), c = pt(corner), b = pt(corner + 1);
      const turn = (c.x - a.x) * (b.y - c.y) - (c.y - a.y) * (b.x - c.x) !== 0;
      if (turn) {
        const u = corner === i + 1 ? f - 0.5 : f + 0.5;
        const m1x = (a.x + c.x) / 2, m1z = (a.y + c.y) / 2, m2x = (c.x + b.x) / 2, m2z = (c.y + b.y) / 2;
        const k0 = (1 - u) * (1 - u), k1 = 2 * (1 - u) * u, k2 = u * u;
        const x = k0 * m1x + k1 * c.x + k2 * m2x + 0.5;
        const z = k0 * m1z + k1 * c.y + k2 * m2z + 0.5;
        const dx = 2 * (1 - u) * (c.x - m1x) + 2 * u * (m2x - c.x);
        const dz = 2 * (1 - u) * (c.y - m1z) + 2 * u * (m2z - c.y);
        return { x, z, heading: Math.atan2(dz, dx) };
      }
    }
    return lin();
  }

  private vehicleTarget(v: Vehicle, alpha: number, idleSlot: number) {
    if (v.state === 'idle') {
      const d = this.sim.building(v.homeDepotId)!;
      const col = idleSlot % 3, row = Math.floor(idleSlot / 3) % 3;
      return { x: d.x + 0.45 + col * 0.55, z: d.y + 0.5 + row * 0.5, heading: 0, parked: true };
    }
    const moving = (v.state === 'to_pickup' || v.state === 'to_delivery' || v.state === 'returning') && v.path.length > 1;
    if (moving) {
      const P = v.pathIndex + v.segProgress;
      const nx = v.path[Math.min(v.path.length - 1, v.pathIndex + 1)];
      const stepLen = v.prevPos.x !== v.pos.x || v.prevPos.y !== v.pos.y ? VEHICLE_TYPES[v.type].speed * roadSpeedAt(this.sim.map, nx.x, nx.y) * SIM_DT : 0;
      const sp = this.smoothPath(v.path, Math.max(0, P - stepLen * (1 - alpha)));
      return { x: sp.x, z: sp.z, heading: sp.heading, parked: false };
    }
    const a = v.prevPos, b = v.pos;
    let dh = b.heading - a.heading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    return { x: a.x + (b.x - a.x) * alpha, z: a.y + (b.y - a.y) * alpha, heading: a.heading + dh * alpha, parked: false };
  }

  private syncVehicles(alpha: number, dt: number) {
    const seen = new Set<string>();
    const idleCount = new Map<string, number>();
    for (const v of this.sim.state.vehicles) {
      seen.add(v.id);
      let view = this.vehicles.get(v.id);
      const vsig = `${v.type}|${this.liveryOf(v.id) ?? ''}|${this.styleSig}`;
      if (!view || view.type !== v.type || view.sig !== vsig) {
        if (view) {
          this.vehicleRoot.remove(view.group);
          disposeObject(view.group, false);
        }
        const { group, cargoPlate, wheels } = buildVehicle(v.type, this.styleFor(v), this.logoTex);
        group.traverse((o) => (o.userData.pick = { type: 'vehicle', id: v.id }));
        view = { group, cargoPlate, wheels, heading: view?.heading ?? v.pos.heading, shown: view?.shown ?? new THREE.Vector3(v.pos.x, 0, v.pos.y), type: v.type, sig: vsig };
        this.vehicles.set(v.id, view);
        this.vehicleRoot.add(group);
      }
      // 3.11 park yeri araca kalıcı bağlı: biri depodan çıkınca diğerleri park yerinden park yerine kaymaz
      let slot = idleCount.get(v.homeDepotId) ?? 0;
      if (v.state === 'idle') {
        const key = v.homeDepotId;
        const held = this.parkSlots.get(v.id);
        if (held && held.depot === key) slot = held.slot;
        else {
          const used = new Set<number>();
          for (const [vid, ps] of this.parkSlots) if (ps.depot === key && vid !== v.id) used.add(ps.slot);
          slot = 0;
          while (used.has(slot)) slot++;
          this.parkSlots.set(v.id, { depot: key, slot });
        }
        idleCount.set(key, Math.max(idleCount.get(key) ?? 0, slot + 1));
      } else this.parkSlots.delete(v.id);
      const tg = this.vehicleTarget(v, alpha, slot);
      let dh = tg.heading - view.heading;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      view.heading += dh * (1 - Math.exp(-dt * 14));
      const off = tg.parked ? 0 : LANE;
      const tx = tg.x + -Math.sin(view.heading) * off;
      const tz = tg.z + Math.cos(view.heading) * off;
      const gap = Math.hypot(tx - view.shown.x, tz - view.shown.z);
      const px = view.shown.x, pz = view.shown.z;
      if (gap > 0.35) {
        const k = 1 - Math.exp(-dt * 6);
        view.shown.x += (tx - view.shown.x) * k;
        view.shown.z += (tz - view.shown.z) * k;
      } else view.shown.set(tx, 0, tz);
      // 2.8: teker dönüşü gösterilen yer değiştirmeden (ileri yön yerel +X); duraklatmada/azaltılmış harekette yer değişmez → dönmez
      if (view.wheels && !this.opts.reducedMotion) {
        const along = (view.shown.x - px) * Math.cos(view.heading) + (view.shown.z - pz) * Math.sin(view.heading);
        if (Math.abs(along) < 0.5) for (const w of view.wheels) w.mesh.rotation.z -= along / w.radius;
      }
      view.group.position.set(view.shown.x, 0.04, view.shown.z);
      view.group.rotation.y = -view.heading;
      // durum geçişleri: yüklemeden çıkış (yeşil halka), hedefe varış (sarı halka)
      const prevSt = this.vState.get(v.id);
      if (prevSt !== v.state) {
        if (prevSt === 'loading' && v.state === 'to_delivery') this.pulseAt(view.shown.x, view.shown.z, 0x5fd39a);
        else if ((prevSt === 'to_delivery' || prevSt === 'to_pickup') && (v.state === 'unloading' || v.state === 'loading')) this.pulseAt(view.shown.x, view.shown.z, 0xffc531);
        this.vState.set(v.id, v.state);
      }
      // yükleme/boşaltma: araç ile bina arasında gidip gelen palet
      const working = (v.state === 'loading' || v.state === 'unloading' || v.state === 'collecting') && !v.waitingForDock;
      if (working) {
        const b = this.sim.building(v.targetBuildingId);
        if (!view.crate) {
          view.crate = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.13), new THREE.MeshStandardMaterial({ color: 0xd8c39a, roughness: 0.8 }));
          view.crate.castShadow = true;
          this.vehicleRoot.add(view.crate);
        }
        if (b) {
          const k = this.opts.reducedMotion ? 0.5 : 0.5 - 0.5 * Math.cos(this.time * 2.4);
          const bx = b.x + b.w / 2, bz = b.y + b.h / 2;
          const toward = Math.min(0.7, Math.hypot(bx - view.shown.x, bz - view.shown.z) - 0.2) / Math.max(0.01, Math.hypot(bx - view.shown.x, bz - view.shown.z));
          view.crate.position.set(view.shown.x + (bx - view.shown.x) * toward * k, 0.1 + Math.sin(k * Math.PI) * 0.06, view.shown.z + (bz - view.shown.z) * toward * k);
          const prod = v.cargoProduct ?? this.sim.contract(v.contractId)?.product;
          if (prod) (view.crate.material as THREE.MeshStandardMaterial).color.set(PRODUCTS[prod].color);
        }
        view.crate.visible = true;
      } else if (view.crate) view.crate.visible = false;
      const loaded = v.cargo > 0 && v.cargoProduct;
      view.cargoPlate.visible = !!loaded;
      if (loaded) (view.cargoPlate.material as THREE.MeshStandardMaterial).color.set(PRODUCTS[v.cargoProduct!].color);
    }
    for (const [id, view] of this.vehicles) {
      if (!seen.has(id)) {
        this.parkSlots.delete(id);
        this.vehicleRoot.remove(view.group);
        disposeObject(view.group, false);
        if (view.crate) {
          this.vehicleRoot.remove(view.crate);
          view.crate.geometry.dispose();
        }
        this.vehicles.delete(id);
        this.bars.get(id)?.remove();
        this.bars.delete(id);
      }
    }
  }

  /** Hareket eden araç sayısı (ses katmanı için). */
  movingVehicles() {
    return this.sim.state.vehicles.filter((v) => v.state === 'to_pickup' || v.state === 'to_delivery' || v.state === 'returning').length;
  }

  private updateSelection(dt: number) {
    const sel = this.selection;
    const pulse = this.opts.reducedMotion ? 0.22 : 0.18 + 0.08 * Math.sin(this.time * 4);
    this.selBox.visible = this.selFill.visible = this.selRing.visible = false;
    this.routeMesh.visible = this.routePin.visible = false;
    const cutB = sel?.type === 'building' && !this.operationsTarget ? this.sim.building(sel.id) : null;
    const cutG = cutB ? this.world?.buildingGroups.get(cutB.id) : undefined;
    const cutK = cutB ? cutawayKind(cutB.kind) : null;
    if (CUTAWAY_ON && cutB && cutG && cutK && !cutB.construction) {
      if (this.cutaway.id && this.cutaway.target !== cutG) this.cutaway.hide(); // bina yeniden kuruldu / başka bina
      this.cutaway.show(cutB, cutG, cutK);
      this.cutaway.update(dt, this.time, !!this.opts.reducedMotion);
    } else if (this.cutaway.id) this.cutaway.hide();
    if (!sel) return;
    if (sel.type === 'building') {
      const b = this.sim.building(sel.id);
      if (!b) return;
      const cx = b.x + b.w / 2, cz = b.y + b.h / 2, W = b.w + 0.12, D = b.h + 0.12, t = 0.05, y = 0.07;
      this.selBox.position.set(cx, y, cz);
      const bars = this.selBox.children as THREE.Mesh[];
      bars[0].position.set(0, 0, -D / 2); bars[0].scale.set(W + t, 0.02, t);
      bars[1].position.set(0, 0, D / 2); bars[1].scale.set(W + t, 0.02, t);
      bars[2].position.set(-W / 2, 0, 0); bars[2].scale.set(t, 0.02, D);
      bars[3].position.set(W / 2, 0, 0); bars[3].scale.set(t, 0.02, D);
      this.selFill.position.set(cx, 0.06, cz);
      this.selFill.scale.set(W, D, 1);
      (this.selFill.material as THREE.MeshBasicMaterial).opacity = pulse * 0.7;
      this.selBox.visible = this.selFill.visible = true;
      return;
    }
    const v = this.sim.vehicle(sel.id);
    const view = this.vehicles.get(sel.id);
    if (!v || !view) return;
    this.selRing.position.set(view.shown.x, 0.07, view.shown.z);
    const s = v.type === 'truck' ? 1.4 : v.type === 'medium' ? 1.1 : 0.9;
    this.selRing.scale.setScalar(s * (this.opts.reducedMotion ? 1 : 1 + 0.06 * Math.sin(this.time * 5)));
    this.selRing.visible = true;
    const moving = v.state === 'to_pickup' || v.state === 'to_delivery' || v.state === 'returning';
    if (!moving) return;
    this.routeTimer -= dt;
    if (this.routeTimer <= 0) {
      this.routeTimer = 0.15;
      const pts: THREE.Vector2[] = [new THREE.Vector2(view.shown.x, view.shown.z)];
      for (let i = v.pathIndex + 1; i < v.path.length; i++) pts.push(new THREE.Vector2(v.path[i].x + 0.5, v.path[i].y + 0.5));
      this.routeMesh.geometry.dispose();
      this.routeMesh.geometry = ribbon(pts, 0.11, 0.08);
    }
    const tb = this.sim.building(v.targetBuildingId);
    this.routeMesh.visible = true;
    if (tb) {
      this.routePin.position.set(tb.access.x + 0.5, 1.1 + (this.opts.reducedMotion ? 0 : 0.12 * Math.sin(this.time * 3)), tb.access.y + 0.5);
      this.routePin.visible = true;
    }
  }

  private updateOverlays() {
    const active = new Set<string>();
    for (const v of this.sim.state.vehicles) {
      if (v.state !== 'loading' && v.state !== 'unloading' && v.state !== 'collecting') continue;
      const view = this.vehicles.get(v.id);
      if (!view) continue;
      active.add(v.id);
      let el = this.bars.get(v.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'load-bar';
        el.innerHTML = '<span class="load-fill"></span><span class="load-label"></span>';
        this.overlay.appendChild(el);
        this.bars.set(v.id, el);
      }
      const p = this.project(new THREE.Vector3(view.shown.x, 0.7, view.shown.z));
      el.style.transform = `translate(${p.x}px, ${p.y}px)`;
      const frac = v.waitingForDock ? 0 : 1 - Math.max(0, v.actionTimer) / (v.actionTotal || 1);
      (el.firstChild as HTMLElement).style.width = `${Math.round(frac * 100)}%`;
      (el.lastChild as HTMLElement).textContent = v.waitingForDock ? t('veh.waitDock') : v.state === 'collecting' ? t('pack.name') : v.state === 'loading' ? t('veh.state.loading') : t('veh.state.unloading');
    }
    for (const [id, el] of this.bars) if (!active.has(id)) { el.remove(); this.bars.delete(id); }

    // liman manzarası: haritanın doğu kenarında; bu sürümde oynanış vaadi yok, yalnızca inşaata kapalı olduğu yazılır
    if (this.world.teaserPos) {
      let el = this.labels.get('__teaser');
      if (!el) {
        el = document.createElement('div');
        el.className = 'bldg-label locked teaser';
        this.overlay.appendChild(el);
        this.labels.set('__teaser', el);
      }
      const txt = t('region.harborTeaser');
      if (el.textContent !== txt) el.textContent = txt;
      const show = !this.attract && this.cam.zoom < 24;
      el.style.display = show ? '' : 'none';
      if (show && this.labelFrame === 0) {
        const p = this.project(this.world.teaserPos);
        el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      }
    }
    // v1.8 mahalle etiketi: kimlik veya oluşan kimlik, konutların ortasında (görsel; durum simülasyondan okunur)
    for (const id of DISTRICTS) {
      const key = `__district-${id}`;
      let el = this.labels.get(key);
      const st = this.sim.state.districts?.[id];
      const idn = st?.identity ?? null, pend = st?.pending ?? null;
      const show = !this.attract && !!st && districtActive(this.sim, id) && (!!idn || !!pend) && this.cam.zoom < 26;
      if (!el) {
        el = document.createElement('div');
        this.overlay.appendChild(el);
        this.labels.set(key, el);
      }
      el.style.display = show ? '' : 'none';
      if (!show) continue;
      const shown = idn ?? pend!;
      const cls = `bldg-label district-label ${shown}${idn ? '' : ' forming'}`;
      if (el.className !== cls) el.className = cls;
      const txt = t(idn ? 'district.label' : 'district.labelForming', { d: t(`district.${id}` as 'district.west'), id: t(`identity.${shown}` as 'identity.gastro') });
      if (el.textContent !== txt) el.textContent = txt;
      if (this.labelFrame === 0) {
        const hs = districtHouses(this.sim, id);
        const cx = hs.reduce((a, h) => a + h.x + h.w / 2, 0) / hs.length, cz = hs.reduce((a, h) => a + h.y + h.h / 2, 0) / hs.length;
        const p = this.project(new THREE.Vector3(cx, 2.6, cz));
        el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      }
    }
    // bina etiketleri: her yere sürekli etiket yok. Yakın zoomda hepsi; orta zoomda yalnızca önemli olanlar
    // (seçili, aktif sözleşmesi olan, kendi deposu, gelişmeye yakın). Konum her N karede bir güncellenir.
    this.labelFrame = (this.labelFrame + 1) % this.opts.quality.labelsEveryNFrames;
    const z = this.cam.zoom;
    const sel = this.selection?.type === 'building' ? this.selection.id : null;
    const activeC = this.sim.state.contracts.filter((c) => c.status === 'accepted' || c.status === 'in_transit');
    if (this.labelFrame === 0) {
      const alive = new Set(this.sim.state.buildings.map((b) => b.id));
      for (const [id, el] of this.labels) {
        if (id === '__teaser' || id.startsWith('__district')) continue;
        const bid = id.startsWith('chip-') ? id.slice(5) : id;
        if (!alive.has(bid)) { el.remove(); this.labels.delete(id); }
      }
    }
    for (const b of this.sim.state.buildings) {
      let el = this.labels.get(b.id);
      if (!el) {
        el = document.createElement('div');
        this.overlay.appendChild(el);
        this.labels.set(b.id, el);
      }
      let chip = this.labels.get(`chip-${b.id}`);
      if (!chip) {
        chip = document.createElement('div');
        chip.className = 'map-chip';
        this.overlay.appendChild(chip);
        this.labels.set(`chip-${b.id}`, chip);
      }
      const gp = growthProgress(b);
      const involved = activeC.some((c) => c.sourceId === b.id || c.destId === b.id);
      const near = !!gp && !gp.done && gp.frac >= 0.6;
      // oyuncu konutlarının adı yalnızca yakında görünür (mahalle büyüdükçe etiketler haritayı kaplamasın)
      const important = b.id === sel || involved || b.owned || near || (!!b.builtBy && b.kind !== 'house') || b.kind === 'bridge' || b.construction?.def === 'bridge';
      const showLabel = !this.attract && (z < 9 || (z < 16 && important) || b.id === sel);
      // durum çipi (öncelik): bekleyen teslimat > boşta araç (depo) > gelişim ilerlemesi
      let chipHtml = '', chipCls = '';
      if (!this.attract && z < 22) {
        const incoming = activeC.filter((c) => c.destId === b.id).reduce((a, c) => a + (c.quantity - c.delivered), 0);
        const idle = b.owned ? this.sim.state.vehicles.filter((v) => v.homeDepotId === b.id && v.state === 'idle').length : 0;
        const st = b.kind === 'site' ? siteStage(b) : null;
        if (st) {
          const con = b.construction!;
          chipHtml = `${esc(t('map.site', { n: st.stage }))} <span class="mc-bar"><i style="width:${Math.round((st.stage === 2 || st.stage === 1 ? con.delivered / con.required : st.frac) * 100)}%"></i></span>${st.stage <= 2 ? ` ${con.delivered}/${con.required}` : ''}`;
          chipCls = 'site';
        } else if (b.builtBy && !this.sim.connected(b.access)) { chipHtml = esc(t('map.disconnected')); chipCls = 'warn'; }
        else if (b.fire) { chipHtml = esc(t(b.fire.phase === 'burning' ? 'map.fire' : 'map.damaged')); chipCls = 'warn'; }
        else if (b.kind === 'house' && b.upgrade) {
          // v2.0 oyuncu yükseltmesi: aşama + malzeme (simülasyondan)
          const u = b.upgrade, us = upgradeStage(b);
          chipHtml = `${esc(t(`upStage.${us.stage}` as 'upStage.1'))} <span class="mc-bar"><i style="width:${Math.round((u.phase === 'work' ? us.frac : u.delivered / u.required) * 100)}%"></i></span>${u.phase === 'materials' ? ` ${u.delivered}/${u.required}` : ''}`;
          chipCls = 'site';
        } else if (b.kind === 'house' && upgradeReady(b)) {
          chipHtml = `▲ ${esc(t('map.upgradeReady'))}`;
          chipCls = 'ready';
        } else if (b.kind === 'house' && (b.dev?.up ?? 0) > 0 && (b.level ?? 1) < 3) {
          chipHtml = `▲ ${esc(t('map.developing'))} <span class="mc-bar"><i style="width:${Math.round(((b.dev?.up ?? 0) / HOUSING.upgradeSec) * 100)}%"></i></span>`;
          chipCls = 'near';
        } else if (b.kind === 'house' && (b.dev?.down ?? 0) > 0) {
          // v1.9: baloncuk hangi hizmetin eksik olduğunu yazar (kademeyi korumak için gereken, simülasyondan)
          const lvl = b.level ?? 1;
          const miss = lvl >= 2 ? missingFor(b, lvl as 2 | 3) : [];
          chipHtml = esc(miss.length ? t('map.decliningWhat', { what: miss.slice(0, 2).map((k) => t(`svc.${k}` as 'svc.market')).join(', ') }) : t('map.declining'));
          chipCls = 'warn';
        }
        else if (b.kind === 'fun' && (b.stock.goods ?? 0) < 1 && !incoming) { chipHtml = esc(t('map.noStock')); chipCls = 'warn'; }
        else if (incoming > 0) { chipHtml = esc(t('map.deliver', { n: incoming })); chipCls = 'deliver'; }
        else if (idle > 0 && z < 18) { chipHtml = esc(t('map.idle', { n: idle })); chipCls = 'idle'; }
        else if (gp && !gp.done && (near || z < 13)) {
          chipHtml = `▲ <span class="mc-bar"><i style="width:${Math.round(gp.frac * 100)}%"></i></span> ${gp.delivered}/${gp.target}`;
          chipCls = near ? 'near' : '';
        }
      }
      const showChip = chipHtml !== '';
      const cc = `map-chip ${chipCls}`;
      if (chip.className !== cc) chip.className = cc;
      if (chip.dataset.h !== chipHtml) { chip.innerHTML = chipHtml; chip.dataset.h = chipHtml; }
      chip.style.display = showChip ? '' : 'none';
      if (!showLabel || (this.sim.state.smallStart && (!this.sim.isUnlocked(b) || (this.foundingActive && b.builtBy !== 'player')))) {
        if (el.style.display !== 'none') el.style.display = 'none';
      } else {
        const locked = !this.sim.isUnlocked(b);
        const text = locked ? `${tm(b.name)} · ${b.kind === 'plaza' ? t('label.plazaLocked') : b.district === 'east' ? t('label.lockedBridge') : t('label.lockedLevel', { level: BUSINESS_DEFS[b.kind].unlockLevel ?? 1 })}` : tm(b.name);
        const cls = `bldg-label ${b.owned ? 'owned' : ''} ${locked ? 'locked' : ''}`;
        if (el.className !== cls) el.className = cls;
        if (el.textContent !== text) el.textContent = text;
        if (el.style.display === 'none') el.style.display = '';
      }
      // 3.11 çakışma önleme önceliği: seçili > uyarı/şantiye > kendi binası/aktif iş > gelişen > diğer
      const pri = b.id === sel ? 1000 : b.owned ? 800 : involved ? 700 : near ? 500 : important ? 400 : 100;
      el.dataset.pri = String(pri);
      chip.dataset.pri = String(pri + (chipCls === 'warn' || chipCls === 'site' ? 150 : chipCls === 'deliver' ? 60 : 20));
      if ((!showLabel && !showChip) || this.labelFrame !== 0) continue;
      const hgt = b.kind === 'depot' ? 1.3 : b.kind === 'hotel' ? 2.4 : 1.9;
      const p = this.project(new THREE.Vector3(b.x + b.w / 2, hgt, b.y + b.h / 2));
      const tr = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      el.style.transform = tr;
      // çip, etiket görünüyorsa onun hemen üstüne (alt kenarı etiketin üst kenarına) oturur; yoksa binanın üstünde
      const lh = showLabel ? (el.offsetHeight || 20) + 3 : 0;
      chip.style.transform = `translate(${p.x.toFixed(1)}px, ${(p.y - lh).toFixed(1)}px)`;
    }
    if (this.labelFrame === 0) this.declutterLabels();
  }

  /**
   * 3.11 harita yazıları üst üste binmesin: görünür etiket/çipler önceliğe göre yerleştirilir; daha önemli bir yazıyla
   * ya da arayüzle (ray, görev kartı, kamera düğmeleri, eylem menüsü, rehber) çakışan gizlenir. Seçili bina hiç gizlenmez.
   */
  private declutterLabels() {
    const items: { el: HTMLElement; pri: number; r: DOMRect }[] = [];
    for (const el of this.labels.values()) {
      if (el.style.display === 'none') { el.style.visibility = ''; continue; }
      el.style.visibility = '';
      const r = el.getBoundingClientRect();
      if (r.width === 0) continue;
      const pri = Number(el.dataset.pri ?? (el.classList.contains('district-label') ? 300 : el.classList.contains('teaser') ? 50 : 100));
      items.push({ el, pri, r });
    }
    const ui = Array.from(document.querySelectorAll('.objective, .dock, .cam-ctrl, .action-menu, .coach, .guide-bubble, .guide-coach, .ped-card, .obj-card, .event-card, .sheet, .topbar'))
      .map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
    items.sort((a, b) => b.pri - a.pri);
    const placed: DOMRect[] = [];
    const hit = (a: DOMRect, b: DOMRect, m = 2) => a.left < b.right + m && a.right > b.left - m && a.top < b.bottom + m && a.bottom > b.top - m;
    for (const it of items) {
      const keep = it.pri >= 1000 || (!placed.some((q) => hit(it.r, q)) && !ui.some((q) => hit(it.r, q, 0)));
      it.el.style.visibility = keep ? '' : 'hidden';
      if (keep) placed.push(it.r);
    }
  }

  /** 3.7 yol çizimi önizlemesi: güzergâh hücreleri (sırayla) ve uç noktaları */
  setRoadPlan(tiles: { x: number; y: number; state: PlanState }[] | null, a: Point | null, b: Point | null) {
    this.roadPlan.set(tiles, a, b);
    this.roadPlan.mesh.visible = !!(tiles?.length || a);
  }
  /** 3.7 yol onaylandı: döşeme (veya kaldırma) dalgası. Yalnız görsel. */
  roadBuilt(tiles: Point[], remove: boolean) {
    const pr = this.renderer.getPixelRatio();
    this.roadFx.start(tiles, remove, { still: !!this.opts.reducedMotion, lowFx: !!this.opts.lowFx, pixelScale: 60 * pr * (this.size.h / 800) });
  }
  get roadFxActive() { return this.roadFx.active; }

  dispose() {
    this.disposed = true;
    this.roadPlan.dispose();
    this.roadFx.dispose();
    cancelAnimationFrame(this.resizeRaf);
    this.cleanup.forEach((f) => f());
    this.clearVehicles();
    this.operations?.dispose();
    this.world?.dispose();
    this.ambient?.dispose();
    this.crew?.dispose();
    disposeObject(this.scene, true);
    this.logoTex?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.overlay.remove();
  }
}

/** Hat şeridi: verilen yanal kaydırmayla (çakışan hatlar yan yana görünür) */
/** Hat numarası rozeti (renk körlüğüne karşı: numara + biçim; duraklatılmış hat kesikli halka ve "II") */
function lineBadgeTexture(num: number, color: number, paused: boolean) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  x.fillStyle = '#' + color.toString(16).padStart(6, '0');
  x.beginPath(); x.arc(32, 32, 26, 0, Math.PI * 2); x.fill();
  x.lineWidth = 6; x.strokeStyle = '#ffffff';
  if (paused) x.setLineDash([8, 6]);
  x.beginPath(); x.arc(32, 32, 26, 0, Math.PI * 2); x.stroke();
  x.setLineDash([]);
  x.fillStyle = '#ffffff'; x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(paused ? 'II' : String(num), 32, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function lineRibbon(pts: THREE.Vector2[], width: number, y: number, lateral: number) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const d = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize();
    const nx = -d.y, nz = d.x;
    pos.push(p.x + nx * (lateral + width), y, p.y + nz * (lateral + width), p.x + nx * (lateral - width), y, p.y + nz * (lateral - width));
    if (i > 0) {
      const k = i * 2;
      idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

function ribbon(pts: THREE.Vector2[], width: number, y: number) {
  const pos: number[] = [];
  const idx: number[] = [];
  const clean = pts.filter((p, i) => i === 0 || p.distanceTo(pts[i - 1]) > 1e-3);
  for (let i = 0; i < clean.length; i++) {
    const p = clean[i];
    const a = clean[Math.max(0, i - 1)], b = clean[Math.min(clean.length - 1, i + 1)];
    const d = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize();
    const nx = -d.y * width, nz = d.x * width;
    const ox = -d.y * LANE, oz = d.x * LANE;
    pos.push(p.x + ox + nx, y, p.y + oz + nz, p.x + ox - nx, y, p.y + oz - nz);
    if (i > 0) {
      const k = i * 2;
      idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
