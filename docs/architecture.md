# Galactic Chronicle 6.1.1 · Code guide

This maintenance release keeps the 6.1 save schema, storage keys, player controls and game rules. It separates the simulation from the React screens. For player instructions, see [Command & Kin](command-and-kin.md).

## Trace a turn

1. [App](../src/App.tsx) mounts a new game state provider when the player changes timelines. [GameStateContext](../src/context/GameStateContext.tsx) owns the current character, catalog, pending saves and feedback.
2. [useTurnController](../src/hooks/useTurnController.ts) coordinates advancing time. [advanceYear](../src/engine/simulation/advanceYear.ts) runs the simulation in order. Keep the order of annual effects and random draws stable when moving rules.
3. Specialized systems calculate results. For example, [annualEconomy](../src/engine/simulation/annualEconomy.ts) covers the budget and [eventSelection](../src/engine/simulation/eventSelection.ts) chooses events. [useStoryDecisions](../src/hooks/useStoryDecisions.ts) handles player responses.
4. The context commits the resulting character. [saveGame](../src/engine/simulation/saveGame.ts) loads and migrates it. [saveSlots](../src/engine/saveSlots.ts) handles independent timelines.

## Where to make changes

| Area | Start here |
| --- | --- |
| Public game functions and save types | [engine.ts](../src/engine/engine.ts) and [types.ts](../src/engine/types.ts) re-export implementations and [model contracts](../src/engine/model/) |
| New lives, education, jobs, travel, health, markets and retirement | [simulation](../src/engine/simulation/) |
| World evolution, politics, the Force and Senate | [livingGalaxy](../src/engine/livingGalaxy/), [governance](../src/engine/governance/), [institutions](../src/engine/institutions/) |
| Military, fleets and assignments | [military](../src/engine/military/), [spaceBattle](../src/engine/spaceBattle/), [operations](../src/engine/operations/) |
| Ships, companions, pursuits and player stories | [frontier](../src/engine/frontier/), [expansion](../src/engine/expansion/), [saga](../src/engine/saga/), [sandbox](../src/engine/sandbox/) |
| Prose, mini-games and music | [narrative](../src/engine/narrative/), [minigames](../src/engine/minigames/), [audio](../src/engine/audio/) |
| App actions, navigation and keyboard handling | [hooks](../src/hooks/), [lazy views](../src/app/lazyViews.ts) and [modal reducer](../src/engine/uiModalReducer.ts) |
| Screen state and individual views | [title](../src/components/title/), [life](../src/components/life/), [career](../src/components/career/), [chronicle](../src/components/chronicle/), [fleet](../src/components/fleet/) |

Inside the engine import the owning module directly. Expose new public functions at the existing entry point when the UI needs them. Use type-only imports for model references. Keep display logic in React. The panel hook holds selections and drafts across tab changes. Each child view declares the fields it reads with TypeScript's Pick.

[Catalog loading](../src/engine/simulation/catalogLoader.ts) caches jobs and events by era. Clear one era to refresh its content, or clear all caches to include shared catalogs. A failed refresh retains the last successful read. [Numeric limits](../src/engine/limits.ts) distinguish fractional values from rounded counts.

## Verification

Use Node 22 and run the same checks as the Android workflow from the repository root.

```sh
npm install --legacy-peer-deps
npm run lint
npm test
npm run build
```

Lint covers the catalogs, runtime engine dependencies and TypeScript. The test runner discovers nested test files. [Module contracts](../src/engine/moduleContracts.test.ts) cover cache behavior, API identity, numeric rules and modal groups. For save fixtures and device checks, follow the [release checklist](command-and-kin.md#release-checks). Pull requests also run browser checks at 320, 390 and 1280 pixels and build an Android package. Merging to main publishes to the automatic updater.
