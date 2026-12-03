// Kullanıcının çevre/dekor GLB modellerinden (Tripo palmiye, deniz feneri, gemi; Kenney tekneleri…) oyun türevi üretir.
// Orijinal dosyalar değiştirilmez ve pakete konmaz. Kenney paketleri CC0 lisanslıdır (paketlerdeki License.txt).
//
// Kullanım: node tools/prepare-prop.mjs <ad> <model.glb> [--front=+x|-x|+z|-z] [--norm=height|length] [--tris=1500] [--far=400]
//                                      [--paint=palm|lighthouse|ship] [--nearest]
//   --norm=height : yükseklik 1 (ağaç, fener) · --norm=length : X boyu 1 (gemi, tekne; ön +X)
//   --paint       : dokusuz (tek gri renk) Tripo modelleri için geometriye dayalı boyama kuralı. Kural yalnız şekle bakar
//                   (yükseklik, eksene uzaklık); modelin kendi rengi yoksa oyunda düz gri görünmesin diye vardır.
//   --sloppy      : topolojiden bağımsız sadeleştirme (dikişleri kaynaşmayan dokulu ağlar)
//   --nearest     : doku tek pikselden okunur (Kenney renk paleti dokusu: 3×3 ortalama komşu renkleri karıştırır)
// Doku: gömülü (bufferView) ya da dış dosya (uri, GLB'nin klasörüne göre; Kenney "Textures/colormap.png").
// Çıktı: src/assets/props/<ad>.json — near/far iki ayrıntı düzeyi, konum int16, renk uint8, indeks uint16 (base64).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

const opt = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).split('=')[1];
const flag = (k) => process.argv.includes(`--${k}`);
const [name, file] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!name || !file) { console.error('Kullanım: node tools/prepare-prop.mjs <ad> <glb> [--front=+x] [--norm=height] [--tris=1500] [--far=400] [--paint=…] [--nearest]'); process.exit(2); }
const SLOPPY = flag('sloppy');
const FRONT = opt('front', '+x'), NORM = opt('norm', 'height'), TRIS = Number(opt('tris', 1500)), FAR = Number(opt('far', 400)), PAINT = opt('paint', ''), NEAREST = flag('nearest');
const src = fs.readFileSync(file);
// .json girişi: oyunun kendi türev ağı (ör. src/assets/forklift.json — konum/indeks dizileri, dokusuz)
const RAWJSON = file.endsWith('.json') ? JSON.parse(src.toString('utf8')) : null;
const jsonLen = RAWJSON ? 0 : src.readUInt32LE(12), gltf = RAWJSON ? { scenes: [{ nodes: [] }], nodes: [] } : JSON.parse(src.toString('utf8', 20, 20 + jsonLen));
const BIN = 20 + jsonLen + 8;
const COMP = { VEC3: 3, VEC2: 2, SCALAR: 1, VEC4: 4 };
const TYPES = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array };
function read(id) {
  const a = gltf.accessors[id], v = gltf.bufferViews[a.bufferView], T = TYPES[a.componentType];
  const n = a.count * COMP[a.type], start = BIN + (v.byteOffset || 0) + (a.byteOffset || 0);
  if (v.byteStride && v.byteStride !== COMP[a.type] * T.BYTES_PER_ELEMENT) throw new Error('aralıklı (interleaved) tampon desteklenmiyor');
  return new T(src.buffer.slice(src.byteOffset + start, src.byteOffset + start + n * T.BYTES_PER_ELEMENT));
}
const decode = (bytes, mime) => mime === 'image/png' || bytes[0] === 0x89
  ? (() => { const p = PNG.sync.read(Buffer.from(bytes)); return { width: p.width, height: p.height, data: p.data }; })()
  : jpeg.decode(bytes, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 2048 });
const images = new Map();
function image(texIndex) {
  if (images.has(texIndex)) return images.get(texIndex);
  const img = gltf.images[gltf.textures[texIndex].source];
  let bytes;
  if (img.uri) bytes = fs.readFileSync(path.join(path.dirname(file), decodeURI(img.uri)));
  else { const v = gltf.bufferViews[img.bufferView]; bytes = src.subarray(BIN + (v.byteOffset || 0), BIN + (v.byteOffset || 0) + v.byteLength); }
  const out = decode(bytes, img.mimeType);
  images.set(texIndex, out);
  return out;
}

// 1) düğümler → dünya matrisleri, doku → köşe rengi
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
    const base = P.length / 3, v3 = new THREE.Vector3(), R = NEAREST ? 0 : 1;
    for (let i = 0; i < pos.length / 3; i++) {
      v3.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(world); P.push(v3.x, v3.y, v3.z);
      let r = 1, g = 1, b = 1;
      if (tex && uv) {
        const u = uv[i * 2] - Math.floor(uv[i * 2]), v = uv[i * 2 + 1] - Math.floor(uv[i * 2 + 1]);
        const cx = Math.min(tex.width - 1, Math.floor(u * tex.width)), cy = Math.min(tex.height - 1, Math.floor(v * tex.height));
        let sr = 0, sg = 0, sb = 0, k = 0;
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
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
if (RAWJSON) { P.push(...RAWJSON.positions); I.push(...RAWJSON.indices); for (let i = 0; i < P.length / 3; i++) C.push(1, 1, 1); }
// kaynak koordinatındaki boyama (döndürmeden önce): forklift bölgeleri src/render/importedForklift.ts forkliftSurface ile aynı
const SOURCE_PAINT = {
  forklift(x, y, z) {
    const front = Math.hypot((x + 0.012) / 0.118, (y - 0.112) / 0.118), rear = Math.hypot((x - 0.365) / 0.08, (y - 0.077) / 0.08);
    let k = 0;
    if (Math.abs(z) > 0.115 && (front < 1.08 || rear < 1.08)) k = (front < 0.53 || rear < 0.53) && Math.abs(z) > 0.158 ? 2 : 1;
    else if (x < -0.065) k = 2; else if (y > 0.31 || y < 0.075) k = 1;
    return [[0.14, 0.5, 0.54], [0.16, 0.2, 0.23], [0.39, 0.46, 0.5]][k];
  },
};
if (SOURCE_PAINT[PAINT]) for (let i = 0; i < P.length; i += 3) { const c = SOURCE_PAINT[PAINT](P[i], P[i + 1], P[i + 2]); C[i] = c[0]; C[i + 1] = c[1]; C[i + 2] = c[2]; }
const sourceTriangles = I.length / 3;

// 2) eksen: ön +X, yere oturt, ortala, normalize (yükseklik ya da boy 1)
const turn = { '+x': 0, '-x': Math.PI, '+z': -Math.PI / 2, '-z': Math.PI / 2 }[FRONT];
const rot = new THREE.Matrix4().makeRotationY(turn), v = new THREE.Vector3();
for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(rot); P[i] = v.x; P[i + 1] = v.y; P[i + 2] = v.z; }
const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i + k]); mx[k] = Math.max(mx[k], P[i + k]); }
const L = NORM === 'length' ? mx[0] - mn[0] : mx[1] - mn[1], cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2;
for (let i = 0; i < P.length; i += 3) { P[i] = (P[i] - cx) / L; P[i + 1] = (P[i + 1] - mn[1]) / L; P[i + 2] = (P[i + 2] - cz) / L; }
const H = (mx[1] - mn[1]) / L;

// 3) dokusuz Tripo modelleri için şekle dayalı boyama
const hash = (a, b, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const mix = (a, b, t) => a.map((x, k) => x + (b[k] - x) * t);
const PAINTERS = {
  // gövde: eksene yakın ve tepe altında → kahverengi halka dokulu; yapraklar → yeşil tonları (uca doğru açık)
  palm(x, y, z) {
    if (!this.ax) { let sx = 0, sz = 0, k = 0; for (let i = 0; i < P.length; i += 3) if (P[i + 1] < 0.15 * H) { sx += P[i]; sz += P[i + 2]; k++; } this.ax = [sx / k, sz / k]; }
    const d = Math.hypot(x - this.ax[0], z - this.ax[1]);
    if (d < 0.07 && y < 0.68 * H) { const band = 0.88 + 0.12 * Math.sin(y * 95); return [0.47 * band, 0.35 * band, 0.23 * band]; }
    const t = Math.min(1, d / 0.45), n = hash(Math.round(x * 40), Math.round(z * 40), Math.round(y * 40));
    return mix(mix([0.16, 0.40, 0.14], [0.36, 0.62, 0.22], t), [0.48, 0.66, 0.25], n * 0.35);
  },
  // taş kaide, beyaz kule + iki kırmızı bant, koyu fener camı, kırmızı külah
  lighthouse(x, y, z) {
    if (y < 0.065 * H) return [0.62, 0.6, 0.55];
    if (y > 0.9 * H) return [0.72, 0.16, 0.13];
    if (y > 0.8 * H) return [0.2, 0.25, 0.3];
    if (y > 0.76 * H) return [0.32, 0.34, 0.36];
    const r = Math.hypot(x, z);
    if (y < 0.2 * H && r > 0.17) return [0.93, 0.91, 0.86]; // bekçi kulübesi
    if ((y > 0.32 * H && y < 0.42 * H) || (y > 0.55 * H && y < 0.65 * H)) return [0.78, 0.17, 0.14];
    return [0.95, 0.95, 0.92];
  },
  // gövde lacivert + kırmızı su altı; köprü üstü yapı beyaz (en yüksek uçta); konteynerler renkli bloklar
  ship(x, y, z) {
    if (this.bridge === undefined) {
      let a = 0, b = 0; for (let i = 0; i < P.length; i += 3) { if (P[i] < -0.3) a = Math.max(a, P[i + 1]); if (P[i] > 0.3) b = Math.max(b, P[i + 1]); }
      this.bridge = a > b ? -1 : 1;
    }
    if (y < 0.03 * H / 0.24) return [0.62, 0.16, 0.12];
    if (y < 0.085 * H / 0.24) return [0.11, 0.19, 0.33];
    if (x * this.bridge > 0.36) return [0.93, 0.93, 0.9];
    const pal = [[0.18, 0.43, 0.62], [0.75, 0.33, 0.23], [0.25, 0.54, 0.35], [0.85, 0.64, 0.23], [0.55, 0.58, 0.6], [0.65, 0.22, 0.2]];
    return pal[Math.floor(hash(Math.floor(x * 28), Math.floor(y * 55), Math.floor(z * 6)) * pal.length)];
  },
};
// kraft: dokunun aydınlık farkı korunarak oluklu mukavva tonuna çekilir (depodaki mevcut kolilerle aynı renk ailesi)
if (PAINT === 'kraft') {
  for (let i = 0; i < C.length; i += 3) {
    const L = 0.2126 * C[i] + 0.7152 * C[i + 1] + 0.0722 * C[i + 2], k = Math.min(1.25, 0.55 + L);
    C[i] = 0.74 * k; C[i + 1] = 0.62 * k; C[i + 2] = 0.46 * k;
  }
} else if (PAINT && !SOURCE_PAINT[PAINT]) {
  const p = PAINTERS[PAINT]; if (!p) throw new Error('bilinmeyen boyama kuralı ' + PAINT);
  for (let i = 0; i < P.length; i += 3) { const c = p.call(p, P[i], P[i + 1], P[i + 2]); C[i] = c[0]; C[i + 1] = c[1]; C[i + 2] = c[2]; }
}

// 4) dikiş birleştirme + sadeleştirme (iki ayrıntı düzeyi)
const key = new Map(), weld = new Uint32Array(P.length / 3), wp = [], wc = [], wn = [];
for (let i = 0; i < P.length / 3; i++) {
  // aynı konum + aynı renk birleşir (palet sınırlarında renk taşmasın)
  const k = `${Math.round(P[i * 3] * 4e5)},${Math.round(P[i * 3 + 1] * 4e5)},${Math.round(P[i * 3 + 2] * 4e5)},${Math.round(C[i * 3] * 50)},${Math.round(C[i * 3 + 1] * 50)},${Math.round(C[i * 3 + 2] * 50)}`;
  let j = key.get(k);
  if (j === undefined) { j = wn.length; key.set(k, j); wp.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); wc.push(0, 0, 0); wn.push(0); }
  weld[i] = j; wc[j * 3] += C[i * 3]; wc[j * 3 + 1] += C[i * 3 + 1]; wc[j * 3 + 2] += C[i * 3 + 2]; wn[j]++;
}
for (let j = 0; j < wn.length; j++) for (let k = 0; k < 3; k++) wc[j * 3 + k] /= wn[j];
const pos = Float32Array.from(wp), col = Float32Array.from(wc), idx = Uint32Array.from(I, (i) => weld[i]);
await MeshoptSimplifier.ready;
const b64 = (t) => Buffer.from(t.buffer, t.byteOffset, t.byteLength).toString('base64');
function lod(target) {
  // --sloppy: dokulu Tripo binaları gibi her köşesi ayrı renkli (kaynaşmayan) ağlar için topolojiden bağımsız sadeleştirme
  const [s, err] = target * 3 >= idx.length ? [idx, 0] : SLOPPY ? MeshoptSimplifier.simplifySloppy(idx, pos, 3, null, target * 3, 0.02)
    : MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, col, 3, [0.8, 0.8, 0.8], null, target * 3, 1, []);
  const bmin = [Infinity, Infinity, Infinity], bmax = [-Infinity, -Infinity, -Infinity];
  for (const i of s) for (let k = 0; k < 3; k++) { bmin[k] = Math.min(bmin[k], pos[i * 3 + k]); bmax[k] = Math.max(bmax[k], pos[i * 3 + k]); }
  const remap = new Map(), qp = [], qc = [], qi = [];
  for (const old of s) {
    if (!remap.has(old)) {
      remap.set(old, remap.size);
      for (let k = 0; k < 3; k++) {
        qp.push(Math.round(((pos[old * 3 + k] - bmin[k]) / Math.max(1e-9, bmax[k] - bmin[k])) * 65535 - 32768));
        qc.push(Math.round(Math.max(0, Math.min(1, col[old * 3 + k])) * 255));
      }
    }
    qi.push(remap.get(old));
  }
  if (remap.size > 65535) throw new Error('köşe sayısı uint16 sınırını aşıyor');
  return { triangles: qi.length / 3, vertices: remap.size, simplifyError: err, bounds: { min: bmin, max: bmax }, positions: b64(Int16Array.from(qp)), colors: b64(Uint8Array.from(qc)), indices: b64(Uint16Array.from(qi)) };
}
const near = lod(TRIS), far = FAR >= near.triangles ? null : lod(FAR); // far yoksa çalışma zamanı near'ı kullanır
fs.mkdirSync('src/assets/props', { recursive: true });
const out = {
  name, source: path.basename(file).replace(/^[0-9a-f]{8}-/, ''), sourceSha256: crypto.createHash('sha256').update(src).digest('hex'), sourceTriangles,
  front: FRONT, norm: NORM, paint: PAINT || null, axis: NORM === 'length' ? 'ön +X, boy 1, taban y=0' : 'yükseklik 1, taban y=0, ortalanmış', lods: { near, far },
};
fs.writeFileSync(`src/assets/props/${name}.json`, JSON.stringify(out));
const b = near.bounds;
console.log({ name, sourceTriangles, near: near.triangles, far: far?.triangles ?? 'near', size: { x: +(b.max[0] - b.min[0]).toFixed(3), y: +(b.max[1] - b.min[1]).toFixed(3), z: +(b.max[2] - b.min[2]).toFixed(3) }, kb: Math.round(fs.statSync(`src/assets/props/${name}.json`).size / 1024) });
