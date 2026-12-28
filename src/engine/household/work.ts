import { romanceReady } from '../people/personality';
import { isLivingSpouseRelationship } from '../personal/relationships';
import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import type { CharacterState, GameCatalog, WorkColleagueRecord } from '../types';
import { OVERHAUL_CATALOG, appendChronicle, ensureLivingOverhaulState } from './state';
import type { ColleagueActionDef } from './state';

// ============================================================================
// 3. SIMULTANEOUS NIGHT HOLO-UNIVERSITY & CAREER RENEGOTIATION & COLLEAGUES
// ============================================================================

export function enrollNightUniversity(
  state: CharacterState,
  programId: string
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < 16) {
    return { state, ok: false, message: 'Night Holo-University requires adulthood (age 16+).' };
  }
  const ovh = ensureLivingOverhaulState(state);
  if (ovh.activeNightUniversity) {
    return {
      state,
      ok: false,
      message: `Already enrolled in ${ovh.activeNightUniversity.programName}.`,
    };
  }
  if (ovh.completedNightDegrees.includes(programId)) {
    return { state, ok: false, message: 'You have already earned this Night Holo-University degree.' };
  }
  const prog = OVERHAUL_CATALOG.nightUniversityPrograms.find((p) => p.id === programId);
  if (!prog) return { state, ok: false, message: 'Program not found.' };
  if (state.credits < prog.tuitionCost) {
    return {
      state,
      ok: false,
      message: `Need ${prog.tuitionCost.toLocaleString()} cr tuition for ${prog.name}.`,
    };
  }

  const msg = `Enrolled in ${prog.name} (${prog.yearsRequired} yrs, +${prog.salaryBonusPct}% lifetime salary) while keeping your active career!`;
  return {
    ok: true,
    message: msg,
    state: {
      ...state,
      credits: state.credits - prog.tuitionCost,
      livingOverhaul: {
        ...ovh,
        activeNightUniversity: {
          programId: prog.id,
          programName: prog.name,
          yearsCompleted: 0,
          yearsRequired: prog.yearsRequired,
          salaryBonusPct: prog.salaryBonusPct,
        },
      },
      chronicle: appendChronicle(state, `Night Holo-University Enrolled`, msg, 'career'),
    },
  };
}

export function renegotiateCareerContract(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; ok: boolean; granted: boolean; message: string } {
  if (!state.currentJobId) {
    return { state, ok: false, granted: false, message: 'Hold an active career post to renegotiate salary.' };
  }
  const ovh = ensureLivingOverhaulState(state);
  if (ovh.lastRaiseRequestYear === state.currentYear) {
    return { state, ok: false, granted: false, message: 'Already renegotiated your contract this year.' };
  }
  if (ovh.careerRaisePct >= 45) {
    return { state, ok: false, granted: false, message: 'Your stipend is already at maximum negotiated cap (+45%).' };
  }

  const job = catalog.jobs.find((j) => j.id === state.currentJobId);
  const charisma = state.stats.charisma ?? 50;
  const rep = state.factionRep[state.factionId] ?? 50;
  const chance = clamp(0.35 + (charisma - 40) * 0.006 + (rep - 45) * 0.005 + Math.min(0.15, state.yearsInCurrentJob * 0.03), 0.22, 0.9);
  const granted = rng() < chance;

  if (granted) {
    const bump = Math.min(45 - ovh.careerRaisePct, 8 + Math.floor(rng() * 8));
    const msg = `Command approved a +${bump}% contract raise for ${job?.title ?? 'your post'} (total negotiated bonus: +${ovh.careerRaisePct + bump}%).`;
    return {
      ok: true,
      granted: true,
      message: msg,
      state: {
        ...state,
        stats: { ...state.stats, morale: clamp(state.stats.morale + 6, 0, 100) },
        livingOverhaul: {
          ...ovh,
          careerRaisePct: ovh.careerRaisePct + bump,
          lastRaiseRequestYear: state.currentYear,
        },
        chronicle: appendChronicle(state, 'Salary Raise Approved', msg, 'career'),
      },
    };
  }

  const msg = `Superiors declined your raise request for ${job?.title ?? 'your post'} (-4 Morale). Build Faction Standing or Charisma and retry next year.`;
  return {
    ok: true,
    granted: false,
    message: msg,
    state: {
      ...state,
      stats: { ...state.stats, morale: clamp(state.stats.morale - 4, 0, 100) },
      livingOverhaul: {
        ...ovh,
        lastRaiseRequestYear: state.currentYear,
      },
      chronicle: appendChronicle(state, 'Raise Request Denied', msg, 'career'),
    },
  };
}

export function ensureJobColleagues(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): CharacterState {
  if (!state.currentJobId) return state;
  const ovh = ensureLivingOverhaulState(state);
  if (ovh.colleaguesJobId === state.currentJobId && ovh.colleagues.length > 0) {
    return state;
  }

  const job = catalog.jobs.find((j) => j.id === state.currentJobId);
  const jobTitle = job?.title ?? 'Operations Officer';
  const firsts = OVERHAUL_CATALOG.colleagueFirstNames;
  const lasts = OVERHAUL_CATALOG.colleagueLastNames;
  const pers = OVERHAUL_CATALOG.colleaguePersonalities;

  const roster: WorkColleagueRecord[] = Array.from({ length: 4 }, (_, idx) => {
    const f = firsts[(Math.floor(rng() * firsts.length) + idx * 3) % firsts.length] ?? 'Kaelen';
    const l = lasts[(Math.floor(rng() * lasts.length) + idx * 5) % lasts.length] ?? 'Voss';
    const p = pers[(Math.floor(rng() * pers.length) + idx) % pers.length] ?? 'Loyal';
    const roles = [`Senior ${jobTitle}`, `Fellow ${jobTitle}`, 'Watch Commander', 'Operations Liaison'];
    return {
      id: `col_${state.currentJobId}_${idx}_${Math.floor(rng() * 9999)}`,
      name: `${f} ${l}`,
      roleTitle: roles[idx % roles.length],
      personality: p,
      affinity: Math.round(35 + rng() * 45),
      isRival: idx === 3,
    };
  });

  return {
    ...state,
    livingOverhaul: {
      ...ovh,
      colleaguesJobId: state.currentJobId,
      colleagues: roster,
    },
  };
}

export function interactWithColleague(
  state: CharacterState,
  colleagueId: string,
  actionId: ColleagueActionDef['id'],
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if(!state.alive||state.prison||state.age<16)return {state,ok:false,message:'Workplace interactions require age 16+ and an active life.'};
  if((actionId==='romance_colleague'||actionId==='cantina_drink')&&state.age<18)return {state,ok:false,message:'Requires age 18+.'};
  const prepared = ensureJobColleagues(state, catalog, rng);
  const ovh = ensureLivingOverhaulState(prepared);
  const col = ovh.colleagues.find((c) => c.id === colleagueId);
  if (!col) return { state, ok: false, message: 'Colleague not found.' };
  if (col.lastInteractedYear === state.currentYear) {
    return { state, ok: false, message: `Already interacted with ${col.name} this year.` };
  }
  const known=prepared.relationships.find(r=>r.id==='rel_col_'+col.id);
  if(actionId==='romance_colleague'&&(prepared.relationships.some(r=>r.alive!==false&&(r.role==='Partner'||isLivingSpouseRelationship(r)))||
      known&&(!romanceReady(prepared,known)||known.alive===false||known.detained||(known.age??18)<18)))return {state,ok:false,message:'An existing commitment or personal boundary prevents a romantic invitation.'};
  const action = OVERHAUL_CATALOG.colleagueActions.find((a) => a.id === actionId);
  if (!action) return { state, ok: false, message: 'Colleague action not found.' };
  if (prepared.credits < action.costCredits) {
    return { state, ok: false, message: `Need ${action.costCredits} cr for ${action.label}.` };
  }

  const nextCredits = prepared.credits - action.costCredits;
  const nextStats = { ...prepared.stats };
  let nextPromoBoost = prepared.politicalPromotionBoost ?? 0;
  let nextRep = prepared.factionRep[prepared.factionId] ?? 50;
  const nextRels = [...prepared.relationships];
  let affinityDelta = 0;
  let becameRival = col.isRival;
  let msg = '';

  if (actionId === 'train_together') {
    affinityDelta = 10;
    nextPromoBoost = clamp(nextPromoBoost + 5, 0, 60);
    nextStats.intellect = clamp(nextStats.intellect + 1, 0, 100);
    nextStats.combat = clamp(nextStats.combat + 1, 0, 100);
    msg = `Drilled alongside ${col.name} (+10 bond, +5 Promotion Leverage, +1 Intellect & Combat).`;
  } else if (actionId === 'cantina_drink') {
    affinityDelta = 16;
    becameRival = false;
    nextStats.morale = clamp(nextStats.morale + 7, 0, 100);
    msg = `Shared Corellian ale with ${col.name} at the officers' cantina (+16 bond, +7 Morale).`;
  } else if (actionId === 'endorse_promotion') {
    affinityDelta = 18;
    becameRival = false;
    nextRep = clamp(nextRep + 3, 0, 100);
    nextStats.charisma = clamp(nextStats.charisma + 2, 0, 100);
    msg = `Endorsed ${col.name} to senior command, cementing a loyal workplace ally (+18 bond, +3 Faction Rep, +2 Charisma).`;
  } else if (actionId === 'sabotage_rival') {
    const success = rng() < clamp(0.45 + ((prepared.stats.intellect ?? 50) - 45) * 0.006, 0.25, 0.85);
    affinityDelta = -28;
    becameRival = true;
    if (success) {
      nextPromoBoost = clamp(nextPromoBoost + 10, 0, 60);
      msg = `Outmaneuvered ${col.name} in front of command (+10 Promotion Leverage, they are now a bitter rival).`;
    } else {
      nextRep = clamp(nextRep - 6, 0, 100);
      msg = `Your sabotage against ${col.name} backfired (-6 Faction Rep, fierce workplace rivalry)!`;
    }
  } else if (actionId === 'romance_colleague') {
    const accepted = col.affinity >= 55 || rng() < 0.55;
    if (accepted) {
      affinityDelta = 14;
      const alreadyInCircle = nextRels.some((r) => r.id==='rel_col_'+col.id);
      if (!alreadyInCircle) {
        nextRels.push({
          id: `rel_col_${col.id}`,
          name: col.name,
          role: 'Partner',
          species: 'Human',
          affinity: clamp(col.affinity + 14, 55, 95),
          age: Math.max(18, prepared.age + Math.round((rng() - 0.5) * 6)),
          occupation: col.roleTitle,
          alive: true,
          loreBio: `Met while serving together as ${col.roleTitle}.`,
        });
      }
      if(alreadyInCircle){const idx=nextRels.findIndex(r=>r.id==='rel_col_'+col.id);nextRels[idx]={...nextRels[idx],role:'Partner',affinity:clamp(nextRels[idx].affinity+10,0,100)};}
      nextStats.morale = clamp(nextStats.morale + 8, 0, 100);
      msg = `${col.name} agreed to a romantic dinner — added to your Personal Life circle (+8 Morale)!`;
    } else {
      affinityDelta = -8;
      nextStats.morale = clamp(nextStats.morale - 3, 0, 100);
      msg = `${col.name} politely kept things strictly professional (-8 bond).`;
    }
  }

  const nextColleagues = ovh.colleagues.map((c) =>
    c.id === colleagueId
      ? {
          ...c,
          affinity: clamp(c.affinity + affinityDelta, 0, 100),
          isRival: becameRival,
          lastInteractedYear: state.currentYear,
        }
      : c
  );

  return {
    ok: true,
    message: msg,
    state: {
      ...prepared,
      credits: nextCredits,
      stats: nextStats,
      politicalPromotionBoost: nextPromoBoost,
      factionRep: {
        ...prepared.factionRep,
        [prepared.factionId]: nextRep,
      },
      relationships: nextRels,
      livingOverhaul: {
        ...ovh,
        colleagues: nextColleagues,
      },
      chronicle: appendChronicle(prepared, `Colleague: ${col.name}`, msg, 'career'),
    },
  };
}
