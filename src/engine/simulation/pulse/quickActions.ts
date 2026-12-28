import { getAvailableJobOperations, executeJobOperation } from '../jobOperations';
import { AGE_GATES, getJobMinimumAge, isJobAgeEligible } from '../../ageAndRoleGates';
import { prependChronicle } from '../../chronicle/entries';
import { remember } from '../../sharedLife';
import { canVisit, memory, socialLock, startTie } from '../../closeTies';
import { tieStories } from '../../tieStories';
import { clampInteger as clamp } from '../../limits';
import { ADULT_AGE, makeLogId } from '../../enginePrimitives';
import type { RngFn } from '../../enginePrimitives';
import { getEraById, getJobById } from '../../catalogIndex';
import { ensureAnnualApLedger, spendActionPoint } from '../../actionPoints';
import type { CharacterState, GameCatalog, RelationshipRecord } from '../../types';
import { getMomentumState, getStreakTierInfo } from '../addictiveLoops';
import { pick, makeUniqueNpcName } from './choices';

export interface QuickLifeActionResult {
  state: CharacterState;
  success: boolean;
  tone: 'confirm' | 'credits' | 'heal' | 'streak_up' | 'alert';
  message: string;
}

/**
 * 7. BITLIFE-SPEED ONE-TAP QUICK-LIFE ACTIONS (for QuickLifeStrip on LifeOverview)
 */
export function runQuickWorkOrStudy(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): QuickLifeActionResult {
  if (!state.alive || state.prison) {
    return { state, success: false, tone: 'alert', message: 'Unavailable while detained.' };
  }
  if (state.age < AGE_GATES.SCHOOL_STUDY) return {
    state, success:false, tone:'alert',message:`Study and work open at Age ${AGE_GATES.SCHOOL_STUDY}+.`,
  };
  const activeJob = getJobById(catalog,state.currentJobId);
  if (activeJob && !isJobAgeEligible(state.age,activeJob)) return {
    state,success:false,tone:'alert',message:`This role requires Age ${getJobMinimumAge(activeJob)}+.`,
  };
  // Same actual routine and AP ledger entry as the Current role panel.
  if(activeJob){
    const routine=getAvailableJobOperations(state,catalog).find(op=>op.riskTier==='routine');
    if(!routine)return {state,success:false,tone:'alert',message:'No routine assignment is available in this role.'};
    const result=executeJobOperation(state,routine.id,catalog,rng);
    return {state:result.state,success:result.success,tone:result.success?(result.passed?'credits':'confirm'):'alert',message:result.message};
  }
  const ap = spendActionPoint(state, 'quick:work_study');
  if (!ap.allowed) {
    return { state, success: false, tone: 'alert', message: 'Out of actions this year — tap Advance 1 Year!' };
  }
  const s = ap.state;

  if (s.age < ADULT_AGE) {
    const focusCombat = rng() < 0.35;
    const stipend = 90 + Math.floor(rng() * 110);
    const nextStats = {
      ...s.stats,
      intellect: clamp(s.stats.intellect + (focusCombat ? 1 : 3), 0, 100),
      combat: clamp(s.stats.combat + (focusCombat ? 3 : 0), 0, 100),
      morale: clamp(s.stats.morale + 3, 0, 100),
    };
    const msg = focusCombat
      ? `Sparring drill complete! +3 Combat, +1 Intellect, +${stipend} cr allowance.`
      : `Honor study sprint complete! +3 Intellect, +3 Morale, +${stipend} cr stipend.`;
    return {
      success: true,
      tone: 'confirm',
      message: msg,
      state: {
        ...s,
        credits: s.credits + stipend,
        peakCredits: Math.max(s.peakCredits, s.credits + stipend),
        stats: nextStats,
        chronicle: prependChronicle({
            id: makeLogId('q_study', s.currentYear, s.age, s.chronicle.length + 1),
            year: s.currentYear,
            age: s.age,
            type: 'life' as const,
            title: focusCombat ? 'Quick Drill Sprint' : 'Focused Study Sprint',
            body: msg,
          }, s.chronicle),
      },
    };
  }

  const gigPay = 480 + Math.floor(rng() * 520);
  const nextCredits = s.credits + gigPay;
  const msg = `Completed a fast sector contract: +${gigPay.toLocaleString()} cr & +2 Intellect.`;
  return {
    success: true,
    tone: 'credits',
    message: msg,
    state: {
      ...s,
      credits: nextCredits,
      peakCredits: Math.max(s.peakCredits, nextCredits),
      stats: {
        ...s.stats,
        intellect: clamp(s.stats.intellect + 2, 0, 100),
        charisma: clamp(s.stats.charisma + 1, 0, 100),
      },
      chronicle: prependChronicle({
          id: makeLogId('q_gig', s.currentYear, s.age, s.chronicle.length + 1),
          year: s.currentYear,
          age: s.age,
          type: 'career' as const,
          title: 'Freelance Sector Gig',
          body: msg,
        }, s.chronicle),
    },
  };
}

export function runQuickSocialSpark(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random,
  contactId?: string
): QuickLifeActionResult {
  if (state.age < AGE_GATES.MEET_NEIGHBOR) return {state,success:false,tone:'alert',message:`Social Spark opens at Age ${AGE_GATES.MEET_NEIGHBOR}+.`};
  const lock = socialLock(state);
  if (lock) return { state, success: false, tone: 'alert', message: lock };
  const living = state.relationships.filter(canVisit);
  const chosen = living.find(r => r.id === contactId);
  if (contactId !== undefined && !chosen) {
    return { state, success: false, tone: 'alert', message: 'This person is unavailable.' };
  }
  const ap = spendActionPoint(state, 'quick:social_spark');
  if (!ap.allowed) return { state, success: false, tone: 'alert', message: ap.message };
  const s = ap.state;

  // The original one-tap action can still introduce someone new.
  if (!chosen && (living.length < 4 || (living.length < 12 && rng() < 0.3))) {
    const era = getEraById(catalog, s.eraId) ?? catalog.eras[0];
    const sp = pick(era?.speciesPool ?? [{ name: 'Human', id: 'human' }], rng);
    const name = makeUniqueNpcName(s.relationships, rng);
    const role = s.age < ADULT_AGE ? 'Classmate' : s.age < AGE_GATES.PLANETARY_DATING ? 'Friend' : rng() < 0.55 ? 'Admirer' : 'Friend';
    const meetingWorld=catalog.planets.find(p=>p.id===s.currentPlanetId)?.name??s.homeworld;
    const rec: RelationshipRecord = {
      id: `rel_quick_${s.currentYear}_${s.relationships.length}`,
      name,
      role,
      species: sp.name,
      speciesId: sp.id,
      age: Math.max(s.age < AGE_GATES.PLANETARY_DATING ? 6 : 19, s.age + Math.floor(rng() * 5) - 2),
      affinity: 68,
      alive: true,
      currentPlanetId:s.currentPlanetId,
      currentHomeworld:meetingWorld,
      loreBio: `Met during a spontaneous outing on ${meetingWorld}.`,
    };
    const newContact = startTie(s, rec);
    const start = newContact.closeTie;
    const msg = 'Met ' + name + ' (' + role + '). ' + (start ? tieStories[start.kind].opening : 'You spent the afternoon together.');
    return {
      success: true,
      tone: 'confirm',
      message: msg,
      state: {
        ...s,
        relationships: [...s.relationships, remember(s, newContact, msg)],
        stats: {
          ...s.stats,
          morale: clamp(s.stats.morale + 5, 0, 100),
          charisma: clamp(s.stats.charisma + 2, 0, 100),
        },
        chronicle: prependChronicle({
            id: makeLogId('q_meet', s.currentYear, s.age, s.chronicle.length + 1),
            year: s.currentYear,
            age: s.age,
            type: 'life' as const,
            title: `Social Spark: ${name}`,
            body: msg,
          }, s.chronicle),
      },
    };
  }

  // Friendship never silently commits either character to a romance.
  const target = chosen ?? pick(living, rng);
  const affinity = clamp(target.affinity + 11 + Math.floor(rng() * 6), 0, 100);
  if(target.currentPlanetId && s.currentPlanetId && target.currentPlanetId!==s.currentPlanetId){
    // A known off-world relationship can still grow through a holo-call;
    // do not invent an in-person ferry trip or change either person's location.
    const remoteAffinity=clamp(target.affinity+6+Math.floor(rng()*4),0,100);
    const world=catalog.planets.find(p=>p.id===target.currentPlanetId)?.name??target.currentHomeworld??'another world';
    const message='Caught up with '+target.name+' over the HoloNet ('+world+'). +'+(remoteAffinity-target.affinity)+' bond.';
    return {success:true,tone:'confirm',message,state:{...s,
      relationships:s.relationships.map(r=>r.id===target.id?remember(s,{...r,affinity:remoteAffinity},message):r),
      stats:{...s.stats,morale:clamp(s.stats.morale+3,0,100),charisma:clamp(s.stats.charisma+1,0,100)},
      chronicle:prependChronicle({id:makeLogId('q_holocall',s.currentYear,s.age,s.chronicle.length+1),
        year:s.currentYear,age:s.age,type:'life',title:'Holo-call with '+target.name,body:message},s.chronicle)}};
  }
  const updated = startTie(s, { ...target, affinity });
  const opening = !memory(s, target) && updated.closeTie ? tieStories[updated.closeTie.kind].opening : '';
  const msg = [opening || 'You spent time with ' + target.name + '.', '+' + (affinity - target.affinity) + ' bond.'].join(' ');
  return {
    success: true, tone: 'confirm', message: msg,
    state: {
      ...s,
      relationships: s.relationships.map(r => r === target ? remember(s, updated, msg) : r),
      stats: {
        ...s.stats,
        morale: clamp(s.stats.morale + 6, 0, 100),
        charisma: clamp(s.stats.charisma + 1, 0, 100),
      },
      chronicle: prependChronicle({
          id: makeLogId('q_social', s.currentYear, s.age, s.chronicle.length + 1),
          year: s.currentYear, age: s.age, type: 'life' as const,
          title: 'Quality time with ' + target.name, body: msg,
        }, s.chronicle),
    },
  };
}

export function runQuickHustleOrPrank(
  state: CharacterState,
  rng: RngFn = Math.random
): QuickLifeActionResult {
  if (!state.alive || state.prison) {
    return { state, success: false, tone: 'alert', message: 'Unavailable while detained.' };
  }
  if (state.age < AGE_GATES.YOUTH_SIDE_HUSTLE) return {
    state,success:false,tone:'alert',message:`Academy dares and youth side hustles open at Age ${AGE_GATES.YOUTH_SIDE_HUSTLE}+.`,
  };
  const ap = spendActionPoint(state, 'quick:hustle_prank');
  if (!ap.allowed) {
    return { state, success: false, tone: 'alert', message: 'Out of actions this year — tap Advance 1 Year!' };
  }
  const s = ap.state;

  if (s.age < AGE_GATES.CONTRABAND_SMUGGLING) {
    const won = rng() < 0.72;
    const loot = 140 + Math.floor(rng() * 140);
    const msg = won
      ? `Pulled off a legendary academy prank! +8 Morale, +2 Charisma, +${loot} cr dare payout.`
      : `Caught mid-prank by a hover-prefect! −4 Morale, funny story for the table.`;
    return {
      success: true,
      tone: won ? 'streak_up' : 'alert',
      message: msg,
      state: {
        ...s,
        credits: won ? s.credits + loot : s.credits,
        peakCredits: Math.max(s.peakCredits, won ? s.credits + loot : s.credits),
        stats: {
          ...s.stats,
          morale: clamp(s.stats.morale + (won ? 8 : -4), 0, 100),
          charisma: clamp(s.stats.charisma + (won ? 2 : 0), 0, 100),
        },
        chronicle: prependChronicle({
            id: makeLogId('q_prank', s.currentYear, s.age, s.chronicle.length + 1),
            year: s.currentYear,
            age: s.age,
            type: 'life' as const,
            title: won ? 'Academy Prank Legend' : 'Prank Busted!',
            body: msg,
          }, s.chronicle),
      },
    };
  }

  const m = getMomentumState(s);
  const mult = getStreakTierInfo(m.streak).multiplier;
  const won = rng() < 0.68;

  if (won) {
    const base = 650 + Math.floor(rng() * 1850);
    const payout = Math.round(base * mult);
    const nextCredits = s.credits + payout;
    const nextStreak = m.streak + 1;
    const msg = `Quick Side Hustle paid off! +${payout.toLocaleString()} cr (${mult.toFixed(2)}x) · Streak x${nextStreak}!`;
    return {
      success: true,
      tone: 'streak_up',
      message: msg,
      state: {
        ...s,
        credits: nextCredits,
        peakCredits: Math.max(s.peakCredits, nextCredits),
        stats: {
          ...s.stats,
          morale: clamp(s.stats.morale + 5, 0, 100),
        },
        momentum: {
          ...m,
          streak: nextStreak,
          bestStreak: Math.max(m.bestStreak, nextStreak),
        },
        chronicle: prependChronicle({
            id: makeLogId('q_hustle_w', s.currentYear, s.age, s.chronicle.length + 1),
            year: s.currentYear,
            age: s.age,
            type: 'life' as const,
            title: 'Side Hustle Score',
            body: msg,
          }, s.chronicle),
      },
    };
  }

  const fine = Math.min(Math.max(0, s.credits), 320);
  const nextHeat = clamp((s.galactic_heat ?? 0) + 4, 0, 100);
  const msg = `Side hustle hit customs static (−${fine.toLocaleString()} cr, +4 Heat). Better luck next pull!`;
  return {
    success: true,
    tone: 'alert',
    message: msg,
    state: {
      ...s,
      credits: s.credits - fine,
      galactic_heat: nextHeat,
      stats: {
        ...s.stats,
        morale: clamp(s.stats.morale - 3, 0, 100),
      },
      chronicle: prependChronicle({
          id: makeLogId('q_hustle_l', s.currentYear, s.age, s.chronicle.length + 1),
          year: s.currentYear,
          age: s.age,
          type: 'warning' as const,
          title: 'Hustle Snag',
          body: msg,
        }, s.chronicle),
    },
  };
}

/** One annual clinic check, separate from paid emergency Bacta treatment.
 *  The credit quote and the zero-AP rule are shared with the player-facing button. */
export function quickMedBayQuote(state: CharacterState) {
  const cost = state.age < ADULT_AGE || state.credits < 200 ? 0 : Math.min(450, Math.round(state.credits * 0.06));
  const used = (ensureAnnualApLedger(state).actionUsage['quick:medbay'] ?? 0) > 0;
  const lock = socialLock(state) ?? (used ? 'Annual Med-Bay check already completed. Advance a year to refresh it.' : undefined);
  return { cost, ap: 0 as const, used, lock };
}

export function runQuickMedBayCheckup(state: CharacterState): QuickLifeActionResult {
  const quote = quickMedBayQuote(state);
  if (quote.lock) return { state, success:false, tone:'alert', message:quote.lock };
  // A zero-cost ledger entry tracks the annual allowance without spending AP or
  // requiring an action point. The first check is available even at 0 AP.
  const ap = spendActionPoint(state, 'quick:medbay', quote.ap);
  if (!ap.allowed) return {state,success:false,tone:'alert',message:ap.message};
  const s = ap.state;
  const cost = quote.cost;
  const nextHealth = clamp(s.stats.health + 16, 0, 100);
  const nextMorale = clamp(s.stats.morale + 5, 0, 100);
  const existingIllnesses = s.deepLife?.activeIllnesses ?? [];
  const curedOne = existingIllnesses.length > 0 ? existingIllnesses[0].name : null;
  const nextDeepLife =
    curedOne && s.deepLife
      ? {
          ...s.deepLife,
          activeIllnesses: existingIllnesses.slice(1),
        }
      : s.deepLife;

  const msg = curedOne
    ? `Med-Bay flush cured ${curedOne}! Health → ${nextHealth}, Morale → ${nextMorale}${cost > 0 ? ` (−${cost} cr · 0 AP)` : ' (0 cr · 0 AP)'}.`
    : `Quick Med-Bay tune-up complete! Health → ${nextHealth}, Morale → ${nextMorale}${cost > 0 ? ` (−${cost} cr · 0 AP)` : ' (0 cr · 0 AP)'}.`;

  return {
    success: true,
    tone: 'heal',
    message: msg,
    state: {
      ...s,
      credits: s.credits - cost,
      stats: {
        ...s.stats,
        health: nextHealth,
        morale: nextMorale,
      },
      ...(nextDeepLife ? { deepLife: nextDeepLife } : {}),
      chronicle: prependChronicle({
          id: makeLogId('q_med', s.currentYear, s.age, s.chronicle.length + 1),
          year: s.currentYear,
          age: s.age,
          type: 'life' as const,
          title: curedOne ? `Cured: ${curedOne}` : 'Quick Med-Bay Checkup',
          body: msg,
        }, s.chronicle),
    },
  };
}
