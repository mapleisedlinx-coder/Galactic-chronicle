# Galactic Chronicle 8.3.1 · Code guide

This maintenance release keeps the 8.3 save format, storage keys, player controls and game rules. For player instructions, see [A Life Worth Living](a-life-worth-living.md).

## Trace a turn

1. [App](../src/App.tsx) mounts a new game state provider when the player changes timelines. [GameStateContext](../src/context/GameStateContext.tsx) owns the current character, catalog, pending saves and feedback.
2. [useTurnController](../src/hooks/useTurnController.ts) coordinates advancing time. [advanceYear](../src/engine/simulation/advanceYear.ts) runs the simulation in order. Keep the order of annual effects and random draws stable when moving rules.
3. Specialized systems calculate results. For example, [annualEconomy](../src/engine/simulation/annualEconomy.ts) covers the budget and [eventSelection](../src/engine/simulation/eventSelection.ts) chooses events. [useStoryDecisions](../src/hooks/useStoryDecisions.ts) handles player responses.
4. The context commits the resulting character. [saveGame](../src/engine/simulation/saveGame.ts) loads and migrates it. [saveSlots](../src/engine/saveSlots.ts) handles independent timelines.

### Inside a year

[advanceYear](../src/engine/simulation/advanceYear.ts) handles life changes and calls [ageRelationships](../src/engine/simulation/annualRelationships.ts) for family, friends and inheritance. [tickAnnualSystems](../src/engine/simulation/annualSystems.ts) updates the linked systems in sequence. An era transition takes priority over [ordinary annual events](../src/engine/simulation/annualEvents.ts). Both paths run [year settlement](../src/engine/simulation/yearSettlement.ts) once.

Use [Chronicle entries](../src/engine/chronicle/entries.ts) for new memories. Keep the newest entries first and preserve the order of simultaneous awards. The shared limit is 120 entries.

## Where to make changes

| Area | Start here |
| --- | --- |
| Public game functions and save types | [engine.ts](../src/engine/engine.ts) and [types.ts](../src/engine/types.ts) re-export implementations and [model contracts](../src/engine/model/) |
| Save slots, imports and dynasty backups | [saves](../src/engine/saves/) behind the [saveSlots](../src/engine/saveSlots.ts) interface |
| Household, relationships, daily activities and work | [household](../src/engine/household/), [personal](../src/engine/personal/), [daily](../src/engine/daily/), [workplace](../src/engine/workplace/) |
| New lives, education, jobs, travel, health, markets and retirement | [simulation](../src/engine/simulation/) |
| World evolution, politics, the Force and Senate | [livingGalaxy](../src/engine/livingGalaxy/), [governance](../src/engine/governance/), [institutions](../src/engine/institutions/) |
| Military, fleets and assignments | [military](../src/engine/military/), [spaceBattle](../src/engine/spaceBattle/), [operations](../src/engine/operations/) |
| Ships, companions, pursuits and player stories | [frontier](../src/engine/frontier/), [expansion](../src/engine/expansion/), [saga](../src/engine/saga/), [sandbox](../src/engine/sandbox/) |
| Prose, mini-games and music | [narrative](../src/engine/narrative/), [minigames](../src/engine/minigames/), [audio](../src/engine/audio/) |
| App actions, navigation and keyboard handling | [hooks](../src/hooks/), [lazy views](../src/app/lazyViews.ts) and [modal reducer](../src/engine/uiModalReducer.ts) |
| Desktop navigation and gestures | [DesktopNavigation](../src/app/DesktopNavigation.tsx), [SwipeWorkspace](../src/app/SwipeWorkspace.tsx) and [navigation rules](../src/engine/navigation/) |
| Screen state and individual views | [title](../src/components/title/), [life](../src/components/life/), [career](../src/components/career/), [chronicle](../src/components/chronicle/), [fleet](../src/components/fleet/) |

[engine.js](../src/engine.js) and [ui.js](../src/ui.js) keep older JavaScript clients working. Inside the engine import the owning module directly. Expose new public functions at the existing entry point when the UI needs them. Use type-only imports for model references. Keep display logic in React. The panel hook holds selections and drafts across tab changes. Each child view declares the fields it reads with TypeScript's Pick.

[Catalog loading](../src/engine/simulation/catalogLoader.ts) caches jobs and events by era. Clear one era to refresh its content, or clear all caches to include shared catalogs. A failed refresh retains the last successful read. [Numeric limits](../src/engine/limits.ts) distinguish fractional values from rounded counts.

## Verification

Use Node 22 and run the same checks as the Android workflow from the repository root.

```sh
npm install --legacy-peer-deps
npm run smoke
npm run build
node scripts/check-reimagined.mjs
```

The smoke check verifies release metadata, catalogs, assets, TypeScript and the full game test suite. The [architecture check](../scripts/check-architecture.mjs) follows static runtime imports across the app, checks lazy modules independently and rejects dependencies from the simulation into React screens. [Module contracts](../src/engine/moduleContracts.test.ts) cover API identity, cache behavior, numeric rules and modal groups.

The browser suite needs Chrome and playwright-core. Set `CHROME_BIN` to use another Chromium executable. It uses temporary profiles and exercises touch controls and save restoration at 320, 390 and 1280 pixels. For a longer simulation run, use `node --import tsx scripts/check-lifetimes.mjs 1000`.

Pull requests also build an Android package. Merging to main publishes to the automatic updater. Set the version in [package.json](../package.json) and [release notes](../src/data/release_notes.json). Android and the in-game updater read the package version.

For regional causes and future data-only expansions, follow the [Connected Galaxy expansion contract](connected-galaxy-contract.md).
