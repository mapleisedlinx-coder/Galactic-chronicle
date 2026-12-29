# 9.5.4 — Precision & Performance

Stability first, while preserving gameplay depth. These are code- and playthrough-confirmed issues, not a claim that every device or all possible game states have been exhaustively tested.

| Finding | Change |
| --- | --- |
| The career registry, application engine and pinned goal independently calculated prerequisites. Base-stat labels could contradict effective stats from gear, injury, Force powers or lore; UI alignment used ±25 instead of the real ±20. | A single canonical checklist covers actual role, tier, age, faction, company, location, effective stats and Force restrictions. Education text is clearly recommended background rather than a fictitious fulfilled gate. |
| An eligible-only scan repeated the whole effective-stat computation per job. | Per-snapshot batch checker shares stat and tier calculations with the recruiter; no persistent or cross-character cache. Finder deduplication uses a single linear pass. |
| A map, career or exchange button often quoted undiscounted transport while the actual selected route charged a different amount. A single click rebuilt all 178 destination entries. | The interactive route quote is the same gate and fare used by the voyage resolver. It exposes the normal first 0-AP trip and additional 1-AP trips, prevents duplicate voyages or mandatory decision bypass, and handles range. Single-target jumps and residence returns quote only their destination; full maps reuse one route context. Actual age-16 navigation matches the engine's existing solo-travel gate, without bypassing underage controls. |
| Exchange suggestions ranked gross price spreads and could recommend routes that were unprofitable given slots or fare. | Rank projected incremental net versus selling locally (held crates plus affordable new crates, less one-way passage). Show gross spread, break-even crates, projected units, net, route fare and AP separately. This is a current-price forecast, not guaranteed profit after encounters. Underage contraband recommendations are absent. |
| Non-finite or fractional quantity requests could produce non-finite credits and cargo/shares; zero crate requests silently became one. | Three distinct trade systems keep their actual inventories but share positive whole-unit validation. Malformed AP costs and non-finite grants are rejected. No credits, inventory or AP are mutated for rejected transactions. |

## Reproducible performance measurements

Run `node --import tsx scripts/profile-quality.mjs` in the repo. On the development machine, a 775-job late-life fixture with lore bonuses and 30 career-history entries had a **43.68 ms median** original eligibility scan, compared with **5.90 ms** batched, identical result digest `a511b28b5e3f2933` (12 iterations after warm-up, not a physical Android benchmark). A single destination's quote measured **0.027 ms** versus the original 0.833 ms full atlas calculation. Route quote semantics intentionally differ from the old base-fare map. The full route-adjusted map measured 0.764 ms. The market forecast now does more accounting, so no claim that all computations got faster.

Tests include 29,373 job/life combinations across 15 eras, independent numeric failure cases, every route quote in the 178-world fixture, AP/range/age/mandatory-decision interlocks, and a browser fixture checking the actual career, trade and map UI.
