import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { importedTruck, truckGeometries, truckSource, truckMaterial } from '../src/render/importedTruck';
import { buildVehicle } from '../src/render/models';
import { disposeObject } from '../src/render/worldRenderer';
import data from '../src/assets/semiTruck.json';

const box = (o: THREE.Object3D) => { o.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(o, true); };
const style = { body: 0xeee9db, cab: 0x216a76, accent: 0x22858b, trim: 0x34444d, pattern: 'stripe' as const };

describe('Tripo semi truck (2.8)', () => {
  it('derivative keeps source provenance and stays inside triangle budgets', () => {
    expect(truckSource.sha256).toBe('9295be5e304fe2ea1a4806fc5e7579149412fedac5cc8a99a278662d42fc7047');
    expect(truckSource.sourceTriangles).toBeGreaterThan(1_900_000);
    expect(truckSource.triangles.detail).toBeLessThan(26000);
    expect(truckSource.triangles.city).toBeLessThan(7000);
    for (const lod of ['detail', 'city'] as const) {
      const g = truckGeometries(lod, { cab: 0xff0000, body: 0x0000ff });
      const tris = g.body.index!.count / 3 + g.wheels.reduce((s, w) => s + w.geo.index!.count / 3, 0);
      expect(tris).toBe((data as { lods: Record<string, { triangles: number }> }).lods[lod].triangles);
      for (const geo of [g.body, ...g.wheels.map((w) => w.geo)]) {
        expect(Array.from(geo.attributes.position.array).every(Number.isFinite)).toBe(true);
        expect(Array.from(geo.attributes.normal.array).every(Number.isFinite)).toBe(true);
        expect(Math.max(...Array.from(geo.index!.array))).toBeLessThan(geo.attributes.position.count);
      }
    }
  });

  it('is oriented like the game vehicles (front +X), sits on the ground and matches the old truck footprint', () => {
    const t = importedTruck('city', style), b = box(t.group), s = b.getSize(new THREE.Vector3());
    expect(b.min.y).toBeCloseTo(0, 3);
    expect(s.x).toBeGreaterThan(0.95); expect(s.x).toBeLessThan(1.15);   // uzunluk ≈ eski tır (1.12)
    expect(s.z).toBeLessThan(0.40); expect(s.y).toBeLessThan(0.5);
    // kabin önde: en yüksek camlı bölüm (kabin) +X tarafında; teker aksları kabin altında da var
    const steer = t.wheels.find((w) => w.mesh.name.endsWith('steer'))!;
    expect(steer.mesh.position.x).toBeGreaterThan(0.25);
  });

  it('paints cab and body with the fleet livery but keeps tyres/glass baked from the source texture', () => {
    const red = truckGeometries('city', { cab: 0xff0000, body: 0x0000ff }).body.attributes.color;
    const green = truckGeometries('city', { cab: 0x00ff00, body: 0x0000ff }).body.attributes.color;
    let changed = 0, same = 0, redDominant = 0;
    for (let i = 0; i < red.count; i++) {
      const d = Math.abs(red.getX(i) - green.getX(i)) + Math.abs(red.getY(i) - green.getY(i));
      if (d > 1e-6) { changed++; if (red.getX(i) > red.getY(i) && red.getX(i) > red.getZ(i)) redDominant++; } else same++;
    }
    expect(changed).toBeGreaterThan(red.count * 0.1);  // kabin noktaları kaplamaya göre değişir
    expect(same).toBeGreaterThan(red.count * 0.3);     // şasi, cam, ızgara pişmiş renkte kalır
    expect(redDominant).toBe(changed);                 // değişen her nokta kabin rengini taşır
  });

  it('wheel axles are separate meshes centred on their axle; turning them keeps ground contact', () => {
    const t = importedTruck('detail', style);
    expect(t.wheels.length).toBe(5);
    for (const w of t.wheels) {
      const g = w.mesh.geometry.boundingBox!, c = g.getCenter(new THREE.Vector3());
      expect(Math.abs(c.x)).toBeLessThan(w.radius * 0.15); expect(Math.abs(c.y)).toBeLessThan(w.radius * 0.15);
      const before = box(w.mesh).min.y; w.mesh.rotation.z = 1.1; const after = box(w.mesh).min.y;
      expect(Math.abs(after - before)).toBeLessThan(w.radius * 0.2);
    }
  });

  it('city vehicle factory uses the imported truck for the heavy class only, with cargo plate and spinning wheels', () => {
    const tr = buildVehicle('truck', style, null), van = buildVehicle('van', style, null);
    expect(tr.group.getObjectByName('truck-body')).toBeDefined();
    expect(tr.wheels?.length).toBe(5);
    expect(tr.cargoPlate.parent).toBe(tr.group); expect(tr.cargoPlate.visible).toBe(false);
    expect(van.group.getObjectByName('truck-body')).toBeUndefined();
    // ücretli 'modern' gövde satıldığı biçimde kalır
    expect(buildVehicle('truck', { ...style, model: 'modern' }, null).group.getObjectByName('truck-body')).toBeUndefined();
    // kaplama deseni (aksan rengi) kasa yanlarında
    let accent = 0; tr.group.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if (m && !Array.isArray(m) && m.color && m.color.getHex() === style.accent) accent++; });
    expect(accent).toBeGreaterThanOrEqual(2);
    // plaka kasanın üstünde
    expect(tr.cargoPlate.position.y).toBeGreaterThan(0.4);
  });

  it('removing one truck does not dispose geometry/material shared with other trucks', () => {
    const a = importedTruck('city', style), b = importedTruck('city', style);
    const body = a.group.getObjectByName('truck-body') as THREE.Mesh;
    let disposed = 0; body.geometry.addEventListener('dispose', () => disposed++);
    let matDisposed = 0; truckMaterial().addEventListener('dispose', () => matDisposed++);
    disposeObject(a.group, true);
    expect(disposed).toBe(0); expect(matDisposed).toBe(0);
    expect((b.group.getObjectByName('truck-body') as THREE.Mesh).geometry).toBe(body.geometry);
  });
});
