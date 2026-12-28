import { formatGalacticYear } from '../enginePrimitives';
import type { CharacterState, GameCatalog } from '../types';
import type { LivingGalaxy5State, LivingGalaxyActiveBeat, LivingGalaxyStage } from './records';
import { detectRoleLens, getNpc, getPlanetName, getRoleLensLabel } from './world';

/** Stage ages are the earliest actual authored entry, including adult quick starts. */
export const LIVING_STAGE_MIN_AGE: Record<LivingGalaxyStage, number> = {
  youth_bond:16, heir_reckoning:16, blockade_crisis:22, tribunal_aftermath:23,
  witness_return:30, rebellion_ask:40, classified_orders:53,
};
export function canAccessLivingStage(state:CharacterState,stage:LivingGalaxyStage):boolean {
  return state.alive && !state.prison && state.age >= LIVING_STAGE_MIN_AGE[stage];
}
export function createStageBeat(
  stage: LivingGalaxyStage,
  state: CharacterState,
  lg: LivingGalaxy5State,
  catalog: GameCatalog
): LivingGalaxyActiveBeat | null {
  if (!canAccessLivingStage(state,stage)) return null;
  const lens = detectRoleLens(state, catalog);
  const friend = getNpc(lg, 'childhood_friend');
  const witness = getNpc(lg, 'civilian_witness');
  const officer = getNpc(lg, 'commanding_officer');
  const broker = getNpc(lg, 'local_broker');
  const planetName = lg.contestedPlanetName;
  const planetId = lg.contestedPlanetId;
  const yearLabel = formatGalacticYear(state.currentYear);

  switch (stage) {
    case 'youth_bond': {
      if (!friend || !friend.alive) return null;
      return {
        id: `lg5_beat_youth_bond_${state.currentYear}`,
        stage: 'youth_bond',
        year: state.currentYear,
        planetId,
        planetName,
        roleLens: lens,
        title: `Crossroads with ${friend.name}`,
        eyebrow: `Youth & Allegiance · ${planetName}`,
        briefing: `You and ${friend.name} grew up watching bulk freighters rise over ${planetName}. Tonight ${friend.name} reveals an offer from recruiters tied to ${lg.opposingFactionName} — promising faster promotion than local docks will ever pay. Your answer shapes where they go next.`,
        whyTriggered: `You reached age ${state.age} on ${planetName} while ${friend.name} is deciding their career path.`,
        featuredNpcIds: [friend.id],
        choices: [
          {
            id: 'keep_pact',
            label: 'Swear a pact above any uniform',
            summary: `Promise ${friend.name} that if war ever splits your flags, your private comm channel stays open.`,
            riskPreview: {
              civilians: 'No immediate impact',
              supplies: 'Free (0 cr)',
              trust: `${friend.name} +18 trust`,
              rank: 'Neutral standing',
            },
          },
          {
            id: 'back_ambition',
            label: 'Help fund their officer tuition (400 cr)',
            summary: `Chip in 400 cr toward ${friend.name}'s navigation exams, accelerating their rise through the fleet.`,
            riskPreview: {
              civilians: 'No immediate impact',
              supplies: '-400 cr',
              trust: `${friend.name} +24 trust · +2,400 cr savings`,
              rank: 'Friend rises faster',
            },
            disabled: state.credits < 400,
            disabledReason: 'Requires 400 cr',
          },
          {
            id: 'urge_civilian',
            label: 'Urge them to stay civilian on the docks',
            summary: `Persuade ${friend.name} to turn down rival recruiters and build a commercial career with ${broker?.name ?? 'local brokers'}.`,
            riskPreview: {
              civilians: 'Keeps talent local',
              supplies: 'Free (0 cr)',
              trust: `${friend.name} stays closer to home`,
              rank: 'Friend may never become enemy admiral',
            },
          },
          {
            id: 'rival_vow',
            label: 'Challenge them as a future rival',
            summary: `Tell ${friend.name} that whoever serves ${lg.opposingFactionName} answers to you one day.`,
            riskPreview: {
              civilians: 'Higher tension later',
              supplies: 'Free (0 cr)',
              trust: `${friend.name} -14 trust, +ambition`,
              rank: `${officer?.name ?? 'Command'} +8 trust`,
            },
          },
        ],
      };
    }

    case 'blockade_crisis': {
      const friendIsBlockadeCommander = Boolean(
        friend &&
          friend.alive &&
          friend.factionId === lg.opposingFactionId &&
          friend.rankTier >= 3
      );
      const friendStatusNote = !friend
        ? ''
        : !friend.alive
          ? ` ${friend.name} died in ${formatGalacticYear(friend.deathYear ?? state.currentYear)}, so no familiar voice commands the picket line.`
          : friendIsBlockadeCommander
            ? ` Subspace IFF identifies the blockade flagship commander as ${friend.name} — now ${friend.career} for ${friend.factionName}.`
            : ` Meanwhile, ${friend.name} works as ${friend.career} (${friend.factionName}) and does not hold blockade command.`;

      const roleBrief =
        lens === 'military'
          ? `Orbital pickets have sealed ${planetName}. ${officer?.name ?? 'Sector Command'} issued a strict stand-down order while ${witness?.alive ? witness.name : 'civic clinics'} broadcast distress calls from the lower starport ward.`
          : lens === 'merchant'
            ? `An orbital blockade just slammed shut over ${planetName}. Dockyard prices jumped 24%, freight is stranded, and ${witness?.alive ? witness.name : 'local clinics'} desperately need bacta hauled past the picket line.`
            : `As a civilian on ${planetName}, you wake to air-raid sirens and ration lines. Food costs jumped 24% overnight, port wages dropped, and ${witness?.alive ? witness.name : 'district medics'} are calling for volunteers to smuggle relief into the quarantine ward.`;

      const rescueLabel =
        lens === 'military'
          ? 'Defy orders and launch the civilian rescue'
          : lens === 'merchant'
            ? 'Run relief supplies through the blockade'
            : 'Coordinate an underground civilian relief run';

      const complyLabel =
        lens === 'military'
          ? 'Follow stand-down orders and hold perimeter'
          : 'Comply with blockade rations and protect your household';

      const friendDisabledReason = !friend
        ? 'No childhood friend on record'
        : !friend.alive
          ? `Unavailable: ${friend.name} died in ${formatGalacticYear(friend.deathYear ?? state.currentYear)}`
          : !friendIsBlockadeCommander
            ? `Unavailable: ${friend.name} is ${friend.career}, not the blockade commander`
            : undefined;

      return {
        id: `lg5_beat_blockade_crisis_${state.currentYear}`,
        stage: 'blockade_crisis',
        year: state.currentYear,
        planetId,
        planetName,
        roleLens: lens,
        title: `The Blockade of ${planetName}`,
        eyebrow: `Living Crisis · ${getRoleLensLabel(lens)}`,
        briefing: `${roleBrief}${friendStatusNote}`,
        whyTriggered: `Escalating border tension in ${yearLabel} triggered an orbital blockade over ${planetName}.`,
        featuredNpcIds: [friend?.id, witness?.id, officer?.id].filter(Boolean) as string[],
        choices: [
          {
            id: 'attempt_rescue',
            label: rescueLabel,
            summary:
              lens === 'military'
                ? 'Break formation to evacuate trapped clinics. High chance to save civilians, but guarantees a court-martial review next year.'
                : 'Spend personal supplies (500 cr) to move food and bacta past checkpoints to trapped families.',
            riskPreview: {
              civilians: 'High chance to save ward',
              supplies: '-500 cr & hull/health risk',
              trust: `${witness?.alive ? witness.name : 'Public'} +28 · ${officer?.name ?? 'Authorities'} -22`,
              rank: lens === 'military' ? 'Court-martial next year' : 'Port fine / scrutiny',
            },
          },
          {
            id: 'negotiate_friend',
            label: friendIsBlockadeCommander
              ? `Open private comm to Admiral ${friend!.name}`
              : 'Negotiate via childhood friend in command',
            summary: friendIsBlockadeCommander
              ? `Use your old frequency with ${friend!.name} to broker a 6-hour medical corridor without firing a shot.`
              : 'Requires your childhood friend to be alive and commanding the blockading fleet.',
            riskPreview: {
              civilians: 'Safe relief corridor if bond holds',
              supplies: '-250 cr coordination',
              trust: `Tests bond with ${friend?.name ?? 'friend'}`,
              rank: lens === 'military' ? 'Tribunal suspicion risk' : 'Quiet political leverage',
            },
            disabled: Boolean(friendDisabledReason),
            disabledReason: friendDisabledReason,
          },
          {
            id: 'follow_orders',
            label: complyLabel,
            summary:
              lens === 'military'
                ? `Hold the cordon per ${officer?.name ?? 'Command'}'s orders. Your service record shines, though civilians pay the price.`
                : 'Keep your head down, pay wartime prices, and preserve your household savings while the blockade plays out.',
            riskPreview: {
              civilians: 'Severe ward casualties',
              supplies: 'Intact (+350 cr hazard pay / savings)',
              trust: `${witness?.alive ? witness.name : 'Civilians'} -24 · ${officer?.name ?? 'Command'} +18`,
              rank: lens === 'military' ? '+18 promotion merit' : 'Clean legal record',
            },
          },
          {
            id: 'profit_shortage',
            label: 'Sell scarce supplies at blockade markup',
            summary: `Move ration crates through ${broker?.name ?? 'gray brokers'} at wartime prices while shelves sit empty.`,
            riskPreview: {
              civilians: 'Worsens local famine',
              supplies: '+1,800 cr profit',
              trust: 'All local allies -20 trust',
              rank: '+18 galactic heat',
            },
          },
        ],
      };
    }

    case 'tribunal_aftermath': {
      const disobeyed =
        lg.blockadeChoiceId === 'attempt_rescue' || lg.blockadeChoiceId === 'negotiate_friend';
      const witnessAlive = Boolean(witness?.alive);
      const blockadeDecision = lg.decisions.find((d) => d.stage === 'blockade_crisis');
      const originCite = blockadeDecision
        ? `Triggered by "${blockadeDecision.choiceLabel}" on ${blockadeDecision.planetName} in ${formatGalacticYear(blockadeDecision.year)}.`
        : `Triggered by the ${planetName} blockade aftermath.`;

      if (disobeyed) {
        return {
          id: `lg5_beat_tribunal_aftermath_${state.currentYear}`,
          stage: 'tribunal_aftermath',
          year: state.currentYear,
          planetId,
          planetName,
          roleLens: lens,
          title:
            lens === 'military'
              ? `Court-Martial Over ${planetName}`
              : `Port Security Inquiry on ${planetName}`,
          eyebrow: 'Consequence Returning · Accountability',
          briefing: witnessAlive
            ? `${officer?.name ?? 'The tribunal board'} has formally cited you for defying the ${planetName} blockade cordon. Outside the chamber, ${witness!.name} — who survived because of the relief run — has arrived to testify on your behalf.`
            : `${officer?.name ?? 'The tribunal board'} has formally cited you for defying the ${planetName} blockade cordon. Because ${witness?.name ?? 'your key witness'} is no longer alive to testify, the board has only cold operational logs and classified orders in front of them.`,
          whyTriggered: originCite,
          featuredNpcIds: [officer?.id, witnessAlive ? witness?.id : undefined].filter(
            Boolean
          ) as string[],
          choices: [
            {
              id: 'call_witness',
              label: witnessAlive
                ? `Call ${witness!.name} to testify`
                : 'Call rescue witness to testify',
              summary: witnessAlive
                ? `Put ${witness!.name} on the stand with verified ward survival logs to challenge ${officer?.name ?? 'the prosecutor'}.`
                : 'No surviving rescue witness is available to testify in person.',
              riskPreview: {
                civilians: 'Publicizes relief effort',
                supplies: 'Avoids heavy fine',
                trust: witnessAlive ? `${witness!.name} +14 · Public +12` : 'Unavailable',
                rank: 'Best chance for full exoneration',
              },
              disabled: !witnessAlive,
              disabledReason: witnessAlive
                ? undefined
                : `${witness?.name ?? 'Witness'} died in ${formatGalacticYear(witness?.deathYear ?? state.currentYear)} and cannot testify`,
            },
            {
              id: 'stand_on_conscience',
              label: 'Enter a formal defense of necessity',
              summary: 'Accept responsibility on the record and argue that saving civilians outweighed a rigid cordon.',
              riskPreview: {
                civilians: 'Inspires civic respect',
                supplies: '-450 cr fine',
                trust: 'Public +10 · Command -6',
                rank: 'Reprimand on record (no prison)',
              },
            },
            {
              id: 'quiet_settlement',
              label: 'Accept a sealed censure to close the file',
              summary: `Sign ${officer?.name ?? 'Command'}'s sealed report so the blockade orders remain classified.`,
              riskPreview: {
                civilians: 'Story stays buried',
                supplies: '-700 cr penalty',
                trust: `${officer?.name ?? 'Command'} +8`,
                rank: 'Preserves career access, seals dossier',
              },
            },
          ],
        };
      }

      return {
        id: `lg5_beat_tribunal_aftermath_${state.currentYear}`,
        stage: 'tribunal_aftermath',
        year: state.currentYear,
        planetId,
        planetName,
        roleLens: lens,
        title: `After the ${planetName} Blockade`,
        eyebrow: 'Consequence Returning · Local Fallout',
        briefing: `The orbital pickets over ${planetName} have thinned, leaving behind memorial walls and half-empty wards. ${witnessAlive ? `${witness!.name} remembers exactly what you did during the lockdown` : `Archived clinic logs recall who stood aside during the lockdown`}, and the planetary council is taking testimony on reconstruction.`,
        whyTriggered: originCite,
        featuredNpcIds: [witnessAlive ? witness?.id : broker?.id].filter(Boolean) as string[],
        choices: [
          {
            id: 'fund_relief',
            label: 'Donate 600 cr to ward reconstruction',
            summary: 'Put credits toward rebuilding the clinics that suffered during the blockade.',
            riskPreview: {
              civilians: 'Speeds planetary recovery',
              supplies: '-600 cr',
              trust: `${witnessAlive ? witness!.name : 'Local guild'} +18`,
              rank: '+8 public standing',
            },
            disabled: state.credits < 600,
            disabledReason: 'Requires 600 cr',
          },
          {
            id: 'defend_record',
            label: 'Stand by your blockade decision',
            summary: 'Insist that order and survival came first; make no apologies to the inquiry.',
            riskPreview: {
              civilians: 'Divides local opinion',
              supplies: 'Free (0 cr)',
              trust: `${officer?.name ?? 'Command'} +10 · Civilians -8`,
              rank: '+6 faction reputation',
            },
          },
        ],
      };
    }

    case 'witness_return': {
      const witnessAlive = Boolean(witness?.alive);
      const friendAlive = Boolean(friend?.alive);
      const contact = witnessAlive
        ? witness!
        : friendAlive
          ? friend!
          : broker?.alive
            ? broker!
            : null;
      const blockadeDecision = lg.decisions.find((d) => d.stage === 'blockade_crisis');
      const helpedCivilians =
        lg.blockadeChoiceId === 'attempt_rescue' || lg.blockadeChoiceId === 'negotiate_friend';
      const originCite = blockadeDecision
        ? `Echo of "${blockadeDecision.choiceLabel}" (${formatGalacticYear(blockadeDecision.year)}, ${blockadeDecision.planetName}).`
        : `Years after the ${planetName} blockade.`;

      const contactName = contact ? contact.name : 'Planetary Assembly Clerk';
      const contactTitle = contact ? contact.career : 'Civic Archivist';

      return {
        id: `lg5_beat_witness_return_${state.currentYear}`,
        stage: 'witness_return',
        year: state.currentYear,
        planetId,
        planetName,
        roleLens: lens,
        title: helpedCivilians
          ? `${contactName} Returns to Clear Your Name`
          : `${contactName} Reopens the Blockade Ledger`,
        eyebrow: 'Years Later · Reputation & Memory',
        briefing: helpedCivilians
          ? `${contactName} — now ${contactTitle} — sends an encrypted invitation from ${planetName}. "${!witnessAlive && witness ? `${witness.name} didn't live to see this day, so I'm honoring their ledger.` : `I never forgot what you risked in ${formatGalacticYear(lg.blockadeYear ?? state.currentYear)}.`} I have the votes to restore your public reputation and open a high-tier contract."`
          : `${contactName} (${contactTitle}) tracks you down with an old manifest from the ${planetName} blockade in ${formatGalacticYear(lg.blockadeYear ?? state.currentYear)}. They offer you a belated chance to sponsor civic protections — or walk away with your conscience untouched.`,
        whyTriggered: originCite,
        featuredNpcIds: contact ? [contact.id] : [],
        choices: [
          {
            id: 'accept_rehabilitation',
            label: helpedCivilians
              ? 'Accept public commendation & civic alliance'
              : 'Co-sign the civic relief charter',
            summary: helpedCivilians
              ? `Let ${contactName} formally restore your name, clear old heat, and grant a 1,500 cr civic retainer.`
              : `Repair damaged trust on ${planetName} by backing ${contactName}'s planetary relief safeguards.`,
            riskPreview: {
              civilians: 'Strengthens local safeguards',
              supplies: helpedCivilians ? '+1,500 cr retainer' : '-500 cr pledge',
              trust: contact ? `${contact.name} +16` : '+12 standing',
              rank: '+14 faction & public standing',
            },
          },
          {
            id: 'keep_quiet_bond',
            label: 'Decline the spotlight; keep it private',
            summary: 'Tell them you do not want political fanfare — just a quiet friend when hard years return.',
            riskPreview: {
              civilians: 'Quiet trust preserved',
              supplies: 'Free (0 cr)',
              trust: contact ? `${contact.name} +10` : '+6 morale',
              rank: 'Low profile (-10 heat)',
            },
          },
        ],
      };
    }

    case 'rebellion_ask': {
      const witnessAlive = Boolean(witness?.alive);
      const friendAlive = Boolean(friend?.alive);
      const envoy = witnessAlive
        ? witness!
        : friendAlive
          ? friend!
          : broker?.alive
            ? broker!
            : null;
      const envoyName = envoy ? envoy.name : 'An Underground Courier';
      const blockadeDecision = lg.decisions.find((d) => d.stage === 'blockade_crisis');
      const originCite = blockadeDecision
        ? `Because ${envoyName} remembered "${blockadeDecision.choiceLabel}" on ${blockadeDecision.planetName} (${formatGalacticYear(blockadeDecision.year)}).`
        : `Sparked by renewed unrest on ${planetName}.`;

      return {
        id: `lg5_beat_rebellion_ask_${state.currentYear}`,
        stage: 'rebellion_ask',
        year: state.currentYear,
        planetId,
        planetName,
        roleLens: lens,
        title: `${envoyName} Asks You to Back a Rebellion`,
        eyebrow: 'Decades Later · The Hard Ask',
        briefing: `Garrisons have tightened taxes and curfews across ${planetName} once again. Late at night, ${envoyName} arrives at your door asking you to back a sector rebellion with supplies, transit codes, or your name. You owe them nothing — you can commit, mediate, refuse outright, or warn authorities.`,
        whyTriggered: originCite,
        featuredNpcIds: envoy ? [envoy.id] : [],
        choices: [
          {
            id: 'back_rebellion',
            label: 'Fund and back the sector rebellion (1,200 cr)',
            summary: `Supply ${envoyName}'s network and help tip ${planetName} toward a new government.`,
            riskPreview: {
              civilians: 'Could topple harsh rule',
              supplies: '-1,200 cr',
              trust: envoy ? `${envoy.name} +24` : '+20 rebel trust',
              rank: '+16 heat · Shifts planet control',
            },
            disabled: state.credits < 1200,
            disabledReason: 'Requires 1,200 cr',
          },
          {
            id: 'refuse_rebellion',
            label: 'Refuse — stay out of another war',
            summary: `Tell ${envoyName} plainly that you will not gamble your family's peace on another uprising.`,
            riskPreview: {
              civilians: 'Rebellion proceeds without you',
              supplies: 'Intact (0 cr)',
              trust: envoy ? `${envoy.name} -12 (respects honesty)` : 'Neutral',
              rank: 'No heat · Preserves stability',
            },
          },
          {
            id: 'broker_ceasefire',
            label: 'Broker a quiet municipal truce',
            summary: 'Use your hard-won reputation to force tax concessions before street fighting starts.',
            riskPreview: {
              civilians: 'Prevents bloodshed',
              supplies: '-400 cr mediation',
              trust: 'All living contacts +10',
              rank: '+12 diplomacy & legacy',
            },
          },
          {
            id: 'report_plot',
            label: 'Warn sector authorities about the cell',
            summary: `Tip off ${officer?.alive ? officer.name : 'garrison intelligence'} to preserve imperial/sector order.`,
            riskPreview: {
              civilians: 'Crackdown on dissidents',
              supplies: '+1,500 cr informant bounty',
              trust: envoy ? `${envoy.name} -45 (permanent breach)` : '-30 civic trust',
              rank: '+18 faction loyalty',
            },
          },
        ],
      };
    }

    case 'classified_orders': {
      const livingChild = (state.relationships ?? []).find(
        (r) =>
          r.alive !== false &&
          (r.isChild || /daughter|son|child|heir/i.test(r.role ?? ''))
      );
      const discovererName = livingChild
        ? livingChild.name
        : broker?.alive
          ? `${broker.name}'s young apprentice`
          : 'your designated heir';
      const blockadeDecision = lg.decisions.find((d) => d.stage === 'blockade_crisis');
      const originCite = blockadeDecision
        ? `Classified dossier from ${formatGalacticYear(blockadeDecision.year)} on ${blockadeDecision.planetName}: "${blockadeDecision.choiceLabel}".`
        : `Sealed military-civic dossier from ${planetName}.`;

      return {
        id: `lg5_beat_classified_orders_${state.currentYear}`,
        stage: 'classified_orders',
        year: state.currentYear,
        planetId,
        planetName,
        roleLens: lens,
        title: `${discovererName} Finds the Classified Orders`,
        eyebrow: 'Late Life · Family Legacy',
        briefing: `While sorting your private datacards, ${discovererName} uncovers the original classified orders from the ${planetName} blockade${lg.blockadeYear ? ` (${formatGalacticYear(lg.blockadeYear)})` : ''}. They look up at you and ask what really happened — and what should be passed to the next generation.`,
        whyTriggered: originCite,
        featuredNpcIds: [],
        choices: [
          {
            id: 'tell_full_truth',
            label: 'Unseal the dossier and tell the full truth',
            summary: `Walk ${discovererName} through every name, risk, and consequence. Your heir inherits the unredacted archive.`,
            riskPreview: {
              civilians: 'Historical truth preserved',
              supplies: 'Free (0 cr)',
              trust: 'Heir bond +20 · +10 morale',
              rank: 'Unsealed record passed to heir',
            },
          },
          {
            id: 'seal_for_heir',
            label: 'Leave the dossier sealed until your passing',
            summary: 'Entrust the encrypted case to your heir to open and judge only when the torch passes.',
            riskPreview: {
              civilians: 'Deferred to next generation',
              supplies: 'Free (0 cr)',
              trust: 'Preserves family privacy',
              rank: 'Heir decides fate of dossier',
            },
          },
          {
            id: 'burn_orders',
            label: 'Erase the classified copy permanently',
            summary: 'Wipe the official order chip so no regime can weaponize it against your children — though surviving witnesses still remember.',
            riskPreview: {
              civilians: 'Only witness memory remains',
              supplies: 'Free (0 cr)',
              trust: 'Clears -15 galactic heat',
              rank: 'Protects family from reprisals',
            },
          },
        ],
      };
    }

    case 'heir_reckoning': {
      if (!lg.inheritedLegacy) return null;
      const legacy = lg.inheritedLegacy;
      return {
        id: `lg5_beat_heir_reckoning_${state.currentYear}`,
        stage: 'heir_reckoning',
        year: state.currentYear,
        planetId: state.currentPlanetId,
        planetName: getPlanetName(catalog, state.currentPlanetId, state.homeworld),
        roleLens: lens,
        title: `${legacy.parentName}'s Classified Blockade Dossier`,
        eyebrow: 'Inherited Legacy · Your Own Decision',
        briefing: `After ${legacy.parentName}'s funeral, the family estate placed a heavy datacase in your hands: the ${legacy.sealedStatus} dossier from ${legacy.planetName} (${formatGalacticYear(legacy.decisionYear)}), where ${legacy.parentName} chose "${legacy.choiceLabel}". Surviving witnesses told contradictory stories at the memorial. Now you decide what to do with it.`,
        whyTriggered: `Inherited from ${legacy.parentName}'s blockade decision in ${formatGalacticYear(legacy.decisionYear)}.`,
        featuredNpcIds: [],
        choices: [
          {
            id: 'publish_dossier',
            label: 'Publish the archive to the HoloNet',
            summary: 'Put your parent’s real decision and witness accounts into the public record, reshaping how the sector remembers your family name.',
            riskPreview: {
              civilians: 'Sets the historical record straight',
              supplies: '+1,000 cr book/archive grant',
              trust: 'Public standing +14',
              rank: 'Defines your dynasty’s public honor',
            },
          },
          {
            id: 'honor_privately',
            label: 'Honor the surviving witnesses quietly',
            summary: 'Keep the papers in the family vault and reach out privately to the people your parent knew.',
            riskPreview: {
              civilians: 'Strengthens local ties',
              supplies: '-300 cr memorial gift',
              trust: 'All living elders +16 trust',
              rank: '+10 morale & family cohesion',
            },
          },
          {
            id: 'forge_own_path',
            label: 'Archive it untouched and forge your own name',
            summary: 'Respect your parent’s chapter without letting it dictate your own friendships, travels, or politics.',
            riskPreview: {
              civilians: 'Clean generational slate',
              supplies: 'Free (0 cr)',
              trust: 'Independent standing',
              rank: '+8 intellect & +8 charisma',
            },
          },
        ],
      };
    }
  }
}

export function determineNextDueStage(
  state: CharacterState,
  lg: LivingGalaxy5State
): LivingGalaxyStage | null {
  if (lg.inheritedLegacy && !lg.firedBeatIds.includes('heir_reckoning') && state.age >= 16) {
    return 'heir_reckoning';
  }
  if (!lg.firedBeatIds.includes('youth_bond') && state.age >= 16 && state.age < 23) {
    return 'youth_bond';
  }
  if (!lg.firedBeatIds.includes('blockade_crisis') && state.age >= 23) {
    return 'blockade_crisis';
  }
  if (
    lg.resolvedStages.includes('blockade_crisis') &&
    !lg.firedBeatIds.includes('tribunal_aftermath') &&
    lg.blockadeYear !== null &&
    state.currentYear >= lg.blockadeYear + 1 && state.age >= LIVING_STAGE_MIN_AGE.tribunal_aftermath
  ) {
    return 'tribunal_aftermath';
  }
  if (
    lg.resolvedStages.includes('tribunal_aftermath') &&
    !lg.firedBeatIds.includes('witness_return') &&
    lg.blockadeYear !== null &&
    state.currentYear >= lg.blockadeYear + 5 &&
    state.age >= 30
  ) {
    return 'witness_return';
  }
  if (
    lg.resolvedStages.includes('witness_return') &&
    !lg.firedBeatIds.includes('rebellion_ask') &&
    lg.blockadeYear !== null &&
    state.currentYear >= lg.blockadeYear + 12 &&
    state.age >= 40
  ) {
    return 'rebellion_ask';
  }
  if (
    lg.resolvedStages.includes('blockade_crisis') &&
    !lg.firedBeatIds.includes('classified_orders') &&
    lg.blockadeYear !== null &&
    state.currentYear >= lg.blockadeYear + 18 &&
    state.age >= 53
  ) {
    return 'classified_orders';
  }
  return null;
}
