import {simulationIdentityKey} from './replay/model';
/**
 * Galactic Chronicle v7.0.0 · Unified Command Desks Engine
 *
 * Pure data projections for the four primary tabs beyond My Life:
 *  - Career Command Desk    (Rank, Promotion Merit, 1-tap yearly ops)
 *  - Galaxy Command Desk    (Current world, live 178-world hotspot & hyperlane route)
 *  - Empire Command Desk    (Cash, Pre-Year net forecast, holdings & fleet readiness)
 *  - Chronicle Command Desk (Dynasty generation, Living Testament, dispatches & saga)
 */

import type { CharacterState, GameCatalog } from './types';
import { buildPreYearLedger } from './preYearLedger';
import { deriveYearlyDispatches, readSovereignHorizon } from './livingDrama';
import { ADULT_AGE } from './enginePrimitives';
import { getArcadeMasterySummary } from './arcadeMastery';

export interface CommandDeskMetric {
  label: string;
  value: string;
  tone?: 'neutral' | 'positive' | 'negative' | 'accent';
}

export interface CommandDeskAction {
  id: string;
  label: string;
  detail: string;
  primary?: boolean;
  disabled?: boolean;
}

export interface CommandDeskViewModel {
  domain: 'career' | 'galaxy' | 'empire' | 'chronicle';
  kicker: string;
  title: string;
  subtitle: string;
  metrics: CommandDeskMetric[];
  actions: CommandDeskAction[];
}

export interface GalaxyHotspotSignal {
  planetId: string;
  planetName: string;
  region: string;
  kind: 'boom' | 'blockade' | 'diplomacy';
  headline: string;
  detail: string;
}

export function deriveGalaxyHotspot(
  state: CharacterState,
  catalog: GameCatalog,
): GalaxyHotspotSignal {
  const planets = catalog.planets;
  const activeSiege = state.age >= ADULT_AGE ? (state.activeSieges ?? [])[0] : undefined;
  if (activeSiege) {
    const siegePlanet = catalog.planets.find((p) => p.id === activeSiege.planetId);
    if (siegePlanet) {
      const attackerName =
        catalog.factions.find((f) => f.id === activeSiege.attackerFactionId)?.name ??
        activeSiege.attackerFactionId
          .replace(/_/g, ' ')
          .replace(/\b\w/g, (ch) => ch.toUpperCase());
      return {
        planetId: siegePlanet.id,
        planetName: siegePlanet.name,
        region: siegePlanet.region ?? 'Contested Sector',
        kind: 'blockade',
        headline: `Active Siege · ${siegePlanet.name}`,
        detail: `${attackerName} pressing sector defenses. High naval & relief stakes.`,
      };
    }
  }

  if (planets.length === 0) {
    return {
      planetId: state.currentPlanetId ?? 'coruscant',
      planetName: state.homeworld || 'Coruscant',
      region: 'Core Worlds',
      kind: 'boom',
      headline: 'Core Hyperlane Exchange',
      detail: 'Trade lanes steady across core routes.',
    };
  }

  const seed = Math.abs(state.currentYear * 17 + state.age * 5 + simulationIdentityKey(state).length * 3);
  const picked =
    planets.find((p, i) => i === seed % planets.length && p.id !== state.currentPlanetId) ??
    planets[(seed + 1) % planets.length];
  const kinds: GalaxyHotspotSignal['kind'][] = ['boom', 'blockade', 'diplomacy'];
  const kind = kinds[seed % kinds.length];

  if (kind === 'boom') {
    return {
      planetId: picked.id,
      planetName: picked.name,
      region: picked.region ?? 'Outer Rim',
      kind,
      headline: `Trade Boom · ${picked.name}`,
      detail: `Merchant convoys paying premium margins in ${picked.region ?? 'this sector'} this year.`,
    };
  }
  if (kind === 'blockade') {
    return {
      planetId: picked.id,
      planetName: picked.name,
      region: picked.region ?? 'Mid Rim',
      kind,
      headline: `Hyperlane Chokepoint · ${picked.name}`,
      detail: `Customs inspections tightened around ${picked.name}. Smugglers and patrols on high alert.`,
    };
  }
  return {
    planetId: picked.id,
    planetName: picked.name,
    region: picked.region ?? 'Core Worlds',
    kind,
    headline: `Diplomatic Enclave · ${picked.name}`,
    detail: `Sector envoys gathering on ${picked.name} — favorable window for faction standing.`,
  };
}

export function buildCareerCommandDesk(
  state: CharacterState,
  catalog: GameCatalog,
  opts: {
    promoEligible: boolean;
    hasActiveJob: boolean;
    hasMilitary: boolean;
    canForceDuel: boolean;
  },
): CommandDeskViewModel {
  const job = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId)
    : undefined;
  const mastery = getArcadeMasterySummary(state);
  const merit = state.promotionMerit ?? 0;

  return {
    domain: 'career',
    kicker: `Career Command · ${state.actionsRemaining} AP left`,
    title: job ? job.title : state.age < 18 ? 'Academy & Preparation' : 'Open Career Board',
    subtitle: job
      ? `Tier ${job.rankTier} · ${job.salary.toLocaleString()} cr/yr · Arcade pay bonus +${mastery.dutyCreditBonusPct}%`
      : 'Review open postings, launch duty assignments, or test your skills in a Force Duel.',
    metrics: [
      { label: 'Promotion merit', value: `${merit}/100`, tone: opts.promoEligible ? 'positive' : 'neutral' },
      { label: 'Arcade duty pay', value: `+${mastery.dutyCreditBonusPct}% cr`, tone: mastery.dutyCreditBonusPct > 0 ? 'positive' : 'neutral' },
      { label: 'Years in role', value: `${state.yearsInCurrentJob} yr` },
    ],
    actions: [
      opts.promoEligible
        ? {
            id: 'career_promote',
            label: 'Review Promotion',
            detail: 'Eligible for next rank tier now',
            primary: true,
          }
        : {
            id: opts.hasActiveJob ? 'career_duty' : 'career_jobs',
            label: opts.hasActiveJob ? 'Open Duty Desk' : 'Browse Job Board',
            detail: opts.hasActiveJob ? 'Run shifts & earn merit' : 'Pick a faction track',
            primary: true,
          },
      {
        id: 'career_ops',
        label: opts.hasMilitary ? 'Fleet & Frontlines' : 'Operations & Ventures',
        detail: opts.hasMilitary ? 'Check readiness & deployments' : 'Syndicate, boardroom & ops',
      },
      ...(opts.canForceDuel
        ? [
            {
              id: 'career_duel',
              label: 'Force Duel Arena',
              detail: 'Stance & Momentum blade clash',
            },
          ]
        : []),
    ],
  };
}

export function buildGalaxyCommandDesk(
  state: CharacterState,
  catalog: GameCatalog,
): CommandDeskViewModel {
  const currentPid = state.currentPlanetId ?? state.birthPlanetId;
  const planet = catalog.planets.find((p) => p.id === currentPid);
  const hotspot = deriveGalaxyHotspot(state, catalog);
  const isChild = state.age < ADULT_AGE;
  const siegeCount = isChild ? 0 : (state.activeSieges ?? []).length;

  return {
    domain: 'galaxy',
    kicker: `Galaxy Command · ${catalog.planets.length} worlds charted`,
    title: hotspot.headline,
    subtitle: hotspot.detail,
    metrics: [
      { label: 'Current world', value: planet?.name ?? state.homeworld },
      isChild
        ? { label: 'Sector status', value: 'Protected', tone: 'neutral' }
        : {
            label: 'Active sieges',
            value: `${siegeCount}`,
            tone: siegeCount > 0 ? 'negative' : 'neutral',
          },
      {
        label: 'Galactic heat',
        value: `${state.galactic_heat ?? 0}/100`,
        tone: (state.galactic_heat ?? 0) >= 40 ? 'negative' : 'neutral',
      },
    ],
    actions: [
      {
        id: `galaxy_travel:${hotspot.planetId}`,
        label: `Plot Course to ${hotspot.planetName}`,
        detail: `${hotspot.region} · 1-tap transit`,
        primary: true,
        disabled: !state.alive || Boolean(state.prison),
      },
      {
        id: 'galaxy_factions',
        label: 'Faction Dispatches',
        detail: 'Check standings & favors',
      },
      {
        id: 'galaxy_map',
        label: '3D Holomap',
        detail: 'Inspect sectors & hyperlanes',
      },
    ],
  };
}

export function buildEmpireCommandDesk(
  state: CharacterState,
  catalog: GameCatalog,
): CommandDeskViewModel {
  const ledger = buildPreYearLedger(state, catalog);
  const netSigned =
    ledger.projectedNet >= 0
      ? `+${ledger.projectedNet.toLocaleString()} cr`
      : `−${Math.abs(ledger.projectedNet).toLocaleString()} cr`;
  const propertyCount = state.realEstate?.properties.length ?? 0;
  const shipCount = state.ownedStarshipIds.length;

  return {
    domain: 'empire',
    kicker: `Assets Command · ${propertyCount} estates · ${shipCount} ships`,
    title: `${state.credits.toLocaleString()} cr Liquid Treasury`,
    subtitle:
      ledger.spikeReason ??
      `Projected annual net ${netSigned} (Income +${ledger.totalIncome.toLocaleString()} cr · Bills −${ledger.totalExpenses.toLocaleString()} cr).`,
    metrics: [
      {
        label: 'Projected net',
        value: netSigned,
        tone: ledger.projectedNet >= 0 ? 'positive' : 'negative',
      },
      {
        label: 'Fleet upkeep',
        value: ledger.fleet.hasFleet
          ? ledger.fleet.mothballed
            ? 'Mothballed'
            : `−${ledger.fleet.currentUpkeep.toLocaleString()} cr`
          : 'No flagship',
      },
      {
        label: 'Holdings',
        value: `${propertyCount + shipCount + state.ownedAssetIds.length} total`,
      },
    ],
    actions: [
      {
        id: 'empire_ledger',
        label: 'Pre-Year Ledger & Controls',
        detail: ledger.deficitWarning ? 'Deficit alert · Mothball or War Bond' : 'Inspect every bill & lever',
        primary: true,
      },
      {
        id: 'empire_wealth',
        label: 'Wealth & Trade',
        detail: 'Markets, credit & recovery',
      },
      {
        id: 'empire_gear',
        label: 'Fleet & Shipyard',
        detail: 'Vessels, quarters & gear',
      },
    ],
  };
}

export function buildChronicleCommandDesk(
  state: CharacterState,
  catalog: GameCatalog,
): CommandDeskViewModel {
  const sh = readSovereignHorizon(state.sovereignHorizon);
  const openDispatches = deriveYearlyDispatches(state).filter((d) => !d.resolved).length;
  const heirs = state.relationships.filter((r) => r.alive && r.role === 'Child').length;
  const dynasty = state.dynastyName || state.name.split(' ').at(-1) || 'House';
  const eraName = catalog.eras.find((e) => e.id === state.eraId)?.shortName ?? state.eraId;

  return {
    domain: 'chronicle',
    kicker: `House ${dynasty} · Generation ${state.generation ?? 1} · ${eraName}`,
    title: sh.testament ? `“${sh.testament.motto}”` : 'Living Chronicle & Succession',
    subtitle: sh.testament
      ? `Living Testament sealed${sh.testament.designatedHeirName ? ` · Heir: ${sh.testament.designatedHeirName}` : ''} · Trust ${sh.testament.trustReserveCredits.toLocaleString()} cr`
      : 'Track proactive yearly dispatches, rival showdowns, and prepare your dynasty’s Living Testament.',
    metrics: [
      {
        label: 'Open dispatches',
        value: `${openDispatches}`,
        tone: openDispatches > 0 ? 'accent' : 'neutral',
      },
      {
        label: 'Showdowns won',
        value: `${sh.showdownsWon}/${sh.showdownsFought}`,
      },
      {
        label: 'Living heirs',
        value: `${heirs}`,
      },
    ],
    actions: [
      {
        id: 'chronicle_testament',
        label: sh.testament ? 'Edit Living Testament' : 'Draft Living Testament',
        detail: 'Set dynasty motto, heir & reserve',
        primary: true,
      },
      {
        id: 'chronicle_history',
        label: 'Jump to History Log',
        detail: `${state.chronicle.length} recorded entries`,
      },
    ],
  };
}
