import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { WalkerBatch, walkerAsset, vatIndex, VAT_WIDTH, WALKER_MODELS, WALK_FRAMES, IDLE_FRAMES, WALKER_HEIGHT, WALKER_HEIGHTS } from '../src/render/walkers';
import { randomLook, type FigurePose } from '../src/render/figures';
import { AmbientLife } from '../src/render/ambient';
import { Sim } from '../src/sim/sim';

const pose = (o: Partial<FigurePose> = {}): FigurePose => ({ x: 1, y: 0, z: 2, heading: 0, phase: 0, walking: true, arms: 'swing', scale: 1, carry: false, ...o });

describe('3.7 pedestrians: five Tripo characters (man, woman, child, old man, old woman) with baked walk/idle', () => {
  it('every character bakes into frames whose pose really changes (walk cycle), stands on y=0 and is ~1 unit tall', () => {
    expect(WALKER_MODELS).toEqual(['man', 'woman', 'child', 'oldman', 'oldwoman']);
    for (let k = 0; k < WALKER_MODELS.length; k++) {
      const a = walkerAsset(k);
      expect(a.frames).toBe(WALK_FRAMES + IDLE_FRAMES);
      const d = a.vat.image.data as Float32Array, V = a.vertices;
      const frame = (f: number) => Array.from({ length: V }, (_, v) => { const o = vatIndex(a, f, v); return [d[o], d[o + 1], d[o + 2]]; });
      expect(a.vat.image.width).toBeLessThanOrEqual(4096); // telefonlarda en büyük doku 4096 olabilir
      expect(a.vat.image.width).toBe(VAT_WIDTH);
      const f0 = frame(0), f3 = frame(Math.round(WALK_FRAMES / 4));
      const moved = Math.max(...f0.map((p, v) => Math.hypot(p[0] - f3[v][0], p[1] - f3[v][1], p[2] - f3[v][2])));
      expect(moved).toBeGreaterThan(0.05); // legs/arms swing by >5% of body height
      const ys = f0.map((p) => p[1]);
      expect(Math.min(...ys)).toBeGreaterThan(-0.05);
      expect(Math.max(...ys)).toBeGreaterThan(0.9);
      expect(Math.max(...ys)).toBeLessThan(1.15);
      // normals stored in the second half are unit length
      const no = vatIndex(a, 0, 0, true), n = d.subarray(no, no + 4);
      expect(Math.hypot(n[0], n[1], n[2])).toBeCloseTo(1, 3);
    }
  });

  it('walking advances the animation frame with the phase; standing uses idle frames; paused (same phase) does not move', () => {
    const b = new WalkerBatch(16, 'high');
    for (let i = 0; i < 16; i++) b.setLook(i, randomLook(Math.random));
    b.setCount(16);
    b.setPose(0, pose({ phase: 0 }));
    const f0 = b.frameOf(0);
    b.setPose(0, pose({ phase: Math.PI }));
    expect(b.frameOf(0)).toBeCloseTo(f0 + WALK_FRAMES / 2, 5);
    b.setPose(0, pose({ phase: Math.PI }));
    expect(b.frameOf(0)).toBeCloseTo(f0 + WALK_FRAMES / 2, 5);
    b.setPose(1, pose({ walking: false, phase: 3 }));
    expect(b.frameOf(1)).toBeGreaterThanOrEqual(WALK_FRAMES);
    expect(b.frameOf(1)).toBeLessThan(WALK_FRAMES + IDLE_FRAMES);
    // one instanced draw per character model; scale = WALKER_HEIGHT × look height
    expect(b.meshes.length).toBe(5);
    const m = new THREE.Matrix4(); b.meshes[0].getMatrixAt(0, m);
    const s = new THREE.Vector3().setFromMatrixScale(m);
    expect(s.y).toBeGreaterThan(WALKER_HEIGHT * 0.85);
    expect(s.y).toBeLessThan(WALKER_HEIGHT * 1.15);
    b.dispose();
  });

  it('city ambient life uses the new walkers (no procedural capsule people) and low quality uses 4 models', () => {
    const map = Sim.newGame().map;
    const hi = new AmbientLife(map, { cars: 0, peds: 32, smoke: 0 }, 3);
    const names: string[] = []; hi.root.traverse((o) => names.push(o.name));
    expect(names.filter((n) => n.startsWith('walker-')).length).toBe(5);
    for (let i = 0; i < 30; i++) hi.update(1 / 30, 1, 6);
    expect(hi.visiblePeds).toBeGreaterThan(10);
    hi.dispose();
    // child is drawn shorter than adults
    expect(WALKER_HEIGHTS[WALKER_MODELS.indexOf('child')]).toBeLessThan(0.8);
    const lo = new AmbientLife(map, { cars: 0, peds: 8, smoke: 0 }, 3);
    const n2: string[] = []; lo.root.traverse((o) => n2.push(o.name));
    expect(n2.filter((n) => n.startsWith('walker-')).length).toBe(4);
    lo.dispose();
  });

  it('walk frames keep the mesh intact: no vertex jumps far from its rest neighbourhood (rig transfer sanity)', () => {
    for (let k = 0; k < WALKER_MODELS.length; k++) {
      const a = walkerAsset(k), d = a.vat.image.data as Float32Array, V = a.vertices;
      const idx = a.geometry.getIndex()!.array as Uint16Array;
      // longest triangle edge in any frame stays within 2.5× the longest rest edge
      const edge = (f: number) => { let m = 0; for (let t = 0; t < idx.length; t += 3) for (const [i, j] of [[idx[t], idx[t + 1]], [idx[t + 1], idx[t + 2]], [idx[t + 2], idx[t]]]) {
        const p = vatIndex(a, f, i), q = vatIndex(a, f, j); m = Math.max(m, Math.hypot(d[p] - d[q], d[p + 1] - d[q + 1], d[p + 2] - d[q + 2])); } return m; };
      const e0 = edge(WALK_FRAMES); // bekleme karesi ≈ dinlenme
      for (const f of [0, 3, 6, 9]) expect(edge(f)).toBeLessThan(e0 * 2.5);
      // feet stay on the ground in the walk cycle
      for (const f of [0, 3, 6, 9]) { let lo = Infinity; for (let v = 0; v < V; v++) lo = Math.min(lo, d[vatIndex(a, f, v) + 1]); expect(lo).toBeGreaterThan(-0.06); expect(lo).toBeLessThan(0.05); }
    }
  });
});
