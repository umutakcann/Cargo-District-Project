import {it,expect} from 'vitest';
import {Sim} from '../src/sim/sim';
import {serialize,deserialize,checksum} from '../src/sim/save';
function legacy(sim:Sim,version:number){
 const f=JSON.parse(serialize(sim));f.version=f.state.version=version;
 f.checksum=checksum(JSON.stringify(f.state));return JSON.stringify(f);
}
it.each([12,13])('v%s classic retains cash, stock, roads, contracts, vehicles and bonus fields',version=>{
 const sim=Sim.newGameClassic(7);
 const file=JSON.parse(legacy(sim,version));
 if(version===13)delete file.state.contracts[0].parHours;
 file.checksum=checksum(JSON.stringify(file.state));
 const before=JSON.stringify(file.state);
 const r=deserialize(JSON.stringify(file));expect(r.ok).toBe(true);if(!r.ok)throw Error(r.error);
 expect(r.sim.state.version).toBe(15);expect(r.migratedFrom).toBe(version);
 for(const key of ['cash','buildings','vehicles','roadEdits','land','completedContracts'] as const)
  expect(r.sim.state[key]).toEqual(file.state[key]);
 expect(r.sim.state.layout).toBe(4);
 expect(r.sim.state.contracts.map(c=>c.id)).toEqual(sim.state.contracts.map(c=>c.id));
 if(version===13)expect(r.sim.state.contracts[0].parHours).toBeCloseTo(file.state.contracts[0].durationHours/(2*.95));
 expect(JSON.stringify(file.state)).toBe(before);
 const twice=deserialize(serialize(r.sim));expect(twice.ok).toBe(true);
 if(twice.ok)expect(twice.sim.state.contracts).toEqual(r.sim.state.contracts);
});
it('v12 current small city retains exact terrain and single vehicle',()=>{
 const s=Sim.newGame(99);const r=deserialize(legacy(s,12));expect(r.ok).toBe(true);
 if(r.ok){expect(r.sim.map.tiles).toEqual(s.map.tiles);expect(r.sim.state.smallStart).toBe(true);expect(r.sim.state.vehicles.length).toBe(1);}
});
it('ambiguous v13 layout 5 is rejected without rewriting its source',()=>{
 const saved=legacy(Sim.newGame(7),13);expect(deserialize(saved)).toEqual({ok:false,error:'version'});expect(deserialize(saved)).toEqual({ok:false,error:'version'});
});
it('future versions and tampered saves remain rejected',()=>{
 const s=Sim.newGame(7);expect(deserialize(legacy(s,99))).toEqual({ok:false,error:'version'});
 const f=JSON.parse(serialize(s));f.state.cash++;expect(deserialize(JSON.stringify(f))).toEqual({ok:false,error:'checksum'});
});
