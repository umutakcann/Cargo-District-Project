import * as THREE from 'three';
import type { Building, MapData } from '../sim/types';
import { exteriorGates } from './exteriorRoads';
import { GEO, decal, withNightWindows, apartmentTexture, buildDepot, buildFactory, buildFarm, buildHotel, buildMaterialsPlant, buildSite, buildBridgeOpen, buildBridgeProject, buildBridgeSite, buildMall, buildMarket, buildProcessor, houseTexture, mat, shopTexture, windowTexture, type DepotStyle } from './models';
import type * as T from 'three';
import { Rng } from '../sim/rng';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { siteStage } from '../sim/city';
import { upgradeStage } from '../sim/upgrade';
import { buildDecor, buildDepotModern, buildHomeMed, buildMarketMed, themedSiteFinish } from './collections';
import type { PlacedDecor } from '../sim/types';
import { waterSet, type WaterSet } from './water';
import { layoutParking, splitByTiles, type ParkingLayout, type Rect } from './parkingLots';
import { CAR_LENGTH_RATIO, CAR_MODELS, carGeometry, carMaterial } from './importedCars';
import { propGeometry, propInstances, propMaterial, propMesh } from './importedProps';
import { Coast, SEA_LEVEL, shoreX, type CoastSpec } from './coast';
import { seaUniforms } from './seaShader';
import { buildDepotMed } from './depotMed';
import { facadeById } from '../config/cosmetics';
import { junctionSignals } from './junctions';
import { buildHomeFamily, buildMarketFamily, buildParkV2, depotYard, familyAt } from './families';
import { buildClinic, buildFireFx, buildFireStation, buildFunCenter, buildPlaza, buildPolice, buildSchool, hashStr, identityDecor } from './cityModels';

/** Statik dünya: zemin, yollar, parseller, dekor (instancing) ve işletme binaları. */
/** 3.4: deniz yüzeyinin dinlenme yüksekliği (coast.ts SEA_LEVEL; kabarma köşe gölgelendiricisinde) */
const SEA_LEVEL_Y = SEA_LEVEL;
/** 3.24 kuruluş iskelesinin rıhtım çizgisi (harita batı kenarından uzaklık, birim) */
export const WEST_QUAY = 6;

export class WorldRenderer {
  /** 3.4 doğal kıyı ve deniz trafiği (liman yoksa null) */
  coast: Coast | null = null;
  /** 3.24 kuruluş kıyısı (başlangıç parselinin batısı; aynalı kıyı, yalnız görsel) */
  coastWest: Coast | null = null;
  /** 3.30 liman gemisi (yalnız kıyı şehri; liman açılınca görünür) ve rıhtımdaki yük yığını */
  portShip: { ship: THREE.Object3D; cargo: THREE.InstancedMesh; x: number; z: number } | null = null;
  root = new THREE.Group();
  buildingGroups = new Map<string, THREE.Group>();
  private buildingSig = new Map<string, string>();

  resetBuildings() {
    for (const g of this.buildingGroups.values()) this.root.remove(g);
    this.buildingGroups.clear();
    this.buildingSig.clear();
  }
  lotMaterial: THREE.MeshStandardMaterial;

  depotStyle: DepotStyle | null = null;
  logo: T.Texture | null = null;
  private styleSig = '';
  /** v1.9: binanın çizilecek teması (hak + seçim + önizleme; renderer verir). null → ücretsiz görünüm */
  lookOf: ((b: Building) => 'med' | 'modern' | null) | null = null;
  /** v1.9: şirket rengi (Modern Lojistik tabelası, forklift, şerit) */
  companyColor = 0x2e7d6b;
  /** v1.9: Modern depoların rampa ışığı malzemeleri (yükleme sırasında yanar) */
  rampMats = new Map<string, THREE.MeshStandardMaterial>();
  /** v1.9: yerleştirilmiş dekorlar */
  decorRoot = new THREE.Group();
  private decorGroups = new Map<string, { g: THREE.Group; sig: string }>();

  constructor(private map: MapData, private decorDensity = 1, private foundingExit: number | null = null, private westCoast: { y0: number; y1: number; exitY: number } | null = null) {
    this.lotMaterial = new THREE.MeshStandardMaterial({ color: LOT_COLOR, roughness: 1, flatShading: true });
    this.buildGround();
    this.buildBlocks();
    this.buildWater();
    this.buildRoads();
    this.buildLots();
    this.buildDecor();
    this.buildSurroundings();
  }

  private buildGround() {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshStandardMaterial({ color: this.westCoast ? 0x8db25a : 0x7db24c, roughness: 1 }));
    g.rotation.x = -Math.PI / 2;
    g.position.set(this.map.size / 2, -0.01, this.map.size / 2);
    g.receiveShadow = true;
    g.name = 'ground';
    this.root.add(g);
  }

  private tile(x: number, y: number) {
    const n = this.map.size;
    if (x < 0 || y < 0 || x >= n || y >= n) return 'grass';
    return this.map.tiles[y * n + x];
  }

  /** Yol çizimi ayrı grupta: oyuncu yol ekleyip kaldırınca yalnızca bu grup yeniden kurulur. */
  private roadGroup = new THREE.Group();
  private roadsVersion = -1;
  private exteriorRoads: THREE.Object3D[] = [];

  setFoundingExit(exit: number | null) {
    if (this.foundingExit === exit) return;
    this.foundingExit = exit;
    this.roadsVersion = -1;
    for (const mesh of this.exteriorRoads) mesh.visible = exit === null;
  }

  private visibleRoad(x: number, y: number) {
    if (this.tile(x, y) !== 'road') return false;
    const i = y * this.map.size + x;
    return this.foundingExit === null || i === this.foundingExit || !this.map.baseRoad[i];
  }

  /** Yol ağı değiştiyse yeniden çizer (harita sürüm numarasıyla). */
  refreshRoads() {
    if (this.roadsVersion === this.map.roadsVersion) return false;
    this.roadsVersion = this.map.roadsVersion;
    for (const c of [...this.roadGroup.children]) {
      this.roadGroup.remove(c);
      if (c.userData.ownMat) ((c as THREE.Mesh).material as THREE.Material).dispose();
      (c as THREE.InstancedMesh).dispose?.();
    }
    this.buildRoads();
    return true;
  }

  private buildRoads() {
    if (!this.roadGroup.parent) this.root.add(this.roadGroup);
    this.roadsVersion = this.map.roadsVersion;
    const n = this.map.size;
    const roads: [number, number][] = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (this.visibleRoad(x, y)) roads.push([x, y]);
    const kindAt = (x: number, y: number) => this.map.roadKind[y * n + x];
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    // yol karakteri komşu bölgeden: mahalle yolu, ticaret caddesi (geniş açık kaldırım), sanayi yolu (koyu, sarı kenar çizgisi)
    const zone = this.roadZones();
    const zoneOf = (x: number, y: number) => zone[y * n + x];
    // kaldırım (yolun altında, biraz daha geniş)
    const curb = new THREE.InstancedMesh(GEO.box, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), Math.max(1, roads.length));
    const asphalt = new THREE.InstancedMesh(GEO.box, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), Math.max(1, roads.length));
    const c = new THREE.Color();
    roads.forEach(([x, y], i) => {
      const z = zoneOf(x, y);
      const cw = z === 2 ? 1.26 : 1.18;
      m.compose(new THREE.Vector3(x + 0.5, 0.01, y + 0.5), q, new THREE.Vector3(cw, 0.02, cw));
      curb.setMatrixAt(i, m);
      curb.setColorAt(i, c.setHex(z === 2 ? 0xe2ddcf : z === 3 ? 0x948f84 : 0xc4c1b5));
      m.compose(new THREE.Vector3(x + 0.5, 0.03, y + 0.5), q, new THREE.Vector3(1.0, 0.02, 1.0));
      asphalt.setMatrixAt(i, m);
      // ana yol en koyu; sanayi yolu koyu gri; ticaret caddesi orta; mahalle yolu açık tonlu
      asphalt.setColorAt(i, c.setHex(kindAt(x, y) === 2 ? 0x24282c : z === 3 ? 0x2c3034 : z === 2 ? 0x34393e : 0x3d4247));
    });
    curb.count = asphalt.count = roads.length;
    asphalt.userData.ownMat = true;
    curb.userData.ownMat = true;
    curb.receiveShadow = asphalt.receiveShadow = true;
    this.roadGroup.add(curb, asphalt);

    // şerit çizgileri: yerel yolda kesikli beyaz orta çizgi, ana yolda çift sarı çizgi ve beyaz kenar çizgileri
    const dashes: THREE.Matrix4[] = [];
    const yellow: THREE.Matrix4[] = [];
    const zebra: THREE.Matrix4[] = [];
    for (const [x, y] of roads) {
      const l = this.visibleRoad(x - 1, y), r = this.visibleRoad(x + 1, y);
      const u = this.visibleRoad(x, y - 1), d = this.visibleRoad(x, y + 1);
      const horiz = (l || r) && !u && !d;
      const vert = (u || d) && !l && !r;
      const main = kindAt(x, y) === 2;
      // sanayi yolu: sarı kenar çizgileri (ağır araç güzergâhı)
      if (!main && zoneOf(x, y) === 3 && (horiz || vert)) {
        for (const o of [-0.4, 0.4])
          yellow.push(new THREE.Matrix4().compose(new THREE.Vector3(x + 0.5 + (vert ? o : 0), 0.045, y + 0.5 + (horiz ? o : 0)), q, horiz ? new THREE.Vector3(1.0, 0.005, 0.03) : new THREE.Vector3(0.03, 0.005, 1.0)));
      }
      if (main && (horiz || vert)) {
        for (const o of [-0.035, 0.035])
          yellow.push(new THREE.Matrix4().compose(new THREE.Vector3(x + 0.5 + (vert ? o : 0), 0.045, y + 0.5 + (horiz ? o : 0)), q, horiz ? new THREE.Vector3(1.0, 0.005, 0.03) : new THREE.Vector3(0.03, 0.005, 1.0)));
        for (const o of [-0.43, 0.43])
          dashes.push(new THREE.Matrix4().compose(new THREE.Vector3(x + 0.5 + (vert ? o : 0), 0.045, y + 0.5 + (horiz ? o : 0)), q, horiz ? new THREE.Vector3(1.0, 0.005, 0.025) : new THREE.Vector3(0.025, 0.005, 1.0)));
      } else {
        if (horiz) dashes.push(new THREE.Matrix4().compose(new THREE.Vector3(x + 0.5, 0.045, y + 0.5), q, new THREE.Vector3(0.42, 0.005, 0.05)));
        if (vert) dashes.push(new THREE.Matrix4().compose(new THREE.Vector3(x + 0.5, 0.045, y + 0.5), q, new THREE.Vector3(0.05, 0.005, 0.42)));
      }
      // kavşak yakınında yaya geçidi
      const neighbors = [l, r, u, d].filter(Boolean).length;
      if (neighbors >= 3) {
        const add = (dx: number, dy: number) => {
          const nx = x + dx, ny = y + dy;
          if (!this.visibleRoad(nx, ny)) return;
          for (let k = -2; k <= 2; k++) {
            const off = k * 0.17;
            const pos = new THREE.Vector3(nx + 0.5 + (dy ? off : -dx * 0.32), 0.045, ny + 0.5 + (dx ? off : -dy * 0.32));
            const sc = dx ? new THREE.Vector3(0.22, 0.005, 0.08) : new THREE.Vector3(0.08, 0.005, 0.22);
            zebra.push(new THREE.Matrix4().compose(pos, q, sc));
          }
        };
        add(1, 0); add(-1, 0); add(0, 1); add(0, -1);
      }
    }
    const lines = [...dashes, ...zebra];
    if (lines.length) {
      const dashMesh = new THREE.InstancedMesh(GEO.box, mat(0xe9e4cf, { rough: 0.8 }), lines.length);
      lines.forEach((mm, i) => dashMesh.setMatrixAt(i, mm));
      dashMesh.receiveShadow = true;
      this.roadGroup.add(dashMesh);
    }
    if (yellow.length) {
      const ym = new THREE.InstancedMesh(GEO.box, mat(0xe2b33a, { rough: 0.8 }), yellow.length);
      yellow.forEach((mm, i) => ym.setMatrixAt(i, mm));
      this.roadGroup.add(ym);
    }
    this.buildSignals();
  }

  /**
   * 3.0 kavşak donanımı (Kenney City Kit Roads, CC0): dört yönlü kavşağın kaldırım köşelerinde trafik lambası, üç yönlü
   * kavşakta bir köşede dur levhası. Direkler kavşak hücresinin kaldırım bandında (köşeden 0,54): komşu arsaya
   * taşmaz, yolu ve yaya geçidini kapatmaz. Yol değişince yollarla birlikte yeniden kurulur (roadGroup).
   */
  signals = { lights: 0, stops: 0 };
  private buildSignals() {
    const { lights, stops } = junctionSignals((x, y) => this.visibleRoad(x, y), this.map.size);
    this.signals = { lights: lights.length, stops: stops.length };
    try {
      if (lights.length) { const im = propInstances('traffic_light', lights, 'near', false); im.name = 'traffic-lights'; this.roadGroup.add(im); }
      if (stops.length) { const im = propInstances('stop_sign', stops, 'near', false); im.name = 'stop-signs'; this.roadGroup.add(im); }
    } catch (e) { console.warn('kavşak donanımı çözülemedi', e); }
  }

  /** Yol hücresinin bölge karakteri: 1 mahalle, 2 ticaret, 3 sanayi (komşu blok bölgesinden; öncelik sanayi > ticaret > mahalle) */
  private roadZones() {
    const n = this.map.size;
    const z = new Uint8Array(n * n).fill(1);
    const rank: Record<string, number> = { industrial: 3, commercial: 2 };
    for (const b of this.map.blocks) {
      const r = rank[b.zone] ?? (b.style === 'farm' ? 3 : 0);
      if (!r) continue;
      for (let y = b.y0 - 1; y <= b.y1 + 1; y++)
        for (let x = b.x0 - 1; x <= b.x1 + 1; x++) if (x >= 0 && y >= 0 && x < n && y < n) z[y * n + x] = Math.max(z[y * n + x], r);
    }
    return z;
  }

  /** 2.9: şehirdeki boş arsa blokları için görsel otopark/cep parkı yerleşimleri (bkz. parkingLots.ts) */
  parking: ParkingLayout[] = [];
  private parkingTiles = new Set<number>();
  private computeParking() {
    const n = this.map.size;
    const road = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && this.map.tiles[y * n + x] === 'road';
    // 3.16: sıfırdan başlayan şehirde (düzen 5) otopark yok
    this.parking = this.map.blocks.filter((b) => b.style === 'lots' && (this.map.layout ?? 1) < 5).map((b, i) => {
      const sides = { n: 0, s: 0, w: 0, e: 0 };
      for (let x = b.x0; x <= b.x1; x++) { if (road(x, b.y0 - 1)) sides.n++; if (road(x, b.y1 + 1)) sides.s++; }
      for (let y = b.y0; y <= b.y1; y++) { if (road(b.x0 - 1, y)) sides.w++; if (road(b.x1 + 1, y)) sides.e++; }
      for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) this.parkingTiles.add(y * n + x);
      // 3.12 (layout 3): tamamı asfalt 'full' düzen yok — arsa blokları yarı park/yarı yeşil okunur (daha az gri kalabalık)
      return layoutParking(b, sides, (this.map.layout ?? 1) >= 3 ? 1 + (i % 2) : i, this.map.seed);
    });
  }

  private buildLots() {
    this.computeParking();
    const n = this.map.size;
    const lots: [number, number][] = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (this.tile(x, y) === 'lot') lots.push([x, y]);
    const mesh = new THREE.InstancedMesh(GEO.box, this.lotMaterial, lots.length);
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    lots.forEach(([x, y], i) => {
      m.compose(new THREE.Vector3(x + 0.5, 0.008, y + 0.5), new THREE.Quaternion(), new THREE.Vector3(0.95, 0.012, 0.95));
      mesh.setMatrixAt(i, m);
      // 2×2'lik imar parselleri: her parça farklı kullanımda (çayır, çiçekli, çakıl, geçici otopark, bostan);
      // tek tip boş blok yerine yaşayan ama inşa edilebilir arsa olduğu okunur
      // 2.9: otopark/park bloklarında taban düz çim; asfalt, kaldırım ve peyzaj hücre başına ayrı katman olarak çizilir
      mesh.setColorAt(i, this.parkingTiles.has(y * n + x) ? c.setHex(((x + y) & 1) ? 0x86b55a : 0x82b257) : c.setHex(LOT_PATCH_GROUND[lotPatch(this.map.seed, x, y)][((x >> 1) + (y >> 1)) % 2]));
    });
    mesh.receiveShadow = true;
    this.root.add(mesh);
  }

  /** Mahalle zeminleri ve kaldırımlar: bölgeler renk ve dokuyla ayrışır. */
  private buildBlocks() {
    const GROUND: Record<string, number> = {
      garden: 0x8cc35a, slate: 0x80b955, apartments: 0x86ba5c, downtown: 0xd9d3c4, yards: 0xbab4a4,
      farm: 0x93b955, park: 0x80b452, lots: 0xbcac82, // 3.32: park zemini ana çayıra yakın (önceden 0x6cae47, koyu yamalar gibi duruyordu)
    };
    const blocks = this.map.blocks;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const col = new THREE.Color();
    const slab = new THREE.InstancedMesh(GEO.box, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), blocks.length);
    const walk = new THREE.InstancedMesh(GEO.box, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), blocks.length * 4);
    blocks.forEach((b, i) => {
      const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1;
      const cx = b.x0 + w / 2, cy = b.y0 + h / 2;
      m.compose(new THREE.Vector3(cx, 0.003, cy), q, new THREE.Vector3(w, 0.006, h));
      slab.setMatrixAt(i, m);
      slab.setColorAt(i, col.setHex(GROUND[b.style ?? 'lots'] ?? 0x8cc35a));
      // kaldırım halkası (yayalar bunun üzerinde yürür)
      const sw = 0.2, c2 = col.setHex(b.style === 'farm' || b.style === 'lots' ? 0xc9c1a6 : 0xd9d6cc);
      const parts: [number, number, number, number][] = [
        [cx, b.y0 + sw / 2, w, sw], [cx, b.y1 + 1 - sw / 2, w, sw],
        [b.x0 + sw / 2, cy, sw, h - 2 * sw], [b.x1 + 1 - sw / 2, cy, sw, h - 2 * sw],
      ];
      parts.forEach(([x, y, sx, sz], k) => {
        m.compose(new THREE.Vector3(x, 0.018, y), q, new THREE.Vector3(sx, 0.03, sz));
        walk.setMatrixAt(i * 4 + k, m);
        walk.setColorAt(i * 4 + k, c2);
      });
    });
    slab.receiveShadow = walk.receiveShadow = true;
    this.root.add(slab, walk);
  }

  /** v2.0 su türleri (deniz, kanal, göl, havuz) için paylaşılan malzemeler; renderer her kare günceller. */
  water: WaterSet = waterSet();
  /** Eski adla erişim (kanal suyu) */
  get waterMaterial() { return this.water.canal; }
  /** Yağmur halkası ve gece parıltısı için su noktaları (dünya koordinatı) */
  waterSpots: THREE.Vector3[] = [];
  /** Kanal ve gölet suyu; kıyı taşları; yol geçişlerinde köprü korkuluğu. */
  private buildWater() {
    const n = this.map.size;
    const water: [number, number][] = [];
    const banks: THREE.Matrix4[] = [];
    const rails: THREE.Matrix4[] = [];
    const shores: { x: number; y: number; dx: number; h: number }[] = [];
    const q = new THREE.Quaternion();
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const t = this.tile(x, y);
        if (t === 'water') {
          water.push([x, y]);
          for (const dx of [-1, 1]) if (this.tile(x + dx, y) !== 'water' && this.tile(x + dx, y) !== 'road') {
            // v1.9 doğal kıyı: şehir merkezinde taş rıhtım, dışında kum/çakıl kıyı, taşlar ve kamış (konuma bağlı, her açılışta aynı)
            const c = this.map.city;
            const inCity = x >= c.x0 - 1 && x <= c.x1 + 1 && y >= c.y0 - 1 && y <= c.y1 + 1;
            // v2.0 şehir içi: taş rıhtım duvarı (sudan yükselen kaplama + üst taş)
            if (inCity) banks.push(new THREE.Matrix4().compose(new THREE.Vector3(x + 0.5 + dx * 0.47, 0.0, y + 0.5), q, new THREE.Vector3(0.1, 0.14, 1)));
            else shores.push({ x: x + 0.5 + dx * 0.5, y: y + 0.5, dx, h: ((x * 73856093) ^ (y * 19349663)) >>> 0 });
          }
        } else if (t === 'road' && this.tile(x, y - 1) === 'water' && this.tile(x, y + 1) === 'water') {
          for (const dy of [-1, 1]) rails.push(new THREE.Matrix4().compose(new THREE.Vector3(x + 0.5, 0.12, y + 0.5 + dy * 0.55), q, new THREE.Vector3(1.05, 0.14, 0.06)));
        }
      }
    if (water.length) {
      // su yüzeyi zeminin hafif altında (kara–su çakışması ve yüzey titremesi olmaz), yatağı koyu
      const wm = new THREE.InstancedMesh(GEO.box, this.water.canal, water.length);
      const m = new THREE.Matrix4();
      water.forEach(([x, y], i) => wm.setMatrixAt(i, m.compose(new THREE.Vector3(x + 0.5, -0.02, y + 0.5), q, new THREE.Vector3(1, 0.036, 1))));
      wm.receiveShadow = true;
      this.root.add(wm);
      water.forEach(([x, y], i) => { if (i % 3 === 0) this.waterSpots.push(new THREE.Vector3(x + 0.5, -0.02, y + 0.5)); });
    }
    const stone = mat(0xb9b2a2);
    if (banks.length) {
      const bm = new THREE.InstancedMesh(GEO.box, stone, banks.length);
      banks.forEach((mm, i) => bm.setMatrixAt(i, mm));
      bm.receiveShadow = true;
      this.root.add(bm);
      // üst kenar taşı (açık renk) ve gece ışık parıltıları (rıhtım lambası yansıması, her 3 hücrede)
      const cap = new THREE.InstancedMesh(GEO.box, mat(0xddd6c6), banks.length);
      const glints: THREE.Matrix4[] = [];
      const p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), q3 = new THREE.Quaternion();
      banks.forEach((mm, i) => {
        mm.decompose(p3, q3, s3);
        cap.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(p3.x, 0.075, p3.z), q3, new THREE.Vector3(0.14, 0.03, 1)));
        if (i % 3 === 0) glints.push(new THREE.Matrix4().compose(new THREE.Vector3(p3.x + (p3.x % 1 > 0.5 ? -0.16 : 0.16), 0.0, p3.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), new THREE.Vector3(0.08, 0.5, 1)));
      });
      this.root.add(cap);
      if (glints.length) {
        const gm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.water.glint, glints.length);
        glints.forEach((mm, i) => gm.setMatrixAt(i, mm));
        gm.renderOrder = 2;
        gm.raycast = () => undefined;
        this.root.add(gm);
      }
    }
    if (shores.length) {
      // kum şeridi (suya doğru eğimli görünüm için iki kademe), köpük çizgisi, taşlar, kamışlar
      const sand: THREE.Matrix4[] = [], wet: THREE.Matrix4[] = [], foam: THREE.Matrix4[] = [], rocks: THREE.Matrix4[] = [], reeds: THREE.Matrix4[] = [];
      for (const s of shores) {
        const w = 0.22 + ((s.h >>> 3) % 5) * 0.03;
        sand.push(new THREE.Matrix4().compose(new THREE.Vector3(s.x - s.dx * 0.02, 0.008, s.y), q, new THREE.Vector3(w, 0.03, 1.02)));
        wet.push(new THREE.Matrix4().compose(new THREE.Vector3(s.x - s.dx * (w / 2 + 0.06), -0.005, s.y), q, new THREE.Vector3(0.14, 0.02, 1.02)));
        foam.push(new THREE.Matrix4().compose(new THREE.Vector3(s.x - s.dx * (w / 2 + 0.14), 0.004, s.y), q, new THREE.Vector3(0.05, 0.012, 1)));
        if ((s.h >>> 7) % 3 === 0) rocks.push(new THREE.Matrix4().compose(new THREE.Vector3(s.x + s.dx * 0.02, 0.03, s.y + (((s.h >>> 9) % 7) - 3) * 0.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (s.h % 6) * 0.5, 0)), new THREE.Vector3(0.12, 0.07, 0.09)));
        if ((s.h >>> 11) % 4 === 0) for (let k = 0; k < 3; k++) reeds.push(new THREE.Matrix4().compose(new THREE.Vector3(s.x - s.dx * 0.06 + k * 0.03, 0.1, s.y + (k - 1) * 0.07 + (((s.h >>> 13) % 5) - 2) * 0.08), q, new THREE.Vector3(0.018, 0.2 + k * 0.03, 0.018)));
      }
      const add = (list: THREE.Matrix4[], m: THREE.Material, geo: THREE.BufferGeometry = GEO.box, shadow = false) => {
        if (!list.length) return;
        const im = new THREE.InstancedMesh(geo, m, list.length);
        list.forEach((mm, i) => im.setMatrixAt(i, mm));
        im.receiveShadow = true;
        im.castShadow = shadow;
        this.root.add(im);
      };
      add(sand, mat(0xd8c79a, { rough: 1 }));
      add(wet, mat(0xb2a27a, { rough: 0.6 }));
      add(foam, this.water.foam);
      add(rocks, mat(0x9a9890), new THREE.DodecahedronGeometry(0.5, 0), true);
      add(reeds, mat(0x6f8f3e), GEO.cyl6, true);
    }
    if (rails.length) {
      const rm = new THREE.InstancedMesh(GEO.box, mat(0xd9d6cc), rails.length);
      rails.forEach((mm, i) => rm.setMatrixAt(i, mm));
      rm.castShadow = true;
      this.root.add(rm);
    }
  }

  /** Sokak lambalarının ortak malzemesi: gün saatine göre parlaklık (renderer günceller). */
  lampMaterial = new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffd27a, emissiveIntensity: 0.2, roughness: 0.6 });

  private buildDecor() {
    // düşük kalitede küçük dekor seyreltilir; binalar, meydanlar ve zemin (siluet) korunur
    const d0 = this.decorDensity;
    const SMALL = new Set(['tree', 'fence', 'hedge', 'bench', 'lamp', 'parked', 'pallet', 'flag', 'pool']);
    const items = this.map.decor.filter((d) => (!SMALL.has(d.kind) || d.lod < Math.max(0.35, d0)) && !(d.kind === 'flag' && this.parkingTiles.has(Math.floor(d.y) * this.map.size + Math.floor(d.x))));
    const by = (k: string) => items.filter((d) => d.kind === k);
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    const Y = new THREE.Vector3(0, 1, 0);
    const qq = new THREE.Quaternion();
    const v3 = new THREE.Vector3();
    const s3 = new THREE.Vector3();
    /** Yerel (lx, lz) ofsetini nesnenin dönüşüne göre dünya konumuna çevirir. */
    const at = (d: { x: number; y: number; rot: number }, lx: number, ly: number, lz: number) =>
      v3.set(d.x + lx * Math.cos(d.rot) + lz * Math.sin(d.rot), ly, d.y - lx * Math.sin(d.rot) + lz * Math.cos(d.rot));
    const put = (mm: THREE.Matrix4, pos: THREE.Vector3, rot: number, sx: number, sy: number, sz: number) =>
      mm.compose(pos, qq.setFromAxisAngle(Y, rot), s3.set(sx, sy, sz));

    const instanced = <D>(geo: THREE.BufferGeometry, material: THREE.Material, list: D[], fill: (d: D, mm: THREE.Matrix4, c: THREE.Color, i: number) => void, shadow = true) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(geo, material, list.length);
      const n = this.map.size;
      list.forEach((d, i) => {
        c0.setHex(0xffffff);
        fill(d, m, c0, i);
        im.setMatrixAt(i, m);
        im.setColorAt(i, c0);
        // dekor kaydı: oyuncu bu hücreye yol/bina yaparsa örnek gizlenir (ağaç kesilir)
        const dd = d as unknown as { x?: number; y?: number; kind?: string; lod?: number };
        // 3.11: her dekor ayrı nesne — bu örneğin hangi dekora ait olduğu (dokunma + görünüm düzenleme)
        if (typeof dd.x === 'number' && typeof dd.y === 'number' && dd.kind) {
          const di = this.decorIndex.get(`${dd.kind}:${dd.x}:${dd.y}`);
          if (di !== undefined) {
            let parts = this.decorParts.get(di);
            if (!parts) this.decorParts.set(di, (parts = []));
            parts.push({ im, i, m: m.clone(), c: c0.clone() });
            ((im.userData.decorIdx ??= []) as number[])[i] = di;
            if (!this.decorPickables.includes(im)) this.decorPickables.push(im);
          }
        }
        if (typeof dd.x === 'number' && typeof dd.y === 'number' && dd.lod !== undefined) {
          const ti = Math.floor(dd.y) * n + Math.floor(dd.x);
          let arr = this.decorAt.get(ti);
          if (!arr) this.decorAt.set(ti, (arr = []));
          arr.push({ im, i, m: m.clone() });
        }
      });
      im.castShadow = shadow;
      im.receiveShadow = true;
      this.root.add(im);
    };
    const c0 = col;
    const white = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true });
    const plain = white();

    // ---------- evler: gövde (pencereli) + çatı (beşik / kırma / düz)
    // v1.7: uzun aynı sıraları kırmak için konuma bağlı (her açılışta aynı) yükseklik, genişlik, çatı biçimi ve renk çeşitlemesi.
    // Yalnızca görseldir: harita verisi, engel hücreleri ve kayıt değişmez.
    const ROOF_ALT = [0xb4553b, 0x8f4a3a, 0x4f6f8f, 0x6f5546, 0x9a6b3c, 0x3f6f6a];
    const tint = new THREE.Color();
    const houses = by('house').map((d) => {
      const h = ((Math.floor(d.x * 7) * 73856093) ^ (Math.floor(d.y * 7) * 19349663)) >>> 0;
      tint.setHex(d.color).offsetHSL(((h >>> 11) % 5 - 2) * 0.012, 0, ((h >>> 14) % 5 - 2) * 0.025);
      return {
        ...d,
        height: d.height * [0.9, 1, 1.05, 1.32, 1.55][h % 5],
        w: d.w * (0.9 + ((h >>> 3) % 3) * 0.07),
        variant: ((d.variant ?? 0) + ((h >>> 5) % 3)) % 3,
        color: tint.getHex(),
        color2: (h >>> 7) % 2 ? d.color2 : ROOF_ALT[(h >>> 8) % ROOF_ALT.length],
      };
    });
    const houseMat = withNightWindows(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, map: houseTexture() }), 'house');
    instanced(GEO.box, houseMat, houses, (d, mm, c) => {
      put(mm, v3.set(d.x, d.height / 2, d.y), d.rot, d.w, d.height, d.h);
      c.setHex(d.color);
    });
    const gable = houses.filter((d) => (d.variant ?? 0) === 0);
    instanced(GEO.prism, white(), gable, (d, mm, c) => {
      put(mm, v3.set(d.x, d.height, d.y), d.rot + Math.PI / 2, d.h + 0.08, 0.3, d.w + 0.06);
      c.setHex(d.color2 ?? 0xa5533f);
    });
    const hip = houses.filter((d) => d.variant === 1);
    instanced(HIP, white(), hip, (d, mm, c) => {
      put(mm, v3.set(d.x, d.height, d.y), d.rot, d.w + 0.08, 0.32, d.h + 0.08);
      c.setHex(d.color2 ?? 0x56636e);
    });
    const flatH = houses.filter((d) => d.variant === 2);
    instanced(GEO.box, white(), flatH, (d, mm, c) => {
      put(mm, v3.set(d.x, d.height + 0.025, d.y), d.rot, d.w + 0.04, 0.05, d.h + 0.04);
      c.setHex(d.color2 ?? 0x6e777d);
    });
    instanced(GEO.box, mat(0x7a5a4a), gable.filter((d) => d.lod < 0.5), (d, mm) => {
      put(mm, at(d, 0.18, d.height + 0.2, -0.08), d.rot, 0.07, 0.22, 0.07);
    });
    // ön kapı
    instanced(GEO.box, mat(0x5a4636), houses, (d, mm) => {
      put(mm, at(d, -0.12, 0.13, d.h / 2 + 0.006), d.rot, 0.12, 0.24, 0.02);
    }, false);
    // v2.0: kapı saçağı ve basamak, pencere çiçek kutusu (sıra evlerin tek tip görünümünü kırar)
    instanced(GEO.box, mat(0xf4ede0), houses, (d, mm) => put(mm, at(d, -0.12, 0.27, d.h / 2 + 0.05), d.rot, 0.18, 0.025, 0.1), false);
    instanced(GEO.box, mat(0xc9bfa8), houses, (d, mm) => put(mm, at(d, -0.12, 0.012, d.h / 2 + 0.06), d.rot, 0.16, 0.024, 0.1), false);
    const boxes = houses.filter((d) => d.lod < 0.6);
    instanced(GEO.box, mat(0x8a5a3a), boxes, (d, mm) => put(mm, at(d, 0.16, 0.2, d.h / 2 + 0.02), d.rot, 0.16, 0.035, 0.04), false);
    instanced(GEO.box, white(), boxes, (d, mm, c) => { put(mm, at(d, 0.16, 0.235, d.h / 2 + 0.02), d.rot, 0.15, 0.035, 0.035); c.setHex([0xd9423a, 0xe86a8a, 0xf2c14e, 0xf4f0e6][Math.floor(d.lod * 40) % 4]); }, false);

    // ---------- apartmanlar
    // 3.4: apartmanların bir kısmı gerçek model (kullanıcının dokulu Tripo Akdeniz apartmanları); kalanlar eski kutu
    // apartman (çeşitlilik + gece pencere ışığı). Yerleşim dekor verisinden: kare taban tek bina, uzun blok iki bina.
    const allApts = by('apartment');
    // yalnız yüksek grafikte (model ≈3.800 üçgen; daha düşük sadeleştirmede cephe eriyor — orta/düşükte eski kutu apartman)
    const useTripo = this.decorDensity >= 0.99;
    const tripo = useTripo ? allApts.filter((d) => (d.lod ?? 0) >= 0.4) : [];
    const apts = useTripo ? allApts.filter((d) => (d.lod ?? 0) < 0.4) : allApts;
    {
      // tek model (balkonlu Akdeniz apartmanı), örnek başına sıcak cephe tonu (köşe rengiyle çarpılır). Yön sabit: modelin
      // balkonlu iki cephesi (+x, +z) varsayılan kamera yönüne bakar; arka iki cephe sade.
      const TONES = [0xffffff, 0xfbe6d2, 0xf3ead6, 0xffefe0, 0xf6e0c8];
      const list: { x: number; z: number; rot: number; sx: number; sy: number; sz: number; tone: number }[] = [];
      for (const d of tripo) {
        const long = Math.max(d.w, d.h) > 1.3, alongX = d.w >= d.h;
        const n = long ? 2 : 1, L = (alongX ? d.w : d.h) / n, S = alongX ? d.h : d.w;
        for (let k = 0; k < n; k++) {
          const off = (k - (n - 1) / 2) * L;
          const s = Math.min(L / 0.72, S / 0.72) * 0.97;
          const sy = s * Math.min(1.3, Math.max(1, d.height / s));
          const h = (Math.floor(d.x * 7 + d.y * 11) + k * 3) >>> 0;
          list.push({ x: d.x + (alongX ? off : 0), z: d.y + (alongX ? 0 : off), rot: 0, sx: s, sy, sz: s, tone: TONES[h % TONES.length] });
        }
      }
      if (list.length) {
        const im = new THREE.InstancedMesh(propGeometry('apt_a', 'near'), propMaterial(), list.length);
        list.forEach((t, i) => { im.setMatrixAt(i, m.compose(v3.set(t.x, 0, t.z), qq.setFromAxisAngle(Y, t.rot), s3.set(t.sx, t.sy, t.sz))); im.setColorAt(i, col.setHex(t.tone)); });
        im.castShadow = true; im.receiveShadow = true; im.name = 'prop-apt_a';
        im.computeBoundingSphere();
        this.root.add(im);
      }
    }
    const aptMat = withNightWindows(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, map: apartmentTexture() }), 'apartment');
    instanced(GEO.box, aptMat, apts, (d, mm, c) => {
      put(mm, v3.set(d.x, d.height / 2, d.y), 0, d.w, d.height, d.h);
      c.setHex(d.color);
    });
    instanced(GEO.box, white(), apts, (d, mm, c) => {
      put(mm, v3.set(d.x, d.height + 0.03, d.y), 0, d.w + 0.04, 0.06, d.h + 0.04);
      c.setHex(d.color2 ?? 0xb3a68e);
    });
    instanced(GEO.box, mat(0xc5cbcd), apts.filter((d) => d.lod >= 0.45 && d.lod < 0.7), (d, mm) => {
      put(mm, v3.set(d.x + d.w * 0.18, d.height + 0.12, d.y - d.h * 0.12), 0, 0.22, 0.14, 0.2);
    });
    // v2.0: apartmanlarda balkon şeritleri (iki uzun cephede, katlarda) ve bazı çatılarda çatı bahçesi
    const balc: { x: number; y: number; z: number; w: number }[] = [];
    for (const d of apts) {
      const floors = Math.max(1, Math.floor(d.height / 0.42));
      for (let f = 1; f < floors; f++) for (const side of [-1, 1]) balc.push({ x: d.x, y: f * 0.42, z: d.y + side * (d.h / 2 + 0.05), w: d.w * 0.62 });
    }
    instanced(GEO.box, mat(0xf2efe8), balc, (b, mm) => put(mm, v3.set(b.x, b.y, b.z), 0, b.w, 0.03, 0.1), false);
    instanced(GEO.box, mat(0x7fb04f), balc.filter((_, i) => i % 3 === 0), (b, mm) => put(mm, v3.set(b.x, b.y + 0.045, b.z), 0, b.w * 0.9, 0.05, 0.06), false);
    instanced(GEO.box, mat(0x7fb04f), apts.filter((d) => d.lod < 0.45), (d, mm) => put(mm, v3.set(d.x, d.height + 0.07, d.y), 0, d.w * 0.8, 0.04, d.h * 0.8), false);

    // ---------- dükkânlar ve kafeler: vitrin, tente, tabela
    const shops = [...by('shop'), ...by('cafe')];
    const SHOP_ROOF = [0xb3a68e, 0x9c6a52, 0x7d9a6a, 0xa8a196];
    const shopMat = withNightWindows(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, map: shopTexture() }), 'shop');
    instanced(GEO.box, shopMat, shops, (d, mm, c) => {
      put(mm, v3.set(d.x, d.height / 2, d.y), d.rot, d.w, d.height, d.h);
      c.setHex(d.color);
    });
    instanced(GEO.box, white(), shops, (d, mm, c) => {
      put(mm, v3.set(d.x, d.height + 0.025, d.y), d.rot, d.w + 0.03, 0.05, d.h + 0.03);
      c.setHex(SHOP_ROOF[Math.floor(d.x * 3 + d.y * 5) % SHOP_ROOF.length]);
    });
    // tente (önde, hafif eğik)
    const awnMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
    instanced(GEO.box, awnMat, shops, (d, mm, c) => {
      const p = at(d, 0, Math.min(0.42, d.height * 0.55), d.h / 2 + 0.09);
      mm.compose(p, qq.setFromEuler(new THREE.Euler(0.35, d.rot, 0, 'YXZ')), s3.set(d.w * 0.92, 0.025, 0.2));
      c.setHex(d.color2 ?? 0xd94f3d);
    });
    // çatı tabelası
    instanced(GEO.box, white(), by('shop').filter((d) => (d.variant ?? 0) !== 2), (d, mm, c) => {
      put(mm, at(d, 0, d.height + 0.1, d.h / 2 - 0.05), d.rot, d.w * 0.6, 0.14, 0.03);
      c.setHex(d.color2 ?? 0xe2b33a);
    });
    // kafe şemsiyeleri (kaldırım tarafında)
    const umb: { x: number; y: number; c: number }[] = [];
    for (const d of by('cafe')) for (const lx of [-0.22, 0.22]) {
      const p = at(d, lx, 0, d.h / 2 + 0.26);
      umb.push({ x: p.x, y: p.z, c: lx < 0 ? (d.color2 ?? 0xd94f3d) : 0xf4f0e6 });
    }
    instanced(UMBRELLA, white(), umb, (u, mm, c) => {
      put(mm, v3.set(u.x, 0.3, u.y), 0, 0.3, 0.12, 0.3);
      c.setHex(u.c);
    });
    instanced(GEO.cyl6, mat(0x5a5f63), umb, (u, mm) => put(mm, v3.set(u.x, 0.15, u.y), 0, 0.02, 0.3, 0.02), false);

    // ---------- kuleler (simge kuleler daha yüksek, taç ve anten)
    const towers = by('tower');
    const tMat = withNightWindows(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, map: windowTexture(), flatShading: true }), 'tower');
    instanced(GEO.box, tMat, towers, (d, mm, c) => {
      put(mm, v3.set(d.x, d.height / 2, d.y), 0, d.w, d.height, d.h);
      c.setHex(d.color);
    });
    instanced(GEO.box, white(), towers, (d, mm, c) => {
      put(mm, v3.set(d.x, d.height + 0.04, d.y), 0, d.w * 0.94, 0.08, d.h * 0.94);
      c.setHex(d.color2 ?? 0x8a9a7a);
    });
    const lms = towers.filter((d) => (d.variant ?? 0) > 0);
    instanced(GEO.box, tMat, lms, (d, mm, c) => {
      put(mm, v3.set(d.x, d.height + 0.45, d.y), 0, d.w * 0.62, 0.9, d.h * 0.62);
      c.setHex(d.color);
    });
    instanced(d0 >= 0.35 ? new THREE.ConeGeometry(0.5, 1, 4) : GEO.box, white(), lms, (d, mm, c) => {
      put(mm, v3.set(d.x, d.height + 0.9 + (d.variant === 2 ? 0.45 : 0.06), d.y), Math.PI / 4, d.variant === 2 ? 0.7 : d.w * 0.66, d.variant === 2 ? 0.9 : 0.12, d.variant === 2 ? 0.7 : d.h * 0.66);
      c.setHex(d.color2 ?? 0x2a4d6e);
    });
    instanced(GEO.cyl6, mat(0xd94f3d, { emissive: 0x551010 }), lms, (d, mm) => put(mm, v3.set(d.x, d.height + 1.6, d.y), 0, 0.03, 0.9, 0.03), false);

    // ---------- sanayi: hangar + çatı, rampa, konteyner, tank, palet
    const sheds = by('shed');
    instanced(GEO.box, plain, sheds, (d, mm, c) => {
      put(mm, v3.set(d.x, d.height / 2, d.y), d.rot, d.w, d.height, d.h);
      c.setHex(d.color);
    });
    instanced(GEO.prism, white(), sheds, (d, mm, c) => {
      put(mm, v3.set(d.x, d.height, d.y), d.rot, d.w + 0.05, 0.24, d.h + 0.05);
      c.setHex(d.color2 ?? 0x8b9397);
    });
    instanced(GEO.box, mat(0x3b4146), sheds, (d, mm) => put(mm, at(d, 0, 0.22, d.h / 2 + 0.006), d.rot, d.w * 0.5, 0.42, 0.02), false);
    instanced(GEO.box, mat(0x4a4f54), by('dock'), (d, mm) => put(mm, v3.set(d.x, 0.04, d.y), d.rot, d.w, 0.08, d.h), false);
    instanced(GEO.box, white(), by('container'), (d, mm, c) => {
      put(mm, v3.set(d.x, 0.15 + (d.variant ?? 0) * 0.3, d.y), d.rot, d.w, 0.29, d.h);
      c.setHex(d.color);
    });
    const tanks = by('tank');
    instanced(GEO.cyl, white(), tanks, (d, mm, c) => {
      put(mm, v3.set(d.x, d.height / 2, d.y), 0, d.w, d.height, d.h);
      c.setHex(d.color);
    });
    instanced(GEO.cyl, mat(0x8b9397), tanks, (d, mm) => put(mm, v3.set(d.x, d.height + 0.02, d.y), 0, d.w * 1.04, 0.04, d.h * 1.04), false);
    const pallets = by('pallet');
    instanced(GEO.box, mat(0x9a7a50), pallets, (d, mm) => put(mm, v3.set(d.x, 0.02, d.y), 0, d.w, 0.04, d.h), false);
    instanced(GEO.box, white(), pallets, (d, mm, c) => {
      put(mm, v3.set(d.x, 0.04 + d.height / 2, d.y), 0, d.w * 0.86, d.height, d.h * 0.86);
      c.setHex(d.color);
    });

    // ---------- zemin süsleri: yol, meydan, havuz, gölet, çeşme
    instanced(GEO.box, white(), [...by('path'), ...by('plaza')], (d, mm, c) => {
      put(mm, v3.set(d.x, 0.022, d.y), d.rot, d.w, 0.012, d.h);
      c.setHex(d.color);
    }, false);
    // v2.0 havuz: belirgin kenar, karo taban (havuz suyu), bir uçta basamak; gölet: oval, taş kenar, kamış (düz mavi dikdörtgen değil)
    const pools = by('pool');
    instanced(GEO.box, mat(0xf2efe6), pools, (d, mm) => put(mm, v3.set(d.x, 0.03, d.y), d.rot, d.w + 0.1, 0.04, d.h + 0.1), false);
    instanced(GEO.box, this.water.pool, pools, (d, mm) => put(mm, v3.set(d.x, 0.045, d.y), d.rot, d.w, 0.02, d.h), false);
    instanced(GEO.box, mat(0xdcf4f8), pools, (d, mm) => put(mm, at(d, d.w / 2 - 0.07, 0.04, 0), d.rot, 0.1, 0.03, d.h * 0.6), false);
    for (const d of pools) this.waterSpots.push(new THREE.Vector3(d.x, 0.04, d.y));
    const ponds = by('water');
    const oval = new THREE.CylinderGeometry(0.5, 0.5, 1, 20);
    instanced(oval, mat(0xbfb8a8), ponds, (d, mm) => put(mm, v3.set(d.x, 0.02, d.y), d.rot, d.w + 0.14, 0.03, d.h + 0.14), false);
    instanced(oval, this.water.pond, ponds, (d, mm) => put(mm, v3.set(d.x, 0.03, d.y), d.rot, d.w, 0.02, d.h), false);
    const reedsP: { x: number; y: number; lod: number; k: number }[] = [];
    for (const d of ponds) { for (let k = 0; k < 6; k++) reedsP.push({ x: d.x - d.w * 0.42 + k * 0.05, y: d.y + d.h * 0.38 - (k % 2) * 0.05, lod: d.lod, k }); this.waterSpots.push(new THREE.Vector3(d.x, 0.03, d.y)); }
    instanced(GEO.cyl6, mat(0x6f8f3e), reedsP, (r, mm) => put(mm, v3.set(r.x, 0.1, r.y), 0, 0.018, 0.18 + (r.k % 3) * 0.04, 0.018), false);
    const fountains = by('fountain');
    instanced(GEO.cyl, mat(0xd9d6cc), fountains, (d, mm) => put(mm, v3.set(d.x, 0.05, d.y), 0, d.w * 1.6, 0.1, d.h * 1.6));
    instanced(GEO.cyl, this.water.pond, fountains, (d, mm) => put(mm, v3.set(d.x, 0.1, d.y), 0, d.w * 1.4, 0.02, d.h * 1.4), false);
    instanced(GEO.cyl6, white(), fountains, (d, mm, c) => {
      put(mm, v3.set(d.x, d.height / 2, d.y), 0, 0.08, d.height, 0.08);
      c.setHex(d.color);
    });

    // ---------- küçük dekor: çit, çalı çiti, bank, lamba, park araba, bayrak
    instanced(GEO.box, white(), by('fence'), (d, mm, c) => {
      put(mm, v3.set(d.x, d.height / 2, d.y), d.rot, d.w, d.height, d.h);
      c.setHex(d.color);
    }, false);
    instanced(GEO.box, white(), by('hedge'), (d, mm, c) => {
      put(mm, v3.set(d.x, d.height / 2, d.y), d.rot, d.w, d.height, d.h);
      c.setHex(d.color);
    });
    instanced(GEO.box, white(), by('bench'), (d, mm, c) => {
      put(mm, v3.set(d.x, d.height / 2, d.y), d.rot, d.w, d.height, d.h);
      c.setHex(d.color);
    }, false);
    const lamps = by('lamp');
    instanced(GEO.cyl6, mat(0x4a4f54), lamps, (d, mm) => put(mm, v3.set(d.x, d.height / 2, d.y), 0, 0.035, d.height, 0.035));
    instanced(GEO.box, this.lampMaterial, lamps, (d, mm) => put(mm, at(d, 0, d.height, 0.08), d.rot, 0.08, 0.04, 0.16), false);
    const parked = by('parked');
    instanced(GEO.box, white(), parked, (d, mm, c) => {
      put(mm, v3.set(d.x, 0.06, d.y), d.rot + Math.PI / 2, d.h, 0.08, d.w);
      c.setHex(d.color);
    });
    instanced(GEO.box, white(), parked, (d, mm, c) => {
      put(mm, v3.set(d.x, 0.13, d.y), d.rot + Math.PI / 2, d.h * 0.9, 0.07, d.w * 0.55);
      c.setHex(d.color).multiplyScalar(0.7);
    }, false);
    const flags = by('flag');
    instanced(GEO.cyl6, mat(0xd9d6cc), flags, (d, mm) => put(mm, v3.set(d.x, d.height / 2, d.y), 0, 0.025, d.height, 0.025), false);
    instanced(GEO.box, white(), flags, (d, mm, c) => {
      put(mm, v3.set(d.x + 0.07, d.height - 0.06, d.y), 0, 0.14, 0.09, 0.01);
      c.setHex(d.color);
    }, false);

    // ---------- 3.32 tarlalar: tek, uyumlu palet. Renk ve sıra yönü hücre başına değil, büyük tarla bölgesi başına
    // (8×6 hücre) seçilir → yamalı bohça yerine birkaç büyük, okunur tarla. Sim'deki rastgele renk yalnız çizimde yok sayılır.
    const fields = by('field');
    const ftone = (x: number, y: number) => this.fieldTone(x, y);
    instanced(GEO.box, white(), fields, (d, mm, c) => {
      const t = ftone(d.x, d.y);
      put(mm, v3.set(d.x, 0.014, d.y), 0, d.w, 0.02, d.h);
      c.setHex(t.c).multiplyScalar(t.k);
    }, false);
    const rows: { x: number; y: number; c: number; k: number; r: number }[] = [];
    if (d0 >= 0.5) for (const f of fields) { const t = ftone(f.x, f.y); for (let k = 0; k < 4; k++) {
      const o = -0.75 + k * 0.5;
      rows.push(t.rot ? { x: f.x + o, y: f.y, c: t.c, k: t.k, r: Math.PI / 2 } : { x: f.x, y: f.y + o, c: t.c, k: t.k, r: 0 });
    } }
    instanced(GEO.box, white(), rows, (r, mm, c) => {
      put(mm, v3.set(r.x, 0.034, r.y), r.r, 1.96, 0.02, 0.2);
      c.setHex(r.c).multiplyScalar(r.k * 0.88);
    }, false);

    // ---------- kır tarlaları (1×1): komşu hücreler aynı bölge tonunu aldığı için kesintisiz büyük tarla okunur
    const crops = by('crop');
    instanced(GEO.box, white(), crops, (d, mm, c) => {
      const t = ftone(d.x, d.y);
      put(mm, v3.set(d.x, 0.014, d.y), 0, 1.0, 0.02, 1.0);
      c.setHex(t.c).multiplyScalar(t.k);
    }, false);
    const cropRows: { x: number; y: number; c: number; k: number; r: number; lod: number }[] = [];
    if (d0 >= 0.5) for (const f of crops) { const t = ftone(f.x, f.y); for (const o of [-0.25, 0.25]) cropRows.push(t.rot ? { x: f.x + o, y: f.y, c: t.c, k: t.k, r: Math.PI / 2, lod: f.lod } : { x: f.x, y: f.y + o, c: t.c, k: t.k, r: 0, lod: f.lod }); }
    instanced(GEO.box, white(), cropRows, (r, mm, c) => {
      put(mm, v3.set(r.x, 0.034, r.y), r.r, 1.0, 0.02, 0.2);
      c.setHex(r.c).multiplyScalar(r.k * 0.88);
    }, false);

    // ---------- ağaçlar: yuvarlak, iğne yapraklı, çalı
    const trees = by('tree');
    instanced(GEO.cyl6, mat(0x7a5a3c), trees.filter((d) => d.variant !== 2), (d, mm) => {
      put(mm, v3.set(d.x, d.height * 0.2, d.y), 0, 0.08, d.height * 0.4, 0.08);
    });
    instanced(new THREE.IcosahedronGeometry(0.5, 0), white(), trees.filter((d) => (d.variant ?? 0) === 0), (d, mm, c) => {
      put(mm, v3.set(d.x, d.height * 0.72, d.y), d.rot, d.height * 0.62, d.height * 0.7, d.height * 0.62);
      c.setHex(d.color);
    });
    instanced(new THREE.ConeGeometry(0.5, 1, 7), white(), trees.filter((d) => d.variant === 1), (d, mm, c) => {
      put(mm, v3.set(d.x, d.height * 0.62, d.y), d.rot, d.height * 0.5, d.height * 0.85, d.height * 0.5);
      c.setHex(d.color);
    });
    instanced(new THREE.IcosahedronGeometry(0.5, 0), white(), trees.filter((d) => d.variant === 2), (d, mm, c) => {
      put(mm, v3.set(d.x, d.height * 0.45, d.y), d.rot, d.height * 1.5, d.height, d.height * 1.3);
      c.setHex(d.color);
    });

    // ---------- v2.0 çayır dokusu (yalnızca görsel; ayrı akışla, harita/kayıt değişmez): şehir dışı çimde ton öbekleri,
    // kır çiçekleri ve çalı kümeleri. Üzerine yol/bina yapılınca gizlenir (decorAt kaydı).
    {
      const nn = this.map.size, cc = this.map.city;
      const patches: { x: number; y: number; lod: number; s: number; c: number; r: number }[] = [];
      const wild: { x: number; y: number; lod: number; c: number }[] = [];
      const bushes: { x: number; y: number; lod: number; s: number; c: number }[] = [];
      const fieldCells = new Set<number>();
      for (const d of this.map.decor) if (d.kind === 'crop' || d.kind === 'field') {
        for (let yy = Math.floor(d.y - d.h / 2); yy < Math.ceil(d.y + d.h / 2); yy++) for (let xx = Math.floor(d.x - d.w / 2); xx < Math.ceil(d.x + d.w / 2); xx++) fieldCells.add(yy * nn + xx);
      }
      const nearField = (x: number, y: number) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= nn || yy >= nn) continue; if (fieldCells.has(yy * nn + xx) || this.tile(xx, yy) !== 'grass') return true; } return false; };
      for (let y = 0; y < nn; y++) for (let x = 0; x < nn; x++) {
        if (this.tile(x, y) !== 'grass' || this.map.blocked[y * nn + x]) continue;
        if (x >= cc.x0 && x <= cc.x1 && y >= cc.y0 && y <= cc.y1) continue;
        const h = hash2(this.map.seed ^ 0x6d, x, y);
        // 3.32: leke yalnız çevresi de boş çayırsa (tarla/yol kenarına taşmaz), zemine yakın tonda ve küçük; aynı yükseklikte
        // iki leke çakışmasın diye seyrek (her 11 hücreden biri) ve birbirine 3 hücreden yakın değil
        if (h % 11 === 0 && !nearField(x, y) && !patches.some(p => Math.abs(p.x - x - 0.5) < 3 && Math.abs(p.y - y - 0.5) < 3))
          patches.push({ x: x + 0.5, y: y + 0.5, lod: 0, s: 1.1 + (h % 4) * 0.2, c: [0x88ae55, 0x92b75e, 0x84aa52][(h >>> 4) % 3], r: (h % 31) * 0.1 });
        if ((h >>> 6) % 23 === 0) bushes.push({ x: x + 0.3 + ((h >>> 11) % 5) / 10, y: y + 0.3 + ((h >>> 14) % 5) / 10, lod: 0.3, s: 0.2 + ((h >>> 17) % 4) * 0.06, c: [0x4f8f3e, 0x5c9a45, 0x6aa84f][(h >>> 19) % 3] });
      }
      const disc = new THREE.CircleGeometry(0.5, 12);
      disc.rotateX(-Math.PI / 2);
      instanced(disc, white(), patches, (d, mm, c) => { put(mm, v3.set(d.x, 0.002, d.y), d.r, d.s, 1, d.s * 0.7); c.setHex(d.c); }, false);
      instanced(GEO.box, white(), wild, (d, mm, c) => { put(mm, v3.set(d.x, 0.03, d.y), 0, 0.06, 0.05, 0.06); c.setHex(d.c); }, false);
      instanced(new THREE.IcosahedronGeometry(0.5, 0), white(), bushes, (d, mm, c) => { put(mm, v3.set(d.x, d.s * 0.35, d.y), d.x, d.s * 1.3, d.s * 0.8, d.s * 1.1); c.setHex(d.c); });
    }

    // ---------- v1.7: boş arsalar (oyuncunun inşa edebileceği şehir arsaları): ölçüm kazıkları, tabela, çayır öbekleri.
    // Ayrı rastgele akışla üretilir (harita üretimini değiştirmez); oyuncu yol/bina yapınca altındakiler gizlenir.
    const lr = new Rng((this.map.seed ^ 0x1075) >>> 0);
    const stakes: { x: number; y: number; lod: number }[] = [];
    const tufts: { x: number; y: number; lod: number; s: number; c: number }[] = [];
    const signs: { x: number; y: number; lod: number }[] = [];
    for (const b of this.map.blocks) {
      if (b.style !== 'lots') continue;
      // 2.9: otopark/cep parkı yerleşimi olan bloklarda ölçüm kazığı, tabela ve çayır öbeği yok (yerleşimle çakışırdı)
      if (this.parkingTiles.has(b.y0 * this.map.size + b.x0)) continue;
      for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]]) stakes.push({ x: x + 0.5, y: y + 0.5, lod: 0 });
      signs.push({ x: b.x0 + 1.5, y: b.y1 + 0.3, lod: 0 });
      const count = Math.round(((b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1)) / 4 * d0);
      for (let k = 0; k < count; k++) {
        const x = b.x0 + 0.3 + lr.next() * (b.x1 - b.x0 + 0.4), y = b.y0 + 0.3 + lr.next() * (b.y1 - b.y0 + 0.4);
        tufts.push({ x, y, lod: 0, s: 0.16 + lr.next() * 0.18, c: lr.pick([0x8fbf5a, 0x7fb04a, 0xa6c86a, 0x6e9e45, 0xd9c45a, 0xe8e0c0]) });
      }
    }
    instanced(GEO.box, mat(0xf4f0e6), stakes, (d, mm) => put(mm, v3.set(d.x, 0.12, d.y), 0, 0.05, 0.24, 0.05), false);
    instanced(GEO.box, mat(0xf08a24), stakes, (d, mm) => put(mm, v3.set(d.x, 0.26, d.y), 0, 0.06, 0.05, 0.06), false);
    instanced(GEO.box, mat(0x5a4636), signs, (d, mm) => put(mm, v3.set(d.x, 0.25, d.y), 0, 0.05, 0.5, 0.05), false);
    instanced(GEO.box, mat(0x2e6f9a), signs, (d, mm) => put(mm, v3.set(d.x, 0.48, d.y), 0, 0.8, 0.36, 0.04));
    instanced(GEO.box, mat(0xf4f0e6), signs, (d, mm) => put(mm, v3.set(d.x, 0.48, d.y + 0.025), 0, 0.6, 0.06, 0.01), false);
    instanced(new THREE.IcosahedronGeometry(0.5, 0), white(), tufts, (d, mm, c) => {
      put(mm, v3.set(d.x, d.s * 0.3, d.y), d.x * 3, d.s * 1.4, d.s * 0.7, d.s * 1.2);
      c.setHex(d.c);
    }, false);

    // arsa parçalarının kullanımı (yalnızca görsel; hücreler inşa edilebilir kalır, üzerine yapı gelince gizlenir)
    const stripes: { x: number; y: number; lod: number; r: number }[] = [];
    const cars: { x: number; y: number; lod: number; r: number; c: number }[] = [];
    const flowers: { x: number; y: number; lod: number; c: number }[] = [];
    const beds: { x: number; y: number; lod: number }[] = [];
    const stones: { x: number; y: number; lod: number; s: number }[] = [];
    const n = this.map.size;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (this.tile(x, y) !== 'lot' || this.parkingTiles.has(y * n + x)) continue; // 2.9: eski renkli kareler/kutu arabalar yerine otopark
      const kind = lotPatch(this.map.seed, x, y);
      const h = hash2(this.map.seed, x, y);
      if (kind === 3) {
        // geçici otopark: park çizgileri, bazı hücrelerde park etmiş araba
        stripes.push({ x: x + 0.5, y: y + 0.08, lod: 0, r: 0 });
        if (h % 3 !== 0) cars.push({ x: x + 0.5, y: y + 0.5, lod: 0.3, r: (h & 1) * Math.PI, c: [0xd8473c, 0x3c78c8, 0xf2f0ea, 0x3a3f44, 0xe8b33c][h % 5] });
      } else if (kind === 1 && d0 > 0.4) {
        for (let k = 0; k < 3; k++) flowers.push({ x: x + 0.2 + ((h >> (k * 3)) % 7) / 10, y: y + 0.2 + ((h >> (k * 3 + 9)) % 7) / 10, lod: 0.4, c: [0xf2d24a, 0xe05a8a, 0xf4f0e6, 0x9a6ad8][(h >> k) % 4] });
      } else if (kind === 4) {
        beds.push({ x: x + 0.5, y: y + 0.3, lod: 0 }, { x: x + 0.5, y: y + 0.72, lod: 0 });
      } else if (kind === 2 && h % 2 === 0) {
        stones.push({ x: x + 0.3 + (h % 5) / 10, y: y + 0.3 + ((h >> 4) % 5) / 10, lod: 0.5, s: 0.1 + (h % 3) * 0.04 });
      }
    }
    instanced(GEO.box, mat(0xf4f0e6), stripes, (d, mm) => put(mm, v3.set(d.x, 0.02, d.y), d.r, 0.8, 0.01, 0.06), false);
    instanced(GEO.box, white(), cars, (d, mm, c) => { put(mm, v3.set(d.x, 0.09, d.y), d.r, 0.34, 0.16, 0.6); c.setHex(d.c); });
    instanced(GEO.box, mat(0x2d3a44), cars, (d, mm) => put(mm, v3.set(d.x, 0.2, d.y), d.r, 0.3, 0.08, 0.32), false);
    instanced(GEO.box, white(), flowers, (d, mm, c) => { put(mm, v3.set(d.x, 0.04, d.y), 0, 0.09, 0.07, 0.09); c.setHex(d.c); }, false);
    instanced(GEO.box, mat(0x6e4b32), beds, (d, mm) => put(mm, v3.set(d.x, 0.03, d.y), 0, 0.8, 0.05, 0.26), false);
    instanced(GEO.box, mat(0x5c9a3c), beds, (d, mm) => put(mm, v3.set(d.x, 0.08, d.y), 0, 0.7, 0.07, 0.12), false);
    instanced(new THREE.IcosahedronGeometry(0.5, 0), mat(0x9a9488), stones, (d, mm) => put(mm, v3.set(d.x, d.s * 0.25, d.y), d.x, d.s, d.s * 0.6, d.s), false);
    this.buildParking();
  }

  /**
   * 2.9 otoparklar ve cep parkları: her parça kapladığı hücre(ler)e kaydedilir; oyuncu o hücrelere yol/bina yapınca
   * gizlenir, kaldırınca geri gelir. Arabalar model başına tek InstancedMesh (paylaşılan geometri/malzeme).
   */
  private buildParking() {
    if (!this.parking.length) return;
    const n = this.map.size, m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s3 = new THREE.Vector3();
    const tilesOf = (x0: number, z0: number, x1: number, z1: number) => {
      const out: number[] = [];
      for (let ty = Math.floor(z0); ty <= Math.floor(z1 - 1e-6); ty++) for (let tx = Math.floor(x0); tx <= Math.floor(x1 - 1e-6); tx++) out.push(ty * n + tx);
      return out;
    };
    const register = (im: THREE.InstancedMesh, i: number, mm: THREE.Matrix4, tiles: number[]) => {
      const e = { im, i, m: mm.clone(), tiles };
      for (const t of tiles) { let arr = this.decorAt.get(t); if (!arr) this.decorAt.set(t, (arr = [])); arr.push(e); }
    };
    const slabs = (rects: Rect[], color: number, y: number, h: number, name: string, shadow = false) => {
      const parts = rects.flatMap((r) => splitByTiles(r));
      if (!parts.length) return;
      const im = new THREE.InstancedMesh(GEO.box, mat(color, { rough: 0.95 }), parts.length);
      parts.forEach((pt, i) => {
        m.compose(p.set((pt.rect.x0 + pt.rect.x1) / 2, y + h / 2, (pt.rect.y0 + pt.rect.y1) / 2), q.identity(), s3.set(pt.rect.x1 - pt.rect.x0, h, pt.rect.y1 - pt.rect.y0));
        im.setMatrixAt(i, m); register(im, i, m, [pt.y * n + pt.x]);
      });
      im.receiveShadow = true; im.castShadow = shadow; im.name = name; this.root.add(im);
    };
    const L = this.parking;
    slabs(L.flatMap((l) => l.asphalt), 0x5a6066, 0.008, 0.008, 'parking-asphalt');
    slabs(L.flatMap((l) => l.green), 0x78ad4c, 0.008, 0.016, 'parking-green');
    slabs(L.flatMap((l) => l.paths), 0xd9cdb2, 0.008, 0.02, 'park-path');
    slabs(L.flatMap((l) => l.sidewalk), 0xd5d1c6, 0.008, 0.03, 'parking-sidewalk', true);
    // çizgiler ve yaya geçidi
    const marks = [...L.flatMap((l) => l.stripes.map((st) => ({ x: st.x, z: st.z, rot: st.rot, sx: st.len, sz: 0.016 }))),
      ...L.flatMap((l) => l.crossings.map((c) => ({ x: c.x, z: c.z, rot: c.rot, sx: 0.08, sz: 0.05 })))];
    {
      const im = new THREE.InstancedMesh(GEO.box, mat(0xf2f0e8, { rough: 0.8 }), marks.length);
      marks.forEach((k, i) => { m.compose(p.set(k.x, 0.0175, k.z), q.setFromAxisAngle(Y, k.rot), s3.set(k.sx, 0.003, k.sz)); im.setMatrixAt(i, m); register(im, i, m, tilesOf(k.x - 0.01, k.z - 0.01, k.x + 0.01, k.z + 0.01)); });
      im.receiveShadow = true; im.name = 'parking-marks'; this.root.add(im);
    }
    // yön okları (düz üçgen)
    {
      const arrows = L.flatMap((l) => l.arrows);
      const tri = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0.11, 0), new THREE.Vector2(-0.06, 0.06), new THREE.Vector2(-0.02, 0), new THREE.Vector2(-0.06, -0.06)]));
      tri.rotateX(-Math.PI / 2);
      const im = new THREE.InstancedMesh(tri, mat(0xf2f0e8, { rough: 0.8 }), arrows.length);
      arrows.forEach((a, i) => { m.compose(p.set(a.x, 0.0172, a.z), q.setFromAxisAngle(Y, a.rot), s3.set(1, 1, 1)); im.setMatrixAt(i, m); register(im, i, m, tilesOf(a.x, a.z, a.x + 0.01, a.z + 0.01)); });
      im.name = 'parking-arrows'; this.root.add(im);
    }
    // arabalar: model başına bir örnekli ağ; kapladığı bütün hücrelere kaydedilir (bina yapılan hücreye taşmasın)
    const cars = L.flatMap((l) => l.cars);
    // temas gölgesi: kalabalık otoparkta gölge haritası yerine ucuz yumuşak leke (tek çizim çağrısı)
    {
      const blob = new THREE.PlaneGeometry(1, 1); blob.rotateX(-Math.PI / 2);
      const im = new THREE.InstancedMesh(blob, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }), cars.length);
      cars.forEach((c, i) => {
        const len = c.length * CAR_LENGTH_RATIO[c.model];
        m.compose(p.set(c.x, 0.0168, c.z), q.setFromAxisAngle(Y, c.rot), s3.set(len * 1.04, 1, len * 0.5));
        im.setMatrixAt(i, m); register(im, i, m, tilesOf(c.x - len / 2, c.z - len / 2, c.x + len / 2, c.z + len / 2));
      });
      im.renderOrder = 1; im.name = 'parked-car-shadow'; this.root.add(im);
    }
    for (const model of CAR_MODELS) {
      const mine = cars.filter((c) => c.model === model);
      if (!mine.length) continue;
      const im = new THREE.InstancedMesh(carGeometry(model, 'far'), carMaterial(), mine.length);
      mine.forEach((c, i) => {
        const len = c.length * CAR_LENGTH_RATIO[model], half = len / 2 + 0.01;
        m.compose(p.set(c.x, 0.016, c.z), q.setFromAxisAngle(Y, c.rot), s3.set(len, len, len));
        im.setMatrixAt(i, m);
        register(im, i, m, tilesOf(c.x - half, c.z - half, c.x + half, c.z + half));
      });
      im.castShadow = false; im.receiveShadow = true; im.name = `parked-${model}`;
      im.computeBoundingSphere(); this.root.add(im);
    }
    // ağaç (gövde + taç), aydınlatma, bank
    const trees = L.flatMap((l) => l.trees);
    const trunk = new THREE.InstancedMesh(GEO.box, mat(0x6e5139), trees.length), crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), trees.length);
    const greens = [0x4f8f3e, 0x5c9a45, 0x6aa84f, 0x4a8a50];
    trees.forEach((t, i) => {
      m.compose(p.set(t.x, 0.13, t.z), q.identity(), s3.set(0.05, 0.26, 0.05)); trunk.setMatrixAt(i, m); register(trunk, i, m, tilesOf(t.x, t.z, t.x + 0.01, t.z + 0.01));
      m.compose(p.set(t.x, 0.24 + t.s * 0.45, t.z), q.setFromAxisAngle(Y, t.x * 3), s3.set(t.s, t.s * 1.05, t.s)); crown.setMatrixAt(i, m); crown.setColorAt(i, new THREE.Color(greens[Math.floor(Math.abs(t.x * 7 + t.z * 3)) % greens.length])); register(crown, i, m, tilesOf(t.x, t.z, t.x + 0.01, t.z + 0.01));
    });
    trunk.castShadow = crown.castShadow = true; crown.receiveShadow = true; trunk.name = 'parking-tree-trunk'; crown.name = 'parking-tree-crown'; this.root.add(trunk, crown);
    const lamps = L.flatMap((l) => l.lamps);
    const pole = new THREE.InstancedMesh(GEO.box, mat(0x3d474e), lamps.length), head = new THREE.InstancedMesh(GEO.box, mat(0xfff2c8, { emissive: 0x6b5a2a }), lamps.length);
    lamps.forEach((l, i) => {
      m.compose(p.set(l.x, 0.2, l.z), q.identity(), s3.set(0.025, 0.4, 0.025)); pole.setMatrixAt(i, m); register(pole, i, m, tilesOf(l.x, l.z, l.x + 0.01, l.z + 0.01));
      m.compose(p.set(l.x, 0.41, l.z), q.identity(), s3.set(0.07, 0.025, 0.07)); head.setMatrixAt(i, m); register(head, i, m, tilesOf(l.x, l.z, l.x + 0.01, l.z + 0.01));
    });
    pole.castShadow = true; pole.name = 'parking-lamp'; head.name = 'parking-lamp-head'; this.root.add(pole, head);
    const benches = L.flatMap((l) => l.benches);
    const bench = new THREE.InstancedMesh(GEO.box, mat(0x8a5f3c), benches.length);
    benches.forEach((b, i) => { m.compose(p.set(b.x, 0.04, b.z), q.setFromAxisAngle(Y, b.rot), s3.set(0.2, 0.05, 0.06)); bench.setMatrixAt(i, m); register(bench, i, m, tilesOf(b.x, b.z, b.x + 0.01, b.z + 0.01)); });
    bench.castShadow = true; bench.name = 'park-bench'; this.root.add(bench);
  }

  /** Oyuncunun arazisi seçim modunda da görünür: hafif yeşil zemin tonu ve sınır kazıkları (düzenlenebilir alan). */
  private ownedGroup = new THREE.Group();
  private ownedSig = '';
  syncOwned(owned: number[], visible: boolean) {
    const sig = owned.join(',');
    this.ownedGroup.visible = visible;
    if (sig === this.ownedSig) return;
    this.ownedSig = sig;
    for (const c of [...this.ownedGroup.children]) {
      this.ownedGroup.remove(c);
      (c as THREE.InstancedMesh).dispose?.();
    }
    if (!this.ownedGroup.parent) this.root.add(this.ownedGroup);
    const ps = this.map.parcels.filter((p) => owned.includes(p.id));
    if (!ps.length) return;
    const fills: THREE.Matrix4[] = [];
    const posts: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion();
    for (const p of ps) {
      fills.push(new THREE.Matrix4().compose(new THREE.Vector3((p.x0 + p.x1 + 1) / 2, 0.004, (p.y0 + p.y1 + 1) / 2), q, new THREE.Vector3(p.x1 - p.x0 + 1, 0.004, p.y1 - p.y0 + 1)));
      for (let t = 0; t <= p.x1 - p.x0 + 1; t += 2) for (const yy of [p.y0, p.y1 + 1]) posts.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x0 + t, 0.07, yy), q, new THREE.Vector3(0.05, 0.14, 0.05)));
      for (let t = 2; t < p.y1 - p.y0 + 1; t += 2) for (const xx of [p.x0, p.x1 + 1]) posts.push(new THREE.Matrix4().compose(new THREE.Vector3(xx, 0.07, p.y0 + t), q, new THREE.Vector3(0.05, 0.14, 0.05)));
    }
    const fm = new THREE.InstancedMesh(GEO.box, new THREE.MeshStandardMaterial({ color: 0x9be07a, transparent: true, opacity: 0.16, depthWrite: false }), fills.length);
    fills.forEach((mm, i) => fm.setMatrixAt(i, mm));
    fm.renderOrder = 2;
    fm.receiveShadow = true;
    const pm = new THREE.InstancedMesh(GEO.box, mat(0xf4f0e6), posts.length);
    posts.forEach((mm, i) => pm.setMatrixAt(i, mm));
    this.ownedGroup.add(fm, pm);
  }

  /** Hücre → o hücredeki dekor örnekleri (gizlemek/geri getirmek için) */
  private decorAt = new Map<number, { im: THREE.InstancedMesh; i: number; m: THREE.Matrix4; tiles?: number[] }[]>();

  // ------------------------------------------------------------------ 3.11 her nesne ayrı (şehrin kendi dekoru)
  /** "tür:x:y" → map.decor sırası */
  private decorIndexCache: Map<string, number> | null = null;
  private get decorIndex() {
    if (!this.decorIndexCache) { this.decorIndexCache = new Map(); this.map.decor.forEach((d, i) => this.decorIndexCache!.set(`${d.kind}:${d.x}:${d.y}`, i)); }
    return this.decorIndexCache;
  }
  /** dekor sırası → çizimdeki tüm örnek parçaları (gövde, çatı, kapı …) */
  private decorParts = new Map<number, { im: THREE.InstancedMesh; i: number; m: THREE.Matrix4; c: THREE.Color }[]>();
  /** dokunma için ışın atılan örnekli çizimler */
  decorPickables: THREE.InstancedMesh[] = [];
  private editedDecor = new Set<number>();
  private removedDecor = new Set<number>();

  /** Işın isabetinden dekor sırası (yoksa null). */
  decorAtHit(h: THREE.Intersection): number | null {
    const idx = (h.object.userData.decorIdx as number[] | undefined)?.[h.instanceId ?? -1];
    return idx === undefined ? null : idx;
  }
  /** Dekorun dünya konumu ve kabaca ölçüsü (seçim çerçevesi için). */
  decorBox(idx: number) {
    const d = this.map.decor[idx]; if (!d) return null;
    return { x: d.x, z: d.y, w: Math.max(0.3, d.w), h: Math.max(0.3, d.h), rot: d.rot, height: d.height };
  }
  /**
   * Oyuncunun görünüm düzenlemelerini uygular: kaldırılan dekorun bütün parçaları gizlenir,
   * görünümü değişenin renkleri kaydırılır (ton + açıklık), diğerleri özgün haline döner. Yalnız görüntü.
   */
  applyDecorEdits(edits: { removed: string[]; style: Record<string, number> } | undefined) {
    const removed = new Set((edits?.removed ?? []).filter((k) => k.startsWith('d:')).map((k) => Number(k.slice(2))));
    const style = new Map(Object.entries(edits?.style ?? {}).filter(([k]) => k.startsWith('d:')).map(([k, v]) => [Number(k.slice(2)), v]));
    const touched = new Set<THREE.InstancedMesh>();
    const n = this.map.size;
    const want = new Set<number>([...removed, ...style.keys()]);
    const tmp = new THREE.Color();
    for (const idx of new Set([...want, ...this.editedDecor])) {
      const parts = this.decorParts.get(idx); if (!parts) continue;
      const d = this.map.decor[idx];
      const tile = Math.floor(d.y) * n + Math.floor(d.x);
      const s = style.get(idx) ?? 0;
      for (const p of parts) {
        p.im.setMatrixAt(p.i, removed.has(idx) || this.cleared.has(tile) ? WorldRenderer.ZERO : p.m);
        tmp.copy(p.c);
        if (s) tmp.offsetHSL(((s * 0.137) % 1) - 0.5 > 0 ? s * 0.071 : -s * 0.083, 0.04, ((s % 3) - 1) * 0.06);
        p.im.setColorAt(p.i, tmp);
        touched.add(p.im);
      }
    }
    for (const im of touched) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    this.editedDecor = want;
    this.removedDecor = removed;
  }
  private cleared = new Set<number>();
  private static ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

  /**
   * Oyuncunun yolu, binası veya şantiyesi olan hücrelerdeki dekoru (ağaç vb.) gizler;
   * yol kaldırılınca hücre boşalırsa dekor geri gelir. Yalnızca değişen hücreler güncellenir.
   */
  refreshClearings(buildings: Building[]) {
    const n = this.map.size;
    const want = new Set<number>();
    for (let i = 0; i < this.map.tiles.length; i++) if (this.map.tiles[i] === 'road' && !this.map.baseRoad[i]) want.add(i);
    for (const b of buildings) {
      if (!b.builtBy) continue;
      for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) want.add(y * n + x);
    }
    const touched = new Set<THREE.InstancedMesh>();
    for (const i of want) if (!this.cleared.has(i)) for (const e of this.decorAt.get(i) ?? []) { e.im.setMatrixAt(e.i, WorldRenderer.ZERO); touched.add(e.im); }
    // birden çok hücreye yayılan öğe (ör. iki hücreye taşan park aracı) yalnız bütün hücreleri boşalınca geri gelir
    for (const i of this.cleared) if (!want.has(i)) for (const e of this.decorAt.get(i) ?? []) { if (e.tiles && e.tiles.some((t) => want.has(t))) continue; if (this.removedDecor.has((e.im.userData.decorIdx as number[] | undefined)?.[e.i] ?? -1)) continue; e.im.setMatrixAt(e.i, e.m); touched.add(e.im); }
    for (const im of touched) im.instanceMatrix.needsUpdate = true;
    this.cleared = want;
  }

  /** Arazi parsel sınırları (inşa modunda). */
  parcelGroup = new THREE.Group();
  showParcels(state: { owned: number[]; buyable: Set<number>; selected: number | null; ownedOnly?: boolean } | null) {
    for (const c of [...this.parcelGroup.children]) {
      this.parcelGroup.remove(c);
      ((c as THREE.Mesh).material as THREE.Material).dispose(); // geometri paylaşılan GEO.box: silinmez
    }
    if (!state) return;
    if (!this.parcelGroup.parent) this.root.add(this.parcelGroup);
    for (const p of this.map.parcels) {
      const owned = state.owned.includes(p.id);
      const sel = state.selected === p.id;
      const buy = state.buyable.has(p.id);
      if (state.ownedOnly && !owned && !sel) continue;
      const color = sel ? 0xffc531 : owned ? 0x4fd17a : buy ? 0xf2f2f2 : 0x7a8488;
      const x0 = p.x0 + 0.08, x1 = p.x1 + 0.92, y0 = p.y0 + 0.08, y1 = p.y1 + 0.92;
      const w = sel ? 0.16 : 0.09;
      const mk = (cx: number, cz: number, sx: number, sz: number) => {
        const mesh = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: owned || sel ? 0.95 : 0.6, depthWrite: false }));
        mesh.position.set(cx, 0.09, cz);
        mesh.scale.set(sx, 0.02, sz);
        mesh.renderOrder = 4;
        this.parcelGroup.add(mesh);
      };
      mk((x0 + x1) / 2, y0, x1 - x0, w); mk((x0 + x1) / 2, y1, x1 - x0, w);
      mk(x0, (y0 + y1) / 2, w, y1 - y0); mk(x1, (y0 + y1) / 2, w, y1 - y0);
      if (owned || sel) {
        const fill = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: sel ? 0.16 : 0.08, depthWrite: false }));
        fill.position.set((x0 + x1) / 2, 0.08, (y0 + y1) / 2);
        fill.scale.set(x1 - x0, 0.01, y1 - y0);
        this.parcelGroup.add(fill);
      }
    }
  }

  /** Bir sonraki bölgenin (henüz oynanamaz) haritadaki konumu: renderer etiketini buraya koyar. */
  teaserPos: THREE.Vector3 | null = null;

  /**
   * Harita dışı çevre (yalnızca görsel): şehirden çıkan yolların devamı, kanalın uzantısı,
   * ağaç kümeleri ve tarlalar; doğuda kanalın karşısında henüz açılmamış liman bölgesi.
   */
  private buildSurroundings() {
    const n = this.map.size;
    const rng = new Rng((this.map.seed ^ 0x5eed) >>> 0);
    const q = new THREE.Quaternion();
    const m = new THREE.Matrix4();
    const EXT = 18;
    // 3.4: yol ve kanal uzantıları zeminin görünen kenarına kadar sürer (uzak görünümde aniden bitmesin)
    const ROAD_EXT = 44;
    // 3.4 doğal kıyı: doğu kenarındaki liman yolu rıhtımla biter; kıyı eğrisi rıhtımın iki ucundan başlar
    let eastRoadY0 = -1;
    for (let y = 0; y < n; y++) if (this.tile(n - 1, y) === 'road') eastRoadY0 = y;
    const coastSpec: CoastSpec | null = eastRoadY0 >= 0 ? { quayX: n + 13 + 0.6, z0: eastRoadY0 - 6, z1: eastRoadY0 + 8 } : null;
    const westSpec: CoastSpec | null = this.westCoast ? { quayX: WEST_QUAY, z0: this.westCoast.y0 - 1, z1: this.westCoast.y1 + 2 } : null;
    const seaward = (x: number, y: number, margin: number) => (!!coastSpec && x > shoreX(y, coastSpec) - margin) || (!!westSpec && -x > shoreX(y, westSpec) - margin - 2.5);
    // yol uzantıları
    const ext: THREE.Matrix4[] = [];
    const dash: THREE.Matrix4[] = [];
    {
      for (const [x, y, dx, dy] of exteriorGates(this.map)) {
        for (let k = 1; k <= ROAD_EXT; k++) {
          const px = x + dx * k + 0.5, py = y + dy * k + 0.5;
          if (seaward(px, py, y === eastRoadY0 && dx === 1 ? 1.3 : 3)) break;
          ext.push(new THREE.Matrix4().compose(new THREE.Vector3(px, 0.03, py), q, new THREE.Vector3(1, 0.02, 1)));
          if (k % 1 === 0) dash.push(new THREE.Matrix4().compose(new THREE.Vector3(px, 0.045, py), q, dx ? new THREE.Vector3(0.42, 0.005, 0.05) : new THREE.Vector3(0.05, 0.005, 0.42)));
        }
      }
    }
    const asphalt = new THREE.InstancedMesh(GEO.box, mat(0x33383d, { rough: 0.95 }), ext.length);
    ext.forEach((mm, i) => asphalt.setMatrixAt(i, mm));
    asphalt.receiveShadow = true;
    const dm = new THREE.InstancedMesh(GEO.box, mat(0xe9e4cf, { rough: 0.8 }), dash.length);
    dash.forEach((mm, i) => dm.setMatrixAt(i, mm));
    this.exteriorRoads = [asphalt, dm];
    for (const mesh of this.exteriorRoads) mesh.visible = this.foundingExit === null;
    this.root.add(asphalt, dm);

    // kanal uzantısı (kuzey ve güney)
    let canalX = -1;
    for (let x = 0; x < n; x++) if (this.tile(x, 0) === 'water') canalX = x;
    if (canalX >= 0) {
      const wm = new THREE.InstancedMesh(GEO.box, this.water.canal, ROAD_EXT * 2);
      let i = 0;
      for (let k = 1; k <= ROAD_EXT; k++) {
        wm.setMatrixAt(i++, m.compose(new THREE.Vector3(canalX + 0.5, -0.02, -k + 0.5), q, new THREE.Vector3(1, 0.036, 1)));
        wm.setMatrixAt(i++, m.compose(new THREE.Vector3(canalX + 0.5, -0.02, n + k - 0.5), q, new THREE.Vector3(1, 0.036, 1)));
      }
      this.root.add(wm);
    }

    // ağaç kümeleri ve tarlalar (harita dışı halka)
    const inMap = (x: number, y: number) => x > -1.5 && y > -1.5 && x < n + 1.5 && y < n + 1.5;
    const nearRoadExt = (x: number, y: number) => ext.some((mm) => { const e = mm.elements; return Math.abs(e[12] - x) < 1.2 && Math.abs(e[14] - y) < 1.2; });
    const harbor = { x0: n, x1: n + 13, y0: -1, y1: 0 };
    let eastRoadY = -1;
    for (let y = 0; y < n; y++) if (this.tile(n - 1, y) === 'road') eastRoadY = y;
    harbor.y0 = eastRoadY - 6;
    harbor.y1 = eastRoadY + 7;
    const inHarbor = (x: number, y: number) => x >= harbor.x0 - 0.5 && x <= harbor.x1 + 1 && y >= harbor.y0 - 1 && y <= harbor.y1 + 1;
    const trees: { x: number; y: number; h: number; c: number; cone: boolean }[] = [];
    const fields: { x: number; y: number; w: number; h: number; c: number }[] = [];
    const clusters = Array.from({ length: 16 }, () => {
      const ang = rng.range(0, Math.PI * 2);
      const r = rng.range(n * 0.62, n * 0.62 + EXT * 0.8);
      return { x: n / 2 + Math.cos(ang) * r, y: n / 2 + Math.sin(ang) * r, r: rng.range(3, 6.5), cone: rng.chance(0.5) };
    });
    for (const c of clusters) {
      const count = Math.round(c.r * c.r * (0.35 + this.decorDensity * 0.6));
      for (let k = 0; k < count; k++) {
        const a = rng.range(0, Math.PI * 2), d = Math.sqrt(rng.next()) * c.r;
        const x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
        if (inMap(x, y) || inHarbor(x, y) || seaward(x, y, 2.8) || nearRoadExt(x, y) || Math.abs(x - canalX - 0.5) < 1.2) continue;
        trees.push({ x, y, h: rng.range(0.8, 1.5), c: c.cone ? rng.pick([0x2f6b3a, 0x3a7a43, 0x2b5f35]) : rng.pick([0x4f8a3c, 0x5c9a45, 0x3f7a35, 0x6aa84f]), cone: c.cone && rng.chance(0.8) });
      }
    }
    for (let k = 0; k < 22; k++) {
      const side = rng.int(0, 2); // batı, güney, kuzey (doğu limana ayrıldı)
      const x = side === 0 ? rng.range(-EXT + 2, -3) : rng.range(-EXT + 2, n + 2);
      const y = side === 1 ? rng.range(n + 3, n + EXT - 2) : side === 2 ? rng.range(-EXT + 2, -3) : rng.range(-EXT + 2, n + EXT - 2);
      const w = rng.int(2, 4), h = rng.int(2, 3);
      if (inMap(x, y) || inHarbor(x, y) || seaward(x + w / 2, y, 3) || seaward(x - w / 2, y, 3) || nearRoadExt(x, y) || Math.abs(x - canalX) < 3) continue;
      // 3.32: ızgaraya oturt, birbirine binmesin (önceden rastgele dikdörtgenler üst üste biniyordu), aynı palet
      const sx = Math.round(x), sy = Math.round(y);
      if (fields.some(f => Math.abs(f.x - sx) < (f.w + w) / 2 + 0.6 && Math.abs(f.y - sy) < (f.h + h) / 2 + 0.6)) continue;
      const tone = this.fieldTone(sx, sy);
      fields.push({ x: sx, y: sy, w, h, c: new THREE.Color(tone.c).multiplyScalar(tone.k).getHex() });
    }
    const col = new THREE.Color();
    if (trees.length) {
      const trunk = new THREE.InstancedMesh(GEO.cyl6, mat(0x7a5a3c), trees.length);
      const round = trees.filter((t) => !t.cone), cone = trees.filter((t) => t.cone);
      trees.forEach((t, i) => trunk.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, t.h * 0.2, t.y), q, new THREE.Vector3(0.08, t.h * 0.4, 0.08))));
      this.root.add(trunk);
      const canopy = (geo: THREE.BufferGeometry, list: typeof trees, yk: number, sxz: number, sy: number) => {
        if (!list.length) return;
        const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true }), list.length);
        list.forEach((t, i) => {
          im.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, t.h * yk, t.y), q, new THREE.Vector3(t.h * sxz, t.h * sy, t.h * sxz)));
          im.setColorAt(i, col.setHex(t.c));
        });
        im.castShadow = this.decorDensity >= 0.7;
        this.root.add(im);
      };
      canopy(new THREE.IcosahedronGeometry(0.5, 0), round, 0.72, 0.62, 0.7);
      canopy(new THREE.ConeGeometry(0.5, 1, 7), cone, 0.62, 0.5, 0.85);
    }
    if (fields.length) {
      const fm = new THREE.InstancedMesh(GEO.box, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), fields.length);
      fields.forEach((f, i) => {
        fm.setMatrixAt(i, m.compose(new THREE.Vector3(f.x, 0.014, f.y), q, new THREE.Vector3(f.w, 0.02, f.h)));
        fm.setColorAt(i, col.setHex(f.c));
      });
      this.root.add(fm);
    }

    // ---- henüz açılmamış liman bölgesi (doğuda, kanalın karşısı). Yalnızca görünüm; oynanamaz.
    if (eastRoadY >= 0) {
      const g = new THREE.Group();
      const W = harbor.x1 - harbor.x0 + 1, H = harbor.y1 - harbor.y0 + 1;
      const cx = harbor.x0 + W / 2, cy = harbor.y0 + H / 2;
      const ground = new THREE.Mesh(GEO.box, mat(0xa9aba4));
      ground.position.set(cx, 0.005, cy);
      ground.scale.set(W, 0.01, H);
      ground.receiveShadow = true;
      g.add(ground);
      // 3.4 açık deniz + doğal kıyı: rıhtım boyunca düz beton duvar; iki ucundan sonra koy/burun çizen kumsal, burunlarda
      // kaya, kumsal sırtında palmiye, kuzey burnunda fener, açıkta yüzen gemiler (coast.ts). Deniz yüzeyi zeminin doğu
      // kenarına kadar uzanır (eski 26 birimlik dikdörtgen deniz çimle çevriliydi); kara tarafı gölgelendiricide kıyı
      // eğrisine göre kesilir.
      const spec = coastSpec!;
      const zMin = -150, zMax = n + 150;
      const SW = 200, SH = zMax - zMin;
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH, 1, Math.round(SH * 2)), this.water.sea);
      sea.rotation.x = -Math.PI / 2;
      sea.position.set(spec.quayX - 6 + SW / 2, SEA_LEVEL_Y, (zMin + zMax) / 2);
      sea.receiveShadow = true;
      sea.name = 'sea';
      g.add(sea);
      this.water.seaU.cdShoreX.value = spec.quayX;
      this.water.seaU.cdQuay.value.set(spec.quayX, spec.z0, spec.z1);
      this.water.seaU.cdRockCount.value = 0; // dünya yeniden kurulunca kayalar baştan yazılır (ortak su malzemesi)
      const foam = new THREE.Mesh(GEO.box, this.water.foam);
      foam.position.set(harbor.x1 + 0.75, SEA_LEVEL_Y + 0.004, cy);
      foam.scale.set(0.16, 0.01, H);
      g.add(foam);
      // rıhtım duvarı (beton)
      const quay = new THREE.Mesh(GEO.box, mat(0xb9b5aa));
      quay.position.set(harbor.x1 + 0.55, 0.0, cy);
      quay.scale.set(0.12, 0.14, H);
      g.add(quay);
      const coast = new Coast(spec, zMin + 20, zMax - 20, () => rng.next(), this.decorDensity < 0.5);
      this.coast = coast;
      g.add(coast.root);
      const ru = this.water.seaU;
      // köpük halkası: kıyı ve rıhtıma en yakın kayalar (gölgelendirici sınırı)
      const rocks = coast.rocks.slice().sort((a, b) => Math.abs(a.z - cy) - Math.abs(b.z - cy));
      for (const r of rocks) if (ru.cdRockCount.value < ru.cdRocks.value.length) ru.cdRocks.value[ru.cdRockCount.value++].set(r.x, r.s * 0.45, r.z);
      for (let k = 0; k < 10; k++) this.waterSpots.push(new THREE.Vector3(harbor.x1 + 2 + (k % 5) * 1.5, -0.02, cy - 4 + Math.floor(k / 5) * 8));
      const CONT = [0x2f6f9f, 0xc0533a, 0x3f8a5a, 0xd9a43a, 0x8a9396];
      const cm = new THREE.InstancedMesh(GEO.box, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), 60);
      let ci = 0;
      for (let r = 0; r < 4; r++)
        for (let k = 0; k < 5; k++) {
          const stack = rng.int(1, 3);
          for (let s = 0; s < stack && ci < 60; s++) {
            cm.setMatrixAt(ci, m.compose(new THREE.Vector3(harbor.x0 + 3 + k * 1.5, 0.16 + s * 0.31, harbor.y0 + 2 + r * (r < 2 ? 1.2 : 1.2) + (r >= 2 ? 5.4 : 0)), q, new THREE.Vector3(1.3, 0.3, 0.42)));
            cm.setColorAt(ci, col.setHex(rng.pick(CONT)));
            ci++;
          }
        }
      cm.count = ci;
      cm.castShadow = true;
      g.add(cm);
      // iki rıhtım vinci
      const craneMat = mat(0xe2b33a);
      for (const cy2 of [harbor.y0 + 3, harbor.y1 - 3]) {
        const cxx = harbor.x1 - 0.5;
        for (const [lx, lz] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]]) {
          const leg = new THREE.Mesh(GEO.box, craneMat);
          leg.position.set(cxx + lx, 1.4, cy2 + lz);
          leg.scale.set(0.12, 2.8, 0.12);
          leg.castShadow = true;
          g.add(leg);
        }
        const boom = new THREE.Mesh(GEO.box, craneMat);
        boom.position.set(cxx + 1.2, 2.9, cy2);
        boom.scale.set(5.2, 0.18, 0.3);
        boom.castShadow = true;
        g.add(boom);
      }
      // kapalı yol bariyeri (köprü başında)
      const bar = new THREE.Mesh(GEO.box, mat(0xd94f3d));
      bar.position.set(n + 1.5, 0.2, eastRoadY + 0.5);
      bar.scale.set(0.12, 0.14, 1.0);
      g.add(bar);
      for (const dz of [-0.4, 0, 0.4]) {
        const stripe = new THREE.Mesh(GEO.box, mat(0xf4f0e6));
        stripe.position.set(n + 1.5, 0.2, eastRoadY + 0.5 + dz);
        stripe.scale.set(0.13, 0.15, 0.12);
        g.add(stripe);
      }
      this.root.add(g);
      this.teaserPos = new THREE.Vector3(cx, 1.6, cy);
    }
    if (westSpec) this.buildWestCoast(westSpec, rng);
  }

  /**
   * 3.24 kuruluş kıyısı (yalnız görsel; simülasyon, arazi ve kayıt etkilenmez). Başlangıç parselinin batısında, harita
   * dışında: küçük taş iskele, balıkçı tekneleri, Akdeniz evleri ve pazar; açıkta kıyı, kumsal, kaya, fener, gemiler.
   * Doğu kıyısının kodu (Coast + deniz gölgelendiricisi) ayna dönüşümüyle yeniden kullanılır: kıyı "doğu çerçevesinde"
   * kurulur (e = -x), grup x ekseninde aynalanır; gölgelendirici cdMirror ile aynı çerçevede hesaplar.
   */
  private buildWestCoast(spec: CoastSpec, rng: Rng) {
    const n = this.map.size;
    const W = this.westCoast!;
    const mg = new THREE.Group();
    mg.name = 'coast-west';
    mg.scale.x = -1; // dünya x = -e
    const zMin = -150, zMax = n + 150, SW = 200, SH = zMax - zMin;
    const u = seaUniforms();
    u.cdShoreX.value = spec.quayX;
    u.cdQuay.value.set(spec.quayX, spec.z0, spec.z1);
    u.cdMirror.value.set(0, -1);
    // 3.30 PERF-324-01: düşük kalitede analitik deniz gölgelendiricisi yerine sade, dalgasız renk geçişi (yalnız görsel).
    const lite = this.decorDensity < 0.5;
    const sea = new THREE.Mesh(lite ? liteSeaGeometry(SW, SH) : new THREE.PlaneGeometry(SW, SH, 1, Math.round(SH * 2)),
      lite ? new THREE.MeshLambertMaterial({ vertexColors: true }) : this.water.makeSea(u));
    sea.rotation.x = -Math.PI / 2;
    sea.position.set((lite ? spec.quayX : spec.quayX - 6) + SW / 2, SEA_LEVEL_Y, (zMin + zMax) / 2);
    sea.receiveShadow = true;
    sea.name = 'sea-west';
    mg.add(sea);
    const coast = new Coast(spec, zMin + 20, zMax - 20, () => rng.next(), this.decorDensity < 0.5);
    this.coastWest = coast;
    mg.add(coast.root);
    const cy = (spec.z0 + spec.z1) / 2, H = spec.z1 - spec.z0;
    const rocks = coast.rocks.slice().sort((a, b) => Math.abs(a.z - cy) - Math.abs(b.z - cy));
    for (const r of rocks) if (u.cdRockCount.value < u.cdRocks.value.length) u.cdRocks.value[u.cdRockCount.value++].set(r.x, r.s * 0.45, r.z);
    // iskele taş rıhtımı + köpük çizgisi
    const quay = new THREE.Mesh(GEO.box, mat(0xd2c7ae));
    quay.position.set(spec.quayX - 0.05, 0.0, cy); quay.scale.set(0.14, 0.16, H);
    mg.add(quay);
    const foam = new THREE.Mesh(GEO.box, this.water.foam);
    foam.position.set(spec.quayX + 0.15, SEA_LEVEL_Y + 0.004, cy); foam.scale.set(0.16, 0.01, H);
    mg.add(foam);
    this.root.add(mg);

    // ---- iskele meydanı (dünya koordinatı; yazılı tabelalar aynalanmasın)
    const g = new THREE.Group();
    g.name = 'founding-quay';
    const x1 = -0.02, x0 = -spec.quayX + 0.05; // harita kenarından rıhtıma
    const apron = new THREE.Mesh(GEO.box, mat(0xddd2b8, { rough: 0.95 }));
    apron.position.set((x0 + x1) / 2, 0.006, cy); apron.scale.set(x1 - x0, 0.012, H);
    apron.receiveShadow = true;
    g.add(apron);
    // taş döşeme derzleri (açık/koyu şeritler)
    const seams: THREE.Matrix4[] = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let z = spec.z0 + 0.5; z < spec.z1; z += 1) seams.push(new THREE.Matrix4().compose(new THREE.Vector3((x0 + x1) / 2, 0.0135, z), q, new THREE.Vector3(x1 - x0 - 0.2, 0.002, 0.03)));
    const sm = new THREE.InstancedMesh(GEO.box, mat(0xc4b89c), seams.length);
    seams.forEach((mm, i) => sm.setMatrixAt(i, mm));
    g.add(sm);
    // rıhtım babaları
    const bol: THREE.Matrix4[] = [];
    for (let z = spec.z0 + 1; z < spec.z1; z += 2.2) bol.push(new THREE.Matrix4().compose(new THREE.Vector3(x0 + 0.25, 0.08, z), q, new THREE.Vector3(0.12, 0.16, 0.12)));
    const bm = new THREE.InstancedMesh(GEO.cyl6, mat(0x2b3a44), bol.length);
    bol.forEach((mm, i) => bm.setMatrixAt(i, mm));
    g.add(bm);
    // binalar: kuzey ve güney uçta Akdeniz evleri, ortada (yol çıkışının hizasında) pazar ve yük alanı
    const ex = W.exitY + 0.5;
    const spots: { z: number; kind: 'home' | 'market'; seed: number }[] = [];
    for (let z = spec.z0 + 1.2; z < spec.z1 - 1; z += 2.1) {
      if (Math.abs(z - ex) < 3.2) continue;
      spots.push({ z, kind: 'home', seed: (this.map.seed ^ Math.round(z * 97)) >>> 0 });
    }
    spots.push({ z: ex - 2.6, kind: 'market', seed: 1 });
    // 3.24 performans: evler/pazar onlarca parçadan oluşur → malzemeye göre tek ağlara birleştirilir (çizim çağrısı)
    const village = new THREE.Group();
    for (const sp of spots) {
      const b = sp.kind === 'home' ? buildHomeMed(2, 2, 1 + (sp.seed % 2), 2, sp.seed) : buildMarketMed(2, 2, 0, 2);
      b.position.set(-1.25, 0, sp.z);
      b.rotation.y = -Math.PI / 2; // giriş denize (−x) bakar
      village.add(b);
    }
    const merged = mergeStatic(village);
    merged.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = this.decorDensity >= 0.7; o.receiveShadow = true; } });
    merged.name = 'founding-village';
    g.add(merged);
    // yük alanı: konteyner, palet, sandık + küçük vinç
    g.add(propInstances('container_a', [{ x: -3.6, z: ex + 1.4, rot: 0, scale: 1.1 }]));
    g.add(propInstances('container_b', [{ x: -3.6, z: ex + 2.8, rot: 0, scale: 1.1 }, { x: -3.6, y: 0.42, z: ex + 2.1, rot: 0, scale: 1.1 }]));
    g.add(propInstances('pallet', [{ x: -2.4, z: ex + 0.2, rot: 0.2, scale: 0.6 }, { x: -2.0, z: ex + 0.9, rot: 1.3, scale: 0.6 }]));
    g.add(propInstances('crate', [{ x: -2.4, y: 0.08, z: ex + 0.2, rot: 0.2, scale: 0.35 }, { x: -4.6, z: ex - 0.6, rot: 0.6, scale: 0.4 }, { x: -4.4, z: ex - 1.1, rot: 0.1, scale: 0.35 }]));
    const crane = mat(0xe2b33a);
    const cz = ex + 2.1, cxx = x0 + 0.5;
    for (const [lx, lz] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) {
      const leg = new THREE.Mesh(GEO.box, crane); leg.position.set(cxx + lx, 1.0, cz + lz); leg.scale.set(0.09, 2.0, 0.09); leg.castShadow = true; g.add(leg);
    }
    const boom = new THREE.Mesh(GEO.box, crane); boom.position.set(cxx - 1.3, 2.05, cz); boom.scale.set(3.6, 0.14, 0.22); boom.castShadow = true; g.add(boom);
    // demirli balıkçı tekneleri (rıhtım önünde)
    g.add(propInstances('boat_fishing', [
      { x: x0 - 0.9, y: SEA_LEVEL_Y - 0.02, z: spec.z0 + 2.5, rot: Math.PI / 2, scale: 0.75 },
      { x: x0 - 0.9, y: SEA_LEVEL_Y - 0.02, z: spec.z1 - 3, rot: -Math.PI / 2, scale: 0.7 },
    ]));
    g.add(propInstances('boat_sail', [{ x: x0 - 1.4, y: SEA_LEVEL_Y - 0.02, z: cy + 4.5, rot: Math.PI / 2, scale: 0.9 }]));
    // 3.30 liman gemisi: rıhtımda yanaşık durur, seferde batıya açılır (konum renderer'da sim'den güncellenir)
    {
      const shipZ = cy - 3.2, shipX = x0 - 2.1;
      const ship = propMesh('ship_cargo', 5.6, shipX, SEA_LEVEL_Y - 0.03, shipZ, Math.PI / 2);
      ship.name = 'port-ship'; ship.visible = false; g.add(ship);
      const cargo = new THREE.InstancedMesh(GEO.box, mat(0xd2603a, { rough: 0.8 }), 12);
      cargo.name = 'port-quay-cargo'; cargo.count = 0; cargo.frustumCulled = false; cargo.castShadow = true; g.add(cargo);
      this.portShip = { ship, cargo, x: shipX, z: shipZ };
    }
    // iskele lambaları
    const lamps: { x: number; z: number; rot: number; scale: number }[] = [];
    for (let z = spec.z0 + 2; z < spec.z1 - 1; z += 4) lamps.push({ x: x0 + 0.5, z, rot: 0, scale: 0.55 });
    g.add(propInstances('lamp', lamps, 'near', false));
    void m;
    this.root.add(g);
    for (let k = 0; k < 6; k++) this.waterSpots.push(new THREE.Vector3(x0 - 2 - (k % 3) * 1.5, -0.02, cy - 4 + Math.floor(k / 3) * 8));
  }

  /** 3.30: liman durumu → gemi konumu ve rıhtım yığını. t: seferin 0..1 ilerlemesi. */
  updatePort(open: boolean, phase: string, t: number, quayUnits: number, x0Quay = -WEST_QUAY + 0.05) {
    const p = this.portShip; if (!p) return;
    p.ship.visible = open;
    // gidiş: 0→0.5 dışarı, dönüş: 0.5→1 içeri; ufukta (≈40 birim) görünmez olur
    const out = phase === 'docked' ? 0 : t < 0.5 ? t * 2 : (1 - t) * 2;
    const ease = out * out * (3 - 2 * out);
    p.ship.position.x = p.x - ease * 42;
    p.ship.rotation.y = phase === 'returning' || phase === 'mooring' ? -Math.PI / 2 : Math.PI / 2;
    p.ship.visible = open && ease < 0.97;
    const stacks = open ? Math.min(12, Math.ceil(quayUnits / 10)) : 0;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(0.55, 0.32, 0.55);
    for (let i = 0; i < stacks; i++) p.cargo.setMatrixAt(i, m.compose(v.set(x0Quay + 0.9 + (i % 2) * 0.62, 0.17 + Math.floor(i / 6) * 0.33, p.z - 1.2 + Math.floor(i / 2) % 3 * 0.62), q, sc));
    if (p.cargo.count !== stacks || stacks) { p.cargo.count = stacks; p.cargo.instanceMatrix.needsUpdate = true; }
  }

  /** 3.32 · Tarla tonu: 8×6 hücrelik bölge başına bir ton (olgun buğday / adaçayı / taze ekin) ve bir sıra yönü. */
  private fieldTone(x: number, y: number) {
    const h = hash2(this.map.seed ^ 0x51f, Math.floor(x / 8), Math.floor(y / 6));
    return { c: FIELD_TONES[h % FIELD_TONES.length], k: 0.97 + ((h >>> 5) % 7) * 0.01, rot: ((h >>> 3) & 1) === 1 };
  }

  setDepotStyle(style: DepotStyle, logo: T.Texture | null, sig: string) {
    this.depotStyle = style;
    this.logo = logo;
    this.styleSig = sig;
  }

  /** Binaları senkronize eder (yeni depo, yükseltme veya görünüm değişikliğinde yeniden kurar). */
  syncBuildings(buildings: Building[]): boolean {
    let changed = false;
    if (this.buildingGroups.size > buildings.length || [...this.buildingGroups.keys()].some((id) => !buildings.some((b) => b.id === id))) {
      const alive = new Set(buildings.map((b) => b.id));
      for (const [id, g] of this.buildingGroups) {
        if (alive.has(id)) continue;
        this.root.remove(g);
        disposeObject(g, false);
        this.buildingGroups.delete(id);
        this.buildingSig.delete(id);
        changed = true;
      }
    }
    for (const b of buildings) {
      const st = b.kind === 'site' ? siteStage(b) : null;
      const idn = b.builtBy ? this.identityOf?.(b) ?? '' : '';
      const sig = `${b.kind}-${lifeTier(b)}-L${b.level ?? 1}-${b.fire?.phase ?? ''}-${b.kind === 'fun' ? ((b.stock.goods ?? 0) >= 1 ? 's' : 'e') : ''}-${b.open ? 'o' : ''}-${b.capacityLevel}-${b.dockLevel}-${b.growth?.stage ?? 0}-${b.kind === 'depot' ? this.styleSig : ''}-${st ? `${st.stage}.${Math.floor(st.frac * 6)}` : ''}-${b.access.x},${b.access.y}-I${idn}-P${Math.min(6, Math.floor((b.packaging ?? 0) / 6))}-T${this.lookFor(b) ?? ''}${this.lookFor(b) === 'modern' ? this.companyColor : ''}-U${upgradeBucket(b)}-DW${b.depotWorks?.phase ?? ""}`;
      if (this.buildingSig.get(b.id) === sig) continue;
      changed = true;
      const old = this.buildingGroups.get(b.id);
      if (old) {
        this.root.remove(old);
        disposeObject(old, false);
      }
      const g = this.makeBuilding(b);
      this.buildingGroups.set(b.id, g);
      this.buildingSig.set(b.id, sig);
      this.root.add(g);
    }
    return changed;
  }

  /** v1.8: binanın mahalle kimliği (renderer verir; görsel) */
  identityOf: ((b: Building) => 'gastro' | 'tour' | null) | null = null;

  private lookFor(b: Building) {
    return b.builtBy || b.kind === 'depot' || b.kind === 'site' ? this.lookOf?.(b) ?? null : null;
  }

  /**
   * v2.0 taşıma/döndürme/yerleştirme hayaleti: binanın gerçek modeli (aynı kurucu) yarı saydam malzemeyle.
   * Dünyaya eklenmez; renderer konumlandırır. Malzemeler önbellekten saydam kopyalarla değiştirilir.
   */
  buildGhost(b: Building, ok: boolean) {
    const g = this.makeBuilding(b);
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      o.userData.pick = undefined;
      if (!m.isMesh) return;
      m.castShadow = false;
      m.receiveShadow = false;
      m.raycast = () => undefined;
      const src = m.material as THREE.Material;
      if (Array.isArray(src)) return;
      const key = ok ? 'ok' : 'bad';
      let cache = this.ghostMats.get(src);
      if (!cache) this.ghostMats.set(src, (cache = {}));
      let gm = cache[key];
      if (!gm) {
        gm = src.clone();
        gm.transparent = true;
        gm.opacity = ok ? 0.62 : 0.4;
        gm.depthWrite = false;
        if (!ok && (gm as THREE.MeshStandardMaterial).emissive) (gm as THREE.MeshStandardMaterial).emissive = new THREE.Color(0x5a0e08);
        cache[key] = gm;
      }
      m.material = gm;
      m.renderOrder = 4;
    });
    return g;
  }
  private ghostMats = new Map<THREE.Material, { ok?: THREE.Material; bad?: THREE.Material }>();

  private makeBuilding(b: Building) {
    const look = this.lookFor(b);
    let rot = 0;
    if (b.access.y < b.y) rot = Math.PI;
    else if (b.access.x < b.x) rot = -Math.PI / 2;
    else if (b.access.x >= b.x + b.w) rot = Math.PI / 2;
    const side = Math.abs(rot) === Math.PI / 2;
    const W = side ? b.h : b.w;
    const D = side ? b.w : b.h;
    let g: THREE.Group;
    switch (b.kind) {
      case 'farm': g = buildFarm(W, D); break;
      case 'processor': g = buildProcessor(W, D, b.growth?.stage ?? 0); break;
      case 'factory': g = buildFactory(W, D); break;
      case 'market': g = look === 'med' && b.builtBy ? buildMarketMed(W, D, b.growth?.stage ?? 0, lifeTier(b))
        : b.builtBy ? buildMarketFamily(familyAt(this.map, b.x, b.y), W, D, b.growth?.stage ?? 0, lifeTier(b), hashStr(b.id))
        : buildMarket(W, D, b.growth?.stage ?? 0, 2); break;
      case 'mall': g = buildMall(W, D); break;
      case 'hotel': g = buildHotel(W, D); break;
      case 'house': {
        g = look === 'med' ? buildHomeMed(W, D, b.level ?? 1, lifeTier(b), hashStr(b.id)) : buildHomeFamily(familyAt(this.map, b.x, b.y), W, D, b.level ?? 1, lifeTier(b), hashStr(b.id));
        // kademe atlarken: iskele, işçi ve malzeme (koşullar sağlandıkça dolar; tema korunur)
        if (b.upgrade) g.add(upgradeScaffold(W, D, b.upgrade.to, upgradeFrac(b)));
        if (b.fire) g.add(buildFireFx(W, D, b.fire.phase));
        break;
      }
      case 'park': g = buildParkV2(W, D, hashStr(b.id)); break;
      case 'school': g = buildSchool(W, D); break;
      case 'clinic': g = buildClinic(W, D); break;
      case 'fire': g = buildFireStation(W, D); break;
      case 'police': g = buildPolice(W, D); break;
      case 'fun': g = buildFunCenter(W, D, (b.stock.goods ?? 0) >= 1); break;
      case 'plaza': g = buildPlaza(!!b.open); break;
      case 'materials': g = buildMaterialsPlant(W, D); break;
      case 'site': {
        const st = siteStage(b);
        g = b.construction?.def === 'bridge' ? buildBridgeSite(st.stage, st.frac) : buildSite(W, D, st.stage, st.frac);
        if (look) g.add(themedSiteFinish(look, W, D, st.stage, st.frac, hashStr(b.id)));
        break;
      }
      case 'bridge': g = b.open ? buildBridgeOpen() : buildBridgeProject(); break;
      default: {
        if (look === 'modern') {
          const rm = this.rampMats.get(b.id) ?? new THREE.MeshStandardMaterial({ color: 0x3a3f45, emissive: 0xffb43a, emissiveIntensity: 0, roughness: 0.5 });
          this.rampMats.set(b.id, rm);
          g = buildDepotModern(W, D, b.capacityLevel, this.companyColor, this.logo, (b.growth?.stage ?? 0) >= 1, rm, decal);
        } else {
          this.rampMats.delete(b.id);
          // 3.24: kıyıdan başlayan şehirlerde varsayılan depo Akdeniz deposudur (ücretli "modern" görünüm aynen kalır)
          g = this.westCoast && (!this.depotStyle || this.depotStyle === facadeById('standard')) ? buildDepotMed(W, D, b.capacityLevel, (b.growth?.stage ?? 0) >= 1)
            : buildDepot(W, D, b.capacityLevel, this.depotStyle ?? DEFAULT_DEPOT, this.logo, (b.growth?.stage ?? 0) >= 1);
          depotYard(g, W, D, (this.depotStyle ?? DEFAULT_DEPOT).sign);
        }
      }
    }
    if(b.depotWorks){
      for(const side of [-1,1]){
        for(let i=0;i<4;i++){const post=new THREE.Mesh(GEO.box,mat(0x647f89));post.scale.set(.04,1.8,.04);post.position.set(side*(W/2-.1),.9,-D/2+.15+i*(D-.3)/3);g.add(post);}
        for(const y of [.6,1.3]){const rail=new THREE.Mesh(GEO.box,mat(0x58a6a8));rail.scale.set(.05,.05,D-.1);rail.position.set(side*(W/2-.1),y,0);g.add(rail);}
      }
    }
    // 3.12 müşteri zemini: iş türüne göre renkli taban (uzaktan, kalabalık içinde bir bakışta seçilir). Yalnız görsel.
    const PAD: Partial<Record<Building['kind'], number>> = {
      farm: 0xc9d36a, processor: 0xe7a65a, factory: 0x8fa3b8, materials: 0xb89a74, market: 0xe58a7a, mall: 0xb59ad6, hotel: 0x6fc2b8, depot: 0x6aa8e0,
    };
    const padCol = PAD[b.kind];
    if (padCol !== undefined && (!b.builtBy || b.kind === 'depot')) {
      const pad = new THREE.Mesh(GEO.box, mat(padCol, { rough: 0.95 }));
      pad.scale.set(W + 0.28, 0.007, D + 0.28);
      pad.position.set(0, 0.0045, 0);
      pad.receiveShadow = true;
      pad.raycast = () => undefined;
      g.add(pad);
    }
    // lojistik girişleri: ön kenarda sarı ok işaretleri (araçların yanaştığı taraf bir bakışta görünür)
    if (b.kind === 'depot' || b.kind === 'farm' || b.kind === 'processor' || b.kind === 'factory' || b.kind === 'materials' || b.kind === 'mall' || (b.kind === 'market' && !b.builtBy)) {
      for (const s of [-1, 1]) {
        const bar = new THREE.Mesh(GEO.box, mat(0xf2c14e, { rough: 0.7 }));
        bar.scale.set(0.24, 0.012, 0.05);
        bar.position.set(s * 0.08, 0.025, D / 2 - 0.1);
        bar.rotation.y = s * 0.6;
        g.add(bar);
      }
    }
    // v1.8 mahalle kimliği süsleri ve ambalaj yığını (oyuncu konutları, marketleri, eğlence merkezleri)
    if (b.builtBy && (b.kind === 'house' || b.kind === 'market' || b.kind === 'fun')) {
      const idn = this.identityOf?.(b) ?? null;
      if (idn || (b.packaging ?? 0) >= 6) g.add(identityDecor(b.kind, idn, W, D, hashStr(b.id), b.packaging ?? 0));
    }
    g = mergeStatic(g);
    // küçük modeller (köprü projesi) için parmak boyutunda görünmez seçim alanı
    if (b.kind === 'bridge' || b.construction?.def === 'bridge') {
      const hit = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ visible: false })); // çizilmez, yalnızca ışınla seçilir
      hit.scale.set(1.6, 0.6, 1.6);
      hit.position.y = 0.3;
      g.add(hit);
    }
    const wrapper = new THREE.Group();
    g.rotation.y = rot;
    wrapper.add(g);
    wrapper.position.set(b.x + b.w / 2, 0, b.y + b.h / 2);
    wrapper.userData.pick = { type: 'building', id: b.id };
    wrapper.traverse((o) => (o.userData.pick = { type: 'building', id: b.id }));
    return wrapper;
  }

  dispose() {
    disposeObject(this.root, true);
  }

  /**
   * v1.9 yerleştirilmiş dekorlar. allowed: hak kontrolü (hak yoksa paket dekoru çizilmez, kayıttaki yerleşim korunur;
   * hak geri yüklenince yeniden görünür). Kayıt dosyasına dekor eklemek tek başına hiçbir şey göstermez.
   */
  syncDecor(list: PlacedDecor[], allowed: (item: string) => boolean) {
    if (!this.decorRoot.parent) this.root.add(this.decorRoot);
    const alive = new Set<string>();
    for (const d of list) {
      if (!allowed(d.item)) continue;
      alive.add(d.id);
      const sig = `${d.item}|${d.x}|${d.y}|${d.rot}`;
      const cur = this.decorGroups.get(d.id);
      if (cur?.sig === sig) continue;
      if (cur) { this.decorRoot.remove(cur.g); disposeObject(cur.g, false); }
      const g = mergeStatic(buildDecor(d.item));
      const wrap = new THREE.Group();
      wrap.add(g);
      const big = d.item === 'med_plaza';
      wrap.position.set(d.x + (big ? 1 : 0.5), 0.01, d.y + (big ? 1 : 0.5));
      wrap.rotation.y = (d.rot * Math.PI) / 2;
      wrap.traverse((o) => (o.userData.pick = { type: 'decor', id: d.id }));
      this.decorRoot.add(wrap);
      this.decorGroups.set(d.id, { g: wrap, sig });
    }
    for (const [id, v] of this.decorGroups) if (!alive.has(id)) { this.decorRoot.remove(v.g); disposeObject(v.g, false); this.decorGroups.delete(id); }
  }

  setBuildMode(on: boolean) {
    this.lotMaterial.color.setHex(on ? 0xf6ffb0 : LOT_COLOR);
    this.lotMaterial.emissive.setHex(on ? 0x2a3510 : 0x000000);
  }
}

const LOT_COLOR = 0xffffff;

/** v2.0 konut yükseltmesi görsel kovası (yalnızca oyuncunun başlattığı yükseltmede; aşama×10 + aşama içi çeyrek). */
function upgradeBucket(b: Building): number {
  if (b.kind !== 'house' || !b.upgrade) return 0;
  const st = upgradeStage(b);
  return st.stage * 10 + Math.min(3, Math.floor(st.frac * 4));
}
function upgradeFrac(b: Building) {
  const u = b.upgrade!;
  const st = upgradeStage(b);
  return u.phase === 'work' ? 0.8 + 0.2 * st.frac : 0.8 * (u.delivered / u.required);
}

/** Kademe atlarken iskele: borular, platformlar, işçiler, malzeme paleti ve yükselen kat iskeleti. */
function upgradeScaffold(W: number, D: number, toLevel: number, frac: number) {
  const g = new THREE.Group();
  const add = (c: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, o?: Parameters<typeof mat>[1]) => {
    const m = new THREE.Mesh(GEO.box, mat(c, o));
    m.scale.set(sx, sy, sz);
    m.position.set(x, y + sy / 2, z);
    m.castShadow = true;
    g.add(m);
  };
  const H = 0.5 * toLevel + 0.1;
  const x0 = -W * 0.36, x1 = W * 0.36, zf = D * 0.2;
  for (const x of [x0, 0, x1]) add(0x9aa3a8, 0.03, H, 0.03, x, 0, zf);
  for (let f = 1; f <= toLevel; f++) {
    add(0x9aa3a8, x1 - x0, 0.025, 0.03, 0, f * 0.5, zf);
    add(0xa57b4f, x1 - x0, 0.02, 0.14, 0, f * 0.5 - 0.02, zf + 0.06); // platform tahtası
  }
  // yükselen kat iskeleti (ilerlemeye göre)
  add(0xb8b4a8, W * 0.5, Math.max(0.04, 0.45 * frac), D * 0.4, 0, 0.5 * (toLevel - 1) + 0.05, -D * 0.1);
  // işçiler canlı şantiye sisteminde (render/siteCrew.ts)
  // malzeme paleti
  add(0x9a7a50, 0.18, 0.03, 0.18, -W * 0.3, 0, D / 2 - 0.28);
  add(0xc08a55, 0.15, 0.1 * (1 - frac) + 0.03, 0.15, -W * 0.3, 0.03, D / 2 - 0.28);
  return g;
}

/**
 * Mahalle canlılığı kademesi (0–2): konutta doluluk, oyuncu marketinde hizmet düzeyi.
 * Model yalnızca kademe değişince yeniden kurulur (her karede değil).
 */
function lifeTier(b: Building): number {
  if (b.kind === 'house') {
    const r = b.residents ?? 0;
    return r >= 13 ? 2 : r >= 6 ? 1 : 0;
  }
  if (b.kind === 'market' && b.builtBy) {
    const s = b.service ?? 0;
    return s >= 0.8 ? 2 : s >= 0.3 ? 1 : 0;
  }
  return 0;
}

/**
 * Bina modelindeki statik parçaları malzemeye göre tek ağa birleştirir (çizim çağrısı azaltma).
 * Hareketli/özel parçalar ayrı kalır: 'forklift' grubu, 'chimney' (duman çıpası) ve saydam çıkartmalar (logo).
 */
export function mergeStatic(g: THREE.Group): THREE.Group {
  g.updateMatrixWorld(true);
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const out = new THREE.Group();
  const inForklift = (o: THREE.Object3D) => {
    for (let p: THREE.Object3D | null = o; p && p !== g; p = p.parent) if (p.name === 'forklift') return true;
    return false;
  };
  // forklift taşıyıcısı (forklift'in ebeveyni) olduğu gibi kopyalanır: animasyon yerel x ekseninde çalışır
  for (const child of g.children) if (child.getObjectByName('forklift')) out.add(child.clone());
  // v1.9 küçük animasyonlu parçalar (tente, çamaşır ipi) ayrı kalır; renderer 'anim-' önekiyle bulur
  const inAnim = (o: THREE.Object3D) => {
    for (let p: THREE.Object3D | null = o; p && p !== g; p = p.parent) if (p.name.startsWith('anim-')) return true;
    return false;
  };
  for (const child of g.children) if (child.name.startsWith('anim-')) { const c = child.clone(); c.userData.baseRotX = c.rotation.x; out.add(c); }
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || inForklift(m) || inAnim(m)) return;
    const material = m.material as THREE.Material;
    if (Array.isArray(m.material) || material.transparent || m.name === 'chimney') {
      const c = m.clone();
      m.matrixWorld.decompose(c.position, c.quaternion, c.scale);
      out.add(c);
      return;
    }
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    geo.applyMatrix4(m.matrixWorld);
    // Derinlik rengini statik modeller birleştirilirken koru.
    const colored = 'vertexColors' in material && material.vertexColors === true;
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv' && !(colored && k === 'color')) geo.deleteAttribute(k);
    if (colored && !geo.attributes.color) geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const list = byMat.get(material) ?? [];
    list.push(geo);
    byMat.set(material, list);
  });
  for (const [material, geos] of byMat) {
    const merged = mergeGeometries(geos, false);
    geos.forEach((x) => x.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = mesh.receiveShadow = true;
    out.add(mesh);
  }
  return out;
}

/** Kırma çatı: kare tabanlı piramit (taban y=0, tepe y=1). */
const HIP = (() => {
  const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1);
  g.rotateY(Math.PI / 4);
  g.translate(0, 0.5, 0);
  return g;
})();
/** Kafe şemsiyesi: alçak koni. */
const UMBRELLA = (() => {
  const g = new THREE.ConeGeometry(0.5, 1, 8, 1);
  g.translate(0, 0.5, 0);
  return g;
})();

const DEFAULT_DEPOT: DepotStyle = { wall: 0xd9d6cc, roof: 0x9aa3a8, sign: 0xe2b33a, door: 0x3b4146, trim: 0xe2b33a };

/**
 * GPU kaynaklarını serbest bırakır. Paylaşılan geometri/malzemeler (GEO, mat önbelleği)
 * yalnızca `all` ile, yani sahne tamamen kapatılırken temizlenir.
 */
export function disposeObject(root: THREE.Object3D, all: boolean) {
  const shared = new Set<unknown>(Object.values(GEO));
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    // 2.8: içe aktarılmış kamyon geometrisi/malzemesi araçlar arasında paylaşılır (userData.shared) ve atlanır
    if (m.geometry && (all || !shared.has(m.geometry)) && !m.geometry.userData?.shared) m.geometry.dispose();
    if (!all) return;
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mt of mats) {
      if (mt.userData?.shared) continue;
      for (const v of Object.values(mt)) if (v instanceof THREE.Texture) v.dispose();
      mt.dispose();
    }
  });
}

/** Konuma bağlı kararlı tamsayı (yalnızca görsel çeşitleme). */
/** 3.32 tarla paleti: zemin yeşiliyle (0x8db25a) uyumlu, birbirine yakın üç ton */
const FIELD_TONES = [0xd3c274, 0xb7c46e, 0x9dbd60];
function hash2(seed: number, x: number, y: number) {
  let h = (seed ^ 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (x * 374761393), 668265263) >>> 0;
  h = Math.imul(h ^ (y * 1274126177), 2246822519) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}
/** 2×2 arsa parçasının görsel kullanımı: 0 çayır, 1 çiçekli çayır, 2 çakıl, 3 geçici otopark, 4 bostan */
function lotPatch(seed: number, x: number, y: number) {
  const h = hash2(seed ^ 0x51, x >> 1, y >> 1) % 100;
  return h < 42 ? 0 : h < 60 ? 1 : h < 74 ? 2 : h < 88 ? 3 : 4;
}
const LOT_PATCH_GROUND: [number, number][] = [
  [0xa9c27c, 0xb3c785],
  [0x9fc06e, 0xa8c476],
  [0xc8b993, 0xc1b28a],
  [0x8f9496, 0x979c9e],
  [0x9a7a56, 0xa38260],
];

/** 3.30: düşük kalite batı denizi: kıyıdan açığa sığ turkuaz → derin mavi (köşe renkleri, gölgelendirici yok). */
function liteSeaGeometry(W: number, H: number) {
  const g = new THREE.PlaneGeometry(W, H, 24, 1), pos = g.getAttribute('position'), col = new Float32Array(pos.count * 3);
  const shallow = new THREE.Color(0x3fc4c9), mid = new THREE.Color(0x1f8fb8), deep = new THREE.Color(0x0f5a8c), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const d = (pos.getX(i) + W / 2) / W; // 0 = kıyı tarafı, 1 = açık deniz
    if (d < 0.06) c.copy(shallow).lerp(mid, d / 0.06); else c.copy(mid).lerp(deep, Math.min(1, (d - 0.06) / 0.4));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
