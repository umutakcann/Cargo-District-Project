import * as THREE from 'three';
import data from '../assets/people.json';
import type { FigureLook, FigurePose } from './figures';

/**
 * 3.7 şehir yayaları: kullanıcının Tripo AI ile ürettiği 5 yarı gerçekçi insan modeli (erkek, kadın, çocuk, yaşlı erkek,
 * yaşlı kadın). Hazırlık: tools/prepare-people.mjs (boy 1'e normalize, +X'e bakar, 512 px doku, 4 ağırlıklı deri;
 * iskeleti olmayan modellere Tripo iskeleti aktarıldı; yürüme ve bekleme prosedürel).
 *
 * Çizim: karakter başına tek InstancedMesh (5 karakter → en çok 5 çizim çağrısı). Animasyon GPU'da: her karakterin
 * kareleri (12 yürüme + 6 bekleme) çalışma anında bir kez deri matrislerinden hesaplanır ve bir veri dokusuna yazılır
 * (konum + normal; normaller UV dikişlerinde kopmasın diye kaynaşık köşelerden). Köşe gölgelendiricisi örnek başına kare
 * numarasını (aFrame) okur, iki kare arasında doğrusal karıştırır. Kare hızı yürüme fazından gelir: yaya durunca
 * (duraklatma, "Hareketi azalt") animasyon da durur.
 *
 * Arayüz FigureBatch ile aynıdır (setLook / setCount / setPose / commit / pickMesh); ambient yayaları bunu kullanır.
 * İnşaat işçileri (kask, çekiç) prosedürel FigureBatch'te kalır.
 */
interface Raw {
  name: string; height: number; vertices: number; triangles: number; joints: number; welded: number;
  bounds: { min: number[]; max: number[] }; positions: string; uvs: string; joints4: string; weights4: string; weld: string;
  indices: string; matrices: string; texture: string;
}
const RAW = data as unknown as { walkFrames: number; idleFrames: number; characters: Raw[] };
export const WALK_FRAMES = RAW.walkFrames;
export const IDLE_FRAMES = RAW.idleFrames;
export const WALKER_MODELS = RAW.characters.map((c) => c.name);
/** Karakterin göreli boyu (yetişkin erkek 1; çocuk daha kısa) */
export const WALKER_HEIGHTS = RAW.characters.map((c) => c.height ?? 1);
/** Oyundaki boy (dünya birimi). Kat yüksekliği 0,42 ≈ 3 m, binek araç 0,42 ≈ 4,5 m → insan ≈ 0,2 (okunurluk için gerçeğin biraz üstünde; eski figür 0,26 idi) */
export const WALKER_HEIGHT = 0.2;

function bytes(b64: string) {
  const s = atob(b64), out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export interface WalkerAsset { geometry: THREE.BufferGeometry; vat: THREE.DataTexture; frames: number; vertices: number; map: THREE.Texture | null; rows: number }
/** Kare dokusu genişliği: telefonlarda en büyük doku 4096 olabilir; köşeler satırlara sarılır (köşe v → x=v%W, y=⌊v/W⌋) */
export const VAT_WIDTH = 2048;
/** (kare f, köşe v) → doku dizisindeki RGBA başlangıcı. normal=true: normal yarısı */
export function vatIndex(a: { vertices: number; frames: number; rows: number }, f: number, v: number, normal = false) {
  const y = (normal ? a.frames + f : f) * a.rows + Math.floor(v / VAT_WIDTH), x = v % VAT_WIDTH;
  return (y * VAT_WIDTH + x) * 4;
}
const cache = new Map<number, WalkerAsset>();

/** Doku (tarayıcıda; başsız testte görüntü yoktur → null, malzeme düz renge düşer) */
function loadMap(url: string): THREE.Texture | null {
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  const t = new THREE.Texture(img);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false; // glTF UV yönü
  t.anisotropy = 2;
  img.onload = () => { t.needsUpdate = true; };
  img.src = url;
  return t;
}

/** Karakterin geometrisi ve kare dokusu (ilk kullanımda üretilir, paylaşılır) */
export function walkerAsset(k: number): WalkerAsset {
  const hit = cache.get(k);
  if (hit) return hit;
  const r = RAW.characters[k];
  const V = r.vertices, F = WALK_FRAMES + IDLE_FRAMES, NJ = r.joints;
  const q = new Int16Array(bytes(r.positions).buffer), j4 = bytes(r.joints4), w4 = bytes(r.weights4);
  const idx = new Uint16Array(bytes(r.indices).buffer), weld = new Uint16Array(bytes(r.weld).buffer), uv16 = new Uint16Array(bytes(r.uvs).buffer);
  const mats = new Float32Array(bytes(r.matrices).buffer);
  const rest = new Float32Array(V * 3);
  for (let i = 0; i < rest.length; i++) { const a = i % 3; rest[i] = r.bounds.min[a] + ((q[i] + 32768) / 65535) * (r.bounds.max[a] - r.bounds.min[a]); }
  // kareler: konum = Σ ağırlık × deriMatrisi(kare, eklem) × dinlenme konumu; normal: kaynaşık köşelerde yüz normali toplamı
  const rows = Math.ceil(V / VAT_WIDTH), lay = { vertices: V, frames: F, rows };
  const tex = new Float32Array(VAT_WIDTH * rows * F * 2 * 4);
  const pos = new Float32Array(V * 3), acc = new Float32Array(r.welded * 3);
  for (let f = 0; f < F; f++) {
    for (let v = 0; v < V; v++) {
      const x = rest[v * 3], y = rest[v * 3 + 1], z = rest[v * 3 + 2];
      let ox = 0, oy = 0, oz = 0;
      for (let s = 0; s < 4; s++) {
        const w = w4[v * 4 + s] / 255;
        if (w <= 0) continue;
        const o = (f * NJ + j4[v * 4 + s]) * 12;
        ox += w * (mats[o] * x + mats[o + 3] * y + mats[o + 6] * z + mats[o + 9]);
        oy += w * (mats[o + 1] * x + mats[o + 4] * y + mats[o + 7] * z + mats[o + 10]);
        oz += w * (mats[o + 2] * x + mats[o + 5] * y + mats[o + 8] * z + mats[o + 11]);
      }
      pos[v * 3] = ox; pos[v * 3 + 1] = oy; pos[v * 3 + 2] = oz;
    }
    acc.fill(0);
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const e1x = pos[b] - pos[a], e1y = pos[b + 1] - pos[a + 1], e1z = pos[b + 2] - pos[a + 2];
      const e2x = pos[c] - pos[a], e2y = pos[c + 1] - pos[a + 1], e2z = pos[c + 2] - pos[a + 2];
      const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      for (const vi of [idx[t], idx[t + 1], idx[t + 2]]) { const u = weld[vi] * 3; acc[u] += nx; acc[u + 1] += ny; acc[u + 2] += nz; }
    }
    for (let v = 0; v < V; v++) {
      const p = vatIndex(lay, f, v), n = vatIndex(lay, f, v, true), u = weld[v] * 3;
      const l = Math.hypot(acc[u], acc[u + 1], acc[u + 2]) || 1;
      tex[p] = pos[v * 3]; tex[p + 1] = pos[v * 3 + 1]; tex[p + 2] = pos[v * 3 + 2]; tex[p + 3] = 1;
      tex[n] = acc[u] / l; tex[n + 1] = acc[u + 1] / l; tex[n + 2] = acc[u + 2] / l; tex[n + 3] = 0;
    }
  }
  const vat = new THREE.DataTexture(tex, VAT_WIDTH, rows * F * 2, THREE.RGBAFormat, THREE.FloatType);
  vat.minFilter = vat.magFilter = THREE.NearestFilter; vat.needsUpdate = true;
  // çizim geometrisi: konum/normal = ilk yürüme karesi (sınır kutusu ve gölgelendiricisiz yedek), UV
  const g = new THREE.BufferGeometry();
  const p0 = new Float32Array(V * 3), n0 = new Float32Array(V * 3);
  for (let v = 0; v < V; v++) for (let a = 0; a < 3; a++) { p0[v * 3 + a] = tex[vatIndex(lay, 0, v) + a]; n0[v * 3 + a] = tex[vatIndex(lay, 0, v, true) + a]; }
  g.setAttribute('position', new THREE.BufferAttribute(p0, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(n0, 3));
  const uv = new Float32Array(V * 2);
  for (let i = 0; i < uv.length; i++) uv[i] = uv16[i] / 65535;
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  g.userData.shared = true;
  const asset = { geometry: g, vat, frames: F, vertices: V, map: loadMap(r.texture), rows };
  cache.set(k, asset);
  return asset;
}

/** Köşe gölgelendiricisine kare dokusu okuma (renk + derinlik malzemesi aynı kodu kullanır) */
function patchVat(shader: { vertexShader: string; uniforms: Record<string, THREE.IUniform> }, vat: THREE.DataTexture, normals: boolean, rows: number) {
  shader.uniforms.cdVat = { value: vat };
  shader.vertexShader = `attribute float aFrame;\nuniform highp sampler2D cdVat;\n
    // kare (veya normal yarısında kare+F) → satır bloğu; köşe VAT_WIDTH ile sarılır
    vec4 cdVatAt(int fr){ return texelFetch(cdVat, ivec2(gl_VertexID % ${VAT_WIDTH}, fr * ${rows} + gl_VertexID / ${VAT_WIDTH}), 0); }
    void cdFrames(float fr, out int f0, out int f1, out float k){
      float a = floor(fr); k = fr - a; f0 = int(a);
      f1 = f0 < ${WALK_FRAMES} ? (f0 + 1) % ${WALK_FRAMES} : ${WALK_FRAMES} + (f0 - ${WALK_FRAMES} + 1) % ${IDLE_FRAMES};
    }\n` + shader.vertexShader;
  if (normals) shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `
    int cdF0, cdF1; float cdK; cdFrames(aFrame, cdF0, cdF1, cdK);
    vec3 objectNormal = normalize(mix(cdVatAt(${WALK_FRAMES + IDLE_FRAMES} + cdF0).xyz, cdVatAt(${WALK_FRAMES + IDLE_FRAMES} + cdF1).xyz, cdK));
    #ifdef USE_TANGENT
      vec3 objectTangent = vec3( tangent.xyz );
    #endif`);
  shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
    ${normals ? '' : 'int cdF0, cdF1; float cdK; cdFrames(aFrame, cdF0, cdF1, cdK);'}
    vec3 transformed = mix(cdVatAt(cdF0).xyz, cdVatAt(cdF1).xyz, cdK);
    #ifdef USE_ALPHAHASH
      vPosition = vec3( position );
    #endif`);
}

export class WalkerBatch {
  readonly root = new THREE.Group();
  readonly capacity: number;
  private parts: { mesh: THREE.InstancedMesh; frame: THREE.InstancedBufferAttribute; height: number }[] = [];
  private looks: (FigureLook | undefined)[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();
  private Y = new THREE.Vector3(0, 1, 0);
  private zero = new THREE.Matrix4().makeScale(0, 0, 0);
  private n = 0;

  constructor(capacity: number, detail: 'low' | 'high' = 'high', models = detail === 'high' ? WALKER_MODELS.length : 4) {
    this.capacity = Math.max(0, capacity);
    const K = Math.max(1, Math.min(models, WALKER_MODELS.length));
    // düşük kalitede 4 karakter (erkek, kadın, çocuk, yaşlı kadın): daha az çizim çağrısı
    const pick = K >= WALKER_MODELS.length ? WALKER_MODELS.map((_, i) => i) : [0, 1, 2, 4].slice(0, K);
    for (const k of pick) {
      const a = walkerAsset(k);
      const per = Math.max(1, Math.ceil(this.capacity / pick.length));
      const mat = new THREE.MeshStandardMaterial({ map: a.map, color: a.map ? 0xffffff : 0xb9aa98, roughness: 0.82 });
      mat.onBeforeCompile = (sh) => patchVat(sh, a.vat, true, a.rows);
      mat.customProgramCacheKey = () => `walker-vat-${k}`;
      const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      depth.onBeforeCompile = (sh) => patchVat(sh, a.vat, false, a.rows);
      depth.customProgramCacheKey = () => `walker-vat-depth-${k}`;
      const mesh = new THREE.InstancedMesh(a.geometry, mat, per);
      const frame = new THREE.InstancedBufferAttribute(new Float32Array(per), 1);
      frame.setUsage(THREE.DynamicDrawUsage);
      // geometri paylaşılır: kare özniteliği ağa özel bir kopya geometride tutulur
      mesh.geometry = a.geometry.clone();
      mesh.geometry.setAttribute('aFrame', frame);
      mesh.customDepthMaterial = depth;
      mesh.count = 0;
      mesh.frustumCulled = false;
      // 3.7: gölge geçişi yok (figür ekranda ~30 px; yeni modeller eskisinin ~4 katı köşe — telefon bütçesi)
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.name = `walker-${WALKER_MODELS[k]}`;
      this.parts.push({ mesh, frame, height: WALKER_HEIGHTS[k] });
      this.root.add(mesh);
    }
  }

  private slot(i: number) { const V = this.parts.length; return { part: this.parts[i % V], j: Math.floor(i / V) }; }

  setLook(i: number, l: FigureLook) { this.looks[i] = l; }

  setCount(n: number) {
    this.n = Math.max(0, Math.min(this.capacity, n));
    const V = this.parts.length;
    this.parts.forEach((p, v) => { p.mesh.count = Math.min(p.mesh.instanceMatrix.count, Math.max(0, Math.ceil((this.n - v) / V))); });
  }

  get count() { return this.n; }

  setPose(i: number, pose: FigurePose) {
    const l = this.looks[i];
    if (!l || i >= this.capacity) return;
    const { part, j } = this.slot(i);
    if (j >= part.mesh.instanceMatrix.count) return;
    if (pose.scale <= 0.0001) { part.mesh.setMatrixAt(j, this.zero); return; }
    const H = WALKER_HEIGHT * part.height * l.height * pose.scale;
    this.q.setFromAxisAngle(this.Y, -pose.heading);
    part.mesh.setMatrixAt(j, this.m.compose(this.p.set(pose.x, pose.y, pose.z), this.q, this.s.set(H, H, H)));
    const cyc = pose.phase / (Math.PI * 2);
    const f = pose.walking ? (((cyc % 1) + 1) % 1) * WALK_FRAMES : WALK_FRAMES + (((cyc * 0.35) % 1 + 1) % 1) * IDLE_FRAMES;
    part.frame.setX(j, Math.min(f, WALK_FRAMES + IDLE_FRAMES - 1e-3));
  }

  commit() {
    for (const p of this.parts) { p.mesh.instanceMatrix.needsUpdate = true; p.frame.needsUpdate = true; }
  }

  /** Test/rapor: örneğin kare değeri */
  frameOf(i: number) { const { part, j } = this.slot(i); return part.frame.getX(j); }
  get meshes() { return this.parts.map((p) => p.mesh); }
  get pickMesh() { return this.parts[0]?.mesh ?? null; }

  dispose() {
    for (const p of this.parts) {
      p.mesh.geometry.dispose(); // kopya geometri (paylaşılan öznitelikler ana geometride kalır)
      (p.mesh.material as THREE.Material).dispose();
      p.mesh.customDepthMaterial?.dispose();
      p.mesh.dispose();
    }
  }
}
