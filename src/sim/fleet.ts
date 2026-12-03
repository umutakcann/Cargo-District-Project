import { roadTravelCost, handlingDuration } from './ventures';
import { isDepotSupply, unloadDepotSupply } from './depotWorks';
import { recordUnload } from './growth';
import { onSiteUnload } from './city';
import { onUpgradeUnload } from './upgrade';
import { isPlayerOwned } from './lines';
import { finishCollect, tryStartBackhaul, tryStartDrop } from './backhaul';
import { recordDistrictDelivery } from './identity';
import { roadSpeedAt } from './pathfinding';
import { PRODUCTS } from '../config/balance';
import { LOADING, VEHICLE_DELIVERY_SEC, VEHICLE_RESALE_RATIO, VEHICLE_TYPES, type VehicleTypeId } from '../config/balance';
import type { Sim } from './sim';
import { msg, type Building, type Point, type Vehicle, type VehicleState } from './types';
import { completeContract, currentTile, dockInfo, fail, releaseDock, type Check } from './contracts';

export function createVehicle(sim: Sim, type: VehicleTypeId, depot: Building): Vehicle {
  const used = new Set(sim.state.vehicles.filter((v) => v.type === type).map((v) => v.num));
  let num = 1;
  while (used.has(num)) num++;
  const p = { x: depot.access.x + 0.5, y: depot.access.y + 0.5, heading: 0 };
  return {
    id: sim.newId('v'),
    num,
    type,
    homeDepotId: depot.id,
    cargo: 0,
    cargoProduct: null,
    contractId: null,
    state: 'idle',
    targetBuildingId: depot.id,
    path: [{ ...depot.access }],
    pathIndex: 0,
    segProgress: 0,
    pos: { ...p },
    prevPos: { ...p },
    actionTimer: 0,
    actionTotal: 0,
    actionAmount: 0,
    waitingForDock: false,
    distance: 0,
    income: 0,
    expense: 0,
    noRoute: null,
    lastContractId: null,
  };
}

export function canBuyVehicle(sim: Sim, type: VehicleTypeId, depot: Building | undefined): Check {
  if (!depot || depot.kind !== 'depot' || !depot.owned) return fail('r.pickDepot');
  const def = VEHICLE_TYPES[type];
  if (sim.level < def.unlockLevel) return fail('r.levelRequired', { level: def.unlockLevel });
  if (sim.vehiclesAt(depot).length >= sim.depotFleetSlots(depot))
    return fail('r.fleetFull', { depot: depot.name, n: sim.depotFleetSlots(depot) });
  if (!sim.canAfford(def.price)) return fail('r.noMoney', { amount: def.price });
  return { ok: true };
}

export function vehicleName(v: Pick<Vehicle, 'type' | 'num'>) {
  return msg(`vehicle.${v.type}.n`, { n: v.num });
}

export function vehicleArrivalSeconds(sim: Sim, v: Vehicle): number {
  return Math.max(0, Math.ceil((v.readyAt ?? sim.state.time) - sim.state.time));
}

export function buyVehicle(sim: Sim, type: VehicleTypeId, depotId: string): Check {
  const depot = sim.building(depotId);
  const chk = canBuyVehicle(sim, type, depot);
  if (!chk.ok) {
    if (chk.reason.k === 'r.noMoney') sim.notify('error', chk.reason, 'no-money');
    return chk;
  }
  const price = VEHICLE_TYPES[type].price;
  sim.expense(price, 'vehicle_purchase');
  const v = createVehicle(sim, type, depot!);
  v.readyAt = sim.state.time + VEHICLE_DELIVERY_SEC[type];
  v.expense += price;
  sim.state.vehicles.push(v);
  sim.emit({ type: 'vehicle_purchased', vehicleType: type });
  sim.notify('info', msg('n.vehicleBought', { v: vehicleName(v), depot: depot!.name }), `buy-${v.id}`, 0);
  return { ok: true };
}

export function canSellVehicle(sim: Sim, v: Vehicle): Check {
  const s = vehicleArrivalSeconds(sim, v);
  if (s > 0) return fail('r.vehicleArriving', { s });
  if (v.contractId) return fail('r.sellBusy');
  if (v.state !== 'idle' && v.state !== 'no_route') return fail('r.sellNotIdle');
  return { ok: true };
}

export function sellVehicle(sim: Sim, id: string): Check {
  const v = sim.vehicle(id);
  if (!v) return fail('r.notFound');
  const chk = canSellVehicle(sim, v);
  if (!chk.ok) return chk;
  const value = Math.round(VEHICLE_TYPES[v.type].price * VEHICLE_RESALE_RATIO);
  sim.income(value, 'vehicle_sale');
  sim.state.vehicles = sim.state.vehicles.filter((x) => x.id !== id);
  sim.emit({ type: 'vehicle_sold' });
  sim.notify('info', msg('n.vehicleSold', { v: vehicleName(v), amount: value }), `sell-${id}`, 0);
  return { ok: true };
}

/**
 * Aracı bir binanın yol bağlantısına yönlendirir. Araç hiçbir zaman ışınlanmaz:
 * hareket halindeyse mevcut segmenti tamamlayıp yeni rotaya geçer.
 */
export function routeVehicle(sim: Sim, v: Vehicle, target: Building, state: VehicleState): boolean {
  const moving = v.segProgress > 0 && v.pathIndex < v.path.length - 1;
  const from: Point = moving ? v.path[v.pathIndex + 1] : currentTile(v);
  const p = sim.path(from, target.access);
  if (!p) {
    if (v.state !== 'no_route') v.resume = state;
    v.state = 'no_route';
    v.noRoute = msg('r.noRouteTo', { to: target.name });
    v.targetBuildingId = target.id;
    sim.notify('error', msg('n.noRoute', { v: vehicleName(v), to: target.name }), `noroute-${v.id}`);
    return false;
  }
  if (moving) {
    v.path = [v.path[v.pathIndex], ...p];
    v.pathIndex = 0;
  } else {
    v.path = p;
    v.pathIndex = 0;
    v.segProgress = 0;
  }
  v.state = state;
  v.targetBuildingId = target.id;
  v.noRoute = null;
  v.resume = undefined;
  return true;
}

export function sendHome(sim: Sim, id: string): Check {
  const v = sim.vehicle(id);
  if (!v) return fail('r.notFound');
  const s = vehicleArrivalSeconds(sim, v);
  if (s > 0) return fail('r.vehicleArriving', { s });
  if (v.contractId) return fail('r.vehicleBusy');
  const home = sim.building(v.homeDepotId)!;
  if (!routeVehicle(sim, v, home, 'returning')) return { ok: false, reason: v.noRoute ?? msg('r.noRoute') };
  return { ok: true };
}

function updatePos(v: Vehicle) {
  const a = v.path[v.pathIndex];
  const b = v.path[Math.min(v.pathIndex + 1, v.path.length - 1)];
  if (!a) return;
  const x = a.x + (b.x - a.x) * v.segProgress + 0.5;
  const y = a.y + (b.y - a.y) * v.segProgress + 0.5;
  let heading = v.pos.heading;
  if (b.x !== a.x || b.y !== a.y) heading = Math.atan2(b.y - a.y, b.x - a.x);
  v.pos = { x, y, heading };
}

function startAction(sim: Sim, v: Vehicle, kind: 'loading' | 'unloading', b: Building) {
  const c = sim.contract(v.contractId)!;
  const cap = VEHICLE_TYPES[v.type].capacity;
  const amount = kind === 'loading' ? Math.min(cap - v.cargo, c.reservedRemaining) : Math.min(v.cargo, c.quantity - c.delivered);
  const rate = b.kind === 'depot' ? dockInfo(b).rate : LOADING.businessRate;
  v.state = kind;
  v.actionAmount = amount;
  v.actionTotal = handlingDuration(sim.state, LOADING.baseTime + amount / rate);
  v.actionTimer = v.actionTotal;
  v.waitingForDock = false;
  if (b.kind === 'depot') {
    if (b.dockUsers.length < dockInfo(b).docks) b.dockUsers.push(v.id);
    else {
      v.waitingForDock = true;
      if (!b.dockQueue.includes(v.id)) b.dockQueue.push(v.id);
    }
  }
}

function arrive(sim: Sim, v: Vehicle) {
  const target = sim.building(v.targetBuildingId);
  const c = sim.contract(v.contractId);
  if (v.state === 'returning') {
    // v1.8: dönüş yükü taşıyorsa depoda boşalt (satış boşaltma bitince)
    if (v.back?.loaded && target?.id === v.homeDepotId && tryStartDrop(sim, v)) return;
    v.state = 'idle';
    v.lastContractId = null;
    sim.notify('info', msg('n.vehicleIdle', { v: vehicleName(v) }), `idle-${v.id}`, 60);
    return;
  }
  if (!c || !target) {
    // sözleşmesi kalmamış araç: depoya dön
    const home = sim.building(v.homeDepotId)!;
    if (!routeVehicle(sim, v, home, 'returning')) return;
    return;
  }
  if (v.state === 'to_pickup') startAction(sim, v, 'loading', target);
  else if (v.state === 'to_delivery') startAction(sim, v, 'unloading', target);
}

function finishAction(sim: Sim, v: Vehicle) {
  const c = sim.contract(v.contractId)!;
  const b = sim.building(v.targetBuildingId)!;
  releaseDock(sim, v);
  if (v.state === 'loading') {
    const src = b;
    // stok korunumu: miktar ayrılmış stoğu ve gerçek stoğu aşamaz
    const amount = Math.max(0, Math.min(v.actionAmount, c.reservedRemaining, Math.floor((src.stock[c.product] ?? 0) + 1e-9)));
    src.stock[c.product] = (src.stock[c.product] ?? 0) - amount;
    // iç sevkiyatta ürün bir üreticiden (oyuncuya ait olmayan) alınıyorsa toptan bedeli yüklemede ödenir;
    // kendi depondan/tesisinden alınan ürün ücretsizdir (para yaratılmaz, iki kez de ödenmez)
    if (c.internal && !isPlayerOwned(src) && amount > 0) {
      const price = amount * PRODUCTS[c.product].unitValue;
      sim.expense(price, c.product === 'materials' ? 'materials' : 'wholesale');
      c.actualCost += price;
    }
    src.reserved[c.product] = Math.max(0, (src.reserved[c.product] ?? 0) - amount);
    c.reservedRemaining -= amount;
    c.loaded += amount;
    v.cargo += amount;
    v.cargoProduct = c.product;
    const dst = sim.building(c.destId)!;
    routeVehicle(sim, v, dst, 'to_delivery');
  } else {
    const dst = b;
    const amount = Math.max(0, Math.min(v.actionAmount, v.cargo, c.quantity - c.delivered));
    v.cargo -= amount;
    if (v.cargo === 0) v.cargoProduct = null;
    c.delivered += amount;
    dst.stock[c.product] = (dst.stock[c.product] ?? 0) + amount;
    // işletme gelişimi: yalnızca normal (dış müşteri) teslimatında boşaltılan miktar sayılır
    if (!c.internal) recordUnload(sim, dst, sim.building(v.homeDepotId), c.product, amount);
    if(isDepotSupply(dst,c))unloadDepotSupply(dst,amount);
    else if (dst.kind === 'site') onSiteUnload(sim, dst, amount);
    else if (dst.upgrade && c.internal && c.product === 'materials') onUpgradeUnload(sim, dst, amount);
    recordDistrictDelivery(sim, dst, c.product, amount);
    if (amount > 0) sim.emit({ type: 'unloaded', vehicleId: v.id, buildingId: dst.id, product: c.product, amount, internal: !!c.internal });
    if (dst.kind === 'depot' && !isDepotSupply(dst,c)) {
      dst.incoming = Math.max(0, dst.incoming - amount);
      if (sim.depotUsed(dst) >= sim.depotStorage(dst)) sim.notify('warning', msg('n.depotFull', { depot: dst.name }), `full-${dst.id}`, 60);
    }
    if (c.delivered >= c.quantity) {
      completeContract(sim, c, v);
      v.contractId = null;
      v.lastContractId = c.id;
      // v1.8: hat aracı hedefteki ambalajı dönüş yükü olarak alabilir (uygunsa; değilse nedeni hatta yazılır)
      if (c.lineId && tryStartBackhaul(sim, v, sim.state.lines.find((l) => l.id === c.lineId))) return;
      const home = sim.building(v.homeDepotId)!;
      routeVehicle(sim, v, home, 'returning');
    } else if (c.reservedRemaining > 0) {
      routeVehicle(sim, v, sim.building(c.sourceId)!, 'to_pickup');
    } else {
      // teslim edilecek başka yük yok (olmaması gereken durum): kilitlenmeyi önle
      v.contractId = null;
      c.vehicleId = null;
      c.status = 'accepted';
      routeVehicle(sim, v, sim.building(v.homeDepotId)!, 'returning');
    }
  }
}

export function tickVehicles(sim: Sim, dt: number) {
  const s = sim.state;
  // rampa kuyruğu
  for (const b of s.buildings) {
    if (b.kind !== 'depot') continue;
    const docks = dockInfo(b).docks;
    while (b.dockQueue.length && b.dockUsers.length < docks) {
      const id = b.dockQueue.shift()!;
      const v = sim.vehicle(id);
      if (v && v.waitingForDock) {
        v.waitingForDock = false;
        b.dockUsers.push(id);
      }
    }
  }
  s.today.totalVehicleTime += dt * s.vehicles.length;
  for (const v of s.vehicles) {
    if (v.state !== 'idle') s.today.busyVehicleTime += dt;
    v.prevPos = { ...v.pos };
    const t = VEHICLE_TYPES[v.type];
    if (v.state === 'to_pickup' || v.state === 'to_delivery' || v.state === 'returning') {
      // zaman tabanlı ilerleme: her hücrenin yol türü hızı uygulanır (ana yol daha hızlı)
      let time = dt;
      let traveled = 0;
      while (time > 1e-9 && v.pathIndex < v.path.length - 1) {
        const nxt = v.path[v.pathIndex + 1];
        const sp = t.speed * roadSpeedAt(sim.map, nxt.x, nxt.y);
        const rem = 1 - v.segProgress;
        const need = rem / sp;
        if (time >= need) {
          time -= need;
          traveled += rem;
          v.pathIndex++;
          v.segProgress = 0;
        } else {
          v.segProgress += time * sp;
          traveled += time * sp;
          time = 0;
        }
      }
      if (traveled > 0) {
        const cost = roadTravelCost(sim.state, traveled * t.costPerTile);
        v.distance += traveled;
        v.expense += cost;
        sim.expense(cost, 'distance');
        const c = sim.contract(v.contractId ?? (v.state === 'returning' ? v.lastContractId : null));
        if (c) c.actualCost += cost;
      }
      updatePos(v);
      if (v.pathIndex >= v.path.length - 1) arrive(sim, v);
    } else if (v.state === 'loading' || v.state === 'unloading') {
      if (v.waitingForDock) continue;
      v.actionTimer -= dt;
      if (v.actionTimer <= 0) finishAction(sim, v);
    } else if (v.state === 'collecting') {
      v.actionTimer -= dt;
      if (v.actionTimer <= 0) {
        if (finishCollect(sim, v) === 'idle') v.state = 'idle';
        else routeVehicle(sim, v, sim.building(v.homeDepotId)!, 'returning');
      }
    }
  }
}
