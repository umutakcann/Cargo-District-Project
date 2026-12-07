import { describe, expect, it } from 'vitest';
import { dailyShareText, iconRow, SHARE_MAX_ICONS } from '../src/game/shareCard';
import { photoLayout, PHOTO_FRAMES, PHOTO_MAX_EDGE } from '../src/render/photoFrame';
import { eventCardVisible } from '../src/game/uiBlocking';
import { setLang } from '../src/i18n';

(globalThis as { document?: unknown }).document ??= { documentElement: {} };

const R = (deliveries: number, failed: number, score: number) => ({ profit: score, deliveries, failed, score });

describe('SOS-1 share text', () => {
  it('spoiler-free: date, emoji counts, score, streak, hashtag; no URL or personal data', () => {
    setLang('tr');
    const s = dailyShareText({ key: '2026-12-07', result: R(4, 1, 1234), streak: 3, record: true });
    expect(s.split('\n')).toEqual([
      'Cargo District · Günün Rotası 2026-12-07',
      '📦📦📦📦',
      '❌',
      'Puan 1.234 · ⭐ Rekor · 🔥 3 gün seri',
      '#CargoDistrict',
    ].map((l, i) => (i === 3 ? expect.stringMatching(/^Puan 1\.234 · ⭐ Rekor · 🔥 /) : l)));
    expect(s).not.toMatch(/https?:|www\.|@/);
  });
  it('caps the emoji row and writes the rest as +n', () => {
    expect(iconRow('📦', 0)).toBe('');
    expect(iconRow('📦', SHARE_MAX_ICONS + 7)).toBe('📦'.repeat(SHARE_MAX_ICONS) + ' +7');
  });
  it('no deliveries / no failures / no streak lines collapse; English works', () => {
    setLang('en');
    const s = dailyShareText({ key: '2026-12-07', result: R(0, 0, 0), streak: 0, record: false });
    expect(s).toBe('Cargo District · Daily Route 2026-12-07\n📦 no deliveries\nScore 0\n#CargoDistrict');
    expect(s).not.toMatch(/share\.|daily\.|[{}]/);
    setLang('tr');
  });
});

describe('SOS-1 photo frame layout', () => {
  it.each([[390, 844], [896, 414], [2532, 1170], [4000, 3000]])('%sx%s: long edge ≤ max, image inside canvas, aspect kept', (w, h) => {
    for (const f of PHOTO_FRAMES) {
      const L = photoLayout(w, h, f);
      expect(Math.max(L.w, L.h)).toBeLessThanOrEqual(PHOTO_MAX_EDGE);
      expect(L.image.x).toBeGreaterThanOrEqual(0);
      expect(L.image.y).toBeGreaterThanOrEqual(0);
      expect(L.image.x + L.image.w).toBeLessThanOrEqual(L.w);
      expect(L.image.y + L.image.h).toBeLessThanOrEqual(L.h);
      expect(Math.abs(L.image.w / L.image.h - w / h)).toBeLessThan(0.02);
      if (f === 'none') expect(L.caption).toBeNull();
      else { expect(L.caption!.h).toBeGreaterThan(10); expect(L.caption!.y).toBe(L.image.y + L.image.h); }
    }
  });
  it('small source is not upscaled', () => {
    expect(photoLayout(300, 200, 'none')).toMatchObject({ w: 300, h: 200 });
  });
});

it('event cards wait while photo mode is open', () => {
  const u = { screen: 'game', cards: [{}], mode: 'select', panel: 'none', operations: null, overlay: 'none', modal: null, mockAd: null, orientationPrompt: false } as never;
  expect(eventCardVisible(u)).toBe(true);
  expect(eventCardVisible({ ...(u as object), photo: { hour: null } } as never)).toBe(false);
});
