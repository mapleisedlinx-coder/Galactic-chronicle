import { AGE_GATES } from '../ageAndRoleGates';
import { prependChronicle } from '../chronicle/entries';
import { bactaRecoveryNote } from '../bactaRecovery';
import { ensureDebtState } from '../creditSinks';
import type {
  ActivityData,
  ActivityEligibilityResult,
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  PerformActivityResult,
  PlanetData,
  StatModifiers,
} from '../types';
import { applyScaledStatMods } from '../statGrowth';
import { clamp, makeLogId } from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import {
  getCurrentPlanet,
  getFactionById,
  getForcePowerPassiveBonusTotal,
  getMilestonePassiveBonusTotal,
} from '../catalogIndex';
import { incarcerateCharacter } from '../prisonAndCrime';
import { saveGameState } from './saveGame';

export function getActivityById(
  catalog: GameCatalog,
  activityId: string | null | undefined
): ActivityData | undefined {
  if (!activityId) return undefined;
  return (catalog.activities ?? []).find((a) => a.id === activityId);
}

export function formatPlanetServiceLabel(serviceTag: string): string {
  return serviceTag
    .split('_')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

export function getPlanetsWithService(
  catalog: GameCatalog,
  serviceTag: string
): PlanetData[] {
  return (catalog.planets ?? []).filter((p) => p.available_services.includes(serviceTag));
}

/**
 * Evaluates whether the character can perform a BitLife-style activity from `data/activities.json`,
 * verifying yearly usage cap (`activities_this_year`), credits, age gate, and current planet services.
 */
export function checkGalacticActivityEligibility(
  state: CharacterState,
  activity: ActivityData,
  catalog: GameCatalog
): ActivityEligibilityResult {
  const reasons: string[] = [];
  const currentPlanet = getCurrentPlanet(state, catalog);
  const currentPlanetName = currentPlanet?.name ?? state.homeworld;
  const usedThisYear = (state.activities_this_year ?? {})[activity.id] ?? 0;
  const maxPerYear = Math.max(1, activity.max_per_year);
  const completedThisYear = usedThisYear >= maxPerYear;

  const serviceAvailable =
    !activity.required_service ||
    Boolean(currentPlanet?.available_services.includes(activity.required_service));
  const missingService = serviceAvailable ? null : activity.required_service;

  const minAge = Math.max(activity.min_age ?? 0, activity.gambling
    ? activity.gambling.type === 'fence' ? AGE_GATES.CONTRABAND_SMUGGLING : AGE_GATES.SABACC_GAMBLING : 0);
  const maxAge = activity.max_age;
  const ageLocked = state.age < minAge || (typeof maxAge === 'number' && state.age > maxAge);
  const insufficientCredits = activity.cost > 0 && state.credits < activity.cost;

  if (!state.alive) reasons.push('Character is deceased');
  if (state.prison) reasons.push('Unavailable while incarcerated');
  if (state.pendingTransitionId || state.pendingEventId || state.pendingCareerMilestoneId) {
    reasons.push('Resolve active galactic alert first');
  }
  if (completedThisYear) {
    reasons.push(`Completed for this year (${usedThisYear}/${maxPerYear}) — resets on Age Up`);
  }
  if (state.age < minAge) reasons.push(`Unlocks at Age ${minAge}+`);
  if (typeof maxAge === 'number' && state.age > maxAge) {
    reasons.push(`Youth-only (Ages ${minAge}–${maxAge})`);
  }
  if (!serviceAvailable && missingService) {
    reasons.push(
      `Requires ${formatPlanetServiceLabel(missingService)} (unavailable on ${currentPlanetName})`
    );
  }
  if (insufficientCredits) {
    reasons.push(`Need ${activity.cost.toLocaleString()} credits`);
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    completedThisYear,
    usedThisYear,
    maxPerYear,
    serviceAvailable,
    missingService,
    currentPlanetName,
    ageLocked,
    insufficientCredits,
  };
}

/**
 * Performs a BitLife-style yearly activity from `data/activities.json`:
 * - Verifies credits, current planet `available_services`, and `activities_this_year` cap
 * - Resolves gambling wagers (Sabacc/Pazaak, Podraces/Swoops, Dejarik, Contraband Fencing)
 * - Resolves `risk_chance` rolls (cantina brawls, training injuries, cybernetic rejection, forgery arrest)
 * - Applies stat, Force alignment, faction reputation, minor-rivalry clear, and `galactic_heat` changes
 * - Logs a concise Star Wars narrative entry to the chronicle and auto-saves to `localStorage`
 */
export function performActivity(
  state: CharacterState,
  activityId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random,
  options: { deferSave?: boolean } = {}
): PerformActivityResult {
  const activity = getActivityById(catalog, activityId);
  if (!activity) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: 'Activity not found in galactic registry.',
    };
  }

  const check = checkGalacticActivityEligibility(state, activity, catalog);
  if (!check.eligible) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: check.reasons[0] ?? 'Activity currently unavailable.',
    };
  }

  const currentPlanet = getCurrentPlanet(state, catalog);
  const planetName = currentPlanet?.name ?? state.homeworld;
  const activeFaction = getFactionById(catalog, state.factionId);
  const facName = activeFaction?.shortName ?? state.factionId;

  const nextUsedMap: Record<string, number> = {
    ...(state.activities_this_year ?? {}),
    [activity.id]: check.usedThisYear + 1,
  };

  let credits = state.credits - activity.cost;
  let health = state.stats.health;
  let morale = state.stats.morale;
  let intellect = state.stats.intellect;
  let combat = state.stats.combat;
  let charisma = state.stats.charisma;
  let forceLevel = state.forceLevel;
  let forceAlignment = state.forceAlignment;
  let statProgress = { ...(state.statProgress ?? {}) };
  let galacticHeat = clamp(state.galactic_heat ?? 0, 0, 100);
  const nextRep = { ...state.factionRep };

  const applyActScaled = (mods: StatModifiers, forceAlignDelta = 0, minHealth = 5) => {
    const res = applyScaledStatMods(
      {
        ...state,
        stats: { health, morale, intellect, combat, charisma },
        forceLevel,
        forceAlignment,
        statProgress,
      },
      mods,
      forceAlignDelta,
      { minHealth }
    );
    health = res.stats.health;
    morale = res.stats.morale;
    intellect = res.stats.intellect;
    combat = res.stats.combat;
    charisma = res.stats.charisma;
    forceLevel = res.forceLevel;
    forceAlignment = res.forceAlignment;
    statProgress = res.statProgress;
    return res.applied;
  };

  const fx = activity.stat_effects ?? {};
  let outcome: PerformActivityResult['outcome'] = 'success';
  let logType: ChronicleEntry['type'] = 'life';
  let logTitle = activity.name;
  let logBody = '';
  let message = '';
  let triggerArrest = false;

  const riskTriggered = activity.risk_chance > 0 && rng() * 100 < activity.risk_chance;

  if (activity.gambling) {
    const g = activity.gambling;
    const relevantStat = state.stats[g.stat] ?? 40;
    const bonus =
      getMilestonePassiveBonusTotal(state, 'all_checks') +
      getForcePowerPassiveBonusTotal(state, catalog, 'all_checks') +
      (g.stat === 'intellect'
        ? getForcePowerPassiveBonusTotal(state, catalog, 'intellect_check')
        : g.stat === 'charisma'
          ? getForcePowerPassiveBonusTotal(state, catalog, 'diplomacy_check')
          : 0);
    const baseWinChance =
      g.type === 'podrace'
        ? 34
        : g.type === 'fence'
          ? 56
          : g.type === 'dejarik'
            ? 54
            : 46;
    const winChance = clamp(baseWinChance + Math.round((relevantStat + bonus - 45) * 0.45), 18, 82);
    const won = rng() * 100 < winChance;

    if (won) {
      const payout =
        g.min_payout + Math.floor(rng() * Math.max(1, g.max_payout - g.min_payout + 1));
      credits += payout;
      const netProfit = payout - activity.cost;
      applyActScaled({
        morale: fx.morale ?? 6,
        intellect: fx.intellect ?? 0,
        charisma: fx.charisma ?? 0,
        combat: fx.combat ?? 0,
      });
      if (fx.galactic_heat) {
        galacticHeat = clamp(galacticHeat + fx.galactic_heat, 0, 100);
      }
      outcome = 'win';
      logTitle = `${activity.name} — Big Win on ${planetName}`;
      logBody =
        g.type === 'podrace'
          ? `Your favored podracer screamed across the finish canyon! Collected ${payout.toLocaleString()} credits (+${netProfit.toLocaleString()} cr net profit).`
          : g.type === 'fence'
            ? `Moved the unmarked salvage through ${planetName}'s shadow brokers for ${payout.toLocaleString()} credits (+${netProfit.toLocaleString()} cr net; Heat now ${galacticHeat}%).`
            : `Outplayed the table on ${planetName} and swept the pot for ${payout.toLocaleString()} credits (+${netProfit.toLocaleString()} cr net)!`;
      message = `${activity.name}: Won ${payout.toLocaleString()} cr (+${netProfit.toLocaleString()} cr profit)!`;
    } else if (riskTriggered) {
      outcome = 'risk';
      logType = 'warning';
      morale = clamp(morale - 6, 0, 100);
      if (g.type === 'fence') {
        galacticHeat = clamp(galacticHeat + 22, 0, 100);
        health = clamp(health - 8, 5, 100);
        logTitle = `${activity.name} — Customs Ambush!`;
        logBody = `Sector customs raided the ${planetName} drop point! You ditched the cargo and lost your ${activity.cost.toLocaleString()} cr stake (-8 Health, Galactic Heat ${galacticHeat}%).`;
        message = `Customs raid on ${planetName}! Lost ${activity.cost.toLocaleString()} cr (-8 Health, Heat ${galacticHeat}%).`;
      } else {
        health = clamp(health - 10, 5, 100);
        galacticHeat = clamp(galacticHeat + 8, 0, 100);
        logTitle = `${activity.name} — Cantina Brawl!`;
        logBody = `Your wager went bust on ${planetName} and a bruised Trandoshan accused you of skimming the pot. Took -10 Health in the brawl and lost ${activity.cost.toLocaleString()} cr.`;
        message = `Lost ${activity.cost.toLocaleString()} cr and caught in a cantina brawl (-10 Health, +8 Heat)!`;
      }
    } else {
      outcome = 'loss';
      morale = clamp(morale - 4, 0, 100);
      if (fx.galactic_heat && fx.galactic_heat > 0) {
        galacticHeat = clamp(galacticHeat + Math.round(fx.galactic_heat * 0.5), 0, 100);
      }
      logTitle = `${activity.name} — Tough Break`;
      logBody = `Luck turned cold on ${planetName}. Walked away down ${activity.cost.toLocaleString()} credits without incident.`;
      message = `${activity.name}: Lost your ${activity.cost.toLocaleString()} cr wager on ${planetName}.`;
    }
  } else if (activity.id === 'act_forge_identity') {
    if (riskTriggered) {
      outcome = 'risk';
      logType = 'warning';
      galacticHeat = clamp(galacticHeat + 15, 0, 100);
      morale = clamp(morale - 12, 0, 100);
      triggerArrest = true;
      logTitle = `Identity Forgery Sting on ${planetName}!`;
      logBody = `The black-market slicer on ${planetName} was an undercover sector informant! Security forces seized your ${activity.cost.toLocaleString()} cr and placed you under arrest.`;
      message = `Forgery sting on ${planetName}! Arrested for biometric chain-code fraud.`;
    } else {
      galacticHeat = clamp(galacticHeat + (fx.galactic_heat ?? -45), 0, 100);
      let clearedCount = 0;
      if (fx.clear_minor_rivalries) {
        for (const [fid, repVal] of Object.entries(nextRep)) {
          if (fid !== state.factionId && repVal < 0 && repVal >= -45) {
            nextRep[fid] = 0;
            clearedCount += 1;
          }
        }
      }
      logTitle = `New Biometric Chain-Code Forged`;
      logBody = `Acquired spotless forged transit papers in ${planetName}'s underground. Galactic Heat plunged to ${galacticHeat}%${
        clearedCount > 0
          ? ` and ${clearedCount} minor faction rivalr${clearedCount === 1 ? 'y was' : 'ies were'} wiped clean`
          : ''
      }.`;
      message = `Forged clean identity papers! Galactic Heat ${galacticHeat}%${
        clearedCount > 0 ? ` · ${clearedCount} minor rivalries cleared` : ''
      }.`;
    }
  } else if (activity.id === 'act_install_cybernetics') {
    if (riskTriggered) {
      outcome = 'risk';
      logType = 'warning';
      const applied = applyActScaled(
        {
          combat: Math.ceil((fx.combat ?? 10) * 0.5),
          intellect: Math.ceil((fx.intellect ?? 6) * 0.5),
          health: -14,
          morale: -5,
        },
        0,
        5
      );
      logTitle = `Cybernetic Augmentation — Neural Rejection`;
      logBody = `The black-market mod-doc on ${planetName} hit nerve scar tissue during surgery (-14 Health), though partial implants yielded +${applied.combat} Combat and +${applied.intellect} Intellect.`;
      message = `Surgical complication (-14 Health), partial cybernetics yielded +${applied.combat} Combat & +${applied.intellect} Intellect.`;
    } else {
      const applied = applyActScaled(
        {
          combat: fx.combat ?? 10,
          intellect: fx.intellect ?? 6,
          health: fx.health ?? -4,
          morale: 5,
        },
        0,
        5
      );
      logTitle = `Cybernetics Installed on ${planetName}`;
      logBody = `A master mod-artist integrated military ocular targeting and a neural co-processor (+${applied.combat} Combat, +${applied.intellect} Intellect, -4 Health recovery strain).`;
      message = `Cybernetics online! Combat +${applied.combat}, Intellect +${applied.intellect}.`;
    }
  } else if (activity.id === 'act_hit_cantina') {
    if (riskTriggered) {
      outcome = 'risk';
      logType = 'warning';
      health = clamp(health - 8, 5, 100);
      galacticHeat = clamp(galacticHeat + 6, 0, 100);
      morale = clamp(morale + 2, 0, 100);
      logTitle = `Rowdy Night at the ${planetName} Cantina`;
      logBody = `A spilled Corellian whiskey escalated into a chair-throwing scuffle (-8 Health, +6 Heat), though you still blew off steam.`;
      message = `Cantina night turned into a scuffle (-8 Health, +6 Heat).`;
    } else {
      const applied = applyActScaled({
        morale: fx.morale ?? 12,
        charisma: fx.charisma ?? 4,
      });
      const gotTip = rng() < 0.48;
      if (gotTip) {
        const repBonus = (fx.faction_rep ?? 4) + 5;
        nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + repBonus, -100, 100);
        credits += 450;
        logTitle = `Cantina Rumor & Faction Tip — ${planetName}`;
        logBody = `While sharing drinks at a bustling ${planetName} cantina, an off-duty scout passed you a hot sector tip! +${repBonus} ${facName} Rep, +450 cr finder's fee, +${applied.morale} Morale, +${applied.charisma} Charisma.`;
        message = `Great night at the cantina! Overheard a faction tip (+${repBonus} ${facName} Rep, +450 cr, +${applied.morale} Morale).`;
      } else {
        nextRep[state.factionId] = clamp(
          (nextRep[state.factionId] ?? 0) + (fx.faction_rep ?? 4),
          -100,
          100
        );
        logTitle = `Social Night at the ${planetName} Cantina`;
        logBody = `Unwound to live jizz music and spacer banter on ${planetName}. Morale +${applied.morale}, Charisma +${applied.charisma}, ${facName} Rep +${fx.faction_rep ?? 4}.`;
        message = `Hit the cantina on ${planetName}: Morale +${applied.morale}, Charisma +${applied.charisma}.`;
      }
    }
  } else if (activity.id === 'act_blaster_combat_sim' && riskTriggered) {
    outcome = 'risk';
    logType = 'warning';
    const applied = applyActScaled({ combat: 3, health: -8 }, 0, 5);
    logTitle = `Combat Sim Training Bruise`;
    logBody = `Took an overpowered stun bolt to the ribs during live-fire drills (-8 Health), sharpening your reflexes (+${applied.combat} Combat).`;
    message = `Minor training injury in the combat sim (-8 Health, +${applied.combat} Combat).`;
  } else if (activity.id === 'act_medbay_bacta' && riskTriggered) {
    outcome = 'risk';
    logType = 'warning';
    health = clamp(health + 12, 1, 100);
    morale = clamp(morale + 1, 0, 100);
    logTitle = `Bacta Tank Mild Reaction`;
    logBody = `Experienced mild synthetic-bacta chills in the ${planetName} med-bay, recovering +12 Health instead of a full flush.`;
    message = `Mild bacta reaction — restored +12 Health on ${planetName}.`;
  } else if (activity.id === 'act_scrub_transponder' && riskTriggered) {
    outcome = 'risk';
    logType = 'warning';
    galacticHeat = clamp(galacticHeat - 10, 0, 100);
    logTitle = `Partial Transponder Scrub`;
    logBody = `Patrol probes interrupted your dockyard slicer mid-wipe. Galactic Heat dropped modestly to ${galacticHeat}%.`;
    message = `Patrol sweep cut the scrub short — Galactic Heat down to ${galacticHeat}%.`;
  } else if (activity.id === 'act_coruscant_opera' && riskTriggered) {
    outcome = 'risk';
    logType = 'warning';
    const applied = applyActScaled({ charisma: 2, morale: -4 });
    nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + 4, -100, 100);
    logTitle = `Diplomatic Faux Pas at the Gala`;
    logBody = `You misaddressed a Core World dignitary during intermission (-4 Morale), though networking still netted +${applied.charisma} Charisma and +4 ${facName} Rep.`;
    message = `Awkward moment at the Opera Gala (+${applied.charisma} Charisma, +4 ${facName} Rep, -4 Morale).`;
  } else {
    // Clean standard resolution for Mind & Body, Underworld & Heat, and Social & Status activities
    const nexusBonus = state.forceSensitive && fx.forceLevel && currentPlanet?.force_nexus ? 3 : 0;
    const rawForce = state.forceSensitive && fx.forceLevel ? fx.forceLevel + nexusBonus : 0;
    const applied = applyActScaled(
      {
        health: (fx.health ?? 0) + (riskTriggered && activity.id === 'act_refugee_aid' ? -5 : 0),
        morale: fx.morale ?? 0,
        intellect: fx.intellect ?? 0,
        combat: fx.combat ?? 0,
        charisma: fx.charisma ?? 0,
        forceLevel: rawForce,
        forceAlignment: state.forceSensitive ? (fx.forceAlignment ?? 0) : 0,
      },
      0,
      1
    );

    if (fx.galactic_heat) {
      galacticHeat = clamp(galacticHeat + fx.galactic_heat, 0, 100);
    }
    if (riskTriggered && activity.id === 'act_holonet_study') {
      galacticHeat = clamp(galacticHeat + 4, 0, 100);
    }
    if (fx.faction_rep) {
      nextRep[state.factionId] = clamp(
        (nextRep[state.factionId] ?? 0) + fx.faction_rep,
        -100,
        100
      );
    }

    let clearedCount = 0;
    if (fx.clear_minor_rivalries) {
      for (const [fid, repVal] of Object.entries(nextRep)) {
        if (fid !== state.factionId && repVal < 0 && repVal >= -45) {
          nextRep[fid] = 0;
          clearedCount += 1;
        }
      }
    }

    let forceNote = '';
    if (state.forceSensitive) {
      if (fx.forceLevel) {
        forceNote += ` Force +${applied.forceLevel}${nexusBonus > 0 ? ` (${planetName} Nexus)` : ''}.`;
      }
      if (fx.forceAlignment) {
        forceNote +=
          fx.forceAlignment > 0
            ? ` Light Side +${fx.forceAlignment}.`
            : ` Dark Side +${Math.abs(fx.forceAlignment)}.`;
      }
    }

    const parts: string[] = [];
    if (applied.health) parts.push(`${applied.health > 0 ? '+' : ''}${applied.health} Health`);
    if (applied.morale) parts.push(`+${applied.morale} Morale`);
    if (fx.intellect) {
      parts.push(applied.intellect > 0 ? `+${applied.intellect} Intellect` : '+0 Intellect (Cap)');
    }
    if (fx.combat) {
      parts.push(applied.combat > 0 ? `+${applied.combat} Combat` : '+0 Combat (Cap)');
    }
    if (fx.charisma) {
      parts.push(applied.charisma > 0 ? `+${applied.charisma} Charisma` : '+0 Charisma (Cap)');
    }
    if (fx.faction_rep) parts.push(`+${fx.faction_rep} ${facName} Rep`);
    if (fx.galactic_heat) {
      parts.push(`${fx.galactic_heat > 0 ? '+' : ''}${fx.galactic_heat} Heat`);
    }
    if (clearedCount > 0) {
      parts.push(`${clearedCount} minor rivalr${clearedCount === 1 ? 'y' : 'ies'} cleared`);
    }
    const effectSummary = parts.join(', ');
    logTitle = `${activity.name} — ${planetName}`;
    const description = activity.id === 'act_medbay_bacta'
      ? 'Completed a full bacta tank session.'
      : activity.description;
    logBody = `${description} (${effectSummary || 'Completed'}.${forceNote})`;
    message = `${activity.name} completed! ${effectSummary}${forceNote}`;
  }

  const isBacta = activity.id === 'act_medbay_bacta';
  if (isBacta && state.activeInjury) {
    const recovery = bactaRecoveryNote(state);
    logBody += recovery;
    message += recovery;
    if (health <= 28) message += ` Health remains critical at ${health}/100.`;
  }

  let riskCreditsLoss = 0;
  if (!activity.gambling && riskTriggered && (activity.risk_credits_loss ?? 0) > 0) {
    riskCreditsLoss = activity.risk_credits_loss ?? 0;
    credits -= riskCreditsLoss;
    outcome = 'risk';
    logType = 'warning';
    if (!logTitle.includes('— Unexpected Expense') && logTitle === `${activity.name} — ${planetName}`) {
      logTitle = `${activity.name} — Unexpected Expense on ${planetName}`;
    }
    logBody = `${logBody} Surprise setback cost an extra -${riskCreditsLoss.toLocaleString()} cr.`;
    message = `${message} (-${riskCreditsLoss.toLocaleString()} cr surprise loss)`;
  }

  const prevDebtState = ensureDebtState(state);
  const sinkLossIncrement =
    riskCreditsLoss +
    (activity.gambling && (outcome === 'loss' || outcome === 'risk') && credits < state.credits
      ? state.credits - credits
      : 0);

  const entry: ChronicleEntry = {
    id: makeLogId('gact', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: logType,
    title: logTitle,
    body: logBody,
  };

  let nextState: CharacterState = {
    ...state,
    credits,
    peakCredits: Math.max(state.peakCredits, credits),
    factionRep: nextRep,
    stats: { health, morale, intellect, combat, charisma },
    statProgress,
    forceLevel,
    forceAlignment,
    galactic_heat: galacticHeat,
    activeInjury: isBacta ? null : state.activeInjury,
    activities_this_year: nextUsedMap,
    debtState:
      sinkLossIncrement > 0
        ? {
            ...prevDebtState,
            totalCreditsLostToSinks: prevDebtState.totalCreditsLostToSinks + sinkLossIncrement,
          }
        : prevDebtState,
    chronicle: prependChronicle(entry, state.chronicle),
  };

  if (triggerArrest) {
    nextState = incarcerateCharacter(
      nextState,
      1,
      'Biometric Chain-Code Forgery Sting',
      catalog
    );
  }

  // Composite turns commit once, after AP and training fees have been applied.
  if (!options.deferSave) saveGameState(nextState);

  return {
    state: nextState,
    success: true,
    outcome,
    message,
    creditsDelta: credits - state.credits,
  };
}
