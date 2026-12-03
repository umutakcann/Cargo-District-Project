import { expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { placeBuilding, suggestPlacement } from '../src/sim/city';
import { firstSessionShield } from '../src/game/adShield';
import { decideInterstitial, DEFAULT_INTERSTITIAL, initialPolicyState } from '../src/services/ads/AdPolicy';
import { checksum, deserialize, serialize } from '../src/sim/save';
import { readFileSync } from 'node:fs';

const ready = (tutorialActive: boolean) => decideInterstitial({ ...DEFAULT_INTERSTITIAL, enabled: true }, { ...initialPolicyState(), activeSeconds: 1e6 },
  { opportunity: 'day_summary_closed', tutorialActive, hasNoAds: false, canRequestAds: true, adReady: true, playerBusy: false, nowMs: 1e12 });

it('no interstitial during founding, the first delivery or the receipt — even with the tutorial skipped', () => {
  const s = Sim.newGameFounding(7);
  s.state.tutorial.active = false; s.state.tutorial.completed = true; s.state.chapter.completed = true; // öğretici atlanmış senaryo
  expect(firstSessionShield(s, false)).toBe('founding');
  expect(ready(!!firstSessionShield(s, false)).show).toBe(false);
  const p = suggestPlacement(s, 'depot')!; placeBuilding(s, 'depot', p.x, p.y, p.rot);
  expect(firstSessionShield(s, false)).toBe('founding'); // yol çizimi sürüyor
  expect(firstSessionShield(s, true)).not.toBeNull();
  expect(ready(false).show).toBe(true); // kalkan yokken politika normal çalışır (karşılaştırma)
});

it('entitlements never come from the editable city save (save edits load, but the entitlement service never reads the save)', () => {
  const s = Sim.newGameFounding(7), file = JSON.parse(serialize(s));
  file.state.entitlements = ['no_ads']; file.state.noAds = true; file.state.purchases = ['founder_pack'];
  file.checksum = checksum(JSON.stringify(file.state));
  expect(deserialize(JSON.stringify(file)).ok).toBe(true);
  const src = readFileSync('src/services/EntitlementService.ts', 'utf8');
  expect(src).not.toMatch(/sim\/|SaveService|GameState|\.state\.(entitlements|noAds|purchases)/);
  for (const f of ['src/game/game.ts', 'src/ui/Store.tsx']) expect(readFileSync(f, 'utf8')).not.toMatch(/state\.(entitlements|noAds|purchases)\b/);
});
