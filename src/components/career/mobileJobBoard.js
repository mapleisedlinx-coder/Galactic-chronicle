import {jobAffiliationChange} from '../../engine/simulation/employment';
import { careerNetwork, interviewBrief, preparedInterviewDetail } from '../../engine/careerNetwork';
import { isBusinessOwnerJob } from '../../engine/venuePortfolio';
import { rolePortraitSrc } from '../../engine/jobPortrait';
import React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Circle,
  Coins,
  Globe2,
  Lock,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  createJobEligibilityChecker,
  classifyCareerAuthorityTrack,
  getEraById,
  getFactionById,
  getJobArchetype,
  getJobById,
  getJobsForEra,
  getRequiredPlanetsForJob,
  quoteCurrentVoyage,
} from '../../engine/engine';
import { FactionCrestSvg } from '../FactionAndRankSvg';
import {
  JOB_BRANCH_OPTIONS,
  JOB_BRANCH_LABEL,
  TIER_BAND_OPTIONS,
  RISK_LABEL,
  TRACK_SHORT_LABEL,
  formatJobSalary,
  buildJobRequirements,
  filterAndSortJobs,
} from './jobFilters';

const h = React.createElement;

/**
 * @param {Object} props
 * @param {import('../../engine/types').CharacterState} props.state
 * @param {import('../../engine/types').GameCatalog} props.catalog
 * @param {boolean} [props.jobsLoading]
 * @param {(jobId: string) => void} props.onApplyJob
 * @param {(job: import('../../engine/types').JobData, approach: import('../../engine/careerNetwork').InterviewApproach) => void} [props.onPrepareInterview]
 * @param {(planetId: string) => void} [props.onTravelPlanet]
 * @param {(job: import('../../engine/types').JobData) => void} [props.onTogglePinGoal]
 */
export function MobileJobBoardView({
  state,
  catalog,
  jobsLoading = false,
  onApplyJob,
  onTravelPlanet,
  onTogglePinGoal,
  onPrepareInterview,
}) {
  const [selectedFaction, setSelectedFaction] = useState('all');
  const [selectedBranch, setSelectedBranch] = useState('all');
  const [selectedTierBand, setSelectedTierBand] = useState('all');
  const [jobSearch, setJobSearch] = useState('');
  const [eligibleJobsOnly, setEligibleJobsOnly] = useState(true);
  const [visibleJobsCount, setVisibleJobsCount] = useState(12);

  const resetAllFilters = () => {
    setSelectedFaction('all');
    setSelectedBranch('all');
    setSelectedTierBand('all');
    setJobSearch('');
    setEligibleJobsOnly(true);
    setVisibleJobsCount(12);
  };
  useEffect(resetAllFilters, [state.eraId, state.id]);
  useEffect(() => setVisibleJobsCount(12), [selectedFaction, selectedBranch, selectedTierBand, jobSearch, eligibleJobsOnly]);

  const effectiveCatalog = catalog;
  const selectedEraData = getEraById(catalog, state.eraId);
  const rawEraJobs = useMemo(() => getJobsForEra(catalog, state.eraId), [catalog, state.eraId]);
  const activeFactions = useMemo(() => {
    const present = new Set(rawEraJobs.map(j => j.faction));
    return catalog.factions.filter(f => present.has(f.id)).sort((a,b) => a.id===state.factionId ? -1 : b.id===state.factionId ? 1 : a.shortName.localeCompare(b.shortName));
  }, [catalog.factions, rawEraJobs, state.factionId]);
  const checkEligibility = useMemo(() => createJobEligibilityChecker(state, catalog), [state, catalog]);
  const filteredJobs = useMemo(() => filterAndSortJobs({
    jobs: rawEraJobs, state, catalog, factionFilter: selectedFaction, branchFilter: selectedBranch,
    tierBand: selectedTierBand, searchQuery: jobSearch, eligibleOnly: eligibleJobsOnly, checkEligibility,
  }), [rawEraJobs,state,catalog,selectedFaction,selectedBranch,selectedTierBand,jobSearch,eligibleJobsOnly,checkEligibility]);
  const displayedJobs = filteredJobs.slice(0, visibleJobsCount);
  const isLoadingSelectedEra = jobsLoading;
  const hasFilters = selectedFaction!=='all' || selectedBranch!=='all' || selectedTierBand!=='all' || jobSearch || !eligibleJobsOnly;

  const selectFilter = (id, label, value, onChange, options) => h('label', {
    className:'min-w-0 flex flex-col gap-1 text-[11px] font-semibold text-[#B7C6D8]', key:id,
  }, label, h('select', {
    'data-testid':id, value, onChange:e=>onChange(e.target.value),
    className:'w-full min-w-0 min-h-[44px] rounded-lg border border-[#253142] bg-[#0D131B] px-2 text-xs text-[#E6EDF5] focus:border-[#E0A43E] focus:outline-none',
  }, options.map(o=>h('option',{key:o.id,value:o.id},o.label))));

  return h(
    'div',
    { className: 'p-3 sm:p-4 space-y-3', 'data-testid': 'mobile-job-board' },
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
            onClick:()=>setEligibleJobsOnly(only),
            className:'min-h-[44px] rounded-lg px-2 text-xs font-semibold border '+(only===eligibleJobsOnly?'bg-[#4EBA87] text-[#0B0F14] border-transparent':'bg-[#0D131B] border-[#253142] text-[#CBD5E1] disabled:opacity-50')},label))),
      h('div',{className:'grid grid-cols-2 md:grid-cols-3 gap-2'},
        selectFilter('job-category-select','Career category',selectedBranch,setSelectedBranch,JOB_BRANCH_OPTIONS),
        selectFilter('job-faction-select','Faction',selectedFaction,setSelectedFaction,
          [{id:'all',label:'All factions'},...activeFactions.map(f=>({id:f.id,label:f.shortName}))]),
        selectFilter('job-tier-select','Rank',selectedTierBand,setSelectedTierBand,TIER_BAND_OPTIONS)),
      h('div',{className:'flex flex-wrap items-center justify-between gap-1'},
        h('p',{'data-testid':'job-results-summary',role:'status',className:'text-xs text-[#94A3B8] flex-1 min-w-0'},
          isLoadingSelectedEra ? 'Loading careers…' : `${filteredJobs.length} of ${rawEraJobs.length} roles · ${eligibleJobsOnly?'Eligible to apply now':'Including future careers and requirements'}`),
        hasFilters && h('button',{type:'button',className:'min-h-[44px] rounded-lg px-3 border border-[#253142] text-xs text-[#F4D18C]',onClick:resetAllFilters},'Clear filters')),
    // Loading / Error / Empty States
    isLoadingSelectedEra &&
      h(
        'div',
        {
          className:
            'rounded-2xl border border-[#253142] bg-[#0D131B] p-6 text-sm text-[#94A3B8]',
          'data-testid': 'job-board-loading',
        },
        'Loading current careers…'
      ),

    !isLoadingSelectedEra &&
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
          'No roles match your current filters.'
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
        eligibleJobsOnly && h('button',{type:'button','data-testid':'job-empty-show-all',
          onClick:()=>setEligibleJobsOnly(false),className:'min-h-[44px] px-4 rounded-lg border border-[#253142] text-xs text-[#E0A43E]'},'Show matching future roles')
      ),

    // Mobile-First Card Grid
    !isLoadingSelectedEra &&
      displayedJobs.length > 0 &&
      h(
        'div',
        {
          className: 'grid grid-cols-1 xl:grid-cols-2 items-start gap-2',
          'data-testid': 'job-cards-list',
        },
        displayedJobs.map((job) => {
          const check = checkEligibility(job);
          const affiliation=jobAffiliationChange(state,job);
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
          const portrait = rolePortraitSrc(job, state.currentYear);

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
              h('span',{className:'flex items-center gap-2'},
                portrait && h('img',{src:portrait,alt:'','aria-hidden':true,loading:'lazy',decoding:'async',width:36,height:36,title:'Representative profession illustration',
                  className:'w-9 h-9 shrink-0 rounded-lg object-cover border border-[#39475C]'}),
                h('span',{className:'min-w-0'},h('strong',null,job.title),h('small',null,(fac?.name ?? job.faction)+' · Tier '+job.rankTier))),
              h('span',null, h('strong',null,Number(job.salary??0).toLocaleString()+(isBusinessOwnerJob(job.id)?' cr target':' cr/yr')),
                h('small',{'data-ready':check.eligible},isCurrent?'Active':isPinnedGoal?'Pinned':check.eligible?'Eligible':'Requirements')),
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
                'div',
                { className: 'flex items-start gap-3' },
                portrait && h('img', {
                  src: portrait, alt: 'Representative portrait for '+job.title,
                  'data-testid': 'job-art-'+job.id,
                  loading:'lazy', decoding:'async', width:80, height:80,
                  className:'w-20 h-20 rounded-xl shrink-0 object-cover border border-[#39475C]',
                }),
                h('p', { className: 'min-w-0 text-sm text-[#A5B4C6] leading-relaxed' }, job.description)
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
                affiliation && h('p',{'data-testid':`job-affiliation-review-${job.id}`,className:'rounded-lg border border-[#D79A58]/55 p-2 text-xs text-[#F4D18C]'},affiliation.guardianInduction?'This is a documented guardian-led induction, not an independent adult pledge.':`Applying expressly changes your affiliation from ${getFactionById(effectiveCatalog,affiliation.fromFactionId)?.name??affiliation.fromFactionId} to ${getFactionById(effectiveCatalog,affiliation.targetFactionId)?.name??affiliation.targetFactionId}. ${affiliation.locked?'Your annual affiliation decision is already recorded. Review a later year.':'This uses the current year’s affiliation decision and does not grant free standing or authority.'}`),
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
                        'data-requirement-id': req.id,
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
                      h('span', { className:'min-w-0 break-words leading-relaxed' }, req.label)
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
              state.age >= 18 && !isCurrent && check.eligible && !isBusinessOwnerJob(job.id) && onPrepareInterview &&
                h('details',{className:'rounded-lg border border-[#253142] bg-[#101925] p-2 text-xs','data-testid':`job-interview-${job.id}`},
                  h('summary',{className:'cursor-pointer min-h-[44px] flex items-center font-semibold text-[#D6E4F2]'},'Interview · '+interviewBrief(state,effectiveCatalog,job,'practical').employer.name),
                  h('div',{className:'grid gap-2 pb-1'},
                    careerNetwork(state).interview?.year===state.currentYear?
                      h('p',{className:'text-[#A6B9CC]'},preparedInterviewDetail(state,effectiveCatalog,job)):
                      ['practical','references','family'].map(approach=>{
                        const briefing=interviewBrief(state,effectiveCatalog,job,approach);
                        if(approach==='family'&&!briefing.familyReferral)return null;
                        return h('button',{type:'button',key:approach,className:'min-h-[44px] text-left rounded-lg border border-[#34475C] bg-[#142234] px-2 py-2','data-testid':`job-interview-${approach}-${job.id}`,disabled:approach==='family'&&state.actionsRemaining<1&&!state.sandboxRules?.unlimitedActions,onClick:()=>onPrepareInterview(job,approach)},
                          h('strong',{className:'block text-[#F2D7A0]'},approach==='practical'?'Prepare a practical case':approach==='family'?'Ask for a family recommendation':'Prepare references & motivation'),
                          h('span',{className:'block leading-relaxed text-[#CBD5E1]'},briefing.detail+' · '+(approach==='family'?(state.sandboxRules?.unlimitedActions?'Free · unlimited actions':'1 AP'):'Free')+' · Up to '+briefing.merit+' starting merit if hired.'));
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
                  !isOnRequiredPlanet && check.reasons.some(reason=>reason.startsWith('Requires traveling to')) &&
                  !isCurrent &&
                  primaryPlanet &&
                  onTravelPlanet &&
                  h(
                    'button',
                    {
                      type: 'button',
                      onClick: () => onTravelPlanet(primaryPlanet.id,journey?.ticket),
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
                    disabled: !check.eligible || isCurrent,
                    onClick: () => onApplyJob(job.id),
                    'aria-label': isCurrent ? `${job.title} active` : `Apply for ${job.title}`,
                    className: `min-h-[44px] w-full sm:w-auto sm:ml-auto px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      isCurrent
                        ? 'bg-[#1D2A3A] text-[#4EBA87] cursor-default'
                          : check.eligible
                            ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                            : 'bg-[#17202C] text-[#64748B] cursor-not-allowed'
                    }`,
                  },
                  isCurrent
                    ? 'Active Role'
                      : !check.eligible
                        ? 'Requirements not met'
                        : affiliation&&!affiliation.guardianInduction?'Apply & change affiliation':'Apply for Role'
                )
              )
            )
          );
        })
      ),

    // Pagination Footer
    !isLoadingSelectedEra &&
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
          `Showing ${displayedJobs.length} of ${filteredJobs.length} roles`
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
