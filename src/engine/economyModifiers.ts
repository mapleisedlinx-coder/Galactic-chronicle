import {localDiplomaticPacts} from './governance/diplomaticScope';
import type { CharacterState, GalacticDecreeRecord,GameCatalog } from './types';

function inferDecreeKind(dec: GalacticDecreeRecord): 'doctrine' | 'institution' {
  if (dec.kind === 'doctrine' || dec.kind === 'institution') {
    return dec.kind;
  }
  if (
    dec.id.startsWith('decree_acad_') ||
    dec.id.startsWith('decree_super_') ||
    dec.id.startsWith('decree_div_') ||
    dec.id.startsWith('dec_trans_')
  ) {
    return 'institution';
  }
  return 'doctrine';
}

/**
 * Computes war-driven and decree-driven economic multipliers for the Galactic Exchange
 * and Planetary Trade / Contraband markets.
 */
export function getWarAndDiplomacyEconomyModifiers(state: CharacterState,siteId?:string,catalog?:GameCatalog): {
  activeWars: number;
  activeTradePacts: number;
  activeSieges: number;
  decreeCount: number;
  defenseStockMultiplier: number;
  commerceStockMultiplier: number;
  contrabandPriceMultiplier: number;
  legalCargoMultiplier: number;
  summaryLabel: string;
} {
  const pactEntries = Object.entries(siteId?localDiplomaticPacts(state,siteId,catalog):{}).filter(
    ([fid]) => fid !== state.factionId
  );
  const pacts = pactEntries.map(([, posture]) => posture);
  const activeWars = pacts.filter((p) => p === 'war').length;
  const activeTradePacts = pacts.filter((p) => p === 'trade_pact' || p === 'allied').length;
  const activeSieges = (state.activeSieges ?? []).length;
  const allDecrees = state.galacticState?.activeGalacticDecrees ?? [];
  const activeDoctrines = allDecrees.filter((d) => inferDecreeKind(d) === 'doctrine');
  const decreeCount = activeDoctrines.length;

  const martialCount = activeDoctrines.filter((d) => d.pillar === 'martial').length;
  const commerceCount = activeDoctrines.filter((d) => d.pillar === 'commerce').length;
  const shadowCount = activeDoctrines.filter((d) => d.pillar === 'shadow').length;
  const civicCount = activeDoctrines.filter((d) => d.pillar === 'civic').length;

  const isTotalWar =
    state.galacticState?.activeAlternateEra?.wartimeIntensity === 'total_galactic_war';

  const warHeat = activeWars + activeSieges + (isTotalWar ? 1 : 0);
  const defenseStockMultiplier = Number(
    (1 + Math.min(0.6, warHeat * 0.12 + martialCount * 0.08)).toFixed(2)
  );
  const commerceStockMultiplier = Number(
    Math.max(
      0.7,
      1 +
        Math.min(0.4, activeTradePacts * 0.08 + commerceCount * 0.09 + civicCount * 0.04) -
        Math.min(0.28, warHeat * 0.06 + martialCount * 0.03)
    ).toFixed(2)
  );
  const contrabandPriceMultiplier = Number(
    (1 + Math.min(0.65, warHeat * 0.14 + shadowCount * 0.1 + martialCount * 0.04)).toFixed(2)
  );
  const legalCargoMultiplier = Number(
    (1 + Math.min(0.4, activeTradePacts * 0.08 + commerceCount * 0.08 + civicCount * 0.04)).toFixed(2)
  );

  const summaryLabel =
    warHeat > 0 || martialCount > 0
      ? `Wartime Surge (${warHeat} fronts, ${martialCount} martial laws · Defense ×${defenseStockMultiplier}, Contraband ×${contrabandPriceMultiplier})`
      : activeTradePacts > 0 || decreeCount > 0
        ? `Policy Market Shift (${activeTradePacts} pacts, ${decreeCount} active doctrines · Commerce ×${commerceStockMultiplier})`
        : 'Stable Galactic Markets (Normal tariff baseline)';

  return {
    activeWars,
    activeTradePacts,
    activeSieges,
    decreeCount,
    defenseStockMultiplier,
    commerceStockMultiplier,
    contrabandPriceMultiplier,
    legalCargoMultiplier,
    summaryLabel,
  };
}
