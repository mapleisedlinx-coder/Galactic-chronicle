import { ReplayProgressCard } from '../ReplayProgressCard';
import { isReplayLife } from '../../engine/replay/model';
import { readMilestoneArchive } from '../../engine/chronicle/milestoneArchive';
import { companySuccession, consortiumSuccession, successionChildLock } from '../../engine/dynasty/estate';
import { youthDreams } from '../../engine/lifeSaga/aspiration';
import { book } from '../../engine/lifeSaga/state';
import { previewStoryBequests } from '../../engine/lifeSaga/inherit';
import { FamilyTrail } from '../InfiniteLives';
import { CompareLives } from '../LivingGalaxy';
import React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { SheetGrabHandle } from '../UnifiedSheetModal';
import { ArrowRight, Image as ImageIcon, RotateCcw, Trophy, Users } from 'lucide-react';
import { playDatapadTone } from '../../engine/sound';
import type { CharacterState, GameCatalog } from '../../engine/types';
import {
  calculateChildInheritance,
  formatGalacticYear,
  getFactionById,
  getForceAlignmentLabel,
  getLegacyScore,
  getPlayableChildren,
} from '../../engine/engine';
import {
  LEGACY_PERKS,
  computeLifeScorecard,
  loadLegacyVault,
  recordCompletedLifeToVault,
  saveLegacyVault,
  toggleLegacyPerk,
  unlockLegacyPerk,
  type LegacyPerkVault,
} from '../../engine/simulation/legacyScorecard';
import { FactionCrestSvg, RankInsigniaPlaqueSvg } from '../FactionAndRankSvg';
import { buildHoloEpitaphFromCharacter } from '../../engine/holoEpitaphCard';
import { HoloEpitaphModal } from '../HoloEpitaphModal';

interface GameOverModalProps {
  state: CharacterState;
  catalog: GameCatalog;
  onStartFresh: () => void;
  onContinueAsChild: (childId: string) => void;
  onReplayEra?: (eraId: string, factionId: string, speciesId: string, dynastySurname: string) => void;
  onOpenHallOfFame?: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  state,
  catalog,
  onStartFresh,
  onContinueAsChild,
  onReplayEra,
  onOpenHallOfFame,
}) => {
  const [epitaphOpen, setEpitaphOpen] = useState(false);
  const scorecard = useMemo(() => computeLifeScorecard(state, catalog), [state, catalog]);
  const [vault, setVault] = useState<LegacyPerkVault>(() => loadLegacyVault());
  const [newlyAwardedTokens, setNewlyAwardedTokens] = useState<number>(0);
  const [perkNotice, setPerkNotice] = useState<string | null>(null);

  useEffect(() => {
    if(isReplayLife(state))return;
    const current = loadLegacyVault();
    const { vault: nextVault, newlyAwarded } = recordCompletedLifeToVault(current, state, scorecard);
    if (newlyAwarded) {
      saveLegacyVault(nextVault);
      setNewlyAwardedTokens(scorecard.tokensEarned);
    }
    setVault(nextVault);
  }, [state, scorecard]);

  const handleUnlockPerk = (perkId: string) => {
    const res = unlockLegacyPerk(vault, perkId);
    setPerkNotice(res.message);
    if (!res.success) {
      playDatapadTone('alert');
      return;
    }
    saveLegacyVault(res.vault);
    setVault(res.vault);
    playDatapadTone('tycoon_deal');
  };

  const handleTogglePerk = (perkId: string) => {
    const next = toggleLegacyPerk(vault, perkId);
    saveLegacyVault(next);
    setVault(next);
    playDatapadTone('nav');
  };

  const epitaphData = useMemo(
    () => (epitaphOpen ? buildHoloEpitaphFromCharacter(state, catalog) : null),
    [epitaphOpen, state, catalog]
  );
  const faction = getFactionById(catalog, state.factionId);
  const highestRank = state.careerHistory.filter(row=>row.source!=='sovereign-scenario').reduce(
    (best, cur) => (cur.rankTier > best.rankTier ? cur : best),
    { title: 'Independent Citizen', rankTier: 0 }
  );
  const scenarioOffice=state.careerHistory.find(row=>row.source==='sovereign-scenario');
  const children = getPlayableChildren(state);
  const dynastySurname =
    state.dynastyName || state.name.trim().split(/\s+/).slice(-1)[0] || 'Voss';

  const generation = state.generation ?? 1;
  const legacyScore = getLegacyScore(state, catalog);
  const recordedMoments=readMilestoneArchive(state.milestoneArchive,state.id,state.currentYear,state.age)?.entries.filter(e=>e.type!=='death').slice(0,3)??[];
  const closePeople=state.relationships.filter(r=>r.married||r.isChild||r.affinity>=75).sort((a,b)=>b.affinity-a.affinity).slice(0,3);
  const dream=book(state).aspiration;
  const ribbonsEarned = (state.unlockedRibbonIds ?? []).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="epitaph-title"
      data-testid="gameover-dossier-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 sm:p-4"
    >
      <div className="datapad-sheet-card w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-white/[0.16] bg-[#0F1319] text-[#ECEFF4] shadow-2xl pb-safe-bottom">
        <SheetGrabHandle className="bg-[#0B0E12]" />
        {/* Archival Case Header */}
        <div className="shrink-0 border-b border-white/[0.1] bg-[#0B0E12] px-5 py-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2 font-mono-tabular text-[11px]">
            <span className="text-[#DC4C4C] font-semibold tracking-[0.06em]">
              ARCHIVAL CASE CLOSED
            </span>
            <span className="text-[#96A3B3]">
              {formatGalacticYear(state.currentYear)} · GEN {generation}
            </span>
          </div>
          <div className="flex items-center gap-3 pt-0.5">
            <FactionCrestSvg factionId={state.factionId} factionName={faction?.name ?? state.factionId} size={40} />
            <div className="min-w-0 flex-1">
              <h2 id="epitaph-title" className="font-display text-3xl font-bold tracking-wide text-[#ECEFF4] truncate">
                {state.name}
              </h2>
              {highestRank.rankTier > 0 && (
                <div className="mt-1">
                  <RankInsigniaPlaqueSvg rankTier={highestRank.rankTier} factionId={state.factionId} compact />
                </div>
              )}
            </div>
          </div>
          <p className="text-sm text-[#96A3B3] leading-relaxed">
            {state.causeOfDeath ?? 'Your journey across the galaxy has reached its final chapter.'}
          </p>
        </div>

        {/* Scrollable Archival Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-5 space-y-4">
          <section data-testid="legacy-life-ending" className="rounded-lg border border-[#344359] bg-[#12161F] p-4 space-y-2 text-xs">
            <h3 className="text-base font-semibold text-[#F4D18C]">A life remembered</h3>
            <p>{state.name} lived {state.age} {state.age===1?'year':'years'} · {state.homeworld} · {formatGalacticYear(state.currentYear-state.age)} to {formatGalacticYear(state.currentYear)}.</p>
            {dream&&<p>Recorded childhood dream: {youthDreams[dream]?.label??dream}</p>}
            {state.careerHistory.length>0&&<p>Last recorded career: {state.careerHistory.at(-1)?.title}</p>}
            {closePeople.length>0&&<p>Recorded close relationships: {closePeople.map(r=>r.name+' ('+(r.relationTitle||r.role)+')').join(', ')}.</p>}
            {recordedMoments.map(m=><article key={m.id+'/'+m.year} className="border-t border-white/10 pt-1 break-words"><b>{m.title}</b><p>{formatGalacticYear(m.year)} · Age {m.age}</p><p>{m.body}</p></article>)}
            {recordedMoments.length===0&&<p>No additional source milestones were preserved.</p>}
            <p className="text-[#CBD5E1]">{children.length?'Continuing as a descendant is optional. Your successor can choose their own career and relationships.':'This life has reached its ending, without a requirement to leave descendants.'}</p>
          </section>
          {/* Telemetry Grid */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-md border border-white/[0.1] bg-[#11151B] p-3">
              <div className="font-mono-tabular text-[10px] text-[#64748B]">LIFESPAN</div>
              <div className="font-mono-tabular text-xl font-bold text-[#ECEFF4]">
                {state.age} yrs
              </div>
            </div>
            <div className="rounded-md border border-white/[0.1] bg-[#11151B] p-3">
              <div className="font-mono-tabular text-[10px] text-[#64748B]">PEAK CREDITS</div>
              <div className="font-mono-tabular text-xl font-bold text-[#D98A2B] truncate">
                {state.peakCredits.toLocaleString()}
              </div>
            </div>
            <div className="rounded-md border border-white/[0.1] bg-[#11151B] p-3">
              <div className="font-mono-tabular text-[10px] text-[#64748B]">LEGACY PTS</div>
              <div className="font-mono-tabular text-xl font-bold text-[#6BA8D9]">
                {legacyScore.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Executive Dynasty Scorecard (v7.5) */}
          <section
            data-testid="gameover-scorecard-section"
            aria-label="Executive Dynasty Scorecard"
            className="rounded-lg border border-[#E0A43E]/35 bg-[#12161F] p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#F0C468]">
                  Executive Dynasty Scorecard
                </div>
                <p className="text-xs text-[#CBD5E1] mt-0.5 leading-snug">
                  {scorecard.headline}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <div
                  data-testid="gameover-grade-badge"
                  className="font-display text-3xl font-black leading-none text-[#FCD34D]"
                >
                  {scorecard.grade}
                </div>
                <div className="font-mono-tabular text-[10px] text-[#96A3B3] mt-0.5">
                  {scorecard.totalScore}/100
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {scorecard.axes.map((axis) => (
                <div key={axis.id} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[#ECEFF4]">{axis.label}</span>
                    <span className="font-mono-tabular text-[#9BB0C6] truncate">
                      {axis.highlight} · {axis.score}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#090C12] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#D98A2B] to-[#FCD34D]"
                      style={{ width: `${Math.max(6, axis.score)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Persistent Legacy Perks Vault: never claim rewards for isolated replay. */}
            {isReplayLife(state)?<ReplayProgressCard state={state}/>:<div className="border-t border-white/[0.08] pt-3 space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-[#F5F8FC]">
                  Dynasty Legacy Perks
                </span>
                <span className="font-mono-tabular text-[11px] text-[#F0C468]" data-testid="legacy-token-balance">
                  {vault.tokens} Tokens
                  {newlyAwardedTokens > 0 ? ` (+${newlyAwardedTokens} earned)` : ''}
                  {vault.livesCompleted > 0 ? ` · ${vault.livesCompleted} lives` : ''}
                </span>
              </div>

              {perkNotice && (
                <div className="text-[11px] text-[#FDE68A]">{perkNotice}</div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {LEGACY_PERKS.map((perk) => {
                  const unlocked = vault.unlockedPerkIds.includes(perk.id);
                  const active = vault.activePerkIds.includes(perk.id);
                  const canAfford = vault.tokens >= perk.cost;
                  return (
                    <div
                      key={perk.id}
                      className={`rounded-md border p-2.5 flex flex-col justify-between gap-2 ${
                        active
                          ? 'border-[#4EBA87]/45 bg-[#0D1E17]'
                          : unlocked
                            ? 'border-white/15 bg-[#10151F]'
                            : 'border-white/[0.08] bg-[#0B0F17]'
                      }`}
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-1.5">
                          <span className="text-[11px] font-bold text-[#ECEFF4]">
                            {perk.name}
                          </span>
                          <span className="font-mono-tabular text-[10px] text-[#F0C468]">
                            {unlocked ? (active ? 'Active' : 'Off') : `${perk.cost} tok`}
                          </span>
                        </div>
                        <div className="text-[10px] font-semibold text-[#CBD5E1] mt-0.5">
                          {perk.shortEffect}
                        </div>
                        <p className="text-[10px] text-[#96A3B3] leading-snug mt-0.5">
                          {perk.description}
                        </p>
                      </div>
                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => handleTogglePerk(perk.id)}
                          className="min-h-[30px] rounded border border-white/15 bg-[#151D2B] text-[10px] font-semibold text-[#ECEFF4] hover:border-[#E0A43E]/60"
                        >
                          {active ? 'Disable for Next Life' : 'Enable for Next Life'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => handleUnlockPerk(perk.id)}
                          className={`min-h-[30px] rounded border text-[10px] font-semibold ${
                            canAfford
                              ? 'border-[#E0A43E]/70 bg-[#251B09] text-[#FEF08A] hover:brightness-110'
                              : 'border-white/10 bg-[#0D121B] text-[#64748B] cursor-not-allowed'
                          }`}
                        >
                          Unlock Perk ({perk.cost} Tokens)
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>}
          </section>

          {state.lifeLine && (state.lifeLine.goal || state.lifeLine.history?.length) ? <FamilyTrail s={state}/> : null}
          {state.world && <CompareLives state={state} />}
          {/* Service Record Table */}
          <div className="rounded-md border border-white/[0.1] bg-[#11151B] divide-y divide-white/[0.06] text-xs">
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#96A3B3]">Final Allegiance</span>
              <span className="font-semibold text-[#ECEFF4] truncate">
                {faction?.name ?? state.factionId}
              </span>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#96A3B3]">{scenarioOffice?'Highest earned career rank':'Highest Rank Held'}</span>
              <span className="font-semibold text-[#ECEFF4] truncate">{highestRank.title}</span>
            </div>
            {scenarioOffice&&<div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"><span className="text-[#96A3B3]">Recorded scenario office · not earned rank</span><b>{scenarioOffice.title}</b></div>}
            {state.forceSensitive && (
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#96A3B3]">Force Attunement</span>
                <span className="font-mono-tabular font-semibold text-[#6BA8D9]">
                  {state.forceLevel}/100 ({getForceAlignmentLabel(state.forceAlignment)})
                </span>
              </div>
            )}
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#96A3B3]">Honors &amp; Bonds</span>
              <span className="font-mono-tabular text-[#ECEFF4]">
                {ribbonsEarned}/{(catalog.life.ribbons ?? []).length} Ribbons ·{' '}
                {state.relationships.length} Bonds
              </span>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#96A3B3]">Criminal Record</span>
              <span className="font-mono-tabular text-[#ECEFF4]">
                {state.criminalRecord} offenses
              </span>
            </div>
          </div>

          {/* Heir Succession Section */}
          {children.length > 0 && (
            <section
              data-testid="gameover-heirs-section"
              aria-label="Continue dynasty as your child"
              className="rounded-md border border-[#D98A2B]/45 bg-[#141922] p-4 space-y-3"
            >
              <div>
                <div className="inline-flex items-center gap-1.5 font-display text-lg font-bold tracking-wide text-[#F4D18C]">
                  <Users className="w-4 h-4 text-[#D98A2B] shrink-0" aria-hidden="true" />
                  <span>Continue Bloodline</span>
                </div>
                <p className="font-mono-tabular text-[11px] text-[#96A3B3]">
                  Generation {generation + 1} · Shares after debts and gifts
                </p>
              </div>

              {previewStoryBequests(state).length>0&&<div className="rounded border border-[#344359] bg-[#111C29] p-3 text-xs" data-testid="gameover-story-bequests">
                <b className="text-[#F4D18C]">Inherited story chapters</b>
                <ul className="list-disc pl-4 mt-1">{previewStoryBequests(state).map(t=><li key={t.id}>{t.title}{t.contact?' · '+t.contact.name:''}</li>)}</ul>
                <p className="text-[#CBD5E1] mt-1">Your heir will make their own decisions about these memories. The parent's active career and pending actions do not transfer.</p>
              </div>}
              <div className="divide-y divide-white/[0.08]">
                {children.map((child) => {
                  const share = calculateChildInheritance(state,true,child.id);
                  const lock=successionChildLock(state,child.id,catalog);
                  const company=companySuccession(state,child.id,true),consortium=consortiumSuccession(state,child.id,true);
                  const propsCount =
                    share.assetIds.length +
                    (share.realEstatePropertyIds?.length ?? 0) +
                    (share.venueIds?.length ?? 0);
                  const firstName = child.name.split(' ')[0] ?? child.name;
                  return (
                    <div
                      key={child.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#ECEFF4] truncate">
                          {child.name}
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                          {child.role} · Age {child.age ?? 0} · {child.species} · {share.creditsShare.toLocaleString()} cr · {share.starshipIds.length} ships · {propsCount} properties
                          {child.forceSensitive ? ' · Force-Attuned' : ''}
                        </div>
                        {state.businessEmpire&&<p className="text-xs break-words">Company: {company.receives?'Receives '+company.name:company.transfers?'Allocated to '+company.beneficiaryName:'No transfer'}</p>}
                        {state.tycoonEmpire&&<p className="text-xs break-words">Consortium: {consortium.receives?'Receives '+consortium.name:consortium.transfers?'Allocated to '+consortium.beneficiaryName:'No transfer'}</p>}
                        <details className="text-xs break-all"><summary className="min-h-[44px] flex items-center cursor-pointer">Individual asset allocations</summary><p>{[...share.starshipIds,...share.assetIds,...(share.realEstatePropertyIds??[]),...(share.venueIds??[])].join(', ')||'None'}</p></details>
                      </div>
                      {lock&&<p className="text-[#FCA5A5] text-xs" role="status">{lock}</p>}
                      <button
                        type="button"
                        disabled={!!lock}
                        data-testid={`play-child-gameover-${child.id}`}
                        onClick={() => onContinueAsChild(child.id)}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-md bg-[#D98A2B] px-4 text-xs font-bold text-[#090B0E] hover:bg-[#E59B3E] whitespace-nowrap shrink-0"
                      >
                        <span>Play as {firstName}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {children.length === 0 && (
            <p className="text-xs text-[#96A3B3]">
              No living heir remains. You can preserve this finished life or begin a separate story.
            </p>
          )}
        </div>

        {/* Fixed Footer Actions */}
        <div className="shrink-0 border-t border-white/[0.1] bg-[#0B0E12] p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono-tabular text-[11px] text-[#7FE0AE]">
              Recorded in Dynasty Hall of Fame archive.
            </div>
            <button
              type="button"
              data-testid="gameover-holo-epitaph-btn"
              onClick={() => setEpitaphOpen(true)}
              className="min-h-[34px] px-3 rounded-md border border-[#E0A43E]/55 bg-[#1B150B] text-[11px] font-bold text-[#F4D18C] hover:border-[#E0A43E] inline-flex items-center gap-1.5"
            >
              <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Holo-Epitaph (.png)</span>
            </button>
          </div>
          <div className={`grid grid-cols-1 ${onReplayEra ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2`}>
            {onOpenHallOfFame && (
              <button
                type="button"
                data-testid="gameover-hall-of-fame-btn"
                onClick={onOpenHallOfFame}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-md border border-white/[0.14] bg-[#11151B] text-xs font-semibold text-[#F4D18C] hover:border-[#D98A2B]"
              >
                <Trophy className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />
                <span>Hall of Fame</span>
              </button>
            )}
            {onReplayEra && (
              <button
                type="button"
                data-testid="gameover-replay-era-btn"
                onClick={() =>
                  onReplayEra(state.eraId, state.factionId, state.speciesId, dynastySurname)
                }
                className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E0A43E]/65 bg-[#231A0B] text-xs font-bold text-[#FEF08A] hover:brightness-110 whitespace-nowrap px-3"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Replay Era</span>
              </button>
            )}
            <button
              type="button"
              data-start="true"
              onClick={onStartFresh}
              className={`min-h-[46px] rounded-md text-sm font-bold whitespace-nowrap ${
                !onOpenHallOfFame && !onReplayEra ? 'sm:col-span-2' : ''
              } ${
                children.length > 0
                  ? 'border border-white/[0.16] bg-[#171D26] text-[#ECEFF4] hover:border-[#D98A2B]'
                  : 'bg-[#D98A2B] text-[#090B0E] hover:bg-[#E59B3E]'
              }`}
            >
              Begin New Life
            </button>
          </div>
        </div>
      </div>

      <HoloEpitaphModal
        open={epitaphOpen}
        data={epitaphData}
        onClose={() => setEpitaphOpen(false)}
      />
    </div>
  );
};
