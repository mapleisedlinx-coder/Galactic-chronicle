import type { CharacterState as Life, GameCatalog, HoloNetNewsItem } from './types';
import { MAX_HOLONET_ARCHIVE_ITEMS } from './holoNetNews';
import { recordNpcMemory, resolveNpcMemoryById } from './npcMemory';
import { makeUniqueChronicleId } from './chronicleIds';

export const choices = {
  sign: 'Sign the official manifest',
  scrub: 'Scrub the names',
  broadcast: 'Broadcast the diversion',
};
export type Choice = keyof typeof choices;
export interface Order {
  id: string;
  crisis: string;
  clinic: string;
  issuer: string;
  era: string;
  choice: Choice;
  port: string;
  payout: number;
  ledger?: 'wipe' | 'deal';
  tieAssistName?: string;
}
export interface Memory extends Order {
  year: number;
  author: string;
  visited?: boolean;
  inherited?: boolean;
  followUp?: 'invited_nera' | 'endowed_clinic';
}
export function validOrder(x?: Order): x is Order {
  return !!x && [x.crisis,x.clinic,x.issuer,x.era,x.port].every(v=>typeof v==='string' && v.length>0)
    && x.id === x.crisis + '/' + x.clinic && Object.hasOwn(choices,x.choice)
    && Number.isSafeInteger(x.payout) && x.payout>0;
}
export const callback = (ledger?: Order['ledger']) => ledger === 'wipe'
  ? 'A prisoner you freed on Kessel offers to erase the names for free.'
  : ledger === 'deal'
    ? 'Nera warns you that a Hutt broker recognized the codes you sold on Kessel. Signing will expose the crew.'
    : 'A slicer can remove the names for 100 cr. Your own cargo stays aboard.';

export function letter(a: Memory) {
  const line = a.choice==='sign'
    ? 'The governor sent a thank-you note. On the back were twelve names barred from port. I knew every one. The clinic is open, but I won’t give you another source.'
    : a.choice==='scrub'
      ? 'Our youngest patient drew your freighter on a bandage. She scratched out the registration herself. All twelve workers came back for the night shift.'
      : 'They played your recording at the hearing. Every crate on the screen, every name blacked out. For once, the people who ordered the blockade had to answer questions.';
  const kesselNote = a.ledger==='wipe' && a.choice==='scrub' ? ' The slicer said you already paid on Kessel.' : '';
  const tieNote = a.tieAssistName ? ` ${a.tieAssistName}’s crew kept the outer lane clear.` : '';
  return line + kesselNote + tieNote;
}
export function settleBacta(s: Life, c: GameCatalog, a: Order, departed: number): Life {
  if (!s.winds) return s;
  const clinic = c.planets.find(p=>p.id===a.clinic)?.name ?? a.clinic;
  const issuer = c.factions.find(f=>f.id===a.issuer)?.shortName ?? a.issuer;
  const memory: Memory = {...a,year:s.currentYear,author:s.name};
  const archive = [memory, ...(s.winds.archive ?? [])].slice(0,64);
  let next: Life = {...s,winds:{...s.winds, archive}};
  let result: string;
  if (a.choice==='sign') {
    const before = s.factionRep[a.issuer] ?? 0;
    const after = Math.min(100,before+4);
    next.factionRep = {...s.factionRep,[a.issuer]:after};
    result = issuer+' received the names (+'+(after-before)+' reputation). Nera will protect her remaining sources.';
  } else if (a.choice==='scrub') {
    result = 'No names left the dock. Nera will vouch for you at one costly customs inspection.';
    next = recordNpcMemory(next, {
      id:'nera/'+a.id, npcName:'Nera Venn', role:'Port medic', factionId:a.issuer, planetId:a.clinic,
      kind:'favor', originAge:s.age, originYear:s.currentYear, intensity:72, summary:result,
    });
  } else {
    const g=s.galacticState;
    const crisis=g?.activeCrises?.find(v=>v.id===a.crisis && v.eraId===a.era && v.templateId==='hyperlane_blockade');
    const eligible=crisis && g && a.era===s.eraId && s.sandboxRules?.history!=='fixed';
    result='The clinic screened the redacted broadcast. No workers were named.';
    if (eligible) {
      const shift=Math.max(-6,Math.min(6,50-crisis.escalation));
      next.galacticState={...g,activeCrises:g.activeCrises!.map(v=>v===crisis ? {...v, escalation:v.escalation+shift} : v)};
      result+=' Escalation '+crisis.escalation+' → '+(crisis.escalation+shift)+'.';
    }
    const news: HoloNetNewsItem = {
      id:'bacta/'+a.id,year:departed,eraId:a.era,category:'conflict',bureau:'HoloNet · Relief desk',
      planetId:a.clinic,planetName:clinic,headline:clinic+' medics expose a diverted bacta shipment',summary:result,
    };
    next.holoNetNews=[news,...(s.holoNetNews??[])].slice(0,MAX_HOLONET_ARCHIVE_ITEMS);
  }
  const report=s.winds.reports[0];
  const title='The Bacta Line · '+clinic;
  const text=report.text+' '+result+' Visit '+clinic+' for Nera’s letter.';
  return {...next, winds:{...next.winds!,reports:[{...report,title,text},...s.winds.reports.slice(1)]},
    chronicle:[{...s.chronicle[0],title,body:text},...s.chronicle.slice(1)]};
}

export function clearInspection(s: Life) {
  const debt=s.npcMemoryLedger?.find(m=>m.id.startsWith('nera/') && m.kind==='favor' && !m.resolved);
  return debt ? resolveNpcMemoryById(s,debt.id,s.age) : s;
}
export function visitClinic(s: Life): Life {
  const a=s.winds?.archive?.find(m=>m.clinic===s.currentPlanetId && !m.visited && !m.inherited);
  if (!a || !s.winds) return s;
  const recorded=s.currentYear-a.year>25 || a.era!==s.eraId;
  const title=(recorded?'Archived recording':'A letter')+' from Nera Venn';
  return {...s,winds:{...s.winds,archive:s.winds.archive!.map(m=>m===a?{...m,visited:true}:m)},
    chronicle:[{id:makeUniqueChronicleId('nera',s.currentYear,s.chronicle,s.age),type:'life' as const,
      year:s.currentYear,age:s.age,title,body:letter(a)},...s.chronicle].slice(0,120)};
}

export function followUpBactaDossier(
  s: Life,
  c: GameCatalog,
  archiveId: string,
  action: 'invite_nera' | 'endow_clinic'
): { success: boolean; state: Life; message: string } {
  const reject = (message: string) => ({ success: false, state: s, message });
  if (!s.alive || s.prison) return reject('Unavailable right now.');
  if (!s.winds?.archive?.length) return reject('No Bacta Line relief records found.');
  const target = s.winds.archive.find(m => m.id === archiveId);
  if (!target) return reject('Relief record not found.');
  if (target.inherited) return reject('Inherited family records are preserved as history.');
  if (target.followUp) return reject('Follow-up already completed for this relief run.');
  const canRead = Boolean(target.visited || s.currentPlanetId === target.clinic);
  if (!canRead) {
    const clinicName = c.planets.find(p => p.id === target.clinic)?.name ?? target.clinic;
    return reject(`Visit ${clinicName} to read Nera’s letter first.`);
  }
  const clinicName = c.planets.find(p => p.id === target.clinic)?.name ?? target.clinic;

  if (action === 'invite_nera') {
    if (target.choice === 'sign') {
      return reject('Nera declined personal contact after the manifest names were signed over.');
    }
    const existing = s.relationships.find(r => r.id === 'rel_nera_venn' || r.name === 'Nera Venn');
    const relationships = existing
      ? s.relationships.map(r =>
          r === existing ? { ...r, alive: true, detained: false, affinity: Math.min(100, r.affinity + 12) } : r
        )
      : [
          ...s.relationships,
          {
            id: 'rel_nera_venn',
            name: 'Nera Venn',
            role: 'Friend',
            species: 'Human',
            speciesId: 'human',
            age: Math.max(24, s.age + 2),
            affinity: 74,
            alive: true,
            occupation: `Port Medic · ${clinicName}`,
            loreBio: `Port medic from The Bacta Line on ${clinicName} who remembers how you protected her dockworkers.`,
          },
        ];
    const archive = s.winds.archive.map(m =>
      m.id === archiveId ? { ...m, visited: true, followUp: 'invited_nera' as const } : m
    );
    const msg = existing
      ? `Reconnected with Nera Venn (${clinicName} clinic): +12 bond. Open Close Ties on My Life to catch up.`
      : `Nera Venn (${clinicName} port medic) joined your Close Ties circle with 74 bond.`;
    return {
      success: true,
      message: msg,
      state: {
        ...s,
        relationships,
        winds: { ...s.winds, archive },
        chronicle: [
          {
            id: makeUniqueChronicleId('bacta_nera', s.currentYear, s.chronicle, s.age),
            year: s.currentYear,
            age: s.age,
            type: 'life' as const,
            title: 'Nera Venn Joined Your Circle',
            body: msg,
          },
          ...s.chronicle,
        ].slice(0, 120),
      },
    };
  }

  const endowmentCost = 350;
  if (s.credits < endowmentCost) return reject(`Need ${endowmentCost} cr to endow the clinic.`);
  const factionKey = s.factionId || 'independent_civilian';
  const archive = s.winds.archive.map(m =>
    m.id === archiveId ? { ...m, visited: true, followUp: 'endowed_clinic' as const } : m
  );
  const msg = `Endowed ${clinicName}’s port clinic (−${endowmentCost} cr): +8 morale and +6 faction standing.`;
  return {
    success: true,
    message: msg,
    state: {
      ...s,
      credits: s.credits - endowmentCost,
      stats: { ...s.stats, morale: Math.min(100, s.stats.morale + 8) },
      factionRep: {
        ...s.factionRep,
        [factionKey]: Math.min(100, (s.factionRep[factionKey] ?? 0) + 6),
      },
      winds: { ...s.winds, archive },
      chronicle: [
        {
          id: makeUniqueChronicleId('bacta_endow', s.currentYear, s.chronicle, s.age),
          year: s.currentYear,
          age: s.age,
          type: 'life' as const,
          title: `Clinic Endowed · ${clinicName}`,
          body: msg,
        },
        ...s.chronicle,
      ].slice(0, 120),
    },
  };
}

export function openingConvoy(s: Life, c: GameCatalog):Life {
  if (!s.galacticState || s.eraId!=='clone_wars' ||
      !['corellia','ryloth'].every(id=>c.planets.some(p=>p.id===id))) return s;
  const year=s.currentYear;
  return {...s,currentPlanetId:'corellia',credits:5000,peakCredits:5000,
    galacticState:{...s.galacticState,lastCrisisYear:year,activeCrises:[{
      id:'crisis_ryloth_'+year,templateId:'hyperlane_blockade',category:'blockade',
      title:'The blockade of Ryloth',summary:'A Separatist cordon is turning back medical freighters.',
      eraId:s.eraId,startedYear:year,yearsElapsed:0,totalYears:3,
      challengerFactionId:'cis_separatists',defenderFactionId:'galactic_republic',
      worldsAtStake:[{planetId:'ryloth',planetName:'Ryloth'}],
      escalation:63,playerInterventionCount:0,playerStanceTakenThisYear:null
    }]},
    chronicle:[{id:'nera_opening',year,age:s.age,type:'life' as const,title:'Twelve names',
      body:'Nera’s transmission reaches Corellia. A clinic on Ryloth has one bacta tank left. Open The Bacta Line in Today to answer her, or let the freighter go.'},...s.chronicle]};
}
