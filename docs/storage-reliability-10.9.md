# 10.9 storage transaction contract

Five save slots remain supported, including offline play. Existing raw save maps,
legacy single-slot keys, and IndexedDB database version 1 remain readable. New
records carry an opaque state revision and monotonic timestamp. A deleted slot
is represented by a small persistent tombstone, not physical record absence.
The tombstone is removed only by a deliberate new commit against its exact
revision; an earlier in-flight autosave cannot overwrite it or a subsequently
recreated identical life. No stored character ages, credits or histories are
rewritten by revision assignment.

## Durable operations

- The app uses the awaited slot APIs for launch/save/delete/fork/restore and
  dynasty handoff, with the exact expected revision captured at load or
  confirmation. A slot's identity includes the life/timeline identity; separate
  source and destination revisions are checked for timeline forks.
- A local runtime queue and browser Web Locks coordinate actual web tabs.
  IndexedDB additionally compares the expected records for all affected slots
  and read-only source dependencies in one transaction before a batch put.
  Same-revision concurrent edits conflict rather than silently overwrite.
- Only complete committed records enter the durable cache. A local mirror may
  fail after the real IndexedDB transaction commits; then the result explicitly
  reports IndexedDB-only durability and the visible warning recommends a
  backup. A failed write with both stores unavailable leaves the last recoverable
  save unchanged and is not presented as success.
- The synchronous compatibility methods can commit a complete local map or
  fail; they cannot synchronously query unseen IndexedDB changes in another
  tab. App paths that may encounter another tab use the awaited APIs instead.
- A Hall succession entry remains an outbox attached to the actual committed
  heir. Metadata acknowledgment advances internal timestamp but not the
  character's state revision; interruption can retry the same archive event.

## Recovery and archives

Startup reconciliation evaluates stored record shape and the application's pure,
non-register migration validator before preferring an IndexedDB candidate.
Malformed newer records cannot displace an older valid durable save; doubtful
data is retained for recovery and flagged. Legacy absent slots cannot prove
whether a prior version intentionally deleted a record or only filled its
localStorage quota, so recovery errs toward retaining valid data. New deletions
have tombstones in both durable stores.

Backups preserve the five explicit slot identities. New single, slot-bundle and
dynasty-bundle envelopes carry schema version 1; legacy unversioned formats
remain readable. Unknown schema versions or extra slot IDs are rejected before
any write. All imported slot payloads validate/migrate before one complete
atomic local map or IndexedDB batch write. Explicit preview revision checks
guard the selected destination(s). No success count or changed visible life is
reported when the slot transaction fails. Hall, achievements, challenge records
and preferences are auxiliary browser keys: they are applied only after the
save transaction commits, with actual successful counts and a warning for any
failed auxiliary writes. An auxiliary-only restore with no actual committed
records fails.

## Playing save status and abrupt closure

The playing header and game menu show the bound slot's Saving, Saved, or
Unsaved status. Saved is acknowledged only after that exact queued character
snapshot's durable compare-and-set succeeds; a newer queued action stays
Saving. Year/era advancement begins its commit immediately, while ordinary
rapid actions retain the short coalescing delay. In-app departure continues
to await a confirmed flush and refuses failed writes.

A browser refresh/close may interrupt an outstanding IndexedDB transaction.
The app requests a flush on visibility/page hide and warns on ordinary
before-unload while progress is pending, but a browser/OS force kill can bypass
these callbacks. Do not claim durability for a pending snapshot: wait for
Saved, or export the current life if Unsaved. An actual forced-teardown
regression with a second tab holding the save Web Lock confirmed that the
previous durable snapshot remains intact while the newer unconfirmed action
can be lost; status must advertise the pending state before that risk window.

## Verification

The node regression suite injects quota failures, blocked IndexedDB writes,
old/invalid records and stale snapshots. The real Chromium transaction runner
uses a temporary isolated browser origin, five actual profiles and two tabs.
It checks one-winner CAS, stale deletion/recreate, signed data surviving
IndexedDB-only commit/reload, corrupt newer candidate rejection, and atomic
all-slot failure with no auxiliary mutation. It never touches a player's
browser or actual save.

Run:
- node --import tsx --test src/engine/storageReliability109.test.ts
- BROWSER_DEPS=... CHROME_BIN=... node --import tsx scripts/check-slot-transactions.mjs

The pre-release 10.8 cloud baseline was 480 legal age-ups across 15 eras and
four difficulty levels, p50/p95 14.08/71.37 ms, migrate 1.50/7.86 ms, and
five largest eight-year snapshots 564,792 UTF-8 bytes. Those measurements are
cloud engine evidence, not physical Android timing or complete long-generation
proof. No performance claim for 10.9 until paired rerun.
