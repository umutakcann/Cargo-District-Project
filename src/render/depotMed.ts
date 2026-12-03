import * as THREE from 'three';
import { box, mat } from './models';

/**
 * 3.24 Akdeniz kıyı deposu (kıyıdan başlayan yeni şehirlerin varsayılan depo görünümü; yalnız görsel).
 * Uzak: açık taş gövde + kiremit kırma çatı silüeti (yeşil arazide ve iskelede seçilir).
 * Orta: lacivert çelik kepenkler, rampa, yeşil panjurlu pencereler, turkuaz tabela.
 * Yakın: kepenk çıtaları, kapı üstü lambalar, kapı önü sarı yükleme çizgileri, rampa tamponları.
 * Ön (giriş) +Z; avlu ve forklift worldRenderer'daki depotYard ile eklenir. Kapasite seviyesi arttıkça çatıya
 * havalandırma, yana ikinci kanat eklenir (görsel ilerleme).
 */
const C = {
  wall: 0xeee2c8, wallShade: 0xd9c8a6, stoneBase: 0xc9b896, roof: 0xc2603c, roofDark: 0x9e4a2e, ridge: 0xb05434,
  steel: 0x1f3b52, steelSlat: 0x2c4e69, shutter: 0x3f7a5a, sign: 0x102c40, signText: 0x48e0ce, ramp: 0xb9b2a2,
  bumper: 0x2b2b2e, line: 0xe2b33a, lamp: 0xffd98a, pad: 0xd8ccb0,
};

/** Kırma çatı: iki eğimli kiremit levhası + mahya; derin saçak. */
function gableRoof(g: THREE.Group, w: number, d: number, y: number, z: number, h: number) {
  const over = 0.08;
  const half = w / 2 + over;
  const slope = Math.hypot(half, h);
  const ang = Math.atan2(h, half);
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(slope, 0.05, d + over * 2), mat(side < 0 ? C.roof : C.roofDark, { rough: 0.8 }));
    m.position.set(side * half / 2, y + h / 2, z);
    m.rotation.z = side * -ang;
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
    // kiremit sıraları (ince şeritler)
    for (let k = 1; k < 4; k++) {
      const t = k / 4;
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, d + over * 2), mat(C.ridge));
      r.position.set(side * half * (1 - t), y + h * t + 0.035, z);
      r.castShadow = false;
      g.add(r);
    }
  }
  g.add(box(C.ridge, 0.08, 0.06, d + over * 2, 0, y + h - 0.02, z));
  // alın üçgenleri (ön/arka duvar devamı)
  const tri = new THREE.Shape();
  tri.moveTo(-w / 2, 0); tri.lineTo(w / 2, 0); tri.lineTo(0, h); tri.closePath();
  const geo = new THREE.ShapeGeometry(tri);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: C.wall, roughness: 0.9, side: THREE.DoubleSide }));
    m.position.set(0, y, z + s * (d / 2));
    g.add(m);
  }
}

export function buildDepotMed(W: number, D: number, level: number, regional = false) {
  const g = new THREE.Group();
  g.name = 'depot-med';
  const hallW = W - 0.5, hallD = D * 0.6, hallH = 0.72 + level * 0.1 + (regional ? 0.3 : 0);
  const hz = -D / 2 + 0.1 + hallD / 2;
  const front = hz + hallD / 2;
  // taban + taş süpürgelik
  const pad = box(C.pad, W - 0.06, 0.02, D - 0.06, 0, 0, 0); pad.castShadow = false; g.add(pad);
  g.add(box(C.stoneBase, hallW + 0.04, 0.12, hallD + 0.04, 0, 0, hz));
  // gövde
  g.add(box(C.wall, hallW, hallH, hallD, 0, 0.1, hz));
  // köşe taşları (uzaktan gölge çizgisi)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(C.wallShade, 0.07, hallH, 0.07, sx * (hallW / 2 - 0.02), 0.1, hz + sz * (hallD / 2 - 0.02)));
  // çatı
  const roofY = 0.1 + hallH;
  gableRoof(g, hallW, hallD, roofY, hz, 0.36 + (regional ? 0.08 : 0));
  // ön cephe: çelik kepenkli yükleme kapıları
  const doors = W >= 3 ? 3 : 2;
  const dw = hallW / doors - 0.14, dh = Math.min(0.5, hallH - 0.12);
  for (let i = 0; i < doors; i++) {
    const x = (i - (doors - 1) / 2) * (hallW / doors);
    g.add(box(C.steel, dw + 0.06, dh + 0.05, 0.03, x, 0.1, front + 0.005));
    for (let k = 0; k < 5; k++) g.add(box(C.steelSlat, dw, 0.012, 0.035, x, 0.14 + k * (dh / 5), front + 0.01));
    const lampM = mat(C.lamp, { emissive: 0x8a5a10 });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.05), lampM);
    lamp.position.set(x, 0.1 + dh + 0.1, front + 0.04);
    g.add(lamp);
  }
  // tabela (lacivert, turkuaz şerit) — yazı yok: görsel kimlik, metin arayüzde
  g.add(box(C.sign, hallW * 0.56, 0.13, 0.03, 0, roofY - 0.17, front + 0.02));
  g.add(box(C.signText, hallW * 0.4, 0.025, 0.035, 0, roofY - 0.12, front + 0.025));
  // yan cephelerde yeşil panjurlu pencereler
  for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) {
    const z = hz - hallD * 0.22 + k * hallD * 0.44;
    g.add(box(0x6d8fa6, 0.02, 0.16, 0.12, sx * (hallW / 2 + 0.006), 0.1 + hallH * 0.5, z));
    g.add(box(C.shutter, 0.025, 0.18, 0.05, sx * (hallW / 2 + 0.01), 0.1 + hallH * 0.5 - 0.01, z - 0.09));
    g.add(box(C.shutter, 0.025, 0.18, 0.05, sx * (hallW / 2 + 0.01), 0.1 + hallH * 0.5 - 0.01, z + 0.09));
  }
  // rampa + tamponlar + yükleme çizgileri
  const rampD = 0.3;
  g.add(box(C.ramp, hallW + 0.1, 0.1, rampD, 0, 0, front + rampD / 2));
  for (let i = 0; i < doors; i++) {
    const x = (i - (doors - 1) / 2) * (hallW / doors);
    for (const s of [-1, 1]) g.add(box(C.bumper, 0.05, 0.06, 0.03, x + s * dw * 0.4, 0.03, front + rampD + 0.01));
    const ln = box(C.line, 0.02, 0.004, 0.45, x + dw / 2 + 0.05, 0.02, front + rampD + 0.25); ln.castShadow = false; g.add(ln);
  }
  // kapasite seviyesi: çatı havalandırmaları; bölgesel: yan kanat
  for (let i = 0; i < level; i++) g.add(box(0xd8d2c4, 0.14, 0.1, 0.14, -hallW / 4 + i * 0.22, roofY + 0.18, hz - hallD * 0.25));
  if (regional) {
    g.add(box(C.wall, 0.5, hallH * 0.7, hallD * 0.6, hallW / 2 + 0.2, 0.1, hz - hallD * 0.15));
    g.add(box(C.roof, 0.56, 0.05, hallD * 0.66, hallW / 2 + 0.2, 0.1 + hallH * 0.7, hz - hallD * 0.15));
  }
  return g;
}
