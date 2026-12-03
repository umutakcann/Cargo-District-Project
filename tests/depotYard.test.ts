import * as THREE from 'three';
import { describe, it, expect } from 'vitest';
import { buildDepot } from '../src/render/models';
import { STAGING_FOOTPRINTS, OperationsScene } from '../src/render/OperationsScene';
import { warehouseForkPose } from '../src/render/warehouseMotion';
import { propGeometry, PROP_MODELS, propSources } from '../src/render/importedProps';

const STYLE = { wall: 0xdddddd, roof: 0x666666, sign: 0x137b82, door: 0x3b4146, trim: 0xe2b33a };
const boxOf = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o);

describe('3.0 depot yard (city model)', () => {
  it('every prop model decodes, sits on y=0 and stays within the vertex budget', () => {
    for (const m of PROP_MODELS) {
      const g = propGeometry(m);
      expect(g.boundingBox!.min.y).toBeGreaterThanOrEqual(-1e-3);
      expect(g.boundingBox!.min.y).toBeLessThan(0.02);
      // şehir dekoru ≤ 1000 üçgen; 3.4 kıyının tekil büyük modelleri (fener, konteyner gemisi, kargo gemisi) ≤ 3000;
      // Tripo apartman ≤ 4000 (yalnız yüksek grafikte kullanılır) 3.11 depo salonu garaj modeli (depo başına tek) ≤ 3000
      expect(propSources[m].near).toBeLessThanOrEqual(m === 'apt_a' ? 4000 : ['lighthouse', 'container_ship', 'ship_cargo', 'garage_depot'].includes(m) ? 3000 : 1000);
      const c = g.getAttribute('color').array as Float32Array;
      expect(Array.from(c).every((v) => v >= 0 && v <= 1)).toBe(true);
    }
  });

  for (const [W, D, level, regional] of [[2, 2, 0, false], [2, 2, 2, false], [3, 2, 1, false], [2, 2, 2, true]] as const) {
    it(`${W}x${D} level ${level}${regional ? ' regional' : ''}: props inside footprint, on the ground, truck bays and doors clear`, () => {
      const g = buildDepot(W, D, level, STYLE, null, regional);
      g.updateMatrixWorld(true);
      const yard = g.getObjectByName('depot-yard')!;
      const apron = boxOf(g.getObjectByName('depot-apron')!);
      const props: THREE.Mesh[] = [];
      yard.traverse((o) => { if (o instanceof THREE.Mesh && o.name.startsWith('prop-')) props.push(o); });
      expect(props.length).toBeGreaterThan(10);
      for (const p of props) {
        const b = boxOf(p);
        expect(b.min.x).toBeGreaterThanOrEqual(-W / 2 - 1e-3);
        expect(b.max.x).toBeLessThanOrEqual(W / 2 + 1e-3);
        expect(b.min.z).toBeGreaterThanOrEqual(-D / 2 - 1e-3);
        expect(b.max.z).toBeLessThanOrEqual(D / 2 + 1e-3);
        expect(b.min.y).toBeGreaterThanOrEqual(-1e-3); // zemine gömülmez
        // kamyon cepleri (rampa önü asfalt, salon genişliği boyunca) yalnız lambaların köşe direklerine değebilir
        const inBay = b.max.z > apron.min.z + 0.01 && Math.abs((b.min.x + b.max.x) / 2) < (W - 0.62) / 2;
        if (inBay) expect(p.name).toBe('prop-lamp');
      }
    });
  }

  it('city forklift starts empty and parked; load is a separate child the renderer toggles', () => {
    const g = buildDepot(2, 2, 0, STYLE, null);
    const f = g.getObjectByName('forklift')!;
    expect(f.getObjectByName('forklift-load')!.visible).toBe(false);
    expect(f.position.x).toBe(f.userData.home);
    const body = boxOf(f.getObjectByName('prop-forklift_city')!);
    expect(body.min.y).toBeGreaterThanOrEqual(-1e-3);
  });
});

describe('3.0 depot interior staging', () => {
  const dist = (px: number, pz: number, a: [number, number], b: [number, number]) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
  };
  it('staging never blocks forklift route, racks, belt, desk or worker paths', () => {
    for (const f of STAGING_FOOTPRINTS) {
      // forklift gövdesi (yarı genişlik ≈0,45) güzergâh üzerinde: bütün rampalar ve iki yön için örneklenen konumlar
      for (const dock of [-3.3, 0, 3.3]) for (const phase of ['loading', 'unloading'] as const) for (let i = 0; i <= 200; i++) {
        const p = warehouseForkPose(i / 200, phase, dock, 24);
        expect(Math.hypot(p.x - f.x, p.z - f.z)).toBeGreaterThan(f.r + 0.45);
      }
      expect(Math.hypot(-1.9 - f.x, 1.1 - f.z)).toBeGreaterThan(f.r + 0.45); // forklift bekleme noktası
      for (let row = 0; row < 3; row++) { const x = -3.4 + row * 2.9; expect(Math.abs(f.x - x) < 0.5 + f.r && f.z - f.r < -0.3).toBe(false); }
      expect(f.x + f.r > 0.7 && f.x - f.r < 4.1 && f.z + f.r > 1.45 && f.z - f.r < 1.95).toBe(false); // paketleme bandı
      expect(f.x + f.r > -4.55 && f.x - f.r < -3.45 && f.z + f.r > 1.4 && f.z - f.r < 2.0).toBe(false); // masa
      for (const wx of [-4.48, 4.48]) expect(dist(f.x, f.z, [wx, -3.6], [wx, -0.4])).toBeGreaterThan(f.r + 0.2); // yürüyüş yolları
      expect(Math.hypot(4.05 - f.x, 1.15 - f.z)).toBeGreaterThan(f.r + 0.3); // paketleme işçisi
    }
  });
  it('staging props sit on the warehouse floor', () => {
    const s = new OperationsScene('low') as unknown as { staging: THREE.Group; floorTop: number; dispose(): void };
    s.staging.updateMatrixWorld(true);
    s.staging.children.forEach((c) => expect(boxOf(c).min.y).toBeGreaterThanOrEqual(s.floorTop - 1e-3));
    s.dispose();
  });
});
