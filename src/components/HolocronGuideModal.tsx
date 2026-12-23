import React, { useEffect, useMemo, useState } from 'react';
import { SheetGrabHandle } from './UnifiedSheetModal';
import {
  BookOpen,
  Compass,
  Crown,
  HelpCircle,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import type { GameCatalog } from '../engine/types';
import { playDatapadTone } from '../engine/sound';
import {
  TUTORIAL_STEPS,
  loadTutorialProgress,
  resetAndStartTutorial,
  type TutorialProgressState,
} from './HolocronTutorialCoach';
import { getAllHolocronConcepts } from '../engine/chronicleSystems';
import { ConceptToken } from './HolocronConceptPopover';

const HOLOCRON_BANNER_SRC = './src/assets/images/scene_holocron_tutorial_1796596831056.jpg';

type GuideCategoryId =
  | 'quickstart'
  | 'eras_careers'
  | 'combat_conquest'
  | 'story_engine'
  | 'economy_dynasty';

interface GuideTopicCard {
  id: string;
  category: GuideCategoryId;
  title: string;
  subtitle: string;
  body: string;
  bullets: string[];
  keywords: string;
}

const GUIDE_CATEGORIES: Array<{
  id: GuideCategoryId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'quickstart', label: 'Quick-Start & Controls', shortLabel: 'Quick-Start', icon: Sparkles },
  { id: 'eras_careers', label: '15 Eras & Careers', shortLabel: '15 Eras & Jobs', icon: Compass },
  { id: 'combat_conquest', label: 'Force, Duels & Conquest', shortLabel: 'Combat & Force', icon: Swords },
  { id: 'story_engine', label: 'Chronicle & Legends', shortLabel: 'Chronicle', icon: BookOpen },
  { id: 'economy_dynasty', label: 'Shop, Ships & Dynasty', shortLabel: 'Shop & Dynasty', icon: Crown },
];

const GUIDE_TOPICS: GuideTopicCard[] = [
  {
    id: 'topic_annual_loop',
    category: 'quickstart',
    title: 'The Annual Turn Loop (2 Actions + Advance Year)',
    subtitle: 'Core Gameplay Rhythm · Ages 0 to 100+',
    body: 'Every Galactic Year gives you 2 Actions to shape your character before advancing time. When you tap Advance 1 Year (+1 Year), your salary, estate dividends, ship upkeep, faction warfronts, and story arcs all tick forward.',
    bullets: [
      'Ages 0–15 (Youth): Choose a Childhood Focus in the Life tab, bond with parents, or induct into the Jedi Order as an Age 4 Youngling.',
      'Age 16+ (Adulthood): Apply for Tier 1 careers, enroll in Academy degrees, travel across 178 planets, or join underworld syndicates.',
      'Keyboard Shortcuts: Press [Space] on desktop to advance +1 Year, [1]–[5] to switch main tabs, or [/] to open Universal Quick-Jump Search.',
    ],
    keywords: 'turn loop actions advance year age up childhood youth controls shortcuts',
  },
  {
    id: 'topic_vitals_aptitude',
    category: 'quickstart',
    title: 'Vitals, Aptitude Archetypes & Survival',
    subtitle: 'Health · Morale · Intellect · Combat · Charisma · Force',
    body: 'At birth, your character rolls a genetic Aptitude Archetype that combines with Species, Birth Planet, Origin, and Dynasty Heirloom to govern stat growth multipliers (0.45x–1.85x) and stat ceilings.',
    bullets: [
      'Health & Injuries: If Health drops to 0, your character perishes. Treat battlefield or event injuries immediately via Medbay Triage.',
      'Promotion Merit: Perform job duties, win job minigames, or execute career operations to fill your Merit bar (0–100) for promotions.',
      'Galactic Heat & Crime: Committing heists raises Galactic Heat and Notoriety. Cool heat at your Stronghold or bribe sector officials.',
    ],
    keywords: 'vitals stats health morale intellect combat charisma force aptitude archetype injury heat',
  },
  {
    id: 'topic_15_eras',
    category: 'eras_careers',
    title: '15 Playable Star Wars Eras (25,793 BBY – 145 ABY)',
    subtitle: 'From Dawn of the Jedi to Star Wars: Legacy',
    body: 'Galactic Chronicle spans 15 chronological Star Wars eras with era-authentic planetary borders, factions, starships, and historical transitions.',
    bullets: [
      'Ancient & Old Republic Eras: Dawn of the Jedi (25,793 BBY), Great Hyperspace War (5000 BBY), Mandalorian Wars (3964 BBY), Jedi Civil War (3959 BBY), Old Republic Cold War (3653 BBY), and New Sith Wars (1000 BBY).',
      'Republic & Imperial Eras: High Republic (232 BBY), Fall of the Jedi (32 BBY), Clone Wars (22 BBY), Reign of the Empire (19 BBY), and Age of Rebellion (5 BBY).',
      'New Republic & Legacy Eras: New Republic (5 ABY), New Jedi Order / Yuuzhan Vong War (25 ABY), Rise of the First Order (28 ABY), and Star Wars: Legacy (130 ABY).',
    ],
    keywords: '15 eras timeline great hyperspace war jedi civil war new sith wars legacy era revan bane cade skywalker',
  },
  {
    id: 'topic_career_ladders',
    category: 'eras_careers',
    title: 'Tier 1–20 Career Ladders & Timeline Divergence',
    subtitle: 'Jedi Youngling at Age 4 · Eternal Cosmic Sovereign at Tier 20',
    body: 'Every active faction across all 15 eras features a 20-tier career ladder spanning 7 Sovereignty Echelons, scaling Galactic Impact from 0% (Tiers 1–13) to 25% at the Tier 14 Threshold and 45%–100% under True Supremacy (Tiers 15–20).',
    bullets: [
      'Jedi Order Path: Induct as a Jedi Youngling (Age 4, Tier 1) -> Padawan Learner (Age 12, Tier 2) -> Jedi Knight -> Master -> High Council (Tier 14 Threshold) -> Grand Master Sovereign (Tier 15+) -> Cosmic Force Apex (Tier 20).',
      'Leadership & Supremacy (Tiers 1–20): Tier 6+ unlocks Faction Preservation. Tier 15+ True Supremacy grants Throne income, +1 to +2 bonus annual AP, live Galaxy Reactions, and Dynasty Heir Prestige.',
      'Rewrite Canon (Timeline Divergence): Reach Tier 15+ True Supremacy and execute the Diverge Timeline directive (or claim the Sovereign Throne during an Era Transition) to launch an Alternate-History Era!',
    ],
    keywords: 'careers jobs promotions tier 20 echelon grand master emperor youngling padawan era transition timeline divergence dynasty supremacy',
  },
  {
    id: 'topic_force_mando_duels',
    category: 'combat_conquest',
    title: 'Force Traditions, Mandalorian Creed & Lightsaber Duels',
    subtitle: 'Forms I–VII · Kyber Forge · Beskar Armor · Darksaber',
    body: 'Open All Actions -> Craft Weapons, Fight a Force Duel, or Force & Mandalorian Paths to master martial and mystical traditions.',
    bullets: [
      'Lightsaber & Gear Forge: Craft custom Kyber lightsabers, Beskar armor plates, and modified blasters that grant permanent combat and check bonuses.',
      'Tactical Force Duels: Engage rival Sith, Inquisitors, or Jedi Masters in turn-based duels using Lightsaber Forms I–VII and Force powers.',
      'Mandalorian Creed & Grey Force: Swear the Resol’nare, forge a 4-piece Beskar panoply, and claim the Darksaber as Mand’alor—or walk the Bendu Grey Force path.',
    ],
    keywords: 'force duel lightsaber forms kyber crystal beskar armor mandalorian creed darksaber grey jedi',
  },
  {
    id: 'topic_planetary_conquest_heists',
    category: 'combat_conquest',
    title: 'Planetary Conquest, XCOM Squads & Underworld Heists',
    subtitle: '2-Stage Space + Ground Warfare · Syndicate Turf Empire',
    body: 'Command fleet blockades and tactical ground squads to flip planetary control across the galaxy map, or build a shadow syndicate.',
    bullets: [
      'Stage 1 (Space RTS Blockade) & Stage 2 (XCOM 2 Ground Invasion): Shatter orbital fleets and deploy your persistent Veteran Squad to capture enemy worlds.',
      'Underworld Heists & Turf: Assemble specialist heist crews (Slicer, Heavy, Infiltrator, Getaway) to crack casino and Imperial vaults across 3 phases.',
      'Bounty Hunting Guild: Track high-value targets across sectors using intel leads and capture them in carbonite.',
    ],
    keywords: 'planetary conquest xcom veteran squad space rts invasion underworld heist syndicate turf bounty hunt',
  },
  {
    id: 'topic_living_story_engine',
    category: 'story_engine',
    title: 'Chronicle Archive, Scars & Hall of Legends',
    subtitle: 'Living Memories · Battle Scars · Delayed Ripples · Hall of Legends',
    body: 'Your choices weave a persistent Star Wars saga across generations, recording defining memories, physical battle scars, and cross-run legends.',
    bullets: [
      'Living Memory Graph & Callbacks: Triumphs, bonds, betrayals, and losses are remembered and referenced in future events and your authored Life Story.',
      'Battle Scars & Delayed Ripples: High-stakes duels and crises leave lasting marks, while major decisions trigger 2–6 year delayed consequences across the galaxy.',
      'Hall of Legends: Archive legendary heroes so future playthroughs can encounter their Holocron relics, cantina ballads, and historical echoes.',
    ],
    keywords: 'chronicle archive scars memories ripples blue options fail forward hall of legends',
  },
  {
    id: 'topic_shop_ships_dynasty',
    category: 'economy_dynasty',
    title: 'Galactic Shop, Starships, Megastructures & Dynasty Heirs',
    subtitle: '65+ Shop Assets · 46 Starships · 16 Megastructures · 43 Ribbons',
    body: 'Build generational wealth through the Galactic Market, interplanetary trade convoys, starship fleets, and multi-generation Dynasty bloodlines.',
    bullets: [
      'Shop Assets & Endgame Wonders: Purchase droids, cybernetics, speeders, and planetary estates in the Life tab, or construct Endgame Megastructures like the Great Library of Ossus or Star Forge.',
      'Starships, Crew & Quarters: Buy era-authentic fighters, freighters, and capital ships. Recruit up to 6 crew specialists and upgrade your flagship quarters.',
      'Pass the Torch & Hall of Fame: Have children or adopt a foundling, store Living Heirlooms in your Dynasty Vault, and continue as your heir across eras with unlocked Heirloom Perks!',
    ],
    keywords: 'shop assets starships crew quarters megastructures endgame ribbons heirlooms dynasty family tree hall of fame',
  },
];

interface HolocronGuideModalProps {
  open: boolean;
  catalog: GameCatalog;
  onClose: () => void;
  onStartInteractiveTutorial?: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const HolocronGuideModal: React.FC<HolocronGuideModalProps> = ({
  open,
  catalog,
  onClose,
  onStartInteractiveTutorial,
  breadcrumbBar,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<GuideCategoryId>('quickstart');
  const [searchQuery, setSearchQuery] = useState('');
  const [bannerFailed, setBannerFailed] = useState(false);
  const [tutorialState, setTutorialState] = useState<TutorialProgressState>(() =>
    loadTutorialProgress()
  );

  useEffect(() => {
    if (open) {
      setTutorialState(loadTutorialProgress());
    }
  }, [open]);

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return GUIDE_TOPICS.filter((t) => t.category === selectedCategory);
    }
    return GUIDE_TOPICS.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q) ||
        t.body.toLowerCase().includes(q) ||
        t.keywords.toLowerCase().includes(q) ||
        t.bullets.some((b) => b.toLowerCase().includes(q))
    );
  }, [selectedCategory, searchQuery]);

  if (!open) return null;

  const handleRestartCoach = () => {
    playDatapadTone('confirm');
    const reset = resetAndStartTutorial();
    setTutorialState(reset);
    if (onStartInteractiveTutorial) {
      onStartInteractiveTutorial();
    } else {
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="holocron-guide-title"
      data-testid="holocron-guide-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/85 backdrop-blur-sm sm:p-4"
    >
      <div className="datapad-sheet-card w-full max-w-4xl max-h-[92dvh] overflow-y-auto overscroll-y-contain touch-pan-y rounded-t-3xl sm:rounded-2xl border border-[#2C3F57] bg-[#0B111A] text-[#E6EDF5] shadow-2xl flex flex-col pb-safe-bottom">
        <SheetGrabHandle className="bg-[#0B111A]" onDismiss={onClose} />
        {breadcrumbBar}
        {/* Top Hero Banner */}
        <div className="relative h-36 sm:h-44 w-full shrink-0 overflow-hidden border-b border-white/10">
          {!bannerFailed ? (
            <img
              src={HOLOCRON_BANNER_SRC}
              alt="Jedi Holocron Tactical Field Guide"
              onError={() => setBannerFailed(true)}
              className="h-full w-full object-cover object-center opacity-75"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-r from-[#0E1E32] via-[#13263E] to-[#1D172B]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B111A] via-[#0B111A]/55 to-transparent" />

          <div className="absolute top-3 right-3 z-10">
            <button
              type="button"
              data-testid="close-holocron-guide-btn"
              onClick={() => {
                playDatapadTone('nav');
                onClose();
              }}
              aria-label="Close Holocron Guide"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-white/15 bg-[#090E16]/85 text-[#CBD5E1] hover:border-[#E0A43E] hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-0.5">
              <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-wider text-[#7DD3FC]">
                <HelpCircle className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span>Galactic Datapad Field Manual &amp; Tutorial</span>
              </div>
              <h2
                id="holocron-guide-title"
                className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white drop-shadow"
              >
                Holocron Field Guide
              </h2>
            </div>

            <button
              type="button"
              data-testid="restart-interactive-coach-btn"
              onClick={handleRestartCoach}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-[#F0C468] to-[#D6942B] px-3.5 text-xs font-bold text-[#0B0F14] hover:from-[#F6D282] hover:to-[#E0A23A] shadow-md whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {tutorialState.completedStepIds.length > 0 || tutorialState.dismissed
                  ? 'Replay 6-Step Interactive Coach'
                  : 'Start 6-Step Interactive Coach'}
              </span>
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Live Catalog Snapshot Bar */}
          <div className="rounded-xl border border-[#1E2C3E] bg-[#0F1723] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs text-[#9FB0C3]">
            <span>
              <strong className="text-[#E0A43E]">{catalog.eras.length}</strong> Playable Eras ·{' '}
              <strong className="text-[#7DD3FC]">{catalog.planets.length}</strong> Charted Worlds ·{' '}
              <strong className="text-[#86EFAC]">{catalog.life.assets.length}</strong> Shop Assets ·{' '}
              <strong className="text-[#F4D18C]">{(catalog.starships ?? []).length}</strong> Starships ·{' '}
              <strong className="text-[#C4B5FD]">{(catalog.life.ribbons ?? []).length}</strong> Legacy Ribbons
            </span>
            <span className="text-[11px] text-[#7DD3FC]">
              Coach Progress: {tutorialState.completedStepIds.length}/{TUTORIAL_STEPS.length} Steps
            </span>
          </div>

          {/* Interactive Tap-to-Inspect Nested Concept Index */}
          <div className="rounded-xl border border-sky-500/30 bg-[#0B1522] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-sky-300">
              <span>Tap-to-Inspect Core Systems (3-Level Nested Codex)</span>
              <span className="text-slate-400">Tap any term</span>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-2 text-xs">
              {getAllHolocronConcepts().map((c) => (
                <ConceptToken key={c.id} termId={c.id} label={c.title} />
              ))}
            </div>
          </div>

          {/* Search & Category Tabs */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                data-testid="holocron-guide-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search mechanics (e.g., Youngling, Star Forge, Blue Options, Conquest, Beskar, Heirlooms)..."
                className="w-full min-h-[42px] rounded-xl border border-[#283548] bg-[#080D14] pl-10 pr-4 text-xs sm:text-sm text-white placeholder:text-[#64748B] focus:border-[#38BDF8] focus:outline-none"
              />
            </div>

            {!searchQuery.trim() && (
              <div
                role="tablist"
                aria-label="Holocron Guide categories"
                className="grid grid-cols-2 sm:grid-cols-5 gap-1.5"
              >
                {GUIDE_CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`guide-tab-${cat.id}`}
                      onClick={() => {
                        playDatapadTone('nav');
                        setSelectedCategory(cat.id);
                      }}
                      className={`min-h-[40px] rounded-lg border px-2.5 py-1.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                        active
                          ? 'border-[#38BDF8] bg-[#13263B] text-white'
                          : 'border-[#1E2C3E] bg-[#0D141F] text-[#94A3B8] hover:border-[#354962] hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                      <span>{cat.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 6-Step Interactive Walkthrough Checklist Preview (shown on Quick-Start tab) */}
          {selectedCategory === 'quickstart' && !searchQuery.trim() && (
            <section className="rounded-xl border border-[#24364B] bg-[#0D1520] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7DD3FC]">
                  <Zap className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                  <span>Interactive 6-Step Datapad Walkthrough</span>
                </div>
                <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  Docked at the top of your Chronicle tab during play
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {TUTORIAL_STEPS.map((step) => {
                  const done = tutorialState.completedStepIds.includes(step.id);
                  return (
                    <div
                      key={step.id}
                      className={`rounded-lg border p-2.5 space-y-1 ${
                        done
                          ? 'border-[#2B664E] bg-[#0F211A]'
                          : 'border-[#1E2C3E] bg-[#090F17]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 font-mono-tabular text-[11px]">
                        <span className="font-bold text-[#E0A43E]">Step {step.stepNumber}</span>
                        <span className={done ? 'text-[#67D69F] font-semibold' : 'text-[#64748B]'}>
                          {done ? 'Completed' : 'Pending'}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-white">{step.title}</div>
                      <p className="text-[11px] text-[#94A3B8] leading-snug line-clamp-2">
                        {step.targetHint}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Topic Cards */}
          <div className="space-y-3">
            {filteredTopics.length === 0 ? (
              <div className="rounded-xl border border-[#1E2C3E] bg-[#0E1520] p-6 text-center text-xs text-[#94A3B8]">
                No guide topics matched &ldquo;{searchQuery}&rdquo;. Try another keyword or clear search.
              </div>
            ) : (
              filteredTopics.map((topic) => (
                <article
                  key={topic.id}
                  data-testid={`guide-topic-${topic.id}`}
                  className="rounded-xl border border-[#223246] bg-[#0E1622] p-4 space-y-2.5"
                >
                  <div className="space-y-0.5">
                    <div className="font-mono-tabular text-[11px] font-semibold text-[#E0A43E]">
                      {topic.subtitle}
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-white">{topic.title}</h3>
                  </div>
                  <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">{topic.body}</p>
                  <ul className="space-y-1.5 pt-1">
                    {topic.bullets.map((bullet, idx) => (
                      <li
                        key={idx}
                        className="text-xs text-[#A5B4C6] leading-relaxed flex items-start gap-2"
                      >
                        <Shield
                          className="w-3.5 h-3.5 text-[#38BDF8] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
