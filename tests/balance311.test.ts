// 3.11 denge: kararlar önemli olsun, ilerleme sindirilebilsin. Saf simülasyon botu (tests/helpers/balanceBot.ts) ile ölçülür.
// Ölçüm: 1× hızda 1 oyun günü = 12 gerçek dakika. Bot her 10 oyun dakikasında bir karar verir (insandan daha sık bakar).
import { describe, expect, it } from 'vitest';
import { avgOp, playBot } from './helpers/balanceBot';
import { Sim } from '../src/sim/sim';
import { estimate, generateContract, offerFlow } from '../src/sim/contracts';
import { CITY_DEMAND, CONTRACTS, LEVEL_XP } from '../src/config/balance';

const DAYS = 4;
// 3.11 teklif akışı nüfusa bağlı: karar karşılaştırması gerçekçi olsun diye iki oyuncu da şehir kurar, yalnız teklif seçimi farklı
const careful = playBot('builder', DAYS);
const careless = playBot('careless', DAYS, undefined, { build: true });
const passive = playBot('passive', DAYS);
const noCity = playBot('careful', 8);
const withCity = playBot('builder', 8);

describe('3.11 denge: kararlar önemli', () => {
  it('dikkatsiz oyuncu (her teklifi kabul eden) dikkatli oyuncudan belirgin az kazanır', () => {
    // iki oyuncu da şehre yatırım yaptığı için kasa değil işletme geliri (yatırımlar hariç) karşılaştırılır
    expect(avgOp(careless, 2, DAYS)).toBeLessThan(avgOp(careful, 2, DAYS) * 0.75);
  });
  it('dikkatsiz oyuncu iş kaçırır, ceza öder ve itibarı düşer; dikkatli oyuncu kaçırmaz', () => {
    expect(careless.days[DAYS - 1].failed).toBeGreaterThanOrEqual(5);
    expect(Math.min(...careless.days.map((d) => d.rep))).toBeLessThan(40);
    expect(careful.days[DAYS - 1].failed).toBeLessThanOrEqual(2);
  });
  it('hiçbir şey yapmayan oyuncu her gün para kaybeder ama ilk günlerde batmaz', () => {
    const c = passive.days.map((d) => d.cash);
    for (let i = 1; i < c.length; i++) expect(c[i]).toBeLessThan(c[i - 1]);
    expect(c[c.length - 1]).toBeGreaterThan(0);
  });
  it('yanlış araç zarar ettirir: az yükü uzak yola tırla taşımak eksiye düşer, minibüsle kârlı', () => {
    const sim = Sim.newGame();
    let found = false;
    for (let i = 0; i < 400 && !found; i++) {
      const c = generateContract(sim);
      if (!c) continue;
      if (c.quantity <= 20 && c.routeTiles >= 18) {
        expect(estimate(sim, c, 'van').profit).toBeGreaterThan(0);
        expect(estimate(sim, c, 'truck').profit).toBeLessThan(0);
        found = true;
      }
      sim.state.contracts = sim.state.contracts.filter((x) => x.id !== c.id);
    }
    expect(found).toBe(true);
  });
  it('3.11 şehir para kazandırır: şehir kuran oyuncunun 6–8. gün işletme geliri (yatırımlar hariç), hiç kurmayandan en az %30 fazla', () => {
    expect(withCity.days[7].pop).toBeGreaterThan(150);
    expect(noCity.days[7].pop).toBe(0);
    expect(avgOp(withCity, 6, 8)).toBeGreaterThan(avgOp(noCity, 6, 8) * 1.3);
  });
  it('3.11 nüfus teklif akışını büyütür: sınır artar, aralık kısalır, üst sınırda durur', () => {
    const sim = Sim.newGame();
    const f0 = offerFlow(sim);
    expect(f0.pop).toBe(0);
    expect(f0.maxOpen).toBe(CITY_DEMAND.baseOpen);
    const h = { kind: 'house', residents: 150 } as unknown as (typeof sim.state.buildings)[number];
    sim.state.buildings.push(h);
    const f1 = offerFlow(sim);
    expect(f1.maxOpen).toBeGreaterThan(f0.maxOpen);
    expect(f1.interval).toBeLessThan(f0.interval);
    h.residents = 5000;
    const f2 = offerFlow(sim);
    expect(f2.maxOpen).toBe(CITY_DEMAND.maxOpen);
    expect(f2.interval).toBe(CITY_DEMAND.minInterval);
    expect(f2.nextAt).toBeNull();
  });
  it('3.11 erken teslim ödülü bir hedef: dikkatli oyuncuda işlerin hepsi değil bir kısmı erken sayılır', () => {
    expect(withCity.earlyShare).toBeGreaterThan(0.15);
    expect(withCity.earlyShare).toBeLessThan(0.8); // eski kuralda %90+
    expect(CONTRACTS.earlyParMul).toBeLessThanOrEqual(1);
  });
  it('müşteri pazarlığı: aynı rotada teklif fiyatı ±%30 oynar', () => {
    expect(CONTRACTS.payVariance).toBeGreaterThanOrEqual(0.2);
  });
});

describe('3.11 denge: ilerleme hızı', () => {
  it('ilk 12 dakikada (1 oyun günü) dikkatli oyuncu en çok seviye 4 (eski: 6)', () => {
    expect(careful.days[0].level).toBeLessThanOrEqual(4);
  });
  it('seviye 2 hızlı gelir (ilk ödül), seviye 5 en erken ~20 dk, seviye 7 en erken ~45 dk', () => {
    expect(careful.levelAt[2]).toBeLessThan(8);
    expect(careful.levelAt[5]).toBeGreaterThan(20);
    if (careful.levelAt[7] !== undefined) expect(careful.levelAt[7]).toBeGreaterThan(45);
  });
  it('seviye eğrisi artan ve eskisinden ≈3 kat yavaş', () => {
    for (let i = 1; i < LEVEL_XP.length; i++) expect(LEVEL_XP[i]).toBeGreaterThan(LEVEL_XP[i - 1]);
    expect(LEVEL_XP[LEVEL_XP.length - 1]).toBeGreaterThanOrEqual(3 * 4600);
  });
});

describe('3.11 eski kayıt ve yeni seviye eğrisi', () => {
  it('eski kurallarla kazanılmış seviye korunur, XP o seviyenin başına çekilir (çubuk eksi görünmez)', async () => {
    const { serialize, deserialize } = await import('../src/sim/save');
    const sim = Sim.newGame();
    sim.state.progress.level = 6; sim.state.progress.xp = 1300; // eski eğride seviye 6
    const r = deserialize(serialize(sim));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sim.state.progress.level).toBe(6);
    expect(r.sim.state.progress.xp).toBe(LEVEL_XP[5]);
    expect(r.sim.levelProgress().frac).toBe(0);
  });
});
