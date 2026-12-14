import { describe, expect, it } from 'vitest';
import fs from 'fs';
import { PRODUCTS } from '../src/config/balance';
import { CROPS } from '../src/sim/fields';
import { UI_ICONS, UI_ICON_SOURCE } from '../src/ui/uiIcons.generated';

// 3.40.0 TASARIM-1: Design Pack V1 bağlantısı. ProductIcon.tsx JSX içerir; eşlemeyi kaynak metinden okuruz (DOM'suz test).
const src = fs.readFileSync('src/ui/ProductIcon.tsx', 'utf8');

describe('TASARIM-1 · ürün ve mahsul görselleri', () => {
  it('her ürün ve mahsulün paketten gelen kendi görseli var', () => {
    for (const id of [...Object.keys(PRODUCTS), ...Object.keys(CROPS)]) {
      expect(fs.existsSync(`src/assets/items/${id}.webp`), id).toBe(true);
      expect(fs.existsSync(`art/design-pack-v1/assets/items/${id}.png`), id).toBe(true);
      expect(src, id).toMatch(new RegExp(`assets/items/${id}\\.webp`));
    }
    const sizes = Object.keys(CROPS).concat(Object.keys(PRODUCTS)).map((id) => fs.statSync(`src/assets/items/${id}.webp`).size);
    expect(Math.max(...sizes)).toBeLessThan(16 * 1024); // tek HTML derlemesine gömülür: küçük kalmalı
  });

  it('arayüzde renkli nokta kalmadı; görsel süs, ad metinle veriliyor', () => {
    expect(src).toContain('alt=""');
    for (const f of fs.readdirSync('src/ui').filter((f) => f.endsWith('.tsx'))) {
      expect(fs.readFileSync(`src/ui/${f}`, 'utf8'), f).not.toMatch(/className="dot" style=\{\{ background: PRODUCTS/);
    }
  });
});

describe('TASARIM-1 · arayüz ikonları', () => {
  it('paketin 19 ikonu bağlı, speed_2x bilinçli olarak dışarıda', () => {
    const pack = Object.values(UI_ICON_SOURCE).filter((s) => s.startsWith('pack:')).map((s) => s.slice(5));
    expect(pack.length).toBe(19);
    const files = fs.readdirSync('art/design-pack-v1/assets/ui_icons').filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4));
    expect(files.filter((f) => !pack.includes(f))).toEqual(['speed_2x']);
    expect(UI_ICON_SOURCE.Truck).toBe('pack:fleet');
    expect(UI_ICON_SOURCE.Hammer).toBe('pack:build');
  });

  it('ikonlar yalnız güvenli çizim öğelerinden oluşuyor', () => {
    for (const [n, els] of Object.entries(UI_ICONS)) {
      expect(els.length, n).toBeGreaterThan(0);
      for (const [tag] of els) expect(['path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon'], n).toContain(tag);
    }
  });

  it('envanter tüm arayüz ikonlarını listeliyor; yayın ikonu seçilen aday (C) ile aynı', () => {
    const md = fs.readFileSync('docs/IKON_ENVANTERI.md', 'utf8');
    for (const n of Object.keys(UI_ICONS)) expect(md, n).toContain('`' + n + '`');
    expect(md).toContain('Seçilen yayın ikonu: C · Depo');
    expect(fs.existsSync('assets/icon-only.png')).toBe(true);
    expect(fs.existsSync('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')).toBe(true);
    expect(fs.existsSync('android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png')).toBe(true);
  });
});
