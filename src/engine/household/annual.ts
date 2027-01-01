import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import type { CharacterState, GameCatalog } from '../types';
import { OVERHAUL_CATALOG, appendChronicle, ensureLivingOverhaulState } from './state';
import { ensureJobColleagues } from './work';
import {activePredecessorDetention} from '../dynasty/predecessorDetention';

// ============================================================================
// 8. ANNUAL SIMULATION TICK (CALLED IN ageUpYear)
// ============================================================================

export function tickLivingGalaxyOverhaulYear(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): CharacterState {
  if (!state.alive) return state;
  let next = state;
  let ovh = ensureLivingOverhaulState(next);
  const nextStats = { ...next.stats };
  let nextChronicle = next.chronicle;
  let nextCredits = next.credits;
  let nextPets = next.ownedPets;

  // A. Night Holo-University progression while keeping full-time job
  if (ovh.activeNightUniversity) {
    const prog = OVERHAUL_CATALOG.nightUniversityPrograms.find(
      (p) => p.id === ovh.activeNightUniversity?.programId
    );
    const completedYears = ovh.activeNightUniversity.yearsCompleted + 1;
    if (completedYears >= ovh.activeNightUniversity.yearsRequired) {
      if (prog) {
        nextStats.intellect = clamp(nextStats.intellect + (prog.statRewards.intellect ?? 0), 0, 100);
        nextStats.combat = clamp(nextStats.combat + (prog.statRewards.combat ?? 0), 0, 100);
        nextStats.charisma = clamp(nextStats.charisma + (prog.statRewards.charisma ?? 0), 0, 100);
      }
      nextStats.morale = clamp(nextStats.morale + 10, 0, 100);
      const bonus = ovh.activeNightUniversity.salaryBonusPct;
      const degName = ovh.activeNightUniversity.programName;
      const degId = ovh.activeNightUniversity.programId;
      ovh = {
        ...ovh,
        activeNightUniversity: null,
        completedNightDegrees: [...ovh.completedNightDegrees, degId],
        nightDegreeSalaryBonusPct: ovh.nightDegreeSalaryBonusPct + bonus,
      };
      nextChronicle = appendChronicle(
        { ...next, chronicle: nextChronicle },
        `Graduated: ${degName}`,
        `Earned ${degName} while working full-time! Permanent +${bonus}% career salary multiplier unlocked.`,
        'milestone'
      );
    } else {
      ovh = {
        ...ovh,
        activeNightUniversity: {
          ...ovh.activeNightUniversity,
          yearsCompleted: completedYears,
        },
      };
    }
  }

  // B. Planetary District annual morale/charisma effects
  const district = OVERHAUL_CATALOG.planetaryDistricts.find((d) => d.id === ovh.currentDistrictId);
  if (district && next.age >= 16 && !next.prison) {
    nextStats.morale = clamp(nextStats.morale + district.annualMoraleDelta, 0, 100);
    if (district.annualCharismaDelta !== 0) {
      nextStats.charisma = clamp(nextStats.charisma + district.annualCharismaDelta, 0, 100);
    }
  }

  // C. Estate Steward Auto-Maintenance
  if (ovh.estateStewardEnabled && nextCredits >= 300 && ((next.ownedVenues?.length ?? 0) > 0 || (nextPets?.length ?? 0) > 0)) {
    nextCredits -= 300;
    if (nextPets && nextPets.length > 0) {
      nextPets = nextPets.map((p) => ({
        ...p,
        health: Math.min(100, p.health + 12),
        happiness: Math.min(100, p.happiness + 10),
      }));
    }
  }

  // D. Living NPC Autonomous Life Events (Career changes, Detention, Addiction, Child Academy growth)
  const nextRels = next.relationships.map((rel) => {
    if (rel.alive === false) return rel;
    const updated = { ...rel };

    if (updated.isChild && updated.academyId) {
      const ac = OVERHAUL_CATALOG.childAcademies.find((a) => a.id === updated.academyId);
      if (ac && (updated.age ?? 0) <= ac.maxAge) {
        const prevB = updated.mentorStatBonuses ?? {};
        updated.mentorStatBonuses = {
          intellect: (prevB.intellect ?? 0) + Math.ceil((ac.statBonuses.intellect ?? 0) * 0.4),
          combat: (prevB.combat ?? 0) + Math.ceil((ac.statBonuses.combat ?? 0) * 0.4),
          charisma: (prevB.charisma ?? 0) + Math.ceil((ac.statBonuses.charisma ?? 0) * 0.4),
          forceLevel: (prevB.forceLevel ?? 0) + Math.ceil((ac.statBonuses.forceLevel ?? 0) * 0.4),
        };
      }
    }

    if(activePredecessorDetention(updated,next))return updated;
    const relAge = updated.age ?? 25;
    if (relAge >= 18 && !updated.detained && !updated.addiction && rng() < 0.055) {
      const roll = rng();
      if (roll < 0.48) {
        const newJob =
          OVERHAUL_CATALOG.npcAutonomousCareers[
            Math.floor(rng() * OVERHAUL_CATALOG.npcAutonomousCareers.length)
          ] ?? 'Sector Navigator';
        if (updated.occupation !== newJob) {
          updated.occupation = newJob;
          nextChronicle = appendChronicle(
            { ...next, chronicle: nextChronicle },
            `${updated.name}'s New Post`,
            `Your ${updated.relationTitle ?? updated.role.toLowerCase()} ${updated.name} took a new position as a ${newJob}.`,
            'life'
          );
        }
      } else if (roll < 0.76) {
        const reason =
          OVERHAUL_CATALOG.npcDetentionReasons[
            Math.floor(rng() * OVERHAUL_CATALOG.npcDetentionReasons.length)
          ] ?? 'Curfew violation';
        const bail = 900 + Math.floor(rng() * 1400);
        updated.detained = true;
        updated.detentionReason = reason;
        updated.bailCost = bail;
        nextChronicle = appendChronicle(
          { ...next, chronicle: nextChronicle },
          `${updated.name} Detained`,
          `${updated.name} was detained for: ${reason}. Visit them or post ${bail.toLocaleString()} cr bail in Life → Circle.`,
          'warning'
        );
      } else {
        const sub =
          OVERHAUL_CATALOG.npcAddictionSubstances[
            Math.floor(rng() * OVERHAUL_CATALOG.npcAddictionSubstances.length)
          ] ?? 'Glitterstim Spice';
        updated.addiction = sub;
        nextChronicle = appendChronicle(
          { ...next, chronicle: nextChronicle },
          `${updated.name} Struggling`,
          `${updated.name} developed a dependency on ${sub}. Stage an Intervention or fund Med-Rehab in Life → Circle.`,
          'warning'
        );
      }
    } else if (updated.detained && rng() < 0.35) {
      updated.detained = false;
      updated.detentionReason = undefined;
      updated.bailCost = undefined;
    }

    return updated;
  });

  let finalState: CharacterState = {
    ...next,
    credits: nextCredits,
    stats: nextStats,
    relationships: nextRels,
    ownedPets: nextPets,
    livingOverhaul: ovh,
    chronicle: nextChronicle,
  };
  if (finalState.currentJobId && ovh.colleaguesJobId !== finalState.currentJobId) {
    finalState = ensureJobColleagues(finalState, catalog, rng);
  }
  return finalState;
}
