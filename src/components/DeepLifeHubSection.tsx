import { getBankruptcyQuote } from '../engine/personal/finances';
import { divorceSettlementQuote } from '../engine/familyRealism';
import { actionCostLabel } from '../engine/actionCostLabel';
import React, { useMemo, useState } from 'react';
import {
  Award,
  Brain,
  FileText,
  Flame,
  Heart,
  HeartPulse,
  Languages,
  Moon,
  Scale,
  ShieldCheck,
  Shirt,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  CharacterState,
  ChildUpbringingRecord,
  GameCatalog,
  WillDirectiveId,
} from '../engine/types';
import {
  WEDDING_STYLE_OPTIONS,
  attendRehabForVice,
  careForAgingParentOrSibling,
  divorceSpouse,
  ensureDailyLifeState,
  ensureDeepLifeState,
  equipEpithet,
  evaluateUnlockedEpithets,
  fileGalacticBankruptcy,
  getActiveLivingSpouse,
  getAnnualInsurancePremiumTotal,
  getBodyModOrTattoo,
  getDeepLifeCatalog,
  getEffectiveLanguagesInfo,
  getEpithetById,
  getPlanetaryLivingAlmanac,
  getSpeciesHeritageProfile,
  guideChildUpbringing,
  hasProtocolDroidTranslator,
  hostCulturalWedding,
  indulgeVice,
  isAdultCompanion,
  isKinIneligibleForRomance,
  isLivingSpouseRelationship,
  performAdultActivity,
  performSpeciesHeritageAction,
  proposeWithVows,
  selectOrBuyWardrobeStyle,
  studyGalacticLanguage,
  takeMentalWellnessAction,
  toggleInsurancePlan,
  toggleMatureContentMode,
  togglePortraitScarsVisibility,
  treatActiveIllness,
  updateWillDirective,
} from '../engine/engine';
import { CollapsibleSection } from './CollapsibleSection';
import { playDatapadTone } from '../engine/sound';

interface DeepLifeHubSectionProps {
  view: 'living' | 'home' | 'health' | 'family' | 'daily';
  state: CharacterState;
  catalog?: GameCatalog;
  onCommitState: (next: CharacterState, toastMsg?: string) => void;
  onOpenFeatsModal?: () => void;
}

const CHILD_FOCUS_OPTIONS: Array<{
  id: ChildUpbringingRecord['focus'];
  label: string;
  cost: number;
}> = [
  { id: 'academy', label: 'Academy', cost: 420 },
  { id: 'trade', label: 'Spacer Trade', cost: 220 },
  { id: 'force_watch', label: 'Force Watch', cost: 150 },
  { id: 'compassion', label: 'Diplomacy', cost: 120 },
  { id: 'martial', label: 'Defense', cost: 260 },
];

export const DeepLifeHubSection: React.FC<DeepLifeHubSectionProps> = ({
  state,
  view,
  catalog: gameCatalog,
  onCommitState,
  onOpenFeatsModal,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeIdentityTab, setActiveIdentityTab] = useState<
    'heritage' | 'languages' | 'wardrobe' | 'epithets'
  >('heritage');
  const [activeAdultTab, setActiveAdultTab] = useState<'nightlife' | 'ink' | 'will'>('nightlife');
  const [prenupChecked, setPrenupChecked] = useState(true);
  const [openCeremonyPartnerId, setOpenCeremonyPartnerId] = useState<string | null>(null);

  const catalog = useMemo(() => getDeepLifeCatalog(), []);
  const dl = useMemo(() => ensureDeepLifeState(state), [state]);
  const dailyLife = useMemo(() => ensureDailyLifeState(state), [state]);
  const livingAlmanac = useMemo(
    () => getPlanetaryLivingAlmanac(state, gameCatalog),
    [state, gameCatalog]
  );
  const heritage = useMemo(() => getSpeciesHeritageProfile(state.speciesId), [state.speciesId]);
  const langInfo = useMemo(() => getEffectiveLanguagesInfo(state), [state]);
  const hasProtocolDroid = useMemo(() => hasProtocolDroidTranslator(state), [state]);
  const isChild = state.age < 18;
  const unlockedEpithets = useMemo(() => evaluateUnlockedEpithets(state), [state]);
  const equippedEpithet = useMemo(
    () => (isChild ? null : getEpithetById(dl.equippedEpithetId)),
    [isChild, dl.equippedEpithetId]
  );
  const annualPremium = useMemo(() => getAnnualInsurancePremiumTotal(state), [state]);

  const spouse = useMemo(() => getActiveLivingSpouse(state), [state]);
  const courtingPartners = useMemo(
    () =>
      state.relationships
        .filter(
          (r) =>
            r.alive !== false &&
            isAdultCompanion(r) && !isKinIneligibleForRomance(r) &&
            !isLivingSpouseRelationship(r)
        )
        .sort((a, b) => {
          const aPartner = a.role === 'Partner' ? 1 : 0;
          const bPartner = b.role === 'Partner' ? 1 : 0;
          if (aPartner !== bPartner) return bPartner - aPartner;
          return b.affinity - a.affinity;
        }),
    [state.relationships]
  );
  const livingChildren = useMemo(
    () =>
      state.relationships.filter(
        (r) => r.alive !== false && (r.isChild || /\b(child|son|daughter|heir)\b/i.test(r.role))
      ),
    [state.relationships]
  );
  const agingParents = useMemo(
    () =>
      state.relationships.filter(
        (r) => r.alive !== false && /\b(parent|mother|father|guardian)\b/i.test(r.role)
      ),
    [state.relationships]
  );
  const livingSiblings = useMemo(
    () =>
      state.relationships.filter(
        (r) => r.alive !== false && /\b(sibling|brother|sister)\b/i.test(r.role)
      ),
    [state.relationships]
  );

  const bankruptcyQuote = useMemo(() => getBankruptcyQuote(state), [state]);
  const totalDebt = useMemo(
    () => (state.debtState?.activeLoans ?? []).reduce((sum, l) => sum + l.principalRemaining, 0),
    [state.debtState]
  );

  const handleActionResult = (res: { state: CharacterState; ok: boolean; message: string }) => {
    setFeedback(res.message);
    if (res.ok) {
      playDatapadTone('confirm');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('hazard');
    }
  };

  const stressTone =
    dl.stress >= 75
      ? 'text-[#F5A3A3]'
      : dl.stress >= 45
        ? 'text-[#F4D18C]'
        : 'text-[#6EE7B7]';
  const stressBarColor =
    dl.stress >= 75 ? '#DC4C4C' : dl.stress >= 45 ? '#D98A2B' : '#34D399';

  const activeVices = Object.values(dl.vices).filter((v) => v.severity > 0);
  const healthMeta = [
    dl.activeIllnesses.length > 0 ? `${dl.activeIllnesses.length} illness` : 'Clear',
    `Stress ${dl.stress}%`,
    dl.activeInsuranceIds.length > 0 ? `${dl.activeInsuranceIds.length} insured` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const identityMeta = isChild
    ? `${langInfo.knownIds.length} tongues`
    : [
        `${langInfo.knownIds.length} tongues`,
        equippedEpithet ? `"${equippedEpithet.title}"` : `${unlockedEpithets.length} titles`,
      ].join(' · ');

  const familyDepthMeta = [
    spouse ? `Married (${dl.prenupSigned ? 'Prenup' : 'Joint'})` : 'Unmarried',
    livingChildren.length > 0 ? `${livingChildren.length} child${livingChildren.length > 1 ? 'ren' : ''}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="space-y-3" data-testid="deep-life-hub">
      {feedback && (
        <div
          role="status"
          className="rounded-lg border border-[#D98A2B]/35 bg-[#171D26] px-3.5 py-2.5 text-xs text-[#F4D18C]"
        >
          {feedback}
        </div>
      )}

      {/* 1. Species Heritage, Languages, Wardrobe & Epithets */}
      {(view === 'home' || view === 'living') && (
      <CollapsibleSection
        id="deep-life-identity"
        title="Heritage, Languages & Style"
        subtitle={`${heritage.title} · ${state.speciesName}`}
        meta={identityMeta}
        icon={<Languages className="w-4 h-4 text-[#6BA8D9]" aria-hidden="true" />}
        defaultOpen={false}
      >
        <div className="p-4 space-y-4">
          {/* Segmented control tabs */}
          <div
            role="tablist"
            aria-label="Identity and culture sections"
            className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
          >
            {(
              [
                { id: 'heritage', label: 'Heritage', icon: Sparkles },
                { id: 'languages', label: `Tongues (${langInfo.knownIds.length})`, icon: Languages },
                { id: 'wardrobe', label: 'Wardrobe', icon: Shirt },
                { id: 'epithets', label: isChild ? 'Titles (18+)' : `Titles (${unlockedEpithets.length})`, icon: Award },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeIdentityTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`identity-tab-${tab.id}`}
                  onClick={() => {
                    playDatapadTone('nav');
                    setActiveIdentityTab(tab.id);
                  }}
                  className={`min-h-[44px] px-2.5 rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                    active
                      ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                      : 'border-white/[0.1] bg-[#0B0F14] text-[#96A3B3] hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {activeIdentityTab === 'heritage' && (
            <div className="space-y-3" data-testid="species-heritage-panel">
              <div className="space-y-1">
                <div className="text-sm font-bold text-[#ECEFF4]">{heritage.title}</div>
                <p className="text-xs text-[#A3B2C5] leading-relaxed">{heritage.summary}</p>
                <div className="text-[11px] font-mono-tabular text-[#6EE7B7]">
                  Passive: {heritage.passiveNote}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {heritage.actions.map((act) => {
                  const readyYear = dl.speciesActionCooldowns[act.id] ?? -999999;
                  const onCooldown = state.currentYear < readyYear;
                  return (
                    <div
                      key={act.id}
                      className="rounded-lg border border-white/[0.08] bg-[#0B0F14] p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-[#ECEFF4]">{act.label}</div>
                        <p className="text-[11px] text-[#96A3B3] leading-relaxed">{act.description}</p>
                        <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                          {actionCostLabel(state, 0, act.cost)} · Cooldown {act.cooldownYears} yr
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={onCooldown || !state.alive}
                        data-testid={`species-action-${act.id}`}
                        onClick={() => handleActionResult(performSpeciesHeritageAction(state, act.id))}
                        className="w-full min-h-[44px] rounded-md border border-[#D98A2B]/50 bg-[#D98A2B]/15 text-xs font-bold text-[#F4D18C] hover:bg-[#D98A2B]/25 disabled:opacity-45"
                      >
                        {onCooldown ? `Ready in ${readyYear - state.currentYear} yr` : act.label}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeIdentityTab === 'languages' && (
            <div className="space-y-3" data-testid="galactic-languages-panel">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A3B2C5]">
                <span>
                  Fluent in <strong className="text-[#ECEFF4] font-mono-tabular">{langInfo.knownIds.length}</strong> /{' '}
                  {catalog.languages.length} tongues
                </span>
                <span className="font-mono-tabular text-[#6EE7B7]">
                  Trade -{langInfo.tradeDiscountPct}% · Parley +{langInfo.diplomacyBonusPct}%
                </span>
              </div>
              {hasProtocolDroid && (
                <div className="text-[11px] text-[#6BA8D9]">
                  Protocol Droid / Automaton Matrix active: automatically translates common galactic trade tongues.
                </div>
              )}
              <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                {catalog.languages.map((lang) => {
                  const fluent = langInfo.knownIds.includes(lang.id);
                  const viaDroid = !fluent && langInfo.protocolTranslatedIds.includes(lang.id);
                  const effectiveCost =
                    state.speciesId === 'human' ? Math.round(lang.studyCost * 0.92) : lang.studyCost;
                  return (
                    <div
                      key={lang.id}
                      className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-bold text-[#ECEFF4]">
                          {lang.name}{' '}
                          <span className="font-normal text-[#8FA0B5]">· {lang.region}</span>
                        </div>
                        <div className="text-[11px] text-[#96A3B3]">{lang.bonusSummary}</div>
                      </div>
                      {fluent ? (
                        <span className="font-mono-tabular text-[11px] font-semibold text-[#6EE7B7] whitespace-nowrap shrink-0">
                          Fluent
                        </span>
                      ) : (
                        <div className="flex items-center gap-2 shrink-0">
                          {viaDroid && (
                            <span className="font-mono-tabular text-[11px] text-[#6BA8D9] whitespace-nowrap">
                              Droid Assisted
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={!state.alive}
                            data-testid={`learn-lang-${lang.id}`}
                            onClick={() => handleActionResult(studyGalacticLanguage(state, lang.id))}
                            className="min-h-[44px] px-3 rounded-md border border-white/[0.14] bg-[#0B0F14] text-xs font-semibold text-[#ECEFF4] hover:border-[#D98A2B] whitespace-nowrap"
                          >
                            Study · {effectiveCost.toLocaleString()} cr
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeIdentityTab === 'wardrobe' && (
            <div className="space-y-3" data-testid="wardrobe-panel">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#A3B2C5]">
                  Attire updates your character portrait immediately across the datapad.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playDatapadTone('nav');
                    const next = togglePortraitScarsVisibility(state);
                    onCommitState(next, next.deepLife?.showScarsOnPortrait ? 'Portrait scars visible.' : 'Portrait scars hidden.');
                  }}
                  className="min-h-[44px] px-3 rounded-md border border-white/[0.12] bg-[#0B0F14] text-xs font-semibold text-[#CBD5E1] whitespace-nowrap"
                >
                  Scars: {dl.showScarsOnPortrait ? 'Shown' : 'Hidden'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {catalog.wardrobeStyles.map((style) => {
                  const owned = dl.ownedWardrobeIds.includes(style.id);
                  const equipped = dl.equippedWardrobeId === style.id;
                  return (
                    <div
                      key={style.id}
                      className={`rounded-lg border p-3 flex flex-col justify-between gap-2 ${
                        equipped
                          ? 'border-[#D98A2B] bg-[#171D26]'
                          : 'border-white/[0.08] bg-[#0B0F14]'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-[#ECEFF4]">{style.name}</div>
                        <p className="text-[11px] text-[#96A3B3]">{style.description}</p>
                        <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                          {owned ? 'Owned' : `${style.cost.toLocaleString()} cr`}
                          {style.charismaBonus > 0 ? ` · +${style.charismaBonus} Charisma` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={equipped || !state.alive}
                        data-testid={`wardrobe-${style.id}`}
                        onClick={() => handleActionResult(selectOrBuyWardrobeStyle(state, style.id))}
                        className="w-full min-h-[44px] rounded-md border border-white/[0.14] bg-[#11151B] text-xs font-semibold text-[#ECEFF4] hover:border-[#D98A2B] disabled:opacity-50"
                      >
                        {equipped ? 'Wearing' : owned ? 'Wear Outfit' : `Tailor · ${style.cost.toLocaleString()} cr`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeIdentityTab === 'epithets' && (
            <div className="space-y-3" data-testid="epithets-panel">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-[#A3B2C5]">
                  {isChild ? (
                    <span>Public titles &amp; epithets unlock upon reaching adulthood (Age 18).</span>
                  ) : (
                    <>
                      Active Title:{' '}
                      <strong className="text-[#F4D18C]">
                        {equippedEpithet ? equippedEpithet.title : 'None equipped'}
                      </strong>
                    </>
                  )}
                </div>
                {onOpenFeatsModal && (
                  <button
                    type="button"
                    onClick={() => {
                      playDatapadTone('nav');
                      onOpenFeatsModal();
                    }}
                    className="min-h-[40px] px-3 rounded-md border border-white/[0.14] bg-[#0B0F14] text-xs font-semibold text-[#6BA8D9] whitespace-nowrap"
                  >
                    View Feats & Scenarios
                  </button>
                )}
              </div>
              <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                {catalog.epithets.map((ep) => {
                  const unlocked = !isChild && unlockedEpithets.includes(ep.id);
                  const equipped = !isChild && dl.equippedEpithetId === ep.id;
                  return (
                    <div
                      key={ep.id}
                      className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className={`text-xs font-bold ${unlocked ? 'text-[#ECEFF4]' : 'text-[#7B8BA0]'}`}>
                          {ep.title}
                        </div>
                        <div className="text-[11px] text-[#96A3B3]">
                          {unlocked ? ep.flavor : `Unlock: ${ep.requirement}`}
                        </div>
                      </div>
                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => handleActionResult(equipEpithet(state, equipped ? null : ep.id))}
                          className={`min-h-[44px] px-3 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 ${
                            equipped
                              ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                              : 'border-white/[0.14] bg-[#0B0F14] text-[#ECEFF4]'
                          }`}
                        >
                          {equipped ? 'Equipped (Clear)' : 'Equip Title'}
                        </button>
                      ) : (
                        <span className="font-mono-tabular text-[11px] text-[#64748B] whitespace-nowrap shrink-0">
                          {isChild ? 'Age 18+' : 'Locked'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </CollapsibleSection>
      )}

      {/* 2. Health, Plagues, Mental Wellness, Vices & Insurance */}
      {(view === 'health' || view === 'living') && (
      <CollapsibleSection
        id="deep-life-wellness"
        title="Health, Stress, Vices & Insurance"
        subtitle="Pathogens, mental wellness, habits, and asset protection"
        meta={healthMeta}
        icon={<HeartPulse className="w-4 h-4 text-[#6EE7B7]" aria-hidden="true" />}
        defaultOpen={dl.activeIllnesses.length > 0 || dl.stress >= 65}
      >
        <div className="p-4 space-y-4" data-testid="wellness-hub-panel">
          {/* Active Illnesses & Plagues */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#ECEFF4]">Pathogens & Conditions</div>
            {dl.activeIllnesses.length === 0 ? (
              <div className="text-xs text-[#8FA0B5]">
                {state.speciesId === 'droid'
                  ? 'Chassis diagnostics nominal — sentient droids are immune to organic plagues.'
                  : 'No active illnesses or galactic pathogens detected.'}
              </div>
            ) : (
              <div className="space-y-2">
                {dl.activeIllnesses.map((ill) => {
                  const def = catalog.illnesses.find((d) => d.id === ill.id);
                  if (!def) return null;
                  const hasMedIns = dl.activeInsuranceIds.includes('medbay_life');
                  const cost = hasMedIns ? Math.round(def.cureCost * 0.35) : def.cureCost;
                  return (
                    <div
                      key={ill.id}
                      className="rounded-lg border border-[#DC4C4C]/40 bg-[#1B1215] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-[#FCA5A5]">
                          {def.name} · {def.severity.toUpperCase()}
                        </div>
                        <p className="text-[11px] text-[#CBD5E1]">{def.description}</p>
                        <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                          -{def.annualHealthPenalty} Health / -{def.annualMoralePenalty} Morale yearly
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleActionResult(treatActiveIllness(state, ill.id))}
                        className="min-h-[44px] px-3.5 rounded-md bg-[#D98A2B] text-[#090B0E] text-xs font-bold whitespace-nowrap shrink-0"
                      >
                        Treat · {cost.toLocaleString()} cr
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Mental Stress & Trauma Recovery */}
          <div className="border-t border-white/[0.07] pt-3 space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-xs font-bold text-[#ECEFF4] inline-flex items-center gap-1.5">
                <Brain className="w-3.5 h-3.5 text-[#6BA8D9]" aria-hidden="true" />
                <span>Mental Stress & Burnout</span>
              </div>
              <span className={`font-mono-tabular text-xs font-bold ${stressTone}`}>
                {dl.stress}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#090F18] overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{ width: `${dl.stress}%`, backgroundColor: stressBarColor }}
              />
            </div>
            {dl.traumaNote && (
              <div className="text-[11px] text-[#F4D18C]">Weight on mind: {dl.traumaNote}</div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {catalog.mentalWellnessActions.map((act) => {
                const usedThisYear = dl.lastWellnessYear === state.currentYear;
                return (
                  <button
                    key={act.id}
                    type="button"
                    disabled={usedThisYear || !state.alive}
                    data-testid={`wellness-${act.id}`}
                    onClick={() => handleActionResult(takeMentalWellnessAction(state, act.id))}
                    className="min-h-[48px] text-left rounded-lg border border-white/[0.1] bg-[#0B0F14] px-3 py-2 hover:border-[#6EE7B7]/60 disabled:opacity-45"
                  >
                    <div className="text-xs font-bold text-[#ECEFF4]">{act.label}</div>
                    <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                      {actionCostLabel(state, 0, act.cost)} · Stress {act.stressDelta}% · Morale +{act.moraleDelta}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Vices & Rehabilitation (18+) */}
          <div className="border-t border-white/[0.07] pt-3 space-y-2.5">
            <div className="text-xs font-bold text-[#ECEFF4]">Cantina Vices &amp; Recovery (18+)</div>
            {isChild ? (
              <div className="text-xs text-[#8FA0B5]">
                Cantina drinks, spice, and high-stakes vices unlock at Age 18.
              </div>
            ) : (
              <>
                {activeVices.length > 0 && (
                  <div className="space-y-2">
                    {activeVices.map((av) => {
                      const def = catalog.vices.find((v) => v.id === av.id);
                      if (!def) return null;
                      const rehabCost = dl.activeInsuranceIds.includes('medbay_life')
                        ? Math.round(def.rehabCost * 0.5)
                        : def.rehabCost;
                      return (
                        <div
                          key={av.id}
                          className="rounded-lg border border-[#D98A2B]/35 bg-[#171512] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div>
                            <div className="text-xs font-bold text-[#F4D18C]">
                              {def.name} · Dependence {av.severity}%
                            </div>
                            <div className="text-[11px] text-[#96A3B3]">{def.rehabLabel}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleActionResult(attendRehabForVice(state, av.id))}
                            className="min-h-[44px] px-3 rounded-md bg-[#6EE7B7] text-[#090B0E] text-xs font-bold whitespace-nowrap shrink-0"
                          >
                            Enter Rehab · {rehabCost.toLocaleString()} cr
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {catalog.vices.map((vice) => (
                    <button
                      key={vice.id}
                      type="button"
                      disabled={!state.alive}
                      onClick={() => handleActionResult(indulgeVice(state, vice.id))}
                      className="min-h-[46px] text-left rounded-lg border border-white/[0.08] bg-[#0B0F14] px-3 py-2 hover:border-[#D98A2B]/50"
                    >
                      <div className="text-xs font-semibold text-[#CBD5E1]">{vice.name}</div>
                      <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                        {vice.costPerUse} cr · Stress -{vice.stressRelief}% · Health risk -{vice.healthRisk}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Insurance Plans & Galactic Bankruptcy */}
          <div className="border-t border-white/[0.07] pt-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#ECEFF4] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#D98A2B]" aria-hidden="true" />
                <span>Insurance & Debt Protection</span>
              </div>
              <span className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                Annual premiums: {annualPremium.toLocaleString()} cr/yr
              </span>
            </div>
            <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
              {catalog.insurancePlans.map((plan) => {
                const active = dl.activeInsuranceIds.includes(plan.id);
                return (
                  <div
                    key={plan.id}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold text-[#ECEFF4]">
                        {plan.name}{' '}
                        <span className="font-mono-tabular font-normal text-[#8FA0B5]">
                          · {plan.annualPremium.toLocaleString()} cr/yr
                        </span>
                      </div>
                      <div className="text-[11px] text-[#96A3B3]">{plan.coverageSummary}</div>
                    </div>
                    <button
                      type="button"
                      disabled={!state.alive}
                      data-testid={`insurance-${plan.id}`}
                      onClick={() => handleActionResult(toggleInsurancePlan(state, plan.id))}
                      className={`min-h-[44px] px-3.5 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-[#6EE7B7]/50 bg-[#6EE7B7]/15 text-[#6EE7B7]'
                          : 'border-white/[0.14] bg-[#0B0F14] text-[#ECEFF4]'
                      }`}
                    >
                      {active ? 'Covered (Cancel)' : 'Enroll'}
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0B0F14] p-3">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-[#ECEFF4] inline-flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-[#F4D18C]" aria-hidden="true" />
                  <span>Galactic Bankruptcy Restructuring (18+)</span>
                </div>
                <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                  {isChild
                    ? 'Available once you reach Age 18.'
                    : `Active Loans: ${totalDebt.toLocaleString()} cr · Filings: ${dl.bankruptciesFiled}`}
                  {!isChild && <div className="text-[11px] text-[#96A3B3]">{bankruptcyQuote.reason ?? `0 AP · Pay ${bankruptcyQuote.cashContribution.toLocaleString()} cr · Discharge ${bankruptcyQuote.forgiven.toLocaleString()} cr · Remaining cash ${bankruptcyQuote.closingCredits.toLocaleString()} cr · −4 Charisma · +5 Morale · 5-year cooldown`}</div>}
                </div>
              </div>
              <button
                type="button"
                disabled={!bankruptcyQuote.allowed}
                onClick={() => handleActionResult(fileGalacticBankruptcy(state))}
                className="min-h-[44px] px-3.5 rounded-md border border-[#DC4C4C]/45 bg-[#231215] text-xs font-bold text-[#FCA5A5] disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                {isChild ? 'Age 18+' : 'File Restructuring'}
              </button>
            </div>
          </div>
        </div>
      </CollapsibleSection>
      )}

      {/* 3. Deep Romance, Parenting & Extended Kin */}
      {view === 'family' && (
      <CollapsibleSection
        id="deep-life-family"
        title="Marriage, Parenting & Kin"
        subtitle="Vows, prenups, divorce, child upbringing, and aging parents"
        meta={familyDepthMeta}
        icon={<Heart className="w-4 h-4 text-[#F472B6]" aria-hidden="true" />}
        defaultOpen={false}
      >
        <div className="p-4 space-y-4" data-testid="deep-family-panel">
          {/* Marriage / Proposal / Cultural Wedding / Divorce (18+) */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-[#ECEFF4]">Marriage &amp; Domestic Contracts (18+)</div>
            {isChild ? (
              <div className="text-xs text-[#8FA0B5]">
                Marriage proposals, prenups, and domestic contracts unlock at Age 18.
              </div>
            ) : spouse ? (
              <div
                data-testid="deep-marriage-spouse-card"
                className="rounded-lg border border-white/[0.1] bg-[#0B0F14] p-3 space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-[#ECEFF4]">
                      Spouse: {spouse.name}{' '}
                      <span className="font-mono-tabular font-normal text-[#8FA0B5]">
                        · Bond {spouse.affinity}% · {dl.prenupSigned ? 'Prenup Protected (10%)' : 'Joint Assets (35%)'}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#96A3B3]">
                      {dailyLife.weddingHistory.length > 0
                        ? `Last ceremony: ${dailyLife.weddingHistory[dailyLife.weddingHistory.length - 1].traditionName} on ${dailyLife.weddingHistory[dailyLife.weddingHistory.length - 1].planetName}.`
                        : 'Renew vows under local planetary traditions or file for formal divorce.'}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      data-testid="deep-marriage-renew-toggle"
                      disabled={!state.alive || Boolean(state.prison)}
                      onClick={() =>
                        setOpenCeremonyPartnerId((prev) => (prev === spouse.id ? null : spouse.id))
                      }
                      className="min-h-[44px] px-3 rounded-md border border-[#E0A43E]/55 bg-[#1F180D] text-xs font-semibold text-[#F6C86E] disabled:opacity-45 whitespace-nowrap"
                    >
                      {openCeremonyPartnerId === spouse.id ? 'Close Ceremony' : 'Renew Vows'}
                    </button>
                    <button
                      type="button"
                      data-testid="deep-marriage-divorce-btn"
                      disabled={!state.alive}
                      onClick={() => {
                        setOpenCeremonyPartnerId(null);
                        handleActionResult(divorceSpouse(state, spouse.id));
                      }}
                      className="min-h-[44px] px-3 rounded-md border border-[#DC4C4C]/45 bg-[#231215] text-xs font-semibold text-[#FCA5A5] disabled:opacity-45 whitespace-nowrap"
                    >
                      Divorce · {divorceSettlementQuote(state).toLocaleString()} cr
                    </button>
                  </div>
                </div>

                {openCeremonyPartnerId === spouse.id && (
                  <div
                    data-testid="deep-marriage-ceremony-panel"
                    className="rounded-lg border border-[#E0A43E]/35 bg-[#15130E] p-3 space-y-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#F6C86E]">
                        {livingAlmanac.weddingTradition.name} on {livingAlmanac.planetName}
                      </div>
                      <p className="text-[11px] text-[#D5E0EC] italic mt-0.5">
                        &ldquo;{livingAlmanac.weddingTradition.vowSnippet}&rdquo;
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {WEDDING_STYLE_OPTIONS.map((style) => (
                        <button
                          key={style.id}
                          type="button"
                          data-testid={`deep-host-wedding-${style.id}`}
                          disabled={!state.alive || Boolean(state.prison) || state.credits < style.cost}
                          onClick={() => {
                            const res = hostCulturalWedding(state, spouse.id, style.id, gameCatalog);
                            handleActionResult({ state: res.state, ok: res.success, message: res.message });
                            if (res.success) setOpenCeremonyPartnerId(null);
                          }}
                          className="min-h-[44px] rounded-md border border-[#3B3322] bg-[#1C1810] p-2.5 text-left hover:border-[#E0A43E] disabled:opacity-40"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-semibold text-white">{style.name}</span>
                            <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                              {style.cost.toLocaleString()} cr
                            </span>
                          </div>
                          <div className="text-[10px] text-[#9FB0C3] mt-0.5">
                            +{style.moraleDelta} Morale · +{style.repDelta} Rep
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : courtingPartners.length > 0 ? (
              <div className="space-y-2">
                <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="deep-marriage-prenup-checkbox"
                    checked={prenupChecked}
                    onChange={(e) => setPrenupChecked(e.target.checked)}
                    className="w-4 h-4 accent-[#D98A2B]"
                  />
                  <span>Register Galactic Asset Prenuptial Agreement (+250 cr, caps settlement at 10%)</span>
                </label>
                {courtingPartners.map((partner) => {
                  const ringCost = prenupChecked ? 650 : 400;
                  const meetsBond = partner.affinity >= 55;
                  const meetsCredits = state.credits >= ringCost;
                  const canCulturalWedding = partner.affinity >= 75;
                  return (
                    <div
                      key={partner.id}
                      data-testid={`deep-marriage-candidate-${partner.id}`}
                      className="rounded-lg border border-white/[0.08] bg-[#0B0F14] p-3 space-y-2"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-[#ECEFF4]">{partner.name}</div>
                          <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                            {partner.role} · Bond {partner.affinity}%{meetsBond ? '' : ' (Need 55+ to propose)'}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            data-testid={`deep-marriage-propose-${partner.id}`}
                            disabled={!state.alive || Boolean(state.prison) || !meetsBond || !meetsCredits}
                            onClick={() => {
                              setOpenCeremonyPartnerId(null);
                              handleActionResult(proposeWithVows(state, partner.id, prenupChecked));
                            }}
                            className="min-h-[44px] px-3 rounded-md bg-[#D98A2B] text-[#090B0E] text-xs font-bold disabled:opacity-45 whitespace-nowrap"
                          >
                            {!meetsBond
                              ? `Need 55+ Bond (${partner.affinity}%)`
                              : `Propose (${ringCost} cr)`}
                          </button>
                          {canCulturalWedding && (
                            <button
                              type="button"
                              data-testid={`deep-marriage-wedding-toggle-${partner.id}`}
                              disabled={!state.alive || Boolean(state.prison)}
                              onClick={() =>
                                setOpenCeremonyPartnerId((prev) =>
                                  prev === partner.id ? null : partner.id
                                )
                              }
                              className="min-h-[44px] px-3 rounded-md border border-[#E0A43E]/55 bg-[#1F180D] text-xs font-semibold text-[#F6C86E] disabled:opacity-45 whitespace-nowrap"
                            >
                              {openCeremonyPartnerId === partner.id ? 'Close Wedding' : 'Cultural Wedding'}
                            </button>
                          )}
                        </div>
                      </div>

                      {openCeremonyPartnerId === partner.id && canCulturalWedding && (
                        <div
                          data-testid={`deep-marriage-ceremony-${partner.id}`}
                          className="rounded-lg border border-[#E0A43E]/35 bg-[#15130E] p-3 space-y-2"
                        >
                          <div className="text-xs font-bold text-[#F6C86E]">
                            {livingAlmanac.weddingTradition.name} on {livingAlmanac.planetName}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {WEDDING_STYLE_OPTIONS.map((style) => (
                              <button
                                key={style.id}
                                type="button"
                                data-testid={`deep-host-wedding-${style.id}`}
                                disabled={!state.alive || Boolean(state.prison) || state.credits < style.cost}
                                onClick={() => {
                                  const res = hostCulturalWedding(
                                    state,
                                    partner.id,
                                    style.id,
                                    gameCatalog
                                  );
                                  handleActionResult({
                                    state: res.state,
                                    ok: res.success,
                                    message: res.message,
                                  });
                                  if (res.success) setOpenCeremonyPartnerId(null);
                                }}
                                className="min-h-[44px] rounded-md border border-[#3B3322] bg-[#1C1810] p-2.5 text-left hover:border-[#E0A43E] disabled:opacity-40"
                              >
                                <div className="flex items-baseline justify-between gap-2">
                                  <span className="text-xs font-semibold text-white">{style.name}</span>
                                  <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                                    {style.cost.toLocaleString()} cr
                                  </span>
                                </div>
                                <div className="text-[10px] text-[#9FB0C3] mt-0.5">
                                  +{style.moraleDelta} Morale · +{style.repDelta} Rep
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-xs text-[#8FA0B5]">
                Meet companions at the promenade or cantina and reach 55+ bond to propose marriage.
              </div>
            )}
          </div>

          {/* Active Child Upbringing */}
          <div className="border-t border-white/[0.07] pt-3 space-y-2">
            <div className="text-xs font-bold text-[#ECEFF4]">Active Parenting & Child Personality</div>
            {livingChildren.length === 0 ? (
              <div className="text-xs text-[#8FA0B5]">
                No living children yet—when you raise or adopt heirs, guide their education and character here.
              </div>
            ) : (
              <div className="space-y-2.5">
                {livingChildren.map((child) => {
                  const rec = dl.childFocusById[child.id];
                  const guidedThisYear = rec?.lastGuidedYear === state.currentYear;
                  return (
                    <div
                      key={child.id}
                      className="rounded-lg border border-white/[0.08] bg-[#0B0F14] p-3 space-y-2"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-1">
                        <div className="text-xs font-bold text-[#ECEFF4]">{child.name}</div>
                        <div className="font-mono-tabular text-[11px] text-[#6EE7B7]">
                          {rec ? `${rec.personalityTrait} (${rec.sessionsCount} guided)` : 'Unshaped Youth'} · Bond {child.affinity}%
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {CHILD_FOCUS_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={guidedThisYear || !state.alive}
                            onClick={() => handleActionResult(guideChildUpbringing(state, child.id, opt.id))}
                            className="min-h-[40px] px-2.5 rounded-md border border-white/[0.12] bg-[#11151B] text-[11px] font-semibold text-[#ECEFF4] hover:border-[#D98A2B] disabled:opacity-45"
                          >
                            {opt.label} ({opt.cost} cr)
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Aging Parents & Sibling Bonds */}
          <div className="border-t border-white/[0.07] pt-3 space-y-2">
            <div className="text-xs font-bold text-[#ECEFF4] inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#6BA8D9]" aria-hidden="true" />
              <span>Aging Parents & Siblings</span>
            </div>
            {agingParents.length === 0 && livingSiblings.length === 0 ? (
              <div className="text-xs text-[#8FA0B5]">
                No living parents or siblings currently listed in your household registry.
              </div>
            ) : (
              <div className="space-y-2">
                {agingParents.map((par) => (
                  <div
                    key={par.id}
                    className="rounded-lg border border-white/[0.08] bg-[#0B0F14] p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#ECEFF4]">{par.name}</div>
                      <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                        {par.role} · Bond {par.affinity}%
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={dl.lastFamilyActionYear === state.currentYear || !state.alive}
                      onClick={() => handleActionResult(careForAgingParentOrSibling(state, par.id, 'care_parent'))}
                      className="min-h-[44px] px-3 rounded-md border border-[#6EE7B7]/40 bg-[#6EE7B7]/10 text-xs font-semibold text-[#6EE7B7] disabled:opacity-45 whitespace-nowrap shrink-0"
                    >
                      Care Visit · 350 cr
                    </button>
                  </div>
                ))}
                {livingSiblings.map((sib) => (
                  <div
                    key={sib.id}
                    className="rounded-lg border border-white/[0.08] bg-[#0B0F14] p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#ECEFF4]">{sib.name}</div>
                      <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                        {sib.role} · Bond {sib.affinity}%
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={dl.lastFamilyActionYear === state.currentYear || !state.alive}
                      onClick={() => handleActionResult(careForAgingParentOrSibling(state, sib.id, 'reconcile_sibling'))}
                      className="min-h-[44px] px-3 rounded-md border border-white/[0.14] bg-[#11151B] text-xs font-semibold text-[#ECEFF4] disabled:opacity-45 whitespace-nowrap shrink-0"
                    >
                      Bond & Reconcile · 120 cr
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </CollapsibleSection>
      )}

      {/* 4. 18+ Adult Life, After-Hours Nightlife, Tattoos & Last Will */}
      {(view === 'daily' || view === 'living') && !isChild && (
      <CollapsibleSection
        id="deep-life-adult"
        title="After Hours, Nightlife & Ink (18+)"
        subtitle="Mature nightlife, romance drama, high-stakes tables, tattoos, and estate will"
        meta={
          isChild
            ? 'Age 18+'
            : dl.matureContentEnabled
              ? `${dl.adultNightsCount} nights · ${dl.ownedBodyModIds.length} ink`
              : '18+ Paused'
        }
        icon={<Moon className="w-4 h-4 text-[#E879F9]" aria-hidden="true" />}
        defaultOpen={false}
      >
        <div className="p-4 space-y-4" data-testid="deep-adult-panel">
          {isChild ? (
            <div className="rounded-lg border border-white/[0.08] bg-[#0B0F14] p-4 space-y-1.5">
              <div className="text-xs font-bold text-[#ECEFF4]">Restricted to Adults (Age 18+)</div>
              <p className="text-xs text-[#96A3B3] leading-relaxed">
                After-hours cantina flings, clandestine affairs, Canto Bight high-roller tables, underworld pit wagers, permanent tattoos, and Last Will directives unlock once your character turns 18.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                  {dl.adultNightsCount} nights out · {dl.scandalsSurvived} scandals · {dl.ownedBodyModIds.length} permanent ink/mods
                </div>
                <button
                  type="button"
                  data-testid="toggle-mature-mode"
                  onClick={() => {
                    playDatapadTone('nav');
                    const next = toggleMatureContentMode(state);
                    onCommitState(
                      next,
                      next.deepLife?.matureContentEnabled
                        ? '18+ Mature Nightlife enabled.'
                        : '18+ Mature Nightlife paused.'
                    );
                  }}
                  className={`min-h-[40px] px-3 rounded-md border text-xs font-semibold whitespace-nowrap ${
                    dl.matureContentEnabled
                      ? 'border-[#E879F9]/50 bg-[#E879F9]/10 text-[#F5D0FE]'
                      : 'border-white/[0.12] bg-[#0B0F14] text-[#96A3B3]'
                  }`}
                >
                  18+ Mature Mode: {dl.matureContentEnabled ? 'On' : 'Off'}
                </button>
              </div>

              <div
                role="tablist"
                aria-label="Adult life sections"
                className="grid grid-cols-3 gap-1.5"
              >
                {(
                  [
                    { id: 'nightlife', label: 'Nightlife (18+)', icon: Flame },
                    { id: 'ink', label: `Ink & Mods (${dl.ownedBodyModIds.length})`, icon: Sparkles },
                    { id: 'will', label: 'Last Will', icon: FileText },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  const active = activeAdultTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`adult-tab-${t.id}`}
                      onClick={() => {
                        playDatapadTone('nav');
                        setActiveAdultTab(t.id);
                      }}
                      className={`min-h-[44px] px-2.5 rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                        active
                          ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                          : 'border-white/[0.1] bg-[#0B0F14] text-[#96A3B3] hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {activeAdultTab === 'nightlife' && (
                <div className="space-y-2.5" data-testid="adult-nightlife-panel">
                  {!dl.matureContentEnabled ? (
                    <div className="rounded-lg border border-white/[0.08] bg-[#0B0F14] p-3.5 text-xs text-[#96A3B3]">
                      18+ Mature Nightlife is currently turned off. Toggle it back on above to access cantina flings, affairs, high-stakes wagering, and underworld nightlife.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(catalog.adultActivities ?? []).map((act) => {
                        const usedThisYear = dl.lastAdultActivityYear === state.currentYear;
                        const hasPartner = Boolean(
                          spouse ||
                            state.relationships.some(
                              (r) => r.alive !== false && /\b(partner|lover)\b/i.test(r.role)
                            )
                        );
                        const lockedPartner = Boolean(act.requiresPartnerOrSpouse && !hasPartner);
                        const catLabel =
                          act.category === 'romance'
                            ? '18+ Romance'
                            : act.category === 'high_stakes'
                              ? '18+ High-Stakes'
                              : act.category === 'underbelly'
                                ? '18+ Underbelly'
                                : '18+ Nightlife';
                        return (
                          <div
                            key={act.id}
                            className="rounded-lg border border-white/[0.08] bg-[#0B0F14] p-3 flex flex-col justify-between gap-2.5"
                          >
                            <div className="space-y-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <div className="text-xs font-bold text-[#ECEFF4]">{act.name}</div>
                                <span className="font-mono-tabular text-[10px] text-[#E879F9] whitespace-nowrap shrink-0">
                                  {catLabel}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#96A3B3] leading-relaxed">{act.summary}</p>
                              <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                                {actionCostLabel(state, 0, act.cost)}
                                {act.gambleWinMax ? ` · Up to +${act.gambleWinMax.toLocaleString()} cr` : ''}
                                {act.heatDelta ? ` · Heat +${act.heatDelta}` : ''}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={usedThisYear || lockedPartner || !state.alive}
                              data-testid={`adult-act-${act.id}`}
                              onClick={() => handleActionResult(performAdultActivity(state, act.id))}
                              className="w-full min-h-[44px] rounded-md border border-[#E879F9]/40 bg-[#E879F9]/10 text-xs font-bold text-[#F5D0FE] hover:bg-[#E879F9]/20 disabled:opacity-45"
                            >
                              {lockedPartner
                                ? 'Requires Partner / Spouse'
                                : usedThisYear
                                  ? 'Done This Year'
                                  : act.cost > 0
                                    ? `Go · ${act.cost.toLocaleString()} cr`
                                    : 'Step Outside'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeAdultTab === 'ink' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" data-testid="adult-ink-panel">
                  {(catalog.bodyMods ?? []).map((mod) => {
                    const owned = dl.ownedBodyModIds.includes(mod.id);
                    const bonusSummary = Object.entries(mod.statBonuses)
                      .map(([k, v]) => `+${v} ${k.charAt(0).toUpperCase() + k.slice(1)}`)
                      .join(' · ');
                    return (
                      <div
                        key={mod.id}
                        className={`rounded-lg border p-3 flex flex-col justify-between gap-2.5 ${
                          owned ? 'border-[#6EE7B7]/40 bg-[#111B19]' : 'border-white/[0.08] bg-[#0B0F14]'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="text-xs font-bold text-[#ECEFF4]">{mod.name}</div>
                          <p className="text-[11px] text-[#96A3B3] leading-relaxed">{mod.description}</p>
                          <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                            {owned ? 'Permanent' : `${mod.cost.toLocaleString()} cr`} · {bonusSummary}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={owned || !state.alive}
                          data-testid={`bodymod-${mod.id}`}
                          onClick={() => handleActionResult(getBodyModOrTattoo(state, mod.id))}
                          className="w-full min-h-[44px] rounded-md border border-white/[0.14] bg-[#11151B] text-xs font-semibold text-[#ECEFF4] hover:border-[#D98A2B] disabled:opacity-50"
                        >
                          {owned
                            ? mod.kind === 'tattoo'
                              ? 'Inked'
                              : 'Installed'
                            : `${mod.kind === 'tattoo' ? 'Get Inked' : 'Install Mod'} · ${mod.cost.toLocaleString()} cr`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeAdultTab === 'will' && (
                <div className="space-y-2.5" data-testid="adult-will-panel">
                  <div className="text-xs text-[#A3B2C5]">
                    Notarize how your credits and holdings are distributed when your character&apos;s story concludes.
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(
                      [
                        {
                          id: 'primary_heir',
                          title: 'Primary Heir (100%)',
                          desc: 'Leave your entire fortune and dynasty estate to your chosen heir.',
                        },
                        {
                          id: 'equal_children',
                          title: 'Equal Split Among Children',
                          desc: 'Divide assets evenly across all living sons and daughters.',
                        },
                        {
                          id: 'spouse_and_heirs',
                          title: '50% Spouse · 50% Heirs',
                          desc: 'Protect your surviving spouse while passing half to the next generation.',
                        },
                        {
                          id: 'galactic_charity',
                          title: 'Galactic Relief Endowment',
                          desc: 'Donate your wealth to planetary hospitals and refugee aid for lasting renown.',
                        },
                      ] as Array<{ id: WillDirectiveId; title: string; desc: string }>
                    ).map((opt) => {
                      const selected = dl.willDirective === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!state.alive}
                          data-testid={`will-${opt.id}`}
                          onClick={() => handleActionResult(updateWillDirective(state, opt.id))}
                          className={`min-h-[60px] text-left rounded-lg border p-3 transition-colors ${
                            selected
                              ? 'border-[#D98A2B] bg-[#171D26]'
                              : 'border-white/[0.08] bg-[#0B0F14] hover:border-white/25'
                          }`}
                        >
                          <div className={`text-xs font-bold ${selected ? 'text-[#F4D18C]' : 'text-[#ECEFF4]'}`}>
                            {opt.title}
                          </div>
                          <div className="text-[11px] text-[#96A3B3] mt-0.5">{opt.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </CollapsibleSection>
      )}
    </div>
  );
};
