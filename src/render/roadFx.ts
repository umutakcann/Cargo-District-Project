import * as THREE from 'three';

/**
 * 3.7 yol yapımı görselleri (yalnız görsel; oyun durumunu değiştirmez).
 *
 * 1) RoadPlanView — yol çizerken güzergâh önizlemesi. Eski düz renkli kutuların yerine: hücre başına yuvarlatılmış
 *    zemin plakası, ince parlak kenar, içinde akan "şantiye" çizgileri (yön: başlangıçtan bitişe), başlangıç ve bitişte
 *    nabız atan halka. Durum rengi korunur (yeni yeşil, yükseltme mavi, mevcut gri, kaldırma turuncu, geçersiz kırmızı)
 *    ve renge ek olarak desen de durumu anlatır: geçersiz hücrede çapraz çizgi, kaldırmada kesik kenar.
 * 2) RoadBuildFx — onaylanınca döşeme dalgası: hücreler başlangıçtan bitişe sırayla önce toprak/çakıl görünür, sonra
 *    sıcak ve parlak yeni asfalt olarak koyulaşır, parlaklık söner ve altta gerçek yol kalır. Dalga önünde toz bulutu.
 *    Kaldırmada tersi: asfalt çatlayıp toprağa döner, toz kalkar.
 *
 * "Hareketi azalt": akış ve nabız durur, dalga tek seferde kısa bir solmaya iner, toz yok. Düşük efekt: toz yok.
 */

const PLAN_VS = /* glsl */ `
attribute vec3 aColor;
attribute vec4 aInfo; // x: tür (0 hücre, 1 uç), y: desen (0 normal, 1 geçersiz, 2 kaldırma), z,w: akış yönü
varying vec2 vUv; varying vec3 vColor; varying vec4 vInfo; varying vec2 vWorld;
void main(){
  vUv = uv; vColor = aColor; vInfo = aInfo;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = w.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const PLAN_FS = /* glsl */ `
uniform float uTime;
varying vec2 vUv; varying vec3 vColor; varying vec4 vInfo; varying vec2 vWorld;
float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main(){
  vec2 p = vUv - 0.5;
  if (vInfo.x > 0.5) {
    // uç noktası: dolu merkez + genişleyen halka
    float d = length(p);
    float core = smoothstep(0.17, 0.14, d);
    float ph = fract(uTime * 0.9);
    float ring = smoothstep(0.035, 0.0, abs(d - (0.18 + ph * 0.28))) * (1.0 - ph);
    float rim = smoothstep(0.03, 0.0, abs(d - 0.2));
    float a = max(core * 0.95, max(ring * 0.8, rim * 0.9));
    if (a < 0.01) discard;
    gl_FragColor = vec4(mix(vColor, vec3(1.0), core * 0.25), a);
    return;
  }
  float d = rbox(p, vec2(0.47), 0.1);
  if (d > 0.0) discard;
  float edge = smoothstep(-0.05, -0.01, d);
  // akan çizgiler (dünya uzayında, yön boyunca)
  vec2 dir = normalize(vInfo.zw + vec2(1e-4));
  float s = dot(vWorld, dir) * 3.0 + dot(vWorld, vec2(-dir.y, dir.x)) * 3.0 - uTime * 1.6;
  float stripe = smoothstep(0.42, 0.5, abs(fract(s) - 0.5) * 2.0);
  float fill = 0.22 + stripe * 0.2;
  if (vInfo.y > 0.5 && vInfo.y < 1.5) { // geçersiz: çarpı
    float c = min(abs(p.x - p.y), abs(p.x + p.y));
    fill = 0.18 + smoothstep(0.06, 0.03, c) * 0.55;
  }
  float border = edge;
  if (vInfo.y > 1.5) { // kaldırma: kesik kenar
    float t = fract((vUv.x + vUv.y) * 4.0);
    border *= step(0.45, t);
  }
  float a = max(fill, border * 0.95);
  gl_FragColor = vec4(mix(vColor * 0.75, vColor * 1.15 + 0.06, border), a);
}`;

export type PlanState = 'new' | 'upgrade' | 'existing' | 'remove' | 'invalid';
const PLAN_COLORS: Record<PlanState, number> = { new: 0x3cc46a, upgrade: 0x3c8ce0, existing: 0x9aa3a8, remove: 0xf08a24, invalid: 0xe0483c };

export class RoadPlanView {
  readonly mesh: THREE.InstancedMesh;
  private color: THREE.InstancedBufferAttribute;
  private info: THREE.InstancedBufferAttribute;
  private mat: THREE.ShaderMaterial;
  private cap: number;

  constructor(cap = 600) {
    this.cap = cap;
    const g = new THREE.PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2);
    this.color = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    this.info = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    g.setAttribute('aColor', this.color);
    g.setAttribute('aInfo', this.info);
    this.mat = new THREE.ShaderMaterial({ vertexShader: PLAN_VS, fragmentShader: PLAN_FS, uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false });
    this.mesh = new THREE.InstancedMesh(g, this.mat, cap);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.name = 'road-plan';
  }

  /** tiles: güzergâh (sırayla); a/b: uç noktaları. null → gizle */
  set(tiles: { x: number; y: number; state: PlanState }[] | null, a: { x: number; y: number } | null, b: { x: number; y: number } | null) {
    const list = tiles ?? [];
    const m = new THREE.Matrix4(), c = new THREE.Color();
    let i = 0;
    list.slice(0, this.cap - 2).forEach((t, k) => {
      const nx = list[Math.min(list.length - 1, k + 1)], pv = list[Math.max(0, k - 1)];
      const dx = nx.x - pv.x, dy = nx.y - pv.y;
      m.makeTranslation(t.x + 0.5, 0.075, t.y + 0.5);
      this.mesh.setMatrixAt(i, m);
      c.setHex(PLAN_COLORS[t.state]);
      this.color.setXYZ(i, c.r, c.g, c.b);
      this.info.setXYZW(i, 0, t.state === 'invalid' ? 1 : t.state === 'remove' ? 2 : 0, dx || (dy ? 0 : 1), dy);
      i++;
    });
    for (const p of [a, b]) {
      if (!p) continue;
      m.makeScale(1.25, 1, 1.25).setPosition(p.x + 0.5, 0.09, p.y + 0.5);
      this.mesh.setMatrixAt(i, m);
      c.setHex(0xffc531);
      this.color.setXYZ(i, c.r, c.g, c.b);
      this.info.setXYZW(i, 1, 0, 1, 0);
      i++;
    }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.color.needsUpdate = true;
    this.info.needsUpdate = true;
  }

  update(dt: number, still: boolean) {
    if (!still) this.mat.uniforms.uTime.value += dt;
  }

  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); this.mesh.dispose(); }
}

// ------------------------------------------------------------------ döşeme dalgası

const PAVE_VS = /* glsl */ `
attribute float aStart; attribute vec2 aDir;
uniform float uTime;
varying vec2 vUv; varying float vT; varying vec2 vDir; varying vec2 vWorld;
void main(){
  vUv = uv; vT = uTime - aStart; vDir = aDir;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = w.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const PAVE_FS = /* glsl */ `
uniform float uRemove; uniform float uLight;
varying vec2 vUv; varying float vT; varying vec2 vDir; varying vec2 vWorld;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
void main(){
  // hücre içinde dalga yönünde ilerleyen ön: 0 → 1
  vec2 p = vUv - 0.5;
  float along = dot(p, normalize(vDir + vec2(1e-4))) + 0.5;
  float t = vT;
  float n = noise(vWorld * 9.0) * 0.6 + noise(vWorld * 23.0) * 0.4;
  vec3 dirt = mix(vec3(0.45, 0.36, 0.25), vec3(0.6, 0.5, 0.37), n);
  dirt = mix(dirt, vec3(0.55, 0.54, 0.5), step(0.82, noise(vWorld * 41.0))); // çakıl taneleri
  vec3 fresh = vec3(0.12, 0.12, 0.13) + n * 0.04;
  float front = clamp(t * 2.4 - along, 0.0, 1.0);    // 0: henüz toprak, 1: asfalt
  float hot = exp(-max(0.0, t - along * 0.3) * 2.6);  // yeni asfaltın parlaklığı
  if (uRemove > 0.5) { // kaldırma: asfalt → toprak
    vec3 c = mix(fresh, dirt, front);
    float crack = smoothstep(0.08, 0.0, abs(noise(vWorld * 7.0) - 0.5)) * (1.0 - front);
    c = mix(c, vec3(0.05), crack * 0.7);
    float a = 1.0 - smoothstep(0.9, 1.6, t);
    if (a < 0.01) discard;
    gl_FragColor = vec4(c * uLight, a);
    return;
  }
  vec3 c = mix(dirt, fresh, front);
  c += vec3(0.32, 0.22, 0.1) * hot * front * 0.6;               // sıcak asfalt
  float edgeLine = smoothstep(0.06, 0.0, abs(along - t * 2.4)) * step(t * 2.4, 1.05);
  c = mix(c, vec3(1.0, 0.85, 0.45), edgeLine * 0.75);            // silindir önü
  float a = 1.0 - smoothstep(1.0, 1.9, t);                       // altta gerçek yol kalır
  if (a < 0.01) discard;
  gl_FragColor = vec4(c * uLight, a);
}`;

const DUST_VS = /* glsl */ `
attribute float aStart; attribute vec3 aVel; attribute float aSize;
uniform float uTime; uniform float uScale;
varying float vA;
void main(){
  float t = uTime - aStart;
  vec3 p = position + aVel * t + vec3(0.0, -0.18 * t * t, 0.0);
  p.y = max(p.y, 0.06);
  vA = t < 0.0 ? 0.0 : (1.0 - smoothstep(0.0, 1.4, t)) * smoothstep(0.0, 0.08, t);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * (1.0 + t * 1.8) * uScale / max(0.5, -mv.z);
}`;
const DUST_FS = /* glsl */ `
uniform vec3 uColor;
varying float vA;
void main(){
  vec2 q = gl_PointCoord - 0.5;
  float d = length(q);
  float a = smoothstep(0.5, 0.0, d) * vA * 0.7;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor, a);
}`;

interface Wave { mesh: THREE.InstancedMesh; dust: THREE.Points | null; mat: THREE.ShaderMaterial; dmat: THREE.ShaderMaterial | null; age: number; life: number }

export class RoadBuildFx {
  readonly root = new THREE.Group();
  private waves: Wave[] = [];
  private plane: THREE.PlaneGeometry;
  /** sahne ışığı (gün/gece) ile çarpılır: gece efekt parlamasın */
  light = 1;

  constructor() {
    this.plane = new THREE.PlaneGeometry(1, 1);
    this.plane.rotateX(-Math.PI / 2);
    this.root.name = 'road-build-fx';
  }

  /** Güzergâh sırasıyla hücreler. still: hareketi azalt; lowFx: toz yok. Kamera ölçeği nokta boyutu için. */
  start(tiles: { x: number; y: number }[], remove: boolean, opts: { still: boolean; lowFx: boolean; pixelScale: number }) {
    if (!tiles.length) return;
    if (this.waves.length > 6) this.finish(this.waves[0]);
    const N = tiles.length;
    const step = opts.still ? 0 : Math.min(0.11, 1.6 / N); // hücre başına ≤0,11 sn; uzun yolda toplam ≈1,6 sn
    const g = this.plane.clone();
    const start = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
    const dir = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2);
    g.setAttribute('aStart', start); g.setAttribute('aDir', dir);
    const mat = new THREE.ShaderMaterial({
      vertexShader: PAVE_VS, fragmentShader: PAVE_FS, transparent: true, depthWrite: false,
      uniforms: { uTime: { value: opts.still ? 0.7 : 0 }, uRemove: { value: remove ? 1 : 0 }, uLight: { value: this.light } },
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const mesh = new THREE.InstancedMesh(g, mat, N);
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    const m = new THREE.Matrix4();
    tiles.forEach((t, k) => {
      m.makeScale(1.02, 1, 1.02).setPosition(t.x + 0.5, 0.062, t.y + 0.5);
      mesh.setMatrixAt(k, m);
      start.setX(k, k * step);
      const nx = tiles[Math.min(N - 1, k + 1)], pv = tiles[Math.max(0, k - 1)];
      const dx = nx.x - pv.x, dy = nx.y - pv.y;
      dir.setXY(k, dx || (dy ? 0 : 1), dy);
    });
    let dust: THREE.Points | null = null, dmat: THREE.ShaderMaterial | null = null;
    if (!opts.still && !opts.lowFx) {
      const per = 5, P = N * per;
      const pos = new Float32Array(P * 3), vel = new Float32Array(P * 3), st = new Float32Array(P), size = new Float32Array(P);
      let seed = (tiles[0].x * 73856093) ^ (tiles[0].y * 19349663);
      const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      tiles.forEach((t, k) => {
        for (let j = 0; j < per; j++) {
          const i = k * per + j;
          pos[i * 3] = t.x + 0.2 + rnd() * 0.6; pos[i * 3 + 1] = 0.08; pos[i * 3 + 2] = t.y + 0.2 + rnd() * 0.6;
          const a = rnd() * Math.PI * 2, sp = 0.15 + rnd() * 0.25;
          vel[i * 3] = Math.cos(a) * sp; vel[i * 3 + 1] = 0.25 + rnd() * 0.35; vel[i * 3 + 2] = Math.sin(a) * sp;
          st[i] = k * step + 0.08 + rnd() * 0.12;
          size[i] = 26 + rnd() * 22;
        }
      });
      const dg = new THREE.BufferGeometry();
      dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      dg.setAttribute('aVel', new THREE.BufferAttribute(vel, 3));
      dg.setAttribute('aStart', new THREE.BufferAttribute(st, 1));
      dg.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
      dmat = new THREE.ShaderMaterial({
        vertexShader: DUST_VS, fragmentShader: DUST_FS, transparent: true, depthWrite: false,
        uniforms: { uTime: { value: 0 }, uScale: { value: opts.pixelScale }, uColor: { value: new THREE.Color(remove ? 0x9a8e80 : 0xc9b79a).multiplyScalar(this.light) } },
      });
      dust = new THREE.Points(dg, dmat);
      dust.frustumCulled = false;
      dust.renderOrder = 6;
    }
    const life = (N - 1) * step + (opts.still ? 0.9 : 2.2);
    const w: Wave = { mesh, dust, mat, dmat, age: opts.still ? 0.7 : 0, life };
    this.root.add(mesh);
    if (dust) this.root.add(dust);
    this.waves.push(w);
  }

  update(dt: number) {
    for (const w of [...this.waves]) {
      w.age += dt;
      w.mat.uniforms.uTime.value = w.age;
      w.mat.uniforms.uLight.value = this.light;
      if (w.dmat) w.dmat.uniforms.uTime.value = w.age;
      if (w.age >= w.life) this.finish(w);
    }
  }

  get active() { return this.waves.length; }

  private finish(w: Wave) {
    this.root.remove(w.mesh);
    w.mesh.geometry.dispose(); w.mat.dispose(); w.mesh.dispose();
    if (w.dust) { this.root.remove(w.dust); w.dust.geometry.dispose(); w.dmat!.dispose(); }
    this.waves = this.waves.filter((x) => x !== w);
  }

  dispose() { for (const w of [...this.waves]) this.finish(w); this.plane.dispose(); }
}
