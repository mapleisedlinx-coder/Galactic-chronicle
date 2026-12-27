import { getJobById, getEraById, getFactionById } from '../catalogIndex';

const FACTION_SAGA_EPIGRAPHS = {
  jedi_order:
    '"Luminous beings are we, not this crude matter; the Force binds every era into one living current."',
  sith_empire:
    '"Peace is a lie; through passion, strength, and conquest, the chains of mortality are shattered."',
  galactic_empire:
    '"Order is forged not by consensus, but by iron fleets, unbroken discipline, and sovereign will."',
  first_order:
    '"From the ashes of the fallen Empire, a sharper doctrine rises to claim the galaxy anew."',
  rebel_alliance:
    '"Rebellions are built on hope—and sustained by ordinary souls who refuse to kneel."',
  resistance:
    '"One spark across the Outer Rim is enough to ignite the fire that brings tyranny down."',
  galactic_republic:
    '"For a thousand generations, the Republic stood as a beacon of law, diplomacy, and shared destiny."',
  new_republic:
    '"To rebuild a shattered galaxy takes steadier courage than tearing an empire apart."',
  cis_separatists:
    '"When the Core grows deaf to the Rim, steel legions and sovereign commerce answer in its place."',
  mandalorians:
    '"Beskar remembers every blow; honor is proved not in titles, but in the crucible of the Way."',
  chiss_ascendancy:
    '"In the Chaos of the Unknown Regions, foresight is the only weapon that never runs dry."',
  hutt_cartel:
    '"Empires rise and burn, yet the Kajidics endure—for every ruler eventually bargains with Nal Hutta."',
  crimson_dawn:
    '"Power wielded from the shadows outlives every throne built in plain sight."',
  pyke_syndicate:
    '"Control the spice lanes of Kessel, and even great navies move at the syndicate’s pleasure."',
  black_sun:
    '"A syndicate’s true citadel is not stone or durasteel, but debt owed in every port."',
  bounty_hunters_guild:
    '"A contract is a vow etched in carbonite and credits—no starlane is too far to collect."',
  corporate_sector_authority:
    '"Governments debate ideals; ledgers, shipyards, and hyperlane charters decide who rules the stars."',
  eternal_alliance:
    '"Neither Light nor Dark alone holds the galaxy—only the sovereign who masters the balance between them."',
  independent_civilian:
    '"Between the banners of empires and orders, free spacers carve the true spine of the galaxy."',
};

const TIER_ROMAN_MAP = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  6: 'VI',
  7: 'VII',
  8: 'VIII',
  9: 'IX',
  10: 'X',
  11: 'XI',
  12: 'XII',
  13: 'XIII',
  14: 'XIV',
  15: 'XV',
  16: 'XVI',
  17: 'XVII',
  18: 'XVIII',
  19: 'XIX',
  20: 'XX',
};

/**
 * Returns an era- and faction-authentic Star Wars saga epigraph for biographies and chronicles.
 * @param {string | null | undefined} factionId
 * @param {number} [forceAlignment]
 * @returns {string}
 */
export function getFactionSagaEpigraph(factionId, forceAlignment = 0) {
  if (factionId && FACTION_SAGA_EPIGRAPHS[factionId]) {
    return FACTION_SAGA_EPIGRAPHS[factionId];
  }
  if (forceAlignment >= 45) return FACTION_SAGA_EPIGRAPHS.jedi_order;
  if (forceAlignment <= -45) return FACTION_SAGA_EPIGRAPHS.sith_empire;
  return FACTION_SAGA_EPIGRAPHS.independent_civilian;
}

/**
 * Composes third-person Star Wars saga prose for an era or faction dispatch event from events.json.
 * @param {any} event
 * @param {any} state
 * @param {{ factionName?: string; eraName?: string }} [options]
 * @returns {string}
 */
export function composeEraDispatchNarrative(event, state, options = {}) {
  if (!event || !state) return '';
  const name = state.name || 'The protagonist';
  const factionLabel = options.factionName || state.factionId || 'the sector';
  const eraLabel = options.eraName || state.eraId || 'the galaxy';
  const title = String(event.title || 'Galactic Shift').trim();
  const baseDesc = String(event.description || '').trim();

  const clauses = [];
  if (event.factionMatched) {
    clauses.push(
      `Encrypted dispatches from ${factionLabel} reached ${name} during ${eraLabel} under the heading "${title}."`
    );
  } else {
    clauses.push(
      `Across the hyperlanes of ${eraLabel}, the upheaval known as "${title}" reshaped ${name}'s fortunes.`
    );
  }

  if (baseDesc) {
    clauses.push(baseDesc.endsWith('.') ? baseDesc : `${baseDesc}.`);
  }

  const consequences = [];
  const creditsDelta = typeof event.creditsDelta === 'number' ? event.creditsDelta : 0;
  if (creditsDelta > 0) {
    consequences.push(`a windfall of ${creditsDelta.toLocaleString()} credits`);
  } else if (creditsDelta < 0) {
    consequences.push(`a steep levy of ${Math.abs(creditsDelta).toLocaleString()} credits`);
  }
  if (event.promotionFastTrack) {
    consequences.push('an expedited fast-track before the promotion board');
  } else if (typeof event.promotionMeritDelta === 'number' && event.promotionMeritDelta > 0) {
    consequences.push(`a formal commendation (+${event.promotionMeritDelta} promotion merit)`);
  }
  if (typeof event.riskLevelDelta === 'number' && event.riskLevelDelta >= 2) {
    consequences.push('sharply elevated operational danger across contested space');
  } else if (typeof event.riskLevelDelta === 'number' && event.riskLevelDelta <= -1) {
    consequences.push('calmer patrols and reduced hazard along active duty routes');
  }

  if (consequences.length > 0) {
    clauses.push(`In its wake, the dispatch brought ${consequences.join(', ')}.`);
  }

  return clauses.join(' ');
}

/**
 * Composes third-person Star Wars saga prose celebrating a career promotion,
 * scaling tone from early enlistment through Tier 12 Leadership and Tier 16–20 Cosmic Supremacy.
 * @param {any} fromJob
 * @param {any} toJob
 * @param {any} state
 * @param {{ factionName?: string }} [options]
 * @returns {string}
 */
export function composePromotionNarrative(fromJob, toJob, state, options = {}) {
  if (!toJob || !state) return '';
  const name = state.name || 'The officer';
  const factionName = options.factionName || toJob.faction || state.factionId || 'the realm';
  const tier = toJob.rankTier || 1;
  const roman = TIER_ROMAN_MAP[tier] || `${tier}`;
  const prevClause = fromJob?.title ? `rising from ${fromJob.title}` : 'stepping into formal office';
  const salaryStr = typeof toJob.salary === 'number' ? `${toJob.salary.toLocaleString()} credits annually` : '';

  if (tier >= 20) {
    return `${name} ascended to the absolute zenith of galactic power—Tier ${roman} (${toJob.title}) of the ${factionName}, ${prevClause}. No higher chair existed across Known or Unknown Space; trade leagues, starfleets, and rival courts alike bent before a sovereign mandate backed by ${salaryStr || 'imperial treasuries'}.`;
  }
  if (tier >= 18) {
    return `Under the seal of Echelon VII Dynastic Regency, ${name} claimed Tier ${roman} authority as ${toJob.title} of the ${factionName}, ${prevClause}. With a full Inner Circle and constitutional succession powers unlocked, ${name}'s house entered the ranks of eternal galactic dynasties.`;
  }
  if (tier >= 16) {
    return `Entering Echelon VI Supremacy, ${name} was invested at Tier ${roman} as ${toJob.title} of the ${factionName}, ${prevClause}. Entire tributary sectors and orbital dreadnought bastions now answered ${name}'s personal cipher${salaryStr ? `, supported by a sovereign stipend of ${salaryStr}` : ''}.`;
  }
  if (tier >= 12) {
    return `Crossing into Supreme Office at Tier ${roman}, ${name} assumed the mantle of ${toJob.title} within the ${factionName}, ${prevClause}. High-echelon doctrines and sector-shaping directives now lay within ${name}'s direct grasp.`;
  }
  if (tier >= 6) {
    return `Demonstrating seasoned command authority, ${name} earned elevation to Tier ${roman} as ${toJob.title} in the ${factionName}, ${prevClause}, earning a seat among senior leadership capable of steering the faction through galactic crises.`;
  }
  return `Through steady service and proven capability, ${name} advanced to Tier ${roman} as ${toJob.title} of the ${factionName}, ${prevClause}${salaryStr ? ` with a new stipend of ${salaryStr}` : ''}.`;
}

/**
 * Composes a multi-sentence Star Wars saga narrative chronicling the character's
 * Leadership Council, Doctrine Chamber, Policy Charters, Dynastic Succession Laws,
 * and Tier 16–20 Supremacy reign.
 * @param {any} state
 * @param {any} [catalog]
 * @returns {string}
 */
export function composeApexAscensionSummary(state, catalog = null) {
  if (!state) return '';
  const name = state.name || 'The sovereign';
  const currentJob = catalog ? getJobById(catalog, state.currentJobId) : null;
  const rankTier = Math.max(state.highestRankTier ?? 1, currentJob?.rankTier ?? 1);
  const roman = TIER_ROMAN_MAP[rankTier] || `${rankTier}`;
  const factionObj = catalog ? getFactionById(catalog, state.factionId) : null;
  const factionName = factionObj?.name || state.factionId || 'the galaxy';

  const cmdState = state.commandState ?? state.commandHierarchy;
  const subordinates = cmdState?.subordinates ?? [];
  const activePolicies = cmdState?.activePolicyIds ?? [];
  const activeDecrees =
    state.galacticState?.activeGalacticDecrees ?? state.galacticState?.activeDecrees ?? [];
  const dynastyLawId =
    state.dynasticSuccessionLaw ?? state.galacticState?.activeSuccessionLawId ?? null;
  const mythicUses = [
    ...(state.mythicActionsUsedThisYear ?? []),
    ...(state.galacticState?.mythicActionsUsed ?? []),
  ];
  const controlledOverrides = Object.values(state.galacticState?.planetControlOverrides ?? {}).filter(
    (fid) => fid === state.factionId
  ).length;
  const uwNet = state.underworldNetwork;
  const uwControlled = uwNet?.routesControlledCount ?? 0;
  const uwMonopolies = uwNet?.monopolyCount ?? 0;
  const uwDividends = uwNet?.totalDividendsEarned ?? 0;

  if (
    rankTier < 12 &&
    subordinates.length === 0 &&
    activeDecrees.length === 0 &&
    activePolicies.length === 0 &&
    !dynastyLawId &&
    mythicUses.length === 0 &&
    uwControlled === 0 &&
    uwDividends === 0
  ) {
    return '';
  }

  const sentences = [];
  if (rankTier >= 16) {
    const echelonText =
      rankTier >= 18
        ? 'Echelon VII Eternal Hegemony'
        : 'Echelon VI Superweapon & Sector Hegemony';
    sentences.push(
      `At the summit of ${echelonText} (Tier ${roman}), ${name} reigned as ${currentJob?.title ?? `a Tier ${roman} Sovereign`} of the ${factionName}, projecting authority across the Core and Outer Rim alike.`
    );
  } else if (rankTier >= 12) {
    sentences.push(
      `Holding Tier ${roman} Supreme Office within the ${factionName}, ${name} governed from the upper chambers of Leadership and statecraft.`
    );
  }

  if (subordinates.length > 0) {
    const officers = subordinates
      .slice(0, 4)
      .map((s) => `${s.name} (${s.title})`)
      .join(', ');
    sentences.push(
      `Command was executed through an Inner Circle of ${subordinates.length} commissioned subordinate${subordinates.length === 1 ? '' : 's'}, including ${officers}.`
    );
  }

  if (activeDecrees.length > 0 || activePolicies.length > 0) {
    const doctrineNames = activeDecrees
      .slice(0, 3)
      .map((d) => d.title || d.id)
      .join(', ');
    const parts = [];
    if (activeDecrees.length > 0) {
      parts.push(
        `${activeDecrees.length} Constitutional Doctrine${activeDecrees.length === 1 ? '' : 's'}${doctrineNames ? ` (${doctrineNames})` : ''}`
      );
    }
    if (activePolicies.length > 0) {
      parts.push(
        `${activePolicies.length} standing Command Policy Charter${activePolicies.length === 1 ? '' : 's'}`
      );
    }
    sentences.push(`From the Doctrine Chamber, ${name} enforced ${parts.join(' alongside ')}.`);
  }

  if (uwControlled > 0 || uwMonopolies > 0 || uwDividends > 0) {
    const uwNotes = [];
    if (uwControlled > 0) {
      uwNotes.push(
        `commanded ${uwControlled} major smuggling corridor${uwControlled === 1 ? '' : 's'}${uwMonopolies > 0 ? ` (${uwMonopolies} under uncontested Shadow Monopoly)` : ''}`
      );
    }
    if (uwDividends > 0) {
      uwNotes.push(`collected ${uwDividends.toLocaleString()} credits in illicit hyperlane tariffs`);
    }
    sentences.push(`Across the galactic underworld, ${name} ${uwNotes.join(' and ')}.`);
  }

  if (dynastyLawId || mythicUses.length > 0 || controlledOverrides > 0) {
    const apexNotes = [];
    if (dynastyLawId) {
      apexNotes.push(
        `ratified the ${String(dynastyLawId).replace(/_/g, ' ')} succession charter for future heirs`
      );
    }
    if (mythicUses.length > 0) {
      apexNotes.push(
        `invoked ${mythicUses.length} Mythic Sovereign Prerogative${mythicUses.length === 1 ? '' : 's'}`
      );
    }
    if (controlledOverrides > 0) {
      apexNotes.push(
        `brought ${controlledOverrides} contested world${controlledOverrides === 1 ? '' : 's'} directly under ${factionName} rule`
      );
    }
    sentences.push(`In the Supremacy War Room, ${name} ${apexNotes.join(', ')}.`);
  }

  return sentences.join(' ');
}

/**
 * Generates a standalone offline Star Wars narrative synopsis for any character state.
 * Designed as a clean, zero-dependency Narrative Engine entry point in engine.js.
 * @param {any} state
 * @param {any} [catalog]
 * @returns {{ epigraph: string; headline: string; body: string; apexSummary: string }}
 */
export function composeCharacterChronicleSynopsis(state, catalog = null) {
  if (!state) {
    return { epigraph: '', headline: '', body: '', apexSummary: '' };
  }
  const epigraph = getFactionSagaEpigraph(state.factionId, state.forceAlignment ?? 0);
  const eraObj = catalog ? getEraById(catalog, state.eraId) : null;
  const factionObj = catalog ? getFactionById(catalog, state.factionId) : null;
  const jobObj = catalog ? getJobById(catalog, state.currentJobId) : null;
  const eraName = eraObj?.name || state.eraId || 'the Galaxy';
  const factionName = factionObj?.name || state.factionId || 'Independent Stars';
  const tier = Math.max(state.highestRankTier ?? 1, jobObj?.rankTier ?? 1);
  const roman = TIER_ROMAN_MAP[tier] || `${tier}`;

  const headline = `${state.name} — ${jobObj?.title ?? 'Galactic Citizen'} (Tier ${roman} · ${eraName})`;
  const paragraphs = [
    `Born to the skies of ${state.homeworld || 'the Core'}, ${state.name} (${state.speciesName || state.speciesId}, age ${state.age}) forged a path under the banner of the ${factionName} during ${eraName}.`,
  ];

  if (state.activeTempEvent) {
    paragraphs.push(
      composeEraDispatchNarrative(state.activeTempEvent, state, { factionName, eraName })
    );
  }

  const apexSummary = composeApexAscensionSummary(state, catalog);
  if (apexSummary) {
    paragraphs.push(apexSummary);
  }

  return {
    epigraph,
    headline,
    body: paragraphs.join('\n\n'),
    apexSummary,
  };
}
