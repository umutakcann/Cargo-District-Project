import type { MeshStandardMaterial } from 'three';

/**
 * 3.11 hareketli göl/nehir suyu — Unity'deki CargoDistrict/Su gölgelendiricisinin web karşılığı.
 * Kaynak fikir: kullanıcının verdiği Blender göl suyu (Waterforthemoon "Lake Water"): 4B Voronoi "smooth F1 − F1"
 * parıltı ağı + gürültü kabartması. Cycles düğümleri taşınamadığı için burada zamanla akan iki hücre katmanı
 * (F2 − F1 kenar ağı) + gürültüden normal + sığ/derin turkuaz olarak yeniden yazıldı. Doku indirmez, her karede yükleme yapmaz.
 */
export const LAKE_GLSL = `
  vec2 cdLkHash(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
  float cdLkNoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(cdLkHash(i).x,cdLkHash(i+vec2(1,0)).x,f.x), mix(cdLkHash(i+vec2(0,1)).x,cdLkHash(i+vec2(1,1)).x,f.x), f.y); }
  vec2 cdLkCells(vec2 p, float t){ vec2 i=floor(p), f=fract(p); float f1=8.0, f2=8.0;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 o=cdLkHash(i+g);
      o=0.5+0.45*sin(t+6.2831*o); float d=length(g+o-f);
      if(d<f1){ f2=f1; f1=d; } else if(d<f2) f2=d; }
    return vec2(f1,f2); }
  // ince parlak ağ (0..1): iki katman, akış yönünde kayar
  float cdLkWeb(vec2 p, vec2 flow, float t){
    vec2 c1=cdLkCells(p + flow*t, t*0.9);
    vec2 c2=cdLkCells(p*1.9 + 3.7 - flow*t*0.6, t*1.3);
    float aa1=max(fwidth(c1.y-c1.x),0.02), aa2=max(fwidth(c2.y-c2.x),0.02);
    float w1=1.0-smoothstep(0.0,0.16+aa1,c1.y-c1.x), w2=1.0-smoothstep(0.0,0.12+aa2,c2.y-c2.x);
    return clamp(w1*0.5+w2*0.3,0.0,1.0)*(0.6+0.4*cdLkNoise(p*0.7+t*0.2)); }
`;

export interface LakeOptions { scale: number; flow: [number, number]; speed: number; shallow: [number, number, number]; deep: [number, number, number]; strength: number }

/** Malzemeyi (MeshStandardMaterial) hareketli turkuaz suya çevirir. Örnekli ağlarla da çalışır. */
export function applyLakeWater(material: MeshStandardMaterial, clock: { value: number }, o: LakeOptions) {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey();
  const v3 = (c: number[]) => `vec3(${c.map((x) => x.toFixed(3)).join(',')})`;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.cdLakeTime = clock;
    shader.vertexShader = 'varying vec2 cdLakeXZ;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 cdLakeP = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        cdLakeP = instanceMatrix * cdLakeP;
      #endif
      cdLakeXZ = (modelMatrix * cdLakeP).xz;`);
    shader.fragmentShader = `varying vec2 cdLakeXZ; uniform float cdLakeTime;\n${LAKE_GLSL}\n` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float cdLT = cdLakeTime*${o.speed.toFixed(3)};
      vec2 cdLP = cdLakeXZ*${o.scale.toFixed(3)};
      vec2 cdFlow = vec2(${o.flow[0].toFixed(3)}, ${o.flow[1].toFixed(3)});
      float cdTone = cdLkNoise(cdLP*0.35 + cdFlow*cdLT*0.3);
      vec3 cdWater = mix(${v3(o.shallow)}, ${v3(o.deep)}, 0.35 + 0.45*cdTone);
      float cdWeb = cdLkWeb(cdLP, cdFlow, cdLT);
      diffuseColor.rgb = mix(cdWater, vec3(0.80,0.98,1.0), cdWeb*${o.strength.toFixed(3)});`);
    // gürültüden kabartma normali: ışık suyun üstünde kıpırdar
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float e=0.15; vec2 q=cdLP*2.3 + cdLT*0.4; float n0=cdLkNoise(q), nx=cdLkNoise(q+vec2(e,0.0)), nz=cdLkNoise(q+vec2(0.0,e));
        vec3 nW=normalize(vec3((n0-nx)*1.2, 1.0, (n0-nz)*1.2)); normal=normalize((viewMatrix*vec4(nW,0.0)).xyz); }`);
  };
  material.customProgramCacheKey = () => previousKey + `-lake-v311-${o.scale}-${o.strength}-${o.flow.join(',')}`;
}
