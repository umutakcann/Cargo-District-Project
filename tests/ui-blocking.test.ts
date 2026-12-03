import { describe, it, expect } from 'vitest';
import { cityInteractionBlocked, eventCardVisible } from '../src/game/uiBlocking';
import type { UIState } from '../src/game/game';
const state = (extra: Partial<UIState> = {}) => ({ screen: 'game', cards: [], mode: 'select', panel: 'none', overlay: 'none', modal: null, mockAd: null, orientationPrompt: false, ...extra } as UIState);
describe('city modal arbitration', () => {
  it('blocks visible reward cards and restores interaction when dismissed', () => {
    const u = state({ cards: [{ id: 1, kind: 'level', level: 2 }] });
    expect(eventCardVisible(u)).toBe(true);
    expect(cityInteractionBlocked(u)).toBe(true);
    u.cards = [];
    expect(cityInteractionBlocked(u)).toBe(false);
  });
  it('queues cards behind overlays, modal and orientation without unblocking the city', () => {
    for (const extra of [{ overlay: 'settings' }, { modal: { kind: 'bankrupt' } }, { orientationPrompt: true }, { mockAd: {} }]) {
      const u = state({ cards: [{ id: 1, kind: 'level', level: 2 }], ...extra } as Partial<UIState>);
      expect(eventCardVisible(u)).toBe(false);
      expect(cityInteractionBlocked(u)).toBe(true);
    }
  });
  it('does not interrupt construction or panels with a queued card', () => {
    for (const extra of [{ mode: 'build' }, { panel: 'fleet' }]) {
      const u = state({ cards: [{ id: 1, kind: 'level', level: 2 }], ...extra } as Partial<UIState>);
      expect(eventCardVisible(u)).toBe(false);
      expect(cityInteractionBlocked(u)).toBe(false);
    }
  });
});
