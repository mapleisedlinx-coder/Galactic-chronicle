# 10.13 supplemental authored-source eligibility smoke (22 contexts)

Exact production candidate `d3a249604350e46d3963d0f0a2d36d564c951dc3`, tree `534b518601c4c7da0711d7dee6ca8e5d417ccf82`. This is **not** part of the official 15,000 founder or original audit counts. Twenty-two actual generated controlled adult-start lives, one per previously unobserved premise, no annual progression or full lifetime loops. The 2,712-prefix official human-only run observed 106/128 Director premise IDs in aggregate; it did not test nonhuman founders and cannot establish per-life event repetition.

### Method

A separate checkout at the exact candidate was instrumented only with an optional observation callback inside the existing Director `offer` function. It copies the actual candidate IDs/source IDs/weights **after** the unmodified age, life availability, matching, seen, source and cooldown filters and sorting. It does not alter nomination, ranking, states, sources, responses, or authorize a choice. The [observer-only patch](observer-only.patch) identifies the complete QA-only runtime difference. The [QA script](director-source-smoke.qa.ts.txt) is archived as text to avoid treating this observer import as a production dependency. The observer verifies JSON state unchanged; the script also calls actual `directorStories` separately to observe visible selected choices. One actual deterministic creation per context, with an audit-only per-case clock/RNG, using real catalog-permitted species, era and starting age 18. There are no injected seen lists, fake job histories, fabricated source receipts, teleports, or modified eligibility thresholds. The starting-era/planet examples are legal in the engine's catalog, not blanket claims about external franchise chronology.

**Status definitions:** "Eligible, not selected" means the target appeared in the real candidate pool, but existing salience weights selected another premise. It is not a completed or necessarily visible chapter. "Selected and resolved" means the target was also the actual visible scene, and the real decline response was executed for unchanged signed credits and AP, a repeated response refused, and the actual recorded decline preserved after JSON migration. No claim of all 22 organically selected.

### Results

All **22/22** target premises passed the actual candidate eligibility filters, none lacked a lawful setup, **3/22 naturally selected and actually resolved, 19/22 eligible but not selected**. No new gating defect established. Do not increase occurrence quotas on this small controlled sample.

| Target premise | Actual context | Seed | Candidate result |
|---|---|---:|---|
| `diaspora` | twilek · dawn_of_jedi | 113700 | Eligible; selected rent |
| `language` | wookiee · high_republic | 113701 | Eligible; selected citizens |
| `perception` | miraluka · dawn_of_jedi | 113702 | Eligible; selected first-paths |
| `atmosphere` | kel_dor · dawn_of_jedi | 113703 | Eligible; selected shipyards |
| `identity` | droid · great_hyperspace_war | 113704 | Eligible; selected citizens |
| `given-name` | clone · clone_wars | 113705 | Eligible; selected war-post |
| `family-roots` | chiss · old_republic | 113706 | Eligible; selected rent |
| `water-and-home` | mon_calamari · age_of_rebellion | 113707 | Eligible; selected network |
| `heritage` | zabrak · dawn_of_jedi | 113708 | Eligible; selected first-paths |
| `belonging` | togruta · new_sith_wars | 113709 | Eligible; selected quiet-duty |
| `milestones` | mirialan · mandalorian_wars | 113710 | Eligible; selected lake |
| `language-and-place` | rodian · mandalorian_wars | 113711 | Selected, actual decline |
| `public-private` | bothan · age_of_rebellion | 113712 | Eligible; selected shipyards |
| `far-from-home` | lasat · reign_of_empire | 113713 | Eligible; selected independent |
| `identity-tradition` | sith_pureblood · dawn_of_jedi | 113714 | Eligible; selected return |
| `canopy` | kashyyyk · clone_wars, -22 | 113715 | Eligible; selected mixed-community |
| `rain` | kamino · clone_wars, -22 | 113716 | Eligible; selected war-post |
| `heat` | mustafar · clone_wars, -22 | 113717 | Eligible; selected citizens |
| `custom` | dathomir · clone_wars, -22 | 113718 | Eligible; selected mixed-community |
| `homeworld` | ryloth · clone_wars, -22 | 113719 | Selected, actual decline |
| `separation` | cis_separatists · clone_wars, -22 | 113720 | Selected, actual decline |
| `closed-record` | actual divin_-18_1_sec · reign_of_empire, -18 | 113721 | Eligible; selected doctrine-school |

### Exact source details

- Five planet contexts are real birth-planet and current-residence selections during actual creation in Clone Wars, year -22. Kamino is before existing -19 cutoff. No travel or fare required because these are actual starting worlds, not moved characters.
- `separation` came from an actual Clone Wars Separatist-affiliated adult at Onderon. Catalog active faction and actual creation output both verified; real visible decline resolved.
- `closed-record` was unlocked without any synthetic historical ripple. Actual Force-sensitive Imperial adult at Coruscant, Reign of Empire, year -18, completed the existing `executeForcePathAction(...,'pledge_rule_of_two',...)` successfully. The owning engine recorded actual personal source `divin_-18_1_sec` (`force_trial`, secondary thread `forbidden_sith_archives`, pressure delta 5, actual actor and planet, divergence delta 0). The actual Director candidate included this exact source, weight 103; `doctrine-school` was selected instead. This proves the premise can enter the candidate pool from an ordinary real legal source, not that the unplayed closed-record chapter was completed or that a global divergence was enacted.

The 3 resolved cases were `language-and-place` (Rodian), `homeworld` (Ryloth), and `separation` (Separatist). The [results JSONL](results.jsonl) retains per-case actual era/year/species/faction/site, candidate count/weight, actual visible story IDs, and response proof where selected.

### Reproduce

From a separate dependency-installed checkout at `d3a2496`, with the absolute path of this evidence directory saved as `evidence`:

```sh
git apply "$evidence/observer-only.patch"
cp "$evidence/director-source-smoke.qa.ts.txt" ./director-source-smoke.qa.ts
node --import tsx director-source-smoke.qa.ts > /tmp/director-source-smoke.jsonl
```

Only this isolated checkout should receive the observer patch; it must **not** be applied to production. Captured result SHA-256 `25c07af6dbfbf8e55a2bad44c70218a97c174ffbf4b41c808a0a339a8f8f94e8`; observer patch SHA-256 `57cee1fd34a70e732c25d80155be37737168d8ebf7b91b84aa6ed1ad50c5779f`. This evidence is separate from any full release gate or human comparative play, does not change the official simulation denominator, and shows no case requiring a production code patch.
