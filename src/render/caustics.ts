import type { MeshStandardMaterial } from 'three';

/** Analytic light networks: no downloaded texture or per-frame canvas upload. */
export function addCaustics(material: MeshStandardMaterial, clock: {value:number}, scale: number, strength: number, speed: number) {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.cdCausticTime = clock;
    shader.vertexShader = 'varying vec2 cdWaterXZ;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 cdWaterPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        cdWaterPosition = instanceMatrix * cdWaterPosition;
      #endif
      cdWaterXZ = (modelMatrix * cdWaterPosition).xz;
    `);
    shader.fragmentShader = `varying vec2 cdWaterXZ;
      uniform float cdCausticTime;
      float cdCaustics(vec2 p, float t) {
        p += .22 * vec2(sin(p.y*1.7+t*.7), cos(p.x*1.3-t*.6));
        vec2 cell = floor(p), local = fract(p);
        float first = 10.0, second = 10.0;
        for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) {
          vec2 offset = vec2(float(x),float(y));
          vec2 seed = fract(sin(vec2(dot(cell+offset,vec2(127.1,311.7)),dot(cell+offset,vec2(269.5,183.3))))*43758.5453);
          vec2 site = .5 + .32*sin(6.2831853*seed+t*vec2(.65,.83));
          float d = length(offset+site-local);
          if(d<first){ second=first; first=d; } else {second=min(second,d);}
        }
        float edge = second-first;
        float aa = max(fwidth(edge), .012);
        return 1.0-smoothstep(.025, .055+aa, edge);
      }
    ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float cdLight = cdCaustics(cdWaterXZ*${scale.toFixed(3)}, cdCausticTime*${speed.toFixed(3)});
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.68,.95,1.0), cdLight*${strength.toFixed(3)});
    `);
  };
  material.customProgramCacheKey = () => previousKey + `-caustics-v27-${scale}-${strength}-${speed}`;
}
