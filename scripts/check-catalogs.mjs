import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const files = new Map();
for (const root of ['src/data', 'public/data']) {
  for (const name of readdirSync(root, { recursive: true }).filter((n) => n.endsWith('.json'))) {
    const path = join(root, name);
    let data;
    try {
      data = JSON.parse(readFileSync(path, 'utf8'));
    } catch (e) {
      throw Error(path + ' ' + e.message);
    }
    files.set(path, data);
    if (Array.isArray(data) && data.some((v) => v?.id)) {
      const ids = new Set();
      for (const [i, row] of data.entries()) {
        assert(row?.id && !ids.has(row.id), path + ' #' + i + ' missing or duplicate id ' + row?.id);
        ids.add(row.id);
      }
    }
  }
}

const eras = files.get('src/data/eras.json');
const eraIds = new Set(eras.map((e) => e.id));
const factions = new Set(files.get('src/data/factions.json').map((f) => f.id));
const jobsByEra = new Map();

for (const era of eras) {
  assert(
    era.bannerImage && existsSync(era.bannerImage),
    'src/data/eras.json ' + era.id + ' missing ' + era.bannerImage
  );
  assert(factions.has(era.defaultFactionId), 'src/data/eras.json ' + era.id + ' invalid defaultFactionId');
  for (const fac of era.activeFactions ?? []) {
    assert(factions.has(fac), 'src/data/eras.json ' + era.id + ' unknown activeFaction ' + fac);
  }

  const jobsPath = 'public/data/jobs_' + era.id + '.json';
  const jobs = files.get(jobsPath);
  assert(jobs?.length, 'missing ' + jobsPath);
  const byId = new Map(jobs.map((j) => [j.id, j]));
  jobsByEra.set(era.id, byId);

  for (const job of jobs) {
    const where = jobsPath + ' ' + job.id;
    assert(factions.has(job.faction), where + ' unknown faction ' + job.faction);
    assert(
      Number.isInteger(job.rankTier) && job.rankTier > 0 && job.rankTier <= 20,
      where + ' invalid rank ' + job.rankTier
    );
    const promotion = job.promotionPath;
    for (const target of [promotion?.nextJobId, ...(promotion?.branchJobIds ?? [])].filter(Boolean)) {
      assert(byId.has(target), where + ' missing promotion ' + target);
      assert(byId.get(target).rankTier >= job.rankTier, where + ' lower tier promotion ' + target);
    }
  }

  const eventsPath = 'public/data/events_' + era.id + '.json';
  const events = files.get(eventsPath);
  assert(events?.length, 'missing ' + eventsPath);
  for (const ev of events) {
    const where = eventsPath + ' ' + ev.id;
    assert(typeof ev.title === 'string' && ev.title.length > 0, where + ' missing title');
    assert(Array.isArray(ev.choices) && ev.choices.length > 0, where + ' missing choices');
    for (const choice of ev.choices) {
      assert(choice?.id && choice?.label, where + ' invalid choice');
      assert(choice.success_outcome && typeof choice.success_outcome.text === 'string', where + ' ' + choice.id + ' missing success_outcome');
      for (const out of [choice.success_outcome, choice.fail_outcome].filter(Boolean)) {
        for (const facKey of Object.keys(out.reputation_delta ?? {})) {
          assert(factions.has(facKey), where + ' ' + choice.id + ' unknown faction in reputation_delta ' + facKey);
        }
      }
    }
  }
}

const transitions = files.get('public/data/transitions.json');
assert(Array.isArray(transitions) && transitions.length > 0, 'missing public/data/transitions.json');
for (const tr of transitions) {
  const where = 'public/data/transitions.json ' + tr.id;
  assert(eraIds.has(tr.from_era), where + ' unknown from_era ' + tr.from_era);
  assert(eraIds.has(tr.to_era), where + ' unknown to_era ' + tr.to_era);
  const targetJobs = jobsByEra.get(tr.to_era);
  for (const [facKey, outcome] of Object.entries(tr.faction_outcomes ?? {})) {
    assert(facKey === 'default' || factions.has(facKey), where + ' unknown faction_outcomes key ' + facKey);
    assert(Array.isArray(outcome.choices) && outcome.choices.length > 0, where + ' ' + facKey + ' missing choices');
    for (const ch of outcome.choices) {
      assert(ch?.id && ch?.label, where + ' ' + facKey + ' invalid choice');
      if (ch.new_faction_id) {
        assert(factions.has(ch.new_faction_id), where + ' ' + ch.id + ' unknown new_faction_id ' + ch.new_faction_id);
      }
      if (ch.new_job_id) {
        assert(targetJobs?.has(ch.new_job_id), where + ' ' + ch.id + ' missing new_job_id ' + ch.new_job_id + ' in ' + tr.to_era);
      }
      for (const repFac of Object.keys(ch.reputation_changes ?? {})) {
        assert(factions.has(repFac), where + ' ' + ch.id + ' unknown rep faction ' + repFac);
      }
    }
  }
}

const planets = files.get('public/data/planets.json');
assert(Array.isArray(planets) && planets.length > 0, 'missing public/data/planets.json');
for (const p of planets) {
  const where = 'public/data/planets.json ' + p.id;
  for (const [eraKey, facId] of Object.entries(p.controlling_faction_by_era ?? {})) {
    assert(eraIds.has(eraKey), where + ' unknown era key ' + eraKey);
    assert(factions.has(facId), where + ' unknown controlling faction ' + facId);
  }
}

const starships = files.get('public/data/starships.json');
assert(Array.isArray(starships) && starships.length > 0, 'missing public/data/starships.json');
for (const ship of starships) {
  const where = 'public/data/starships.json ' + ship.id;
  assert(typeof ship.price === 'number' && ship.price >= 0, where + ' invalid price');
  for (const eraKey of ship.eras ?? []) {
    assert(eraIds.has(eraKey), where + ' unknown era ' + eraKey);
  }
  if (ship.faction_restriction) {
    assert(factions.has(ship.faction_restriction), where + ' unknown faction_restriction ' + ship.faction_restriction);
  }
}

const milestones = files.get('public/data/career_milestones.json');
assert(Array.isArray(milestones) && milestones.length > 0, 'missing public/data/career_milestones.json');
for (const ms of milestones) {
  const where = 'public/data/career_milestones.json ' + ms.id;
  for (const eraKey of ms.eras ?? []) {
    assert(eraIds.has(eraKey), where + ' unknown era ' + eraKey);
  }
  for (const facId of ms.required_faction_ids ?? []) {
    assert(factions.has(facId), where + ' unknown required_faction_id ' + facId);
  }
}

const activities = files.get('public/data/activities.json');
assert(Array.isArray(activities) && activities.length > 0, 'missing public/data/activities.json');

const forcePowers = files.get('public/data/force_powers.json');
assert(Array.isArray(forcePowers) && forcePowers.length > 0, 'missing public/data/force_powers.json');

const notes = files.get('src/data/field_notes.json');
for (const list of [notes.schools, notes.turningPoints]) {
  assert(
    list.length && new Set(list.map((r) => r.id)).size === list.length,
    'src/data/field_notes.json duplicate IDs'
  );
}
for (const row of notes.schools) {
  assert(new RegExp(row.pattern, 'i') && row.mentor && row.rival, 'school ' + row.id);
}
for (const row of notes.turningPoints) {
  assert(row.aid && row.record && Number.isInteger(row.year) && row.next, 'dispatch ' + row.id);
}
for (const name of ['bacta', 'mos-eisley', 'theed', 'coruscant', 'hangar', 'storm']) {
  assert(existsSync('public/art/' + name + '.webp'), 'missing panorama ' + name);
}
const expansionPacks = files.get('src/data/expansion_packs.json');
assert(expansionPacks && Array.isArray(expansionPacks.packs) && expansionPacks.packs.length > 0, 'missing src/data/expansion_packs.json packs');
for (const pack of expansionPacks.packs) {
  const where = 'src/data/expansion_packs.json ' + pack.id;
  assert(pack.id && pack.title && pack.entryCondition && typeof pack.repeatLimit === 'number' && pack.repeatLimit >= 1, where + ' missing entryCondition or repeatLimit');
  assert(typeof pack.eraFallback === 'string' && pack.eraFallback.length > 0, where + ' missing eraFallback');
  assert(typeof pack.outcomeEffect === 'string' && pack.outcomeEffect.length > 0, where + ' missing outcomeEffect');
  assert(Array.isArray(pack.steps) && pack.steps.length > 0, where + ' missing steps');
  for (const step of pack.steps) {
    assert(step.id && step.prompt && Array.isArray(step.choices) && step.choices.length > 0, where + ' invalid step ' + step?.id);
  }
}
assert(Array.isArray(expansionPacks.marriagePacts) && expansionPacks.marriagePacts.length >= 4, 'src/data/expansion_packs.json missing marriagePacts');
assert(Array.isArray(expansionPacks.senateCoalitionMeasures) && expansionPacks.senateCoalitionMeasures.length >= 4, 'src/data/expansion_packs.json missing senateCoalitionMeasures');
assert(Array.isArray(expansionPacks.legacyScenarios) && expansionPacks.legacyScenarios.length >= 3, 'src/data/expansion_packs.json missing legacyScenarios');
const eraPrologues = files.get('src/data/era_prologues.json');
assert(eraPrologues && Array.isArray(eraPrologues.prologues) && eraPrologues.prologues.length >= 4, 'missing src/data/era_prologues.json prologues');
for (const p of eraPrologues.prologues) {
  const where = 'src/data/era_prologues.json ' + p.id;
  assert(p.id && Number.isInteger(p.year) && p.title && p.careerBriefings?.civilian, where + ' missing required fields');
  assert(Array.isArray(p.choices) && p.choices.length >= 3, where + ' must have at least 3 choices');
  for (const ch of p.choices) {
    assert(ch.id && ch.label && ch.carryover?.headline && ch.carryover?.body, where + ' invalid choice ' + ch?.id);
  }
}
console.log(
  'Checked',
  files.size,
  'catalogs,',
  eras.length,
  'era pairs,',
  transitions.length,
  'transitions,',
  planets.length,
  'planets,',
  starships.length,
  'starships.'
);
