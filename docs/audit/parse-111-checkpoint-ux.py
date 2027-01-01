#!/usr/bin/env python3
"""Read-only reproduction of closed 2712-founder 10.11 UX evidence.

Usage: python3 docs/audit/parse-111-checkpoint-ux.py /path/to/closed/audit/bulk-111
Rejects every different checkpoint. It does not run the game, mutate storage,
or infer human play, UI clicks, quiet/required decisions, or cause of death.
"""
import collections
import hashlib
import json
import math
from pathlib import Path
import sys

PIN = "fee8dcc98221849ce7cb6f085c46d373c5c57c96"
TREE = "488749ad8e4fa1549edbab8a07c9a216be18bce5"
MANIFEST = "4481b35cfb5c69c6898edca0817b3b6bea41df00e7ae178b6f1e95a15b98c774"
CHECKPOINT = "874940a6cbd23c870f96e85b88288ed6699efb0f14d1efc0af313307f6b61c6b"
BATCHES = "6458f7bdac99b04e5e3d4552f62d1f19259aca45be0b34de1b599801ea08a3e4"

def sha(data):
    return hashlib.sha256(data).hexdigest()

def quantiles(values):
    ordered = sorted(values)
    return dict(zip(("min","p10","p50","p90","p95","p99","max"),
        [ordered[0], *[ordered[math.ceil(len(ordered)*p)-1] for p in (.1,.5,.9,.95,.99)],ordered[-1]]))

def main():
    assert len(sys.argv)==2, __doc__
    root=Path(sys.argv[1])
    manifest_raw=(root/"manifest.json").read_bytes()
    checkpoint_raw=(root/"checkpoint.json").read_bytes()
    assert sha(manifest_raw)==MANIFEST and sha(checkpoint_raw)==CHECKPOINT
    manifest=json.loads(manifest_raw); checkpoint=json.loads(checkpoint_raw)
    assert (manifest["pin"], manifest["tree"])==(PIN,TREE)
    assert (checkpoint["pin"],checkpoint["tree"],checkpoint["manifestHash"])==(PIN,TREE,MANIFEST)
    want={i:(g["era"],g["difficulty"],manifest["paths"][(i-manifest["founderStart"])%len(manifest["paths"])])
          for g in manifest["groups"] for i in g["indices"]}
    assert len(want)==manifest["goal"]==15000
    digest=hashlib.sha256(); rows=[]; seen=set()
    batches=sorted((root/"batches").glob("*.jsonl"))
    for file in batches:
        raw=file.read_bytes()
        digest.update(file.name.encode()+b"\0"+hashlib.sha256(raw).digest())
        assert raw.endswith(b"\n"), file
        indices=set(json.loads(file.with_suffix(".indices.json").read_bytes()))
        for line in raw.splitlines():
            r=json.loads(line); i=r["case"]
            assert i not in seen and i in indices, (file,i)
            assert (r["era"],r["difficulty"],r["path"])==want[i]
            assert (r["seed"],r["ambientSeed"],r["pin"])==(82000+i,197000000+i,PIN)
            assert r["initialAge"]==0 and r["initialOwner"]==r["finalOwner"]
            assert r["terminal"] is True and r["alive"] is False
            assert r["years"]==r["finalAge"] and r["receipts"]+r["missingReceipts"]==r["years"]
            assert not r["anomalies"]
            seen.add(i);rows.append(r)
    assert digest.hexdigest()==BATCHES
    assert len(rows)==len(seen)==len({r["initialOwner"] for r in rows})==checkpoint["completed"]==2712
    assert len(batches)==134 and not checkpoint["blocked"] and not checkpoint["invalid"] and not checkpoint["anomalies"]
    assert sum(r["years"] for r in rows)==checkpoint["annualYears"]
    assert sum(r["receipts"] for r in rows)==checkpoint["receipts"]
    paths={}
    for path in manifest["paths"]:
        rr=[r for r in rows if r["path"]==path]
        paths[path]={"n":len(rr),"entered":sum(r["entered"] for r in rr),
                     "firstJobFieldPopulated":sum(r["firstJobId"] is not None for r in rr),
                     "adultTerminalNotEntered":sum(not r["entered"] and r["finalAge"]>=18 for r in rr)}
    cells=collections.Counter((r["era"],r["difficulty"],r["path"]) for r in rows)
    adult=[r for r in rows if r["finalAge"]>=18]
    all_sizes=[r["stateBytes"] for r in rows]
    longest=max(r["finalAge"] for r in rows)
    largest=max(rows,key=lambda r:r["stateBytes"])
    output={
        "pin":PIN,"tree":TREE,"manifestSha256":MANIFEST,"checkpointSha256":CHECKPOINT,"batchSetSha256":BATCHES,
        "batches":len(batches),"founders":len(rows),"annualYears":sum(r["years"] for r in rows),
        "annualReceipts":sum(r["receipts"] for r in rows),"missingReceipts":sum(r["missingReceipts"] for r in rows),
        "manifestCells":{"n":len(cells),"min":min(cells.values()),"max":max(cells.values())},
        "perEra":dict(collections.Counter(r["era"] for r in rows)),
        "terminalAges":quantiles([r["finalAge"] for r in rows]),"agesAtMaximum":sum(r["finalAge"]==longest for r in rows),
        "pathEntry":{"entered":sum(r["entered"] for r in rows),"firstJobFieldPopulated":sum(r["firstJobAge"] is not None for r in rows),
                     "adultTerminal":len(adult),"adultEntered":sum(r["entered"] for r in adult),
                     "adultFirstJobFieldMissing":sum(r["firstJobId"] is None for r in adult),"byPath":paths},
        "firstJobAgeCounts":dict(collections.Counter(str(r["firstJobAge"]) for r in rows)),
        "under18TerminalByDifficulty":{m:{"n":sum(r["difficulty"]==m for r in rows),"under18":sum(r["difficulty"]==m and r["finalAge"]<18 for r in rows)} for m in manifest["modes"]},
        "careerHistoryRows":quantiles([r["totalCareerHistory"] for r in rows]),
        "careerHistoryAbove30":sum(r["totalCareerHistory"]>30 for r in rows),"careerHistoryAtLeast50":sum(r["totalCareerHistory"]>=50 for r in rows),
        "terminalStateUtf8Bytes":quantiles(all_sizes),"largestFiveRawBytes":sum(sorted(all_sizes)[-5:]),
        "above1MiB":sum(x>1048576 for x in all_sizes),
        "largestState":{"case":largest["case"],"era":largest["era"],"path":largest["path"],"difficulty":largest["difficulty"],"age":largest["finalAge"],"bytes":largest["stateBytes"]},
        "missingMeasurement":["quiet/required/optional decision counts","intermediate peak save bytes","GUI softlocks, clicks, latency, accessibility","cause of death","human enjoyment/retention"]}
    print(json.dumps(output,indent=2,sort_keys=True))
if __name__=="__main__":
    main()
