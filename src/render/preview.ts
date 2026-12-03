import * as THREE from 'three';
import { facadeById, liveryById, logoById } from '../config/cosmetics';
import { GLOW, buildDepot, buildVehicle, logoTexture, setNightGlow } from './models';
import { buildDecor, buildDepotModern, buildHomeMed, buildMarketMed } from './collections';
import { decal } from './models';
import { disposeObject } from './worldRenderer';
import { buildHomeFamily, type Family } from './families';

/**
 * Mağaza ve görünüm ekranı için içerik önizlemeleri. Oyundaki modellerle aynı kod
 * kullanılarak çizilir; yani önizleme, satın alınan içeriğin oyundaki görünümüdür.
 */
const cache = new Map<string, string>();
let renderer: THREE.WebGLRenderer | null = null;

function getRenderer(w: number, h: number) {
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping; // oyunla aynı ton eşleme
  }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(w, h, false);
  return renderer;
}

function shoot(key: string, build: (scene: THREE.Scene) => void, w = 320, h = 180, zoom = 1, night = false, target = 0.15) {
  const hit = cache.get(key);
  if (hit) return hit;
  const prevGlow = GLOW.night;
  try {
    const r = getRenderer(w, h);
    const scene = new THREE.Scene();
    // gece önizlemesi oyundaki gece aydınlatmasının aynısıdır (ay ışığı + yanan pencere/lamba/tabela)
    scene.add(new THREE.HemisphereLight(night ? 0x8fa6e0 : 0xeef4ff, night ? 0x2a3a48 : 0x6a7a55, night ? 1.1 : 1.4));
    const sun = new THREE.DirectionalLight(night ? 0x9eb8ff : 0xfff1dc, night ? 1.0 : 2.2);
    sun.position.set(-3, 6, 4);
    scene.add(sun);
    if (night) { setNightGlow(1); scene.background = new THREE.Color(0x101a30); }
    build(scene);
    const a = w / h;
    const s = 0.95 / zoom;
    const cam = new THREE.OrthographicCamera(-s * a, s * a, s, -s, 0.1, 50);
    cam.position.set(4 * Math.sin(Math.PI / 4), 4.2, 4 * Math.cos(Math.PI / 4));
    cam.position.add(new THREE.Vector3(0, target, 0));
    cam.lookAt(0, target, 0);
    r.setClearColor(0x000000, 0);
    r.render(scene, cam);
    const url = r.domElement.toDataURL('image/png');
    disposeObject(scene, false);
    cache.set(key, url);
    return url;
  } catch {
    return '';
  } finally {
    if (night) setNightGlow(prevGlow);
  }
}

/** Akdeniz Mahallesi: üç cephe (kademe 1-2-3), market ve meydan — oyun modelleriyle. */
export function medPreview(night = false) {
  return shoot(`med|${night}`, (scene) => {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshStandardMaterial({ color: night ? 0x3d5a2e : 0x86c45a }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.01;
    scene.add(ground);
    const place = (g: THREE.Object3D, x: number, z: number) => { g.position.set(x, 0, z); scene.add(g); };
    place(buildHomeMed(2, 2, 1, 2, 0), -2.1, 0.1);
    place(buildHomeMed(2, 2, 2, 2, 1), 0, 0.1);
    place(buildHomeMed(2, 2, 3, 2, 2), 2.1, 0.1);
    place(buildMarketMed(3, 2, 0, 2), -1.1, -2.1);
    const pl = buildDecor('med_plaza');
    place(pl, 1.6, -2.1);
    place(buildDecor('med_lamp'), 3.0, 1.4);
  }, 360, 200, 0.27, night, 0.2);
}

/** Modern Lojistik: depo (seviye 2), üç araç sınıfı ve rampa. */
export function modernPreview(company: number, logoId: string, night = false) {
  return shoot(`mod|${company}|${logoId}|${night}`, (scene) => {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshStandardMaterial({ color: night ? 0x2e3236 : 0x9a9e9f }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.01;
    scene.add(ground);
    const logo = logoTexture(logoById(logoId).shape, company);
    const ramp = new THREE.MeshStandardMaterial({ color: 0x3a3f45, emissive: 0xffb43a, emissiveIntensity: 1.4 });
    const d = buildDepotModern(3, 3, 2, company, logo, false, ramp, decal);
    d.position.set(-0.6, 0, -0.6);
    scene.add(d);
    const liv = liveryById('modern_graphite');
    (['van', 'medium', 'truck'] as const).forEach((ty, i) => {
      const { group } = buildVehicle(ty, { body: liv.body, cab: liv.cab, accent: company, trim: liv.trim, pattern: liv.pattern, model: 'modern' }, logo);
      group.position.set(1.7 - i * 0.2, 0, -1.2 + i * 0.95);
      group.rotation.y = -Math.PI / 2 + 0.3;
      scene.add(group);
    });
  }, 360, 200, 0.34, night, 0.2);
}

/** Modern araç kaplamaları (filo önizlemesi) */
export function fleetPreview(liveryId: string, company: number, logoId: string) {
  return shoot(`fleet|${liveryId}|${company}|${logoId}`, (scene) => {
    const liv = liveryById(liveryId);
    const logo = logoTexture(logoById(logoId).shape, company);
    (['van', 'medium', 'truck'] as const).forEach((ty, i) => {
      const st = { body: liv.body, cab: liv.cab, accent: liv.accentFromCompany ? company : liv.accent, trim: liv.trim, pattern: liv.pattern, model: liv.model, ...(liv.perType?.[ty] ?? {}) };
      const { group } = buildVehicle(ty, st, logo);
      group.position.set(-0.75 + i * 0.75, 0, 0.55 - i * 0.55);
      group.rotation.y = -Math.PI / 2;
      scene.add(group);
    });
  });
}

/** Tek dekor öğesi (dekor aracı listesi için küçük resim) */
export function decorPreview(item: string) {
  return shoot(`decor|${item}`, (scene) => scene.add(buildDecor(item)), 120, 120, item === 'med_plaza' ? 0.55 : 1.1, false, 0.25);
}

export function vehiclePreview(liveryId: string, logoId: string) {
  return shoot(`veh|${liveryId}|${logoId}`, (scene) => {
    const liv = liveryById(liveryId);
    const logo = logoTexture(logoById(logoId).shape, 0x2e7d6b);
    const types = ['van', 'medium', 'truck'] as const;
    types.forEach((ty, i) => {
      const st = { body: liv.body, cab: liv.cab, accent: liv.accent, trim: liv.trim, pattern: liv.pattern, model: liv.model, ...(liv.perType?.[ty] ?? {}) };
      const { group } = buildVehicle(ty, st, logo);
      group.position.set(-0.75 + i * 0.75, 0, 0.55 - i * 0.55);
      group.rotation.y = -Math.PI / 2;
      scene.add(group);
    });
  });
}

export function depotPreview(facadeId: string, logoId: string) {
  return shoot(`dep|${facadeId}|${logoId}`, (scene) => {
    const fac = facadeById(facadeId);
    const logo = logoTexture(logoById(logoId).shape, fac.id === 'standard' ? 0x2e7d6b : fac.door);
    const g = buildDepot(2, 2, 0, fac, logo);
    scene.add(g);
  }, 320, 180, 0.7);
}

export function disposePreviewRenderer() {
  renderer?.dispose();
  renderer?.forceContextLoss();
  renderer = null;
}

/** v2.0 yükseltme önizlemesi: konutun bu kademedeki görünümü (oyundaki modelin aynısı; aile veya ücretli tema korunur). */
export function housePreview(look: 'med' | Family, level: number, seed: number, life = 1) {
  return shoot(`house-${look}-${level}-${seed}-${life}`, (scene) => {
    const g = look === 'med' ? buildHomeMed(2, 2, level, life, seed) : buildHomeFamily(look, 2, 2, level, life, seed);
    g.scale.setScalar(0.62);
    scene.add(g);
  }, 260, 200, 1, false, 0.32);
}
