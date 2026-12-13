import type { CareerMilestoneData, EventCategory } from './types';

export type AnimatedSceneKey =
  | 'war_fleet_clash'
  | 'era_transition_dawn'
  | 'ground_war_assault'
  | 'career_command_hall'
  | 'orbital_shipyards'
  | 'career_charter_spire'
  | 'career_senate_chamber'
  | 'senate_rotunda'
  | 'career_force_sanctum'
  | 'sith_citadel'
  | 'frontier_homestead'
  | 'undercity_alley'
  | 'unknown_nebula'
  | 'biome_core'
  | 'galactic_crisis'
  | 'cantina_bazaar'
  | 'medbay_sanctum'
  | 'biome_desert'
  | 'biome_ice'
  | 'biome_forest'
  | 'biome_volcanic'
  | 'era_banner';

export type SceneMotionPreset =
  | 'ken-burns-push'
  | 'ken-burns-pan-right'
  | 'ken-burns-pan-left'
  | 'ken-burns-rise';

export type SceneVfxPreset =
  | 'warfire'
  | 'hyperspace'
  | 'ceremony'
  | 'kyber'
  | 'tactical';

export type SceneScrimTone = 'crimson' | 'gold' | 'emerald' | 'kyber' | 'obsidian';

export interface AnimatedSceneProfile {
  animated: boolean;
  sceneKey: AnimatedSceneKey;
  motionPreset: SceneMotionPreset;
  vfxPreset: SceneVfxPreset;
  scrimTone: SceneScrimTone;
  fallbackGradient: string;
  altLabel: string;
}

const FALLBACK_GRADIENTS: Record<SceneScrimTone, string> = {
  crimson:
    'radial-gradient(circle at 72% 28%, rgba(214,69,69,0.42), transparent 56%), linear-gradient(135deg, #2D0C12 0%, #160D15 55%, #0B1018 100%)',
  gold:
    'radial-gradient(circle at 68% 24%, rgba(224,164,62,0.38), transparent 58%), linear-gradient(135deg, #291D0D 0%, #161823 55%, #0B1018 100%)',
  emerald:
    'radial-gradient(circle at 65% 26%, rgba(78,186,135,0.36), transparent 58%), linear-gradient(135deg, #0E251D 0%, #121A24 55%, #0B1018 100%)',
  kyber:
    'radial-gradient(circle at 62% 24%, rgba(56,189,248,0.4), transparent 56%), linear-gradient(135deg, #0D2036 0%, #141729 55%, #0B1018 100%)',
  obsidian:
    'radial-gradient(circle at 65% 25%, rgba(148,163,184,0.24), transparent 58%), linear-gradient(135deg, #182232 0%, #101722 55%, #0B1018 100%)',
};

const FLEET_WAR_REGEX =
  /\b(fleet|armada|orbital|blockade|starfighter|dreadnought|cruiser|destroyer|death star|starkiller|hyperspace war|space battle|navy|naval|convoy)\b/i;

const GROUND_WAR_REGEX =
  /\b(siege|invasion|ground|trench|assault|garrison|trooper|droid army|frontline|occupation|battle of|rebellion|uprising|citadel|planetary war|warfront|mandalorian war|clone war)\b/i;

const DARK_FORCE_REGEX =
  /\b(sith|dark side|darth|inquisitor|korriban|exegol|malachor|nightsister|dathomir|knights of ren|crimson blade|alchemy)\b/i;

const FORCE_CAREER_REGEX =
  /\b(jedi|sith|force|kyber|padawan|inquisitor|holocron|temple|master|acolyte|knights of ren|sentinel|guardian|consular)\b/i;

const POLITICAL_CAREER_REGEX =
  /\b(senate|senator|chancellor|moff|governor|minister|ambassador|diplomat|consul|council|sovereign|emperor|empress|throne|statecraft|political|prefect|chancellery)\b/i;

const MILITARY_CAREER_REGEX =
  /\b(admiral|general|commander|captain|colonel|major|lieutenant|ensign|cadet|trooper|pilot|squadron|wing|officer|marshal|fleet|naval|army|gar|vanguard|commando|marine|military|defense|intelligence|isb|agent)\b/i;

export function resolveEraTransitionScene(
  transitionTitle: string,
  nextEraId?: string,
  announcement?: string
): AnimatedSceneProfile {
  const combined = `${transitionTitle} ${nextEraId ?? ''} ${announcement ?? ''}`;

  // Major naval/galactic war eruptions lead with orbital fleet clash + warfire VFX
  if (
    FLEET_WAR_REGEX.test(combined) ||
    /\b(galactic civil war|great hyperspace war|yuuzhan vong|new jedi order)\b/i.test(combined)
  ) {
    return {
      animated: true,
      sceneKey: 'war_fleet_clash',
      motionPreset: 'ken-burns-push',
      vfxPreset: 'warfire',
      scrimTone: 'crimson',
      fallbackGradient: FALLBACK_GRADIENTS.crimson,
      altLabel: 'Orbital starship fleets clashing in a galactic era conflict',
    };
  }

  // Ground campaign transitions (Clone Wars / Mandalorian Wars outbreak)
  if (/\b(clone wars|mandalorian wars)\b/i.test(combined) && !/\b(end|fall|order 66|empire)\b/i.test(combined)) {
    return {
      animated: true,
      sceneKey: 'ground_war_assault',
      motionPreset: 'ken-burns-pan-right',
      vfxPreset: 'warfire',
      scrimTone: 'crimson',
      fallbackGradient: FALLBACK_GRADIENTS.crimson,
      altLabel: 'Armored legions marching beneath orbital fire at the dawn of galactic war',
    };
  }

  // Regime changes, Order 66, Rise of the Empire, Republic reforms & galactic turning points
  return {
    animated: true,
    sceneKey: 'era_transition_dawn',
    motionPreset: 'ken-burns-push',
    vfxPreset: 'hyperspace',
    scrimTone: 'crimson',
    fallbackGradient: FALLBACK_GRADIENTS.crimson,
    altLabel: 'Monumental galactic capital towers beneath ascending fleets during a historic era shift',
  };
}

export function resolveGalacticOrCareerEventScene(event: {
  category: EventCategory;
  title: string;
  prompt?: string;
}): AnimatedSceneProfile | null {
  const combined = `${event.title} ${event.prompt ?? ''}`;

  if (event.category === 'galactic') {
    if (FLEET_WAR_REGEX.test(combined)) {
      return {
        animated: true,
        sceneKey: 'war_fleet_clash',
        motionPreset: 'ken-burns-push',
        vfxPreset: 'warfire',
        scrimTone: 'crimson',
        fallbackGradient: FALLBACK_GRADIENTS.crimson,
        altLabel: 'Capital starships exchanging turbolaser broadsides above a contested world',
      };
    }
    if (GROUND_WAR_REGEX.test(combined)) {
      return {
        animated: true,
        sceneKey: 'ground_war_assault',
        motionPreset: 'ken-burns-pan-right',
        vfxPreset: 'warfire',
        scrimTone: 'crimson',
        fallbackGradient: FALLBACK_GRADIENTS.crimson,
        altLabel: 'Planetary warfront assault beneath drifting smoke and blaster fire',
      };
    }
    return {
      animated: true,
      sceneKey: 'era_transition_dawn',
      motionPreset: 'ken-burns-push',
      vfxPreset: 'hyperspace',
      scrimTone: 'crimson',
      fallbackGradient: FALLBACK_GRADIENTS.crimson,
      altLabel: 'Galactic capital skyline under storm clouds and mobilizing starfleets',
    };
  }

  if (event.category === 'career') {
    if (DARK_FORCE_REGEX.test(combined)) {
      return {
        animated: true,
        sceneKey: 'sith_citadel',
        motionPreset: 'ken-burns-push',
        vfxPreset: 'warfire',
        scrimTone: 'crimson',
        fallbackGradient: FALLBACK_GRADIENTS.crimson,
        altLabel: 'Obsidian Sith citadel beneath crimson lightning storms',
      };
    }
    if (FORCE_CAREER_REGEX.test(combined)) {
      return {
        animated: true,
        sceneKey: 'career_force_sanctum',
        motionPreset: 'ken-burns-rise',
        vfxPreset: 'kyber',
        scrimTone: 'kyber',
        fallbackGradient: FALLBACK_GRADIENTS.kyber,
        altLabel: 'Luminous Force order chamber steeped in kyber energy',
      };
    }
    if (POLITICAL_CAREER_REGEX.test(combined)) {
      return {
        animated: true,
        sceneKey: 'senate_rotunda',
        motionPreset: 'ken-burns-pan-left',
        vfxPreset: 'ceremony',
        scrimTone: 'gold',
        fallbackGradient: FALLBACK_GRADIENTS.gold,
        altLabel: 'Grand Galactic Senate rotunda bathed in ceremonial golden light',
      };
    }
    if (/(shipyard|drydock|hangar|shipwright|prototype flight)/i.test(combined)) {
      return {
        animated: true,
        sceneKey: 'orbital_shipyards',
        motionPreset: 'ken-burns-pan-right',
        vfxPreset: 'tactical',
        scrimTone: 'kyber',
        fallbackGradient: FALLBACK_GRADIENTS.kyber,
        altLabel: 'Orbital shipyard drydock and starfighter hangar deck above a sunlit world',
      };
    }
    if (MILITARY_CAREER_REGEX.test(combined)) {
      return {
        animated: true,
        sceneKey: 'career_command_hall',
        motionPreset: 'ken-burns-rise',
        vfxPreset: 'ceremony',
        scrimTone: 'gold',
        fallbackGradient: FALLBACK_GRADIENTS.gold,
        altLabel: 'Starship command deck overlooking an allied fleet formation',
      };
    }
    return {
      animated: true,
      sceneKey: 'biome_core',
      motionPreset: 'ken-burns-rise',
      vfxPreset: 'ceremony',
      scrimTone: 'emerald',
      fallbackGradient: FALLBACK_GRADIENTS.emerald,
      altLabel: 'Core World ecumenopolis skyline celebrating a career charter milestone',
    };
  }

  if (/(bacta|medbay|hospital|clinic|injury|wounded|surgery|cybernetic|virus|plague|healer|illness)/i.test(combined)) {
    return {
      animated: true,
      sceneKey: 'medbay_sanctum',
      motionPreset: 'ken-burns-push',
      vfxPreset: 'kyber',
      scrimTone: 'kyber',
      fallbackGradient: FALLBACK_GRADIENTS.kyber,
      altLabel: 'Starship medical bay sanctum illuminated by a luminous bacta chamber',
    };
  }

  if (/(unknown regions|nebula|uncharted|hyperspace anomaly|deep space|wild space)/i.test(combined)) {
    return {
      animated: true,
      sceneKey: 'unknown_nebula',
      motionPreset: 'ken-burns-push',
      vfxPreset: 'hyperspace',
      scrimTone: 'kyber',
      fallbackGradient: FALLBACK_GRADIENTS.kyber,
      altLabel: 'Uncharted nebula and ancient hyperlane monoliths of the Unknown Regions',
    };
  }

  if (/(bounty|assassin|slicer|heist|prison|detention|escape|undercity|syndicate|cartel|pirate|tracker)/i.test(combined)) {
    return {
      animated: true,
      sceneKey: 'undercity_alley',
      motionPreset: 'ken-burns-pan-right',
      vfxPreset: 'tactical',
      scrimTone: 'crimson',
      fallbackGradient: FALLBACK_GRADIENTS.crimson,
      altLabel: 'Rain-slicked undercity shadow corridor frequented by bounty hunters and slicers',
    };
  }

  if (
    event.category === 'underworld' ||
    /(cantina|sabacc|bazaar|market|tavern|smuggl|black market|spice|broker|auction|bar brawl|gambl)/i.test(combined)
  ) {
    return {
      animated: true,
      sceneKey: 'cantina_bazaar',
      motionPreset: 'ken-burns-pan-right',
      vfxPreset: 'tactical',
      scrimTone: 'gold',
      fallbackGradient: FALLBACK_GRADIENTS.gold,
      altLabel: 'Bustling Outer Rim starport cantina and dim underworld trade bazaar',
    };
  }

  if (event.category === 'force') {
    if (DARK_FORCE_REGEX.test(combined)) {
      return {
        animated: true,
        sceneKey: 'sith_citadel',
        motionPreset: 'ken-burns-push',
        vfxPreset: 'warfire',
        scrimTone: 'crimson',
        fallbackGradient: FALLBACK_GRADIENTS.crimson,
        altLabel: 'Ancient obsidian Sith citadel pulsing with Dark Side lightning',
      };
    }
    return {
      animated: true,
      sceneKey: 'career_force_sanctum',
      motionPreset: 'ken-burns-rise',
      vfxPreset: 'kyber',
      scrimTone: 'kyber',
      fallbackGradient: FALLBACK_GRADIENTS.kyber,
      altLabel: 'Grand halls of the Coruscant Jedi Temple bathed in luminous kyber light',
    };
  }

  if (
    event.category !== 'personal' &&
    /(family|mother|father|parent|child|homestead|marriage|wedding|spouse|courtyard|childhood|youth|festival)/i.test(
      combined
    )
  ) {
    return {
      animated: true,
      sceneKey: 'frontier_homestead',
      motionPreset: 'ken-burns-pan-left',
      vfxPreset: 'ceremony',
      scrimTone: 'gold',
      fallbackGradient: FALLBACK_GRADIENTS.gold,
      altLabel: 'Lantern-lit frontier family homestead overlooking twilight meadows and twin moons',
    };
  }

  return null;
}

export function resolveMilitaryBattleScene(
  theater: 'space' | 'ground',
  phase: 'briefing' | 'aar',
  outcome?: 'victory' | 'defeat' | 'retreat' | 'ongoing'
): AnimatedSceneProfile {
  const isVictoryAar = phase === 'aar' && outcome === 'victory';

  if (theater === 'space') {
    return {
      animated: true,
      sceneKey: 'war_fleet_clash',
      motionPreset: isVictoryAar ? 'ken-burns-rise' : 'ken-burns-push',
      vfxPreset: isVictoryAar ? 'ceremony' : 'warfire',
      scrimTone: isVictoryAar ? 'gold' : 'crimson',
      fallbackGradient: isVictoryAar ? FALLBACK_GRADIENTS.gold : FALLBACK_GRADIENTS.crimson,
      altLabel: 'Orbital fleet engagement with capital cruisers and starfighter squadrons',
    };
  }

  return {
    animated: true,
    sceneKey: 'ground_war_assault',
    motionPreset: isVictoryAar ? 'ken-burns-rise' : 'ken-burns-pan-right',
    vfxPreset: isVictoryAar ? 'ceremony' : 'warfire',
    scrimTone: isVictoryAar ? 'gold' : 'crimson',
    fallbackGradient: isVictoryAar ? FALLBACK_GRADIENTS.gold : FALLBACK_GRADIENTS.crimson,
    altLabel: 'Planetary ground offensive advancing through armored battle lines',
  };
}

export function resolveCareerMilestoneScene(
  path: CareerMilestoneData['path']
): AnimatedSceneProfile {
  switch (path) {
    case 'force':
      return {
        animated: true,
        sceneKey: 'career_force_sanctum',
        motionPreset: 'ken-burns-rise',
        vfxPreset: 'kyber',
        scrimTone: 'kyber',
        fallbackGradient: FALLBACK_GRADIENTS.kyber,
        altLabel: 'Sacred Force sanctum illuminated by kyber resonance',
      };
    case 'political':
      return {
        animated: true,
        sceneKey: 'career_senate_chamber',
        motionPreset: 'ken-burns-pan-left',
        vfxPreset: 'ceremony',
        scrimTone: 'gold',
        fallbackGradient: FALLBACK_GRADIENTS.gold,
        altLabel: 'Grand galactic statecraft spires bathed in ceremonial dusk light',
      };
    case 'civilian':
      return {
        animated: true,
        sceneKey: 'career_charter_spire',
        motionPreset: 'ken-burns-rise',
        vfxPreset: 'ceremony',
        scrimTone: 'emerald',
        fallbackGradient: FALLBACK_GRADIENTS.emerald,
        altLabel: 'Radiant Core World guild citadel celebrating a permanent charter',
      };
    case 'military':
    default:
      return {
        animated: true,
        sceneKey: 'career_command_hall',
        motionPreset: 'ken-burns-rise',
        vfxPreset: 'ceremony',
        scrimTone: 'gold',
        fallbackGradient: FALLBACK_GRADIENTS.gold,
        altLabel: 'Flagship command deck during a formal military commendation',
      };
  }
}

export function resolvePromotionScene(
  job?: {
    title?: string;
    category?: string;
    department?: string;
    rankTier?: number;
    forceRequired?: boolean;
  } | null,
  factionId?: string
): AnimatedSceneProfile {
  const combined = `${job?.title ?? ''} ${job?.category ?? ''} ${job?.department ?? ''} ${factionId ?? ''}`;

  if (DARK_FORCE_REGEX.test(combined)) {
    return {
      animated: true,
      sceneKey: 'sith_citadel',
      motionPreset: 'ken-burns-push',
      vfxPreset: 'warfire',
      scrimTone: 'crimson',
      fallbackGradient: FALLBACK_GRADIENTS.crimson,
      altLabel: 'Obsidian Sith citadel honoring an ascension in the Dark Side',
    };
  }

  if (job?.forceRequired || FORCE_CAREER_REGEX.test(combined)) {
    return {
      animated: true,
      sceneKey: 'career_force_sanctum',
      motionPreset: 'ken-burns-rise',
      vfxPreset: 'kyber',
      scrimTone: 'kyber',
      fallbackGradient: FALLBACK_GRADIENTS.kyber,
      altLabel: 'Force sanctum elevation ceremony bathed in kyber light',
    };
  }

  if (POLITICAL_CAREER_REGEX.test(combined) || (job?.rankTier ?? 0) >= 16) {
    return {
      animated: true,
      sceneKey: 'career_senate_chamber',
      motionPreset: 'ken-burns-rise',
      vfxPreset: 'ceremony',
      scrimTone: 'gold',
      fallbackGradient: FALLBACK_GRADIENTS.gold,
      altLabel: 'High command and statecraft citadel honoring a senior rank promotion',
    };
  }

  if (MILITARY_CAREER_REGEX.test(combined)) {
    return {
      animated: true,
      sceneKey: 'career_command_hall',
      motionPreset: 'ken-burns-rise',
      vfxPreset: 'ceremony',
      scrimTone: 'gold',
      fallbackGradient: FALLBACK_GRADIENTS.gold,
      altLabel: 'Command bridge assembly celebrating a military officer promotion',
    };
  }

  return {
    animated: true,
    sceneKey: 'career_charter_spire',
    motionPreset: 'ken-burns-rise',
    vfxPreset: 'ceremony',
    scrimTone: 'emerald',
    fallbackGradient: FALLBACK_GRADIENTS.emerald,
    altLabel: 'Core World terrace celebrating a civilian career advancement',
  };
}

export function resolveEventSignalAnimatedScene(signal: {
  kind: 'galactic' | 'character';
  source: string;
  category?: string;
  title: string;
  summary?: string;
}): AnimatedSceneProfile | null {
  if (signal.source === 'era_transition') {
    return resolveEraTransitionScene(signal.title, undefined, signal.summary);
  }
  if (signal.kind === 'galactic') {
    return resolveGalacticOrCareerEventScene({
      category: 'galactic',
      title: signal.title,
      prompt: signal.summary,
    });
  }
  if (signal.source === 'career_milestone' || signal.category === 'career_milestone' || signal.category === 'career') {
    return resolveGalacticOrCareerEventScene({
      category: 'career',
      title: signal.title,
      prompt: signal.summary,
    });
  }
  return null;
}
