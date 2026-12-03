import { describe,it,expect } from 'vitest';
import { shipmentJourney } from '../src/sim/journey';
import { Sim } from '../src/sim/sim';
import { acceptContract,assignVehicle } from '../src/sim/contracts';
import { deserialize,serialize } from '../src/sim/save';
describe('shipment journey',()=>{
  it('follows a real delivery from acceptance through unloading without changing the simulation',()=>{
    const sim=Sim.newGame(),c=sim.state.contracts.find(c=>c.product==='raw_food')!,v=sim.state.vehicles[0];
    acceptContract(sim,c.id);expect(shipmentJourney(c,v).stage).toBe('assign');
    assignVehicle(sim,c.id,v.id);
    const stages=new Set<string>();
    for(let i=0;i<10000 && c.status!=='completed';i++){
      stages.add(shipmentJourney(c,v).stage);sim.step();
    }
    expect(c.status).toBe('completed');
    for(const stage of ['pickup','loading','travel','unloading'])expect(stages.has(stage)).toBe(true);
    const before=JSON.stringify(sim.state);const view=shipmentJourney(c,v);expect(JSON.stringify(sim.state)).toBe(before);
    expect(view.stage).toBe('complete');expect(view.remaining).toBe(0);expect(view.vehicle).toBeUndefined();
  });
  it('shows no-route and dock queues, never borrows cargo from an unrelated job',()=>{
    const sim=Sim.newGame(),c=sim.state.contracts[0],v=sim.state.vehicles[0];
    // Test fixtures only: force exceptional states; not an end-to-end route test.
    c.status='accepted';v.contractId=c.id;v.state='no_route';
    expect(shipmentJourney(c,v).stage).toBe('blocked');
    v.state='loading';v.waitingForDock=true;expect(shipmentJourney(c,v).stage).toBe('queue');
    v.contractId='other-job';v.cargo=100;expect(shipmentJourney(c,v).onboard).toBe(0);expect(shipmentJourney(c,v).vehicle).toBeUndefined();
  });
  it('reconstructs the same live journey after saving and loading mid-trip',()=>{
    const sim=Sim.newGame(),c=sim.state.contracts.find(c=>c.product==='raw_food')!,v=sim.state.vehicles[0];
    acceptContract(sim,c.id);assignVehicle(sim,c.id,v.id);
    for(let i=0;i<5000&&v.state!=='to_delivery';i++)sim.step();
    expect(v.state).toBe('to_delivery');
    const restored=deserialize(serialize(sim));
    expect(restored.ok).toBe(true);
    if(!restored.ok)throw new Error('restore failed');
    const next=restored.sim;
    const project=(x:ReturnType<typeof shipmentJourney>)=>({stage:x.stage,delivered:x.delivered,onboard:x.onboard,remaining:x.remaining});
    expect(project(shipmentJourney(next.contract(c.id)!,next.vehicle(v.id)))).toEqual(project(shipmentJourney(c,v)));
  });
});
