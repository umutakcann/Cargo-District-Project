import * as THREE from 'three';

/**
 * v2.0 insan figürleri (yalnızca görsel): küçük, orantılı, yuvarlatılmış karakterler.
 * Blok gövde yerine kapsül gövde/kol/bacak, küre baş; saç (kısa, uzun, topuz), etek, kask ve taşınan kutu
 * çeşitliliği. Tüm figürler tek bir toplu çizimde (instancing) — parça başına bir çizim çağrısı.
 *
 * Ölçü: boy ≈ 0,26 hücre. Yerel çerçeve: +X ileri, +Z yan, Y yukarı.
 */
export type ArmPose = 'swing' | 'carry' | 'hammer' | 'idle' | 'sit';

export interface FigureLook {
  shirt: number;
  pants: number;
  skin: number;
  hair: number;
  hairStyle: 0 | 1 | 2; // 0 kısa, 1 uzun, 2 topuz
  skirt: boolean;
  helmet: boolean;
  /** 0,9–1,08: boy farkı */
  height: number;
  /** omuz genişliği çarpanı */
  build: number;
  longSleeve: boolean;
}

export interface FigurePose {
  x: number;
  y: number;
  z: number;
  heading: number;
  /** yürüme fazı (radyan) */
  phase: number;
  walking: boolean;
  arms: ArmPose;
  /** 0..1 görünürlük ölçeği (belirip kaybolma) */
  scale: number;
  carry: boolean;
}

export const SHIRTS = [0xd94f3d, 0x2f6f9f, 0xe2b33a, 0x3f8a5a, 0x8e44ad, 0xf4f0e6, 0x34495e, 0xe67e22, 0x5fb3b3, 0xc77d9b, 0x7c9a3f];
export const PANTS = [0x2c3e50, 0x3b4a6b, 0x5a4636, 0x2b2b2b, 0x6b6f75, 0x1f3a5a, 0x7a6a50, 0xd8cdb6];
export const SKIN = [0xf1c7a4, 0xe0ac85, 0xc68c64, 0x9c6a48, 0x6e4a32, 0xf6d6bc];
export const HAIR = [0x2b1d14, 0x4a3020, 0x111111, 0x8a5a2b, 0xc9a25a, 0x9a9a9a, 0x6b2b1a, 0xd8c08a];

export function randomLook(rnd: () => number, worker = false): FigureLook {
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
  const skin = pick(SKIN);
  const style = Math.floor(rnd() * 3) as 0 | 1 | 2;
  return {
    shirt: worker ? 0xf08a24 : pick(SHIRTS),
    pants: worker ? 0x2f4f6f : pick(PANTS),
    skin,
    hair: pick(HAIR),
    hairStyle: worker ? 0 : style,
    skirt: !worker && rnd() < 0.22,
    helmet: worker,
    height: 0.9 + rnd() * 0.18,
    build: 0.9 + rnd() * 0.22,
    longSleeve: worker || rnd() < 0.5,
  };
}

const white = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });

export class FigureBatch {
  readonly root = new THREE.Group();
  private torso: THREE.InstancedMesh;
  private head: THREE.InstancedMesh;
  private hair: THREE.InstancedMesh;
  private hairX: THREE.InstancedMesh; // uzun saç / topuz
  private legs: THREE.InstancedMesh;
  private arms: THREE.InstancedMesh;
  private skirt: THREE.InstancedMesh;
  private helmet: THREE.InstancedMesh;
  private box: THREE.InstancedMesh;
  private looks: FigureLook[] = [];
  private mA = new THREE.Matrix4();
  private mB = new THREE.Matrix4();
  private mC = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private Y = new THREE.Vector3(0, 1, 0);
  private zero = new THREE.Matrix4().makeScale(0, 0, 0);
  readonly capacity: number;

  constructor(capacity: number, detail: 'low' | 'high' = 'high') {
    const n = Math.max(1, capacity);
    this.capacity = capacity;
    const seg = detail === 'high' ? 8 : 6;
    const cap = new THREE.CapsuleGeometry(0.5, 1, 2, seg);
    cap.scale(1, 1 / 2, 1); // birim yükseklik: 0,5 yarıçap + 1 gövde → toplam 2 → 1'e ölçekle
    const limb = new THREE.CapsuleGeometry(0.5, 1.4, 2, 6);
    limb.scale(1, 1 / 2.4, 1);
    limb.translate(0, -0.5, 0); // pivot üstte (kalça/omuz)
    const head = new THREE.SphereGeometry(0.5, seg + 2, seg);
    const hairCap = new THREE.SphereGeometry(0.5, seg + 2, 4, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const hairX = new THREE.SphereGeometry(0.5, seg, 5);
    const skirt = new THREE.ConeGeometry(0.5, 1, seg, 1, true);
    const helmet = new THREE.SphereGeometry(0.5, seg + 2, 4, 0, Math.PI * 2, 0, Math.PI / 2);
    this.torso = new THREE.InstancedMesh(cap, white(), n);
    this.head = new THREE.InstancedMesh(head, white(), n);
    this.hair = new THREE.InstancedMesh(hairCap, white(), n);
    this.hairX = new THREE.InstancedMesh(hairX, white(), n);
    this.legs = new THREE.InstancedMesh(limb, white(), n * 2);
    this.arms = new THREE.InstancedMesh(limb, white(), n * 2);
    this.skirt = new THREE.InstancedMesh(skirt, white(), n);
    this.helmet = new THREE.InstancedMesh(helmet, new THREE.MeshStandardMaterial({ color: 0xf2d24a, roughness: 0.45 }), n);
    this.box = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xc08a55, roughness: 0.9 }), n);
    for (const m of this.meshes()) {
      m.count = 0;
      m.frustumCulled = false; // örnekler tüm haritaya dağılır; sınır kutusu güncellenmez
      m.castShadow = detail === 'high' && m !== this.hairX && m !== this.box;
    }
    this.root.add(...this.meshes());
  }

  private meshes() {
    return [this.torso, this.head, this.hair, this.hairX, this.legs, this.arms, this.skirt, this.helmet, this.box];
  }

  setLook(i: number, l: FigureLook) {
    this.looks[i] = l;
    const c = new THREE.Color();
    this.torso.setColorAt(i, c.setHex(l.shirt));
    this.head.setColorAt(i, c.setHex(l.skin));
    this.hair.setColorAt(i, c.setHex(l.hair));
    this.hairX.setColorAt(i, c.setHex(l.hair));
    this.skirt.setColorAt(i, c.setHex(l.pants));
    for (const k of [0, 1]) {
      this.legs.setColorAt(i * 2 + k, c.setHex(l.skirt ? l.skin : l.pants));
      this.arms.setColorAt(i * 2 + k, c.setHex(l.longSleeve ? l.shirt : l.skin));
    }
    for (const m of this.meshes()) if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  /** Görünen figür sayısı (ilk n örnek çizilir). */
  setCount(n: number) {
    const k = Math.max(0, Math.min(this.capacity, n));
    this.torso.count = this.head.count = this.hair.count = this.hairX.count = this.skirt.count = this.helmet.count = this.box.count = k;
    this.legs.count = this.arms.count = k * 2;
  }

  get count() {
    return this.torso.count;
  }

  setPose(i: number, p: FigurePose) {
    const l = this.looks[i];
    if (!l) return;
    const H = l.height * Math.max(0.0001, p.scale);
    const W = l.build;
    const walking = p.walking;
    const sw = walking ? Math.sin(p.phase) : 0;
    const bob = walking ? Math.abs(Math.cos(p.phase)) * 0.006 * H : 0;
    const sit = p.arms === 'sit';
    this.q.setFromAxisAngle(this.Y, -p.heading);
    this.mA.compose(this.v.set(p.x, p.y + bob, p.z), this.q, this.s.set(H, H, H));
    const put = (mesh: THREE.InstancedMesh, idx: number, ox: number, oy: number, oz: number, sx: number, sy: number, sz: number, rotZ = 0, rotX = 0) => {
      this.mB.makeTranslation(ox, oy, oz);
      if (rotZ) this.mB.multiply(this.mC.makeRotationZ(rotZ));
      if (rotX) this.mB.multiply(this.mC.makeRotationX(rotX));
      this.mB.multiply(this.mC.makeScale(sx, sy, sz));
      mesh.setMatrixAt(idx, this.mC.multiplyMatrices(this.mA, this.mB));
    };
    const hide = (mesh: THREE.InstancedMesh, idx: number) => mesh.setMatrixAt(idx, this.zero);
    // bacaklar (kalçadan sarkar); oturunca öne uzanır
    const hipY = sit ? 0.07 : 0.11;
    const legSwing = sit ? 1.45 : sw * 0.55;
    put(this.legs, i * 2, 0, hipY, 0.02 * W, 0.034, 0.11, 0.034, legSwing);
    put(this.legs, i * 2 + 1, 0, hipY, -0.02 * W, 0.034, 0.11, 0.034, sit ? 1.45 : -sw * 0.55);
    // etek
    if (l.skirt) put(this.skirt, i, 0, hipY - 0.012, 0, 0.085 * W, 0.06, 0.085 * W);
    else hide(this.skirt, i);
    // gövde (kapsül) ve baş
    const ty = hipY + 0.045;
    put(this.torso, i, 0, ty, 0, 0.06, 0.1, 0.075 * W);
    const hy = ty + 0.085;
    put(this.head, i, 0, hy, 0, 0.058, 0.062, 0.056);
    // saç
    if (l.helmet) {
      hide(this.hair, i);
      hide(this.hairX, i);
      put(this.helmet, i, 0, hy + 0.008, 0, 0.068, 0.06, 0.066);
    } else {
      hide(this.helmet, i);
      put(this.hair, i, -0.004, hy - 0.004, 0, 0.064, 0.07, 0.062);
      if (l.hairStyle === 1) put(this.hairX, i, -0.024, hy - 0.022, 0, 0.03, 0.06, 0.05); // uzun (arkada)
      else if (l.hairStyle === 2) put(this.hairX, i, -0.03, hy + 0.02, 0, 0.026, 0.026, 0.026); // topuz
      else hide(this.hairX, i);
    }
    // kollar (omuzdan)
    const sy = ty + 0.04;
    let a0 = -sw * 0.5, a1 = sw * 0.5, x0 = 0, x1 = 0;
    if (p.arms === 'carry') { a0 = a1 = 1.25; x0 = x1 = 0; }
    else if (p.arms === 'hammer') { a0 = 1.0 + Math.max(0, Math.sin(p.phase * 1.6)) * 1.4; a1 = 0.5; }
    else if (p.arms === 'idle') { a0 = a1 = 0.06; }
    else if (p.arms === 'sit') { a0 = a1 = 0.35; }
    put(this.arms, i * 2, x0, sy, 0.05 * W, 0.024, 0.095, 0.024, a0);
    put(this.arms, i * 2 + 1, x1, sy, -0.05 * W, 0.024, 0.095, 0.024, a1);
    if (p.carry) put(this.box, i, 0.06, sy - 0.02, 0, 0.07, 0.055, 0.08);
    else hide(this.box, i);
  }

  commit() {
    for (const m of this.meshes()) m.instanceMatrix.needsUpdate = true;
  }

  /** Ekrandaki tıklama için: örnek gövdeleri (raycast hedefi). */
  get pickMesh() {
    return this.torso;
  }

  dispose() {
    for (const m of this.meshes()) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.dispose();
    }
  }
}
