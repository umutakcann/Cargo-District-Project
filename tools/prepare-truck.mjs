// Kullanıcının Tripo "semi truck" GLB modelinden oyun türevi üretir. Orijinal dosya değiştirilmez ve pakete konmaz.
// Kullanım: node tools/prepare-truck.mjs <semi_truck_3d_model.glb> [--stats]
//
// Kaynak: 101 parça (tripo_part_N), her parçanın kendi JPEG dokusu var (~2,4 milyon üçgen, 58 MB).
// Türev:
//  1. Her parçanın dokusu köşe noktası UV'sinden 3×3 ortalamayla örneklenip KÖŞE RENGİNE pişirilir (oyunda doku/indirme yok).
//  2. Parçalar renk özniteliği korunarak ayrı ayrı sadeleştirilir (meshopt simplifyWithAttributes) → iki ayrıntı düzeyi:
//     'detail' (depo içi yakın görünüm) ve 'city' (şehir haritası).
//  3. Boya grupları (PAINT): kabin ve kasa parçaları oyunda filo kaplamasının rengiyle, dokunun aydınlık/gölge ayrıntısı
//     korunarak boyanır (ücretli kaplamalar bu modelde de çalışır). Diğer parçalar (lastik, cam, krom, şasi) pişmiş renkte kalır.
//  4. Teker parçaları (WHEELS) aks gruplarıyla ayrı kalır: oyunda gerçek yer değiştirmeyle döner.
// Çıktı: src/assets/semiTruck.json (konumlar int16, renkler uint8, indeksler uint16; base64).
import fs from 'node:fs';
import crypto from 'node:crypto';
import jpeg from 'jpeg-js';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

const file = process.argv[2];
if (!file) { console.error('Kullanım: node tools/prepare-truck.mjs <glb>'); process.exit(2); }
const src = fs.readFileSync(file);
const jsonLen = src.readUInt32LE(12), gltf = JSON.parse(src.toString('utf8', 20, 20 + jsonLen));
const BIN = 20 + jsonLen + 8;
const COMP = { VEC3: 3, VEC2: 2, SCALAR: 1 };
function read(id, Type) {
  const a = gltf.accessors[id], v = gltf.bufferViews[a.bufferView];
  const n = a.count * COMP[a.type], start = BIN + (v.byteOffset || 0) + (a.byteOffset || 0);
  return new Type(src.buffer.slice(src.byteOffset + start, src.byteOffset + start + n * Type.BYTES_PER_ELEMENT));
}
function image(materialIndex) {
  const tex = gltf.materials[materialIndex].pbrMetallicRoughness.baseColorTexture.index;
  const img = gltf.images[gltf.textures[tex].source], v = gltf.bufferViews[img.bufferView];
  const bytes = src.subarray(BIN + (v.byteOffset || 0), BIN + (v.byteOffset || 0) + v.byteLength);
  return jpeg.decode(bytes, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 1024 });
}

// ---- Parça yapılandırması (kaynak yan/üst görünüş önizlemeleriyle belirlendi; bkz. docs/V28_DURUM_RAPORU.md) ----
// Aks grupları: aynı aks çizgisindeki sağ/sol teker parçaları birlikte döner.
export const WHEELS = { 5: 'drive1', 10: 'drive1', 13: 'steer', 17: 'steer', 14: 'trailer2', 18: 'trailer2', 16: 'trailer3', 8: 'trailer3', 15: 'trailer1', 21: 'trailer1' };
// Boya grupları: 1 = kabin, 2 = kasa/römork.
// Kasa/römork: tavan, yan paneller, arka kapı, iskelet; kabin: kabin kabuğu, yanlar, tavan, yan basamak, spoyler.
const DEFAULT_PAINT = { 2: 2, 3: 2, 4: 2, 7: 2, 9: 2, 23: 2, 30: 2, 32: 2, 38: 2, 28: 2, 20: 2, 12: 1, 22: 1, 11: 1, 35: 1, 36: 1 };
export const PAINT = process.env.TRUCK_PAINT ? JSON.parse(process.env.TRUCK_PAINT) : DEFAULT_PAINT;
const BUDGET = { detail: 22000, city: 5200 };

const parts = [];
for (let m = 0; m < gltf.meshes.length; m++) {
  const prim = gltf.meshes[m].primitives[0];
  let pos = read(prim.attributes.POSITION, Float32Array); const uv = read(prim.attributes.TEXCOORD_0, Float32Array);
  let idx = read(prim.indices, Uint32Array);
  if (idx.length < 30) continue; // 2 üçgenlik boş yardımcı parça
  const img = image(prim.material);
  let col = new Float32Array(pos.length);
  for (let i = 0; i < pos.length / 3; i++) {
    let u = uv[i * 2] - Math.floor(uv[i * 2]), v = uv[i * 2 + 1] - Math.floor(uv[i * 2 + 1]);
    const cx = Math.min(img.width - 1, Math.floor(u * img.width)), cy = Math.min(img.height - 1, Math.floor(v * img.height));
    let r = 0, g = 0, b = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = Math.max(0, Math.min(img.width - 1, cx + dx)), y = Math.max(0, Math.min(img.height - 1, cy + dy)), o = (y * img.width + x) * 4;
      r += img.data[o]; g += img.data[o + 1]; b += img.data[o + 2]; n++;
    }
    col[i * 3] = r / n / 255; col[i * 3 + 1] = g / n / 255; col[i * 3 + 2] = b / n / 255;
  }
  // UV dikişlerinde aynı konumdaki ayrık noktalar birleştirilir (aksi hâlde sadeleştirici dikişleri kilitler); renk ortalanır
  const key = new Map(), weld = new Uint32Array(pos.length / 3), wp = [], wc = [], wn = [];
  for (let i = 0; i < pos.length / 3; i++) {
    const k = `${Math.round(pos[i * 3] * 2e5)},${Math.round(pos[i * 3 + 1] * 2e5)},${Math.round(pos[i * 3 + 2] * 2e5)}`;
    let j = key.get(k);
    if (j === undefined) { j = wn.length; key.set(k, j); wp.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); wc.push(0, 0, 0); wn.push(0); }
    weld[i] = j; wc[j * 3] += col[i * 3]; wc[j * 3 + 1] += col[i * 3 + 1]; wc[j * 3 + 2] += col[i * 3 + 2]; wn[j]++;
  }
  for (let j = 0; j < wn.length; j++) for (let k = 0; k < 3; k++) wc[j * 3 + k] /= wn[j];
  const widx = new Uint32Array(idx.length); for (let i = 0; i < idx.length; i++) widx[i] = weld[idx[i]];
  pos = Float32Array.from(wp); col = Float32Array.from(wc); idx = widx;
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity], avg = [0, 0, 0];
  for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i + k]); mx[k] = Math.max(mx[k], pos[i + k]); avg[k] += col[i + k] * 3 / pos.length; }
  parts.push({ id: m, pos, col, idx, mn, mx, avg });
}
const sourceTriangles = parts.reduce((s, p) => s + p.idx.length / 3, 0);
if (process.argv.includes('--stats')) {
  for (const p of parts) console.log(p.id, p.idx.length / 3, p.mn.map((x) => x.toFixed(3)).join(','), p.mx.map((x) => x.toFixed(3)).join(','), p.avg.map((x) => Math.round(x * 255)).join(','));
}
let gmin = [Infinity, Infinity, Infinity], gmax = [-Infinity, -Infinity, -Infinity];
for (const p of parts) for (let k = 0; k < 3; k++) { gmin[k] = Math.min(gmin[k], p.mn[k]); gmax[k] = Math.max(gmax[k], p.mx[k]); }

await MeshoptSimplifier.ready;
const b64 = (typed) => Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength).toString('base64');
function lod(budget) {
  const ratio = budget / sourceTriangles, out = [];
  let tris = 0, maxErr = 0;
  for (const p of parts) {
    const isWheel = p.id in WHEELS;
    // tekerler yuvarlaklığını korusun diye oransal olarak biraz daha fazla üçgen alır
    const target = Math.max(isWheel ? 96 : 24, Math.round(p.idx.length / 3 * ratio * (isWheel ? 1.6 : 1))) * 3;
    const [s, err] = MeshoptSimplifier.simplifyWithAttributes(p.idx, p.pos, 3, p.col, 3, [0.6, 0.6, 0.6], null, target, 1, []);
    maxErr = Math.max(maxErr, err);
    const remap = new Map(), qp = [], qc = [], qi = [];
    for (const old of s) {
      if (!remap.has(old)) {
        remap.set(old, remap.size);
        for (let k = 0; k < 3; k++) {
          qp.push(Math.round(((p.pos[old * 3 + k] - gmin[k]) / (gmax[k] - gmin[k])) * 65535 - 32768));
          qc.push(Math.round(Math.max(0, Math.min(1, p.col[old * 3 + k])) * 255));
        }
      }
      qi.push(remap.get(old));
    }
    if (remap.size > 65535) throw new Error('parça 65535 noktadan büyük');
    tris += qi.length / 3;
    out.push({ id: p.id, wheel: WHEELS[p.id] ?? null, paint: PAINT[p.id] ?? 0, positions: b64(Int16Array.from(qp)), colors: b64(Uint8Array.from(qc)), indices: b64(Uint16Array.from(qi)) });
  }
  return { triangles: tris, simplifyError: maxErr, parts: out };
}
const result = {
  sourceSha256: crypto.createHash('sha256').update(src).digest('hex'), sourceTriangles, sourceParts: gltf.meshes.length,
  bounds: { min: gmin, max: gmax }, axis: 'kaynak: ön +Z, yukarı +Y',
  lods: { detail: lod(BUDGET.detail), city: lod(BUDGET.city) },
};
fs.writeFileSync('src/assets/semiTruck.json', JSON.stringify(result));
console.log({ sourceTriangles, detail: result.lods.detail.triangles, city: result.lods.city.triangles, err: [result.lods.detail.simplifyError, result.lods.city.simplifyError], bytes: fs.statSync('src/assets/semiTruck.json').size });
