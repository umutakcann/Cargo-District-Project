/** Visual choreography only. Never changes stock, money or delivery state. */
export type DockPhase = 'loading' | 'unloading';
export interface ForkPose { x:number; z:number; yaw:number; lift:number; loaded:boolean; moving:boolean; units:number; }
const smooth=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
const route=(dock:number):[number,number][]=>[[-2.55,-2.65],[-1.9,-2.65],[-1.9,2.35],[dock,2.35],[dock,2.85]];
function along(points:[number,number][],fraction:number){
 const lengths=points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],p[1]-points[i][1]));
 let d=Math.max(0,Math.min(1,fraction))*lengths.reduce((n,l)=>n+l,0);
 for(let i=0;i<lengths.length;i++){if(d<=lengths[i]||i===lengths.length-1){const a=points[i],b=points[i+1],q=lengths[i]?d/lengths[i]:0;return{x:a[0]+(b[0]-a[0])*q,z:a[1]+(b[1]-a[1])*q,yaw:Math.atan2(a[0]-b[0],a[1]-b[1])};}d-=lengths[i];}
 return{x:points[0][0],z:points[0][1],yaw:0};
}
export function warehouseForkPose(progress:number,phase:DockPhase,dock:number,amount:number,duration=Infinity):ForkPose {
 // A few representative pallet trips; carton count is not an additional simulated inventory.
 // 2.8: each trip gets at least ~6 s of the real dock job, so short jobs show one readable trip instead of a sprint.
 const trips=Math.max(1,Math.min(3,Math.ceil(amount/8),Math.floor(duration/6)));
 const position=Math.min(.999999,Math.max(0,progress))*trips;
 const index=Math.floor(position), cycle=position-index;
 const units=Math.floor((index+1)*amount/trips)-Math.floor(index*amount/trips);
 const points=route(dock);if(phase==='unloading')points.reverse();
 const outbound=cycle<.58;
 const moving=cycle>=.14&&cycle<.48||cycle>=.62&&cycle<.98;
 const fraction=outbound?smooth((cycle-.14)/.34):1-smooth((cycle-.62)/.36);
 const pos=along(points,fraction);
 if(!outbound)pos.yaw+=Math.PI;
 if(cycle<.14)pos.yaw=phase==='loading'?Math.PI/2:Math.PI;
 const lift=cycle<.14?.16*smooth(cycle/.14):cycle<.48?.16:cycle<.58?.16*(1-smooth((cycle-.48)/.10)):0;
 return{...pos,lift,loaded:units>0&&cycle>=.10&&cycle<.55,moving,units};
}
