import { familyCheckInContacts } from './daily/familyCheckIn';
import { personalBoundaryFor } from './people/personality';
import { isDemandingDifficulty } from './difficulty';
import { actionCostLabel } from './actionCostLabel';
import { beginThread } from './turningPoints/record';
import { prependChronicle } from './chronicle/entries';
import { canTakeFreeRoutine, ensureAnnualApLedger, hasActionPoints, spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { canVisit, socialLock } from './closeTies';
import { afterInteraction, historyFor, isParent, isPeer, remember } from './sharedLife';
import { applyScaledStatMods } from './statGrowth';
import { ADULT_AGE, MIN_MARRIAGE_AGE, isChildRelationship } from './enginePrimitives';
import type { CharacterState as Life, RelationshipRecord as Person, RelationshipInteractionType as Interaction } from './types';

export const conversations = [
  { id: 'compliment', label: 'Compliment' },
  { id: 'deep_talk', label: 'Deep talk' },
  { id: 'argue', label: 'Argue' },
] as const;

// These keys live in the existing annual ledger, so a reload keeps them and a birthday clears them.
export function relationshipOffer(s: Life, person: Person, action: Interaction) {
  const basic = conversations.some(c => c.id === action) && s.sandboxRules?.challenge == null;
  const key = 'conversation:' + action + ':' + person.id;
  // Adult deep talks demand time on Hard/Survival; free compliments, check-ins
  // and all harmless childhood conversations remain available.
  const cost = basic && !(action==='deep_talk'&&s.age>=18&&isDemandingDifficulty(s)) ? 0 : 1;
  const unlimited = s.sandboxRules?.unlimitedActions;
  const used = basic && !unlimited && !!s.annualApLedger?.actionUsage?.[key];
  // Family support and harmless childhood friendships remain available; adult
  // commitments, financial borrowing from peers and parental mentoring do not.
  const minAge = action === 'ask_loan' ? (isParent(person) ? 6 : ADULT_AGE)
    : action === 'mentor_child' || action === 'breakup' ? MIN_MARRIAGE_AGE
      : action === 'gift' ? 5 : action === 'seek_advice' ? 6 : basic ? 3 : 0;
  const roleLock = action === 'mentor_child' && !isChildRelationship(person) ? 'Only your children can be mentored here' :
    action === 'breakup' && (isParent(person) || isChildRelationship(person)) ? 'Family bonds cannot be dissolved here' : '';
  const lock = !canVisit(person) ? 'Contact unavailable' :
    !s.alive || s.prison ? 'Unavailable right now' :
    s.age < minAge ? `Age ${minAge}+` : action!=='breakup'&&action!=='mentor_child'&&personalBoundaryFor(s,person)?'Respect the requested personal space':roleLock ||
    (basic && socialLock(s)) || (used ? 'Done this year' :
      cost && !hasActionPoints(s) ? 'Needs 1 AP' : action === 'gift' && s.credits < 350 ? 'Needs 350 cr' : '');
  return { cost, key, lock, label: lock || actionCostLabel(s,cost,action==='gift'?350:0) };
}

export type SmallAction = 'rest' | 'club' | 'keepsake';
type Option = { label: string; detail: string; key: string; lock: string };
export function smallOption(s: Life, action: SmallAction, person?: Person): Option {
  const key = 'everyday:' + action;
  const lock = socialLock(s) || (s.sandboxRules?.challenge != null ? 'Unavailable in challenges' :
    ensureAnnualApLedger(s).actionUsage[key] ? 'Done this year' : '');
  if (action === 'rest') {
    const gain = Math.min(8,100 - s.stats.health);
    return { key, label: 'Rest at home', detail: '+' + gain + ' health' + (s.activeInjury ? ' · Injury still needs care' : ''),
      lock: lock || (gain <= 0 ? 'Health is full' : '') };
  }
  if (action === 'keepsake') {
    return { key, label: 'Make a keepsake', detail: 'One handmade gift this year · Up to +6 affinity',
      lock: lock || (!person || !canVisit(person) || !s.relationships.includes(person) ? 'Choose a contact' :
        s.age < 5 ? 'Age 5+' : personalBoundaryFor(s,person)?'Respect the requested personal space':historyFor(s,person).estranged ? 'Try a deep talk first' : '') };
  }
  return { key, label: s.age < 18 ? 'School strategy club' : 'Community game night',
    detail: 'Practise strategy · No stakes', lock: lock || (s.age < 6 ? 'Age 6+' : '') };
}

export function hasEverydayChoice(s: Life) {
  if (socialLock(s) || s.sandboxRules?.challenge != null) return false;
  if (!smallOption(s,'rest').lock || !smallOption(s,'club').lock) return true;
  const call = canTakeFreeRoutine(s,'check_in').allowed&&familyCheckInContacts(s).length>0;
  return s.relationships.some(person => canVisit(person) && (call ||
    conversations.some(action => !relationshipOffer(s,person,action.id).lock) ||
    !smallOption(s,'keepsake',person).lock));
}

export function takeSmallAction(s: Life, action: SmallAction, contactId?: string) {
  const person = s.relationships.find(r => r.id === contactId);
  const offer = smallOption(s,action,person);
  const fail = (message: string) => ({ state: s, success: false, message });
  if (offer.lock) return fail(offer.lock);
  const point = spendActionPoint(s,offer.key,0);
  if (!point.allowed) return fail(point.message);
  let next = point.state;
  let message: string;
  if (action === 'rest') {
    const health = Math.min(s.stats.health + 8,100);
    next = { ...next, stats: { ...s.stats, health } };
    message = (s.age < 3 ? 'Your caregivers helped you rest. Health rose to ' : 'You turned the comm off and slept until the afternoon. Health rose to ') + health +
      (s.activeInjury ? '. Your injury still needs treatment.' : '.');
  } else if (action === 'keepsake' && person) {
    const affinity = Math.min(100,person.affinity + 6);
    message = 'You made ' + person.name + ' a tiny keepsake from an old comm case. +' + (affinity - person.affinity) + ' affinity.';
    next = beginThread(next,'gift','You made a keepsake for ' + person.name + '.', { ref: person.id, subject: person.name });
    next = { ...next, relationships: s.relationships.map(r => r === person ?
      afterInteraction(s,{ ...r, affinity },'gift',message) : r) };
  } else if (action === 'club') {
    const peer = s.relationships.find(r => isPeer(r) && canVisit(r) && !personalBoundaryFor(s,r) && !historyFor(s,r).estranged);
    if (s.age < 18) next = beginThread(next,'club', peer ? 'You beat ' + peer.name + ' at strategy club.' :
      'You gave up the centre to win at school strategy club.', { ref: peer?.id, subject: peer?.name });
    const gains = applyScaledStatMods(s,{ intellect: 2, morale: 3 });
    message = (peer ? peer.name + ' challenged you to a rematch.' : 'You took the last empty seat at the strategy table.') +
      ' This time you won by giving up the centre. +' + gains.applied.intellect + ' intellect, +' + gains.applied.morale + ' morale.';
    next = { ...next, stats: gains.stats, statProgress: gains.statProgress, annualStatGains: gains.annualStatGains,
      relationships: s.relationships.map(r => r === peer ?
        remember(s,{...r, affinity: Math.min(100,r.affinity + 3)},message) : r) };
  } else return fail('That activity is unavailable.');
  const entry = { id: makeUniqueChronicleId('everyday',s.currentYear,s.chronicle,s.age), type: 'life' as const,
    year: s.currentYear, age: s.age, title: offer.label, body: message };
  return { state: { ...next, chronicle: prependChronicle(entry, s.chronicle) }, success: true, message };
}
