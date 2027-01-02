import {careerAttendanceForJob,careerPayrollSupported} from '../careerStationCore';
import {getJobById} from '../catalogIndex';
import {isJobAgeEligible} from '../ageAndRoleGates';
import { addAnnualLine } from '../annualReceipt';
import { catalogForCharacter } from '../governance/registry';
import { prependChronicle } from '../chronicle/entries';
import { tickDynastyRolesOnAgeUp } from './livingArcs';
import { tickLivingGalaxy5Year } from '../livingGalaxy/annualSimulation';
import { settleElectionsOnAnnualAdvance } from '../elections/terms';
import { applyAnnualYouthFocusGrowth, graduateYouthToAdulthood } from '../youthEngine';
import { annualPropertyQuote, tickAnnualRealEstate } from '../realEstateHousehold';
import { tickAnnualShipOperations } from '../shipInteriorEngine';
import { tickAnnualRacketsAndCantina } from '../underworldRackets';
import { tickAnnualWorldStory } from '../worldStoryEngine';
import { getAnnualInsurancePremiumTotal, tickAnnualDeepLife } from '../deepLifeEngine';
import type { AnnualReceiptLine, CharacterState, EraCycleTempEventDef, GameCatalog } from '../types';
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
  netCredits: number, scrutinyDelta: number, annualLines:AnnualReceiptLine[] = [],
) {
  const { age: nextAge, currentYear: nextYear, alive, prison: nextPrison, eraId: nextEraId } = nextState;
  const stage=(source:string,reason:string,after:CharacterState)=>{
    addAnnualLine(annualLines,nextYear,source,reason,after.credits-nextState.credits);
    return after;
  };
  if (alive && !nextPrison) {
    nextState = stage("force-path","Force path annual effects",tickForcePathYear(nextState, catalog, rng));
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
    nextState = stage("command","Command annual effects",tickCommandHierarchyYear(nextState, catalog));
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
    nextState = stage("operations","Annual operations effects",tickSystems2To7Year(nextState, catalog, rng));
    nextState = stage("frontier","Frontier annual costs and receipts",tickFrontierYear(nextState, netCredits, catalog));
    nextState = stage("underworld-routes","Underworld route annual receipts and costs",advanceUnderworldRoutesOnAgeUp(nextState, catalog, rng));
    nextState = stage("canon-divergence","Canon divergence effects",advanceCanonDivergencesOnAgeUp(nextState));
    nextState = stage("reactive-divergence","Reactive divergence effects",advanceReactiveDivergenceOnAgeUp(nextState, catalog));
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
    nextState = stage("legacy-institution","Institution-related household consequences",advanceLegacyInstitutionOnAgeUp(nextState));
    districtAndInsurance = districtBill(nextState);
    nextState = stage("district","Neighborhood rent and annual effects",advanceEverydayExpandedOnAgeUp(nextState, rng));
    nextState = stage("companions","Companion annual expenses",advanceLivingCompanionsOnAgeUp(nextState));
    nextState = stage("galaxy-overhaul","Galactic annual effects",tickLivingGalaxyOverhaulYear(nextState, catalog, rng));
    nextState = stage("property-maintenance","Property annual maintenance",tickAnnualRealEstate(nextState, rng, nextPrison ? null : annualPropertyQuote(state) ?? null));
    nextState = stage("ship-operations","Ship annual operations",tickAnnualShipOperations(nextState));
    nextState = stage("rackets","Racket and cantina annual proceeds",tickAnnualRacketsAndCantina(nextState, rng));
    nextState = stage("world-story","World story annual effects",tickAnnualWorldStory(nextState, catalog).state);
    const premium = getAnnualInsurancePremiumTotal(nextState);
    if (nextState.credits >= premium) districtAndInsurance += premium;
    nextState = stage("insurance","Annual insurance and medical effects",tickAnnualDeepLife(nextState, rng));
    nextState = stage("dynasty-roles","Dynasty role annual effects",tickDynastyRolesOnAgeUp(nextState));
    if (nextAge <= 16) {
      nextState = stage("youth-focus","Youth annual benefits",applyAnnualYouthFocusGrowth(nextState, nextAge));
    }
    if (nextAge === ADULT_AGE && state.age < ADULT_AGE) {
      const grad = graduateYouthToAdulthood(nextState, nextAge);
      nextState = stage("youth-graduation","Youth graduation",grad.state);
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
    nextState = stage("elections","Election annual effects",settleElectionsOnAnnualAdvance(state,nextState,catalog,rng));
    catalog = catalogForCharacter(catalog,nextState);
  }
  if (!nextState.alive) {
    nextState = stage("blood-oath","Blood oath annual effects",tryConsumeBloodOathShield(nextState));
  }

  nextState.holoNetNews = stepTurnHoloNetNews(state, nextState, catalog, rng);
  nextState = stage("galaxy-living","Living Galaxy annual effects",tickLivingGalaxy5Year(state, nextState, catalog, rng));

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
    // Positive occupational dispatch credit belongs to the actual opening assignment,
    // still held lawfully at annual settlement; a new title or unpaid absence earns none.
    const openingCatalog=catalogForCharacter(catalog,state),closingCatalog=catalogForCharacter(catalog,nextState);
    const openingJob=getJobById(openingCatalog,state.currentJobId,state),closingJob=getJobById(closingCatalog,nextState.currentJobId,nextState);
    const allowOccupationalRewards=!!openingJob&&!!closingJob&&openingJob.id===closingJob.id&&
      !state.prison&&!nextState.prison&&isJobAgeEligible(state.age,openingJob)&&isJobAgeEligible(nextState.age,closingJob)&&
      careerPayrollSupported(state,openingCatalog,openingJob)&&careerPayrollSupported(nextState,closingCatalog,closingJob)&&
      !careerAttendanceForJob(state,openingCatalog,openingJob).unpaidAway&&!careerAttendanceForJob(nextState,closingCatalog,closingJob).unpaidAway;
    nextState = stage("era-dispatch","Era event dispatch",handleAgeUpEraEvent(nextState, {
      rng,
      allowOccupationalRewards,
      eraId: nextEraId,
      factionId: nextState.factionId,
      events: AGE_UP_ERA_EVENTS as unknown as EraCycleTempEventDef[],
    }) as CharacterState);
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
