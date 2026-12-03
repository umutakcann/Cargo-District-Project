import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { dailyRollover } from '../src/sim/economy';
import { deserialize, serialize } from '../src/sim/save';
import { DEPOT, LOAN, OFFLINE, VEHICLE_TYPES } from '../src/config/balance';
import { companyAssets, loanDebt, loanLimit, loanOptions, repayLoan, takeLoan } from '../src/sim/loan';
import { accrueOffline, claimOffline, markSeen, offlineRatePerHour, passiveNet } from '../src/sim/offline';
import { claimOrder, claimableOrders, countOrder, currentStreak, orderProgress, prevDateKey, refreshOrders, streakBonus } from '../src/sim/orders';
import type { DeliveryLine } from '../src/sim/types';

const H = 3_600_000;

/** Test kurulumu (KISAYOL): hattı doğrudan durum olarak ekler; gerçek sefer yapılmaz. Yalnız çevrimdışı gelir koşulunu sağlar. */
function addRunningLine(sim: Sim) {
  const v = sim.state.vehicles[0];
  const line = { id: 'lnT', num: 1, sourceId: 'x', destId: 'y', product: 'processed_food', vehicleId: v.id, maxLoad: 10, targetStock: 40, minLoad: 5, active: true, status: 'running', trips: 0, moved: 0 } as DeliveryLine;
  sim.state.lines.push(line);
  v.lineId = line.id;
  return line;
}

describe('3.6 kredi', () => {
  it('limit varlığa göre; seçenekler limitin %25/%50/%100\'ü; açık borçta yeni kredi yok', () => {
    const sim = Sim.newGame();
    const lim = loanLimit(sim);
    expect(lim).toBe(Math.floor(Math.min(LOAN.maxLimit, Math.max(LOAN.minLimit, companyAssets(sim) * LOAN.assetRatio)) / 1000) * 1000);
    const opts = loanOptions(sim);
    expect(opts[opts.length - 1]).toBe(lim);
    expect(takeLoan(sim, opts[0]).ok).toBe(true);
    expect(loanOptions(sim)).toEqual([]);
    expect(takeLoan(sim, opts[0]).ok).toBe(false);
    expect(takeLoan(Sim.newGame(), 1234).ok).toBe(false);
  });

  it('anapara kâr/gider değildir, şirket değerini şişirmez; taksitte yalnız faiz payı gider olur', () => {
    const sim = Sim.newGame();
    const value0 = sim.companyValue();
    const cash0 = sim.state.cash;
    expect(takeLoan(sim, 5000).ok).toBe(true);
    expect(sim.state.cash).toBe(cash0 + 5000);
    expect(sim.state.today.income).toBe(0);
    expect(sim.companyValue()).toBe(value0 - 500); // borç = 5000 + %10 faiz
    expect(loanDebt(sim)).toBe(5500);
    expect(sim.state.loan.installment).toBe(Math.ceil(5500 / LOAN.installmentDays));
    // gün sonu: araç ve depo giderleri + bir taksit
    const fixed = sim.state.vehicles.reduce((a, v) => a + VEHICLE_TYPES[v.type].dailyCost, 0) + DEPOT.dailyCost * sim.ownedDepots().length; // 3.11: depo gideri balance'tan
    const before = sim.state.cash;
    dailyRollover(sim);
    const inst = Math.ceil(5500 / LOAN.installmentDays);
    expect(before - sim.state.cash).toBe(fixed + inst);
    const interestPart = Math.round((inst * 500) / 5500);
    expect(sim.state.yesterday.expense).toBe(fixed + interestPart); // anapara payı gider sayılmadı
    expect(loanDebt(sim)).toBe(5500 - inst);
  });

  it('8 günde kapanır; erken kapatma kalan faizi siler', () => {
    const a = Sim.newGame();
    takeLoan(a, 5000);
    for (let i = 0; i < LOAN.installmentDays; i++) dailyRollover(a);
    expect(loanDebt(a)).toBe(0);
    expect(a.state.loan.installment).toBe(0);
    const b = Sim.newGame();
    takeLoan(b, 5000);
    dailyRollover(b);
    const principal = Math.ceil(b.state.loan.principal);
    const cash = b.state.cash;
    expect(repayLoan(b, true).ok).toBe(true);
    expect(b.state.cash).toBe(cash - principal);
    expect(loanDebt(b)).toBe(0);
    expect(repayLoan(b, true).ok).toBe(false);
  });

  it('iki gün eksi nakit: iflas yerine acil kredi; borç tavanı aşılırsa iflas', () => {
    const sim = Sim.newGame();
    sim.state.cash = -1000; // KISAYOL: nakit doğrudan eksiye çekildi
    dailyRollover(sim);
    expect(sim.state.negativeDays).toBe(1);
    expect(sim.state.bankrupt).toBe(false);
    dailyRollover(sim);
    expect(sim.state.bankrupt).toBe(false);
    expect(sim.state.loan.rescues).toBe(1);
    expect(sim.state.cash).toBeGreaterThan(0);
    expect(sim.state.negativeDays).toBe(0);
    expect(sim.events.game.some((e) => e.type === 'loan_rescue')).toBe(true);

    const deep = Sim.newGame();
    deep.state.cash = -1_000_000; // KISAYOL: kurtarılamayacak açık
    dailyRollover(deep);
    dailyRollover(deep);
    expect(deep.state.bankrupt).toBe(true);
  });
});

describe('3.6 çevrimdışı hat geliri', () => {
  function ready() {
    const sim = Sim.newGame();
    addRunningLine(sim);
    sim.state.offline.avgPassive = 2000; // KISAYOL: gün sonu ortalaması doğrudan verildi
    markSeen(sim, 1_000_000);
    return sim;
  }

  it('çalışan hat yoksa ya da ortalama yoksa kazanç yok', () => {
    const sim = Sim.newGame();
    sim.state.offline.avgPassive = 2000;
    markSeen(sim, 0);
    expect(accrueOffline(sim, 5 * H)).toBe(0);
    const s2 = Sim.newGame();
    addRunningLine(s2);
    markSeen(s2, 0);
    expect(accrueOffline(s2, 5 * H)).toBe(0);
  });

  it('saat başı = ortalamanın %25\'i; en çok 8 saat; kısa ayrılık ve geri alınan saat sayılmaz', () => {
    const sim = ready();
    expect(offlineRatePerHour(sim)).toBe(500);
    expect(accrueOffline(sim, 1_000_000 + 5 * 60_000)).toBe(0);
    expect(accrueOffline(sim, 1_000_000 - H)).toBe(0); // saat geri alındı
    const s2 = ready();
    expect(accrueOffline(s2, 1_000_000 + 2 * H)).toBe(1000);
    const s3 = ready();
    expect(accrueOffline(s3, 1_000_000 + 30 * H)).toBe(500 * OFFLINE.capHours);
    // ard arda dönüşler tavanı büyütmez
    expect(accrueOffline(s3, 1_000_000 + 60 * H)).toBe(500 * OFFLINE.capHours);
  });

  it('teklif kayda yazılır, yeniden yüklemek ikinci kez üretmez; reklamla bir kez ikiye katlanır', () => {
    const sim = ready();
    accrueOffline(sim, 1_000_000 + 4 * H);
    const r = deserialize(serialize(sim));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const loaded = r.sim;
    expect(loaded.state.offline.pending).toBe(2000);
    expect(accrueOffline(loaded, 1_000_000 + 4 * H + 1000)).toBe(2000);
    const cash = loaded.state.cash;
    expect(claimOffline(loaded, 'offline_double:x1').ok).toBe(true);
    expect(loaded.state.cash).toBe(cash + 4000);
    expect(claimOffline(loaded, 'offline_double:x1').ok).toBe(false);
    expect(claimOffline(loaded).ok).toBe(false);
  });

  it('gün sonu ortalaması pasif kalemlerden ve hat araç giderinden', () => {
    const sim = Sim.newGame();
    addRunningLine(sim);
    sim.income(3000, 'market_sales');
    sim.income(5000, 'contract'); // sözleşme geliri pasif sayılmaz
    expect(passiveNet(sim, sim.state.today)).toBe(3000 - VEHICLE_TYPES.van.dailyCost);
    dailyRollover(sim);
    expect(sim.state.offline.avgPassive).toBeGreaterThan(0);
  });
});

describe('3.6 günlük siparişler', () => {
  it('gün başına en çok 3 sipariş (yeni oyunda 2), aynı gün ve aynı tohumda aynı; ilerleme açıldıktan sonrasından sayılır', () => {
    const a = Sim.newGame(), b = Sim.newGame();
    a.state.progress.totalDeliveries = 7; b.state.progress.totalDeliveries = 7;
    expect(refreshOrders(a, '2026-11-01')).toBe(true);
    expect(refreshOrders(a, '2026-11-01')).toBe(false);
    refreshOrders(b, '2026-11-01');
    expect(a.state.orders.list.length).toBe(2); // yeni oyunda yalnız teslimat ve erken teslimat türleri açık
    expect(a.state.orders.list.map((o) => [o.kind, o.target])).toEqual(b.state.orders.list.map((o) => [o.kind, o.target]));
    const d = a.state.orders.list.find((o) => o.kind === 'deliver')!;
    expect(orderProgress(a, d).cur).toBe(0);
  });

  it('üç tür açıkken 3 farklı sipariş; tamamlanınca bir kez toplanır, üçü bitince seri bonusu', () => {
    const sim = Sim.newGame();
    addRunningLine(sim); // line_trips türü açılır
    refreshOrders(sim, '2026-11-01');
    const list = sim.state.orders.list;
    expect(list.length).toBe(3);
    expect(new Set(list.map((o) => o.kind)).size).toBe(3);
    // KISAYOL: sayaçlar doğrudan artırıldı (gerçek teslimat yerine)
    sim.state.progress.totalDeliveries += 10;
    sim.state.progress.earlyDeliveries += 10;
    countOrder(sim, 'lineTrips', 10);
    expect(claimableOrders(sim)).toBe(3);
    const cash = sim.state.cash;
    for (const o of list.slice(0, 2)) expect(claimOrder(sim, o.id).ok).toBe(true);
    expect(claimOrder(sim, list[0].id).ok).toBe(false);
    const r = claimOrder(sim, list[2].id);
    expect(r.ok && r.bonus).toBe(streakBonus(1));
    expect(sim.state.cash).toBe(cash + list.reduce((a, o) => a + o.money, 0) + streakBonus(1));
    expect(currentStreak(sim)).toBe(1);
  });

  it('ertesi gün: toplanmamış tamamlanmış ödül kendiliğinden verilir, seri ardışık günde artar, gün atlanınca 1', () => {
    const sim = Sim.newGame();
    refreshOrders(sim, '2026-11-01');
    sim.state.progress.totalDeliveries += 20; sim.state.progress.earlyDeliveries += 20;
    const cash = sim.state.cash;
    refreshOrders(sim, '2026-11-02');
    expect(sim.state.cash).toBeGreaterThan(cash); // otomatik ödeme
    expect(sim.state.orders.streak).toBe(1);
    for (const o of sim.state.orders.list) { sim.state.progress.totalDeliveries += 20; sim.state.progress.earlyDeliveries += 20; void o; }
    for (const o of sim.state.orders.list) claimOrder(sim, o.id);
    expect(sim.state.orders.streak).toBe(2);
    refreshOrders(sim, '2026-11-05');
    sim.state.progress.totalDeliveries += 20; sim.state.progress.earlyDeliveries += 20;
    for (const o of sim.state.orders.list) claimOrder(sim, o.id);
    expect(sim.state.orders.streak).toBe(1);
    // takvim geri giderse siparişler korunur
    expect(refreshOrders(sim, '2026-11-03')).toBe(false);
    expect(prevDateKey('2026-03-01')).toBe('2026-02-28');
  });
});

describe('3.6 kayıt v12', () => {
  it('v11 kaydı açılır, yeni alanlar boş başlar; eski para/ilerleme korunur', () => {
    const sim = Sim.newGame();
    sim.state.cash = 12345;
    const st = JSON.parse(JSON.stringify(sim.state));
    delete st.offline; delete st.orders; delete st.loan;
    st.version = 11;
    const json = JSON.stringify({ version: 11, savedAt: new Date().toISOString(), state: st });
    const r = deserialize(json);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(11);
    expect(r.sim.state.cash).toBe(12345);
    expect(r.sim.state.loan.principal).toBe(0);
    expect(r.sim.state.orders.list).toEqual([]);
    expect(r.sim.state.offline.lastSeen).toBe(null);
  });

  it('bozuk değerler sıfırlanır', () => {
    const sim = Sim.newGame();
    const st = JSON.parse(JSON.stringify(sim.state));
    st.loan = { principal: -5, interest: 'x', installment: NaN };
    st.offline = { lastSeen: 'dün', pending: -3, pendingHours: 999 };
    st.orders = { date: 'bugün', list: [{ id: 1 }], streak: -2 };
    const r = deserialize(JSON.stringify({ version: 12, savedAt: '', state: st }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(loanDebt(r.sim)).toBe(0);
    expect(r.sim.state.offline).toEqual({ lastSeen: null, avgPassive: null, pending: 0, pendingHours: 0 });
    expect(r.sim.state.orders.date).toBe(null);
    expect(r.sim.state.orders.list).toEqual([]);
    expect(r.sim.state.orders.streak).toBe(0);
  });
});
