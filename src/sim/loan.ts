import { DEPOT, LOAN, VEHICLE_RESALE_RATIO, VEHICLE_TYPES } from '../config/balance';
import type { Sim } from './sim';
import { msg } from './types';
import type { Check } from './contracts';

/**
 * 3.6 Banka kredisi (iflas yerine). Kurallar ve değerler: config/balance.ts LOAN, tasarım: docs/V36_EKONOMI.md.
 * - Tek açık borç: `principal` (kalan anapara) + `interest` (kalan faiz). Gün sonu `installment` kesilir.
 * - Anapara hareketi kâr/gider sayılmaz (today.income/expense değişmez); yalnız faiz payı gider olur.
 */
export interface LoanState {
  principal: number;
  interest: number;
  /** gün sonu kesinti (borç değişince yeniden hesaplanır) */
  installment: number;
  /** toplam çekilen kredi sayısı ve acil kredi sayısı (istatistik) */
  taken: number;
  rescues: number;
}

export const emptyLoan = (): LoanState => ({ principal: 0, interest: 0, installment: 0, taken: 0, rescues: 0 });

export const loanDebt = (sim: Sim) => Math.max(0, (sim.state.loan?.principal ?? 0) + (sim.state.loan?.interest ?? 0));

/** Nakit dışı şirket varlığı (araçların ikinci el değeri + depolar): kredi limitinin dayanağı. */
export function companyAssets(sim: Sim) {
  const s = sim.state;
  const veh = s.vehicles.reduce((a, v) => a + VEHICLE_TYPES[v.type].price * VEHICLE_RESALE_RATIO, 0);
  const dep = sim.ownedDepots().reduce(
    (a, b) =>
      a + DEPOT.value +
      (DEPOT.capacityUpgradeCost.slice(0, b.capacityLevel + 1).reduce((x, y) => x + y, 0) +
        DEPOT.dockUpgradeCost.slice(0, b.dockLevel + 1).reduce((x, y) => x + y, 0)) * 0.5,
    0,
  );
  return veh + dep;
}

/** Toplam kredi limiti (borç dahil). */
export function loanLimit(sim: Sim) {
  const raw = Math.max(LOAN.minLimit, LOAN.assetRatio * companyAssets(sim));
  return Math.floor(Math.min(LOAN.maxLimit, raw) / 1000) * 1000;
}

/** Şu an çekilebilecek tutar seçenekleri (açık borç yoksa). */
export function loanOptions(sim: Sim): number[] {
  if (loanDebt(sim) > 0) return [];
  const lim = loanLimit(sim);
  return [...new Set(LOAN.options.map((r) => Math.max(1000, Math.floor((lim * r) / 1000) * 1000)))].filter((x) => x <= lim);
}

function setInstallment(sim: Sim) {
  const l = sim.state.loan;
  const debt = l.principal + l.interest;
  l.installment = debt > 0 ? Math.ceil(debt / LOAN.installmentDays) : 0;
}

export function canTakeLoan(sim: Sim, amount: number): Check {
  if (sim.state.bankrupt) return { ok: false, reason: msg('r.loanBankrupt') };
  if (loanDebt(sim) > 0) return { ok: false, reason: msg('r.loanOpen') };
  if (!loanOptions(sim).includes(amount)) return { ok: false, reason: msg('r.loanAmount') };
  return { ok: true };
}

/** Oyuncunun seçtiği krediyi çeker. */
export function takeLoan(sim: Sim, amount: number): Check {
  const chk = canTakeLoan(sim, amount);
  if (!chk.ok) return chk;
  const s = sim.state;
  s.loan.principal = amount;
  s.loan.interest = Math.round(amount * LOAN.feeRatio);
  s.loan.taken += 1;
  setInstallment(sim);
  cashMove(sim, amount, 'loan');
  sim.notify('success', msg('n.loanTaken', { amount, n: s.loan.installment, d: LOAN.installmentDays }), 'loan-take', 0);
  return { ok: true };
}

/** Anaparayı nakit olarak hareket ettirir: kâr/gider istatistiğine girmez, defterde ayrı satırdır. */
function cashMove(sim: Sim, amount: number, cat: 'loan' | 'loan_repay') {
  const s = sim.state;
  s.cash += amount;
  s.today.byCategory[cat] = (s.today.byCategory[cat] ?? 0) + amount;
}

/** Borçtan `pay` kadar öder: faiz payı orantılı olarak gider yazılır. */
function pay(sim: Sim, payAmount: number) {
  const l = sim.state.loan;
  const debt = l.principal + l.interest;
  const p = Math.min(payAmount, debt);
  if (p <= 0) return 0;
  const intPart = Math.round((p * l.interest) / debt);
  const prinPart = p - intPart;
  l.interest -= intPart;
  l.principal -= prinPart;
  if (l.principal + l.interest < 1) { l.principal = 0; l.interest = 0; }
  if (intPart > 0) sim.expense(intPart, 'loan_interest');
  if (prinPart > 0) cashMove(sim, -prinPart, 'loan_repay');
  return p;
}

/** Erken ödeme. full: kalan anapara ödenir ve kalan faiz silinir (erken ödeme ödülü). */
export function repayLoan(sim: Sim, full: boolean): Check {
  const l = sim.state.loan;
  if (loanDebt(sim) <= 0) return { ok: false, reason: msg('r.loanNone') };
  if (full) {
    const need = Math.ceil(l.principal);
    if (sim.state.cash < need) return { ok: false, reason: msg('r.noMoney', { amount: need }) };
    cashMove(sim, -need, 'loan_repay');
    l.principal = 0;
    l.interest = 0;
  } else {
    const amt = Math.min(l.installment, loanDebt(sim));
    if (sim.state.cash < amt) return { ok: false, reason: msg('r.noMoney', { amount: amt }) };
    pay(sim, amt);
  }
  setInstallment(sim);
  if (loanDebt(sim) <= 0) sim.notify('success', msg('n.loanPaid'), 'loan-paid', 0);
  return { ok: true };
}

/**
 * Gün sonu (economy.dailyRollover, giderlerden sonra, nakit kontrolünden önce): taksit kesilir.
 * Kesinti nakit eksiye düşürebilir; bu durumda aşağıdaki nakit kuralı işler.
 */
export function loanDaily(sim: Sim) {
  const l = sim.state.loan;
  if (loanDebt(sim) <= 0) return;
  pay(sim, l.installment);
  if (loanDebt(sim) <= 0) { setInstallment(sim); sim.notify('success', msg('n.loanPaid'), 'loan-paid', 0); }
}

/**
 * İki gün üst üste eksi nakit (önceden iflas). Acil kredi verilebiliyorsa verilir ve true döner; verilemezse false
 * (çağıran iflas eder).
 */
export function rescueLoan(sim: Sim): boolean {
  const s = sim.state;
  const deficit = Math.max(0, -s.cash);
  const amount = Math.ceil((deficit + LOAN.rescueBuffer) / 500) * 500;
  const fee = Math.round(amount * LOAN.rescueFee);
  const cap = loanLimit(sim) * LOAN.hardCapMul;
  if (loanDebt(sim) + amount + fee > cap) return false;
  s.loan.principal += amount;
  s.loan.interest += fee;
  s.loan.rescues += 1;
  s.loan.taken += 1;
  setInstallment(sim);
  cashMove(sim, amount, 'loan');
  sim.emit({ type: 'loan_rescue', amount });
  sim.notify('warning', msg('n.loanRescue', { amount, fee }), 'loan-rescue', 0);
  return true;
}

/** Kayıt doğrulama: bozuk sayılar sıfırlanır. */
export function sanitizeLoan(x: unknown): LoanState {
  const o = (x ?? {}) as Partial<LoanState>;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
  const l: LoanState = { principal: n(o.principal), interest: n(o.interest), installment: n(o.installment), taken: Math.floor(n(o.taken)), rescues: Math.floor(n(o.rescues)) };
  const debt = l.principal + l.interest;
  if (debt > 0 && l.installment <= 0) l.installment = Math.ceil(debt / LOAN.installmentDays);
  if (debt <= 0) l.installment = 0;
  return l;
}
