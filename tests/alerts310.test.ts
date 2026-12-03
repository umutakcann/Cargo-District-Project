import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { acceptContract, assignVehicle } from '../src/sim/contracts';
import { dockAlerts, isUrgent } from '../src/sim/alerts';
import { SIM_SECONDS_PER_GAME_HOUR } from '../src/config/balance';

function firstOpen(sim: Sim) { return sim.state.contracts.find((c) => c.status === 'open' && !c.internal)!; }

describe('3.10 menü uyarıları', () => {
  it('yeni oyun: uyarı yok (sıradaki adım rehberde; menü bağırmaz)', () => {
    const sim = Sim.newGame();
    const a = dockAlerts(sim);
    expect(a.contracts.level).toBeNull();
    expect(a.fleet.level).toBeNull();
  });

  it('kabul edilip atanmamış iş → Sözleşmeler sarı (unassigned)', () => {
    const sim = Sim.newGame();
    const c = firstOpen(sim);
    expect(acceptContract(sim, c.id).ok).toBe(true);
    const a = dockAlerts(sim);
    expect(a.contracts).toMatchObject({ level: 'warn', reason: 'unassigned', count: 1 });
    expect(a.fleet).toMatchObject({ level: 'warn', reason: 'idleWithWork' }); // iş araç bekliyor, araç boşta
  });

  it('süresinin son %25\'i → Sözleşmeler kırmızı (deadline); öncelik sarıdan yüksek', () => {
    const sim = Sim.newGame();
    const c = firstOpen(sim);
    acceptContract(sim, c.id);
    const v = sim.state.vehicles.find((x) => x.state === 'idle')!;
    assignVehicle(sim, c.id, v.id);
    expect(isUrgent(sim, c)).toBe(false);
    // KISAYOL: saati ileri alır (sim adımı koşturmadan) — yalnız eşik hesabını sınar
    sim.state.time = c.deadline! - c.durationHours * SIM_SECONDS_PER_GAME_HOUR * 0.2;
    expect(isUrgent(sim, c)).toBe(true);
    expect(dockAlerts(sim).contracts).toMatchObject({ level: 'danger', reason: 'deadline' });
  });

  it('iş atanınca iki uyarı da söner', () => {
    const sim = Sim.newGame();
    const c = firstOpen(sim);
    acceptContract(sim, c.id);
    assignVehicle(sim, c.id, sim.state.vehicles.find((x) => x.state === 'idle')!.id);
    const a = dockAlerts(sim);
    expect(a.contracts.level).toBeNull();
    expect(a.fleet.level).toBeNull();
  });
});
