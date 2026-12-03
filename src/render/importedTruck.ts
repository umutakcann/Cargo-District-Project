import * as THREE from 'three';
import data from '../assets/semiTruck.json';

/**
 * 2.8: kullanıcının Tripo "semi truck" modeli (tools/prepare-truck.mjs ile üretilen türev).
 * - Doku yok: kaynak dokular köşe rengine pişirildi; tek ortak malzeme (vertexColors).
 * - Boya parçaları (kabin = 1, kasa = 2) filo kaplamasının rengiyle boyanır; dokunun aydınlık/gölge ayrıntısı korunur.
 * - Teker parçaları aks gruplarıyla ayrı ağlardır; gerçek yer değiştirmeyle döner (rotation.z, aks oyun Z ekseninde).
 * Oyun ekseni: ön +X, yukarı +Y (prosedürel araçlarla aynı). Kaynak: ön +Z.
 */
export type TruckLod = 'detail' | 'city';
export const TRUCK_SCALE = 1.05;
type Part = { id: number; wheel: string | null; paint: number; positions: string; colors: string; indices: string };
type Lod = { triangles: number; parts: Part[] };
const D = data as unknown as { sourceSha256: string; sourceTriangles: number; bounds: { min: number[]; max: number[] }; lods: Record<TruckLod, Lod> };

function bytes(b64: string) {
  const s = atob(b64), out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
const srgbToLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

/** Çözülmüş parça (önbellekli): oyun koordinatında konum, doğrusal renk, indeks */
interface Decoded { id: number; wheel: string | null; paint: number; pos: Float32Array; col: Float32Array; idx: Uint16Array; avgLum: number }
const cache = new Map<TruckLod, Decoded[]>();
function decode(lod: TruckLod): Decoded[] {
  let d = cache.get(lod);
  if (d) return d;
  const { min, max } = D.bounds;
  d = D.lods[lod].parts.map((p) => {
    const q = new Int16Array(bytes(p.positions).buffer), c = bytes(p.colors), idx = new Uint16Array(bytes(p.indices).buffer);
    const n = q.length / 3, pos = new Float32Array(q.length), col = new Float32Array(q.length);
    let lum = 0;
    for (let i = 0; i < n; i++) {
      const s = [0, 1, 2].map((k) => min[k] + ((q[i * 3 + k] + 32768) / 65535) * (max[k] - min[k]));
      // kaynak (x, y, z) → oyun (z, y, -x): Y çevresinde +90°; ön +Z → +X
      pos[i * 3] = s[2] * TRUCK_SCALE; pos[i * 3 + 1] = (s[1] - min[1]) * TRUCK_SCALE; pos[i * 3 + 2] = -s[0] * TRUCK_SCALE;
      for (let k = 0; k < 3; k++) col[i * 3 + k] = srgbToLinear(c[i * 3 + k] / 255);
      lum += 0.2126 * col[i * 3] + 0.7152 * col[i * 3 + 1] + 0.0722 * col[i * 3 + 2];
    }
    return { id: p.id, wheel: p.wheel, paint: p.paint, pos, col, idx, avgLum: lum / Math.max(1, n) };
  });
  cache.set(lod, d);
  return d;
}

let material: THREE.MeshStandardMaterial | null = null;
/** Tüm kamyonlarda ortak malzeme (kaplama rengi köşe rengindedir) */
export function truckMaterial() {
  if (!material) { material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.12 }); material.userData.shared = true; }
  return material;
}

export interface TruckPaint { cab: number; body: number }
const geoCache = new Map<string, { body: THREE.BufferGeometry; wheels: { axle: string; geo: THREE.BufferGeometry; pivot: THREE.Vector3; radius: number }[] }>();

/** Parçaları birleştirir: gövde tek geometri, her aks ayrı geometri (pivot aks merkezinde). Boya ve LOD'a göre önbelleklenir. */
export function truckGeometries(lod: TruckLod, paint: TruckPaint) {
  const key = `${lod}|${paint.cab}|${paint.body}`;
  let g = geoCache.get(key);
  if (g) return g;
  const parts = decode(lod);
  const tint = [new THREE.Color(paint.cab), new THREE.Color(paint.body)]; // Color(hex) sRGB → doğrusal
  const build = (list: Decoded[], pivot: THREE.Vector3 | null) => {
    let nv = 0, ni = 0;
    for (const p of list) { nv += p.pos.length / 3; ni += p.idx.length; }
    const pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = new Uint32Array(ni);
    let ov = 0, oi = 0;
    for (const p of list) {
      for (let i = 0; i < p.pos.length / 3; i++) {
        for (let k = 0; k < 3; k++) pos[(ov + i) * 3 + k] = p.pos[i * 3 + k] - (pivot ? pivot.getComponent(k) : 0);
        if (p.paint) {
          const lum = 0.2126 * p.col[i * 3] + 0.7152 * p.col[i * 3 + 1] + 0.0722 * p.col[i * 3 + 2];
          const shade = Math.max(0.55, Math.min(1.25, lum / Math.max(1e-4, p.avgLum)));
          const t = tint[p.paint - 1];
          col[(ov + i) * 3] = t.r * shade; col[(ov + i) * 3 + 1] = t.g * shade; col[(ov + i) * 3 + 2] = t.b * shade;
        } else for (let k = 0; k < 3; k++) col[(ov + i) * 3 + k] = p.col[i * 3 + k];
      }
      for (let i = 0; i < p.idx.length; i++) idx[oi + i] = p.idx[i] + ov;
      ov += p.pos.length / 3; oi += p.idx.length;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(new THREE.BufferAttribute(nv < 65536 ? new Uint16Array(idx) : idx, 1));
    geo.computeVertexNormals(); geo.computeBoundingBox(); geo.computeBoundingSphere();
    geo.userData.shared = true; // araçlar arasında paylaşılır: disposeObject atlar
    return geo;
  };
  const axles = new Map<string, Decoded[]>();
  for (const p of parts) if (p.wheel) axles.set(p.wheel, [...(axles.get(p.wheel) ?? []), p]);
  const wheels = [...axles].map(([axle, list]) => {
    // aks merkezi: teker noktalarının X (oyun) ve Y sınır kutusu merkezi; yarıçap: yüksekliğin yarısı
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of list) for (let i = 0; i < p.pos.length; i += 3) { x0 = Math.min(x0, p.pos[i]); x1 = Math.max(x1, p.pos[i]); y0 = Math.min(y0, p.pos[i + 1]); y1 = Math.max(y1, p.pos[i + 1]); }
    const pivot = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, 0);
    return { axle, geo: build(list, pivot), pivot, radius: (y1 - y0) / 2 };
  });
  g = { body: build(parts.filter((p) => !p.wheel), null), wheels };
  geoCache.set(key, g);
  return g;
}

/** Kamyon nesnesi. wheels: aks ağları ve yarıçapları (dönüş için). Geometriler paylaşılır: dispose etmeyin (disposeTruckCache). */
export function importedTruck(lod: TruckLod, paint: TruckPaint) {
  const g = truckGeometries(lod, paint), mat = truckMaterial();
  const group = new THREE.Group();
  group.name = `tripo-semi-truck-${lod}`;
  const body = new THREE.Mesh(g.body, mat);
  body.castShadow = true; body.receiveShadow = true; body.name = 'truck-body';
  group.add(body);
  const wheels = g.wheels.map((w) => {
    const m = new THREE.Mesh(w.geo, mat);
    m.position.copy(w.pivot); m.castShadow = true; m.name = `truck-axle-${w.axle}`;
    group.add(m);
    return { mesh: m, radius: w.radius };
  });
  group.userData.sharedGeometry = true;
  group.userData.sourceSha256 = D.sourceSha256;
  return { group, wheels };
}

/** Geometri boyutları (kargo plakası/logo yerleşimi için) */
export function truckBounds(): THREE.Box3 {
  const g = truckGeometries('city', { cab: 0xffffff, body: 0xffffff });
  return g.body.boundingBox!.clone();
}

/** Kaynak bilgisi (rapor ve testler için) */
export const truckSource = { sha256: D.sourceSha256, sourceTriangles: D.sourceTriangles, triangles: { detail: D.lods.detail.triangles, city: D.lods.city.triangles } };
