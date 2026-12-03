import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { FREEPLAY, nextTier, tickFreePlay, trackValue, claimedTiers } from '../src/sim/freeplay';
import { deserialize, serialize } from '../src/sim/save';
import type { Building } from '../src/sim/types';

/** Serbest oyun: iki bölüm bitmiş, doğrudan durum kurulumu (simülasyonun hesapladığı alanlar elle verilir). */
function freeSim() {
  const sim = Sim.newGame();
  sim.state.chapter.completed = true;
  sim.state.chapter2.completed = true;
  return sim;
}
function addHouse(sim: Sim, residents: number, svc: Building['svc'] = {}) {
  const b = { ...sim.state.buildings.find((x) => x.kind === 'market')!, id: `h${sim.state.nextId++}`, kind: 'house', builtBy: 'player', residents, svc, supplied: !!svc?.market, construction: undefined, x: 0, y: 0, w: 1, h: 1 } as unknown as Building;
  sim.state.buildings.push(b);
  return b;
}

describe('serbest oyun hedefleri', () => {
  it('bölüm 2 bitmeden ödül verilmez; bitince kademe bir kez verilir', () => {
    const sim = freeSim();
    sim.state.chapter2.completed = false;
    sim.state.progress.totalDeliveries = 60;
    sim.state.progress.failedContracts = 20; // verimlilik %75: bu testte yalnızca teslimat hedefi tetiklenir
    const cash = sim.state.cash;
    tickFreePlay(sim);
    expect(sim.state.cash).toBe(cash);
    sim.state.chapter2.completed = true;
    tickFreePlay(sim);
    expect(sim.state.freePlay.claimed).toContain('deliveries:0');
    expect(sim.state.cash).toBe(cash + FREEPLAY.find((d) => d.id === 'deliveries')!.tiers[0].reward.money);
    const after = sim.state.cash;
    for (let i = 0; i < 5; i++) tickFreePlay(sim);
    expect(sim.state.cash).toBe(after); // ikinci kez ödeme yok
  });

  it('kayıt/yükleme ödülü tekrar vermez; değer düşüp yükselse de kademe tekrar ödenmez', () => {
    const sim = freeSim();
    sim.state.progress.totalDeliveries = 55;
    sim.state.progress.failedContracts = 20;
    tickFreePlay(sim);
    const cash = sim.state.cash;
    const r = deserialize(serialize(sim));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    tickFreePlay(r.sim);
    expect(r.sim.state.cash).toBe(cash);
    expect(r.sim.state.freePlay.claimed).toEqual(['deliveries:0']);
    r.sim.state.progress.totalDeliveries = 10;
    tickFreePlay(r.sim);
    r.sim.state.progress.totalDeliveries = 60;
    tickFreePlay(r.sim);
    expect(r.sim.state.cash).toBe(cash);
  });

  it('aynı çağrıda hedef başına en çok bir kademe; sonraki kademe sırayla', () => {
    const sim = freeSim();
    sim.state.progress.totalDeliveries = 1000;
    tickFreePlay(sim);
    expect(claimedTiers(sim, 'deliveries')).toBe(1);
    tickFreePlay(sim); tickFreePlay(sim); tickFreePlay(sim);
    expect(claimedTiers(sim, 'deliveries')).toBe(3);
    expect(nextTier(sim, 'deliveries')).toBeNull();
  });

  it('hizmet kapsamı en az 6 konut ister; verimlilik en az 30 sonuçlanmış teslimat ister', () => {
    const sim = freeSim();
    const full = { market: 'm', park: 'p', school: 's', clinic: 'c', fire: 'f', police: 'po' };
    for (let i = 0; i < 5; i++) addHouse(sim, 10, full);
    expect(trackValue(sim, 'coverage')).toMatchObject({ cur: 100, eligible: false });
    addHouse(sim, 10, { market: 'm', park: 'full' }); // 'full' (kapasite dolu) erişim sayılmaz
    const v = trackValue(sim, 'coverage');
    expect(v.eligible).toBe(true);
    expect(v.cur).toBe(Math.floor((100 * (30 + 1)) / 36));
    sim.state.progress.totalDeliveries = 20; sim.state.progress.failedContracts = 0;
    expect(trackValue(sim, 'efficiency').eligible).toBe(false);
    sim.state.progress.totalDeliveries = 28; sim.state.progress.failedContracts = 2;
    expect(trackValue(sim, 'efficiency')).toMatchObject({ cur: 93, eligible: true });
  });

  it('nüfus ve uzmanlık şehrin durumundan ölçülür', () => {
    const sim = freeSim();
    addHouse(sim, 50); addHouse(sim, 40.7);
    expect(trackValue(sim, 'population').cur).toBe(90);
    const h = addHouse(sim, 5); h.district = 'east';
    sim.state.districts.east.identity = 'tour';
    expect(trackValue(sim, 'specialization').cur).toBe(1);
  });

  it('v6 kaydı v7ye geçerken serbest oyun ve görünüm alanları boş başlar', () => {
    const sim = freeSim();
    const json = serialize(sim).replace(/"version":\d+/, '"version":6').replace(/,"freePlay":\{[^}]*\}/, '').replace(/,"looks":\{.*?"defaults":\{\}\}/, '');
    const st = JSON.parse(json);
    delete st.state.freePlay; delete st.state.looks; st.checksum = undefined; st.state.version = 6;
    const r = deserialize(JSON.stringify(st));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(6);
    expect(r.sim.state.freePlay).toEqual({ claimed: [] });
    expect(r.sim.state.looks).toEqual({ buildings: {}, vehicles: {}, decor: [], defaults: {} });
  });
});
