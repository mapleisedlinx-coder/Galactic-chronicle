import json, pathlib, hashlib, math, collections, statistics, sys
base=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'gc111-bulk-audit/audit/bulk-111')
raw=(base/'manifest.json').read_bytes(); m=json.loads(raw); cp=json.loads((base/'checkpoint.json').read_bytes()); assert hashlib.sha256(raw).hexdigest()==cp['manifestHash']; expected={i:(g['era'],g['difficulty'],m['paths'][i%6]) for g in m['groups'] for i in g['indices']}; rows={}; invalid=[]
for f in sorted((base/'batches').glob('*.jsonl')):
 data=f.read_bytes(); lines=data.split(b'\n'); lines.pop()
 for n,line in enumerate(lines,1):
  if not line.strip():continue
  try:
   r=json.loads(line); i=r['case']; valid=expected.get(i)==(r['era'],r['difficulty'],r['path']) and r['pin']==m['pin'] and r['seed']==82000+i and r['ambientSeed']==197000000+i and r['initialAge']==0 and r['terminal'] is True and r['alive'] is False and r['initialOwner']==r['finalOwner'] and type(r['years']) is int and r['years']>=0 and r['finalAge']>=0 and math.isfinite(r['finalCash']) and type(r['receipts']) is int and 0<=r['receipts']<=r['years'] and r['receipts']+r.get('missingReceipts',0)==r['years'] and isinstance(r['anomalies'],list) and i not in rows
   if not valid:raise ValueError('invalid/duplicate')
   rows[i]=r
  except Exception as e:invalid.append((f.name,n,str(e)))
assert not invalid,invalid
# Do not report active extra rows; only an exact checkpoint matched to complete rows.
# Coordinator progresses monotonically in each cell by case index. Ignore additional
# valid terminal rows after the latest atomic checkpoint, verify all checkpoint cell aggregates.
raw_count=len(rows)
bycell=collections.defaultdict(list)
for r in rows.values():bycell[r['era']+'/'+r['difficulty']].append(r)
rows={}
for cell,d in cp['byGroup'].items():
 a=sorted(bycell[cell],key=lambda r:r['case'])[:d['complete']]
 assert len(a)==d['complete'] and sum(r['years'] for r in a)==d['annualYears'] and sum(r['receipts'] for r in a)==d['receipts'] and sum(len(r['anomalies']) for r in a)==d['anomalies'] and sum(r['entered'] for r in a)==d['entered'] and sum(r['finalAge']<18 for r in a)==d['minorDeaths'] and (statistics.median([r['finalCash'] for r in a]) if a else None)==d['medianFinalCash'] and max([r.get('highestActualRank',0) for r in a],default=0)==d['maxRank'] and sum(r['finalCash']<0 for r in a)==d['negativeEnds'],(cell,d)
 rows.update((r['case'],r) for r in a)
assert len(rows)==cp['completed'],(len(rows),cp['completed'])
print('valid extra terminal rows excluded because not in atomic checkpoint:',raw_count-len(rows))
assert sum(r['years'] for r in rows.values())==cp['annualYears']; assert sum(r['receipts'] for r in rows.values())==cp['receipts']; assert all(sum(r['era']+'/'+r['difficulty']==g for r in rows.values())==d['complete'] for g,d in cp['byGroup'].items())
rs=list(rows.values())
def p(a,q=.5):
 a=sorted(a); h=(len(a)-1)*q; z=int(h); return (a[z]+(a[min(z+1,len(a)-1)]-a[z])*(h-z)) if a else None
def summarize(a):
 n=len(a); adult=[r for r in a if r['finalAge']>=18]; entered=[r for r in a if r['entered']]; age15=[r for r in a if r['finalAge']>=16]; minor=[r for r in a if r['finalAge']<18]; nojob=[r for r in a if not r['entered']]; return [n,len(minor),sum(r['finalAge']<4 for r in a),len(entered),len(adult),sum(r['entered'] for r in adult),len(age15),sum(r['entered'] for r in age15),p([r['firstJobAge'] for r in entered if r['firstJobAge'] is not None]),p([r['finalCash'] for r in a]),p([r['finalCash'] for r in adult]),p([r['finalCash'] for r in adult],.9),sum(r['finalCash']<0 for r in adult),sum(r['finalCash']>=1000000 for r in adult),sum(r['annualPension']>0 for r in adult),p([r['highestActualRank'] for r in entered]),len([r for r in nojob if r['finalAge']<18])]
print('checkpoint',cp['completed'],cp['annualYears'],cp['receipts'],len(cp['anomalies']),cp['remaining']); print('columns: n minor under4 entered adults adultEntered age16plus entered16plus medFirstJob medCashAll medCashAdult p90CashAdult adultNeg adultMillion adultPension medianActualRank minorNoJob')
for k in (None,'difficulty','era','path'):
 print('\nGROUP',k)
 for key in sorted(set(r[k] for r in rs)) if k else ['all']:
  a=[r for r in rs if not k or r[k]==key]; print(key,*summarize(a))
print('\nERA DIFFICULTY CELLS (n minor adult entry)')
for g in m['groups']:
 a=[r for r in rs if r['era']==g['era'] and r['difficulty']==g['difficulty']];
 if a:
  z=summarize(a); print(g['era'],g['difficulty'],z[0],z[1],z[4],z[5])
print('\nCases without job that reached adult age')
for r in sorted([x for x in rs if x['finalAge']>=18 and not x['entered']],key=lambda x:-x['finalAge']):print(r['case'],r['era'],r['difficulty'],r['path'],r['finalAge'],r['initialFaction'],r['finalCash'],r['annualSalary'],r['highestActualRank'])
print('\nTop 10 adult cash');
for r in sorted([x for x in rs if x['finalAge']>=18],key=lambda x:-x['finalCash'])[:10]:print(r['case'],r['era'],r['difficulty'],r['path'],r['finalAge'],r['finalCash'],r['annualSalary'],r['annualPension'],r['annualPropertyNet'],r['annualCompanyDividends'],r['highestActualRank'],r['finalJob'])
print('\n bottom 10 adult cash');
for r in sorted([x for x in rs if x['finalAge']>=18],key=lambda x:x['finalCash'])[:10]:print(r['case'],r['era'],r['difficulty'],r['path'],r['finalAge'],r['finalCash'],r['annualSalary'],r['annualPension'],r['highestActualRank'],r['finalJob'])
print('\nminor deaths by age',dict(sorted(collections.Counter(r['finalAge'] for r in rs if r['finalAge']<18).items())))
