import {replayActionRng,replayRun,replayHash,simulationIdentityKey} from '../replay/model';
import { prependChronicle } from '../chronicle/entries';
import { afterInteraction } from '../sharedLife';
import { scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';
import { isRemoteContact } from '../personal/relationships';
import { socialLock } from '../closeTies';
import { isParent } from '../sharedLife';
import type { CharacterState, ChronicleEntry, GameCatalog, LifeActivity, StatModifiers } from '../types';
import { applyScaledStatMods, enforceAttributeHardCaps } from '../statGrowth';
import { clamp, makeLogId } from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import { checkActivityEligibility, getEraById } from '../catalogIndex';
import { CHILD_FIRST_NAMES } from '../dynastySuccession';

export function performLifeActivity(
  state: CharacterState,
  activityId: string,
  catalog: GameCatalog,
  rng: RngFn = replayActionRng(state,"life-activity:"+activityId)
): { state: CharacterState; success: boolean; message: string } {
  const activity: LifeActivity | undefined = catalog.life.activities.find(
    (a) => a.id === activityId
  );
  if (!activity) return { state, success: false, message: 'Activity not found.' };

  const eligibility = checkActivityEligibility(state, activity);
  if (!eligibility.eligible) {
    return {
      state,
      success: false,
      message: eligibility.reasons[0] ?? 'Activity unavailable.',
    };
  }

  const apSpend = spendActionPoint(state, `life:${activity.id}`, 1);
  if (!apSpend.allowed) {
    return {
      state,
      success: false,
      message: apSpend.message ?? 'No annual actions remaining.',
    };
  }
  const effMult = apSpend.multiplier;
  const scaledEffects: StatModifiers = {
    health: scaleRewardByMultiplier(activity.effects.health ?? 0, effMult),
    morale: scaleRewardByMultiplier(activity.effects.morale ?? 0, effMult),
    intellect: scaleRewardByMultiplier(activity.effects.intellect ?? 0, effMult),
    combat: scaleRewardByMultiplier(activity.effects.combat ?? 0, effMult),
    charisma: scaleRewardByMultiplier(activity.effects.charisma ?? 0, effMult),
    forceLevel: scaleRewardByMultiplier(activity.effects.forceLevel ?? 0, effMult),
  };
  const creditGain = scaleRewardByMultiplier(activity.effects.credits ?? 0, effMult);
  const nextCredits = state.credits - activity.cost + creditGain;
  const lifeScaled = applyScaledStatMods(apSpend.state, scaledEffects, 0, { minHealth: 1 });
  const isBacta = activity.id === 'bacta_treatment';
  const recovery = '';
  const repeatParts: string[] = [];
  if (apSpend.priorUses > 0) repeatParts.push(`Repeat ${apSpend.nextUseNumber}/yr`);
  if (apSpend.overtimePenaltyApplied) repeatParts.push('Overtime #2');
  const repeatNote =
    repeatParts.length > 0 && effMult < 1
      ? ` (${repeatParts.join(' · ')} · ${Math.round(effMult * 100)}% gain)`
      : '';

  const relationships = [...state.relationships];
  let companionNote = '';
  const companionId=()=>{
    if(!replayRun(state))return `rel_${Date.now()}_${relationships.length}`;
    const key=simulationIdentityKey(state)+'/'+state.currentYear+'/'+activity.id+'/'+relationships.length;
    const base='rel_replay_'+replayHash(key);
    let id=base,collision=0;
    while(relationships.some(r=>r.id===id))id=base+'_'+(++collision);
    return id;
  };
  if (activity.canMeetCompanion && rng() < 0.55) {
    const existingNames = new Set(relationships.map((r) => r.name));
    const candidates = catalog.life.companionPool.filter((c) => !existingNames.has(c.name));
    if (candidates.length > 0 && rng() < 0.72) {
      const pick = candidates[Math.floor(rng() * candidates.length)];
      relationships.push({
        id: companionId(),
        name: pick.name,
        role: pick.role,
        species: pick.species,
        affinity: 52 + Math.floor(rng() * 18),
      });
      companionNote = ` You hit it off with ${pick.name} (${pick.species} ${pick.role}).`;
    } else {
      const era = getEraById(catalog, state.eraId) ?? catalog.eras[0];
      const spPool = era?.speciesPool?.length ? era.speciesPool : [{ id: 'human', name: 'Human' }];
      const chosenSp = spPool[Math.floor(rng() * spPool.length)] ?? spPool[0];
      const procRoles = [
        'Starfighter Mechanic',
        'HoloNet Correspondent',
        'Cantina Sabacc Regular',
        'Freighter Navigator',
        'Archivist Scholar',
        'Sector Diplomat',
        'Bacta Clinic Medic',
        'Bounty Guild Scout',
        'Kyber Artisan',
        'Orbital Dockmaster',
        'Outrider Pilot',
        'Spice Lane Broker',
      ];
      const procSurnames = [
        'Vey', 'Ordo', 'Sol', 'Kestrel', 'Nall', 'Halcyon', 'Kryze', 'Shan', 'Wren', 'Syndulla',
        'Bridger', 'Rendar', 'Vanto', 'Nuruodo', 'Sunrider', 'Trennis', 'Rwoh', 'Kestis', 'Gios', 'Mann',
        'Farr', 'Secura', 'Fisto', 'Koon', 'Offee', 'Unduli', 'Tano', 'Bralor', 'Skirata', 'Carrick',
      ];
      let procName = '';
      for (let attempt = 0; attempt < 10; attempt++) {
        const f = CHILD_FIRST_NAMES[Math.floor(rng() * CHILD_FIRST_NAMES.length)];
        const l = procSurnames[Math.floor(rng() * procSurnames.length)];
        const candidateName = `${f} ${l}`;
        if (!existingNames.has(candidateName)) {
          procName = candidateName;
          break;
        }
      }
      if (procName) {
        const role = procRoles[Math.floor(rng() * procRoles.length)];
        relationships.push({
          id: companionId(),
          name: procName,
          role,
          species: chosenSp.name,
          affinity: 52 + Math.floor(rng() * 18),
        });
        companionNote = ` You hit it off with ${procName} (${chosenSp.name} ${role}).`;
      }
    }
  }

  const entry: ChronicleEntry = {
    id: makeLogId('act', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: activity.name,
    body: `${activity.logText}${companionNote}${recovery}${repeatNote}`,
  };

  return {
    success: true,
    message: `${activity.name} completed.${companionNote}${recovery}${repeatNote}`,
    state: enforceAttributeHardCaps({
      ...apSpend.state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      activeInjury: isBacta ? null : state.activeInjury,
      stats: lifeScaled.stats,
      statProgress: lifeScaled.statProgress,
      annualStatGains: lifeScaled.annualStatGains,
      forceLevel: lifeScaled.forceLevel,
      forceAlignment: lifeScaled.forceAlignment,
      relationships,
      chronicle: prependChronicle(entry, state.chronicle),
    }),
  };
}

export function bondWithRelationship(
  state: CharacterState,
  relationshipId: string
): { state: CharacterState; success: boolean; message: string } {
  const lock = socialLock(state);
  if (lock) return { state, success: false, message: lock };
  const idx = state.relationships.findIndex((r) => r.id === relationshipId);
  if (idx === -1) return { state, success: false, message: 'Companion not found.' };
  const rel = state.relationships[idx];
  if (rel.alive === false || rel.detained) return { state, success: false, message: 'This companion is unavailable.' };
  if (state.age < 3 && !isParent(rel)) return { state, success: false, message: 'Caregiver-led family time only at this age.' };
  const apBond = spendActionPoint(state, `relationship:bond:${relationshipId}`);
  if (!apBond.allowed) return { state, success: false, message: apBond.message };
  const remote = isRemoteContact(state,rel);
  const affinity = clamp(rel.affinity + (remote ? 8 : 12), 0, 100);
  const body = state.age < 3 ? 'Your caregivers helped you share a comforting moment with '+rel.name+'.' :
    remote ? 'You caught up with '+rel.name+' by HoloNet. Their home remains '+(rel.currentHomeworld??rel.currentPlanetId)+'.' :
      'Shared a quiet evening with '+rel.name+' ('+rel.role+'), strengthening your bond.';
  const relationships = [...state.relationships];
  relationships[idx] = afterInteraction(state,{...rel,affinity},'bond',body);
  // Time together never signs a marriage contract; use the explicit vows action.
  const entry: ChronicleEntry = {
    id: makeLogId('bond',state.currentYear,state.age,state.chronicle.length+1),
    year:state.currentYear, age:state.age, type:'life',
    title:(remote ? 'HoloNet call with ' : 'Time with ')+rel.name, body,
  };
  return { success:true, message:(remote ? 'HoloNet call: ' : 'Bond with ')+rel.name+' strengthened. +'+(affinity-rel.affinity)+' affinity.',
    state:{...apBond.state,relationships,
      stats:{...apBond.state.stats,morale:clamp(apBond.state.stats.morale+(remote?4:6),0,100)},
      chronicle:prependChronicle(entry,state.chronicle)}};
}
