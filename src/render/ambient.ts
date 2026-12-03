import { CAR_MODELS, CAR_LENGTH_RATIO, carGeometry, carMaterial, type CarModel } from './importedCars';
import * as THREE from 'three';
import type { Building, MapData } from '../sim/types';
import { GEO } from './models';
import { randomLook, type FigurePose } from './figures';
import { WalkerBatch } from './walkers';

/**
 * Şehir hayatı — YALNIZCA GÖRSEL. Simülasyona bağlı değildir:
 * sivil araçlar, yayalar ve baca dumanı teslimat sürelerini, yolları veya sözleşmeleri etkilemez.
 * Sivil trafik lojistik araçlardan küçük ve soluk renklidir; lojistik araçları ayrıca seçilebilir.
 *
 * Bütçe: kalite profiline göre üst sınır (bkz. AmbientLimits). Tüm hareketli öğeler instancing ile
 * birkaç çizim çağrısında çizilir; yayalar uzak zoomda gizlenir ve güncellenmez.
 */
export interface AmbientLimits {
  cars: number;
  peds: number;
  smoke: number;
}

/** v2.0 mahalle yayası: oyuncunun binaları arasında kaldırımdan yürür (yalnızca görsel). */
interface Trip {
  slot: number;
  home: string;
  dest: string;
  destKind: string;
  pts: { x: number; z: number }[];
  st: 'out' | 'stay' | 'back' | 'home' | 'park' | 'fade';
  t: number;
  stay: number;
  x: number; z: number; heading: number; phase: number; speed: number; scale: number;
  visible: boolean;
}
/** Renderer'ın verdiği mahalle bilgisi (oyuncu binaları) */
export interface DistrictBuilding { id: string; kind: Building['kind']; x: number; y: number; w: number; h: number; access: { x: number; y: number }; residents: number; open: boolean }
export interface PedInfo { kind: 'city' | 'district'; home?: string; dest?: string; destKind?: string; going?: 'out' | 'back' | 'park' }

interface Dir { dx: number; dy: number }
interface Car {
  x: number; y: number; // bulunduğu yol hücresi
  din: Dir; dout: Dir;
  t: number;
  speed: number;
  pause: number;
  van: boolean;
  model: CarModel; slot: number;
  px: number; pz: number; heading: number;
}
interface Ped { ring: number; s: number; speed: number; dir: 1 | -1; pause: number; px: number; pz: number; heading: number; phase: number }
interface Ring { x0: number; y0: number; x1: number; y1: number; len: number }
interface Puff { src: number; age: number; life: number; x: number; y: number; z: number; vx: number; vz: number }

const LANE = 0.2;
/** Asfalt üst yüzeyi (worldRenderer: asfalt kutusu y=0.03, kalınlık 0.02) ve park alanlarıyla aynı binek araç boyu. */
export const ROAD_TOP = 0.04;
export const TRAFFIC_CAR_LENGTH = 0.42;
const DIRS: Dir[] = [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }];
const SIDEWALK = 0.4;
/** Mahalle yayaları: binaların türüne göre gidilecek yer ağırlığı */
const DEST_W: Partial<Record<Building['kind'], number>> = { market: 3, park: 3, school: 1.2, fun: 2, clinic: 0.6, house: 1, plaza: 1.5 };

export class AmbientLife {
  root = new THREE.Group();
  private cars: Car[] = [];
  private peds: Ped[] = [];
  private rings: Ring[] = [];
  private puffs: Puff[] = [];
  private smokeSources: THREE.Vector3[] = [];
  private entrances: { x: number; y: number; din: Dir }[] = [];
  private shopTiles = new Set<number>();
  private traffic = new Map<CarModel, THREE.InstancedMesh>();
  private roads: { x: number; y: number }[] = [];
  /** 3.4: kamera odağı (dünya x,z). Trafik bütçesi küçük (mobilde 5 araç); oyuncunun baktığı yerden çok uzaklaşan
   *  araç, görüş alanının kenarındaki bir yol hücresinden yeniden girer. Böylece aynı bütçeyle şehir boş görünmez. */
  private focus: { x: number; z: number; r: number } | null = null;
  /** r: ekranın yerde kapladığı alanın yarıçapı (dünya birimi). */
  setFocus(x: number, z: number, r: number) { if (this.focus) { this.focus.x = x; this.focus.z = z; this.focus.r = r; } else this.focus = { x, z, r }; }
  /** Odak etrafında, ekranın hemen dışında rastgele bir yol hücresi (bulunamazsa null). */
  private respawnNear(c: Car, r: number) {
    const f = this.focus!;
    for (let k = 0; k < 24; k++) {
      const t = this.roads[Math.floor(this.rnd() * this.roads.length)];
      const d = Math.hypot(t.x + 0.5 - f.x, t.y + 0.5 - f.z);
      if (d < r * 0.55 || d > r) continue;
      const opts = DIRS.filter((dd) => this.road(t.x - dd.dx, t.y - dd.dy) || this.road(t.x + dd.dx, t.y + dd.dy));
      if (!opts.length) continue;
      c.x = t.x; c.y = t.y; c.din = opts[Math.floor(this.rnd() * opts.length)]; c.t = 0;
      c.dout = this.chooseOut(c.x, c.y, c.din);
      return true;
    }
    return false;
  }
  /** 3.4: gerçek karakter modelleri (Kenney Mini Characters) ve kendi yürüme animasyonları — walkers.ts */
  private figs: WalkerBatch;
  private trips: Trip[] = [];
  private tripCap: number;
  private district: DistrictBuilding[] = [];
  private districtById = new Map<string, DistrictBuilding>();
  private pathCache = new Map<string, { x: number; y: number }[] | null>();
  private wantTrips = 0;
  private spawnTimer = 0;
  private pose: FigurePose = { x: 0, y: 0, z: 0, heading: 0, phase: 0, walking: false, arms: 'swing', scale: 1, carry: false };
  /** Son karede görünen yaya sayısı (test/rapor için) */
  visiblePeds = 0;
  private smoke: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private Y = new THREE.Vector3(0, 1, 0);
  private rnd: () => number;
  enabled = true;
  private carDemand = Infinity;
  setCarDemand(n: number) { this.carDemand = Math.max(0, Math.floor(n)); }
  get visibleCars() { return Math.min(this.cars.length, this.carDemand); }

  constructor(private map: MapData, private limits: AmbientLimits, seed: number, private localRoads?: Set<number>) {
    let st = (seed ^ 0xa11ce) >>> 0;
    this.rnd = () => {
      st = (st + 0x6d2b79f5) >>> 0;
      let t = Math.imul(st ^ (st >>> 15), st | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    // yol ağı: şehre giriş noktaları (harita kenarındaki yol hücreleri)
    const n = map.size;
    for (let i = 0; i < n; i++) {
      if (this.road(i, 0)) this.entrances.push({ x: i, y: 0, din: { dx: 0, dy: 1 } });
      if (this.road(i, n - 1)) this.entrances.push({ x: i, y: n - 1, din: { dx: 0, dy: -1 } });
      if (this.road(0, i)) this.entrances.push({ x: 0, y: i, din: { dx: 1, dy: 0 } });
      if (this.road(n - 1, i)) this.entrances.push({ x: n - 1, y: i, din: { dx: -1, dy: 0 } });
    }
    // ticaret bloklarına komşu yol hücreleri: teslimat kamyonetleri burada kısa süre durur
    for (const b of map.blocks) {
      if (b.style !== 'downtown') continue;
      for (let x = b.x0; x <= b.x1; x++) { this.shopTiles.add((b.y0 - 1) * n + x); this.shopTiles.add((b.y1 + 1) * n + x); }
      for (let y = b.y0; y <= b.y1; y++) { this.shopTiles.add(y * n + b.x0 - 1); this.shopTiles.add(y * n + b.x1 + 1); }
    }

    // sivil araçlar
    const roads: { x: number; y: number }[] = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (this.road(x, y)) roads.push({ x, y });
    this.roads = roads;
    const carN = roads.length ? limits.cars : 0;
    const counts = Object.fromEntries(CAR_MODELS.map((m) => [m, 0])) as Record<CarModel, number>;
    for (let i = 0; i < carN; i++) {
      const r = roads[Math.floor(this.rnd() * roads.length)];
      const opts = DIRS.filter((d) => this.road(r.x - d.dx, r.y - d.dy) || this.road(r.x + d.dx, r.y + d.dy));
      const din = opts[Math.floor(this.rnd() * opts.length)] ?? DIRS[0];
      const van = this.rnd() < 0.25;
      const model = CAR_MODELS[i % CAR_MODELS.length];
      const car: Car = { model, slot: counts[model]++, x: r.x, y: r.y, din, dout: din, t: this.rnd(), speed: 0.9 + this.rnd() * 0.5, pause: 0, van, px: 0, pz: 0, heading: 0 };
      car.dout = this.chooseOut(car.x, car.y, din);
      this.cars.push(car);
    }
    for (const model of CAR_MODELS) {
      if (!counts[model]) continue;
      // Shared baked models; the far LOD keeps moving traffic within mobile budgets.
      const mesh = new THREE.InstancedMesh(carGeometry(model, 'far'), carMaterial(), counts[model]);
      mesh.name = `traffic-${model}`;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = true; mesh.receiveShadow = true;
      // Instances move across the map: never retain a stale first-frame bounding sphere.
      mesh.frustumCulled = false;
      this.traffic.set(model, mesh);
      this.root.add(mesh);
    }

    // yayalar: blok kaldırım halkaları (şehir) + mahalle yolculukları (oyuncu binaları arasında)
    for (const b of map.blocks) {
      if (b.style === 'farm') continue;
      const x0 = b.x0 + 0.1, y0 = b.y0 + 0.1, x1 = b.x1 + 0.9, y1 = b.y1 + 0.9;
      this.rings.push({ x0, y0, x1, y1, len: 2 * (x1 - x0 + y1 - y0) });
    }
    const pedN = map.layout === 6 ? 0 : this.rings.length ? limits.peds : 0;
    this.tripCap = Math.max(4, Math.round(limits.peds * 0.8));
    this.figs = new WalkerBatch(pedN + this.tripCap, limits.peds >= 24 ? 'high' : 'low');
    for (let i = 0; i < pedN; i++) {
      const ring = Math.floor(this.rnd() * this.rings.length);
      this.peds.push({ ring, s: this.rnd() * this.rings[ring].len, speed: 0.2 + this.rnd() * 0.16, dir: this.rnd() < 0.5 ? 1 : -1, pause: 0, px: 0, pz: 0, heading: 0, phase: this.rnd() * 6 });
    }
    for (let i = 0; i < pedN + this.tripCap; i++) this.figs.setLook(i, randomLook(this.rnd));
    this.figs.setCount(pedN + this.tripCap);

    // baca dumanı (sınırlı)
    this.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: 0xd9dcdd, roughness: 1, transparent: true, opacity: 0.75, depthWrite: false }), Math.max(1, limits.smoke));
    this.smoke.count = 0;

    this.root.add(this.figs.root, this.smoke);
    this.update(0, 0, 20);
  }

  /** Baca kaynakları (dünya konumu): bina modellerindeki 'chimney' adlı parçalardan. */
  setSmokeSources(points: THREE.Vector3[]) {
    this.smokeSources = points.slice(0, 3);
  }

  private road(x: number, y: number) {
    const n = this.map.size;
    return x >= 0 && y >= 0 && x < n && y < n && this.map.tiles[y * n + x] === 'road' && (!this.localRoads || this.localRoads.has(y * n + x));
  }

  private chooseOut(x: number, y: number, din: Dir): Dir {
    const opts = DIRS.filter((d) => !(d.dx === -din.dx && d.dy === -din.dy) && this.road(x + d.dx, y + d.dy));
    if (!opts.length) return { dx: -din.dx, dy: -din.dy };
    // düz gitmeyi biraz daha sık seç
    const straight = opts.find((d) => d.dx === din.dx && d.dy === din.dy);
    if (straight && this.rnd() < 0.55) return straight;
    return opts[Math.floor(this.rnd() * opts.length)];
  }

  /** Hücre içindeki eğri: girişten çıkışa, sağ şeritte; dönüşlerde yumuşak. */
  private curve(c: Car, t: number, out: { x: number; z: number; h: number }) {
    const cx = c.x + 0.5, cz = c.y + 0.5;
    const rx = (d: Dir) => -d.dy * LANE, rz = (d: Dir) => d.dx * LANE;
    const ex = cx - c.din.dx * 0.5 + rx(c.din), ez = cz - c.din.dy * 0.5 + rz(c.din);
    const xx = cx + c.dout.dx * 0.5 + rx(c.dout), xz = cz + c.dout.dy * 0.5 + rz(c.dout);
    const uturn = c.din.dx === -c.dout.dx && c.din.dy === -c.dout.dy;
    const same = c.din.dx === c.dout.dx && c.din.dy === c.dout.dy;
    const kx = same ? (ex + xx) / 2 : uturn ? cx + c.din.dx * 0.2 : cx + rx(c.din) + rx(c.dout);
    const kz = same ? (ez + xz) / 2 : uturn ? cz + c.din.dy * 0.2 : cz + rz(c.din) + rz(c.dout);
    const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, d = t * t;
    out.x = a * ex + b * kx + d * xx;
    out.z = a * ez + b * kz + d * xz;
    const dx = 2 * (1 - t) * (kx - ex) + 2 * t * (xx - kx);
    const dz = 2 * (1 - t) * (kz - ez) + 2 * t * (xz - kz);
    out.h = Math.atan2(dz, dx);
  }

  update(dt: number, rate: number, camZoom: number) {
    if (!this.enabled) {
      this.root.visible = false;
      return;
    }
    this.root.visible = true;
    const step = dt * rate;
    const tmp = { x: 0, z: 0, h: 0 };
    // ---- araçlar
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (i >= this.carDemand) {
        this.m.makeScale(0, 0, 0);
        this.traffic.get(c.model)!.setMatrixAt(c.slot, this.m);
        continue;
      }
      if (step > 0) {
        if (c.pause > 0) c.pause -= step;
        else {
          // öndeki araca yaklaşınca yavaşla (çarpışma yok, basit takip)
          let free = 1;
          for (let oi = 0; oi < this.visibleCars; oi++) {
            const o = this.cars[oi];
            if (o === c) continue;
            const ddx = o.px - c.px, ddz = o.pz - c.pz;
            const ahead = ddx * Math.cos(c.heading) + ddz * Math.sin(c.heading);
            const side = Math.abs(-ddx * Math.sin(c.heading) + ddz * Math.cos(c.heading));
            if (ahead > 0 && ahead < 0.84 && side < 0.18) free = Math.min(free, (ahead - TRAFFIC_CAR_LENGTH * 1.25) / 0.3);
          }
          c.t += Math.max(0, free) * c.speed * step;
          // teslimat kamyoneti dükkân önünde kısa süre durur
          if (c.van && c.pause <= 0 && c.t > 0.5 && c.t - c.speed * step <= 0.5 && this.shopTiles.has(c.y * this.map.size + c.x) && c.din.dx === c.dout.dx && c.din.dy === c.dout.dy && this.rnd() < 0.5) c.pause = 2.5 + this.rnd() * 2.5;
          while (c.t >= 1) {
            c.t -= 1;
            const nx = c.x + c.dout.dx, ny = c.y + c.dout.dy;
            if (!this.road(nx, ny)) {
              // şehirden çıktı: başka bir girişten yeniden gelir
              const e = this.entrances[Math.floor(this.rnd() * this.entrances.length)];
              if (!e) break;
              c.x = e.x; c.y = e.y; c.din = e.din;
            } else {
              c.x = nx; c.y = ny; c.din = c.dout;
            }
            c.dout = this.chooseOut(c.x, c.y, c.din);
            // görüş alanından çok uzaklaştıysa kenardan yeniden gir
            if (this.focus) {
              const r = Math.max(10, this.focus.r * 1.1);
              if (Math.hypot(c.x + 0.5 - this.focus.x, c.y + 0.5 - this.focus.z) > r + 3 && this.respawnNear(c, r)) break;
            }
          }
        }
      }
      this.curve(c, Math.min(1, c.t), tmp);
      c.px = tmp.x; c.pz = tmp.z; c.heading = tmp.h;
      const length = TRAFFIC_CAR_LENGTH * CAR_LENGTH_RATIO[c.model];
      this.q.setFromAxisAngle(this.Y, -c.heading);
      this.m.compose(this.p.set(c.px, ROAD_TOP, c.pz), this.q, this.s.setScalar(length));
      this.traffic.get(c.model)!.setMatrixAt(c.slot, this.m);
    }
    for (const mesh of this.traffic.values()) mesh.instanceMatrix.needsUpdate = true;

    // ---- yayalar: uzaklaştıkça kademeli seyrelir (yakınlık eşiğinde hepsi birden kaybolmaz); çok uzakta gizli
    const frac = camZoom <= 13 ? 1 : camZoom >= 30 ? 0 : camZoom >= 26 ? 0.2 * (30 - camZoom) / 4 : 1 - ((camZoom - 13) / 13) * 0.8;
    this.figs.root.visible = frac > 0;
    let shown = 0;
    if (frac > 0) {
      const pose = this.pose;
      const ringShow = Math.ceil(this.peds.length * frac);
      for (let i = 0; i < this.peds.length; i++) {
        const pd = this.peds[i];
        const r = this.rings[pd.ring];
        if (step > 0) {
          if (pd.pause > 0) pd.pause -= step;
          else {
            pd.s = (pd.s + pd.dir * pd.speed * step + r.len) % r.len;
            pd.phase += step * 10 * (0.8 + pd.speed);
            if (this.rnd() < 0.002 * step * 60) pd.pause = 1 + this.rnd() * 3;
          }
        }
        const w = r.x1 - r.x0, h = r.y1 - r.y0;
        let s2 = pd.s, x: number, z: number, hd: number;
        if (s2 < w) { x = r.x0 + s2; z = r.y0; hd = 0; }
        else if ((s2 -= w) < h) { x = r.x1; z = r.y0 + s2; hd = Math.PI / 2; }
        else if ((s2 -= h) < w) { x = r.x1 - s2; z = r.y1; hd = Math.PI; }
        else { s2 -= w; x = r.x0; z = r.y1 - s2; hd = -Math.PI / 2; }
        if (pd.dir < 0) hd += Math.PI;
        pd.px = x; pd.pz = z; pd.heading = hd;
        pose.x = x; pose.y = 0; pose.z = z; pose.heading = hd; pose.phase = pd.phase; pose.walking = pd.pause <= 0 && step > 0;
        pose.arms = pose.walking ? 'swing' : 'idle'; pose.carry = false;
        pose.scale = i < ringShow ? 1 : 0;
        if (i < ringShow) shown++;
        this.figs.setPose(i, pose);
      }
      shown += this.updateTrips(step, frac);
      this.figs.commit();
    } else if (step > 0) this.updateTrips(step, 0);
    this.visiblePeds = shown;

    // ---- baca dumanı: yavaş yükselen, büyüyüp kaybolan küçük bulutlar
    const cap = this.limits.smoke;
    if (cap > 0 && this.smokeSources.length) {
      if (step > 0) {
        for (const p of this.puffs) {
          p.age += step;
          p.y += step * 0.35;
          p.x += p.vx * step;
          p.z += p.vz * step;
        }
        this.puffs = this.puffs.filter((p) => p.age < p.life);
        const want = cap;
        if (this.puffs.length < want && this.rnd() < step * 2.2) {
          const src = Math.floor(this.rnd() * this.smokeSources.length);
          const o = this.smokeSources[src];
          this.puffs.push({ src, age: 0, life: 3 + this.rnd() * 1.5, x: o.x, y: o.y, z: o.z, vx: 0.08 + this.rnd() * 0.05, vz: -0.04 + this.rnd() * 0.08 });
        }
      }
      this.puffs.forEach((p, i) => {
        const k = p.age / p.life;
        const sc = 0.12 + k * 0.35;
        const fade = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85; // görünmez olurken küçülür
        this.m.compose(this.p.set(p.x, p.y, p.z), this.q.identity(), this.s.setScalar(sc * Math.max(0.05, fade)));
        this.smoke.setMatrixAt(i, this.m);
      });
      this.smoke.count = this.puffs.length;
      this.smoke.instanceMatrix.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------------ v2.0 mahalle yolculukları

  /** Oyuncu binaları değişti (renderer bina eşitlemesinden sonra çağırır). Yollar değişirse AmbientLife yeniden kurulur. */
  setDistrict(list: DistrictBuilding[]) {
    const sig = list.map((b) => `${b.id}:${b.x},${b.y},${b.access.x},${b.access.y},${b.open ? 1 : 0}`).join('|');
    if (sig !== this.districtSig) { this.pathCache.clear(); this.districtSig = sig; }
    this.district = list;
    this.districtById = new Map(list.map((b) => [b.id, b]));
    const pop = list.reduce((a, b) => a + (b.kind === 'house' ? b.residents : 0), 0);
    this.wantTrips = Math.min(this.tripCap, Math.round(pop / 5));
    // kaldırılan binalara giden/gelen yolcular güvenle kaybolur (duvar/su içinden yürümez)
    for (const t of this.trips) if (!this.districtById.has(t.home) || (!this.districtById.has(t.dest) && t.st !== 'back' && t.st !== 'home')) {
      if (t.st === 'stay' || t.st === 'home' || t.st === 'park') t.st = 'fade';
      else t.st = 'fade';
    }
  }
  private districtSig = '';

  /** Yaya bilgisi (dokunma): kişisel ihtiyaç simülasyonu yoktur — yalnızca yön ve mahalle bilgisi. */
  pedInfo(instance: number): PedInfo | null {
    if (instance < this.peds.length) return { kind: 'city' };
    const t = this.trips.find((x) => x.slot === instance);
    if (!t || !t.visible) return null;
    return { kind: 'district', home: t.home, dest: t.dest, destKind: t.destKind, going: t.st === 'back' ? 'back' : t.st === 'park' ? 'park' : 'out' };
  }
  pedPos(slot: number) {
    if (slot < this.peds.length) return { x: this.peds[slot].px, z: this.peds[slot].pz };
    const t = this.trips.find((x) => x.slot === slot);
    return t ? { x: t.x, z: t.z } : null;
  }
  /** Ekran noktasına en yakın görünür yaya (yuva numarası) — yalnızca yakın zoomda */
  pedNear(sx: number, sy: number, project: (x: number, y: number, z: number) => { x: number; y: number }, radius: number): number | null {
    if (!this.figs.root.visible) return null;
    let best: number | null = null, bd = radius;
    const test = (slot: number, x: number, z: number) => {
      const p = project(x, 0.14, z);
      const d = Math.hypot(p.x - sx, p.y - sy);
      if (d < bd) { bd = d; best = slot; }
    };
    for (const t of this.trips) if (t.visible && t.scale > 0.5) test(t.slot, t.x, t.z);
    if (best !== null) return best;
    this.peds.forEach((pd, i) => test(i, pd.px, pd.pz));
    return best;
  }
  get pickMesh() {
    return this.figs.pickMesh;
  }
  /** Mahalle yayası sayısı (görünen/hedef) — test ve rapor için */
  get tripStats() {
    return { want: this.wantTrips, active: this.trips.length, walking: this.trips.filter((t) => t.visible).length };
  }
  /** Yolculuk noktalarının hepsi kaldırım/yol/kapı hattında mı (test) */
  tripPointsOnRoads() {
    const n = this.map.size;
    let bad = 0;
    for (const t of this.trips) for (const p of t.pts) {
      const tx = Math.floor(p.x), ty = Math.floor(p.z);
      const tile = tx >= 0 && ty >= 0 && tx < n && ty < n ? this.map.tiles[ty * n + tx] : 'water';
      const inBld = this.district.some((b) => p.x > b.x + 0.02 && p.x < b.x + b.w - 0.02 && p.z > b.y + 0.02 && p.z < b.y + b.h - 0.02);
      if (tile === 'water' || (tile !== 'road' && !inBld && !this.nearDoor(p))) bad++;
    }
    return bad;
  }
  private nearDoor(p: { x: number; z: number }) {
    return this.district.some((b) => Math.hypot(p.x - (b.access.x + 0.5), p.z - (b.access.y + 0.5)) < 0.75);
  }

  private bfs(a: { x: number; y: number }, b: { x: number; y: number }) {
    const key = `${a.x},${a.y}|${b.x},${b.y}`;
    if (this.pathCache.has(key)) return this.pathCache.get(key)!;
    const n = this.map.size;
    let out: { x: number; y: number }[] | null = null;
    if (this.road(a.x, a.y) && this.road(b.x, b.y)) {
      const prev = new Map<number, number>();
      const start = a.y * n + a.x, goal = b.y * n + b.x;
      prev.set(start, -1);
      const q = [start];
      while (q.length && prev.size < 1600) {
        const c = q.shift()!;
        if (c === goal) break;
        const cx = c % n, cy = (c / n) | 0;
        for (const d of DIRS) {
          const nx = cx + d.dx, ny = cy + d.dy, k = ny * n + nx;
          if (!prev.has(k) && this.road(nx, ny)) { prev.set(k, c); q.push(k); }
        }
      }
      if (prev.has(goal)) {
        out = [];
        for (let c = goal; c !== -1; c = prev.get(c)!) out.push({ x: c % n, y: (c / n) | 0 });
        out.reverse();
        if (out.length > 60) out = null; // mahalle dışı uzun yolculuk yok
      }
    }
    this.pathCache.set(key, out);
    return out;
  }

  /** Kapı → kaldırım → (yol hücreleri boyunca, sabit kaldırım tarafı; kavşakta karşıya geçiş) → kaldırım → kapı */
  private tripPoints(from: DistrictBuilding, to: DistrictBuilding) {
    const tiles = this.bfs(from.access, to.access);
    if (!tiles) return null;
    const out = (b: DistrictBuilding) => {
      const a = b.access;
      if (a.y >= b.y + b.h) return { x: 0, y: 1 };
      if (a.y < b.y) return { x: 0, y: -1 };
      if (a.x < b.x) return { x: -1, y: 0 };
      return { x: 1, y: 0 };
    };
    const e0 = out(from), e1 = out(to);
    const door = (b: DistrictBuilding, e: { x: number; y: number }) => ({ x: b.access.x + 0.5 - e.x * 0.5, z: b.access.y + 0.5 - e.y * 0.5 });
    const pts: { x: number; z: number }[] = [door(from, e0)];
    const R = (d: { x: number; y: number }) => ({ x: -d.y, y: d.x });
    let side = 1;
    if (tiles.length >= 2) {
      const d0 = { x: tiles[1].x - tiles[0].x, y: tiles[1].y - tiles[0].y };
      const r = R(d0);
      side = r.x * -e0.x + r.y * -e0.y < 0 ? -1 : 1;
    }
    // binanın önündeki kaldırım
    pts.push({ x: tiles[0].x + 0.5 - e0.x * SIDEWALK, z: tiles[0].y + 0.5 - e0.y * SIDEWALK });
    for (let i = 0; i + 1 < tiles.length; i++) {
      const d = { x: tiles[i + 1].x - tiles[i].x, y: tiles[i + 1].y - tiles[i].y };
      const r = R(d);
      pts.push({ x: tiles[i].x + 0.5 + r.x * SIDEWALK * side, z: tiles[i].y + 0.5 + r.y * SIDEWALK * side });
      pts.push({ x: tiles[i + 1].x + 0.5 + r.x * SIDEWALK * side, z: tiles[i + 1].y + 0.5 + r.y * SIDEWALK * side });
    }
    const last = tiles[tiles.length - 1];
    pts.push({ x: last.x + 0.5 - e1.x * SIDEWALK, z: last.y + 0.5 - e1.y * SIDEWALK });
    pts.push(door(to, e1));
    // ardışık aynı noktaları ayıkla
    return pts.filter((p, i) => i === 0 || Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) > 0.01);
  }

  private newTrip(slot: number): Trip | null {
    const homes = this.district.filter((b) => b.kind === 'house' && b.residents >= 1);
    if (!homes.length) return null;
    // nüfusa göre ağırlıklı ev seçimi
    let tot = homes.reduce((a, h) => a + h.residents, 0), r = this.rnd() * tot;
    let home = homes[0];
    for (const h of homes) { r -= h.residents; if (r <= 0) { home = h; break; } }
    const dests = this.district.filter((b) => b.id !== home.id && (DEST_W[b.kind] ?? 0) > 0 && (b.kind !== 'plaza' || b.open));
    if (!dests.length) return null;
    tot = dests.reduce((a, d) => a + (DEST_W[d.kind] ?? 0) / (1 + Math.hypot(d.x - home.x, d.y - home.y) * 0.08), 0);
    r = this.rnd() * tot;
    let dest = dests[0];
    for (const d of dests) { r -= (DEST_W[d.kind] ?? 0) / (1 + Math.hypot(d.x - home.x, d.y - home.y) * 0.08); if (r <= 0) { dest = d; break; } }
    const pts = this.tripPoints(home, dest);
    if (!pts) return null;
    return { slot, home: home.id, dest: dest.id, destKind: dest.kind, pts, st: 'out', t: 0, stay: 0, x: pts[0].x, z: pts[0].z, heading: 0, phase: this.rnd() * 6, speed: 0.2 + this.rnd() * 0.12, scale: 0, visible: true };
  }

  private walkTrip(t: Trip, step: number) {
    let left = t.speed * step;
    while (left > 0 && t.pts.length) {
      const p = t.pts[0];
      const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz);
      if (d < 1e-4) { t.pts.shift(); continue; }
      t.heading = Math.atan2(dz, dx);
      const mv = Math.min(d, left);
      t.x += (dx / d) * mv; t.z += (dz / d) * mv;
      left -= mv;
      if (mv >= d) t.pts.shift();
    }
    t.phase += step * 10 * (0.8 + t.speed);
    return t.pts.length === 0;
  }

  /** Mahalle yolculuklarını ilerletir ve çizer; görünen sayı döner. */
  private updateTrips(step: number, frac: number) {
    const base = this.peds.length;
    if (step > 0) {
      // yeni yolcu: hedef sayıya göre yavaş yavaş (hepsi aynı anda kapıdan çıkmaz)
      this.spawnTimer -= step;
      if (this.spawnTimer <= 0 && this.trips.length < this.wantTrips) {
        this.spawnTimer = 0.8 + this.rnd() * 1.4;
        const used = new Set(this.trips.map((t) => t.slot));
        let slot = -1;
        for (let i = 0; i < this.tripCap; i++) if (!used.has(base + i)) { slot = base + i; break; }
        if (slot >= 0) { const t = this.newTrip(slot); if (t) this.trips.push(t); }
      }
      for (const t of this.trips) {
        t.t += step;
        switch (t.st) {
          case 'out':
          case 'back':
            t.scale = Math.min(1, t.scale + step * 3);
            if (this.walkTrip(t, step)) {
              const d = this.districtById.get(t.st === 'out' ? t.dest : t.home);
              if (!d) { t.st = 'fade'; break; }
              if (t.st === 'out' && t.destKind === 'park') {
                // parkın içinde bir noktaya yürü, biraz dinlen
                t.st = 'park'; t.stay = 5 + this.rnd() * 7; t.t = 0;
                t.pts = [{ x: d.x + 0.35 + this.rnd() * (d.w - 0.7), z: d.y + 0.35 + this.rnd() * (d.h - 0.7) }];
              } else { t.st = t.st === 'out' ? 'stay' : 'home'; t.stay = t.st === 'stay' ? 4 + this.rnd() * 8 : 6 + this.rnd() * 14; t.t = 0; t.scale = 0; }
            }
            break;
          case 'park':
            if (t.pts.length) this.walkTrip(t, step);
            else if (t.t > t.stay) {
              const home = this.districtById.get(t.home), d = this.districtById.get(t.dest);
              const back = home && d ? this.tripPoints(d, home) : null;
              if (!back) { t.st = 'fade'; break; }
              back[0] = { x: t.x, z: t.z }; // parktaki yerden kapıya
              t.pts = back; t.st = 'back'; t.t = 0;
            }
            break;
          case 'stay':
            if (t.t > t.stay) {
              const home = this.districtById.get(t.home), d = this.districtById.get(t.dest);
              const back = home && d ? this.tripPoints(d, home) : null;
              if (!back) { t.st = 'fade'; break; }
              t.pts = back; t.x = back[0].x; t.z = back[0].z; t.st = 'back'; t.t = 0;
            }
            break;
          case 'home':
            if (t.t > t.stay) {
              if (this.trips.length > this.wantTrips) { t.st = 'fade'; t.scale = 0; break; }
              const nt = this.newTrip(t.slot);
              if (nt) Object.assign(t, nt); else t.t = 0;
            }
            break;
          case 'fade':
            t.scale -= step * 2.5;
            break;
        }
        t.visible = t.st === 'out' || t.st === 'back' || t.st === 'park' || (t.st === 'fade' && t.scale > 0);
      }
      this.trips = this.trips.filter((t) => !(t.st === 'fade' && t.scale <= 0));
    }
    const pose = this.pose;
    const show = Math.ceil(this.tripCap * frac);
    let shown = 0;
    const used = new Set<number>();
    for (const t of this.trips) {
      used.add(t.slot);
      const on = t.visible && t.slot - base < show;
      pose.x = t.x; pose.y = 0.012; pose.z = t.z; pose.heading = t.heading; pose.phase = t.phase;
      pose.walking = step > 0 && t.pts.length > 0 && t.st !== 'fade';
      pose.arms = pose.walking ? 'swing' : 'idle'; pose.carry = false;
      pose.scale = on ? Math.max(0, Math.min(1, t.scale)) : 0;
      if (on) shown++;
      this.figs.setPose(t.slot, pose);
    }
    for (let i = 0; i < this.tripCap; i++) if (!used.has(base + i)) { pose.scale = 0; this.figs.setPose(base + i, pose); }
    return shown;
  }

  dispose() {
    for (const mesh of this.traffic.values()) mesh.dispose();
    this.figs.dispose();
    this.root.traverse((o) => {
      const mm = o as THREE.Mesh;
      if (mm.geometry && mm.geometry !== GEO.box && mm.geometry !== GEO.cyl6 && !mm.geometry.userData.shared) mm.geometry.dispose();
    });
  }
}
