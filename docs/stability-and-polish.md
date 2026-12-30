# 10.0.6 — Stability & Polish

This release prioritizes life integrity rather than adding new content.

- Import and archive restoration validate and migrate candidates before replacing saved slots. Malformed input does not enter gameplay, and delayed saves cannot write into another slot.
- Mandatory events, milestones and transitions are recovered only when the correct era data is loaded. Valid authored and saved procedural events remain playable, including valid lore options. Completely blocked adult decisions recover without granting rewards.
- Era hydration requires all required registries to load. Title and succession actions can be retried without consuming a decision, overwriting a save or prematurely leaving the previous era.
- Alternate jobs, elected offices and events belong to their own character state instead of a process-wide registry. New forks use owner-specific identifiers; existing identifiers are still read from their owning saved timeline.

Regression gates include malformed save imports, orphan decisions, explicit alternate timeline isolation, retry after a failed catalog fetch, and the regular engine and browser release checks.
