import { careerNetwork, interviewBrief } from '../../engine/careerNetwork';
import { isBusinessOwnerJob } from '../../engine/venuePortfolio';
import { classifyMilitaryCareer } from '../../engine/militaryCombat';
import React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Circle,
  Coins,
  Globe2,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  createJobEligibilityChecker,
  classifyCareerAuthorityTrack,
  getActiveFactionsForEra,
  getCharacterCareerTier,
  getEraById,
  getFactionById,
  getJobArchetype,
  getJobById,
  getJobsForEra,
  getRequiredPlanetsForJob,
  quoteCurrentVoyage,
  loadJobsForEra,
} from '../../engine/engine';
import { FactionCrestSvg } from '../FactionAndRankSvg';
import {
  CLONE_WARS_ERA_ID,
  GALACTIC_CIVIL_WAR_ERA_ID,
  JOB_BRANCH_OPTIONS,
  JOB_BRANCH_LABEL,
  TIER_BAND_OPTIONS,
  RISK_LABEL,
  TRACK_SHORT_LABEL,
  getEraDisplayLabel,
  getEraFilterOptions,
  formatJobSalary,
  buildJobRequirements,
  filterAndSortJobs,
} from './jobFilters';

const h = React.createElement;

function buildEffectiveCatalog(baseCatalog, selectedEraId, extraJobs) {
  if (!Array.isArray(extraJobs) || extraJobs.length === 0) {
    return baseCatalog;
  }
  const seen = new Set((baseCatalog.jobs ?? []).map((j) => j.id));
  const merged = [...(baseCatalog.jobs ?? [])];
  for (const job of extraJobs) {
    if (!seen.has(job.id)) {
      seen.add(job.id);
      merged.push(job);
    }
  }
  if (merged.length === (baseCatalog.jobs ?? []).length && selectedEraId) {
    return baseCatalog;
  }
  return {
    ...baseCatalog,
    jobs: merged,
  };
}

/**
 * @param {Object} props
 * @param {import('../../engine/types').CharacterState} props.state
 * @param {import('../../engine/types').GameCatalog} props.catalog
 * @param {boolean} [props.jobsLoading]
 * @param {(jobId: string) => void} props.onApplyJob
 * @param {(job: import('../../engine/types').JobData, approach: import('../../engine/careerNetwork').InterviewApproach) => void} [props.onPrepareInterview]
 * @param {(planetId: string) => void} [props.onTravelPlanet]
 * @param {(job: import('../../engine/types').JobData) => void} [props.onTogglePinGoal]
 * @param {string} [props.initialEraId]
 */
export function MobileJobBoardView({
  state,
  catalog,
  jobsLoading = false,
  onApplyJob,
  onTravelPlanet,
  onTogglePinGoal,
  onPrepareInterview,
  initialEraId,
}) {
  const defaultEraId =
    initialEraId ??
    (state.eraId === CLONE_WARS_ERA_ID || state.eraId === GALACTIC_CIVIL_WAR_ERA_ID
      ? state.eraId
      : state.eraId || CLONE_WARS_ERA_ID);

  const [selectedEraId, setSelectedEraId] = useState(defaultEraId);
  const [selectedFaction, setSelectedFaction] = useState('all');
  const [service, setService] = useState('all');
  const [selectedBranch, setSelectedBranch] = useState('all');
  const [selectedTierBand, setSelectedTierBand] = useState('all');
  const [jobSearch, setJobSearch] = useState('');
  const [eligibleJobsOnly, setEligibleJobsOnly] = useState(defaultEraId === state.eraId);
  const [visibleJobsCount, setVisibleJobsCount] = useState(12);
  const [eraJobsByEra, setEraJobsByEra] = useState(() =>
    catalog.jobs?.length > 0 ? { [state.eraId]: catalog.jobs } : {}
  );
  const [loadingEraId, setLoadingEraId] = useState(null);
  const [eraLoadError, setEraLoadError] = useState(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    setSelectedEraId(
      state.eraId === CLONE_WARS_ERA_ID || state.eraId === GALACTIC_CIVIL_WAR_ERA_ID
        ? state.eraId
        : state.eraId || CLONE_WARS_ERA_ID
    );
  }, [state.eraId]);

  useEffect(() => {
    if (catalog.jobs?.length > 0) {
      setEraJobsByEra((prev) => ({
        ...prev,
        [state.eraId]: catalog.jobs,
      }));
    }
  }, [state.eraId, catalog.jobs]);

  useEffect(() => {
    setSelectedFaction('all');
    setService('all');
    setSelectedBranch('all');
    setSelectedTierBand('all');
    setVisibleJobsCount(12);
    setEligibleJobsOnly(selectedEraId === state.eraId);
  }, [selectedEraId, state.eraId]);

  useEffect(() => {
    setVisibleJobsCount(12);
  }, [selectedFaction, service, selectedBranch, selectedTierBand, jobSearch, eligibleJobsOnly]);

  useEffect(() => {
    if (!selectedEraId) return;
    if (selectedEraId === state.eraId && catalog.jobs?.length > 0) {
      setLoadingEraId(null);
      setEraLoadError(null);
      return;
    }
    if (Array.isArray(eraJobsByEra[selectedEraId]) && eraJobsByEra[selectedEraId].length > 0) {
      setLoadingEraId(null);
      setEraLoadError(null);
      return;
    }

    let cancelled = false;
    setLoadingEraId(selectedEraId);
    setEraLoadError(null);

    loadJobsForEra(selectedEraId)
      .then((jobs) => {
        if (cancelled) return;
        setEraJobsByEra((prev) => ({ ...prev, [selectedEraId]: jobs }));
        setLoadingEraId(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadingEraId(null);
        setEraLoadError(
          err instanceof Error
            ? err.message
            : `Unable to load jobs for ${getEraDisplayLabel(selectedEraId, catalog)}.`
        );
      });

    return () => {
      cancelled = true;
    };
  }, [selectedEraId, state.eraId, catalog, eraJobsByEra, reloadNonce]);

  const effectiveCatalog = useMemo(
    () => buildEffectiveCatalog(catalog, selectedEraId, eraJobsByEra[selectedEraId]),
    [catalog, selectedEraId, eraJobsByEra]
  );

  const eraFilterOptions = useMemo(
    () => getEraFilterOptions(effectiveCatalog, state.eraId),
    [effectiveCatalog, state.eraId]
  );

  const selectedEraData = useMemo(
    () => getEraById(effectiveCatalog, selectedEraId),
    [effectiveCatalog, selectedEraId]
  );

  const activeFactions = useMemo(
    () => getActiveFactionsForEra(effectiveCatalog, selectedEraId),
    [effectiveCatalog, selectedEraId]
  );

  const rawEraJobs = useMemo(
    () => getJobsForEra(effectiveCatalog, selectedEraId),
    [effectiveCatalog, selectedEraId]
  );

  const checkEligibility = useMemo(()=>createJobEligibilityChecker(state,effectiveCatalog),[state,effectiveCatalog]);
  const serviceJobs = useMemo(() => service === 'all' ? rawEraJobs : rawEraJobs.filter(job => classifyMilitaryCareer(job) === service), [rawEraJobs, service]);
  const filteredJobs = useMemo(
    () =>
      filterAndSortJobs({
        jobs: serviceJobs,
        state,
        catalog: effectiveCatalog,
        selectedEraId,
        factionFilter: selectedFaction,
        branchFilter: selectedBranch,
        tierBand: selectedTierBand,
        searchQuery: jobSearch,
        eligibleOnly: eligibleJobsOnly && selectedEraId === state.eraId,
        checkEligibility,
      }),
    [
      serviceJobs,
      state,
      effectiveCatalog,
      selectedEraId,
      selectedFaction,
      selectedBranch,
      selectedTierBand,
      jobSearch,
      eligibleJobsOnly,
      checkEligibility,
    ]
  );

  const displayedJobs = useMemo(
    () => filteredJobs.slice(0, visibleJobsCount),
    [filteredJobs, visibleJobsCount]
  );

  const playerTier = getCharacterCareerTier(state, effectiveCatalog);
  const isViewingCurrentEra = selectedEraId === state.eraId;
  const isLoadingSelectedEra =
    loadingEraId === selectedEraId || (isViewingCurrentEra && jobsLoading && rawEraJobs.length === 0);
  const nextBinaryEraId =
    selectedEraId === CLONE_WARS_ERA_ID ? GALACTIC_CIVIL_WAR_ERA_ID : CLONE_WARS_ERA_ID;
  const nextBinaryEraLabel = getEraDisplayLabel(nextBinaryEraId, effectiveCatalog);

  const resetAllFilters = () => {
    setSelectedFaction('all');
    setService('all');
    setSelectedBranch('all');
    setSelectedTierBand('all');
    setJobSearch('');
    setEligibleJobsOnly(selectedEraId === state.eraId);
    setVisibleJobsCount(12);
  };
  const clearToCurrentEra = () => {
    resetAllFilters();
    setSelectedEraId(state.eraId);
    setEligibleJobsOnly(true);
  };

  return h(
    'div',
    { className: 'p-4 sm:p-5 space-y-4', 'data-testid': 'mobile-job-board' },
    h('div',{className:'grid grid-cols-4 gap-1',role:'group','aria-label':'Service filter'},
      ...[['all','All jobs'],['army','Army'],['navy','Navy'],['combined','Joint']].map(([id,label])=>
        h('button',{key:id,type:'button','aria-pressed':service===id,'data-testid':'service-filter-'+id,
        onClick:()=>{setSelectedBranch('all');setService(id);setVisibleJobsCount(12)},
        className:'rounded-lg min-h-[44px] text-xs font-bold border '+(id===service?'bg-[#88d8ff] text-[#092036] border-transparent':'bg-[#101c29] text-[#b8cfe0] border-[#2b4152]')},label))),
      h(
        'div',
        { className: 'flex flex-col sm:flex-row sm:items-center gap-2' },
        h(
          'div',
          { className: 'relative flex-1 min-w-0' },
          h(Search, {
            className:
              'w-4 h-4 text-[#64748B] pointer-events-none absolute left-3 top-1/2 -translate-y-1/2',
            'aria-hidden': 'true',
          }),
          h('input', {
            type: 'search',
            value: jobSearch,
            onChange: (e) => setJobSearch(e.target.value),
            placeholder: 'Search jobs or ranks…',
            'aria-label': 'Search career registry',
            className:
              'w-full min-h-[44px] rounded-lg border border-[#253142] bg-[#0D131B] pl-9 pr-3 py-2 text-sm text-white placeholder-[#64748B] focus:border-[#E0A43E] focus:outline-none',
          })
        ),
        jobSearch && h('button', {
          type:'button', 'aria-label':'Clear career search', className:'min-h-[44px] px-3 rounded-lg border border-[#253142] text-xs text-white',
          onClick:()=>setJobSearch('')
        }, 'Clear')
      ),
      h('div',{className:'grid grid-cols-2 gap-2',role:'group','aria-label':'Career availability'},
        ...[[true,'Available now'],[false,'All roles']].map(([only,label]) =>
          h('button',{key:label,type:'button','data-testid':only?'job-scope-available':'job-scope-all',
            'aria-pressed':only===eligibleJobsOnly,
            disabled:only&&!isViewingCurrentEra,
            onClick:()=>setEligibleJobsOnly(only),
            className:'min-h-[44px] rounded-lg px-2 text-xs font-semibold border '+(only===eligibleJobsOnly?'bg-[#4EBA87] text-[#0B0F14] border-transparent':'bg-[#0D131B] border-[#253142] text-[#CBD5E1] disabled:opacity-50')},label))),
      h('p',{'data-testid':'job-results-summary',role:'status',className:'text-xs text-[#94A3B8]'},
        isLoadingSelectedEra ? 'Loading careers…' : `${filteredJobs.length} of ${rawEraJobs.length} roles · ${!isViewingCurrentEra?'Era preview (cannot apply)':eligibleJobsOnly?'Eligible to apply now':'Including future careers and requirements'}`),
    h('details',{className:'wf-filters'},
      h('summary',null, 'Era, faction, branch & tier',h('span',null, filteredJobs.length+' jobs')),
    // Top Era Filter Control (Clone Wars <-> Galactic Civil War)
    h(
      'div',
      {
        className: 'rounded-xl border border-[#253142] bg-[#111720] p-3 space-y-2.5',
        'data-testid': 'job-era-filter-bar',
      },
      h(
        'div',
        { className: 'flex flex-wrap items-center justify-between gap-2' },
        h(
          'div',
          { className: 'min-w-0' },
          h('div', { className: 'text-xs font-semibold text-white' }, 'Era Registry Filter'),
          h(
            'div',
            { className: 'font-mono-tabular text-[11px] text-[#94A3B8]' },
            `${getEraDisplayLabel(selectedEraId, effectiveCatalog)} · ${
              selectedEraData?.currencyName ?? 'Credits'
            } · ${filteredJobs.length} roles`
          )
        ),
        h(
          'button',
          {
            type: 'button',
            'data-testid': 'job-era-quick-toggle',
            onClick: () => setSelectedEraId(nextBinaryEraId),
            className:
              'min-h-[44px] px-3.5 rounded-lg border border-[#E0A43E]/60 bg-[#1B160D] text-xs font-semibold text-[#F4D18C] hover:bg-[#271F11] transition-colors whitespace-nowrap shrink-0',
          },
          `Switch to ${nextBinaryEraLabel}`
        )
      ),
      h(
        'div',
        {
          className: 'grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5',
          role: 'tablist',
          'aria-label': 'Filter available jobs by galactic era',
        },
        eraFilterOptions.map((opt) => {
          const isSelected = selectedEraId === opt.id;
          return h(
            'button',
            {
              key: opt.id,
              type: 'button',
              role: 'tab',
              'aria-selected': isSelected,
              'data-testid': `job-era-btn-${opt.id}`,
              onClick: () => setSelectedEraId(opt.id),
              className: `min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors flex flex-col items-start sm:flex-row sm:items-center sm:gap-2 text-left whitespace-nowrap ${
                isSelected
                  ? 'bg-[#E0A43E] text-[#0B0F14]'
                  : 'border border-[#253142] bg-[#0D131B] text-[#CBD5E1] hover:text-white hover:border-[#384960]'
              }`,
            },
            h('span', null, opt.label),
            h(
              'span',
              {
                className: `font-mono-tabular text-[10px] ${
                  isSelected ? 'text-[#0B0F14]/80' : 'text-[#7B8BA0]'
                }`,
              },
              opt.isCurrentEra ? `${opt.span} · Active` : opt.span
            )
          );
        })
      ),
      !isViewingCurrentEra &&
        h(
          'p',
          { className: 'text-xs text-[#7DD3FC]' },
          `Previewing ${getEraDisplayLabel(
            selectedEraId,
            effectiveCatalog
          )} careers. Your character is currently in ${getEraDisplayLabel(
            state.eraId,
            effectiveCatalog
          )}.`
        )
    ),

    // Secondary Faction / Branch / Tier / Search Filters
    h(
      'div',
      { className: 'flex flex-col gap-2.5' },
      h(
        'div',
        {
          className:
            'flex items-center gap-1 overflow-x-auto max-w-full rounded-lg bg-[#111720] p-1 border border-[#253142]',
          role: 'tablist',
          'aria-label': 'Filter jobs by faction',
        },
        h(
          'button',
          {
            type: 'button',
            role: 'tab',
            'aria-selected': selectedFaction === 'all',
            onClick: () => setSelectedFaction('all'),
            className: `min-h-[44px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              selectedFaction === 'all'
                ? 'bg-[#253142] text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`,
          },
          'All Factions'
        ),
        activeFactions.map((fac) =>
          h(
            'button',
            {
              key: fac.id,
              type: 'button',
              role: 'tab',
              'aria-selected': selectedFaction === fac.id,
              onClick: () => setSelectedFaction(fac.id),
              className: `min-h-[44px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                selectedFaction === fac.id
                  ? 'bg-[#253142] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`,
            },
            fac.shortName
          )
        )
      ),
      h(
        'div',
        {
          className:
            'flex items-center gap-1 overflow-x-auto max-w-full rounded-lg bg-[#0D131B] p-1 border border-[#1E2937]',
          role: 'tablist',
          'aria-label': 'Filter jobs by branch',
        },
        JOB_BRANCH_OPTIONS.map((branch) =>
          h(
            'button',
            {
              key: branch.id,
              type: 'button',
              role: 'tab',
              'aria-selected': selectedBranch === branch.id,
              onClick: () => setSelectedBranch(branch.id),
              className: `min-h-[44px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedBranch === branch.id
                  ? 'bg-[#E0A43E] text-[#0B0F14] font-semibold'
                  : 'text-[#94A3B8] hover:text-white'
              }`,
            },
            branch.label
          )
        )
      ),
      h(
        'div',
        {
          className:
            'flex items-center gap-1 overflow-x-auto max-w-full rounded-lg bg-[#0D131B] p-1 border border-[#1E2937]',
          role: 'tablist',
          'aria-label': 'Filter jobs by rank tier',
        },
        TIER_BAND_OPTIONS.map((band) =>
          h(
            'button',
            {
              key: band.id,
              type: 'button',
              role: 'tab',
              'data-testid': `job-tier-filter-${band.id}`,
              'aria-selected': selectedTierBand === band.id,
              onClick: () => setSelectedTierBand(band.id),
              className: `min-h-[44px] px-3 rounded-md text-xs font-mono-tabular font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedTierBand === band.id
                  ? 'bg-[#38BDF8] text-[#081018] font-semibold'
                  : 'text-[#94A3B8] hover:text-white'
              }`,
            },
            band.label
          )
        )
      ),

    )),
    (selectedFaction!=='all'||selectedTierBand!=='all'||selectedBranch!=='all'||service!=='all'||jobSearch||!isViewingCurrentEra)&&
      h('button',{type:'button',className:'wf-wide',onClick:clearToCurrentEra},'Clear filters and return to current era'),
    // Loading / Error / Empty States
    isLoadingSelectedEra &&
      h(
        'div',
        {
          className:
            'rounded-2xl border border-[#253142] bg-[#0D131B] p-6 text-sm text-[#94A3B8]',
          'data-testid': 'job-board-loading',
        },
        `Loading ${getEraDisplayLabel(selectedEraId, effectiveCatalog)} job cards...`
      ),

    !isLoadingSelectedEra &&
      eraLoadError &&
      h(
        'div',
        {
          className:
            'rounded-2xl border border-[#D65A5A]/50 bg-[#1A1014] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
          'data-testid': 'job-board-error',
        },
        h('p', { className: 'text-sm text-[#FCA5A5]' }, eraLoadError),
        h(
          'button',
          {
            type: 'button',
            onClick: () => setReloadNonce((n) => n + 1),
            className:
              'inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-lg border border-[#D65A5A]/60 bg-[#28151B] text-xs font-semibold text-white whitespace-nowrap',
          },
          h(RefreshCw, { className: 'w-3.5 h-3.5', 'aria-hidden': 'true' }),
          'Retry'
        )
      ),

    !isLoadingSelectedEra &&
      !eraLoadError &&
      filteredJobs.length === 0 &&
      h(
        'div',
        {
          className:
            'rounded-2xl border border-[#253142] bg-[#0D131B] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
          'data-testid': 'job-board-empty',
        },
        h(
          'p',
          { className: 'text-sm text-[#94A3B8]' },
          `No roles in ${getEraDisplayLabel(
            selectedEraId,
            effectiveCatalog
          )} match your current filters.`
        ),
        h(
          'button',
          {
            type: 'button',
            onClick: resetAllFilters,
            className:
              'min-h-[44px] px-4 rounded-lg border border-[#253142] bg-[#141D29] text-xs font-semibold text-[#E0A43E] hover:border-[#E0A43E] whitespace-nowrap shrink-0',
          },
          'Reset filters'
        ),
        eligibleJobsOnly && isViewingCurrentEra && h('button',{type:'button','data-testid':'job-empty-show-all',
          onClick:()=>setEligibleJobsOnly(false),className:'min-h-[44px] px-4 rounded-lg border border-[#253142] text-xs text-[#E0A43E]'},'Show matching future roles')
      ),

    // Mobile-First Card Grid
    !isLoadingSelectedEra &&
      !eraLoadError &&
      displayedJobs.length > 0 &&
      h(
        'div',
        {
          className: 'grid grid-cols-1 items-start gap-2',
          'data-testid': 'job-cards-list',
        },
        displayedJobs.map((job) => {
          const check = checkEligibility(job);
          const fac = getFactionById(effectiveCatalog, job.faction);
          const requiredPlanets = getRequiredPlanetsForJob(job, effectiveCatalog);
          const isOnRequiredPlanet =
            requiredPlanets.length === 0 ||
            requiredPlanets.some((p) => p.id === state.currentPlanetId);
          const primaryPlanet = requiredPlanets[0] ?? null;
          const journey=primaryPlanet&&!isOnRequiredPlanet?quoteCurrentVoyage(state,primaryPlanet.id,effectiveCatalog):null;
          const branchTargets = (
            job.promotionPath?.branchJobIds ??
            job.promotion_paths ??
            (job.promotionPath?.nextJobId ? [job.promotionPath.nextJobId] : [])
          )
            .map((tid) => getJobById(effectiveCatalog, tid))
            .filter(Boolean);
          const isCurrent = state.currentJobId === job.id;
          const isPinnedGoal = state.pinnedCareerGoal?.jobId === job.id;
          const riskInfo = RISK_LABEL[job.riskLevel?.level] ?? RISK_LABEL.low;
          const branchKey = getJobArchetype(job);
          const branchLabel = JOB_BRANCH_LABEL[branchKey] ?? 'Civilian';
          const authorityTrack = classifyCareerAuthorityTrack(job);
          const trackShortLabel =
            TRACK_SHORT_LABEL[authorityTrack.trackCategory] ?? authorityTrack.trackTitle;
          const requirementsList = buildJobRequirements(job, state, effectiveCatalog);
          const salaryDisplay = formatJobSalary(job, selectedEraData);

          return h(
            'details',
            {
              key: job.id,
              name:'career-preview',
              'data-testid': `job-card-${job.id}`,
              className: `rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-colors ${
                isCurrent
                  ? 'border-[#4EBA87]/70 bg-[#101C19]'
                  : isPinnedGoal
                    ? 'border-[#E0A43E]/70 bg-[#15120C]'
                    : 'border-[#253142] bg-[#0D131B]'
              }`,
            },
            h('summary', {className:'wf-job'},
              h('span',null, h('strong',null,job.title),h('small',null,(fac?.name ?? job.faction)+' · Tier '+job.rankTier)),
              h('span',null, h('strong',null,Number(job.salary??0).toLocaleString()+(isBusinessOwnerJob(job.id)?' cr target':' cr/yr')),
                h('small',{'data-ready':check.eligible&&isViewingCurrentEra},isCurrent?'Active':isPinnedGoal?'Pinned':!isViewingCurrentEra?'Other era':check.eligible?'Eligible':'Requirements')),
            ),
            // Role details, requirements and actions
            h(
              'div',
              { className: 'space-y-2.5' },
              h(
                'div',
                { className: 'flex flex-col gap-1.5' },
                h(
                  'div',
                  { className: 'flex items-start justify-between gap-2' },
                  h(
                    'div',
                    { className: 'flex items-start gap-2.5 min-w-0' },
                    h(FactionCrestSvg, {
                      factionId: fac?.id ?? job.faction,
                      factionName: fac?.name ?? job.faction,
                      size: 30,
                      className: 'shrink-0 mt-0.5',
                    }),
                    h(
                      'div',
                      { className: 'min-w-0' },
                      h(
                        'h4',
                        { className: 'text-base font-semibold text-white leading-snug min-w-0' },
                        job.title
                      ),
                      h(
                        'div',
                        { className: 'font-mono-tabular text-xs text-[#94A3B8] leading-relaxed mt-0.5' },
                        `${fac?.shortName ?? job.faction} · ${job.rankLabel} · ${branchLabel} · ${trackShortLabel}`
                      )
                    )
                  ),
                  h(
                    'span',
                    {
                      className:
                        'inline-flex items-center gap-1 font-mono-tabular text-xs sm:text-sm font-semibold text-[#E0A43E] shrink-0 whitespace-nowrap',
                      'data-testid': `job-salary-${job.id}`,
                    },
                    h(Coins, { className: 'w-3.5 h-3.5 shrink-0', 'aria-hidden': 'true' }),
                    salaryDisplay
                  )
                )
              ),
              h(
                'p',
                { className: 'text-sm text-[#A5B4C6] leading-relaxed' },
                job.description
              ),
              // Requirements Section
              h(
                'div',
                {
                  className: 'border-t border-[#1E2937] pt-3 space-y-2',
                  'data-testid': `job-requirements-${job.id}`,
                },
                h(
                  'div',
                  { className: 'flex items-center justify-between gap-2 text-xs' },
                  h('span', { className: 'font-semibold text-[#CBD5E1]' }, 'Requirements'),
                  h(
                    'span',
                    { className: `font-mono-tabular ${riskInfo.colorClass}` },
                    `${riskInfo.text} · Injury ${Math.round(
                      (job.riskLevel?.annualInjuryChance ?? 0) * 100
                    )}%`
                  )
                ),
                job.requirements.education && job.requirements.education !== 'None' && h('p',{className:'text-xs text-[#94A3B8]'},'Recommended background: '+job.requirements.education),
                h(
                  'ul',
                  { className: 'space-y-1 text-xs' },
                  requirementsList.map((req) =>
                    h(
                      'li',
                      {
                        key: req.id,
                        'data-requirement-met': String(req.met),
                        className: `flex items-start gap-2 ${
                          req.met ? 'text-[#A7F3D0]' : 'text-[#CBD5E1]'
                        }`,
                      },
                      req.met
                        ? h(CheckCircle2, {
                            className: 'w-3.5 h-3.5 text-[#4EBA87] shrink-0 mt-0.5',
                            'aria-hidden': 'true',
                          })
                        : h(Circle, {
                            className: 'w-3.5 h-3.5 text-[#E0A43E] shrink-0 mt-0.5',
                            'aria-hidden': 'true',
                          }),
                      h('span', null, req.label)
                    )
                  )
                ),
                h(
                  'div',
                  { className: 'font-mono-tabular text-[11px] text-[#7B8BA0] flex flex-wrap items-center gap-x-3 gap-y-1' },
                  h(
                    'span',
                    null,
                    branchTargets.length > 1
                      ? `Branches to ${branchTargets.map((b) => b.title).join(' or ')}`
                      : branchTargets.length === 1
                        ? `Advances to ${branchTargets[0].title}`
                        : 'Peak Track Rank'
                  ),
                  h(
                    'span',
                    { className: 'inline-flex items-center gap-1' },
                    h(ShieldAlert, { className: 'w-3 h-3 shrink-0', 'aria-hidden': 'true' }),
                    `Fatality ${Math.round((job.riskLevel?.annualFatalityChance ?? 0) * 100)}%`
                  )
                )
              )
            ),

            // Bottom Card Action Footer
            h(
              'div',
              { className: 'border-t border-[#1E2937] pt-3 space-y-2' },
              state.age >= 18 && !isCurrent && check.eligible && isViewingCurrentEra && !isBusinessOwnerJob(job.id) && onPrepareInterview &&
                h('details',{className:'rounded-lg border border-[#253142] bg-[#101925] p-2 text-xs','data-testid':`job-interview-${job.id}`},
                  h('summary',{className:'cursor-pointer min-h-[44px] flex items-center font-semibold text-[#D6E4F2]'},'Interview · '+interviewBrief(state,effectiveCatalog,job,'practical').employer.name),
                  h('div',{className:'grid gap-2 pb-1'},
                    careerNetwork(state).interview?.year===state.currentYear?
                      h('p',{className:'text-[#A6B9CC]'},careerNetwork(state).interview?.jobId===job.id&&!careerNetwork(state).interview?.used?'Your interview is prepared for this post; the merit bonus follows acceptance.':'Interview preparation used this year. You can still apply as usual.'):
                      ['practical','references'].map(approach=>{
                        const briefing=interviewBrief(state,effectiveCatalog,job,approach);
                        return h('button',{type:'button',key:approach,className:'min-h-[44px] text-left rounded-lg border border-[#34475C] bg-[#142234] px-2 py-2','data-testid':`job-interview-${approach}-${job.id}`,onClick:()=>onPrepareInterview(job,approach)},
                          h('strong',{className:'block text-[#F2D7A0]'},approach==='practical'?'Prepare a practical case':'Prepare references & motivation'),
                          h('span',{className:'block leading-relaxed text-[#CBD5E1]'},briefing.detail+' · Free · Up to '+briefing.merit+' starting merit if hired.'));
                      })
                  )),
              !check.eligible &&
                !isCurrent &&
                h(
                  'p',
                  { className: 'flex items-start gap-1.5 text-xs text-[#F3B0B0]' },
                  h(Lock, { className: 'w-3.5 h-3.5 shrink-0 mt-0.5', 'aria-hidden': 'true' }),
                  h('span', null, `Locked: ${check.reasons[0]}`)
                ),
              h(
                'div',
                { className: 'flex flex-col sm:flex-row sm:items-center gap-2' },
                !isCurrent &&
                  onTogglePinGoal &&
                  h(
                    'button',
                    {
                      type: 'button',
                      'data-testid': `job-pin-goal-${job.id}`,
                      onClick: () => onTogglePinGoal(job),
                      className: `inline-flex items-center justify-center gap-1.5 min-h-[44px] w-full sm:w-auto rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                        isPinnedGoal
                          ? 'border-[#E0A43E] bg-[#261D0E] text-[#F4D18C]'
                          : 'border-[#253142] bg-[#111720] text-[#CBD5E1] hover:border-[#E0A43E]/60 hover:text-white'
                      }`,
                    },
                    h(Bookmark, { className: 'w-3.5 h-3.5 shrink-0', 'aria-hidden': 'true' }),
                    isPinnedGoal ? 'Pinned Goal' : 'Pin Goal'
                  ),
                isViewingCurrentEra &&
                  !isOnRequiredPlanet && check.reasons.some(reason=>reason.startsWith('Requires traveling to')) &&
                  !isCurrent &&
                  primaryPlanet &&
                  onTravelPlanet &&
                  h(
                    'button',
                    {
                      type: 'button',
                      onClick: () => onTravelPlanet(primaryPlanet.id),
                      disabled: !journey?.allowed,
                      title: journey?.reason ?? undefined,
                      className:
                        'inline-flex items-center justify-center gap-1.5 min-h-[44px] w-full sm:w-auto rounded-lg border border-[#4EA8DE]/60 bg-[#0F2233] px-3.5 text-xs font-semibold text-[#7DD3FC] hover:bg-[#152F45] transition-colors whitespace-normal break-words disabled:opacity-50',
                    },
                    h(Globe2, { className: 'w-3.5 h-3.5 shrink-0', 'aria-hidden': 'true' }),
                    journey?.allowed ? `Travel to ${primaryPlanet.name} (${journey.fare.toLocaleString()} cr · ${journey.apCost} AP)` : journey?.reason ?? 'Route unavailable'
                  ),
                h(
                  'button',
                  {
                    type: 'button',
                    disabled: !isViewingCurrentEra || !check.eligible || isCurrent,
                    onClick: () => onApplyJob(job.id),
                    'aria-label': isCurrent ? `${job.title} active` : `Apply for ${job.title}`,
                    className: `min-h-[44px] w-full sm:w-auto sm:ml-auto px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      isCurrent
                        ? 'bg-[#1D2A3A] text-[#4EBA87] cursor-default'
                        : !isViewingCurrentEra
                          ? 'bg-[#17202C] text-[#94A3B8] cursor-not-allowed'
                          : check.eligible
                            ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                            : 'bg-[#17202C] text-[#64748B] cursor-not-allowed'
                    }`,
                  },
                  isCurrent
                    ? 'Active Role'
                    : !isViewingCurrentEra
                      ? `${getEraDisplayLabel(selectedEraId, effectiveCatalog)} Only`
                      : !check.eligible && job.rankTier > playerTier
                        ? 'Promotion Only'
                        : 'Apply for Role'
                )
              )
            )
          );
        })
      ),

    // Pagination Footer
    !isLoadingSelectedEra &&
      !eraLoadError &&
      filteredJobs.length > displayedJobs.length &&
      h(
        'div',
        {
          className:
            'rounded-xl border border-[#1E2937] bg-[#0B1018] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5',
        },
        h(
          'span',
          { className: 'font-mono-tabular text-xs text-[#94A3B8]' },
          `Showing ${displayedJobs.length} of ${filteredJobs.length} roles in ${getEraDisplayLabel(
            selectedEraId,
            effectiveCatalog
          )}`
        ),
        h(
          'button',
          {
            type: 'button',
            onClick: () => setVisibleJobsCount((c) => c + 12),
            className:
              'min-h-[44px] w-full sm:w-auto rounded-lg border border-[#253142] bg-[#141D29] px-4 text-xs font-semibold text-[#E0A43E] hover:border-[#E0A43E] whitespace-nowrap',
          },
          `Load ${Math.min(12, filteredJobs.length - displayedJobs.length)} More Roles`
        )
      )
  );
}
