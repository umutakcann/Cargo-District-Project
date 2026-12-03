import * as THREE from 'three';
import sedan from '../assets/cars/sedan.json';
import suv from '../assets/cars/suv.json';
import hatchback from '../assets/cars/hatchback.json';
// 3.11 kullanıcının araç paketi (fbx.zip, düşük poligon; Blender ile GLB'ye çevrildi, renk paleti köşe rengine pişirildi)
import classic from '../assets/cars/classic.json';
import minivan from '../assets/cars/minivan.json';
import muscle from '../assets/cars/muscle.json';
import pickup from '../assets/cars/pickup.json';
import police from '../assets/cars/police.json';
import sport from '../assets/cars/sport.json';

/**
 * 2.9: kullanıcının binek araç modelleri (Tripo sedan, SUV; hatchback optimize paketi) — park etmiş araçlar.
 * tools/prepare-car.mjs türevleri: doku köşe rengine pişirildi, ≈3,6 bin üçgen, aracın kendi renkleri korunur.
 * Geometri 1 birim uzunlukta, ön +X, tekerler y=0'da. Aynı model çok kez çizilirken InstancedMesh kullanılır
 * (model başına tek çizim çağrısı); tek tek kullanımda geometri ve malzeme paylaşılır (userData.shared).
 */
export type CarModel = 'sedan' | 'suv' | 'hatchback' | 'classic' | 'minivan' | 'muscle' | 'pickup' | 'police' | 'sport';
/** Sıra trafik/otopark dağılımını belirler: polis aracı listede bir kez (≈1/9) */
export const CAR_MODELS: CarModel[] = ['sedan', 'classic', 'suv', 'pickup', 'hatchback', 'minivan', 'muscle', 'sport', 'police'];
type Lod = { triangles: number; bounds: { min: number[]; max: number[] }; positions: string; colors: string; indices: string };
type Raw = { canonicalFront?: string; name: string; sourceSha256: string; sourceTriangles: number; lods: { near: Lod; far: Lod } };
/** near ≈3600 üçgen (tek tek, yakın görünüm), far ≈500 üçgen (otoparkta çok sayıda) */
export type CarLod = 'near' | 'far';
const RAW: Record<CarModel, Raw> = { sedan: sedan as Raw, suv: suv as Raw, hatchback: hatchback as Raw, classic: classic as Raw, minivan: minivan as Raw, muscle: muscle as Raw, pickup: pickup as Raw, police: police as Raw, sport: sport as Raw };
/** Gerçek dünya boyuna göre oyun uzunluğu oranı (sedan ≈4,7 m, kompakt SUV ≈4,3 m, hatchback ≈4,0 m) */
export const CAR_LENGTH_RATIO: Record<CarModel, number> = { sedan: 1, suv: 0.92, hatchback: 0.86, classic: 1, minivan: 0.98, muscle: 0.97, pickup: 1.1, police: 1, sport: 0.95 };

function bytes(b64: string) {
  const s = atob(b64), out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
const srgbToLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

// Baked Kenney imports face -X despite their original axis metadata. Normalize once for every consumer.
export const CAR_FRONT_YAW: Record<CarModel, number> = { sedan: 0, suv: 0, hatchback: 0, classic: Math.PI, minivan: Math.PI, muscle: Math.PI, pickup: Math.PI, police: Math.PI, sport: Math.PI };

const geos = new Map<string, THREE.BufferGeometry>();
export function carGeometry(model: CarModel, lod: CarLod = 'near') {
  let g = geos.get(model + lod);
  if (g) return g;
  const r = RAW[model].lods[lod], { min, max } = r.bounds;
  const q = new Int16Array(bytes(r.positions).buffer), c = bytes(r.colors), idx = new Uint16Array(bytes(r.indices).buffer);
  const pos = new Float32Array(q.length), col = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) {
    const k = i % 3;
    pos[i] = min[k] + ((q[i] + 32768) / 65535) * (max[k] - min[k]);
    col[i] = srgbToLinear(c[i] / 255);
  }
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  if (RAW[model].canonicalFront !== '+X' && CAR_FRONT_YAW[model]) g.rotateY(CAR_FRONT_YAW[model]);
  g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
  g.userData.shared = true;
  geos.set(model + lod, g);
  return g;
}
/** Model boyutu (uzunluk 1'e göre): genişlik ve yükseklik */
export function carSize(model: CarModel) {
  const b = carGeometry(model).boundingBox!;
  return { width: b.max.z - b.min.z, height: b.max.y - b.min.y };
}

let material: THREE.MeshStandardMaterial | null = null;
export function carMaterial() {
  if (!material) { material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15 }); material.userData.shared = true; }
  return material;
}

/** Tek park etmiş araç (bina otoparkları). length: oyun birimi; önü yerel +X. */
export function carMesh(model: CarModel, length = 0.36) {
  const m = new THREE.Mesh(carGeometry(model), carMaterial());
  m.scale.setScalar(length * CAR_LENGTH_RATIO[model]);
  m.castShadow = true; m.receiveShadow = true; m.name = `car-${model}`;
  return m;
}

export interface CarPlacement { model: CarModel; x: number; z: number; rot: number; length: number }
/** Çok sayıda park aracı: model başına bir InstancedMesh. Döner değer gruba eklenir; geometri/malzeme paylaşılır. */
export function carInstances(list: CarPlacement[], lod: CarLod = 'far') {
  const group = new THREE.Group();
  group.name = 'parked-cars';
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (const model of CAR_MODELS) {
    const mine = list.filter((c) => c.model === model);
    if (!mine.length) continue;
    const im = new THREE.InstancedMesh(carGeometry(model, lod), carMaterial(), mine.length);
    mine.forEach((c, i) => { const L = c.length * CAR_LENGTH_RATIO[model]; im.setMatrixAt(i, m.compose(p.set(c.x, 0, c.z), q.setFromAxisAngle(Y, c.rot), s.set(L, L, L))); });
    im.castShadow = true; im.receiveShadow = true; im.name = `cars-${model}`;
    im.computeBoundingSphere();
    group.add(im);
  }
  return group;
}

export const carSources = Object.fromEntries(CAR_MODELS.map((k) => [k, { sha256: RAW[k].sourceSha256, sourceTriangles: RAW[k].sourceTriangles, near: RAW[k].lods.near.triangles, far: RAW[k].lods.far.triangles }])) as Record<CarModel, { sha256: string; sourceTriangles: number; near: number; far: number }>;
