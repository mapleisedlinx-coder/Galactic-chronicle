import { quoteBusinessExit } from '../../engine/businessExit';
import { VenueDeedMarket } from '../VenueDeedMarket';
import { getUniqueVenues } from '../../engine/venuePortfolio';
import { getVenueTransferOffer } from '../../engine/companions/venues';
import { worldMenu } from '../../engine/worldActions';
import { urgent, industries } from '../../engine/companies';
import type { CharacterState, GameCatalog } from '../../engine/types';
import { useGameState } from '../../context/GameStateContext';
import { checkBusinessEmpireAccess, getCompanyMarketAdjustment, withdrawBusinessGovernmentContract } from '../../engine/businessEmpire';
import { Suspense, lazy, useEffect, useState } from 'react';
import { isOutOfActions } from '../../engine/actionPoints';
import {
  ArrowUpRight,
  Award,
  BarChart3,
  Briefcase,
  Building2,
  Check,
  Crown,
  FileSignature,
  Globe2,
  Megaphone,
  Rocket,
  ShieldCheck,
  Store,
  TrendingUp,
  Users,
} from 'lucide-react';
import { CollapsibleSection } from '../CollapsibleSection';
import {
  BUSINESS_DIVIDEND_POLICIES,
  BUSINESS_EXECUTIVES,
  BUSINESS_INDUSTRIES,
  BUSINESS_PERKS,
  BUSINESS_PERK_CATEGORIES,
  BUSINESS_PR_CAMPAIGNS,
  BUSINESS_RIVALS,
  acquireBusinessRival,
  buybackBusinessShares,
  checkJobEligibility,
  computeBusinessEmpireSnapshot,
  computeVenueAnnualNetProfit,
  ensureBusinessEmpireState,
  formatGalacticYear,
  formatMarketMultiplierPct,
  getBusinessGovernmentContractPreview,
  getBusinessTierFromJobId,
  getJobsForEra,
  getPrCampaignCost,
  getVenueMarketDemandMultiplier,
  hireBusinessExecutive,
  hireBusinessStaff,
  launchBusinessIPO,
  manageVenueBusiness,
  openBusinessBranch,
  renameBusinessEmpire,
  runBusinessExpansionDrive,
  runBusinessGovernmentContract,
  runBusinessPrCampaign,
  setBusinessDividendPolicy,
  setBusinessIndustry,
  unlockBusinessPerk,
} from '../../engine/engine';
import type { BusinessPerkCategoryId } from '../../engine/types';
import type { useCareerPanel } from './useCareerPanel';
import { CompanyDynastyTab } from './CompanyDynastyTab';
import { CompanyTreasuryCard } from './CompanyTreasuryCard';
import { actionCostLabel } from '../../engine/actionCostLabel';

const BusinessAnalyticsChart = lazy(() =>
  import('./BusinessAnalyticsChart').then((m) => ({ default: m.BusinessAnalyticsChart }))
);

type Props = Pick<
  ReturnType<typeof useCareerPanel>,
  | 'state'
  | 'catalog'
  | 'onApplyJob'
  | 'onOpenVenues'
  | 'onCommitExpansionState'
  | 'businessPortfolio'
  | 'setActiveSubTab'
>;

type CompanySectionId = 'overview' | 'analytics' | 'perks' | 'ops' | 'house';

/** Resolve enterprise decisions within the consolidated HQ, never a removed console. */
function HoldingDecisions({state,catalog,commit}:{state:CharacterState;catalog:GameCatalog;commit:Props['onCommitExpansionState']}) {
  const [notice,setNotice]=useState('');
  if (!state.alive || state.prison || state.age < 17) return null;
  const holdings=(state.world?.firms ?? []).filter(f=>urgent(f));
  if (!holdings.length) return null;
  return <section data-testid="company-holding-decisions" className="rounded-xl border border-[#B96E4E] bg-[#211711] p-3 space-y-3">
    <h3 className="text-sm font-semibold text-white">Holding decisions</h3>
    {holdings.map(f=>{
      const menu=worldMenu(state,catalog,'Work',undefined,{kind:f.kind, name:f.board?.name ?? industries[f.kind],port:state.currentPlanetId,price:0,term:1});
      const keys=['rescue','rebuild','liquidate','settle'+f.kind,'partners','defend','share','sell'];
      const options=menu.options.filter(o=>o.group===industries[f.kind]&&keys.includes(o.id));
      return <div key={f.kind} className="space-y-2">
        <p className="text-xs font-semibold text-[#F4D18C]">{f.board?.name ?? industries[f.kind]} · {urgent(f)}</p>
        {options.map(o=><button type="button" key={o.id} disabled={Boolean(o.locked)||!commit} onClick={()=>{
          const res=menu.perform(o.id);setNotice(res.message);if(res.success)commit?.(res.state,res.message,'confirm');
        }} className="block min-h-[44px] w-full rounded-lg border border-[#69513F] px-3 py-2 text-left text-xs text-white disabled:opacity-50">
          <strong>{o.label}{o.cost>0?` · ${o.cost.toLocaleString()} cr`:''}</strong><br/>{o.locked||o.hint}
        </button>)}
      </div>;
    })}
    {notice&&<p role="status" className="text-xs text-white">{notice}</p>}
  </section>;
}


export function BusinessView({
  panel,
  mode = 'full',
}: {
  panel: Props;
  mode?: 'full' | 'banner';
}) {
  const {
    state,
    catalog,
    onApplyJob,
    onOpenVenues,
    onCommitExpansionState,
    businessPortfolio,
    setActiveSubTab,
  } = panel;

  const {latestStateRef}=useGameState();
  const [tenderNotice,setTenderNotice]=useState('');
  const activeBusinessTier = getBusinessTierFromJobId(state.currentJobId);
  const hasCompany =
    Boolean(state.businessEmpire) || activeBusinessTier > 0;
  const empire = hasCompany ? ensureBusinessEmpireState(state, catalog) : null;
  const snapshot = hasCompany ? computeBusinessEmpireSnapshot(state, catalog) : null;

  const [section, setSection] = useState<CompanySectionId>('overview');
  const [perkFilter, setPerkFilter] = useState<'all' | BusinessPerkCategoryId>('all');
  const [draftName, setDraftName] = useState(empire?.companyName ?? '');
  const [showAllBranches, setShowAllBranches] = useState(false);

  useEffect(() => {
    setDraftName(empire?.companyName ?? '');
  }, [empire?.companyName, state.id]);
  useEffect(()=>setTenderNotice(''),[state.id,state.currentYear,state.timeline?.id]);

  // Compact shortcut card inside "Current Role" so Current Role stays focused while Company HQ lives in its own Career menu
  if (mode === 'banner') {
    if (hasCompany && empire && snapshot) {
      return (
        <section
          data-testid="business-role-banner"
          className="rounded-xl border border-[#3B3021] bg-[#111720] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="min-w-0 space-y-0.5">
            <div className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#D98A2B] flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {empire.companyName} · Tier {snapshot.tier}/20 · {snapshot.stageLabel}
              </span>
            </div>
            <div className="font-mono-tabular text-xs text-[#CBD5E1] flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <span>Val {snapshot.valuation.toLocaleString()} cr</span>
              <span className="text-[#4EBA87]">{snapshot.annualDividend.toLocaleString()} cr/yr dividend forecast</span>
              <span>{snapshot.staffCount.toLocaleString()} staff</span>
              <span>{snapshot.branchCount} br</span>
            </div>
          </div>
          <button
            type="button"
            data-testid="career-open-company-hq-btn"
            onClick={() => setActiveSubTab('company')}
            className="min-h-[44px] px-4 rounded-lg bg-[#D98A2B] text-xs font-bold text-[#090B0E] hover:bg-[#EBBA61] inline-flex items-center justify-center gap-1.5 break-words text-right shrink-0"
          >
            <span>Open Company HQ</span>
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        </section>
      );
    }

    if (state.age < 16 || state.prison || !state.alive) return null;
    const eraJobs = getJobsForEra(catalog, state.eraId);
    const soloShopJob = eraJobs.find((j) => getBusinessTierFromJobId(j.id) === 1);
    if (!soloShopJob) return null;
    const elig = checkJobEligibility(state, soloShopJob, catalog);

    return (
      <section
        data-testid="business-founder-cta"
        className="rounded-xl border border-[#3B3021] bg-[#111720] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="space-y-1 min-w-0">
          <div className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#D98A2B]">
            Entrepreneur Track · Tier 1 → Tier 20 Megacorporation
          </div>
          <div className="text-sm font-semibold text-white">
            Start Your Own One-Person Business
          </div>
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            Launch a 1-person solo shop, track historical revenue charts, unlock 12 company perks, recruit a C-suite board, and scale to a Galactic Megacorporation.
          </p>
        </div>
        <button
          type="button"
          data-testid="business-start-solo-btn"
          onClick={() => {
            if (elig.eligible) {
              onApplyJob(soloShopJob.id);
              setActiveSubTab('company');
            } else {
              setActiveSubTab('company');
            }
          }}
          className="min-h-[44px] px-4 rounded-lg bg-[#D98A2B] text-xs font-bold text-[#090B0E] hover:bg-[#EBBA61] inline-flex items-center justify-center gap-1.5 break-words text-right shrink-0"
        >
          <span>{elig.eligible ? 'Found Solo Shop (Tier 1)' : 'Open Company HQ'}</span>
          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </button>
      </section>
    );
  }

  // Full Company HQ Menu (activeSubTab === 'company') — Founder empty state + unified House & Politics access
  if (!hasCompany || !empire || !snapshot) {
    const eraJobs = getJobsForEra(catalog, state.eraId);
    const soloShopJob = eraJobs.find((j) => getBusinessTierFromJobId(j.id) === 1);
    const elig = soloShopJob ? checkJobEligibility(state, soloShopJob, catalog) : null;
    const houseClout = state.tycoonEmpire?.houseClout ?? 0;

    return (
      <div id="business-empire-hq" className="space-y-4" data-testid="business-company-hq">
        <HoldingDecisions state={state} catalog={catalog} commit={onCommitExpansionState} />
        <div className="rounded-xl border border-[#3B3021] bg-[#111720] p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#D98A2B] flex items-center gap-1.5">
                <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Company HQ &amp; Dynasty Politics</span>
              </div>
              <h2 className="text-lg font-bold text-white mt-0.5">
                Charter an Enterprise or Command Your House
              </h2>
            </div>
            {houseClout > 0 && (
              <span className="font-mono-tabular text-xs font-semibold text-[#F0C468]">
                House Clout: {houseClout.toLocaleString()}
              </span>
            )}
          </div>

          <nav
            aria-label="Company HQ views"
            className="grid grid-cols-2 gap-1.5 pt-2 border-t border-white/[0.08]"
          >
            <button
              type="button"
              data-testid="company-tab-overview"
              aria-pressed={section !== 'house'}
              onClick={() => setSection('overview')}
              className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                section !== 'house'
                  ? 'border-[#D98A2B] bg-[#1F190F] text-[#F8DC9F]'
                  : 'border-[#253142] bg-[#0C1219] text-[#CBD5E1] hover:border-[#3E5068]'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Charter a Venture (T1→T20)</span>
            </button>
            <button
              type="button"
              data-testid="company-tab-house"
              aria-pressed={section === 'house'}
              onClick={() => setSection('house')}
              className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                section === 'house'
                  ? 'border-[#D98A2B] bg-[#1F190F] text-[#F8DC9F]'
                  : 'border-[#253142] bg-[#0C1219] text-[#CBD5E1] hover:border-[#3E5068]'
              }`}
            >
              <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>House &amp; Politics</span>
            </button>
          </nav>
        </div>

        {section === 'house' ? (
          <CompanyDynastyTab
            state={state}
            catalog={catalog}
            commit={onCommitExpansionState}
          />
        ) : (
          <section
            data-testid="business-founder-cta"
            className="rounded-xl border border-[#253142] bg-[#111720] p-5 space-y-4"
          >
            <div className="space-y-1.5">
              <div className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#D98A2B]">
                Tier 1 Solo Shop → Tier 20 Galactic Megacorporation
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed max-w-2xl">
                Start as a single-person solo shop at Tier 1 and grow step by step into a Tier 20 Galactic Megacorporation. Once chartered, Company HQ unlocks live historical financial graphs, 12 company perks, dividend payout policy controls, era government tenders, C-suite executive hires, friendly or hostile rival buyouts, public IPO, and corporate PR campaigns.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-lg border border-[#223042] bg-[#0B1119] p-3 space-y-1">
                <div className="font-semibold text-white">1. Financial Analytics</div>
                <p className="text-[11px] text-[#8C9BAE]">
                  Interactive Recharts graphs tracking annual revenue, dividends, and branch expansion across decades.
                </p>
              </div>
              <div className="rounded-lg border border-[#223042] bg-[#0B1119] p-3 space-y-1">
                <div className="font-semibold text-white">2. 12 Company Perks</div>
                <p className="text-[11px] text-[#8C9BAE]">
                  Unlock Executive Lifestyle, Workforce, Market Power, and Passive Cash upgrades that compound yearly.
                </p>
              </div>
              <div className="rounded-lg border border-[#223042] bg-[#0B1119] p-3 space-y-1">
                <div className="font-semibold text-white">3. C-Suite, Tenders &amp; M&amp;A</div>
                <p className="text-[11px] text-[#8C9BAE]">
                  Bid on era government contracts, recruit C-suite officers, launch friendly or hostile takeovers, and go public at Tier 10.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {soloShopJob && (
                <button
                  type="button"
                  data-testid="business-start-solo-btn"
                  disabled={!elig?.eligible || Boolean(state.prison) || !state.alive}
                  onClick={() => onApplyJob(soloShopJob.id)}
                  className="min-h-[44px] px-5 rounded-lg bg-[#D98A2B] text-xs font-bold text-[#090B0E] hover:bg-[#EBBA61] disabled:opacity-45 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <span>Found Solo Shop (Tier 1)</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              )}
              {elig && !elig.eligible && elig.reasons.length > 0 && (
                <span className="text-xs text-[#E0A43E]">
                  Requirements: {elig.reasons.join(' · ')}
                </span>
              )}
            </div>
          </section>
        )}
      </div>
    );
  }

  const exitQuote=quoteBusinessExit(state,catalog);
  const managementLock = checkBusinessEmpireAccess(state, catalog);
  const advancedManagementLock = checkBusinessEmpireAccess(state, catalog, true);
  const actionsDisabled = Boolean(managementLock) || !onCommitExpansionState;
  const advancedDisabled = actionsDisabled || Boolean(advancedManagementLock);
  const canFund = (cost:number) => !snapshot.treasury.quarantined && snapshot.treasury.arrears===0 && snapshot.treasury.cash>=cost;
  const reserveReason = snapshot.treasury.arrears>0?'Pay company arrears first':'Insufficient company reserve';
  const visibleBranches = showAllBranches ? empire.branches : empire.branches.slice(0, 6);
  const nameChanged =
    draftName.trim().length >= 2 && draftName.trim() !== empire.companyName;

  const commitAction = (
    res: { state: typeof state; success: boolean; message: string },
    sfx: 'confirm' | 'credits' | 'promote' | 'victory' | 'alert' = 'confirm'
  ) => {
    if (!onCommitExpansionState) return;
    onCommitExpansionState(res.state, res.message, res.success ? sfx : 'alert');
  };

  const unlockedPerksSet = new Set(empire.unlockedPerkIds ?? []);
  const hiredExecsSet = new Set(empire.hiredExecutiveIds ?? []);
  const acquiredRivalsSet = new Set(empire.acquiredRivalIds ?? []);
  const filteredPerks =
    perkFilter === 'all'
      ? BUSINESS_PERKS
      : BUSINESS_PERKS.filter((p) => p.category === perkFilter);

  const govContract = getBusinessGovernmentContractPreview(state, catalog);
  const tenderAction=(withdraw:boolean)=>{
    const latest=latestStateRef.current;
    if(!latest||latest!==state){setTenderNotice('Tender or company terms changed. Review the current quote.');return;}
    const result=withdraw?withdrawBusinessGovernmentContract(latest,catalog,govContract):runBusinessGovernmentContract(latest,catalog,govContract);
    setTenderNotice(result.message);if(result.success)commitAction(result,'credits');
  };
  const tenderCard=<section className="rounded-xl border border-[#253142] bg-[#111720] p-3.5 sm:p-5 space-y-3 min-w-0" data-testid="business-gov-contract-card" data-phase={govContract.phase} data-branch-id={govContract.branchId} data-contract-id={govContract.contractId}>
    <div className="font-mono-tabular text-xs uppercase tracking-[0.08em] text-[#95E3CF] inline-flex items-center gap-1.5"><FileSignature size={15} aria-hidden="true" /> Sector government tender · {snapshot.contractsFulfilled} delivered</div>
    <h3 className="text-sm font-bold text-white">{govContract.agencyName}</h3>
    <p className="text-xs text-[#CBD5E1] break-words">{govContract.deliverable} · {catalog.planets.find(p=>p.id===govContract.planetId)?.name??'Recorded tender location'} · actual company branch required.</p>
    <p className="text-xs leading-relaxed text-[#CBD5E1]" data-testid="business-tender-quote">{govContract.phase==='bid'?'Procure using '+govContract.cost.toLocaleString()+' cr from company reserve and '+(state.sandboxRules?.unlimitedActions?0:1)+' AP. Later lawful delivery may earn '+govContract.payout.toLocaleString()+' cr for the company.':'Delivery due '+(govContract.dueYear===undefined?'in the recorded due year':formatGalacticYear(govContract.dueYear))+'. Receive '+govContract.payout.toLocaleString()+' cr in the company reserve upon lawful delivery, no second procurement fee, '+(state.sandboxRules?.unlimitedActions?0:1)+' AP.'} No immediate household payout.</p>
    <p className="text-xs text-[#CBD5E1]">Company reserve {govContract.companyCash.toLocaleString()} cr · outstanding arrears {govContract.companyArrears.toLocaleString()} cr.</p>
    <p data-testid="business-tender-margin" className="text-xs text-[#CBD5E1]">Expected company contract margin if lawfully delivered: {govContract.netMargin.toLocaleString()} cr (payout less procurement; excludes general annual overhead).</p>
    <p data-testid="business-tender-readiness" className="text-xs text-[#A9CBDB] break-words">{govContract.readiness}{govContract.operationYear!==undefined?' · Actual operating evidence: '+formatGalacticYear(govContract.operationYear):''}</p>
    {govContract.lockedReason&&<p data-testid="business-tender-lock" className="text-xs text-[#F4D18C]">{govContract.lockedReason}</p>}
    <button type="button" data-testid="business-fulfill-contract-btn" disabled={!onCommitExpansionState||!govContract.canFulfill} onClick={()=>tenderAction(false)} className="w-full min-h-[44px] px-3 rounded-lg border border-[#2A5A46] bg-[#0D1A15] text-sm font-semibold text-[#86EFAC] disabled:opacity-60">
      {govContract.phase==='bid'?'Accept tender · '+govContract.cost.toLocaleString()+' cr company reserve':'Deliver tender · '+actionCostLabel(state,1,0)}
    </button>
    {govContract.phase==='delivery'&&<><button type="button" data-testid="business-withdraw-contract-btn" disabled={!govContract.canWithdraw||!onCommitExpansionState} onClick={()=>tenderAction(true)} className="min-h-[44px] w-full rounded border border-white/15 p-2 text-xs font-semibold text-[#CBD5E1] disabled:opacity-55">Withdraw tender · no refund, payout or AP cost</button>{govContract.withdrawReason&&<p className="text-xs text-[#F4D18C]">{govContract.withdrawReason}</p>}</>}
    {tenderNotice&&<p data-testid="business-tender-feedback" role="status" className="text-xs text-[#95E3CF] break-words">{tenderNotice}</p>}
  </section>;
  const houseClout = state.tycoonEmpire?.houseClout ?? 0;

  const sectionTabs: Array<{
    id: CompanySectionId;
    label: string;
    meta?: string;
    icon: typeof Building2;
  }> = [
    { id: 'overview', label: 'Overview', meta: `T${snapshot.tier}`, icon: Building2 },
    { id: 'analytics', label: 'Charts', meta: `${snapshot.history.length}y`, icon: BarChart3 },
    {
      id: 'perks',
      label: 'Perks',
      meta: `${snapshot.unlockedPerkCount}/${BUSINESS_PERKS.length}`,
      icon: Award,
    },
    {
      id: 'ops',
      label: 'Board & M&A',
      meta: `${snapshot.hiredExecutiveCount}/4`,
      icon: Briefcase,
    },
    {
      id: 'house',
      label: 'House',
      meta: houseClout > 0 ? `${houseClout}` : undefined,
      icon: Crown,
    },
  ];

  return (
    <div id="business-empire-hq" className="space-y-4" data-testid="business-company-hq">
        <HoldingDecisions state={state} catalog={catalog} commit={onCommitExpansionState} />
        {govContract.phase==='delivery'&&tenderCard}
      {/* Persistent Company HQ Header + 5-Section Switcher */}
      <div className="rounded-xl border border-[#3B3021] bg-[#111720] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#D98A2B] flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {snapshot.stageLabel} · Tier {snapshot.tier}/20 · {snapshot.industry.shortLabel}
              </span>
            </div>
            <h2 className="text-lg font-bold text-white truncate">{empire.companyName}</h2>
            <div className="font-mono-tabular text-xs text-[#94A3B8]">
              {snapshot.isPublic
                ? `Public Ticker $${empire.ticker} (${snapshot.sharePrice.toLocaleString()} cr/sh) · ${snapshot.founderEquityPct}% Founder Equity`
                : `Private Charter (${empire.ticker}) · ${snapshot.founderEquityPct}% Founder Equity · Founded ${formatGalacticYear(empire.foundedYear)}`}
            </div>
          </div>

          <div className="font-mono-tabular sm:text-right shrink-0 space-y-0.5">
            <div className="text-[11px] text-[#8C9BAE]">Company Valuation</div>
            <div
              data-testid="business-kpi-valuation"
              className="text-lg font-bold text-white"
            >
              {snapshot.valuation.toLocaleString()} cr
            </div>
            <div className="text-xs text-[#4EBA87]">
              {snapshot.annualDividend.toLocaleString()} cr/yr owner dividend forecast
            </div>
          </div>
        </div>

        {managementLock ? <p role="status" className="text-xs text-[#E0A43E]">{managementLock} Your holdings remain yours.</p> : advancedManagementLock ? <p role="status" className="text-xs text-[#E0A43E]">Basic operations are available. Advanced executive and House actions unlock at age 18.</p> : null}
        <nav
          aria-label="Company HQ sections"
          className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-2 border-t border-white/[0.08]"
        >
          {sectionTabs.map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`company-tab-${tab.id}`}
                aria-pressed={active}
                onClick={() => setSection(tab.id)}
                className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-between gap-2 transition-colors ${
                  active
                    ? 'border-[#D98A2B] bg-[#1F190F] text-[#F8DC9F]'
                    : 'border-[#253142] bg-[#0C1219] text-[#CBD5E1] hover:border-[#3E5068]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{tab.label}</span>
                </span>
                {tab.meta && (
                  <span className="font-mono-tabular text-[11px] text-[#8C9BAE] shrink-0">
                    {tab.meta}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* SECTION 1: OVERVIEW & OPERATIONS */}
      {exitQuote && section === 'overview' && <section data-testid="company-sale-estimate" className="rounded-xl border border-[#B68C51]/45 bg-[#191710] p-4 space-y-2">
        <h3 className="text-sm font-semibold text-[#F4D18C]">Business sale estimate</h3>
        <p className="text-2xl font-mono-tabular text-white">{exitQuote.netProceeds.toLocaleString()} cr <span className="text-xs text-[#B3B7C3]">net to you</span></p>
        <p className="text-xs text-[#B3B7C3]">Based on recurring income, trading history, market conditions, transferable assets and your {exitQuote.founderEquityPct}% ownership. Not the full headline valuation. Leaving this career transfers the company, including its corporate deeds.</p>
        {exitQuote.yearsOperating===0 && <p className="text-xs text-[#F4D18C]">A newly founded company has no earned goodwill until it has completed a trading year.</p>}
      </section>}
      {section === 'overview' && <CompanyTreasuryCard state={state} catalog={catalog} snapshot={snapshot} commit={onCommitExpansionState} />}

      {section === 'overview' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#253142] bg-[#111720] p-4 sm:p-5 space-y-4">
            {/* Charter Name Editor */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
              <div className="flex-1 min-w-0 space-y-1.5">
                <label
                  htmlFor="business-company-name-input"
                  className="block font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#8C9BAE]"
                >
                  Company Charter Name
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="business-company-name-input"
                    data-testid="business-company-name-input"
                    type="text"
                    maxLength={42}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    disabled={actionsDisabled}
                    placeholder="Enter company name"
                    className="min-h-[44px] flex-1 min-w-0 rounded-lg border border-[#2A394D] bg-[#0B1118] px-3 text-sm font-semibold text-white placeholder:text-[#64748B] focus:border-[#D98A2B] focus:outline-none"
                  />
                  <button
                    type="button"
                    data-testid="business-save-name-btn"
                    disabled={actionsDisabled || !nameChanged}
                    onClick={() =>
                      commitAction(renameBusinessEmpire(state, catalog, draftName), 'confirm')
                    }
                    className="min-h-[44px] px-3.5 rounded-lg border border-[#D98A2B]/60 bg-[#1B1710] text-xs font-semibold text-[#F4D18C] hover:bg-[#2A2216] disabled:opacity-40 break-words text-right shrink-0"
                  >
                    Save Name
                  </button>
                </div>
              </div>

              <div className="font-mono-tabular text-xs text-[#94A3B8] sm:text-right shrink-0 space-y-0.5">
                <div className="text-white font-semibold">
                  Lifetime Divs: {empire.lifetimeDividends.toLocaleString()} cr
                </div>
                <div className="text-[11px] text-[#8C9BAE]">
                  {snapshot.costDiscountPct > 0
                    ? `${snapshot.costDiscountPct}% capex discount · `
                    : ''}
                  {snapshot.taxReliefPct > 0
                    ? `-${Math.round(snapshot.taxReliefPct * 100)}% tax relief`
                    : `Growth ${snapshot.annualCompoundingPct >= 0 ? '+' : ''}${snapshot.annualCompoundingPct.toFixed(1)}%/yr`}
                </div>
              </div>
            </div>

            <div data-testid="company-year-opportunity" className="rounded-xl border border-[#253142] bg-[#0C1219] p-3 flex flex-wrap gap-2 items-center justify-between">
              <div className="min-w-0 text-xs">
                <div className="font-semibold text-white">This year's company opportunity</div>
                <div className="text-[#94A3B8]">{govContract.canFulfill ? (govContract.phase==='bid'?`Tender procurement · ${govContract.cost.toLocaleString()} cr company reserve; possible company receipt next year`:`Tender delivery · ${govContract.payout.toLocaleString()} cr to company reserve`) : govContract.lockedReason}</div>
              </div>
              <button type="button" onClick={() => setSection('ops')} className="min-h-[44px] rounded-lg border border-[#253142] px-3 text-xs text-white">View board &amp; tenders</button>
            </div>

            {/* 4 Tabular KPI Readouts */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="rounded-xl border border-[#223042] bg-[#0C1219] p-3">
                <div className="text-[11px] text-[#8C9BAE]">Projected operating receipts</div>
                <div
                  data-testid="business-kpi-revenue"
                  className="font-mono-tabular text-base font-bold text-[#E0A43E] mt-0.5"
                >
                  {snapshot.annualRevenue.toLocaleString()} cr
                </div>
                <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  {snapshot.annualOperatingLoss>0 ? "Operating loss "+snapshot.annualOperatingLoss.toLocaleString()+" cr" : "Net "+snapshot.annualNetProfit.toLocaleString()+" cr ("+snapshot.profitMarginPct+"% margin)"}
                  <br />Projected operating expenses (incl. management): {snapshot.annualOperatingCost.toLocaleString()} cr
                  <br />{snapshot.annualOwnerCompensation>0 ? "Your compensation" : "Management compensation"}: {snapshot.annualManagementCompensation.toLocaleString()} / {snapshot.managementCompensationTarget.toLocaleString()} cr target
                  <br />Projected company venue receipts: {snapshot.annualVenueNetProfit.toLocaleString()} cr{snapshot.annualVenueEventReceipts>0?" + "+snapshot.annualVenueEventReceipts.toLocaleString()+" event cr this year":""}
                  <br />Branch markets: {snapshot.marketAdjustmentPct > 0 ? "+" : ""}{snapshot.marketAdjustmentPct}% core revenue
                </div>
              </div>

              <div className="rounded-xl border border-[#223042] bg-[#0C1219] p-3">
                <div className="text-[11px] text-[#8C9BAE]">Workforce</div>
                <div
                  data-testid="business-kpi-staff"
                  className="font-mono-tabular text-base font-bold text-[#7DD3FC] mt-0.5"
                >
                  {snapshot.staffCount.toLocaleString()}{' '}
                  <span className="text-xs font-normal text-[#64748B]">
                    / {snapshot.maxStaff.toLocaleString()}
                  </span>
                </div>
                <div className="font-mono-tabular text-[11px] text-[#64748B]">
                  {snapshot.tier === 1 ? 'Solo owner-operator' : `Tier ${snapshot.tier} · ${snapshot.stageLabel}`}
                </div>
              </div>

              <div className="rounded-xl border border-[#223042] bg-[#0C1219] p-3">
                <div className="text-[11px] text-[#8C9BAE]">Planetary Branches</div>
                <div
                  data-testid="business-kpi-branches"
                  className="font-mono-tabular text-base font-bold text-white mt-0.5"
                >
                  {snapshot.branchCount}{' '}
                  <span className="text-xs font-normal text-[#64748B]">
                    / {snapshot.maxBranches}
                  </span>
                </div>
                <div className="font-mono-tabular text-[11px] text-[#64748B]">
                  {snapshot.venueSynergyPct > 0
                    ? `+${snapshot.venueSynergyPct}% venue synergy`
                    : 'Off-world network'}
                </div>
              </div>

              <div className="rounded-xl border border-[#223042] bg-[#0C1219] p-3">
                <div className="text-[11px] text-[#8C9BAE]">Owner dividend forecast</div>
                <div
                  data-testid="business-kpi-dividend"
                  className="font-mono-tabular text-base font-bold text-[#4EBA87] mt-0.5"
                >
                  {snapshot.annualDividend.toLocaleString()} cr
                </div>
                <div className="font-mono-tabular text-[11px] text-[#64748B]">
                  {Math.round(snapshot.effectiveDividendRate * 100)}% target profit share, subject to company reserves and arrears · {snapshot.founderEquityPct}% ownership
                </div>
              </div>
            </div>

            {snapshot.heatMarginPenaltyPct > 0 && (
              <div
                data-testid="business-heat-scrutiny-banner"
                className="rounded-lg border border-[#D98A2B]/45 bg-[#1B140A] px-3.5 py-2.5 text-xs text-[#F4D18C]"
              >
                <span className="font-semibold">Regulatory Scrutiny:</span> High Galactic Heat is
                cutting corporate profit margin by{' '}
                <span className="font-mono-tabular font-bold">-{snapshot.heatMarginPenaltyPct}%</span>.
                Cool Heat via Bacta Relief PR campaigns or by recruiting a Chief Legal Counsel (CLO).
              </div>
            )}

            {/* Dividend Policy Toggle */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#8C9BAE]">
                  Dividend policy · subject to reserves
                </div>
                <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  {Math.round(snapshot.effectiveDividendRate * 100)}% of Profit ·{' '}
                  {snapshot.annualCompoundingPct >= 0 ? '+' : ''}
                  {snapshot.annualCompoundingPct.toFixed(1)}%/yr Valuation Growth
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {BUSINESS_DIVIDEND_POLICIES.map((pol) => {
                  const selected = snapshot.dividendPolicy.id === pol.id;
                  return (
                    <button
                      key={pol.id}
                      type="button"
                      data-testid={`business-policy-${pol.id}`}
                      disabled={actionsDisabled}
                      onClick={() =>
                        commitAction(setBusinessDividendPolicy(state, catalog, pol.id), 'confirm')
                      }
                      className={`min-h-[52px] rounded-lg border px-3 py-2 text-left transition-colors ${
                        selected
                          ? 'border-[#4EBA87] bg-[#0D1E18] text-white'
                          : 'border-[#253142] bg-[#0C1219] text-[#CBD5E1] hover:border-[#3E5068]'
                      } disabled:opacity-45`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">{pol.label}</span>
                        <span className="font-mono-tabular text-[11px] text-[#4EBA87]">
                          {Math.round(pol.payoutRate * 100)}% / +{pol.annualCompoundingPct}%
                        </span>
                      </div>
                      <div className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                        {pol.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Industry Sector Selector */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#8C9BAE]">
                  Industry Sector
                </div>
                <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  ×{snapshot.industry.revenueMult.toFixed(2)} Revenue · ×
                  {snapshot.industry.valuationMult.toFixed(2)} Valuation
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {BUSINESS_INDUSTRIES.map((ind) => {
                  const selected = ind.id === empire.industryId;
                  return (
                    <button
                      key={ind.id}
                      type="button"
                      data-testid={`business-industry-${ind.id}`}
                      disabled={actionsDisabled}
                      onClick={() =>
                        commitAction(setBusinessIndustry(state, catalog, ind.id), 'confirm')
                      }
                      className={`min-h-[44px] rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                        selected
                          ? 'border-[#D98A2B] bg-[#1F190F] text-[#F8DC9F]'
                          : 'border-[#253142] bg-[#0C1219] text-[#CBD5E1] hover:border-[#3E5068]'
                      } disabled:opacity-45`}
                    >
                      {ind.shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-[#94A3B8]">{snapshot.industry.description}</p>
            </div>

            {/* Corporate Growth Actions Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* 1. Hire Staff */}
              <button
                type="button"
                data-testid="business-hire-btn"
                disabled={
                  actionsDisabled ||
                  !snapshot.canHire ||
                  !canFund(snapshot.hireBatchCost)
                }
                onClick={() => commitAction(hireBusinessStaff(state, catalog), 'promote')}
                className="min-h-[56px] rounded-xl border border-[#26384E] bg-[#0E1722] hover:border-[#38BDF8] px-3.5 py-2.5 text-left transition-colors disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#7DD3FC] shrink-0" aria-hidden="true" />
                    <span>
                      {snapshot.canHire
                        ? `Hire +${snapshot.hireBatchSize.toLocaleString()} Staff`
                        : 'Hiring Desk'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#94A3B8] leading-snug">
                    {snapshot.canHire
                      ? (canFund(snapshot.hireBatchCost)?`Grow workforce toward ${snapshot.maxStaff.toLocaleString()} cap · 0 AP`:reserveReason)
                      : snapshot.hireLockedReason}
                  </div>
                </div>
                {snapshot.canHire && (
                  <span className="font-mono-tabular text-xs font-bold text-[#7DD3FC] break-words text-right shrink-0">
                    {snapshot.hireBatchCost.toLocaleString()} cr reserve
                  </span>
                )}
              </button>

              {/* 2. Open Planetary Branch */}
              <button
                type="button"
                data-testid="business-branch-btn"
                disabled={
                  actionsDisabled ||
                  !snapshot.canOpenBranch ||
                  !canFund(snapshot.branchOpenCost)
                }
                onClick={() => commitAction(openBusinessBranch(state, catalog), 'promote')}
                className="min-h-[56px] rounded-xl border border-[#3B3021] bg-[#14110B] hover:border-[#E0A43E] px-3.5 py-2.5 text-left transition-colors disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Globe2 className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                    <span>
                      {snapshot.canOpenBranch && snapshot.nextBranchPlanetName
                        ? `Open Branch: ${snapshot.nextBranchPlanetName}`
                        : 'Planetary Branches'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#94A3B8] leading-snug">
                    {snapshot.canOpenBranch
                      ? (canFund(snapshot.branchOpenCost)?'Expand off-world footprint & recurring revenue · 0 AP':reserveReason)
                      : snapshot.branchLockedReason}
                  </div>
                </div>
                {snapshot.canOpenBranch && (
                  <span className="font-mono-tabular text-xs font-bold text-[#E0A43E] break-words text-right shrink-0">
                    {snapshot.branchOpenCost.toLocaleString()} cr reserve
                  </span>
                )}
              </button>

              {/* 3. Public IPO or Share Buyback */}
              {!snapshot.isPublic ? (
                <button
                  type="button"
                  data-testid="business-ipo-btn"
                  disabled={actionsDisabled || !snapshot.canLaunchIPO}
                  onClick={() => commitAction(launchBusinessIPO(state, catalog), 'victory')}
                  className="min-h-[56px] rounded-xl border border-[#2A4B3E] bg-[#0D1A15] hover:border-[#4EBA87] px-3.5 py-2.5 text-left transition-colors disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Rocket className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" aria-hidden="true" />
                      <span>Launch Public IPO (${empire.ticker})</span>
                    </div>
                    <div className="text-[11px] text-[#94A3B8] leading-snug">
                      {snapshot.canLaunchIPO
                        ? 'Float 30% equity for company reserve capital, not personal cash · 0 AP'
                        : snapshot.ipoLockedReason}
                    </div>
                  </div>
                  {snapshot.canLaunchIPO && (
                    <span className="font-mono-tabular text-xs font-bold text-[#4EBA87] break-words text-right shrink-0">
                      +{snapshot.ipoProceedsEstimate.toLocaleString()} cr reserve
                    </span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="business-buyback-btn"
                  disabled={
                    actionsDisabled ||
                    !snapshot.canBuyback ||
                    !canFund(snapshot.buybackCost)
                  }
                  onClick={() => commitAction(buybackBusinessShares(state, catalog), 'credits')}
                  className="min-h-[56px] rounded-xl border border-[#2A4B3E] bg-[#0D1A15] hover:border-[#4EBA87] px-3.5 py-2.5 text-left transition-colors disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" aria-hidden="true" />
                      <span>
                        {snapshot.canBuyback
                          ? `Buy Back +5% Shares (${snapshot.founderEquityPct}% → ${Math.min(100, snapshot.founderEquityPct + 5)}%)`
                          : 'Share buyback unavailable'}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#94A3B8] leading-snug">
                      {snapshot.canBuyback
                        ? (canFund(snapshot.buybackCost)?'Lift dividend share and board control · 0 AP':reserveReason)
                        : `Listed as $${empire.ticker} at ${snapshot.sharePrice.toLocaleString()} cr/share`}
                    </div>
                  </div>
                  {snapshot.canBuyback && (
                    <span className="font-mono-tabular text-xs font-bold text-[#4EBA87] break-words text-right shrink-0">
                      {snapshot.buybackCost.toLocaleString()} cr reserve
                    </span>
                  )}
                </button>
              )}

              {/* 4. Annual Expansion Drive */}
              <button
                type="button"
                data-testid="business-drive-btn"
                disabled={
                  actionsDisabled ||
                  !snapshot.canRunExpansionDrive ||
                  !canFund(snapshot.expansionDriveCost)
                }
                onClick={() => commitAction(runBusinessExpansionDrive(state, catalog), 'credits')}
                className="min-h-[56px] rounded-xl border border-[#2E384B] bg-[#0F1520] hover:border-[#A78BFA] px-3.5 py-2.5 text-left transition-colors disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" aria-hidden="true" />
                    <span>
                      {snapshot.canRunExpansionDrive
                        ? 'Annual Expansion Drive'
                        : 'Expansion Drive Unavailable'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#94A3B8] leading-snug">
                    {snapshot.canRunExpansionDrive
                      ? (canFund(snapshot.expansionDriveCost)?`+4 points valuation, +${snapshot.driveMeritReward} Merit, +3 Morale (${state.sandboxRules?.unlimitedActions?0:1} AP, 1/yr)`:reserveReason)
                      : isOutOfActions(state) ? 'Requires 1 AP' : 'Available again next year'}
                  </div>
                </div>
                {snapshot.canRunExpansionDrive && (
                  <span className="font-mono-tabular text-xs font-bold text-[#C4B5FD] break-words text-right shrink-0">
                    {snapshot.expansionDriveCost.toLocaleString()} cr reserve
                  </span>
                )}
              </button>
            </div>

            {/* Active Planetary Branches Hairline List */}
            <div className="rounded-xl border border-[#223042] bg-[#0B1119] divide-y divide-white/[0.06]">
              <div className="px-3.5 py-2 flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#8C9BAE]">
                  Operating Footprint ({empire.branches.length} World{empire.branches.length === 1 ? '' : 's'})
                </span>
                {empire.branches.length > 6 && (
                  <button
                    type="button"
                    onClick={() => setShowAllBranches((prev) => !prev)}
                    className="text-[11px] font-semibold text-[#E0A43E] hover:underline"
                  >
                    {showAllBranches ? 'Show Fewer' : `Show All (${empire.branches.length})`}
                  </button>
                )}
              </div>
              {visibleBranches.map((branch) => (
                <div
                  key={branch.planetId}
                  className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="font-semibold text-white truncate">{branch.planetName}</span>
                    <span className="font-mono-tabular text-[11px] text-[#8C9BAE]">
                      {branch.isHeadquarters ? 'Headquarters' : 'Regional Branch'}
                    </span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#64748B] break-words text-right shrink-0">
                    Market {getCompanyMarketAdjustment(state, catalog, [branch.planetId]) > 0 ? "+" : ""}{getCompanyMarketAdjustment(state, catalog, [branch.planetId])}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Owned Venues Portfolio & Local Market Synergy */}
          {hasCompany && (
            <CollapsibleSection
              id="career-business-portfolio"
              sectionKey="path_career_business_portfolio"
              defaultOpen={(state.ownedVenues ?? []).length > 0}
              testId="business-owner-portfolio-hub"
              title="Company venues & local deeds"
              subtitle="Corporate net receipts enter Company HQ once; +3% core revenue per registered venue (up to six)."
              meta={`${snapshot.venueCount}/${snapshot.maxVenues} company deeds`}
              metaAccentClass="text-[#D98A2B]"
              icon={<Store className="w-4 h-4 text-[#D98A2B] shrink-0" aria-hidden="true" />}
              borderClass="border-[#253142]"
              bgClass="bg-[#111720]"
            >
              <div className="p-4 sm:p-5 space-y-4">
                {onOpenVenues && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      data-testid="career-open-venues-btn"
                      onClick={onOpenVenues}
                      className="min-h-[44px] px-4 rounded-lg bg-[#D98A2B] text-xs font-bold text-[#090B0E] hover:bg-[#EBBA61] inline-flex items-center justify-center gap-1.5 break-words text-right shrink-0"
                    >
                      <span>
                        {businessPortfolio.ownedCount > 0 ? 'View Life venues' : 'View Life deed market'}
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                )}

                <div
                  data-testid="career-business-local-market-strip"
                  className="rounded-xl border border-[#223347] bg-[#0B121C] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="font-mono-tabular text-[#CBD5E1]">
                    Local Market ({businessPortfolio.localMarketPlanetName}):{' '}
                    <strong
                      className={
                        businessPortfolio.localMarketMultiplier >= 1.1
                          ? 'text-[#4EBA87]'
                          : businessPortfolio.localMarketMultiplier >= 0.94
                            ? 'text-[#E0A43E]'
                            : 'text-[#F07171]'
                      }
                    >
                      {businessPortfolio.localMarketTierLabel} (
                      {formatMarketMultiplierPct(businessPortfolio.localMarketMultiplier)})
                    </strong>
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                    Company net receipts:{' '}
                    <strong className="text-[#4EBA87]">
                      {snapshot.annualVenueNetProfit.toLocaleString()} cr/yr forecast
                    </strong>{' '}
                    · {snapshot.venueSynergyPct}% core revenue synergy · Deed Discount: {businessPortfolio.deedDiscountPct}%
                  </div>
                </div>

                {(state.ownedVenues ?? []).length === 0 ? (
                  <div className="rounded-xl border border-[#253142] bg-[#0C1219] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-white">No Venues Acquired Yet</div>
                      <p className="text-xs text-[#94A3B8]">
                        Start with a Tier 1 cantina and expand to casinos, drydocks and refineries as your career advances. Deeds contribute to company profit, not a second personal income stream.
                      </p>
                    </div>
                    {onOpenVenues && (
                      <button
                        type="button"
                        onClick={onOpenVenues}
                        className="min-h-[44px] px-4 rounded-lg border border-[#E0A43E]/60 bg-[#1B1710] text-xs font-semibold text-[#F4D18C] hover:bg-[#2A2216] break-words text-right shrink-0"
                      >
                        Browse Venue Deeds
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {getUniqueVenues(state.ownedVenues??[],catalog).map((venue) => {
                      const transfer=getVenueTransferOffer(state,venue,catalog);
                      const netProfit = computeVenueAnnualNetProfit(venue, state, catalog);
                      const venueDemandMult = getVenueMarketDemandMultiplier(venue, state, catalog);
                      const eventUsed = venue.lastEventYear === state.currentYear;
                      const secCost = venue.securityTier === 1 ? 1600 : 3200;
                      const policyLabel =
                        venue.operatingPolicy === 'shadow_front'
                          ? 'Shadow Front (1.65x · +3 Heat)'
                          : venue.operatingPolicy === 'high_roller'
                            ? 'High-Roller (1.3x)'
                            : 'Legitimate (1.0x · 0 Heat)';
                      return (
                        <div
                          key={venue.id}
                          data-testid={`career-venue-card-${venue.id}`}
                          className="rounded-xl border border-[#253142] bg-[#0C1219] p-3.5 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-white break-words">{venue.name}</div>
                              <div className="text-xs text-[#D8C697]">{venue.companyOwned?'Company deed · HQ receipts and dividends':'Personal deed · separate passive income'}</div>
                              <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                                Security Tier {venue.securityTier}/3 · {policyLabel}
                              </div>
                              <div
                                className={`font-mono-tabular text-[11px] mt-0.5 ${
                                  venueDemandMult >= 1.12
                                    ? 'text-[#4EBA87]'
                                    : venueDemandMult >= 0.95
                                      ? 'text-[#E0A43E]'
                                      : 'text-[#F07171]'
                                }`}
                              >
                                Local Demand: ×{venueDemandMult.toFixed(2)} (
                                {formatMarketMultiplierPct(venueDemandMult)}) on {venue.planet}
                              </div>
                            </div>
                            <span className="font-mono-tabular text-xs font-bold text-[#4EBA87] break-words text-right shrink-0">
                              {netProfit.toLocaleString()} cr/yr forecast
                            </span>
                          </div>

                          {onCommitExpansionState && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                              <button
                                type="button"
                                disabled={
                                  state.age<18 ||
                                  venue.securityTier >= 3 ||
                                  (venue.companyOwned ? !canFund(secCost) : state.credits < secCost) ||
                                  Boolean(state.prison) ||
                                  !state.alive
                                }
                                onClick={() => {
                                  const res = manageVenueBusiness(state, venue.id, 'upgrade_security', catalog);
                                  onCommitExpansionState(
                                    res.state,
                                    res.summary,
                                    res.state !== state ? 'promote' : 'alert'
                                  );
                                }}
                                className="min-h-[44px] rounded-lg border border-[#2C3E55] bg-[#152130] px-2 text-[11px] font-semibold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40 whitespace-nowrap"
                              >
                                {venue.securityTier >= 3
                                  ? 'Max Security'
                                  : `Sec T${venue.securityTier + 1} (${secCost.toLocaleString()} cr, ${venue.companyOwned ? "company reserve" : "household"})`}
                              </button>

                              <button
                                type="button"
                                disabled={state.age<18||Boolean(state.prison) || !state.alive}
                                onClick={() => {
                                  const res = manageVenueBusiness(state, venue.id, 'cycle_policy', catalog);
                                  onCommitExpansionState(res.state, res.summary, 'nav');
                                }}
                                className="min-h-[44px] rounded-lg border border-[#3C3222] bg-[#211B12] px-2 text-[11px] font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                              >
                                Switch Policy
                              </button>

                              <button
                                type="button"
                                disabled={
                                  state.age<18 ||
                                  eventUsed ||
                                  isOutOfActions(state) ||
                                  Boolean(state.prison) ||
                                  !state.alive
                                }
                                onClick={() => {
                                  const res = manageVenueBusiness(state, venue.id, 'host_special_event', catalog);
                                  onCommitExpansionState(
                                    res.state,
                                    res.summary,
                                    res.state !== state ? 'credits' : 'alert'
                                  );
                                }}
                                className="min-h-[44px] rounded-lg border border-[#284D42] bg-[#122620] px-2 text-[11px] font-semibold text-[#86EFAC] hover:border-[#4EBA87] disabled:opacity-40 whitespace-nowrap"
                              >
                                {eventUsed?'Gala Hosted':venue.companyOwned?'Gala · 1 AP / HQ receipts':'Gala · 1 AP / +Cr'}
                              </button>
                            </div>
                          )}
                          {!venue.companyOwned&&onCommitExpansionState&&<div className="space-y-1">
                            <button type="button" data-testid={'career-venue-transfer-'+venue.id} disabled={!transfer.allowed} onClick={()=>{
                              const r=manageVenueBusiness(state,venue.id,'transfer_to_company',catalog);
                              onCommitExpansionState(r.state,r.summary,r.state!==state?'promote':'alert');
                            }} className="w-full min-h-[44px] rounded-lg border border-[#68502F] text-xs text-[#F4D18C] disabled:opacity-45">Register with Company HQ · No new deed fee</button>
                            {!transfer.allowed&&<p className="text-[11px] text-[#9FB0C3]">{transfer.reason}</p>}
                          </div>}
                        </div>
                      );
                    })}
                  </div>
                )}
                {onCommitExpansionState&&<VenueDeedMarket state={state} catalog={catalog}
                  commit={(next,message,success)=>onCommitExpansionState(next,message,success?'promote':'alert')}/>}
              </div>
            </CollapsibleSection>
          )}
        </div>
      )}

      {/* SECTION 2: RECHARTS FINANCIAL HISTORY GRAPH */}
      {section === 'analytics' && (
        <Suspense
          fallback={
            <div className="rounded-xl border border-white/[0.08] bg-[#10151E] p-6 text-xs font-mono-tabular text-[#94A3B8]">
              Loading financial analytics...
            </div>
          }
        >
          <BusinessAnalyticsChart
            companyName={empire.companyName}
            history={snapshot.history}
          />
        </Suspense>
      )}

      {/* SECTION 3: 12 UNLOCKABLE COMPANY PERKS (4 CATEGORIES) */}
      {section === 'perks' && (
        <div className="rounded-xl border border-[#253142] bg-[#111720] p-4 sm:p-5 space-y-4" data-testid="business-perks-panel">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#D98A2B]">
                Company Perks &amp; Corporate Infrastructure
              </div>
              <h3 className="text-sm font-bold text-white mt-0.5">
                {snapshot.unlockedPerkCount} of {BUSINESS_PERKS.length} Perks Active
              </h3>
            </div>
            <div className="font-mono-tabular text-xs text-[#94A3B8]">
              Current Tier: T{snapshot.tier} · Company reserve: {snapshot.treasury.cash.toLocaleString()} cr
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setPerkFilter('all')}
              className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold transition-colors ${
                perkFilter === 'all'
                  ? 'border-[#D98A2B] bg-[#1F190F] text-[#F8DC9F]'
                  : 'border-[#253142] bg-[#0C1219] text-[#CBD5E1] hover:border-[#3E5068]'
              }`}
            >
              All ({BUSINESS_PERKS.length})
            </button>
            {BUSINESS_PERK_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                data-testid={`business-perk-filter-${cat.id}`}
                onClick={() => setPerkFilter(cat.id)}
                className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold transition-colors ${
                  perkFilter === cat.id
                    ? 'border-[#D98A2B] bg-[#1F190F] text-[#F8DC9F]'
                    : 'border-[#253142] bg-[#0C1219] text-[#CBD5E1] hover:border-[#3E5068]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {filteredPerks.map((perk) => {
              const owned = unlockedPerksSet.has(perk.id);
              const tierMet = snapshot.tier >= perk.minTier;
              const canAfford = canFund(perk.cost);
              return (
                <div
                  key={perk.id}
                  data-testid={`business-perk-card-${perk.id}`}
                  className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                    owned
                      ? 'border-[#2A5A46] bg-[#0D1A15]'
                      : 'border-[#223042] bg-[#0C1219]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-bold text-white">{perk.name}</div>
                      <span className="font-mono-tabular text-[11px] text-[#8C9BAE] break-words text-right shrink-0">
                        {perk.categoryLabel} · T{perk.minTier}+
                      </span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8] leading-relaxed">{perk.summary}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                    <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                      {owned ? 'Active Permanently' : `${perk.cost.toLocaleString()} cr`}
                    </span>
                    {owned ? (
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold text-[#4EBA87]">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Unlocked</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        data-testid={`business-unlock-perk-${perk.id}`}
                        disabled={advancedDisabled || !tierMet || !canAfford}
                        onClick={() =>
                          commitAction(unlockBusinessPerk(state, catalog, perk.id), 'promote')
                        }
                        className="min-h-[44px] px-3.5 rounded-lg border border-[#D98A2B]/60 bg-[#1B1710] text-xs font-semibold text-[#F4D18C] hover:bg-[#2A2216] disabled:opacity-40 whitespace-nowrap"
                      >
                        {!tierMet ? `Requires Tier ${perk.minTier}` : !canAfford?reserveReason:'Unlock Perk'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 4: GOVERNMENT TENDERS, C-SUITE HIRES, RIVAL BUYOUTS & CORPORATE PR */}
      {section === 'ops' && (
        <div className="space-y-4" data-testid="business-ops-panel">
          {govContract.phase==='bid'&&tenderCard}

          {/* C-Suite Executive Board */}
          <div className="rounded-xl border border-[#253142] bg-[#111720] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#7DD3FC] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>C-Suite Executive Board</span>
                </div>
                <h3 className="text-sm font-bold text-white mt-0.5">
                  Recruit Senior Officers ({snapshot.hiredExecutiveCount}/{BUSINESS_EXECUTIVES.length})
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {BUSINESS_EXECUTIVES.map((exec) => {
                const hired = hiredExecsSet.has(exec.id);
                const tierMet = snapshot.tier >= exec.minTier;
                const canAfford = canFund(exec.hireCost);
                return (
                  <div
                    key={exec.id}
                    data-testid={`business-exec-card-${exec.id}`}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                      hired ? 'border-[#254E63] bg-[#0C1822]' : 'border-[#223042] bg-[#0C1219]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">
                          {exec.roleTitle} ({exec.shortTitle})
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[#8C9BAE]">
                          Tier {exec.minTier}+
                        </span>
                      </div>
                      <p className="text-[11px] text-[#94A3B8] leading-relaxed">{exec.summary}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                      <span className="font-mono-tabular text-xs font-semibold text-[#7DD3FC]">
                        {hired ? 'On Board' : `${exec.hireCost.toLocaleString()} cr retainer`}
                      </span>
                      {hired ? (
                        <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold text-[#4EBA87]">
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Appointed</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          data-testid={`business-hire-exec-${exec.id}`}
                          disabled={advancedDisabled || !tierMet || !canAfford}
                          onClick={() =>
                            commitAction(hireBusinessExecutive(state, catalog, exec.id), 'promote')
                          }
                          className="min-h-[44px] px-3.5 rounded-lg border border-[#2C4B68] bg-[#122232] text-xs font-semibold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40 whitespace-nowrap"
                        >
                          {!tierMet ? `Requires Tier ${exec.minTier}` : !canAfford?reserveReason:`Recruit ${exec.shortTitle}`}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rival Buyouts & Hostile Acquisitions */}
          <div className="rounded-xl border border-[#253142] bg-[#111720] p-4 sm:p-5 space-y-3.5">
            <div>
              <div className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#E0A43E] flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>M&amp;A Desk · Friendly Buyouts &amp; Hostile Takeovers</span>
              </div>
              <h3 className="text-sm font-bold text-white mt-0.5">
                {snapshot.acquiredRivalCount} of {BUSINESS_RIVALS.length} Competitors Absorbed
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {BUSINESS_RIVALS.map((rival) => {
                const acquired = acquiredRivalsSet.has(rival.id);
                const tierMet = snapshot.tier >= rival.minTier;
                const hostileCost = Math.round(rival.buyoutCost * 0.8);
                const canFriendly = tierMet && canFund(rival.buyoutCost);
                const canHostile = tierMet && canFund(hostileCost);
                return (
                  <div
                    key={rival.id}
                    data-testid={`business-rival-card-${rival.id}`}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                      acquired ? 'border-[#3B3021] bg-[#16120B]' : 'border-[#223042] bg-[#0C1219]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-white">{rival.name}</span>
                        <span className="font-mono-tabular text-[11px] text-[#8C9BAE] whitespace-nowrap">
                          {rival.sectorLabel} · T{rival.minTier}+
                        </span>
                      </div>
                      <p className="text-[11px] text-[#94A3B8] leading-relaxed">{rival.summary}</p>
                      <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                        +{rival.revenueBonusPct}% Revenue · +{rival.valuationBonusPct}% Valuation · +
                        {rival.staffGain.toLocaleString()} Staff
                      </div>
                    </div>
                    <div className="pt-2 border-t border-white/[0.06]">
                      {acquired ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                            Absorbed Subsidiary
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold text-[#4EBA87]">
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Acquired</span>
                          </span>
                        </div>
                      ) : !tierMet ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tabular text-xs text-[#8C9BAE]">
                            {rival.buyoutCost.toLocaleString()} cr
                          </span>
                          <span className="font-mono-tabular text-xs text-[#E0A43E]">
                            Requires Tier {rival.minTier}
                          </span>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            data-testid={`business-acquire-rival-${rival.id}`}
                            disabled={advancedDisabled || !canFriendly}
                            title={`Friendly buyout: ${rival.buyoutCost.toLocaleString()} cr (+1 House Clout, 0 Heat)`}
                            onClick={() =>
                              commitAction(
                                acquireBusinessRival(state, catalog, rival.id, 'friendly'),
                                'victory'
                              )
                            }
                            className="min-h-[44px] px-2.5 rounded-lg border border-[#2A5A46] bg-[#0D1A15] text-[11px] font-semibold text-[#86EFAC] hover:border-[#4EBA87] disabled:opacity-40 whitespace-nowrap"
                          >
                            Buyout ({Math.round(rival.buyoutCost / 1000)}k cr)
                          </button>
                          <button
                            type="button"
                            data-testid={`business-hostile-rival-${rival.id}`}
                            disabled={advancedDisabled || !canHostile}
                            title={`Hostile takeover: ${hostileCost.toLocaleString()} cr (+8 Galactic Heat, +3 House Clout)`}
                            onClick={() =>
                              commitAction(
                                acquireBusinessRival(state, catalog, rival.id, 'hostile'),
                                'victory'
                              )
                            }
                            className="min-h-[44px] px-2.5 rounded-lg border border-[#D98A2B]/60 bg-[#1B1710] text-[11px] font-semibold text-[#F4D18C] hover:bg-[#2A2216] disabled:opacity-40 whitespace-nowrap"
                          >
                            Hostile ({Math.round(hostileCost / 1000)}k cr)
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Corporate Philanthropy & Public PR Campaigns */}
          <div className="rounded-xl border border-[#253142] bg-[#111720] p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#4EBA87] flex items-center gap-1.5">
                  <Megaphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Corporate Philanthropy &amp; Public PR (1/yr)</span>
                </div>
                <h3 className="text-sm font-bold text-white mt-0.5">
                  {snapshot.canRunPrCampaign
                    ? 'Sponsor a Sector Campaign'
                    : 'This Year’s PR Campaign Completed'}
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {BUSINESS_PR_CAMPAIGNS.map((camp) => {
                const cost = getPrCampaignCost(camp, snapshot.tier);
                const tierMet = snapshot.tier >= camp.minTier;
                const canAfford = canFund(cost);
                return (
                  <div
                    key={camp.id}
                    data-testid={`business-pr-card-${camp.id}`}
                    className="rounded-xl border border-[#223042] bg-[#0C1219] p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-white">{camp.name}</span>
                        <span className="font-mono-tabular text-[11px] text-[#8C9BAE] shrink-0">
                          T{camp.minTier}+
                        </span>
                      </div>
                      <p className="text-[11px] text-[#94A3B8] leading-relaxed">{camp.summary}</p>
                    </div>
                    <button
                      type="button"
                      data-testid={`business-run-pr-${camp.id}`}
                      disabled={
                        actionsDisabled ||
                        !snapshot.canRunPrCampaign ||
                        !tierMet ||
                        !canAfford
                      }
                      onClick={() =>
                        commitAction(runBusinessPrCampaign(state, catalog, camp.id), 'confirm')
                      }
                      className="min-h-[44px] w-full px-3 rounded-lg border border-[#2A4B3E] bg-[#0D1A15] text-xs font-semibold text-[#86EFAC] hover:border-[#4EBA87] disabled:opacity-40"
                    >
                      {!snapshot.canRunPrCampaign
                        ? 'Used This Year'
                        : !tierMet
                          ? `Requires Tier ${camp.minTier}`
                          : !canAfford?reserveReason:`Sponsor (${cost.toLocaleString()} cr)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 5: ANCESTRAL HOUSE SEAT & DYNASTY POLITICS (MERGED FROM LEGACY CONSORTIUM) */}
      {section === 'house' && (
        <CompanyDynastyTab
          state={state}
          catalog={catalog}
          companyTaxReliefPct={snapshot.taxReliefPct}
          disabled={actionsDisabled}
          commit={onCommitExpansionState}
        />
      )}
    </div>
  );
}
