import {mentorDynastyChildLock,quoteChildRelocation} from '../../engine/dynasty/mentorship';
import { actionCostLabel } from '../../engine/actionCostLabel';
import { isRemoteContact, physicalMeetingLock } from '../../engine/personal/relationships';
import { custodyPlans } from '../../engine/familyRealism';
import {divorceRecoveryQuote} from '../../engine/personal/family';
import {useGameState} from '../../context/GameStateContext';
import { relationshipOffer } from '../../engine/yearChoices';
import { FreeAlternative } from '../FreeAlternative';
import { historyFor, temperament } from '../../engine/sharedLife';
import { readChildInterest } from '../../engine/people/formativeModel';
import { useState } from 'react';
import { ArrowRight, Baby, Heart, UserPlus, Users } from 'lucide-react';
import type { RelationshipInteractionType } from '../../engine/types';
import { FamilyOverhaulBar } from '../LivingLifeOverhaulCards';
import {
  ADOPTION_COST,
  AGE_GATES,
  MAX_CHILDREN,
  MEET_NEIGHBOR_COST,
  MIN_PARENT_AGE,
  WEDDING_STYLE_OPTIONS,
  calculateChildInheritance,
  canCourtRelationship,
  divorceSpouse,
  formatGalacticYear,
  getAnnualBirthQuotaStatus,
  getGenderLabel,
  goOnPlanetaryDate,
  hostCulturalWedding,
  interactWithRelationship,
  isAdultCompanion,
  isChildRelationship,
  isKinIneligibleForRomance,
  isLivingSpouseRelationship,
  meetLocalNeighbor,
  mentorDynastyChild,
  proposeWithVows,
  relocateChildToParentPlanet,
  toggleRoommate,
} from '../../engine/engine';
import { computeRelationshipMilestoneInfo } from '../../engine/tacticalFeedback';
import { performFamilyCheckIn,familyCheckInContacts } from '../../engine/daily/familyCheckIn';
import {
  DYNASTY_ROLE_META,
  appointAdultChildToDynastyRole,
  type DynastyChildRole,
} from '../../engine/simulation/livingArcs';
import { CollapsibleSection } from '../CollapsibleSection';
import { MarriagePactAndForceChildCard } from '../MarriagePactAndForceChildCard';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state'
  | 'catalog'
  | 'onBondRelationship'
  | 'onCourtCompanion'
  | 'onHaveChild'
  | 'onAdoptFoundling'
  | 'onContinueAsChild'
  | 'onCommitExpansionState'
  | 'onOpenSuccessionPreview'
  | 'selectRelative'
  | 'currentRelative'
  | 'confirmSwitchChildId'
  | 'setConfirmSwitchChildId'
  | 'openWeddingRelId'
  | 'setOpenWeddingRelId'
  | 'friendPrenupChecked'
  | 'setFriendPrenupChecked'
  | 'activeLivingSpouse'
  | 'deepLifeState'
  | 'toggleSection'
  | 'isSectionVisible'
  | 'isSectionOpen'
  | 'runExpansion'
  | 'children'
  | 'liveInheritance'
  | 'dailyLifeState'
  | 'livingAlmanac'
  | 'activeRoommate'
  | 'livingRelationshipsCount'
  | 'actionsLocked'
  | 'canAdopt'
  | 'currentPlanet'
>;

export function FamilyView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    onBondRelationship,
    onCourtCompanion,
    onHaveChild,
    onAdoptFoundling,
    onContinueAsChild,
    onCommitExpansionState,
    onOpenSuccessionPreview,
    selectRelative,
    currentRelative,
    confirmSwitchChildId,
    setConfirmSwitchChildId,
    openWeddingRelId,
    setOpenWeddingRelId,
    friendPrenupChecked,
    setFriendPrenupChecked,
    activeLivingSpouse,
    deepLifeState,
    toggleSection,
    isSectionVisible,
    isSectionOpen,
    runExpansion,
    children,
    liveInheritance,
    dailyLifeState,
    livingAlmanac,
    activeRoommate,
    livingRelationshipsCount,
    actionsLocked,
    canAdopt,
    currentPlanet,
  } = panel;
  const {latestStateRef}=useGameState();
  const [familyNotice, setFamilyNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const runFamilyAction = (
    res: { state: typeof state; success: boolean; message: string },
    winTone: Parameters<typeof runExpansion>[1] = 'confirm',
    failTone: Parameters<typeof runExpansion>[2] = 'alert'
  ) => {
    setFamilyNotice({ text: res.message, ok: res.success });
    runExpansion(res, winTone, failTone);
  };

  return (
    <>
      {isSectionVisible('social') && (
        <CollapsibleSection
          id="life-social"
          testId="family-companions-panel"
          title="Relationships & family activities"
          subtitle={
            children.length > 0
              ? `${children.length} heir${children.length === 1 ? '' : 's'} · Pass the torch anytime or continue as your child`
              : 'Court companions, adopt foundlings, mentor children, and manage deep social ties'
          }
          meta={`${livingRelationshipsCount} contacts`}
          icon={<Users className="w-5 h-5 text-[#F0C6E8]" aria-hidden="true" />}
          open={isSectionOpen('social')}
          onToggle={() => toggleSection('social')}
        >
          <div className="p-4 sm:p-5 space-y-4">
            {onOpenSuccessionPreview && (state.age >= 50 || children.length > 0) && (
              <div className="rounded-xl border border-[#8A6525] bg-[#1C160C] p-3 flex flex-wrap items-center justify-between gap-2.5">
                <div className="text-xs text-[#E2E8F0]">
                  <strong className="text-[#FDE68A]">
                    {state.age >= 50 ? 'Age 50+ Succession Readiness:' : 'Dynasty Succession & Will:'}
                  </strong>{' '}
                  Review net liquid estate after debt, collateral backup heir, and unified will rules.
                </div>
                <button
                  type="button"
                  data-testid="life-open-succession-preview-btn"
                  onClick={onOpenSuccessionPreview}
                  className="min-h-[44px] px-3.5 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold hover:bg-[#EBBA61] shrink-0"
                >
                  Open Full Succession Preview
                </button>
              </div>
            )}
            {state.age>=50 && children.length>0 && onCommitExpansionState && (
              <details className="rounded-xl border border-slate-700 bg-[#0b1827] p-3 text-sm text-slate-200" data-testid="estate-preview">
                <summary className="min-h-10 font-semibold text-amber-200">Succession · Preview your estate</summary>
                <p>Choose your primary heir (custodian of your stronghold under equal split, or 100% beneficiary under Primary Heir). Equal split wills divide credits, ships, and properties evenly; living handoffs divide half of net cash equally.</p>
                <p className="py-2">Will · {liveInheritance.directive.replaceAll('_',' ')} · Debt {liveInheritance.debt.toLocaleString()} cr · Institution gift {calculateChildInheritance(state,true).gift.toLocaleString()} cr</p>
                {children.map((child,i)=>{
                  const share=calculateChildInheritance(state,true,child.id);
                  const propsCount = share.assetIds.length + (share.realEstatePropertyIds?.length ?? 0) + (share.venueIds?.length ?? 0);
                  return <button key={child.id} data-testid={'heir-pick-'+child.id} aria-pressed={child.id===state.designatedHeirId}
                    onClick={()=>onCommitExpansionState({...state,designatedHeirId:child.id},child.name+' selected as heir.','confirm')}
                    className="block w-full rounded-xl border border-slate-600 p-3 mt-2 text-left">
                    <strong>{i+1} · {child.name} · Age {child.age??0}{share.beneficiaryId===child.id?' · Heir':''}</strong>
                    <span className="block">After death · {share.creditsShare.toLocaleString()} cr · {share.starshipIds.length} ships · {propsCount} properties{share.custodian && state.stronghold?' · Stronghold':''}</span>
                    <span>Mentorship {child.mentorshipPoints??0} · Train below</span>
                  </button>
                })}
              </details>
            )}
            <FamilyOverhaulBar state={state} onCommitExpansionState={onCommitExpansionState} />
            {onCommitExpansionState && (
              <MarriagePactAndForceChildCard
                state={state}
                catalog={catalog}
                onCommitState={(next, msg, tone) =>
                  onCommitExpansionState(
                    next,
                    msg ?? 'Family chronicle updated.',
                    tone === 'alert' ? 'hazard' : tone === 'nav' ? 'nav' : 'confirm'
                  )
                }
              />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[#94A3B8]">
                Meet residents via Cantina Networking, Local Promenade, or Coruscant Opera Galas.
              </span>
              <div className="flex flex-wrap items-center gap-2 max-w-full">
                {onCommitExpansionState && familyCheckInContacts(state).length>0 && (() => {
                  const checkInUsed = Boolean(state.annualApLedger?.freeCheckInUsed) && !state.sandboxRules?.unlimitedActions;
                  const checkInDisabled = !state.alive || Boolean(state.prison) || checkInUsed;
                  return (
                    <button
                      type="button"
                      data-testid="family-checkin-btn"
                      disabled={checkInDisabled}
                      onClick={() => runExpansion(performFamilyCheckIn(state), 'confirm')}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E0A43E]/55 bg-[#20190F] px-3.5 text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                    >
                      <Heart className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                      <span>
                        {checkInUsed ? 'Family Check-In (Done 1/1)' : 'Family Check-In (Free · 0 cr · 0 AP)'}
                      </span>
                    </button>
                  );
                })()}
                {onCommitExpansionState && (() => {
                  const neighborCost = MEET_NEIGHBOR_COST;
                  return (
                    <button
                      type="button"
                      data-testid="meet-local-neighbor-btn"
                      disabled={
                        !state.alive ||
                        Boolean(state.prison) ||
                        state.age < 6 ||
                        dailyLifeState.lastNeighborYear === state.currentYear ||
                        state.credits < neighborCost
                      }
                      onClick={() => runExpansion(meetLocalNeighbor(state, catalog), 'confirm')}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#284863] bg-[#0F1D2C] px-3.5 text-xs font-semibold text-[#9ED8FF] hover:border-[#4EA8DE] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                    >
                      <Users className="w-3.5 h-3.5 text-[#4EA8DE] shrink-0" aria-hidden="true" />
                      <span>
                        {state.age < 6
                          ? 'Meet Friends (Age 6+)'
                          : dailyLifeState.lastNeighborYear === state.currentYear
                            ? `Met Neighbor (-${neighborCost} cr)`
                            : state.age < AGE_GATES.ADULT_ROUTINES
                              ? `Make Friend on ${livingAlmanac.planetName} (${neighborCost} cr)`
                              : `Meet Local on ${livingAlmanac.planetName} (${neighborCost} cr)`}
                      </span>
                    </button>
                  );
                })()}

                <button
                  type="button"
                  data-testid="adopt-foundling-btn"
                  disabled={!canAdopt}
                  onClick={onAdoptFoundling}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2E3D52] bg-[#16202C] px-3.5 text-xs font-semibold text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                  <span>
                    {state.age < MIN_PARENT_AGE
                      ? `Adopt (Age ${MIN_PARENT_AGE}+)`
                      : children.length >= MAX_CHILDREN
                        ? 'Household Full'
                        : `Adopt Foundling (${ADOPTION_COST.toLocaleString()} cr)`}
                  </span>
                </button>
              </div>
            </div>


            {familyNotice && (
              <div
                role="status"
                data-testid="family-inline-notice"
                className={`rounded-lg border px-3 py-2 text-xs ${
                  familyNotice.ok
                    ? 'border-[#336659] bg-[#0E201C] text-[#A7F3D0]'
                    : 'border-[#7F2E37] bg-[#211115] text-[#FECACA]'
                }`}
              >
                {familyNotice.text}
              </div>
            )}

            {state.familyPrologue && (
              <p
                data-testid="life-family-prologue"
                className="text-xs text-[#B2C0D0] leading-relaxed border-b border-[#1E2937] pb-3 mb-2"
              >
                <span className="font-semibold text-[#E0A43E] mr-1.5">Family Roots:</span>
                {state.familyPrologue}
              </p>
            )}

            {state.relationships.length === 0 ? (
              <p className="text-sm text-[#94A3B8]">
                {state.age < 8
                  ? 'Companionships open at Age 8 when you can visit the local market and promenade.'
                  : 'You have no close companions yet. Perform social activities to meet residents, court a partner, or adopt a foundling above.'}
              </p>
            ) : (
              <div className="divide-y divide-[#1E2937]">
                <select aria-label="Filter relationships" data-testid="relationship-picker"
                  className="w-full min-h-[44px] rounded-lg border border-white/20 bg-[#112235] text-sm px-2"
                  value={currentRelative?.id ?? ''} onChange={e => {
                    selectRelative(e.target.value);
                    setOpenWeddingRelId(null);
                    setConfirmSwitchChildId(null);
                  }}>
                  <option value="">All relationships ({state.relationships.length})</option>
                  {state.relationships.map(r => <option key={r.id} value={r.id}>
                    {r.name} · {r.relationTitle || r.role}{r.age != null ? ' · Age '+r.age : ''}{r.alive===false ? ' · Deceased' : ''}
                  </option>)}
                </select>
                {(currentRelative ? [currentRelative] : state.relationships).map((rel) => {
                  const isChild = isChildRelationship(rel);
                  const ownInterest = isChild && rel.alive !== false ? readChildInterest(rel.ownYouthInterest, rel, state.currentYear) : undefined;
                  const isParent = rel.role === 'Parent' || rel.role === 'Guardian';
                  const romanceUnavailable = !isAdultCompanion(rel) || isKinIneligibleForRomance(rel);
                  const isThisSpouse = isLivingSpouseRelationship(rel);
                  const isMarriedToSomeoneElse = Boolean(
                    activeLivingSpouse && activeLivingSpouse.id !== rel.id
                  );
                  const isDeceased = rel.alive === false;
                  const canCourt = canCourtRelationship(state, rel);
                  const isPartnerOrSpouse = rel.role === 'Partner' || isThisSpouse;
                  const birthQuota = isPartnerOrSpouse ? getAnnualBirthQuotaStatus(state, rel) : null;
                  const canHaveChild =
                    !actionsLocked &&
                    !romanceUnavailable && !isRemoteContact(state,rel) && isPartnerOrSpouse &&
                    state.age >= MIN_PARENT_AGE &&
                    rel.affinity >= 60 &&
                    children.length < MAX_CHILDREN &&
                    Boolean(birthQuota?.canGiveBirth);
                  const confirmingSwitch = confirmSwitchChildId === rel.id;
                  const history = historyFor(state,rel);
                  const friend = history.friendId && state.relationships.find(r => r.id === history.friendId);
                  const advisedThisYear = rel.lastAdvisedYear === state.currentYear;
                  const deepActions: Array<{ id: RelationshipInteractionType; label: string }> = isDeceased
                    ? []
                    : [
                        { id: 'compliment', label: 'Compliment' },
                        { id: 'deep_talk', label: 'Deep Talk' },
                        { id: 'gift', label: 'Give a gift' },
                        ...(isChild
                          ? [{ id: 'mentor_child' as const, label: 'Mentor Child' }]
                          : [{ id: 'ask_loan' as const, label: isParent ? 'Ask Support' : 'Ask Loan' }]),
                        { id: 'argue', label: 'Argue' },
                        ...(isPartnerOrSpouse && !romanceUnavailable
                          ? [{ id: 'breakup' as const, label: isThisSpouse ? 'Divorce' : 'Break Up' }]
                          : []),
                      ];

                  const childLocationName=catalog.planets.find(p=>p.id===rel.currentPlanetId)?.name??'Current world not recorded';
                  const isRelocated = Boolean(rel.currentPlanetId && rel.birthPlanetId && rel.currentPlanetId !== rel.birthPlanetId);
                  const mentoredThisYear=rel.lastMentoredYear===state.currentYear;
                  const mentorLock=isChild?mentorDynastyChildLock(state,rel.id,catalog):'';
                  const relocation=isChild?quoteChildRelocation(state,rel.id,catalog):undefined;
                  const canRelocateHere=!!relocation?.eligible;

                  return (
                    <div key={rel.id} className="py-3.5 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-sm font-semibold text-white truncate">{rel.name}</div>
                          <div className="font-mono-tabular text-xs text-[#94A3B8]">
                            {rel.relationTitle ? `${rel.relationTitle} (${rel.role})` : rel.role} · {rel.species}
                            {rel.gender ? ` · ${getGenderLabel(rel.gender)}` : ''}
                            {rel.custody&&rel.age!==undefined&&rel.age<18&&<span className="block text-[#B5DDE8]">{custodyPlans[rel.custody.plan].label} · {custodyPlans[rel.custody.plan].support} cr/year care/support</span>}
                            {isDeceased
                              ? ` · Deceased${rel.deceasedYear ? ` (${formatGalacticYear(rel.deceasedYear)})` : ''}`
                              : typeof rel.age === 'number'
                                ? ` · Age ${rel.age}`
                                : ''}
                            {rel.occupation ? ` · ${rel.occupation}` : ''}
                            {isChild && rel.birthHomeworld ? ` · Born on ${rel.birthHomeworld}` : ''}
                            {isChild && childLocationName
                              ? ` · Residing: ${childLocationName}${isRelocated?' (Relocated)':rel.birthPlanetId&&rel.currentPlanetId===rel.birthPlanetId?' (Birthplace)':''}`
                              : ''}
                            {!isDeceased ? ` · Affinity ${rel.affinity}/100` : ''}
                            {isChild && (rel.mentorshipPoints ?? 0) > 0
                              ? ` · Mentored ×${rel.mentorshipPoints}`
                              : ''}
                            {rel.isTwin ? (
                              <span className="text-[#E0A43E]"> · Twin</span>
                            ) : null}
                            {rel.forceSensitive ? (
                              <span className="text-[#4EA8DE]"> · Force-Attuned</span>
                            ) : null}
                            {isThisSpouse ? (
                              <span className="text-[#F6C86E]">
                                {' '}
                                · {deepLifeState.prenupSigned ? 'Prenup (10%)' : 'Joint Assets (35%)'}
                              </span>
                            ) : null}
                            {activeRoommate?.id === rel.id ? (
                              <span className="text-[#4EBA87]"> · Roommate</span>
                            ) : null}
                          </div>
                          {state.sandboxRules?.challenge == null && (
                            <div className="text-xs text-[#DFC2CA] pt-1">
                              {temperament(rel)}
                              {ownInterest && <p data-testid={'child-own-interest-'+rel.id} className="text-[#93D5FF]">Own interest: {ownInterest.focus}{ownInterest.previous && ownInterest.previous !== ownInterest.focus ? ` (previously ${ownInterest.previous})` : ''}. This is their interest, not a credential or career promise.</p>}
                              {friend && history.friendship && <span> · {history.friendship === 'close' ? 'Close with ' : 'At odds with '}{friend.name}</span>}
                              {history.estranged && <p>Estranged · Choose Deep Talk to reopen personal mail.</p>}
                              {history.tuition && <p>Recommendation ready · Up to 500 cr off your next paid program.</p>}
                              {history.moments.length > 0 && <details>
                                <summary className="cursor-pointer py-2 font-semibold">Shared memories ({history.moments.length})</summary>
                                <ol className="space-y-2 border-l pl-3 border-[#815262] leading-relaxed">
                                  {history.moments.map((m,i) => <li key={i}><strong>Age {m.age}</strong> · {m.text}</li>)}
                                </ol>
                              </details>}
                            </div>
                          )}
                          {rel.loreBio && (
                            <p className="text-xs text-[#8FA0B5] leading-snug pt-0.5">
                              {rel.loreBio}
                              {isDeceased && rel.causeOfDeath ? ` · ${rel.causeOfDeath}` : ''}
                            </p>
                          )}
                          {!isDeceased && (() => {
                            const milestone = computeRelationshipMilestoneInfo(rel);
                            return (
                              <div className="pt-1 max-w-md space-y-1">
                                <div className="flex items-center justify-between gap-2 font-mono-tabular text-[10px] text-[#94A3B8]">
                                  <span className="text-[#CBD5E1] font-semibold">
                                    Bond: {milestone.stageLabel} ({milestone.currentAffinity}/100)
                                  </span>
                                  {milestone.milestoneHint && (
                                    <span className="truncate text-[#8FA0B5]">{milestone.milestoneHint}</span>
                                  )}
                                </div>
                                <div className="h-1.5 rounded-full bg-[#182230] overflow-hidden">
                                  <div
                                    className="h-full bg-[#4EA8DE] transition-all"
                                    style={{ width: `${milestone.progressPct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })()}
                        </div>

                        {!isDeceased && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            data-testid={`bond-contact-${rel.id}`}
                            disabled={actionsLocked || Boolean(rel.detained) || (state.age < 3 && !isParent)}
                            onClick={() => onBondRelationship(rel.id)}
                            className="min-h-[44px] px-3 rounded-lg border border-[#2C3A4F] bg-[#161F2B] text-xs font-medium text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                          >
                            {isRemoteContact(state,rel) ? 'HoloNet Call' : 'Spend Time'} · {actionCostLabel(state,1,0)}
                          </button>

                          {isParent && onCommitExpansionState && (
                            <button
                              type="button"
                              data-testid={`parent-seek-advice-${rel.id}`}
                              disabled={actionsLocked || advisedThisYear}
                              onClick={() =>
                                runExpansion(
                                  interactWithRelationship(state, rel.id, 'seek_advice'),
                                  'train'
                                )
                              }
                              className="min-h-[44px] px-3 rounded-lg border border-[#284863] bg-[#0E1B28] text-xs font-semibold text-[#9ED8FF] hover:border-[#4EA8DE] disabled:opacity-40 whitespace-nowrap"
                            >
                              {advisedThisYear ? 'Advised This Year' : 'Seek Advice'}
                            </button>
                          )}

                          {canCourt && (
                            <button
                              type="button"
                              disabled={actionsLocked}
                              onClick={() => onCourtCompanion(rel.id)}
                              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-[#3B2E42] bg-[#1D1624] text-xs font-semibold text-[#F0C6E8] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                            >
                              <Heart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Begin Romance · {actionCostLabel(state,1,0)}</span>
                            </button>
                          )}

                          {!romanceUnavailable && isPartnerOrSpouse && state.age >= MIN_PARENT_AGE && (
                            <button
                              type="button"
                              data-testid={`have-child-btn-${rel.id}`}
                              disabled={!canHaveChild}
                              title={birthQuota?.profile.note}
                              onClick={() => onHaveChild(rel.id)}
                              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-[#2D4539] bg-[#13221C] text-xs font-semibold text-[#7CE0B0] hover:border-[#4EBA87] disabled:opacity-40 whitespace-nowrap font-mono-tabular"
                            >
                              <Baby className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                {isRemoteContact(state, rel)
                                  ? 'Have Child · meet first'
                                  : birthQuota && birthQuota.maxBirthsPerYear <= 0
                                    ? 'Adopt Foundling Only'
                                    : birthQuota && birthQuota.remaining <= 0
                                      ? `Birth Limit (${birthQuota.birthsUsed}/${birthQuota.maxBirthsPerYear} this yr)`
                                      : birthQuota && birthQuota.maxBirthsPerYear > 1 && birthQuota.birthsUsed > 0
                                        ? `Have Child (${birthQuota.birthsUsed}/${birthQuota.maxBirthsPerYear} this yr)`
                                        : 'Have Child'}
                              </span>
                            </button>
                          )}

                          {isChild && !isDeceased && !confirmingSwitch && (
                            <button
                              type="button"
                              data-testid={`play-child-life-${rel.id}`}
                              disabled={
                                Boolean(state.pendingEventId) ||
                                Boolean(state.pendingTransitionId) ||
                                Boolean(state.pendingCareerMilestoneId)
                              }
                              onClick={() => setConfirmSwitchChildId(rel.id)}
                              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-40 whitespace-nowrap"
                            >
                              <span>Play as Child</span>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        )}
                      </div>

                      {/* Dynasty Heir Focused Mentorship & Explicit Relocation Controls */}
                      {isChild && !isDeceased && onCommitExpansionState && (
                        <div
                          data-testid={`heir-controls-${rel.id}`}
                          className="rounded-lg border border-[#223042] bg-[#0D131B] p-2.5 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              data-testid={`mentor-heir-combat-${rel.id}`}
                              disabled={actionsLocked || !!mentorLock} title={mentorLock||undefined}
                              onClick={() =>
                                runExpansion(
                                  mentorDynastyChild(state, rel.id, 'combat', catalog),
                                  'train'
                                )
                              }
                              className="min-h-[40px] px-2.5 rounded-md border border-[#2C3A4F] bg-[#131C28] text-[11px] font-semibold text-[#E2E8F0] hover:border-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                            >
                              {mentoredThisYear ? 'Mentored This Year' : 'Combat Drills (+4 CMB)'}
                            </button>
                            <button
                              type="button"
                              data-testid={`mentor-heir-diplomacy-${rel.id}`}
                              disabled={actionsLocked || !!mentorLock} title={mentorLock||undefined}
                              onClick={() =>
                                runExpansion(
                                  mentorDynastyChild(state, rel.id, 'diplomacy', catalog),
                                  'train'
                                )
                              }
                              className="min-h-[40px] px-2.5 rounded-md border border-[#2C3A4F] bg-[#131C28] text-[11px] font-semibold text-[#E2E8F0] hover:border-[#4EA8DE] disabled:opacity-40 whitespace-nowrap"
                            >
                              Diplomatic Tutoring (+4 CHA)
                            </button>
                            {(rel.forceSensitive || state.forceSensitive) && (
                              <button
                                type="button"
                                data-testid={`mentor-heir-force-${rel.id}`}
                                disabled={actionsLocked || !!mentorLock} title={mentorLock||undefined}
                                onClick={() =>
                                  runExpansion(
                                    mentorDynastyChild(state, rel.id, 'force', catalog),
                                    'train'
                                  )
                                }
                                className="min-h-[40px] px-2.5 rounded-md border border-[#38BDF8]/45 bg-[#0F2233] text-[11px] font-semibold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40 whitespace-nowrap"
                              >
                                Force Attunement (+5 Force)
                              </button>
                            )}
                          </div>

                          {mentorLock&&<small className="text-xs text-[#94A3B8]">{mentorLock}</small>}
                          {relocation&&!relocation.eligible&&rel.currentPlanetId!==state.currentPlanetId&&<small className="text-xs text-[#94A3B8]">{relocation.reason}</small>}
                          {canRelocateHere && currentPlanet && (
                            <button
                              type="button"
                              data-testid={`relocate-child-${rel.id}`}
                              onClick={() =>
                                runExpansion(
                                  relocateChildToParentPlanet(state,rel.id,catalog,relocation?.signature),
                                  'confirm'
                                )
                              }
                              className="min-h-[40px] px-3 rounded-md border border-[#4EBA87]/50 bg-[#10241C] text-[11px] font-semibold text-[#86EFAC] hover:border-[#4EBA87] whitespace-nowrap"
                            >
                              Bring to {currentPlanet.name} · {relocation?.cost} cr
                            </button>
                          )}
                        </div>
                      )}

                      {isChild && rel.alive !== false && (rel.age ?? 0) >= 18 && (
                        <div
                          className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center gap-1.5"
                          data-testid={`dynasty-roles-${rel.id}`}
                        >
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-[#94A3B8] mr-1">
                            Dynasty Role:
                          </span>
                          {(['fleet_officer', 'business_partner', 'political_aide'] as DynastyChildRole[]).map((role) => {
                            const active = (rel.loreBio ?? '').includes(`[DYNASTY_ROLE:${role}]`);
                            const meta = DYNASTY_ROLE_META[role];
                            return (
                              <button
                                key={role}
                                type="button"
                                data-testid={`appoint-child-${role}-${rel.id}`}
                                title={meta.shortBonus}
                                onClick={() =>
                                  runExpansion(appointAdultChildToDynastyRole(state, rel.id, role), 'confirm')
                                }
                                className={`min-h-[34px] px-2.5 rounded-md border text-[11px] font-semibold whitespace-nowrap transition-colors ${
                                  active
                                    ? 'border-[#4EBA87] bg-[#10241C] text-[#86EFAC]'
                                    : 'border-[#2C3A4F] bg-[#131C28] text-[#CBD5E1] hover:border-[#E0A43E]'
                                }`}
                              >
                                {active ? `Active: ${meta.label}` : meta.label}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {onCommitExpansionState && (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-1.5">
                            {deepActions.map((act) => {
                              const offer = relationshipOffer(state,rel,act.id);
                              const isFormalDivorce = act.id === 'breakup' && isThisSpouse;
                              const divorceQuote=isFormalDivorce?divorceRecoveryQuote(state,rel.id):undefined;
                              return (
                                <button
                                  key={act.id}
                                  type="button"
                                  data-testid={
                                    isFormalDivorce
                                      ? `friend-divorce-${rel.id}`
                                      : `rel-action-${act.id}-${rel.id}`
                                  }
                                  disabled={
                                    isFormalDivorce
                                      ? !divorceQuote||!!divorceQuote.lock
                                      : !!offer.lock
                                  }
                                  onClick={() => {
                                    if (isFormalDivorce) {
                                      const latest=latestStateRef.current;if(!latest||!divorceQuote)return;
                                      const res = divorceSpouse(latest,rel.id,divorceQuote.signature);
                                      runExpansion(
                                        { state: res.state, success: res.ok, message: res.message },
                                        'defect'
                                      );
                                      setOpenWeddingRelId(null);
                                      return;
                                    }
                                    runExpansion(
                                      interactWithRelationship(state, rel.id, act.id),
                                      act.id === 'argue' || act.id === 'breakup'
                                        ? 'defect'
                                        : act.id === 'ask_loan' || act.id === 'gift'
                                          ? 'credits'
                                          : 'heal'
                                    );
                                  }}
                                  className={`min-h-[36px] rounded-lg px-2.5 text-[11px] font-semibold border disabled:opacity-40 ${
                                    act.id === 'argue' || act.id === 'breakup'
                                      ? 'border-[#5A2D35] bg-[#221316] text-[#F4A6A6]'
                                      : 'border-[#253142] bg-[#0D131B] text-[#CBD5E1] hover:border-[#E0A43E]'
                                  }`}
                                >
                                  {act.label}{divorceQuote ? ' · '+divorceQuote.cost.toLocaleString()+' cr settlement'+(divorceQuote.lock?' · '+divorceQuote.lock:'') : ' · ' + offer.label}
                                </button>
                              );
                            })}

                            {!isDeceased && relationshipOffer(state,rel,'gift').lock && (
                              <FreeAlternative state={state} action="keepsake" person={rel} run={runExpansion}/>
                            )}
                            {/* Roommate, Planetary Date & Unified Marriage / Wedding Actions (Adult 18+) */}
                            {state.age >= 18 && !isDeceased && !isChild && !isParent && (
                              <>
                                <button
                                  type="button"
                                  data-testid={`toggle-roommate-${rel.id}`}
                                  disabled={!state.alive || Boolean(state.prison)}
                                  onClick={() =>
                                    runFamilyAction(toggleRoommate(state, rel.id, catalog), 'confirm')
                                  }
                                  className={`min-h-[36px] rounded-lg px-2.5 text-[11px] font-semibold border disabled:opacity-40 whitespace-nowrap ${
                                    activeRoommate?.id === rel.id
                                      ? 'border-[#4EBA87]/60 bg-[#10241C] text-[#86EFAC]'
                                      : 'border-[#284863] bg-[#0E1B28] text-[#9ED8FF] hover:border-[#4EA8DE]'
                                  }`}
                                >
                                  {activeRoommate?.id === rel.id
                                    ? 'End Roommate'
                                    : 'Invite Roommate'}
                                </button>

                                {!romanceUnavailable && (
                                  <button
                                    type="button"
                                    data-testid={`planet-date-${rel.id}`}
                                    disabled={
                                      !state.alive ||
                                      Boolean(state.prison) ||
                                      Boolean(physicalMeetingLock(state,rel)) ||
                                      dailyLifeState.lastDateYear === state.currentYear ||
                                      state.credits < livingAlmanac.dateSpot.cost
                                    }
                                    onClick={() =>
                                      runExpansion(goOnPlanetaryDate(state, rel.id, catalog), 'heal')
                                    }
                                    className="min-h-[36px] rounded-lg px-2.5 text-[11px] font-semibold border border-[#3B2E42] bg-[#1B1422] text-[#F0C6E8] hover:border-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                                  >
                                    {dailyLifeState.lastDateYear === state.currentYear
                                      ? 'Date Done This Year'
                                      : isRemoteContact(state,rel) ? 'Date · meet on the same world first' : `Date: ${livingAlmanac.dateSpot.title} (${livingAlmanac.dateSpot.cost} cr)`}
                                  </button>
                                )}

                                {!romanceUnavailable && (isThisSpouse || !isMarriedToSomeoneElse) && (
                                  <button
                                    type="button"
                                    data-testid={`open-wedding-planner-${rel.id}`}
                                    disabled={!state.alive || Boolean(state.prison) || isRemoteContact(state,rel)}
                                    title={physicalMeetingLock(state,rel)}
                                    onClick={() =>
                                      setOpenWeddingRelId((prev) => (prev === rel.id ? null : rel.id))
                                    }
                                    className="min-h-[36px] rounded-lg px-2.5 text-[11px] font-semibold border border-[#E0A43E]/55 bg-[#1F180D] text-[#F6C86E] hover:border-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                                  >
                                    {openWeddingRelId === rel.id
                                      ? 'Close Marriage Options'
                                      : isThisSpouse
                                        ? 'Renew Vows'
                                        : 'Propose / Marry'}
                                  </button>
                                )}
                              </>
                            )}
                          </div>

                          {/* Expandable Unified Marriage Proposal & Cultural Wedding Planner */}
                          {state.age >= 18 &&
                            !isDeceased &&
                            !romanceUnavailable && !isRemoteContact(state,rel) &&
                            (isThisSpouse || !isMarriedToSomeoneElse) &&
                            openWeddingRelId === rel.id && (
                              <div
                                data-testid={`wedding-planner-${rel.id}`}
                                className="rounded-xl border border-[#E0A43E]/40 bg-[#15130E] p-3 space-y-3"
                              >
                                {!isThisSpouse && (
                                  <div className="space-y-2 pb-2.5 border-b border-[#E0A43E]/20">
                                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                                      <div className="text-xs font-bold text-white">
                                        Formal Proposal &amp; Vows (55+ Bond)
                                      </div>
                                      <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                                        Bond {rel.affinity}/100
                                      </span>
                                    </div>
                                    <label className="inline-flex items-center gap-2 text-[11px] text-[#CBD5E1] cursor-pointer">
                                      <input
                                        type="checkbox"
                                        data-testid={`friend-prenup-checkbox-${rel.id}`}
                                        checked={friendPrenupChecked}
                                        onChange={(e) => setFriendPrenupChecked(e.target.checked)}
                                        className="w-4 h-4 accent-[#D98A2B]"
                                      />
                                      <span>
                                        Register Galactic Asset Prenup (+250 cr, caps divorce settlement at 10%)
                                      </span>
                                    </label>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <button
                                        type="button"
                                        data-testid={`friend-propose-vows-${rel.id}`}
                                        disabled={
                                          !state.alive ||
                                          Boolean(state.prison) ||
                                          rel.affinity < 55 ||
                                          state.credits < (friendPrenupChecked ? 650 : 400)
                                        }
                                        onClick={() => {
                                          const res = proposeWithVows(
                                            state,
                                            rel.id,
                                            friendPrenupChecked
                                          );
                                          runExpansion(
                                            { state: res.state, success: res.ok, message: res.message },
                                            'victory'
                                          );
                                          if (res.ok) setOpenWeddingRelId(null);
                                        }}
                                        className="min-h-[44px] px-3.5 rounded-lg bg-[#D98A2B] text-[#090B0E] text-xs font-bold disabled:opacity-40 whitespace-nowrap"
                                      >
                                        {rel.affinity < 55
                                          ? `Need 55+ Bond (${rel.affinity}%)`
                                          : `Propose & Marry (${friendPrenupChecked ? '650' : '400'} cr)`}
                                      </button>
                                    </div>
                                  </div>
                                )}

                                <div className="space-y-2">
                                  <div>
                                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                                      <div className="text-xs font-bold text-[#F6C86E]">
                                        {livingAlmanac.weddingTradition.name} on {livingAlmanac.planetName}
                                      </div>
                                      {!isThisSpouse && rel.affinity < 75 && (
                                        <span className="font-mono-tabular text-[10px] text-[#94A3B8]">
                                          Requires 75+ Bond ({rel.affinity}%)
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-[#D5E0EC] italic mt-0.5">
                                      &ldquo;{livingAlmanac.weddingTradition.vowSnippet}&rdquo;
                                    </p>
                                    <p className="text-[11px] text-[#94A3B8] mt-0.5">
                                      {livingAlmanac.weddingTradition.description}
                                    </p>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    {WEDDING_STYLE_OPTIONS.map((style) => (
                                      <button
                                        key={style.id}
                                        type="button"
                                        data-testid={`host-wedding-${style.id}`}
                                        disabled={
                                          !state.alive ||
                                          Boolean(state.prison) ||
                                          (!isThisSpouse && rel.affinity < 75) ||
                                          state.credits < style.cost
                                        }
                                        onClick={() => {
                                          const res = hostCulturalWedding(
                                            state,
                                            rel.id,
                                            style.id,
                                            catalog
                                          );
                                          runExpansion(res, 'victory');
                                          if (res.success) setOpenWeddingRelId(null);
                                        }}
                                        className="min-h-[44px] rounded-lg border border-[#3B3322] bg-[#1C1810] p-2.5 text-left hover:border-[#E0A43E] disabled:opacity-40 transition-colors"
                                      >
                                        <div className="flex items-baseline justify-between gap-2">
                                          <span className="text-xs font-semibold text-white">
                                            {style.name}
                                          </span>
                                          <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                                            {style.cost.toLocaleString()} cr
                                          </span>
                                        </div>
                                        <p className="text-[10px] text-[#9FB0C3] mt-0.5 leading-snug">
                                          +{style.moraleDelta} Morale · +{style.repDelta} Rep
                                        </p>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            )}
                        </div>
                      )}

                      {isChild && confirmingSwitch && (
                        <div
                          data-testid={`confirm-switch-panel-${rel.id}`}
                          className="rounded-xl border border-[#E0A43E]/45 bg-[#171E28] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <p className="text-xs text-[#D5E0EC] leading-relaxed">
                            Pass the datapad to <strong className="text-white">{rel.name}</strong> (Age{' '}
                            {rel.age ?? 0}{rel.birthHomeworld ? `, Born on ${rel.birthHomeworld}` : ''}) now with a{' '}
                            <span className="font-mono-tabular text-[#E0A43E]">
                              {liveInheritance.creditsShare.toLocaleString()} cr
                            </span>{' '}
                            family endowment? You will keep {state.name} as a living Parent.
                          </p>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmSwitchChildId(null)}
                              className="min-h-[38px] px-3 rounded-lg border border-[#2C3A4F] bg-[#111720] text-xs font-medium text-[#CBD5E1] hover:text-white whitespace-nowrap"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              data-testid={`confirm-play-child-${rel.id}`}
                              onClick={() => {
                                setConfirmSwitchChildId(null);
                                onContinueAsChild(rel.id);
                              }}
                              className="min-h-[38px] px-3.5 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] whitespace-nowrap"
                            >
                              Confirm Switch
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </CollapsibleSection>
      )}
    </>
  );
}
