/** Geliştirici önizlemesi (yalnızca `npm run dev` ile /truck-preview.html): Tripo kamyon türevi, ?lod=detail|city&paint=0|1&raw=1 */
import * as THREE from 'three';
import { importedTruck } from '../render/importedTruck';
import { importedTruckVehicle } from '../render/models';
import { detailedVehicle } from '../render/vehicleDetail';
const q = new URLSearchParams(location.search);
const lod = (q.get('lod') ?? 'detail') as 'detail' | 'city';
const yaw = Number(q.get('yaw') ?? 0.7), pitch = Number(q.get('pitch') ?? 0.35), dist = Number(q.get('dist') ?? 2.6);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(devicePixelRatio); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfdde2);
scene.add(new THREE.HemisphereLight(0xfff4e2, 0x8c8a6a, 1.15));
const sun = new THREE.DirectionalLight(0xfff0d6, 2.6); sun.position.set(-3, 6, 4); sun.castShadow = true; scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ color: 0x9aa7a5 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const paints = q.get('raw') === '1' ? null : { cab: Number(q.get('cab') ?? 0x216a76), body: Number(q.get('body') ?? 0xeee9db) };
const t = paints ? importedTruckVehicle({ ...paints, accent: 0x22858b, trim: 0x34444d, pattern: (q.get('pattern') ?? 'stripe') as 'stripe' }, null, lod) as { group: THREE.Group; wheels: { mesh: THREE.Mesh }[] } : importedTruck(lod, { cab: 0xffffff, body: 0xffffff });
scene.add(t.group);
if (q.get('compare') === '1') { const old = detailedVehicle('truck', { body: 0xeee9db, cab: 0x216a76, accent: 0x22858b, trim: 0x34444d, pattern: 'stripe' }, null).group; old.position.z = 0.7; scene.add(old); }
const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 50);
cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist + 0.2, Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(0, 0.22, q.get('compare') === '1' ? 0.35 : 0);
(window as unknown as { __spin: (a: number) => void }).__spin = (a) => { for (const w of t.wheels) w.mesh.rotation.z = a; };
const loop = () => { renderer.render(scene, cam); requestAnimationFrame(loop); }; loop();
(window as unknown as { __ready: boolean }).__ready = true;
