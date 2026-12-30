import { catalogForCharacter } from '../governance/registry';
import { prependChronicle } from '../chronicle/entries';
import { tickDynastyRolesOnAgeUp } from './livingArcs';
import { tickLivingGalaxy5Year } from '../livingGalaxy/annualSimulation';
import { tickElectionsOnAgeUp } from '../elections';
import { applyAnnualYouthFocusGrowth, graduateYouthToAdulthood } from '../youthEngine';
import { annualPropertyQuote, tickAnnualRealEstate } from '../realEstateHousehold';
import { tickAnnualShipOperations } from '../shipInteriorEngine';
import { tickAnnualRacketsAndCantina } from '../underworldRackets';
import { tickAnnualWorldStory } from '../worldStoryEngine';
import { getAnnualInsurancePremiumTotal, tickAnnualDeepLife } from '../deepLifeEngine';
import type { CharacterState, EraCycleTempEventDef, GameCatalog } from '../types';
import { advanceUnderworldRoutesOnAgeUp } from '../underworldSmuggling';
import { advanceCanonDivergencesOnAgeUp } from '../canonDivergence';
import { tickDiplomaticSummitsOnAgeUp } from '../diplomaticSummit';
import { advanceReactiveDivergenceOnAgeUp } from '../divergenceEngine';
import { advanceLegacyInstitutionOnAgeUp } from '../legacyInstitutionEngine';
import { advanceEverydayExpandedOnAgeUp, districtBill } from '../everydayExpanded';
import { advanceLivingCompanionsOnAgeUp, tryConsumeBloodOathShield } from '../livingCompanions';
import { tickCommandHierarchyYear } from '../commandHierarchy';
import { AGE_UP_ERA_EVENTS, handleAgeUpEraEvent } from './eraCycle.js';
import { tickFrontierYear } from '../frontier/annualFrontier';
import { stepTurnHoloNetNews } from '../holoNetNews';
import { ensureForcePathState, tickForcePathYear } from '../institutions/forcePath';
import { tickActiveSenateLawsOnAgeUp } from '../institutions/senate';
import { tickSystems2To7Year } from '../operations/annualOperations';
import { tickLivingGalaxyOverhaulYear } from '../livingGalaxyOverhaul';
import { ADULT_AGE, clamp, makeLogId } from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import { evaluateLifeRibbons } from '../legacyAndCharity';

/** Preserve the opening status for the entire turn, even if a later effect revives the player. */
export function tickAnnualSystems(
  state: CharacterState, nextState: CharacterState, catalog: GameCatalog, rng: RngFn,
  netCredits: number, scrutinyDelta: number,
) {
  const { age: nextAge, currentYear: nextYear, alive, prison: nextPrison, eraId: nextEraId } = nextState;
  if (alive && !nextPrison) {
    nextState = tickForcePathYear(nextState, catalog, rng);
    if (nextState.forceSensitive && scrutinyDelta !== 0) {
      const fp = ensureForcePathState(nextState);
      nextState = {
        ...nextState,
        forcePathState: {
          ...fp,
          inquisitorScrutiny: clamp(
            fp.inquisitorScrutiny + scrutinyDelta,
            0,
            100
          ),
        },
      };
    }
    nextState = tickCommandHierarchyYear(nextState, catalog);
  }
  let districtAndInsurance = 0;
  if (alive) {
    const senateLawTick = tickActiveSenateLawsOnAgeUp(nextState, nextYear, nextAge);
    if (senateLawTick.expiredChronicleEntries.length > 0) {
      nextState = {
        ...nextState,
        senateChamberState: senateLawTick.senateChamberState,
        chronicle: prependChronicle(senateLawTick.expiredChronicleEntries, nextState.chronicle),
      };
    }
    nextState = tickSystems2To7Year(nextState, catalog, rng);
    nextState = tickFrontierYear(nextState, netCredits, catalog);
    nextState = advanceUnderworldRoutesOnAgeUp(nextState, catalog, rng);
    nextState = advanceCanonDivergencesOnAgeUp(nextState);
    nextState = advanceReactiveDivergenceOnAgeUp(nextState, catalog);
    const summitTick = tickDiplomaticSummitsOnAgeUp(nextState, nextYear, nextAge);
    if (summitTick.diplomaticSummitState) {
      nextState = {
        ...nextState,
        diplomaticSummitState: summitTick.diplomaticSummitState,
        chronicle:
          summitTick.expiredChronicleEntries.length > 0
            ? prependChronicle(summitTick.expiredChronicleEntries, nextState.chronicle)
            : nextState.chronicle,
      };
    }
    nextState = advanceLegacyInstitutionOnAgeUp(nextState);
    districtAndInsurance = districtBill(nextState);
    nextState = advanceEverydayExpandedOnAgeUp(nextState, rng);
    nextState = advanceLivingCompanionsOnAgeUp(nextState);
    nextState = tickLivingGalaxyOverhaulYear(nextState, catalog, rng);
    nextState = tickAnnualRealEstate(nextState, rng, nextPrison ? null : annualPropertyQuote(state) ?? null);
    nextState = tickAnnualShipOperations(nextState);
    nextState = tickAnnualRacketsAndCantina(nextState, rng);
    nextState = tickAnnualWorldStory(nextState, catalog).state;
    const premium = getAnnualInsurancePremiumTotal(nextState);
    if (nextState.credits >= premium) districtAndInsurance += premium;
    nextState = tickAnnualDeepLife(nextState, rng);
    nextState = tickDynastyRolesOnAgeUp(nextState);
    if (nextAge <= 16) {
      nextState = applyAnnualYouthFocusGrowth(nextState, nextAge);
    }
    if (nextAge === ADULT_AGE && state.age < ADULT_AGE) {
      const grad = graduateYouthToAdulthood(nextState, nextAge);
      nextState = grad.state;
      if (grad.milestoneEntry) {
        nextState = {
          ...nextState,
          chronicle: prependChronicle({
              id: makeLogId('youth_grad', nextYear, nextAge, nextState.chronicle.length + 1),
              year: nextYear,
              age: nextAge,
              type: 'milestone' as const,
              title: grad.milestoneEntry.title,
              body: grad.milestoneEntry.text,
            }, nextState.chronicle),
        };
      }
    }
    nextState = tickElectionsOnAgeUp(nextState, catalog, rng);
    catalog = catalogForCharacter(catalog,nextState);
  }
  if (!nextState.alive) {
    nextState = tryConsumeBloodOathShield(nextState);
  }

  nextState.holoNetNews = stepTurnHoloNetNews(state, nextState, catalog, rng);
  nextState = tickLivingGalaxy5Year(state, nextState, catalog, rng);

  // Evaluate newly earned BitLife-style Life Ribbons
  const ribbonCheck = evaluateLifeRibbons(nextState, catalog);
  nextState.unlockedRibbonIds = ribbonCheck.unlockedRibbonIds;
  if (ribbonCheck.newlyUnlocked.length > 0) {
    nextState.chronicle = prependChronicle(ribbonCheck.newlyUnlocked.map((r, i) => ({
        id: makeLogId(`rib_${i}`, nextYear, nextAge, nextState.chronicle.length + 1 + i),
        year: nextYear,
        age: nextAge,
        type: 'milestone' as const,
        title: `Life Ribbon Earned: ${r.name}`,
        body: r.description,
      })), nextState.chronicle);
  }

  // Randomly select an era- and faction-matched event from events.json at the end of every age-up cycle
  // to affect credits, promotion eligibility, risk level, stats, and current job salary.
  const beforeDispatch = nextState.credits;
  if (alive) {
    nextState = handleAgeUpEraEvent(nextState, {
      rng,
      eraId: nextEraId,
      factionId: nextState.factionId,
      events: AGE_UP_ERA_EVENTS as unknown as EraCycleTempEventDef[],
    }) as CharacterState;
  }

  const dispatchCredits = nextState.credits - beforeDispatch;
  // Yearly Galactic Expansion maintenance: cool down safe-house cover, prune consumed rumors, track visited planet
  if (alive && nextState.expansionState) {
    const exp = nextState.expansionState;
    const nextVisited =
      nextState.currentPlanetId && !exp.visitedPlanetIds.includes(nextState.currentPlanetId)
        ? [...exp.visitedPlanetIds, nextState.currentPlanetId]
        : exp.visitedPlanetIds;
    nextState = {
      ...nextState,
      expansionState: {
        ...exp,
        crew: exp.crew.map((member) =>
          member.interactedThisYear ? { ...member, interactedThisYear: false } : member
        ),
        strongholdSafeHouseActive: false,
        activeRumors: exp.activeRumors.filter((r) => !r.consumed),
        visitedPlanetIds: nextVisited,
      },
    };
  }

  return { nextState, districtAndInsurance, dispatchCredits };
}
