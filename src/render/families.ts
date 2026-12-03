import { parkedCar } from './vehicleDetail';
import * as THREE from 'three';
import { GEO, box, cyl, mat, part } from './models';
import type { MapData } from '../sim/types';
import { waterSet } from './water';

/**
 * v2.0 ücretsiz temel şehir: üç uyumlu mimari aile (kodla üretilmiş özgün modeller; dış model/doku yok).
 *
 *  - coast  "Kıyı evleri"      : kiremit beşik/kırma çatı, krem-aşı-şeftali sıva, AHŞAP panjur (kahve/adaçayı),
 *                                 avlu, ahşap pergola + asma, servi ve yuvarlak ağaç, sardunyalı pencere kutuları.
 *  - canal  "Kanal sırası"     : bitişik dar renkli cepheler, dik arduvaz çatı ve çatı pencereleri, ferforje balkon,
 *                                 zemin kat dükkânı ve tente, rıhtım tarzı ön yürüyüş, babalar ve saksılar.
 *  - garden "Bahçeli modern"   : kademeli teraslar, çatı bahçeleri, geniş cam bantlar, ahşap kaplama şerit,
 *                                 cam korkuluk, ortak yeşil alan, güneş paneli.
 *
 * ÜCRETLİ "Akdeniz Mahallesi" ile karışmaması için ücretsiz kıyı ailesinde ŞUNLAR YOKTUR: mavi panjur, badanalı beyaz
 * küp + kubbe, kemerli kapı/revak, çamaşır ipi, zeytin/limon ağacı, begonvil, duvar feneri, mavi-beyaz tente.
 * (Ücretli paketin ayırt edici öğeleri bunlardır; bkz. collections.ts.)
 *
 * Kurallar: yerel uzay, merkez (0,0), ön cephe/giriş +Z; tüm parçalar [-W/2, W/2] × [-D/2, D/2] içinde kalır.
 * Çeşitleme yalnızca bina kimliğinden (seed) gelir: kayıt yüklenince görünüm değişmez.
 * Seviye 1–3 her ailede farklı siluettir (yükseklik, çatı, giriş, balkon, bahçe düzeni).
 */

export type Family = 'coast' | 'canal' | 'garden';
export const FAMILIES: Family[] = ['coast', 'canal', 'garden'];

/**
 * Bir konumun mimari ailesi (yalnızca görsel; konumdan türetilir, kayda yazılmaz — kayıt yüklenince değişmez):
 * - nehrin doğusu (Nehir Mahallesi) → kanallı mahalle (renkli dar cepheler, balkon, zemin kat dükkânı)
 * - güney sırasındaki kıyıda olmayan arsalar → modern bahçeli şehir (kademeli teras, çatı bahçesi)
 * - başlangıç arsası, batı/kuzey arsaları ve kıyı arsaları → Akdeniz kıyı evleri (kiremit, panjur, avlu, pergola)
 * - şehir merkezi (oyuncu arsası değil) → bahçeli modern
 */
export function familyAt(map: Pick<MapData, 'eastX' | 'city'> & Partial<Pick<MapData, 'parcels' | 'parcelOf' | 'size'>>, x: number, y: number): Family {
  if (x >= map.eastX) return 'canal';
  const c = map.city;
  if (x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1) return 'garden';
  if (map.parcelOf && map.parcels && map.size) {
    const id = map.parcelOf[Math.floor(y) * map.size + Math.floor(x)];
    const p = id >= 0 ? map.parcels.find((q) => q.id === id) : undefined;
    if (p && !p.starter && !p.coastal && p.y0 > c.y1) return 'garden';
  }
  return 'coast';
}

const pick = <T,>(arr: readonly T[], h: number, shift: number) => arr[(h >>> shift) % arr.length];
const flat = (m: THREE.Mesh) => { m.castShadow = false; return m; };

// ------------------------------------------------------------------ paylaşılan parçalar

const HIP = (() => {
  const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1);
  g.rotateY(Math.PI / 4);
  g.translate(0, 0.5, 0);
  return g;
})();
const ICO = new THREE.IcosahedronGeometry(0.5, 1);
const POND_OUTLINE = new THREE.CircleGeometry(1, 40);
const pondPositions = POND_OUTLINE.getAttribute('position');
for (let i = 1; i < pondPositions.count; i++) {
  const a = Math.atan2(pondPositions.getY(i), pondPositions.getX(i));
  const radius = 1 + 0.09 * Math.sin(a * 3) + 0.045 * Math.cos(a * 5);
  pondPositions.setXY(i, Math.cos(a) * radius, Math.sin(a) * radius);
}
POND_OUTLINE.computeBoundingSphere();
const POND_WATER = POND_OUTLINE.clone();
const pondColors = new Float32Array(pondPositions.count * 3);
for (let i = 0; i < pondPositions.count; i++) {
  const color = new THREE.Color(i === 0 ? 0x286c83 : 0x9ce3ca);
  color.toArray(pondColors, i * 3);
}
POND_WATER.setAttribute('color', new THREE.BufferAttribute(pondColors, 3));
const CONE = new THREE.ConeGeometry(0.5, 1, 7);
CONE.translate(0, 0.5, 0);

/** Kiremit çatı: beşik (prizma) + mahya + saçak çizgileri (kiremit sırası hissi). axis 'x': mahya X boyunca. */
function tileGable(g: THREE.Group, c: number, w: number, d: number, x: number, y: number, z: number, h: number, axis: 'x' | 'z' = 'x') {
  const r = part(GEO.prism, mat(c), axis === 'x' ? w : d, h, axis === 'x' ? d : w, x, y, z, axis === 'x' ? 0 : Math.PI / 2);
  g.add(r);
  const dark = shade(c, 0.82);
  // saçak bandı ve kiremit sıraları (ön yüzde ince yatay bantlar)
  const rows = 3;
  for (let i = 0; i < rows; i++) {
    const t = (i + 0.5) / rows;
    const yy = y + h * t * 0.92;
    const off = (d / 2) * (1 - t) + 0.006;
    if (axis === 'x') {
      g.add(box(dark, w + 0.01, 0.012, 0.018, x, yy, z + off));
      g.add(box(dark, w + 0.01, 0.012, 0.018, x, yy, z - off));
    } else {
      g.add(box(dark, 0.018, 0.012, w + 0.01, x + off, yy, z));
      g.add(box(dark, 0.018, 0.012, w + 0.01, x - off, yy, z));
    }
  }
  g.add(axis === 'x' ? box(shade(c, 0.7), w + 0.02, 0.03, 0.05, x, y + h - 0.02, z) : box(shade(c, 0.7), 0.05, 0.03, w + 0.02, x, y + h - 0.02, z));
}
function tileHip(g: THREE.Group, c: number, w: number, d: number, x: number, y: number, z: number, h: number) {
  g.add(part(HIP, mat(c), w, h, d, x, y, z));
  const dark = shade(c, 0.82);
  for (let i = 1; i <= 2; i++) {
    const k = 1 - i * 0.3;
    g.add(box(dark, w * k, 0.012, 0.016, x, y + h * (1 - k) * 0.95, z + (d / 2) * k + 0.004));
  }
}
export function shade(c: number, k: number) {
  const r = ((c >> 16) & 255) * k, gg = ((c >> 8) & 255) * k, b = (c & 255) * k;
  return (Math.min(255, Math.round(r)) << 16) | (Math.min(255, Math.round(gg)) << 8) | Math.min(255, Math.round(b));
}
/** Pencere: cam (gece yanık olabilir) + çerçeve; panjur rengi verilirse iki kanat. */
function win(g: THREE.Group, x: number, y: number, z: number, w: number, h: number, lit: boolean, frame: number, shutter: number | null, box_ = true) {
  g.add(box(lit ? 0xffd98a : 0x7f9fb3, w, h, 0.015, x, y, z, lit ? { emissive: 0x6a4a10 } : { rough: 0.25 }));
  if (box_) g.add(box(frame, w + 0.03, 0.02, 0.03, x, y - 0.015, z + 0.008));
  if (shutter !== null) for (const s of [-1, 1]) g.add(box(shutter, w * 0.48, h + 0.01, 0.012, x + s * (w * 0.74), y, z + 0.004));
}
/** Pencere çiçek kutusu (sardunya). */
function flowerBox(g: THREE.Group, x: number, y: number, z: number, w: number, c: number) {
  g.add(box(0x8a5a3a, w, 0.035, 0.04, x, y, z));
  for (let i = 0; i < 3; i++) g.add(box(i % 2 ? 0x4f8f3e : c, w / 3.4, 0.035, 0.035, x - w / 3 + (i * w) / 3, y + 0.03, z));
}
function roundTree(g: THREE.Group, x: number, z: number, s = 1, c = 0x5c9a45) {
  g.add(cyl(0x7a5a3c, 0.025 * s, 0.24 * s, x, 0, z));
  g.add(part(ICO, mat(c), 0.36 * s, 0.36 * s, 0.36 * s, x, 0.38 * s, z));
  g.add(part(ICO, mat(shade(c, 1.12)), 0.22 * s, 0.2 * s, 0.22 * s, x + 0.06 * s, 0.5 * s, z + 0.04 * s));
}
function cypress(g: THREE.Group, x: number, z: number, s = 1) {
  g.add(cyl(0x6a4d34, 0.018 * s, 0.08 * s, x, 0, z));
  g.add(part(CONE, mat(0x2f6b3a), 0.13 * s, 0.62 * s, 0.13 * s, x, 0.06 * s, z));
}
function shrub(g: THREE.Group, x: number, z: number, s = 1, c = 0x4f8f3e, flower: number | null = null) {
  g.add(part(ICO, mat(c), 0.18 * s, 0.13 * s, 0.18 * s, x, 0.06 * s, z));
  if (flower !== null) g.add(box(flower, 0.05 * s, 0.03 * s, 0.05 * s, x + 0.03 * s, 0.12 * s, z + 0.02 * s));
}
function planter(g: THREE.Group, x: number, z: number, w: number, d: number, c = 0x8a8f93) {
  g.add(box(c, w, 0.06, d, x, 0, z));
  g.add(box(0x5c9a3c, w - 0.03, 0.04, d - 0.03, x, 0.06, z));
}
/** Avlu/kaldırım döşemesi (taş plakalar), gölge almaz düz yüzey. */
function paving(g: THREE.Group, c: number, w: number, d: number, x: number, z: number, y = 0) {
  g.add(flat(box(c, w, 0.02, d, x, y, z)));
}
function lawnBase(g: THREE.Group, W: number, D: number, c: number) {
  g.add(flat(box(c, W - 0.06, 0.018, D - 0.06, 0, 0, 0)));
}
/** Ön bahçe sınırı: alçak duvar/çit, ön cephede giriş boşluğu (gx: boşluk merkezi). */
function frontBoundary(g: THREE.Group, W: number, D: number, c: number, h: number, gx: number, gap = 0.36, cap: number | null = null) {
  const z = D / 2 - 0.05;
  const l = gx - gap / 2 - (-W / 2 + 0.05), r = W / 2 - 0.05 - (gx + gap / 2);
  if (l > 0.05) { g.add(box(c, l, h, 0.06, -W / 2 + 0.05 + l / 2, 0, z)); if (cap !== null) g.add(box(cap, l + 0.02, 0.025, 0.08, -W / 2 + 0.05 + l / 2, h, z)); }
  if (r > 0.05) { g.add(box(c, r, h, 0.06, W / 2 - 0.05 - r / 2, 0, z)); if (cap !== null) g.add(box(cap, r + 0.02, 0.025, 0.08, W / 2 - 0.05 - r / 2, h, z)); }
  for (const s of [-1, 1]) g.add(box(c, 0.06, h, D - 0.12, s * (W / 2 - 0.05), 0, 0));
}
function bench(g: THREE.Group, x: number, z: number, ry = 0) {
  const b = new THREE.Group();
  b.add(box(0xa57b4f, 0.26, 0.03, 0.08, 0, 0.07, 0));
  b.add(box(0xa57b4f, 0.26, 0.06, 0.02, 0, 0.1, -0.04));
  for (const s of [-1, 1]) b.add(box(0x3a3f44, 0.02, 0.07, 0.07, s * 0.11, 0, 0));
  b.position.set(x, 0, z);
  b.rotation.y = ry;
  g.add(b);
}
export function streetLamp(g: THREE.Group, x: number, z: number, h = 0.5) {
  g.add(cyl(0x3a3f44, 0.012, h, x, 0, z));
  g.add(box(0xfff1c4, 0.05, 0.05, 0.05, x, h, z, { emissive: 0x8a6a20 }));
}
function car(g: THREE.Group, c: number, x: number, z: number, along: 'z' | 'x' = 'z') {
  const model=parkedCar(c);model.position.set(x,0,z);model.rotation.y=along==='z'?Math.PI/2:0;g.add(model);
}
const CAR_COL = [0x3b6fb0, 0xc94a3a, 0xe0e0e0, 0x2f2f2f, 0x5c8f4a, 0xd9a13a];

// ------------------------------------------------------------------ KIYI EVLERİ (coast)

const COAST = {
  walls: [0xf3e2c4, 0xeccb9c, 0xf2d3bf, 0xe8d8b8, 0xf0dcb0],
  roofs: [0xc0623f, 0xb4553b, 0xcc7448, 0xa84a35],
  shutters: [0x7a5034, 0x6f8a63, 0x8a6a3c, 0x5f7f6a],
  stone: 0xd9ccb2,
  stoneDark: 0xbfae8e,
  flower: [0xd9423a, 0xe86a8a, 0xf2c14e, 0xf4f0e6],
};

function coastHome(W: number, D: number, level: number, life: number, seed: number) {
  const g = new THREE.Group();
  const wall = pick(COAST.walls, seed, 0), roof = pick(COAST.roofs, seed, 4), sh = pick(COAST.shutters, seed, 8);
  const fl = pick(COAST.flower, seed, 12);
  const m = ((seed >>> 15) & 1) ? -1 : 1;
  const alt = ((seed >>> 17) & 1) === 1; // ikinci siluet çeşidi
  const lit = life >= 1;
  lawnBase(g, W, D, 0x8cc35a);
  const gateX = 0.2 * m;
  if (level <= 1) {
    // "Taş ev": tek kat, beşik kiremit çatı, yan sundurma; önde taş avlu ve alçak duvar
    const bw = W * 0.52, bd = D * 0.42, bh = 0.5;
    const bx = -W * 0.1 * m, bz = -D * 0.12, front = bz + bd / 2;
    paving(g, COAST.stone, W * 0.66, D * 0.3, 0.05 * m, D * 0.2);
    g.add(box(wall, bw, bh, bd, bx, 0, bz));
    g.add(box(COAST.stoneDark, bw + 0.02, 0.07, bd + 0.02, bx, 0, bz));
    if (alt) tileHip(g, roof, bw + 0.12, bd + 0.12, bx, bh, bz, 0.3);
    else tileGable(g, roof, bw + 0.12, bd + 0.1, bx, bh, bz, 0.34);
    // yan sundurma (kiler) — siluet kırığı
    g.add(box(wall, W * 0.2, 0.34, bd * 0.7, bx + (bw / 2 + W * 0.1) * m, 0, bz - bd * 0.12));
    g.add(box(roof, W * 0.22, 0.04, bd * 0.76, bx + (bw / 2 + W * 0.1) * m, 0.34, bz - bd * 0.12));
    g.add(box(0x6b4428, 0.13, 0.26, 0.02, bx + 0.08 * m, 0.02, front + 0.008));
    win(g, bx - bw * 0.27 * m, 0.27, front + 0.01, 0.12, 0.13, lit, 0xf4f0e6, sh);
    flowerBox(g, bx - bw * 0.27 * m, 0.18, front + 0.03, 0.15, fl);
    if (!alt) g.add(box(shade(wall, 0.9), 0.08, 0.2, 0.08, bx - bw * 0.3 * m, bh + 0.12, bz - 0.04)); // baca
    frontBoundary(g, W, D, COAST.stone, 0.12, gateX, 0.36, COAST.stoneDark);
    cypress(g, (W / 2 - 0.22) * m, -D / 2 + 0.24, 1.1);
    roundTree(g, (-W / 2 + 0.28) * m, -D / 2 + 0.3, 0.9, 0x6aa84f);
    shrub(g, (W / 2 - 0.3) * m, D / 2 - 0.3, 1, 0x4f8f3e, fl);
    if (life >= 1) car(g, pick(CAR_COL, seed, 3), (W / 2 - 0.3) * m, D * 0.08);
    if (life >= 2) { bench(g, -0.4 * m, D / 2 - 0.32); shrub(g, 0.5 * m, D / 2 - 0.22, 0.8, 0x5c9a45, 0xf2c14e); }
    return g;
  }
  if (level === 2) {
    // "Avlulu ev": iki katlı ana blok (kırma çatı) + tek katlı kanat (beşik), arada pergolalı avlu
    const bw = W * 0.46, bd = D * 0.44, bh = 0.92;
    const bx = -W * 0.2 * m, bz = -D * 0.14, front = bz + bd / 2;
    g.add(box(wall, bw, bh, bd, bx, 0, bz));
    g.add(box(COAST.stoneDark, bw + 0.02, 0.08, bd + 0.02, bx, 0, bz));
    g.add(box(0xf4ede0, bw + 0.02, 0.03, bd + 0.02, bx, bh * 0.5, bz)); // kat silmesi
    if (alt) tileGable(g, roof, bw + 0.14, bd + 0.12, bx, bh, bz, 0.4, 'z');
    else tileHip(g, roof, bw + 0.14, bd + 0.14, bx, bh, bz, 0.36);
    // kanat
    const kx = bx + (bw / 2 + W * 0.16) * m, kw = W * 0.3, kd = bd * 0.8;
    g.add(box(shade(wall, 0.97), kw, 0.5, kd, kx, 0, bz - bd * 0.1));
    tileGable(g, roof, kw + 0.08, kd + 0.08, kx, 0.5, bz - bd * 0.1, 0.24);
    // avlu ve pergola (asma örtülü)
    paving(g, COAST.stone, W * 0.82, D * 0.36, 0, D * 0.22);
    const px = kx, pz = D * 0.18;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0x8a6a4a, 0.035, 0.44, 0.035, px + sx * 0.24, 0, pz + sz * 0.16));
    for (let i = 0; i < 5; i++) g.add(box(0x8a6a4a, 0.56, 0.022, 0.025, px, 0.44, pz - 0.18 + i * 0.09));
    g.add(box(0x6fa04f, 0.5, 0.04, 0.3, px, 0.46, pz));
    g.add(cyl(0xf4f0e6, 0.09, 0.15, px, 0, pz)); // avlu masası
    for (const s of [-1, 1]) g.add(box(0x8a6a4a, 0.07, 0.09, 0.07, px + s * 0.15, 0, pz));
    // cephe: kapı, pencereler (panjur), balkon kutusu
    g.add(box(0x6b4428, 0.14, 0.3, 0.02, bx + bw * 0.22 * m, 0.03, front + 0.008));
    g.add(box(0xf4ede0, 0.2, 0.03, 0.06, bx + bw * 0.22 * m, 0.34, front + 0.03));
    win(g, bx - bw * 0.2 * m, 0.27, front + 0.01, 0.11, 0.13, lit, 0xf4f0e6, sh);
    for (const k of [-0.2, 0.22]) {
      win(g, bx + bw * k * m, 0.68, front + 0.01, 0.11, 0.14, life >= 2, 0xf4f0e6, sh);
      flowerBox(g, bx + bw * k * m, 0.59, front + 0.03, 0.14, fl);
    }
    frontBoundary(g, W, D, COAST.stone, 0.14, gateX, 0.38, COAST.stoneDark);
    cypress(g, (-W / 2 + 0.2) * m, -D / 2 + 0.22, 1.25);
    cypress(g, (-W / 2 + 0.36) * m, -D / 2 + 0.2, 1.05);
    roundTree(g, (W / 2 - 0.26) * m, -D / 2 + 0.26, 1, 0x5c9a45);
    shrub(g, (-W / 2 + 0.26) * m, D / 2 - 0.26, 1, 0x4f8f3e, fl);
    if (life >= 1) car(g, pick(CAR_COL, seed, 3), (-W / 2 + 0.3) * m, D * 0.12);
    if (life >= 2) shrub(g, 0.12 * m, D / 2 - 0.24, 0.8, 0x5c9a45, 0xe86a8a);
    return g;
  }
  // "Teraslı konak": üç kat, üst kat geri çekilmiş teras, ahşap korkuluklu balkonlar, çatı pergolası, servi sırası
  const bw = W * 0.66, bd = D * 0.46, fh = 0.46;
  const bx = 0, bz = -D * 0.14, front = bz + bd / 2;
  g.add(box(wall, bw, fh * 2, bd, bx, 0, bz));
  g.add(box(COAST.stoneDark, bw + 0.02, 0.08, bd + 0.02, bx, 0, bz));
  g.add(box(0xf4ede0, bw + 0.02, 0.03, bd + 0.02, bx, fh, bz));
  // üst kat: geri çekilmiş (teras önde)
  const tw = bw * 0.62, tx = -bw * 0.18 * m;
  g.add(box(shade(wall, 0.98), tw, fh, bd * 0.72, tx, fh * 2, bz - bd * 0.14));
  if (alt) tileHip(g, roof, tw + 0.12, bd * 0.72 + 0.12, tx, fh * 3, bz - bd * 0.14, 0.3);
  else tileGable(g, roof, tw + 0.12, bd * 0.72 + 0.1, tx, fh * 3, bz - bd * 0.14, 0.32);
  // teras döşemesi + ahşap korkuluk + pergola
  g.add(box(0xd9ccb2, bw, 0.03, bd, bx, fh * 2, bz));
  g.add(box(0x8a6a4a, bw, 0.09, 0.02, bx, fh * 2 + 0.03, front));
  const pgx = bx + bw * 0.3 * m;
  for (const s of [-1, 1]) g.add(box(0x8a6a4a, 0.03, 0.34, 0.03, pgx + s * 0.13, fh * 2, front - 0.06));
  for (let i = 0; i < 4; i++) g.add(box(0x8a6a4a, 0.32, 0.02, 0.02, pgx, fh * 2 + 0.34, front - 0.2 + i * 0.07));
  g.add(box(0x6fa04f, 0.28, 0.035, 0.2, pgx, fh * 2 + 0.36, front - 0.1));
  // zemin kat sütunlu sundurma (düz lento — kemer yok)
  g.add(box(0xf4ede0, bw * 0.56, 0.04, 0.2, bx - bw * 0.1 * m, fh - 0.06, front + 0.1));
  for (const s of [-1, 1]) g.add(box(0xf4ede0, 0.045, fh - 0.06, 0.045, bx - bw * 0.1 * m + s * bw * 0.26, 0, front + 0.18));
  g.add(box(0x6b4428, 0.15, 0.3, 0.02, bx - bw * 0.1 * m, 0.03, front + 0.008));
  // pencereler (iki kat) + birinci kat balkonu
  for (const k of [-0.36, 0.08, 0.36]) {
    if (Math.abs(bx + bw * k * m - (bx - bw * 0.1 * m)) > 0.12) win(g, bx + bw * k * m, 0.26, front + 0.01, 0.1, 0.13, lit, 0xf4f0e6, sh);
    win(g, bx + bw * k * m, 0.7, front + 0.01, 0.1, 0.15, life >= 2 || k === 0.08, 0xf4f0e6, sh);
  }
  g.add(box(0xf4ede0, bw * 0.4, 0.03, 0.14, bx + bw * 0.22 * m, fh + 0.04, front + 0.07));
  g.add(box(0x8a6a4a, bw * 0.4, 0.08, 0.015, bx + bw * 0.22 * m, fh + 0.07, front + 0.14));
  flowerBox(g, bx + bw * 0.22 * m, fh + 0.11, front + 0.14, bw * 0.36, fl);
  // bahçe: taş avlu, servi sırası, çiçek tarhı, otopark cebi
  paving(g, COAST.stone, W * 0.5, D * 0.3, -W * 0.2 * m, D * 0.24);
  for (let i = 0; i < 3; i++) cypress(g, (-W / 2 + 0.16 + i * 0.16) * m, -D / 2 + 0.18, 1.1 + (i % 2) * 0.15);
  roundTree(g, (W / 2 - 0.24) * m, -D / 2 + 0.26, 1.05);
  g.add(flat(box(0x6e4b32, 0.5, 0.04, 0.14, (W / 2 - 0.4) * m, 0, D / 2 - 0.16)));
  for (let i = 0; i < 4; i++) shrub(g, (W / 2 - 0.58 + i * 0.12) * m, D / 2 - 0.16, 0.55, 0x4f8f3e, pick(COAST.flower, seed, i));
  frontBoundary(g, W, D, COAST.stone, 0.13, gateX - 0.2 * m, 0.4, COAST.stoneDark);
  if (life >= 1) car(g, pick(CAR_COL, seed, 3), (W / 2 - 0.3) * m, D * 0.16);
  if (life >= 2) car(g, pick(CAR_COL, seed, 6), (W / 2 - 0.55) * m, D * 0.16);
  return g;
}

// ------------------------------------------------------------------ KANAL SIRASI (canal)

const CANAL = {
  walls: [0xe9967a, 0xe8c15a, 0x9fd0b8, 0x9cc3e0, 0xc9a7d8, 0xf0b98d, 0xd4e09a, 0xf2e2c8],
  roof: 0x667585,
  roofAlt: 0x93604a,
  trim: 0xf6f2ea,
  iron: 0x2b2e33,
  quay: 0xcfc6b2,
  awn: [0xd94f3d, 0x2f8f8a, 0x3a6fb0, 0xe2a03a],
};

/** Tek dar cephe birimi (bitişik sıra evi). w: genişlik, floors: kat sayısı. */
function canalUnit(g: THREE.Group, x: number, z0: number, w: number, d: number, floors: number, color: number, life: number, seed: number, shop: boolean, step: number) {
  const fh = 0.4;
  const H = floors * fh;
  const front = z0 + d / 2;
  g.add(box(color, w - 0.01, H, d, x, 0, z0));
  g.add(box(shade(color, 0.85), w, 0.06, d + 0.02, x, 0, z0)); // kaide
  // çatı: dik beşik (mahya cepheye dik, sokaktan üçgen alın görünür) veya kademeli alın
  const roofC = step % 2 ? CANAL.roof : CANAL.roofAlt;
  g.add(part(GEO.prism, mat(roofC), d + 0.04, 0.42, w + 0.04, x, H, z0, Math.PI / 2));
  // sokağa bakan alın üçgeni cephe renginde (çatı malzemesiyle değil), ince saçak çizgisi
  g.add(part(GEO.prism, mat(color), 0.02, 0.4, w - 0.03, x, H, front + 0.012, Math.PI / 2));
  g.add(box(CANAL.trim, w + 0.02, 0.02, 0.03, x, H - 0.01, front + 0.012));
  // çatı penceresi (dormer)
  g.add(box(CANAL.trim, 0.12, 0.12, 0.12, x, H + 0.08, front - 0.08));
  g.add(box(0x7f9fb3, 0.08, 0.07, 0.01, x, H + 0.1, front - 0.018, life >= 2 ? { emissive: 0x6a4a10 } : { rough: 0.25 }));
  // katlar: uzun pencereler, beyaz söve; 1. kattan itibaren ferforje balkon (çift birimlerde)
  for (let f = shop ? 1 : 0; f < floors; f++) {
    const y = f * fh + 0.12;
    const n = w > 0.55 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const wx = x - w / 2 + (w * (i + 0.5)) / n;
      win(g, wx, y, front + 0.01, 0.1, 0.18, (f === 0 && life >= 1) || ((seed >>> (f + i)) & 1) === 1 && life >= 2, CANAL.trim, null);
      g.add(box(CANAL.trim, 0.13, 0.025, 0.02, wx, y + 0.19, front + 0.012));
    }
    if (f >= 1 && ((seed >>> (f * 3 + step)) & 1)) {
      g.add(box(CANAL.trim, w * 0.7, 0.025, 0.12, x, f * fh + 0.02, front + 0.06));
      g.add(box(CANAL.iron, w * 0.7, 0.07, 0.01, x, f * fh + 0.045, front + 0.12));
      if (life >= 1) g.add(box(pick([0xd9423a, 0xe86a8a, 0xf2c14e], seed, f + step), w * 0.5, 0.03, 0.03, x, f * fh + 0.115, front + 0.115));
    }
  }
  if (shop) {
    // zemin kat dükkânı: geniş vitrin, tente, kapı
    g.add(box(0x6f97ba, w - 0.1, 0.24, 0.015, x, 0.06, front + 0.008, life >= 1 ? { emissive: 0x2a2010, rough: 0.2 } : { rough: 0.2 }));
    const awn = pick(CANAL.awn, seed, step * 2);
    for (let i = 0; i < 4; i++) {
      const s = box(i % 2 ? 0xf6f2ea : awn, (w - 0.06) / 4, 0.02, 0.16, x - (w - 0.06) / 2 + ((w - 0.06) / 4) * (i + 0.5), 0.33, front + 0.08);
      s.rotation.x = 0.35;
      g.add(s);
    }
  } else {
    g.add(box(shade(color, 0.6), 0.11, 0.24, 0.02, x, 0.04, front + 0.008));
    g.add(box(CANAL.trim, 0.16, 0.04, 0.08, x, 0, front + 0.05)); // basamak
  }
}

function canalHome(W: number, D: number, level: number, life: number, seed: number) {
  const g = new THREE.Group();
  const m = ((seed >>> 15) & 1) ? -1 : 1;
  // ön: rıhtım tarzı taş yürüyüş + babalar + saksılar; arka: küçük ortak bahçe
  paving(g, CANAL.quay, W - 0.06, D * 0.3, 0, D / 2 - D * 0.15 - 0.03);
  g.add(flat(box(0x86c45a, W - 0.06, 0.018, D * 0.32, 0, 0, -D / 2 + D * 0.16 + 0.03)));
  const units = level <= 1 ? 2 : level === 2 ? 3 : 4;
  const floors = level <= 1 ? 2 : level === 2 ? 3 : 4;
  const d = D * 0.44, z0 = -D * 0.06;
  const total = W * (level <= 1 ? 0.78 : 0.94);
  const weights = Array.from({ length: units }, (_, i) => 0.85 + (((seed >>> (i * 3)) % 4) * 0.1));
  const sum = weights.reduce((a, b) => a + b, 0);
  const widths = weights.map((w) => (total * w) / sum);
  let x = -total / 2;
  for (let i = 0; i < units; i++) {
    const w = widths[i];
    const color = pick(CANAL.walls, seed, i * 4 + 1);
    const fl = floors - (((seed >>> (i + 20)) & 1) && floors > 2 ? 1 : 0); // komşu birimler farklı yükseklikte
    const shop = level >= 2 && i === (m > 0 ? 0 : units - 1);
    canalUnit(g, (x + w / 2) * m, z0, w, d, fl, color, life, seed >>> i, shop, i);
    x += w;
  }
  if (level >= 3) {
    // çatı terası (ortak) ve çatı bahçesi saksıları — en uzun birimin arkasında
    g.add(box(0x8a8f93, total * 0.4, 0.03, d * 0.4, -total * 0.2 * m, floors * 0.4 + 0.02, z0 - d * 0.25));
    planter(g, -total * 0.2 * m, -D / 2 + 0.2, 0.5, 0.14);
  }
  // babalar ve saksılar (rıhtım), bisiklet
  for (let i = 0; i < 3; i++) g.add(cyl(0x3a3f44, 0.025, 0.08, -W / 2 + 0.25 + i * (W - 0.5) / 2, 0.02, D / 2 - 0.08));
  for (const s of [-1, 1]) {
    g.add(cyl(0x9a6b4a, 0.06, 0.08, s * (W / 2 - 0.16), 0.02, D / 2 - 0.24));
    shrub(g, s * (W / 2 - 0.16), D / 2 - 0.24, 0.6, 0x4f8f3e, s > 0 ? 0xe86a8a : 0xf2c14e);
  }
  if (life >= 1) {
    g.add(box(0x2b2e33, 0.18, 0.08, 0.02, (W / 2 - 0.45) * m, 0.02, D / 2 - 0.2));
    g.add(cyl(0x2b2e33, 0.04, 0.01, (W / 2 - 0.53) * m, 0.04, D / 2 - 0.2));
  }
  if (life >= 2) { // kafe masası
    g.add(cyl(0xf4f0e6, 0.07, 0.14, (-W / 2 + 0.4) * m, 0.02, D / 2 - 0.2));
    g.add(box(0x2b2e33, 0.06, 0.08, 0.06, (-W / 2 + 0.56) * m, 0.02, D / 2 - 0.2));
  }
  roundTree(g, (-W / 2 + 0.28) * m, -D / 2 + 0.26, 0.9, 0x5c9a45);
  roundTree(g, (W / 2 - 0.3) * m, -D / 2 + 0.22, 0.75, 0x6aa84f);
  return g;
}

// ------------------------------------------------------------------ BAHÇELİ MODERN (garden)

const GARDEN = {
  walls: [0xf4f3ef, 0xe9e6df, 0xdfe3e2, 0xf1ece2],
  wood: [0xb98a5a, 0xa8764a, 0xc69c6d],
  glass: 0x8fb4c8,
  frame: 0x3a4045,
  green: 0x6aa84f,
};

/** Kat bloğu: duvar + cam bant + ahşap şerit. */
function gardenSlab(g: THREE.Group, x: number, y: number, z: number, w: number, h: number, d: number, wall: number, wood: number, lit: boolean) {
  g.add(box(wall, w, h, d, x, y, z));
  const front = z + d / 2;
  g.add(box(lit ? 0xffe2a6 : GARDEN.glass, w * 0.64, h * 0.58, 0.015, x - w * 0.1, y + h * 0.2, front + 0.004, lit ? { emissive: 0x5a4010, rough: 0.2 } : { rough: 0.15, metal: 0.2 }));
  g.add(box(GARDEN.frame, 0.015, h * 0.58, 0.02, x + w * 0.05, y + h * 0.2, front + 0.01));
  g.add(box(wood, w * 0.2, h * 0.86, 0.02, x + w * 0.36, y + h * 0.07, front + 0.006));
  // Yan ve arka cepheler kamera döndüğünde de okunur; paylaşılan kutu geometrisi.
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(x + side * w / 2, y, z);
    wing.rotation.y = side * Math.PI / 2;
    wing.add(box(GARDEN.frame, d * 0.66, h * 0.64, 0.014, 0, h * 0.17, 0.008));
    wing.add(box(GARDEN.glass, d * 0.62, h * 0.56, 0.016, 0, h * 0.21, 0.018, { rough: 0.3 }));
    wing.add(box(wall, 0.025, h * 0.58, 0.025, 0, h * 0.2, 0.024));
    wing.add(box(wood, d * 0.72, 0.018, 0.065, 0, h * 0.8, 0.023));
    g.add(wing);
  }
  g.add(box(GARDEN.glass, w * 0.62, h * 0.52, 0.018, x, y + h * 0.22, z - d / 2 - 0.008, { rough: 0.3 }));
  g.add(box(wall, 0.024, h * 0.56, 0.03, x, y + h * 0.2, z - d / 2 - 0.015));
  g.add(box(0xd1cfc7, w + 0.035, 0.022, d + 0.035, x, y + h - 0.022, z));
}
/** Teras: cam korkuluk + bitki şeridi */
function terrace(g: THREE.Group, x: number, y: number, z: number, w: number, d: number) {
  g.add(box(0xcfcac0, w, 0.025, d, x, y, z));
  g.add(box(0xbfe0ea, w, 0.08, 0.008, x, y + 0.025, z + d / 2, { rough: 0.1 }));
  g.add(box(0x8a8f93, w * 0.9, 0.05, 0.07, x, y + 0.025, z + d / 2 - 0.06));
  g.add(box(GARDEN.green, w * 0.88, 0.05, 0.05, x, y + 0.075, z + d / 2 - 0.06));
}
function greenRoof(g: THREE.Group, x: number, y: number, z: number, w: number, d: number, trees = 0) {
  g.add(box(0x8a8f93, w, 0.03, d, x, y, z));
  g.add(box(0x7fb04f, w - 0.06, 0.035, d - 0.06, x, y + 0.03, z));
  for (let i = 0; i < trees; i++) roundTreeAt(g, x - w / 2 + (w * (i + 0.5)) / trees, y + 0.06, z, 0.5);
}
function roundTreeAt(g: THREE.Group, x: number, y: number, z: number, s: number) {
  g.add(cyl(0x7a5a3c, 0.02 * s, 0.2 * s, x, y, z));
  g.add(part(ICO, mat(0x5c9a45), 0.34 * s, 0.32 * s, 0.34 * s, x, y + 0.32 * s, z));
}

function gardenHome(W: number, D: number, level: number, life: number, seed: number) {
  const g = new THREE.Group();
  const wall = pick(GARDEN.walls, seed, 0), wood = pick(GARDEN.wood, seed, 4);
  const m = ((seed >>> 15) & 1) ? -1 : 1;
  const lit = life >= 1;
  lawnBase(g, W, D, 0x8fc65e);
  // ön: geniş taş yürüyüş + çim şeritleri + alçak beton saksılar (ortak alan hissi)
  paving(g, 0xe2ddd2, 0.32, D * 0.36, 0.12 * m, D / 2 - D * 0.18);
  if (level <= 1) {
    // tek katlı küp, çatı bahçesi, ahşap güneşlik, geniş cam
    const bw = W * 0.6, bd = D * 0.44, h = 0.46, bx = -W * 0.08 * m, bz = -D * 0.12;
    gardenSlab(g, bx, 0, bz, bw, h, bd, wall, wood, lit);
    greenRoof(g, bx, h, bz, bw + 0.04, bd + 0.04);
    // alçak ek hacim (kademeli siluet) + ahşap deck teras: tek katta da düz kutu görünmesin
    const ax = bx + (bw / 2 + W * 0.1) * m;
    gardenSlab(g, ax, 0, bz + bd * 0.12, W * 0.2, h * 0.62, bd * 0.7, shade(wall, 0.95), wood, false);
    greenRoof(g, ax, h * 0.62, bz + bd * 0.12, W * 0.2 + 0.03, bd * 0.7 + 0.03, 1);
    terrace(g, bx - bw * 0.12 * m, 0.03, bz + bd / 2 + 0.16, bw * 0.62, 0.26);
    g.add(box(wood, bw * 0.5, 0.025, 0.2, bx - bw * 0.2 * m, h - 0.06, bz + bd / 2 + 0.1)); // güneşlik
    g.add(box(GARDEN.frame, 0.12, 0.28, 0.02, bx + bw * 0.12 * m, 0, bz + bd / 2 + 0.006));
    planter(g, (W / 2 - 0.3) * m, D / 2 - 0.2, 0.36, 0.14);
    planter(g, (-W / 2 + 0.3) * m, D / 2 - 0.2, 0.36, 0.14);
    roundTree(g, (W / 2 - 0.26) * m, -D / 2 + 0.26, 0.95);
    shrub(g, (-W / 2 + 0.22) * m, -D / 2 + 0.22, 1.1, 0x5c9a45);
    if (life >= 1) car(g, pick(CAR_COL, seed, 3), (W / 2 - 0.3) * m, D * 0.08);
    if (life >= 2) bench(g, -0.45 * m, D / 2 - 0.4);
    return g;
  }
  if (level === 2) {
    // iki kat: üst kat yana kaymış (konsol), altta teras; çatı bahçesi
    const bw = W * 0.62, bd = D * 0.44, h = 0.42, bx = 0, bz = -D * 0.12;
    gardenSlab(g, bx, 0, bz, bw, h, bd, wall, wood, lit);
    const uw = bw * 0.7, ux = bx + bw * 0.22 * m;
    gardenSlab(g, ux, h, bz - 0.04, uw, h, bd * 0.92, shade(wall, 0.97), wood, life >= 2);
    terrace(g, bx - bw * 0.36 * m, h, bz + 0.02, bw * 0.3, bd * 0.86);
    greenRoof(g, ux, h * 2, bz - 0.04, uw + 0.04, bd * 0.92 + 0.04);
    g.add(box(GARDEN.frame, 0.12, 0.28, 0.02, bx - bw * 0.3 * m, 0, bz + bd / 2 + 0.006));
    g.add(box(0x3a4045, 0.36, 0.02, 0.22, bx - bw * 0.3 * m, 0.34, bz + bd / 2 + 0.11)); // giriş saçağı
    planter(g, 0, D / 2 - 0.18, 0.6, 0.12);
    roundTree(g, (W / 2 - 0.24) * m, -D / 2 + 0.24, 1.05);
    roundTree(g, (-W / 2 + 0.26) * m, -D / 2 + 0.3, 0.8, 0x6aa84f);
    shrub(g, (W / 2 - 0.22) * m, D / 2 - 0.4, 0.9, 0x4f8f3e, 0xf4f0e6);
    if (life >= 1) car(g, pick(CAR_COL, seed, 3), (-W / 2 + 0.3) * m, D * 0.14);
    if (life >= 2) { bench(g, 0.5 * m, D / 2 - 0.4); }
    return g;
  }
  // 3: dört katlı kademeli teraslı blok, her katta yeşil saksı şeridi, çatıda ağaçlı bahçe ve güneş paneli
  const bw = W * 0.74, bd = D * 0.5, h = 0.36, bz = -D * 0.12;
  for (let f = 0; f < 4; f++) {
    const k = 1 - f * 0.12;
    const zz = bz - f * 0.05;
    gardenSlab(g, 0, f * h, zz, bw * k, h, bd * k, f % 2 ? shade(wall, 0.96) : wall, wood, f === 0 ? lit : life >= 2 || (f === 1 && lit));
    if (f < 3) terrace(g, 0, (f + 1) * h, zz + (bd * k) / 2 - 0.06, bw * (1 - (f + 1) * 0.12), 0.1);
  }
  greenRoof(g, 0, 4 * h, bz - 0.15, bw * 0.6, bd * 0.6, 2);
  for (let i = 0; i < 2; i++) {
    const p = box(0x2f4f6f, 0.16, 0.012, 0.1, -bw * 0.18 + i * 0.18, 4 * h + 0.08, bz - bd * 0.22, { metal: 0.4, rough: 0.3 });
    p.rotation.x = -0.4;
    g.add(p);
  }
  g.add(box(0x3a4045, 0.5, 0.025, 0.26, 0.3 * m, 0.3, bz + bd / 2 + 0.13));
  g.add(box(0xbfe0ea, 0.3, 0.27, 0.015, 0.3 * m, 0, bz + bd / 2 + 0.006, { rough: 0.1 }));
  // ortak alan: ön bahçe, banklar, ağaç kümeleri, bisiklet park
  planter(g, -0.5 * m, D / 2 - 0.2, 0.6, 0.12);
  bench(g, 0.62 * m, D / 2 - 0.22);
  roundTree(g, (W / 2 - 0.22) * m, -D / 2 + 0.22, 1.1);
  roundTree(g, (-W / 2 + 0.22) * m, -D / 2 + 0.22, 1);
  if (life >= 1) for (let i = 0; i < 3; i++) g.add(box(0x2b2e33, 0.02, 0.08, 0.14, (-W / 2 + 0.16 + i * 0.07) * m, 0.02, D * 0.1));
  return g;
}

/** Konut (ücretsiz temel): aileye göre model. */
export function buildHomeFamily(fam: Family, W: number, D: number, level: number, life: number, seed: number) {
  if (fam === 'canal') return canalHome(W, D, level, life, seed);
  if (fam === 'garden') return gardenHome(W, D, level, life, seed);
  return coastHome(W, D, level, life, seed);
}

// ------------------------------------------------------------------ MARKET (aileye göre)
// Her markette: vitrin, tente, ürün kasaları, ayrı teslimat girişi (yan kapı + palet + sarı çizgi) uzaktan okunur.

function crates(g: THREE.Group, n: number, x0: number, z: number, step = 0.18) {
  const fruit = [0xf08a24, 0xf2d24a, 0x5c9a45, 0xd94f3d, 0x8e44ad, 0x7fb04a];
  for (let i = 0; i < n; i++) {
    const x = x0 + (i % 5) * step, zz = z + Math.floor(i / 5) * 0.17;
    g.add(box(0xa8783f, 0.15, 0.07, 0.13, x, 0, zz));
    g.add(box(fruit[i % fruit.length], 0.12, 0.035, 0.1, x, 0.07, zz));
  }
}
function deliveryBay(g: THREE.Group, x: number, z: number, side: 1 | -1, door: number) {
  // yan teslimat kapısı (bina yüzünde) + rampa + palet + sarı kenar çizgisi + küçük "teslimat" işareti
  g.add(box(door, 0.02, 0.3, 0.24, x, 0.05, z));
  g.add(box(0x9aa0a4, 0.24, 0.05, 0.34, x + side * 0.13, 0, z));
  g.add(box(0xe2b33a, 0.02, 0.006, 0.34, x + side * 0.25, 0.05, z));
  g.add(box(0x9a7a50, 0.14, 0.03, 0.14, x + side * 0.12, 0.05, z - 0.08));
  g.add(box(0xd8c39a, 0.12, 0.1, 0.12, x + side * 0.12, 0.08, z - 0.08));
  g.add(box(0xe2b33a, 0.012, 0.09, 0.09, x + side * 0.002, 0.38, z + 0.15, { emissive: 0x3a2a00 }));
}

export function buildMarketFamily(fam: Family, W: number, D: number, stage: number, life: number, seed: number) {
  const g = new THREE.Group();
  const big = stage >= 1;
  const m = ((seed >>> 15) & 1) ? -1 : 1;
  if (fam === 'coast') {
    paving(g, COAST.stone, W - 0.06, D - 0.06, 0, 0);
    const bw = W - (big ? 0.2 : 0.44), bd = D * (big ? 0.56 : 0.5), bh = big ? 0.78 : 0.6, bz = -D * 0.16, front = bz + bd / 2;
    g.add(box(0xf0dcb0, bw, bh, bd, 0, 0, bz));
    g.add(box(COAST.stoneDark, bw + 0.02, 0.08, bd + 0.02, 0, 0, bz));
    tileGable(g, 0xc0623f, bw + 0.14, bd + 0.14, 0, bh, bz, big ? 0.36 : 0.3);
    // geniş ahşap vitrin + tabela levhası + yeşil-krem çizgili tente
    g.add(box(0x6f97ba, bw - 0.24, 0.3, 0.015, 0, 0.06, front + 0.008, life >= 1 ? { emissive: 0x2a2010, rough: 0.2 } : { rough: 0.2 }));
    for (let i = 0; i < 4; i++) g.add(box(0x7a5034, 0.03, 0.34, 0.03, -bw / 2 + 0.12 + (i * (bw - 0.24)) / 3, 0.04, front + 0.02));
    g.add(box(0x7a5034, bw * 0.5, 0.13, 0.03, 0, bh - 0.17, front + 0.02));
    [0xf08a24, 0x5c9a45, 0xd94f3d].forEach((c, i) => g.add(box(c, 0.05, 0.05, 0.01, -0.12 + i * 0.12, bh - 0.12, front + 0.04)));
    for (let i = 0; i < 6; i++) {
      const s = box(i % 2 ? 0xf4ecd8 : 0x3f7f5a, (bw - 0.1) / 6, 0.022, 0.3, -(bw - 0.1) / 2 + ((bw - 0.1) / 6) * (i + 0.5), 0.42, front + 0.15);
      s.rotation.x = 0.32;
      g.add(s);
    }
    // ön: pergolalı satış tezgâhı ve kasalar (hizmet arttıkça dolar)
    crates(g, 3 + life + (big ? 3 : 0), -bw / 2 + 0.2, front + 0.42);
    deliveryBay(g, (bw / 2 + 0.005) * m, bz, m as 1 | -1, 0x6b4428);
    cypress(g, (-W / 2 + 0.16) * m, -D / 2 + 0.18, 1.1);
    shrub(g, (-W / 2 + 0.2) * m, D / 2 - 0.16, 0.9, 0x4f8f3e, 0xd9423a);
    if (big) { roundTree(g, (W / 2 - 0.2) * m, -D / 2 + 0.2, 0.9); bench(g, 0.6 * m, D / 2 - 0.15); }
    return g;
  }
  if (fam === 'canal') {
    paving(g, CANAL.quay, W - 0.06, D - 0.06, 0, 0);
    // iki-üç katlı köşe binası: zemin kat büyük dükkân
    const floors = big ? 3 : 2;
    const bw = W - 0.16, bd = D * 0.5, z0 = -D * 0.12, front = z0 + bd / 2;
    const color = pick(CANAL.walls, seed, 2);
    g.add(box(color, bw, floors * 0.4, bd, 0, 0, z0));
    g.add(part(GEO.prism, mat(CANAL.roof), bw + 0.04, 0.36, bd + 0.04, 0, floors * 0.4, z0));
    for (let f = 1; f < floors; f++) for (let i = 0; i < 4; i++) win(g, -bw / 2 + (bw * (i + 0.5)) / 4, f * 0.4 + 0.12, front + 0.01, 0.1, 0.18, life >= 2 && (i + f) % 2 === 0, CANAL.trim, null);
    g.add(box(0x6f97ba, bw - 0.14, 0.28, 0.015, 0, 0.05, front + 0.008, life >= 1 ? { emissive: 0x2a2010, rough: 0.2 } : { rough: 0.2 }));
    const awn = pick(CANAL.awn, seed, 5);
    for (let i = 0; i < 8; i++) {
      const s = box(i % 2 ? 0xf6f2ea : awn, (bw - 0.06) / 8, 0.02, 0.24, -(bw - 0.06) / 2 + ((bw - 0.06) / 8) * (i + 0.5), 0.36, front + 0.12);
      s.rotation.x = 0.35;
      g.add(s);
    }
    g.add(box(awn, bw * 0.6, 0.08, 0.02, 0, 0.42, front + 0.012)); // tabela bandı
    crates(g, 3 + life + (big ? 2 : 0), -bw / 2 + 0.22, front + 0.38);
    for (const s of [-1, 1]) { g.add(cyl(0xf4f0e6, 0.06, 0.13, s * 0.55, 0.02, D / 2 - 0.16)); g.add(box(CANAL.iron, 0.05, 0.08, 0.05, s * 0.68, 0.02, D / 2 - 0.16)); }
    deliveryBay(g, (bw / 2 + 0.005) * m, z0, m as 1 | -1, 0x3a3f44);
    return g;
  }
  // garden: cam kutu, ahşap dikey lameller, yeşil çatı, büyük tabela bandı, giriş saçağı, alışveriş arabaları
  lawnBase(g, W, D, 0x8fc65e);
  paving(g, 0xe2ddd2, W - 0.2, D * 0.42, 0, D * 0.24);
  const bw = W - (big ? 0.16 : 0.36), bd = D * (big ? 0.56 : 0.5), bh = big ? 0.7 : 0.56, bz = -D * 0.16, front = bz + bd / 2;
  g.add(box(0xf1ece2, bw, bh, bd, 0, 0, bz));
  g.add(box(0x9fc6d8, bw - 0.1, bh * 0.62, 0.015, 0, 0.04, front + 0.008, life >= 1 ? { emissive: 0x2a2a14, rough: 0.12 } : { rough: 0.12, metal: 0.2 }));
  for (let i = 0; i < 7; i++) g.add(box(0xb98a5a, 0.025, bh * 0.62, 0.03, -bw / 2 + 0.08 + (i * (bw - 0.16)) / 6, 0.04, front + 0.02));
  greenRoof(g, 0, bh, bz, bw + 0.04, bd + 0.04, big ? 2 : 0);
  g.add(box(0x2e8b6e, bw * 0.7, 0.1, 0.03, 0, bh - 0.12, front + 0.03, { emissive: 0x0a2a20 }));
  g.add(box(0x3a4045, 0.7, 0.025, 0.3, 0, 0.36, front + 0.15));
  for (let i = 0; i < 3 + life; i++) g.add(box(0xb7c2c8, 0.05, 0.05, 0.05, bw / 2 - 0.2 - i * 0.06, 0, front + 0.36));
  crates(g, 2 + life, -bw / 2 + 0.2, front + 0.3);
  deliveryBay(g, (bw / 2 + 0.005) * m, bz, m as 1 | -1, GARDEN.frame);
  roundTree(g, (-W / 2 + 0.22) * m, D / 2 - 0.2, 0.8);
  return g;
}

// ------------------------------------------------------------------ PARK (ücretsiz; ailelerden bağımsız)

/** Park: kıvrımlı yollar, küçük gölet (kamışlı, yumuşak kenar), banklar, lambalar, çiçek tarhları, oyun alanı. */
export function buildParkV2(W: number, D: number, seed: number) {
  const g = new THREE.Group();
  lawnBase(g, W, D, 0x79c255);
  const m = ((seed >>> 15) & 1) ? -1 : 1;
  // patika: girişten (ön orta) çember yola, oradan arka köşelere
  const path = 0xe2d6b8;
  g.add(flat(box(path, 0.22, 0.022, D * 0.4, 0, 0, D / 2 - D * 0.2)));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.6, 28), mat(path));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.024, 0);
  ring.receiveShadow = true;
  g.add(ring);
  g.add(flat(box(path, 0.18, 0.022, 0.7, -0.62 * m, 0, -0.42)));
  // gölet (oval, taş kenar + kamış) — yumuşak siluet, düz dikdörtgen değil
  const px = 0.48 * m, pz = -0.5;
  const rim = new THREE.Mesh(POND_OUTLINE, mat(0xd0c7b4));
  rim.rotation.x = -Math.PI / 2; rim.scale.set(0.47, 0.34, 1); rim.position.set(px, 0.026, pz);
  g.add(rim);
  const pond = new THREE.Mesh(POND_WATER, waterSet().pondDepth);
  pond.name = 'pond';
  pond.rotation.x = -Math.PI / 2; pond.scale.set(0.42, 0.29, 1); pond.position.set(px, 0.03, pz);
  g.add(pond);
  for (let i = 0; i < 6; i++) {
    const a = 0.3 + i * 0.43;
    g.add(part(ICO, mat(i % 2 ? 0xa6afa0 : 0xbdb5a1), 0.09, 0.055, 0.065,
      px + Math.cos(a) * 0.43, 0.045, pz + Math.sin(a) * 0.3));
  }
  for (let i = 0; i < 5; i++) g.add(box(0x6f8f3e, 0.015, 0.14 + (i % 2) * 0.05, 0.015, px - 0.36 + i * 0.03, 0.02, pz + 0.16 + (i % 3) * 0.02));
  // çeşme (merkez)
  g.add(cyl(0xd9d6cc, 0.2, 0.06, 0, 0.02, 0));
  g.add(part(GEO.cyl, waterSet().pond, 0.32, 0.065, 0.32, 0, 0.0525, 0));
  g.add(cyl(0xd9d6cc, 0.03, 0.2, 0, 0.06, 0));
  // banklar ve lambalar halkanın etrafında
  bench(g, -0.72, 0.08, Math.PI / 2);
  bench(g, 0.72, 0.08, -Math.PI / 2);
  streetLamp(g, -0.45, 0.62); streetLamp(g, 0.45, 0.62); streetLamp(g, -0.6 * m, -0.7);
  // ağaç grupları, çiçek tarhları
  roundTree(g, -0.75, -0.75, 1.15, 0x4f8f3e);
  roundTree(g, -0.4 * m, -0.82, 0.9, 0x5c9a45);
  roundTree(g, 0.8, 0.72, 1, 0x6aa84f);
  cypress(g, -0.82, 0.55, 1.1);
  for (let i = 0; i < 5; i++) shrub(g, 0.3 + i * 0.1, 0.42, 0.6, 0x4f8f3e, [0xe86a8a, 0xf2c14e, 0xf4f0e6, 0xd9423a, 0x9a6ad8][(i + seed) % 5]);
  // oyun alanı (kum + kaydırak + salıncak)
  g.add(flat(box(0xe6d3a3, 0.46, 0.02, 0.36, -0.55 * m, 0, 0.6)));
  g.add(box(0xe2b33a, 0.05, 0.22, 0.05, -0.65 * m, 0.02, 0.56));
  const slide = box(0xd94f3d, 0.07, 0.02, 0.3, -0.5 * m, 0.12, 0.62);
  slide.rotation.x = 0.6;
  g.add(slide);
  // giriş: alçak çit + iki direk (ön cephe ortasında boşluk)
  for (const s of [-1, 1]) g.add(box(0x4f8f3e, W / 2 - 0.22, 0.12, 0.07, s * (W / 4 + 0.06), 0, D / 2 - 0.05));
  return g;
}

// ------------------------------------------------------------------ DEPO avlusu ekleri (ücretsiz depo modeline)

/** Depo avlusu: kamyon park çizgileri, çizgili palet alanı, rampa tamponları, bekçi kulübesi ve bariyer. */
export function depotYard(g: THREE.Group, W: number, D: number, sign: number) {
  const z = D / 2 - 0.2;
  // kamyon park çizgileri (önde, sağ)
  for (let i = 0; i < 3; i++) g.add(box(0xf4f0e6, 0.02, 0.004, 0.3, W * 0.1 + i * 0.22, 0.022, z));
  // palet alanı: sarı-siyah sınır
  const ax = -W * 0.18, az = z - 0.02;
  for (const [sx, sz, x, zz] of [[0.42, 0.02, ax, az - 0.16], [0.42, 0.02, ax, az + 0.16], [0.02, 0.32, ax - 0.21, az], [0.02, 0.32, ax + 0.21, az]] as const) g.add(box(0xe2b33a, sx, 0.005, sz, x, 0.022, zz));
  // bekçi kulübesi + bariyer kolu
  g.add(box(0xf4f0e6, 0.14, 0.18, 0.14, W / 2 - 0.12, 0.02, D / 2 - 0.12));
  g.add(box(sign, 0.16, 0.025, 0.16, W / 2 - 0.12, 0.2, D / 2 - 0.12));
  const bar = box(0xd94f3d, 0.3, 0.018, 0.018, W / 2 - 0.34, 0.12, D / 2 - 0.08);
  g.add(bar);
}
