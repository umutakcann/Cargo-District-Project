import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { GuideCoach } from '../src/ui/Guide';
import { Sim } from '../src/sim/sim';

const context = vi.hoisted(() => ({ game: {} }));
vi.mock('../src/ui/context', () => ({ useGame: () => context.game }));
afterEach(() => vi.unstubAllGlobals());

it('removes the entire founding overlay while drawing and restores the prompt after cancellation', () => {
  vi.stubGlobal('window', { innerWidth: 896, innerHeight: 414 });
  const sim = Sim.newGameFounding(7);
  sim.state.chapter.flags.push('foundingDepotPlaced');
  const ui = { overlay: 'none', cards: [], guideIntro: null, tool: null as null | { kind: string } };
  context.game = { sim, ui, settings: { reducedMotion: true } };
  const draw = () => renderToStaticMarkup(createElement(GuideCoach));
  expect(draw()).toContain('data-test="founding-focus"');
  ui.tool = { kind: 'road' };
  expect(draw()).toBe('');
  ui.tool = null;
  expect(draw()).toContain('data-test="founding-focus"');
});
