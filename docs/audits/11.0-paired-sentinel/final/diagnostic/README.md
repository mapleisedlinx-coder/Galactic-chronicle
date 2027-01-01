# Military lifetime outlier causal review — cases 44 and 56

**Completed non-counting diagnostic. No new game defect requiring a release blocker is demonstrated by these two traces.** The corrected roles, different lawful historical choices and actual mortality events explain the observed endpoint changes. No broad difficulty/mortality tuning or official audit source change is justified by this evidence.

## Exact reproduction

Both exact sources (`ff567fd0` initial 11.0 and `55fe834` career-corrected 11.0) were replayed from case0 through case56 in one original-order process each with the same Standard definitive adaptive policy, seed-ambient, and frozen source/dependency hashes as the 90-case sentinel. Cases 44 (engine seed82044/ambient197000044) and56 (82056/197000056) only were observed. The diagnostic copy `check-lifetimes-diagnostic.mjs` (SHA256 `965dc2b550de9cbc6c20cadb59f5eb1db092ba734de1db5eaf9951eb47ad223b`) adds read-only JSON snapshot logging before/after actual transitions, successful events and annual settlements, plus terminal history, without invoking game APIs, consuming random values, reading time, writing state or making different decisions. It is not the official worker.

Command in each exact source checkout: `nice -n 10 node --import tsx scripts/check-lifetimes-diagnostic.mjs 57 0 --definitive --work-policy=adaptive --difficulty=standard --seed-ambient --rhythm-journal=/tmp/gc11-diagnostic-[initial|final].jsonl --detail-trace=/tmp/gc11-diagnostic-[initial|final].trace.jsonl`. Both completed normally. **All 57 full terminal journal rows in each replay were byte-for-byte identical to that source's first57 original stored 90-case journal rows.** Initial replay journal SHA256 `da37ec7913b761133ed2060e07599a133619ab00acd2747ca354ee54f70e9496`; corrected `422d733bd5eea2062a546d2aace85766517098505eec7b2e68919dfb6c90214d`. The complete raw trace is losslessly compressed; after decompressing, SHA256 initial `c2f20149b256925ee0a40606cd453cbd07afaccfed442065ad08d08854be1fc9`, corrected `84bd2c5756620a5e614f1721b447618d6ac0bef0049d757cd2152ef560d7b142`. Original sentinel files were untouched; no simulation counts added.

## Case44 — Late Republic military

At age25, before any meaningful observable state divergence apart from chronological/receipt metadata, both sources had the same Mandalorian T4 posting and merit64/cash134,811 at actual event `living_career_promo__lr_mando_clan_scout_army_t5__-24`. The original automated policy selected `lp_promo_bonus_stay` (declined and received actual bonus), while the corrected organic-review options led to `lp_promo_negotiate` (actual paid employment change to T5, merit10, cash145,976). This is a real choice difference, not a diagnosis from endpoint cash.

At Geonosis age27/year−22, both were actually Mandalorian Rally Sergeant T5, local Coruscant recon station, health100, two years of tenure. Both used `geo_def_republic`, whose authored new role is `cw_rep_senate_aide`.

| | Initial 11.0 | Corrected 11.0 |
|---|---|---|
| Actual Geonosis posting | Orbital Drop Staff Sergeant T5, infantry; kept two years/merit71 despite different work specialty, stale recon employer at transition | Galactic Senate Diplomatic Aide T1, real local diplomatic employer; zero inherited tenure/merit; historical highest rank5 retained |
| Actual age30 Order66 situation | Drop Platoon Lieutenant T6, infantry; first offered choice high-tier faction preservation; survives and remains Clone Wars | Senior Trooper (Flight Captain) T2, actual local flight role; first legal choice `o66_rep_empire`; actual continuation Senior Trooper (Naval Ensign) T2, death during historical transition |
| Observed death | Age64/year15, Drop Forces High General T14: “Killed in the line of duty…” | Age30/year−19, “Perished during Order 66 & Declaration of the Galactic Empire…” |

The initial inappropriate T5 cross-specialty carry and ensuing T6 authority made preservation available; the corrected fresh appointment did not confer that authority. The automated policy always selected the first offered actual transition choice. The actual `o66_rep_empire` ordinary historical choice has authored death chance3%, and the corrected trace had health100 before and0 with the actual fatal transition result. This is a normal risk branch of an actually offered choice, after removal of the unearned route, not random mortality introduced by the fix or an invalid age/job salary. Other legitimate player choices can produce different outcomes.

## Case56 — Reign of Empire military

The initial definition of meaningful state matches until actual age19/year0 Yavin choice `yav_imp_loyal`. Both started as Senior Trooper (Wing Commander) T2 with actual Corellia pilot site, one year tenure/merit26, health100.

| | Initial 11.0 | Corrected 11.0 |
|---|---|---|
| Actual Yavin role | Imperial Naval Midshipman T2 (navy), incorrectly transferred pilot tenure/merit and still recorded prior pilot station immediately | Imperial TIE Flight Cadet T1 (same pilot specialty), real local pilot station, retained one year/merit26; no rank invention |
| Age23/year4 before Endor | Imperial Navy Lieutenant T5, navy, one year tenure/merit32; health100 | Imperial TIE Flight Cadet T1, pilot, five years tenure/merit100; health100 |
| Actual Endor choice | `end_imp_first_order`: First Order Orbital Assault Major T5 (different specialty); perishes during Battle of Endor | Same `end_imp_first_order`: First Order Special Forces TIE Pilot T1, same real pilot site; survives historical choice |
| Later/terminal | Death age23/year4 | Age53/year34 actual Theater Marshal (Air) T13 takes high-tier Hosnian preservation; age71/year52 actual peaceful death, highest rank15 |

The same authored Endor choice carries death chance12%; initial actual death is the historical risk outcome (health100→0, “Perished during Battle of Endor…”), and the corrected path survives. The corrected job changes at Yavin alter the subsequent career course and deterministic event/decision trajectory; the actual terminal death causes and branch outcomes are verified. The exact numerical random draw was not instrumented and is not claimed. No illegal automatic prestige or remote employer appears in the corrected transition trace. New-appointment promotions remain subject to actual work proof.

## Decision

Both extreme paired endpoints trace to legitimate differences in corrected role continuity, access to high-tier preservation, and actual historical/military death outcomes; neither proves a new mortality defect. The corrected source's same overall median age73 and rank13, same intended entry status for all90, and no annual causal invariant failures are corroborating but separate summary evidence. A small Standard sentinel is not exhaustive balance evidence, especially across difficulty/species/rare historical routes. Keep controlled source-specific tests and official-audit gates; do not weaken difficulty or adjust historical risk based on these two cases.