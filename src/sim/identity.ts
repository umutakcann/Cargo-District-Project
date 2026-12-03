import { FRESH, FUN, IDENTITY } from '../config/city';
import type { Sim } from './sim';
import { msg, type Building, type DistrictId, type DistrictState, type IdentityId } from './types';

/**
 * v1.8 Mahalle kimliği: "Teslimatların şehrin geleceğini şekillendirir."
 *
 * - Gastronomi: mahallenin oyuncu marketlerine düzenli taze gıda (çiftlik ürünü) teslimatı.
 *   Artısı: mahalle marketlerinde gıda talebi ×1,25 ve fiyat ×1,15, memnuniyet +5. Bedeli: ambalaj ×1,5 birikir,
 *   taze gıda için sürekli bir hat ve toptan alım gerekir.
 * - Turizm: mahallede park + eğlence merkezine düzenli tüketim malı teslimatı.
 *   Artısı: eğlence ziyaretçi sınırı ×1,4 ve bilet ×1,2, memnuniyet +8. Bedeli: eğlence merkezinin günlük gideri
 *   ve ürün hattı; gıda satışına katkısı yok.
 * Puanlar teslimatların azalan toplamından hesaplanır (yaklaşık son bir oyun günü); teslimat durursa puan düşer ve
 * kimlik zamanla kaybolur veya diğerine döner. Ekonomik etkiler simülasyonda tek yerde uygulanır (economy, services).
 */

export const DISTRICTS: DistrictId[] = ['west', 'east'];

export function emptyDistrict(): DistrictState {
  return { fresh: 0, fun: 0, gastro: 0, tour: 0, identity: null, pending: null, hold: 0, rewarded: [] };
}
export function emptyDistricts(): Record<DistrictId, DistrictState> {
  return { west: emptyDistrict(), east: emptyDistrict() };
}

export const districtOf = (b: Pick<Building, 'district'>): DistrictId => b.district ?? 'west';

export function districtState(sim: Sim, id: DistrictId) {
  sim.state.districts ??= emptyDistricts();
  return (sim.state.districts[id] ??= emptyDistrict());
}

/** Mahallenin tamamlanmış oyuncu konutları */
export function districtHouses(sim: Sim, id: DistrictId) {
  return sim.state.buildings.filter((b) => b.kind === 'house' && b.builtBy === 'player' && districtOf(b) === id);
}

/** Kimlik oluşabilir mi (en az iki konut) */
export function districtActive(sim: Sim, id: DistrictId) {
  return districtHouses(sim, id).length >= IDENTITY.minHouses;
}

/** Mahallenin etkin kimliği (yalnızca etkin mahallelerde) */
export function identityOf(sim: Sim, b: Pick<Building, 'district'>): IdentityId | null {
  const st = sim.state.districts?.[districtOf(b)];
  return st?.identity ?? null;
}

/** Puanların dayandığı veriler (arayüz açıklaması için de kullanılır) */
export function identityInputs(sim: Sim, id: DistrictId) {
  const st = districtState(sim, id);
  const houses = districtHouses(sim, id);
  const residents = houses.reduce((a, h) => a + Math.floor(h.residents ?? 0), 0);
  const freshNeed = Math.max(20, residents * IDENTITY.freshPerResidentDay);
  const inDistrict = (b: Building) => districtOf(b) === id && b.builtBy === 'player' && !b.construction;
  const markets = sim.state.buildings.filter((b) => b.kind === 'market' && inDistrict(b));
  const funs = sim.state.buildings.filter((b) => b.kind === 'fun' && inDistrict(b));
  const parks = sim.state.buildings.filter((b) => b.kind === 'park' && inDistrict(b)).length;
  // eğlence ihtiyacı: bir günde ziyaretçilerin tüketeceği ürün (ziyaretçi sınırıyla)
  const visitorsH = funs.reduce((a, f) => a + Math.min(FUN.visitorsPerHour, f.demand ?? FUN.baseVisitorsPerHour), 0);
  const funNeed = Math.max(10, visitorsH * FUN.goodsPerVisitor * 24);
  return { st, residents, freshNeed, funNeed, markets: markets.length, funs: funs.length, parks };
}

function scores(sim: Sim, id: DistrictId) {
  const x = identityInputs(sim, id);
  const gastro = x.markets ? Math.min(100, Math.round((100 * x.st.fresh) / x.freshNeed)) : 0;
  const tour = Math.min(100, Math.round(100 * (IDENTITY.parkShare * (x.parks > 0 ? 1 : 0) + (x.funs ? IDENTITY.funShare * Math.min(1, x.st.fun / x.funNeed) : 0))));
  return { gastro, tour };
}

/** Teslimat kaydı (fleet.finishAction'dan, yalnızca gerçek boşaltmada) */
export function recordDistrictDelivery(sim: Sim, dst: Building, product: string, amount: number) {
  if (amount <= 0 || dst.builtBy !== 'player') return;
  const st = districtState(sim, districtOf(dst));
  if (dst.kind === 'market' && product === FRESH.product) st.fresh += amount;
  else if (dst.kind === 'fun' && product === FUN.product) st.fun += amount;
}

/** Saniyede bir: azalma, puanlar, kimlik oluşumu/değişimi */
export function tickIdentity(sim: Sim, dt: number) {
  const k = Math.exp(-dt / IDENTITY.tauSec);
  for (const id of DISTRICTS) {
    const st = districtState(sim, id);
    st.fresh *= k;
    st.fun *= k;
    if (st.fresh < 0.01) st.fresh = 0;
    if (st.fun < 0.01) st.fun = 0;
    if (!districtActive(sim, id)) {
      st.gastro = st.tour = 0;
      st.pending = null;
      st.hold = 0;
      if (st.identity) setIdentity(sim, id, null);
      continue;
    }
    const sc = scores(sim, id);
    st.gastro = sc.gastro;
    st.tour = sc.tour;
    const lead: IdentityId | null = sc.gastro >= IDENTITY.formAt && sc.gastro - sc.tour >= IDENTITY.lead ? 'gastro'
      : sc.tour >= IDENTITY.formAt && sc.tour - sc.gastro >= IDENTITY.lead ? 'tour' : null;
    // mevcut kimlik: puanı loseAt altına düşerse aday "yok" olur (kimlik zamanla kaybolur)
    const cur = st.identity;
    const curScore = cur ? sc[cur] : 0;
    const want: IdentityId | null = lead ?? (cur && curScore >= IDENTITY.loseAt ? cur : null);
    if (want === cur) {
      st.pending = null;
      st.hold = 0;
      continue;
    }
    if (st.pending !== want) {
      st.pending = want;
      st.hold = 0;
    }
    st.hold += dt;
    if (st.hold >= IDENTITY.holdSec) setIdentity(sim, id, want);
  }
}

function setIdentity(sim: Sim, id: DistrictId, to: IdentityId | null) {
  const st = districtState(sim, id);
  const from = st.identity;
  st.identity = to;
  st.pending = null;
  st.hold = 0;
  const name = msg(`district.${id}`);
  if (to) {
    sim.notify('success', msg('n.identityGained', { d: name, id: msg(`identity.${to}`) }), `idn-${id}`, 0);
    // ilk kez kazanılan kimlik ödülü (her kimlik için tek sefer; kayıt/yükleme çoğaltmaz)
    if (!st.rewarded.includes(to)) {
      st.rewarded.push(to);
      sim.income(IDENTITY.firstReward, 'identity');
    }
  } else if (from) sim.notify('warning', msg('n.identityLost', { d: name, id: msg(`identity.${from}`) }), `idn-${id}`, 0);
  sim.emit({ type: 'identity', district: id, identity: to });
}

/** Kimliğe bağlı çarpanlar (ekonomi ve hizmetler tek yerden okur) */
export function identityMods(sim: Sim, b: Pick<Building, 'district'>) {
  const idn = identityOf(sim, b);
  return {
    foodDemand: idn === 'gastro' ? IDENTITY.gastro.foodDemandMul : 1,
    foodPrice: idn === 'gastro' ? IDENTITY.gastro.priceMul : 1,
    packaging: idn === 'gastro' ? IDENTITY.gastro.packagingMul : 1,
    visitors: idn === 'tour' ? IDENTITY.tour.visitorsMul : 1,
    ticket: idn === 'tour' ? IDENTITY.tour.ticketMul : 1,
    satisfaction: idn === 'gastro' ? IDENTITY.gastro.satisfaction : idn === 'tour' ? IDENTITY.tour.satisfaction : 0,
  };
}
