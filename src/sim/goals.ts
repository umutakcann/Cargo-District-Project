import { GOALS, type GoalDef, type GoalId } from '../config/balance';
import type { Sim } from './sim';
import { msg } from './types';

/** Hedefin ilerlemesi: { cur, target } ya da tek adımlı hedeflerde 0/1. */
export function goalProgress(sim: Sim, g: GoalDef): { cur: number; target: number } {
  const s = sim.state;
  const p = s.progress;
  switch (g.id) {
    case 'first_delivery': return { cur: Math.min(1, p.totalDeliveries), target: 1 };
    case 'first_upgrade': return { cur: Math.min(1, p.upgradesBought), target: 1 };
    case 'five_contracts': return { cur: Math.min(5, s.completedContracts), target: 5 };
    case 'first_medium': return { cur: s.vehicles.some((v) => v.type === 'medium') ? 1 : 0, target: 1 };
    case 'early_10': return { cur: Math.min(10, p.earlyDeliveries), target: 10 };
    case 'efficient_day': return { cur: Math.min(g.target!, p.bestUtilization), target: g.target! };
    case 'profit_day': return { cur: Math.max(0, Math.min(g.target!, p.bestDayProfit)), target: g.target! };
    case 'second_depot': return { cur: Math.min(2, sim.ownedDepots().length), target: 2 };
    case 'hotel_delivery': {
      const hotel = s.buildings.find((b) => b.kind === 'hotel');
      return { cur: hotel && p.servedCustomers.includes(hotel.id) ? 1 : 0, target: 1 };
    }
    case 'serve_region': {
      const customers = s.buildings.filter((b) => !b.owned && b.kind !== 'farm' && b.kind !== 'factory');
      return { cur: customers.filter((b) => p.servedCustomers.includes(b.id)).length, target: customers.length };
    }
    case 'profit_streak': return { cur: Math.min(g.target!, p.profitStreak), target: g.target! };
    case 'company_value': return { cur: Math.min(g.target!, sim.companyValue()), target: g.target! };
  }
}

export function goalDone(sim: Sim, id: GoalId): boolean {
  const g = GOALS.find((x) => x.id === id)!;
  const pr = goalProgress(sim, g);
  return pr.cur >= pr.target;
}

/** Oyuncuya gösterilecek sıradaki hedef (sıralı listede ilk tamamlanmamış). */
export function currentGoal(sim: Sim): GoalDef | null {
  return GOALS.find((g) => !sim.state.goals[g.id]) ?? null;
}

export function checkGoals(sim: Sim) {
  const s = sim.state;
  for (const g of GOALS) {
    if (s.goals[g.id]) continue;
    if (goalDone(sim, g.id)) {
      s.goals[g.id] = true;
      sim.income(g.reward, 'goal');
      sim.emit({ type: 'goal_completed', id: g.id });
      sim.notify('success', msg('n.goalDone', { goal: msg(`goal.${g.id}`), amount: g.reward }), `goal-${g.id}`, 0);
      sim.addXp(g.xp);
    }
  }
}
