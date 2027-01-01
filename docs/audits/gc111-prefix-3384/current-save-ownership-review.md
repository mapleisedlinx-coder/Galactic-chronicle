# Current 10.13 candidate: save ownership and inherited ledgers

Independent narrow static review of candidate `efd098e44081b78f59f341e12308273dbd1f50d7` / tree `4771642605c3b4188962adf7e08723ffa74e4ebc`. Not an official founder simulation, no production edits, no release decision.

- **Durable handoff:** `GameStateContext.commitSuccession` waits for any in-flight save, requires exact latest parent object and currently active slot, and reads that owning session's exact persisted revision. The slot transaction checks current durable parent identity and timeline, verifies current signed parent disclosure against actual balance, then commits the heir and optional Hall outbox on that revision. A failed transaction does not acknowledge the new heir. Historic receipt disclosure is separate from transferable assets.
- **Save and fork:** `migrateCharacterState` reconstructs the guardian scene from its current owner/route/year/age/era/site/warning, accepts genuine prior completed records, and validates current credit and replay ownership. The fork allocates a distinct route, rebinds active guardian/credit/replay/director models, and retains historical original-route evidence without authorizing a prior-route active choice. The timeline insertion targets a vacant destination on a durable CAS while verifying original source owner and route.
- **Callbacks and succession:** current conversation eligibility and quotes are regenerated from actual actor ID/identity, both sites, current route, year, and source. Old ticket is rejected on a different route. Successor begins with fresh account/debt state and does not carry predecessor bonds as personal interactions; child mortality setting persists, and replay continuation uses a separate owner/route and pinned rules. Existing custody, guardian and estate tests remain separate independent paths.
- **Limits:** historical receipt reading validates shape and scoped facts, not cryptographic proof that arbitrary manually combined external JSON originated in actual gameplay. The closed founder sample records neither guardian nor handoff records. The focused checks below are not exhaustive IndexedDB, device or family lifecycle coverage. No naturally reproduced material new stale owner or inherited ledger defect was found by this narrow review.

Three small existing regression probes run together, all passed (7.0 s total on the reviewed candidate):

```sh
node --import tsx --test --test-name-pattern='real scholar replay pins|actual childhood care creates|signed predecessor overdraft is disclosed' \
  src/engine/guardianIntegrated112.test.ts \
  src/engine/callbackRhythm113.test.ts \
  src/engine/legacyHandoff.test.ts
```

Results: actual childhood care memory survives genuine annual progression/reload/fork and old ticket is rejected; real scholar replay retains child policy and both routes resolve actual care independently; actual early and posthumous estate previews/receipts match signed parent balance and note principal separately, successor has no inherited liability, old/malformed optional metadata migration remains safe.
