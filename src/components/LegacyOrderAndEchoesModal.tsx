import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Flame,
  Lock,
  Shield,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type {
  CharacterState,
  GameCatalog,
  LegacyInstitutionKind,
} from '../engine/types';
import {
  checkAncestralEchoesAccess,
  checkLegacyOrderAccess,
} from '../engine/ageAndRoleGates';
import {
  INSTITUTION_KINDS,
  INSTITUTION_WINGS,
  buildInstitutionWing,
  foundLegacyInstitution,
  recruitInstitutionApprentice,
} from '../engine/legacyInstitutionEngine';
import {
  communeWithAncestralEcho,
  confrontDarkPhantomTrial,
  ensureAncestralEchoState,
} from '../engine/ancestralEchoes';
import { playDatapadTone } from '../engine/sound';
import { SheetGrabHandle } from './UnifiedSheetModal';

export interface LegacyOrderAndEchoesModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  initialTab?: 'order' | 'echoes';
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  breadcrumbBar?: React.ReactNode;
  onClose: () => void;
}

const TENET_OPTIONS = [
  'Grey Force Synthesis',
  'Open Holocron Archives',
  'Beskar Mutual Aid',
  'Freeport Trade Sovereignty',
  'Outer Rim Sanctuary Creed',
  'Unbroken Bloodline Honor',
];

export const LegacyOrderAndEchoesModal: React.FC<LegacyOrderAndEchoesModalProps> = ({
  open,
  state,
  catalog,
  initialTab = 'order',
  onCommitState,
  breadcrumbBar,
  onClose,
}) => {
  const [tab, setTab] = useState<'order' | 'echoes'>(initialTab);
  const [instName, setInstName] = useState('');
  const [instKind, setInstKind] = useState<LegacyInstitutionKind>('jedi_enclave');
  const [selectedTenets, setSelectedTenets] = useState<string[]>([
    'Grey Force Synthesis',
    'Open Holocron Archives',
  ]);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setNotice(null);
    }
  }, [open, initialTab]);

  const echoState = useMemo(
    () => ensureAncestralEchoState(state, catalog),
    [state, catalog]
  );
  const orderGate = useMemo(() => checkLegacyOrderAccess(state), [state]);
  const echoGate = useMemo(() => checkAncestralEchoesAccess(state), [state]);

  if (!open) return null;

  const inst = state.legacyInstitution ?? null;

  const toggleTenet = (tenet: string) => {
    setSelectedTenets((prev) =>
      prev.includes(tenet)
        ? prev.filter((t) => t !== tenet)
        : prev.length < 4
          ? [...prev, tenet]
          : prev
    );
  };

  const handleFound = () => {
    const res = foundLegacyInstitution(state, catalog, {
      name: instName,
      kind: instKind,
      tenets: selectedTenets,
    });
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('promote');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  const handleBuildWing = (wingId: (typeof INSTITUTION_WINGS)[number]['id']) => {
    const res = buildInstitutionWing(state, wingId);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('confirm');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  const handleRecruit = () => {
    const res = recruitInstitutionApprentice(state);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('confirm');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  const handleCommune = (echoId: string) => {
    const res = communeWithAncestralEcho(state, catalog, echoId);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('holonet');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  const handlePhantomTrial = (echoId: string) => {
    const res = confrontDarkPhantomTrial(state, catalog, echoId);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('promote');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Founded Order and Ancestral Force Echoes"
      data-testid="legacy-order-echoes-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="datapad-sheet-card w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#2A3B52] bg-[#0B111A] text-white overflow-hidden pb-safe-bottom">
        <SheetGrabHandle className="bg-[#0F1622]" onDismiss={onClose} />
        {breadcrumbBar}

        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#E0A43E] truncate">
              Dynastic Sanctum · {inst ? `${inst.name} (Prestige ${inst.prestige})` : 'Unfounded Charter'} · {echoState.echoes.length} Echoes
            </div>
            <h2 className="font-display text-lg font-bold tracking-wide text-white truncate">
              Legacy Order & Ancestral Echoes
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Legacy Order and Echoes"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Sub-tab Switcher */}
        <div className="shrink-0 grid grid-cols-2 border-b border-[#1C2736] bg-[#0C121C]">
          <button
            type="button"
            data-testid="legacy-tab-order"
            onClick={() => setTab('order')}
            className={`min-h-[44px] inline-flex items-center justify-center gap-2 text-xs font-bold border-b-2 transition-colors ${
              tab === 'order'
                ? 'border-[#E0A43E] text-[#FDE68A] bg-[#141923]'
                : 'border-transparent text-[#94A3B8] hover:text-white'
            }`}
          >
            <Building2 className="w-4 h-4" aria-hidden="true" />
            <span>Founded Order / Clan</span>
          </button>
          <button
            type="button"
            data-testid="legacy-tab-echoes"
            onClick={() => setTab('echoes')}
            className={`min-h-[44px] inline-flex items-center justify-center gap-2 text-xs font-bold border-b-2 transition-colors ${
              tab === 'echoes'
                ? 'border-[#38BDF8] text-[#BAE6FD] bg-[#101B29]'
                : 'border-transparent text-[#94A3B8] hover:text-white'
            }`}
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Ancestral Force Echoes</span>
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-4 sm:p-5 space-y-4">
          {notice && (
            <div
              data-testid="legacy-order-notice"
              className="rounded-xl border border-[#38BDF8]/45 bg-[#0C1D2E] px-3.5 py-2.5 text-xs text-[#BAE6FD]"
            >
              {notice}
            </div>
          )}

          {tab === 'order' && !inst && (
            <div className="space-y-4">
              {!orderGate.allowed && (
                <div
                  data-testid="legacy-order-lock-banner"
                  className="rounded-xl border border-[#EF4444]/40 bg-[#1B0F14] px-3.5 py-2.5 text-xs text-[#FCA5A5] flex items-center gap-2"
                >
                  <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{orderGate.reason}</span>
                </div>
              )}
              <div className="rounded-xl border border-[#25354B] bg-[#0E1622] p-3.5 text-xs text-[#CBD5E1] leading-relaxed">
                Found a persistent dynasty institution (Enclave, Sith Academy, Beskar Covert, Trade Syndicate, or Rebel Cell) that earns annual revenue and passes to your heirs.
              </div>

              <div className="space-y-1.5">
                <label htmlFor="legacy-inst-name" className="text-xs font-bold text-[#E2E8F0]">
                  Institution Name
                </label>
                <input
                  id="legacy-inst-name"
                  data-testid="legacy-inst-name-input"
                  type="text"
                  value={instName}
                  onChange={(e) => setInstName(e.target.value)}
                  placeholder="e.g., Order of the Outer Horizon"
                  className="w-full min-h-[44px] rounded-xl border border-[#27384F] bg-[#080D15] px-3 text-sm text-white placeholder-[#64748B] focus:border-[#E0A43E] focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-[#E2E8F0]">Charter Tradition</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {INSTITUTION_KINDS.map((k) => {
                    const active = instKind === k.id;
                    return (
                      <button
                        key={k.id}
                        type="button"
                        data-testid={`legacy-kind-${k.id}`}
                        onClick={() => setInstKind(k.id)}
                        className={`min-h-[44px] rounded-xl border p-3 text-left transition-colors ${
                          active
                            ? 'border-[#E0A43E] bg-[#1C1810]'
                            : 'border-[#1E2B3B] bg-[#0D131D] hover:border-[#334760]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">{k.title}</span>
                          <span className="font-mono-tabular text-[10px] text-[#6EE7B7]">
                            +{k.baseIncome.toLocaleString()} cr/yr
                          </span>
                        </div>
                        <p className="text-[11px] text-[#94A3B8] mt-1">{k.tagline}</p>
                        <div className="font-mono-tabular text-[10px] text-[#E0A43E] mt-1">
                          Founding Charter: {k.foundingCost.toLocaleString()} cr
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-[#E2E8F0]">Founding Tenets (up to 4)</div>
                <div className="flex flex-wrap gap-2">
                  {TENET_OPTIONS.map((t) => {
                    const checked = selectedTenets.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => toggleTenet(t)}
                        className={`min-h-[38px] rounded-lg border px-3 text-xs font-medium ${
                          checked
                            ? 'border-[#38BDF8] bg-[#0E2236] text-[#BAE6FD]'
                            : 'border-[#233246] bg-[#0D141F] text-[#94A3B8]'
                        }`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                data-testid="legacy-found-btn"
                disabled={!orderGate.allowed}
                onClick={handleFound}
                className="w-full min-h-[46px] rounded-xl bg-[#E0A43E] text-xs font-bold text-[#090D12] hover:bg-[#EEB854] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Charter Institution (12,000 cr)
              </button>
            </div>
          )}

          {tab === 'order' && inst && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#E0A43E]/40 bg-[#14171F] p-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-mono-tabular text-[10px] uppercase text-[#E0A43E]">
                      {INSTITUTION_KINDS.find((k) => k.id === inst.kind)?.title} · {inst.planetName}
                    </div>
                    <h3 className="font-display text-base font-bold text-white">{inst.name}</h3>
                  </div>
                  <div className="text-right font-mono-tabular">
                    <div className="text-xs font-bold text-[#6EE7B7]">
                      Treasury {inst.treasury.toLocaleString()} cr
                    </div>
                    <div className="text-[10px] text-[#94A3B8]">
                      Gen {inst.generationsEndured} · Prestige {inst.prestige}/100
                    </div>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#E0A43E]"
                    style={{ width: `${inst.prestige}%` }}
                  />
                </div>
                {inst.tenets.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {inst.tenets.map((tenet) => (
                      <span
                        key={tenet}
                        className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-[#CBD5E1]"
                      >
                        {tenet}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Architectural Wings */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                  Sanctum Wings ({inst.wings.length}/{INSTITUTION_WINGS.length})
                </h4>
                <div className="space-y-2">
                  {INSTITUTION_WINGS.map((w) => {
                    const built = inst.wings.includes(w.id);
                    return (
                      <div
                        key={w.id}
                        className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 ${
                          built
                            ? 'border-[#4EBA87]/50 bg-[#0D1E19]'
                            : 'border-[#1E2B3B] bg-[#0D131D]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-white flex items-center gap-1.5">
                            {built && <CheckCircle2 className="w-3.5 h-3.5 text-[#6EE7B7]" aria-hidden="true" />}
                            <span>{w.title}</span>
                          </div>
                          <div className="text-[11px] text-[#94A3B8] mt-0.5">{w.benefitText}</div>
                        </div>
                        {!built && (
                          <button
                            type="button"
                            data-testid={`legacy-build-wing-${w.id}`}
                            onClick={() => handleBuildWing(w.id)}
                            className="min-h-[40px] rounded-lg bg-[#38BDF8] px-3 text-xs font-bold text-[#071018] hover:bg-[#5CD0FF]"
                          >
                            Build ({w.cost.toLocaleString()} cr)
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Apprentices Roster */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
                    <span>Initiates & Cadre ({inst.apprentices.length}/6)</span>
                  </h4>
                  <button
                    type="button"
                    data-testid="legacy-recruit-apprentice-btn"
                    onClick={handleRecruit}
                    disabled={inst.apprentices.length >= 6}
                    className="min-h-[40px] rounded-lg border border-[#38BDF8]/50 bg-[#0E2236] px-3 text-xs font-bold text-[#BAE6FD] disabled:opacity-40"
                  >
                    Recruit Initiate (2,000 cr)
                  </button>
                </div>
                {inst.apprentices.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#243449] p-3 text-xs text-[#94A3B8]">
                    No initiates sworn yet. Sponsor an initiate to raise annual stipend yields.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {inst.apprentices.map((a) => (
                      <div
                        key={a.id}
                        className="rounded-xl border border-white/[0.08] bg-[#0D131D] p-3 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-bold text-white">{a.name}</div>
                          <div className="text-[11px] text-[#94A3B8]">
                            {a.speciesName} · {a.roleTitle}
                          </div>
                        </div>
                        <div className="font-mono-tabular text-xs font-bold text-[#6EE7B7]">
                          Skill {a.skill}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'echoes' && (
            <div className="space-y-3">
              {!echoGate.allowed && (
                <div
                  data-testid="ancestral-echoes-lock-banner"
                  className="rounded-xl border border-[#EF4444]/40 bg-[#1B0F14] px-3.5 py-2.5 text-xs text-[#FCA5A5] flex items-center gap-2"
                >
                  <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{echoGate.reason}</span>
                </div>
              )}
              {echoState.activeWhisper && (
                <div className="rounded-xl border border-[#38BDF8]/40 bg-[#0B1928] p-3.5 text-xs text-[#E0F2FE] italic">
                  “{echoState.activeWhisper}”
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular text-[#94A3B8]">
                <span>Communions: {echoState.communionCount}</span>
                <span>Purified Phantoms: {echoState.purifiedPhantomCount}</span>
              </div>

              <div className="space-y-2.5">
                {echoState.echoes.map((echo) => {
                  const isDark = echo.kind === 'sith_phantom';
                  return (
                    <div
                      key={echo.id}
                      data-testid={`ancestral-echo-${echo.id}`}
                      className={`rounded-xl border p-4 space-y-2.5 ${
                        isDark
                          ? 'border-[#EF4444]/45 bg-[#1B0F14]'
                          : 'border-[#38BDF8]/40 bg-[#0D1824]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="font-mono-tabular text-[10px] uppercase text-[#94A3B8]">
                            {isDark ? 'Dark Side Phantom' : 'Luminous Force Spirit'} · Gen {echo.generation} · {echo.eraName}
                          </div>
                          <h3 className="font-display text-sm font-bold text-white">
                            {echo.name} — {echo.title}
                          </h3>
                        </div>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            isDark
                              ? 'bg-[#EF4444]/20 text-[#FCA5A5]'
                              : 'bg-[#38BDF8]/20 text-[#BAE6FD]'
                          }`}
                        >
                          Align {echo.alignmentAtPassing}
                        </span>
                      </div>

                      <p className="text-xs italic text-[#CBD5E1]">“{echo.whisperQuote}”</p>

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          data-testid={`echo-commune-${echo.id}`}
                          disabled={!echoGate.allowed}
                          onClick={() => handleCommune(echo.id)}
                          className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/50 bg-[#0E2236] px-3 text-xs font-bold text-[#BAE6FD] hover:bg-[#15314D] disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Commune (Yearly)</span>
                        </button>

                        {isDark && !echo.resolvedTrial && (
                          <button
                            type="button"
                            data-testid={`echo-phantom-trial-${echo.id}`}
                            disabled={!echoGate.allowed}
                            onClick={() => handlePhantomTrial(echo.id)}
                            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg bg-[#EF4444] px-3 text-xs font-bold text-white hover:bg-[#F87171] disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Confront Shadow Trial</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
