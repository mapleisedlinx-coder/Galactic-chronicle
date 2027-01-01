#!/usr/bin/env python3
"""Read-only closed-prefix comparison: python3 <this file> OLD2712 NEW3384.
No simulation, no runtime mutation, no inference about GUI input or play time.
"""
import collections, hashlib, json, sys
from pathlib import Path
PIN="fee8dcc98221849ce7cb6f085c46d373c5c57c96"
TREE="488749ad8e4fa1549edbab8a07c9a216be18bce5"
MANIFEST="4481b35cfb5c69c6898edca0817b3b6bea41df00e7ae178b6f1e95a15b98c774"
def digest(data): return hashlib.sha256(data).hexdigest()
def records(path, checkpoint_sha, batch_sha, expected):
    root=Path(path); m=(root/"manifest.json").read_bytes(); q=(root/"checkpoint.json").read_bytes()
    assert digest(m)==MANIFEST and digest(q)==checkpoint_sha
    m=json.loads(m); q=json.loads(q)
    assert (m["pin"],m["tree"],q["pin"],q["tree"])==(PIN,TREE,PIN,TREE)
    assert q["completed"]==expected and not (q["blocked"] or q["anomalies"] or q["invalid"])
    wanted={i:(g["era"],g["difficulty"],m["paths"][(i-m["founderStart"])%len(m["paths"])]) for g in m["groups"] for i in g["indices"]}
    h=hashlib.sha256(); rows={}
    for f in sorted((root/"batches").glob("*.jsonl")):
        raw=f.read_bytes();h.update(f.name.encode()+b"\0"+hashlib.sha256(raw).digest());assert raw.endswith(b"\n")
        planned=set(json.loads(f.with_suffix(".indices.json").read_bytes()))
        for l in raw.splitlines():
            r=json.loads(l); i=r["case"]
            assert i not in rows and i in planned and (r["era"],r["difficulty"],r["path"])==wanted[i]
            assert r["pin"]==PIN and r["seed"]==82000+i and r["ambientSeed"]==197000000+i
            assert r["terminal"] and not r["alive"] and r["initialAge"]==0 and r["initialOwner"]==r["finalOwner"]
            assert r["years"]==r["finalAge"] and r["receipts"]==r["years"] and not r["missingReceipts"] and not r["anomalies"]
            rows[i]=r
    assert h.hexdigest()==batch_sha and len(rows)==expected
    assert sum(r["years"] for r in rows.values())==q["annualYears"]==q["receipts"]
    return rows
def info(rows):
    rows=list(rows); age18=[r for r in rows if r["finalAge"]>=18]
    missing=[r for r in rows if r["firstJobId"] is None]
    terminal_job_but_no_field=[{k:r[k] for k in ("case","path","finalAge","finalJob","totalCareerHistory")} for r in missing if r["totalCareerHistory"]>0]
    high=[r for r in rows if r["highestHistoryTier"]>=12]
    return {"n":len(rows),"annualYears":sum(r["years"] for r in rows),"entered":sum(r["entered"] for r in rows),
           "firstJobRecorded":sum(r["firstJobId"] is not None for r in rows),"firstJobFieldMissing":len(missing),
           "missingFirstJobFieldWithHistory":terminal_job_but_no_field,
           "adultTerminal":len(age18),"adultIntendedEntry":sum(r["entered"] for r in age18),
           "adultFirstJobFieldMissing":sum(r["firstJobId"] is None for r in age18),
           "adultFirstJobFieldMissingAndEmptyCareerHistory":sum(r["firstJobId"] is None and r["totalCareerHistory"]==0 for r in age18),
           "careerRowsAbove30":sum(r["totalCareerHistory"]>30 for r in rows),"maximumCareerRows":max(r["totalCareerHistory"] for r in rows),
           "historicalTier12Plus":len(high),"historicalTier12PlusAndTerminalNoCurrentJob":[r["case"] for r in high if not r["finalJob"]]}
def main():
    assert len(sys.argv)==3, __doc__
    prior=records(sys.argv[1],"874940a6cbd23c870f96e85b88288ed6699efb0f14d1efc0af313307f6b61c6b","6458f7bdac99b04e5e3d4552f62d1f19259aca45be0b34de1b599801ea08a3e4",2712)
    current=records(sys.argv[2],"67869c2cb379a1eb2c2ef146598e0874ab5b27d9745b9d492b7045c228896270","5f96a5cf2b3d1221d64f02b5282464cf6e1f516de07d258d289e226125c73c1a",3384)
    assert all(current[i]==r for i,r in prior.items())
    cells=collections.Counter((r["era"],r["difficulty"],r["path"]) for r in current.values())
    print(json.dumps({"runtimePin":PIN,"tree":TREE,"allEarlierRowsUnchanged":True,"cells":{"n":len(cells),"min":min(cells.values()),"max":max(cells.values())},"closed3384":info(current.values()),"new672":info(r for i,r in current.items() if i not in prior)},sort_keys=True,indent=2))
if __name__=="__main__":main()
