import type { UIState } from './game';

/** Olay kartları diğer pencereler kapanana kadar sırada bekler. */
export function eventCardVisible(u: UIState): boolean {
  return u.screen === 'game' && u.cards.length > 0 && u.mode !== 'build' && u.panel === 'none'
    && !u.operations && !u.photo && u.overlay === 'none' && !u.modal && !u.mockAd && !u.orientationPrompt;
}

/** HUD, harita girişleri ve bağlam menüleri için tek engelleme kuralı. */
export function cityInteractionBlocked(u: UIState): boolean {
  return !!u.operations || u.screen !== 'game' || u.overlay !== 'none' || !!u.modal || !!u.mockAd
    || u.orientationPrompt || eventCardVisible(u);
}
