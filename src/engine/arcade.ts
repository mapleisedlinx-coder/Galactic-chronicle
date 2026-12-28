import type { MinigameType } from './types';

export const wings = {
  flight: ['Flight & tech', '#78dafc'],
  combat: ['Combat & stealth', '#ff9385'],
  table: ['Cards & trade', '#ffca71'],
  craft: ['Force & craft', '#c5a6ff'],
  field: ['Tracking & engineering', '#72e8b6'],
  deep: ['Advanced missions', '#a8beff'],
} as const;

export type Wing = keyof typeof wings;
interface Briefing { wing: Wing; title: string; goal: string; touch: string }
function brief(wing: Wing, title: string, goal: string, touch: string): Briefing {
  return { wing, title, goal, touch };
}

export const arcade: Record<MinigameType, Briefing> = {
  smuggler_run: brief('flight', 'Blockade Run', 'Slip through nine gates with a shield left.', 'Slide across the lanes. Collect gold cells when the route is clear.'),
  podrace_boost: brief('flight', 'Canyon Circuit', 'Finish intact. Beat the rival for a bonus.', 'Slide to steer. Hold boost on open ground and cool off in cyan gates.'),
  hyperdrive_calib: brief('flight', 'Hyperdrive', 'Land three of four locks in the green band.', 'Tap Lock as the needle crosses gold for a critical hit.'),
  slicer_override: brief('flight', 'Relay Override', 'Repeat a three-node then four-node light sequence using six nodes.', 'Watch the flashes, then tap the nodes. Save your replay for the longer pattern.'),
  holo_decrypt: brief('flight', 'Holo Rings', 'Align the three rings before time runs out.', 'Select a ring and turn it. Set the inner ring first because it nudges the middle one.'),
  cargo_smuggle: brief('flight', 'Hidden Cargo', 'Fill 14 cells for early victory, or at least 12 cells by nine moves.', 'Rotate the crate, then tap its anchor tile. Cover shielded bays for a bonus.'),

  turret_defense: brief('combat', 'Turret Watch', 'Bring down 12 attackers before the hull breaks.', 'Drag to sweep fire. Vent between waves to keep the guns cool.'),
  starfighter_lock: brief('combat', 'Fighter Lock', 'Destroy seven ships before time runs out.', 'Tap a target to shoot or track it with your finger to charge a torpedo.'),
  quickdraw_duel: brief('combat', 'Quickdraw', 'Win two bouts. Ignore the feint.', 'Wait for DRAW, then tap Fire or drag from the holster to your rival.'),
  lightsaber_duel: brief('combat', 'Blade Duel', 'Finish with more vitality than your opponent.', 'Read the attack, then swipe on the arena or choose a stance.'),
  tactical_skirmish: brief('combat', 'Squad Tactics', 'Defeat the opposing squad.', 'Select a unit and tap a marked tile or enemy. Save an action for overwatch.'),
  laser_vault_heist: brief('combat', 'Laser Vault', 'Steal three cores and reach the exit.', 'Tap the floor to move. Use the cloak to cross a laser sweep.'),

  sabacc: brief('table', 'Kessel Sabacc', 'Make the strongest pair at showdown.', 'Match your two values. A pair of ones beats a pair of twos.'),
  cantina_pazaak: brief('table', 'Cantina Pazaak', 'Win two sets without going over 20.', 'Tap a side card to adjust your total. Stand to pass play to the dealer.'),
  diplomacy_senate: brief('table', 'Senate Floor', 'Keep your composure and win three rounds or reach 55% leverage.', 'Read the debate and pick a tactic. Watch your composure before taking a risk.'),
  trade_arbitrage: brief('table', 'Exchange', 'Reach the target net worth by market close.', 'Read the news, trade goods, then advance the market one tick.'),

  beskar_forging: brief('craft', 'The Forge', 'Shape the plate without breaking it.', 'Hold Stoke to heat the metal. Strike in the temper band and quench if too hot.'),
  bacta_surgery: brief('craft', 'Field Surgery', 'Stabilize six trauma sites before the patient crashes.', 'Choose a tool, then tap a matching trauma site.'),
  force_telekinesis: brief('craft', 'Still Point', 'Keep the monolith centered until fully attuned.', 'Use short nudges to counter drift. Anchor when the stone enters the ring.'),
  kyber_resonance: brief('craft', 'Crystal Resonance', 'Bring the two waveforms into harmony.', 'Match the spacing first, then the height. Pulse when the waves overlap.'),

  tractor_escape: brief('field', 'Tractor Escape', 'Break the tractor hold and fly clear.', 'Tap ahead to boost, your ship to vent or an emitter to overload it.'),
  astromech_circuit: brief('field', 'Power Relay', 'Connect the intake to the output.', 'Tap a conduit to rotate it a quarter turn. Link boosters for extra points.'),
  bounty_tracking: brief('field', 'Bounty Trail', 'Capture the target in two attempts or fewer.', 'Probe the radar to narrow the search. Switch to capture before tapping the suspect.'),
  shield_frequency_defense: brief('field', 'Shield Array', 'Keep the hull intact through the final salvo.', 'Match the incoming quadrant and harmonic frequency before deflecting; tap the core to surge.'),
  holocron_alchemy: brief('field', 'Crystal Lattice', 'Light all nine crystals before stability fails.', 'Toggle between cross and single pulses, then tap a node.'),

  trench_torpedo_run: brief('deep', 'Trench Run', 'Line up a torpedo strike on the target.', 'Follow the marked lane and build lock; fire when the lock and trench progress meet the indicated thresholds.'),
  hyperwave_intercept: brief('deep', 'Hyperwave', 'Collect enough packets without being traced.', 'Tap a band to intercept. Go dark to lower your trace risk.'),
  imperial_code_cylinder: brief('deep', 'Glyph Cylinder', 'Match the hidden four-glyph sequence.', 'Tap a slot and choose a glyph. Send the row and compare the clues.'),
  carbonite_calibration: brief('deep', 'Cold Storage', 'Keep both gauges between 38 and 62 for four cycles.', 'Tap a valve to adjust both readings. Follow the heat and pressure cues.'),
};

export const gameIds = Object.keys(arcade) as MinigameType[];
export type Result = { won: boolean; score: number };
export type Records = Partial<Record<MinigameType, Result>>;

// A win always beats a loss, including high-scoring near misses.
export function recordRun(records: Records, id: MinigameType, run: Result): Records {
  const prior = records[id];
  if (prior && (prior.won === run.won ? prior.score >= run.score : prior.won)) return records;
  return { ...records, [id]: run };
}

export function laneAt(x: number, width: number, count: number) {
  return Math.max(0, Math.min(count - 1, Math.floor(count * x / Math.max(width, 1))));
}

// A delayed animation can call finish after an exit, a remount or a second hit.
export function runGate() {
  let open = true;
  return () => {
    if (!open) return false;
    open = false;
    return true;
  };
}
