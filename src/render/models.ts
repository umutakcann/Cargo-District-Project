import { detailedVehicle, softPart } from './vehicleDetail';
import { importedTruck, truckBounds, TRUCK_SCALE, type TruckLod } from './importedTruck';
import { carMesh, type CarModel } from './importedCars';
import { propMesh, propGeometry, propMaterial, propSize, type PropModel } from './importedProps';
import * as THREE from 'three';
import type { VehicleTypeId } from '../config/balance';

// ---------------------------------------------------------------- paylaşılan kaynaklar

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: number, opts: { rough?: number; metal?: number; emissive?: number } = {}) {
  const key = `${color}-${opts.rough ?? 0.85}-${opts.metal ?? 0}-${opts.emissive ?? 0}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: opts.rough ?? 0.85,
      metalness: opts.metal ?? 0,
      emissive: opts.emissive ?? 0x000000,
      flatShading: true,
    });
    matCache.set(key, m);
    if (opts.emissive) {
      GLOW.mats.add(m);
      m.emissiveIntensity = 1 + GLOW.night * 2.2;
    }
  }
  return m;
}

/**
 * Gece aydınlatması (yalnızca görsel): ışık yayan malzemeler (yanan pencere, lamba, tabela, ikaz ışığı) gece daha
 * parlak yanar; cephe dokularındaki pencereler ayrı bir ışık haritasıyla gece yanar, gündüz sönüktür.
 * Değer, oyun saatinden türetilen 0..1 gece düzeyidir; simülasyonu etkilemez.
 */
export const GLOW = { mats: new Set<THREE.MeshStandardMaterial>(), facades: new Set<THREE.MeshStandardMaterial>(), night: 0 };
export function setNightGlow(n: number) {
  GLOW.night = n;
  for (const m of GLOW.mats) m.emissiveIntensity = 1 + n * 2.2;
  for (const m of GLOW.facades) m.emissiveIntensity = n * 0.95;
}
/** Cephe malzemesine gece pencere ışığı ekler (gündüz yoğunluk 0). */
export function withNightWindows<T extends THREE.MeshStandardMaterial>(m: T, kind: 'house' | 'apartment' | 'shop' | 'tower'): T {
  m.emissive.setHex(0xffffff);
  m.emissiveMap = litTexture(kind);
  m.emissiveIntensity = GLOW.night * 0.95;
  GLOW.facades.add(m);
  return m;
}
const _lit = new Map<string, THREE.Texture>();
/** Pencere ışık haritası: cephe dokusundaki pencere yerleriyle birebir, ~%60'ı yanık, sıcak tonlu; geri kalan siyah. */
function litTexture(kind: 'house' | 'apartment' | 'shop' | 'tower') {
  const hit = _lit.get(kind);
  if (hit) return hit;
  const rects: [number, number, number, number][] = [];
  let w = 64, h = 64;
  if (kind === 'house') for (const px of [10, 38]) rects.push([px, 20, 16, 18]);
  else if (kind === 'apartment') { h = 128; for (let r = 0; r < 6; r++) for (let k = 0; k < 3; k++) rects.push([6 + k * 20, 6 + r * 20, 12, 10]); }
  else if (kind === 'shop') { rects.push([4, 38, 56, 22]); for (let k = 0; k < 3; k++) rects.push([6 + k * 20, 10, 12, 12]); }
  else { h = 128; for (let r = 0; r < 10; r++) for (let k = 0; k < 4; k++) rects.push([5 + k * 15, 6 + r * 12, 9, 7]); }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  x.fillStyle = '#000000';
  x.fillRect(0, 0, w, h);
  rects.forEach(([rx, ry, rw, rh], i) => {
    const on = kind === 'shop' && i === 0 ? true : ((i * 2654435761) >>> 7) % 10 < 6;
    if (!on) return;
    x.fillStyle = ['#ffd27a', '#ffe2a6', '#ffc768', '#fff0c8'][((i * 40503) >>> 3) % 4];
    x.fillRect(rx, ry, rw, rh);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  _lit.set(kind, t);
  return t;
}

export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
  cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
  prism: prismGeometry(),
};

/** Birim üçgen prizma: X boyunca uzanan beşik çatı. Taban y=0, tepe y=1. */
function prismGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0, 1);
  shape.lineTo(-0.5, 0);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  g.rotateY(Math.PI / 2); // sırt X ekseni boyunca
  return g;
}

export function part(geo: THREE.BufferGeometry, material: THREE.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number, ry = 0) {
  const m = new THREE.Mesh(geo, material);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export const box = (c: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, o?: Parameters<typeof mat>[1]) =>
  part(GEO.box, mat(c, o), sx, sy, sz, x, y + sy / 2, z);
export const cyl = (c: number, r: number, h: number, x: number, y: number, z: number, o?: Parameters<typeof mat>[1]) =>
  part(GEO.cyl, mat(c, o), r * 2, h, r * 2, x, y + h / 2, z);

// renk paleti
export const PAL = {
  concrete: 0xd9d6cc,
  concreteDark: 0xb8b4a8,
  steel: 0x9aa3a8,
  steelLight: 0xc5cbcd,
  roofDark: 0x5f666b,
  door: 0x3b4146,
  glass: 0x8fb8cc,
  wood: 0xa57b4f,
  red: 0xb5523b,
  brick: 0xa8583f,
  asphalt: 0x3d4247,
};

// ---------------------------------------------------------------- binalar
// Tüm modeller yerel uzayda kurulur: merkez (0,0), ön cephe (yol tarafı) +Z yönünde.
// W: X boyunca genişlik, D: Z boyunca derinlik (hücre).

export interface DepotStyle {
  wall: number;
  roof: number;
  sign: number;
  door: number;
  trim: number;
}

export function buildDepot(W: number, D: number, level: number, st: DepotStyle, logo: THREE.Texture | null, regional = false) {
  const g = new THREE.Group();
  // 3.0: salonun iki yanında 0,31'lik avlu şeridi (sol: konteyner, sağ: palet/koli), önde rampa + kamyon cepleri
  const hallW = W - 0.62, hallD = D * 0.58, hallH = 0.8 + level * 0.12 + (regional ? 0.38 : 0);
  const hz = -D / 2 + 0.12 + hallD / 2;
  // 3.11 salon: kullanıcının garaj modeli (kırmızı tuğla, çift kapı, pencere ızgarası). Model çözülemezse eski kutu salon.
  const garage = depotGarage(hallW, hallH, hallD, hz);
  if (garage) g.add(garage);
  else {
    g.add(box(st.wall, hallW, hallH, hallD, 0, 0, hz));
    // çatı: metal levha + şeritler
    g.add(box(st.roof, hallW + 0.06, 0.06, hallD + 0.06, 0, hallH, hz, { metal: 0.3, rough: 0.6 }));
    for (let i = -1; i <= 1; i++) g.add(box(PAL.steelLight, 0.05, 0.04, hallD, i * hallW * 0.3, hallH + 0.06, hz));
  }
  // kapasite seviyesine göre çatı üniteleri (görsel ilerleme)
  for (let i = 0; i < level; i++) g.add(box(0xc5cbcd, 0.22, 0.12, 0.22, -hallW / 2 + 0.3 + i * 0.32, hallH + (garage ? 0 : 0.06), hz - hallD * 0.2));
  // yükleme rampası ve kapılar (garaj modelinin kendi kapıları varken kutu kapılar çizilmez)
  const rampZ = hz + hallD / 2, RAMP_H = 0.14, RAMP_D = 0.32;
  g.add(box(PAL.concreteDark, hallW, RAMP_H, RAMP_D, 0, 0, rampZ + RAMP_D / 2));
  const doors = 3;
  for (let i = 0; i < doors && !garage; i++) {
    const x = (i - (doors - 1) / 2) * (hallW / doors);
    g.add(box(st.door, hallW / doors - 0.12, 0.42, 0.02, x, RAMP_H, rampZ + 0.005));
    g.add(box(st.trim, hallW / doors - 0.1, 0.03, 0.03, x, 0.58, rampZ + 0.01));
  }
  // tabela + logo
  g.add(box(st.sign, hallW * 0.5, 0.16, 0.03, 0, hallH - 0.24, rampZ + 0.02));
  if (logo) g.add(decal(logo, 0.15, -hallW * 0.25 - 0.1, hallH - 0.16, rampZ + 0.04, 0));
  // kamyon cepleri: rampa önünde asfalt + kapı aralarında sarı çizgi (yol tarafına açık; dekor buraya konmaz)
  const apronZ0 = rampZ + RAMP_D, apronD = D / 2 - 0.03 - apronZ0;
  const apron = box(0x5a6066, W - 0.06, 0.012, apronD, 0, 0.004, apronZ0 + apronD / 2, { rough: 0.95 });
  apron.castShadow = false; apron.name = 'depot-apron';
  g.add(apron);
  for (let i = 0; i <= doors; i++) {
    const line = box(0xe2b33a, 0.022, 0.004, apronD * 0.8, -hallW / 2 + (i * hallW) / doors, 0.016, apronZ0 + apronD * 0.4, { rough: 0.8 });
    line.castShadow = false;
    g.add(line);
  }
  if (regional) {
    // Bölgesel Dağıtım Merkezi: ofis katı, yüksek logo direği, şirket renginde şerit
    g.add(box(PAL.glass, hallW * 0.42, 0.34, 0.36, hallW * 0.26, hallH, hz - hallD * 0.18, { rough: 0.25, metal: 0.2 }));
    g.add(box(st.roof, hallW * 0.44, 0.04, 0.38, hallW * 0.26, hallH + 0.34, hz - hallD * 0.18));
    g.add(box(st.trim, hallW + 0.02, 0.08, 0.04, 0, hallH - 0.5, rampZ + 0.02));
    const px = -W / 2 + 0.12, pz = D / 2 - 0.12;
    g.add(box(st.sign, 0.12, 1.9, 0.12, px, 0, pz));
    g.add(box(st.sign, 0.5, 0.5, 0.08, px, 1.7, pz));
    if (logo) g.add(decal(logo, 0.4, px, 1.95, pz + 0.05, 0));
  }
  const yard = depotYard(W, D, hz, hallW, hallD, rampZ, RAMP_H, level, regional);
  // durağan avlu parçaları birleştirilir (mergeStatic: tek malzeme → tek çizim); forklift ayrı üst düzey çocuk kalır
  g.add(yard.group, yard.forklift);
  const pad = box(0xc4c0b4, W - 0.06, 0.02, D - 0.06, 0, 0, 0);
  pad.castShadow = false;
  g.add(pad);
  return g;
}

/** 3.11 garaj modelini depo salonunun kutusuna oturtur (taban y=0, ön +Z rampaya bakar). */
function depotGarage(hallW: number, hallH: number, hallD: number, hz: number): THREE.Mesh | null {
  try {
    const m = new THREE.Mesh(propGeometry('garage_depot'), propMaterial());
    const sz = propSize('garage_depot');
    m.scale.set(hallW / sz.x, hallH / sz.y, hallD / sz.z);
    const bb = propGeometry('garage_depot').boundingBox!;
    m.position.set(-(bb.min.x + bb.max.x) / 2 * m.scale.x, -bb.min.y * m.scale.y, hz - (bb.min.z + bb.max.z) / 2 * m.scale.z);
    m.castShadow = true; m.receiveShadow = true; m.name = 'depot-garage';
    return m;
  } catch { return null; }
}

/**
 * 3.0 depo avlusu: Kenney konteyner/palet/koli/varil/lamba/çöp konteyneri ve şehir ölçekli Tripo forklift.
 * Yerleşim kuralları: kamyon cepleri (rampa önü) ve kapı önleri boş; konteynerler sol şeritte, palet/koli sağ şeritte,
 * forklift rampa üstünde (kapılar ile sağdaki hazırlama paleti arasında) çalışır, lambalar ön köşelerde (girişi kapatmaz).
 * Model çözümlenemezse eski kutu avluya döner (oyun akışı etkilenmez).
 */
function depotYard(W: number, D: number, hz: number, hallW: number, hallD: number, rampZ: number, rampH: number, level: number, regional: boolean) {
  const g = new THREE.Group();
  g.name = 'depot-yard';
  let forklift = new THREE.Group();
  try {
    const sideX = hallW / 2 + (W - hallW) / 4; // yan şerit ortası
    const hall0 = hz - hallD / 2, hall1 = rampZ;
    // sol şerit: konteynerler (Z boyunca), seviye arttıkça istif
    const C: PropModel[] = ['container_a', 'container_b', 'container_c'];
    const CL = Math.min(0.6, (hall1 - hall0) / 2 - 0.02);
    const slots = [hall0 + CL / 2 + 0.02, hall0 + CL * 1.5 + 0.04];
    const contH = CL * 0.423;
    slots.forEach((z, i) => {
      g.add(propMesh(C[i % 3], CL, -sideX, 0.01, z, Math.PI / 2));
      if (level + (regional ? 1 : 0) > i) g.add(propMesh(C[(i + 1) % 3], CL, -sideX, 0.01 + contH, z, Math.PI / 2));
    });
    // sağ şerit: palet + koli istifleri (seviyeyle artar), arkada iki varil
    const P = 0.22, n = 2 + Math.min(2, level);
    for (let i = 0; i < 3; i++) {
      const z = hall1 - 0.16 - i * (P + 0.06);
      g.add(propMesh('pallet', P, sideX, 0.01, z));
      const boxes = i < n ? (i === 0 ? 4 : 2 + ((i + level) % 3)) : 0;
      for (let k = 0; k < boxes; k++) g.add(propMesh('crate', 0.09, sideX + ((k % 2) - 0.5) * 0.1, 0.01 + P * 0.15 + Math.floor(k / 2) * 0.09, z + (Math.floor(k / 2) % 2 ? -0.03 : 0.03) * 0.5));
    }
    g.add(propMesh('barrel', 0.12, sideX - 0.05, 0.01, hall0 + 0.1), propMesh('barrel', 0.12, sideX + 0.06, 0.01, hall0 + 0.14));
    g.add(propMesh('dumpster', 0.24, -sideX, 0.01, hall0 + (hall1 - hall0) + 0.18, Math.PI / 2));
    // ön köşelerde sokak lambası (kolları cephe boyunca)
    for (const sx of regional ? [1] : [-1, 1]) g.add(propMesh('lamp', 0.62, sx * (W / 2 - 0.24), 0.01, D / 2 - 0.06, Math.PI / 2));
    // rampa üstü hazırlama paleti (forkliftin yük aldığı yer)
    const stageX = hallW / 2 - 0.13, laneZ = rampZ + 0.17;
    g.add(propMesh('pallet', 0.2, stageX, rampH, laneZ));
    g.add(propMesh('crate', 0.1, stageX, rampH + 0.03, laneZ));
    // forklift: şehir ölçekli Tripo türevi; renderer 'forklift' adıyla bulur ve depo gerçekten yükleme yaparken oynatır
    const fl = new THREE.Group();
    fl.name = 'forklift';
    const body = propMesh('forklift_city', 0.24, 0, 0, 0);
    fl.add(body);
    const load = propMesh('crate', 0.09, 0.1, 0.02, 0);
    load.name = 'forklift-load';
    load.visible = false;
    fl.add(load);
    fl.userData.home = stageX - 0.2;
    fl.userData.span = hallW / 2 - 0.35;
    const flWrap = new THREE.Group();
    flWrap.position.set(0, rampH, laneZ);
    flWrap.add(fl);
    fl.position.x = fl.userData.home;
    fl.rotation.y = Math.PI; // boşta: çatal kapılara dönük, hazırlama paletinin önünde bekler
    forklift = flWrap;
  } catch (e) {
    console.warn('depo avlusu modelleri çözülemedi, kutu avlu kullanılıyor', e);
    g.clear();
    const yardZ = D / 2 - 0.2;
    g.add(box(0x2f6f9f, 0.26, 0.26, 0.6, -hallW / 2 - 0.15, 0, hz));
    for (let i = 0; i < 3; i++) g.add(box(PAL.wood, 0.18, 0.04, 0.18, hallW / 2 + 0.15, 0, hz - 0.3 + i * 0.25));
    const fl = new THREE.Group();
    fl.name = 'forklift';
    fl.userData.span = 0.3; fl.userData.home = 0.3;
    fl.add(box(0xe2b33a, 0.2, 0.1, 0.13, 0, 0.03, 0));
    forklift = new THREE.Group(); forklift.position.set(0, 0.02, yardZ); forklift.add(fl);
  }
  return { group: g, forklift };
}

/** Düz çıkartma (logo). ry: düzlemin döndürüleceği Y açısı (varsayılan +Z'ye bakar). */
export function decal(tex: THREE.Texture, size: number, x: number, y: number, z: number, ry: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), decalMat(tex));
  m.position.set(x, y, z);
  m.rotation.y = ry;
  return m;
}
const decalCache = new Map<THREE.Texture, THREE.MeshStandardMaterial>();
function decalMat(tex: THREE.Texture) {
  let m = decalCache.get(tex);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
    decalCache.set(tex, m);
  }
  return m;
}

export function buildHotel(W: number, D: number) {
  const g = new THREE.Group();
  const bz = -D * 0.12, bd = D * 0.62;
  // kademeli kule silueti
  g.add(box(0xe7ddcf, W - 0.4, 1.1, bd, 0, 0, bz));
  g.add(part(GEO.box, new THREE.MeshStandardMaterial({ color: 0xffffff, map: windowTex(), roughness: 0.7, flatShading: true }), W - 1.0, 1.0, bd * 0.7, 0, 1.6, bz));
  g.add(box(0x6d5a4e, W - 0.36, 0.06, bd + 0.04, 0, 1.1, bz));
  g.add(box(0x6d5a4e, W - 0.94, 0.06, bd * 0.7 + 0.04, 0, 2.1, bz));
  // giriş saçağı ve bayraklar
  g.add(box(0x8a2f3a, 0.9, 0.05, 0.36, 0, 0.42, bz + bd / 2 + 0.18));
  g.add(box(PAL.glass, 0.6, 0.38, 0.02, 0, 0, bz + bd / 2 + 0.01, { rough: 0.2 }));
  for (const x of [-0.65, 0.65]) {
    g.add(cyl(0xdddddd, 0.015, 0.7, x, 0, bz + bd / 2 + 0.35));
    g.add(box(0x8a2f3a, 0.14, 0.09, 0.01, x + 0.07, 0.58, bz + bd / 2 + 0.35));
  }
  const pad = box(0xc9c5b8, W - 0.06, 0.02, D - 0.06, 0, 0, 0);
  pad.castShadow = false;
  g.add(pad);
  return g;
}
let _winTex: THREE.Texture | null = null;
function windowTex() {
  return (_winTex ??= windowTexture());
}

export function buildFarm(W: number, D: number) {
  const g = new THREE.Group();
  // ahır
  const bx = -W / 2 + 1.1, bz = -D / 2 + 1.2;
  g.add(box(PAL.red, 1.4, 0.7, 1.0, bx, 0, bz));
  g.add(part(GEO.prism, mat(0x6b4a3a), 1.48, 0.45, 1.08, bx, 0.7, bz));
  g.add(box(0xf2efe6, 0.4, 0.45, 0.02, bx, 0, bz + 0.51));
  // silolar
  for (let i = 0; i < 2; i++) {
    const sx = bx + 1.25 + i * 0.55;
    g.add(cyl(PAL.steelLight, 0.24, 1.25, sx, 0, bz - 0.1, { metal: 0.4, rough: 0.5 }));
    g.add(part(new THREE.ConeGeometry(0.26, 0.22, 12), mat(PAL.steel, { metal: 0.4 }), 1, 1, 1, sx, 1.36, bz - 0.1));
  }
  // çiftlik evi
  const hx = W / 2 - 0.8, hz = -D / 2 + 0.9;
  g.add(box(0xefe4cf, 0.8, 0.5, 0.65, hx, 0, hz));
  g.add(part(GEO.prism, mat(0x8a4b37), 0.9, 0.32, 0.75, hx, 0.5, hz));
  // saman balyaları ve çit
  for (let i = 0; i < 4; i++) g.add(cyl(0xd9bf6a, 0.12, 0.16, -W / 2 + 0.5 + i * 0.32, 0, D / 2 - 0.5));
  const fence = mat(0xc9b08a);
  for (let i = 0; i <= 8; i++) g.add(part(GEO.box, fence, 0.04, 0.18, 0.04, -W / 2 + 0.1 + i * ((W - 0.2) / 8), 0.09, D / 2 - 0.08));
  g.add(part(GEO.box, fence, W - 0.2, 0.03, 0.03, 0, 0.14, D / 2 - 0.08));
  // toprak avlu
  const yard = box(0xb59a6a, W - 0.1, 0.02, D - 0.1, 0, 0, 0);
  yard.castShadow = false;
  g.add(yard);
  return g;
}

export function buildProcessor(W: number, D: number, stage = 0) {
  const g = new THREE.Group();
  if (stage >= 1) {
    // Üretim tesisi: ikinci salon, ek tanklar, konveyör köprüsü, yükleme rampası
    g.add(box(0xdcd6c6, W * 0.42, 0.7, D * 0.36, -W * 0.22, 0, D * 0.26));
    g.add(box(PAL.steel, W * 0.44, 0.05, D * 0.38, -W * 0.22, 0.7, D * 0.26));
    g.add(box(0x6fa04a, W * 0.3, 0.1, 0.03, -W * 0.22, 0.48, D * 0.26 + D * 0.18 + 0.01));
    g.add(box(PAL.steelLight, 0.1, 0.1, D * 0.3, -W * 0.05, 0.78, D * 0.08));
    for (const tz of [D * 0.3, D * 0.44]) {
      g.add(cyl(0xf4f4ef, 0.2, 0.8, W * 0.08, 0, tz, { rough: 0.4, metal: 0.2 }));
      g.add(cyl(PAL.steel, 0.21, 0.05, W * 0.08, 0.8, tz));
    }
    g.add(box(PAL.concreteDark, W * 0.4, 0.1, 0.22, -W * 0.22, 0, D / 2 - 0.12));
  }
  g.add(box(0xe8e4d8, W * 0.62, 0.9, D * 0.55, -W * 0.15, 0, -D * 0.12));
  g.add(box(PAL.steel, W * 0.64, 0.05, D * 0.57, -W * 0.15, 0.9, -D * 0.12));
  g.add(box(0x6fa04a, W * 0.3, 0.12, 0.03, -W * 0.15, 0.62, -D * 0.12 + D * 0.275 + 0.01)); // yeşil şerit
  for (let i = 0; i < 3; i++) {
    const tx = W * 0.3, tz = -D / 2 + 0.55 + i * 0.75;
    g.add(cyl(0xf4f4ef, 0.27, 1.05, tx, 0, tz, { rough: 0.4, metal: 0.2 }));
    g.add(cyl(PAL.steel, 0.28, 0.06, tx, 1.05, tz));
  }
  g.add(box(PAL.steel, 0.06, 0.06, D * 0.7, W * 0.12, 0.85, -D * 0.05)); // boru
  g.add(cyl(0xbcb6aa, 0.12, 1.7, -W * 0.4, 0, -D * 0.32));
  const chimney = cyl(0x8a3b2e, 0.13, 0.12, -W * 0.4, 1.6, -D * 0.32);
  chimney.name = 'chimney';
  g.add(chimney);
  g.add(box(PAL.door, 0.5, 0.4, 0.02, -W * 0.15, 0, -D * 0.12 + D * 0.275 + 0.01));
  const pad = box(0xc9c5b8, W - 0.06, 0.02, D - 0.06, 0, 0, 0);
  pad.castShadow = false;
  g.add(pad);
  return g;
}

export function buildFactory(W: number, D: number) {
  const g = new THREE.Group();
  const hw = W * 0.82, hd = D * 0.6, hz = -D * 0.1;
  g.add(box(0xd6d2c4, hw, 0.75, hd, 0, 0, hz));
  // testere dişi çatı
  const teeth = 4;
  for (let i = 0; i < teeth; i++) {
    const x = -hw / 2 + hw / teeth / 2 + i * (hw / teeth);
    g.add(part(GEO.prism, mat(PAL.roofDark), hd, 0.32, hw / teeth, x, 0.75, hz, Math.PI / 2));
    g.add(box(PAL.glass, 0.02, 0.24, hd * 0.9, x + hw / teeth / 2 - 0.02, 0.75, hz, { rough: 0.3 }));
  }
  // bacalar
  g.add(cyl(PAL.brick, 0.14, 2.1, W / 2 - 0.35, 0, -D / 2 + 0.35));
  const chimney = cyl(0x3e3e3e, 0.15, 0.12, W / 2 - 0.35, 2.0, -D / 2 + 0.35);
  chimney.name = 'chimney'; // şehir hayatı: duman kaynağı
  g.add(chimney);
  g.add(cyl(PAL.brick, 0.11, 1.6, W / 2 - 0.7, 0, -D / 2 + 0.3));
  // ofis bloğu ve yük alanı
  g.add(box(0xb9c7d2, 0.7, 0.55, 0.5, -W / 2 + 0.45, 0, D / 2 - 0.4));
  g.add(box(PAL.door, 0.55, 0.4, 0.02, 0.3, 0, hz + hd / 2 + 0.01));
  g.add(box(0x2f6f9f, 0.55, 0.24, 0.24, 0.6, 0, D / 2 - 0.3));
  const pad = box(0xc4c0b4, W - 0.06, 0.02, D - 0.06, 0, 0, 0);
  pad.castShadow = false;
  g.add(pad);
  return g;
}

export function buildMarket(W: number, D: number, stage = 0, life = 2) {
  if (stage >= 1) return buildSupermarket(W, D);
  const g = new THREE.Group();
  const bz = -D * 0.15;
  g.add(box(0xf1ebe0, W - 0.3, 0.6, D * 0.6, 0, 0, bz));
  g.add(box(0x6f7a80, W - 0.24, 0.05, D * 0.62, 0, 0.6, bz));
  const front = bz + D * 0.3;
  g.add(box(PAL.glass, W - 0.6, 0.3, 0.02, 0, 0.06, front + 0.005, { rough: 0.25 }));
  // çizgili tente
  for (let i = 0; i < 6; i++) {
    const x = -(W - 0.4) / 2 + (W - 0.4) / 12 + i * ((W - 0.4) / 6);
    g.add(box(i % 2 ? 0xffffff : 0x2e8b6e, (W - 0.4) / 6, 0.03, 0.22, x, 0.42, front + 0.11));
  }
  g.add(box(0x2e8b6e, W * 0.55, 0.13, 0.03, 0, 0.47, front + 0.01)); // tabela
  // yan teslimat alanı: küçük rampa, sarı çizgi ve palet (ürün buradan indirilir)
  g.add(box(0x9aa0a4, 0.28, 0.08, 0.34, W / 2 - 0.2, 0, bz));
  g.add(box(0xe2b33a, 0.3, 0.005, 0.02, W / 2 - 0.2, 0.08, bz + 0.17));
  g.add(box(0x9a7a50, 0.14, 0.03, 0.14, W / 2 - 0.2, 0.08, bz - 0.05));
  g.add(box(0xe0a23a, 0.12, 0.09, 0.12, W / 2 - 0.2, 0.11, bz - 0.05));
  // otopark
  const lot = box(0x5a6066, W - 0.1, 0.015, D * 0.32, 0, 0, D / 2 - D * 0.16 - 0.05);
  lot.castShadow = false;
  g.add(lot);
  for (let i = 0; i < 3; i++) g.add(box(0xffffff, 0.02, 0.005, D * 0.22, -0.5 + i * 0.5, 0.015, D / 2 - D * 0.16 - 0.05));
  // hizmet arttıkça otoparkta müşteri arabaları (0, 1 veya 2)
  // 2.9: kutu yerine kullanıcının araç modelleri (kendi renk/dokusuyla), çizgilerin arasında, burun binaya dönük
  const cars: CarModel[] = (['sedan', 'hatchback'] as CarModel[]).slice(0, life);
  cars.forEach((m, i) => {
    const car = carMesh(m, 0.32);
    car.position.set(-0.25 + i * 0.5, 0.015, D / 2 - D * 0.16 - 0.05);
    car.rotation.y = Math.PI / 2;
    g.add(car);
  });
  return g;
}

/** Mahalle Süpermarketi (gelişmiş market): daha büyük salon, geniş vitrin, büyük tabela, otopark. */
function buildSupermarket(W: number, D: number) {
  const g = new THREE.Group();
  const bz = -D * 0.08, bd = D * 0.66, bh = 0.86;
  g.add(box(0xf4efe4, W - 0.08, bh, bd, 0, 0, bz));
  g.add(box(0x6f7a80, W, 0.06, bd + 0.04, 0, bh, bz));
  const front = bz + bd / 2;
  g.add(box(PAL.glass, W - 0.3, 0.42, 0.02, 0, 0.04, front + 0.005, { rough: 0.2 }));
  g.add(box(0xd94f3d, W - 0.1, 0.2, 0.04, 0, bh - 0.26, front + 0.02, { emissive: 0x3a0e08 })); // büyük tabela bandı
  g.add(box(0xffffff, W * 0.5, 0.08, 0.05, 0, bh - 0.2, front + 0.03, { emissive: 0x333333 }));
  g.add(box(0x2e8b6e, 1.0, 0.05, 0.42, 0, 0.5, front + 0.22)); // giriş saçağı
  for (let i = 0; i < 3; i++) g.add(box(0xbfc4c6, 0.3, 0.16, 0.26, -W / 2 + 0.45 + i * 0.6, bh + 0.06, bz - 0.15));
  const lot = box(0x52585e, W - 0.06, 0.015, D * 0.3, 0, 0, D / 2 - D * 0.15 - 0.03);
  lot.castShadow = false;
  g.add(lot);
  const cars: CarModel[] = ['suv', 'sedan', 'hatchback', 'sedan'];
  cars.forEach((m, i) => {
    const car = carMesh(m, 0.3);
    car.position.set(-W / 2 + 0.35 + i * 0.4, 0.015, D / 2 - D * 0.15 - 0.03);
    car.rotation.y = i % 2 ? -Math.PI / 2 : Math.PI / 2;
    g.add(car);
  });
  for (let i = 0; i < 4; i++) g.add(box(0xb7c2c8, 0.06, 0.06, 0.04, W / 2 - 0.25 - i * 0.07, 0, front + 0.35)); // alışveriş arabaları
  return g;
}

export function buildMall(W: number, D: number) {
  const g = new THREE.Group();
  const bz = -D * 0.12, bd = D * 0.6;
  g.add(box(0xe9e6df, W - 0.2, 0.75, bd, 0, 0, bz));
  g.add(box(PAL.glass, W - 0.3, 0.22, bd + 0.02, 0, 0.36, bz, { rough: 0.25, metal: 0.2 }));
  g.add(box(0x7d868c, W - 0.15, 0.06, bd + 0.05, 0, 0.75, bz));
  // giriş kanopisi
  g.add(box(0x3f6fa0, 1.2, 0.05, 0.4, 0, 0.42, bz + bd / 2 + 0.2));
  g.add(box(PAL.glass, 0.9, 0.36, 0.02, 0, 0.0, bz + bd / 2 + 0.01, { rough: 0.2 }));
  // çatı üniteleri
  for (let i = 0; i < 3; i++) g.add(box(0xbfc4c6, 0.35, 0.16, 0.3, -1 + i * 0.9, 0.81, bz - 0.2));
  // otopark
  const pz = D / 2 - 0.42;
  const lot = box(0x52585e, W - 0.1, 0.015, 0.75, 0, 0, pz);
  lot.castShadow = false;
  g.add(lot);
  for (let i = 0; i < 9; i++) g.add(box(0xffffff, 0.02, 0.005, 0.4, -W / 2 + 0.4 + i * 0.4, 0.015, pz));
  return g;
}

// ---------------------------------------------------------------- araçlar
// Araçlar yerel +X yönüne bakar.

export interface VehicleStyle {
  body: number;
  cab: number;
  accent: number;
  trim: number;
  pattern: 'stripe' | 'band' | 'chevron' | 'split';
  /** v1.9 Modern Lojistik gövdesi (yalnızca görsel; kapasite ve hız türden gelir) */
  model?: 'modern';
}

/** Araç modeli. Silüetler türe göre belirgin farklıdır: kısa panelvan, kasalı orta kamyon, uzun dorseli tır. */
export function buildVehicle(type: VehicleTypeId, st: VehicleStyle, logo: THREE.Texture | null): { group: THREE.Group; cargoPlate: THREE.Mesh; wheels?: { mesh: THREE.Mesh; radius: number }[] } {
  // 2.8: tır (truck) kullanıcının Tripo modelini kullanır; kabin/kasa filo kaplamasıyla boyanır, tekerler döner.
  // Satın alınmış 'Modern Lojistik' gövdesi (st.model === 'modern') satıldığı biçimiyle kalır: prosedürel model.
  if (type === 'truck' && st.model !== 'modern') return importedTruckVehicle(st, logo, 'city');
  return detailedVehicle(type,st,logo);
}

/** Tripo tır modeli + kargo plakası + logo (şehir ve depo içi). Kaplama: kabin = st.cab, kasa = st.body. */
export function importedTruckVehicle(st: VehicleStyle, logo: THREE.Texture | null, lod: TruckLod) {
  const { group, wheels } = importedTruck(lod, { cab: st.cab, body: st.body });
  const b = truckBounds();
  // kasa: kaynak z -0.489…0.30 → oyun X; üst yüz kasa yüksekliğinde
  const boxX0 = b.min.x, boxX1 = b.min.x + (0.30 + 0.489) * TRUCK_SCALE, boxTop = b.max.y, halfW = (b.max.z - b.min.z) / 2;
  // kaplama deseni (şerit/bant/çift çizgi/şevron) kasa yanlarında: ücretli kaplamaların deseni bu modelde de görünür
  const boxBottom = 0.105 * TRUCK_SCALE, boxH = boxTop - boxBottom, len = (boxX1 - boxX0) * .94, cx = (boxX0 + boxX1) / 2;
  for (const side of [-1, 1]) {
    const z = side * (halfW * .965 + .003);
    group.add(softPart(st.accent, len, st.pattern === 'band' ? .08 : .025, .006, cx, boxBottom + boxH * .22, z, .002));
    if (st.pattern === 'split') group.add(softPart(st.accent, len * .95, .012, .006, cx, boxBottom + boxH * .42, z, .002));
    if (st.pattern === 'chevron') { const mk = softPart(st.accent, .008, boxH * .5, .025, boxX0 - .006, boxBottom + boxH * .2, side * .07, .002); mk.rotation.x = side * .4; group.add(mk); }
  }
  if (logo) for (const side of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.15, .15), new THREE.MeshBasicMaterial({ map: logo, transparent: true, depthWrite: false }));
    m.position.set((boxX0 + boxX1) / 2, boxTop * .66, side * (halfW * .96 + .006)); if (side < 0) m.rotation.y = Math.PI; group.add(m);
  }
  const cargoPlate = new THREE.Mesh(new THREE.BoxGeometry((boxX1 - boxX0) * .8, .009, halfW * 1.3), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .7 }));
  cargoPlate.position.set((boxX0 + boxX1) / 2, boxTop + .008, 0); cargoPlate.visible = false; group.add(cargoPlate);
  group.name = 'detailed-truck';
  return { group, cargoPlate, wheels };
}
/** Şirket logosu dokusu (kod ile çizilir, dış görsel dosyası gerektirmez). */
export function logoTexture(shape: 'box' | 'compass' | 'hex' | 'arrow', bg: number, fg = 0xffffff) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  drawLogo(c.getContext('2d')!, shape, 128, bg, fg);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function drawLogo(x: CanvasRenderingContext2D, shape: 'box' | 'compass' | 'hex' | 'arrow', S: number, bg: number, fg = 0xffffff) {
  const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
  x.clearRect(0, 0, S, S);
  x.fillStyle = hex(bg);
  x.beginPath();
  x.arc(S / 2, S / 2, S * 0.47, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = hex(fg);
  x.strokeStyle = hex(fg);
  x.lineWidth = S * 0.07;
  x.lineJoin = 'round';
  const c = S / 2;
  x.beginPath();
  if (shape === 'box') {
    // izometrik koli
    x.moveTo(c, S * 0.24); x.lineTo(S * 0.76, S * 0.37); x.lineTo(S * 0.76, S * 0.64); x.lineTo(c, S * 0.77);
    x.lineTo(S * 0.24, S * 0.64); x.lineTo(S * 0.24, S * 0.37); x.closePath(); x.stroke();
    x.beginPath(); x.moveTo(S * 0.24, S * 0.37); x.lineTo(c, S * 0.5); x.lineTo(S * 0.76, S * 0.37); x.moveTo(c, S * 0.5); x.lineTo(c, S * 0.77); x.stroke();
  } else if (shape === 'compass') {
    x.moveTo(c, S * 0.16); x.lineTo(S * 0.6, c); x.lineTo(c, S * 0.84); x.lineTo(S * 0.4, c); x.closePath(); x.fill();
    x.beginPath(); x.arc(c, c, S * 0.3, 0, Math.PI * 2); x.lineWidth = S * 0.04; x.stroke();
  } else if (shape === 'hex') {
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 6 + (i * Math.PI) / 3;
      const px = c + Math.cos(a) * S * 0.3, py = c + Math.sin(a) * S * 0.3;
      if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.closePath(); x.stroke();
    x.beginPath(); x.arc(c, c, S * 0.08, 0, Math.PI * 2); x.fill();
  } else {
    x.moveTo(S * 0.22, S * 0.44); x.lineTo(S * 0.56, S * 0.44); x.lineTo(S * 0.56, S * 0.3); x.lineTo(S * 0.8, c);
    x.lineTo(S * 0.56, S * 0.7); x.lineTo(S * 0.56, S * 0.56); x.lineTo(S * 0.22, S * 0.56); x.closePath(); x.fill();
  }
}

/** Pencereli cephe dokusu (kuleler için). */
export function windowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, 64, 128);
  x.fillStyle = '#6f97ba';
  for (let r = 0; r < 10; r++) for (let k = 0; k < 4; k++) x.fillRect(5 + k * 15, 6 + r * 12, 9, 7);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function canvasTex(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  draw(x);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 2;
  return t;
}

/** Ev cephesi: iki pencere ve alt kaide (örnek rengiyle çarpılır). */
export function houseTexture() {
  return canvasTex(64, 64, (x) => {
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#c9c3b8';
    x.fillRect(0, 54, 64, 10);
    for (const px of [10, 38]) {
      x.fillStyle = '#f7f4ee';
      x.fillRect(px - 2, 18, 20, 22);
      x.fillStyle = '#6d8596';
      x.fillRect(px, 20, 16, 18);
      x.fillStyle = '#f7f4ee';
      x.fillRect(px + 7, 20, 2, 18);
    }
  });
}

/** Apartman cephesi: kat sıraları, balkon şeritleri. */
export function apartmentTexture() {
  return canvasTex(64, 128, (x) => {
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, 64, 128);
    for (let r = 0; r < 6; r++) {
      const y = 6 + r * 20;
      x.fillStyle = '#6d8596';
      for (let k = 0; k < 3; k++) x.fillRect(6 + k * 20, y, 12, 10);
      x.fillStyle = '#d6d0c6';
      x.fillRect(0, y + 12, 64, 4); // balkon korkuluğu
    }
  });
}

/** Dükkân cephesi: zemin katta vitrin, üstte pencereler. */
export function shopTexture() {
  return canvasTex(64, 64, (x) => {
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#7fa7c0';
    x.fillRect(4, 38, 56, 22); // vitrin
    x.fillStyle = '#ffffff';
    x.fillRect(30, 38, 3, 22);
    x.fillStyle = '#6d8596';
    for (let k = 0; k < 3; k++) x.fillRect(6 + k * 20, 10, 12, 12);
  });
}

// ---------------------------------------------------------------- şehir kurma (Aşama 1)

/** Oyuncunun konutu (2×2): iki katlı ev, ön bahçe, çit ve ağaç. Ön cephe +Z. */
export function buildHouse(W: number, D: number, life = 2) {
  const g = new THREE.Group();
  const bw = W * 0.62, bd = D * 0.5, bh = 0.78;
  const bz = -D * 0.08;
  const wall = (_houseWall ??= withNightWindows(new THREE.MeshStandardMaterial({ color: 0xf1e2c8, roughness: 0.85, map: houseTexture() }), 'house'));
  g.add(part(GEO.box, wall, bw, bh, bd, -W * 0.08, bh / 2, bz));
  g.add(part(GEO.prism, mat(0xb4553b), bw + 0.1, 0.42, bd + 0.06, -W * 0.08, bh, bz));
  // yan ek bina ve garaj
  g.add(part(GEO.box, wall, W * 0.26, 0.48, bd * 0.8, W * 0.3, 0.24, bz + 0.04));
  g.add(box(0x8a8f93, W * 0.28, 0.05, bd * 0.84, W * 0.3, 0.48, bz + 0.04));
  g.add(box(0x5a4636, 0.14, 0.28, 0.02, -W * 0.08, 0, bz + bd / 2 + 0.01)); // kapı
  g.add(box(0xc9c3b8, W * 0.22, 0.24, 0.02, W * 0.3, 0, bz + bd * 0.4 + 0.01)); // garaj kapısı
  // bahçe: çim, yol, çit, ağaç
  const lawn = box(0x86c45a, W - 0.1, 0.02, D - 0.1, 0, 0, 0);
  lawn.castShadow = false;
  g.add(lawn);
  g.add(box(0xd9cfb2, 0.18, 0.025, D * 0.3, -W * 0.08, 0, D / 2 - D * 0.17));
  for (const x of [-W / 2 + 0.06, W / 2 - 0.06]) g.add(box(0xf4f0e6, 0.03, 0.12, D - 0.12, x, 0, 0));
  g.add(cyl(0x7a5a3c, 0.03, 0.25, W / 2 - 0.25, 0, -D / 2 + 0.28));
  g.add(part(new THREE.IcosahedronGeometry(0.5, 0), mat(0x5c9a45), 0.38, 0.4, 0.38, W / 2 - 0.25, 0.42, -D / 2 + 0.28));
  // doluluk arttıkça yaşam izleri: yanan pencereler, park etmiş araba, bahçe eşyaları
  if (life >= 1) {
    for (const x of [-W * 0.08 - 0.2, -W * 0.08 + 0.2]) g.add(box(0xffd98a, 0.12, 0.12, 0.02, x, 0.42, bz + bd / 2 + 0.012, { emissive: 0x6a4a10 }));
    g.add(box(0x3b6fb0, 0.2, 0.09, 0.34, W * 0.3, 0.02, D / 2 - 0.3));
    g.add(box(0x9fc3e0, 0.16, 0.06, 0.16, W * 0.3, 0.11, D / 2 - 0.32));
  }
  if (life >= 2) {
    g.add(box(0xf4f0e6, 0.03, 0.18, 0.03, -W / 2 + 0.3, 0, D / 2 - 0.25));
    g.add(cyl(0xd94f3d, 0.12, 0.02, -W / 2 + 0.3, 0.18, D / 2 - 0.25));
    g.add(box(0xb5523b, 0.1, 0.06, 0.1, -W * 0.08 + 0.3, 0, bz + bd / 2 + 0.12));
  }
  return g;
}
let _houseWall: THREE.MeshStandardMaterial | null = null;

/** Yapı malzemesi tesisi (3×3): silo, malzeme yığınları, konveyör, kamyon rampası. */
export function buildMaterialsPlant(W: number, D: number) {
  const g = new THREE.Group();
  const yard = box(0xbdb29c, W - 0.06, 0.02, D - 0.06, 0, 0, 0);
  yard.castShadow = false;
  g.add(yard);
  g.add(box(0xd8d2c2, W * 0.5, 0.8, D * 0.42, -W * 0.18, 0, -D * 0.2));
  g.add(part(GEO.prism, mat(0x9c5a44), W * 0.52, 0.28, D * 0.44, -W * 0.18, 0.8, -D * 0.2, Math.PI / 2));
  g.add(box(PAL.door, W * 0.26, 0.42, 0.02, -W * 0.18, 0, -D * 0.2 + D * 0.21 + 0.01));
  // silolar ve konveyör
  g.add(cyl(0xcfcac0, 0.26, 1.35, W * 0.28, 0, -D * 0.28));
  g.add(part(new THREE.ConeGeometry(0.27, 0.3, 12), mat(PAL.steel), 1, 1, 1, W * 0.28, 1.5, -D * 0.28));
  const belt = box(PAL.steelLight, 0.1, 0.06, D * 0.5, W * 0.28, 0.9, D * 0.05);
  belt.rotation.x = 0.5;
  g.add(belt);
  // malzeme yığınları (kum, tuğla paletleri, kereste)
  g.add(part(new THREE.ConeGeometry(0.36, 0.34, 8), mat(0xd9b97a), 1, 1, 1, W * 0.3, 0.17, D * 0.28));
  for (let i = 0; i < 3; i++) {
    g.add(box(0x9a7a50, 0.26, 0.04, 0.26, -W * 0.32 + i * 0.32, 0, D * 0.32));
    g.add(box(0xb5523b, 0.22, 0.16, 0.22, -W * 0.32 + i * 0.32, 0.04, D * 0.32));
  }
  g.add(box(0xc69c6d, 0.7, 0.12, 0.2, -W * 0.05, 0, D * 0.12));
  return g;
}

/**
 * İnşaat alanı: aşamaya göre görünüm.
 * 1 şantiye ve bariyerler · 2 malzeme yığını (teslim oranı kadar) · 3 temel · 4 iskelet + iskele · (5 bina)
 */
export function buildSite(W: number, D: number, stage: number, frac: number) {
  const g = new THREE.Group();
  const dirt = box(0xb59a6a, W - 0.06, 0.02, D - 0.06, 0, 0, 0);
  dirt.castShadow = false;
  g.add(dirt);
  // bariyerler (kırmızı-beyaz) çevrede, ön cephede giriş boşluğu
  const barrier = (x: number, z: number, sx: number, sz: number, red: boolean) => g.add(box(red ? 0xd94f3d : 0xf4f0e6, sx, 0.1, sz, x, 0.05, z));
  const segs = 6;
  for (let k = 0; k < segs; k++) {
    const t = -W / 2 + 0.1 + (k + 0.5) * ((W - 0.2) / segs);
    barrier(t, -D / 2 + 0.06, (W - 0.2) / segs - 0.03, 0.04, k % 2 === 0);
    if (Math.abs(t) > 0.35) barrier(t, D / 2 - 0.06, (W - 0.2) / segs - 0.03, 0.04, k % 2 === 1);
  }
  for (let k = 0; k < segs; k++) {
    const t = -D / 2 + 0.1 + (k + 0.5) * ((D - 0.2) / segs);
    barrier(-W / 2 + 0.06, t, 0.04, (D - 0.2) / segs - 0.03, k % 2 === 0);
    barrier(W / 2 - 0.06, t, 0.04, (D - 0.2) / segs - 0.03, k % 2 === 1);
  }
  // şantiye konteyneri
  g.add(box(0xe2b33a, 0.42, 0.22, 0.2, -W / 2 + 0.36, 0, -D / 2 + 0.24));
  // sahadaki malzeme paletleri (teslimat sürerken)
  const pallets = stage === 1 ? 0 : stage <= 3 ? 2 + Math.round(frac * 3) : 1;
  for (let i = 0; i < pallets; i++) {
    const x = W / 2 - 0.3 - (i % 3) * 0.24, z = D / 2 - 0.34 - Math.floor(i / 3) * 0.24;
    g.add(box(0x9a7a50, 0.2, 0.03, 0.2, x, 0, z));
    g.add(box(0xc08a55, 0.17, 0.12, 0.17, x, 0.03, z));
  }
  if (stage >= 2) {
    // temel: teslim edilen malzemenin ilk %40'ıyla yükselir
    const h = 0.03 + (stage === 2 ? frac : 1) * 0.09;
    g.add(box(0xb8b4a8, W * 0.66, h, D * 0.56, 0, 0, -D * 0.06));
  }
  if (stage >= 3) {
    // iskelet: kalan malzemeyle kat kat yükselir; iskele ve kule vinç
    const H = 0.12 + (stage === 3 ? frac : 1) * 0.72;
    const x0 = -W * 0.31, x1 = W * 0.31, z0 = -D * 0.32, z1 = D * 0.2;
    for (const x of [x0, 0, x1]) for (const z of [z0, z1]) g.add(box(0x9aa3a8, 0.05, H, 0.05, x, 0.12, z));
    for (let f = 1; f <= Math.floor(H / 0.3); f++) {
      g.add(box(0x9aa3a8, x1 - x0, 0.04, 0.05, 0, 0.12 + f * 0.3, z0));
      g.add(box(0x9aa3a8, x1 - x0, 0.04, 0.05, 0, 0.12 + f * 0.3, z1));
    }
    g.add(box(0xe2b33a, 0.03, H + 0.2, 0.03, x1 + 0.08, 0.12, z1 + 0.08));
    // v2.0: kule vinç, mikser ve işçiler canlı şantiye sisteminde (render/siteCrew.ts) — durum simülasyondan gelir
  }
  if (stage >= 4) {
    // son işler: duvar panelleri ve çatı kapanıyor
    const k = Math.max(0.2, frac);
    g.add(box(0xf1e2c8, W * 0.62 * k, 0.7, 0.03, -W * 0.31 + (W * 0.62 * k) / 2, 0.12, D * 0.2 + 0.03));
    g.add(box(0xb4553b, W * 0.66, 0.06, (D * 0.56) * k, 0, 0.9, -D * 0.32 + (D * 0.56 * k) / 2));
  }
  return g;
}

// ---------------------------------------------------------------- köprü (sabit nehir geçişi)
// Yerel +Z ekseni yol yönüdür (worldRenderer giriş yönüne göre döndürür); nehir yerel X boyunca akar.

/** Başlatılmamış proje: işaret şamandıraları, ölçüm kazıkları ve tabela. */
export function buildBridgeProject() {
  const g = new THREE.Group();
  for (const x of [-0.3, 0.3]) {
    g.add(cyl(0xe2532f, 0.06, 0.12, x, -0.02, 0));
    g.add(cyl(0xf4f0e6, 0.065, 0.04, x, 0.06, 0));
  }
  for (const z of [-0.62, 0.62]) {
    g.add(box(0xe2b33a, 0.04, 0.35, 0.04, -0.42, 0, z));
    g.add(box(0xe2b33a, 0.04, 0.35, 0.04, 0.42, 0, z));
    g.add(box(0xd94f3d, 0.86, 0.06, 0.03, 0, 0.26, z));
  }
  g.add(box(0x6b5236, 0.04, 0.5, 0.04, 0.55, 0, -0.75));
  g.add(box(0xf4f0e6, 0.36, 0.22, 0.03, 0.55, 0.42, -0.75));
  return g;
}

/** Köprü inşaatı: ayaklar (temel), kirişler (iskelet), korkuluk ve kaplama (son işler). */
export function buildBridgeSite(stage: number, frac: number) {
  const g = new THREE.Group();
  for (const z of [-0.62, 0.62]) for (const x of [-0.42, 0.42]) g.add(box(0xe2b33a, 0.04, 0.3, 0.04, x, 0, z));
  if (stage >= 2) {
    const h = 0.06 + (stage === 2 ? frac : 1) * 0.16;
    for (const x of [-0.32, 0.32]) g.add(box(0xa9a59a, 0.16, h, 0.22, x, -0.08, 0));
  }
  if (stage >= 3) {
    const L = (stage === 3 ? frac : 1) * 1.2;
    for (const x of [-0.36, 0.36]) g.add(box(0x7d868c, 0.07, 0.07, L, x, 0.08, -0.6 + L / 2));
    g.add(box(0xe2b33a, 0.04, 0.9, 0.04, -0.6, 0, -0.75));
    g.add(box(0xe2b33a, 0.5, 0.04, 0.04, -0.4, 0.9, -0.75));
  }
  if (stage >= 4) {
    const L = Math.max(0.2, frac) * 1.2;
    g.add(box(0x8f969b, 0.8, 0.04, L, 0, 0.15, -0.6 + L / 2));
    for (const x of [-0.42, 0.42]) g.add(box(0xf4f0e6, 0.03, 0.1, L, x, 0.19, -0.6 + L / 2));
  }
  return g;
}

/** Açık köprü: ayaklar, yan kirişler ve korkuluk (yol yüzeyi yol çiziminden gelir). */
export function buildBridgeOpen() {
  const g = new THREE.Group();
  for (const x of [-0.32, 0.32]) g.add(box(0xa9a59a, 0.16, 0.22, 0.22, x, -0.08, 0));
  for (const x of [-0.47, 0.47]) {
    g.add(box(0x7d868c, 0.06, 0.08, 1.24, x, -0.02, 0));
    g.add(box(0xf4f0e6, 0.03, 0.12, 1.2, x, 0.06, 0));
    for (const z of [-0.5, 0, 0.5]) g.add(box(0xd9d4c8, 0.05, 0.16, 0.05, x, 0.04, z));
  }
  return g;
}
