import {it,expect} from 'vitest';
import {Sim} from '../src/sim/sim';
import {acceptContract,assignVehicle} from '../src/sim/contracts';
import {deserialize,serialize} from '../src/sim/save';
it.each([7,99,12345])('actual new start %s: one van delivers, saves and resumes without duplicate payment',seed=>{
 const s=Sim.newGame(seed);const first=s.state.contracts[0];
 expect(first).toBeTruthy();
 // Test driver chooses the first offered contract; no cash, stock or instant-completion cheats.
 expect(acceptContract(s,first.id).ok).toBe(true);
 for(let i=0;i<160;i++)s.step(); // Vehicle arrival at ordinary 1x simulation speed.
 expect(assignVehicle(s,first.id,s.state.vehicles[0].id).ok).toBe(true);
 for(let i=0;i<600&&!first.paid;i++)s.step();
 const r=deserialize(serialize(s));expect(r.ok).toBe(true);if(!r.ok)throw Error(r.error);
 const copy=r.sim;
 for(let i=0;i<1800&&!copy.contract(first.id)!.paid;i++)copy.step();
 const c=copy.contract(first.id)!;
 expect(c.status).toBe('completed');expect(c.actualRevenue).toBeGreaterThan(0);
 console.log(JSON.stringify({seed,deliverySeconds:c.finishedAt,layout:copy.state.layout,vehicles:copy.state.vehicles.length}));
 expect(c.finishedAt).toBeLessThan(180);
 const revenue=c.actualRevenue;for(let i=0;i<50;i++)copy.step();
 expect(c.actualRevenue).toBe(revenue);
});
