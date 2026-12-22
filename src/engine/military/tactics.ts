import { clampInteger as clamp } from '../limits';
import type {
  MilitaryApproachTacticId,
  MilitaryBattleSession,
  MilitaryObjectiveDirectiveId,
  MilitaryTheater,
} from '../types';

export interface MilitaryApproachOption {
  id: MilitaryApproachTacticId;
  title: string;
  subtitle: string;
  summary: string;
  attackDelta: number;
  defenseDelta: number;
  momentumBonus: number;
  resourceDelta: number;
  enemyPowerMult: number;
}

export function getMilitaryApproachOptions(theater: MilitaryTheater): MilitaryApproachOption[] {
  if (theater === 'space') {
    return [
      {
        id: 'stealth_spoof',
        title: 'Transponder Spoof & Cold Drift',
        subtitle: 'Suppress sensor signatures and open from ambush angles.',
        summary: '+2 Atk · +6% Mitigation · +1 Tactical Energy · -10% Enemy Firepower',
        attackDelta: 2,
        defenseDelta: 6,
        momentumBonus: 0,
        resourceDelta: 1,
        enemyPowerMult: 0.9,
      },
      {
        id: 'spearhead_assault',
        title: 'Wedge Spearhead Charge',
        subtitle: 'Full sublight burn straight into the hostile formation center.',
        summary: '+7 Atk · -4% Mitigation · +15 Opening Momentum',
        attackDelta: 7,
        defenseDelta: -4,
        momentumBonus: 15,
        resourceDelta: 0,
        enemyPowerMult: 1,
      },
      {
        id: 'recon_lock',
        title: 'Telemetry Overmatch & Sensor Lock',
        subtitle: 'Map enemy firing arcs before committing main turbolasers.',
        summary: '+4 Atk · +3% Mitigation · +10 Opening Momentum',
        attackDelta: 4,
        defenseDelta: 3,
        momentumBonus: 10,
        resourceDelta: 0,
        enemyPowerMult: 0.95,
      },
    ];
  }
  return [
    {
      id: 'stealth_spoof',
      title: 'Night Infiltration & Comms Jamming',
      subtitle: 'Mask squad beacons and slip inside hostile perimeter arcs.',
      summary: '+2 Atk · +6% Cover Mitigation · +1 Command Energy · -10% Enemy Firepower',
      attackDelta: 2,
      defenseDelta: 6,
      momentumBonus: 0,
      resourceDelta: 1,
      enemyPowerMult: 0.9,
    },
    {
      id: 'spearhead_assault',
      title: 'Armored Spearhead Breach',
      subtitle: 'Shock-assault forward firing lanes under concentrated suppression.',
      summary: '+7 Atk · -4% Cover Mitigation · +15 Opening Momentum',
      attackDelta: 7,
      defenseDelta: -4,
      momentumBonus: 15,
      resourceDelta: 0,
      enemyPowerMult: 1,
    },
    {
      id: 'recon_lock',
      title: 'Forward Recon & Kill-Zone Overmatch',
      subtitle: 'Designate priority targets and stagger crossfire angles.',
      summary: '+4 Atk · +3% Cover Mitigation · +10 Opening Momentum',
      attackDelta: 4,
      defenseDelta: 3,
      momentumBonus: 10,
      resourceDelta: 0,
      enemyPowerMult: 0.95,
    },
  ];
}

export function applyMilitaryApproachToSession(
  session: MilitaryBattleSession,
  approachId: MilitaryApproachTacticId
): MilitaryBattleSession {
  if (session.round !== 1 || session.outcome !== 'ongoing') return session;
  if (session.approachId === approachId) return session;
  const options = getMilitaryApproachOptions(session.theater);
  const next = options.find((o) => o.id === approachId);
  if (!next) return session;

  const prev = session.approachId ? options.find((o) => o.id === session.approachId) : undefined;
  const prevPowerMult = prev?.enemyPowerMult ?? 1;
  const baseEnemyPower =
    session.baseEnemyPower ??
    Math.max(1, Math.round(session.deployment.enemyPower / prevPowerMult));

  const nextAttackBonus = clamp(
    session.playerAttackBonus - (prev?.attackDelta ?? 0) + next.attackDelta,
    -12,
    56
  );
  const nextDefenseBonus = clamp(
    session.playerDefenseBonus - (prev?.defenseDelta ?? 0) + next.defenseDelta,
    -10,
    44
  );
  const nextMomentum = clamp(
    session.momentum - (prev?.momentumBonus ?? 0) + next.momentumBonus,
    0,
    100
  );
  const nextResource = clamp(
    session.tacticalResource - (prev?.resourceDelta ?? 0) + next.resourceDelta,
    0,
    session.maxTacticalResource
  );

  return {
    ...session,
    baseEnemyPower,
    approachId: next.id,
    approachLabel: next.title,
    playerAttackBonus: nextAttackBonus,
    playerDefenseBonus: nextDefenseBonus,
    momentum: nextMomentum,
    tacticalResource: nextResource,
    deployment: {
      ...session.deployment,
      enemyPower: Math.max(6, Math.round(baseEnemyPower * next.enemyPowerMult)),
    },
  };
}

export interface MilitaryObjectiveOption {
  id: MilitaryObjectiveDirectiveId;
  title: string;
  subtitle: string;
  effectsSummary: string;
}

export function getMilitaryObjectiveOptions(
  outcome: Exclude<MilitaryBattleSession['outcome'], 'ongoing'>
): MilitaryObjectiveOption[] {
  if (outcome === 'victory') {
    return [
      {
        id: 'secure_primary',
        title: 'Consolidate Strategic Objective',
        subtitle: 'Lock down command uplinks and hand sector control to faction command.',
        effectsSummary: '+20% Faction Standing · +2 Duty Merit',
      },
      {
        id: 'salvage_intel',
        title: 'Extract War Salvage & Encrypted Intel',
        subtitle: 'Strip derelict hulls and cipher cores before allied quartermasters arrive.',
        effectsSummary: '+25% Combat Stipend Credits · Standard Merit',
      },
      {
        id: 'protect_squad',
        title: 'Prioritize Medevac & Squad Commendations',
        subtitle: 'Dedicate transports to wounded crews and cite your wingman personally.',
        effectsSummary: '+12 Squad Trust · +6 Health · Clears wound risk',
      },
    ];
  }
  return [
    {
      id: 'protect_squad',
      title: 'Cover Squad Evacuation',
      subtitle: 'Hold the rear ramp so every trooper and pilot makes extraction alive.',
      effectsSummary: 'Prevents Squadmate KIA · Halves injury risk · +8 Squad Trust',
    },
    {
      id: 'salvage_intel',
      title: 'Snatch Black-Box Telemetry',
      subtitle: 'Grab damaged sensor cores and salvage canisters on the way out.',
      effectsSummary: '+140 cr salvage offset against repair/extraction bills',
    },
    {
      id: 'secure_primary',
      title: 'Scorched-Earth Denial Protocol',
      subtitle: 'Scuttle tactical caches so hostile forces gain minimal strategic footing.',
      effectsSummary: 'Standard withdrawal log · Mitigates faction backlash (+1 Standing)',
    },
  ];
}

export function applyMilitaryObjectiveToSession(
  session: MilitaryBattleSession,
  objectiveId: MilitaryObjectiveDirectiveId
): MilitaryBattleSession {
  return {
    ...session,
    objectiveId,
  };
}
