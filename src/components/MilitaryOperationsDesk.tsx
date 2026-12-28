import { AGE_GATES } from '../engine/ageAndRoleGates';
import { isOutOfActions } from '../engine/actionPoints';
import React, { useEffect, useMemo, useState } from 'react';
import { Award, BarChart3, Rocket, ShieldAlert, Swords, Wrench } from 'lucide-react';
import {
  MAX_MILITARY_DEPLOYMENTS_PER_YEAR,
  computeMilitaryDefeatRepairCost,
  ensureMilitaryCombatState,
  getAvailableMilitaryDeployments,
  getCombatCommandScale,
  getCommandScaleLabel,
} from '../engine/militaryCombat';
import { getActiveModularShipBonuses } from '../engine/frontier';
import { getDestinyBonuses } from '../engine/destinies';
import {
  formatCampaignHonorTheaterLabel,
  formatGalacticYear,
  getAllCampaignVictoryRibbons,
} from '../engine/engine';
import type {
  CharacterState,
  GameCatalog,
  JobData,
  MilitaryBranchClassification,
  MilitaryDeploymentOption,
  MilitaryTheater,
} from '../engine/types';
import { CollapsibleSection } from './CollapsibleSection';
import { SceneBackdropBanner } from './SceneBackdropBanner';
import { CINEMATIC_SCENES } from '../engine/visualAtmosphere';

interface MilitaryOperationsDeskProps {
  state: CharacterState;
  catalog: GameCatalog;
  currentJob: JobData;
  branch: MilitaryBranchClassification;
  disabled: boolean;
  onLaunchDeployment: (deployment: MilitaryDeploymentOption) => void;
  onOpenShips?: () => void;
}

export const MilitaryOperationsDesk: React.FC<MilitaryOperationsDeskProps> = ({
  state,
  catalog,
  currentJob,
  branch,
  disabled,
  onLaunchDeployment,
  onOpenShips,
}) => {
  const defaultTheater: MilitaryTheater = branch === 'army' ? 'ground' : 'space';
  const [selectedTheater, setSelectedTheater] = useState<MilitaryTheater>(defaultTheater);

  useEffect(() => {
    setSelectedTheater(branch === 'army' ? 'ground' : 'space');
  }, [branch, currentJob.id]);

  const activeTheater: MilitaryTheater =
    branch === 'combined' ? selectedTheater : defaultTheater;

  const mc = useMemo(() => ensureMilitaryCombatState(state.militaryCombat), [state.militaryCombat]);
  const scale = getCombatCommandScale(Math.max(1, currentJob.rankTier));
  const scaleLabel = getCommandScaleLabel(scale, activeTheater);
  const deployments = useMemo(
    () => getAvailableMilitaryDeployments(state, catalog, activeTheater),
    [state, catalog, activeTheater]
  );

  const remainingDeployments = Math.max(
    0,
    MAX_MILITARY_DEPLOYMENTS_PER_YEAR - mc.deploymentsUsedThisYear
  );
  const isSpace = activeTheater === 'space';

  const totalBattles = mc.battlesWon + mc.battlesLost + mc.battlesRetreated;
  const winRatePct = totalBattles > 0 ? Math.round((mc.battlesWon / totalBattles) * 100) : 0;
  const counterMasteryPct =
    mc.totalRoundsFought > 0
      ? Math.round((mc.totalCountersLanded / mc.totalRoundsFought) * 100)
      : 0;

  const rankTier = Math.max(1, currentJob.rankTier);
  const modularBonuses = useMemo(
    () => getActiveModularShipBonuses(state, catalog),
    [state, catalog]
  );
  const destinyBonuses = useMemo(() => getDestinyBonuses(state), [state]);
  const fleetShipCount = state.ownedStarshipIds?.length ?? 0;
  const installedRefits = useMemo(
    () =>
      Object.values(state.shipUpgradesByShipId ?? {}).reduce(
        (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
        0
      ),
    [state.shipUpgradesByShipId]
  );
  const activeFlagshipName = useMemo(() => {
    const firstId = state.ownedStarshipIds?.[0];
    if (!firstId) return null;
    return catalog.starships.find((s) => s.id === firstId)?.name ?? null;
  }, [state.ownedStarshipIds, catalog.starships]);
  const destinyPower = isSpace ? destinyBonuses.spaceCombatPower : destinyBonuses.groundCombatPower;
  const streakBonusPct = Math.min(45, Math.max(0, mc.currentStreak) * 15);
  const campaignRibbons = useMemo(() => getAllCampaignVictoryRibbons(state), [state]);

  return (
    <CollapsibleSection
      id="military-ops-desk"
      sectionKey="path_military_ops_desk"
      defaultOpen
      testId="military-operations-desk"
      title={isSpace ? 'Naval Space Combat Deployments' : 'Army Ground Combat Deployments'}
      subtitle={`${scaleLabel} · ${mc.battlesWon}W / ${mc.battlesLost}L${mc.battlesRetreated > 0 ? ` / ${mc.battlesRetreated}R` : ''} · ${mc.medals.length} Medals`}
      meta={`${remainingDeployments}/${MAX_MILITARY_DEPLOYMENTS_PER_YEAR} Left`}
      metaAccentClass="text-[#D98A2B]"
      icon={
        isSpace ? (
          <Rocket className="h-4 w-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
        ) : (
          <Swords className="h-4 w-4 text-[#4EBA87] shrink-0" aria-hidden="true" />
        )
      }
      borderClass="border-[#243449]"
      bgClass="bg-[#0B111A]"
    >
      <div className="p-4 space-y-3.5">
        <SceneBackdropBanner
          src={isSpace ? CINEMATIC_SCENES.activityMilitaryOps : CINEMATIC_SCENES.groundWarAssault}
          alt={
            isSpace
              ? 'Capital starship tactical fleet operations command bridge'
              : 'Planetary ground assault operations theater'
          }
          title={isSpace ? 'Naval Fleet Command CIC' : 'Planetary Ground Operations Theater'}
          subtitle={`${scaleLabel} · ${remainingDeployments}/${MAX_MILITARY_DEPLOYMENTS_PER_YEAR} Deployments Available`}
          accentHex={isSpace ? '#38BDF8' : '#4EBA87'}
          heightClass="h-28 sm:h-32"
        />
        {branch === 'combined' && (
          <div className="flex justify-end border-b border-[#1A2636] pb-3">
          <div
            role="tablist"
            aria-label="Select combat theater"
            className="flex items-center gap-1 rounded-lg bg-[#111926] p-1 shrink-0"
          >
            <button
              type="button"
              role="tab"
              data-testid="military-theater-space-tab"
              aria-selected={activeTheater === 'space'}
              onClick={() => setSelectedTheater('space')}
              className={`min-h-[44px] rounded-md px-3.5 text-xs font-medium whitespace-nowrap transition-colors ${
                activeTheater === 'space'
                  ? 'bg-[#38BDF8] text-[#090D12]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Space (Navy)
            </button>
            <button
              type="button"
              role="tab"
              data-testid="military-theater-ground-tab"
              aria-selected={activeTheater === 'ground'}
              onClick={() => setSelectedTheater('ground')}
              className={`min-h-[44px] rounded-md px-3.5 text-xs font-medium whitespace-nowrap transition-colors ${
                activeTheater === 'ground'
                  ? 'bg-[#4EBA87] text-[#090D12]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Ground (Army)
            </button>
          </div>
          </div>
        )}

      {/* Persistent Career Military Statistics */}
      <div
        data-testid="military-career-stats"
        className="rounded-xl border border-[#1B2738] bg-[#0F1622] p-3 space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-white">
            <BarChart3 className="h-3.5 w-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
            <span>Career Combat Record</span>
          </span>
          <span className="font-mono-tabular text-[#8C9BAE]">
            {totalBattles} Engagement{totalBattles === 1 ? '' : 's'} · Best Streak {mc.bestStreak}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-tabular text-xs">
          <div className="rounded-lg border border-[#192434] bg-[#0B111A] px-2.5 py-2">
            <div className="text-[10px] text-[#64748B]">Win Rate</div>
            <div className="text-sm font-semibold text-[#86EFAC] mt-0.5">
              {totalBattles > 0 ? `${winRatePct}%` : '—'}
            </div>
            <div className="text-[10px] text-[#8C9BAE]">
              {mc.battlesWon}W · {mc.battlesLost}L · {mc.battlesRetreated}R
            </div>
          </div>

          <div className="rounded-lg border border-[#192434] bg-[#0B111A] px-2.5 py-2">
            <div className="text-[10px] text-[#64748B]">Theater Victories</div>
            <div className="text-sm font-semibold text-[#7DD3FC] mt-0.5">
              {mc.spaceWins} Space · {mc.groundWins} Ground
            </div>
            <div className="text-[10px] text-[#8C9BAE]">
              Streak {mc.currentStreak} (Best {mc.bestStreak})
            </div>
          </div>

          <div className="rounded-lg border border-[#192434] bg-[#0B111A] px-2.5 py-2">
            <div className="text-[10px] text-[#64748B]">Counter Mastery</div>
            <div className="text-sm font-semibold text-[#E0A43E] mt-0.5">
              {mc.totalRoundsFought > 0 ? `${counterMasteryPct}%` : '—'}
            </div>
            <div className="text-[10px] text-[#8C9BAE]">
              {mc.totalCountersLanded} Counters · {mc.criticalHitsLanded} Crits
            </div>
          </div>

          <div className="rounded-lg border border-[#192434] bg-[#0B111A] px-2.5 py-2">
            <div className="text-[10px] text-[#64748B]">Lifetime Firepower</div>
            <div className="text-sm font-semibold text-white mt-0.5">
              {mc.totalDamageDealt.toLocaleString()} dealt
            </div>
            <div className="text-[10px] text-[#8C9BAE]">
              Peak {mc.highestSingleHit} · {mc.totalDamageTaken.toLocaleString()} taken
            </div>
          </div>
        </div>
      </div>

      {/* Earned Campaign Medals Strip (Unboxed hairline row) */}
      {mc.medals.length > 0 && (
        <div
          data-testid="military-medals-strip"
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs border-b border-[#1A2636] pb-2.5"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#E0A43E]">
            <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Campaign Medals:</span>
          </span>
          <span className="font-mono-tabular text-[11px] text-[#CBD5E1]">
            {mc.medals.map((m) => m.name).join(' · ')}
          </span>
        </div>
      )}

      {/* Earned Sector Campaign Victory Ribbons */}
      {campaignRibbons.length > 0 && (
        <div
          data-testid="military-campaign-ribbons-strip"
          className="border-b border-[#1A2636] pb-2.5 space-y-1 text-xs"
        >
          <div className="inline-flex items-center gap-1.5 font-semibold text-[#7DD3FC]">
            <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Sector Campaign Victory Ribbons ({campaignRibbons.length})</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 font-mono-tabular text-[11px]">
            {campaignRibbons.slice(0, 6).map((r) => (
              <div key={r.id} className="flex items-baseline justify-between gap-2 text-[#CBD5E1]">
                <span className="truncate text-[#ECEFF4]">{r.title}</span>
                <span className="text-[#8C9BAE] shrink-0">
                  {formatCampaignHonorTheaterLabel(r.theater)} · {formatGalacticYear(r.yearEarned)}
                  {r.nemesisDefeated ? ' · Nemesis' : r.decisive ? ' · Decisive' : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Flagship & Combat Readiness Strip (Unboxed hairline briefing + 1-tap Refit CTA) */}
      <div
        data-testid="military-flagship-readiness"
        className="flex flex-wrap items-center justify-between gap-2.5 border-y border-[#1A2636] py-2.5 text-xs"
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold text-white">
            <Wrench className="h-3.5 w-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
            <span>
              {activeFlagshipName
                ? `Flagship: ${activeFlagshipName}`
                : 'No Personal Flagship Commissioned'}
            </span>
            {fleetShipCount > 1 && (
              <span className="font-mono-tabular text-[11px] text-[#8C9BAE]">
                (+{fleetShipCount - 1} escort{fleetShipCount - 1 === 1 ? '' : 's'})
              </span>
            )}
          </div>
          <div className="font-mono-tabular text-[11px] text-[#9FB0C3] flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span>
              Refits: <strong className="text-[#ECEFF4]">{installedRefits}</strong>
            </span>
            {modularBonuses.spaceCombatBonus > 0 && (
              <span className="text-[#7DD3FC]">+{modularBonuses.spaceCombatBonus} Ship Weaponry</span>
            )}
            {destinyPower > 0 && (
              <span className="text-[#F4D18C]">+{destinyPower} Destiny Edge</span>
            )}
            {streakBonusPct > 0 && (
              <span className="text-[#E0A43E]">Next Win: +{streakBonusPct}% Salvage</span>
            )}
          </div>
        </div>
        {onOpenShips && (
          <button
            type="button"
            data-testid="military-refit-flagship-btn"
            onClick={onOpenShips}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/45 bg-[#0D1A26] px-3 text-xs font-semibold text-[#7DD3FC] hover:border-[#38BDF8] hover:text-white whitespace-nowrap shrink-0 transition-colors"
          >
            <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Refit Flagship</span>
          </button>
        )}
      </div>

      {/* 3 Era & Rank-Scaled Deployments */}
      {state.age < AGE_GATES.FRONT_LINE_OP && <p className="text-xs text-[#9FB0C3]" data-testid="military-age-lock">Live deployments unlock at age {AGE_GATES.FRONT_LINE_OP}. Career training and practice remain available when age-eligible.</p>}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {deployments.map((dep) => {
          const canDeploy =
            !disabled &&
            state.actionsRemaining > 0 &&
            remainingDeployments > 0 &&
            !state.prison;

          let ctaLabel = isSpace ? 'Launch Space Battle' : 'Deploy Ground Assault';
          if (state.prison) ctaLabel = 'Incarcerated';
          else if (remainingDeployments <= 0) ctaLabel = 'Annual Limit Reached';
          else if (isOutOfActions(state)) ctaLabel = 'No Actions Left';

          return (
            <article
              key={dep.id}
              data-testid={`military-deployment-card-${dep.id}`}
              className="rounded-xl border border-[#243449] bg-[#101824] p-3.5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="font-mono-tabular text-[11px] text-[#8C9BAE] flex flex-wrap items-center justify-between gap-1">
                  <span
                    className={
                      dep.difficulty === 'elite'
                        ? 'text-[#FCA5A5]'
                        : dep.difficulty === 'veteran'
                          ? 'text-[#E0A43E]'
                          : 'text-[#86EFAC]'
                    }
                  >
                    {dep.difficulty === 'elite'
                      ? 'Elite Op'
                      : dep.difficulty === 'veteran'
                        ? 'Veteran Op'
                        : 'Standard Op'}
                  </span>
                  <span>{dep.maxRounds} Rounds</span>
                </div>

                <div>
                  <h5 className="text-sm font-semibold text-white leading-snug">
                    {dep.title}
                  </h5>
                  <p className="mt-1 text-xs text-[#9FB0C3] leading-relaxed">
                    {dep.briefing}
                  </p>
                </div>

                <div className="border-t border-[#1C2736] pt-2 space-y-1 font-mono-tabular text-[11px]">
                  <div className="text-[#CBD5E1]">
                    <span className="text-[#64748B]">Target: </span>
                    {dep.enemyForceName}
                  </div>
                  <div className="text-[#86EFAC]">
                    <span className="text-[#64748B]">Yield: </span>+
                    {dep.rewardCredits.toLocaleString()} cr · +{dep.rewardMerit} Merit ·{' '}
                    {dep.warfrontShift}% Warfront
                  </div>
                  <div className="text-[#FCA5A5] flex items-start gap-1">
                    <ShieldAlert className="h-3 w-3 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Defeat: -{computeMilitaryDefeatRepairCost(dep.difficulty, rankTier).toLocaleString()} cr repairs ·{' '}
                      {dep.difficulty === 'elite' ? '50%' : '35%'} injury
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                data-testid={`military-deploy-btn-${dep.id}`}
                disabled={!canDeploy}
                onClick={() => onLaunchDeployment(dep)}
                className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  canDeploy
                    ? isSpace
                      ? 'bg-[#38BDF8] text-[#07111A] hover:bg-[#7DD3FC] active:scale-[0.98]'
                      : 'bg-[#4EBA87] text-[#07140E] hover:bg-[#6EE7B7] active:scale-[0.98]'
                    : 'border border-[#243244] bg-[#141D2A] text-[#64748B] cursor-not-allowed'
                }`}
              >
                {ctaLabel}
              </button>
            </article>
          );
        })}
      </div>
      </div>
    </CollapsibleSection>
  );
};
