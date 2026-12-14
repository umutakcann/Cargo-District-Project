import { describe, expect, it } from 'vitest';
import { dailyStreakInfo, emptyRecords, parseRecords, recordResult, weekOf } from '../src/game/dailyRoute';

const play = (r: ReturnType<typeof emptyRecords>, ...keys: string[]) => { for (const k of keys) recordResult(r, k, 10); };

describe('CANLI-1 · gün serisi + haftalık mola günü', () => {
  it('hafta pazartesi başlar (UTC, yaz saatinden bağımsız)', () => {
    expect(weekOf('2026-11-09')).toBe(weekOf('2026-11-15')); // pzt–paz
    expect(weekOf('2026-11-16')).not.toBe(weekOf('2026-11-15'));
    expect(weekOf('2026-03-29')).toBe(weekOf('2026-03-23')); // yaz saati geçişi haftası
  });

  it('haftada bir boş gün seriyi kırmaz, seriye eklenmez', () => {
    const r = emptyRecords();
    play(r, '2026-11-09', '2026-11-10', '2026-11-12'); // 11 çarşamba boş
    const i = dailyStreakInfo(r, '2026-11-12');
    expect(i.streak).toBe(3);
    expect(i.restDays).toEqual(['2026-11-11']);
    expect(i.restUsedThisWeek).toBe(true);
  });

  it('aynı haftada ikinci boş gün seriyi kırar', () => {
    const r = emptyRecords();
    play(r, '2026-11-09', '2026-11-11', '2026-11-13'); // 10 ve 12 boş, ikisi de aynı hafta
    expect(dailyStreakInfo(r, '2026-11-13').streak).toBe(2); // 13, 11 (12 mola) → 10'da hak yok
  });

  it('farklı haftalarda birer mola hakkı ayrı ayrı', () => {
    const r = emptyRecords();
    play(r, '2026-11-13', '2026-11-15', '2026-11-16', '2026-11-18'); // 14 (cmt) ve 17 (sal) boş
    const i = dailyStreakInfo(r, '2026-11-18');
    expect(i.streak).toBe(4);
    expect(i.restDays).toEqual(['2026-11-17', '2026-11-14']);
  });

  it('ard arda iki boş gün kopar; bugün oynanmadıysa dünkü boşluk mola olabilir', () => {
    const r = emptyRecords();
    play(r, '2026-11-09', '2026-11-10');
    expect(dailyStreakInfo(r, '2026-11-12').streak).toBe(2); // 11 mola, 12 henüz bitmedi
    expect(dailyStreakInfo(r, '2026-11-13').streak).toBe(0); // 11 ve 12 boş
  });

  it('yeniden açılışta korunur: kayıt JSON gidiş-dönüşü aynı seriyi verir; bozuk kayıt boş seri', () => {
    const r = emptyRecords();
    play(r, '2026-11-09', '2026-11-10', '2026-11-12');
    const back = parseRecords(JSON.stringify(r));
    expect(dailyStreakInfo(back, '2026-11-12')).toEqual(dailyStreakInfo(r, '2026-11-12'));
    expect(dailyStreakInfo(parseRecords('{bozuk'), '2026-11-12').streak).toBe(0);
    expect(dailyStreakInfo(parseRecords(JSON.stringify({ days: { 'x': { best: 1, tries: 1 }, '2026-11-12': { best: 'a', tries: 1 } } })), '2026-11-12').streak).toBe(0);
  });
});

import { Sim } from '../src/sim/sim';
import { generateContract } from '../src/sim/contracts';
import { WEEK_THEMES, weekTheme, weekThemeDaysLeft } from '../src/game/weekTheme';

describe('CANLI-1 · haftalık tema', () => {
  it('hafta içinde sabit, haftalar arasında üç tema sırayla döner', () => {
    const a = weekTheme('2026-11-09');
    for (const d of ['10', '11', '12', '13', '14', '15']) expect(weekTheme(`2026-11-${d}`)).toBe(a);
    const ids = ['2026-11-09', '2026-11-16', '2026-11-23'].map((k) => weekTheme(k).id);
    expect(new Set(ids).size).toBe(3);
    expect(weekTheme('2026-11-30')).toBe(a);
    expect(weekThemeDaysLeft('2026-11-09')).toBe(7);
    expect(weekThemeDaysLeft('2026-11-15')).toBe(1);
  });

  it('tema ürününün teklif ödemesi ×1,2; diğer ürünler ve rastgele sıra değişmez', () => {
    const run = (boost: Sim['weekBoost']) => {
      const sim = Sim.newGame(7);
      sim.weekBoost = boost;
      const out = [];
      for (let i = 0; i < 12; i++) { const c = generateContract(sim); if (c) out.push(c); }
      return out;
    };
    const base = run(null);
    const th = WEEK_THEMES.find((w) => base.some((c) => c.product === w.product))!;
    const boosted = run({ product: th.product, mul: th.mul });
    expect(boosted.length).toBe(base.length);
    let hits = 0;
    boosted.forEach((c, i) => {
      const b = base[i];
      expect(c.product).toBe(b.product); expect(c.quantity).toBe(b.quantity);
      if (c.product === th.product) { hits++; expect(Math.abs(c.payment - b.payment * th.mul)).toBeLessThanOrEqual(1); }
      else expect(c.payment).toBe(b.payment);
    });
    expect(hits).toBeGreaterThan(0);
  });
});
