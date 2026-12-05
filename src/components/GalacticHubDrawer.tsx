import React, { useMemo } from 'react';
import {
  BookOpen,
  Compass,
  Crosshair,
  Crown,
  Dices,
  Eye,
  Hammer,
  Route,
  Swords,
  Users,
  X,
} from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  ensureGalacticExpansionState,
  getCrewPassiveBonuses,
  getForgedGearBonuses,
} from '../engine/galacticExpansion';
import { playDatapadTone } from '../engine/sound';

export type GalacticHubActionId =
  | 'crew_stronghold'
  | 'cantina_sabacc'
  | 'lightsaber_forge'
  | 'force_duel'
  | 'bounty_hunt'
  | 'galaxy_map'
  | 'hyperlane_convoy'
  | 'proxy_espionage'
  | 'dynasty_vault'
  | 'holo_biography';

interface GalacticHubDrawerProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  onSelectAction: (action: GalacticHubActionId) => void;
  onClose: () => void;
}

export const GalacticHubDrawer: React.FC<GalacticHubDrawerProps> = ({
  open,
  state,
  catalog,
  onSelectAction,
  onClose,
}) => {
  const exp = useMemo(() => ensureGalacticExpansionState(state, catalog), [state, catalog]);
  const crewPassives = useMemo(() => getCrewPassiveBonuses(state), [state]);
  const forged = useMemo(() => getForgedGearBonuses(state), [state]);

  if (!open) return null;

  const flippedCount = Object.keys(
    state.galacticState?.planetControlOverrides ?? {}
  ).length;
  const activeRumorsCount = exp.activeRumors.filter((r) => !r.consumed).length;

  const trigger = (action: GalacticHubActionId) => {
    playDatapadTone('confirm');
    onClose();
    onSelectAction(action);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Central Galactic Hub Drawer"
      data-testid="galactic-hub-drawer"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/85 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden">
        {/* Mobile Grab Handle Affordance */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#0F1622]">
          <div className="w-10 h-1.5 rounded-full bg-[#334155]" aria-hidden="true" />
        </div>

        {/* Header */}
        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              {state.name} · Gen {state.generation ?? exp.dynastyVault.generationNumber} ·{' '}
              {state.credits.toLocaleString()} cr
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white truncate">
              Central Galactic Hub
            </h2>
          </div>
          <button
            type="button"
            data-testid="close-galactic-hub-btn"
            onClick={onClose}
            aria-label="Close Galactic Hub"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Four-Pillar Quick-Jump Cards */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Pillar 1: Everyday Galactic Life */}
          <section className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="font-mono-tabular text-[11px] text-[#86EFAC]">
                01. Everyday Life · {exp.crew.length}/4 Crew · Avg Loyalty {crewPassives.avgLoyalty}%
              </div>
              <h3 className="text-sm font-bold text-white">
                Companions, Cantina Sabacc &amp; Safe-House
              </h3>
              <p className="text-xs text-[#9FB0C3] leading-relaxed">
                Manage crew loyalty &amp; moral banter, play Corellian Spike Sabacc ({exp.sabaccHandsWon} wins), buy cantina leads ({activeRumorsCount} active), or lay low in your stronghold.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="hub-card-crew"
                onClick={() => trigger('crew_stronghold')}
                className="min-h-[44px] px-3 rounded-lg border border-[#284863] bg-[#0D1A28] hover:border-[#4EBA87] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5"
              >
                <Users className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" aria-hidden="true" />
                Crew &amp; Cover
              </button>
              <button
                type="button"
                data-testid="hub-card-sabacc"
                onClick={() => trigger('cantina_sabacc')}
                className="min-h-[44px] px-3 rounded-lg border border-[#284863] bg-[#0D1A28] hover:border-[#E0A43E] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5"
              >
                <Dices className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                Sabacc &amp; Rumors
              </button>
            </div>
          </section>

          {/* Pillar 2: Combat, Force & Underworld */}
          <section className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="font-mono-tabular text-[11px] text-[#C4B5FD]">
                02. Combat &amp; Craft · {forged.activeLightsaber?.customName ?? `${exp.forgedArsenal.length} Forged`} · {exp.duelStats.duelsWon} Duels Won
              </div>
              <h3 className="text-sm font-bold text-white">
                Lightsaber Forge, Force Duels &amp; Bounties
              </h3>
              <p className="text-xs text-[#9FB0C3] leading-relaxed">
                Craft custom Kyber lightsabers &amp; Beskar gear, master Forms I–VII in stance-based Force Duels, or track Bounty Guild pucks across canonical map sectors.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                data-testid="hub-card-forge"
                onClick={() => trigger('lightsaber_forge')}
                className="min-h-[44px] px-2 rounded-lg border border-[#284863] bg-[#0D1A28] hover:border-[#E0A43E] text-[11px] font-semibold text-white inline-flex items-center justify-center gap-1"
              >
                <Hammer className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                Forge
              </button>
              <button
                type="button"
                data-testid="hub-card-duel"
                onClick={() => trigger('force_duel')}
                className="min-h-[44px] px-2 rounded-lg border border-[#4C3A72] bg-[#161228] hover:border-[#A855F7] text-[11px] font-semibold text-white inline-flex items-center justify-center gap-1"
              >
                <Swords className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" aria-hidden="true" />
                Force Duel
              </button>
              <button
                type="button"
                data-testid="hub-card-bounty"
                onClick={() => trigger('bounty_hunt')}
                className="min-h-[44px] px-2 rounded-lg border border-[#7F2929] bg-[#211116] hover:border-[#F87171] text-[11px] font-semibold text-white inline-flex items-center justify-center gap-1"
              >
                <Crosshair className="w-3.5 h-3.5 text-[#FCA5A5] shrink-0" aria-hidden="true" />
                Bounties
              </button>
            </div>
          </section>

          {/* Pillar 3: Dynamic Galaxy Map & Warfare */}
          <section className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                03. Galaxy Map &amp; Ops · {exp.convoyHistory.length} Convoys · Covert Intel {exp.proxyEspionage.covertIntel}/100
              </div>
              <h3 className="text-sm font-bold text-white">
                Front Lines, Hyperlane Convoys &amp; Espionage
              </h3>
              <p className="text-xs text-[#9FB0C3] leading-relaxed">
                Tap pulsing front lines or the 5 canon hyperlanes directly on the Holomap, run escorted trade convoys, or trigger proxy coups to flip planetary borders live.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                data-testid="hub-card-holomap"
                onClick={() => trigger('galaxy_map')}
                className="min-h-[44px] px-2 rounded-lg border border-[#284863] bg-[#0D1A28] hover:border-[#38BDF8] text-[11px] font-semibold text-white inline-flex items-center justify-center gap-1"
              >
                <Compass className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                Holomap
              </button>
              <button
                type="button"
                data-testid="hub-card-convoy"
                onClick={() => trigger('hyperlane_convoy')}
                className="min-h-[44px] px-2 rounded-lg border border-[#284863] bg-[#0D1A28] hover:border-[#4EBA87] text-[11px] font-semibold text-white inline-flex items-center justify-center gap-1"
              >
                <Route className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" aria-hidden="true" />
                Convoys
              </button>
              <button
                type="button"
                data-testid="hub-card-espionage"
                onClick={() => trigger('proxy_espionage')}
                className="min-h-[44px] px-2 rounded-lg border border-[#284863] bg-[#0D1A28] hover:border-[#E0A43E] text-[11px] font-semibold text-white inline-flex items-center justify-center gap-1"
              >
                <Eye className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                Espionage
              </button>
            </div>
          </section>

          {/* Pillar 4: Multi-Generational Dynasty */}
          <section className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="font-mono-tabular text-[11px] text-[#FDE68A]">
                04. Dynasty Legacy · House {exp.dynastyVault.dynastyName} · {flippedCount} Worlds Reshaped
              </div>
              <h3 className="text-sm font-bold text-white">
                Dynasty Inheritance Vault &amp; Holo-Biography
              </h3>
              <p className="text-xs text-[#9FB0C3] leading-relaxed">
                Lock lightsabers &amp; flagship into your heirloom vault to launch a next-gen heir across eras, or export your visual Holo-Biography &amp; Canon Divergence chronicle.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="hub-card-dynasty"
                onClick={() => trigger('dynasty_vault')}
                className="min-h-[44px] px-3 rounded-lg bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61] text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Dynasty Vault
              </button>
              <button
                type="button"
                data-testid="hub-card-biography"
                onClick={() => trigger('holo_biography')}
                className="min-h-[44px] px-3 rounded-lg border border-[#284863] bg-[#0D1A28] hover:border-[#38BDF8] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                Holo-Biography
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
