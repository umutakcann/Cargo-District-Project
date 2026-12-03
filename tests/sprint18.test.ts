import { expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { startDeliveryIntro, deliveryIntroOn, tickDeliveryIntro } from '../src/sim/deliveryIntro';
import { serialize, deserialize } from '../src/sim/save';
import { acceptContract, assignVehicle, canAssign } from '../src/sim/contracts';
import { buyVehicle, canSellVehicle, sendHome, vehicleArrivalSeconds } from '../src/sim/fleet';
import { contractReceipt } from '../src/sim/receipt';
import { playBot } from './helpers/balanceBot';

function reload(s: Sim) {
  const r = deserialize(serialize(s));
  if (!r.ok) throw Error(r.error);
  return r.sim;
}

it('new delivery guide persists accept/assign/travel progress and completes on a real delivery', () => {
  let s = Sim.newGame(7);
  startDeliveryIntro(s.state);
  expect(tickDeliveryIntro(s.state, false)).toBe(false);
  tickDeliveryIntro(s.state, true);
  const id = s.state.contracts[0].id;
  expect(acceptContract(s, id).ok).toBe(true);
  tickDeliveryIntro(s.state, true);
  s = reload(s);
  expect(s.state.tutorial.step).toBe(2);
  expect(assignVehicle(s, id, s.state.vehicles[0].id).ok).toBe(true);
  tickDeliveryIntro(s.state, true);
  for (let i = 0; i < 80; i++) s.step(); // ordinary simulation, no resource/instant completion shortcuts
  s = reload(s);
  expect(s.state.tutorial.step).toBe(3);
  for (let i = 0; i < 1800 && !s.contract(id)!.paid; i++) s.step();
  expect(s.contract(id)!.status).toBe('completed');
  expect(tickDeliveryIntro(s.state, false)).toBe(true);
  expect(s.state.tutorial).toEqual({ step: 3, active: false, completed: true });
  expect(reload(s).state.tutorial).toEqual(s.state.tutorial);
});

it('a timed out first contract returns the guide to accepting instead of an endless delivery wait', () => {
  const s = Sim.newGame(99); startDeliveryIntro(s.state);
  tickDeliveryIntro(s.state, true);
  const c = s.state.contracts[0];
  acceptContract(s, c.id); tickDeliveryIntro(s.state, true);
  for (let i = 0; i < 10000 && c.status === 'accepted'; i++) s.step();
  expect(c.status).toBe('failed');
  tickDeliveryIntro(s.state, true);
  expect(s.state.tutorial.step).toBe(1);
  expect(s.state.tutorial.active).toBe(true);
});

it('skipping is saved and existing 3.17 cities are not forced into the new guide', () => {
  const s = Sim.newGame(7);
  expect(deliveryIntroOn(reload(s).state)).toBe(false);
  startDeliveryIntro(s.state);
  s.state.tutorial.active = false;
  s.state.chapter.flags.push('guideOff');
  const copy = reload(s);
  expect(tickDeliveryIntro(copy.state, true)).toBe(false);
  expect(copy.state.chapter.flags).toContain('guideOff');
});

it('purchased vehicles cannot be assigned, sold, or sent home until their saved arrival time', () => {
  let s = Sim.newGame(7);
  const depot = s.ownedDepots()[0];
  expect(buyVehicle(s, 'van', depot.id).ok).toBe(true);
  s = reload(s);
  const v = s.state.vehicles[1], c = s.state.contracts[0];
  acceptContract(s, c.id);
  const money = s.state.cash;
  expect(vehicleArrivalSeconds(s, v)).toBeGreaterThan(0);
  for (const r of [canSellVehicle(s, v), sendHome(s, v.id), canAssign(s, c, v)]) {
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason.k).toBe('r.vehicleArriving');
  }
  expect(s.state.cash).toBe(money);
  for (let i = 0; i < 160; i++) s.step();
  expect(vehicleArrivalSeconds(s, v)).toBe(0);
  expect(canAssign(s, c, v).ok).toBe(true);
});

it('delivery receipt reconciles real payment, bonus and return costs without granting money', () => {
  let s = Sim.newGame(7);
  const id = s.state.contracts[0].id;
  acceptContract(s, id); assignVehicle(s, id, s.state.vehicles[0].id);
  for (let i = 0; i < 1800 && !s.contract(id)!.paid; i++) s.step();
  const first = contractReceipt(s.contract(id)!);
  expect(first.payment + first.bonus).toBe(s.contract(id)!.actualRevenue);
  expect(first.net).toBe(first.payment + first.bonus - first.cost);
  s = reload(s);
  expect(contractReceipt(s.contract(id)!)).toEqual(first);
  for (let i = 0; i < 1800 && s.state.vehicles[0].state !== 'idle'; i++) s.step();
  const cash = s.state.cash;
  const returned = contractReceipt(s.contract(id)!);
  expect(returned.cost).toBeGreaterThanOrEqual(first.cost);
  expect(returned.payment + returned.bonus).toBe(first.payment + first.bonus);
  expect(s.state.cash).toBe(cash);
});

it.each([
  ['careful', 5], ['careful', 25], ['passive', 5],
] as const)('one-van start economy: %s, decision every %ss, 15/30/60 minute checkpoints', (strategy, interval) => {
  const r = playBot(strategy, 4, 7, { start: 'small', decisionInterval: interval, snapshotSeconds: 900 });
  expect(r.days).toHaveLength(4);
  const checkpoints = r.days.filter((_, i) => [0, 1, 3].includes(i)).map((row, i) => ({
    minute: [15, 30, 60][i], cash: row.cash, deliveries: row.done, failures: row.failed, level: row.level,
  }));
  for (const row of r.days) {
    expect(Number.isFinite(row.cash)).toBe(true);
    expect(row.vehicles).toBeGreaterThanOrEqual(1);
    if (strategy === 'careful') { expect(row.cash).toBeGreaterThan(0); expect(row.done).toBeGreaterThan(0); }
  }
  if (strategy === 'passive') expect(r.days[3].done).toBe(0);
  console.log(JSON.stringify({ strategy, interval, checkpoints }));
});
