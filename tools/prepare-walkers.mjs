// 3.4 yayalar: Kenney "Mini Characters" (CC0) iskeletli karakterlerinden oyun türevi.
// Orijinal GLB dosyaları değiştirilmez ve pakete konmaz; lisans: docs/lisanslar/kenney (License.txt, CC0).
//
// Kullanım: node tools/prepare-walkers.mjs <GLB klasörü> <çıktı.json> karakter-adı…
//
// Ne yapar:
// - Her karakterin gövde + baş ağını, iskeletini (7 eklem: root, iki bacak, gövde, iki kol, baş) ve "walk" ile "idle"
//   animasyonlarını okur. Köşeler tek eklemle (ağırlık 1) bağlı olmalıdır; değilse araç durur.
// - Oran düzeltmesi (toy görünümünü azaltmak için, kullanıcının "oyuncak görünmesin" isteği): baş eklem çevresinde
//   küçültülür, bacak ve gövde boyu uzatılır. Kemik dönüşleri (animasyon) aynen korunur; yalnız eklem uzaklıkları ve
//   eklem uzayındaki köşeler ölçeklenir. Böylece yürüme animasyonu Kenney'in kendi animasyonudur.
// - Yön: karakter +Z'ye bakar; oyunda ileri +X olduğu için Y çevresinde döndürülür. Boy 1'e normalize edilir.
// - Renk: Kenney paleti dokusundan tek piksel okunarak köşe rengine pişirilir (prepare-prop.mjs ile aynı yol).
// - Kareler: walk klibinden WALK eşit aralıklı kare, idle klibinden IDLE kare; her kare için 7 eklem dünya matrisi.
//   Oyunda köşe konumu = eklemMatrisi(kare) × eklem uzayındaki köşe (çalışma anında bir kez hesaplanıp dokuya yazılır).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PNG } from 'pngjs';
import * as THREE from 'three';

const [dir, outFile, ...names] = process.argv.slice(2);
if (!dir || !outFile || !names.length) { console.error('Kullanım: node tools/prepare-walkers.mjs <GLB klasörü> <çıktı.json> karakter…'); process.exit(2); }
const WALK = 12, IDLE = 6;
/** Eklem başına oran: [eklem adı] → ölçek (eklem uzayında) */
const SCALE = { 'leg-left': [1, 1.55, 1], 'leg-right': [1, 1.55, 1], torso: [0.92, 1.3, 0.95], 'arm-left': [0.9, 1.3, 0.9], 'arm-right': [0.9, 1.3, 0.9], head: [0.66, 0.66, 0.66], root: [1, 1, 1] };
const COMP = { VEC3: 3, VEC2: 2, SCALAR: 1, VEC4: 4, MAT4: 16 };
const TYPES = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array };

const out = { source: 'Kenney Mini Characters 1.0 (CC0)', walkFrames: WALK, idleFrames: IDLE, scale: SCALE, characters: [] };
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');

for (const name of names) {
  const file = path.join(dir, `${name}.glb`);
  const src = fs.readFileSync(file);
  const jsonLen = src.readUInt32LE(12), gltf = JSON.parse(src.toString('utf8', 20, 20 + jsonLen)), BIN = 20 + jsonLen + 8;
  const read = (id) => {
    const a = gltf.accessors[id], v = gltf.bufferViews[a.bufferView], T = TYPES[a.componentType];
    const n = a.count * COMP[a.type], start = BIN + (v.byteOffset || 0) + (a.byteOffset || 0);
    if (v.byteStride && v.byteStride !== COMP[a.type] * T.BYTES_PER_ELEMENT) throw new Error('aralıklı tampon desteklenmiyor');
    return new T(src.buffer.slice(src.byteOffset + start, src.byteOffset + start + n * T.BYTES_PER_ELEMENT));
  };
  const png = PNG.sync.read(fs.readFileSync(path.join(dir, decodeURI(gltf.images[0].uri))));
  const nodes = gltf.nodes;
  const parent = new Map();
  nodes.forEach((n, i) => (n.children ?? []).forEach((c) => parent.set(c, i)));
  const skin = gltf.skins[0];
  const joints = skin.joints;
  const jname = joints.map((j) => nodes[j].name);
  // eklem ölçeği: ebeveyn eklemin boy ölçeği (y) çocuğun konumuna uygulanır
  const scaleOf = (ni) => SCALE[nodes[ni].name] ?? [1, 1, 1];
  const localTRS = (ni, anim) => {
    const n = nodes[ni];
    const t = new THREE.Vector3(...(n.translation ?? [0, 0, 0])), r = new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])), s = new THREE.Vector3(...(n.scale ?? [1, 1, 1]));
    if (anim?.[ni]?.translation) t.fromArray(anim[ni].translation);
    if (anim?.[ni]?.rotation) r.fromArray(anim[ni].rotation);
    // oran: ebeveyn ölçeği çocuğun ebeveyne uzaklığına; bacaklar uzayınca gövde de yükselir (root'un çocuğu)
    const p = parent.get(ni);
    if (p !== undefined) {
      const ps = scaleOf(p);
      t.multiply(new THREE.Vector3(...ps));
      if (nodes[ni].name === 'torso') t.y *= SCALE['leg-left'][1];
    }
    return new THREE.Matrix4().compose(t, r, s);
  };
  const world = (anim) => {
    const W = new Map();
    const get = (ni) => {
      if (W.has(ni)) return W.get(ni);
      const p = parent.get(ni);
      const m = (p === undefined ? new THREE.Matrix4() : get(p).clone()).multiply(localTRS(ni, anim));
      W.set(ni, m); return m;
    };
    return joints.map((j) => get(j));
  };
  // animasyon örnekleme (LINEAR; rotasyon slerp)
  const sample = (clipName, t) => {
    const clip = gltf.animations.find((a) => a.name === clipName);
    const res = {};
    for (const ch of clip.channels) {
      const s = clip.samplers[ch.sampler], times = read(s.input), vals = read(s.output), k = ch.target.path === 'rotation' ? 4 : 3;
      let i = 0; while (i < times.length - 2 && times[i + 1] <= t) i++;
      const f = times.length > 1 ? Math.min(1, Math.max(0, (t - times[i]) / (times[i + 1] - times[i] || 1))) : 0;
      const a = Array.from(vals.slice(i * k, i * k + k)), b = Array.from(vals.slice((i + 1) * k, (i + 1) * k + k));
      let v;
      if (k === 4) v = new THREE.Quaternion().fromArray(a).slerp(new THREE.Quaternion().fromArray(b.length ? b : a), f).toArray();
      else v = a.map((x, q) => x + ((b[q] ?? x) - x) * f);
      (res[ch.target.node] ??= {})[ch.target.path] = v;
    }
    return res;
  };
  const dur = (clipName) => { const clip = gltf.animations.find((a) => a.name === clipName); return Math.max(...clip.samplers.map((s) => gltf.accessors[s.input].max[0])); };

  // bağ (bind) pozu: köşe kendi ekleminin uzayına (ters bağ matrisi), sonra eklem ölçeği
  const P = [], J = [], Cc = [], I = [];
  for (const ni of nodes.map((n, i) => i).filter((i) => nodes[i].mesh !== undefined)) {
    const sk = gltf.skins[nodes[ni].skin];
    const ib = read(sk.inverseBindMatrices);
    for (const prim of gltf.meshes[nodes[ni].mesh].primitives) {
      const pos = read(prim.attributes.POSITION), uv = read(prim.attributes.TEXCOORD_0), jn = read(prim.attributes.JOINTS_0), wt = read(prim.attributes.WEIGHTS_0), idx = read(prim.indices);
      const base = P.length / 3;
      for (let v = 0; v < pos.length / 3; v++) {
        // tek eklem (rigid) beklenir
        let best = 0; for (let q = 1; q < 4; q++) if (wt[v * 4 + q] > wt[v * 4 + best]) best = q;
        if (wt[v * 4 + best] < 0.999) throw new Error(`${name}: köşe ${v} birden çok ekleme bağlı (${Array.from(wt.slice(v * 4, v * 4 + 4))})`);
        const jl = jn[v * 4 + best], jIdx = joints.indexOf(sk.joints[jl]);
        const m = new THREE.Matrix4().fromArray(ib, jl * 16);
        const p = new THREE.Vector3(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]).applyMatrix4(m);
        p.multiply(new THREE.Vector3(...(SCALE[jname[jIdx]] ?? [1, 1, 1])));
        P.push(p.x, p.y, p.z); J.push(jIdx);
        const u = uv[v * 2] - Math.floor(uv[v * 2]), w = uv[v * 2 + 1] - Math.floor(uv[v * 2 + 1]);
        const cx = Math.min(png.width - 1, Math.floor(u * png.width)), cy = Math.min(png.height - 1, Math.floor(w * png.height)), o = (cy * png.width + cx) * 4;
        Cc.push(png.data[o], png.data[o + 1], png.data[o + 2]);
      }
      for (const k of idx) I.push(base + k);
    }
  }
  // kareler: eklem dünya matrisleri (oran düzeltilmiş iskelet)
  const frames = [];
  const wd = dur('walk'), id = dur('idle');
  for (let f = 0; f < WALK; f++) frames.push(world(sample('walk', (f / WALK) * wd)));
  for (let f = 0; f < IDLE; f++) frames.push(world(sample('idle', (f / IDLE) * id)));
  // normalize: boy 1, taban y=0, +Z → +X (Y çevresinde +90°), merkez x/z = 0 (walk karesi 0'a göre)
  const rot = new THREE.Matrix4().makeRotationY(Math.PI / 2);
  const box = new THREE.Box3();
  const v3 = new THREE.Vector3();
  for (let v = 0; v < J.length; v++) box.expandByPoint(v3.set(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]).applyMatrix4(frames[0][J[v]]));
  const H = box.max.y - box.min.y;
  const norm = new THREE.Matrix4().makeScale(1 / H, 1 / H, 1 / H).multiply(rot).multiply(new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2));
  const mats = new Float32Array(frames.length * joints.length * 12);
  frames.forEach((fr, f) => fr.forEach((m, j) => {
    const e = norm.clone().multiply(m).elements; // sütun öncelikli 4x4 → ilk üç satır (12 değer, sütun sırasıyla)
    const o = (f * joints.length + j) * 12;
    for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) mats[o + c * 3 + r] = e[c * 4 + r];
  }));
  // konum int16 (eklem uzayı sınırlarıyla)
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let v = 0; v < J.length; v++) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], P[v * 3 + a]); max[a] = Math.max(max[a], P[v * 3 + a]); }
  const q = new Int16Array(P.length);
  for (let i = 0; i < P.length; i++) { const a = i % 3; q[i] = Math.round(((P[i] - min[a]) / (max[a] - min[a] || 1)) * 65535 - 32768); }
  out.characters.push({
    name, sha256: crypto.createHash('sha256').update(src).digest('hex'), vertices: J.length, triangles: I.length / 3, joints: jname,
    bounds: { min, max }, positions: b64(q), joints8: b64(Uint8Array.from(J)), colors: b64(Uint8Array.from(Cc)), indices: b64(Uint16Array.from(I)), matrices: b64(mats),
  });
  console.log(`${name}: ${J.length} köşe, ${I.length / 3} üçgen, ${frames.length} kare, ham boy ${H.toFixed(3)}`);
}
fs.writeFileSync(outFile, JSON.stringify(out));
console.log(`${outFile}: ${(fs.statSync(outFile).size / 1024).toFixed(0)} KB`);
