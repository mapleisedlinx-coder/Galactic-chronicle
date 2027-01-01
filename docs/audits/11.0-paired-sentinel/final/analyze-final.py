#!/usr/bin/env python3
"""Reproduce the report from unchanged complete journals and final worker aggregates."""
import collections, hashlib, json, math, pathlib, re, statistics
R=pathlib.Path(__file__).resolve().parent
OLD=R.parent if (R.parent/'gc-114-90.jsonl').exists() else R.parent/'gc11-paired-sentinel-results'
VERSIONS={'114':('10.14.0','b7f1d4458bb51b5c0ad59ac4e28e8ef18ae4cfdf','baseline'), '110':('11.0.0-initial','ff567fd0ac624777b9cc4c18df2c908ea9cffbc5','candidate'), '110-final':('11.0.0-career-corrections','55fe8346016beac33c0e08c6e38c57693f23f41e','gc11-final-sentinel')}
HARN='df918be54bc2106b823522429151de1f242aad03310f4562426e7c1d0d097c28'
OBSERVER='d7a02d86bd1734b37e9553a7e30dd1205180da42842aaefcd1ff9a0f3f76c890'
LOCK='f807ec80157811258f444f142f6aec1913a9c9ba1b2860389b31a1c8a1eb9419'
PATHS={'civilian','force','military','political','criminal','business'}
FIELDS=['observedYears','mandatoryActiveYears','readyMoments','dueMoments','featuredMoments','quietEligibleYears','directorEligible','directorFeatured','directorNewEligible','directorNewNearRepeat','directorExactContextCount','directorActualChoices','directorActualDeclines','directorActualChapter3','directorActualExplicitClosed','directorExpiries','uniqueEligibleCallbacks','uniqueFeaturedCallbacks','answeredInWindow','explicitDeclinedOrBoundary','expiredEligible','censoredEligible']
CAUSAL=['causalLedgerYears','causalNoNewSourceYears','causalRecordCapYears','causalEffectCapYears','causalRecordsObserved','causalEffectsObserved']

def load(version):
 ver,sha,stem=VERSIONS[version]
 root=R if version=='110-final' else OLD
 f=root/f'gc-{version}-90.jsonl'; data=f.read_bytes(); assert data.endswith(b'\n')
 if version=='114': assert hashlib.sha256(data).hexdigest()=='1111424733ef1ccf0d85ee3ba8146dc2aebf2d9f95f246002b0ec471d7112598'
 if version=='110': assert hashlib.sha256(data).hexdigest()=='94f8dac9b765326f6848ec4add061e5ed071a9699da0ecc75f28e5b687222e83'
 rows=[json.loads(x) for x in data.splitlines()]
 assert len(rows)==90 and [x['case'] for x in rows]==list(range(90))
 assert all(x['seed']==82000+i and x['ambientSeed']==197000000+i and x['alive'] is False and isinstance(x['age'],int) and x['age']>=0 and isinstance(x['highestRank'],int) and math.isfinite(x['credits']) for i,x in enumerate(rows))
 cells=collections.Counter((x['era'],x['path']) for x in rows); assert len(cells)==90 and set(cells.values())=={1} and len({x['era'] for x in rows})==15 and {x['path'] for x in rows}==PATHS
 logf=root/f'{stem}.log'; log=logf.read_bytes(); aggregates=[json.loads(x) for x in log.splitlines() if x.strip()]
 assert [x['dynasties'] for x in aggregates]==[25,50,75,90]
 agg=aggregates[-1]; assert agg['lives']==90 and agg['dynasties']==90 and len(agg['matrix'])==90 and all(x['started']==x['completed']==1 for x in agg['matrix'].values())
 assert set(agg['matrix'])=={x['era']+'/'+x['path'] for x in rows}
 assert sum(x['years'] for x in agg['matrix'].values())==agg['years']
 assert sum(x['entered'] for x in agg['matrix'].values())==sum(x['entered'] for x in rows)
 assert agg['causalLedgerYears']<=agg['years']
 timing=(root/f'{stem}.stderr').read_text(); started=(root/f'{stem}.started').read_text().strip(); ended=(root/f'{stem}.ended').read_text().strip()
 return rows,agg,{'version':ver,'commit':sha,'journal_sha256':hashlib.sha256(data).hexdigest(),'log_sha256':hashlib.sha256(log).hexdigest(),'started':started,'ended':ended,'timing':timing.strip()}

def quantiles(xs):
 xs=sorted(xs)
 def q(p):
  n=(len(xs)-1)*p; i=int(n); return xs[i]+(xs[min(i+1,len(xs)-1)]-xs[i])*(n-i)
 return [round(q(p),2) for p in (.1,.5,.9)]

def combined(rows,agg,meta):
 out={**meta, 'completed_lives':len(rows),'actual_annual_years':agg['years'],'intended_entries':sum(x['entered'] for x in rows),'under_18_terminal':sum(x['age']<18 for x in rows),'negative_terminal_credits':sum(x['credits']<0 for x in rows),'apex_terminal_rank':sum(x['highestRank']>=15 for x in rows),'rank20':sum(x['highestRank']>=20 for x in rows),'age_p10_50_90':quantiles([x['age'] for x in rows]),'credits_p10_50_90':quantiles([x['credits'] for x in rows]),'rank_p10_50_90':quantiles([x['highestRank'] for x in rows]),'rhythm_totals':{k:sum(x[k] for x in rows) for k in FIELDS},'causal_ledger':{k:agg[k] for k in CAUSAL},'other_actual_aggregate':{k:agg[k] for k in ['promotions','dutyProofs','fieldProofs','restores','businessYears','businessActions','settlementActions','settlementCompleted','venuePurchases','venueRevenueChecks','guardianTransitions','dynastyHandoffs','directorChoices','directorOutcomes','peopleChoices']},'paths':{p:{'n':len(sub), 'entered':sum(x['entered'] for x in sub),'terminal_age_p10_50_90':quantiles([x['age'] for x in sub]),'terminal_cash_p10_50_90':quantiles([x['credits'] for x in sub]),'highest_rank_p10_50_90':quantiles([x['highestRank'] for x in sub])} for p in sorted(PATHS) if (sub:=[x for x in rows if x['path']==p])}}
 t=out['rhythm_totals']; yr=max(1,t['observedYears']); out['rhythm_rates']={'quiet_eligible_pct':round(100*t['quietEligibleYears']/yr,2),'mandatory_active_pct':round(100*t['mandatoryActiveYears']/yr,2),'ready_per_observed_year':round(t['readyMoments']/yr,3),'director_choices_per_observed_year':round(t['directorActualChoices']/yr,3),'new_near_repeat_pct':round(100*t['directorNewNearRepeat']/max(1,t['directorNewEligible']),2),'exact_context_pct':round(100*t['directorExactContextCount']/max(1,t['directorNewEligible']),2),'callback_answered_pct':round(100*t['answeredInWindow']/max(1,t['uniqueEligibleCallbacks']),2)}
 return out


versions={k:load(k) for k in VERSIONS}
report={'protocol':'one original ordered process per exact version, 90 matched human founders, Standard, six adaptive tracks across 15 eras. Reuse exact prior two completed journals; no regrouped partials and no duplicate baseline.', 'worker_sha256':HARN,'observer_sha256':OBSERVER,'lock_sha256':LOCK,'node_version':'v24.24.0','command':'nice -n 10 node --import tsx scripts/check-lifetimes.mjs 90 0 --definitive --work-policy=adaptive --difficulty=standard --seed-ambient --rhythm-journal=/tmp/gc-110-final-90.jsonl','versions':{k:combined(*data) for k,data in versions.items()},'comparisons':{}}
for prior in ('114','110'):
 a,aa,_=versions[prior]; b,ba,_=versions['110-final']
 for x,y in zip(a,b): assert all(x[k]==y[k] for k in ('case','seed','ambientSeed','era','path'))
 changed=[{'case':x['case'],'era':x['era'],'path':x['path'],'prior':{k:x[k] for k in ('age','credits','highestRank','entered')},'final':{k:y[k] for k in ('age','credits','highestRank','entered')}} for x,y in zip(a,b) if any(x[k]!=y[k] for k in ('age','credits','highestRank','entered'))]
 report['comparisons'][prior]={'exact_equal_full_journal_rows':sum(x==y for x,y in zip(a,b)), 'changed_terminal_outcomes':len(changed),'changed_terminal_rows':changed,'paired_differences':{k:{'lower':sum(y[k]<x[k] for x,y in zip(a,b)),'same':sum(y[k]==x[k] for x,y in zip(a,b)),'higher':sum(y[k]>x[k] for x,y in zip(a,b)),'delta_p10_50_90':quantiles([y[k]-x[k] for x,y in zip(a,b)])} for k in ('age','credits','highestRank')},'entry_changes':{'lost':sum(x['entered'] and not y['entered'] for x,y in zip(a,b)),'gained':sum(not x['entered'] and y['entered'] for x,y in zip(a,b))},'matrix_year_changes':sum(aa['matrix'][k]['years']!=ba['matrix'][k]['years'] for k in aa['matrix'])}
for rec in report['versions'].values():
 t=rec['rhythm_totals'];assert sum(t[k] for k in ('answeredInWindow','expiredEligible','censoredEligible'))==t['uniqueEligibleCallbacks']
(R/'comparison-final.json').write_text(json.dumps(report,indent=2,sort_keys=True)+'\n')
print(json.dumps({'versions':{k:{x:y for x,y in v.items() if x not in ('paths','other_actual_aggregate')} for k,v in report['versions'].items()},'comparisons':{k:{x:y for x,y in v.items() if x!='changed_terminal_rows'} for k,v in report['comparisons'].items()}},indent=2))
