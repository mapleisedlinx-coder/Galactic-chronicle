import {simulationIdentityKey} from '../replay/model';
import { governingAppointment, isGoverningRuler } from '../governance/historicalAuthority';
import { lifeDecisionBusy } from '../lifeAvailability';
import { hasActionPoints, spendActionPoint } from '../actionPoints';
import { getSovereignTreasuryView,quoteSovereignPublicExpense,spendSovereignPublicExpense,readSovereignTreasury } from '../sovereignScenario/treasury';
import { prependChronicle } from '../chronicle/entries';
import { getCurrentPlanet, getEraById, getFactionById, getJobById } from '../catalogIndex';
import { clamp, makeLogId } from '../enginePrimitives';
import { classifyCareerAuthorityTrack,getTierAuthorityProfile } from '../governance/authority';
import { ensureGalacticTimelineState } from '../governance/timeline';
import type { CareerAuthorityTrack, CharacterState, ChronicleEntry, GameCatalog } from '../types';
import {
  SOVEREIGN_AGENDA_MIN_TIER,
  getSovereignStabilityBand,
  ensureSovereignAgendaState,
} from './stability';
import type {
  SovereignAgendaHistoryEntry,
  SovereignAgendaState,
  SovereignAgendaChoice,
  YearlySovereignAgendaSnapshot,
} from './stability';
import { EMERGENCY_AGENDAS, TRACK_AGENDAS, agendaPublicCost } from './templates';
import type { AgendaTemplate } from './templates';

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const termId=(a:NonNullable<ReturnType<typeof governingAppointment>>) => JSON.stringify([a.source,a.job.id,a.polity,a.siteId,a.station.startedYear]);
const deferralDelta=(emergency:boolean)=>emergency?-7:-3;

function formatChoicePreviews(choice: {
  creditDelta: number;
  stabilityDelta: number;
  hegemonyDelta: number;
  repDelta: number;
  heatDelta: number;
  moraleDelta: number;
}): string[] {
  const parts: string[] = [];
  if (choice.stabilityDelta !== 0) {
    parts.push(`${choice.stabilityDelta > 0 ? '+' : ''}${choice.stabilityDelta} Stability`);
  }
  if (choice.creditDelta !== 0) {
    const abs = Math.abs(choice.creditDelta).toLocaleString();
    parts.push(choice.creditDelta > 0 ? `+${abs} public cr` : `-${abs} public cr`);
  }
  if (choice.hegemonyDelta !== 0) {
    parts.push(`${choice.hegemonyDelta > 0 ? '+' : ''}${choice.hegemonyDelta}% Hegemony`);
  }
  if (choice.repDelta !== 0) {
    parts.push(`${choice.repDelta > 0 ? '+' : ''}${choice.repDelta} Rep`);
  }
  if (choice.heatDelta !== 0) {
    parts.push(`${choice.heatDelta > 0 ? '+' : ''}${choice.heatDelta} Heat`);
  }
  if (choice.moraleDelta !== 0) {
    parts.push(`${choice.moraleDelta > 0 ? '+' : ''}${choice.moraleDelta} Morale`);
  }
  return parts;
}

function pickAgendaTemplate(
  state: CharacterState,
  track: CareerAuthorityTrack,
  stabilityScore: number,
  lastAgendaId: string | null
): { template: AgendaTemplate; isEmergency: boolean } {
  const isEmergency = stabilityScore < 40;
  const pool = isEmergency
    ? EMERGENCY_AGENDAS
    : TRACK_AGENDAS[track] ?? TRACK_AGENDAS.corporate_science;
  const baseIdx = deterministicHash(`${simulationIdentityKey(state)}:${state.currentYear}:${track}:${isEmergency ? 'e' : 'n'}`) % pool.length;
  let chosen = pool[baseIdx];
  if (pool.length > 1 && lastAgendaId && chosen.id === lastAgendaId) {
    chosen = pool[(baseIdx + 1) % pool.length];
  }
  return { template: chosen, isEmergency };
}

export function getYearlySovereignAgenda(
  state: CharacterState,
  catalog: GameCatalog
): YearlySovereignAgendaSnapshot {
  const actual=governingAppointment(state,catalog);
  const profile=actual?classifyCareerAuthorityTrack(actual.job):getTierAuthorityProfile(state,catalog);
  const effectiveTier=actual?.tier??0;
  const agendaState = ensureSovereignAgendaState(state, catalog);
  const stabilityBand = getSovereignStabilityBand(agendaState.stabilityScore);
  const treasury=actual?getSovereignTreasuryView(state,catalog):undefined;
  const term=actual?termId(actual):undefined;
  const lockReason=!actual||effectiveTier<SOVEREIGN_AGENDA_MIN_TIER||!isGoverningRuler(state,catalog)
    ? 'Requires a current ruling appointment at its governing seat.'
    :lifeDecisionBusy(state)?'Resolve the current life decision before governing.':undefined;
  if(lockReason){
    const unlockReason=lockReason;
    return {
      unlocked: false,actionable:false,
      unlockReason,
      effectiveTier,
      stabilityScore: agendaState.stabilityScore,
      stabilityBand,
      stableYearsStreak: agendaState.stableYearsStreak,
      resolvedThisYear: false,
      resolvedChoiceId: null,
      resolvedOutcomeSummary: null,
      agenda: null,
      recentHistory: agendaState.history,
    };
  }

  const resolvedThisYear = agendaState.resolvedYear === state.currentYear;
  const lastDifferentYearAgendaId =
    agendaState.history.find((h) => h.year !== state.currentYear)?.agendaId ?? null;

  const retained=resolvedThisYear?[...EMERGENCY_AGENDAS,...Object.values(TRACK_AGENDAS).flat()].find(t=>t.id===agendaState.resolvedAgendaId):undefined;
  const {template,isEmergency}=retained?{template:retained,isEmergency:EMERGENCY_AGENDAS.some(t=>t.id===retained.id)}:pickAgendaTemplate(state,profile.trackCategory,agendaState.stabilityScore,lastDifferentYearAgendaId);

  const factionName = getFactionById(catalog, state.factionId)?.name ?? state.factionId;
  const planetName = getCurrentPlanet(state, catalog)?.name ?? 'the capital sector';
  const eraName = getEraById(catalog, state.eraId)?.name ?? 'this era';
  const office = getJobById(catalog, state.currentJobId)?.title ?? profile.trackTitle;
  const deferred={id:'defer',label:'Defer the docket',stance:'Unresolved priorities',detail:'Leave the public reserve untouched; unresolved pressure costs stability.',baseCredits:0,stabilityDelta:deferralDelta(isEmergency),hegemonyDelta:0,repDelta:0,heatDelta:0,moraleDelta:0};
  const choices: SovereignAgendaChoice[] = [...template.choices,deferred].map((c) => {
    const source='agenda:'+c.id,scaledCredits=-(agendaPublicCost(source)??0);
    const quote=quoteSovereignPublicExpense(state,catalog,source);
    const actionCost=c.id==='defer'||state.sandboxRules?.unlimitedActions?0:1;
    const actionLock=resolvedThisYear?'This year’s docket is already settled.':!hasActionPoints(state,actionCost)?'No annual actions remaining.':!quote?.eligible?quote?.reason??'No verified public account for this appointment.':undefined;
    const affordable=!actionLock;
    const signature=JSON.stringify([state.id,state.timeline?.id??state.id,state.currentYear,term,template.id,c.id,agendaState.stabilityScore,state.factionRep[state.factionId],state.galactic_heat,state.stats.morale,quote?.signature,actionCost]);
    // Routine decisions govern the actual seat, not every world in the galaxy.
    // Restrictive stances trade short-term stability for backlash, never windfall.
    const compromise=template.choices.find(x=>x.baseCredits===0)?.stabilityDelta??4;
    const nominal=c.baseCredits>0?Math.max(c.stabilityDelta,compromise+2):c.stabilityDelta;
    const standing=state.factionRep[state.factionId]??0,heat=state.galactic_heat??0;
    const effects={stabilityDelta:clamp(agendaState.stabilityScore+nominal,0,100)-agendaState.stabilityScore,hegemonyDelta:0,
      repDelta:clamp(standing+c.repDelta,-100,100)-standing,heatDelta:clamp(heat+c.heatDelta,0,100)-heat,moraleDelta:clamp(state.stats.morale+c.moraleDelta,0,100)-state.stats.morale};
    const previewParts=formatChoicePreviews({creditDelta:scaledCredits,...effects});
    return {
      id: c.id,
      label: c.label,
      stance: c.stance,
      detail: c.baseCredits>0?`${c.label} as a restrictive policy; no revenue is booked or paid to the household.`:c.detail,
      creditDelta: scaledCredits,
      ...effects,
      affordable,lockReason:actionLock,actionCost,signature,
      previewParts,
    };
  });

  return {
    unlocked: true,actionable:!resolvedThisYear&&choices.some(q=>q.affordable),
    unlockReason: null,
    effectiveTier,siteId:actual?.siteId,termId:term,publicBalance:treasury?.cash,deadlineYear:state.currentYear,
    stabilityScore: agendaState.stabilityScore,
    stabilityBand,
    stableYearsStreak: agendaState.stableYearsStreak,
    resolvedThisYear,
    resolvedChoiceId: resolvedThisYear ? agendaState.resolvedChoiceId : null,
    resolvedOutcomeSummary: resolvedThisYear ? agendaState.resolvedOutcomeSummary : null,
    agenda: {
      id: template.id,
      title: template.title,
      kicker: template.kicker,
      briefing: `This docket governs the verified seat at ${planetName}; no other world is transferred or awarded a policy bonus. `+template.buildBriefing({
        faction: factionName,
        planet: planetName,
        era: eraName,
        office,
      }),
      isEmergency,
      track: profile.trackCategory,
      choices,
    },
    recentHistory: agendaState.history,
  };
}

export function resolveYearlySovereignAgenda(
  state: CharacterState,
  catalog: GameCatalog,
  choiceId: string,
  expectedSignature?:string
): {
  success: boolean;
  state: CharacterState;
  message: string;
  stabilityDelta: number;
} {
  const snapshot = getYearlySovereignAgenda(state, catalog);
  if (!snapshot.unlocked || !snapshot.agenda) {
    return {
      success: false,
      state,
      message: snapshot.unlockReason ?? 'Yearly Sovereign Agenda is not unlocked yet.',
      stabilityDelta: 0,
    };
  }
  if (snapshot.resolvedThisYear) {
    return {
      success: false,
      state,
      message: 'This year’s Sovereign Agenda has already been enacted. Advance to next year for the next docket.',
      stabilityDelta: 0,
    };
  }
  const choice = snapshot.agenda.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return {
      success: false,
      state,
      message: 'Selected agenda decree not found.',
      stabilityDelta: 0,
    };
  }
  if (!choice.affordable||choice.signature!==expectedSignature) {
    return {
      success: false,
      state,
      message: choice.lockReason??'Docket terms changed. Review the current choice.',
      stabilityDelta: 0,
    };
  }

  const source='agenda:'+choice.id;
  const quote=quoteSovereignPublicExpense(state,catalog,source);
  if(!quote?.eligible)return {success:false,state,message:quote?.reason??'Invalid public account.',stabilityDelta:0};
  const spent=spendSovereignPublicExpense(state,catalog,quote);
  if(!spent.success)return {success:false,state,message:spent.message,stabilityDelta:0};
  const ap=choice.id==='defer'?{allowed:true,state:spent.state,message:''}:spendActionPoint(spent.state,'sovereign-agenda');
  if(!ap.allowed)return {success:false,state,message:ap.message,stabilityDelta:0};
  const prevAgenda = ensureSovereignAgendaState(state, catalog);
  const gState = ensureGalacticTimelineState(state, catalog);
  const nextStability = clamp(prevAgenda.stabilityScore + choice.stabilityDelta, 0, 100);
  const nextStreak = nextStability >= 55 ? prevAgenda.stableYearsStreak + 1 : 0;
  const nextFactionRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + choice.repDelta, -100, 100),
  };
  const nextHeat = clamp((state.galactic_heat ?? 0) + choice.heatDelta, 0, 100);
  const nextMorale = clamp(state.stats.morale + choice.moraleDelta, 0, 100);

  const nextBand = getSovereignStabilityBand(nextStability);
  const summary = `${choice.label} (${choice.previewParts.join(' · ')}) — Stability ${nextStability}% (${nextBand.label})`;

  const historyEntry: SovereignAgendaHistoryEntry = {
    year: state.currentYear,
    age: state.age,
    agendaId: snapshot.agenda.id,
    agendaTitle: snapshot.agenda.title,
    choiceId: choice.id,
    choiceLabel: choice.label,
    stabilityDelta: choice.stabilityDelta,
    outcomeSummary: summary,owner:state.id,route:state.timeline?.id??state.id,termId:snapshot.termId,siteId:snapshot.siteId,polity:state.factionId,eraId:state.eraId,publicDebit:-choice.creditDelta,deferred:choice.id==='defer',
  };

  const nextAgendaState: SovereignAgendaState = {
    stabilityScore: nextStability,
    resolvedYear: state.currentYear,
    resolvedAgendaId: snapshot.agenda.id,
    resolvedChoiceId: choice.id,
    resolvedOutcomeSummary: summary,
    stableYearsStreak: nextStreak,
    history: [historyEntry, ...prevAgenda.history].slice(0, 12),
    fiscalPressure:prevAgenda.fiscalPressure,
  };

  const entry: ChronicleEntry = {
    id: makeLogId('sovereign_agenda', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: `Sovereign Agenda: ${snapshot.agenda.title}`,
    body: `Enacted "${choice.label}" (${choice.stance}). ${choice.previewParts.join(', ')}. Regime stability is now ${nextStability}% (${nextBand.label}).`,
  };

  return {
    success: true,
    stabilityDelta: choice.stabilityDelta,
    message: `Agenda enacted: ${summary}.`,
    state: {
      ...ap.state,
      factionRep: nextFactionRep,
      galactic_heat: nextHeat,
      stats: {
        ...state.stats,
        morale: nextMorale,
      },
      galacticState: gState,
      sovereignAgenda: nextAgendaState,
      chronicle: prependChronicle(entry, ap.state.chronicle),
    },
  };
}

/**
 * Helper used when Fortify Sector runs so both War Room fortification and
 * Yearly Sovereign Agenda decisions feed the same unified stability meter.
 */
export function applyRegimeStabilityBoost(
  state: CharacterState,
  catalog: GameCatalog,
  delta: number
): SovereignAgendaState {
  const prev = ensureSovereignAgendaState(state, catalog);
  return {
    ...prev,
    stabilityScore: clamp(prev.stabilityScore + delta, 0, 100),
  };
}

/** Close an unattended docket only for the same actual governing term across
 * the annual boundary. No expenditure, appointment, or private money is invented. */
export function settleNeglectedSovereignAgenda(previous:CharacterState,after:CharacterState,catalog:GameCatalog):CharacterState {
  if(!after.alive||previous.id!==after.id||after.currentYear!==previous.currentYear+1||previous.eraId!==after.eraId)return after;
  const a=governingAppointment(previous,catalog),b=governingAppointment(after,catalog);
  if(!a||!b||a.tier<SOVEREIGN_AGENDA_MIN_TIER||termId(a)!==termId(b))return after;
  const old=ensureSovereignAgendaState(previous,catalog);
  // Signed arrears are a real public-service failure. A free compromise cannot
  // keep perfect legitimacy for years while services and civil pay go unpaid.
  const account=readSovereignTreasury(after.sovereignTreasury,after),annual=account?.history.find(r=>r.kind==='annual'&&r.year===after.currentYear);
  let current=ensureSovereignAgendaState(after,catalog);
  if(account&&annual?.kind==='annual'&&!annual.detained&&account.jobId===b.job.id&&account.siteId===b.siteId&&account.polity===b.polity&&!(current.fiscalPressure?.year===after.currentYear&&current.fiscalPressure.owner===after.id&&current.fiscalPressure.route===(after.timeline?.id??after.id)&&current.fiscalPressure.siteId===b.siteId&&current.fiscalPressure.termId===termId(b))){
    const service=annual.closing.serviceArrears,salary=annual.closing.salaryArrears;
    const ratio=(service+salary*.5)/Math.max(1,annual.mandatory);
    if(ratio>0){
      const nominal=Math.min(12,Math.max(2,Math.ceil(ratio*8))),before=current.stabilityScore;
      const next=clamp(before-nominal,0,100),delta=next-before;
      const fiscalPressure={year:after.currentYear,owner:after.id,route:after.timeline?.id??after.id,siteId:b.siteId,termId:termId(b),serviceArrears:service,salaryArrears:salary,delta};
      current={...current,stabilityScore:next,stableYearsStreak:next<55?0:current.stableYearsStreak,fiscalPressure};
      const entry:ChronicleEntry={id:makeLogId('sovereign_arrears',after.currentYear,after.age,after.chronicle.length+1),year:after.currentYear,age:after.age,type:'faction',title:'Unpaid public obligations strain the mandate',body:`Actual annual bills remain unpaid: ${service.toLocaleString()} service credits, ${salary.toLocaleString()} salary credits. Local governing stability ${delta} from documented arrears; no new debt or transfer created.`};
      after={...after,sovereignAgenda:current,chronicle:prependChronicle(entry,after.chronicle)};
    }
  }
  if(old.resolvedYear===previous.currentYear||current.history.some(h=>h.year===previous.currentYear))return after;
  // Fiscal arrears still matter, but an inaccessible docket cannot be neglected.
  if(!getYearlySovereignAgenda(previous,catalog).actionable)return after;
  const {template,isEmergency}=pickAgendaTemplate(previous,classifyCareerAuthorityTrack(a.job).trackCategory,old.stabilityScore,old.history[0]?.agendaId??null);
  const delta=deferralDelta(isEmergency),next=clamp(current.stabilityScore+delta,0,100);
  const summary=`No action on ${template.title}; unresolved local pressure reduced stability by ${Math.abs(next-current.stabilityScore)}. No spending was approved.`;
  const row:SovereignAgendaHistoryEntry={year:previous.currentYear,age:previous.age,agendaId:template.id,agendaTitle:template.title,choiceId:'neglected',choiceLabel:'Docket unattended',stabilityDelta:next-current.stabilityScore,outcomeSummary:summary,owner:previous.id,route:previous.timeline?.id??previous.id,termId:termId(a),siteId:a.siteId,polity:a.polity,eraId:previous.eraId,publicDebit:0,deferred:true};
  const entry:ChronicleEntry={id:makeLogId('sovereign_agenda_neglected',after.currentYear,after.age,after.chronicle.length+1),year:after.currentYear,age:after.age,type:'faction',title:'Sovereign docket unattended',body:summary};
  return {...after,sovereignAgenda:{...current,stabilityScore:next,resolvedYear:previous.currentYear,resolvedAgendaId:template.id,resolvedChoiceId:'neglected',resolvedOutcomeSummary:summary,stableYearsStreak:0,history:[row,...current.history].slice(0,12)},chronicle:prependChronicle(entry,after.chronicle)};
}
