import type { GameState } from './types';

// Existing chapter flags and tutorial fields are saved in schema 14. No old city is opted in.
const FLAG = 'deliveryIntro318';
export const DELIVERY_INTRO_STEPS = ['openContracts', 'accept', 'assign', 'deliver'] as const;
export function deliveryIntroOn(s: GameState) { return s.chapter.flags.includes(FLAG); }
export function startDeliveryIntro(s: GameState) {
  if (!deliveryIntroOn(s)) s.chapter.flags.push(FLAG);
  s.tutorial = { active: true, completed: false, step: 0 };
}
/** Advance from actual deliveries only. A failed/cancelled job returns to a recoverable step. */
export function tickDeliveryIntro(s: GameState, contractsOpen: boolean): boolean {
  const t = s.tutorial;
  if (!deliveryIntroOn(s) || !t.active || t.completed) return false;
  const before = t.step;
  const accepted = s.contracts.some(c => !c.internal && c.status === 'accepted');
  const moving = s.contracts.some(c => !c.internal && c.status === 'in_transit');
  if (s.progress.totalDeliveries > 0) { t.completed = true; t.active = false; return true; }
  if (t.step === 0 && contractsOpen) t.step = 1;
  else if (t.step === 1 && (accepted || moving)) t.step = moving ? 3 : 2;
  else if (t.step === 2) t.step = moving ? 3 : accepted ? 2 : 1;
  else if (t.step === 3 && !moving) t.step = accepted ? 2 : 1;
  return t.step !== before;
}
