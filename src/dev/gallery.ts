/**
 * Geliştirici model galerisi (yalnızca `npm run dev` ile /gallery.html; üretim derlemesine girmez).
 * Oyunun ışık ayarlarıyla aileleri, seviyeleri ve hizmet binalarını yan yana gösterir; görsel kontrol içindir.
 * URL parametreleri: ?set=homes|shops|svc&yaw=0.785&hour=11
 */
import * as THREE from 'three';
import { buildHomeFamily, buildMarketFamily, buildParkV2, depotYard, FAMILIES } from '../render/families';
import { buildDepot, setNightGlow } from '../render/models';
import { buildClinic, buildFireStation, buildPolice, buildSchool, buildFunCenter } from '../render/cityModels';
import { buildHomeMed } from '../render/collections';

const q = new URLSearchParams(location.search);
const set = q.get('set') ?? 'homes';
const yaw = Number(q.get('yaw') ?? Math.PI / 4);
const night = q.get('night') === '1';
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(night ? 0x1a2a52 : 0xa9cde0);
const LIGHT = (window as unknown as { __light?: { hemiSky: number; hemiGround: number; hemi: number; sun: number; sx: number; sy: number; sz: number } }).__light
  ?? { hemiSky: 0xfff4e2, hemiGround: 0x8c8a6a, hemi: 1.15, sun: 2.6, sx: -16, sy: 42, sz: 22 };
const hemi = new THREE.HemisphereLight(LIGHT.hemiSky, LIGHT.hemiGround, night ? 0.6 : LIGHT.hemi);
const sun = new THREE.DirectionalLight(night ? 0x9fb4ff : 0xfff0d6, night ? 0.9 : LIGHT.sun);
sun.position.set(LIGHT.sx, LIGHT.sy, LIGHT.sz);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 120 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(hemi, sun, sun.target);
if (night) setNightGlow(1);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x7db24c }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

type Item = { label: string; g: THREE.Object3D; w: number; d: number };
const items: Item[][] = [];
if (set === 'homes') {
  for (const f of FAMILIES) {
    const row: Item[] = [];
    for (let lv = 1; lv <= 3; lv++) for (const seed of [11, 9876543]) row.push({ label: `${f} L${lv}`, g: buildHomeFamily(f, 2, 2, lv, 2, seed * (lv + 3)), w: 2, d: 2 });
    items.push(row);
  }
  items.push([1, 2, 3].map((lv) => ({ label: `med L${lv} (ücretli)`, g: buildHomeMed(2, 2, lv, 2, 7 + lv), w: 2, d: 2 })));
} else if (set === 'shops') {
  for (const f of FAMILIES) items.push([0, 1].map((st) => ({ label: `${f} market ${st}`, g: buildMarketFamily(f, 2, 2, st, 2, 1234 + st), w: 2, d: 2 })));
  const dep = buildDepot(2, 2, 1, { wall: 0xd9d6cc, roof: 0x9aa3a8, sign: 0xe2b33a, door: 0x3b4146, trim: 0xe2b33a }, null, false);
  depotYard(dep, 2, 2, 0xe2b33a);
  items.push([{ label: 'depo', g: dep, w: 2, d: 2 }, { label: 'park', g: buildParkV2(2, 2, 77), w: 2, d: 2 }]);
} else if (set === 'svc') {
  items.push([
    { label: 'okul', g: buildSchool(3, 2), w: 3, d: 2 }, { label: 'sağlık', g: buildClinic(2, 2), w: 2, d: 2 },
    { label: 'itfaiye', g: buildFireStation(2, 2), w: 2, d: 2 }, { label: 'polis', g: buildPolice(2, 2), w: 2, d: 2 }, { label: 'eğlence', g: buildFunCenter(3, 2, true), w: 3, d: 2 },
  ]);
}
const lbl = document.getElementById('lbl')!;
let z = 0;
const anchors: { p: THREE.Vector3; t: string }[] = [];
for (const row of items) {
  let x = 0;
  for (const it of row) {
    it.g.position.set(x + it.w / 2, 0, z + it.d / 2);
    it.g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    scene.add(it.g);
    anchors.push({ p: new THREE.Vector3(x + it.w / 2, 0, z + it.d + 0.2), t: it.label });
    x += it.w + 0.8;
  }
  z += 3;
}
const box = new THREE.Box3().setFromObject(scene.children[scene.children.length - 1]);
void box;
const cx = Number(q.get('cx') ?? 7), cz = Number(q.get('cz') ?? z / 2);
sun.target.position.set(cx, 0, cz); sun.position.add(new THREE.Vector3(cx, 0, cz));
const aspect = innerWidth / innerHeight;
const zoom = Number(q.get('zoom') ?? 7.5);
const cam = new THREE.OrthographicCamera(-zoom * aspect, zoom * aspect, zoom, -zoom, 0.1, 400);
const P = THREE.MathUtils.degToRad(55), DIST = 60, c = Math.cos(P);
cam.position.set(cx + DIST * c * Math.sin(yaw), DIST * Math.sin(P), cz + DIST * c * Math.cos(yaw));
cam.lookAt(cx, 0, cz);
renderer.render(scene, cam);
for (const a of anchors) {
  const p = a.p.clone().project(cam);
  const d = document.createElement('div');
  d.textContent = a.t;
  d.style.left = `${((p.x + 1) / 2) * innerWidth}px`;
  d.style.top = `${((1 - p.y) / 2) * innerHeight}px`;
  lbl.appendChild(d);
}
(window as unknown as { __done: boolean }).__done = true;
