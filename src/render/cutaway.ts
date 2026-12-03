// 3.10 "çatı kalkar" kesit görünümü (Sims 4 dersi: seçili mekânın içi görünür).
// Bina seçilince asıl model gizlenir; yerine aynı ayak izinde alçak duvarlı bir kesit ve
// havada süzülen yarı saydam çatı gösterilir. İçerik binanın türüne ve GERÇEK stoğuna göre dizilir:
// depoda raflar ve kasalar (her kasa = stoktaki ürün rengi), markette reyonlar, evde masa-yatak.
// Simülasyonu değiştirmez; yalnız görüntüdür. Az hareket ayarında süzülme yoktur.
import * as THREE from 'three';
import { PRODUCTS, type ProductId } from '../config/balance';
import type { Building } from '../sim/types';

const WALL = 0xeee6da, FLOOR_WOOD = 0xc9a77c, FLOOR_CONC = 0xb9b4aa, RACK = 0x9c8a7b, ROOF = 0x9c8a7b;
const LIFT_TIME = 0.35, LIFT_H = 1.25;

const geoBox = new THREE.BoxGeometry(1, 1, 1);
const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: number, opacity = 1) {
  const k = color + ':' + opacity;
  let m = matCache.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 }); matCache.set(k, m); }
  return m;
}
function box(g: THREE.Object3D, color: number, w: number, h: number, d: number, x: number, y: number, z: number, opacity = 1) {
  const m = new THREE.Mesh(geoBox, mat(color, opacity));
  m.scale.set(w, h, d); m.position.set(x, y + h / 2, z); m.castShadow = opacity >= 1; m.receiveShadow = true;
  g.add(m); return m;
}

/** Stoktan kasa renk listesi (ürün oranında, en çok `max` kasa). Dışa açık: birim testte kullanılır. */
export function crateColors(stock: Partial<Record<ProductId, number>>, max: number, unitsPerCrate = 5): string[] {
  const out: string[] = [];
  const entries = (Object.entries(stock) as [ProductId, number][]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, n]) => s + n, 0);
  const n = Math.min(max, Math.ceil(total / unitsPerCrate));
  for (const [p, q] of entries) {
    const k = Math.round((q / total) * n);
    for (let i = 0; i < k && out.length < n; i++) out.push(PRODUCTS[p]?.color ?? '#c08a55');
  }
  while (out.length < n && entries.length) out.push(PRODUCTS[entries[0][0]].color);
  return out;
}

export type CutawayKind = 'store' | 'shop' | 'home' | 'work';
export function cutawayKind(kind: Building['kind']): CutawayKind | null {
  if (kind === 'depot' || kind === 'materials' || kind === 'processor' || kind === 'factory' || kind === 'farm') return kind === 'depot' || kind === 'materials' ? 'store' : 'work';
  if (kind === 'market' || kind === 'mall') return 'shop';
  if (kind === 'house' || kind === 'hotel') return 'home';
  return null; // park, meydan, inşaat alanı, köprü: kesit yok
}

export class Cutaway {
  readonly group = new THREE.Group();
  target: THREE.Object3D | null = null;
  private hidden: THREE.Object3D[] = [];
  private roof: THREE.Mesh | null = null;
  private t = 0;
  private roofBase = 0;
  id: string | null = null;
  sig = '';

  constructor() { this.group.name = 'cutaway'; this.group.visible = false; }

  /** Seçili binanın kesitini kurar. `src` binanın sahnedeki grubu. */
  show(b: Building, src: THREE.Object3D, kind: CutawayKind) {
    const sig = b.id + ':' + JSON.stringify(b.stock);
    if (this.id === b.id && this.sig === sig) return;
    const firstTime = this.id !== b.id;
    this.clear(firstTime);
    this.id = b.id; this.sig = sig;
    const box3 = new THREE.Box3().setFromObject(src);
    const size = box3.getSize(new THREE.Vector3()), c = box3.getCenter(new THREE.Vector3());
    // gerçek ayak izi binanın parsel boyutu kadar; model boyutu daha küçükse onu al
    const W = Math.max(0.6, Math.min(size.x, b.w) - 0.1), D = Math.max(0.6, Math.min(size.z, b.h) - 0.1), H = Math.max(0.5, size.y);
    this.target = src;
    if (firstTime) {
      src.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible) { o.visible = false; this.hidden.push(o); } });
    }
    const g = this.group;
    g.position.set(c.x, box3.min.y, c.z);
    box(g, kind === 'home' || kind === 'shop' ? FLOOR_WOOD : FLOOR_CONC, W, 0.04, D, 0, 0, 0);
    const wh = Math.min(0.42, H * 0.32), th = 0.06;
    // arka iki duvar biraz yüksek, ön iki duvar alçak (iç görünsün)
    void [
      box(g, WALL, W, wh, th, 0, 0.04, -D / 2 + th / 2), box(g, WALL, th, wh, D, -W / 2 + th / 2, 0.04, 0),
      box(g, WALL, W, wh * 0.45, th, 0, 0.04, D / 2 - th / 2), box(g, WALL, th, wh * 0.45, D, W / 2 - th / 2, 0.04, 0),
    ];
    this.furnish(b, kind, W, D);
    this.roofBase = H;
    this.roof = box(g, ROOF, W + 0.12, 0.07, D + 0.12, 0, H, 0, 0.28);
    this.roof.name = 'cutaway-roof';
    if (firstTime) this.t = 0;
    g.visible = true;
  }

  private furnish(b: Building, kind: CutawayKind, W: number, D: number) {
    const g = this.group;
    if (kind === 'store' || kind === 'work') {
      const rows = Math.max(1, Math.floor((D - 0.3) / 0.45)), cols = Math.max(1, Math.floor((W - 0.3) / 0.32));
      const colors = crateColors(b.stock, rows * cols * 2, 3);
      let i = 0;
      for (let r = 0; r < rows; r++) {
        const z = -D / 2 + 0.3 + r * 0.45;
        box(g, RACK, W - 0.36, 0.03, 0.18, 0, 0.18, z); // raf
        box(g, RACK, W - 0.36, 0.03, 0.18, 0, 0.36, z);
        for (let k = 0; k < cols; k++) {
          const x = -W / 2 + 0.3 + k * 0.32;
          for (const y of [0.21, 0.39]) {
            const col = colors[i++];
            if (col) box(g, new THREE.Color(col).getHex(), 0.24, 0.16, 0.2, x, y, z).name = 'crate';
          }
        }
      }
      if (kind === 'store') box(g, 0xe2b33a, 0.22, 0.16, 0.14, W / 2 - 0.3, 0.04, D / 2 - 0.3); // forklift gövdesi
    } else if (kind === 'shop') {
      const n = Math.max(2, Math.floor((W - 0.3) / 0.35));
      const colors = crateColors(b.stock, n * 3, 3);
      for (let k = 0; k < n; k++) {
        const x = -W / 2 + 0.3 + k * 0.35;
        box(g, 0xf3ece3, 0.24, 0.3, D * 0.55, x, 0.04, -0.05); // reyon
        for (let j = 0; j < 3; j++) {
          const col = colors[k * 3 + j];
          if (col) box(g, new THREE.Color(col).getHex(), 0.18, 0.06, 0.1, x, 0.34, -D * 0.2 + j * D * 0.18).name = 'crate';
        }
      }
      box(g, 0x7d6a5c, 0.5, 0.22, 0.18, W / 2 - 0.4, 0.04, D / 2 - 0.25); // kasa tezgâhı
    } else {
      box(g, 0x8f6b4e, 0.36, 0.16, 0.28, -W / 4, 0.04, 0); // masa
      box(g, 0xd9c7b0, 0.4, 0.12, 0.6, W / 4, 0.04, -D / 6); // yatak
      box(g, 0xb0614f, 0.4, 0.06, 0.2, W / 4, 0.16, -D / 6 - 0.2); // yastık
    }
  }

  update(dt: number, time: number, reducedMotion: boolean) {
    if (!this.group.visible || !this.roof) return;
    this.t = Math.min(1, this.t + dt / LIFT_TIME);
    const e = reducedMotion ? 1 : 1 - Math.pow(1 - this.t, 3);
    const bob = reducedMotion ? 0 : Math.sin(time * 2) * 0.03;
    this.roof.position.y = this.roofBase + e * LIFT_H + bob;
  }

  /** Kesiti kapatır, asıl modeli geri getirir. */
  hide() { this.clear(true); this.id = null; this.sig = ''; this.group.visible = false; }

  private clear(restore: boolean) {
    for (const ch of [...this.group.children]) this.group.remove(ch);
    this.roof = null;
    if (restore) { for (const o of this.hidden) o.visible = true; this.hidden = []; this.target = null; }
  }

  /** Test/araçlar için: kesitteki kasa sayısı. */
  crateCount() { let n = 0; this.group.traverse((o) => { if (o.name === 'crate') n++; }); return n; }
}
