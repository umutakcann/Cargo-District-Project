import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { SIM_SECONDS_PER_GAME_HOUR, START_HOUR } from '../src/config/balance';
import { ROADS, TRAFFIC } from '../src/config/city';
import { computeTraffic, gameHour, updateTraffic } from '../src/sim/traffic';
import { roadSpeedAt, tileCost } from '../src/sim/pathfinding';
import { applyRoad, planRoad } from '../src/sim/city';
import { deserialize, serialize } from '../src/sim/save';

const jammedTiles = (sim: Sim, hour: number) => {
  const t = computeTraffic(sim.map, sim.state.buildings, hour);
  const out: number[] = [];
  for (let i = 0; i < t.factor.length; i++) if (t.factor[i] < 0.999) out.push(i);
  return { t, out };
};

describe('v1.7 trafik modeli', () => {
  it('yoğun saatte tıkanıklık öğlenden ve geceden fazladır', () => {
    const sim = Sim.newGame();
    const night = jammedTiles(sim, 3).out.length;
    const noon = jammedTiles(sim, 12).out.length;
    const rush = jammedTiles(sim, 18).out.length;
    expect(night).toBe(0);
    expect(rush).toBeGreaterThan(noon);
    expect(rush).toBeGreaterThan(0);
  });

  it('tıkalı hücrede araç hızı ve rota maliyeti trafik çarpanıyla değişir', () => {
    const sim = Sim.newGame();
    const n = sim.map.size;
    // akşam yoğunluğuna sar
    sim.state.time = (18 - START_HOUR) * SIM_SECONDS_PER_GAME_HOUR;
    const tr = updateTraffic(sim.map, sim.state.buildings, sim.state.time);
    expect(gameHour(sim.state.time)).toBe(18);
    const i = tr.factor.findIndex((f) => f < 0.999);
    expect(i).toBeGreaterThanOrEqual(0);
    const x = i % n, y = Math.floor(i / n);
    expect(roadSpeedAt(sim.map, x, y)).toBeCloseTo(ROADS.local.speed * tr.factor[i], 5);
    expect(tileCost(sim.map, i)).toBeGreaterThan(1);
    expect(tr.factor[i]).toBeGreaterThanOrEqual(TRAFFIC.minFactor);
  });

  it('ana yola yükseltme kapasiteyi artırır ve akşam tıkanıklığını açar; önizleme bunu söyler', () => {
    const sim = Sim.newGame();
    sim.state.cash = 100_000;
    sim.state.progress.level = ROADS.main.unlockLevel;
    const n = sim.map.size;
    const { t, out } = jammedTiles(sim, 18);
    // ana yol kapasitesiyle açılabilecek bir tıkalı hücre
    const i = out.find((k) => t.load[k] <= TRAFFIC.capacity.main)!;
    expect(i).toBeDefined();
    const p = { x: i % n, y: Math.floor(i / n) };
    const plan = planRoad(sim, p, p, 'main', false, true);
    expect(plan.ok).toBe(true);
    expect(plan.traffic!.jamPeak).toBe(1);
    expect(plan.traffic!.fixedPeak).toBe(1);
    expect(applyRoad(sim, p, p, 'main', false, true).ok).toBe(true);
    const after = computeTraffic(sim.map, sim.state.buildings, 18);
    expect(after.factor[i]).toBe(1);
  });

  it('trafik yalnızca durumdan türetilir: kayıttan dönen oyun aynı yükleri hesaplar', () => {
    const sim = Sim.newGame();
    for (let k = 0; k < 900; k++) sim.step();
    const r = deserialize(serialize(sim));
    if (!r.ok) throw new Error('load');
    const back = r.sim;
    back.step(); sim.step();
    expect(back.map.traffic!.key).toBe(sim.map.traffic!.key);
    expect(Array.from(back.map.traffic!.factor)).toEqual(Array.from(sim.map.traffic!.factor));
  });
});
