import { parkedCar } from './vehicleDetail';
import * as THREE from 'three';
import { GEO, PAL, box, cyl, mat, part } from './models';

/**
 * v1.7 şehir modelleri: konut kademeleri (çeşitlemeli), altı hizmet binası, Nehir Meydanı ve yangın göstergesi.
 * Tüm modeller yerel uzayda kurulur: merkez (0,0), ön cephe (yol/giriş tarafı) +Z yönünde; W ve D hücre sayısıdır.
 * Renk ve biçim çeşitlemesi bina kimliğinden türetilir (aynı bina her açılışta aynı görünür, rastgele akışı değiştirmez).
 */

export function hashStr(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

const WALLS = [0xf1e2c8, 0xe9d3b0, 0xdfe6ea, 0xf3d9c4, 0xd9e4d0, 0xefe6d6, 0xe4d2cf];
const ROOFS = [0xb4553b, 0x8f4a3a, 0x5d6b78, 0x6f5546, 0x9a6b3c, 0x4f6a5a];
const TRIMS = [0xffffff, 0xf4f0e6, 0x3f4a50, 0x7a5a3c];
const pick = <T,>(arr: T[], h: number, shift: number) => arr[(h >>> shift) % arr.length];

function gableRoof(g: THREE.Group, color: number, w: number, d: number, x: number, y: number, z: number, h = 0.42) {
  g.add(part(GEO.prism, mat(color), w, h, d, x, y, z));
}
function hipRoof(g: THREE.Group, color: number, w: number, d: number, x: number, y: number, z: number, h = 0.36) {
  const cone = new THREE.ConeGeometry(0.7071, 1, 4, 1);
  cone.rotateY(Math.PI / 4);
  cone.translate(0, 0.5, 0);
  g.add(part(cone, mat(color), w, h, d, x, y, z));
}
function windows(g: THREE.Group, n: number, w: number, y: number, z: number, lit: boolean, x0 = 0) {
  for (let i = 0; i < n; i++) {
    const x = x0 - w / 2 + (w / n) * (i + 0.5);
    g.add(box(lit ? 0xffd98a : 0x8fb8cc, 0.12, 0.12, 0.02, x, y, z, lit ? { emissive: 0x6a4a10 } : { rough: 0.3 }));
  }
}
function tree(g: THREE.Group, x: number, z: number, s = 1, c = 0x5c9a45) {
  g.add(cyl(0x7a5a3c, 0.03 * s, 0.25 * s, x, 0, z));
  g.add(part(new THREE.IcosahedronGeometry(0.5, 0), mat(c), 0.38 * s, 0.4 * s, 0.38 * s, x, 0.42 * s, z));
}
function car(g: THREE.Group, color: number, x: number, z: number, along: 'z' | 'x' = 'z') {
  const model=parkedCar(color);model.position.set(x,0,z);model.rotation.y=along==='z'?Math.PI/2:0;g.add(model);
}
function lawn(g: THREE.Group, W: number, D: number, c = 0x86c45a) {
  const l = box(c, W - 0.1, 0.02, D - 0.1, 0, 0, 0);
  l.castShadow = false;
  g.add(l);
}
/** Giriş: kaldırımdan kapıya yürüme yolu ve ön cephede belirgin işaret */
function entryPath(g: THREE.Group, x: number, zFrom: number, D: number, c = 0xd9cfb2, w = 0.18) {
  const len = D / 2 - zFrom;
  g.add(box(c, w, 0.025, len, x, 0, zFrom + len / 2));
}

/**
 * Konut: 3 görsel kademe + doluluk izleri.
 * 1 Mahalle evi (tek kat) · 2 Bahçeli konut (iki kat, veranda, çit, bahçe) · 3 Konforlu konut (üç katlı sıra ev, balkon, teras)
 * life (0–2): doluluk arttıkça yanan pencereler, park etmiş araba, bahçe eşyaları.
 */
export function buildHome(W: number, D: number, level: number, life: number, seed: number) {
  const g = new THREE.Group();
  const wall = pick(WALLS, seed, 0), roof = pick(ROOFS, seed, 5), trim = pick(TRIMS, seed, 9);
  const hipped = ((seed >>> 13) & 1) === 1;
  const mirror = ((seed >>> 15) & 1) === 1 ? -1 : 1;
  lawn(g, W, D, level >= 2 ? 0x7fc257 : 0x86c45a);
  const lit = life >= 1;
  if (level <= 1) {
    const bw = W * (0.56 + ((seed >>> 17) % 3) * 0.04), bd = D * 0.5, bh = 0.7 + ((seed >>> 19) % 3) * 0.06;
    const bx = -W * 0.08 * mirror, bz = -D * 0.08;
    g.add(box(wall, bw, bh, bd, bx, 0, bz));
    if (hipped) hipRoof(g, roof, bw + 0.1, bd + 0.08, bx, bh, bz);
    else gableRoof(g, roof, bw + 0.1, bd + 0.06, bx, bh, bz);
    g.add(box(wall, W * 0.24, 0.46, bd * 0.8, W * 0.3 * mirror, 0, bz + 0.04));
    g.add(box(0x8a8f93, W * 0.26, 0.05, bd * 0.84, W * 0.3 * mirror, 0.46, bz + 0.04));
    g.add(box(0x5a4636, 0.14, 0.28, 0.02, bx, 0, bz + bd / 2 + 0.01));
    g.add(box(0xc9c3b8, W * 0.2, 0.24, 0.02, W * 0.3 * mirror, 0, bz + bd * 0.4 + 0.01));
    windows(g, 2, bw * 0.7, 0.36, bz + bd / 2 + 0.012, lit, bx);
    if (!hipped) g.add(box(0x7a5a4a, 0.07, 0.24, 0.07, bx + bw * 0.25, bh + 0.12, bz - 0.06));
    entryPath(g, bx, bz + bd / 2, D);
    for (const x of [-W / 2 + 0.06, W / 2 - 0.06]) g.add(box(trim, 0.03, 0.12, D - 0.12, x, 0, 0));
    tree(g, (W / 2 - 0.25) * mirror, -D / 2 + 0.28, 1, ((seed >>> 21) & 1) ? 0x5c9a45 : 0x6aa84f);
    if (life >= 1) car(g, pick([0x3b6fb0, 0xc94a3a, 0xe0e0e0, 0x2f2f2f], seed, 3), W * 0.3 * mirror, D / 2 - 0.3);
    if (life >= 2) {
      g.add(box(0xf4f0e6, 0.03, 0.18, 0.03, -W / 2 + 0.3, 0, D / 2 - 0.25));
      g.add(cyl(0xd94f3d, 0.12, 0.02, -W / 2 + 0.3, 0.18, D / 2 - 0.25));
    }
    return g;
  }
  if (level === 2) {
    // iki katlı bahçeli ev: veranda, çit ve çiçek tarhı
    const bw = W * 0.6, bd = D * 0.5, bh = 1.22;
    const bx = -W * 0.06 * mirror, bz = -D * 0.1;
    g.add(box(wall, bw, bh, bd, bx, 0, bz));
    if (hipped) hipRoof(g, roof, bw + 0.12, bd + 0.1, bx, bh, bz, 0.42);
    else gableRoof(g, roof, bw + 0.12, bd + 0.08, bx, bh, bz, 0.46);
    g.add(box(trim, bw + 0.02, 0.04, bd + 0.02, bx, bh * 0.5, bz)); // kat bandı
    windows(g, 3, bw * 0.8, 0.34, bz + bd / 2 + 0.012, lit, bx);
    windows(g, 3, bw * 0.8, 0.86, bz + bd / 2 + 0.012, life >= 2, bx);
    // veranda: döşeme, iki direk, saçak
    const pz = bz + bd / 2 + 0.16;
    g.add(box(0xc9b08a, bw * 0.6, 0.05, 0.3, bx, 0, pz));
    for (const dx of [-bw * 0.27, bw * 0.27]) g.add(box(trim, 0.04, 0.42, 0.04, bx + dx, 0.05, pz + 0.12));
    g.add(box(roof, bw * 0.66, 0.04, 0.36, bx, 0.47, pz));
    g.add(box(0x5a4636, 0.15, 0.3, 0.02, bx, 0.05, bz + bd / 2 + 0.01));
    entryPath(g, bx, pz + 0.15, D);
    // çit (ön cephe kapı boşluklu) ve çalı
    for (const x of [-W / 2 + 0.06, W / 2 - 0.06]) g.add(box(0x4f8f3e, 0.08, 0.16, D - 0.14, x, 0, 0));
    for (const s of [-1, 1]) g.add(box(0x4f8f3e, W / 2 - 0.35, 0.16, 0.08, s * (W / 4 + 0.08), 0, D / 2 - 0.06));
    // çiçek tarhı ve iki ağaç
    for (let i = 0; i < 4; i++) g.add(box([0xe86a8a, 0xf2c14e, 0xffffff, 0xb07ae0][(i + seed) % 4], 0.1, 0.06, 0.1, bx - bw * 0.35 + i * 0.13, 0.02, pz + 0.3));
    tree(g, (W / 2 - 0.26) * mirror, -D / 2 + 0.26, 1.1);
    tree(g, (-W / 2 + 0.24) * mirror, -D / 2 + 0.3, 0.8, 0x6aa84f);
    if (life >= 1) car(g, pick([0x3b6fb0, 0xc94a3a, 0xe0e0e0, 0x2f2f2f], seed, 3), (W / 2 - 0.28) * mirror, D / 2 - 0.36);
    if (life >= 2) { // bisiklet ve salıncak
      g.add(box(0x3a3a3a, 0.2, 0.08, 0.02, (-W / 2 + 0.35) * mirror, 0.02, pz + 0.05));
      g.add(box(0xa57b4f, 0.02, 0.3, 0.02, (W / 2 - 0.45) * mirror, 0, -D / 2 + 0.55));
    }
    return g;
  }
  // 3: üç katlı sıra ev / küçük apartman: balkonlar, çatı terası, giriş saçağı, otopark
  const bw = W * 0.78, bd = D * 0.52, floor = 0.52, bh = floor * 3;
  const bz = -D * 0.1;
  g.add(box(wall, bw, bh, bd, 0, 0, bz));
  g.add(box(roof, bw * 0.5, bh, 0.03, -bw * 0.25 * mirror, 0, bz + bd / 2 + 0.008)); // renkli cephe şeridi
  for (let f = 0; f < 3; f++) {
    windows(g, 4, bw * 0.86, 0.28 + f * floor, bz + bd / 2 + 0.02, f === 0 ? lit : life >= 2 || f === 1 && lit);
    if (f > 0) g.add(box(trim, bw * 0.36, 0.04, 0.16, bw * 0.2 * mirror, f * floor, bz + bd / 2 + 0.08)); // balkon
    if (f > 0) g.add(box(0x8fb8cc, bw * 0.36, 0.1, 0.01, bw * 0.2 * mirror, f * floor + 0.04, bz + bd / 2 + 0.16, { rough: 0.3 }));
  }
  // çatı terası: korkuluk, şemsiye, saksılar
  g.add(box(0x8a8f93, bw + 0.04, 0.05, bd + 0.04, 0, bh, bz));
  for (const [sx, sz, x, z] of [[bw, 0.03, 0, bz - bd / 2], [bw, 0.03, 0, bz + bd / 2], [0.03, bd, -bw / 2, bz], [0.03, bd, bw / 2, bz]] as const) g.add(box(trim, sx, 0.12, sz, x, bh + 0.05, z));
  g.add(cyl(0xd94f3d, 0.14, 0.02, bw * 0.2 * mirror, bh + 0.26, bz));
  g.add(box(0xf4f0e6, 0.02, 0.22, 0.02, bw * 0.2 * mirror, bh + 0.05, bz));
  tree(g, -bw * 0.3 * mirror, bz, 0.45);
  // giriş saçağı ve yürüme yolu
  g.add(box(0x3f4a50, 0.4, 0.04, 0.22, -bw * 0.25 * mirror, 0.44, bz + bd / 2 + 0.11));
  g.add(box(0x5a4636, 0.16, 0.34, 0.02, -bw * 0.25 * mirror, 0, bz + bd / 2 + 0.03));
  entryPath(g, -bw * 0.25 * mirror, bz + bd / 2, D, 0xcfc6b0, 0.26);
  // ön otopark
  const lot = box(0x5a6066, W * 0.5, 0.015, D * 0.24, W * 0.22 * mirror, 0, D / 2 - D * 0.14);
  lot.castShadow = false;
  g.add(lot);
  if (life >= 1) car(g, pick([0x3b6fb0, 0xc94a3a, 0xe0e0e0, 0x2f2f2f], seed, 3), W * 0.12 * mirror, D / 2 - D * 0.14);
  if (life >= 2) car(g, pick([0x5c8f4a, 0xd9a13a, 0x7a7f86], seed, 7), W * 0.34 * mirror, D / 2 - D * 0.14);
  tree(g, (W / 2 - 0.2) * mirror, -D / 2 + 0.22, 0.9);
  tree(g, (-W / 2 + 0.2) * mirror, -D / 2 + 0.22, 0.75, 0x6aa84f);
  return g;
}

/** Park: patikalar, ağaçlar, bank, oyun alanı ve çeşme */
export function buildPark(W: number, D: number) {
  const g = new THREE.Group();
  lawn(g, W, D, 0x79c255);
  g.add(box(0xd9cfb2, 0.2, 0.025, D - 0.1, 0, 0, 0));
  g.add(box(0xd9cfb2, W - 0.1, 0.025, 0.2, 0, 0, 0));
  g.add(cyl(0xc5cbcd, 0.26, 0.08, 0, 0, 0));
  g.add(cyl(0x5fa8d8, 0.2, 0.09, 0, 0.0, 0, { rough: 0.2 }));
  g.add(cyl(0xc5cbcd, 0.04, 0.22, 0, 0.08, 0));
  for (const [x, z, s] of [[-0.55, -0.55, 1.2], [0.55, -0.6, 1], [-0.6, 0.5, 0.9], [0.62, 0.55, 1.1]] as const) tree(g, x * W / 2, z * D / 2 * 1.6, s, s > 1 ? 0x4f8f3e : 0x5c9a45);
  // bank ve oyun alanı (kaydırak)
  for (const s of [-1, 1]) {
    g.add(box(PAL.wood, 0.3, 0.04, 0.1, s * 0.45, 0.1, 0.18));
    g.add(box(0x3a3a3a, 0.02, 0.1, 0.08, s * 0.45 - 0.13, 0, 0.18));
    g.add(box(0x3a3a3a, 0.02, 0.1, 0.08, s * 0.45 + 0.13, 0, 0.18));
  }
  const sand = box(0xe6d3a3, 0.5, 0.02, 0.4, W / 2 - 0.42, 0, -D / 2 + 0.34);
  sand.castShadow = false;
  g.add(sand);
  g.add(box(0xe2b33a, 0.06, 0.26, 0.06, W / 2 - 0.55, 0.02, -D / 2 + 0.3));
  const slide = box(0xd94f3d, 0.08, 0.02, 0.36, W / 2 - 0.4, 0.14, -D / 2 + 0.36);
  slide.rotation.x = 0.6;
  g.add(slide);
  // kapı kemeri (giriş)
  for (const s of [-1, 1]) g.add(box(0x4f8f3e, W / 2 - 0.2, 0.14, 0.08, s * (W / 4 + 0.05), 0, D / 2 - 0.06));
  g.add(box(0x3f4a50, 0.03, 0.4, 0.03, -0.14, 0, D / 2 - 0.06));
  g.add(box(0x3f4a50, 0.03, 0.4, 0.03, 0.14, 0, D / 2 - 0.06));
  g.add(box(0x3f8f5a, 0.34, 0.08, 0.03, 0, 0.36, D / 2 - 0.06));
  return g;
}

/** Okul (3×2): iki katlı L blok, bayrak direği, avlu ve basketbol sahası */
export function buildSchool(W: number, D: number) {
  const g = new THREE.Group();
  const yard = box(0xbfb7a6, W - 0.08, 0.02, D - 0.08, 0, 0, 0);
  yard.castShadow = false;
  g.add(yard);
  const wall = 0xf0c06a, trim = 0xffffff;
  const bz = -D * 0.2;
  g.add(box(wall, W * 0.82, 0.95, D * 0.38, 0, 0, bz));
  g.add(box(wall, W * 0.24, 0.95, D * 0.4, -W * 0.29, 0, bz + D * 0.3));
  g.add(box(0xb4553b, W * 0.86, 0.06, D * 0.42, 0, 0.95, bz));
  g.add(box(0xb4553b, W * 0.28, 0.06, D * 0.44, -W * 0.29, 0.95, bz + D * 0.3));
  g.add(box(trim, W * 0.82 + 0.01, 0.04, D * 0.38 + 0.01, 0, 0.47, bz));
  for (let f = 0; f < 2; f++) windows(g, 6, W * 0.74, 0.26 + f * 0.46, bz + D * 0.19 + 0.012, false);
  // giriş saçağı ve tabela (ön cephe)
  g.add(box(0x2e6f9a, 0.5, 0.05, 0.3, W * 0.12, 0.42, bz + D * 0.19 + 0.15));
  g.add(box(0x2e6f9a, W * 0.3, 0.12, 0.03, W * 0.12, 0.72, bz + D * 0.19 + 0.02));
  g.add(box(0x5a4636, 0.22, 0.32, 0.02, W * 0.12, 0, bz + D * 0.19 + 0.01));
  // basketbol sahası
  const court = box(0xc0603a, W * 0.42, 0.015, D * 0.34, W * 0.24, 0, D * 0.27);
  court.castShadow = false;
  g.add(court);
  g.add(box(0xffffff, W * 0.42, 0.005, 0.015, W * 0.24, 0.015, D * 0.27));
  for (const s of [-1, 1]) g.add(box(0xf4f0e6, 0.03, 0.32, 0.03, W * 0.24 + s * W * 0.19, 0, D * 0.27));
  // v2.0: saatli çan kulesi ve sarı okul servisi (uzaktan okul olarak okunur)
  g.add(box(wall, 0.3, 0.55, 0.3, W * 0.3, 0.95, bz));
  g.add(part(GEO.prism, mat(0xb4553b), 0.36, 0.24, 0.36, W * 0.3, 1.5, bz));
  g.add(cyl(0xffffff, 0.09, 0.02, W * 0.3, 1.24, bz + 0.16));
  g.children[g.children.length - 1].rotation.x = Math.PI / 2;
  g.add(box(0x2b2e33, 0.012, 0.06, 0.01, W * 0.3, 1.27, bz + 0.175));
  g.add(box(0xf2c12e, 0.2, 0.16, 0.5, -W * 0.3, 0.015, D / 2 - 0.34));
  g.add(box(0x2b2e33, 0.21, 0.04, 0.5, -W * 0.3, 0.1, D / 2 - 0.34));
  // bayrak direği
  g.add(cyl(0xc5cbcd, 0.015, 0.95, -W * 0.44, 0, D * 0.38));
  g.add(box(0xd94f3d, 0.2, 0.12, 0.01, -W * 0.44 + 0.1, 0.8, D * 0.38));
  tree(g, -W * 0.05, D * 0.36, 0.8);
  return g;
}

/** Sağlık merkezi: beyaz bina, yeşil artı tabelası, ambulans cebi */
export function buildClinic(W: number, D: number) {
  const g = new THREE.Group();
  const yard = box(0xcfd5d2, W - 0.08, 0.02, D - 0.08, 0, 0, 0);
  yard.castShadow = false;
  g.add(yard);
  const bz = -D * 0.12;
  g.add(box(0xf3f5f4, W * 0.78, 1.05, D * 0.5, 0, 0, bz));
  g.add(box(0x8fb8cc, W * 0.78 + 0.01, 0.2, D * 0.5 + 0.01, 0, 0.62, bz, { rough: 0.3 })); // cam bant
  g.add(box(0xc9cdd0, W * 0.8, 0.05, D * 0.52, 0, 1.05, bz));
  // v2.0 uzaktan okunur işlev: çatıda her yönden görünen büyük yeşil artı (beyaz kaide üzerinde)
  g.add(box(0xffffff, 0.5, 0.06, 0.5, W * 0.12, 1.1, bz));
  g.add(box(0x2e9a6a, 0.42, 0.12, 0.14, W * 0.12, 1.16, bz, { emissive: 0x0a3a20 }));
  g.add(box(0x2e9a6a, 0.14, 0.12, 0.42, W * 0.12, 1.16, bz, { emissive: 0x0a3a20 }));
  // tabela: yeşil zemin üzerinde beyaz artı (eczane/sağlık işareti)
  const sz = bz + D * 0.25 + 0.02;
  g.add(box(0x2e9a6a, 0.34, 0.34, 0.03, -W * 0.2, 0.62, sz));
  g.add(box(0xffffff, 0.22, 0.06, 0.01, -W * 0.2, 0.76, sz + 0.02));
  g.add(box(0xffffff, 0.06, 0.22, 0.01, -W * 0.2, 0.68, sz + 0.02));
  // giriş saçağı + rampa
  g.add(box(0x2e9a6a, 0.5, 0.04, 0.32, W * 0.15, 0.4, sz + 0.15));
  g.add(box(0x8fb8cc, 0.3, 0.34, 0.02, W * 0.15, 0, sz - 0.01, { rough: 0.25 }));
  entryPath(g, W * 0.15, sz + 0.02, D, 0xe6e3da, 0.34);
  // ambulans
  g.add(box(0xffffff, 0.2, 0.14, 0.36, -W * 0.3, 0.015, D / 2 - 0.3));
  g.add(box(0x2e9a6a, 0.21, 0.04, 0.37, -W * 0.3, 0.09, D / 2 - 0.3));
  g.add(box(0x5fa8d8, 0.08, 0.03, 0.06, -W * 0.3, 0.155, D / 2 - 0.4, { emissive: 0x1a3a5a }));
  return g;
}

/** İtfaiye: kırmızı garaj, iki kapı, gözetleme kulesi, itfaiye aracı */
export function buildFireStation(W: number, D: number) {
  const g = new THREE.Group();
  const apron = box(0x8a8f93, W - 0.08, 0.02, D - 0.08, 0, 0, 0);
  apron.castShadow = false;
  g.add(apron);
  const bz = -D * 0.16;
  g.add(box(0xb5332b, W * 0.8, 0.82, D * 0.5, 0, 0, bz));
  g.add(box(0xf4f0e6, W * 0.82, 0.06, D * 0.52, 0, 0.82, bz));
  for (const s of [-1, 1]) {
    g.add(box(0xd9d6cc, W * 0.28, 0.5, 0.02, s * W * 0.18, 0, bz + D * 0.25 + 0.01));
    for (let k = 0; k < 4; k++) g.add(box(0xb8b4a8, W * 0.28, 0.01, 0.01, s * W * 0.18, 0.08 + k * 0.11, bz + D * 0.25 + 0.022));
  }
  // kule
  g.add(box(0xb5332b, 0.3, 1.5, 0.3, -W * 0.32, 0, bz - D * 0.12));
  g.add(box(0xf4f0e6, 0.36, 0.06, 0.36, -W * 0.32, 1.5, bz - D * 0.12));
  // v2.0: kule tepesinde kırmızı siren ve beyaz-kırmızı bantlar (uzaktan itfaiye olarak okunur)
  g.add(box(0xff3a2a, 0.14, 0.12, 0.14, -W * 0.32, 1.56, bz - D * 0.12, { emissive: 0x8a1008 }));
  for (const y of [0.5, 0.95]) g.add(box(0xf4f0e6, 0.31, 0.08, 0.31, -W * 0.32, y, bz - D * 0.12));
  g.add(box(0xe2b33a, W * 0.5, 0.1, 0.03, W * 0.05, 0.66, bz + D * 0.25 + 0.02));
  // sarı çıkış çizgileri ve araç
  for (const s of [-1, 1]) g.add(box(0xe2b33a, 0.02, 0.005, D * 0.36, s * W * 0.32, 0.02, D * 0.22));
  g.add(box(0xd9332b, 0.22, 0.16, 0.44, W * 0.18, 0.02, D * 0.22));
  g.add(box(0xf4f0e6, 0.2, 0.03, 0.36, W * 0.18, 0.18, D * 0.2));
  g.add(box(0x5fa8d8, 0.16, 0.03, 0.04, W * 0.18, 0.18, D * 0.22 + 0.2, { emissive: 0x1a3a5a }));
  return g;
}

/** Polis merkezi: mavi-beyaz bina, çatı ışığı, devriye aracı */
export function buildPolice(W: number, D: number) {
  const g = new THREE.Group();
  const yard = box(0xbfc4c6, W - 0.08, 0.02, D - 0.08, 0, 0, 0);
  yard.castShadow = false;
  g.add(yard);
  const bz = -D * 0.12;
  g.add(box(0xe9eef2, W * 0.76, 0.9, D * 0.5, 0, 0, bz));
  g.add(box(0x2a4f8a, W * 0.76 + 0.01, 0.16, D * 0.5 + 0.01, 0, 0.74, bz));
  g.add(box(0x6a7884, W * 0.78, 0.05, D * 0.52, 0, 0.9, bz));
  // v2.0: çatıda mavi-kırmızı ışık çubuğu ve mavi kalkan levhası (uzaktan polis olarak okunur)
  g.add(box(0x2a4f8a, 0.36, 0.06, 0.12, -W * 0.12, 0.95, bz));
  g.add(box(0x3a7cff, 0.15, 0.07, 0.1, -W * 0.12 - 0.09, 1.01, bz, { emissive: 0x10308a }));
  g.add(box(0xff3a3a, 0.15, 0.07, 0.1, -W * 0.12 + 0.09, 1.01, bz, { emissive: 0x8a1010 }));
  g.add(box(0x2a4f8a, 0.3, 0.32, 0.04, W * 0.2, 0.95, bz + D * 0.16));
  g.add(box(0xf2d24a, 0.12, 0.14, 0.02, W * 0.2, 1.04, bz + D * 0.16 + 0.03, { emissive: 0x4a3a00 }));
  windows(g, 4, W * 0.66, 0.36, bz + D * 0.25 + 0.012, false);
  // giriş: basamak ve mavi lamba
  g.add(box(0xd9d6cc, 0.42, 0.05, 0.2, 0, 0, bz + D * 0.25 + 0.1));
  g.add(box(0x2a4f8a, 0.18, 0.3, 0.02, 0, 0.05, bz + D * 0.25 + 0.01));
  g.add(box(0x5fa8d8, 0.08, 0.08, 0.08, 0.26, 0.5, bz + D * 0.25 + 0.04, { emissive: 0x2a5a9a }));
  // anten
  g.add(cyl(0xc5cbcd, 0.012, 0.5, W * 0.28, 0.95, bz - 0.1));
  // devriye aracı
  g.add(box(0xf4f4f4, 0.18, 0.08, 0.32, -W * 0.25, 0.015, D / 2 - 0.3));
  g.add(box(0x2a4f8a, 0.19, 0.03, 0.33, -W * 0.25, 0.05, D / 2 - 0.3));
  g.add(box(0x5fa8d8, 0.1, 0.03, 0.04, -W * 0.25, 0.1, D / 2 - 0.32, { emissive: 0x2a5a9a }));
  entryPath(g, 0, bz + D * 0.25 + 0.2, D, 0xd9d6cc, 0.3);
  return g;
}

/** Eğlence merkezi (3×2): renkli kubbe salon, dönme dolap, bilet gişesi; stok yoksa ışıklar sönük */
export function buildFunCenter(W: number, D: number, stocked: boolean) {
  const g = new THREE.Group();
  const plaza = box(0xd8c8a6, W - 0.08, 0.02, D - 0.08, 0, 0, 0);
  plaza.castShadow = false;
  g.add(plaza);
  const bz = -D * 0.16;
  g.add(box(0x6a4fa0, W * 0.44, 0.7, D * 0.5, -W * 0.22, 0, bz));
  g.add(part(new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xe86a8a), W * 0.38, 0.5, D * 0.42, -W * 0.22, 0.7, bz));
  // ışıklı tabela
  g.add(box(stocked ? 0xffd34a : 0x8a7a5a, W * 0.36, 0.14, 0.03, -W * 0.22, 0.5, bz + D * 0.25 + 0.02, stocked ? { emissive: 0x6a4a10 } : {}));
  g.add(box(0x3a2a5a, 0.24, 0.36, 0.02, -W * 0.22, 0, bz + D * 0.25 + 0.01));
  // dönme dolap
  const wheel = new THREE.Group();
  wheel.name = 'wheel';
  const r = Math.min(D * 0.42, 0.85);
  wheel.add(part(new THREE.TorusGeometry(1, 0.035, 6, 24), mat(0xf4f0e6), r, r, r, 0, 0, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spoke = box(0xc5cbcd, 0.02, r * 2, 0.02, 0, -r, 0);
    spoke.rotation.z = a;
    wheel.add(spoke);
    wheel.add(box([0xe86a8a, 0xf2c14e, 0x5fa8d8, 0x6bd18a][i % 4], 0.1, 0.1, 0.12, Math.cos(a) * r, Math.sin(a) * r - 0.05, 0));
  }
  wheel.position.set(W * 0.27, r + 0.15, -D * 0.12);
  g.add(wheel);
  for (const s of [-1, 1]) {
    const leg = box(0x8a8f93, 0.04, r + 0.2, 0.04, W * 0.27 + s * 0.22, 0, -D * 0.12);
    leg.rotation.z = s * 0.2;
    g.add(leg);
  }
  // gişe ve flamalar
  g.add(box(0xf2c14e, 0.22, 0.26, 0.18, W * 0.05, 0, D / 2 - 0.22));
  g.add(box(0xd94f3d, 0.28, 0.04, 0.24, W * 0.05, 0.26, D / 2 - 0.22));
  for (let i = 0; i < 6; i++) g.add(box([0xe86a8a, 0xf2c14e, 0x5fa8d8][i % 3], 0.06, 0.06, 0.01, -W * 0.4 + i * 0.12, 0.62, D / 2 - 0.08));
  if (stocked) for (let i = 0; i < 3; i++) g.add(box([0x3b6fb0, 0xc94a3a, 0x5c8f4a][i], 0.06, 0.16, 0.06, -W * 0.05 + i * 0.12, 0.02, D / 2 - 0.45)); // ziyaretçiler
  return g;
}

/** Nehir Meydanı: açık (taş zemin, çeşme, heykel, ağaç, fener, bayraklar) veya kilitli (çitli boş alan + tabela) */
export function buildPlaza(open: boolean) {
  const g = new THREE.Group();
  const W = 2, D = 2;
  if (!open) {
    const dirt = box(0xbdb08c, W - 0.1, 0.02, D - 0.1, 0, 0, 0);
    dirt.castShadow = false;
    g.add(dirt);
    for (let k = 0; k < 8; k++) {
      const t = -0.85 + k * 0.243;
      for (const [x, z] of [[t, -0.9], [t, 0.9], [-0.9, t], [0.9, t]] as const) g.add(box(0xf4f0e6, 0.03, 0.14, 0.03, x, 0, z));
    }
    g.add(box(0x5a4636, 0.03, 0.42, 0.03, 0.4, 0, 0.6));
    g.add(box(0x2e6f9a, 0.42, 0.24, 0.03, 0.4, 0.34, 0.6));
    return g;
  }
  const pave = box(0xd9d3c4, W - 0.06, 0.03, D - 0.06, 0, 0, 0);
  pave.castShadow = false;
  g.add(pave);
  for (let i = -3; i <= 3; i++) g.add(box(0xc5bca8, 0.02, 0.005, D - 0.1, i * 0.27, 0.03, 0));
  g.add(cyl(0xc5cbcd, 0.42, 0.12, 0, 0.03, 0));
  g.add(cyl(0x5fa8d8, 0.36, 0.13, 0, 0.03, 0, { rough: 0.15 }));
  g.add(cyl(0xc5cbcd, 0.06, 0.5, 0, 0.1, 0));
  g.add(cyl(0x9fd0f0, 0.12, 0.05, 0, 0.6, 0, { rough: 0.15 }));
  for (const [x, z] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]] as const) {
    tree(g, x, z, 1.1, 0x4f8f3e);
  }
  for (const [x, z] of [[0, -0.8], [0, 0.8], [-0.8, 0], [0.8, 0]] as const) {
    g.add(cyl(0x3f4a50, 0.015, 0.45, x, 0.03, z));
    g.add(box(0xffe6a0, 0.06, 0.06, 0.06, x, 0.48, z, { emissive: 0x7a5a20 }));
  }
  for (let i = 0; i < 3; i++) {
    g.add(cyl(0xc5cbcd, 0.012, 0.8, -0.5 + i * 0.5, 0.03, -0.95));
    g.add(box([0xd94f3d, 0xf4f0e6, 0x2e6f9a][i], 0.16, 0.1, 0.01, -0.5 + i * 0.5 + 0.08, 0.7, -0.95));
  }
  return g;
}

/** Yangın göstergesi (konut üstünde): alev ve duman (yanıyor) veya kararmış çatı ve iskele (hasarlı) */
export function buildFireFx(W: number, D: number, phase: 'burning' | 'damaged') {
  const g = new THREE.Group();
  if (phase === 'burning') {
    for (const [x, z, s] of [[-0.15, -0.1, 1], [0.18, 0.05, 0.8], [0, 0.18, 0.7]] as const) {
      g.add(part(new THREE.ConeGeometry(0.12, 0.4, 6), mat(0xff8a2a, { emissive: 0xa04010 }), s, s, s, x * W, 0.95 + 0.2 * s, z * D));
      g.add(part(new THREE.IcosahedronGeometry(0.5, 0), mat(0x4a4a4a), 0.3 * s, 0.25 * s, 0.3 * s, x * W + 0.05, 1.45 + 0.3 * s, z * D));
    }
  } else {
    g.add(box(0x2f2a26, W * 0.62, 0.06, D * 0.5, -W * 0.06, 0.9, -D * 0.08));
    for (const x of [-W * 0.35, W * 0.2]) g.add(box(0xc69c6d, 0.03, 1.0, 0.03, x, 0, D * 0.2));
    g.add(box(0xc69c6d, W * 0.58, 0.03, 0.03, -W * 0.08, 0.6, D * 0.2));
  }
  return g;
}

/**
 * v1.8 mahalle kimliği süsleri (yalnızca görsel) ve ambalaj yığını.
 * gastro: çizgili tente, kafe masası ve şemsiye, sebze kasaları · tour: renkli flama dizisi, hediyelik kulübesi, bayrak.
 * pack: toplanmayan ambalaj kolileri (0–6 yığın).
 */
export function identityDecor(kind: string, identity: 'gastro' | 'tour' | null, W: number, D: number, seed: number, pack = 0) {
  const g = new THREE.Group();
  const mirror = ((seed >>> 15) & 1) === 1 ? -1 : 1;
  if (identity === 'gastro') {
    if (kind === 'house') {
      // kafe köşesi: masa, iki tabure, kırmızı-beyaz şemsiye
      const x = -W * 0.3 * mirror, z = D / 2 - 0.3;
      g.add(cyl(0xf4f0e6, 0.11, 0.02, x, 0.2, z));
      g.add(box(0x5a4636, 0.02, 0.2, 0.02, x, 0, z));
      for (const dx of [-0.17, 0.17]) g.add(cyl(0x5a4636, 0.05, 0.12, x + dx, 0, z));
      g.add(box(0xf4f0e6, 0.02, 0.42, 0.02, x, 0.2, z));
      const um = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.12, 8), mat(0xd94f3d));
      um.position.set(x, 0.66, z);
      g.add(um);
    } else if (kind === 'market') {
      // çizgili tente ve sebze kasaları
      for (let i = 0; i < 6; i++) g.add(box(i % 2 ? 0xf4f0e6 : 0xd94f3d, W * 0.8 / 6, 0.05, 0.36, -W * 0.4 + (i + 0.5) * (W * 0.8 / 6), 0.72, D / 2 - 0.05));
      const crate = [0x7fb04a, 0xe0603c, 0xf2c14e, 0x7fb04a];
      for (let i = 0; i < 4; i++) {
        g.add(box(0xa57b4f, 0.18, 0.1, 0.14, -W * 0.3 + i * 0.2, 0, D / 2 + 0.12));
        g.add(box(crate[i], 0.15, 0.04, 0.11, -W * 0.3 + i * 0.2, 0.1, D / 2 + 0.12));
      }
    }
  } else if (identity === 'tour') {
    // flama dizisi: iki direk arasında renkli üçgenler
    const y = kind === 'house' ? 0.62 : 0.95, z = D / 2 - 0.08, span = W * 0.84;
    for (const s of [-1, 1]) g.add(box(0xf4f0e6, 0.03, y + 0.04, 0.03, s * span / 2, 0, z));
    g.add(box(0x3a3f44, span, 0.01, 0.01, 0, y, z));
    const cols = [0xe0483c, 0xf2c14e, 0x3c8ce0, 0x3cc46a, 0x9a6ad8];
    const n = Math.max(4, Math.round(span / 0.16));
    for (let i = 0; i < n; i++) {
      const tri = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 3), mat(cols[i % cols.length]));
      tri.rotation.x = Math.PI;
      tri.position.set(-span / 2 + (i + 0.5) * (span / n), y - 0.05, z);
      g.add(tri);
    }
    if (kind === 'house') {
      // hediyelik kulübesi
      const x = -W * 0.3 * mirror, zz = D / 2 - 0.32;
      g.add(box(0x3cb8c8, 0.26, 0.26, 0.2, x, 0, zz));
      g.add(box(0xf4f0e6, 0.32, 0.04, 0.26, x, 0.26, zz));
    } else {
      g.add(box(0xf4f0e6, 0.03, 1.4, 0.03, W / 2 - 0.15, 0, -D / 2 + 0.15));
      g.add(box(0x3cb8c8, 0.3, 0.18, 0.01, W / 2 - 0.15 + 0.16, 1.18, -D / 2 + 0.15));
    }
  }
  // toplanmayan ambalaj: kahverengi koliler (her 6 birim bir koli, en çok 6)
  const boxes = Math.min(6, Math.floor(pack / 6));
  for (let i = 0; i < boxes; i++) {
    const col = i % 3, row = Math.floor(i / 3);
    g.add(box(i % 2 ? 0xb88a5a : 0xa57b4f, 0.16, 0.13, 0.16, W / 2 - 0.2 - col * 0.17, row * 0.13, -D / 2 + 0.22));
  }
  return g;
}
