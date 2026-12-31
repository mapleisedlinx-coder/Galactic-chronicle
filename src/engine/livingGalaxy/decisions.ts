import { prependChronicle } from '../chronicle/entries';
import { clamp, formatGalacticYear, makeLogId } from '../enginePrimitives';
import { recordLivingMemory } from '../storyEngine';
import type { CharacterState, ChronicleEntry, GameCatalog } from '../types';
import type {
  AutonomousNpc,
  LivingGalaxy5State,
  LivingGalaxyNpcRole,
  RngFn,
  TraceableDecisionRecord,
} from './records';
import { getFactionName, getNpc, makeWorldCondition } from './world';
import { canAccessLivingStage, LIVING_STAGE_MIN_AGE, createStageBeat } from './encounters';
import { ensureLivingGalaxy5 } from './initialState';

/**
 * Resolves the currently active Living Galaxy 5.0 decision.
 * Enforces fire-once semantics, real stat/credit/rank/NPC consequences, and traceable memory.
 */
export function resolveLivingGalaxy5Decision(
  state: CharacterState,
  choiceId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; resolved: boolean; error?: string } {
  if (!state.alive || state.prison) return {state,resolved:false,error:'This decision is unavailable now.'};
  const hydrated = ensureLivingGalaxy5(state, catalog, rng);
  const beat = hydrated.activeBeat;
  if (!beat) {
    return { state, resolved: false, error: 'No active Living Galaxy decision.' };
  }
  if (!canAccessLivingStage(state,beat.stage)) return {state,resolved:false,error:`Requires Age ${LIVING_STAGE_MIN_AGE[beat.stage]}+ for this story.`};
  if (hydrated.resolvedStages.includes(beat.stage)) {
    return {
      state: { ...state, livingGalaxy5: { ...hydrated, activeBeat: null } },
      resolved: false,
      error: 'This decision was already resolved.',
    };
  }

  const option = createStageBeat(beat.stage,state,hydrated,catalog)?.choices.find((c) => c.id === choiceId);
  if (!option) {
    return { state, resolved: false, error: 'Invalid choice.' };
  }
  if (option.disabled) {
    return {
      state,
      resolved: false,
      error: option.disabledReason ?? 'Choice unavailable.',
    };
  }

  let nextCredits = state.credits;
  let nextHeat = state.galactic_heat ?? 0;
  let nextMerit = state.promotionMerit ?? 0;
  const nextStats = { ...state.stats };
  const nextFactionRep = { ...state.factionRep };
  let nextPendingCourtMartial = state.pendingCourtMartial ?? null;
  let nextPlanetControlOverrides = state.galacticState?.planetControlOverrides
    ? { ...state.galacticState.planetControlOverrides }
    : undefined;

  const lg: LivingGalaxy5State = {
    ...hydrated,
    worldConditions: { ...hydrated.worldConditions },
    npcs: hydrated.npcs.map((n) => ({ ...n, history: [...n.history] })),
    decisions: [...hydrated.decisions],
    firedBeatIds: [...hydrated.firedBeatIds],
    resolvedStages: [...hydrated.resolvedStages, beat.stage],
    activeBeat: null,
    worldHistory: [...hydrated.worldHistory],
  };

  const updateNpc = (
    role: LivingGalaxyNpcRole,
    updater: (npc: AutonomousNpc) => Partial<AutonomousNpc>,
    historyNote?: string,
    causedBy?: string
  ) => {
    const idx = lg.npcs.findIndex((n) => n.role === role);
    if (idx < 0 || !lg.npcs[idx].alive) return;
    const current = lg.npcs[idx];
    const patch = updater(current);
    const updated: AutonomousNpc = {
      ...current,
      ...patch,
      trust: clamp(patch.trust ?? current.trust, -100, 100),
      loyalty: clamp(patch.loyalty ?? current.loyalty, -100, 100),
      savings: Math.max(0, patch.savings ?? current.savings),
      history: historyNote
        ? [{ year: state.currentYear, age: state.age, summary: historyNote, causedBy }, ...current.history].slice(0, 12)
        : current.history,
    };
    lg.npcs[idx] = updated;
  };

  let outcome: TraceableDecisionRecord['outcome'] = 'success';
  let summary = '';
  let whyItMatters = '';
  let immediateDeltaSummary = '';
  let whoChangedMind = '';
  let whatNext = '';
  const peopleInvolved: string[] = [];
  const witnessIds: string[] = [];

  const friend = getNpc(lg, 'childhood_friend');
  const witness = getNpc(lg, 'civilian_witness');
  const officer = getNpc(lg, 'commanding_officer');
  const broker = getNpc(lg, 'local_broker');

  switch (beat.stage) {
    case 'youth_bond': {
      if (friend) peopleInvolved.push(friend.name);
      if (choiceId === 'keep_pact') {
        updateNpc(
          'childhood_friend',
          (n) => ({
            trust: n.trust + 18,
            factionId: lg.opposingFactionId,
            factionName: lg.opposingFactionName,
            career: `${lg.opposingFactionName} Officer Cadet`,
            rankTier: Math.max(n.rankTier, 2),
          }),
          `Swore a private pact with ${state.name} before leaving for ${lg.opposingFactionName}'s academy.`,
          'Youth crossroads pact'
        );
        nextStats.morale = clamp(nextStats.morale + 5, 0, 100);
        summary = `You and ${friend?.name ?? 'your friend'} exchanged encrypted comm codes before they departed for ${lg.opposingFactionName}'s fleet.`;
        whyItMatters = 'If your childhood friend rises to command a blockade, that channel may be the only way to avoid bloodshed.';
        immediateDeltaSummary = '+18 friend trust · +5 morale';
        whoChangedMind = `${friend?.name ?? 'Your friend'} left trusting you even across rival banners.`;
        whatNext = 'Follow their independent career in People in Motion as tensions build.';
      } else if (choiceId === 'back_ambition') {
        nextCredits -= 400;
        updateNpc(
          'childhood_friend',
          (n) => ({
            trust: n.trust + 24,
            savings: n.savings + 2400,
            factionId: lg.opposingFactionId,
            factionName: lg.opposingFactionName,
            career: `${lg.opposingFactionName} Fast-Track Officer`,
            rankTier: Math.max(n.rankTier, 3),
          }),
          `Received 400 cr tuition backing from ${state.name} and entered ${lg.opposingFactionName}'s command track.`,
          'Funded officer tuition'
        );
        summary = `Your 400 cr gift put ${friend?.name ?? 'your friend'} onto ${lg.opposingFactionName}'s fast-track command roster.`;
        whyItMatters = 'They will climb faster than their peers — and remember who paid for their first charts.';
        immediateDeltaSummary = '-400 cr · +24 friend trust · Friend promoted';
        whoChangedMind = `${friend?.name ?? 'Your friend'} gained rapid naval rank and lasting gratitude.`;
        whatNext = 'Watch their rank climb over the next several years.';
      } else if (choiceId === 'urge_civilian') {
        updateNpc(
          'childhood_friend',
          (n) => ({
            trust: n.trust + 10,
            factionId: 'independent',
            factionName: 'Independent Guild',
            career: 'Independent Dockyard Pilot',
            rankTier: 2,
          }),
          `Turned down ${lg.opposingFactionName} recruiters at ${state.name}'s urging and stayed on civilian freight routes.`,
          'Urged to stay civilian'
        );
        summary = `${friend?.name ?? 'Your friend'} turned down the military recruiters and signed onto local civilian freight lanes instead.`;
        whyItMatters = 'Because they stayed civilian, they will NOT command an enemy blockade fleet against you later.';
        immediateDeltaSummary = '+10 friend trust · Friend stays civilian';
        whoChangedMind = `${friend?.name ?? 'Your friend'} chose independent commercial life over military command.`;
        whatNext = 'When conflict hits your homeworld, you will face unfamiliar officers instead.';
      } else {
        // rival_vow
        updateNpc(
          'childhood_friend',
          (n) => ({
            trust: n.trust - 14,
            loyalty: n.loyalty + 16,
            factionId: lg.opposingFactionId,
            factionName: lg.opposingFactionName,
            career: `${lg.opposingFactionName} Tactical Officer`,
            rankTier: Math.max(n.rankTier, 3),
          }),
          `Parted as proud rivals with ${state.name} and enlisted with ${lg.opposingFactionName}.`,
          'Rivalry vow'
        );
        updateNpc('commanding_officer', (n) => ({ trust: n.trust + 8 }));
        nextMerit = clamp(nextMerit + 8, 0, 100);
        summary = `You challenged ${friend?.name ?? 'your friend'} openly; they enlisted with ${lg.opposingFactionName} determined to prove you wrong.`;
        whyItMatters = 'When you meet again across a blockade line, trust will be scarce.';
        immediateDeltaSummary = '-14 friend trust · +8 officer trust · +8 merit';
        whoChangedMind = `${friend?.name ?? 'Your friend'} hardened into a driven rival; ${officer?.name ?? 'Command'} admired your resolve.`;
        whatNext = 'Prepare your standing and resources before border tensions boil over.';
      }
      break;
    }

    case 'blockade_crisis': {
      lg.blockadeChoiceId = choiceId;
      lg.blockadeYear = state.currentYear;
      if (friend) peopleInvolved.push(friend.name);
      if (witness?.alive) {
        peopleInvolved.push(witness.name);
        witnessIds.push(witness.id);
      }
      if (officer?.alive) peopleInvolved.push(officer.name);

      if (choiceId === 'attempt_rescue') {
        nextCredits -= 500;
        // Rescue can succeed or partially fail depending on readiness + roll, yet BOTH create rich stories!
        const readiness =
          (state.stats.combat + state.stats.intellect + state.stats.charisma) / 300 +
          ((state.ownedStarshipIds?.length ?? 0) > 0 ? 0.18 : 0);
        const succeeded = rng() < clamp(0.55 + readiness * 0.35, 0.45, 0.92);
        outcome = succeeded ? 'success' : 'failed';

        if (succeeded) {
          updateNpc(
            'civilian_witness',
            (n) => ({ trust: n.trust + 28, savings: n.savings + 800 }),
            `Survived the ${lg.contestedPlanetName} blockade after ${state.name}'s relief run reached the clinics.`,
            'Blockade rescue succeeded'
          );
          updateNpc(
            'commanding_officer',
            (n) => ({ trust: n.trust - 22 }),
            `Filed formal charges after ${state.name} defied the ${lg.contestedPlanetName} cordon.`,
            'Disobeyed blockade orders'
          );
          nextStats.morale = clamp(nextStats.morale + 10, 0, 100);
          nextStats.health = clamp(nextStats.health - 4, 1, 100);
          nextFactionRep[state.factionId] = clamp((nextFactionRep[state.factionId] ?? 0) - 6, -100, 100);
          summary = `You broke through the ${lg.contestedPlanetName} cordon and delivered emergency supplies to ${witness?.alive ? witness.name : 'the trapped wards'}. Civilians survived — and ${officer?.name ?? 'authorities'} logged your defiance.`;
          immediateDeltaSummary = '-500 cr · +28 witness trust · -22 command trust · +10 morale';
        } else {
          // Failed rescue still creates a meaningful story & witness memory
          updateNpc(
            'civilian_witness',
            (n) => ({ trust: n.trust + 16 }),
            `Saw ${state.name} take fire trying to break the ${lg.contestedPlanetName} blockade, saving one shuttle even as the convoy broke up.`,
            'Failed blockade rescue attempt'
          );
          updateNpc(
            'commanding_officer',
            (n) => ({ trust: n.trust - 26 }),
            `Cited ${state.name} for an unauthorized, failed blockade breach at ${lg.contestedPlanetName}.`,
            'Failed unauthorized rescue'
          );
          nextStats.health = clamp(nextStats.health - 12, 5, 100);
          nextStats.morale = clamp(nextStats.morale - 6, 0, 100);
          nextHeat = clamp(nextHeat + 10, 0, 100);
          summary = `Picket fire forced your relief run back short of the main docks on ${lg.contestedPlanetName}. Only one medical shuttle slipped through, yet ${witness?.alive ? witness.name : 'the ward survivors'} will never forget who tried.`;
          immediateDeltaSummary = '-500 cr · -12 health · +16 witness trust · -26 command trust';
        }

        lg.classifiedOrderSummary = `CLASSIFIED ORDER #${Math.abs(state.currentYear)}-${lg.contestedPlanetName.slice(0, 3).toUpperCase()}: Subject ${state.name} defied the ${lg.contestedPlanetName} blockade stand-down directive to deliver civilian relief (${succeeded ? 'relief delivered' : 'intercepted under fire'}).`;
        lg.classifiedStatus = 'sealed';

        if (beat.roleLens === 'military') {
          const activeJob = state.currentJobId
            ? catalog.jobs?.find((j) => j.id === state.currentJobId)
            : undefined;
          nextPendingCourtMartial = {
            id: `cm_lg5_${state.currentYear}`,
            issuedYear: state.currentYear,
            currentJobId: state.currentJobId ?? 'naval_officer',
            currentJobTitle: activeJob?.title ?? 'Fleet Officer',
            proposedDemotionJobId: state.currentJobId ?? 'naval_officer',
            proposedDemotionTitle: 'Reassigned Probationary Post',
            charge: `Defying stand-down orders during the ${lg.contestedPlanetName} blockade`,
            penaltyCredits: 900,
            appealUsed: false,
          };
        }

        whyItMatters =
          beat.roleLens === 'military'
            ? 'Your defiance triggers a formal court-martial next year; a surviving witness can defend you on the stand.'
            : 'Port authorities will open a formal inquiry next year, while rescued civilians remember your name.';
        whoChangedMind = `${witness?.alive ? witness.name : 'Rescued civilians'} became fiercely loyal; ${officer?.name ?? 'Authorities'} moved to discipline you.`;
        whatNext = 'Advance one year to face the tribunal/inquiry — keep an eye on whether your witness survives.';
      } else if (choiceId === 'negotiate_friend') {
        nextCredits -= 250;
        const bondStrong = (friend?.trust ?? 0) >= 45;
        outcome = bondStrong ? 'success' : 'mixed';
        updateNpc(
          'childhood_friend',
          (n) => ({
            trust: n.trust + (bondStrong ? 14 : -4),
            loyalty: n.loyalty - 15,
          }),
          `Opened a secret 6-hour medical corridor over ${lg.contestedPlanetName} after ${state.name} called on their childhood channel.`,
          'Negotiated blockade corridor'
        );
        updateNpc(
          'civilian_witness',
          (n) => ({ trust: n.trust + 24 }),
          `Evacuated critical patients through the corridor ${state.name} negotiated with ${friend?.name ?? 'the enemy admiral'}.`,
          'Blockade corridor opened'
        );
        updateNpc(
          'commanding_officer',
          (n) => ({ trust: n.trust - 14 }),
          `Flagged unauthorized subspace contact between ${state.name} and ${friend?.name ?? 'enemy command'}.`,
          'Back-channel negotiation'
        );
        nextStats.charisma = clamp(nextStats.charisma + 4, 0, 100);
        nextStats.morale = clamp(nextStats.morale + 8, 0, 100);
        lg.classifiedOrderSummary = `CLASSIFIED SIGNAL INTERCEPT: ${state.name} bypassed High Command and negotiated a temporary relief corridor over ${lg.contestedPlanetName} directly with enemy commander ${friend?.name ?? 'Admiral'}.`;
        lg.classifiedStatus = 'sealed';
        summary = bondStrong
          ? `${friend?.name} recognized your voice instantly and pulled two picket frigates off-axis for six hours. Medical shuttles cleared ${lg.contestedPlanetName} without a single casualty — though intelligence intercepted the signal.`
          : `${friend?.name} grudgingly granted a narrow two-hour medical window over ${lg.contestedPlanetName}, warning you never to call that frequency again.`;
        whyItMatters = 'Your back-channel saved lives without combat, but authorities will question your loyalty next year.';
        immediateDeltaSummary = '-250 cr · +24 witness trust · +4 charisma · Signal logged';
        whoChangedMind = `${friend?.name} risked their own rank for you; ${officer?.name ?? 'Command'} suspects unauthorized contact.`;
        whatNext = 'Prepare to answer the inquiry next year — your surviving witness can vouch for the lives saved.';
      } else if (choiceId === 'follow_orders') {
        outcome = 'complied';
        nextCredits += 350;
        nextMerit = clamp(nextMerit + 18, 0, 100);
        nextFactionRep[state.factionId] = clamp((nextFactionRep[state.factionId] ?? 0) + 12, -100, 100);
        updateNpc(
          'commanding_officer',
          (n) => ({ trust: n.trust + 18 }),
          `Commended ${state.name} for disciplined compliance during the ${lg.contestedPlanetName} blockade.`,
          'Followed blockade orders'
        );
        updateNpc(
          'civilian_witness',
          (n) => ({ trust: n.trust - 24 }),
          `Watched ward patients succumb during the ${lg.contestedPlanetName} blockade while ${state.name} held the cordon.`,
          'Enforced blockade cordon'
        );
        nextStats.morale = clamp(nextStats.morale - 6, 0, 100);
        lg.classifiedOrderSummary = `CLASSIFIED COMMENDATION: ${state.name} upheld full perimeter containment on ${lg.contestedPlanetName} despite civilian distress broadcasts.`;
        lg.classifiedStatus = 'sealed';
        summary = `You held the line and followed directives during the ${lg.contestedPlanetName} blockade. ${officer?.name ?? 'Command'} rewarded your discipline, while ${witness?.alive ? witness.name : 'the lower wards'} buried the cost.`;
        whyItMatters = 'Your career advances cleanly, yet survivors on your homeworld will remember who stood aside.';
        immediateDeltaSummary = '+350 cr · +18 merit · +18 command trust · -24 witness trust';
        whoChangedMind = `${officer?.name ?? 'Command'} endorsed you for advancement; ${witness?.alive ? witness.name : 'civilians'} grew cold toward you.`;
        whatNext = 'Advance one year to see the post-blockade fallout and local reconstruction.';
      } else {
        // profit_shortage
        outcome = 'mixed';
        nextCredits += 1800;
        nextHeat = clamp(nextHeat + 18, 0, 100);
        updateNpc('civilian_witness', (n) => ({ trust: n.trust - 32 }), `Recorded ${state.name}'s wartime price gouging during the ${lg.contestedPlanetName} blockade.`, 'Blockade profiteering');
        updateNpc('childhood_friend', (n) => ({ trust: n.trust - 16 }));
        updateNpc('commanding_officer', (n) => ({ trust: n.trust - 12 }));
        updateNpc('local_broker', (n) => ({ savings: n.savings + 1200, trust: n.trust + 6 }));
        lg.classifiedOrderSummary = `SEALED CUSTOMS AUDIT: ${state.name} liquidated scarce medical and ration stores at wartime markup during the ${lg.contestedPlanetName} blockade.`;
        lg.classifiedStatus = 'sealed';
        summary = `You pocketed 1,800 cr selling ration crates at blockade markup on ${lg.contestedPlanetName}. Your bank account swelled while trust across the planet collapsed.`;
        whyItMatters = 'Wartime profiteering worsens the post-blockade famine and stains how witnesses remember you.';
        immediateDeltaSummary = '+1,800 cr · +18 heat · -32 witness trust';
        whoChangedMind = `Nearly everyone on ${lg.contestedPlanetName} soured on you; ${broker?.name ?? 'brokers'} took a cut.`;
        whatNext = 'Expect tougher local fallout and higher scrutiny when the blockade lifts.';
      }
      lg.blockadeOutcome = outcome;
      break;
    }

    case 'tribunal_aftermath': {
      if (officer?.alive) peopleInvolved.push(officer.name);
      if (witness?.alive) {
        peopleInvolved.push(witness.name);
        witnessIds.push(witness.id);
      }

      if (choiceId === 'call_witness' && witness?.alive) {
        outcome = 'success';
        nextPendingCourtMartial = null;
        nextMerit = clamp(nextMerit + 10, 0, 100);
        nextStats.morale = clamp(nextStats.morale + 10, 0, 100);
        nextFactionRep[state.factionId] = clamp((nextFactionRep[state.factionId] ?? 0) + 10, -100, 100);
        updateNpc(
          'civilian_witness',
          (n) => ({ trust: n.trust + 14 }),
          `Testified before the ${lg.contestedPlanetName} tribunal to clear ${state.name}'s name.`,
          'Tribunal testimony'
        );
        updateNpc(
          'commanding_officer',
          (n) => ({ trust: n.trust + 6 }),
          `Dropped punitive demotion after ${witness.name}'s testimony swayed the board.`,
          'Overturned at tribunal'
        );
        summary = `${witness.name} walked into the tribunal with verified clinic survival logs from ${lg.contestedPlanetName}. The board dismissed the demotion charge and entered a formal commendation for humanitarian conduct.`;
        whyItMatters = 'Because your witness survived and testified, your career survived intact — and a lasting political bond formed.';
        immediateDeltaSummary = 'Charges dismissed · +10 merit · +14 witness trust · +10 morale';
        whoChangedMind = `Even ${officer?.name ?? 'the tribunal chair'} conceded that ${witness.name}'s testimony made conviction impossible.`;
        whatNext = 'Years from now, this ally will rise in planetary politics and reach back out.';
      } else if (choiceId === 'stand_on_conscience') {
        outcome = 'mixed';
        nextPendingCourtMartial = null;
        nextCredits -= 450;
        nextStats.morale = clamp(nextStats.morale + 4, 0, 100);
        nextStats.charisma = clamp(nextStats.charisma + 3, 0, 100);
        summary = `Standing on your own record without backing down, you took a 450 cr administrative fine and a formal reprimand — keeping your freedom and dignity.`;
        whyItMatters = 'Your written defense stays in the archives and earns quiet respect across the sector.';
        immediateDeltaSummary = '-450 cr fine · Tribunal closed · +3 charisma';
        whoChangedMind = 'Local observers admired your candor; hardliners kept a note in your file.';
        whatNext = 'Rebuild your standing as the years pass — the blockade story is not finished.';
      } else if (choiceId === 'quiet_settlement') {
        outcome = 'complied';
        nextPendingCourtMartial = null;
        nextCredits -= 700;
        updateNpc('commanding_officer', (n) => ({ trust: n.trust + 8 }));
        lg.classifiedStatus = 'sealed';
        summary = `You paid a 700 cr settlement and co-signed a sealed censure. The orders stay locked in the vault.`;
        whyItMatters = 'No public scandal touches you now, but a sealed file waiting in the dark has a habit of resurfacing.';
        immediateDeltaSummary = '-700 cr · Dossier sealed · +8 command trust';
        whoChangedMind = `${officer?.name ?? 'Command'} closed the file quietly.`;
        whatNext = 'Your career continues undisturbed until someone opens the old ledger.';
      } else if (choiceId === 'fund_relief') {
        outcome = 'success';
        nextCredits -= 600;
        updateNpc('civilian_witness', (n) => ({ trust: n.trust + 18 }), `Accepted ${state.name}'s 600 cr grant to rebuild ${lg.contestedPlanetName}'s clinics.`, 'Funded reconstruction');
        nextStats.morale = clamp(nextStats.morale + 8, 0, 100);
        lg.worldConditions[lg.contestedPlanetId] = makeWorldCondition(
          lg.contestedPlanetId,
          lg.contestedPlanetName,
          'boom',
          state.currentYear,
          2,
          state.factionId,
          getFactionName(catalog, state.factionId),
          `Civic donations led by ${state.name} accelerated post-blockade recovery.`,state.eraId
        );
        summary = `Your 600 cr grant funded new bacta bays on ${lg.contestedPlanetName}, softening bitter memories of the blockade and kickstarting recovery.`;
        whyItMatters = 'Repairing trust now changes who trusts you when harder choices return in your 30s and 40s.';
        immediateDeltaSummary = '-600 cr · +18 witness trust · Reconstruction Boom started';
        whoChangedMind = `${witness?.alive ? witness.name : 'Civic leaders'} began to view you as a genuine partner.`;
        whatNext = 'Watch living costs fall during the reconstruction boom.';
      } else {
        outcome = 'complied';
        updateNpc('commanding_officer', (n) => ({ trust: n.trust + 10 }));
        updateNpc('civilian_witness', (n) => ({ trust: n.trust - 8 }));
        nextFactionRep[state.factionId] = clamp((nextFactionRep[state.factionId] ?? 0) + 6, -100, 100);
        summary = `You stood firmly behind your blockade record before the council, earning institutional approval at the expense of local warmth.`;
        whyItMatters = 'Your faction remembers your loyalty, while critics remember your silence.';
        immediateDeltaSummary = '+10 command trust · +6 faction rep · -8 civic trust';
        whoChangedMind = 'Institutions backed you; civilians kept their distance.';
        whatNext = 'Years ahead will test whether order alone is enough.';
      }
      break;
    }

    case 'witness_return': {
      const contact = witness?.alive ? witness : friend?.alive ? friend : broker?.alive ? broker : null;
      if (contact) {
        peopleInvolved.push(contact.name);
        witnessIds.push(contact.id);
      }
      const helped =
        lg.blockadeChoiceId === 'attempt_rescue' || lg.blockadeChoiceId === 'negotiate_friend';
      if (choiceId === 'accept_rehabilitation') {
        outcome = 'success';
        if (helped) {
          nextCredits += 1500;
          nextHeat = clamp(nextHeat - 15, 0, 100);
        } else {
          nextCredits -= 500;
        }
        nextFactionRep[state.factionId] = clamp((nextFactionRep[state.factionId] ?? 0) + 14, -100, 100);
        nextStats.morale = clamp(nextStats.morale + 8, 0, 100);
        if (contact) {
          updateNpc(
            contact.role,
            (n) => ({ trust: n.trust + 16 }),
            `Partnered publicly with ${state.name} to restore civic standing on ${lg.contestedPlanetName}.`,
            'Reputation restored'
          );
        }
        summary = helped
          ? `${contact?.name ?? 'Your ally'} stood before the assembly and formally cleared every stain from the ${lg.contestedPlanetName} blockade, awarding you a 1,500 cr civic retainer.`
          : `You co-signed ${contact?.name ?? 'the council'}'s relief charter, beginning to mend old wounds from the blockade.`;
        whyItMatters = 'Restoring your standing gives you real political weight when unrest returns in the next decade.';
        immediateDeltaSummary = helped
          ? '+1,500 cr · -15 heat · +14 faction rep · +16 ally trust'
          : '-500 cr · +14 standing · +16 ally trust';
        whoChangedMind = `${contact?.name ?? 'The assembly'} now treats you as a trusted political ally.`;
        whatNext = 'When sector tensions flare again in your 40s, this alliance will carry a heavy ask.';
      } else {
        outcome = 'mixed';
        nextHeat = clamp(nextHeat - 10, 0, 100);
        nextStats.morale = clamp(nextStats.morale + 5, 0, 100);
        if (contact) {
          updateNpc(contact.role, (n) => ({ trust: n.trust + 10 }));
        }
        summary = `You declined public fanfare and shared a quiet meal with ${contact?.name ?? 'your old contact'}, keeping your name off the HoloNet feeds.`;
        whyItMatters = 'You stayed out of partisan crosshairs while keeping a loyal friend.';
        immediateDeltaSummary = '-10 heat · +10 ally trust · +5 morale';
        whoChangedMind = `${contact?.name ?? 'Your ally'} respected your humility.`;
        whatNext = 'Continue building your life and dynasty as the sector ages.';
      }
      break;
    }

    case 'rebellion_ask': {
      const envoy = witness?.alive ? witness : friend?.alive ? friend : broker?.alive ? broker : null;
      if (envoy) {
        peopleInvolved.push(envoy.name);
        witnessIds.push(envoy.id);
      }
      if (choiceId === 'back_rebellion') {
        outcome = 'success';
        nextCredits -= 1200;
        nextHeat = clamp(nextHeat + 16, 0, 100);
        nextStats.morale = clamp(nextStats.morale + 8, 0, 100);
        if (envoy) {
          updateNpc(
            envoy.role,
            (n) => ({ trust: n.trust + 24 }),
            `Received crucial backing from ${state.name} during the ${lg.contestedPlanetName} sector uprising.`,
            'Backed sector rebellion'
          );
        }
        if (state.sandboxRules?.history === 'fixed') {
          summary = 'Your supplies reached the relief committee. Families found shelter and the garrison stayed in power.';
          whyItMatters = 'Historical mode preserves the border. Your allies remember who helped them.';
          immediateDeltaSummary = '-1,200 cr · +24 ally trust · +16 heat · Borders held';
          whoChangedMind = (envoy?.name ?? 'The resistance') + ' trusts you with the evacuation routes.';
          whatNext = 'Your family will inherit the record of the uprising.';
          break;
        }
        const newRuler =
          lg.worldConditions[lg.contestedPlanetId]?.rulingFactionId === lg.opposingFactionId
            ? state.factionId
            : lg.opposingFactionId;
        lg.worldConditions[lg.contestedPlanetId] = makeWorldCondition(
          lg.contestedPlanetId,
          lg.contestedPlanetName,
          'government_shift',
          state.currentYear,
          3,
          newRuler,
          getFactionName(catalog, newRuler),
          `Rebellion backed by ${state.name} and ${envoy?.name ?? 'local reformers'} toppled the old garrison.`,state.eraId
        );
        if (nextPlanetControlOverrides) {
          nextPlanetControlOverrides[lg.contestedPlanetId] = newRuler;
        }
        summary = `With your 1,200 cr backing and transit codes, ${envoy?.name ?? 'the reformers'} seized the orbital relay and installed a new council on ${lg.contestedPlanetName}.`;
        whyItMatters = 'The border map literally moved because of your alliance — and your child will someday read about it.';
        immediateDeltaSummary = '-1,200 cr · +24 ally trust · +16 heat · Planet control shifted';
        whoChangedMind = `${envoy?.name ?? 'The resistance'} hailed you as a pillar of the new order.`;
        whatNext = 'Wait for the final chapter when the next generation discovers the classified blockade orders.';
      } else if (choiceId === 'refuse_rebellion') {
        outcome = 'refused';
        if (envoy) {
          updateNpc(
            envoy.role,
            (n) => ({ trust: n.trust - 12 }),
            `Accepted ${state.name}'s refusal to join the ${lg.contestedPlanetName} uprising.`,
            'Refused rebellion'
          );
        }
        nextStats.morale = clamp(nextStats.morale + 3, 0, 100);
        summary = `You looked ${envoy?.name ?? 'the envoy'} in the eye and refused. You already paid your dues at the blockade — you will not drag your family into another war.`;
        whyItMatters = 'Saying no is real agency: your peace and resources stay intact while the galaxy moves on without you.';
        immediateDeltaSummary = 'Refused · 0 cr · No heat · -12 envoy trust';
        whoChangedMind = `${envoy?.name ?? 'Your ally'} left disappointed, yet respected your honesty.`;
        whatNext = 'Your household stays safe as the old classified dossier approaches discovery.';
      } else if (choiceId === 'broker_ceasefire') {
        outcome = 'success';
        nextCredits -= 400;
        nextStats.charisma = clamp(nextStats.charisma + 6, 0, 100);
        nextStats.morale = clamp(nextStats.morale + 8, 0, 100);
        for (const npc of lg.npcs) {
          if (npc.alive) {
            updateNpc(npc.role, (n) => ({ trust: n.trust + 10 }));
          }
        }
        lg.worldConditions[lg.contestedPlanetId] = makeWorldCondition(
          lg.contestedPlanetId,
          lg.contestedPlanetName,
          'boom',
          state.currentYear,
          3,
          state.factionId,
          getFactionName(catalog, state.factionId),
          `A municipal truce brokered by ${state.name} prevented street fighting and reopened trade.`,state.eraId
        );
        summary = `Drawing on decades of credibility, you brought both sides to a private table and secured tariff relief before a single shot was fired on ${lg.contestedPlanetName}.`;
        whyItMatters = 'Diplomacy turned a looming rebellion into a reconstruction boom.';
        immediateDeltaSummary = '-400 cr · +10 all living contacts · +6 charisma · Boom started';
        whoChangedMind = 'Both civic reformers and security officers praised your restraint.';
        whatNext = 'Enjoy lower living costs and watch your legacy mature.';
      } else {
        // report_plot
        outcome = 'complied';
        nextCredits += 1500;
        nextFactionRep[state.factionId] = clamp((nextFactionRep[state.factionId] ?? 0) + 18, -100, 100);
        if (envoy) {
          updateNpc(
            envoy.role,
            (n) => ({ trust: n.trust - 45 }),
            `Never forgave ${state.name} for reporting the ${lg.contestedPlanetName} cell to garrison security.`,
            'Reported rebellion plot'
          );
        }
        updateNpc('commanding_officer', (n) => ({ trust: n.trust + 16 }));
        summary = `You passed the meeting coordinates to sector security for a 1,500 cr bounty. The uprising was crushed overnight — and ${envoy?.name ?? 'your old ally'} severed every tie with you forever.`;
        whyItMatters = 'Betrayal echoes loudly at memorials and inside family histories.';
        immediateDeltaSummary = '+1,500 cr · +18 faction rep · -45 envoy trust';
        whoChangedMind = `${envoy?.name ?? 'Your former ally'} became a bitter adversary; authorities rewarded your tip.`;
        whatNext = 'Your classified dossier now carries an even heavier secret.';
      }
      break;
    }

    case 'classified_orders': {
      if (choiceId === 'tell_full_truth') {
        lg.classifiedStatus = 'unsealed';
        outcome = 'success';
        nextStats.morale = clamp(nextStats.morale + 10, 0, 100);
        summary = `You unsealed the blockade dossier and told the whole truth — every name, every risk, and why you made the call in ${formatGalacticYear(lg.blockadeYear ?? state.currentYear)}.`;
        whyItMatters = 'Your playable heir will inherit the complete unredacted archive and decide how the galaxy remembers you.';
        immediateDeltaSummary = 'Dossier unsealed · +10 morale · Heir prepared';
        whoChangedMind = 'Your next generation now understands the real human cost behind official history.';
        whatNext = 'When you pass the torch to an heir, they will inherit this dossier and make their own choice.';
      } else if (choiceId === 'seal_for_heir') {
        lg.classifiedStatus = 'sealed';
        outcome = 'mixed';
        summary = `You locked the classified orders inside the family estate case with instructions to open them only after your funeral.`;
        whyItMatters = 'Your playable heir will inherit the sealed case alongside conflicting witness stories from your memorial.';
        immediateDeltaSummary = 'Dossier sealed for heir';
        whoChangedMind = 'The family respected your wish for privacy until succession.';
        whatNext = 'Continue as an heir when the time comes to decide the dossier’s fate.';
      } else {
        lg.classifiedStatus = 'burned';
        outcome = 'mixed';
        nextHeat = clamp(nextHeat - 15, 0, 100);
        summary = `You wiped the official command chip to protect your children from political reprisals. Only surviving witnesses still carry what happened on ${lg.contestedPlanetName}.`;
        whyItMatters = 'Even burned orders leave human memories behind for your heir to confront.';
        immediateDeltaSummary = 'Orders erased · -15 heat';
        whoChangedMind = 'You shielded your family from subpoenas while leaving history to the witnesses.';
        whatNext = 'Surviving witnesses will still speak their own versions at your memorial.';
      }
      break;
    }

    case 'heir_reckoning': {
      if (lg.inheritedLegacy) {
        peopleInvolved.push(lg.inheritedLegacy.parentName);
      }
      if (choiceId === 'publish_dossier') {
        outcome = 'success';
        nextCredits += 1000;
        nextFactionRep[state.factionId] = clamp((nextFactionRep[state.factionId] ?? 0) + 14, -100, 100);
        if (lg.inheritedLegacy) {
          lg.inheritedLegacy = { ...lg.inheritedLegacy, sealedStatus: 'unsealed' };
        }
        summary = `You published ${lg.inheritedLegacy?.parentName ?? 'your parent'}'s blockade dossier and witness statements across the HoloNet, earning a 1,000 cr historical archive grant and cementing your dynasty's truth.`;
        whyItMatters = 'Your parent’s story is now public history, while your own life and friendships belong entirely to you.';
        immediateDeltaSummary = '+1,000 cr · +14 standing · Archive published';
        whoChangedMind = 'Sector historians and surviving elders hailed your transparency.';
        whatNext = 'Live your own life — your own childhood friend and world events are already in motion.';
      } else if (choiceId === 'honor_privately') {
        outcome = 'success';
        nextCredits -= 300;
        nextStats.morale = clamp(nextStats.morale + 10, 0, 100);
        for (const npc of lg.npcs) {
          if (npc.alive) updateNpc(npc.role, (n) => ({ trust: n.trust + 16 }));
        }
        summary = `You kept the papers inside the family archive and visited the surviving elders quietly, honoring the human bonds behind your parent's choices.`;
        whyItMatters = 'You carried forward your parent’s goodwill without inviting political storms.';
        immediateDeltaSummary = '-300 cr · +16 trust with living contacts · +10 morale';
        whoChangedMind = 'Surviving elders warmly welcomed the next generation.';
        whatNext = 'Build your own path across the galaxy.';
      } else {
        outcome = 'refused';
        nextStats.intellect = clamp(nextStats.intellect + 8, 0, 100);
        nextStats.charisma = clamp(nextStats.charisma + 8, 0, 100);
        summary = `You placed ${lg.inheritedLegacy?.parentName ?? 'your parent'}'s dossier safely in storage and stepped out to make your own name, untouched by old wars.`;
        whyItMatters = 'Inheritance informs your roots without trapping your destiny.';
        immediateDeltaSummary = '+8 intellect · +8 charisma · Clean slate';
        whoChangedMind = 'You defined yourself on your own terms.';
        whatNext = 'Your own friendships, travels, and choices take center stage.';
      }
      break;
    }
  }

  const record: TraceableDecisionRecord = {
    id: `lg5_dec_${beat.stage}_${state.currentYear}`,
    stage: beat.stage,
    year: state.currentYear,
    age: state.age,
    planetId: beat.planetId,
    planetName: beat.planetName,
    roleLens: beat.roleLens,
    title: beat.title,
    choiceId,
    choiceLabel: option.label,
    outcome,
    summary,
    whyItMatters,
    peopleInvolved,
    witnessIds,
    immediateDeltaSummary,
  };

  lg.decisions = [record, ...lg.decisions];
  lg.lastFeedback = {
    year: state.currentYear,
    title: `${beat.title} — ${option.label}`,
    summary,
    whoChangedMind,
    whatNext,
  };

  let nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    galactic_heat: nextHeat,
    promotionMerit: nextMerit,
    stats: nextStats,
    factionRep: nextFactionRep,
    pendingCourtMartial: nextPendingCourtMartial,
    galacticState:
      nextPlanetControlOverrides && state.galacticState
        ? {
            ...state.galacticState,
            planetControlOverrides: nextPlanetControlOverrides,
          }
        : state.galacticState,
    chronicle: prependChronicle({
        id: makeLogId(`lg5_${beat.stage}`, state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: (outcome === 'failed' ? 'warning' : 'milestone') as ChronicleEntry['type'],
        title: `${beat.title}: ${option.label}`,
        body: `${summary} (${immediateDeltaSummary})`,
      }, state.chronicle),
    livingGalaxy5: lg,
  };

  // Mirror into npcMemoryLedger so cross-system NPC memory stays consistent
  nextState = recordLivingMemory(nextState, {
    kind: outcome === 'failed' || choiceId === 'report_plot' ? 'betrayal' : 'bond',
    title: beat.title,
    summary: `${option.label} — ${summary}`,
    npcName: peopleInvolved[0] ?? lg.contestedPlanetName,
    planetId: beat.planetId,
    planetName: beat.planetName,
    emotionalWeight: 8,
  });

  return { state: nextState, resolved: true };
}
