import {replayActionRng} from '../replay/model';
import { custodyAfterDivorce } from '../familyRealism';
import { isRemoteContact } from '../personal/relationships';
import { bondFor } from '../people/personality';
import { beginThread } from '../turningPoints/record';
import { prependChronicle } from '../chronicle/entries';
import type { RngFn } from '../enginePrimitives';
import { relationshipOffer } from '../yearChoices';
import { afterInteraction, isParent } from '../sharedLife';
import { makeUniqueChronicleId } from '../chronicleIds';
import { scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';
import { divorceSpouse, isLivingSpouseRelationship } from '../deepLifeEngine';
import type { CharacterState, ChronicleEntry, RelationshipInteractionType } from '../types';
import { applyScaledStatMods } from '../statGrowth';
import { clamp, makeLogId } from '../enginePrimitives';

export function interactWithRelationship(
  state: CharacterState,
  relId: string,
  action: RelationshipInteractionType,
  rng: RngFn = replayActionRng(state,"relationship:"+state.relationships.findIndex(r=>r.id===relId)+":"+action)
): { state: CharacterState; success: boolean; message: string } {
  if(state.guardianRescue)return {state,success:false,message:'Resolve the childhood emergency first.'};
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  const rel = state.relationships.find((r) => r.id === relId);
  if (!rel) {
    return { state, success: false, message: 'Relationship not found.' };
  }

  if (rel.alive === false) {
    return {
      state,
      success: false,
      message: `${rel.name} has passed away and remains in family remembrance.`,
    };
  }

  const isParentRel = isParent(rel);
  if (action === 'breakup' && isParentRel) {
    return {
      state,
      success: false,
      message: 'Family parent bonds cannot be dissolved via Break Up.',
    };
  }

  const offer = relationshipOffer(state,rel,action);
  if (offer.lock) return { state, success: false, message: offer.lock };
  if (action === 'breakup') {
    const apRel = spendActionPoint(state, `relationship:${action}:${relId}`);
    if (!apRel.allowed) return { state, success: false, message: apRel.message };
    if (isLivingSpouseRelationship(rel)) {
      const divRes = divorceSpouse(state, relId);
      if (!divRes.ok) {
        return { state, success: false, message: divRes.message };
      }
      return {
        success: true,
        message: divRes.message,
        state: {
          ...divRes.state,
          actionsRemaining: apRel.state.actionsRemaining,
          annualApLedger: apRel.state.annualApLedger,
        },
      };
    }
    const entry: ChronicleEntry = {
      id: makeLogId('breakup', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'life',
      title: `Parted Ways with ${rel.name}`,
      body: `You ended your relationship with ${rel.name}.`,
    };
    return {
      success: true,
      message: `Parted ways with ${rel.name}.`,
      state: {
        ...apRel.state,
        relationships: rel.role === 'Partner'
          ? custodyAfterDivorce(state,state.relationships.map(r => r !== rel ? r : afterInteraction(state,
              { ...r, role: 'Former Partner', married: false, affinity: Math.max(0, r.affinity - 25) },
              'breakup', entry.body)),rel.id,true)
          : state.relationships.filter((r) => r.id !== relId),
        stats: { ...apRel.state.stats, morale: clamp(apRel.state.stats.morale - 6, 0, 100) },
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  let cost = 0;
  let affinityDelta = 0;
  let moraleDelta = 0;
  let charismaDelta = 0;
  let intellectDelta = 0;
  let combatDelta = 0;
  let creditsGain = 0;
  let msg = '';
  let extraEntry: ChronicleEntry | null = null;

  if (action === 'gift') {
    cost = 350;
    if (state.credits < cost) {
      return { state, success: false, message: 'Gift requires 350 credits.' };
    }
    affinityDelta = 16;
    moraleDelta = 5;
    msg = `Gifted a Corellian keepsake to ${rel.name} (+16 Affinity).`;
  } else if (action === 'compliment') {
    affinityDelta = 8;
    moraleDelta = 3;
    charismaDelta = 1;
    msg = `Shared a heartfelt compliment with ${rel.name} (+8 Affinity).`;
  } else if (action === 'deep_talk') {
    affinityDelta = 11;
    moraleDelta = 4;
    intellectDelta = 1;
    msg = isRemoteContact(state,rel) ? `Had a deep HoloNet conversation with ${rel.name} (+11 Affinity).` : `Had a deep conversation over caf with ${rel.name} (+11 Affinity).`;
  } else if (action === 'argue') {
    affinityDelta = -18;
    moraleDelta = -4;
    msg = `Got into a heated argument with ${rel.name} (-18 Affinity).`;
  } else if (action === 'mentor_child') {
    affinityDelta = 14;
    moraleDelta = 6;
    intellectDelta = 2;
    msg = `Mentored ${rel.name} in galactic skills (+14 Affinity, +6 Morale).`;
  } else if (action === 'seek_advice') {
    if (rel.lastAdvisedYear === state.currentYear) {
      return {
        state,
        success: false,
        message: `${rel.name} already counseled you this year.`,
      };
    }
    affinityDelta = 9;
    moraleDelta = 5;
    if (rel.careerTier === 'elite') {
      charismaDelta = 2;
      intellectDelta = 2;
      msg = `Sought counsel from ${rel.name} (${rel.occupation ?? rel.role}): +2 INT, +2 CHA, +5 Morale, +9 Affinity.`;
    } else if (rel.careerTier === 'established') {
      intellectDelta = 2;
      charismaDelta = 1;
      msg = `Sought counsel from ${rel.name} (${rel.occupation ?? rel.role}): +2 INT, +1 CHA, +5 Morale, +9 Affinity.`;
    } else {
      combatDelta = 2;
      intellectDelta = 1;
      msg = `Learned practical Rim survival lessons from ${rel.name}: +2 CMB, +1 INT, +5 Morale, +9 Affinity.`;
    }
    extraEntry = {
      id: makeLogId('advice', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'life',
      title: `Counsel from ${rel.relationTitle ?? rel.role} ${rel.name}`,
      body: msg,
    };
  } else if (action === 'ask_loan') {
    const baseChance = isParentRel
      ? Math.min(0.94, Math.max(0.35, rel.affinity / 95))
      : Math.min(0.88, Math.max(0.15, rel.affinity / 110));
    const accounted=rel.autonomousLife;
    const adjustedChance=accounted?Math.max(.05,Math.min(.94,baseChance+(bondFor(state,rel).trust-55)/180)):baseChance;
    if ((!accounted||accounted.savings>=100)&&rng() < adjustedChance) {
      if (isParentRel) {
        const tierMin =
          rel.careerTier === 'elite' ? 900 : rel.careerTier === 'established' ? 500 : 250;
        const tierSpan =
          rel.careerTier === 'elite' ? 1300 : rel.careerTier === 'established' ? 700 : 400;
        creditsGain = tierMin + Math.floor(rng() * tierSpan);
        affinityDelta = -4;
        msg = `${rel.name} sent a family stipend of ${creditsGain.toLocaleString()} credits! (-4 Affinity)`;
      } else {
        creditsGain = 400 + Math.floor(rng() * 1100);
        affinityDelta = -6;
        msg = `${rel.name} wired you ${creditsGain.toLocaleString()} credits! (-6 Affinity)`;
      }
    } else {
      affinityDelta = -10;
      moraleDelta = -3;
      msg = `${rel.name} politely refused your credit request (-10 Affinity).`;
    }
  }

  const apSpend = spendActionPoint(state, `rel:${action}`, offer.cost);
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message ?? 'No actions remaining this year.' };
  }
  // Keep the existing per-action diminishing returns across contacts.
  const paid = apSpend.state;
  const ledger = paid.annualApLedger!;
  const relMult = apSpend.multiplier;
  const effAffinityDelta = scaleRewardByMultiplier(affinityDelta, relMult);
  const effCreditsGain = Math.min(scaleRewardByMultiplier(creditsGain, relMult),action==='ask_loan'&&rel.autonomousLife?rel.autonomousLife.savings:Infinity);
  const relRepeatNote =
    (apSpend.priorUses > 0 || apSpend.overtimePenaltyApplied) && relMult < 1
      ? ` (${apSpend.priorUses > 0 ? `Repeat ${apSpend.nextUseNumber}/yr` : 'Overtime #2'} · ${Math.round(relMult * 100)}% gain)`
      : '';

  const nextCredits = state.credits - cost + effCreditsGain;
  const moments = {
    gift: 'You gave ' + rel.name + ' a keepsake.',
    compliment: 'You told ' + rel.name + ' what you admired about them.',
    deep_talk: 'You stayed up talking over caf with ' + rel.name + '.',
    argue: 'You and ' + rel.name + ' parted on angry terms.',
    mentor_child: 'You spent the afternoon teaching ' + rel.name + '.',
    seek_advice: msg,
    ask_loan: effCreditsGain ? rel.name + ' sent you ' + effCreditsGain + ' credits.' : msg,
  };
  const moment = moments[action];
  extraEntry ??= {
    id: makeUniqueChronicleId('relationship', state.currentYear, state.chronicle, state.age),
    year: state.currentYear, age: state.age, type: 'life',
    title: rel.name + ' · ' + action.replace('_', ' '), body: moment,
  };
  const relVitals = applyScaledStatMods(apSpend.state, {
    morale: scaleRewardByMultiplier(moraleDelta, relMult),
    charisma: scaleRewardByMultiplier(charismaDelta, relMult),
    intellect: scaleRewardByMultiplier(intellectDelta, relMult),
    combat: scaleRewardByMultiplier(combatDelta, relMult),
  });
  return {
    success: true,
    message: (action==='ask_loan'&&effCreditsGain?rel.name+' sent you '+effCreditsGain.toLocaleString()+' credits.':msg).replace(/\([+-]\d+ Affinity\)/, () => {
      const gain = clamp(rel.affinity + effAffinityDelta, 0, 100) - rel.affinity;
      return '(' + (gain >= 0 ? '+' : '') + gain + ' Affinity)';
    }) + relRepeatNote,
    state: {
      ...(action === 'gift' || action === 'argue'
        ? beginThread(paid, action === 'gift' ? 'gift' : 'argument', moment, { ref: rel.id, subject: rel.name })
        : paid),
      annualApLedger: offer.cost && !(action==='deep_talk'&&state.sandboxRules?.challenge==null) ? ledger : {
        ...ledger, actionUsage: { ...ledger.actionUsage, [offer.key]: 1 },
      },
      annualStatGains: relVitals.annualStatGains,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      relationships: state.relationships.map((r) => {
        if (r.id !== relId) return r;
        const nextAffinity = clamp(r.affinity + effAffinityDelta, 0, 100);
        const contact = afterInteraction(state, r, action, moment);
        if(action==='ask_loan'&&contact.autonomousLife&&effCreditsGain>0)return {...contact,affinity:nextAffinity,autonomousLife:{...contact.autonomousLife,savings:Math.max(0,contact.autonomousLife.savings-effCreditsGain)}};
        if (action === 'mentor_child') {
          const prevBonuses = r.mentorStatBonuses ?? {};
          return {
            ...contact,
            affinity: nextAffinity,
            mentorshipPoints: (r.mentorshipPoints ?? 0) + 1,
            mentorStatBonuses: {
              ...prevBonuses,
              intellect: clamp((prevBonuses.intellect ?? 0) + 2, 0, 24),
            },
          };
        }
        if (action === 'seek_advice') {
          return {
            ...contact,
            affinity: nextAffinity,
            lastAdvisedYear: state.currentYear,
          };
        }
        return { ...contact, affinity: nextAffinity };
      }),
      stats: relVitals.stats,
      statProgress: relVitals.statProgress,
      chronicle: prependChronicle(extraEntry, state.chronicle),
    },
  };
}
