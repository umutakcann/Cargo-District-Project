import { describe, expect, it } from 'vitest';
import fs from 'fs';
import { PRODUCTS } from '../src/config/balance';
import { CROPS } from '../src/sim/fields';
import { SYMBOL_ICONS } from '../src/ui/symbolIcons.generated';
import { HAND_ICONS } from '../src/ui/handIcons.generated';

// ProductIcon.tsx JSX içerir; eşlemeyi kaynak metinden okuruz (test ortamı DOM'suz).
const src = fs.readFileSync('src/ui/ProductIcon.tsx', 'utf8');
const mapOf = (name: string) => Object.fromEntries([...src.slice(src.indexOf(name)).split('};')[0].matchAll(/(\w+): '(\w+)'/g)].map((m) => [m[1], m[2]]));

describe('IKON-1 · ürün ve mahsul sembolleri', () => {
  it('her ürünün ve mahsulün kendi silueti var (renk tek başına değil)', () => {
    const prod = mapOf('PRODUCT_SYMBOL'), crop = mapOf('CROP_SYMBOL');
    expect(Object.keys(prod).sort()).toEqual(Object.keys(PRODUCTS).sort());
    expect(Object.keys(crop).sort()).toEqual(Object.keys(CROPS).sort());
    const names = [...Object.values(prod), ...Object.values(crop)];
    for (const n of names) expect(SYMBOL_ICONS[n], n).toBeTruthy();
    expect(new Set(names.map((n) => SYMBOL_ICONS[n])).size).toBe(names.length); // hepsi farklı çizim
    expect(new Set(Object.values(PRODUCTS).map((p) => p.color)).size).toBe(Object.keys(PRODUCTS).length);
  });

  it('arayüzde renkli nokta kalmadı; ürün gösterimi ProductIcon ile', () => {
    for (const f of fs.readdirSync('src/ui').filter((f) => f.endsWith('.tsx'))) {
      expect(fs.readFileSync(`src/ui/${f}`, 'utf8'), f).not.toMatch(/className="dot" style=\{\{ background: PRODUCTS/);
    }
  });

  it('envanter tüm arayüz ikonlarını listeliyor', () => {
    const md = fs.readFileSync('docs/IKON_ENVANTERI.md', 'utf8');
    for (const n of Object.keys(HAND_ICONS)) expect(md, n).toContain('`' + n + '`');
    for (const n of Object.keys(SYMBOL_ICONS)) expect(md, n).toContain('`' + n + '`');
  });
});
