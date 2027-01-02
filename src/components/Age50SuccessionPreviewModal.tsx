import {quoteChildRelocation,mentorDynastyChildLock} from '../engine/dynasty/mentorship';
import { companySuccession, consortiumSuccession, successionChildLock } from '../engine/dynasty/estate';
import { previewStoryBequests } from '../engine/lifeSaga/inherit';
import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Crown,
  GraduationCap,
  MapPin,
  Scale,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  designateDynastyHeir,
  getSuccessionReadinessPreview,
  mentorDynastyChild,
  relocateChildToParentPlanet,
  setUnifiedEstateWill,
} from '../engine/dynastySuccession';
import { triggerDatapadHaptic } from '../engine/haptics';
import { playDatapadTone } from '../engine/sound';
import type {
  CharacterState,
  GameCatalog,
  HeirMentorshipFocus,
  UnifiedWillDirectiveId,
} from '../engine/types';
import { UnifiedSheetModal } from './UnifiedSheetModal';

interface Age50SuccessionPreviewModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onContinueAsChild: (childId: string) => Promise<boolean>;
  onAnnounce?: (text: string) => void;
  breadcrumbBar?: React.ReactNode;
  onClose: () => void;
}

const UNIFIED_WILL_OPTIONS: Array<{
  id: UnifiedWillDirectiveId;
  title: string;
  desc: string;
}> = [
  {
    id: 'equal_children',
    title: 'Equal Family Split',
    desc: 'Divides net credits, starships, properties & venues evenly across all living children (stronghold to primary heir).',
  },
  {
    id: 'primary_heir',
    title: 'Primary Heir Vault',
    desc: 'Directs 100% of net credits, ships, properties, stronghold & +15% vault bonus to your designated heir.',
  },
  {
    id: 'spouse_and_heirs',
    title: '50% Spouse / 50% Heirs',
    desc: 'Reserves half of net credits for your living spouse before dividing remaining cash, ships & properties evenly across children.',
  },
  {
    id: 'institution_endowment',
    title: 'Institution Endowment',
    desc: 'Endows up to 10,000 cr into your legacy institution treasury before family inheritance.',
  },
  {
    id: 'galactic_charity',
    title: 'Galactic Relief Endowment',
    desc: 'Donates net estate to Outer Rim relief (+5 INT, +5 CHA, +6 Light Side once to your heir).',
  },
];

export const Age50SuccessionPreviewModal: React.FC<Age50SuccessionPreviewModalProps> = ({
  open,
  state,
  catalog,
  onCommitState,
  onContinueAsChild,
  onAnnounce,
  breadcrumbBar,
  onClose,
}) => {
  const [confirmation, setConfirmation] = useState<{childId:string;state:CharacterState}|null>(null);
  const confirmChildId=confirmation?.state===state?confirmation.childId:null;
  const [committing,setCommitting]=useState(false);
  const [handoffNotice,setHandoffNotice]=useState('');
  const preview = useMemo(
    () => getSuccessionReadinessPreview(state, catalog),
    [state, catalog]
  );

  const handleSetWill = (id: UnifiedWillDirectiveId) => {
    const res = setUnifiedEstateWill(state, id);
    if (!res.success) {
      playDatapadTone('alert');
      triggerDatapadHaptic('alert');
      onCommitState(state, res.message);
      return;
    }
    playDatapadTone('confirm');
    triggerDatapadHaptic('confirm');
    onCommitState(res.state, res.message);
    onAnnounce?.(res.message);
  };

  const handleDesignateHeir = (childId: string) => {
    const res = designateDynastyHeir(state, childId);
    if (!res.success) {
      playDatapadTone('alert');
      triggerDatapadHaptic('alert');
      onCommitState(state, res.message);
      return;
    }
    playDatapadTone('confirm');
    triggerDatapadHaptic('confirm');
    onCommitState(res.state, res.message);
    onAnnounce?.(res.message);
  };

  const handleMentorChild = (childId: string, focus: HeirMentorshipFocus) => {
    const res = mentorDynastyChild(state, childId, focus, catalog);
    if (!res.success) {
      playDatapadTone('alert');
      triggerDatapadHaptic('alert');
      onCommitState(state, res.message);
      return;
    }
    playDatapadTone('confirm');
    triggerDatapadHaptic('confirm');
    onCommitState(res.state, res.message);
    onAnnounce?.(res.message);
  };

  const handleRelocateChild = (childId: string) => {
    const offer=quoteChildRelocation(state,childId,catalog);
    const res = relocateChildToParentPlanet(state,childId,catalog,offer.signature);
    if (!res.success) {
      playDatapadTone('alert');
      triggerDatapadHaptic('alert');
      onCommitState(state, res.message);
      return;
    }
    playDatapadTone('hyperspace');
    triggerDatapadHaptic('confirm');
    onCommitState(res.state, res.message);
    onAnnounce?.(res.message);
  };

  const assetDetails = (share: typeof preview.heirs[number]['earlyTransferPreview']) => {
    const ids=[...share.starshipIds,...share.assetIds,...(share.realEstatePropertyIds??[]),...(share.venueIds??[])];
    return <div className="space-y-1">
      <p>Estate note principal: {share.debt.toLocaleString()} cr · Institution gift: {share.gift.toLocaleString()} cr{share.trustBonus?' · Trust share: '+share.trustBonus.toLocaleString()+' cr':''}</p>
      {ids.length?<details className="break-all"><summary className="min-h-[44px] flex items-center cursor-pointer">Exact allocated asset IDs ({ids.length})</summary>
      <ul className="list-disc pl-4">{ids.map((id,index)=><li key={id+'/'+index}>{id}</li>)}</ul></details>:<p>No individual asset allocation</p>}
    </div>;
  };
  const corporateDetails = (childId:string, posthumous:boolean) => {
    const mode=posthumous?'posthumous':'early';
    const company=companySuccession(state,childId,posthumous), consortium=consortiumSuccession(state,childId,posthumous);
    const explanation=(x:typeof company)=>x.receives?'Receives '+x.name+' ('+x.stake.toLocaleString()+' cr estimated stake)':x.transfers?'Allocated to '+x.beneficiaryName+'; not in this heir’s save':'No transfer to this or another playable heir';
    return <div className="space-y-1 break-words">
      {state.businessEmpire&&<p data-testid={`legacy-estate-${mode}-company-${childId}`}>Company: {explanation(company)}</p>}
      {state.tycoonEmpire&&<p data-testid={`legacy-estate-${mode}-consortium-${childId}`}>Consortium: {explanation(consortium)}</p>}
    </div>;
  };
  return (
    <UnifiedSheetModal
      open={open}
      onClose={onClose}
      ariaLabel="Age 50+ Succession & Unified Estate Preview"
      testId="age50-succession-preview-modal"
      maxWidthClass="max-w-3xl"
      handleBgClass="bg-[#0F1622]"
      cardClassName="datapad-sheet-card border-[#243449] bg-[#0B111A] text-white"
      breadcrumbBar={breadcrumbBar}
    >
      <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
            {preview.isAge50Plus
              ? `Age ${preview.age} Succession Advisory · House ${state.dynastyName || state.name}`
              : `Early Dynasty Estate Preview · Age ${preview.age}`}
          </div>
          <h2 className="text-base sm:text-lg font-semibold text-white truncate">
            Succession Readiness &amp; Unified Will
          </h2>
        </div>
        <button
          type="button"
          data-testid="succession-preview-close-btn"
          onClick={onClose}
          className="min-h-[44px] px-4 rounded-xl bg-[#E0A43E] text-[#090D12] text-xs font-semibold hover:bg-[#EBBA61] shrink-0"
        >
          Done
        </button>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y px-4 py-4 sm:px-5 space-y-4 text-xs sm:text-sm">
        {(handoffNotice||confirmation&&confirmation.state!==state)&&<p role="alert" data-testid="legacy-handoff-notice" className="rounded-lg border border-[#8A6525] p-3 text-[#FDE68A]">{confirmation&&confirmation.state!==state?'The estate changed. Review the current preview before confirming.':handoffNotice}</p>}
        {/* Top Estate Summary Banner */}
        <div
          className={`rounded-xl border p-3.5 space-y-2.5 ${
            preview.isAge50Plus
              ? 'border-[#8A6525] bg-[#1C160C]'
              : 'border-[#243B54] bg-[#0C1624]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 font-semibold text-white">
              <Crown className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />
              <span>
                {preview.isAge50Plus
                  ? 'Elder Legacy Audit Active (Age 50+)'
                  : 'Provisional Succession Forecast'}
              </span>
            </div>
            <span className="font-mono-tabular text-[11px] text-[#86EFAC]">
              {preview.reconciledWill.willFiled ? 'Notarized Will Active' : 'Default Estate Rules'}
            </span>
          </div>
          <p className="text-xs text-[#CBD5E1] leading-relaxed">
            {preview.reconciledWill.summary}
          </p>
          {state.businessEmpire&&<p data-testid="estate-company-successor" className="text-xs text-[#C5D5E4]">
            {state.businessEmpire.companyName}: compare present and after-death corporate allocation on each heir card below.
          </p>}
          {state.tycoonEmpire&&<p data-testid="estate-consortium-successor" className="text-xs text-[#C5D5E4]">
            {state.tycoonEmpire.consortiumName}: subsidiary custody depends on the actual handoff mode.
          </p>}
          <p className="text-xs text-[#94A3B8]">Whole-estate totals and after-death will allocations. The per-heir comparison shows the actual mode-specific calculation.</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-tabular text-xs pt-1">
            <div className="rounded-lg border border-white/10 bg-[#0B111A] p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Gross Credits</div>
              <div className="text-sm font-bold text-white mt-0.5">
                {preview.grossCredits.toLocaleString()} cr
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#0B111A] p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Outstanding estate liabilities</div>
              <div
                className={`text-sm font-bold mt-0.5 ${
                  preview.totalDebt > 0 ? 'text-[#FCA5A5]' : 'text-[#86EFAC]'
                }`}
              >
                -{preview.totalDebt.toLocaleString()} cr
              </div>
              {preview.publicRestitution>0&&<p className="text-[10px] text-[#94A3B8]">Includes {preview.publicRestitution.toLocaleString()} cr public restitution</p>}
            </div>
            <div className="rounded-lg border border-white/10 bg-[#0B111A] p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Net Liquid Estate</div>
              <div className="text-sm font-bold text-[#86EFAC] mt-0.5" data-testid="succession-net-estate">
                {preview.netEstate.toLocaleString()} cr
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#0B111A] p-2.5">
              <div className="text-[10px] text-[#94A3B8]">Custodial Assets</div>
              <div className="text-sm font-bold text-[#7DD3FC] mt-0.5">
                {preview.starshipsCount} Ship{preview.starshipsCount === 1 ? '' : 's'} ·{' '}
                {preview.assetsCount} Prop
              </div>
            </div>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#0B111A] p-2.5 text-xs space-y-1" data-testid="succession-parent-balance">
            <p>Signed parent household balance: <b data-testid="succession-signed-parent-credits">{preview.parentBalance.signedCredits.toLocaleString()} cr</b></p>
            <p>Overdraft already included in that balance: <b data-testid="succession-parent-overdraft">{preview.parentBalance.overdraftLiability.toLocaleString()} cr</b></p>
            <p className="text-[#94A3B8]">This is the predecessor's liability, separate from note principal. It is not deducted twice or transferred as a debt to the heir.</p>
          </div>

          {(preview.spouseReserve > 0 ||
            preview.institutionEndowmentGift > 0 ||
            preview.charityAllocation > 0 ||
            preview.testamentTrustCredits > 0 ||
            Boolean(preview.testamentMotto)) && (
            <div
              data-testid="succession-testament-allocations"
              className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 font-mono-tabular text-[11px] text-[#FDE68A]"
            >
              {preview.spouseReserve > 0 && (
                <span>
                  Spouse Reserve ({preview.livingSpouseName ?? 'Spouse'}):{' '}
                  {preview.spouseReserve.toLocaleString()} cr
                </span>
              )}
              {preview.institutionEndowmentGift > 0 && (
                <span>
                  Institution Gift ({preview.institutionName ?? 'Order'}):{' '}
                  {preview.institutionEndowmentGift.toLocaleString()} cr
                </span>
              )}
              {preview.charityAllocation > 0 && (
                <span>
                  Charity Relief Pool: {preview.charityAllocation.toLocaleString()} cr
                </span>
              )}
              {preview.testamentTrustCredits > 0 && (
                <span data-testid="succession-testament-trust">
                  Living Testament Escrow: +{preview.testamentTrustCredits.toLocaleString()} cr to{' '}
                  {preview.primaryHeirName ?? 'Heir'}
                </span>
              )}
              {preview.testamentMotto && (
                <span data-testid="succession-testament-motto" className="text-[#CBD5E1]">
                  Dynasty Motto: “{preview.testamentMotto}”
                </span>
              )}
            </div>
          )}
        </div>

        {/* Collateral / Fallback Warning */}
        {preview.usingBackupFallback && (
          <div
            data-testid="succession-backup-fallback-alert"
            className="rounded-xl border border-[#7F2929] bg-[#211116] p-3 flex items-start gap-2.5 text-xs text-[#FCA5A5]"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <strong className="text-white">Collateral Heir Fallback Active:</strong> Your
              previously designated heir is no longer available. Estate custody automatically
              falls back to eldest surviving heir{' '}
              <strong className="text-[#FDE68A]">{preview.primaryHeirName}</strong>.
            </div>
          </div>
        )}

        {/* Unified Will & Testament Selector */}
        <section className="rounded-xl border border-[#243449] bg-[#0F1622] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />
              <span>Unified Estate Will Directive</span>
            </span>
            <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
              Active: {preview.reconciledWill.label}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {UNIFIED_WILL_OPTIONS.map((opt) => {
              const selected = preview.reconciledWill.unifiedId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`unified-will-${opt.id}`}
                  aria-pressed={selected}
                  disabled={!state.alive || state.age < 18}
                  onClick={() => handleSetWill(opt.id)}
                  className={`min-h-[56px] text-left rounded-xl border p-3 transition-colors disabled:opacity-45 space-y-0.5 ${
                    selected
                      ? 'border-[#E0A43E] bg-[#241C0D] text-white'
                      : 'border-[#1E2E42] bg-[#0B111C] text-[#CBD5E1] hover:border-[#38BDF8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-white">{opt.title}</span>
                    {selected && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <p className="text-[11px] text-[#94A3B8] leading-snug">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Living Heirs Roster */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
              <span>Living Heirs &amp; Continuity Transfer ({preview.heirs.length})</span>
            </span>
            {preview.backupHeirName && (
              <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                Backup Heir: {preview.backupHeirName}
              </span>
            )}
          </div>

          {!preview.hasLivingChildren ? (
            <div className="rounded-xl border border-[#243449] bg-[#0F1622] p-4 text-xs text-[#94A3B8] space-y-1">
              <div className="font-semibold text-white">No Living Heirs in Household</div>
              <p>
                Your own life remains complete without a successor. You may keep playing, preserve its story, or begin a different life.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {previewStoryBequests(state).length>0&&<div className="rounded border border-[#344359] bg-[#111C29] p-3 text-xs" data-testid="succession-story-bequests">
                <b className="text-[#F4D18C]">Inherited story chapters</b>
                <ul className="list-disc pl-4 mt-1">{previewStoryBequests(state).map(t=><li key={t.id}>{t.title}{t.contact?' · '+t.contact.name:''}</li>)}</ul>
                <p className="text-[#CBD5E1] mt-1">Your heir will make their own decisions about these memories. The parent's active career and pending actions do not transfer.</p>
              </div>}
              {preview.heirs.map((heir) => {
                const isConfirming = confirmChildId === heir.childId;
                const lock=successionChildLock(state,heir.childId,catalog);
                return (
                  <div
                    key={heir.childId}
                    data-testid={`succession-heir-card-${heir.childId}`}
                    className={`rounded-xl border p-3.5 space-y-3 ${
                      heir.isEffectiveBeneficiary
                        ? 'border-[#E0A43E]/70 bg-[#15130E]'
                        : 'border-[#243449] bg-[#0F1622]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h4 className="text-sm font-bold text-white">{heir.name}</h4>
                          {heir.isEffectiveBeneficiary && (
                            <span className="rounded px-1.5 py-0.5 text-[10px] font-mono-tabular font-bold bg-[#8A6525] text-[#FEF3C7]">
                              PRIMARY HEIR
                            </span>
                          )}
                          {heir.isBackupHeir && (
                            <span className="rounded px-1.5 py-0.5 text-[10px] font-mono-tabular bg-[#1C2A3B] text-[#7DD3FC]">
                              BACKUP COLLATERAL
                            </span>
                          )}
                          {heir.forceSensitive && (
                            <span className="rounded px-1.5 py-0.5 text-[10px] font-mono-tabular bg-[#152D40] text-[#56CCF2] inline-flex items-center gap-1">
                              <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                              Force-Sensitive
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#94A3B8] mt-0.5">
                          Age {heir.age} · {heir.species} · Affinity {heir.affinity}% · Mentorship{' '}
                          {heir.mentorshipPoints}
                        </div>
                        <div className="text-[11px] text-[#7DD3FC] inline-flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>
                            Born: {heir.birthHomeworld} · Now on: {heir.currentHomeworld}
                          </span>
                        </div>
                      </div>

                      {!heir.isDesignatedHeir && (
                        <button
                          type="button"
                          data-testid={`designate-heir-${heir.childId}`}
                          onClick={() => handleDesignateHeir(heir.childId)}
                          className="min-h-[44px] px-3 rounded-lg border border-[#E0A43E]/60 bg-[#20190E] text-xs font-semibold text-[#FDE68A] hover:bg-[#2E2414]"
                        >
                          Designate Primary Heir
                        </button>
                      )}
                      {heir.isDesignatedHeir && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#86EFAC]">
                          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                          Designated
                        </span>
                      )}
                    </div>

                    {/* Inheritance Side-by-Side Comparison */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono-tabular text-[11px]">
                      <div className="rounded-lg border border-white/10 bg-[#0B111A] p-2.5 space-y-0.5">
                        <div className="text-[#94A3B8]">Posthumous Inheritance (After Death)</div>
                        <div className="text-xs font-bold text-[#86EFAC]">
                          {heir.posthumousPreview.creditsShare.toLocaleString()} cr
                        </div>
                        <div className="text-[#CBD5E1]">
                          {heir.posthumousPreview.starshipIds.length}{' '}
                          {heir.posthumousPreview.starshipIds.length === 1 ? 'Ship' : 'Ships'} ·{' '}
                          {heir.posthumousPreview.assetIds.length +
                            (heir.posthumousPreview.realEstatePropertyIds?.length ?? 0) +
                            (heir.posthumousPreview.venueIds?.length ?? 0)}{' '}
                          {heir.posthumousPreview.assetIds.length +
                            (heir.posthumousPreview.realEstatePropertyIds?.length ?? 0) +
                            (heir.posthumousPreview.venueIds?.length ?? 0) ===
                          1
                            ? 'Property'
                            : 'Properties'}
                          {heir.posthumousPreview.custodian && preview.hasStronghold
                            ? ' · Stronghold'
                            : ''}
                        </div>
                        {assetDetails(heir.posthumousPreview)}
                        {corporateDetails(heir.childId,true)}
                      </div>
                      <div className="rounded-lg border border-white/10 bg-[#0B111A] p-2.5 space-y-0.5">
                        <div className="text-[#94A3B8]">Early Living Handoff (50% Estate)</div>
                        <div className="text-xs font-bold text-[#7DD3FC]">
                          {heir.earlyTransferPreview.creditsShare.toLocaleString()} cr
                        </div>
                        <div className="text-[#CBD5E1]">
                          Starts: INT {heir.startingStatsEstimate.intellect} · CMB{' '}
                          {heir.startingStatsEstimate.combat} · CHR{' '}
                          {heir.startingStatsEstimate.charisma}
                          {heir.startingStatsEstimate.forceLevel > 0
                            ? ` · FRC ${heir.startingStatsEstimate.forceLevel}`
                            : ''}
                        </div>
                        {assetDetails(heir.earlyTransferPreview)}
                        {corporateDetails(heir.childId,false)}
                      </div>
                    </div>

                    {/* Mentorship, Relocation & Living Handoff Controls */}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        disabled={!!mentorDynastyChildLock(state,heir.childId,catalog)} title={mentorDynastyChildLock(state,heir.childId,catalog)||undefined}
                        onClick={() => handleMentorChild(heir.childId, 'combat')}
                        className="min-h-[40px] px-2.5 rounded-lg border border-[#2C3E55] bg-[#101824] text-[11px] font-semibold text-[#CBD5E1] hover:text-white disabled:opacity-40 inline-flex items-center gap-1"
                      >
                        <GraduationCap className="w-3.5 h-3.5 text-[#F97316]" aria-hidden="true" />
                        <span>Drill Combat (+4)</span>
                      </button>
                      <button
                        type="button"
                        disabled={!!mentorDynastyChildLock(state,heir.childId,catalog)} title={mentorDynastyChildLock(state,heir.childId,catalog)||undefined}
                        onClick={() => handleMentorChild(heir.childId, 'diplomacy')}
                        className="min-h-[40px] px-2.5 rounded-lg border border-[#2C3E55] bg-[#101824] text-[11px] font-semibold text-[#CBD5E1] hover:text-white disabled:opacity-40 inline-flex items-center gap-1"
                      >
                        <GraduationCap className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                        <span>Tutor Statecraft (+4)</span>
                      </button>
                      {(state.forceSensitive || heir.forceSensitive) && (
                        <button
                          type="button"
                          disabled={!!mentorDynastyChildLock(state,heir.childId,catalog)} title={mentorDynastyChildLock(state,heir.childId,catalog)||undefined}
                          onClick={() => handleMentorChild(heir.childId, 'force')}
                          className="min-h-[40px] px-2.5 rounded-lg border border-[#2C3E55] bg-[#101824] text-[11px] font-semibold text-[#7DD3FC] hover:text-white disabled:opacity-40 inline-flex items-center gap-1"
                        >
                          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Attune Force (+5)</span>
                        </button>
                      )}
                      {quoteChildRelocation(state,heir.childId,catalog).eligible && (
                        <button
                          type="button"
                          onClick={() => handleRelocateChild(heir.childId)}
                          className="min-h-[40px] px-2.5 rounded-lg border border-[#284863] bg-[#0F1D2C] text-[11px] font-semibold text-[#9ED8FF] hover:border-[#4EA8DE]"
                        >
                          Bring to Parent World · {quoteChildRelocation(state,heir.childId,catalog).cost} cr
                        </button>
                      )}

                      {lock&&<p className="text-[#FCA5A5] text-xs" role="status">{lock}</p>}
                      <div className="sm:ml-auto">
                        {!isConfirming ? (
                          <button
                            type="button"
                            data-testid={`continue-as-heir-btn-${heir.childId}`}
                            disabled={!!lock||committing}
                            onClick={() => {
                              playDatapadTone('nav');
                              setHandoffNotice('');
                              setConfirmation({childId:heir.childId,state});
                            }}
                            className="min-h-[44px] px-3.5 rounded-lg border border-[#3FA372] bg-[#0E2419] text-xs font-semibold text-[#86EFAC] hover:bg-[#143324] inline-flex items-center gap-1.5"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Continue as {heir.name.split(' ')[0]}</span>
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              data-testid={`confirm-continue-heir-${heir.childId}`}
                              disabled={committing||!!lock}
                              onClick={async () => {
                                if(committing || confirmation?.state!==state)return;
                                setCommitting(true);
                                try {
                                  if(await onContinueAsChild(heir.childId)){
                                    triggerDatapadHaptic('victory');
                                    onClose();
                                  } else setHandoffNotice('Handoff was not completed. The current life is unchanged. Review the estate and retry when ready.');
                                } finally {
                                  setCommitting(false);
                                  setConfirmation(null);
                                }
                              }}
                              className="min-h-[44px] px-3 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold hover:bg-[#EBBA61]"
                            >
                              {committing?'Saving handoff…':'Confirm Handoff'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmation(null)}
                              className="min-h-[44px] px-2.5 rounded-lg border border-white/15 text-xs text-[#94A3B8]"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </UnifiedSheetModal>
  );
};
