import { BUILDING_THEMES, DECOR_ITEMS, LIVERIES, themeById } from '../config/cosmetics';
import type { EntitlementId, ProductId } from '../config/catalog';
import { decorAllowed, decorAt, decorBlockReason, effectiveBuildingLook, pruneDecor } from '../sim/looks';
import { msg, type Building, type Msg } from '../sim/types';

/**
 * v1.9 Koleksiyonlar — oyun katmanı.
 * - SAHİPLİK: yalnızca EntitlementService (mağazadan doğrulanmış; test mağazası açıkça etiketli). Kayıtta hak YOK.
 * - SEÇİM: kayıttaki state.looks (bina/araç teması, dekor, yeni binalar için varsayılan). Hak yoksa çizim ücretsiz görünüme döner.
 * - ÖNİZLEME ("Şehrimde dene"): yalnızca bellekte; kayıt, ekonomi, sahiplik değişmez; çıkınca eski görünüm geri gelir.
 */
export type ThemeId = 'med' | 'modern';
export interface LookPreview { product: ProductId; theme: ThemeId | null; livery: string | null; night: boolean }

/** Paket → içerik eşlemesi (mağaza kartı, uygulama akışı ve testler aynı listeyi kullanır). */
export const COLLECTIONS: Partial<Record<ProductId, { entitlement: EntitlementId; theme: ThemeId | null; liveries: string[]; decor: string[]; kinds: Building['kind'][] }>> = {
  theme_mediterranean: { entitlement: 'theme_mediterranean', theme: 'med', liveries: [], decor: DECOR_ITEMS.filter((d) => d.requires === 'theme_mediterranean').map((d) => d.id), kinds: ['house', 'market'] },
  fleet_modern: { entitlement: 'fleet_modern', theme: 'modern', liveries: LIVERIES.filter((l) => l.requires === 'fleet_modern').map((l) => l.id), decor: [], kinds: ['depot'] },
};

export interface CosmeticsHost {
  sim: import('../sim/sim').Sim;
  has(e: string): boolean;
  preview: LookPreview | null;
  changed(save?: boolean): void;
}

export function eligible(host: CosmeticsHost, theme: ThemeId) {
  const t = themeById(theme)!;
  return host.sim.state.buildings.filter((b) => (t.kinds as string[]).includes(b.kind) && (b.kind === 'depot' ? b.owned : b.builtBy === 'player'));
}

/** Çizilecek tema (önizleme > seçim+hak). Şantiye, bitince olacağı binanın türüne göre değerlendirilir. */
export function renderLook(host: CosmeticsHost, b: Building): ThemeId | null {
  const kind = b.kind === 'site' ? b.construction?.def ?? 'site' : b.kind;
  const subject = { id: b.id, kind };
  const pv = host.preview;
  if (pv?.theme) {
    const t = themeById(pv.theme)!;
    const own = b.kind === 'depot' ? b.owned : !!b.builtBy;
    if (own && (t.kinds as string[]).includes(kind)) return pv.theme;
  }
  return effectiveBuildingLook(host.sim.state.looks, subject, host.has) as ThemeId | null;
}
export function renderLivery(host: CosmeticsHost, vehicleId: string): string | null {
  if (host.preview?.livery) return host.preview.livery;
  const id = host.sim.state.looks.vehicles[vehicleId];
  const l = id ? LIVERIES.find((x) => x.id === id) : null;
  return l && (l.requires === null || host.has(l.requires)) ? l.id : null;
}

/** Temayı uygula: tek bina, tüm uygun binalar veya ücretsiz görünüme dön ('free'). Hak yoksa reddedilir. */
export function applyTheme(host: CosmeticsHost, theme: ThemeId, target: { kind: 'one'; id: string } | { kind: 'all' } | { kind: 'free'; id?: string }): { ok: boolean; reason?: Msg; n: number } {
  const t = themeById(theme)!;
  const looks = host.sim.state.looks;
  if (target.kind === 'free') {
    let n = 0;
    for (const [id, th] of Object.entries(looks.buildings)) if (th === theme && (!target.id || target.id === id)) { delete looks.buildings[id]; n++; }
    if (!target.id) for (const k of t.kinds) if (looks.defaults[k] === theme) delete looks.defaults[k];
    host.changed(true);
    return { ok: true, n };
  }
  if (!host.has(t.requires)) return { ok: false, reason: msg('look.notOwned'), n: 0 };
  const list = target.kind === 'all' ? eligible(host, theme) : eligible(host, theme).filter((b) => b.id === target.id);
  if (!list.length) return { ok: false, reason: msg('look.noEligible'), n: 0 };
  for (const b of list) looks.buildings[b.id] = theme;
  host.changed(true);
  return { ok: true, n: list.length };
}
/** Yeni inşa edilen uygun binalara otomatik uygulama (açık/kapalı). */
export function setThemeDefault(host: CosmeticsHost, theme: ThemeId, on: boolean) {
  const t = themeById(theme)!;
  const looks = host.sim.state.looks;
  for (const k of t.kinds) { if (on && host.has(t.requires)) looks.defaults[k] = theme; else if (!on && looks.defaults[k] === theme) delete looks.defaults[k]; }
  host.changed(true);
}
/** Yeni yerleştirilen bina/şantiye: varsayılan tema varsa (ve hak varsa) uygulanır. */
export function onPlaced(host: CosmeticsHost, id: string, def: string) {
  const looks = host.sim.state.looks;
  const th = looks.defaults[def];
  const t = themeById(th);
  if (t && host.has(t.requires)) looks.buildings[id] = t.id;
}
/** Kaplama: tek araç, tüm filo veya genel kaplamaya dön (null). */
export function applyLivery(host: CosmeticsHost, livery: string | null, target: { kind: 'one'; id: string } | { kind: 'fleet' }) {
  const looks = host.sim.state.looks;
  const ids = target.kind === 'fleet' ? host.sim.state.vehicles.map((v) => v.id) : [target.id];
  if (livery) {
    const l = LIVERIES.find((x) => x.id === livery);
    if (!l || (l.requires && !host.has(l.requires))) return { ok: false, reason: msg('look.notOwned'), n: 0 };
    for (const id of ids) looks.vehicles[id] = livery;
  } else for (const id of ids) delete looks.vehicles[id];
  host.changed(true);
  return { ok: true, n: ids.length };
}

// ---------------------------------------------------------------- dekor
export function placeDecor(host: CosmeticsHost, item: string, x: number, y: number, rot: number): { ok: boolean; reason?: Msg; id?: string } {
  if (!decorAllowed(item, host.has)) return { ok: false, reason: msg('look.notOwned') };
  const r = decorBlockReason(host.sim, item, x, y);
  if (r) return { ok: false, reason: msg(r) };
  const id = `d${host.sim.state.nextId++}`;
  host.sim.state.looks.decor.push({ id, item, x, y, rot: ((rot % 4) + 4) % 4 });
  host.changed(true);
  return { ok: true, id };
}
export function moveDecor(host: CosmeticsHost, id: string, x: number, y: number) {
  const d = host.sim.state.looks.decor.find((q) => q.id === id);
  if (!d) return { ok: false, reason: msg('r.decorUnknown') };
  const r = decorBlockReason(host.sim, d.item, x, y, id);
  if (r) return { ok: false, reason: msg(r) };
  d.x = x; d.y = y;
  host.changed(true);
  return { ok: true };
}
export function rotateDecor(host: CosmeticsHost, id: string) {
  const d = host.sim.state.looks.decor.find((q) => q.id === id);
  if (d) { d.rot = (d.rot + 1) % 4; host.changed(true); }
}
/** Kaldırma: dekor envanterden düşmez (paket dekoru sınırsız tekrar kullanılabilir); hak etkilenmez. */
export function removeDecor(host: CosmeticsHost, id: string) {
  host.sim.state.looks.decor = host.sim.state.looks.decor.filter((d) => d.id !== id);
  host.changed(true);
}
export { decorAt, pruneDecor, BUILDING_THEMES };
