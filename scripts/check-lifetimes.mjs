// Run with node --import tsx scripts/check-lifetimes.mjs [count] [start index].
// Exercise real year transitions and reply to one personal message per year.
import assert from 'node:assert/strict';
import { BASE_CATALOG } from '../src/engine/catalog.ts';
import { buildCatalogForEra, makeSeededRng, jobsForEra, TRANSITIONS, MILESTONES } from '../src/engine/testCatalog.ts';
import {
  createCharacter, ageUpYear, resolveEventChoice, getEventById, resolveEraTransition,
  getTransitionOutcomeForCharacter, resolveCareerMilestone, migrateCharacterState,
} from '../src/engine/engine.ts';
import { answerPersonalMail, personalMail } from '../src/engine/personalMail.ts';
import { interactWithRelationship } from '../src/engine/simulation/relationships.ts';
import { answerTurningPoint, turningPointStories } from '../src/engine/turningPoints/decisions.ts';
import { book } from '../src/engine/turningPoints/record.ts';
import { relationshipOffer, takeSmallAction } from '../src/engine/yearChoices.ts';
import { contactInvitations, contactReplyLocked, replyToContact } from '../src/engine/contactLives.ts';
import { sagaStories, book as sagaBook } from '../src/engine/lifeSaga/index.ts';
import { lifePathStories } from '../src/engine/lifePath.ts';
import { applyForJob, getJobsForEra, continueAsChild } from '../src/engine/engine.ts';
import { canVisit, socialLock } from '../src/engine/closeTies.ts';

const count = Number(process.argv[2] ?? 1000);
const start = Number(process.argv[3] ?? 0);
const ownStory=process.argv.includes('--own-story');
const galaxyAlive=ownStory||process.argv.includes('--galaxy-alive');
const catalogs = new Map(BASE_CATALOG.eras.map(e => [e.id, buildCatalogForEra(e.id)]));
const results = { lives: 0, dynastyHandoffs:0, inheritedDecisions:0, sagaChoices:{}, years: 0, replies: 0, conversations: 0, restores: 0, turningPoints: 0, endings: 0, contacts: 0, contactReplies: 0, contactTopics: {}, topics: {} };
for (let i = start; i < start + count; i++) {
  const era = BASE_CATALOG.eras[i % BASE_CATALOG.eras.length];
  const rng = makeSeededRng(82000 + i);
  let s = createCharacter(catalogs.get(era.id), {
    name: 'Case ' + i, eraId: era.id, speciesId: 'human', forceSensitive: i % 2 === 0,
  }, rng);
  while (s.alive) {
    const label = 'case ' + i + ' age ' + s.age + ' era ' + s.eraId;
    if (s.pendingTransitionId) {
      const tr = TRANSITIONS.find(t => t.id === s.pendingTransitionId);
      const c = buildCatalogForEra(tr.from_era, jobsForEra(tr.to_era));
      const route = getTransitionOutcomeForCharacter(tr,s,c).choices[0];
      s = resolveEraTransition(s,route.id,c,rng).state;
    }
    const c = catalogs.get(s.eraId);
    if (s.pendingCareerMilestoneId) {
      const ms = MILESTONES.find(m => m.id === s.pendingCareerMilestoneId);
      s = resolveCareerMilestone(s,ms.choices[0].id,c).state;
    }
    for (let n = 0; s.pendingEventId && n < 10; n++) {
      const event = getEventById(c,s.pendingEventId) ?? s.pendingProceduralEvent;
      assert.ok(event,label + ' missing ' + s.pendingEventId);
      const offset = Math.floor(rng() * event.choices.length);
      let resolved = false;
      for (const choice of [...event.choices.slice(offset), ...event.choices.slice(0,offset)]) {
        const res = resolveEventChoice(s,choice.id,c,rng);
        if (!res.success) continue;
        s = res.state;
        resolved = true;
        break;
      }
      assert.ok(resolved, label + ' blocked ' + event.id);
    }
    if (!s.alive) break;
    if (!socialLock(s)) {
      if (s.age % 5 === 1 && s.age >= 6) {
        const person = s.relationships.find(canVisit);
        if (person) {
          const result = interactWithRelationship(s,person.id,'deep_talk',rng);
          assert.ok(result.success,label);
          assert.equal(result.state.actionsRemaining,s.actionsRemaining,label);
          s = result.state;
          assert.equal(relationshipOffer(s,person,'deep_talk').lock,'Done this year',label);
          results.conversations++;
        }
      }
      if (s.age >= 6 && s.age < 18 && !book(s).stories.some(t => t.source === 'club')) {
        s = takeSmallAction(s,'club').state;
      }
      if (s.age === 12) {
        const friend = s.relationships.find(canVisit);
        if (friend) s = takeSmallAction(s,'keepsake',friend.id).state;
      }
      const moment = turningPointStories(s,c)[0];
      if (moment) {
        const route = (i + s.age) % 2 ? 'keep' : 'share';
        const after = answerTurningPoint(s,c,moment.id,route);
        assert.notEqual(s,after,label);
        assert.equal(s.actionsRemaining,after.actionsRemaining,label);
        assert.equal(answerTurningPoint(after,c,moment.id,route),after,label);
        s = after;
        results.turningPoints++;
        if (moment.id.endsWith('-return')) results.endings++;
      }
      const letter = personalMail(s,c)[0];
      if (letter) {
        const reply = answerPersonalMail(s,letter.key,Math.floor(rng() * letter.options.length),c);
        assert.ok(reply,label);
        assert.equal(s.actionsRemaining,reply.state.actionsRemaining,label);
        s = reply.state;
        assert.ok(!personalMail(s,c).some(item => item.key === letter.key),label);
        results.replies++;
        results.topics[letter.topic] = (results.topics[letter.topic] ?? 0) + 1;
      }
    }
    if(galaxyAlive){
      const invitation=contactInvitations(s)[0];
      if(invitation&&!contactReplyLocked(s)){
        const after=replyToContact(s,invitation.invitation.id,'listen');
        assert.notEqual(after,s,label+' encounter');
        assert.equal(after.actionsRemaining,s.actionsRemaining,label);
        assert.equal(replyToContact(after,invitation.invitation.id,'listen'),after,label+' duplicate reply');
        s=after;results.contactReplies++;
        const kind=invitation.invitation.kind;
        results.contactTopics[kind]=(results.contactTopics[kind]??0)+1;
      }
      for(const r of s.relationships){
        const n=r.autonomousLife;
        if(!n)continue;
        assert.equal(n.contactId,r.id,label+' identity');
        assert.ok(n.history.length<=8 && n.savings>=0 && Number.isFinite(n.income),label+' bounded profile');
        assert.ok(!n.invitation||n.invitation.owner===s.id,label+' inbox owner');
        if((r.age??0)<16)assert.equal(n.income,0,label+' child income');
        results.contacts++;
      }
    }
    if(ownStory){
      // Fresh lives, actual normal hiring gates and voluntary choices only.
      if(s.age>=16&&!s.currentJobId&&!s.prison&&!s.pendingEventId){
        for(const job of getJobsForEra(c,s.eraId,s.factionId).filter(j=>j.rankTier===1)){
          const hired=applyForJob(s,job.id,c,rng);
          if(hired.success){s=hired.state;break;}
        }
      }
      for(const prefix of ['school-focus','school-apprentice','school-graduation','profession-case','household-budget','household-mentor']){
        const scene=lifePathStories(s,c).find(x=>x.id.startsWith(prefix));
        const choice=scene?.choices.find(x=>!x.lock);
        if(choice)s=choice.run();
      }
      const offered=sagaStories(s,c).map(x=>x.id);
      for(const id of offered){
        const scene=sagaStories(s,c).find(x=>x.id===id);
        const choices=scene?.choices.filter(x=>!x.lock)??[];
        if(!choices.length)continue;
        const picked=choices[(i+s.age)%choices.length];
        const prior=s;
        s=picked.run();
        assert.notEqual(s,prior,label+' '+id);
        assert.equal(s.credits,prior.credits,label+' no involuntary fee');
        assert.ok(!sagaStories(s,c).some(x=>x.id===id),label+' one decision per chapter');
        const key=id.replace(/^(saga-career-(?:training|review|senior|retirement|recovery)).*$/,'$1').replace(/^saga-heir-.*/,'saga-heir');
        results.sagaChoices[key]=(results.sagaChoices[key]??0)+1;
      }
      const b=sagaBook(s);
      assert.equal(b.owner,s.id,label+' archive owner');
      assert.ok(b.threads.length<=5&&b.inheritance.length<=4,label+' bounded chapters');
      for(const t of b.threads)assert.ok(t.chapters.length<=3,label+' bounded storyline');
    }
    if (!galaxyAlive && s.age % 20 === 16) {
      const restored = migrateCharacterState(JSON.parse(JSON.stringify(s)));
      assert.deepEqual(personalMail(restored,c).map(l => l.key), personalMail(s,c).map(l => l.key),label);
      assert.deepEqual(JSON.parse(JSON.stringify(book(restored))), JSON.parse(JSON.stringify(book(s))),label);
      s = restored;
      results.restores++;
    }
    const next = ageUpYear(s,c,rng);
    assert.equal(next.age,s.age+1,label);
    assert.ok(next.age <= next.lifespanMax && Object.values(next.stats).every(Number.isFinite),label);
    s = next;
    results.years++;
  }
  if(ownStory&&s.relationships.some(r=>r.isChild&&r.alive!==false)){
    const child=s.relationships.find(r=>r.isChild&&r.alive!==false&&r.age>=6)??s.relationships.find(r=>r.isChild&&r.alive!==false);
    const eraCatalog=catalogs.get(s.eraId);
    const inherited=continueAsChild(s,child.id,eraCatalog,rng);
    assert.ok(inherited.success,'case '+i+' succession');
    let heir=inherited.state;
    assert.equal(sagaBook(heir).owner,heir.id);
    assert.equal(Object.keys(sagaBook(heir).careers).length,0,'parent career not inherited');
    assert.ok(sagaBook(heir).inheritance.length<=4);
    results.dynastyHandoffs++;
    for(const id of sagaStories(heir,eraCatalog).filter(t=>t.id.startsWith('saga-heir-')).map(t=>t.id)){
      const story=sagaStories(heir,eraCatalog).find(t=>t.id===id);
      if(story){const before=heir;heir=story.choices[0].run();assert.notEqual(heir,before);results.inheritedDecisions++;}
    }
  }
  results.lives++;
  if (results.lives % 25 === 0) console.log(JSON.stringify(results));
}
if (results.lives % 25) console.log(JSON.stringify(results));
