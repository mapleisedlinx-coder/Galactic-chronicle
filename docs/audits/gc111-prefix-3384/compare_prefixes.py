#!/usr/bin/env python3
"""Compare two exact closed aggregate evidence JSONs; never reads live simulation output."""
import argparse, collections, hashlib, json, pathlib
p=argparse.ArgumentParser()
p.add_argument('--before',type=pathlib.Path,required=True)
p.add_argument('--after',type=pathlib.Path,required=True)
p.add_argument('--output',type=pathlib.Path,required=True)
a=p.parse_args()
prior_bytes=a.before.read_bytes();new_bytes=a.after.read_bytes()
prior=json.loads(prior_bytes);new=json.loads(new_bytes)
for key in ('pin','tree','manifestHash'):assert prior['checkpoint'][key]==new['checkpoint'][key]
old={r['name']:r for r in prior['batches']};new_b={r['name']:r for r in new['batches']}
assert all(name in new_b and new_b[name]==row for name,row in old.items()),'earlier validated batch evidence changed'
added=[new_b[k] for k in sorted(new_b.keys()-old.keys())]
old_cases={case for row in old.values() for case in row['cases']}
new_cases=[case for row in added for case in row['cases']]
assert len(new_cases)==len(set(new_cases)) and old_cases.isdisjoint(new_cases)
assert len(old_cases)==prior['checkpoint']['completed']
assert len(old_cases)+len(new_cases)==new['checkpoint']['completed']
counts=('founders','years','eligibleAgeYearsProxy','childAge6To17YearsProxy','adultAge18PlusYearsProxy','directorResponses','directorMinor','directorHistory','directorCompleted','peopleReplies','peopleMemories','minorEventChoices','majorDecisions','turningPoints','replies','conversations','contactReplies')
maps=('directorChoices','directorOutcomes','peopleChoices','sagaChoices','topics','contactTopics')
rates=('directorPer100AgeYearsProxy','directorAdultPer100AdultYearsProxy','directorMinorPer100ChildYearsProxy','directorTopFiveShare','directorDeclineFraction')
def delta(old,new):
    d={k:new[k]-old[k] for k in counts}
    for key in maps:
        x=collections.Counter(new[key]);x.subtract(old[key]);assert all(v>=0 for v in x.values());d[key]=dict((k,v) for k,v in x.most_common() if v)
    assert sum(d['directorChoices'].values())==d['directorResponses']==sum(d['directorOutcomes'].values())
    dc=d['directorResponses'];minor=d['directorMinor'];child=d['childAge6To17YearsProxy'];adult=d['adultAge18PlusYearsProxy']
    d['directorPer100AgeYearsProxy']=100*dc/(child+adult) if child+adult else None
    d['directorAdultPer100AdultYearsProxy']=100*(dc-minor)/adult if adult else None
    d['directorMinorPer100ChildYearsProxy']=100*minor/child if child else None
    d['directorTopFiveShare']=sum(list(d['directorChoices'].values())[:5])/dc if dc else None
    d['directorDeclineFraction']=d['directorOutcomes'].get('declined',0)/dc if dc else None
    d['directorDistinctSeedIds']=len(d['directorChoices'])
    return d
out={}
for key,old_g in prior['groups'].items():
    new_g=new['groups'][key];out[key]={'before':{k:old_g[k] for k in (*counts,*rates,'directorDistinctSeedIds')},'after':{k:new_g[k] for k in (*counts,*rates,'directorDistinctSeedIds')},'added':delta(old_g,new_g)}
assert out['all']['added']['founders']==len(new_cases)
assert out['all']['added']['years']==sum(b['years'] for b in added)==new['checkpoint']['annualYears']-prior['checkpoint']['annualYears']
assert out['all']['added']['directorResponses']==sum(b['directorResponses'] for b in added)
# Coverage and new batch identity, including exact source hashes and case indices.
result={'beforeSha256':hashlib.sha256(prior_bytes).hexdigest(),'afterSha256':hashlib.sha256(new_bytes).hexdigest(),'beforeCheckpoint':prior['checkpoint'],'afterCheckpoint':new['checkpoint'],'unchangedBatches':len(old),'addedBatches':len(added),'addedCases':len(new_cases),'newSeedIds':sorted(set(new['groups']['all']['directorChoices'])-set(prior['groups']['all']['directorChoices'])),'coverageUnchanged':prior['coverage']==new['coverage'],'coverage':new['coverage'],'groups':out,'addedBatchEvidence':added}
a.output.write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:result[k] for k in ('unchangedBatches','addedBatches','addedCases','newSeedIds','coverageUnchanged')},indent=2))
