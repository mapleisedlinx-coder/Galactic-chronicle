import type { MinigameType } from './model/timeline';

/** Context is part of the canonical duty definition; launchers do not invent it. */
export type MinigameScenarioKind =
  | 'legal_cargo' | 'equipment_calibration' | 'power_circuit'
  | 'authorized_sequence' | 'record_decrypt' | 'radar_search'
  | 'signal_reception' | 'chamber_calibration' | 'authorized_cipher'
  | 'professional_negotiation' | 'market_trade' | 'clinical_triage';

export interface MinigameScenario {
  kind: MinigameScenarioKind;
  label: string;
  subject: string;
  specialty: string;
  goods?: readonly [string, string];
}

export const SCENARIO_TYPES: Record<MinigameScenarioKind, MinigameType> = {
  legal_cargo:'cargo_smuggle', equipment_calibration:'hyperdrive_calib',
  power_circuit:'astromech_circuit', authorized_sequence:'slicer_override',
  record_decrypt:'holo_decrypt', radar_search:'bounty_tracking',
  signal_reception:'hyperwave_intercept', chamber_calibration:'carbonite_calibration',
  authorized_cipher:'imperial_code_cylinder', professional_negotiation:'diplomacy_senate',
  market_trade:'trade_arbitrage', clinical_triage:'bacta_surgery',
};

const privateWork = new Set(['smuggling','syndicate','bounty']);
const officialIntercept = new Set(['recon','intelligence','navy','pilot','infantry']);
const publicChamber = new Set(['diplomacy','governance']);
const spaceDrive = new Set(['navy','pilot','logistics','salvage']);
const marketGoods: Record<string, readonly [string,string]> = {
  racing:['Engine cells','Race components'], logistics:['Coaxium','Bacta'],
  forging:['Alloy stock','Machined components'], agriculture:['Grain','Hydroponic produce'],
  salvage:['Recovered alloys','Salvage parts'], media:['Holo equipment','Broadcast supplies'],
  hospitality:['Food crates','Beverage stock'], finance:['Coaxium','Bacta'],
  trade:['Coaxium','Bacta'], smuggling:['Coaxium','Bacta'], syndicate:['Coaxium','Bacta'],
  service:['Equipment stock','Service supplies'],
};
const make = (kind: MinigameScenarioKind, label: string, subject: string, specialty: string): MinigameScenario => ({kind,label,subject,specialty});
export function getDutyMinigameScenario(type: MinigameType, specialty: string, roleGoal: string): MinigameScenario | undefined {
  switch (type) {
    case 'bacta_surgery': return make('clinical_triage',roleGoal,'clinic trauma simulation',specialty);
    case 'cargo_smuggle':
      return privateWork.has(specialty) && !/lawful/i.test(roleGoal) ? undefined : make('legal_cargo', roleGoal, roleGoal, specialty);
    case 'hyperdrive_calib':
      return spaceDrive.has(specialty) ? undefined : make('equipment_calibration', roleGoal, roleGoal.replace(/ calibration$/i,''), specialty);
    case 'astromech_circuit':
      return make('power_circuit', roleGoal, roleGoal.replace(/ (circuit|routing|repair|power relay|power test)$/i,''), specialty);
    case 'slicer_override':
      return make('authorized_sequence', roleGoal, roleGoal, specialty);
    case 'holo_decrypt':
      return make('record_decrypt', roleGoal, roleGoal, specialty);
    case 'bounty_tracking':
      return specialty === 'bounty' ? undefined : make('radar_search', roleGoal, roleGoal.replace(/ (radar search|radar triangulation)$/i,''), specialty);
    case 'hyperwave_intercept':
      return (officialIntercept.has(specialty) || privateWork.has(specialty)) && !/packet reception/i.test(roleGoal) ? undefined : make('signal_reception', roleGoal, roleGoal, specialty);
    case 'carbonite_calibration':
      return specialty === 'bounty' ? undefined : make('chamber_calibration', roleGoal, roleGoal.replace(/ (chamber calibration|temperature and pressure calibration)$/i,''), specialty);
    case 'imperial_code_cylinder':
      return specialty === 'intelligence' ? undefined : make('authorized_cipher', roleGoal, roleGoal, specialty);
    case 'diplomacy_senate':
      return publicChamber.has(specialty) ? undefined : make('professional_negotiation', roleGoal, roleGoal, specialty);
    case 'trade_arbitrage': {
      const goods=marketGoods[specialty];
      return goods ? {...make('market_trade',roleGoal,roleGoal,specialty),goods} : undefined;
    }
    default: return undefined;
  }
}

/** Each variant uses a real playable puzzle with these specific objectives and controls. */
export function getScenarioBriefing(scenario: MinigameScenario): { goal: string; touch: string; controls: string } {
  const subject = scenario.subject;
  switch (scenario.kind) {
    case 'clinical_triage': return {goal:'Stabilize all six fictional patient trauma sites before stability reaches zero.',touch:'Match the indicated treatment tool to each trauma site; correct matches improve stability.',controls:'[Q/W/E] Select tool · [1–6] Treat sites'};
    case 'legal_cargo': return {goal:'Pack 14 cargo cells for early victory, or at least 12 after nine moves. Entire crates must fit without overlap.',touch:'Rotate the crate, then tap its anchor tile. Secured priority bays earn a bonus.',controls:'[R] Rotate · Tap a legal anchor'};
    case 'equipment_calibration': return {goal:`Calibrate ${subject} by landing three of four locks in the green band.`,touch:'Tap Lock as the needle crosses the green zone; gold is a precision lock.',controls:'[Space] Lock calibration'};
    case 'power_circuit': return {goal:`Restore power to ${subject}: connect the intake to the output relay.`,touch:'Tap each conduit to rotate it. Power optional boosters for extra mastery.',controls:'Tap conduit tiles to rotate 90°'};
    case 'authorized_sequence': return {goal:'Reproduce both authorized diagnostic light sequences in order.',touch:'Watch the flashes and enter the sequence. You have one training replay.',controls:'[1–6] Select node · [P] Replay'};
    case 'record_decrypt': return {goal:`Unlock the protected record for ${subject} by aligning all three cipher rings before time runs out.`,touch:'Select and rotate rings. The inner ring nudges the middle ring.',controls:'[1–3] Select ring · [A/D] Rotate'};
    case 'radar_search': return {goal:`Use radar to locate ${subject} and confirm its coordinates in two attempts or fewer.`,touch:'Probe sectors, read direction and distance, switch to Confirm Location and select the exact cell.',controls:'Tap grid to scan/confirm · [M] Switch mode'};
    case 'signal_reception': return {goal:`Collect the required packets for ${subject} without exceeding receiver interference.`,touch:'Tap a clear or priority packet; skip static and interference. Use the filter to reduce overload.',controls:'[1–3] Receive band · [J] Filter · [Space] Pause'};
    case 'chamber_calibration': return {goal:`Keep ${subject} temperature and pressure in the 38–62% target bands for four cycles.`,touch:'Select paired heat/cool and pressure/bleed valves; watch their forecasts.',controls:'[Q/W/A/S] Adjust heat & pressure'};
    case 'authorized_cipher': return {goal:'Verify authorized access by matching the hidden four-glyph training code.',touch:'Choose glyphs for each slot; submit a probe and compare position clues.',controls:'[1–6] Glyph · [Enter] Submit'};
    case 'professional_negotiation': return {goal:`Resolve five realistic discussion rounds for ${subject}. Earn at least 55 agreement or three sound decisions while maintaining composure.`,touch:'Read stakeholder concerns and choose a response based on the facts and constraints.',controls:'Tap a response or use [1–4]'};
    case 'market_trade': return {goal:`Trade ${scenario.goods?.join(' and ') ?? 'goods'} to reach the target simulated portfolio value at market close.`,touch:'Read demand/supply forecasts, buy or sell, then advance a market tick.',controls:'[Q/W] Buy/sell first stock · [A/S] Buy/sell second stock · [Space] Next tick'};
  }
}
