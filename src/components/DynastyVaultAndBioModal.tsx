import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Crown, Download, Globe2, Lock, Sparkles, Vault, X } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import { checkDynastyHeirAccess } from '../engine/ageAndRoleGates';
import { getPlayableChildren } from '../engine/engine';
import {
  buildHoloBiographyReport,
  createHeirFromDynastyVault,
  ensureGalacticExpansionState,
  exportHoloBiographyMarkdown,
  getDynastyInheritancePreview,
  toggleVaultHeirloom,
} from '../engine/galacticExpansion';
import { playDatapadTone } from '../engine/sound';

interface DynastyVaultAndBioModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  initialTab?: 'vault' | 'biography';
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onStartHeir: (heirState: CharacterState, targetEraId: string) => void;
  onClose: () => void;
}

export const DynastyVaultAndBioModal: React.FC<DynastyVaultAndBioModalProps> = ({
  open,
  state,
  catalog,
  initialTab = 'vault',
  onCommitState,
  onStartHeir,
  onClose,
}) => {
  const [tab, setTab] = useState<'vault' | 'biography'>(initialTab);
  const [heirName, setHeirName] = useState('Kaelen');
  const [targetEraId, setTargetEraId] = useState<string>(state.eraId);
  const [copied, setCopied] = useState(false);

  const exp = useMemo(() => ensureGalacticExpansionState(state, catalog), [state, catalog]);
  const preview = useMemo(() => getDynastyInheritancePreview(state, catalog), [state, catalog]);
  const bio = useMemo(() => buildHoloBiographyReport(state, catalog), [state, catalog]);
  const markdown = useMemo(() => exportHoloBiographyMarkdown(bio), [bio]);
  const heirGate = useMemo(() => checkDynastyHeirAccess(state), [state]);
  const livingChildren = useMemo(() => getPlayableChildren(state), [state]);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setTargetEraId(state.eraId);
    setCopied(false);
    if (livingChildren.length > 0) {
      const firstWord = livingChildren[0].name.trim().split(/\s+/)[0];
      if (firstWord) setHeirName(firstWord);
    } else {
      setHeirName('Kaelen');
    }
  }, [open, initialTab, state.id, state.eraId, livingChildren]);

  if (!open) return null;

  const handleCopyBio = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      playDatapadTone('confirm');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadBio = () => {
    playDatapadTone('victory');
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeName = state.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    link.download = `holo_biography_${safeName}_gen${bio.generation}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePassTorch = () => {
    if (!heirGate.allowed) {
      playDatapadTone('alert');
      return;
    }
    playDatapadTone('victory');
    const heir = createHeirFromDynastyVault(state, catalog, heirName, targetEraId);
    onStartHeir(heir, targetEraId);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Dynasty Inheritance Vault and Holo-Biography"
      data-testid="dynasty-vault-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[93dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden">
        {/* Header */}
        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              House {preview.dynastyName} · Generation {bio.generation} · Canon Divergence:{' '}
              {bio.canonDivergenceCount} World{bio.canonDivergenceCount === 1 ? '' : 's'}
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-white truncate">
              Dynasty Vault &amp; Holo-Biography Chronicle
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Dynasty Vault"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Sub-Tabs */}
        <div className="shrink-0 px-4 py-3 sm:px-5 border-b border-[#182230] flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            data-testid="dynasty-tab-vault"
            onClick={() => {
              playDatapadTone('nav');
              setTab('vault');
            }}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
              tab === 'vault'
                ? 'bg-[#E0A43E] text-[#0B0F14]'
                : 'border border-[#233246] bg-[#101824] text-[#9FB0C3]'
            }`}
          >
            <Vault className="w-3.5 h-3.5" aria-hidden="true" />
            Dynasty Vault ({preview.inheritedItems.length} Heirlooms)
          </button>
          <button
            type="button"
            data-testid="dynasty-tab-biography"
            onClick={() => {
              playDatapadTone('nav');
              setTab('biography');
            }}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
              tab === 'biography'
                ? 'bg-[#38BDF8] text-[#06121C]'
                : 'border border-[#233246] bg-[#101824] text-[#9FB0C3]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            Holo-Biography &amp; Export
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 max-h-[calc(93dvh-8.5rem)] overflow-y-auto overscroll-y-contain touch-pan-y px-4 py-4 sm:px-5 space-y-4">
          {tab === 'vault' && (
            <div className="space-y-4">
              {/* Inheritance Carry-Over Manifest */}
              <div className="rounded-xl border border-[#243449] bg-[#101824] p-4 space-y-3">
                <div className="text-sm font-semibold text-white inline-flex items-center gap-2">
                  <Crown className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />
                  <span>Generation {preview.nextGeneration} Heir Inheritance Manifest</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono-tabular text-xs">
                  <div className="rounded-lg border border-[#1A2636] bg-[#0B121D] p-2.5">
                    <div className="text-[10px] text-[#64748B]">Credits ({preview.inheritedCreditPct}%)</div>
                    <div className="text-sm font-bold text-[#86EFAC] mt-0.5">
                      {preview.inheritedCredits.toLocaleString()} cr
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#0B121D] p-2.5">
                    <div className="text-[10px] text-[#64748B]">Faction Rep ({preview.inheritedRepPct}%)</div>
                    <div className="text-sm font-bold text-[#7DD3FC] mt-0.5">
                      {preview.carriedFactionCount} Factions
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#0B121D] p-2.5">
                    <div className="text-[10px] text-[#64748B]">Flagship</div>
                    <div className="text-xs font-bold text-[#E0A43E] mt-1 truncate">
                      {preview.inheritedFlagshipName ?? 'None Owned'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#0B121D] p-2.5">
                    <div className="text-[10px] text-[#64748B]">Vaulted Gear</div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      {preview.inheritedItems.length} Relics
                    </div>
                  </div>
                </div>

                {/* Curate Vaulted Forged Items */}
                <div className="space-y-2 pt-1">
                  <div className="text-xs font-semibold text-[#94A3B8]">
                    Select Forged Lightsabers &amp; Signature Gear to Pass Down
                  </div>
                  {exp.forgedArsenal.length === 0 ? (
                    <div className="text-xs text-[#64748B]">
                      No forged lightsabers or custom Beskar gear yet—visit the Forge Workbench to craft generational heirlooms.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {exp.forgedArsenal.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-lg border border-[#1A2636] bg-[#0B121D] px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {item.customName}
                            </div>
                            <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                              +{item.combatBonus} Combat · +{item.duelBonus} Duel
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const res = toggleVaultHeirloom(state, item.id);
                              playDatapadTone('nav');
                              onCommitState(res.state, res.message);
                            }}
                            className={`min-h-[36px] px-3 rounded-lg text-[11px] font-semibold shrink-0 ${
                              item.vaultedAsHeirloom
                                ? 'bg-[#211A0D] border border-[#E0A43E]/60 text-[#FDE68A]'
                                : 'border border-[#243449] bg-[#101824] text-[#94A3B8]'
                            }`}
                          >
                            {item.vaultedAsHeirloom ? 'Vaulted' : 'Add to Vault'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Pass the Torch to Next Generation */}
              <div className="rounded-xl border border-[#3B301B] bg-[#16130D] p-4 space-y-3">
                <div className="text-sm font-semibold text-[#FDE68A]">
                  Pass the Torch — Begin Generation {preview.nextGeneration}
                </div>
                <p className="text-xs text-[#CBD5E1]">
                  Retire {state.name} into the Dynasty Bloodline and launch their heir in the current era or leap forward into a new Star Wars era carrying your signature lightsaber, flagship, heirlooms, 50% faction reputation, and 60% credits.
                </p>

                {!heirGate.allowed && (
                  <div
                    data-testid="dynasty-heir-locked-banner"
                    className="rounded-lg border border-[#7F2929] bg-[#211116] px-3.5 py-2.5 text-xs text-[#FCA5A5] flex items-start gap-2"
                  >
                    <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{heirGate.reason}</span>
                  </div>
                )}

                {livingChildren.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-[#94A3B8]">
                      Designate One of Your Living Children
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {livingChildren.map((child) => {
                        const firstWord = child.name.trim().split(/\s+/)[0] || child.name;
                        const active = heirName.trim().toLowerCase() === firstWord.toLowerCase();
                        return (
                          <button
                            key={child.id}
                            type="button"
                            disabled={!heirGate.allowed}
                            onClick={() => {
                              playDatapadTone('nav');
                              setHeirName(firstWord);
                            }}
                            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border transition-colors ${
                              active
                                ? 'border-[#E0A43E] bg-[#241C0F] text-[#FDE68A]'
                                : 'border-[#243449] bg-[#0B111A] text-[#CBD5E1] hover:border-[#E0A43E]/60'
                            } disabled:opacity-45`}
                          >
                            {child.name} (Age {child.age ?? 0})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="heir-name-input" className="text-[11px] text-[#94A3B8] block mb-1">
                      Heir Given Name (House {preview.dynastyName})
                    </label>
                    <input
                      id="heir-name-input"
                      data-testid="dynasty-heir-name-input"
                      type="text"
                      disabled={!heirGate.allowed}
                      value={heirName}
                      onChange={(e) => setHeirName(e.target.value)}
                      className="w-full min-h-[44px] rounded-lg border border-[#243449] bg-[#0B111A] px-3 text-xs text-white disabled:opacity-45"
                    />
                  </div>
                  <div>
                    <label htmlFor="heir-era-select" className="text-[11px] text-[#94A3B8] block mb-1">
                      Starting Galactic Era
                    </label>
                    <select
                      id="heir-era-select"
                      data-testid="dynasty-heir-era-select"
                      disabled={!heirGate.allowed}
                      value={targetEraId}
                      onChange={(e) => setTargetEraId(e.target.value)}
                      className="w-full min-h-[44px] rounded-lg border border-[#243449] bg-[#0B111A] px-3 text-xs text-white disabled:opacity-45"
                    >
                      {catalog.eras.map((era) => (
                        <option key={era.id} value={era.id}>
                          {era.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="dynasty-pass-torch-btn"
                  disabled={!heirGate.allowed}
                  onClick={handlePassTorch}
                  className="min-h-[46px] w-full rounded-xl bg-[#E0A43E] text-[#0B0F14] text-xs sm:text-sm font-bold hover:bg-[#EBBA61] disabled:bg-[#1E293B] disabled:text-[#64748B] disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
                >
                  {heirGate.allowed ? (
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Lock className="w-4 h-4" aria-hidden="true" />
                  )}
                  {heirGate.allowed
                    ? `Launch Heir ${heirName.trim() || 'Kaelen'} ${preview.dynastyName} (Gen ${preview.nextGeneration})`
                    : `Locked · Requires Age ${heirGate.minAge ?? 18}+`}
                </button>
              </div>

              {/* Bloodline Ancestors */}
              {bio.ancestors.length > 0 && (
                <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-white">Dynasty Bloodline Archive</div>
                  {bio.ancestors.map((anc) => (
                    <div
                      key={`anc-${anc.generation}-${anc.name}`}
                      className="border-b last:border-b-0 border-[#1A2534] pb-2 last:pb-0 text-xs"
                    >
                      <div className="font-semibold text-[#E0A43E]">
                        Gen {anc.generation}: {anc.name} · {anc.careerTitle}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {anc.eraName} · {anc.battlesWon} Battles · {anc.duelsWon} Duels ·{' '}
                        {anc.bountiesCompleted} Bounties · {anc.worldsFlipped} Worlds Flipped
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'biography' && (
            <div data-testid="holo-biography-panel" className="space-y-4">
              {/* Visual Datapad Dossier */}
              <div className="rounded-xl border border-[#243449] bg-[#101824] p-4 space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1A2636] pb-2.5">
                  <div>
                    <h3 className="text-base font-bold text-white">{bio.characterName}</h3>
                    <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                      House {bio.dynastyName} · Gen {bio.generation} · {bio.speciesName} · {bio.eraName}
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                    {bio.currentCareerTitle}
                  </span>
                </div>

                {/* Lifetime Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono-tabular text-xs">
                  <div className="rounded-lg border border-[#1A2636] bg-[#0B121D] p-2.5">
                    <div className="text-[10px] text-[#64748B]">Military Battles</div>
                    <div className="text-sm font-bold text-[#7DD3FC]">
                      {bio.militaryWins} / {bio.militaryBattles} Won
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#0B121D] p-2.5">
                    <div className="text-[10px] text-[#64748B]">Force Duels</div>
                    <div className="text-sm font-bold text-[#C4B5FD]">
                      {bio.duelsWon} / {bio.duelsFought} Won
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#0B121D] p-2.5">
                    <div className="text-[10px] text-[#64748B]">Bounties Claimed</div>
                    <div className="text-sm font-bold text-[#E0A43E]">
                      {bio.bountiesCompleted} ({bio.bountiesAlive} Alive)
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#0B121D] p-2.5">
                    <div className="text-[10px] text-[#64748B]">Hyperlane Convoys</div>
                    <div className="text-sm font-bold text-[#86EFAC]">{bio.convoysCompleted}</div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#0B121D] p-2.5">
                    <div className="text-[10px] text-[#64748B]">Sabacc Victories</div>
                    <div className="text-sm font-bold text-[#FDE68A]">{bio.sabaccWins}</div>
                  </div>
                  <div className="rounded-lg border border-[#1A2636] bg-[#0B121D] p-2.5">
                    <div className="text-[10px] text-[#64748B]">Proxy Coups</div>
                    <div className="text-sm font-bold text-[#FCA5A5]">{bio.coupsExecuted}</div>
                  </div>
                </div>

                {/* Worlds Lived / Visited */}
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-white">Worlds Visited</div>
                  <div className="font-mono-tabular text-[11px] text-[#CBD5E1] leading-relaxed">
                    {bio.visitedPlanets.map((p) => `${p.name} [${p.gridCoord}]`).join(' · ')}
                  </div>
                </div>

                {/* Canon Divergence Comparison */}
                <div className="rounded-lg border border-[#28394E] bg-[#0B131F] p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#38BDF8] inline-flex items-center gap-1.5">
                      <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Galactic Canon Divergence
                    </span>
                    <span className="font-mono-tabular text-xs font-bold text-[#E0A43E]">
                      {bio.canonDivergenceCount} Worlds Flipped ({bio.canonDivergencePct}%)
                    </span>
                  </div>
                  {bio.flippedWorldSummaries.length > 0 ? (
                    <div className="font-mono-tabular text-[11px] text-[#CBD5E1] space-y-0.5">
                      {bio.flippedWorldSummaries.map((w) => (
                        <div key={`${w.planetName}-${w.newController}`}>
                          {w.planetName} [{w.gridCoord}] → Now held by {w.newController}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#94A3B8]">
                      Your timeline still matches Star Wars canon borders. Win elite front-line battles or trigger Proxy Coups to rewrite galactic history!
                    </p>
                  )}
                </div>
              </div>

              {/* Copy & Download Export Buttons */}
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  data-testid="copy-holo-bio-btn"
                  onClick={handleCopyBio}
                  className="min-h-[46px] flex-1 rounded-xl border border-[#38BDF8]/60 bg-[#0F2030] hover:bg-[#142B40] text-xs sm:text-sm font-bold text-[#9ED8FF] inline-flex items-center justify-center gap-2"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied to Clipboard!' : 'Copy Holo-Biography'}
                </button>
                <button
                  type="button"
                  data-testid="download-holo-bio-btn"
                  onClick={handleDownloadBio}
                  className="min-h-[46px] flex-1 rounded-xl bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  Download Chronicle (.md)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
