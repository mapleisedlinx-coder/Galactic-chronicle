# 10.3 — Legacy

This update makes succession and the family archive safer and more personal. The [original design proposal](roadmap-10.3.md) is the target, not a list of features magically implemented by a version number. The [10.4–10.14 roadmap](roadmap-10.4-10.14.md) develops the next sequence.

## Player experience

- Compare the early-transfer and after-death consequences for real children, including estate deductions, legal corporate allocations and exact personal asset IDs. Confirm a still-eligible heir; an exhausted lifespan, stale life/slot, unavailable catalog or failed durable save must not lead to a fictitious successful transfer.
- The actual handoff creates a versioned receipt in the successor's save. The new life can see calculated inheritance versus actual heir starting assets. The successor has their own personal age, identity and qualifications rather than the parent's title.
- My Life's Story Saga offers up to three selections from factual original milestones or completed career chapters. The new generation can honor, choose a different path, keep the memory, or record an intention to seek a genuinely available contact through normal mechanics. Six source-conditioned legacy followups use documented career, retirement, community, family ties, promises and ambitions, with optional honor, reform, decline or closure outcomes. Memory reflections do not mint an entitlement.
- Family Tree dossiers and the Chronicle use recorded life IDs, dates and actual milestones rather than merging by name or portraying a retired parent as dead. Existing share/download controls export a factual multi-life appendix. End-of-life review provides a meaningful independent ending even without a playable heir.
- The separate Dynastic Vault scenario is explicitly marked fictional: its customized name, era and Vault legacy grants are not the real documented child's estate.

## Integrity

Succession preparation does not mutate the Hall. The active slot's complete documented successor is saved before changing the live character and updating the Hall. A committed slot outbox retains the exact prepared Hall entry and retries interrupted acknowledgment without recreating already acknowledged deleted entries. Failed durable writes retain the original life, and a clean retry applies the handoff once. A storage-full message tells the player how to recover instead of silently pretending that a memory-only save is permanent. Older saves without a receipt do not acquire a fabricated one. Keep the existing 120-entry recent chronicle and separate bounded historical facts.

The candidate is validated by focused receipt, all-five-will, source-memory and identity tests; existing family-realism browser coverage includes actual early/posthumous estate comparison, failed-storage injection, successful retry, immediate reload and retained receipt. All standard release gates remain mandatory.

## Scope boundaries

The original Legacy proposal also envisages extensive institution/deed-specific encounters, richer historical lineage, and longer replay campaigns. This release works with existing authoritative institution, world, relationship, career and estate systems. Later iterations can deepen these without copying history or minting authority. Physical-device performance and extended playthrough depth must be reported from actual measured runs, not assumed from passing unit tests.
