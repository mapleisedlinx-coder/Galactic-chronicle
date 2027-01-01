#!/usr/bin/env python3
"""Compare two closed official snapshots only; no writes or simulated cases."""
import collections, json, pathlib, sys
def load(path):
    root=pathlib.Path(path)
    cp=json.loads((root/'checkpoint.json').read_text())
    rows={}
    for f in sorted((root/'batches').glob('*.jsonl')):
        for line in f.read_text().splitlines():
            if not line.strip(): continue
            r=json.loads(line); i=r['case']
            assert i not in rows and r['initialOwner']==r['finalOwner']
            rows[i]=r
    assert len(rows)==cp['completed']==len({r['initialOwner'] for r in rows.values()})
    return rows
old,new=map(load,sys.argv[1:])
assert all(new[i]==r for i,r in old.items()),'Prior terminal observations changed or missing.'
delta=[r for i,r in new.items() if i not in old]
minor=[r for r in delta if r['finalAge']<18]
print(json.dumps({
    'unchangedOldRows':len(old), 'newRows':len(delta),
    'newAnnualYears':sum(r['years'] for r in delta),
    'newAnnualReceipts':sum(r['receipts'] for r in delta),
    'newByDifficulty':dict(collections.Counter(r['difficulty'] for r in delta)),
    'newMinorDeathsByDifficulty':dict(collections.Counter(r['difficulty'] for r in minor)),
    'newMinorCases':[{k:r[k] for k in ('case','era','difficulty','finalAge','finalYear','finalEra')} for r in sorted(minor,key=lambda r:r['case'])],
    'journalFields':sorted(set().union(*(r.keys() for r in new.values())))
},indent=2))
