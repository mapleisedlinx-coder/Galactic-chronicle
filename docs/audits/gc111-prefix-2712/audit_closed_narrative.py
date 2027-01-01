#!/usr/bin/env python3
"""Read only: validate exact frozen terminal rows and matching completed harness logs."""
import argparse, collections, hashlib, json, pathlib, re, statistics
p=argparse.ArgumentParser()
p.add_argument('--snapshot',type=pathlib.Path,required=True)
p.add_argument('--original',type=pathlib.Path,required=True)
p.add_argument('--output',type=pathlib.Path,required=True)
a=p.parse_args()
s=a.snapshot/'audit/bulk-111'
o=a.original/'audit/bulk-111'
manifest=json.loads((s/'manifest.json').read_bytes())
checkpoint=json.loads((s/'checkpoint.json').read_bytes())
assert hashlib.sha256((s/'manifest.json').read_bytes()).hexdigest()==checkpoint['manifestHash']
expected={i:(g['era'],g['difficulty'],manifest['paths'][i%6]) for g in manifest['groups'] for i in g['indices']}
assert len(expected)==manifest['goal']
source=(a.snapshot/'src/engine/storyDirector/content.ts').read_text()
authored=dict(re.findall(r"\['([a-z0-9-]+)','([^']+)'",source))
species=dict((seed,species) for species,seed in re.findall(r"\.\.\.species\('([^']+)',\[\['([^']+)'",source))
assert len(authored)==128 and len(species)==16
assert "speciesId: 'human'" in (a.snapshot/'scripts/check-lifetimes.mjs').read_text()
seen=set(); groups=collections.defaultdict(list); matched=[]
for f in sorted((s/'batches').glob('*.jsonl')):
    raw=f.read_bytes()
    assert raw.endswith(b'\n'), f
    rows=[json.loads(line) for line in raw.splitlines() if line.strip()]
    if not rows: continue
    original=o/'batches'/f.name
    assert original.read_bytes()==raw, f'{f.name} live journal differs from frozen source'
    logbytes=original.with_suffix('.log').read_bytes()
    log=logbytes.decode()
    objs=[json.loads(line) for line in log.splitlines() if line.startswith('{')]
    r=next(v for v in reversed(objs) if 'directorChoices' in v)
    resource=objs[-1]
    era,mode=rows[0]['era'],rows[0]['difficulty']
    for row in rows:
        i=row['case']
        assert i not in seen and expected[i]==(row['era'],row['difficulty'],row['path']) and (row['era'],row['difficulty'])==(era,mode),row
        assert row['pin']==checkpoint['pin'] and row['seed']==82000+i and row['ambientSeed']==197000000+i and row['initialAge']==0 and row['terminal'] and not row['alive'] and row['initialOwner']==row['finalOwner'],row
        seen.add(i)
    years=sum(x['years'] for x in rows)
    assert len(rows)==r['dynasties']==r['lives'],f
    if resource.get('stage')=='worker-resource': assert len(rows)==resource['terminalFounders'] and years==resource['annualYears'],f
    assert years==r['years'],f
    assert sum(r['directorChoices'].values())==sum(r['directorOutcomes'].values()),f
    assert sum(r['peopleChoices'].values())==r['peopleReplies'] and sum(r['topics'].values())==r['replies'] and sum(r['contactTopics'].values())==r['contactReplies'],f
    for path,n in collections.Counter(x['path'] for x in rows).items():
        m=r['matrix'][f'{era}/{path}']
        assert n==m['completed'] and m['years']==sum(x['years'] for x in rows if x['path']==path),f
    entry={'name':f.name,'rows':rows,'result':r,'journalSha256':hashlib.sha256(raw).hexdigest(),'logSha256':hashlib.sha256(logbytes).hexdigest()}
    matched.append(entry)
    for key in ['all',f'era:{era}',f'mode:{mode}',f'cell:{era}/{mode}']:
        groups[key].append(entry)
assert len(seen)==checkpoint['completed']
counts=('majorDecisions','directorCompleted','directorHistory','directorMinor','peopleReplies','peopleMinorReplies','peopleMemories','peopleRomances','replies','turningPoints','conversations','contactReplies','careerStories','serviceReunions','inheritedDecisions','minorEventChoices','guardianObservedEvents','sagaChoices')
maps=('directorChoices','directorOutcomes','peopleChoices','topics','contactTopics','sagaChoices')
def aggregate(entries):
    rs=[row for e in entries for row in e['rows']]
    years=sum(x['years'] for x in rs)
    child=sum(max(0,min(x['years'],18)-6) for x in rs)
    adult=sum(max(0,x['years']-18) for x in rs)
    z={'founders':len(rs),'years':years,'eligibleAgeYearsProxy':child+adult,'childAge6To17YearsProxy':child,'adultAge18PlusYearsProxy':adult}
    for k in counts:
        if k not in maps:z[k]=sum(e['result'][k] for e in entries)
    for k in maps:
        d=collections.Counter()
        for e in entries:d.update(e['result'][k])
        z[k]=dict(d.most_common())
    dc=sum(z['directorChoices'].values())
    z['directorResponses']=dc
    z['directorDistinctSeedIds']=len(z['directorChoices'])
    z['directorTopFiveShare']=sum(list(z['directorChoices'].values())[:5])/dc if dc else 0
    z['directorPer100AgeYearsProxy']=round(100*dc/(child+adult),3) if child+adult else None
    z['directorMinorPer100ChildYearsProxy']=round(100*z['directorMinor']/child,3) if child else None
    z['directorAdultPer100AdultYearsProxy']=round(100*(dc-z['directorMinor'])/adult,3) if adult else None
    z['directorClosureFractionPerResponse']=z['directorCompleted']/dc if dc else None
    z['directorDeclineFraction']=z['directorOutcomes'].get('declined',0)/dc if dc else None
    z['peopleRepliesPer100Years']=round(100*z['peopleReplies']/years,3) if years else None
    z['majorDecisionsPer100Years']=round(100*z['majorDecisions']/years,3) if years else None
    return z
out={k:aggregate(v) for k,v in groups.items()}
assert out['all']['years']==checkpoint['annualYears']
observed=set(out['all']['directorChoices'])
assert observed<=set(authored)
absent={seed:{'title':title,'species':species.get(seed)} for seed,title in authored.items() if seed not in observed}
coverage={'authored':len(authored),'observed':len(observed),'unobserved':absent,'founderSpecies':'human','nonhumanUnobserved':sum(v['species'] not in (None,'human') for v in absent.values())}
# Build an exact batch-level outlier inventory; no per-life attribution.
batch=[]
for e in matched:
    q=aggregate([e]);q['name']=e['name'];q['journalSha256']=e['journalSha256'];q['logSha256']=e['logSha256'];q['cases']=[r['case'] for r in e['rows']]
    # Only report enough evidence to reproduce a batch, not infer individual behavior.
    batch.append({k:q[k] for k in ('name','journalSha256','logSha256','cases','founders','years','eligibleAgeYearsProxy','adultAge18PlusYearsProxy','directorResponses','directorDistinctSeedIds','directorPer100AgeYearsProxy','directorAdultPer100AdultYearsProxy','directorTopFiveShare','directorDeclineFraction','directorChoices','directorOutcomes')})
a.output.write_text(json.dumps({'checkpoint':{'pin':checkpoint['pin'],'tree':checkpoint['tree'],'manifestHash':checkpoint['manifestHash'],'completed':checkpoint['completed'],'annualYears':checkpoint['annualYears'],'exactMatchedBatches':len(matched)},'coverage':coverage,'groups':out,'batches':batch},indent=2)+'\n')
print(json.dumps({'pin':checkpoint['pin'],'rows':len(seen),'years':out['all']['years'],'matchedBatches':len(matched),'responses':out['all']['directorResponses'],'directorDistinctSeedIds':out['all']['directorDistinctSeedIds'],'outcomes':out['all']['directorOutcomes'],'top10':list(out['all']['directorChoices'].items())[:10]}))
