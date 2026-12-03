import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tr } from '../src/i18n/tr';
import { en } from '../src/i18n/en';
import { GOALS, LEVEL_UNLOCKS } from '../src/config/balance';
import { FACADES, LIVERIES, LOGOS } from '../src/config/cosmetics';
import { SELLABLE } from '../src/config/catalog';
import { TUTORIAL_STEPS } from '../src/game/game';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(p) ? [p] : [];
  });
}
const SRC = files('src').filter((f) => !f.includes('/i18n/'));
const code = SRC.map((f) => readFileSync(f, 'utf8')).join('\n');
const has = (k: string) => k in tr;

describe('yerelleştirme', () => {
  it('İngilizce ve Türkçe aynı anahtarlara sahip, boş çeviri yok', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(tr).sort());
    for (const [k, v] of Object.entries(en)) if (tr[k as keyof typeof tr] !== '') expect(v, k).not.toBe('');
  });

  it('yer tutucular iki dilde aynı', () => {
    const ph = (s: string) => (s.match(/\{\w+(?::\w+)?\}/g) ?? []).sort().join(',');
    for (const k of Object.keys(tr) as (keyof typeof tr)[]) expect(ph(en[k]), k).toBe(ph(tr[k]));
  });

  it('simülasyon ve servislerin ürettiği tüm mesaj anahtarları sözlükte var', () => {
    const keys = [...code.matchAll(/\b(?:msg|fail|bad)\('([a-zA-Z0-9_.]+)'/g)].map((m) => m[1]);
    expect(keys.length).toBeGreaterThan(40);
    for (const k of keys) expect(has(k), k).toBe(true);
  });

  it('dinamik anahtar aileleri eksiksiz', () => {
    const need: string[] = [];
    for (const s of ['idle', 'to_pickup', 'loading', 'to_delivery', 'unloading', 'returning', 'no_route']) need.push(`veh.state.${s}`);
    for (const s of ['open', 'accepted', 'in_transit', 'completed', 'failed', 'expired']) need.push(`cstatus.${s}`);
    for (const c of ['contract', 'bonus', 'sponsor', 'goal', 'vehicle_sale', 'vehicle_purchase', 'depot_build', 'depot_upgrade', 'distance', 'daily_vehicle', 'daily_depot', 'penalty']) need.push(`ledger.${c}`);
    for (const g of GOALS) need.push(`goal.${g.id}`, `goal.${g.id}.hint`);
    for (const l of LIVERIES) need.push(`livery.${l.id}`);
    for (const f of FACADES) need.push(`facade.${f.id}`);
    for (const l of LOGOS) need.push(`logo.${l.id}`);
    for (const p of SELLABLE) need.push(`product.${p.id}.title`, `product.${p.id}.desc`);
    for (const s of TUTORIAL_STEPS) need.push(`tut.${s}.title`, `tut.${s}.text`);
    for (const e of ['missing', 'parse', 'unknown', 'version', 'checksum', 'corrupt']) need.push(`loadError.${e}`);
    for (const s of ['success', 'cancelled', 'pending', 'already_owned']) need.push(`purchase.${s}`);
    for (const e of ['network', 'not_configured', 'not_allowed', 'store', 'unavailable', 'unknown']) need.push(`purchase.err.${e}`, `store.err.${e}`);
    for (const s of ['not_required', 'obtained', 'required', 'unknown', 'web_mock']) need.push(`privacy.consent.${s}`);
    for (const k of ['farm', 'processor', 'factory', 'market', 'mall', 'hotel', 'depot']) need.push(`bkind.${k}`, `bdesc.${k}`);
    for (const v of ['van', 'medium', 'truck']) need.push(`vehicle.${v}`, `vehicle.${v}.n`, `vehicle.${v}.desc`);
    for (const items of Object.values(LEVEL_UNLOCKS)) for (const i of items) need.push(`unlockItem.${i}`);
    for (let l = 2; l <= 6; l++) need.push(`unlock.level${l}`);
    for (const k of need) expect(has(k), k).toBe(true);
  });

  it('arayüz bileşenlerinde sözlük dışı Türkçe metin yok', () => {
    const ui = files('src/ui').filter((f) => f.endsWith('.tsx'));
    const offenders: string[] = [];
    for (const f of ui) {
      const text = readFileSync(f, 'utf8')
        .split('\n')
        .filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*') && !l.trim().startsWith('/*'));
      text.forEach((l, i) => {
        // JSX metni veya tırnak içinde Türkçe harfler
        if (/>[^<{]*[çğışöüÇĞİŞÖÜ][^<{]*</.test(l) || /'[^']*[çğışöüÇĞİŞÖÜ][^']*'/.test(l)) offenders.push(`${f}:${i + 1}: ${l.trim()}`);
      });
    }
    // dil seçicide dilin kendi adı kasıtlıdır
    expect(offenders.filter((o) => !o.includes("'Türkçe'"))).toEqual([]);
  });
});
