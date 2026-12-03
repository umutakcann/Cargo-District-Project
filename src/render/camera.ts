import * as THREE from 'three';

const PITCH = THREE.MathUtils.degToRad(55); // yere bakış açısı
const DIST = 90;

/**
 * Çapraz kuşbakışı ortografik kamera: varsayılan 45° yatay açı, 55° eğim.
 * Q/E 90° adımlarla döndürür; WASD/yön tuşları, orta fare sürükleme ve
 * dokunmatik sürükleme ile gezinir; tekerlek/pinch ile yakınlaşır.
 */
export class CameraController {
  camera: THREE.OrthographicCamera;
  target = new THREE.Vector3(24, 0, 26);
  private targetGoal = this.target.clone();
  yaw = Math.PI / 4;
  private yawGoal = Math.PI / 4;
  zoom = 13; // görünür yarı yükseklik (dünya birimi)
  private zoomGoal = 13;
  readonly minZoom = 5;
  private keys = new Set<string>();
  private dragging: { x: number; y: number } | null = null;
  movedDistance = 0; // öğretici için
  follow: (() => THREE.Vector3 | null) | null = null;

  constructor(private dom: HTMLElement, private bounds: { min: number; max: number }, readonly maxZoom = 30) {
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
    this.resize();
    this.apply();
  }

  resize() {
    const w = this.dom.clientWidth || 1, h = this.dom.clientHeight || 1;
    const a = w / h;
    this.camera.left = -this.zoom * a;
    this.camera.right = this.zoom * a;
    this.camera.top = this.zoom;
    this.camera.bottom = -this.zoom;
    this.camera.updateProjectionMatrix();
  }

  keyDown(code: string) {
    if (code === 'KeyQ') this.yawGoal += Math.PI / 2;
    else if (code === 'KeyE') this.yawGoal -= Math.PI / 2;
    else this.keys.add(code);
  }
  keyUp(code: string) {
    this.keys.delete(code);
  }
  clearKeys() {
    this.keys.clear();
  }

  zoomBy(factor: number) {
    this.zoomGoal = THREE.MathUtils.clamp(this.zoomGoal * factor, this.minZoom, this.maxZoom);
  }

  startDrag(x: number, y: number) {
    this.dragging = { x, y };
    this.follow = null;
  }
  drag(x: number, y: number) {
    if (!this.dragging) return;
    const dx = x - this.dragging.x, dy = y - this.dragging.y;
    this.dragging = { x, y };
    const perPx = (2 * this.zoom) / (this.dom.clientHeight || 1);
    this.panScreen(-dx * perPx, (dy * perPx) / Math.sin(PITCH));
  }
  endDrag() {
    this.dragging = null;
  }
  get isDragging() {
    return !!this.dragging;
  }

  /** Ekran eksenlerinde (sağ, yukarı) dünya birimi kadar kaydır. */
  private panScreen(right: number, up: number) {
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    this.targetGoal.x += rx * right + fx * up;
    this.targetGoal.z += rz * right + fz * up;
    this.clampGoal();
    this.target.copy(this.targetGoal);
    this.movedDistance += Math.hypot(right, up);
  }

  /** Başlangıç görünümü: varsayılan 45° açı ve yakınlık. */
  reset(x: number, z: number, instant = false) {
    this.targetGoal.set(x, 0, z);
    this.clampGoal();
    const turns = Math.round((this.yawGoal - Math.PI / 4) / (Math.PI * 2));
    this.yawGoal = Math.PI / 4 + turns * Math.PI * 2;
    this.zoomGoal = 13;
    if (instant) {
      this.target.copy(this.targetGoal);
      this.yaw = this.yawGoal;
      this.zoom = this.zoomGoal;
      this.resize();
      this.apply();
    }
  }

  /** 2.9: serbest döndürme (iki parmak / sağ tuşla sürükleme): parmağı gecikmesiz izler, hedefin çevresinde döner. */
  rotateBy(rad: number) {
    if (!Number.isFinite(rad)) return;
    this.yaw += rad;
    this.yawGoal = this.yaw;
  }
  /** 2.9: iki parmak orta noktası kaydırması (piksel) */
  panPixels(dx: number, dy: number) {
    const perPx = (2 * this.zoom) / (this.dom.clientHeight || 1);
    this.panScreen(-dx * perPx, (dy * perPx) / Math.sin(PITCH));
  }
  /** 2.9: başlangıç yönüne (45°) en kısa yoldan yumuşak dönüş; konum ve yakınlık değişmez */
  resetYaw() {
    const base = Math.PI / 4;
    this.yawGoal = base + Math.round((this.yaw - base) / (Math.PI * 2)) * Math.PI * 2;
  }
  /** Görünen yön (radyan, 0 = başlangıç yönü) — pusula düğmesi için */
  get heading() {
    return this.yaw - Math.PI / 4;
  }

  /** Ana menü arka planı için yavaş dönüş. */
  orbit(da: number) {
    this.yaw += da;
    this.yawGoal = this.yaw;
  }

  /** Yakınlaştırma hedefi (sınırlar içinde) */
  zoomTo(z: number) {
    this.zoomGoal = THREE.MathUtils.clamp(z, this.minZoom, this.maxZoom);
  }

  focus(x: number, z: number) {
    this.targetGoal.set(x, 0, z);
    this.clampGoal();
  }

  private clampGoal() {
    this.targetGoal.x = THREE.MathUtils.clamp(this.targetGoal.x, this.bounds.min, this.bounds.max);
    this.targetGoal.z = THREE.MathUtils.clamp(this.targetGoal.z, this.bounds.min, this.bounds.max);
  }

  update(dt: number) {
    // klavye ile kaydırma
    let r = 0, u = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) u += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) u -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) r += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) r -= 1;
    if (r || u) {
      this.follow = null;
      const speed = this.zoom * 1.6 * dt;
      const len = Math.hypot(r, u);
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      this.targetGoal.x += ((rx * r + fx * u) / len) * speed;
      this.targetGoal.z += ((rz * r + fz * u) / len) * speed;
      this.clampGoal();
      this.movedDistance += speed;
    }
    if (this.follow) {
      const p = this.follow();
      if (p) {
        this.targetGoal.set(p.x, 0, p.z);
        this.clampGoal();
      } else this.follow = null;
    }
    const k = 1 - Math.exp(-dt * 10);
    this.target.lerp(this.targetGoal, this.dragging ? 1 : k);
    this.yaw += (this.yawGoal - this.yaw) * (1 - Math.exp(-dt * 9));
    const prevZoom = this.zoom;
    this.zoom += (this.zoomGoal - this.zoom) * (1 - Math.exp(-dt * 12));
    if (Math.abs(prevZoom - this.zoom) > 1e-4) this.resize();
    this.apply();
  }

  private apply() {
    const c = Math.cos(PITCH);
    this.camera.position.set(
      this.target.x + DIST * c * Math.sin(this.yaw),
      this.target.y + DIST * Math.sin(PITCH),
      this.target.z + DIST * c * Math.cos(this.yaw),
    );
    this.camera.lookAt(this.target);
  }
}
