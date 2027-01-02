import { recordApexOutcome } from '../governance/apexProof';
import { catalogForCharacter } from '../governance/registry';
import { recordMasteryDutyProof } from '../professionMastery';
import { prependChronicle } from '../chronicle/entries';
import { getActionRepeatPreview, scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';
import type {
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  JobMinigameDef,
  MinigameOutcomePayload,
  MinigameStatsRecord,
  MinigameType,
  StatModifiers,
} from '../types';
import { applyScaledStatMods } from '../statGrowth';
import { clamp, makeLogId } from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import { checkCrimeEligibility, checkFunMinigameEligibility, checkJobMinigameEligibility, getJobById, getMinigamesForJob } from '../catalogIndex';
import { getArcadeMasterySummary } from '../arcadeMastery';
import { attemptPrisonEscape, commitCrimeSidegig } from '../prisonAndCrime';

// Incarceration, crime sidegigs, prison labor, and escape live in ./prisonAndCrime.
function recordMinigameStats(
  prev: MinigameStatsRecord | undefined,
  mgType: MinigameType | undefined,
  won: boolean,
  score: number
): MinigameStatsRecord {
  const base: MinigameStatsRecord = {
    played: (prev?.played ?? 0) + 1,
    won: (prev?.won ?? 0) + (won ? 1 : 0),
    masteries: (prev?.masteries ?? 0) + (won && score >= 90 ? 1 : 0),
    bestScoreByType: { ...(prev?.bestScoreByType ?? {}) },
  };
  if (mgType) {
    const prevBest = base.bestScoreByType[mgType] ?? 0;
    base.bestScoreByType[mgType] = Math.max(prevBest, Math.round(score));
  }
  return base;
}

/** Canonical preview and settlement share the same action-ledger multiplier. */
export function getJobMinigameRewardPreview(
  state: CharacterState,
  mg: JobMinigameDef,
  won = true,
  mastery = false,
  multiplier = getActionRepeatPreview(state, `minigame:job:${mg.id}`).multiplier
) {
  const arcadeMastery = getArcadeMasterySummary(state);
  const rawBonus = won ? mg.bonusCredits : Math.round(mg.bonusCredits * 0.2);
  const masteryMult = won ? 1 + arcadeMastery.dutyCreditBonusPct / 100 : 1;
  const baseBonus = won && mastery ? Math.round(rawBonus * 1.45) : rawBonus;
  const scale = (value:number) => scaleRewardByMultiplier(value,multiplier);
  return {
    credits:scale(Math.round(baseBonus*masteryMult)),
    rep:scale(won ? mastery ? 11 : 7 : -2),
    merit:scale(won ? (mastery ? 34 : 22) + arcadeMastery.dutyMeritBonus : 6),
    stat:scale(won ? mastery ? 7 : 5 : 1),
    morale:scale(won ? mastery ? 7 : 5 : -2),
    pct:Math.round(multiplier*100),
  };
}

/**
 * Resolves rewards or penalties after completing any interactive fun, job, crime, or escape minigame.
 */
export function applyMinigameOutcome(
  state: CharacterState,
  payload: MinigameOutcomePayload,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  catalog = catalogForCharacter(catalog,state);
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if(!['fun','job','crime','escape'].includes(payload.mode) || typeof payload.won!=='boolean' ||
      !Number.isFinite(payload.score)||payload.score<0) return {state,success:false,message:'Invalid minigame result.'};
  if(payload.launch && (payload.launch.owner!==state.id || payload.launch.year!==state.currentYear ||
    (payload.mode==='job'&&payload.launch.jobId!==state.currentJobId)))
    return {state,success:false,message:'This minigame belongs to another character, year or assignment.'};
  if(payload.mode==='escape'&&!state.prison) return {state,success:false,message:'No active prison escape.'};
  payload={...payload,score:Math.min(100,payload.score)};
  const isMastery = payload.won && payload.score >= 90;

  if (payload.mode === 'crime') {
    const crime = catalog.crimes.find((c) => c.id === payload.id);
    if (!crime) return { state, success: false, message: 'Sidegig not found.' };
    const gate = checkCrimeEligibility(state, crime);
    if (!gate.eligible) return { state, success: false, message: gate.reasons[0] ?? 'Crime unavailable.' };
    const bonus = payload.won ? (isMastery ? 30 : 24) : -10;
    const crimeRes = commitCrimeSidegig(state, payload.id, catalog, bonus, rng);
    return {
      ...crimeRes,
      state: {
        ...crimeRes.state,
        minigameStats: recordMinigameStats(
          crimeRes.state.minigameStats,
          crime?.minigameType,
          payload.won,
          payload.score
        ),
      },
    };
  }

  if (payload.mode === 'escape') {
    const escRes = attemptPrisonEscape(state, 'slice', catalog, payload.won, rng);
    return {
      ...escRes,
      state: {
        ...escRes.state,
        minigameStats: recordMinigameStats(
          escRes.state.minigameStats,
          'slicer_override',
          payload.won,
          payload.score
        ),
      },
    };
  }

  const apMg = spendActionPoint(state, `minigame:${payload.mode}:${payload.id}`);
  if (!apMg.allowed) {
    return { state, success: false, message: apMg.message };
  }

  if (payload.mode === 'fun') {
    const mg = catalog.minigames.funMinigames.find((m) => m.id === payload.id);
    if (!mg) return { state, success: false, message: 'Minigame not found.' };
    const elig = checkFunMinigameEligibility(state, mg);
    if (!elig.eligible) {
      return { state, success: false, message: elig.reasons[0] ?? 'Minigame unavailable.' };
    }

    const creditDelta = payload.won ? mg.rewardCredits - mg.cost : -mg.cost;
    const nextCredits = state.credits + creditDelta;
    const baseMods = payload.won ? mg.rewardStats : mg.failStats;
    const mods: StatModifiers = isMastery
      ? {
          ...baseMods,
          morale: (baseMods.morale ?? 0) + 2,
          intellect: baseMods.intellect ? baseMods.intellect + 2 : baseMods.intellect,
          combat: baseMods.combat ? baseMods.combat + 2 : baseMods.combat,
          charisma: baseMods.charisma ? baseMods.charisma + 2 : baseMods.charisma,
          forceLevel: baseMods.forceLevel ? baseMods.forceLevel + 2 : baseMods.forceLevel,
        }
      : baseMods;
    const updated = applyScaledStatMods(apMg.state, mods);

    const masteryTag = isMastery ? ' [MASTERY]' : '';
    const mgParts: string[] = [];
    if (updated.applied.intellect > 0) mgParts.push(`+${updated.applied.intellect} INT`);
    if (updated.applied.combat > 0) mgParts.push(`+${updated.applied.combat} CBM`);
    if (updated.applied.charisma > 0) mgParts.push(`+${updated.applied.charisma} CHR`);
    if (updated.applied.forceLevel > 0) mgParts.push(`+${updated.applied.forceLevel} FRC`);
    const mgStatNote = mgParts.length > 0 ? ` · ${mgParts.join(', ')}` : '';
    const entry: ChronicleEntry = {
      id: makeLogId('mg_fun', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'life',
      title: payload.won ? `Won ${mg.name}${masteryTag}` : `Played ${mg.name}`,
      body: payload.won
        ? `Triumphed in ${mg.name} (Score ${payload.score}${isMastery ? ' · Mastery' : ''})!${
            mg.rewardCredits > 0 ? ` Collected ${mg.rewardCredits.toLocaleString()} credits.` : ''
          }${mgStatNote}`
        : `Fell short in ${mg.name} (Score ${payload.score}), walking away with lessons learned.`,
    };

    return {
      success: true,
      message: payload.won
        ? `${isMastery ? 'Mastery in' : 'Victory in'} ${mg.name} (${payload.score} pts)!${
            mg.rewardCredits > 0 ? ` +${mg.rewardCredits} cr` : ''
          }${mgStatNote}`
        : `Completed ${mg.name} (${payload.score} pts). Better luck next round.`,
      state: {
        ...apMg.state,
        credits: nextCredits,
        peakCredits: Math.max(state.peakCredits, nextCredits),
        stats: updated.stats,
        statProgress: updated.statProgress,
        forceLevel: updated.forceLevel,
        forceAlignment: updated.forceAlignment,
        minigameStats: recordMinigameStats(state.minigameStats, mg.type, payload.won, payload.score),
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  // Job duty minigame
  const job = getJobById(catalog, state.currentJobId);
  if (!job) return { state, success: false, message: 'No active job assignment.' };
  const jobMinigames = getMinigamesForJob(job, catalog);
  const mg = jobMinigames.find((m) => m.id === payload.id);
  if (!mg) return { state, success: false, message: 'Duty minigame not found.' };
  const gate = checkJobMinigameEligibility(state, mg, catalog);
  if (!gate.eligible) return { state, success: false, message: gate.reasons[0] ?? 'Duty unavailable.' };

  const reward = getJobMinigameRewardPreview(state, mg, payload.won, isMastery, apMg.multiplier);
  const bonusCredits = reward.credits;
  const nextCredits = state.credits + bonusCredits;
  const repGain = reward.rep;
  const meritGain = reward.merit;
  const nextMerit = clamp((state.promotionMerit ?? 0) + meritGain, 0, 100);
  const nextRep = { ...state.factionRep };
  nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) + repGain, -100, 100);

  const statBoost: StatModifiers = { [mg.primaryStat]: reward.stat, morale: reward.morale };
  const updated = applyScaledStatMods(apMg.state, statBoost);
  const jobMgStatVal = updated.applied[mg.primaryStat];
  const jobMgStatLabel =
    mg.primaryStat === 'forceLevel'
      ? 'FRC'
      : mg.primaryStat === 'intellect'
        ? 'INT'
        : mg.primaryStat === 'combat'
          ? 'CBM'
          : 'CHR';
  const jobMgStatNote = jobMgStatVal > 0 ? ` · +${jobMgStatVal} ${jobMgStatLabel}` : '';
  const repeatNote = reward.pct < 100 ? ` · ${reward.pct}% repeat/overtime gain` : '';

  const entry: ChronicleEntry = {
    id: makeLogId('mg_job', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: payload.won
      ? `${isMastery ? 'Exemplary Duty Mastery' : 'Duty Mastery'}: ${mg.title}`
      : `Duty Shift: ${mg.title}`,
    body: payload.won
      ? `Completed ${mg.title} (Score ${payload.score}), earning a ${bonusCredits.toLocaleString()}-credit commendation bonus, +${repGain} faction standing, and +${meritGain} Promotion Merit (${nextMerit}/100)${jobMgStatNote}${repeatNote}.`
      : `Completed ${mg.title} with lessons learned (Score ${payload.score}), earning ${bonusCredits.toLocaleString()} credits in overtime and +${meritGain} Promotion Merit${repeatNote}.`,
  };

  return {
    success: true,
    message: payload.won
      ? `${isMastery ? 'Duty Mastery!' : 'Duty excelled!'} +${bonusCredits.toLocaleString()} cr · +${repGain} standing · +${meritGain} Promotion Merit${jobMgStatNote}${repeatNote}.`
      : `Duty logged (+${bonusCredits.toLocaleString()} cr · +${meritGain} Merit)${repeatNote}.`,
    state: (payload.won ? (s: CharacterState) => recordApexOutcome(recordMasteryDutyProof(s,job,mg,payload.score,catalog),job.rankTier,'duty',mg.id,payload.score>=90,catalog,job,payload.score) : (s: CharacterState) => s)({
      ...apMg.state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      factionRep: nextRep,
      promotionMerit: nextMerit,
      stats: updated.stats,
      statProgress: updated.statProgress,
      forceLevel: updated.forceLevel,
      forceAlignment: updated.forceAlignment,
      minigameStats: recordMinigameStats(state.minigameStats, mg.type, payload.won, payload.score),
      chronicle: prependChronicle(entry, state.chronicle),
    }),
  };
}
