import frontierContentJson from '../../data/frontier_content.json';
import { AGE_GATES } from '../ageAndRoleGates';
import type {
  CharacterState,
  GameCatalog,
  StarshipData,
  StarshipUpgradeDef,
  StarshipUpgradeId,
} from '../types';

// ============================================================================
// 5. STARSHIP HARDWARE REFITS
// ============================================================================
export const STARSHIP_UPGRADES: readonly StarshipUpgradeDef[] = [
  {
    id: 'hyperdrive_coils',
    name: 'Class-0.75 Coaxium Hyperdrive Coils',
    price: 4200,
    summary: 'Boosts hyperdrive (-0.7 rating) or retrofits Class 1.5 hyperdrive onto sublight hulls — unlocks Unknown Regions jumps',
    description: 'Replaces motivator coils or retrofits a compact Class 1.5 hyperdrive ring onto sublight hulls to chart deep-space chaos.',
  },
  {
    id: 'deflector_plating',
    name: 'Reinforced Durasteel & Deflector Array',
    price: 3800,
    summary: '+12 Ship Combat · +2 Combat Checks · Reduces orbital hazard & ambush risk',
    description: 'Military-grade shield emitters and hull reinforcement plates.',
  },
  {
    id: 'smuggling_baffles',
    name: 'Lead-Lined Smuggling Cargo Baffles',
    price: 3400,
    summary: '+12 Trade Cargo Tons · +2 Charisma Checks · -10% Customs Inspection Risk',
    description: 'Sensor-baffled deck compartments concealed beneath standard deck plating.',
  },
  {
    id: 'quad_turrets',
    name: 'Dorsal & Ventral Quad-Laser Turrets',
    price: 4500,
    summary: '+10 Ship Combat · +3 Combat Checks',
    description: 'Synchronized twin turret batteries wired directly to the cockpit fire-control.',
  },
];

export function installStarshipUpgrade(
  state: CharacterState,
  shipId: string,
  upgradeId: StarshipUpgradeId,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (state.age < AGE_GATES.STARSHIP_COMMAND) {
    return {
      state,
      success: false,
      message: `Starship engineering refits require a pilot license (Age ${AGE_GATES.STARSHIP_COMMAND}+).`,
    };
  }
  if (!(state.ownedStarshipIds ?? []).includes(shipId)) {
    return { state, success: false, message: 'You do not own this starship.' };
  }
  const ship = catalog.starships.find((s) => s.id === shipId);
  const upg = STARSHIP_UPGRADES.find((u) => u.id === upgradeId);
  if (!ship || !upg) return { state, success: false, message: 'Starship or upgrade not found.' };

  const currentMap = state.shipUpgradesByShipId ?? {};
  const existing = currentMap[shipId] ?? [];
  if (existing.includes(upgradeId)) {
    return { state, success: false, message: `${ship.name} already has ${upg.name} installed.` };
  }
  if (state.credits < upg.price) {
    return { state, success: false, message: `Need ${upg.price.toLocaleString()} credits for ${upg.name}.` };
  }

  const sublightRetrofitNote =
    upgradeId === 'hyperdrive_coils' && ship.hyperdrive_rating === null
      ? ' (Retrofitted functional Class 1.5 Hyperdrive onto sublight hull!)'
      : '';

  return {
    success: true,
    message: `Installed ${upg.name} on ${ship.name}!${sublightRetrofitNote}`,
    state: {
      ...state,
      credits: state.credits - upg.price,
      shipUpgradesByShipId: {
        ...currentMap,
        [shipId]: [...existing, upgradeId],
      },
    },
  };
}

export function getEffectiveShipStats(
  state: CharacterState,
  ship: StarshipData
): {
  hyperdriveRating: number | null;
  cargoCapacity: number;
  combatRating: number;
  installedUpgrades: StarshipUpgradeId[];
  modularFirepowerBonus: number;
  modularShieldBonus: number;
} {
  const installed = state.shipUpgradesByShipId?.[ship.id] ?? [];
  let hyperdrive = ship.hyperdrive_rating;
  if (installed.includes('hyperdrive_coils')) {
    if (hyperdrive === null) {
      // Retrofit a functional Class 1.5 hyperdrive onto sublight hulls
      hyperdrive = 1.5;
    } else {
      hyperdrive = Math.max(0.5, Math.round((hyperdrive - 0.7) * 100) / 100);
    }
  }
  const cargoCapacity = ship.cargo_capacity + (installed.includes('smuggling_baffles') ? 12 : 0);

  const shipModular = state.frontier?.modularLoadoutsByShipId?.[ship.id];
  const weaponModules = (frontierContentJson.shipWeaponModules ?? []) as Array<{
    id: string;
    firepowerBonus: number;
  }>;
  const shieldModules = (frontierContentJson.shipShieldModules ?? []) as Array<{
    id: string;
    shieldCapacityBonus: number;
  }>;
  const modularFirepowerBonus = (shipModular?.weaponSlots ?? []).reduce((sum, modId) => {
    if (!modId) return sum;
    return sum + (weaponModules.find((w) => w.id === modId)?.firepowerBonus ?? 0);
  }, 0);
  const modularShieldBonus = (shipModular?.shieldSlots ?? []).reduce((sum, modId) => {
    if (!modId) return sum;
    return sum + (shieldModules.find((s) => s.id === modId)?.shieldCapacityBonus ?? 0);
  }, 0);

  const combatRating =
    ship.combat_rating +
    (installed.includes('deflector_plating') ? 12 : 0) +
    (installed.includes('quad_turrets') ? 10 : 0) +
    modularFirepowerBonus +
    Math.round(modularShieldBonus * 0.25);

  return {
    hyperdriveRating: hyperdrive,
    cargoCapacity,
    combatRating,
    installedUpgrades: installed,
    modularFirepowerBonus,
    modularShieldBonus,
  };
}
