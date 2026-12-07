// Unity taşıması: TypeScript simülasyonunun çıktısını JSON'a yazar; C# testleri (unity/dotnet/Tests) aynı girdiyle karşılaştırır.
// Yalnız CD_PARITY_OUT tanımlıyken çalışır (normal test koşusunda atlanır). Kullanım: CD_PARITY_OUT=/yol npx vitest run tests/unity
import { describe, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'fs';
import { generateWorld } from '../../src/sim/world';

const OUT = process.env.CD_PARITY_OUT;
const plain = (v: unknown): unknown => JSON.parse(JSON.stringify(v, (_k, x) => (ArrayBuffer.isView(x) ? Array.from(x as unknown as ArrayLike<number>) : x)));

describe.skipIf(!OUT)('parity dump', () => {
  it('world', () => {
    mkdirSync(OUT!, { recursive: true });
    const cases: unknown[] = [];
    for (const seed of [20261008, 7, 42, 123456789]) for (const layout of [1, 2, 3, 4, 5, 6] as const) {
      const w = generateWorld(seed, layout);
      cases.push({ seed, layout, world: plain(w) });
    }
    writeFileSync(`${OUT}/world.json`, JSON.stringify(cases));
  });
});

// ---- adım adım simülasyon: aynı deterministik bot iki dilde de oynar (unity/dotnet/Tests/SimParityTests.cs ile aynı kurallar)
import { Sim } from '../../src/sim/sim';
import { acceptContract, assignVehicle, canAssign } from '../../src/sim/contracts';
import { buyVehicle, canBuyVehicle } from '../../src/sim/fleet';
import { checkPlacement, placeBuilding, type Rot } from '../../src/sim/city';
import { upgradeDepot, upgradeInfo } from '../../src/sim/build';
import { serialize, deserialize } from '../../src/sim/save';
import { BUILDS } from '../../src/config/city';
import { VEHICLE_TYPES, SIM_DT } from '../../src/config/balance';
import type { Contract } from '../../src/sim/types';

export function botLook(sim: Sim, st: { last: number; lastBuild: number }) {
  const s = sim.state;
  if (s.time - st.last < 5) return; st.last = s.time;
  const idle = s.vehicles.filter((v) => v.state === 'idle' && !v.lineId);
  const assign = (c: Contract) => { const v = idle.find((x) => canAssign(sim, c, x).ok); if (v && assignVehicle(sim, c.id, v.id).ok) idle.splice(idle.indexOf(v), 1); };
  for (const c of s.contracts.filter((c) => c.internal && c.status === 'accepted' && !c.vehicleId)) assign(c);
  for (const c of s.contracts.filter((c) => !c.internal && c.status === 'accepted' && !c.vehicleId)) assign(c);
  if (s.time - st.lastBuild >= 30) {
    st.lastBuild = s.time;
    const dep = sim.ownedDepots()[0];
    if (dep && idle.length === 0) for (const k of ['capacity', 'dock'] as const) { const u = upgradeInfo(sim, dep.id, k) as { ok?: boolean; cost?: number }; if (u.ok && s.cash > (u.cost ?? 0) + 6000) { upgradeDepot(sim, dep.id, k); break; } }
    if (!s.buildings.some((b) => b.construction) && s.cash > BUILDS.house.cost + 6000) {
      const n = sim.map.size; let done = false;
      for (let y = 1; y < n - 2 && !done; y++) for (let x = 1; x < n - 2 && !done; x++) for (const r of [0, 1, 2, 3] as Rot[]) { if (checkPlacement(sim, 'house', x, y, r).ok) { done = placeBuilding(sim, 'house', x, y, r).ok; break; } }
    }
  }
  for (const c of s.contracts.filter((c) => c.status === 'open' && !c.internal)) if (acceptContract(sim, c.id).ok) assign(c);
  const depot = sim.ownedDepots()[0];
  if (depot && idle.length === 0 && s.cash > 12000) for (const t of ['truck', 'medium', 'van'] as const) if (canBuyVehicle(sim, t, depot).ok && s.cash > VEHICLE_TYPES[t].price * 2.5) { buyVehicle(sim, t, depot.id); break; }
}

export const SIM_CASES: { name: string; seed: number; start: 'classic' | 'small' }[] = [
  { name: 'classic-20261008', seed: 20261008, start: 'classic' },
  { name: 'classic-7', seed: 7, start: 'classic' },
  { name: 'small-42', seed: 42, start: 'small' },
  { name: 'small-123456789', seed: 123456789, start: 'small' },
];
export const SIM_CHECK_EVERY = 240, SIM_TOTAL = 2160, SIM_AFTER_LOAD = 720;

describe.skipIf(!OUT)('parity dump: sim', () => {
  it('bot oynanışı + kayıt', () => {
    mkdirSync(OUT!, { recursive: true });
    const cases: unknown[] = [];
    for (const k of SIM_CASES) {
      let sim = k.start === 'classic' ? Sim.newGameClassic(k.seed) : Sim.newGame(k.seed);
      const st = { last: 0, lastBuild: 0 };
      const checkpoints: unknown[] = [plain(sim.state)];
      const run = (until: number) => { while (sim.state.time < until - 1e-9) { sim.step(SIM_DT); botLook(sim, st); if (sim.state.time >= checkpoints.length * SIM_CHECK_EVERY - 1e-9) checkpoints.push(plain(sim.state)); } };
      run(SIM_TOTAL);
      const save = serialize(sim, new Date(0));
      const loaded = deserialize(save);
      if (!loaded.ok) throw new Error('load ' + loaded.error);
      sim = loaded.sim;
      const afterLoad = plain(sim.state);
      run(SIM_TOTAL + SIM_AFTER_LOAD);
      cases.push({ ...k, checkpoints, save, afterLoad, repairs: loaded.repairs });
    }
    writeFileSync(`${OUT}/sim.json`, JSON.stringify(cases));
  }, 600_000);
});
