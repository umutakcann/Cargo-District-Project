import { describe, it, expect, vi } from 'vitest';
import { InstancedMesh } from 'three';
import { Sim } from '../src/sim/sim';
import { AmbientLife, ROAD_TOP, TRAFFIC_CAR_LENGTH } from '../src/render/ambient';
import { Matrix4, Vector3, Quaternion } from 'three';
import { carGeometry, carMaterial, CAR_LENGTH_RATIO, CAR_MODELS, type CarModel } from '../src/render/importedCars';
const batches = (a: AmbientLife) => a.root.children.filter(o => o.name.startsWith('traffic-')) as InstancedMesh[];
const setup = (cars = 12) => new AmbientLife(Sim.newGame().map, { cars, peds: 0, smoke: 0 }, 42);
describe('moving imported cars', () => {
  it('uses every baked model with one draw per model and respects count budget (3.11: user car pack → 9 models)', () => {
    const a = setup();
    expect(batches(a).map(m => m.name)).toEqual(CAR_MODELS.map((m) => `traffic-${m}`));
    expect(batches(a).reduce((n,m) => n+m.count,0)).toBe(12);
    for (const m of batches(a)) {
      expect(m.geometry.getAttribute('color')).toBeDefined();
      expect(m.material).toBe(carMaterial());
      expect(m.frustumCulled).toBe(false);
      expect(Array.from(m.instanceMatrix.array).every(Number.isFinite)).toBe(true);
    }
    a.dispose();
  });
  it('moves over time, freezes while paused, and hides when disabled', () => {
    const a=setup();
    const state=()=>batches(a).map(m=>Array.from(m.instanceMatrix.array));
    const before=state();
    for(let i=0;i<60;i++)a.update(1/60,1,20);
    expect(state()).not.toEqual(before);
    const paused=state();a.update(10,0,20);expect(state()).toEqual(paused);
    a.enabled=false;a.update(10,1,20);expect(a.root.visible).toBe(false);expect(state()).toEqual(paused);
    a.dispose();
  });
  it('does not destroy shared parked-car geometry or material on city switch', () => {
    const g=vi.spyOn(carGeometry('sedan','far'),'dispose'),m=vi.spyOn(carMaterial(),'dispose');
    const a=setup();a.dispose();expect(g).not.toHaveBeenCalled();expect(m).not.toHaveBeenCalled();
    g.mockRestore();m.mockRestore();
  });
  it('zero-car quality budget creates no traffic batches', () => {
    const a=setup(0);expect(batches(a)).toHaveLength(0);a.dispose();
  });
  it('3.4: sits on the asphalt top, on a road tile, at parked-car scale', () => {
    const sim = Sim.newGame(), map = sim.map, n = map.size;
    const a = new AmbientLife(map, { cars: 18, peds: 0, smoke: 0 }, 7);
    for (let k = 0; k < 120; k++) a.update(1 / 30, 1, 20);
    const m = new Matrix4(), p = new Vector3(), q = new Quaternion(), s = new Vector3();
    let total = 0;
    for (const im of batches(a)) {
      const model = im.name.slice(8) as CarModel;
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, m); m.decompose(p, q, s); total++;
        expect(p.y).toBeCloseTo(ROAD_TOP, 6);
        expect(s.x).toBeCloseTo(TRAFFIC_CAR_LENGTH * CAR_LENGTH_RATIO[model], 5);
        expect(map.tiles[Math.floor(p.z) * n + Math.floor(p.x)]).toBe('road');
      }
    }
    expect(total).toBe(18);
    a.dispose();
  });
  it('3.4: with a camera focus, traffic gathers around what the player looks at', () => {
    const map = Sim.newGame().map;
    const a = new AmbientLife(map, { cars: 10, peds: 0, smoke: 0 }, 11);
    const f = { x: 30, z: 30, r: 12 };
    a.setFocus(f.x, f.z, f.r);
    for (let k = 0; k < 900; k++) a.update(1 / 30, 1, 6);
    const m = new Matrix4(), p = new Vector3(), q = new Quaternion(), s = new Vector3();
    let near = 0, total = 0;
    for (const im of batches(a)) for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); m.decompose(p, q, s); total++; if (Math.hypot(p.x - f.x, p.z - f.z) <= f.r * 1.1 + 4) near++; }
    expect(total).toBe(10);
    expect(near).toBeGreaterThanOrEqual(8);
    a.dispose();
  });
});
