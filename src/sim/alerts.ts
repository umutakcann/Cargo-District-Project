// 3.10 menü uyarıları (Sims 4 dersi: sorun, panel kapalıyken de menü düğmesinde görünsün).
// Saf fonksiyon: durumu değiştirmez; arayüz (web Dock, Unity DockView) aynı kuralı okur.
import { SIM_SECONDS_PER_GAME_HOUR } from '../config/balance';
import type { Sim } from './sim';
import type { Contract } from './types';

export type AlertLevel = 'warn' | 'danger' | null;
export type AlertReason = 'deadline' | 'unassigned' | 'idleWithWork' | null;

export interface DockAlert { level: AlertLevel; reason: AlertReason; count: number }
export interface DockAlerts { contracts: DockAlert; fleet: DockAlert }

/** Süresinin son %25'ine giren işler "acil" sayılır (contracts.ts uyarısıyla aynı eşik). */
export const URGENT_SHARE = 0.25;

const NONE: DockAlert = { level: null, reason: null, count: 0 };

function isLive(c: Contract) { return (c.status === 'accepted' || c.status === 'in_transit') && !c.internal; }

export function isUrgent(sim: Sim, c: Contract): boolean {
  if (!isLive(c) || c.deadline === null) return false;
  return c.deadline - sim.state.time < c.durationHours * SIM_SECONDS_PER_GAME_HOUR * URGENT_SHARE;
}

export function dockAlerts(sim: Sim): DockAlerts {
  const s = sim.state;
  const urgent = s.contracts.filter((c) => isUrgent(sim, c)).length;
  const unassigned = s.contracts.filter((c) => c.status === 'accepted' && !c.internal && c.vehicleId === null).length;
  const idle = s.vehicles.filter((v) => v.state === 'idle').length;

  const contracts: DockAlert = urgent > 0 ? { level: 'danger', reason: 'deadline', count: urgent }
    : unassigned > 0 ? { level: 'warn', reason: 'unassigned', count: unassigned } : NONE;
  // Boşta araç tek başına sorun değil (oyun başında sıradaki adım Sözleşmeler'dir);
  // kabul edilmiş iş araç beklerken boşta araç durması sorundur
  const fleet: DockAlert = idle > 0 && unassigned > 0 ? { level: 'warn', reason: 'idleWithWork', count: idle } : NONE;
  return { contracts, fleet };
}
