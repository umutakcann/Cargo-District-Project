import * as THREE from 'three';
import { SIM_SECONDS_PER_GAME_HOUR, START_HOUR } from '../config/balance';

/**
 * v1.9 Hava durumu — YALNIZCA GÖRSEL. Simülasyonu (hız, talep, gelir) hiçbir şekilde etkilemez ve kayda yazılmaz.
 * Hava, haritanın tohumu ve oyun saatinden belirlenir: aynı kayıt her açılışta aynı havayı gösterir, zamanla değişir.
 * - 6 oyun saatlik dilimler: açık %58, bulutlu %28, yağmurlu %14; dilim başında 1 oyun saatinde yumuşak geçiş.
 * - Bulutlar uzaklaşınca görünür, yakınlaşınca saydamlaşır (inşa sırasında neredeyse görünmez).
 * - Yağmur çizgileri yalnızca orta/yüksek kalitede ve hareket azaltılmamışken; aksi halde yalnızca gökyüzü ve ışık değişir.
 */
export type WeatherKind = 'clear' | 'cloudy' | 'rain';
const BLOCK_HOURS = 6;

function hash(a: number, b: number) {
  let h = (a * 374761393 + b * 668265263) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function weatherOfBlock(seed: number, block: number): WeatherKind {
  const r = hash(seed, block);
  return r < 0.58 ? 'clear' : r < 0.86 ? 'cloudy' : 'rain';
}
const COVER: Record<WeatherKind, number> = { clear: 0.15, cloudy: 0.75, rain: 1 };
const RAIN: Record<WeatherKind, number> = { clear: 0, cloudy: 0, rain: 1 };

/** Oyun zamanındaki hava: tür ve 0..1 bulut örtüsü / yağmur (geçişte karışık). */
export function weatherAt(seed: number, simTime: number) {
  const hours = START_HOUR + simTime / SIM_SECONDS_PER_GAME_HOUR;
  const block = Math.floor(hours / BLOCK_HOURS);
  const into = hours - block * BLOCK_HOURS;
  const cur = weatherOfBlock(seed, block), prev = weatherOfBlock(seed, block - 1);
  const k = THREE.MathUtils.smoothstep(into, 0, 1);
  return {
    kind: k > 0.5 ? cur : prev,
    cover: COVER[prev] + (COVER[cur] - COVER[prev]) * k,
    rain: RAIN[prev] + (RAIN[cur] - RAIN[prev]) * k,
  };
}

/** 3.7 bulut gölgelendiricileri: katmanlı (dilimli) hacim bulutu + aynı gürültüden yer gölgesi */
const CLOUD_VS = /* glsl */ `
attribute float aH;
varying vec3 vW; varying float vH;
void main(){
  vH = aH;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const CLOUD_FS = /* glsl */ `
uniform sampler2D uNoise; uniform vec2 uOff; uniform float uCover; uniform float uOpacity; uniform float uLayers;
uniform vec3 uLit; uniform vec3 uShade; uniform vec2 uCenter; uniform float uRadius; uniform vec2 uSun;
varying vec3 vW; varying float vH;
float dens(vec2 p, float h){
  float n = texture2D(uNoise, p).r * 0.62 + texture2D(uNoise, p * 2.7 + vec2(h * 0.13, h * 0.07)).r * 0.28 + texture2D(uNoise, p * 6.1 - h * 0.2).r * 0.10;
  float t = mix(0.66, 0.36, uCover);
  // küme profili: düz taban, yuvarlak tepe (üst dilimlerde daha yoğun gürültü gerekir)
  return n - t - 0.2 * h * h - 0.05 * (1.0 - h);
}
void main(){
  float edge = 1.0 - smoothstep(uRadius * 0.62, uRadius, distance(vW.xz, uCenter));
  if (edge <= 0.0) discard;
  vec2 p = vW.xz * 0.018 + uOff;
  // erken çıkış: yalnız ilk oktav bile eşiğin çok altındaysa (bulutsuz gökyüzü) diğer okumalar yapılmaz
  float t0 = mix(0.66, 0.36, uCover);
  if (texture2D(uNoise, p).r * 0.62 + 0.38 < t0 + 0.2 * vH * vH) discard;
  float d = dens(p, vH);
  float a = smoothstep(0.0, 0.16, d);
  if (a < 0.003) discard;
  // güneşe doğru yoğunluk: kendi gölgesi (alt ve gölgede kalan taraf koyu), kenarlar ışık geçirir
  float toward = dens(p + uSun * 0.035, min(1.0, vH + 0.25));
  float shade = clamp(1.0 - smoothstep(0.0, 0.22, toward) * 0.55, 0.35, 1.0);
  float rim = 1.0 - smoothstep(0.0, 0.12, d);
  vec3 col = mix(uShade, uLit, clamp(0.35 + 0.65 * vH, 0.0, 1.0) * shade + rim * 0.25);
  gl_FragColor = vec4(col, a * uOpacity * edge * (2.6 / uLayers));
}`;
const SHADOW_FS = /* glsl */ `
uniform sampler2D uNoise; uniform vec2 uOff; uniform float uCover; uniform float uOpacity; uniform vec2 uCenter; uniform float uRadius; uniform vec2 uShift;
varying vec3 vW; varying float vH;
void main(){
  vec2 p = (vW.xz + uShift) * 0.018 + uOff;
  float n = texture2D(uNoise, p).r * 0.62 + texture2D(uNoise, p * 2.7 + vec2(0.04, 0.02)).r * 0.28 + texture2D(uNoise, p * 6.1 - 0.06).r * 0.10;
  float t = mix(0.66, 0.36, uCover);
  float a = smoothstep(0.0, 0.2, n - t - 0.05);
  float edge = 1.0 - smoothstep(uRadius * 0.62, uRadius, distance(vW.xz, uCenter));
  if (a * edge < 0.003) discard;
  gl_FragColor = vec4(0.04, 0.08, 0.11, a * uOpacity * edge);
}`;

/** Döşenebilir fbm gürültü dokusu (bir kez, CPU'da). Periyodik değer gürültüsü: kenarlarda dikiş yok. */
let NOISE: THREE.DataTexture | null = null;
function noiseTexture() {
  if (NOISE) return NOISE;
  const S = 256, data = new Uint8Array(S * S * 4);
  const lattice = (P: number, seed: number) => { const g = new Float32Array(P * P); for (let i = 0; i < g.length; i++) g[i] = hash(seed, i); return g; };
  const octs = [[4, 0.5], [8, 0.26], [16, 0.14], [32, 0.1]] as const;
  const grids = octs.map(([P], k) => lattice(P, 911 + k * 37));
  const sm = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0;
    octs.forEach(([P, amp], k) => {
      const fx = (x / S) * P, fy = (y / S) * P, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy);
      const g = grids[k], at = (i: number, j: number) => g[((j % P) + P) % P * P + ((i % P) + P) % P];
      v += amp * ((at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty);
    });
    const o = (y * S + x) * 4, c = Math.max(0, Math.min(255, Math.round(v * 255)));
    data[o] = data[o + 1] = data[o + 2] = c; data[o + 3] = 255;
  }
  NOISE = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  NOISE.wrapS = NOISE.wrapT = THREE.RepeatWrapping;
  NOISE.magFilter = THREE.LinearFilter; NOISE.minFilter = THREE.LinearMipmapLinearFilter; NOISE.generateMipmaps = true;
  NOISE.needsUpdate = true;
  return NOISE;
}

export class WeatherView {
  root = new THREE.Group();
  kind: WeatherKind = 'clear';
  cover = 0.15;
  rain = 0;
  /** Yalnızca test/ekran görüntüsü kancası (?debug=1): belirli bir havayı göstermek için; oyun mantığını etkilemez. */
  forced: { kind: ReturnType<typeof weatherAt>['kind']; cover: number; rain: number } | null = null;
  /**
   * 3.7 bulutlar (CS2'deki alçak sis bulutları gibi): yatay dilimlerden oluşan hacimli bulut katmanı. Her dilim aynı
   * döşenebilir gürültüyü yüksekliğe göre biraz kaydırarak okur → yumuşak, kabarık, yoğunluğu değişen kümeler; güneşe
   * bakan yüz aydınlık, alt ve iç taraf gölgeli, kenarlar ışık geçirir. Yerde aynı gürültüden gölge kayar.
   * - Gürültü dünya koordinatında: bulutlar kamerayla kaymaz, tek yönde (rüzgâr) yavaşça ilerler; kamera çevresinde
   *   yuvarlak bir alanda çizilir, kenarda yumuşakça kaybolur (sarma/zıplama yok).
   * - Bulut katmanının kendisi uzak görünümde belirir (oyun yakınlığında şehrin üstünü kapatmaz); gölgeleri de yalnız o
   *   zaman ve hafif düşer (3.35.1: en çok ~%14; bulutsuz gölge "kararma" gibi görünüyordu).
   * - Duraklatınca durur, "Hareketi azalt"ta kaymaz, hava efektleri kapalıyken hiç çizilmez; gece koyulaşır.
   * - Çizim: 1 örnekli bulut ağı (kaliteye göre 5/7/10 dilim) + 1 gölge düzlemi = 2 çizim çağrısı. Gürültü dokudan okunur
   *   (köşe başına gürültü hesabı yok), telefon için ucuz.
   */
  private cloudMesh: THREE.InstancedMesh;
  private shadowMesh: THREE.Mesh;
  private cloudMat: THREE.ShaderMaterial;
  private shadowMat: THREE.ShaderMaterial;
  private layers: number;
  private cloudsVisible = false;
  private shadowsVisible = false;
  private drift = 0;
  /** Rüzgâr yönü (birim; kuzeybatıdan güneydoğuya) — tek yön */
  readonly wind = new THREE.Vector2(0.86, 0.5);
  /** Rüzgâr hızı: gürültü uzayında sn başına (1× hızda ≈ 0,3 dünya birimi/sn) */
  static readonly WIND_SPEED = 0.0055;
  /** Bulut alanının yarıçapı (dünya birimi; kamera hedefinin çevresi) */
  static readonly AREA = 80;
  /** Bulut gölgelerinin yüksekliği: binaların üstünde (dik açılı kamerada gölge gibi okunur) */
  static readonly SHADOW_Y = 7.5;
  /** Bulut katmanının tabanı ve kalınlığı */
  static readonly BASE_Y = 11;
  static readonly THICK = 4.5;
  /** Bulutların göründüğü ekran kısa kenar yarı boyu aralığı (dünya birimi; kamera yakınlığı 5…20, varsayılan 13) */
  static readonly SHOW_FROM = 14.5;
  static readonly SHOW_FULL = 19;
  private rainLines: THREE.LineSegments | null = null;
  private rainPos: Float32Array | null = null;
  private seedOff: THREE.Vector2;

  constructor(_size: number, seed: number, rainDrops: number, layers = 7) {
    this.layers = Math.max(3, Math.min(12, layers));
    this.seedOff = new THREE.Vector2(hash(seed, 1), hash(seed, 2));
    const noise = noiseTexture();
    const common = {
      uNoise: { value: noise }, uOff: { value: new THREE.Vector2() }, uCover: { value: 0.5 }, uOpacity: { value: 0 },
      uCenter: { value: new THREE.Vector2() }, uRadius: { value: WeatherView.AREA },
    };
    this.cloudMat = new THREE.ShaderMaterial({
      vertexShader: CLOUD_VS, fragmentShader: CLOUD_FS, transparent: true, depthWrite: false, fog: false,
      uniforms: { ...common, uLayers: { value: this.layers }, uLit: { value: new THREE.Color(0xffffff) }, uShade: { value: new THREE.Color(0x9aa6b4) }, uSun: { value: new THREE.Vector2(-0.6, 0.8) } },
    });
    this.shadowMat = new THREE.ShaderMaterial({
      vertexShader: CLOUD_VS, fragmentShader: SHADOW_FS, transparent: true, depthWrite: false, fog: false,
      uniforms: { ...THREE.UniformsUtils.clone(common), uNoise: { value: noise }, uShift: { value: new THREE.Vector2(1.6, -1.0) } },
    });
    const plane = new THREE.PlaneGeometry(WeatherView.AREA * 2, WeatherView.AREA * 2);
    plane.rotateX(-Math.PI / 2);
    const cg = plane.clone();
    const hAttr = new THREE.InstancedBufferAttribute(new Float32Array(this.layers), 1);
    for (let i = 0; i < this.layers; i++) hAttr.setX(i, i / (this.layers - 1));
    cg.setAttribute('aH', hAttr);
    this.cloudMesh = new THREE.InstancedMesh(cg, this.cloudMat, this.layers);
    const m = new THREE.Matrix4();
    for (let i = 0; i < this.layers; i++) this.cloudMesh.setMatrixAt(i, m.makeTranslation(0, WeatherView.BASE_Y + (i / (this.layers - 1)) * WeatherView.THICK, 0));
    this.cloudMesh.frustumCulled = false; this.cloudMesh.renderOrder = 9; this.cloudMesh.name = 'clouds';
    const sg = plane.clone();
    sg.setAttribute('aH', new THREE.BufferAttribute(new Float32Array(sg.getAttribute('position').count), 1));
    this.shadowMesh = new THREE.Mesh(sg, this.shadowMat);
    // gölge düzlemi örnekli değil: köşe gölgelendiricisindeki instanceMatrix için birim matris tanımı
    this.shadowMat.vertexShader = CLOUD_VS.replace('instanceMatrix * ', '');
    this.shadowMesh.position.y = WeatherView.SHADOW_Y;
    this.shadowMesh.frustumCulled = false; this.shadowMesh.renderOrder = 7; this.shadowMesh.name = 'cloud-shadows';
    plane.dispose();
    this.root.add(this.shadowMesh, this.cloudMesh);
    if (rainDrops > 0) {
      this.rainPos = new Float32Array(rainDrops * 6);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
      this.rainLines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xcfe0f0, transparent: true, opacity: 0, depthWrite: false }));
      this.rainLines.frustumCulled = false;
      this.rainLines.renderOrder = 9;
      for (let i = 0; i < rainDrops; i++) this.seedDrop(i, 0, 0, 20, true);
      this.root.add(this.rainLines);
    }
    this.root.traverse((o) => { o.castShadow = false; o.receiveShadow = false; o.raycast = () => undefined; });
  }

  private seedDrop(i: number, cx: number, cz: number, R: number, anyHeight = false) {
    const p = this.rainPos!;
    const x = cx + (Math.random() - 0.5) * R * 2, z = cz + (Math.random() - 0.5) * R * 2;
    const y = anyHeight ? Math.random() * 14 : 12 + Math.random() * 4;
    p.set([x, y, z, x + 0.14, y + 0.9, z + 0.06], i * 6);
  }

  /**
   * Her kare: hava değerleri (oyun saatinden), bulut kayması ve görünürlüğü, yağmur.
   * - enabled=false (oyuncu hava efektlerini kapattı): bulutlar ve yağmur tamamen gizlenir, açık hava ışığı.
   * - still: YALNIZCA "hareketi azalt" tercihi — bulut kaymaz, yağmur çizgisi yok (gökyüzü/ışık değişimi sürer).
   * - lowFx: düşük efekt — bulutlar yavaş kaymaya devam eder, yağmur çizgisi yok.
   * - running=false (duraklatma, arka plan): bulut ve yağmur donar.
   * building: inşa modunda bulutlar çok silik. night: 0 gündüz … 1 gece (bulut rengi).
   */
  update(dt: number, seed: number, simTime: number, target: THREE.Vector3, zoom: number, opts: { enabled: boolean; still: boolean; lowFx?: boolean; building: boolean; running: boolean; night?: number }, camera?: THREE.Camera) {
    if (!opts.enabled) {
      this.kind = 'clear'; this.cover = 0; this.rain = 0;
      this.cloudMat.uniforms.uOpacity.value = 0; this.shadowMat.uniforms.uOpacity.value = 0;
      this.cloudsVisible = this.shadowsVisible = false;
      this.cloudMesh.visible = this.shadowMesh.visible = false;
      if (this.rainLines) this.rainLines.visible = false;
      this.root.visible = false;
      return;
    }
    this.root.visible = true;
    const w = this.forced ?? weatherAt(seed, simTime);
    this.kind = w.kind;
    this.cover = w.cover;
    this.rain = w.rain;
    const oc = camera as THREE.OrthographicCamera | undefined;
    // ekranın KISA kenarının yerdeki yarı boyu (yatay telefonda yükseklik = kamera yakınlığı). Bulut katmanı yalnız
    // en uzak görünüme yakınken belirir (CS2 gibi): varsayılan oyun yakınlığında (13) şehrin üstü açık kalır.
    const hw = oc && oc.isOrthographicCamera ? Math.min(oc.right - oc.left, oc.top - oc.bottom) / 2 / (oc.zoom || 1) : zoom;
    const zf = THREE.MathUtils.smoothstep(hw, WeatherView.SHOW_FROM, WeatherView.SHOW_FULL);
    const op = (opts.building ? 0.15 : 1) * (0.6 + 0.4 * w.cover) * zf;
    const k = Math.min(1, dt * 3);
    const cu = this.cloudMat.uniforms, su = this.shadowMat.uniforms;
    cu.uOpacity.value += (op - cu.uOpacity.value) * k;
    // 3.35.1: gölge yalnız bulutun kendisi görünürken düşer (önceden her yakınlıkta %8–24 idi; dikey ekranda bulut
    // katmanı hiç görünmediği için gölgeler sebepsiz koyu leke gibi duruyordu — telefonda gözlendi). En çok ~%14.
    const sh = (0.05 + 0.09 * w.cover) * zf * (opts.building ? 0.5 : 1);
    su.uOpacity.value += (sh - su.uOpacity.value) * k;
    // açık havada da birkaç küme olsun (örtü en az 0,32)
    const cover = Math.max(0.32, w.cover);
    cu.uCover.value = su.uCover.value = cover;
    const night = Math.max(0, Math.min(1, opts.night ?? 0)), storm = w.rain;
    (cu.uLit.value as THREE.Color).setRGB(1, 0.99, 0.97).lerp(T.setRGB(0.78, 0.8, 0.84), storm * 0.6).lerp(T.setRGB(0.32, 0.36, 0.48), night);
    (cu.uShade.value as THREE.Color).setRGB(0.6, 0.66, 0.74).lerp(T.setRGB(0.45, 0.48, 0.54), storm * 0.7).lerp(T.setRGB(0.12, 0.15, 0.24), night);
    if (!opts.still && opts.running) this.drift += dt * (opts.lowFx ? 0.6 : 1);
    const off = this.wind.clone().multiplyScalar(-this.drift * WeatherView.WIND_SPEED).add(this.seedOff);
    (cu.uOff.value as THREE.Vector2).copy(off); (su.uOff.value as THREE.Vector2).copy(off);
    (cu.uCenter.value as THREE.Vector2).set(target.x, target.z); (su.uCenter.value as THREE.Vector2).set(target.x, target.z);
    this.cloudMesh.position.set(target.x, 0, target.z);
    this.shadowMesh.position.set(target.x, WeatherView.SHADOW_Y, target.z);
    this.cloudsVisible = cu.uOpacity.value > 0.01;
    this.shadowsVisible = su.uOpacity.value > 0.005;
    this.cloudMesh.visible = this.cloudsVisible;
    this.shadowMesh.visible = this.shadowsVisible;
    if (this.rainLines && this.rainPos) {
      const show = w.rain > 0.05 && !opts.still && !opts.lowFx;
      const m = this.rainLines.material as THREE.LineBasicMaterial;
      m.opacity = show ? 0.6 * w.rain * (opts.building ? 0.5 : 1) : 0;
      this.rainLines.visible = show;
      if (show && opts.running) {
        const R = Math.max(10, zoom * 1.6);
        const p = this.rainPos;
        const n = p.length / 6;
        const fall = 22 * dt;
        for (let i = 0; i < n; i++) {
          const o = i * 6;
          p[o + 1] -= fall; p[o + 4] -= fall;
          p[o] += fall * 0.12; p[o + 3] += fall * 0.12;
          if (p[o + 1] < 0 || Math.abs(p[o] - target.x) > R || Math.abs(p[o + 2] - target.z) > R) this.seedDrop(i, target.x, target.z, R);
        }
        (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }
    }
  }

  dispose() {
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
    this.cloudMat.dispose(); this.shadowMat.dispose();
    (this.rainLines?.material as THREE.Material | undefined)?.dispose();
  }
  /** Test/rapor: bulut katmanı durumu (opaklık, gölge, kayma, rüzgâr yönünde gürültü kayması) */
  cloudState() {
    const off = this.cloudMat.uniforms.uOff.value as THREE.Vector2;
    const st = { visible: this.cloudsVisible, shadow: this.shadowsVisible };
    return {
      drift: this.drift, opacity: this.cloudMat.uniforms.uOpacity.value as number, shadow: this.shadowMat.uniforms.uOpacity.value as number,
      layers: this.layers, offset: { x: off.x, y: off.y }, wind: { x: this.wind.x, y: this.wind.y },
      clouds: Array.from({ length: this.layers }, () => ({ ...st })),
    };
  }
}

const T = new THREE.Color();
