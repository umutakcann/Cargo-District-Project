import { describe, expect, it } from 'vitest';
import { dayReport } from '../src/sim/economy';
import { emptyDay, Sim } from '../src/sim/sim';
import { SIM_DT, SIM_SECONDS_PER_DAY } from '../src/config/balance';

const base = { net: 100, deliveries: 3, early: 1, failed: 0, utilization: 0.6, vehicles: 2 };
const day = (c: Record<string, number>) => ({ ...emptyDay(), byCategory: c });

describe('3.12 gün sonu raporu', () => {
  it('en büyük 2 gelir ve 2 gider kalemi, işaretli', () => {
    const r = dayReport(day({ contract: 900, bonus: 120, city_tax: 50, daily_vehicle: -300, distance: -80, daily_depot: -200 }), base);
    expect(r.top).toEqual([{ cat: 'contract', amount: 900 }, { cat: 'bonus', amount: 120 }, { cat: 'daily_vehicle', amount: -300 }, { cat: 'daily_depot', amount: -200 }]);
    expect(r.tip).toBe('good');
  });
  it('neden önceliği: başarısız iş > teslimat yok > yatırım > sabit gider > boşta filo > erken yok', () => {
    expect(dayReport(day({ contract: 500, penalty: -200 }), { ...base, failed: 2 }).tip).toBe('failed');
    expect(dayReport(day({ daily_vehicle: -300 }), { ...base, deliveries: 0, net: -300 }).tip).toBe('noJobs');
    expect(dayReport(day({ contract: 600, construction: -900, daily_vehicle: -100 }), { ...base, net: -400 }).tip).toBe('invest');
    expect(dayReport(day({ contract: 400, daily_vehicle: -450, daily_depot: -200 }), { ...base, net: -250 }).tip).toBe('fixed');
    expect(dayReport(day({ contract: 900, daily_vehicle: -300 }), { ...base, utilization: 0.1 }).tip).toBe('idle');
    expect(dayReport(day({ contract: 900, daily_vehicle: -300 }), { ...base, early: 0 }).tip).toBe('early');
  });
  it('gerçek gün kapanışında özet rapor taşır (boş gün → teslimat yok)', () => {
    const sim = Sim.newGame();
    for (let i = 0; i < Math.ceil(SIM_SECONDS_PER_DAY / SIM_DT) + 2; i++) sim.step(SIM_DT);
    const s = sim.state.lastSummary!;
    expect(s.tip).toBe('noJobs');
    expect(s.top!.some((r) => r.cat === 'daily_vehicle' && r.amount < 0)).toBe(true);
  });
});
