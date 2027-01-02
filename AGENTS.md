# Galactic Chronicle

For game design, planning and upgrades, start with the [roadmap to Definitive Edition 13.0](docs/roadmap-to-definitive-13.0.md). The [10.4–10.14 roadmap](docs/roadmap-10.4-10.14.md) and historical [Living Galaxy roadmap](Comprehensive%20Upgrade.md#living-galaxy-roadmap) provide earlier context, not the current release order.

The roadmaps record design intent. Check [release notes](src/data/release_notes.json), the current implementation, tests, and actual published update manifest for what has shipped. The user's current request sets the scope. A roadmap entry alone does not authorize publication.

## Coordinating a release

Use one publishing coordinator and isolated specialist checkouts. In each handoff, record the exact base SHA, scope and owned files, candidate commit/tree, actual completed evidence and remaining gates, any release hold, last verified delivered version, and next action. Do not start a competing release from a stale branch or bypass a known hold. Report findings and validation with their actual scope; an unrun test or incomplete simulation is not a pass. Preserve shared audit evidence and avoid duplicating expensive runs when the exact runtime and evidence are already verified.

For continuity, when a milestone ships, link its implementation or player guide from the roadmap and leave unfinished items visible.
