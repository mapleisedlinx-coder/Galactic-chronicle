#!/usr/bin/env python3
"""Read-only exact closed-prefix resource observations; no worker starts."""
from pathlib import Path
import json,statistics,collections,hashlib
f=Path('gc111-prefix-3384-narrative/audit/bulk-111/batches')
o=Path('gc111-bulk-audit/audit/bulk-111/batches')
stats=collections.defaultdict(list)
for p in sorted(f.glob('*.jsonl')):
    q=o/p.name; log=q.with_suffix('.log'); inp=q.with_suffix('.indices.json')
    raw=p.read_bytes()
    if not log.exists() or not inp.exists() or q.read_bytes()!=raw:continue
    rows=[json.loads(l) for l in raw.splitlines()]; n=len(rows)
    lograw=log.read_bytes()
    objs=[json.loads(l) for l in lograw.decode().splitlines() if l.startswith('{')];x=objs[-1]
    if x.get('stage')!='worker-resource':continue
    years=sum(r['years'] for r in rows)
    assert n==x['terminalFounders'] and years==x['annualYears']
    wall=log.stat().st_mtime-inp.stat().st_mtime
    if wall<=0:continue
    cpu=(x['userCPUms']+x['systemCPUms'])/1000
    stats[n].append({'founders':n,'wallSecondsApprox':wall,'cpuSeconds':cpu,'years':years,'rssMiB':x['maxRSSKiB']/1024,'cpuWallRatio':cpu/wall,'name':p.name,'journalSha256':hashlib.sha256(raw).hexdigest(),'logSha256':hashlib.sha256(lograw).hexdigest()})
for n,rows in sorted(stats.items()):
    z={'batchSize':n,'nBatches':len(rows),'years':sum(x['years'] for x in rows),
       'wallMedian':statistics.median(x['wallSecondsApprox'] for x in rows),'cpuMedian':statistics.median(x['cpuSeconds'] for x in rows),
       'cpuPerYear':sum(x['cpuSeconds'] for x in rows)/sum(x['years'] for x in rows),'cpuPerFounder':sum(x['cpuSeconds'] for x in rows)/sum(x['founders'] for x in rows),
       'wallPerYearApprox':sum(x['wallSecondsApprox'] for x in rows)/sum(x['years'] for x in rows),
       'rssMedianMiB':statistics.median(x['rssMiB'] for x in rows),'maxRssMiB':max(x['rssMiB'] for x in rows),
       'cpuWallMedian':statistics.median(x['cpuWallRatio'] for x in rows),'rows':rows}
    print(json.dumps(z,indent=2))
