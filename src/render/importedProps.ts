import * as THREE from 'three';
import forkliftCity from '../assets/props/forklift_city.json';
import containerA from '../assets/props/k_container_a.json';
import containerB from '../assets/props/k_container_b.json';
import containerC from '../assets/props/k_container_c.json';
import pallet from '../assets/props/k_pallet.json';
import crate from '../assets/props/k_box.json';
import barrel from '../assets/props/k_barrel.json';
import lamp from '../assets/props/k_lamp.json';
import dumpster from '../assets/props/k_dumpster.json';
import trafficLight from '../assets/props/k_traffic_light.json';
import stopSign from '../assets/props/k_stop_sign.json';
import palmA from '../assets/props/palm_a.json';
import palmB from '../assets/props/palm_b.json';
import palmC from '../assets/props/palm_c.json';
import lighthouse from '../assets/props/lighthouse.json';
import containerShip from '../assets/props/container_ship.json';
import shipCargo from '../assets/props/k_ship_cargo.json';
import boatTug from '../assets/props/k_boat_tug.json';
import boatSail from '../assets/props/k_boat_sail.json';
import boatFishing from '../assets/props/k_boat_fishing.json';
import aptA from '../assets/props/tripo_apartment_2.json';
import garageDepot from '../assets/props/garage_depot.json';

/**
 * 3.0 depo mahallesi dekor modelleri (tools/prepare-prop.mjs türevleri; kaynak ve lisans: docs/V30_VARLIK_ENVANTERI.md).
 * - forklift_city: oyunun kendi Tripo forkliftinin (src/assets/forklift.json) şehir ölçeği türevi (≈900 üçgen;
 *   depo içi sahne 18 bin üçgenlik parçalı modeli kullanmaya devam eder).
 * - Kenney (CC0): sevkiyat konteynerleri (City Kit Industrial), palet/çöp konteyneri (Retro Urban Kit),
 *   koli/varil (Survival Kit), çift kollu sokak lambası (City Kit Roads). Doku/palet rengi köşe rengine pişirildi.
 * 3.4 kıyı: palmiye (3), deniz feneri, konteyner gemisi — kullanıcının Tripo modelleri (dokusuz; renk kuralla, V30 raporu);
 *   Kenney Watercraft Pack (CC0): kargo gemisi, römorkör, yelkenli, balıkçı teknesi. Boy: x ekseni 1 birim (gemiler), yükseklik 1 (palmiye/fener).
 * 3.4 binalar: kullanıcının dokulu Tripo "Mediterranean apartment" modeli (_2; doku köşe rengine pişirildi, --sloppy
 *   sadeleştirme ile ≈3.800 üçgen; yalnız yüksek grafik) — şehir dekorundaki kutu apartmanların bir kısmının yerine. _3 denendi: sadeleştirmede
 *   cephe pencereleri kayboldu (boş kutu göründü), kullanılmadı.
 * Geometri ilk kullanımda çözülür ve paylaşılır (userData.shared); çözme başarısız olursa çağıran eski kutu modele döner.
 */
export type PropModel = 'forklift_city' | 'container_a' | 'container_b' | 'container_c' | 'pallet' | 'crate' | 'barrel' | 'lamp' | 'dumpster' | 'traffic_light' | 'stop_sign'
  | 'palm_a' | 'palm_b' | 'palm_c' | 'lighthouse' | 'container_ship' | 'ship_cargo' | 'boat_tug' | 'boat_sail' | 'boat_fishing' | 'apt_a' | 'garage_depot';
type Lod = { triangles: number; bounds: { min: number[]; max: number[] }; positions: string; colors: string; indices: string };
type Raw = { name: string; source: string; sourceSha256: string; sourceTriangles: number; lods: { near: Lod; far: Lod | null } };
const RAW: Record<PropModel, Raw> = {
  forklift_city: forkliftCity as Raw, container_a: containerA as Raw, container_b: containerB as Raw, container_c: containerC as Raw,
  pallet: pallet as Raw, crate: crate as Raw, barrel: barrel as Raw, lamp: lamp as Raw, dumpster: dumpster as Raw,
  traffic_light: trafficLight as Raw, stop_sign: stopSign as Raw,
  palm_a: palmA as Raw, palm_b: palmB as Raw, palm_c: palmC as Raw, lighthouse: lighthouse as Raw, container_ship: containerShip as Raw,
  ship_cargo: shipCargo as Raw, boat_tug: boatTug as Raw, boat_sail: boatSail as Raw, boat_fishing: boatFishing as Raw,
  apt_a: aptA as Raw,
  // 3.11 kullanıcının garaj modeli (garage.glb): yalnız dış kabuk (duvar, çatı, kapılar, pencereler; iç donanım çıkarıldı)
  garage_depot: garageDepot as Raw,
};
export const PROP_MODELS = Object.keys(RAW) as PropModel[];

function bytes(b64: string) {
  const s = atob(b64), out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
const srgbToLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const geos = new Map<string, THREE.BufferGeometry>();
export function propGeometry(model: PropModel, lod: 'near' | 'far' = 'near') {
  const k = model + lod;
  let g = geos.get(k);
  if (g) return g;
  const r = (lod === 'far' && RAW[model].lods.far) || RAW[model].lods.near, { min, max } = r.bounds;
  const q = new Int16Array(bytes(r.positions).buffer), c = bytes(r.colors), idx = new Uint16Array(bytes(r.indices).buffer);
  const pos = new Float32Array(q.length), col = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) {
    const a = i % 3;
    pos[i] = min[a] + ((q[i] + 32768) / 65535) * (max[a] - min[a]);
    col[i] = srgbToLinear(c[i] / 255);
  }
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
  g.userData.shared = true;
  geos.set(k, g);
  return g;
}
let material: THREE.MeshStandardMaterial | null = null;
export function propMaterial() {
  if (!material) { material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 }); material.userData.shared = true; }
  return material;
}
/** Model boyutu (normalize birim): x, y, z */
export function propSize(model: PropModel) {
  const b = propGeometry(model).boundingBox!;
  return new THREE.Vector3(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
}
export interface PropPlacement { x: number; y?: number; z: number; rot: number; scale: number }
/** Bir modelin çok kopyası: tek InstancedMesh (gölge düşürür) */
export function propInstances(model: PropModel, list: PropPlacement[], lod: 'near' | 'far' = 'near', shadow = true) {
  const im = new THREE.InstancedMesh(propGeometry(model, lod), propMaterial(), Math.max(1, list.length));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
  list.forEach((c, i) => im.setMatrixAt(i, m.compose(p.set(c.x, c.y ?? 0, c.z), q.setFromAxisAngle(Y, c.rot), s.setScalar(c.scale))));
  im.count = list.length;
  im.castShadow = shadow; im.receiveShadow = true; im.name = `prop-${model}`;
  im.computeBoundingSphere();
  return im;
}
/** Tek kopya (bina modelleri içinde): paylaşılan geometri/malzeme; scale = normalize boyutun oyun birimi karşılığı */
export function propMesh(model: PropModel, scale: number, x = 0, y = 0, z = 0, rotY = 0) {
  const m = new THREE.Mesh(propGeometry(model), propMaterial());
  m.scale.setScalar(scale); m.position.set(x, y, z); m.rotation.y = rotY;
  m.castShadow = true; m.receiveShadow = true; m.name = `prop-${model}`;
  return m;
}
export const propSources = Object.fromEntries(PROP_MODELS.map((k) => [k, { source: RAW[k].source, sha256: RAW[k].sourceSha256, sourceTriangles: RAW[k].sourceTriangles, near: RAW[k].lods.near.triangles, far: RAW[k].lods.far?.triangles ?? RAW[k].lods.near.triangles }]));
