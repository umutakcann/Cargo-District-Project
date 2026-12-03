import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import {
  acceptContract, assignVehicle, canClaimSponsor, claimSponsorBonus, generateContract, refreshOffers, sponsorAmount,
} from '../src/sim/contracts';
import { buyVehicle } from '../src/sim/fleet';
import { upgradeDepot } from '../src/sim/build';
import { currentGoal, goalProgress } from '../src/sim/goals';
import { GOALS, LEVEL_XP, REWARDS, SIM_DT, SIM_SECONDS_PER_DAY, SIM_SECONDS_PER_GAME_HOUR } from '../src/config/balance';

function run(sim: Sim, seconds: number, until?: () => boolean) {
  for (let i = 0; i < Math.round(seconds / SIM_DT); i++) {
    sim.step();
    if (until?.()) return true;
  }
  return false;
}

function deliverFirst(sim: Sim) {
  const c = sim.state.contracts.find((x) => x.product === 'raw_food' && x.status === 'open')!;
  acceptContract(sim, c.id);
  assignVehicle(sim, c.id, sim.state.vehicles[0].id);
  run(sim, 300, () => c.status === 'completed');
  return c;
}

describe('ilk oturum akışı', () => {
  it('ilk teslimat → XP ve hedef ödülü → ilk yükseltme → yeni hedef', () => {
    const sim = Sim.newGame();
    expect(currentGoal(sim)?.id).toBe('first_delivery');
    const c = deliverFirst(sim);
    expect(c.status).toBe('completed');
    expect(c.xpGained).toBeGreaterThan(0);
    expect(sim.state.goals.first_delivery).toBe(true);
    expect(sim.state.progress.xp).toBeGreaterThanOrEqual(c.xpGained + GOALS[0].xp);
    expect(currentGoal(sim)?.id).toBe('first_upgrade');
    // ilk yükseltme başlangıç sermayesiyle yapılabilir
    const depot = sim.ownedDepots()[0];
    expect(upgradeDepot(sim, depot.id, 'dock').ok).toBe(true);
    sim.step();
    expect(sim.state.goals.first_upgrade).toBe(true);
    expect(currentGoal(sim)?.id).toBe('five_contracts');
  });

  it('ilk teslimat 1× hızda 2 dakikanın altında', () => {
    const sim = Sim.newGame();
    deliverFirst(sim);
    expect(sim.state.progress.firstDeliveryAt).not.toBeNull();
    expect(sim.state.progress.firstDeliveryAt!).toBeLessThan(120);
  });
});

describe('şirket seviyesi ve kilitler', () => {
  it('XP eşiklerinde seviye atlar ve olay yayınlar', () => {
    const sim = Sim.newGame();
    sim.drainEvents();
    sim.addXp(LEVEL_XP[1]);
    expect(sim.level).toBe(2);
    sim.addXp(LEVEL_XP[3] - LEVEL_XP[1]);
    expect(sim.level).toBe(4);
    const ups = sim.drainEvents().game.filter((e) => e.type === 'level_up');
    expect(ups.map((e) => (e as { level: number }).level)).toEqual([2, 3, 4]);
  });

  it('orta kamyon ve tır seviyeyle açılır', () => {
    const sim = Sim.newGame();
    sim.state.cash = 1e6;
    const depot = sim.ownedDepots()[0];
    expect(buyVehicle(sim, 'medium', depot.id)).toMatchObject({ ok: false, reason: { k: 'r.levelRequired' } });
    sim.addXp(LEVEL_XP[1]);
    expect(buyVehicle(sim, 'medium', depot.id).ok).toBe(true);
    expect(buyVehicle(sim, 'truck', depot.id).ok).toBe(false);
    sim.addXp(LEVEL_XP[4]);
    expect(buyVehicle(sim, 'truck', depot.id).ok).toBe(true);
  });

  it('kilitli otel için sözleşme üretilmez; seviye 4 sonrası üretilir', () => {
    const sim = Sim.newGameClassic();
    const hotel = sim.state.buildings.find((b) => b.kind === 'hotel')!;
    for (let i = 0; i < 60; i++) generateContract(sim);
    expect(sim.state.contracts.some((c) => c.destId === hotel.id)).toBe(false);
    sim.addXp(LEVEL_XP[3]);
    sim.state.contracts = [];
    let found = false;
    for (let i = 0; i < 200 && !found; i++) {
      const c = generateContract(sim);
      if (c?.destId === hotel.id) found = true;
      sim.state.contracts = sim.state.contracts.filter((x) => x.destId === hotel.id);
    }
    expect(found).toBe(true);
  });

  it('ekspres ve toplu sözleşmeler seviyeyle açılır ve farklı koşullar taşır', () => {
    const sim = Sim.newGame();
    const kinds = new Set<string>();
    for (let i = 0; i < 80; i++) {
      const c = generateContract(sim);
      if (c) kinds.add(c.kind);
      sim.state.contracts = [];
    }
    expect(kinds.has('express')).toBe(false);
    expect(kinds.has('bulk')).toBe(false);
    sim.addXp(LEVEL_XP[4]); // seviye 5
    const seen: Record<string, { qty: number; hours: number }[]> = {};
    for (let i = 0; i < 300; i++) {
      // üretim ve stok sınırlarının toplu işi engellememesi için stokları doldur
      for (const b of sim.state.buildings) if (b.kind === 'factory') b.stock.goods = 140;
      for (const b of sim.state.buildings) if (b.kind === 'mall') b.stock.goods = 0;
      const c = generateContract(sim);
      if (c) (seen[c.kind] ??= []).push({ qty: c.quantity, hours: c.durationHours });
      sim.state.contracts = [];
    }
    expect(seen.express?.length).toBeGreaterThan(0);
    expect(seen.bulk?.length).toBeGreaterThan(0);
    expect(Math.min(...seen.bulk.map((x) => x.qty))).toBeGreaterThanOrEqual(50);
  });
});

describe('verimlilik ve kârlılık hedefleri', () => {
  it('gün özeti filo kullanımını ve net sonucu hesaplar; seri ve en iyi gün güncellenir', () => {
    const sim = Sim.newGame();
    deliverFirst(sim);
    sim.drainEvents();
    run(sim, SIM_SECONDS_PER_DAY);
    const ev = sim.drainEvents().game.find((e) => e.type === 'day_end') as { summary: { utilization: number; deliveries: number; net: number } } | undefined;
    expect(ev).toBeDefined();
    expect(ev!.summary.deliveries).toBeGreaterThanOrEqual(1);
    expect(ev!.summary.utilization).toBeGreaterThan(0);
    expect(ev!.summary.utilization).toBeLessThan(1);
    expect(sim.state.lastSummary).not.toBeNull();
  });

  it('hedef ilerlemesi gerçek durumu yansıtır', () => {
    const sim = Sim.newGame();
    const g = GOALS.find((x) => x.id === 'serve_region')!;
    const before = goalProgress(sim, g);
    deliverFirst(sim);
    const after = goalProgress(sim, g);
    expect(after.cur).toBe(before.cur + 1);
    expect(after.target).toBeGreaterThanOrEqual(5);
  });
});

describe('ödüllü reklam ödülleri (simülasyon tarafı)', () => {
  it('sponsor bonusu yalnızca bir kez ve yalnızca geçerli pencerede verilir', () => {
    const sim = Sim.newGame();
    const c = deliverFirst(sim);
    expect(canClaimSponsor(sim, c).ok).toBe(true);
    const cash = sim.state.cash;
    expect(claimSponsorBonus(sim, c.id, 'r1').ok).toBe(true);
    expect(sim.state.cash).toBe(cash + sponsorAmount(c));
    // aynı ödül kimliği (yinelenen geri çağrı) ve aynı sözleşme için farklı kimlik
    expect(claimSponsorBonus(sim, c.id, 'r1')).toMatchObject({ ok: false, reason: { k: 'r.rewardDuplicate' } });
    expect(claimSponsorBonus(sim, c.id, 'r2')).toMatchObject({ ok: false, reason: { k: 'r.sponsorClaimed' } });
    expect(sim.state.cash).toBe(cash + sponsorAmount(c));
  });

  it('sponsor teklifi süresi dolunca reddedilir; reklam izlenmezse kazanılan ödeme geri alınmaz', () => {
    const sim = Sim.newGame();
    const c = deliverFirst(sim);
    const cashAfterDelivery = sim.state.cash;
    run(sim, REWARDS.sponsorWindowHours * SIM_SECONDS_PER_GAME_HOUR + 1);
    expect(claimSponsorBonus(sim, c.id, 'late')).toMatchObject({ ok: false, reason: { k: 'r.sponsorExpired' } });
    expect(c.paid).toBe(true);
    expect(sim.state.today.byCategory.contract ?? sim.state.yesterday.byCategory.contract).toBeGreaterThan(0);
    expect(cashAfterDelivery).toBeGreaterThan(0);
  });

  it('teklif yenileme açık teklifleri değiştirir, kabul edilenlere dokunmaz ve günlük sınırı uygular', () => {
    const sim = Sim.newGame();
    const accepted = sim.state.contracts[0];
    acceptContract(sim, accepted.id);
    const openBefore = sim.state.contracts.filter((c) => c.status === 'open').map((c) => c.id);
    expect(refreshOffers(sim, 'a').ok).toBe(true);
    const openAfter = sim.state.contracts.filter((c) => c.status === 'open').map((c) => c.id);
    expect(openAfter.some((id) => openBefore.includes(id))).toBe(false);
    expect(sim.contract(accepted.id)!.status).toBe('accepted');
    expect(refreshOffers(sim, 'a')).toMatchObject({ ok: false, reason: { k: 'r.rewardDuplicate' } });
    expect(refreshOffers(sim, 'b').ok).toBe(true);
    expect(refreshOffers(sim, 'c').ok).toBe(true);
    expect(refreshOffers(sim, 'd')).toMatchObject({ ok: false, reason: { k: 'r.refreshLimit' } });
    run(sim, SIM_SECONDS_PER_DAY);
    expect(refreshOffers(sim, 'e').ok).toBe(true);
  });
});
