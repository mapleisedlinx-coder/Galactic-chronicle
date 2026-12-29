import { CORE_CENTER_X, CORE_CENTER_Y } from './galaxyMapViewport';
import { GALACTIC_CARTOGRAPHY } from './galaxyTerritories';
import type { QuickTravelPlanetEntry } from './types';

export interface ProjectedPlanet3D {
  id: string;
  name: string;
  region: string;
  controllerId: string;
  controllerName: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  colorHex: string;
  isCurrent: boolean;
  isHome: boolean;
  isForceNexus: boolean;
  isUnderSiege: boolean;
  status: QuickTravelPlanetEntry['status'];
  canJumpNow: boolean;
  fare: number;
  actionCost?: number;
  lockReason: string | null;
}

const REGION_ELEVATION: Record<string, number> = {
  'Deep Core': 0.55,
  'Core Worlds': 0.35,
  Colonies: 0.22,
  'Inner Rim': 0.14,
  'Expansion Region': 0.06,
  'Mid Rim': -0.02,
  'Outer Rim': -0.1,
  'Wild Space': -0.22,
  'Unknown Regions': -0.18,
};

function hashUnit(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

export function resolveFactionHoloColor(controllerId: string): string {
  const style = GALACTIC_CARTOGRAPHY.governmentStyles[controllerId];
  if (style?.strokeColor) return style.strokeColor;
  const id = controllerId.toLowerCase();
  if (id.includes('sith') || id.includes('empire') || id.includes('first_order') || id.includes('separat')) {
    return '#E55A5A';
  }
  if (id.includes('jedi') || id.includes('republic') || id.includes('resistance') || id.includes('alliance')) {
    return '#5EC2F2';
  }
  if (id.includes('hutt') || id.includes('crimson') || id.includes('black_sun') || id.includes('pyke')) {
    return '#E2A138';
  }
  if (id.includes('mandalor')) return '#C8A464';
  if (id.includes('chiss')) return '#6E9CFF';
  return '#8CA6C2';
}

export function projectPlanetsTo3D(
  entries: QuickTravelPlanetEntry[],
  siegePlanetIds: ReadonlySet<string>,
  currentPlanetId: string,
  ownedPropertyPlanetIds: ReadonlySet<string> = new Set()
): ProjectedPlanet3D[] {
  const scale = 0.024;
  return entries.map((entry) => {
    const p = entry.planet;
    const rawX = (p.mapX ?? CORE_CENTER_X) - CORE_CENTER_X;
    const rawZ = (p.mapY ?? CORE_CENTER_Y) - CORE_CENTER_Y;
    const x = rawX * scale;
    const z = rawZ * scale;
    const baseY = REGION_ELEVATION[p.region] ?? 0;
    const jitterY = (hashUnit(p.id) - 0.5) * 0.65;
    const isCurrent = p.id === currentPlanetId;
    const isHome = entry.isHomeBase || ownedPropertyPlanetIds.has(p.id);
    const isUnderSiege = siegePlanetIds.has(p.id);
    const radius = isCurrent
      ? 0.28
      : isUnderSiege
        ? 0.22
        : p.force_nexus
          ? 0.19
          : isHome
            ? 0.2
            : 0.13;

    return {
      id: p.id,
      name: p.name,
      region: p.region,
      controllerId: entry.controllerId,
      controllerName: entry.controllerName,
      x,
      y: 1.55 + baseY + jitterY,
      z,
      radius,
      colorHex: isCurrent
        ? '#F6C453'
        : isUnderSiege
          ? '#F87171'
          : resolveFactionHoloColor(entry.controllerId),
      isCurrent,
      isHome,
      isForceNexus: Boolean(p.force_nexus),
      isUnderSiege,
      status: entry.status,
      canJumpNow: entry.canJumpNow,
      fare: entry.fare,
      actionCost:entry.actionCost,
      lockReason: entry.lockReason,
    };
  });
}

export function classifyShipHullFor3D(shipClass?: string | null): 'starfighter' | 'freighter' | 'capital' {
  const lower = (shipClass ?? '').toLowerCase();
  if (lower.includes('destroyer') || lower.includes('cruiser') || lower.includes('capital') || lower.includes('dreadnought') || lower.includes('yacht')) {
    return 'capital';
  }
  if (lower.includes('fighter') || lower.includes('interceptor') || lower.includes('bomber') || lower.includes('wing')) {
    return 'starfighter';
  }
  return 'freighter';
}
