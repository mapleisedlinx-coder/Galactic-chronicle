import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Box,
  Cpu,
  Crosshair,
  Flame,
  Gauge,
  Hammer,
  KeyRound,
  Lock,
  Orbit,
  Radio,
  Shield,
  Sparkles,
  Swords,
  Target,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { MinigameType } from '../engine/types';
import { getEraCombatLore } from '../engine/eraLoreProfile';
import {
  isSoundMuted,
  playDatapadTone,
  setSoundMuted,
  subscribeSoundMute,
} from '../engine/sound';
import {
  CantinaPazaakGame,
  DiplomacyDejarikGame,
  SabaccGame,
  TradeArbitrageGame,
} from './minigames/CardAndTradeGames';
import {
  LaserVaultHeistGame,
  LightsaberDuelGame,
  QuickdrawDuelGame,
  StarfighterLockGame,
  TacticalSkirmishGame,
  TurretDefenseGame,
} from './minigames/CombatAndStealthGames';
import {
  CargoSmuggleGame,
  HoloDecryptGame,
  HyperdriveCalibGame,
  PodraceBoostGame,
  SlicerOverrideGame,
  SmugglerRunGame,
} from './minigames/FlightAndTechGames';
import {
  BactaSurgeryGame,
  BeskarForgingGame,
  ForceTelekinesisGame,
  KyberResonanceGame,
} from './minigames/ForceAndCraftGames';
import {
  AstromechCircuitGame,
  BountyTrackingGame,
  HolocronAlchemyGame,
  ShieldFrequencyDefenseGame,
  TractorEscapeGame,
} from './minigames/ExpandedGames';
import {
  CarboniteCalibrationGame,
  HyperwaveInterceptGame,
  ImperialCodeCylinderGame,
  TrenchTorpedoRunGame,
} from './minigames/FinalExpansionGames';

export interface ActiveMinigameConfig {
  mode: 'fun' | 'job' | 'crime' | 'escape';
  id: string;
  type: MinigameType;
  title: string;
  subtitle: string;
}

interface MinigameModalProps {
  config: ActiveMinigameConfig;
  eraId?: string;
  factionId?: string;
  bestScore?: number;
  onComplete: (result: { won: boolean; score: number }) => void;
  onCancel: () => void;
}

const CONTROL_HINTS: Record<MinigameType, string> = {
  sabacc: 'Kessel Sabacc: Match Sand & Blood cards (1-1 Prime or Sylops) · Play Shift Tokens · Peek Rival Cheat',
  cantina_pazaak: 'Keys [1–4] Side Card · [F] Flip ± Sign · [E] End Turn · [S] Stand',
  quickdraw_duel: 'Drag aim to rival on !! DRAW !! (or tap FIRE / [Space]) · Quick Play ready',
  turret_defense: 'Drag across starfield to sweep & auto-fire, or tap targets · [R] Vent Coolant',
  beskar_forging: 'Hold [W] Stoke into temper band · [Q] Oil Quench · [Space] Strike Anvil',
  smuggler_run: 'Steer 4 lanes with [A/D], [Arrows], or [1–4] · Grab gold Coaxium cells',
  starfighter_lock: 'Drag targeting reticle onto hostile fighter for Proton Lock, or tap to fire lasers',
  slicer_override: 'Memorize 6-node hex trace · Press [1–6] · [P] Icebreaker Replay',
  lightsaber_duel: 'Swipe blade on Canvas (↑ Soresu · → Makashi · ↘ Djem So · ← Force Break) or tap stance',
  hyperdrive_calib: 'Press [Space] in the green band (or gold center for Critical Lock)',
  diplomacy_senate: 'Keys [1] Flank · [2] Coalition · [3] Floor Pressure · [4] HoloNet Audit',
  podrace_boost: 'Steer [A/D/Arrows] · Hold [Space] or BOOST · Hit cyan COOL+BOOST gates',
  bacta_surgery: 'Select tool [Q] Gel · [W] Suture · [E] Defib · Tap trauma nodes [1–6]',
  cargo_smuggle: 'Press [R] to rotate polyomino crate · Pack onto 2×BAY shielded tiles',
  holo_decrypt: 'Select ring [1–3] and rotate [A/D] or [-45°/+45°] (Inner nudges Middle)',
  force_telekinesis: 'Center monolith in 2D vortex with [WASD/Arrows] · [Space] Force Anchor',
  tactical_skirmish: 'XCOM 2 Squad Grid: Tap Blue/Gold tiles to move · Tap enemies to Fire · Use Overwatch & Thermals',
  laser_vault_heist: 'Move [WASD/Arrows] or tap floor · [Space] EMP Cloak · Grab 3 Cores & Exit',
  trade_arbitrage: 'Keys [Q/W] Buy/Sell Coaxium · [A/S] Buy/Sell Bacta · [Space] Next Tick',
  kyber_resonance: 'Tune Frequency [A/D] & Amplitude [W/S] · [Space] Harmonic Focus Pulse',
  tractor_escape: 'Tap ahead to Boost · Tap Ship to Vent · Tap glowing Capital Emitters to Ion Overload',
  astromech_circuit: 'Tap any conduit tile to rotate 90° and link Intake to Hyperdrive Relay',
  bounty_tracking: 'Drag/Tap Holo-Radar sectors to Probe · Toggle Capture Mode & intercept target',
  shield_frequency_defense: 'Drag ring to rotate Shield Arc · Tap incoming bolt to Deflect · Tap Core to Surge',
  holocron_alchemy: 'Tap or press [1–9] to pulse lattice nodes · [Space] Cross / Single Focus',
  trench_torpedo_run: 'Drag/Tap trench lanes · Swipe ↑ to Boost or fire Proton Torpedoes at Lock',
  hyperwave_intercept: 'Tap Band or press [1–3] Intercept · [J] Chaff Jammer · [Space] Go Dark',
  imperial_code_cylinder: 'Tap slots or press [1–6] Aurebesh Glyph · [Enter] Transmit Probe',
  carbonite_calibration: 'Valve combos [Q/W/A/S] — hold BOTH Temp & Pressure in 38–62% for 4 cycles',
};

export const MinigameModal: React.FC<MinigameModalProps> = ({
  config,
  eraId,
  factionId,
  bestScore,
  onComplete,
  onCancel,
}) => {
  const [muted, setMuted] = useState(() => isSoundMuted());
  const lore = useMemo(() => getEraCombatLore(eraId, factionId), [eraId, factionId]);

  useEffect(() => {
    setMuted(isSoundMuted());
    return subscribeSoundMute(setMuted);
  }, []);

  const iconMap: Record<MinigameType, React.ReactNode> = {
    sabacc: <Sparkles className="w-5 h-5 text-[#E0A43E]" />,
    cantina_pazaak: <Sparkles className="w-5 h-5 text-[#38BDF8]" />,
    quickdraw_duel: <Target className="w-5 h-5 text-[#F07171]" />,
    turret_defense: <Crosshair className="w-5 h-5 text-[#4EBA87]" />,
    beskar_forging: <Hammer className="w-5 h-5 text-[#FB923C]" />,
    smuggler_run: <Zap className="w-5 h-5 text-[#4EBA87]" />,
    starfighter_lock: <Crosshair className="w-5 h-5 text-[#E0A43E]" />,
    slicer_override: <Cpu className="w-5 h-5 text-[#4EA8DE]" />,
    lightsaber_duel: <Swords className="w-5 h-5 text-[#F4A6A6]" />,
    hyperdrive_calib: <Shield className="w-5 h-5 text-[#4EBA87]" />,
    diplomacy_senate: <Sparkles className="w-5 h-5 text-[#4EA8DE]" />,
    podrace_boost: <Gauge className="w-5 h-5 text-[#FB923C]" />,
    bacta_surgery: <Activity className="w-5 h-5 text-[#4EBA87]" />,
    cargo_smuggle: <Box className="w-5 h-5 text-[#E0A43E]" />,
    holo_decrypt: <KeyRound className="w-5 h-5 text-[#4EA8DE]" />,
    force_telekinesis: <Orbit className="w-5 h-5 text-[#38BDF8]" />,
    tactical_skirmish: <Crosshair className="w-5 h-5 text-[#F07171]" />,
    laser_vault_heist: <Lock className="w-5 h-5 text-[#38BDF8]" />,
    trade_arbitrage: <TrendingUp className="w-5 h-5 text-[#4EBA87]" />,
    kyber_resonance: <Radio className="w-5 h-5 text-[#38BDF8]" />,
    tractor_escape: <Zap className="w-5 h-5 text-[#C084FC]" />,
    astromech_circuit: <Cpu className="w-5 h-5 text-[#38BDF8]" />,
    bounty_tracking: <Crosshair className="w-5 h-5 text-[#E0A43E]" />,
    shield_frequency_defense: <Shield className="w-5 h-5 text-[#38BDF8]" />,
    holocron_alchemy: <Sparkles className="w-5 h-5 text-[#38BDF8]" />,
    trench_torpedo_run: <Target className="w-5 h-5 text-[#4EBA87]" />,
    hyperwave_intercept: <Radio className="w-5 h-5 text-[#E0A43E]" />,
    imperial_code_cylinder: <KeyRound className="w-5 h-5 text-[#38BDF8]" />,
    carbonite_calibration: <Gauge className="w-5 h-5 text-[#93C5FD]" />,
  };

  const toggleMute = () => {
    const next = !isSoundMuted();
    setSoundMuted(next);
    if (!next) {
      playDatapadTone('nav');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="minigame-modal-title"
      className="fixed inset-0 z-50 pt-safe-top flex flex-col bg-[#05080F] text-[#E6EDF5] h-[100dvh] w-full overflow-hidden"
    >
      <div className="w-full max-w-5xl mx-auto h-full flex flex-col bg-[#0B111B] sm:border-x sm:border-[#1E2C3E] overflow-hidden">
        {/* Compact Full-Viewport Arena Top Bar */}
        <header className="shrink-0 flex items-center justify-between gap-2 border-b border-[#1E2937] bg-[#0E1623] px-3.5 py-2.5 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="shrink-0">
              {iconMap[config.type] ?? <Flame className="w-5 h-5 text-[#E0A43E]" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 font-mono-tabular text-[10px] uppercase tracking-wider text-[#E0A43E]">
                <span>{lore.eraLabel}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {config.mode === 'job'
                    ? 'Duty Op'
                    : config.mode === 'crime'
                      ? 'Underworld Heist'
                      : config.mode === 'escape'
                        ? 'Breakout'
                        : 'Holo-Arena'}
                </span>
                {typeof bestScore === 'number' && bestScore > 0 && (
                  <span className="text-[#4EBA87]">· Best {bestScore}</span>
                )}
              </div>
              <h2
                id="minigame-modal-title"
                className="font-display text-base sm:text-lg font-bold tracking-wide text-white leading-tight truncate"
              >
                {config.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              aria-label={muted ? 'Unmute minigame audio' : 'Mute minigame audio'}
              onClick={toggleMute}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#19222E] hover:text-white"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              aria-label="Abort minigame"
              onClick={onCancel}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#19222E] hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Scrollable Full-Screen Game Theater */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y px-3.5 py-3.5 sm:px-6 sm:py-4">
          <div className="max-w-3xl mx-auto space-y-3">
            <p className="text-xs text-[#94A3B8]">{config.subtitle}</p>

            {config.type === 'sabacc' && (
              <SabaccGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'cantina_pazaak' && (
              <CantinaPazaakGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'quickdraw_duel' && (
              <QuickdrawDuelGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'turret_defense' && (
              <TurretDefenseGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'beskar_forging' && (
              <BeskarForgingGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'smuggler_run' && (
              <SmugglerRunGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'starfighter_lock' && (
              <StarfighterLockGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'slicer_override' && (
              <SlicerOverrideGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'lightsaber_duel' && (
              <LightsaberDuelGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'hyperdrive_calib' && (
              <HyperdriveCalibGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'diplomacy_senate' && (
              <DiplomacyDejarikGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'podrace_boost' && (
              <PodraceBoostGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'bacta_surgery' && (
              <BactaSurgeryGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'cargo_smuggle' && (
              <CargoSmuggleGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'holo_decrypt' && (
              <HoloDecryptGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'force_telekinesis' && (
              <ForceTelekinesisGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'tactical_skirmish' && (
              <TacticalSkirmishGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'laser_vault_heist' && (
              <LaserVaultHeistGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'trade_arbitrage' && (
              <TradeArbitrageGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'kyber_resonance' && (
              <KyberResonanceGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'tractor_escape' && (
              <TractorEscapeGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'astromech_circuit' && (
              <AstromechCircuitGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'bounty_tracking' && (
              <BountyTrackingGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'shield_frequency_defense' && (
              <ShieldFrequencyDefenseGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'holocron_alchemy' && (
              <HolocronAlchemyGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'trench_torpedo_run' && (
              <TrenchTorpedoRunGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'hyperwave_intercept' && (
              <HyperwaveInterceptGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'imperial_code_cylinder' && (
              <ImperialCodeCylinderGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
            {config.type === 'carbonite_calibration' && (
              <CarboniteCalibrationGame lore={lore} onFinish={(won, score) => onComplete({ won, score })} />
            )}
          </div>
        </div>

        {/* Compact Bottom Control Bar */}
        <footer className="shrink-0 border-t border-[#1E2937] bg-[#0D1420] px-3.5 py-2 text-[11px] font-mono-tabular text-[#7B8BA0] text-center">
          {CONTROL_HINTS[config.type]} · Score 90+ unlocks Mastery Bonus
        </footer>
      </div>
    </div>
  );
};
