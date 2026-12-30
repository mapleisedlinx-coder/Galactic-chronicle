import { Rocket } from 'lucide-react';
import { StarshipBlueprintSvg } from '../StarshipBlueprintSvg';
import {
  STARSHIP_CREW_CATALOG,
  checkCrewRecruitEligibility,
  checkStarshipEligibility,
  dismissShipCrew,
  getCrewPassiveBonuses,
  getFactionById,
  getMaxCrewCapacity,
  recruitShipCrew,
} from '../../engine/engine';
import { CollapsibleSection } from '../CollapsibleSection';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state'
  | 'catalog'
  | 'onPurchaseStarship'
  | 'onCommitExpansionState'
  | 'toggleSection'
  | 'isSectionVisible'
  | 'isSectionOpen'
  | 'runExpansion'
  | 'eraStarships'
>;

export function ShipyardView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    onPurchaseStarship,
    onCommitExpansionState,
    toggleSection,
    isSectionVisible,
    isSectionOpen,
    runExpansion,
    eraStarships,
  } = panel;

  return (
    <>
      {eraStarships.length > 0 && isSectionVisible('shipyard') && (
        <CollapsibleSection
          id="era-shipyard"
          testId="starships-panel"
          title="Era Shipyard & Starships"
          subtitle="Hyperdrive hulls cut travel fares to 150 cr, earn cargo income, and boost duty survival"
          meta={`${(state.ownedStarshipIds ?? []).length} Owned · ${eraStarships.length} Models`}
          icon={<Rocket className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
          open={isSectionOpen('shipyard')}
          onToggle={() => toggleSection('shipyard')}
        >
          <div className="divide-y divide-[#1E2937]">
            {eraStarships.map((ship, shipIdx) => {
              const owned = (state.ownedStarshipIds ?? []).includes(ship.id);
              const check = checkStarshipEligibility(state, ship, catalog);
              const restrictedFac = ship.faction_restriction
                ? getFactionById(catalog, ship.faction_restriction)
                : undefined;
              const shipGallery = eraStarships.map((s) => ({
                kind: 'svg' as const,
                svgVariant: 'starship' as const,
                shipClass: s.class,
                shipId: s.id,
                shipName: s.name,
                weaponCount: Math.max(1, Math.min(4, Math.ceil(s.combat_rating / 28))),
                shieldRating: Math.min(100, Math.max(30, s.combat_rating)),
                title: s.name,
                subtitle: `${s.class} · ${s.price.toLocaleString()} cr · Combat ${s.combat_rating}/100`,
              }));

              return (
                <div
                  key={ship.id}
                  data-testid={`shipyard-item-${ship.id}`}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0 flex-1">
                    <StarshipBlueprintSvg
                      shipClass={ship.class}
                      shipName={ship.name}
                      shipId={ship.id}
                      weaponCount={Math.max(1, Math.min(4, Math.ceil(ship.combat_rating / 28)))}
                      shieldRating={Math.min(100, Math.max(30, ship.combat_rating))}
                      compact
                      lightboxTitle={ship.name}
                      lightboxSubtitle={`${ship.class} · ${ship.price.toLocaleString()} cr`}
                      lightboxGallery={shipGallery}
                      lightboxIndex={shipIdx}
                      className="w-full sm:w-40 shrink-0"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-sm font-semibold text-white">{ship.name}</span>
                        <span className="font-mono-tabular text-xs text-[#E0A43E]">
                          {ship.price.toLocaleString()} cr
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[#94A3B8]">{ship.class}</span>
                      </div>
                      <p className="text-xs text-[#A5B4C6] leading-relaxed">{ship.description}</p>
                      <div className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                        {ship.hyperdrive_rating !== null
                          ? `Class ${ship.hyperdrive_rating} Hyperdrive`
                          : 'No Hyperdrive'}{' '}
                        · Cargo {ship.cargo_capacity}t · Combat {ship.combat_rating}/100 · Upkeep{' '}
                        {ship.annual_upkeep.toLocaleString()} cr/yr
                        {restrictedFac ? ` · ${restrictedFac.shortName} Only` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`buy-ship-btn-${ship.id}`}
                    disabled={owned || !check.eligible}
                    onClick={() => onPurchaseStarship(ship.id)}
                    className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                      owned
                        ? 'bg-[#1A2823] text-[#4EBA87] cursor-default'
                        : check.eligible
                          ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                          : 'bg-[#17202C] text-[#64748B] cursor-not-allowed'
                    }`}
                  >
                    {owned ? 'In Hangar' : check.eligible ? 'Buy Ship' : check.reasons[0]}
                  </button>
                </div>
              );
            })}

            {/* Starship Crew Roster & Berths */}
            {onCommitExpansionState && (
              <div
                data-testid="starship-crew-section"
                className="p-4 sm:px-5 bg-[#0B1018] space-y-3.5"
              >
                {(() => {
                  const shipCrew = state.shipCrew ?? [];
                  const maxBerths = getMaxCrewCapacity(state);
                  const crewBonus = getCrewPassiveBonuses(state);
                  const bonusParts: string[] = [];
                  if (crewBonus.allChecks > 0) bonusParts.push(`+${crewBonus.allChecks} All Checks`);
                  if (crewBonus.combatChecks > 0) bonusParts.push(`+${crewBonus.combatChecks} Combat`);
                  if (crewBonus.intellectChecks > 0) bonusParts.push(`+${crewBonus.intellectChecks} Intellect`);
                  if (crewBonus.charismaChecks > 0) bonusParts.push(`+${crewBonus.charismaChecks} Charisma`);
                  if (crewBonus.annualCargoIncome > 0) bonusParts.push(`+${crewBonus.annualCargoIncome.toLocaleString()} cr/yr`);
                  if (crewBonus.annualHeatMitigation > 0) bonusParts.push(`-${crewBonus.annualHeatMitigation} Heat/yr`);
                  if (crewBonus.healthRegen > 0) bonusParts.push(`+${crewBonus.healthRegen} Health/yr`);

                  return (
                    <>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <h4 className="font-display text-lg font-bold tracking-wide text-white">
                            Starship Crew Roster
                          </h4>
                          <p className="text-xs text-[#94A3B8]">
                            Each owned starship opens 3 crew berths (up to 9 specialists) for passive checks, freight income, and heat scrubbing.
                          </p>
                        </div>
                        <span
                          data-testid="crew-berths-count"
                          className="font-mono-tabular text-xs font-semibold text-[#4EA8DE]"
                        >
                          {shipCrew.length}/{maxBerths} Berths Used
                          {crewBonus.annualUpkeep > 0 ? ` · ${crewBonus.annualUpkeep.toLocaleString()} cr/yr Stipends` : ''}
                        </span>
                      </div>

                      {bonusParts.length > 0 && (
                        <div className="font-mono-tabular text-xs text-[#4EBA87]">
                          Active Crew Bonuses: {bonusParts.join(' · ')}
                        </div>
                      )}

                      {shipCrew.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {shipCrew.map((member) => (
                            <div
                              key={member.id}
                              data-testid={`active-crew-${member.id}`}
                              className="rounded-xl border border-[#24433B] bg-[#0D1617] p-3 flex items-center justify-between gap-2.5"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="text-sm font-semibold text-white truncate">
                                  {member.name}
                                </div>
                                <div className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
                                  {member.role} · {member.species}
                                </div>
                                <div className="font-mono-tabular text-[11px] text-[#4EBA87] truncate">
                                  {member.summary}
                                </div>
                              </div>
                              <button
                                type="button"
                                data-testid={`dismiss-crew-${member.id}`}
                                disabled={Boolean(state.prison) || !state.alive}
                                onClick={() => runExpansion(dismissShipCrew(state, member.id), 'nav')}
                                className="min-h-[38px] px-3 rounded-lg border border-[#5A2D35] bg-[#241317] text-xs font-semibold text-[#F4A6A6] hover:bg-[#361C22] disabled:opacity-40 whitespace-nowrap shrink-0"
                              >
                                Dismiss
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {STARSHIP_CREW_CATALOG.filter(
                          (def) => !shipCrew.some((m) => m.id === def.id)
                        ).map((def) => {
                          const check = checkCrewRecruitEligibility(state, def);
                          return (
                            <div
                              key={def.id}
                              data-testid={`crew-catalog-${def.id}`}
                              className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3 flex flex-col justify-between gap-2"
                            >
                              <div className="space-y-1">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="text-sm font-semibold text-white truncate">
                                      {def.name}
                                    </div>
                                    <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                                      {def.role} · {def.species}
                                    </div>
                                  </div>
                                  <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E] shrink-0">
                                    {def.hireCost.toLocaleString()} cr
                                  </span>
                                </div>
                                <p className="text-xs text-[#A5B4C6] leading-snug">{def.description}</p>
                                <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                                  {def.summary} · {def.annualUpkeep} cr/yr
                                </div>
                              </div>
                              <button
                                type="button"
                                data-testid={`recruit-crew-${def.id}`}
                                disabled={!check.eligible}
                                onClick={() => runExpansion(recruitShipCrew(state, def.id), 'promote')}
                                className={`min-h-[38px] rounded-lg px-3 text-xs font-bold ${
                                  check.eligible
                                    ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                                    : 'bg-[#151D27] text-[#64748B] cursor-not-allowed'
                                }`}
                              >
                                {check.eligible
                                  ? `Recruit (${def.hireCost.toLocaleString()} cr)`
                                  : check.reasons[0] ?? 'Unavailable'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  );
                })()}
              </div>
            )}
          </div>
        </CollapsibleSection>
      )}
    </>
  );
}
