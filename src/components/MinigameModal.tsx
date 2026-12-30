import { getScenarioBriefing, SCENARIO_TYPES, type MinigameScenario } from '../engine/minigameScenarios';
import { arcadeArt } from '../engine/experienceArt';
import { arcade, runGate, wings } from '../engine/arcade';
import './minigames/arena.css';
import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Box,
  Cpu,
  Crosshair,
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
import type { CharacterState, MinigameType } from '../engine/types';
import { getEraCombatLore } from '../engine/eraLoreProfile';
import {
  estimateMinigameAutoResolve,
  executeMinigameAutoResolve,
  type TacticalApproachId,
} from '../engine/tacticalAutoResolve';
import {
  isSoundMuted,
  playDatapadTone,
  setSoundMuted,
  subscribeSoundMute,
} from '../engine/sound';
import { preloadAllBackdrops } from './minigames/canvasArt';

const ProfessionalNegotiationGame = lazy(() =>
  import('./minigames/ProfessionalNegotiationGame').then((m) => ({
    default: m.ProfessionalNegotiationGame,
  }))
);
const CantinaPazaakGame = lazy(() =>
  import('./minigames/CardAndTradeGames').then((m) => ({ default: m.CantinaPazaakGame }))
);
const DiplomacyDejarikGame = lazy(() =>
  import('./minigames/CardAndTradeGames').then((m) => ({ default: m.DiplomacyDejarikGame }))
);
const SabaccGame = lazy(() =>
  import('./minigames/CardAndTradeGames').then((m) => ({ default: m.SabaccGame }))
);
const TradeArbitrageGame = lazy(() =>
  import('./minigames/CardAndTradeGames').then((m) => ({ default: m.TradeArbitrageGame }))
);
const LaserVaultHeistGame = lazy(() =>
  import('./minigames/CombatAndStealthGames').then((m) => ({ default: m.LaserVaultHeistGame }))
);
const LightsaberDuelGame = lazy(() =>
  import('./minigames/CombatAndStealthGames').then((m) => ({ default: m.LightsaberDuelGame }))
);
const QuickdrawDuelGame = lazy(() =>
  import('./minigames/CombatAndStealthGames').then((m) => ({ default: m.QuickdrawDuelGame }))
);
const StarfighterLockGame = lazy(() =>
  import('./minigames/CombatAndStealthGames').then((m) => ({ default: m.StarfighterLockGame }))
);
const TacticalSkirmishGame = lazy(() =>
  import('./minigames/CombatAndStealthGames').then((m) => ({ default: m.TacticalSkirmishGame }))
);
const TurretDefenseGame = lazy(() =>
  import('./minigames/CombatAndStealthGames').then((m) => ({ default: m.TurretDefenseGame }))
);
const CargoSmuggleGame = lazy(() =>
  import('./minigames/FlightAndTechGames').then((m) => ({ default: m.CargoSmuggleGame }))
);
const HoloDecryptGame = lazy(() =>
  import('./minigames/FlightAndTechGames').then((m) => ({ default: m.HoloDecryptGame }))
);
const HyperdriveCalibGame = lazy(() =>
  import('./minigames/FlightAndTechGames').then((m) => ({ default: m.HyperdriveCalibGame }))
);
const PodraceBoostGame = lazy(() =>
  import('./minigames/FlightAndTechGames').then((m) => ({ default: m.PodraceBoostGame }))
);
const SlicerOverrideGame = lazy(() =>
  import('./minigames/FlightAndTechGames').then((m) => ({ default: m.SlicerOverrideGame }))
);
const SmugglerRunGame = lazy(() =>
  import('./minigames/FlightAndTechGames').then((m) => ({ default: m.SmugglerRunGame }))
);
const BactaSurgeryGame = lazy(() =>
  import('./minigames/ForceAndCraftGames').then((m) => ({ default: m.BactaSurgeryGame }))
);
const BeskarForgingGame = lazy(() =>
  import('./minigames/ForceAndCraftGames').then((m) => ({ default: m.BeskarForgingGame }))
);
const ForceTelekinesisGame = lazy(() =>
  import('./minigames/ForceAndCraftGames').then((m) => ({ default: m.ForceTelekinesisGame }))
);
const KyberResonanceGame = lazy(() =>
  import('./minigames/ForceAndCraftGames').then((m) => ({ default: m.KyberResonanceGame }))
);
const AstromechCircuitGame = lazy(() =>
  import('./minigames/ExpandedGames').then((m) => ({ default: m.AstromechCircuitGame }))
);
const BountyTrackingGame = lazy(() =>
  import('./minigames/ExpandedGames').then((m) => ({ default: m.BountyTrackingGame }))
);
const HolocronAlchemyGame = lazy(() =>
  import('./minigames/ExpandedGames').then((m) => ({ default: m.HolocronAlchemyGame }))
);
const ShieldFrequencyDefenseGame = lazy(() =>
  import('./minigames/ExpandedGames').then((m) => ({ default: m.ShieldFrequencyDefenseGame }))
);
const TractorEscapeGame = lazy(() =>
  import('./minigames/ExpandedGames').then((m) => ({ default: m.TractorEscapeGame }))
);
const CarboniteCalibrationGame = lazy(() =>
  import('./minigames/FinalExpansionGames').then((m) => ({ default: m.CarboniteCalibrationGame }))
);
const HyperwaveInterceptGame = lazy(() =>
  import('./minigames/FinalExpansionGames').then((m) => ({ default: m.HyperwaveInterceptGame }))
);
const ImperialCodeCylinderGame = lazy(() =>
  import('./minigames/FinalExpansionGames').then((m) => ({ default: m.ImperialCodeCylinderGame }))
);
const TrenchTorpedoRunGame = lazy(() =>
  import('./minigames/FinalExpansionGames').then((m) => ({ default: m.TrenchTorpedoRunGame }))
);

export interface ActiveMinigameConfig {
  launch?: import('../engine/types').MinigameLaunchToken;
  mode: 'fun' | 'job' | 'crime' | 'escape';
  id: string;
  type: MinigameType;
  title: string;
  subtitle: string;
  scenario?: MinigameScenario;
}

interface MinigameModalProps {
  config: ActiveMinigameConfig;
  characterState?: CharacterState;
  eraId?: string;
  factionId?: string;
  bestScore?: number;
  practice?: boolean;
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
  tactical_skirmish: 'Squad grid · Tap Blue/Gold tiles to move · Tap enemies to Fire · Use Overwatch & Thermals',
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

const games = {
  sabacc: SabaccGame,
  cantina_pazaak: CantinaPazaakGame,
  quickdraw_duel: QuickdrawDuelGame,
  turret_defense: TurretDefenseGame,
  beskar_forging: BeskarForgingGame,
  smuggler_run: SmugglerRunGame,
  starfighter_lock: StarfighterLockGame,
  slicer_override: SlicerOverrideGame,
  lightsaber_duel: LightsaberDuelGame,
  hyperdrive_calib: HyperdriveCalibGame,
  diplomacy_senate: DiplomacyDejarikGame,
  podrace_boost: PodraceBoostGame,
  bacta_surgery: BactaSurgeryGame,
  cargo_smuggle: CargoSmuggleGame,
  holo_decrypt: HoloDecryptGame,
  force_telekinesis: ForceTelekinesisGame,
  tactical_skirmish: TacticalSkirmishGame,
  laser_vault_heist: LaserVaultHeistGame,
  trade_arbitrage: TradeArbitrageGame,
  kyber_resonance: KyberResonanceGame,
  tractor_escape: TractorEscapeGame,
  astromech_circuit: AstromechCircuitGame,
  bounty_tracking: BountyTrackingGame,
  shield_frequency_defense: ShieldFrequencyDefenseGame,
  holocron_alchemy: HolocronAlchemyGame,
  trench_torpedo_run: TrenchTorpedoRunGame,
  hyperwave_intercept: HyperwaveInterceptGame,
  imperial_code_cylinder: ImperialCodeCylinderGame,
  carbonite_calibration: CarboniteCalibrationGame,
} satisfies Record<MinigameType, React.ComponentType<{
  lore?: ReturnType<typeof getEraCombatLore>;
  scenario?: MinigameScenario;
  onFinish: (won: boolean, score: number) => void;
}>>;

export const MinigameModal: React.FC<MinigameModalProps> = (props) => (
  <Arena key={props.config.mode + '/' + props.config.id + '/' + props.config.type + '/' + (props.config.launch?.owner??'practice') + '/' + (props.config.launch?.year??'') + '/' + (props.config.launch?.nonce??'')} {...props} />
);

const Arena: React.FC<MinigameModalProps> = ({
  config,
  characterState,
  eraId,
  factionId,
  bestScore,
  practice,
  onComplete,
  onCancel,
}) => {
  const scenario = config.mode === 'job' && config.scenario && SCENARIO_TYPES[config.scenario.kind] === config.type ? config.scenario : undefined;
  const Game: React.ComponentType<{ lore?: ReturnType<typeof getEraCombatLore>; scenario?: MinigameScenario; onFinish: (won:boolean, score:number)=>void }> = scenario?.kind === 'professional_negotiation' ? ProfessionalNegotiationGame : games[config.type];
  const guide = arcade[config.type];
  const scenarioGuide = scenario && getScenarioBriefing(scenario);
  const gate = useRef(runGate());
  const latest = useRef({ onComplete, onCancel });
  useLayoutEffect(() => { latest.current = { onComplete, onCancel }; });
  const finish = useCallback((won: boolean, score: number) => {
    if (gate.current()) latest.current.onComplete({ won, score });
  }, []);
  const leave = useCallback(() => {
    if (gate.current()) latest.current.onCancel();
  }, []);
  useLayoutEffect(() => {
    gate.current = runGate();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        leave();
      }
    };
    window.addEventListener('keydown', key, true);
    return () => {
      gate.current();
      window.removeEventListener('keydown', key, true);
    };
  }, [leave]);

  const [muted, setMuted] = useState(() => isSoundMuted());
  const [autoResolveOpen, setAutoResolveOpen] = useState(false);
  const [selectedApproach, setSelectedApproach] = useState<TacticalApproachId>('calculated');
  const lore = useMemo(() => getEraCombatLore(eraId, factionId), [eraId, factionId]);
  const autoResolveEstimate = useMemo(
    () =>
      practice
        ? null
        : estimateMinigameAutoResolve(characterState, {
            mode: config.mode,
            type: config.type,
            title: config.title,
            subtitle: config.subtitle,
          }),
    [practice, characterState, config.mode, config.type, config.title, config.subtitle]
  );

  const handleCommitAutoResolve = () => {
    const res = executeMinigameAutoResolve(
      characterState,
      {
        mode: config.mode,
        type: config.type,
        title: config.title,
        subtitle: config.subtitle,
      },
      selectedApproach
    );
    playDatapadTone(res.won ? 'confirm' : 'alert');
    finish(res.won, res.score);
  };

  useEffect(() => {
    preloadAllBackdrops();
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
      data-testid="arena"
      data-game={config.type}
      data-scenario={scenario?.kind}
      style={{ '--signal': wings[guide.wing][1] } as React.CSSProperties}
      role="dialog"
      aria-modal="true"
      aria-labelledby="minigame-modal-title"
      className="gc-arena fixed inset-0 z-50 pt-safe-top flex flex-col bg-[#05080F] text-[#E6EDF5] h-[100dvh] w-full overflow-hidden"
    >
      <div className="w-full max-w-5xl mx-auto h-full flex flex-col bg-[#0B111B] sm:border-x sm:border-[#1E2C3E] overflow-hidden">
        {/* Compact Full-Viewport Arena Top Bar */}
        <header className="shrink-0 flex items-center justify-between gap-2 border-b border-[#1E2937] bg-[#0E1623] px-3.5 py-2.5 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="shrink-0 relative">
              <img className="gc-arena-art" src={arcadeArt(config.type)} alt="" />
              <span className="gc-arena-art-icon">{iconMap[config.type]}</span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 font-mono-tabular text-[10px] uppercase tracking-wider text-[#E0A43E]">
                <span>{practice ? "Practice" : lore.eraLabel}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {practice ? wings[guide.wing][0] : config.mode === 'job'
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
                className="font-display text-base sm:text-lg font-bold tracking-wide text-white leading-tight break-words"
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
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#19222E] hover:text-white"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              aria-label="Abort minigame"
              onClick={leave} data-testid="arena-exit"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#19222E] hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-3 py-3 sm:px-6 sm:py-4">
          <div className="max-w-3xl mx-auto space-y-3">
            <div className="gc-objective">
              <strong>{scenarioGuide?.goal ?? guide.goal}</strong>
              <p>{scenarioGuide?.touch ?? guide.touch}</p>
              {!practice && config.mode !== 'fun' && config.mode !== 'escape' && <p>{config.subtitle}</p>}
            </div>
            {autoResolveEstimate && (
              <section
                data-testid="minigame-story-stakes"
                aria-label="Story stakes and tactical auto-resolve"
                className="rounded-xl border border-white/[0.12] bg-[#0E1624] px-3.5 py-2.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="font-mono-tabular text-[11px] text-[#E2A138]">
                      STORY STAKES · {autoResolveEstimate.primaryStatLabel} {autoResolveEstimate.primaryStatValue}
                    </div>
                    <p className="text-xs text-[#E2EAF4] leading-snug">
                      {autoResolveEstimate.storyStakeLine}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="minigame-auto-resolve-toggle"
                    aria-expanded={autoResolveOpen}
                    onClick={() => {
                      playDatapadTone('nav');
                      setAutoResolveOpen((v) => !v);
                    }}
                    className="min-h-[42px] px-3.5 rounded-lg border border-[#E0A43E]/55 bg-[#1B150B] hover:border-[#FCD34D] text-xs font-bold text-[#FDE68A] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{autoResolveOpen ? 'Hide Auto-Resolve' : 'Tactical Auto-Resolve'}</span>
                  </button>
                </div>

                {autoResolveOpen && (
                  <div
                    data-testid="minigame-auto-resolve-panel"
                    className="border-t border-white/[0.08] pt-2.5 space-y-2.5"
                  >
                    <p className="text-[11px] text-[#94A3B8]">
                      {autoResolveEstimate.consequenceNote} Prefer to decide tactically by your stats instead of arcade reflexes?
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {autoResolveEstimate.approaches.map((opt) => {
                        const picked = selectedApproach === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`auto-resolve-approach-${opt.id}`}
                            aria-pressed={picked}
                            onClick={() => {
                              playDatapadTone('nav');
                              setSelectedApproach(opt.id);
                            }}
                            className={`min-h-[64px] rounded-lg border p-2.5 text-left transition-colors space-y-1 ${
                              picked
                                ? 'border-[#E0A43E] bg-[#1E170B] text-white'
                                : 'border-white/[0.1] bg-[#0A101B] text-[#CBD5E1] hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 text-xs font-bold">
                              <span>{opt.label}</span>
                              <span className="font-mono-tabular text-[#4EBA87]">
                                {opt.winChancePct}% win
                              </span>
                            </div>
                            <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                              {opt.riskTag} · Win {opt.projectedWinScore[0]}–{opt.projectedWinScore[1]} pts
                            </div>
                            <p className="text-[11px] text-[#A3B2C5] leading-snug">{opt.summary}</p>
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        data-testid="auto-resolve-commit-btn"
                        onClick={handleCommitAutoResolve}
                        className="min-h-[44px] px-4 rounded-lg bg-[#D98A2B] hover:bg-[#EBBA61] text-[#090B0E] text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Resolve Encounter ({autoResolveEstimate.approaches.find((a) => a.id === selectedApproach)?.winChancePct}% win)</span>
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}
            <div className="gc-playfield">
              <Suspense
                fallback={
                  <div className="rounded-xl border border-white/10 bg-[#0B121E] p-8 text-center text-xs font-mono-tabular text-[#94A3B8]">
                    Loading arena module...
                  </div>
                }
              >
                <Game lore={lore} scenario={scenario} onFinish={finish} />
              </Suspense>
            </div>
            <p className="text-center text-xs text-slate-300 pb-2">{scenarioGuide?.controls ?? CONTROL_HINTS[config.type]}</p>
          </div>
        </div>
        <footer className="gc-arena-note">
          {practice ? 'Practice only · No costs or rewards' : 'Win with 90+ points for mastery'}
        </footer>
      </div>
    </div>
  );
};
