import {it,expect,vi,describe} from 'vitest';
import {WaterSet,WATER_TIME_SCALE} from '../src/render/water';
it('both sea layers share the moving surface clock and reduced motion freezes it',()=>{
 // Canvas drawing is stubbed only to inspect material state, not to claim GPU rendering.
 const ctx=new Proxy({createLinearGradient:()=>({addColorStop:()=>{}})}, {get:(o,k)=>k in o?o[k as keyof typeof o]:()=>{}});
 vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})});
 try{
 const water=new WaterSet();
 for(const m of [water.sea,water.seaWaves]){const shader={uniforms:{},vertexShader:'#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'#include <color_fragment>'};m.onBeforeCompile(shader as never,{} as never);expect(shader.vertexShader).toContain('transformed.z += cdHeight');expect(shader.vertexShader).toContain('objectNormal=normalize');expect((shader.uniforms as Record<string,unknown>).cdWaveTime).toBe(water.waveTime);}
 // 2.9: açık deniz kendi analitik dalga gölgelendiricisini kullanır (seaShader) — aynı ortam saatine bağlı
 { const shader={uniforms:{},vertexShader:'#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'#include <color_fragment>\n#include <normal_fragment_maps>\n#include <emissivemap_fragment>'};
  water.sea.onBeforeCompile(shader as never,{} as never);
  expect((shader.uniforms as Record<string,unknown>).cdSeaTime).toBe(water.waveTime);
  expect(shader.fragmentShader).toContain('cdShoreFoam'); expect(shader.fragmentShader).toContain('totalEmissiveRadiance +=');
  expect(water.sea.map).toBeNull(); }
 for(const m of [water.pool,water.canal,water.pond,water.pondDepth]) {
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'#include <color_fragment>'};
 m.onBeforeCompile(shader as never,{} as never);
 // 3.11: kanal (nehir) artık göl suyu gölgelendiricisi (lakeWater) kullanır; aynı saat, örnekli ağ desteği
 const u=shader.uniforms as Record<string,unknown>;
 expect(m===water.canal?u.cdLakeTime:u.cdCausticTime).toBe(water.waveTime);
 expect(shader.vertexShader).toContain(m===water.canal?'instanceMatrix * cdLakeP':'instanceMatrix * cdWaterPosition');
 expect(shader.fragmentShader).toContain('diffuseColor.rgb = mix');
 }
 water.update(10,0,false);expect(water.waveTime.value).toBe(10*WATER_TIME_SCALE);const offset=water.seaWaves.map!.offset.clone();water.update(10,0,false);expect(water.seaWaves.map!.offset.equals(offset)).toBe(true);water.update(20,0,true);expect(water.waveTime.value).toBe(10*WATER_TIME_SCALE);water.update(21,0,false);expect(water.waveTime.value).toBe(21*WATER_TIME_SCALE);
 expect(water.pool.map!.offset.length()).toBe(0);
 }finally{vi.unstubAllGlobals();}
});

describe('2.8 sea surface never dips below the ground plane', () => {
 it('wave trough stays above ground (-0.01) everywhere the sea plane sits at -0.004', () => {
  // Canvas çizimi yalnızca malzemeyi kurmak için taklit edilir (GPU görüntüsü iddiası değil)
  const ctx = new Proxy({ createLinearGradient: () => ({ addColorStop: () => {} }) }, { get: (o, k) => k in o ? o[k as keyof typeof o] : () => {} });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) });
  const water = new WaterSet();
  vi.unstubAllGlobals();
  const shader = { uniforms: {}, vertexShader: '#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <project_vertex>', fragmentShader: '#include <color_fragment>' };
  water.sea.onBeforeCompile(shader as never, {} as never);
  const m = shader.vertexShader.match(/float shore=([^;]+);\s*return ([^;]+);\}/);
  expect(m).not.toBeNull();
  const smoothstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const js = (e: string) => e.replace(/p\.x/g, 'px').replace(/p\.y/g, 'py');
  const h = new Function('px', 'py', 'cdWaveTime', 'smoothstep', 'sin', `const shore=${js(m![1])}; return ${js(m![2])};`) as (x: number, y: number, t: number, s: typeof smoothstep, sin: typeof Math.sin) => number;
  let min = Infinity, max = -Infinity;
  for (let x = -13; x <= 13; x += 0.25) for (let y = -40; y <= 40; y += 0.5) for (let t = 0; t < 30; t += 0.37) {
   const v = h(x, y, t, smoothstep, Math.sin); min = Math.min(min, v); max = Math.max(max, v);
  }
  expect(-0.004 + min).toBeGreaterThan(-0.01);  // deniz düzlemi y=-0.004, zemin y=-0.01
  expect(max).toBeLessThan(0.25);               // ölçülü dalga
  expect(max - min).toBeGreaterThan(0.1);       // yine de görünür hareket
 });
});
