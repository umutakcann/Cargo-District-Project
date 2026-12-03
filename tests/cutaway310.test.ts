import { describe, expect, it } from 'vitest';
import { crateColors, cutawayKind } from '../src/render/cutaway';
import { PRODUCTS } from '../src/config/balance';

describe('3.10 kesit görünümü (çatı kalkar)', () => {
  it('kasa renkleri gerçek stoktan, ürün oranında; üst sınır aşılmaz', () => {
    const c = crateColors({ raw_food: 30, goods: 10 }, 20, 5);
    expect(c.length).toBe(8);
    expect(c.filter((x) => x === PRODUCTS.raw_food.color).length).toBe(6);
    expect(c.filter((x) => x === PRODUCTS.goods.color).length).toBe(2);
    expect(crateColors({ raw_food: 500 }, 12, 5).length).toBe(12);
    expect(crateColors({}, 12)).toEqual([]);
  });
  it('tür eşlemesi: depo=raf, market=reyon, ev=masa; park/inşaat kesitsiz', () => {
    expect(cutawayKind('depot')).toBe('store');
    expect(cutawayKind('market')).toBe('shop');
    expect(cutawayKind('house')).toBe('home');
    expect(cutawayKind('park')).toBeNull();
    expect(cutawayKind('site')).toBeNull();
  });
});
