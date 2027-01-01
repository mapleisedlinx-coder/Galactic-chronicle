# 11.1 — Identity & Belonging

This milestone adds coherence to the existing life, People, Factions and local-world views, rather than a separate identity currency or navigation tab. Natural birth remains the primary experience; optional older starts and replayed lives must not claim events that never happened in the current worldline.

## Player experience and rules

- Where you were born, where you currently are, your recorded residence and your starting household are distinct facts. Local cultural descriptions explain this world's opportunities and customs, not the character's beliefs, citizenship or species stereotypes. The current caregiver, available activities and community participation use existing factual records and legal gates.
- An independent adult can make a deliberate review of actual affiliation, including choosing neutrality or reconciliation. Membership is distinct from reputation, residence, office, Force ability and genuinely assigned service. Existing obligations and consequences are not erased by changing a label; historical and voluntary youth/role restrictions remain authoritative.
- Actual people can decline an offered reconciliation, ask for space, and respect a boundary. Personal conversation, repair, invitations and family check-ins require appropriate current actors; dead, duplicated, detained or distant contacts cannot be turned into imaginary local encounters. Decisions must apply to the current life and relationship, not a captured old snapshot.
- Contacts may decline an advancement or take a different ambition; their post and local opportunities must be valid for their own life, age, faction and actual whereabouts. Independent relocation uses the contact's actual funds and viable local transport, not the player's wallet or a made-up posting.

## Why this improvement rather than more features?

The [Definitive Edition roadmap](roadmap-to-definitive-13.0.md) already compares successful life and character simulations. For this milestone, the lessons are BitLife's direct readable annual choices, The Sims' autonomous people and explicit relationship responses, and Crusader Kings III's distinction between personal loyalty and institutional power. We apply those lessons as consistency, honest refusal, useful context and fewer false-ready prompts. No extra menu, grind currency, monetization or copied game content is needed.

The bar is an understandable difference between two otherwise similar lives, with ordinary years still advancing, a legitimate neutral or retired life still worth playing, and meaningful personal decisions not silently overridden. Bot coverage can verify real state transitions and invariants, but not demonstrate enjoyment, retention, or competitor superiority.

## Verification

Run the standard release gate (catalog and architecture checks, typecheck, all engine tests, browser and Android CI) and the current-source [release sentinel](release-sentinel-11.0.md). Targeted identity tests cover local presence, residence, guardians, optional quiet years, affiliation and assigned service, and actual actor availability. Keep exact source evidence separate from the two frozen historical audits.

### Legacy continuity

An ordinary heir's recorded birthplace is preserved when it exists. Some old ordinary child snapshots without any recorded birth fields still depend on the existing opening-location fallback; the next movement/resettlement milestone should separate that missing legacy provenance from a necessary starting location. No inferred birth is introduced by a new hypothetical Vault life: a selected child can carry only validated recorded birth evidence, and a named or unproven legacy Vault successor keeps unknown birth across portable saves.
