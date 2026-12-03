import * as THREE from 'three';
import { GEO, box, cyl, mat, part } from './models';

/**
 * v1.9 Koleksiyon modelleri (özgün, kodla üretilmiş; dış model/doku/ses dosyası kullanılmaz — bkz. docs/LICENSES.md).
 *
 * Akdeniz Mahallesi (hak: theme_mediterranean)
 *  - Konut: üç uyumlu cephe (Ada: badanalı beyaz + mavi panjur + düz çatı ve kubbe; Kum: aşı boyası + kırma kiremit çatı
 *    + kemerli kapı; Limon: açık sarı + beşik kiremit çatı + begonvilli balkon). Her cephe 3 kademede ayrı siluet.
 *    Peyzaj: taş avlu, badanalı bahçe duvarı, zeytin/limon ağacı, toprak saksılar; küçük animasyon: çamaşır ipi.
 *  - Market: kemerli vitrin, mavi-beyaz tente, el boyası tabela, meyve-sebze kasaları, ışık zinciri, yan teslimat kapısı.
 *  - Dekor: saksı grubu, zeytin ağacı, taş bank, ferforje sokak lambası, küçük mahalle meydanı (2×2).
 * Modern Lojistik (hak: fleet_modern)
 *  - Depo: grafit kaplama, cam ofis bloğu, şirket renginde aydınlatmalı tabela, sarı-siyah işaretli rampa, rampa ışıkları
 *    (yükleme sırasında yanar), çizgili park alanı; seviye arttıkça kapı sayısı, çatı ışıklığı ve güneş paneli.
 *  - Araçlar: models.ts buildVehicle içinde 'modern' gövde (eğimli ön cam, rüzgâr deflektörü, yan etekler, LED şerit).
 *
 * Kural: ölçek, giriş yönü (+Z) ve lojistik işlev (rampa, teslimat kapısı) ücretsiz modellerle aynı kalır; yalnızca görsel.
 * Işık yayan parçalar mat(..., {emissive}) ile kurulur ve gece aydınlatma sistemine (GLOW) otomatik bağlanır.
 */

/** Dik üçgen prizma: taban +X yönünde 1, yükseklik 1 (eğimli ön cam ve rüzgâr deflektörü için). */
const WEDGE = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(1, 0);
  s.lineTo(0, 1);
  s.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  return g;
})();
export const wedge = (c: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, flip = false, o?: Parameters<typeof mat>[1]) => {
  const m = part(WEDGE, mat(c, o), sx, sy, sz, x, y, z, flip ? Math.PI : 0);
  return m;
};
const SPHERE = new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
const ICO = new THREE.IcosahedronGeometry(0.5, 0);

export const MED = {
  facades: [
    { id: 'ada', wall: 0xf6f2e8, shutter: 0x2f6fa8, door: 0x2a5d8f, roof: 0xf6f2e8, accent: 0x2f6fa8 },
    { id: 'kum', wall: 0xe3b783, shutter: 0x4f7d4a, door: 0x6b4428, roof: 0xc0623f, accent: 0xb5523b },
    { id: 'limon', wall: 0xf1dd9a, shutter: 0x2f8f8a, door: 0x2f6f6a, roof: 0xc96a43, accent: 0xc23b7a },
  ],
  stone: 0xe3d6bf,
  stoneDark: 0xcbb999,
  terracotta: 0xc0623f,
  olive: 0x8aa070,
  oliveDark: 0x6f8a58,
  trunk: 0x7a5f45,
  iron: 0x2b2b2e,
} as const;
export type MedFacade = (typeof MED.facades)[number];
export const medFacadeOf = (seed: number): MedFacade => MED.facades[seed % 3];

const LANTERN = 0xffd88a;

function shutterWindow(g: THREE.Group, f: MedFacade, x: number, y: number, z: number, lit: boolean, s = 1) {
  g.add(box(lit ? 0xffd98a : 0x6d8596, 0.12 * s, 0.14 * s, 0.02, x, y, z, lit ? { emissive: 0x6a4a10 } : { rough: 0.3 }));
  for (const d of [-1, 1]) g.add(box(f.shutter, 0.055 * s, 0.15 * s, 0.015, x + d * 0.095 * s, y, z + 0.006));
  g.add(box(0xf4ede0, 0.16 * s, 0.025, 0.04, x, y - 0.025, z + 0.01)); // denizlik
}
function pot(g: THREE.Group, x: number, z: number, s = 1, plant = 0x5c9a45, flower: number | null = null) {
  g.add(cyl(MED.terracotta, 0.07 * s, 0.1 * s, x, 0, z));
  g.add(part(ICO, mat(plant), 0.16 * s, 0.14 * s, 0.16 * s, x, 0.15 * s, z));
  if (flower !== null) g.add(box(flower, 0.06 * s, 0.04 * s, 0.06 * s, x + 0.03 * s, 0.2 * s, z));
}
export function oliveTree(g: THREE.Group, x: number, z: number, s = 1, lemon = false) {
  const t1 = part(GEO.cyl6, mat(MED.trunk), 0.06 * s, 0.32 * s, 0.06 * s, x, 0.16 * s, z);
  t1.rotation.z = 0.25;
  g.add(t1);
  const t2 = part(GEO.cyl6, mat(MED.trunk), 0.045 * s, 0.22 * s, 0.045 * s, x + 0.05 * s, 0.28 * s, z);
  t2.rotation.z = -0.35;
  g.add(t2);
  g.add(part(ICO, mat(lemon ? 0x5f8f45 : MED.olive), 0.46 * s, 0.26 * s, 0.42 * s, x + 0.04 * s, 0.46 * s, z));
  g.add(part(ICO, mat(lemon ? 0x6fa04f : MED.oliveDark), 0.3 * s, 0.2 * s, 0.3 * s, x - 0.08 * s, 0.38 * s, z + 0.06 * s));
  if (lemon) for (let i = 0; i < 4; i++) g.add(box(0xf2d24a, 0.04 * s, 0.04 * s, 0.04 * s, x + (i - 1.5) * 0.09 * s, 0.4 * s + (i % 2) * 0.08 * s, z + 0.16 * s));
}
/** Çamaşır ipi: 'anim-sway' adlı parça rüzgârda hafifçe sallanır (azaltılmış harekette sabit). */
function laundry(g: THREE.Group, x: number, z: number, w: number) {
  for (const d of [-1, 1]) g.add(box(0x8a8f93, 0.015, 0.36, 0.015, x + (d * w) / 2, 0, z));
  const line = new THREE.Group();
  line.name = 'anim-sway';
  line.position.set(x, 0.34, z);
  const colors = [0xffffff, 0x6fa3d8, 0xf2c14e, 0xe86a8a];
  for (let i = 0; i < 4; i++) {
    const cloth = new THREE.Mesh(GEO.box, new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.9, flatShading: true }));
    cloth.scale.set(w / 6, 0.1, 0.008);
    cloth.position.set(-w / 2 + (w / 5) * (i + 1), -0.06, 0);
    cloth.castShadow = true;
    line.add(cloth);
  }
  g.add(line);
}
function wallLantern(g: THREE.Group, x: number, y: number, z: number) {
  g.add(box(MED.iron, 0.05, 0.07, 0.05, x, y, z));
  g.add(box(LANTERN, 0.035, 0.045, 0.035, x, y + 0.012, z + 0.01, { emissive: 0x8a5a10 }));
}

/** Akdeniz konutu (W×D hücre, giriş +Z). level 1–3; life 0–2 canlılık; seed cepheyi ve aynalamayı seçer. */
export function buildHomeMed(W: number, D: number, level: number, life: number, seed: number) {
  const g = new THREE.Group();
  const f = medFacadeOf(seed);
  const mirror = ((seed >>> 15) & 1) === 1 ? -1 : 1;
  const lit = life >= 1;
  // taş avlu + bahçe şeridi
  const court = box(MED.stone, W - 0.08, 0.02, D - 0.08, 0, 0, 0);
  court.castShadow = false;
  g.add(court);
  const bed = box(0x7fb04f, W - 0.3, 0.025, 0.28, 0, 0, -D / 2 + 0.24);
  bed.castShadow = false;
  g.add(bed);
  // badanalı alçak bahçe duvarı + kiremit kapak (ön cephede giriş boşluğu)
  const wallC = 0xf4efe4;
  for (const x of [-W / 2 + 0.05, W / 2 - 0.05]) {
    g.add(box(wallC, 0.07, 0.2, D - 0.1, x, 0, 0));
    g.add(box(MED.terracotta, 0.1, 0.03, D - 0.08, x, 0.2, 0));
  }
  for (const s of [-1, 1]) {
    g.add(box(wallC, W / 2 - 0.32, 0.2, 0.07, s * (W / 4 + 0.13), 0, D / 2 - 0.05));
    g.add(box(MED.terracotta, W / 2 - 0.3, 0.03, 0.1, s * (W / 4 + 0.13), 0.2, D / 2 - 0.05));
  }
  // taş giriş yolu (kapıdan kaldırıma)
  for (let i = 0; i < 4; i++) g.add(box(MED.stoneDark, 0.2, 0.025, 0.12, 0, 0, D / 2 - 0.12 - i * 0.17));

  const floors = Math.max(1, Math.min(3, level));
  const floorH = 0.5;
  const bw = W * (level >= 3 ? 0.74 : level === 2 ? 0.62 : 0.56), bd = D * 0.5;
  const bx = (level >= 3 ? 0 : -W * 0.07) * mirror, bz = -D * 0.08;
  const bh = floorH * floors + 0.08;
  const front = bz + bd / 2;
  g.add(box(f.wall, bw, bh, bd, bx, 0, bz));
  // kaide şeridi (taş)
  g.add(box(MED.stoneDark, bw + 0.02, 0.08, bd + 0.02, bx, 0, bz));

  // çatı: cepheye göre farklı siluet
  if (f.id === 'ada') {
    // düz teras çatı, parapet, küçük mavi kubbe ve merdiven çıkışı
    g.add(box(0xfbf8f0, bw + 0.04, 0.05, bd + 0.04, bx, bh, bz));
    for (const [sx, sz, x, z] of [[bw + 0.04, 0.04, bx, bz - bd / 2], [bw + 0.04, 0.04, bx, front], [0.04, bd, bx - bw / 2, bz], [0.04, bd, bx + bw / 2, bz]] as const) g.add(box(0xfbf8f0, sx, 0.1, sz, x, bh + 0.05, z));
    g.add(box(0xfbf8f0, 0.22, 0.2, 0.22, bx + bw * 0.28 * mirror, bh + 0.05, bz - bd * 0.15));
    g.add(part(SPHERE, mat(f.accent), 0.26, 0.2, 0.26, bx + bw * 0.28 * mirror, bh + 0.25, bz - bd * 0.15));
  } else if (f.id === 'kum') {
    const cone = new THREE.ConeGeometry(0.7071, 1, 4, 1);
    cone.rotateY(Math.PI / 4);
    cone.translate(0, 0.5, 0);
    g.add(part(cone, mat(f.roof), bw + 0.16, 0.3, bd + 0.14, bx, bh, bz));
    // kiremit sıraları (çatı dokusu için ince bantlar)
    for (let i = 0; i < 3; i++) g.add(box(0xa8502f, bw + 0.17 - i * 0.18, 0.012, 0.02, bx, bh + 0.06 + i * 0.08, front + 0.06 - i * 0.1));
  } else {
    g.add(part(GEO.prism, mat(f.roof), bw + 0.14, 0.38, bd + 0.1, bx, bh, bz));
    g.add(box(f.wall, 0.1, 0.3, 0.1, bx - bw * 0.3 * mirror, bh + 0.05, bz - bd * 0.15)); // baca
    g.add(box(MED.terracotta, 0.14, 0.03, 0.14, bx - bw * 0.3 * mirror, bh + 0.35, bz - bd * 0.15));
  }

  // kemerli kapı (koyu ahşap) + üstte kemer taşı + duvar feneri
  const doorX = bx - bw * 0.22 * mirror;
  g.add(box(f.door, 0.15, 0.3, 0.02, doorX, 0.06, front + 0.008));
  g.add(part(new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1, false, 0, Math.PI), mat(f.door), 0.15, 0.02, 0.15, doorX, 0.36, front + 0.008));
  wallLantern(g, doorX + 0.14 * mirror, 0.36, front + 0.02);
  // pencereler (panjurlu); her katta
  for (let k = 0; k < floors; k++) {
    const y = 0.2 + k * floorH;
    const n = level >= 3 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const x = bx - bw / 2 + (bw * (i + 0.5)) / n;
      if (k === 0 && Math.abs(x - doorX) < 0.16) continue;
      shutterWindow(g, f, x, y, front + 0.012, k === 0 ? lit : life >= 2 || (k === 1 && lit));
    }
  }
  // kat özellikleri
  if (level >= 2) {
    // balkon + ferforje korkuluk; Limon cephesinde begonvil
    const balY = floorH + 0.08;
    g.add(box(0xf4ede0, bw * 0.5, 0.04, 0.18, bx + bw * 0.18 * mirror, balY, front + 0.09));
    g.add(box(MED.iron, bw * 0.5, 0.1, 0.012, bx + bw * 0.18 * mirror, balY + 0.04, front + 0.18));
    if (f.id === 'limon' || level >= 3) for (let i = 0; i < 5; i++) g.add(box(i % 2 ? 0xc23b7a : 0x5c9a45, 0.08, 0.07, 0.06, bx + bw * 0.18 * mirror - bw * 0.22 + i * bw * 0.11, balY + 0.12 + (i % 2) * 0.03, front + 0.17));
    pot(g, bx + bw * 0.35 * mirror, front + 0.14, 0.7, 0x5c9a45, 0xe05a8a);
  }
  if (level >= 3) {
    // zemin katta revak (iki kemer) ve çatıda pergola + saksılar
    for (const s of [-1, 1]) g.add(box(0xf4ede0, 0.06, floorH - 0.08, 0.06, bx + bw * 0.38 * s, 0, front + 0.12));
    g.add(box(0xf4ede0, bw * 0.82, 0.06, 0.2, bx, floorH - 0.08, front + 0.06));
    if (f.id !== 'ada') {
      // eğimli çatılı cephelerde pergola arka bahçede (asma örtülü)
      const px = (-W / 2 + 0.42) * mirror, pz = -D / 2 + 0.3;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(MED.trunk, 0.035, 0.42, 0.035, px + sx * 0.2, 0, pz + sz * 0.14));
      for (let i = 0; i < 4; i++) g.add(box(0x8a6a4a, 0.46, 0.02, 0.025, px, 0.42, pz - 0.15 + i * 0.1));
      g.add(box(0x7fb04f, 0.4, 0.04, 0.26, px, 0.44, pz));
    } else {
      const ty = bh + 0.05;
      for (const s of [-1, 1]) g.add(box(MED.trunk, 0.03, 0.3, 0.03, bx - bw * 0.3 * mirror + s * 0.18, ty, bz + 0.05));
      for (let i = 0; i < 4; i++) g.add(box(0x8a6a4a, 0.42, 0.02, 0.02, bx - bw * 0.3 * mirror, ty + 0.3, bz - 0.1 + i * 0.1));
      g.add(box(0x7fb04f, 0.36, 0.05, 0.08, bx - bw * 0.3 * mirror, ty + 0.32, bz)); // asma
      pot(g, bx + bw * 0.05, bz + bd * 0.3, 0.6, 0x5c9a45, 0xf2d24a);
    }
  }
  // peyzaj: zeytin veya limon ağacı, saksılar, bank
  oliveTree(g, (W / 2 - 0.28) * mirror, -D / 2 + 0.28, level >= 2 ? 1 : 0.85, ((seed >>> 9) & 1) === 1);
  pot(g, (-W / 2 + 0.22) * mirror, D / 2 - 0.22, 0.9, 0x5c9a45, 0xe05a8a);
  pot(g, (-W / 2 + 0.36) * mirror, D / 2 - 0.2, 0.7, 0x6aa84f, null);
  pot(g, 0.22, front + 0.12, 0.65, 0x4f8f3e, 0xf4f0e6);
  if (life >= 1) laundry(g, (-W / 2 + 0.3) * mirror, -D / 2 + 0.2, Math.min(0.6, W * 0.3));
  if (life >= 2) {
    // küçük bistro masası ve sandalyeler
    const tx = (W / 2 - 0.36) * mirror, tz = D / 2 - 0.36;
    g.add(cyl(0xf4f0e6, 0.08, 0.16, tx, 0, tz));
    for (const d of [-1, 1]) g.add(box(f.shutter, 0.07, 0.1, 0.07, tx + d * 0.14, 0, tz));
  }
  return g;
}

/** Akdeniz marketi: kemerli vitrin, mavi-beyaz tente, el boyası tabela, meyve kasaları, ışık zinciri, yan teslimat kapısı. */
export function buildMarketMed(W: number, D: number, stage = 0, life = 2) {
  const g = new THREE.Group();
  const court = box(MED.stone, W - 0.06, 0.02, D - 0.06, 0, 0, 0);
  court.castShadow = false;
  g.add(court);
  const big = stage >= 1;
  const bz = -D * (big ? 0.08 : 0.15), bd = D * (big ? 0.64 : 0.58), bh = big ? 0.86 : 0.66;
  const bw = W - (big ? 0.12 : 0.3);
  const front = bz + bd / 2;
  g.add(box(0xf3ead6, bw, bh, bd, 0, 0, bz));
  g.add(box(MED.stoneDark, bw + 0.02, 0.08, bd + 0.02, 0, 0, bz));
  // kırma kiremit çatı + saçak
  const cone = new THREE.ConeGeometry(0.7071, 1, 4, 1);
  cone.rotateY(Math.PI / 4);
  cone.translate(0, 0.5, 0);
  g.add(part(cone, mat(MED.terracotta), bw + 0.16, big ? 0.34 : 0.28, bd + 0.16, 0, bh, bz));
  // kemerli vitrinler
  const nWin = big ? 4 : 3;
  for (let i = 0; i < nWin; i++) {
    const x = -bw / 2 + (bw / nWin) * (i + 0.5);
    g.add(box(0x6f97ba, bw / nWin - 0.12, 0.3, 0.02, x, 0.08, front + 0.006, { rough: 0.25 }));
    g.add(part(new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1, false, 0, Math.PI), mat(0x6f97ba, { rough: 0.25 }), bw / nWin - 0.12, 0.02, bw / nWin - 0.12, x, 0.38, front + 0.006));
    g.add(box(0xf4ede0, 0.04, 0.4, 0.04, x - (bw / nWin) / 2, 0, front + 0.02)); // pilaster
  }
  // mavi-beyaz çizgili tente (sallanan, 'anim-sway'), ışık zinciri
  const awn = new THREE.Group();
  awn.name = 'anim-sway';
  awn.position.set(0, 0.5, front + 0.02);
  const stripes = 8;
  for (let i = 0; i < stripes; i++) {
    const s = new THREE.Mesh(GEO.box, new THREE.MeshStandardMaterial({ color: i % 2 ? 0xffffff : 0x2f6fa8, roughness: 0.9, flatShading: true }));
    s.scale.set(bw / stripes, 0.025, 0.3);
    s.position.set(-bw / 2 + (bw / stripes) * (i + 0.5), 0, 0.15);
    s.rotation.x = 0.32;
    s.castShadow = true;
    awn.add(s);
  }
  g.add(awn);
  for (let i = 0; i < 9; i++) g.add(box(LANTERN, 0.025, 0.025, 0.025, -bw / 2 + 0.06 + i * ((bw - 0.12) / 8), 0.43 - (i % 2) * 0.02, front + 0.34, { emissive: 0x8a5a10 }));
  // el boyası tabela: ahşap levha + meyve simgeleri (yazı yok; dilden bağımsız)
  g.add(box(0x8a5a3a, bw * 0.5, 0.15, 0.03, 0, bh - 0.18, front + 0.02));
  [0xf08a24, 0xf2d24a, 0x5c9a45, 0xd94f3d].forEach((c, i) => g.add(cyl(c, 0.03, 0.02, -bw * 0.15 + i * bw * 0.1, bh - 0.115, front + 0.04)));
  // meyve-sebze kasaları (önde, iki sıra) — hizmet düzeyi arttıkça dolar
  const fruit = [0xf08a24, 0xf2d24a, 0x5c9a45, 0xd94f3d, 0x8e44ad];
  const nCr = 3 + life + (big ? 2 : 0);
  for (let i = 0; i < nCr; i++) {
    const x = -bw / 2 + 0.16 + (i % 5) * 0.2, z = front + 0.48 + Math.floor(i / 5) * 0.2;
    g.add(box(0xa8783f, 0.17, 0.08, 0.14, x, 0, z));
    g.add(box(fruit[i % fruit.length], 0.14, 0.04, 0.11, x, 0.08, z));
  }
  // yan teslimat kapısı ve palet (lojistik işlev görünür kalır)
  g.add(box(0x6b4428, 0.02, 0.32, 0.24, bw / 2 + 0.005, 0.06, bz));
  g.add(box(0x9aa0a4, 0.22, 0.06, 0.32, bw / 2 + 0.12, 0, bz));
  g.add(box(0xe2b33a, 0.24, 0.006, 0.02, bw / 2 + 0.12, 0.06, bz + 0.16));
  g.add(box(0xa8783f, 0.14, 0.12, 0.14, bw / 2 + 0.12, 0.06, bz - 0.06));
  // saksılar ve zeytin ağacı
  pot(g, -W / 2 + 0.16, D / 2 - 0.18, 0.9, 0x5c9a45, 0xe05a8a);
  pot(g, W / 2 - 0.16, D / 2 - 0.18, 0.9, 0x5c9a45, 0xf2d24a);
  if (big) oliveTree(g, -W / 2 + 0.3, -D / 2 + 0.3, 0.9);
  wallLantern(g, bw / 2 - 0.1, 0.42, front + 0.02);
  return g;
}

/** Dekor modeli (hücre merkezli; 2×2 meydanın merkezi 2×2 alanın ortasıdır). */
export function buildDecor(item: string): THREE.Group {
  const g = new THREE.Group();
  switch (item) {
    case 'tree': {
      g.add(cyl(0x7a5a3c, 0.04, 0.3, 0, 0, 0));
      g.add(part(ICO, mat(0x5c9a45), 0.5, 0.52, 0.5, 0, 0.5, 0));
      break;
    }
    case 'bench': {
      g.add(box(0xa57b4f, 0.42, 0.04, 0.14, 0, 0.12, 0));
      g.add(box(0xa57b4f, 0.42, 0.12, 0.03, 0, 0.16, -0.06));
      for (const x of [-0.17, 0.17]) g.add(box(0x4a4f54, 0.03, 0.12, 0.12, x, 0, 0));
      break;
    }
    case 'med_pots': {
      const base = box(MED.stone, 0.62, 0.02, 0.62, 0, 0, 0);
      base.castShadow = false;
      g.add(base);
      pot(g, -0.14, -0.1, 1.3, 0x5c9a45, 0xe05a8a);
      pot(g, 0.16, -0.06, 1.0, 0x6aa84f, 0xf2d24a);
      pot(g, 0.02, 0.16, 1.15, 0x4f8f3e, 0xf4f0e6);
      pot(g, -0.2, 0.18, 0.75, 0x5c9a45, null);
      break;
    }
    case 'med_olive': {
      g.add(cyl(MED.stoneDark, 0.24, 0.08, 0, 0, 0));
      g.add(cyl(0x6b5236, 0.21, 0.085, 0, 0, 0));
      oliveTree(g, 0, 0, 1.25);
      break;
    }
    case 'med_bench': {
      const tile = box(0xd98c5a, 0.6, 0.015, 0.36, 0, 0, 0);
      tile.castShadow = false;
      g.add(tile);
      for (const x of [-0.2, 0.2]) g.add(box(MED.stone, 0.08, 0.11, 0.18, x, 0, 0));
      g.add(box(MED.stone, 0.52, 0.04, 0.2, 0, 0.11, 0));
      for (let i = 0; i < 3; i++) g.add(box(0x8a6a4a, 0.5, 0.02, 0.05, 0, 0.15, -0.06 + i * 0.06));
      pot(g, 0.3, -0.12, 0.7, 0x5c9a45, 0xe05a8a);
      break;
    }
    case 'med_lamp': {
      g.add(cyl(MED.iron, 0.06, 0.04, 0, 0, 0));
      g.add(cyl(MED.iron, 0.018, 0.86, 0, 0, 0));
      g.add(box(MED.iron, 0.18, 0.02, 0.02, 0.07, 0.84, 0));
      g.add(box(MED.iron, 0.1, 0.02, 0.1, 0.15, 0.8, 0));
      g.add(box(LANTERN, 0.075, 0.1, 0.075, 0.15, 0.7, 0, { emissive: 0x8a5a10 }));
      g.add(box(MED.iron, 0.09, 0.02, 0.09, 0.15, 0.68, 0));
      break;
    }
    case 'med_plaza': {
      const S = 1.94;
      const pave = box(0xe8dcc4, S, 0.02, S, 0, 0, 0);
      pave.castShadow = false;
      g.add(pave);
      for (let i = 0; i < 4; i++) {
        const s = i < 2 ? 1 : -1;
        const along = i % 2 === 0;
        g.add(box(MED.terracotta, along ? S : 0.08, 0.025, along ? 0.08 : S, along ? 0 : s * (S / 2 - 0.04), 0, along ? s * (S / 2 - 0.04) : 0));
      }
      // dama deseni (açık-koyu taş)
      for (let x = 0; x < 4; x++) for (let z = 0; z < 4; z++) if ((x + z) % 2 === 0) g.add(box(0xd8c8a8, 0.3, 0.022, 0.3, -0.6 + x * 0.4, 0, -0.6 + z * 0.4));
      // sekizgen çeşme
      const oct = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
      g.add(part(oct, mat(MED.stone), 0.62, 0.14, 0.62, 0, 0.07, 0));
      g.add(part(oct, mat(0x4aa0d0, { rough: 0.2, emissive: 0x0b2a3a }), 0.52, 0.02, 0.52, 0, 0.14, 0));
      g.add(cyl(MED.stone, 0.05, 0.3, 0, 0.14, 0));
      g.add(part(oct, mat(MED.stone), 0.22, 0.04, 0.22, 0, 0.42, 0));
      // banklar, ağaçlar, lamba
      for (const s of [-1, 1]) {
        g.add(box(MED.stone, 0.44, 0.1, 0.16, s * 0.62, 0, 0.62));
        g.add(box(0x8a6a4a, 0.42, 0.02, 0.14, s * 0.62, 0.1, 0.62));
        g.add(cyl(MED.stoneDark, 0.17, 0.12, s * 0.62, 0, -0.62));
        oliveTree(g, s * 0.62, -0.62, 1.05, s > 0);
      }
      g.add(cyl(MED.iron, 0.016, 0.8, 0.82, 0, 0));
      g.add(box(LANTERN, 0.07, 0.09, 0.07, 0.82, 0.8, 0, { emissive: 0x8a5a10 }));
      break;
    }
  }
  return g;
}

/**
 * Modern Lojistik deposu (W×D, giriş +Z). level = kapasite seviyesi (0..), regional = Bölgesel Dağıtım Merkezi.
 * rampMat: yükleme sırasında yanan rampa ışıkları için depoya özel malzeme (renderer yoğunluğunu değiştirir).
 */
export function buildDepotModern(W: number, D: number, level: number, company: number, logo: THREE.Texture | null, regional: boolean, rampMat: THREE.MeshStandardMaterial, decal: (tex: THREE.Texture, size: number, x: number, y: number, z: number, ry: number) => THREE.Mesh) {
  const g = new THREE.Group();
  const pad = box(0x8e9396, W - 0.06, 0.02, D - 0.06, 0, 0, 0);
  pad.castShadow = false;
  g.add(pad);
  const hallW = W - 0.3, hallD = D * 0.56, hallH = 0.86 + Math.min(level, 3) * 0.1 + (regional ? 0.34 : 0);
  const hz = -D / 2 + 0.12 + hallD / 2;
  const front = hz + hallD / 2;
  // grafit kaplama + dikey panel derzleri
  g.add(box(0x3a4048, hallW, hallH, hallD, 0, 0, hz));
  const seams = Math.round(hallW / 0.22);
  for (let i = 1; i < seams; i++) g.add(box(0x59626c, 0.012, hallH - 0.04, 0.008, -hallW / 2 + i * (hallW / seams), 0.02, front + 0.002));
  // açık gri düz çatı + çatı ışıklıkları (seviye ile artar) + güneş panelleri (seviye ≥1)
  g.add(box(0xc9ced2, hallW + 0.04, 0.05, hallD + 0.04, 0, hallH, hz));
  const sky = 1 + Math.min(level, 3);
  for (let i = 0; i < sky; i++) g.add(box(0x9fc3e0, hallW * 0.1, 0.04, hallD * 0.7, -hallW / 2 + (hallW / (sky + 1)) * (i + 1), hallH + 0.05, hz, { rough: 0.2 }));
  if (level >= 1) {
    const rows = Math.min(level, 3);
    for (let r = 0; r < rows; r++) for (let c = 0; c < 3; c++) {
      const p = box(0x22344d, 0.26, 0.03, 0.16, -hallW / 2 + 0.3 + c * 0.3, hallH + 0.08, hz - hallD / 2 + 0.16 + r * 0.2, { metal: 0.3, rough: 0.35 });
      p.rotation.x = -0.25;
      g.add(p);
    }
  }
  // cam ofis bloğu (köşede), beyaz çerçeve, şirket renginde saçak bandı
  const ow = hallW * 0.32, ox = hallW / 2 - ow / 2, oh = hallH + 0.18;
  g.add(box(0xeef1f3, ow + 0.04, oh, 0.36, ox, 0, front + 0.18));
  for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) g.add(box(k === 0 ? 0xffd98a : 0x6f97ba, ow / 3 - 0.05, 0.22, 0.01, ox - ow / 2 + (ow / 3) * (i + 0.5), 0.1 + k * 0.36, front + 0.365, k === 0 ? { emissive: 0x6a4a10 } : { rough: 0.25 }));
  g.add(box(company, ow + 0.06, 0.06, 0.38, ox, oh - 0.06, front + 0.18, { emissive: darken(company, 0.25) }));
  // şirket tabelası: renk bandı + logo (gece hafif aydınlatmalı)
  const signW = Math.min(hallW * 0.5, 1.4);
  g.add(box(company, signW, 0.18, 0.03, -hallW * 0.12, hallH - 0.28, front + 0.015, { emissive: darken(company, 0.3) }));
  g.add(box(0xffffff, signW * 0.55, 0.05, 0.035, -hallW * 0.12 + 0.08, hallH - 0.22, front + 0.02, { emissive: 0x2a2a2a }));
  if (logo) g.add(decal(logo, 0.16, -hallW * 0.12 - signW / 2 + 0.12, hallH - 0.19, front + 0.04, 0));
  // rampa: beton + sarı-siyah kenar işareti, kapı sayısı seviyeye göre (2..4), sızdırmazlık çerçeveli kapılar, rampa ışığı
  const rampW = hallW - ow - 0.06, rampX = -hallW / 2 + rampW / 2;
  g.add(box(0x9a9e9f, rampW, 0.14, 0.34, rampX, 0, front + 0.17));
  const stripes = Math.max(6, Math.round(rampW / 0.08));
  for (let i = 0; i < stripes; i++) g.add(box(i % 2 ? 0x1b1b1b : 0xf2b705, rampW / stripes, 0.012, 0.04, rampX - rampW / 2 + (rampW / stripes) * (i + 0.5), 0.14, front + 0.32));
  const doors = 2 + Math.min(level, 2);
  for (let i = 0; i < doors; i++) {
    const x = rampX - rampW / 2 + (rampW / doors) * (i + 0.5);
    const dw = rampW / doors - 0.1;
    g.add(box(0x1f2328, dw + 0.06, 0.5, 0.03, x, 0.12, front + 0.006)); // conta çerçevesi
    g.add(box(0xd9dde0, dw, 0.42, 0.02, x, 0.14, front + 0.02));
    for (let k = 1; k < 4; k++) g.add(box(0xb8bec2, dw, 0.008, 0.022, x, 0.14 + k * 0.105, front + 0.022));
    for (const s of [-1, 1]) g.add(box(0x1b1b1b, 0.04, 0.06, 0.04, x + s * (dw / 2 - 0.02), 0.16, front + 0.04)); // tampon
    const light = part(GEO.box, rampMat, 0.06, 0.035, 0.03, x, 0.64, front + 0.025);
    g.add(light);
  }
  // park alanı: asfalt + beyaz çizgili cepler + sarı babalar + tekerlek takozları
  const yardZ0 = front + 0.4, yardD = D / 2 - yardZ0 - 0.06;
  if (yardD > 0.2) {
    const yard = box(0x4a4f55, W - 0.14, 0.015, yardD, 0, 0.005, yardZ0 + yardD / 2);
    yard.castShadow = false;
    g.add(yard);
    const bays = Math.max(3, Math.min(6, Math.floor((W - 0.4) / 0.42)));
    for (let i = 0; i <= bays; i++) g.add(box(0xffffff, 0.02, 0.006, yardD * 0.7, -(W - 0.4) / 2 + i * ((W - 0.4) / bays), 0.02, yardZ0 + yardD * 0.4));
    for (let i = 0; i < bays; i++) g.add(box(0xf2b705, 0.16, 0.025, 0.03, -(W - 0.4) / 2 + (i + 0.5) * ((W - 0.4) / bays), 0.02, yardZ0 + 0.06));
    for (const s of [-1, 1]) g.add(cyl(0xf2b705, 0.025, 0.18, s * (W / 2 - 0.12), 0, yardZ0 + 0.02));
  }
  // peyzaj: yan şerit çim + sütun ağaçlar
  const strip = box(0x6fa84f, 0.22, 0.03, hallD, -W / 2 + 0.11, 0, hz);
  strip.castShadow = false;
  g.add(strip);
  for (let i = 0; i < 3; i++) {
    g.add(cyl(0x6b5236, 0.02, 0.14, -W / 2 + 0.11, 0, hz - hallD / 3 + i * (hallD / 3)));
    g.add(part(GEO.cyl6, mat(0x3f7a35), 0.14, 0.42, 0.14, -W / 2 + 0.11, 0.35, hz - hallD / 3 + i * (hallD / 3)));
  }
  if (regional) {
    // logo direği (şirket rengi), ikinci ofis katı
    const px = W / 2 - 0.16, pz = front + 0.56;
    g.add(box(0x2b3036, 0.1, 1.9, 0.1, px, 0, pz));
    g.add(box(company, 0.46, 0.46, 0.08, px, 1.62, pz, { emissive: darken(company, 0.3) }));
    if (logo) g.add(decal(logo, 0.36, px, 1.85, pz + 0.05, 0));
    g.add(box(0xeef1f3, ow + 0.04, 0.3, 0.3, ox, oh, front + 0.15));
    g.add(box(0x6f97ba, ow - 0.06, 0.18, 0.01, ox, oh + 0.06, front + 0.305, { rough: 0.25 }));
  }
  // elektrikli forklift (şirket renginde; renderer 'forklift' adıyla canlandırır)
  const fl = new THREE.Group();
  fl.name = 'forklift';
  fl.userData.span = W * 0.26;
  fl.add(box(company, 0.2, 0.1, 0.13, 0, 0.03, 0));
  fl.add(box(0x2b3036, 0.1, 0.1, 0.11, -0.04, 0.13, 0));
  fl.add(box(0x5a5f63, 0.02, 0.24, 0.1, 0.11, 0.02, 0));
  fl.add(box(0xd8c39a, 0.1, 0.07, 0.1, 0.17, 0.05, 0));
  const flWrap = new THREE.Group();
  flWrap.position.set(rampX, 0.02, front + 0.52);
  flWrap.add(fl);
  g.add(flWrap);
  return g;
}

export function darken(c: number, k: number) {
  const col = new THREE.Color(c).multiplyScalar(k);
  return col.getHex();
}

/** Tema şantiyesi ekleri: son aşamada temanın duvar/çatı renkleri (şantiye → tamamlanmış model bağlantısı). */
export function themedSiteFinish(theme: 'med' | 'modern', W: number, D: number, stage: number, frac: number, seed: number) {
  const g = new THREE.Group();
  if (stage < 4) return g;
  const k = Math.max(0.2, frac);
  if (theme === 'med') {
    const f = medFacadeOf(seed);
    g.add(box(f.wall, W * 0.62 * k, 0.7, 0.03, -W * 0.31 + (W * 0.62 * k) / 2, 0.12, D * 0.2 + 0.035));
    g.add(box(f.roof === f.wall ? 0xfbf8f0 : f.roof, W * 0.66, 0.06, D * 0.56 * k, 0, 0.92, -D * 0.32 + (D * 0.56 * k) / 2));
    pot(g, W / 2 - 0.25, D / 2 - 0.25, 0.8, 0x5c9a45, 0xe05a8a);
  } else {
    g.add(box(0x3a4048, W * 0.62 * k, 0.7, 0.03, -W * 0.31 + (W * 0.62 * k) / 2, 0.12, D * 0.2 + 0.035));
    g.add(box(0xc9ced2, W * 0.66, 0.06, D * 0.56 * k, 0, 0.92, -D * 0.32 + (D * 0.56 * k) / 2));
  }
  return g;
}
