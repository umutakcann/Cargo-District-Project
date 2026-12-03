import * as THREE from 'three';
import { propGeometry, propMaterial, type PropModel } from './importedProps';

/**
 * 3.4 doğal kıyı (yalnız görsel; oyun alanı ve kayıt etkilenmez).
 *
 * Kıyı çizgisi: limanın beton rıhtımı düz kalır; rıhtımın iki ucundan sonra kıyı, düşük frekanslı birkaç sinüsün
 * toplamıyla koy ve burunlar çizer. Aynı fonksiyon hem JS'de (kum şeridi, palmiye/kaya/fener yerleşimi) hem deniz
 * gölgelendiricisinde (kıyı uzaklığı, köpük, kıyıdan geri çekilme) kullanılır — iki taraf aynı katsayıları okur.
 *
 * Hareketli su çizgisi: deniz yüzeyi köşe gölgelendiricisinde zamana bağlı yavaşça kabarır/çekilir (SWASH). Kum şeridi
 * suya doğru eğimli olduğu için su ile kumun kesiştiği çizgi kumsal boyunca ileri geri gider ve ön cephesinde köpük
 * olur. Saat ortam saatidir: duraklatınca durur, "Hareketi azalt"ta donar.
 *
 * Deniz trafiği: konteyner gemisi, kargo gemisi, römorkör, yelkenli ve balıkçı teknesi (gerçek modeller) sabit
 * rotalarda zamanın fonksiyonu olarak yüzer; dalga ile hafif iner/kalkar ve yalpalar. Fener gece döner ışık verir.
 */
export interface CoastSpec { quayX: number; z0: number; z1: number }
/** Kıyı eğrisi bileşenleri: genlik (birim), dalga sayısı, faz */
export const SHORE_TERMS = [
  { a: 2.6, k: 0.081, p: 1.3 },
  { a: 1.25, k: 0.197, p: 0.4 },
  { a: 0.45, k: 0.53, p: 2.1 },
];
/** Rıhtımın bittiği yerden itibaren eğrinin tam devreye girdiği uzaklık */
export const SHORE_BLEND = 8;
/** Deniz yüzeyinin dinlenme yüksekliği ve kabarma bileşenleri (genlik, zaman hızı, z dalga sayısı, faz) */
export const SEA_LEVEL = 0.022;
export const SWASH = [
  { a: 0.017, w: 0.62, k: 0.29, p: 0 },
  { a: 0.008, w: 1.21, k: -0.71, p: 1.0 },
];
/** Kum profili (kıyı çizgisine göre x, yükseklik): karadan denize */
export const BEACH_PROFILE = [
  { dx: -2.3, y: -0.006 }, // çimle birleşme (çimin hafif üstünde)
  { dx: -1.5, y: 0.03 },
  { dx: -0.75, y: 0.05 }, // kuru kum sırtı
  { dx: 0.1, y: -0.02 }, // ıslak kum
  { dx: 1.4, y: -0.12 }, // su altı
];

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function shoreBlend(z: number, s: CoastSpec) {
  const d = z < s.z0 ? s.z0 - z : z > s.z1 ? z - s.z1 : 0;
  return smooth(0, SHORE_BLEND, d);
}
export function shoreOffset(z: number) {
  let o = 0;
  for (const t of SHORE_TERMS) o += t.a * Math.sin(t.k * z + t.p);
  return o;
}
/** Dünya z'sinde kıyı çizgisinin x'i (rıhtım boyunca düz) */
export function shoreX(z: number, s: CoastSpec) { return s.quayX + shoreBlend(z, s) * shoreOffset(z); }
export function swash(z: number, t: number) {
  let h = 0;
  for (const w of SWASH) h += w.a * Math.sin(w.w * t + w.k * z + w.p);
  return h;
}
/** Kumsal yüksekliği (kıyı çizgisine göre x farkı) */
export function beachY(dx: number) {
  const P = BEACH_PROFILE;
  if (dx <= P[0].dx) return P[0].y;
  for (let i = 1; i < P.length; i++) if (dx <= P[i].dx) { const k = (dx - P[i - 1].dx) / (P[i].dx - P[i - 1].dx); return P[i - 1].y + k * (P[i].y - P[i - 1].y); }
  return P[P.length - 1].y;
}
/** Su çizgisinin kıyı çizgisine göre x'i (kuru kum sırtı ile ıslak kum arasındaki eğimde) */
export function waterEdgeDx(level: number) {
  const a = BEACH_PROFILE[2], b = BEACH_PROFILE[3];
  return a.dx + ((a.y - level) / (a.y - b.y)) * (b.dx - a.dx);
}

const f3 = (v: number) => v.toFixed(4);
/** Gölgelendirici parçası: aynı kıyı/kabarma fonksiyonları (uniform cdQuay = quayX, z0, z1) */
export function glslCoast() {
  const terms = SHORE_TERMS.map((t) => `o+=${f3(t.a)}*sin(${f3(t.k)}*z+${f3(t.p)});`).join('');
  const sw = SWASH.map((w) => `h+=${f3(w.a)}*sin(${f3(w.w)}*t+${f3(w.k)}*z+${f3(w.p)});`).join('');
  const a = BEACH_PROFILE[2], b = BEACH_PROFILE[3];
  return `
    float cdShoreBlend(float z){ float d = z < cdQuay.y ? cdQuay.y - z : (z > cdQuay.z ? z - cdQuay.z : 0.0); return smoothstep(0.0, ${f3(SHORE_BLEND)}, d); }
    float cdShore(float z){ float o=0.0; ${terms} return cdQuay.x + cdShoreBlend(z)*o; }
    float cdSwash(float z, float t){ float h=0.0; ${sw} return h; }
    float cdEdgeDx(float lv){ return ${f3(a.dx)} + ((${f3(a.y)} - lv)/${f3(a.y - b.y)})*${f3(b.dx - a.dx)}; }
  `;
}

export interface Boat { model: PropModel; length: number; obj: THREE.Mesh; path: (t: number, out: { x: number; z: number; h: number }) => void }

/** Kıyı sahnesi: kum şeridi, kayalar, palmiyeler, fener, tekneler. Dünya kurulurken bir kez yapılır. */
export class Coast {
  root = new THREE.Group();
  boats: Boat[] = [];
  rocks: { x: number; z: number; s: number }[] = [];
  palms: { x: number; z: number; h: number }[] = [];
  lighthouse: { x: number; z: number } | null = null;
  private beam: THREE.Mesh | null = null;
  private lamp: THREE.MeshBasicMaterial | null = null;
  private tmp = { x: 0, z: 0, h: 0 };

  constructor(readonly spec: CoastSpec, readonly zMin: number, readonly zMax: number, rnd: () => number, low: boolean) {
    this.root.name = 'coast';
    const s = spec;
    // ---- kum şeridi (rıhtım boyunca yok; uçlarda rıhtım altına girerek başlar)
    const rows: number[] = [];
    for (let z = zMin; z <= zMax + 1e-6; z += 0.5) rows.push(z);
    const P = BEACH_PROFILE, cols = P.length;
    const pos: number[] = [], col: number[] = [], idx: number[] = [];
    const sand = new THREE.Color(0xe6d6a6), dry = new THREE.Color(0xd9c592), wet = new THREE.Color(0xa99a72), under = new THREE.Color(0x7d8a72), grassy = new THREE.Color(0xb7c27a);
    const palette = [grassy, dry, sand, wet, under];
    const c = new THREE.Color();
    let vi = 0;
    const rowStart: number[] = [];
    for (const z of rows) {
      const b = shoreBlend(z, s);
      const sx = shoreX(z, s);
      rowStart.push(vi);
      for (let k = 0; k < cols; k++) {
        // rıhtım boyunca kum yok: profil beton duvarın altına çekilir (b=0 → bütün noktalar duvarın altında)
        const dx = P[k].dx * b + (1 - b) * Math.min(P[k].dx, 0.0) * 0.05;
        const y = b > 0.02 ? P[k].y : -0.03;
        pos.push(sx + dx, y, z);
        c.copy(palette[k]).offsetHSL(0, 0, (Math.sin(z * 1.7) * 0.5 + Math.sin(z * 0.43 + 1) * 0.5) * 0.025);
        col.push(c.r, c.g, c.b);
        vi++;
      }
    }
    for (let r = 0; r + 1 < rows.length; r++) {
      const b0 = shoreBlend(rows[r], s), b1 = shoreBlend(rows[r + 1], s);
      if (b0 < 0.02 && b1 < 0.02) continue; // rıhtım bölümü
      for (let k = 0; k + 1 < cols; k++) {
        const a = rowStart[r] + k, bq = rowStart[r + 1] + k;
        idx.push(a, bq, a + 1, a + 1, bq, bq + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const beach = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    beach.name = 'coast-beach';
    beach.receiveShadow = true;
    this.root.add(beach);

    // ---- burunlar: kıyı eğrisinin denize en çok çıktığı yerler (yerel maksimum) → kaya kümeleri
    const heads: number[] = [];
    for (let z = zMin + 3; z < zMax - 3; z += 0.5) {
      if (shoreBlend(z, s) < 0.9) continue;
      const o = shoreOffset(z);
      if (o > shoreOffset(z - 0.5) && o >= shoreOffset(z + 0.5) && o > 0.6) heads.push(z);
    }
    // rıhtım uçları: kısa dalgakıran
    for (const [z, dir] of [[s.z0 - 0.6, -1], [s.z1 + 0.6, 1]] as const) {
      for (let k = 0; k < 5; k++) this.rocks.push({ x: s.quayX + 0.15 + (k % 2) * 0.35, z: z + dir * k * 0.7, s: 0.42 + ((k * 37) % 5) * 0.06 });
    }
    for (const hz of heads) {
      const n = 5 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) {
        const z = hz + (rnd() - 0.5) * 2.6;
        this.rocks.push({ x: shoreX(z, s) - 0.2 + rnd() * 1.1, z, s: 0.3 + rnd() * 0.45 });
      }
    }
    const rockGeo = new THREE.DodecahedronGeometry(0.5, 0);
    const rockIm = new THREE.InstancedMesh(rockGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), Math.max(1, this.rocks.length));
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    this.rocks.forEach((r, i) => {
      e.set(rnd() * 0.4, rnd() * 6.28, rnd() * 0.3);
      rockIm.setMatrixAt(i, m.compose(p.set(r.x, 0.02, r.z), q.setFromEuler(e), sc.set(r.s, r.s * 0.62, r.s * 0.88)));
      rockIm.setColorAt(i, c.setHex(0x9a978d).offsetHSL(0, 0, (rnd() - 0.5) * 0.12));
    });
    rockIm.count = this.rocks.length;
    rockIm.castShadow = true; rockIm.receiveShadow = true; rockIm.name = 'coast-rocks';
    this.root.add(rockIm);

    // ---- fener: kuzeydeki en belirgin burun (rıhtıma 10..40 birim uzaklıkta)
    const north = heads.filter((z) => z < s.z0 - 10 && z > s.z0 - 40).sort((a, b) => shoreOffset(b) - shoreOffset(a))[0]
      ?? heads.filter((z) => z > s.z1 + 10).sort((a, b) => shoreOffset(b) - shoreOffset(a))[0];
    if (north !== undefined) {
      const lx = shoreX(north, s) - 0.55, lz = north;
      this.lighthouse = { x: lx, z: lz };
      const lh = new THREE.Mesh(propGeometry('lighthouse', low ? 'far' : 'near'), propMaterial());
      lh.position.set(lx, 0.04, lz); lh.scale.setScalar(2.6); lh.castShadow = true; lh.receiveShadow = true; lh.name = 'prop-lighthouse';
      this.root.add(lh);
      // dönen ışık: fener tepesinden çıkan iki yarı saydam ışın (yalnız gece görünür)
      const beamGeo = new THREE.ConeGeometry(0.55, 7, 12, 1, true);
      beamGeo.translate(0, 3.5, 0); beamGeo.rotateZ(-Math.PI / 2);
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff1c4, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      const back = beam.clone(); back.rotation.y = Math.PI; beam.add(back);
      beam.position.set(lx, 0.04 + 2.6 * 0.86, lz); beam.name = 'lighthouse-beam'; beam.visible = false;
      this.beam = beam; this.root.add(beam);
      this.lamp = new THREE.MeshBasicMaterial({ color: 0xfff3c8, transparent: true, opacity: 0 });
      const lampMesh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), this.lamp);
      lampMesh.position.copy(beam.position); lampMesh.name = 'lighthouse-lamp';
      this.root.add(lampMesh);
      for (let k = 0; k < 6; k++) this.rocks.push({ x: lx + Math.cos(k) * 0.8, z: lz + Math.sin(k * 1.7) * 0.9, s: 0.28 }); // (köpük halkası için; mesh yukarıda)
    }

    // ---- palmiyeler: kumsal sırtında, burunlardan ve fenerden uzak, gruplar halinde
    const models: PropModel[] = ['palm_a', 'palm_b', 'palm_c'];
    const lists: Record<string, { x: number; z: number; rot: number; scale: number }[]> = { palm_a: [], palm_b: [], palm_c: [] };
    for (let z = zMin + 2; z < zMax - 2; z += 1.0) {
      if (shoreBlend(z, s) < 0.95) continue;
      if (this.lighthouse && Math.abs(z - this.lighthouse.z) < 2.5) continue;
      const grove = Math.sin(z * 0.23 + 0.7) + Math.sin(z * 0.071);
      if (grove < 0.15 || rnd() < 0.35) continue;
      const h = 1.1 + rnd() * 0.6;
      const pz = z + (rnd() - 0.5) * 0.6, px = shoreX(pz, s) - 1.25 - rnd() * 0.9;
      this.palms.push({ x: px, z: pz, h });
      lists[models[Math.floor(rnd() * 3)]].push({ x: px, z: pz, rot: rnd() * 6.28, scale: h });
    }
    const mm = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0);
    for (const k of models) {
      const L = lists[k];
      if (!L.length) continue;
      const im = new THREE.InstancedMesh(propGeometry(k, low ? 'far' : 'near'), propMaterial(), L.length);
      L.forEach((t, i) => {
        // gövdeye hafif eğim (kıyıya doğru)
        q.setFromAxisAngle(Y, t.rot).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.08));
        im.setMatrixAt(i, mm.compose(p.set(t.x, beachY(t.x - shoreX(t.z, s)) - 0.005, t.z), q, sc.setScalar(t.scale)));
      });
      im.castShadow = true; im.receiveShadow = true; im.name = `prop-${k}`;
      im.computeBoundingSphere();
      this.root.add(im);
    }

    // ---- tekneler: rotalar zamanın fonksiyonu (kayıtta tutulmaz; duraklatınca ortam saatiyle durur)
    const span = zMax - zMin;
    // iz (dümen suyu): teknenin arkasında açılan, uca doğru solan köpük V'si (yön ve hareketi okutur)
    const wakeGeo = new THREE.BufferGeometry();
    {
      const P: number[] = [], C: number[] = [];
      for (const side of [-1, 1]) {
        // iç kenar ve dış kenar; x = teknenin gerisi (model önü +x)
        const q = [[-0.45, side * 0.05, 0.3], [-0.45, side * 0.09, 0.3], [-1.15, side * 0.3, 0], [-1.15, side * 0.36, 0]];
        const tri = [0, 1, 2, 1, 3, 2];
        // y 0.048: gövde boyunun %4'ü batık; iz su yüzünün hemen üstünde
        for (const i of tri) { P.push(q[i][0], 0.048, q[i][1]); C.push(1, 1, 1, q[i][2]); }
      }
      wakeGeo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      wakeGeo.setAttribute('color', new THREE.Float32BufferAttribute(C, 4));
    }
    const wakeMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const add = (model: PropModel, length: number, path: Boat['path']) => {
      const o = new THREE.Mesh(propGeometry(model, low ? 'far' : 'near'), propMaterial());
      o.scale.setScalar(length); o.castShadow = true; o.name = `boat-${model}`;
      const wake = new THREE.Mesh(wakeGeo, wakeMat); wake.name = 'boat-wake'; wake.renderOrder = 2;
      o.add(wake);
      this.root.add(o);
      this.boats.push({ model, length, obj: o, path });
    };
    const wrap = (v: number) => ((v % span) + span) % span;
    // açıkta kuzeyden güneye konteyner gemisi
    const cz0 = (s.z0 + s.z1) / 2;
    add('container_ship', 7.5, (t, o) => { o.z = zMin + wrap(t * 0.55 + (cz0 - 22 - zMin)); o.x = s.quayX + 17 + Math.sin(o.z * 0.02) * 1.5; o.h = Math.PI / 2; });
    // daha açıkta güneyden kuzeye kargo gemisi
    add('ship_cargo', 4.2, (t, o) => { o.z = zMax - wrap(t * 0.8 + (zMax - cz0 - 34)); o.x = s.quayX + 25; o.h = -Math.PI / 2; });
    // römorkör: rıhtım önünde uzun elips
    add('boat_tug', 0.9, (t, o) => { const a = t * 0.11; const cz = (s.z0 + s.z1) / 2; o.x = s.quayX + 5 + Math.cos(a) * 3.2; o.z = cz + Math.sin(a) * ((s.z1 - s.z0) / 2 + 3); o.h = Math.atan2(Math.cos(a) * ((s.z1 - s.z0) / 2 + 3), -Math.sin(a) * 3.2); });
    // yelkenli: fener açıklarında geniş daire
    const lz = this.lighthouse?.z ?? s.z0 - 20;
    const sx0 = Math.max(s.quayX, shoreX(lz, s)) + 9.5;
    add('boat_sail', 1.1, (t, o) => { const a = -t * 0.07 + 1; o.x = sx0 + Math.cos(a) * 5; o.z = lz + Math.sin(a) * 7; o.h = Math.atan2(-Math.cos(a) * 7, Math.sin(a) * 5); });
    // balıkçı teknesi: güney koyunda yavaşça gidip gelir
    add('boat_fishing', 0.75, (t, o) => { const a = Math.sin(t * 0.05); o.x = s.quayX + 6 + a * 2.5; o.z = s.z1 + 16 + Math.sin(t * 0.031) * 4; o.h = Math.atan2(4 * 0.031 * Math.cos(t * 0.031), 2.5 * 0.05 * Math.cos(t * 0.05)); });
    this.update(0, 0);
  }

  /** t: ortam saati (duraklatınca durur). night: 0..1 */
  update(t: number, night: number) {
    const o = this.tmp;
    for (const b of this.boats) {
      b.path(t, o);
      const lv = SEA_LEVEL + swash(o.z, t);
      // gövde suya biraz batık: boyun %4'ü kadar
      b.obj.position.set(o.x, lv - b.length * 0.04 + Math.sin(t * 1.3 + o.x) * 0.006 * b.length, o.z);
      b.obj.rotation.set(Math.sin(t * 0.9 + o.z) * 0.035, -o.h, Math.sin(t * 1.1 + o.x) * 0.02);
    }
    if (this.beam && this.lamp) {
      const on = Math.min(1, Math.max(0, (night - 0.25) / 0.35));
      this.beam.visible = on > 0.01;
      this.beam.rotation.y = t * 0.9;
      (this.beam.material as THREE.MeshBasicMaterial).opacity = 0.22 * on;
      for (const ch of this.beam.children) ((ch as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.22 * on;
      this.lamp.opacity = on;
    }
  }
}
