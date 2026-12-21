## Player changes

<!-- Describe how to reach each change and what happens to an existing save. -->

## Release checklist

- [ ] Check catalogs, TypeScript and the production build. Match the app version to the release notes.
- [ ] Run the [save compatibility smoke tests](../docs/command-and-kin.md#release-checks). Use the original synthetic 6.0 saves.
- [ ] In fleet.json, treatment improves health, clears the injury and blocks repeat treatment after reload. Drydock changes Ready / Repairing / Unavailable from 3 / 4 / 0 to 7 / 0 / 0.
- [ ] In family.json, both routes preserve each Rin's age (72 or 39), Survival difficulty and family history. The 3,000-credit grant pays once.
- [ ] Verify friendly and hostile dispatches, both specialties from one promotion, and the optional Navigator trait over three handovers.
- [ ] Check the three evacuation manifests, delayed rescues and veteran letters, all port endings, year-end links, one inherited promise and three pins beyond twelve generations.
- [ ] Check Chrome at 320, 390 and 1280 pixels. Reach all six goals, family history, awards, career history and ship filters. Inspect station contrast and overflow.
- [ ] Verify the Android package and all required checks before merging. Record the main build number and OTA result after publishing.
