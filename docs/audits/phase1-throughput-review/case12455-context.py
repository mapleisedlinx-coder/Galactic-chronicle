#!/usr/bin/env python3
"""Read existing diagnostic traces, no fresh founder or official write."""
import json,hashlib,pathlib
def rows(path):return [json.loads(l) for l in pathlib.Path(path).read_text().splitlines() if l.strip()]
root=pathlib.Path('gc111-prefix-3384-narrative/audit/bulk-111/batches')
journal=next(root.glob('new_sith_wars-survival-12450-*.jsonl'))
raw=journal.read_bytes();original=rows(journal);case=12455
idx=[r['case'] for r in original]
solo=next(r for r in rows('/tmp/gc113-case12455-rows.jsonl') if r['case']==case)
batch=rows('/tmp/gc113-case12455-batch-rows.jsonl')
expected=[r for r in original if r['case'] in [x['case'] for x in batch]]
assert batch==expected,'original exact prefix diagnostics differ'
a=[r for r in rows('/tmp/gc113-case12455-yearly.jsonl') if r['i']==case]
b=[r for r in rows('/tmp/gc113-case12455-batch-yearly.jsonl') if r['i']==case]
raw_diff=next((x,y) for x,y in zip(a,b) if x['chronicle']!=y['chronicle'])
nonid_diff=next((x,y) for x,y in zip(a,b) if any(x[k]!=y[k] for k in x if k not in {'chronicle','history','lines'}))
line_diff=next((x,y) for x,y in zip(a,b) if x['lines']!=y['lines'])
trace_a=rows('/tmp/gc113-case12455-actions.jsonl');trace_b=rows('/tmp/gc113-case12455-batch-actions.jsonl')
actions_a=[r for r in trace_a if r['age']==19];actions_b=[r for r in trace_b if r['age']==19]
z={'journal':journal.name,'journalSha256':hashlib.sha256(raw).hexdigest(),'originalOrderedCases':idx,'targetIndexZeroBased':idx.index(case),'exactReproducedPrefix':[r['case'] for r in batch],
 'solo':{k:solo[k] for k in ('seed','ambientSeed','initialOwner','finalAge','finalCash','years','stateBytes')},
 'batch':{k:batch[-1][k] for k in ('seed','ambientSeed','initialOwner','finalAge','finalCash','years','stateBytes')},
 'firstRawChronicleDifference':{'age':raw_diff[0]['age'],'year':raw_diff[0]['year'],'solo':[(v['id'],v['title']) for v in raw_diff[0]['chronicle']],'batch':[(v['id'],v['title']) for v in raw_diff[1]['chronicle']]},
 'firstNonIdAnnualDifference':{'age':nonid_diff[0]['age'],'year':nonid_diff[0]['year'],'fields':{k:{'solo':nonid_diff[0][k],'batch':nonid_diff[1][k]} for k in nonid_diff[0] if k not in {'chronicle','history','lines'} and nonid_diff[0][k]!=nonid_diff[1][k]}},
 'age19Actions':{'solo':actions_a,'batch':actions_b},
 'firstReceiptLinesDifference':{'age':line_diff[0]['age'],'year':line_diff[0]['year'],'solo':line_diff[0]['lines'],'batch':line_diff[1]['lines']}}
print(json.dumps(z,indent=2))
