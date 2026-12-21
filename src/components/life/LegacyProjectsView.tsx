import { Crown } from 'lucide-react';
import { MedalRibbonSvg } from '../FactionAndRankSvg';
import { donateGalacticCharity, fundEndgameProject, publishHoloMemoirs } from '../../engine/engine';
import { CollapsibleSection } from '../CollapsibleSection';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state'
  | 'catalog'
  | 'onCommitExpansionState'
  | 'endgameCatFilter'
  | 'setEndgameCatFilter'
  | 'toggleSection'
  | 'isSectionVisible'
  | 'isSectionOpen'
  | 'runExpansion'
  | 'legacyScore'
  | 'ribbons'
  | 'unlockedRibbons'
  | 'playerTier'
>;

export function LegacyProjectsView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    onCommitExpansionState,
    endgameCatFilter,
    setEndgameCatFilter,
    toggleSection,
    isSectionVisible,
    isSectionOpen,
    runExpansion,
    legacyScore,
    ribbons,
    unlockedRibbons,
    playerTier,
  } = panel;

  return (
    <>
      {isSectionVisible('endgame') && onCommitExpansionState && (
        <CollapsibleSection
          id="life-endgame"
          testId="life-endgame-section"
          title="Endgame Holdings, Memoirs & Ribbons"
          subtitle={`Build galactic megastructures, publish memoirs, donate relief, and collect all ${ribbons.length} Life Ribbons`}
          meta={`Legacy ${legacyScore.toLocaleString()} · ${(state.ownedEndgameProjectIds ?? []).length}/${(catalog.life.endgameProjects ?? []).length} Built · ${unlockedRibbons.size}/${ribbons.length} Ribbons`}
          icon={<Crown className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
          open={isSectionOpen('endgame')}
          onToggle={() => toggleSection('endgame')}
          borderClass="border-[#2C3A4F]"
        >
          <div className="p-4 sm:p-5 space-y-5">
            {/* Endgame Apex Actions */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={Boolean(state.memoirsPublished) || state.age < 35 || Boolean(state.prison) || !state.alive}
                onClick={() => runExpansion(publishHoloMemoirs(state), 'promote')}
                className="min-h-[40px] rounded-xl border border-[#3C3222] bg-[#241C11] px-3.5 text-xs font-bold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40"
              >
                {state.memoirsPublished ? 'Holo-Memoirs Published' : 'Publish Bestselling Holo-Memoirs (Age 35+)'}
              </button>
              <button
                type="button"
                disabled={state.age < 18 || state.credits < 10000 || Boolean(state.prison) || !state.alive}
                onClick={() => runExpansion(donateGalacticCharity(state, 10000), 'heal')}
                className="min-h-[40px] rounded-xl border border-[#243B35] bg-[#10241E] px-3.5 text-xs font-bold text-[#7BE3B5] hover:border-[#4EBA87] disabled:opacity-40"
              >
                {state.age < 18 ? 'Donate 10,000 cr (Age 18+)' : 'Donate 10,000 cr to Galactic Relief'}
              </button>
              <button
                type="button"
                disabled={state.age < 18 || state.credits < 100000 || Boolean(state.prison) || !state.alive}
                onClick={() => runExpansion(donateGalacticCharity(state, 100000), 'promote')}
                className="min-h-[40px] rounded-xl border border-[#243B35] bg-[#10241E] px-3.5 text-xs font-bold text-[#7BE3B5] hover:border-[#4EBA87] disabled:opacity-40"
              >
                {state.age < 18 ? 'Endow Relief Fund (Age 18+)' : 'Endow Sector Relief Fund (100,000 cr)'}
              </button>
            </div>

            {/* Endgame Megastructure Projects */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-tabular text-xs uppercase text-[#E0A43E]">
                  Endgame Megastructures &amp; Empire Holdings ({(state.ownedEndgameProjectIds ?? []).length}/{(catalog.life.endgameProjects ?? []).length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['all', 'Military', 'Political', 'Industry', 'Force', 'Underworld', 'Apex'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setEndgameCatFilter(cat)}
                      className={`rounded-lg px-2 py-1 text-[10px] font-mono-tabular uppercase ${
                        endgameCatFilter === cat
                          ? 'bg-[#E0A43E] text-[#0B0F14] font-bold'
                          : 'bg-[#0D131B] border border-[#253142] text-[#94A3B8]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {(catalog.life.endgameProjects ?? [])
                  .filter((proj) => endgameCatFilter === 'all' || proj.category === endgameCatFilter)
                  .map((proj) => {
                  const owned = (state.ownedEndgameProjectIds ?? []).includes(proj.id);
                  const ageLocked = state.age < 18;
                  const tierLocked = playerTier < proj.minRankTier;
                  const forceLocked = Boolean(proj.requiresForceSensitive && !state.forceSensitive);
                  const creditsLocked = state.credits < proj.cost;
                  const disabled = owned || ageLocked || tierLocked || forceLocked || creditsLocked || Boolean(state.prison) || !state.alive;
                  const lockLabel = owned
                    ? 'Constructed'
                    : ageLocked
                      ? 'Requires Age 18+'
                      : forceLocked
                        ? 'Requires Force Sensitivity'
                        : tierLocked
                          ? `Requires Tier ${proj.minRankTier}+ (Current: ${playerTier})`
                          : `Fund Project (${proj.cost.toLocaleString()} cr)`;
                  return (
                    <div key={proj.id} className="rounded-xl border border-[#2C3A4F] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-sm font-bold text-white">{proj.name}</div>
                          <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                            +{proj.legacyPoints} Leg.
                          </span>
                        </div>
                        <p className="text-xs text-[#94A3B8] mt-1">{proj.description}</p>
                        <div className="font-mono-tabular text-[11px] text-[#4EBA87] mt-1.5">
                          +{proj.annualIncome.toLocaleString()} cr/yr · Tier {proj.minRankTier}+ · {proj.cost.toLocaleString()} cr
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => runExpansion(fundEndgameProject(state, proj.id, catalog), 'victory')}
                        className={`min-h-[38px] rounded-lg text-xs font-bold ${
                          owned
                            ? 'bg-[#122B22] text-[#4EBA87] border border-[#275442]'
                            : disabled
                              ? 'bg-[#151D27] text-[#5B6B7F] cursor-not-allowed'
                              : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                        }`}
                      >
                        {lockLabel}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 20 Life Ribbons */}
            <div className="space-y-2">
              <div className="font-mono-tabular text-xs uppercase text-[#7DD3FC]">
                Galactic Life Ribbons &amp; Achievements ({unlockedRibbons.size}/{ribbons.length})
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ribbons.map((r) => {
                  const got = unlockedRibbons.has(r.id);
                  return (
                    <div
                      key={r.id}
                      title={r.description}
                      className={`rounded-xl border p-2.5 text-xs ${
                        got
                          ? 'border-[#E0A43E]/60 bg-[#221B10] text-white'
                          : 'border-[#1E2937] bg-[#0B1017] text-[#64748B]'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <MedalRibbonSvg
                          idOrTitle={r.id}
                          category={r.name}
                          size={30}
                          className={`shrink-0 mt-0.5 ${got ? '' : 'opacity-40 grayscale'}`}
                        />
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{r.name}</div>
                          <div className="text-[10px] mt-0.5 leading-snug opacity-85">{r.description}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </CollapsibleSection>
      )}
    </>
  );
}
