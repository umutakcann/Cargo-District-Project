import * as THREE from 'three';
import { addCaustics } from './caustics';
import { applyLakeWater } from './lakeWater';
import { applySeaShader, seaUniforms, type SeaUniforms } from './seaShader';

/**
 * v2.0 su türleri (yalnızca görsel). Oyunda gerçekten bulunan dört su alanı için ayrı malzeme ve hareket:
 *  - deniz  : liman bölgesinin doğusundaki açık deniz — sığdan derine renk geçişi, hafif dalga, kıyı köpüğü
 *  - kanal  : şehrin doğusundaki kanal/nehir — yönlü (kuzeyden güneye) kontrollü akış çizgileri
 *  - göl    : parklardaki göletler — sakin yüzey, çok yavaş küçük dalgalanma, kıyı bitkileri
 *  - havuz  : arka bahçe havuzları — belirgin kenar, basamak, karo taban, hafif parıltı
 * Pahalı yansıma yok: gece yalnızca ölçülü sıcak ışık parıltıları ve hafif yüzey aydınlığı. Düşük kalitede de kıyı,
 * derinlik rengi ve temel doku hareketi korunur. Azaltılmış harekette yüzeyler sabit; duraklatmada donar.
 */

function canvasTex(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, repeat = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Kanal: koyu turkuaz zemin üzerinde akış yönünde (dokunun v ekseni) uzun ince çizgiler. */
function flowTexture() {
  return canvasTex(64, 128, (x) => {
    const depth = x.createLinearGradient(0, 0, 64, 0);
    depth.addColorStop(0, '#67bdb7'); depth.addColorStop(0.22, '#398f9d');
    depth.addColorStop(0.65, '#2d718f'); depth.addColorStop(1, '#67bdb7');
    x.fillStyle = depth;
    x.fillRect(0, 0, 64, 128);
    for (let i = 0; i < 14; i++) {
      const px = (i * 37) % 64, py = (i * 53) % 128, len = 18 + ((i * 7) % 20);
      x.strokeStyle = i % 3 ? 'rgba(170,215,235,0.18)' : 'rgba(230,245,250,0.25)';
      x.lineWidth = 1.5;
      x.beginPath();
      x.moveTo(px, py);
      x.quadraticCurveTo(px + 2, py + len / 2, px, py + len);
      x.stroke();
    }
  });
}
/** Göl: çok seyrek, yumuşak halka dalgacıkları. */
function pondTexture() {
  return canvasTex(64, 64, (x) => {
    x.fillStyle = '#4f9fc8';
    x.fillRect(0, 0, 64, 64);
    x.strokeStyle = 'rgba(200,232,245,0.45)';
    x.lineWidth = 1.2;
    for (const [cx, cy, r] of [[18, 20, 7], [44, 40, 9], [30, 54, 5]]) {
      x.beginPath();
      x.ellipse(cx, cy, r, r * 0.6, 0, 0, Math.PI * 2);
      x.stroke();
    }
  });
}
/** Havuz: açık turkuaz karo tabanı (ızgara çizgileri). */
function poolTexture() {
  return canvasTex(32, 32, (x) => {
    x.fillStyle = '#5fd0e8';
    x.fillRect(0, 0, 32, 32);
    x.strokeStyle = 'rgba(255,255,255,0.45)';
    x.lineWidth = 1;
    for (let i = 0; i <= 32; i += 8) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 32); x.stroke();
      x.beginPath(); x.moveTo(0, i); x.lineTo(32, i); x.stroke();
    }
  });
}
/** Deniz: u ekseninde sığ (turkuaz) → derin (lacivert) renk geçişi; üstüne ince dalga çizgileri. */
function seaTexture() {
  return canvasTex(256, 64, (x) => {
    const g = x.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, '#7fd3d8');
    g.addColorStop(0.12, '#4fb6cf');
    g.addColorStop(0.45, '#2f86b8');
    g.addColorStop(1, '#1d5a8f');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 64);
    x.strokeStyle = 'rgba(220,240,250,0.35)';
    x.lineWidth = 1;
    for (let r = 0; r < 6; r++) {
      x.beginPath();
      for (let i = 0; i <= 256; i += 8) {
        const y = 6 + r * 10 + Math.sin(i / 18 + r) * 2;
        if (i === 0) x.moveTo(i, y); else x.lineTo(i, y);
      }
      x.stroke();
    }
  }, false);
}
/** Deniz yüzeyi dalga katmanı (döşenebilir, hareket eder). */
function waveTexture() {
  return canvasTex(64, 64, (x) => {
    x.clearRect(0, 0, 64, 64);
    x.strokeStyle = 'rgba(235,248,255,0.5)';
    x.lineWidth = 1.4;
    for (let r = 0; r < 4; r++) {
      x.beginPath();
      for (let i = 0; i <= 64; i += 4) {
        const y = 8 + r * 16 + Math.sin((i / 64) * Math.PI * 2 + r) * 2.5;
        if (i === 0) x.moveTo(i, y); else x.lineTo(i, y);
      }
      x.stroke();
    }
  });
}

/** 3.15: deniz/nehir hareket hızı çarpanı (1 = 3.14). */
export const WATER_TIME_SCALE = 2.4;

const WAVE_GLSL=`uniform float cdWaveTime;
      float cdHeight(vec2 p){float shore=smoothstep(-13.0,-10.5,p.x);
        return shore*(0.10+0.065*sin(p.x*1.15+p.y*.27-cdWaveTime*1.35)+0.03*sin(p.y*1.8-p.x*.35+cdWaveTime*.95));}
    `;
export class WaterSet {
  canal: THREE.MeshStandardMaterial;
  pond: THREE.MeshStandardMaterial;
  pondDepth: THREE.MeshStandardMaterial;
  pool: THREE.MeshStandardMaterial;
  sea: THREE.MeshStandardMaterial;
  seaWaves: THREE.MeshBasicMaterial;
  foam: THREE.MeshBasicMaterial;
  glint: THREE.MeshBasicMaterial;
  private all: THREE.MeshStandardMaterial[];
  readonly waveTime={value:0};
  /** 2.9: açık deniz gölgelendirici değişkenleri (kıyı çizgisi, kayalar, güneş yönü) — worldRenderer/renderer doldurur */
  readonly seaU: SeaUniforms = seaUniforms();

  constructor() {
    this.canal = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.05, map: flowTexture(), emissive: 0x0a2230 });
    this.canal.map!.repeat.set(1, 0.5);
    this.pond = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.05, map: pondTexture(), emissive: 0x0b2a3a });
    this.pondDepth = this.pond.clone();
    this.pondDepth.vertexColors = true;
    this.pondDepth.emissive.setHex(0x031013);
    this.pool = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, metalness: 0.05, map: poolTexture(), emissive: 0x0c3440 });
    this.pool.map!.repeat.set(2, 2);
    this.sea = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.05, map: seaTexture(), emissive: 0x08202e });
    const wt = waveTexture();
    wt.repeat.set(10, 18);
    this.seaWaves = new THREE.MeshBasicMaterial({ map: wt, transparent: true, opacity: 0.5, depthWrite: false });
    // Both layers share the same height field. The opaque water is no longer a flat board.
    // 2.8: dalga çukuru hiçbir zaman zemin düzleminin (y -0.01) altına inmez. Önceki ±0.205 genlik deniz yüzeyini
    // çukurlarda zeminin altına indiriyor, kıyıya yakın açık denizde yeşil zemin dönemsel olarak suyun üstünde görünüyordu
    // (tests/e2e/water_motion.py kare kırpımlarında yakalandı). Yeni aralık shore*[0.005, 0.195]: daha ölçülü, kesişmesiz.
    for(const material of [this.sea,this.seaWaves]) this.waveify(material);
    this.sea.roughness=.24;this.sea.metalness=.12;
    this.seaWaves.opacity=.25;
    this.foam = new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.5, depthWrite: false });
    this.glint = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0, depthWrite: false });
    this.all = [this.canal, this.pond, this.pondDepth, this.pool, this.sea];
    // 2.9: açık denizde havuz benzeri ışık ağı (caustics) yerine analitik dalga/derinlik/köpük/parıltı gölgelendiricisi
    applySeaShader(this.sea, this.waveTime, this.seaU);
    this.sea.roughness = .62; this.sea.metalness = 0; this.sea.map = null; // geniş standart parlama yerine dar, dalgaya bağlı parıltı (seaShader)
    addCaustics(this.pool, this.waveTime, 5.0, .56, .38);
    // 3.11 nehir/kanal: çizgili akış dokusu yerine Unity'deki hareketli turkuaz su (kullanıcının göl suyu fikri)
    this.canal.map = null; this.canal.color.setHex(0xffffff); this.canal.emissive.setHex(0x05202a); this.canal.roughness = .22;
    applyLakeWater(this.canal, this.waveTime, { scale: 1.6, flow: [0, .7], speed: 1, shallow: [.10, .58, .60], deep: [.02, .26, .40], strength: .55 });
    addCaustics(this.pond, this.waveTime, 3.0, .28, .30);
    addCaustics(this.pondDepth, this.waveTime, 3.0, .24, .30);
  }

  private waveify(material: THREE.Material) {
    material.onBeforeCompile=shader=>{
      shader.uniforms.cdWaveTime=this.waveTime;
      shader.vertexShader=WAVE_GLSL+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.z += cdHeight(position.xy);');
      shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        float dx=(cdHeight(position.xy+vec2(.03,0.))-cdHeight(position.xy-vec2(.03,0.)))/.06;
        float dy=(cdHeight(position.xy+vec2(0.,.03))-cdHeight(position.xy-vec2(0.,.03)))/.06;
        objectNormal=normalize(vec3(-dx,-dy,1.));`);
    };
    material.customProgramCacheKey=()=> 'cargo-ocean-v23-'+material.type;
  }
  /** 3.24: ikinci (aynalı) kıyı için kendi kıyı değişkenleriyle aynı deniz malzemesi. Saat ve gece ortaktır. */
  private extraSeaU: SeaUniforms[] = [];
  makeSea(u: SeaUniforms) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.05, emissive: 0x08202e });
    this.waveify(m);
    applySeaShader(m, this.waveTime, u);
    m.roughness = .62; m.metalness = 0;
    this.all.push(m);
    this.extraSeaU.push(u);
    return m;
  }

  /**
   * Kare güncellemesi. t: duraklatmada duran ortam saati. night: 0..1. still: azaltılmış hareket.
   * Yüzeyde titreşim yok: parlaklık sabit tutulur, yalnızca doku yavaşça kayar.
   */
  update(t: number, night: number, still: boolean) {
    if (!still) {
      // 3.15: su hareketi görünür olsun diye gölgelendirici saati hızlandırıldı (yalnız görsel; simülasyon etkilenmez, ölçüm: tests/e2e/water_motion)
      this.waveTime.value=t*WATER_TIME_SCALE;
      if (this.canal.map) this.canal.map.offset.y = (-t * 0.06) % 1; // kuzeyden güneye akış
      this.pond.map!.offset.set((t * 0.004) % 1, (t * 0.003) % 1);
      // Pool tiles stay fixed. Only the light pattern above them moves.
      this.seaWaves.map!.offset.set((t * 0.012) % 1, (Math.sin(t * 0.3) * 0.04) % 1);
    }
    // gece: hafif sıcak yüzey aydınlığı ve lamba parıltıları (ölçülü)
    this.seaU.cdNight.value = night;
    for (const u of this.extraSeaU) u.cdNight.value = night;
    const e = 1 + night * 0.35;
    for (const m of this.all) m.emissiveIntensity = e;
    this.glint.opacity = night * 0.5;
    this.foam.opacity = 0.42 + (still ? 0 : 0.06 * Math.sin(t * 0.9));
  }
}

/**
 * Yağmurda su yüzeyinde sınırlı halka dalgacıkları: yalnızca görünür alandaki su noktalarında, en çok N halka.
 * Azaltılmış harekette veya duraklatmada yeni halka oluşmaz.
 */
export class RainRipples {
  root = new THREE.Group();
  private rings: { m: THREE.Mesh; age: number }[] = [];
  private spots: THREE.Vector3[] = [];
  constructor(max: number) {
    const geo = new THREE.RingGeometry(0.06, 0.09, 16);
    for (let i = 0; i < max; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      m.renderOrder = 3;
      this.root.add(m);
      this.rings.push({ m, age: 99 });
    }
    this.root.traverse((o) => { o.raycast = () => undefined; });
  }
  setSpots(spots: THREE.Vector3[]) { this.spots = spots; }
  update(dt: number, rain: number, onScreen: (x: number, z: number) => boolean, live: boolean) {
    for (const r of this.rings) {
      if (r.age < 1.2 && live) r.age += dt;
      const k = r.age / 1.2;
      r.m.visible = k < 1;
      if (!r.m.visible) continue;
      r.m.scale.setScalar(1 + k * 3);
      (r.m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k);
    }
    if (!live || rain < 0.2 || !this.spots.length) return;
    const want = rain * 14 * dt;
    for (let n = 0; n < 3 && Math.random() < want; n++) {
      const free = this.rings.find((r) => r.age >= 1.2);
      if (!free) return;
      const s = this.spots[Math.floor(Math.random() * this.spots.length)];
      const x = s.x + (Math.random() - 0.5) * 0.8, z = s.z + (Math.random() - 0.5) * 0.8;
      if (!onScreen(x, z)) continue;
      free.m.position.set(x, s.y + 0.012, z);
      free.age = 0;
    }
  }
}

let _set: WaterSet | null = null;
/** Paylaşılan su malzemeleri (ilk kullanımda kurulur; tüm dünya ve bina modelleri aynı malzemeyi kullanır). */
export function waterSet() {
  return (_set ??= new WaterSet());
}
