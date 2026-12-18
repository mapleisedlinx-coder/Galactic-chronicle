# Galactic Chronicle — Comprehensive Upgrade Roadmap

This document outlines a complete, structured upgrade plan across **architecture, gameplay depth, economy, tactical combat, living NPCs, galactic simulation, and mobile/Android UX** based on the current codebase (`src/engine/*`, `src/components/*`, `src/data/*`, and Capacitor configuration).

---

## 1. Architecture & Codebase Modernization

- **Break Up Monolith Files (`src/engine/engine.ts` & `src/App.tsx`)**
  - Split `src/engine/engine.ts` (~15,400 lines) into focused, lazy-friendly domain engines (`careerEngine.ts`, `economyTick.ts`, `eraTransitionEngine.ts`, `inheritanceEngine.ts`, `characterCreation.ts`) re-exported from a clean `engine/index.ts` barrel.
  - Refactor `src/App.tsx` (~5,000 lines) by extracting a `GameStateContext` (`useReducer` + typed action dispatchers) and a `ModalCoordinator` component so feature panels no longer require passing 30–50 prop callbacks through `PathHubPanel`, `ChroniclePanel`, and `LifePanel`.
- **Unify Theme & Stylesheet Tokens**
  - Merge fragmented module stylesheets (`lastLightTheme.css`, `legends.css`, `farshore.css`, `winds.css`, `boardroom.css`, `rescue.css`, `service.css`, `livingGalaxy.css`, `afterlight.css`, `wayfinder.css`) onto shared CSS variables in `src/index.css` so spacing, typography, card radii, and dark-theme datapad contrast stay 100% consistent.
- **Storage Resiliency & Save Compression**
  - Add bounded chronicle archival + compressed `localStorage` serialization with automatic QuotaExceeded recovery (pruning oldest verbose prose entries while keeping milestone summaries intact) and one-tap `.gc-save.json` dynasty export/import reminders.
- **Strict Content Validation Pipeline**
  - Add a schema validation test covering all 49 JSON catalogs in `src/data/` and lazy per-era bundles in `public/data/` to catch dangling faction IDs, missing planet references, invalid prerequisite tiers, or broken image paths in CI.

---

## 2. Core Life-Sim Pacing, Economy & Consequence Depth

- **Meaningful Mid- & Late-Game Credit Sinks**
  - Introduce upkeep scaling for capital starships, strongholds, personal guard/retinues, sector campaign war-bonds, and property/sector tariffs so high-tier characters must manage real cashflow rather than effortlessly hoarding millions of credits.
  - Add **Wartime Inflation & Blockade Surcharges** tied to `activeCrises` and `activeSieges`, dynamically raising living costs and supply prices in contested regions.
- **Interlocking Cross-System Ripple Chains**
  - Connect side-consoles directly into core simulation outcomes:
    - Neglecting `Trade Winds` relief runs triggers famine/unrest events on linked planets and raises crisis escalation in `World -> Wars`.
    - Decisions in `Boardroom`, `Farshore`, and `Letters` unlock exclusive political favors, whistleblower blackmail cards in `Senate`, or hidden black-market routes in `Syndicate`.
    - `Living Legends` personal favors become spendable during major `EventModal` crisis rolls or promotion boards.
- **Real Failure States & Recovery Arcs**
  - Replace soft stat penalties with consequential setbacks: **demotions & court-martials**, **seized starships/assets for unpaid debt**, **disgraced exile to Outer Rim worlds under an alias**, and **permanent combat scars / cybernetic prosthetics** requiring Med-Bay recovery or specialized gear.
- **Richer Youth-to-Adult Continuity (Ages 0–16)**
  - Expand Youth (Ages 0–15) with **Tutoring / Apprenticeship Contracts** at ages 12–15 (e.g., Sienar Yard Intern, Coruscant Page, Swoop Garage Wrench, Temple Initiate), **Rival Bully / Childhood Nemesis** threads that evolve into adult antagonists, and direct faction/mentor sponsorship into Tier 1–2 adult careers at Age 16.

---

## 3. Military Careers, Fleet Command & Tactical Combat Overhaul

- **Persistent Wingmen & Squad Roster**
  - Give military pilots, commanders, and ground troopers named squadmates with individual species, morale, traits, injury states, and veterancy bonuses. Losing squadmates in battle triggers funeral dispatches, survivor's guilt morale arcs, and memorial plaques in the **Service Record**.
- **Interactive Multi-Phase Skirmishes**
  - Upgrade single-roll combat and military deployments into concise 3-phase tactical encounters (*Approach -> Engagement -> Objective*):
    - Choices dynamically unlock based on installed **Starship Modular Upgrades** (class-0.75 hyperdrive flank, reinforced deflector brace, ion cannon disable) and character skills (`Combat`, `Intellect`, `Force`).
    - Support **Tactical Retreat / Emergency Hyperspace Jump** at the cost of hull damage and mission failure instead of binary pass/fail outcomes.
- **Order-of-Battle & Campaign Orders**
  - Tie military promotion merit directly to **Theater Campaigns** targeting worlds contested by `activeCrises` or `activeSieges`, awarding authentic campaign ribbons, battle honors, and battlefield promotions for turning the tide of a multi-year crisis.
- **Ship Interior & Crew Synergy**
  - Link `shipCrew` roles and `shipInterior` upgrades (Med-Bay Bacta Tank, Armory Workbench, Holo-Table) directly to combat healing speed, tactical pre-battle prep buffs, and contraband stealth checks.

---

## 4. Living NPCs, Relationships & Generational Dynasties

- **Autonomous Living NPC World Simulation**
  - Allow entries in `relationships` and `npcMemoryLedger` (spouses, lifelong childhood allies, rivals, mentors) to age, get promoted, change factions during era transitions, be captured in sieges, or become rival Senators/Commanders you directly clash against.
- **Deepened Romance, Family & Force Discovery**
  - Add **Courtship & Dynastic Marriage Pacts** (marrying into noble/merchant/Mandalorian houses yields political sway, inherited estates, or blood-feud rivalries).
  - Add **Force-Sensitive Child Dilemmas** across eras (send to the Jedi Temple in Republic eras, hide from Inquisitors during the Reign of the Empire, or raise in Luke's Praxeum during the New Republic).
- **Interactive Heir Preparation & Succession Wills**
  - Let aging parents (Age 50+) designate an heir early, assign a **Dynasty Will & Trust** (splitting credits, ships, strongholds, and holocrons), and mentor their teen child directly so the `continueAsChild` torch-pass feels authored and strategic rather than an abrupt reset.
- **Multi-Generation Family Chronicler**
  - Upgrade the Dynasty Family Tree with lineage milestones ("Three Generations of Imperial Admirals", "House Founded on Mandalore"), heirloom upgrade evolution across generations, and recurring rival dynasties.

---

## 5. Living Galaxy, Politics & Era Transitions

- **Border-Reactive Economy, Travel & Legality**
  - Make `planetControlOverrides` reshaped by `Multi-Year Galactic Crises` and `Sector Sieges` dynamically ripple across every system:
    - Travel fares, customs inspection risk, and `galactic_heat` decay shift depending on whether the planet is now held by an allied power, rival empire, or syndicate.
    - `Galactic Exchange` and `Trade Winds` margins spike on newly conquered or blockaded worlds.
    - Faction job recruiters and Academy enrollment availability update immediately when control changes.
- **Coalition Senate & Wartime Emergency Powers**
  - Link `Senate` bills directly to active crises and wars (Emergency Conscription Act, Hyperlane Tariff Freeze, Sector Martial Law, Ceasefire Indemnity), letting political characters build coalitions, trade favors, or trigger votes of no confidence.
- **Playable Multi-Turn Era Transition Prologues**
  - Expand pivotal canon shifts (`19 BBY Order 66`, `4 ABY Endor`, `25 ABY Yuuzhan Vong`, `34 ABY Starkiller`) into 2–3 step survival/opportunity sequences tailored to the character's career and loyalty (e.g., Purge survival escapes for Jedi, loyalty purges for Republic Senators, black-market warlord grabs for underworld bosses).
- **Divergent Timeline World-State Generator**
  - When triggering **Canon Divergence**, procedurally synthesize era-specific **Faction Remnants, Rebel Splinters, and Custom Border Crises** reflecting *how* the player broke canon, keeping divergent runs unpredictable for 100+ years.

---

## 6. Mobile-First UI, Accessibility & Android / Capacitor Polish

- **Swipe-to-Dismiss Unified Bottom Sheets**
  - Add vertical touch-drag physics to `UnifiedSheetModal` and `TacticalCommandSheet` grab handles so every modal on Android portrait screens dismisses naturally with a downward flick.
- **Adaptive "Spotlight" Progressive Disclosure**
  - Refine role-based surface filtering across `Story`, `Self`, `Grow`, and `World` so Youth, Low-Tier Civilians, Military Officers, Criminals, and Sovereigns each see a tight, uncluttered 4–6 card dashboard relevant to their current life while keeping `Find` (`TacticalCommandSheet`) universal.
- **Android Hardware, Audio & Battery Polish**
  - Map `@capacitor/haptics` tactile feedback profiles across crisis alarms, sabacc reveals, combat hits, promotions, and era jumps (with a Settings toggle).
  - Add an optional **OLED Power-Saver / Reduced Motion Datapad Mode** minimizing animated backdrop blurs and continuous CSS keyframes on low-battery mobile sessions.
  - Add explicit screen-reader live regions (`aria-live="polite"`) for annual outcomes and combat telemetry plus larger `>= 48px` primary thumb-zone controls on Android phones (`360px–412px` widths).

---

## 7. Content Expansion Packs (Data-Driven JSON)

- **Species Cultural Passives & Homeworld Events**
  - Give every playable species distinct homeworld cultural traditions, lifespan curves, and era-specific prejudice or privilege events (e.g., non-human glass ceilings in Imperial service, Wookiee life-debts, Chiss Ascendancy recall arcs).
- **Expanded Everyday Civilian Careers & Slice-of-Life**
  - Deepen non-combat civilian paths—**Holo-Journalist, Podrace Team Chief, Terraforming Engineer, Xenobiologist, Cantina Proprietor, Museum Curator**—with custom minigames, guild reputations, and neighborhood events.
- **Underworld & Bounty Hunter Ecosystem**
  - Add multi-stage **Tracking & Capture Contracts** (gather cantina informants -> trace hyperspace jump vector -> stun alive vs vaporize showdown) plus syndicate turf wars that physically contest underworld trade routes on the Holomap.
- **Endgame Legacy Feats & "What-If" Scenarios**
  - Add curated **Curated Challenge Scenarios** (e.g., *"Survive 30 Years as a Fugitive Padawan after 19 BBY"*, *"Build a Rim Trade Dynasty from Zero Credits"*, *"Reshape 10 Borders Before Retirement"*) with dedicated Hall of Fame badges.
