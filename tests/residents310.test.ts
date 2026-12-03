import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { acceptContract, completeContract } from '../src/sim/contracts';
import { RESIDENTS, RESIDENT_RULES, homeOf, makeRequest, residents, sanitizeResidents, tickWelcome } from '../src/sim/residents';
import { deserialize, serialize } from '../src/sim/save';
import { SIM_SECONDS_PER_GAME_HOUR } from '../src/config/balance';

const H = SIM_SECONDS_PER_GAME_HOUR;

describe('3.10 sakinler ve hoş geldin etkinliği', () => {
  it('her sakinin bir evi var ve isteği yol bulunabilir bir sözleşmeye dönüşür', () => {
    const sim = Sim.newGame();
    for (const d of RESIDENTS) {
      const home = homeOf(sim, d);
      expect(home, d.id).toBeTruthy();
      const c = makeRequest(sim, d);
      if (!c) continue; // kilitli müşteri (ör. AVM seviye kilidi) olabilir
      expect(c.residentId).toBe(d.id);
      expect(c.destId).toBe(home!.id);
      expect(c.product).toBe(d.wants.product);
      expect(c.quantity).toBe(d.wants.qty);
    }
  });

  it('ilk teslimattan önce başlamaz; sonra sakinler sırayla uğrar, sonunda ödül bir kez', () => {
    const sim = Sim.newGame();
    expect(tickWelcome(sim)).toBeNull();
    expect(residents(sim).welcome).toBe('idle');
    sim.state.progress.firstDeliveryAt = sim.state.time; // KISAYOL: ilk teslimat yapılmış say
    expect(tickWelcome(sim)).toBeNull();
    expect(residents(sim).welcome).toBe('running');
    const visits: string[] = [];
    let done = null as null | { reward: number };
    const cash0 = sim.state.cash;
    for (let i = 0; i < 10 && !done; i++) {
      sim.state.time += RESIDENT_RULES.visitGapHours * H; // KISAYOL: saat ileri
      const st = tickWelcome(sim);
      if (st?.kind === 'visit') visits.push(st.resident);
      if (st?.kind === 'done') done = st;
    }
    expect(visits).toEqual(RESIDENTS.filter((d) => homeOf(sim, d)).map((d) => d.id));
    expect(done?.reward).toBe(RESIDENT_RULES.welcomeReward);
    expect(sim.state.cash).toBe(cash0 + RESIDENT_RULES.welcomeReward);
    expect(tickWelcome(sim)).toBeNull(); // ikinci kez ödül yok
    expect(residents(sim).friendship.ayse).toBe(1);
  });

  it('istek teslim edilince dostluk artar ve teşekkür olayı yayılır', () => {
    const sim = Sim.newGame();
    const ayse = RESIDENTS[0];
    residents(sim).friendship.ayse = 1;
    const c = makeRequest(sim, ayse)!;
    expect(acceptContract(sim, c.id).ok).toBe(true);
    completeContract(sim, c, undefined); // KISAYOL: taşıma koşturulmadan tamamlanır
    expect(residents(sim).friendship.ayse).toBe(2);
    const ev = sim.drainEvents();
    expect(ev.game.some((e) => e.type === 'resident_thanks' && e.resident === 'ayse')).toBe(true);
  });

  it('kayıt/yükleme: durum korunur; bozuk değerler temizlenir; eski kayıtta alan yok', () => {
    const sim = Sim.newGame();
    expect(sim.state.residents).toBeUndefined(); // yeni oyunda simülasyon alanı oluşturmaz (eşitlik testleri)
    residents(sim).met.push('ayse'); residents(sim).friendship.ayse = 3;
    const back = deserialize(serialize(sim));
    expect(back.ok).toBe(true);
    if (back.ok) {
      expect(back.sim.state.residents?.met).toEqual(['ayse']);
      expect(back.sim.state.residents?.friendship.ayse).toBe(3);
    }
    expect(sanitizeResidents({ welcome: 'x', met: ['ayse', 'yok', 'ayse'], friendship: { ayse: -5, kemal: 2 } })).toEqual({
      welcome: 'idle', met: ['ayse'], nextVisitAt: null, rewarded: false, friendship: { kemal: 2 },
    });
  });
});
