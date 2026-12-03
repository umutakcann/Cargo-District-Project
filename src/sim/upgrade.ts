import { HOUSING } from '../config/city';
import { PRODUCTS } from '../config/balance';
import { blankContract, type Sim } from './sim';
import type { Check } from './contracts';
import { materialSources } from './city';
import { houseCap, houseLevel, missingFor } from './services';
import { msg, type Building, type Contract, type HouseUpgrade, type Msg, type ServiceKind } from './types';

/**
 * v2.0 oyuncunun başlattığı konut yükseltmesi.
 *
 * Akış: koşullar (hizmetler) HOUSING.upgradeSec boyunca kesintisiz sağlanınca konut "Yükseltilebilir" olur
 * (kendiliğinden yükselmez) → oyuncu binayı seçer, sonraki kademeyi inceler, para ve malzemeyi görür → onaylar
 * (para bir kez kesilir) → malzeme gerçek stok/teslimat sistemiyle (iç sevkiyat, araç ataması oyuncuda) taşınır →
 * malzeme tamamlanınca iş süresi işler → yeni kademe kullanılır.
 *
 * Yeni bina inşaatından (Building.construction, kind 'site') AYRI bir durumdur: bina konut olarak kalır, sakinler
 * evde kalır, kapasite inşaat bitene kadar mevcut kademededir; memnuniyet geçici olarak düşer; kademe düşüş sayacı
 * inşaat sürerken işlemez. Görsel işçiler/iskele simülasyonu değiştirmez: tamamlanma yalnızca burada belirlenir.
 */

const activeC = (c: Contract) => c.status === 'accepted' || c.status === 'in_transit';

export interface UpgradeStatus {
  ok: boolean;
  reason: Msg | null;
  to: 2 | 3 | null;
  cost: number;
  materials: number;
  workSec: number;
  capFrom: number;
  capTo: number;
  missing: ServiceKind[];
  /** koşullar sağlanıyor ama süre dolmadı: kalan sim-saniye */
  waitSec: number;
}

export function upgradeStatus(sim: Sim, h: Building): UpgradeStatus {
  const lvl = houseLevel(h);
  const to = lvl < 3 ? ((lvl + 1) as 2 | 3) : null;
  const spec = to ? HOUSING.upgrade[to] : null;
  const base = {
    to, cost: spec?.cost ?? 0, materials: spec?.materials ?? 0, workSec: spec?.workSec ?? 0,
    capFrom: HOUSING.capacity[lvl], capTo: to ? HOUSING.capacity[to] : HOUSING.capacity[lvl], missing: [] as ServiceKind[], waitSec: 0,
  };
  const no = (k: string, p?: Msg['p'], extra: Partial<UpgradeStatus> = {}): UpgradeStatus => ({ ...base, ...extra, ok: false, reason: msg(k, p) });
  if (h.kind !== 'house') return no('r.upgradeNotHouse');
  if (h.builtBy !== 'player') return no('r.upgradeNotOwned');
  if (!to) return no('r.upgradeMax');
  if (h.upgrade) return no('r.upgradeRunning');
  if (h.fire) return no('r.upgradeFire');
  const missing = missingFor(h, to);
  if (missing.length) return no(missing.length === 1 ? 'r.upgradeMissing1' : 'r.upgradeMissingN', { svc: msg(`svc.${missing[0]}`), n: missing.length - 1 }, { missing });
  const up = h.dev?.up ?? 0;
  if (up < HOUSING.upgradeSec) return no('r.upgradeWait', { s: Math.ceil(HOUSING.upgradeSec - up) }, { waitSec: Math.ceil(HOUSING.upgradeSec - up) });
  if (!sim.connected(h.access)) return no('r.disconnected');
  if (!sim.canAfford(base.cost)) return no('r.noMoney', { amount: base.cost });
  return { ...base, ok: true, reason: null };
}

/** Konut "Yükseltilebilir" mi (rozet için; para yeterliliği aranmaz). */
export function upgradeReady(h: Building) {
  return h.kind === 'house' && h.builtBy === 'player' && !h.upgrade && !h.fire && houseLevel(h) < 3 && !!h.dev?.ready;
}

/** Yükseltmeyi başlatır: koşullar onay anında yeniden denetlenir, para bir kez kesilir, malzeme sevkiyatı planlanır. */
export function startHouseUpgrade(sim: Sim, id: string): Check {
  const h = sim.building(id);
  if (!h) return { ok: false, reason: msg('r.notFound') };
  const st = upgradeStatus(sim, h);
  if (!st.ok || !st.to) return { ok: false, reason: st.reason ?? msg('r.upgradeMax') };
  sim.expense(st.cost, 'construction');
  const u: HouseUpgrade = { to: st.to, required: st.materials, delivered: 0, phase: 'materials', phaseTime: 0, paid: st.cost, startedAt: sim.state.time };
  h.upgrade = u;
  h.dev = { up: 0, down: 0, ready: false };
  planUpgradeSupply(sim, h);
  sim.undo = null; // yükseltme geri alma geçmişine girmez (iptal ayrı ve açıklamalı)
  sim.emit({ type: 'upgrade_started', id: h.id, to: st.to });
  sim.notify('info', msg('n.upgradeStarted', { name: h.name, level: msg(`house.level${st.to}`), n: st.materials }), `up-${h.id}`, 0);
  return { ok: true };
}

export function upgradeSupply(sim: Sim, h: Building) {
  const cs = sim.state.contracts.filter((c) => c.internal && c.destId === h.id && activeC(c));
  const inbound = cs.reduce((a, c) => a + (c.quantity - c.delivered), 0);
  const u = h.upgrade;
  return { contracts: cs, inbound, need: u ? Math.max(0, u.required - u.delivered - inbound) : 0 };
}

/** Eksik malzeme için iç sevkiyat (kaynakta stok ayrılır); aynı malzeme iki kez planlanmaz. */
export function planUpgradeSupply(sim: Sim, h: Building) {
  if (!h.upgrade || h.upgrade.phase !== 'materials') return;
  let { need, contracts } = upgradeSupply(sim, h);
  if (need <= 0 || contracts.length >= 3) return;
  for (const src of materialSources(sim, h)) {
    if (need <= 0) break;
    const qty = Math.min(need, src.avail);
    if (qty < Math.min(need, 4)) continue;
    const c = blankContract({
      id: sim.newId('c'), sourceId: src.b.id, destId: h.id, product: 'materials', quantity: qty, payment: 0, penalty: 0,
      durationHours: 0, createdAt: sim.state.time, expiresAt: Infinity, routeTiles: src.tiles,
    });
    c.internal = true;
    c.status = 'accepted';
    c.acceptedAt = sim.state.time;
    c.deadline = null;
    c.reservedRemaining = qty;
    src.b.reserved.materials = (src.b.reserved.materials ?? 0) + qty;
    sim.state.contracts.push(c);
    need -= qty;
  }
}

/** Araç konuta malzeme boşalttı (tek kaynak: fleet.finishAction). Gerekenden fazlası sayılmaz, konut stoğuna yazılmaz. */
export function onUpgradeUnload(sim: Sim, h: Building, amount: number) {
  const u = h.upgrade;
  if (!u) return;
  h.stock.materials = Math.max(0, (h.stock.materials ?? 0) - amount); // konut deposu değildir
  if (!h.stock.materials) delete h.stock.materials;
  u.delivered = Math.min(u.required, u.delivered + amount);
  if (u.delivered >= u.required && u.phase === 'materials') {
    u.phase = 'work';
    u.phaseTime = 0;
    sim.emit({ type: 'upgrade_materials_done', id: h.id });
    sim.notify('info', msg('n.upgradeMaterialsDone', { name: h.name }), `up-mat-${h.id}`, 0);
  }
}

/** Görsel/arayüz aşaması: 1 hazırlık · 2 iskele · 3 taşıyıcı · 4 kat · 5 cephe (iş süresi) — simülasyondan türetilir. */
export function upgradeStage(h: Building): { stage: 1 | 2 | 3 | 4 | 5; frac: number } {
  const u = h.upgrade;
  if (!u) return { stage: 5, frac: 1 };
  if (u.phase === 'work') {
    const spec = HOUSING.upgrade[u.to];
    return { stage: 5, frac: Math.min(1, u.phaseTime / spec.workSec) };
  }
  const f = u.delivered / u.required;
  if (f <= 0) return { stage: 1, frac: 0 };
  if (f < 0.34) return { stage: 2, frac: f / 0.34 };
  if (f < 0.67) return { stage: 3, frac: (f - 0.34) / 0.33 };
  return { stage: 4, frac: (f - 0.67) / 0.33 };
}

/** Saniyede bir/her adım: iş süresi ve tamamlanma (yalnızca simülasyon belirler). */
export function tickUpgrades(sim: Sim, dt: number) {
  for (const h of sim.state.buildings) {
    const u = h.upgrade;
    if (!u || u.phase !== 'work') continue;
    u.phaseTime += dt;
    if (u.phaseTime >= HOUSING.upgrade[u.to].workSec) completeUpgrade(sim, h);
  }
}

function completeUpgrade(sim: Sim, h: Building) {
  const u = h.upgrade!;
  releaseUpgradeSupply(sim, h);
  h.level = u.to;
  h.upgrade = undefined;
  h.dev = { up: 0, down: 0, ready: false };
  sim.emit({ type: 'house_level', id: h.id, level: u.to, up: true });
  sim.notify('success', msg('n.houseUp', { name: h.name, level: msg(`house.level${u.to}`) }), `hl-${h.id}-${u.to}`, 0);
}

function releaseUpgradeSupply(sim: Sim, h: Building) {
  for (const c of sim.state.contracts) {
    if (!c.internal || c.destId !== h.id || c.status !== 'accepted' || c.vehicleId) continue;
    const src = sim.building(c.sourceId);
    if (src) src.reserved[c.product] = Math.max(0, (src.reserved[c.product] ?? 0) - c.reservedRemaining);
    c.reservedRemaining = 0;
    c.status = 'expired';
    c.finishedAt = sim.state.time;
  }
}

export function cancelUpgradeInfo(sim: Sim, h: Building) {
  const u = h.upgrade;
  if (!u) return { ok: false as const, reason: msg('r.notFound'), refund: 0, returned: 0 };
  if (u.phase === 'work') return { ok: false as const, reason: msg('r.upgradeWorking'), refund: 0, returned: 0 };
  const moving = sim.state.contracts.some((c) => c.internal && c.destId === h.id && c.vehicleId && activeC(c));
  const refund = Math.round(u.paid * HOUSING.upgradeRefund);
  if (moving) return { ok: false as const, reason: msg('r.siteVehicleEnRoute'), refund, returned: u.delivered };
  return { ok: true as const, reason: null, refund, returned: u.delivered };
}

/** Yükseltme iptali: paranın yarısı iade, teslim edilen malzeme ana depoya (yer yoksa birim fiyatından para). */
export function cancelHouseUpgrade(sim: Sim, id: string): Check {
  const h = sim.building(id);
  if (!h?.upgrade) return { ok: false, reason: msg('r.notFound') };
  const info = cancelUpgradeInfo(sim, h);
  if (!info.ok) return { ok: false, reason: info.reason };
  for (const c of sim.state.contracts) {
    if (!c.internal || c.destId !== h.id || !activeC(c)) continue;
    const src = sim.building(c.sourceId);
    if (src) src.reserved.materials = Math.max(0, (src.reserved.materials ?? 0) - c.reservedRemaining);
    c.reservedRemaining = 0;
    c.status = 'expired';
    c.finishedAt = sim.state.time;
  }
  const back = h.upgrade.delivered;
  const main = sim.ownedDepots()[0];
  let left = back;
  if (main && left > 0) {
    const room = Math.max(0, Math.floor(sim.depotStorage(main) - sim.depotUsed(main)));
    const put = Math.min(room, left);
    main.stock.materials = (main.stock.materials ?? 0) + put;
    left -= put;
  }
  if (left > 0) sim.income(left * PRODUCTS.materials.unitValue, 'refund');
  sim.income(info.refund, 'refund');
  h.upgrade = undefined;
  h.dev = { up: 0, down: 0, ready: false };
  sim.notify('info', msg('n.upgradeCancelled', { name: h.name, amount: info.refund, n: back }), `up-cancel-${h.id}`, 0);
  return { ok: true };
}

/** Önizleme metinleri için: yükseltme sonrası kapasite ve nüfus değişimi */
export function upgradeGain(h: Building, to: 2 | 3) {
  return { capFrom: houseCap(h), capTo: HOUSING.capacity[to] };
}
