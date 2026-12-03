// Kullanıcının Tripo binek araç GLB modellerinden (sedan, SUV, hatchback…) park/sivil araç türevi üretir.
// Orijinal dosyalar değiştirilmez ve pakete konmaz.
//
// Kullanım: node tools/prepare-car.mjs <ad> <model.glb> <ön-yön: +x|-x|+z|-z> [üçgen hedefi, varsayılan 3600] [--keep=0,3,4]
//   ör. node tools/prepare-car.mjs sedan blue_sedan_3d_model.glb -x 3600 --keep=0,3,4,5,6
//   --keep: bağlı parçalar üçgen sayısına göre büyükten küçüğe sıralanır (0 = en büyük); yalnız verilen sıralar tutulur.
//   Sedan kaynağında araba gövdesi ve 4 tekerin yanında bir şarj istasyonu ve kaide de var; onlar bu seçenekle ayıklanır.
//
// İşlem:
//  1. Bütün sahne düğümleri dünya dönüşümleriyle birleştirilir (parça konumları korunur; ör. hatchback teker düğümleri).
//  2. Her ilkelin temel renk dokusu (JPEG veya PNG) köşe rengine pişirilir (3×3 ortalama). Normal/metal dokuları kullanılmaz:
//     oyun ölçeğinde (araba ≈0,3–0,5 birim) görünmezler ve tek dosyalık HTML'i büyütürler. Aracın kendi renkleri korunur.
//  3. Aynı konumdaki dikiş noktaları birleştirilir, renk korunarak sadeleştirilir (meshopt simplifyWithAttributes).
//  4. Oyun ekseni: ön +X, yukarı +Y, uzunluk 1 birime normalize, tekerler y=0'a oturur, ortalanmış.
// Çıktı: src/assets/cars/<ad>.json (konum int16, renk uint8, indeks uint16; base64) — iki ayrıntı düzeyi:
//   near ≈3600 üçgen (tek tek/yakın), far ≈520 üçgen (otoparklarda çok sayıda; CAR_FAR_TRIS ile değişir).
import fs from 'node:fs';
import crypto from 'node:crypto';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

const argv = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const KEEP = (process.argv.find((a) => a.startsWith('--keep=')) ?? '').slice(7).split(',').filter(Boolean).map(Number);
const [name, file, front = '+x', targetArg] = argv;
if (!name || !file || !/^[+-][xz]$/.test(front)) { console.error('Kullanım: node tools/prepare-car.mjs <ad> <glb> <+x|-x|+z|-z> [üçgen]'); process.exit(2); }
const TARGET = Number(targetArg ?? 3600);
const src = fs.readFileSync(file);
const jsonLen = src.readUInt32LE(12), gltf = JSON.parse(src.toString('utf8', 20, 20 + jsonLen));
const BIN = 20 + jsonLen + 8;
const COMP = { VEC3: 3, VEC2: 2, SCALAR: 1 };
const TYPES = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array };
function read(id) {
  const a = gltf.accessors[id], v = gltf.bufferViews[a.bufferView], T = TYPES[a.componentType];
  const n = a.count * COMP[a.type], start = BIN + (v.byteOffset || 0) + (a.byteOffset || 0);
  if (v.byteStride && v.byteStride !== COMP[a.type] * T.BYTES_PER_ELEMENT) throw new Error('aralıklı (interleaved) tampon desteklenmiyor');
  return new T(src.buffer.slice(src.byteOffset + start, src.byteOffset + start + n * T.BYTES_PER_ELEMENT));
}
const images = new Map();
function image(texIndex) {
  if (images.has(texIndex)) return images.get(texIndex);
  const img = gltf.images[gltf.textures[texIndex].source], v = gltf.bufferViews[img.bufferView];
  const bytes = src.subarray(BIN + (v.byteOffset || 0), BIN + (v.byteOffset || 0) + v.byteLength);
  const out = img.mimeType === 'image/png' ? (() => { const p = PNG.sync.read(Buffer.from(bytes)); return { width: p.width, height: p.height, data: p.data }; })()
    : jpeg.decode(bytes, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 2048 });
  images.set(texIndex, out);
  return out;
}

// 1) düğümler → dünya matrisleri
const P = [], C = [], I = [];
function visit(ni, parent) {
  const n = gltf.nodes[ni], m = new THREE.Matrix4();
  if (n.matrix) m.fromArray(n.matrix);
  else m.compose(new THREE.Vector3(...(n.translation ?? [0, 0, 0])), new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new THREE.Vector3(...(n.scale ?? [1, 1, 1])));
  const world = parent.clone().multiply(m);
  if (n.mesh !== undefined) for (const prim of gltf.meshes[n.mesh].primitives) {
    if ((prim.mode ?? 4) !== 4) continue;
    const pos = read(prim.attributes.POSITION), uv = prim.attributes.TEXCOORD_0 !== undefined ? read(prim.attributes.TEXCOORD_0) : null;
    const idx = prim.indices !== undefined ? read(prim.indices) : Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
    const mat = gltf.materials[prim.material ?? 0]?.pbrMetallicRoughness ?? {};
    const tex = mat.baseColorTexture ? image(mat.baseColorTexture.index) : null;
    const factor = mat.baseColorFactor ?? [1, 1, 1, 1];
    const base = P.length / 3, v3 = new THREE.Vector3();
    for (let i = 0; i < pos.length / 3; i++) {
      v3.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(world); P.push(v3.x, v3.y, v3.z);
      let r = 1, g = 1, b = 1;
      if (tex && uv) {
        const u = uv[i * 2] - Math.floor(uv[i * 2]), v = uv[i * 2 + 1] - Math.floor(uv[i * 2 + 1]);
        const cx = Math.min(tex.width - 1, Math.floor(u * tex.width)), cy = Math.min(tex.height - 1, Math.floor(v * tex.height));
        let sr = 0, sg = 0, sb = 0, k = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const x = Math.max(0, Math.min(tex.width - 1, cx + dx)), y = Math.max(0, Math.min(tex.height - 1, cy + dy)), o = (y * tex.width + x) * 4;
          sr += tex.data[o]; sg += tex.data[o + 1]; sb += tex.data[o + 2]; k++;
        }
        r = sr / k / 255; g = sg / k / 255; b = sb / k / 255;
      }
      C.push(r * factor[0], g * factor[1], b * factor[2]);
    }
    for (let i = 0; i < idx.length; i++) I.push(base + idx[i]);
  }
  for (const c of n.children ?? []) visit(c, world);
}
for (const root of gltf.scenes[gltf.scene ?? 0].nodes) visit(root, new THREE.Matrix4());
const sourceTriangles = I.length / 3;

// 2) eksen: ön +X, yere oturt, ortala, uzunluk 1
const turn = { '+x': 0, '-x': Math.PI, '+z': Math.PI / 2, '-z': -Math.PI / 2 }[front];
const rot = new THREE.Matrix4().makeRotationY(turn), v = new THREE.Vector3();
for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(rot); P[i] = v.x; P[i + 1] = v.y; P[i + 2] = v.z; }
let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i + k]); mx[k] = Math.max(mx[k], P[i + k]); }
const len = mx[0] - mn[0], cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2;
for (let i = 0; i < P.length; i += 3) { P[i] = (P[i] - cx) / len; P[i + 1] = (P[i + 1] - mn[1]) / len; P[i + 2] = (P[i + 2] - cz) / len; }

// 3) dikiş birleştirme + sadeleştirme
const key = new Map(), weld = new Uint32Array(P.length / 3), wp = [], wc = [], wn = [];
for (let i = 0; i < P.length / 3; i++) {
  const k = `${Math.round(P[i * 3] * 4e5)},${Math.round(P[i * 3 + 1] * 4e5)},${Math.round(P[i * 3 + 2] * 4e5)}`;
  let j = key.get(k);
  if (j === undefined) { j = wn.length; key.set(k, j); wp.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); wc.push(0, 0, 0); wn.push(0); }
  weld[i] = j; wc[j * 3] += C[i * 3]; wc[j * 3 + 1] += C[i * 3 + 1]; wc[j * 3 + 2] += C[i * 3 + 2]; wn[j]++;
}
for (let j = 0; j < wn.length; j++) for (let k = 0; k < 3; k++) wc[j * 3 + k] /= wn[j];
let pos = Float32Array.from(wp), col = Float32Array.from(wc), idx = Uint32Array.from(I, (i) => weld[i]);
let dropped = 0;
if (KEEP.length) {
  // bağlı parçalar (birleşim-bul)
  const parent = Int32Array.from({ length: wn.length }, (_, i) => i);
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  for (let t = 0; t < idx.length; t += 3) { const a = find(idx[t]), b = find(idx[t + 1]), c = find(idx[t + 2]); parent[b] = a; parent[find(c)] = a; }
  const count = new Map();
  for (let t = 0; t < idx.length; t += 3) { const r = find(idx[t]); count.set(r, (count.get(r) ?? 0) + 1); }
  const ranked = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([r]) => r);
  const keep = new Set(KEEP.map((k) => ranked[k]).filter((r) => r !== undefined));
  const out = [];
  for (let t = 0; t < idx.length; t += 3) if (keep.has(find(idx[t]))) out.push(idx[t], idx[t + 1], idx[t + 2]); else dropped++;
  idx = Uint32Array.from(out);
  // yere oturtma ve ortalama ayıklanmış geometriye göre yeniden yapılır
  let a0 = [Infinity, Infinity, Infinity], a1 = [-Infinity, -Infinity, -Infinity];
  for (const i of idx) for (let k = 0; k < 3; k++) { a0[k] = Math.min(a0[k], pos[i * 3 + k]); a1[k] = Math.max(a1[k], pos[i * 3 + k]); }
  const L2 = a1[0] - a0[0];
  pos = pos.map((v, j) => { const k = j % 3; return k === 1 ? (v - a0[1]) / L2 : (v - (a0[k] + a1[k]) / 2) / L2; });
  console.log({ components: ranked.length, kept: KEEP, droppedTriangles: dropped });
}
await MeshoptSimplifier.ready;
const b64 = (t) => Buffer.from(t.buffer, t.byteOffset, t.byteLength).toString('base64');
/** İki ayrıntı düzeyi: near (tek tek / yakın) ve far (otoparkta çok sayıda, şehir ölçeğinde) */
function lod(target) {
  const [s, err] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, col, 3, [0.8, 0.8, 0.8], null, Math.min(idx.length, target * 3), 1, []);
  let bmin = [Infinity, Infinity, Infinity], bmax = [-Infinity, -Infinity, -Infinity];
  for (const i of s) for (let k = 0; k < 3; k++) { bmin[k] = Math.min(bmin[k], pos[i * 3 + k]); bmax[k] = Math.max(bmax[k], pos[i * 3 + k]); }
  const remap = new Map(), qp = [], qc = [], qi = [];
  for (const old of s) {
    if (!remap.has(old)) {
      remap.set(old, remap.size);
      for (let k = 0; k < 3; k++) {
        qp.push(Math.round(((pos[old * 3 + k] - bmin[k]) / (bmax[k] - bmin[k])) * 65535 - 32768));
        qc.push(Math.round(Math.max(0, Math.min(1, col[old * 3 + k])) * 255));
      }
    }
    qi.push(remap.get(old));
  }
  return { triangles: qi.length / 3, vertices: remap.size, simplifyError: err, bounds: { min: bmin, max: bmax }, positions: b64(Int16Array.from(qp)), colors: b64(Uint8Array.from(qc)), indices: b64(Uint16Array.from(qi)) };
}
const near = lod(TARGET), far = lod(Number(process.env.CAR_FAR_TRIS ?? 520));
fs.mkdirSync('src/assets/cars', { recursive: true });
const out = {
  name, keptComponents: KEEP.length ? KEEP : 'hepsi', droppedTriangles: dropped, sourceSha256: crypto.createHash('sha256').update(src).digest('hex'), sourceTriangles, front,
  canonicalFront: '+X', axis: 'oyun: ön +X, yukarı +Y, uzunluk 1, tekerler y=0', lods: { near, far },
};
fs.writeFileSync(`src/assets/cars/${name}.json`, JSON.stringify(out));
console.log({ name, sourceTriangles, near: [near.triangles, +near.simplifyError.toFixed(4)], far: [far.triangles, +far.simplifyError.toFixed(4)], size: { l: 1, w: +(near.bounds.max[2] - near.bounds.min[2]).toFixed(3), h: +(near.bounds.max[1] - near.bounds.min[1]).toFixed(3) }, bytes: fs.statSync(`src/assets/cars/${name}.json`).size });
