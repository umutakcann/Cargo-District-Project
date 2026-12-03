/** Geliştirici önizlemesi (yalnızca `npm run dev` ile /car-preview.html): üç binek araç yan yana, kırmızı ok = ön (+X). ?yaw=&dist= */
import * as THREE from 'three';
import { CAR_MODELS, carMesh } from '../render/importedCars';
import { parkedCarProcedural as parkedCar } from '../render/vehicleDetail';
const q = new URLSearchParams(location.search);
const yaw = Number(q.get('yaw') ?? 0.7), pitch = Number(q.get('pitch') ?? 0.35), dist = Number(q.get('dist') ?? 3.4);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(devicePixelRatio); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfdde2);
scene.add(new THREE.HemisphereLight(0xfff4e2, 0x8c8a6a, 1.15));
const sun = new THREE.DirectionalLight(0xfff0d6, 2.6); sun.position.set(-3, 6, 4); sun.castShadow = true; scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ color: 0x8c9294 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
CAR_MODELS.forEach((m, i) => {
  const car = carMesh(m, 1); car.position.z = (i - 1) * 0.85; scene.add(car);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(.04, .12, 8), new THREE.MeshBasicMaterial({ color: 0xff0000 })); arrow.rotation.z = -Math.PI / 2; arrow.position.set(.62, .05, car.position.z); scene.add(arrow);
});
if (q.get('compare') === '1') { const old = parkedCar(0xc0392b); old.scale.setScalar(1 / 0.36); old.position.set(0, 0, 1.8); scene.add(old); }
const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 50);
cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist + 0.2, Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(0, 0.2, 0);
const loop = () => { renderer.render(scene, cam); requestAnimationFrame(loop); }; loop();
(window as unknown as { __ready: boolean }).__ready = true;
