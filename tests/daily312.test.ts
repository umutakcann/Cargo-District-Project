import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { SIM_DT } from '../src/config/balance';
import { DAILY, dailyHoursLeft, dailyOver, dailyScore, dailySeed, dailyStart, dailyStreak, emptyRecords, parseRecords, recordResult } from '../src/game/dailyRoute';

describe('3.12 Günün Rotası', () => {
  it('aynı tarih → aynı tohum ve aynı şehir; farklı tarih → farklı tohum', () => {
    expect(dailySeed('2026-11-10')).toBe(dailySeed('2026-11-10'));
    expect(dailySeed('2026-11-10')).not.toBe(dailySeed('2026-11-11'));
    const a = Sim.newGame(dailySeed('2026-11-10')), b = Sim.newGame(dailySeed('2026-11-10'));
    expect(a.map.tiles.join()).toBe(b.map.tiles.join());
    expect(a.state.buildings.map((x) => `${x.id}:${x.x},${x.y}`)).toEqual(b.state.buildings.map((x) => `${x.id}:${x.x},${x.y}`));
  });

  it('puan = kâr + teslimat bonusu − başarısız iş cezası; negatif olmaz', () => {
    const sim = Sim.newGame(dailySeed('2026-11-10'));
    const st = dailyStart(sim, '2026-11-10');
    sim.state.cash += 1234;
    sim.state.progress.totalDeliveries += 3;
    sim.state.progress.failedContracts += 1;
    const s = dailyScore(sim, st);
    expect(s).toEqual({ profit: 1234, deliveries: 3, failed: 1, score: 1234 + 3 * DAILY.deliveryBonus - DAILY.failPenalty });
    sim.state.cash -= 100_000;
    expect(dailyScore(sim, st).score).toBe(0);
  });

  it('süre bir oyun günü: 24 saatten geri sayar ve gün sonunda biter', () => {
    const sim = Sim.newGame(dailySeed('2026-11-10'));
    const st = dailyStart(sim, '2026-11-10');
    expect(dailyHoursLeft(sim, st)).toBeCloseTo(24, 5);
    expect(dailyOver(sim, st)).toBe(false);
    const steps = Math.ceil(DAILY.durationSec / SIM_DT) + 1;
    for (let i = 0; i < steps; i++) sim.step(SIM_DT);
    expect(dailyOver(sim, st)).toBe(true);
    expect(sim.state.day).toBe(st.day + 1); // gün kapanışı (giderler) puana dahil
    expect(dailyHoursLeft(sim, st)).toBe(0);
  });

  it('kişisel en iyi ve deneme sayısı; rekor yalnız geçilince', () => {
    const r = emptyRecords();
    expect(recordResult(r, '2026-11-10', 500).record).toBe(true);
    expect(recordResult(r, '2026-11-10', 300).record).toBe(false);
    expect(recordResult(r, '2026-11-10', 800)).toEqual({ record: true, prevBest: 500 });
    expect(r.days['2026-11-10']).toEqual({ best: 800, tries: 3 });
  });

  it('gün serisi: bugün oynanmadıysa dünden geriye sayar; iki boş günde kopar', () => {
    const r = emptyRecords();
    for (const k of ['2026-11-07', '2026-11-08', '2026-11-09']) recordResult(r, k, 10);
    expect(dailyStreak(r, '2026-11-10')).toBe(3); // bugün henüz oynanmadı
    recordResult(r, '2026-11-10', 10);
    expect(dailyStreak(r, '2026-11-10')).toBe(4);
    expect(dailyStreak(r, '2026-11-12')).toBe(4); // 11'i kaçırdı: 3.37 haftalık mola günü
    expect(dailyStreak(r, '2026-11-13')).toBe(0); // 11 ve 12 boş: kopar
    // ay sınırı
    const m = emptyRecords();
    recordResult(m, '2026-10-31', 1); recordResult(m, '2026-11-01', 1);
    expect(dailyStreak(m, '2026-11-01')).toBe(2);
  });

  it('bozuk kayıt güvenle okunur; eski günler budanır', () => {
    expect(parseRecords('{bozuk')).toEqual({ days: {} });
    expect(parseRecords(JSON.stringify({ days: { 'x': { best: 1, tries: 1 }, '2026-11-10': { best: 'a', tries: 1 }, '2026-11-09': { best: 5.4, tries: 2 } } }))).toEqual({ days: { '2026-11-09': { best: 5, tries: 2 } } });
    const r = emptyRecords();
    for (let i = 0; i < DAILY.keepDays + 10; i++) recordResult(r, `2026-01-${String(1 + (i % 28)).padStart(2, '0')}`.replace('2026-01', `2026-${String(1 + Math.floor(i / 28)).padStart(2, '0')}`), i);
    expect(Object.keys(r.days).length).toBeLessThanOrEqual(DAILY.keepDays);
  });
});
