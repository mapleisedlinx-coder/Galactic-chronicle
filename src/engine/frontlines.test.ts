import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { BASE_CATALOG } from './catalog';
import { createCharacter, hydrateCatalogForEra, migrateCharacterState, retireFromCareer,
  getAnnualPensionTotal, getAnnualEconomyBreakdown } from './engine';
import { applyMilitaryBattleOutcome, createMilitaryBattleSession, ensureMilitarySquadmates,
  recruitReplacementSquadmate, retreatFromMilitaryBattle, supportOptions } from './militaryCombat';
import { act, briefing, orders, allowance, readFront, checkedOrder, frontPriority } from './frontlines';
import { contacts } from './letters';
import { resumeFocus } from './reimagined';
import { buildTodayPriorityDeck } from './todayDeck';
import type { CharacterState as Life, GameCatalog, MilitaryBattleSession as Battle } from './types';

let c:GameCatalog;
before(async ()=>{
  c=await hydrateCatalogForEra(BASE_CATALOG,'clone_wars',{
    fetcher:async u=>JSON.parse(await readFile('public/'+u.replace(/^(.\/|\/)/,''),'utf8')),
  });
});
const reload=(s:Life)=>migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
function start():Life {
  const base = createCharacter(c,{name:'Ari Venn',eraId:'clone_wars',startingYear:-22,startingAge:28,
    factionId:'galactic_republic',speciesId:'human',homeworld:'Ryloth',livingGalaxy:true},()=>0.42);
  const officerJob = c.jobs.find(j=>j.faction==='galactic_republic' && j.rankTier>=5 && /captain|commander|officer|pilot/i.test(j.title))
    ?? c.jobs.find(j=>j.faction==='galactic_republic' && /trooper|navy|army|pilot|officer/i.test(j.title))!;
  return { ...base, currentJobId: officerJob.id, highestRankTier: Math.max(base.highestRankTier ?? 1, officerJob.rankTier), credits: Math.max(base.credits, 1200) };
}
function year(s:Life):Life {
  return {...s,currentYear:s.currentYear+1,age:s.age+1,actionsRemaining:5,
    militaryCombat:{...s.militaryCombat!,deploymentsUsedThisYear:0}};
}
function battle(s: Life,index=0,theater:Battle['theater']='space',wing:NonNullable<Battle['wing']>='sol') {
  const p=orders(s,c,theater,wing)[index];
  assert.equal(p.held,'');
  const session=createMilitaryBattleSession(s,p.deployment,c,()=>0.5);
  assert.equal(session.wing,wing);
  return session;
}
const finish=(s:Life,b:Battle,outcome:Battle['outcome']='victory',objectiveId:Battle['objectiveId']='secure_primary',rng=0.9)=>
  applyMilitaryBattleOutcome(s,{...b,outcome,objectiveId},c,()=>rng).state;

test('a protected withdrawal costs once, loses the objective and preserves the officer across a transfer',()=>{
  const s=start();
  const plan=orders(s,c,'space','orin')[1];
  const b=retreatFromMilitaryBattle(battle(s,1,'space','orin'));
  const result=finish(s,b,'retreat','protect_squad');
  const memory = reload(result).turningPoints?.stories.find(t => t.source === 'command');
  assert.equal(memory?.variant,false);
  assert.ok(memory?.cause.includes(plan.label));
  assert.equal(result.frontlines!.stage,0);
  assert.equal(result.frontlines!.reports.length,1);
  assert.equal(result.chronicle.length,s.chronicle.length+1);
  assert.equal(result.credits,s.credits-plan.retreat);
  assert.equal(result.actionsRemaining,s.actionsRemaining-1);
  assert.equal(result.frontlines!.kits,2);
  const saved=reload(result);
  assert.equal(finish(saved,b,'retreat'),saved);
  const next=year(saved);
  const secondJob=c.jobs.find(j=>j.id!==s.currentJobId && /trooper|sergeant/i.test(j.title))!;
  next.currentJobId=secondJob.id;
  assert.equal(briefing(next,c).roster[1].name,'Tev Orin');
  assert.equal(briefing(next,c).roster[1].tours,1);
  assert.equal(battle(next,0,'ground','orin').wing,'orin');
  assert.equal(briefing(next,c).f.kits,4);
});

test('orders reject stale tickets, invalid roles, missing AP and altered rewards',()=>{
  const s=start(),b=battle(s);
  for(const blocked of [{actionsRemaining:0},{age:15},{currentJobId:null},{alive:false},{prison:{}},{pendingEventId:'evt'}]){
    const next={...s,...blocked} as Life;
    assert.equal(finish(next,b),next);
  }
  assert.equal(finish(s,{...b,wing:'renn'}),s);
  assert.equal(finish(s,{...b,deployment:{...b.deployment,rewardCredits:99999}}),s);
  const prep=act(s,c,'sol','qualify');
  assert.equal(finish(prep,b),prep);
  assert.equal(act(prep,c,'sol','supply'),prep);
  assert.equal(checkedOrder(year(prep),c,b.deployment),undefined);
});

test('field training and two victories earn command across ground and space, subject to trust and annual limits',()=>{
  const raw=start();
  const recruit=c.jobs.find(j=>j.rankTier<=2 && /trooper|soldier/i.test(j.title))!;
  const r={...raw,currentJobId:recruit.id,highestRankTier:15};
  const s=act(r,c,'sol','qualify');
  assert.equal(s.promotionMerit,(r.promotionMerit??0)+5);
  assert.ok(orders(s,c,'space','sol')[3].held);
  const one=finish(s,battle(s,1,'ground'));
  const two=finish(one,battle(one,1));
  assert.equal(two.frontlines!.saved,24);
  assert.ok(orders(two,c,'ground','sol').every(o=>o.held));
  const fresh=year(reload(two));
  assert.equal(briefing(fresh,c).command,true);
  assert.ok(orders(fresh,c,'ground','renn')[3].held);
  const win=finish(fresh,battle(fresh,3,'ground'));
  assert.equal(win.frontlines!.saved,40);
  assert.equal(orders(win,c,'space','sol').length,0);
  assert.equal(resumeFocus(win)?.key,'frontlines');
});

test('ship equipment, staffed intelligence and fleet cover change real battle terms',()=>{
  const s=start();
  s.ownedStarshipIds=[];
  assert.ok(orders(s,c,'space','sol')[2].held);
  assert.ok(orders(s,c,'ground','sol')[2].held);
  s.ownedStarshipIds=['test-ship'];
  s.shipInterior={...s.shipInterior!,hyperdriveTunedYear:s.currentYear,roomTiers:{holotable:2},
    dutyStations:{pilot:'rel:pilot'}};
  s.relationships.push({id:'pilot',role:'Friend',name:'Kit',affinity:72,species:'Human'});
  s.fleetCommand={...s.fleetCommand!,readiness:70,wingmenCount:2};
  const orbit=orders(s,c,'space','sol')[2];
  assert.equal(orbit.attack,19);
  assert.equal(orbit.deployment.front?.intercept,true);
  assert.equal(orders(s,c,'ground','sol')[2].held,'');
  const next=finish(s,battle(s,2));
  assert.equal(next.fleetCommand!.readiness,60);
  assert.equal(s.fleetCommand.readiness,70);
});

test('an exchange restores a captive who could not serve or send letters while missing',()=>{
  const s=start();
  const loss=year(reload(finish(s,battle(s),'defeat')));
  assert.equal(briefing(loss,c).roster[0].status,'captured');
  assert.doesNotMatch(loss.chronicle[0].body,/Returns next year/);
  assert.equal(contacts(loss).some(v=>v.id==='unit:0'),false);
  assert.ok(supportOptions(loss)[0].rest>0);
  assert.equal(frontPriority(loss)?.urgent,true);
  assert.ok(buildTodayPriorityDeck(loss,c).cards.some(v=>v.target.routeKey==='frontlines'));
  const rescued=act(loss,c,'sol','recover');
  assert.equal(supportOptions(rescued)[0].rest,0);
  assert.equal(act(rescued,c,'sol','recover'),rescued);
  assert.equal(battle(rescued).wing,'sol');
});

test('repeated unprotected withdrawals break loyalty, while leave restores combat morale',()=>{
  for(const trust of [20,65]){
    const s=start();
    s.militaryCombat={...s.militaryCombat!,squadmates:ensureMilitarySquadmates(s).map(v=>({...v,trust}))};
    const first=finish(s,battle(s),'retreat');
    const second=year(finish(first,battle(first),'retreat'));
    assert.equal(briefing(second,c).roster[0].status,trust<40?'defected':'deserted');
    assert.equal(second.frontlines!.stress,2);
    const home=act(second,c,'sol','recover');
    const rest=act(home,c,'sol','rest');
    assert.equal(rest.frontlines!.stress,0);
    assert.equal(briefing(rest,c).roster[0].morale,80);
  }
});

test('the fallen leave a named message and replacements never inherit their tours or tickets',()=>{
  const s=start(),a=finish(s,battle(s)),b=year(finish(a,battle(a)));
  const last=battle(b);
  const lost=finish(b,last,'defeat','secure_primary',0);
  assert.equal(briefing(lost,c).roster[0].status,'kia');
  assert.match(lost.frontlines!.reports[0].body,/Nia Sol.*Tev Orin writes/);
  const replaced=reload(recruitReplacementSquadmate(lost,'sol',()=>0.5));
  assert.equal(briefing(replaced,c).roster[0].tours,0);
  assert.equal(replaced.militaryCombat?.kiaMemorials?.[0].name,'Nia Sol');
  assert.equal(finish(replaced,last),replaced);
});

test('the campaign ribbon names the contested world and affects the real pension just once',()=>{
  const s=start();
  const first=finish(s,battle(s));
  const second=year(finish(first,battle(first)));
  const won=finish(second,battle(second));
  const old={...won,age:61};
  const baseline=retireFromCareer(old,c);
  assert.ok(baseline.success);
  const decorated=act(old,c,'sol','ceremony');
  assert.ok(decorated.frontlines!.citation!.includes(won.frontlines!.place));
  assert.equal(act(decorated,c,'sol','ceremony'),decorated);
  const retired=retireFromCareer(decorated,c);
  assert.equal(retired.annualPension,baseline.annualPension+allowance(decorated));
  const late=act(baseline.state,c,'sol','ceremony');
  assert.equal(getAnnualPensionTotal(late),retired.annualPension);
  assert.equal(getAnnualEconomyBreakdown(late,c,true).pension,retired.annualPension);
  const final=act(reload(retired.state),c,'sol','reunion');
  assert.match(final.frontlines!.reunion!,/Nia Sol/);
  assert.equal(act(final,c,'sol','reunion'),final);
});

test('old saves remain opt-in and malformed campaigns cannot manufacture pensions',()=>{
  const s=reload(start());
  assert.equal(s.frontlines,undefined);
  const f=briefing(s,c).f;
  for(const data of [{fuel:7},{stage:-1},{saved:100},{citation:'false ribbon'},{sorties:NaN}])
    assert.equal(readFront({...f,...data}),undefined);
  const q=act(s,c,'sol','supply');
  assert.equal(q.credits,s.credits-150);
  assert.equal(q.frontlines!.kits,6);
  assert.equal(allowance(s),0);
});
