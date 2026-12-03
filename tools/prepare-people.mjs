// 3.7 yayalar: Tripo AI ile üretilmiş yarı gerçekçi insan modellerinden oyun türevi (kullanıcının kendi üretimi).
// Kullanım (araç bağımlılıkları projede değil, ayrı kurulur):
//   npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp three
//   node tools/prepare-people.mjs <çıktı.json> <iskelet-kaynağı.glb> ad=dosya.glb …
//
// Ne yapar:
// - Her modelin ağını, UV'sini ve kaplamasını okur (meshopt/quantization çözülür). Boy 1'e, ayak tabanı y=0'a,
//   gövde merkezi x=z=0'a getirilir. Model +X'e bakar (oyunda ileri +X).
// - İskeleti olan model (Tripo 78 kemik) kendi iskeletini ve ağırlıklarını kullanır. İskeleti olmayan modele
//   kaynak modelin iskeleti aktarılır: eklem konumları iki modelin sınır kutusuna göre ölçeklenir, köşe ağırlıkları
//   kaynakta en yakın 4 köşeden uzaklıkla harmanlanır.
// - Yürüme (12 kare) ve bekleme (6 kare) prosedüreldir (dünya eksenlerinde eklem dönüşleri): uyluk/diz/ayak, kol
//   sallanması (bacaklarla zıt), kolların gövdeye yaklaştırılması (A-pozundan doğal duruşa), kalça dönüşü, hafif zıplama.
// - Kare başına yalnız kullanılan eklemlerin deri matrisi (3×4) yazılır. Oyun köşeleri çalışma anında bir kez hesaplar
//   (src/render/walkers.ts) ve GPU kare dokusuna yazar; normaller UV dikişlerinde kopmasın diye kaynaşık köşelerle.
// - Kaplama 512×512 JPEG'e küçültülür.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';

const [outFile, skelFile, ...pairs] = process.argv.slice(2);
if (!outFile || !skelFile || !pairs.length) { console.error('Kullanım: node tools/prepare-people.mjs <çıktı.json> <iskelet.glb> ad=dosya.glb …'); process.exit(2); }
const WALK = 12, IDLE = 6, TEX = 512;
/** Oyundaki göreli boy (yetişkin erkek = 1). Model boyları 1'e normalize edildiği için burada verilir. */
const HEIGHT = { man: 1, woman: 0.95, child: 0.7, oldman: 0.97, oldwoman: 0.92 };
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const m4 = (arr) => new THREE.Matrix4().fromArray(arr);

/** GLB → { pos: Float32 (rest, model uzayı), uv, idx, skin?: {joints, weights}, bones?: [{name,parent,world}] , image } */
async function load(file) {
  const doc = await io.read(file);
  const root = doc.getRoot();
  const node = root.listNodes().find((n) => n.getMesh());
  const prim = node.getMesh().listPrimitives()[0];
  const P = prim.getAttribute('POSITION'), UV = prim.getAttribute('TEXCOORD_0'), I = prim.getIndices();
  const n = P.getCount();
  const raw = new Float32Array(n * 3), uv = new Float32Array(n * 2), e = [];
  for (let i = 0; i < n; i++) { P.getElement(i, e); raw.set(e, i * 3); UV.getElement(i, e); uv.set(e.slice(0, 2), i * 2); }
  const idx = new Uint32Array(I.getCount()); for (let i = 0; i < idx.length; i++) idx[i] = I.getScalar(i);
  const tex = prim.getMaterial()?.getBaseColorTexture();
  const image = Buffer.from(tex.getImage());
  const skinDef = node.getSkin();
  const pos = new Float32Array(n * 3);
  if (!skinDef) {
    const W = m4(node.getWorldMatrix()), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) { v.fromArray(raw, i * 3).applyMatrix4(W); v.toArray(pos, i * 3); }
    return { pos, uv, idx, image, n };
  }
  const jointsN = skinDef.listJoints();
  const ibmA = skinDef.getInverseBindMatrices();
  const ibm = jointsN.map((_, j) => m4(ibmA.getElement(j, [])));
  const world = jointsN.map((jn) => m4(jn.getWorldMatrix()));
  const bones = jointsN.map((jn, j) => ({ name: jn.getName(), parent: jointsN.indexOf(jn.getParentNode()), world: world[j] }));
  const J = prim.getAttribute('JOINTS_0'), Wt = prim.getAttribute('WEIGHTS_0');
  const joints = new Uint8Array(n * 4), weights = new Float32Array(n * 4);
  const skinM = world.map((w, j) => w.clone().multiply(ibm[j]));
  const v = new THREE.Vector3(), acc = new THREE.Vector3(), tmp = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    J.getElement(i, e); const jj = [...e]; Wt.getElement(i, e); const ww = [...e];
    const s = ww.reduce((a, b) => a + b, 0) || 1;
    acc.set(0, 0, 0); v.fromArray(raw, i * 3);
    for (let k = 0; k < 4; k++) { joints[i * 4 + k] = jj[k]; weights[i * 4 + k] = ww[k] / s; if (ww[k] > 0) acc.addScaledVector(tmp.copy(v).applyMatrix4(skinM[jj[k]]), ww[k] / s); }
    acc.toArray(pos, i * 3);
  }
  return { pos, uv, idx, image, n, skin: { joints, weights }, bones };
}

/** Boy 1, taban y=0, x/z merkez 0 */
function normalizer(pos) {
  const b = new THREE.Box3().setFromArray(pos);
  const h = b.max.y - b.min.y, c = b.getCenter(new THREE.Vector3());
  return new THREE.Matrix4().makeScale(1 / h, 1 / h, 1 / h).multiply(new THREE.Matrix4().makeTranslation(-c.x, -b.min.y, -c.z));
}
const apply = (pos, M) => { const v = new THREE.Vector3(); for (let i = 0; i < pos.length; i += 3) { v.fromArray(pos, i).applyMatrix4(M); v.toArray(pos, i); } };

const skel = await load(skelFile);
{ const N = normalizer(skel.pos); apply(skel.pos, N); skel.bones.forEach((b) => b.world.premultiply(N)); }
const skelBox = new THREE.Box3().setFromArray(skel.pos);
// kaynak köşe bölgesi: en ağır eklemin zinciri
const chainOf = (name) => /^L_(Thigh|Calf|Foot|Toe|Knee)/.test(name) ? 1 : /^R_(Thigh|Calf|Foot|Toe|Knee)/.test(name) ? 2
  : /^L_(Upperarm|Forearm|Hand|Elbow|Thumb|Index|Mid|Ring|Pinky)/.test(name) ? 3 : /^R_(Upperarm|Forearm|Hand|Elbow|Thumb|Index|Mid|Ring|Pinky)/.test(name) ? 4 : 0;
const region = new Uint8Array(skel.pos.length / 3);
for (let i = 0; i < region.length; i++) {
  let bj = 0, bw = -1; for (let q = 0; q < 4; q++) if (skel.skin.weights[i * 4 + q] > bw) { bw = skel.skin.weights[i * 4 + q]; bj = skel.skin.joints[i * 4 + q]; }
  region[i] = chainOf(skel.bones[bj].name);
}

/** İskeletsiz modele kaynak iskeleti ve ağırlıkları aktarır */
function transfer(m) {
  const tb = new THREE.Box3().setFromArray(m.pos);
  const ss = skelBox.getSize(new THREE.Vector3()), ts = tb.getSize(new THREE.Vector3());
  // kaynak → hedef: eksen başına ölçek (sınır kutusu)
  const map = (p) => new THREE.Vector3((p.x - skelBox.min.x) / ss.x * ts.x + tb.min.x, (p.y - skelBox.min.y) / ss.y * ts.y + tb.min.y, (p.z - skelBox.min.z) / ss.z * ts.z + tb.min.z);
  const bones = skel.bones.map((b) => {
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    b.world.decompose(p, q, s);
    return { name: b.name, parent: b.parent, world: new THREE.Matrix4().compose(map(p), q, s) };
  });
  const sp = skel.pos, sn = sp.length / 3, mapped = new Float32Array(sp.length);
  for (let i = 0; i < sn; i++) map(new THREE.Vector3().fromArray(sp, i * 3)).toArray(mapped, i * 3);
  // hedef köşenin bölgesi: eşlenmiş kemik parçalarına uzaklıkla (parmak pantolona değse de kol bölgesinde kalır)
  const jp = Object.fromEntries(bones.map((b) => [b.name, new THREE.Vector3().setFromMatrixPosition(b.world)]));
  // parça: [başlangıç, bitiş, bölge, yarıçap] — uzaklık yüzeye göre (eksene uzaklık − yarıçap): kolun yanındaki
  // kazak gövdeye, pantolona değen parmak ele kalır
  const seg = (a, b, r, rad) => ({ a: jp[a], b: jp[b], r, rad });
  const SEG = [
    ...['L', 'R'].flatMap((sd, k) => [seg(`${sd}_Thigh`, `${sd}_Calf`, 1 + k, 0.075), seg(`${sd}_Calf`, `${sd}_Foot`, 1 + k, 0.045), seg(`${sd}_Foot`, `${sd}_ToeBase`, 1 + k, 0.035),
      seg(`${sd}_Upperarm`, `${sd}_Forearm`, 3 + k, 0.036), seg(`${sd}_Forearm`, `${sd}_Hand`, 3 + k, 0.03), { a: jp[`${sd}_Hand`], b: jp[`${sd}_Hand`].clone().lerp(jp[`${sd}_Mid3`], 1.7), r: 3 + k, rad: 0.026 },
      seg(`${sd}_Clavicle`, `${sd}_Upperarm`, 0, 0.05), seg('Pelvis', `${sd}_Thigh`, 0, 0.06)]),
    seg('Hip', 'Spine02', 0, 0.09), seg('Spine02', 'Head', 0, 0.06), seg('Head', 'FacialBone', 0, 0.07),
  ];
  // bölgeyi ağ bağlantısı üzerinden çoğunluk oyuyla yumuşat: ele değen pantolon köşeleri pantolon komşularına uyar
  const wkey = new Map(), wid = new Int32Array(m.n);
  for (let i = 0; i < m.n; i++) { const k = `${Math.round(m.pos[i * 3] * 2e4)},${Math.round(m.pos[i * 3 + 1] * 2e4)},${Math.round(m.pos[i * 3 + 2] * 2e4)}`; if (!wkey.has(k)) wkey.set(k, wkey.size); wid[i] = wkey.get(k); }
  const U = wkey.size, nb = Array.from({ length: U }, () => new Set());
  for (let t = 0; t < m.idx.length; t += 3) { const a = wid[m.idx[t]], b = wid[m.idx[t + 1]], c = wid[m.idx[t + 2]]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
  const comp = new Int32Array(U).fill(-1); const sizes = [];
  for (let u = 0; u < U; u++) if (comp[u] < 0) { const st = [u]; comp[u] = sizes.length; let n = 0; while (st.length) { const a = st.pop(); n++; for (const b of nb[a]) if (comp[b] < 0) { comp[b] = sizes.length; st.push(b); } } sizes.push(n); }
  const uposG = new Float32Array(U * 3); for (let i = 0; i < m.n; i++) uposG.set(m.pos.subarray(i * 3, i * 3 + 3), wid[i] * 3);
  const classify = () => {
  const tmpL = new THREE.Line3(), cp = new THREE.Vector3(), pv = new THREE.Vector3();
    /** [bölge, kesinlik payı]: en yakın iki farklı bölge arası fark */
    const regionOf = (x, y, z) => {
      pv.set(x, y, z); const dr = [Infinity, Infinity, Infinity, Infinity, Infinity];
      for (const g of SEG) { tmpL.set(g.a, g.b); tmpL.closestPointToPoint(pv, true, cp); const d = cp.distanceTo(pv) - g.rad; if (d < dr[g.r]) dr[g.r] = d; }
      let best = 0; for (let r = 1; r < 5; r++) if (dr[r] < dr[best]) best = r;
      let second = Infinity; for (let r = 0; r < 5; r++) if (r !== best) second = Math.min(second, dr[r]);
      return [best, second - dr[best]];
    };
    // kesin köşeler tohum olur; diğerleri ağ üzerinde (yüzey yolu) en yakın tohumun bölgesini alır: el bileğinden
    // kola bağlı olduğu için, uyluğa değse bile kol bölgesinde kalır. Bağlantısız parçalar uzaklık sınıfını korur.
    const upos = new Float32Array(U * 3), reg = new Uint8Array(U), conf = new Float32Array(U), seenU = new Uint8Array(U);
    for (let i = 0; i < m.n; i++) if (!seenU[wid[i]]) {
      const u = wid[i]; seenU[u] = 1; upos.set(m.pos.subarray(i * 3, i * 3 + 3), u * 3);
      const [r, c] = regionOf(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]); reg[u] = r; conf[u] = c;
    }
    const dist = new Float64Array(U).fill(Infinity), lab = reg.slice();
    const heap = []; // basit ikili yığın [d, u]
    const push = (d, u) => { heap.push([d, u]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let mn = i; if (l < heap.length && heap[l][0] < heap[mn][0]) mn = l; if (r < heap.length && heap[r][0] < heap[mn][0]) mn = r; if (mn === i) break; [heap[mn], heap[i]] = [heap[i], heap[mn]]; i = mn; } } return top; };
    for (let u = 0; u < U; u++) if (conf[u] > 0.03) { dist[u] = 0; push(0, u); }
    while (heap.length) {
      const [d, u] = pop(); if (d > dist[u]) continue;
      for (const v of nb[u]) {
        const e = Math.hypot(upos[u * 3] - upos[v * 3], upos[u * 3 + 1] - upos[v * 3 + 1], upos[u * 3 + 2] - upos[v * 3 + 2]);
        if (d + e < dist[v]) { dist[v] = d + e; lab[v] = lab[u]; push(d + e, v); }
      }
    }
    for (let u = 0; u < U; u++) if (dist[u] < Infinity) reg[u] = lab[u];
    // küçük bağlantısız parçalar (el, ayakkabı, saç, gözlük): tek bölge; parçanın en üst köşelerinin en yakın olduğu
    // ana gövde köşelerinin bölgesi (el → kol ağzı, ayakkabı → paça, saç → baş)
    const SMALL = U * 0.12;
    const bigIds = []; for (let u = 0; u < U; u++) if (sizes[comp[u]] >= SMALL) bigIds.push(u);
    for (let c = 0; c < sizes.length; c++) {
      if (sizes[c] >= SMALL) continue;
      const ids = []; for (let u = 0; u < U; u++) if (comp[u] === c) ids.push(u);
      ids.sort((a, b) => upos[b * 3 + 1] - upos[a * 3 + 1]);
      const top = ids.slice(0, Math.max(3, Math.ceil(ids.length * 0.15)));
      // bölge başına en yakın uzaklık; kol tercihli (el kol ağzının hemen altında, uyluğun yanında durur)
      const best = [Infinity, Infinity, Infinity, Infinity, Infinity];
      for (const u of top) for (const v of bigIds) {
        const d = Math.sqrt((upos[u * 3] - upos[v * 3]) ** 2 + (upos[u * 3 + 1] - upos[v * 3 + 1]) ** 2 + (upos[u * 3 + 2] - upos[v * 3 + 2]) ** 2);
        if (d < best[reg[v]]) best[reg[v]] = d;
      }
      const vote = best.map((d) => -d);
      let hand = false;
      // el: parçanın merkezi eşlenmiş el ekleminin yakınındaysa o kolun bölgesi
      const cen = new THREE.Vector3(); for (const u of ids) cen.add(new THREE.Vector3(upos[u * 3], upos[u * 3 + 1], upos[u * 3 + 2])); cen.divideScalar(ids.length);
      const dLh = cen.distanceTo(jp.L_Hand), dRh = cen.distanceTo(jp.R_Hand);
      if (Math.min(dLh, dRh) < 0.15) { vote.fill(-Infinity); vote[dLh < dRh ? 3 : 4] = 0; hand = true; }
      if (!hand) continue; // el olmayan küçük parçalar yüzey yolu sınıfını korur
      const r = vote.indexOf(Math.max(...vote));
      for (const u of ids) reg[u] = r;
    }
  
    return reg;
  };
  // 1. geçiş → kolların gerçek kol ağzına göre el/dirsek eklemlerini taşı → 2. geçiş
  let reg = classify();
  {
    const kids = (i) => bones.map((b, j) => [b, j]).filter(([b]) => b.parent === i).map(([, j]) => j);
    const subtree = (i) => [i, ...kids(i).flatMap(subtree)];
    for (const [sd, r] of [['L', 3], ['R', 4]]) {
      const arm = []; for (let u = 0; u < U; u++) if (reg[u] === r && sizes[comp[u]] >= U * 0.12) arm.push(u);
      if (arm.length < 20) { console.log(`  ${sd} kol bölgesi bulunamadı`); continue; }
      arm.sort((a, b) => uposG[a * 3 + 1] - uposG[b * 3 + 1]);
      const low = arm.slice(0, Math.max(5, Math.ceil(arm.length * 0.06)));
      const cuff = new THREE.Vector3(); for (const u of low) cuff.add(new THREE.Vector3(uposG[u * 3], uposG[u * 3 + 1], uposG[u * 3 + 2])); cuff.divideScalar(low.length);
      const hi = bones.findIndex((b) => b.name === `${sd}_Hand`), fi = bones.findIndex((b) => b.name === `${sd}_Forearm`);
      const d = cuff.clone().sub(jp[`${sd}_Hand`]);
      if (d.length() > 0.25) { console.log(`  ${sd} el eklemi taşınmadı (uzak: ${d.length().toFixed(3)})`); continue; }
      const mv = (i, k) => { const t = new THREE.Matrix4().makeTranslation(d.x * k, d.y * k, d.z * k); bones[i].world.premultiply(t); jp[bones[i].name]?.applyMatrix4(t); };
      for (const i of subtree(hi)) mv(i, 1);
      mv(fi, 0.5);
      console.log(`  ${sd} el eklemi kol ağzına taşındı: ${d.length().toFixed(3)}`);
    }
    reg = classify();
  }
  const joints = new Uint8Array(m.n * 4), weights = new Float32Array(m.n * 4);
  const K = 6, bd = new Float64Array(K), bi = new Int32Array(K);
  for (let i = 0; i < m.n; i++) {
    const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2];
    const want = reg[wid[i]];
    bd.fill(Infinity); bi.fill(-1);
    for (let k = 0; k < sn; k++) {
      if (region[k] !== want) continue;
      const dx = mapped[k * 3] - x, dy = mapped[k * 3 + 1] - y, dz = mapped[k * 3 + 2] - z, d = dx * dx + dy * dy + dz * dz;
      if (d < bd[K - 1]) { let s = K - 1; while (s > 0 && bd[s - 1] > d) { bd[s] = bd[s - 1]; bi[s] = bi[s - 1]; s--; } bd[s] = d; bi[s] = k; }
    }
    const acc = new Map();
    for (let s = 0; s < K; s++) {
      if (bi[s] < 0 || bd[s] > bd[0] * 4 + 1e-6) continue;
      const w0 = 1 / (Math.sqrt(bd[s]) + 1e-4);
      for (let q = 0; q < 4; q++) { const j = skel.skin.joints[bi[s] * 4 + q], w = skel.skin.weights[bi[s] * 4 + q] * w0; if (w > 0) acc.set(j, (acc.get(j) ?? 0) + w); }
    }
    const top = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, b) => a + b[1], 0);
    top.forEach(([j, w], q) => { joints[i * 4 + q] = j; weights[i * 4 + q] = w / sum; });
  }
  return { skin: { joints, weights }, bones, dbgReg: Uint8Array.from(wid, (u) => reg[u]) };
}

// ------------------------------------------------------------------ prosedürel hareket
const AX = { X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 1, 0), Z: new THREE.Vector3(0, 0, 1) };
function poser(bones) {
  const idx = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const local = bones.map((b) => (b.parent >= 0 ? bones[b.parent].world.clone().invert().multiply(b.world) : b.world.clone()));
  const order = []; const seen = new Set();
  const visit = (i) => { if (seen.has(i)) return; if (bones[i].parent >= 0) visit(bones[i].parent); seen.add(i); order.push(i); };
  bones.forEach((_, i) => visit(i));
  /** rot: ad → [eksen, açı][]; lift: kök yükseklik farkı */
  return (rot, lift = 0, shift = new THREE.Vector3()) => {
    const W = new Array(bones.length);
    for (const i of order) {
      const b = bones[i];
      let w = b.parent >= 0 ? W[b.parent].clone().multiply(local[i]) : local[i].clone();
      if (b.parent < 0) w.premultiply(new THREE.Matrix4().makeTranslation(shift.x, lift, shift.z));
      const r = rot[b.name];
      if (r) {
        const p = new THREE.Vector3().setFromMatrixPosition(w);
        const q = new THREE.Quaternion();
        for (const [axis, ang] of r) q.premultiply(new THREE.Quaternion().setFromAxisAngle(AX[axis], ang));
        const R = new THREE.Matrix4().makeRotationFromQuaternion(q);
        w = new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(R).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)).multiply(w);
      }
      W[i] = w;
    }
    return W;
  };
}
function frames(bones) {
  const pose = poser(bones);
  const idx = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const shoulderZ = (s) => new THREE.Vector3().setFromMatrixPosition(bones[idx[`${s}_Upperarm`]].world).z;
  const handZ = (s) => new THREE.Vector3().setFromMatrixPosition(bones[idx[`${s}_Hand`]].world).z;
  // kolu gövdeye yaklaştıran X dönüş işareti: el omzun dışındaysa içeri
  const add = (s) => { const out = handZ(s) - shoulderZ(s); return out > 0 ? 1 : -1; };
  // L bacağın hangi yanda olduğu: L uyluk z işareti; kol sallanma işareti buna göre (zıt taraf kolu, aynı fazda)
  // kol açısı (dikeyle, yan düzlemde); doğal duruş için ~0,12 rad dışarıda kalacak kadar kapatılır
  const armAngle = (sd) => {
    const sh = new THREE.Vector3().setFromMatrixPosition(bones[idx[`${sd}_Upperarm`]].world), h = new THREE.Vector3().setFromMatrixPosition(bones[idx[`${sd}_Hand`]].world);
    return Math.atan2(Math.abs(h.z - sh.z), Math.abs(h.y - sh.y));
  };
  const ADD = Math.max(0, Math.min(armAngle('L'), armAngle('R')) - 0.13);
  console.log('  kol açısı', armAngle('L').toFixed(2), armAngle('R').toFixed(2), 'kapama', ADD.toFixed(2));
  const out = [];
  for (let f = 0; f < WALK; f++) {
    const ph = (f / WALK) * Math.PI * 2, s = Math.sin(ph), c = Math.cos(ph);
    const aL = 0.36 * s, aR = -0.36 * s;
    const kL = 0.08 + 0.7 * Math.max(0, c), kR = 0.08 + 0.7 * Math.max(0, -c);
    const rot = {
      Hip: [['Y', 0.07 * s]],
      Spine02: [['Y', -0.12 * s]],
      L_Thigh: [['Z', aL]], R_Thigh: [['Z', aR]],
      L_Calf: [['Z', -kL]], R_Calf: [['Z', -kR]],
      L_Foot: [['Z', -0.6 * (aL - kL) - 0.05]], R_Foot: [['Z', -0.6 * (aR - kR) - 0.05]],
      L_Upperarm: [['X', add('L') * ADD], ['Z', -0.38 * s]], R_Upperarm: [['X', add('R') * ADD], ['Z', 0.38 * s]],
      L_Forearm: [['Z', 0.22 + 0.25 * Math.max(0, -s)]], R_Forearm: [['Z', 0.22 + 0.25 * Math.max(0, s)]],
    };
    out.push(pose(rot, 0.01 * Math.cos(2 * ph) - 0.006));
  }
  for (let f = 0; f < IDLE; f++) {
    const ph = (f / IDLE) * Math.PI * 2, s = Math.sin(ph);
    const rot = {
      Spine01: [['Z', 0.012 * s]],
      L_Upperarm: [['X', add('L') * (ADD + 0.02 * s)]], R_Upperarm: [['X', add('R') * (ADD + 0.02 * s)]],
      L_Forearm: [['Z', 0.14]], R_Forearm: [['Z', 0.14]],
      Head: [['Y', 0.05 * Math.sin(ph + 1)]],
    };
    out.push(pose(rot, 0.002 * s, new THREE.Vector3(0, 0, 0.004 * s)));
  }
  return out;
}

// ------------------------------------------------------------------ çıktı
const out = { source: 'Tripo AI ile kullanıcı tarafından üretildi (Cargo District için); hareket: prosedürel (tools/prepare-people.mjs)', walkFrames: WALK, idleFrames: IDLE, characters: [] };
for (const pair of pairs) {
  const [name, file] = pair.split('=');
  const m = await load(file);
  let bones, skin;
  if (m.skin) {
    const N = normalizer(m.pos); apply(m.pos, N);
    bones = m.bones.map((b) => ({ ...b, world: b.world.clone().premultiply(N) })); skin = m.skin;
  } else {
    const N = normalizer(m.pos); apply(m.pos, N);
    ({ bones, skin, dbgReg: m.dbgReg } = transfer(m));
  }
  const F = frames(bones);
  const restInv = bones.map((b) => b.world.clone().invert());
  // kullanılan eklemler
  const used = [...new Set(Array.from(skin.joints).filter((_, i) => skin.weights[i] > 0))].sort((a, b) => a - b);
  const remap = new Map(used.map((j, k) => [j, k]));
  const joints = new Uint8Array(m.n * 4), weights = new Uint8Array(m.n * 4);
  for (let i = 0; i < m.n; i++) {
    let acc = 0;
    for (let q = 0; q < 4; q++) {
      const w = skin.weights[i * 4 + q];
      joints[i * 4 + q] = w > 0 ? remap.get(skin.joints[i * 4 + q]) : 0;
      const wb = q < 3 ? Math.round(w * 255) : 255 - acc; weights[i * 4 + q] = Math.max(0, wb); acc += weights[i * 4 + q];
    }
  }
  const mats = new Float32Array(F.length * used.length * 12);
  F.forEach((W, f) => used.forEach((j, k) => {
    const S = W[j].clone().multiply(restInv[j]).elements; // sütun öncelikli 4×4
    const o = (f * used.length + k) * 12;
    for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) mats[o + c * 3 + r] = S[c * 4 + r];
  }));
  // kaynaşık köşe kimliği (normal için)
  const key = new Map(), weld = new Uint16Array(m.n);
  for (let i = 0; i < m.n; i++) { const k = `${Math.round(m.pos[i * 3] * 2e4)},${Math.round(m.pos[i * 3 + 1] * 2e4)},${Math.round(m.pos[i * 3 + 2] * 2e4)}`; if (!key.has(k)) key.set(k, key.size); weld[i] = key.get(k); }
  const box = new THREE.Box3().setFromArray(m.pos);
  const q = new Int16Array(m.n * 3);
  for (let i = 0; i < m.n * 3; i++) { const a = i % 3, lo = box.min.getComponent(a), hi = box.max.getComponent(a); q[i] = Math.round(((m.pos[i] - lo) / (hi - lo)) * 65535 - 32768); }
  const uv16 = new Uint16Array(m.n * 2); for (let i = 0; i < m.n * 2; i++) uv16[i] = Math.round(Math.min(1, Math.max(0, m.uv[i])) * 65535);
  if (m.n > 65535) throw new Error('çok köşe');
  const jpg = await sharp(m.image).resize(TEX, TEX).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  out.characters.push({
    name, height: HEIGHT[name] ?? 1, sha256: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 16), rigged: !!m.skin,
    vertices: m.n, triangles: m.idx.length / 3, joints: used.length, welded: key.size,
    bounds: { min: box.min.toArray(), max: box.max.toArray() },
    positions: b64(q), uvs: b64(uv16), joints4: b64(joints), weights4: b64(weights), weld: b64(weld), indices: b64(Uint16Array.from(m.idx)), matrices: b64(mats),
    texture: `data:image/jpeg;base64,${jpg.toString('base64')}`,
    ...(process.env.DBG && m.dbgReg ? { dbgReg: Array.from(m.dbgReg) } : {}), // yalnız hata ayıklama
  });
  console.log(name, m.n, 'köşe', m.idx.length / 3, 'üçgen', used.length, 'eklem', m.skin ? 'kendi iskeleti' : 'aktarılan iskelet', Math.round(jpg.length / 1024), 'KB doku');
}
fs.writeFileSync(outFile, JSON.stringify(out));
console.log('yazıldı', outFile, Math.round(fs.statSync(outFile).size / 1024), 'KB');
