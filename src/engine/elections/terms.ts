import { prependChronicle } from '../chronicle/entries';
import { clampRange as clamp } from '../limits';
import { makeMonotonicChronicleId } from '../chronicleIds';
import type { CharacterState, ChronicleEntry, GameCatalog } from '../types';
import { ensureElectionState } from './rules';
import type { RngFn } from './rules';
import { civicController,civicSeatLock, heldOfficeJurisdictionLock } from './jurisdiction';
import { isElectedOfficeJobId } from './office';
import { closeCareerEntries, resolveElectionDay,resolveScheduledElectionDay } from './results';

export function tickElectionsOnAgeUp(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): CharacterState {
 return tickElections(state,catalog,rng);
}

/** Internal annual system only: the engine's actual opening state proves the turn. */
export function settleElectionsOnAnnualAdvance(before:CharacterState,state:CharacterState,catalog:GameCatalog,rng:RngFn):CharacterState{
 return tickElections(state,catalog,rng,before);
}

function tickElections(state:CharacterState,catalog:GameCatalog,rng:RngFn,annualOpening?:CharacterState):CharacterState{
  if (!state.alive) return state;
  const es = ensureElectionState(state);
  if (!es.activeCampaign && !es.heldOffice) return state;

  let nextState = state;
  let heldOffice = es.heldOffice;
  let activeCampaign = es.activeCampaign;
  let nextJobId = state.currentJobId;
  let nextYearsInJob = state.yearsInCurrentJob;
  let nextCareerHistory = state.careerHistory;
  let nextPoliticalPromotionBoost = state.politicalPromotionBoost ?? 0;
  let nextPendingPromotionOffer = state.pendingPromotionOffer ?? null;
  const addedLogs: ChronicleEntry[] = [];

  if (state.prison) {
    if (heldOffice) {
      if (
        nextJobId &&
        (nextJobId === heldOffice.linkedJobId || isElectedOfficeJobId(nextJobId))
      ) {
        nextCareerHistory = closeCareerEntries(nextCareerHistory, state.currentYear);
        nextJobId = null;
        nextYearsInJob = 0;
        nextPoliticalPromotionBoost = 0;
        nextPendingPromotionOffer = null;
      }
      addedLogs.push({
        id: makeMonotonicChronicleId(
          'elec_impeach',
          state.currentYear,
          state.age,
          state.chronicle.length + 1
        ),
        year: state.currentYear,
        age: state.age,
        type: 'warning',
        title: `Removed from Office: ${heldOffice.officeTitle}`,
        body: `Incarceration forced your removal from ${heldOffice.officeTitle} and terminated your political appointment.`,
      });
      heldOffice = null;
    }
    if (activeCampaign) {
      addedLogs.push({
        id: makeMonotonicChronicleId(
          'elec_forfeit',
          state.currentYear,
          state.age,
          state.chronicle.length + 2
        ),
        year: state.currentYear,
        age: state.age,
        type: 'warning',
        title: `Campaign Suspended: ${activeCampaign.officeTitle}`,
        body: `Arrest ended your campaign for ${activeCampaign.officeTitle}.`,
      });
      activeCampaign = null;
    }
    return {
      ...nextState,
      currentJobId: nextJobId,
      yearsInCurrentJob: nextYearsInJob,
      careerHistory: nextCareerHistory,
      politicalPromotionBoost: nextPoliticalPromotionBoost,
      pendingPromotionOffer: nextPendingPromotionOffer,
      electionState: {
        ...es,
        heldOffice,
        activeCampaign,
      },
      chronicle: prependChronicle(addedLogs, nextState.chronicle),
    };
  }

  const transitions=[...(es.authorityTransitions??[])];
  const scopeReceipt=(seat:NonNullable<typeof heldOffice>|NonNullable<typeof activeCampaign>,kind:'office-ended'|'campaign-ended',reason:string,sourceId:string)=>transitions.unshift({owner:state.id,route:state.timeline?.id??state.id,eraId:state.eraId,year:state.currentYear,planetId:seat.planetId,factionId:seat.factionId,controllerId:civicController(state,catalog,seat.planetId)??'unknown',sourceId,kind,reason});
  const officeLoss=heldOffice&&heldOfficeJurisdictionLock(state,catalog,heldOffice);
  if(heldOffice&&officeLoss){
    if(nextJobId&&(nextJobId===heldOffice.linkedJobId||isElectedOfficeJobId(nextJobId))){
      nextCareerHistory=closeCareerEntries(nextCareerHistory,state.currentYear);nextJobId=null;nextYearsInJob=0;nextPoliticalPromotionBoost=0;nextPendingPromotionOffer=null;
    }
    addedLogs.push({id:makeMonotonicChronicleId('elec_jurisdiction',state.currentYear,state.age,state.chronicle.length+1),year:state.currentYear,age:state.age,type:'warning',title:'Mandate concluded · '+heldOffice.officeTitle,body:officeLoss+' The documented office ends; household assets and residence remain unchanged.'});
    scopeReceipt(heldOffice,'office-ended',officeLoss,heldOffice.sourceCampaignId??'legacy-seat/'+heldOffice.tierId+'/'+heldOffice.electedYear);
    heldOffice=null;
  }
  if(activeCampaign&&(civicSeatLock(state,catalog,activeCampaign)||state.currentYear>activeCampaign.electionYear)){
    addedLogs.push({id:makeMonotonicChronicleId('elec_jurisdiction',state.currentYear,state.age,state.chronicle.length+addedLogs.length+1),year:state.currentYear,age:state.age,type:'warning',title:'Campaign concluded · '+activeCampaign.officeTitle,body:civicSeatLock(state,catalog,activeCampaign)||'The scheduled election has passed.'});
    scopeReceipt(activeCampaign,'campaign-ended',civicSeatLock(state,catalog,activeCampaign)||'The scheduled election has passed.',activeCampaign.id);
    activeCampaign=null;
  }
  nextState={...nextState,currentJobId:nextJobId,yearsInCurrentJob:nextYearsInJob,careerHistory:nextCareerHistory,politicalPromotionBoost:nextPoliticalPromotionBoost,pendingPromotionOffer:nextPendingPromotionOffer,electionState:{...es,heldOffice,activeCampaign,authorityTransitions:transitions.slice(0,40)},chronicle:addedLogs.length?prependChronicle(addedLogs,nextState.chronicle):nextState.chronicle};
  // Jurisdiction notices are already committed, including on successful elections.
  addedLogs.length=0;

  // Step campaign neglect/reset for the new year first
  if (activeCampaign) {
    const neglectedLastYear = activeCampaign.actionsTakenThisYear.length === 0;
    let nextPlayerPoll = activeCampaign.playerPollPct;
    let nextRivalPoll = activeCampaign.rivalPollPct;
    if (neglectedLastYear) {
      nextPlayerPoll = clamp(nextPlayerPoll - 2, 5, 88);
      nextRivalPoll = clamp(nextRivalPoll + 3, 5, 88);
      if (nextPlayerPoll + nextRivalPoll > 96) {
        nextRivalPoll = Math.max(4, 96 - nextPlayerPoll);
      }
    }
    activeCampaign = {
      ...activeCampaign,
      playerPollPct: nextPlayerPoll,
      rivalPollPct: nextRivalPoll,
      actionsTakenThisYear: [],
    };
  }

  // Resolve Election Day BEFORE concluding an expiring term so a successful re-election
  // rolls seamlessly into the next term without an unemployment gap.
  const electionResolvesToday = Boolean(
    activeCampaign && nextState.currentYear >= activeCampaign.electionYear
  );
  if (electionResolvesToday && activeCampaign) {
    const preElectionState: CharacterState = {
      ...nextState,
      electionState: {
        ...ensureElectionState(nextState),
        heldOffice,
        activeCampaign,
      },
    };
    const electionResult = annualOpening?resolveScheduledElectionDay(annualOpening,preElectionState,catalog,rng):resolveElectionDay(preElectionState, catalog, rng);
    if (electionResult.won) {
      return electionResult.state;
    }
    // Lost Election Day: continue aging the existing heldOffice term (which may expire right now)
    nextState = electionResult.state;
    const postLossEs = ensureElectionState(nextState);
    heldOffice = postLossEs.heldOffice;
    // A refused tally is not an election loss. Retain the actual campaign on its
    // scheduled year and keep related historical receipts; a later expired
    // campaign is closed by the explicit expiry rule, not fabricated voting.
    activeCampaign = electionResult.resolution?null:postLossEs.activeCampaign;
    nextJobId = nextState.currentJobId;
    nextYearsInJob = nextState.yearsInCurrentJob;
    nextCareerHistory = nextState.careerHistory;
    nextPoliticalPromotionBoost = nextState.politicalPromotionBoost ?? 0;
    nextPendingPromotionOffer = nextState.pendingPromotionOffer ?? null;
  }

  if (heldOffice) {
    const nextYearsLeft = heldOffice.termYearsLeft - 1;
    if (nextYearsLeft <= 0) {
      const wasActiveElectedJob = Boolean(
        nextJobId &&
          (nextJobId === heldOffice.linkedJobId || isElectedOfficeJobId(nextJobId))
      );
      if (wasActiveElectedJob) {
        nextCareerHistory = closeCareerEntries(nextCareerHistory, nextState.currentYear);
        nextJobId = null;
        nextYearsInJob = 0;
        nextPoliticalPromotionBoost = 0;
        nextPendingPromotionOffer = null;
      }
      addedLogs.push({
        id: makeMonotonicChronicleId(
          'elec_term',
          nextState.currentYear,
          nextState.age,
          nextState.chronicle.length + 1
        ),
        year: nextState.currentYear,
        age: nextState.age,
        type: 'career',
        title: `Term Concluded: ${heldOffice.officeTitle}`,
        body: wasActiveElectedJob
          ? `Your ${heldOffice.termYears}-year mandate as ${heldOffice.officeTitle} has concluded. You have stepped down from office and are now unemployed—run for office again or apply for a new career.`
          : `Your ${heldOffice.termYears}-year mandate as ${heldOffice.officeTitle} has concluded cleanly. You may stand for re-election or seek higher office.`,
      });
      heldOffice = null;
    } else {
      const approvalDrift = (nextState.politicalCorruption ?? 0) > 45 ? -3 : 1;
      heldOffice = {
        ...heldOffice,
        termYearsLeft: nextYearsLeft,
        approvalRating: clamp(heldOffice.approvalRating + approvalDrift, 20, 98),
      };
      if (nextYearsLeft === 1 && !activeCampaign) {
        addedLogs.push({
          id: makeMonotonicChronicleId(
            'elec_final_yr',
            nextState.currentYear,
            nextState.age,
            nextState.chronicle.length + 1
          ),
          year: nextState.currentYear,
          age: nextState.age,
          type: 'warning',
          title: `Final Year in Office: ${heldOffice.officeTitle}`,
          body: `Your ${heldOffice.termYears}-year term as ${heldOffice.officeTitle} expires next year. File a 1-year re-election campaign in Career → Run for Office now, or you will leave office and become unemployed.`,
        });
      }
    }
  }

  const latestEs = ensureElectionState(nextState);
  return {
    ...nextState,
    currentJobId: nextJobId,
    yearsInCurrentJob: nextYearsInJob,
    careerHistory: nextCareerHistory,
    politicalPromotionBoost: nextPoliticalPromotionBoost,
    pendingPromotionOffer: nextPendingPromotionOffer,
    electionState: {
      ...latestEs,
      heldOffice,
      activeCampaign,
    },
    chronicle:
      addedLogs.length > 0
        ? prependChronicle(addedLogs, nextState.chronicle)
        : nextState.chronicle,
  };
}
