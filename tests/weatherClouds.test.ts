import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { WeatherView } from '../src/render/weather';

const target = new THREE.Vector3(36, 0, 36);
const run = { enabled: true, still: false, building: false, running: true };
const cam = new THREE.OrthographicCamera();
/** ekranın yerdeki yarı genişliğini oyundaki gibi ayarla (yatay telefon: zoom × 2,16) */
const view = (zoom: number) => { cam.left = -zoom * 2.16; cam.right = zoom * 2.16; cam.top = zoom; cam.bottom = -zoom; }; // zoom = kamera yakınlığı (yarı yükseklik)
const step = (w: WeatherView, n: number, zoom: number, o = run) => { view(zoom); for (let i = 0; i < n; i++) w.update(1 / 30, 9, 100, target, zoom, o, cam); };

describe('3.7 volumetric cloud layer and moving cloud shadows', () => {
  it('clouds drift; at gameplay zoom neither clouds nor their shadows darken the city; both appear when zoomed out (3.35.1)', () => {
    const w = new WeatherView(72, 9, 0);
    w.forced = { kind: 'cloudy', cover: 0.75, rain: 0 };
    step(w, 60, 6);
    const a = w.cloudState();
    expect(a.shadow).toBeLessThan(0.005); // 3.35.1: bulutsuz gölge yok (telefonda koyu leke gibi görünüyordu)
    expect(a.clouds.every((c) => !c.shadow)).toBe(true);
    expect(a.clouds.every((c) => !c.visible)).toBe(true); // zoom 6: no cloud sprites over the player's work
    step(w, 90, 6);
    const b = w.cloudState();
    // tek yönde kayma: gürültü kayması rüzgâr yönüne paralel ve sürekli
    const dx = b.offset.x - a.offset.x, dy = b.offset.y - a.offset.y;
    expect(Math.hypot(dx, dy)).toBeGreaterThan(0);
    expect(Math.abs(dx * a.wind.y - dy * a.wind.x)).toBeLessThan(1e-9); // rüzgâra paralel
    expect(dx * a.wind.x + dy * a.wind.y).toBeLessThan(0); // gürültü rüzgârın tersine kayar → bulut rüzgâr yönüne gider
    // 3 sn: dünya uzayında ≈ WIND_SPEED/0,018 × 3 birim (yavaş)
    const world = Math.hypot(dx, dy) / 0.018;
    expect(world).toBeGreaterThan(0.5); expect(world).toBeLessThan(3);
    step(w, 60, 13);
    expect(w.cloudState().clouds.every((c) => !c.visible)).toBe(true); // varsayılan oyun yakınlığı: şehrin üstü açık
    step(w, 60, 20);
    const z = w.cloudState();
    expect(z.opacity).toBeGreaterThan(0.5);
    expect(z.clouds.every((c) => c.visible)).toBe(true);
    expect(z.shadow).toBeGreaterThan(0.08); // bulut görünürken gölgesi de var
    expect(z.shadow).toBeLessThan(0.15); // hafif: şehri karartmaz
    w.dispose();
  });

  it('pause and reduced motion freeze the drift; turning weather off hides everything; clear sky gives lighter shadows', () => {
    const w = new WeatherView(72, 9, 0);
    w.forced = { kind: 'cloudy', cover: 0.75, rain: 0 };
    step(w, 30, 6);
    const d0 = w.cloudState().drift;
    step(w, 30, 6, { ...run, running: false });
    expect(w.cloudState().drift).toBe(d0);
    step(w, 30, 6, { ...run, still: true });
    expect(w.cloudState().drift).toBe(d0);
    step(w, 120, 20);
    const cloudy = w.cloudState().shadow;
    w.forced = { kind: 'clear', cover: 0.15, rain: 0 };
    step(w, 120, 20);
    expect(w.cloudState().shadow).toBeLessThan(cloudy * 0.7);
    w.update(1 / 30, 9, 100, target, 6, { ...run, enabled: false }, cam);
    expect(w.root.visible).toBe(false);
    w.dispose();
  });

  it('portrait tablet: close zoom has no cloud layer; zoomed out shows it', () => {
    const w = new WeatherView(72, 9, 0);
    w.forced = { kind: 'cloudy', cover: 0.75, rain: 0 };
    const portrait = (z: number) => { cam.left = -z * 0.75; cam.right = z * 0.75; cam.top = z; cam.bottom = -z; for (let i = 0; i < 90; i++) w.update(1 / 30, 9, 100, target, z, run, cam); };
    portrait(13);
    expect(w.cloudState().clouds.every((c) => !c.visible)).toBe(true);
    expect(w.cloudState().shadow).toBeLessThan(0.005);
    portrait(27);
    expect(w.cloudState().opacity).toBeGreaterThan(0.5);
    w.dispose();
  });

  it('draws the cloud layer in 2 draw calls (instanced slices + shadow plane); slice count follows quality', () => {
    for (const L of [5, 7, 10]) {
      const w = new WeatherView(72, 9, 0, L);
      const meshes: THREE.Mesh[] = [];
      w.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
      expect(meshes.length).toBe(2);
      const inst = meshes.find((m) => (m as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh;
      expect(inst.count).toBe(L);
      expect(w.cloudState().layers).toBe(L);
      w.dispose();
    }
  });

  it('night darkens the clouds; the noise is world-anchored (moving the camera does not move the clouds)', () => {
    const w = new WeatherView(72, 9, 0);
    w.forced = { kind: 'cloudy', cover: 0.75, rain: 0 };
    step(w, 30, 20, { ...run, running: false });
    const off0 = w.cloudState().offset;
    const t2 = new THREE.Vector3(10, 0, 50);
    view(20); for (let i = 0; i < 30; i++) w.update(1 / 30, 9, 100, t2, 20, { ...run, running: false }, cam);
    expect(w.cloudState().offset).toEqual(off0);
    const lit = (w as unknown as { cloudMat: THREE.ShaderMaterial }).cloudMat.uniforms.uLit.value as THREE.Color;
    const day = lit.r;
    w.update(1 / 30, 9, 100, target, 20, { ...run, running: false, night: 1 }, cam);
    expect(lit.r).toBeLessThan(day * 0.5);
    w.dispose();
  });
});
