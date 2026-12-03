import { LAKE_GLSL } from './lakeWater';
import * as THREE from 'three';
import { glslCoast, SEA_LEVEL } from './coast';

/**
 * 2.9 açık deniz yüzeyi (yalnız görsel, tamamen analitik: doku indirmez, kare başına doku yüklemez).
 * - Ana dalgalar: farklı yön/dalga boyu/hızda 4 bileşen; küçük dalgacıklar: 2 yüksek frekans bileşen (yalnız normal).
 *   Toplam yükseklik fonksiyonunun analitik türevi piksel normalini bozar → güneş parıltısı ve yansıma dalgayla değişir.
 * - Renk: kıyıya uzaklıkla sığ turkuaz → orta mavi → derin lacivert; geniş ölçekli düşük frekanslı ton değişimi
 *   (tekrar deseni görünmesin diye periyotlar birbirinin katı değil).
 * - Köpük: rıhtım/kıyı çizgisine yaklaşan dalga cepheleri oluşup dağılır; kayaların çevresinde halka köpük.
 *   Açık denizde çok seyrek, dalga tepesine bağlı hafif beyazlık (fırtına değil).
 * - Güneş parıltısı: bozulmuş normal ile güneş yönünün yansıması (dar, keskin) — dalga hareketiyle yer değiştirir.
 * Saat: ortam saati (duraklatmada durur, azaltılmış harekette dondurulur) — WaterSet.waveTime.
 */
export interface SeaUniforms {
  /** rıhtım çizgisi x (3.4'ten önceki düz kıyı; ses/test uyumu için korunur, cdQuay.x ile aynı) */
  cdShoreX: { value: number };
  /** 3.4 doğal kıyı: rıhtım x, rıhtımın z başlangıcı ve bitişi (coast.ts kıyı eğrisi) */
  cdQuay: { value: THREE.Vector3 };
  cdRocks: { value: THREE.Vector3[] };
  cdRockCount: { value: number };
  cdSunDir: { value: THREE.Vector3 };
  cdNight: { value: number };
  /** 3.24 aynalı kıyı: (eksen, işaret). Doğu kıyısı (0, 1) = birim dönüşüm; batı kıyısı (P, -1): kıyı hesabı x' = P - x */
  cdMirror: { value: THREE.Vector2 };
}
export const MAX_ROCKS = 32;

export function seaUniforms(): SeaUniforms {
  return {
    cdShoreX: { value: 0 },
    cdQuay: { value: new THREE.Vector3(0, 0, 0) },
    cdRocks: { value: Array.from({ length: MAX_ROCKS }, () => new THREE.Vector3(0, -1000, 0)) },
    cdRockCount: { value: 0 },
    cdSunDir: { value: new THREE.Vector3(-0.35, 0.85, 0.4).normalize() },
    cdNight: { value: 0 },
    cdMirror: { value: new THREE.Vector2(0, 1) },
  };
}

/** Dalga yükseklik fonksiyonu (GLSL ve testte aynı katsayılar). Dönüş: yükseklik (birimsiz), dx, dz türevleri */
export const SEA_WAVES = [
  // yön (x,z), dalga sayısı k, hız (açısal), genlik
  { d: [0.94, 0.34], k: 0.55, w: 0.42, a: 1.0 },
  { d: [0.24, 0.97], k: 0.83, w: 0.57, a: 0.62 },
  { d: [-0.62, 0.78], k: 1.61, w: 0.93, a: 0.34 },
  { d: [0.71, -0.7], k: 2.47, w: 1.27, a: 0.21 },
];
export const SEA_RIPPLES = [
  { d: [0.36, -0.93], k: 5.3, w: 2.1, a: 0.07 },
  { d: [-0.88, -0.47], k: 7.3, w: 2.9, a: 0.05 },
];
export function seaHeight(x: number, z: number, t: number) {
  let h = 0, dx = 0, dz = 0;
  for (const s of [...SEA_WAVES, ...SEA_RIPPLES]) {
    const ph = s.k * (s.d[0] * x + s.d[1] * z) - s.w * t;
    h += s.a * Math.sin(ph);
    const c = s.a * s.k * Math.cos(ph);
    dx += c * s.d[0]; dz += c * s.d[1];
  }
  return { h, dx, dz };
}

const glslWaves = (list: typeof SEA_WAVES) => list.map((s) =>
  `{ float ph=${s.k.toFixed(3)}*dot(p,vec2(${s.d[0].toFixed(3)},${s.d[1].toFixed(3)}))-${s.w.toFixed(3)}*t; h+=${s.a.toFixed(3)}*sin(ph); g+=${(s.a * s.k).toFixed(4)}*cos(ph)*vec2(${s.d[0].toFixed(3)},${s.d[1].toFixed(3)}); }`).join('\n');

export function applySeaShader(material: THREE.MeshStandardMaterial, clock: { value: number }, u: SeaUniforms) {
  const previous = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, u, { cdSeaTime: clock });
    // 3.4: yüzey zamanla kabarır/çekilir (kumsalda su çizgisi ileri geri gider). Düzlem x ekseninde döndürülmüş
    // olduğundan yerel z dünya y'sidir; kabarma dünya z'sine ve zamana bağlıdır.
    shader.vertexShader = `varying vec3 cdSeaW; uniform float cdSeaTime; uniform vec3 cdQuay; uniform vec2 cdMirror;\n${glslCoast()}\n` + shader.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 cdW0 = modelMatrix * vec4(transformed, 1.0); transformed.z += cdSwash(cdW0.z, cdSeaTime); }`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      cdSeaW = (modelMatrix * vec4(transformed, 1.0)).xyz; cdSeaW.x = cdMirror.x + cdMirror.y * cdSeaW.x;`);
    shader.fragmentShader = `varying vec3 cdSeaW;
      uniform float cdSeaTime; uniform float cdShoreX; uniform vec3 cdQuay; uniform vec3 cdRocks[${MAX_ROCKS}]; uniform int cdRockCount; uniform vec3 cdSunDir; uniform float cdNight; uniform vec2 cdMirror;
      // ana dalgalar (yükseklik + eğim)
      void cdMain(vec2 p, float t, out float h, out vec2 g){ h=0.0; g=vec2(0.0);
        ${glslWaves(SEA_WAVES)}
      }
      // küçük dalgacıklar (yalnız eğim)
      void cdRip(vec2 p, float t, inout float h, inout vec2 g){
        ${glslWaves(SEA_RIPPLES)}
      }
      ${glslCoast()}
      ${LAKE_GLSL}
      float cdHash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float cdNoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(cdHash(i),cdHash(i+vec2(1,0)),f.x), mix(cdHash(i+vec2(0,1)),cdHash(i+vec2(1,1)),f.x), f.y); }
    ` + shader.fragmentShader;
    // renk: derinlik geçişi + geniş ton değişimi + köpük
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 cdP = cdSeaW.xz; float cdT = cdSeaTime;
      float cdH; vec2 cdG; cdMain(cdP, cdT, cdH, cdG);
      float cdSx = cdShore(cdP.y), cdB = cdShoreBlend(cdP.y);
      // kara tarafı: rıhtım boyunca duvarın hemen önü, kumsalda kuru kum sırtının ötesi çizilmez
      if (cdSeaW.x < cdSx - mix(0.04, 0.95, cdB)) discard;
      float cdD = max(0.0, cdSeaW.x - cdSx);              // kıyı çizgisinden uzaklık
      float cdTone = cdNoise(cdP*0.11 + vec2(cdT*0.01, 0.0))*0.6 + cdNoise(cdP*0.037 - vec2(0.0, cdT*0.006))*0.4;
      vec3 cdShallow = vec3(0.12, 0.60, 0.64), cdMid = vec3(0.045, 0.36, 0.56), cdDeep = vec3(0.018, 0.16, 0.34);
      // 3.11 Akdeniz: turkuaz bant daha geniş (Unity Su: derinleşme ~14 birim), açıkta koyu lacivert değil derin camgöbeği
      cdMid = vec3(0.035, 0.40, 0.55); cdDeep = vec3(0.012, 0.20, 0.38);
      vec3 cdCol = mix(cdShallow, cdMid, smoothstep(0.15, 4.5, cdD + (cdTone-0.5)*1.4));
      cdCol = mix(cdCol, cdDeep, smoothstep(6.0, 18.0, cdD + (cdTone-0.5)*3.0));
      // 3.11 göl suyu ağı (kullanıcının Blender suyu → Unity Su → web): kıyıda belirgin, açıkta hafif ışık oyunu
      float cdWebS = cdLkWeb(cdP*1.1, vec2(0.0, -0.25), cdT);
      cdCol = mix(cdCol, vec3(0.70, 0.95, 1.0), cdWebS * (0.34*(1.0-smoothstep(0.5, 10.0, cdD)) + 0.07));
      cdCol *= 0.92 + 0.10*clamp(cdH*0.35+0.5, 0.0, 1.0);    // tepeler biraz açık, çukurlar koyu
      // kıyı köpüğü: kıyıya doğru ilerleyen cepheler, oluşur ve dağılır
      float cdFront = sin(cdD*7.0 - cdT*1.7 + cdNoise(cdP*1.3)*3.0)*0.5+0.5;
      float cdShoreFoam = smoothstep(1.1, 0.0, cdD) * smoothstep(0.55, 0.95, cdFront) * (0.55 + 0.45*cdNoise(cdP*3.1 + cdT*0.3));
      cdShoreFoam *= mix(1.0, 0.55, cdB);
      cdShoreFoam += smoothstep(0.18, 0.0, cdD) * 0.8 * (1.0 - cdB);  // rıhtım dibinde ince sürekli köpük
      // kumsal: kabaran suyun kuma değdiği hareketli çizgide köpük ve hemen gerisinde sığ, kumlu turkuaz
      float cdLv = ${SEA_LEVEL.toFixed(4)} + cdSwash(cdP.y, cdT);
      float cdE = cdSeaW.x - (cdSx + cdEdgeDx(cdLv));
      float cdEdgeFoam = smoothstep(0.32, 0.02, cdE) * (0.65 + 0.35*cdNoise(cdP*vec2(1.0, 4.0) + vec2(0.0, cdT*0.4))) * cdB;
      cdCol = mix(cdCol, vec3(0.42, 0.74, 0.70), smoothstep(1.2, 0.0, cdE) * cdB * 0.8);
      cdShoreFoam = max(cdShoreFoam, cdEdgeFoam);
      // kayaların çevresi
      float cdRockFoam = 0.0;
      for (int i=0;i<${MAX_ROCKS};i++){ if(i>=cdRockCount) break;
        float rd = length(cdP - cdRocks[i].xz) - cdRocks[i].y;
        float ring = smoothstep(0.2, 0.0, rd) * (0.45 + 0.35*sin(rd*26.0 - cdT*2.2 + float(i)));
        cdRockFoam = max(cdRockFoam, ring);
      }
      // açık denizde seyrek, hafif beyazlık (dalga tepesi + gürültü eşiği)
      float cdCap = smoothstep(1.6, 2.0, cdH) * smoothstep(0.78, 0.95, cdNoise(cdP*0.9 + cdT*0.05)) * 0.32; // 3.4: daha seyrek ve soluk (uzaktan beyaz benek gibi görünmesin)
      float cdFoam = clamp(max(max(cdShoreFoam, cdRockFoam), cdCap), 0.0, 1.0);
      diffuseColor.rgb = mix(cdCol, vec3(0.93, 0.97, 0.98), cdFoam * (1.0 - cdNight*0.5));
    `);
    // normal: ana dalga + dalgacık eğimi (dünya uzayı) → görüş uzayı
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float h2=cdH; vec2 g2=cdG; cdRip(cdP, cdT, h2, g2);
        vec3 nW = normalize(vec3(-g2.x*0.075*cdMirror.y, 1.0, -g2.y*0.075));
        normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz); }
    `);
    // güneş parıltısı: dar yansıma lobu (gece kapalı), köpükte yok
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float h3=cdH; vec2 g3=cdG; cdRip(cdP, cdT, h3, g3);
        vec3 nW = normalize(vec3(-g3.x*0.09*cdMirror.y, 1.0, -g3.y*0.09));
        vec3 V = normalize(cameraPosition - vec3(cdMirror.x + cdMirror.y * cdSeaW.x, cdSeaW.yz));
        vec3 R = reflect(-V, nW);
        float s = pow(max(dot(R, normalize(cdSunDir)), 0.0), 1800.0);
        // seyrek pırıltı maskesi: dalgayla kayan küçük benekler (geniş beyaz şerit oluşmasın)
        float mk = smoothstep(0.62, 0.86, cdNoise(cdP*2.7 + vec2(cdT*0.35, -cdT*0.22)));
        totalEmissiveRadiance += vec3(1.0, 0.96, 0.86) * min(s * mk, 1.0) * 0.55 * (1.0 - cdNight) * (1.0 - cdFoam); }
    `);
  };
  material.customProgramCacheKey = () => prevKey + '-sea-v311';
}
