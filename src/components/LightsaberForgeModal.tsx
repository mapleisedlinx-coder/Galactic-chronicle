import React, { useEffect, useMemo, useState } from 'react';
import { Check, Hammer, Lock, Rocket, Shield, Sparkles, Vault, X } from 'lucide-react';
import type { CharacterState, StarshipDeckModuleId } from '../engine/types';
import { checkGearForgeAccess } from '../engine/ageAndRoleGates';
import {
  ensureGalacticExpansionState,
  equipForgedGear,
  EXPANSION_CATALOG,
  forgeLightsaber,
  forgeNonForceGear,
  toggleVaultHeirloom,
} from '../engine/galacticExpansion';
import {
  BESKAR_ALLOYS,
  BESKAR_TACTICAL_MODULES,
  CLAN_SIGNETS,
  forgeBeskarArmorSet,
  getStarshipDeckBonuses,
  installStarshipDeckModule,
  STARSHIP_DECK_MODULES,
} from '../engine/forgeAndShowdowns';
import { playDatapadTone } from '../engine/sound';

interface LightsaberForgeModalProps {
  open: boolean;
  state: CharacterState;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

const LightsaberSvgPreview: React.FC<{
  bladeHex: string;
  glowHex: string;
  hiltFormId: string;
  weaponName: string;
}> = ({ bladeHex, glowHex, hiltFormId, weaponName }) => {
  const isDual = hiltFormId === 'dual_blade';
  const isCrossguard = hiltFormId === 'crossguard';
  const isCurved = hiltFormId === 'curved_hilt';
  const isShoto = hiltFormId === 'shoto_pair';

  return (
    <div className="rounded-xl border border-[#1E2C3E] bg-[#060A11] p-3">
      <svg
        viewBox="0 0 460 110"
        className="w-full h-24 block"
        role="img"
        aria-label={`Lightsaber blueprint for ${weaponName}`}
      >
        <defs>
          <filter id="saber-glow" x="-20%" y="-80%" width="140%" height="260%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle technical blueprint grid */}
        <line x1="0" y1="55" x2="460" y2="55" stroke="#132032" strokeWidth="1" strokeDasharray="4 4" />
        <line x1="150" y1="12" x2="150" y2="98" stroke="#132032" strokeWidth="1" />
        <line x1="310" y1="12" x2="310" y2="98" stroke="#132032" strokeWidth="1" />

        {isDual ? (
          <>
            {/* Left blade */}
            <rect x="20" y="50" width="148" height="10" rx="5" fill={bladeHex} filter="url(#saber-glow)" />
            <rect x="24" y="52.5" width="144" height="5" rx="2.5" fill={glowHex} />
            {/* Right blade */}
            <rect x="292" y="50" width="148" height="10" rx="5" fill={bladeHex} filter="url(#saber-glow)" />
            <rect x="292" y="52.5" width="144" height="5" rx="2.5" fill={glowHex} />
            {/* Central double hilt */}
            <rect x="168" y="45" width="124" height="20" rx="3" fill="#475569" stroke="#CBD5E1" strokeWidth="1.2" />
            <rect x="195" y="45" width="70" height="20" fill="#1E293B" />
            <circle cx="230" cy="55" r="3.5" fill="#E0A43E" />
          </>
        ) : isShoto ? (
          <>
            {/* Primary upper saber */}
            <rect x="148" y="31" width="235" height="9" rx="4.5" fill={bladeHex} filter="url(#saber-glow)" />
            <rect x="148" y="33.5" width="231" height="4" rx="2" fill={glowHex} />
            <rect x="78" y="27" width="70" height="17" rx="3" fill="#475569" stroke="#CBD5E1" strokeWidth="1.1" />
            {/* Off-hand shoto lower saber */}
            <rect x="168" y="69" width="175" height="8" rx="4" fill={bladeHex} filter="url(#saber-glow)" />
            <rect x="168" y="71.2" width="171" height="3.6" rx="1.8" fill={glowHex} />
            <rect x="110" y="65" width="58" height="16" rx="3" fill="#475569" stroke="#CBD5E1" strokeWidth="1.1" />
          </>
        ) : (
          <>
            {/* Main plasma blade */}
            <rect x="176" y="49" width="260" height="12" rx="6" fill={bladeHex} filter="url(#saber-glow)" />
            <rect x="176" y="52.5" width="254" height="5" rx="2.5" fill={glowHex} />
            {/* Crossguard quillons */}
            {isCrossguard && (
              <>
                <rect x="162" y="20" width="8" height="24" rx="4" fill={bladeHex} filter="url(#saber-glow)" />
                <rect x="164" y="22" width="4" height="20" rx="2" fill={glowHex} />
                <rect x="162" y="66" width="8" height="24" rx="4" fill={bladeHex} filter="url(#saber-glow)" />
                <rect x="164" y="68" width="4" height="20" rx="2" fill={glowHex} />
              </>
            )}
            {/* Hilt body */}
            {isCurved ? (
              <path
                d="M 64 62 Q 116 58 176 46 L 176 64 Q 118 76 68 78 Z"
                fill="#475569"
                stroke="#CBD5E1"
                strokeWidth="1.2"
              />
            ) : (
              <>
                <rect x="76" y="45" width="100" height="20" rx="3" fill="#475569" stroke="#CBD5E1" strokeWidth="1.2" />
                <rect x="96" y="45" width="42" height="20" fill="#1E293B" />
                <rect x="156" y="42" width="20" height="26" rx="2" fill="#64748B" stroke="#E2E8F0" strokeWidth="1" />
                <circle cx="132" cy="55" r="3" fill="#E0A43E" />
              </>
            )}
          </>
        )}
      </svg>
    </div>
  );
};

const BeskarCuirassSvgPreview: React.FC<{
  plateHex: string;
  sheenHex: string;
  accentHex: string;
  signetName: string;
}> = ({ plateHex, sheenHex, accentHex, signetName }) => (
  <div className="rounded-xl border border-[#1E2C3E] bg-[#060A11] p-3">
    <svg
      viewBox="0 0 360 120"
      className="w-full h-28 block"
      role="img"
      aria-label={`Beskar Armor blueprint with ${signetName}`}
    >
      <line x1="0" y1="60" x2="360" y2="60" stroke="#132032" strokeWidth="1" strokeDasharray="4 4" />
      <line x1="180" y1="8" x2="180" y2="112" stroke="#132032" strokeWidth="1" />
      {/* Left: Beskar T-Visor Helm */}
      <g transform="translate(52, 14)">
        <path
          d="M16 42 C16 10, 80 10, 80 42 L78 72 C78 82, 64 88, 48 88 C32 88, 18 82, 18 72 Z"
          fill={plateHex}
          stroke={sheenHex}
          strokeWidth="1.6"
        />
        <path d="M18 39 Q48 33 78 39 L78 44 Q48 38 18 44 Z" fill={accentHex} opacity="0.92" />
        <path d="M24 44 H72 L69 53 H54 V84 H42 V53 H27 Z" fill="#05090E" stroke={accentHex} strokeWidth="1.2" />
      </g>
      {/* Right: Sculpted Cuirass & Clan Signet */}
      <g transform="translate(196, 14)">
        <path d="M8 22 L44 8 L76 22 L112 8 L148 22 L134 86 L76 98 L18 86 Z" fill="#0F1724" stroke="#334155" strokeWidth="1.2" />
        <path d="M20 26 L70 36 L66 78 L28 70 Z" fill={plateHex} stroke={sheenHex} strokeWidth="1.2" />
        <path d="M132 26 L82 36 L86 78 L124 70 Z" fill={plateHex} stroke={sheenHex} strokeWidth="1.2" />
        <polygon points="76,40 86,52 76,64 66,52" fill={accentHex} stroke={sheenHex} strokeWidth="1" />
        <text x="76" y="108" textAnchor="middle" fill={accentHex} fontSize="8.5" fontFamily="monospace">
          {signetName.toUpperCase()}
        </text>
      </g>
    </svg>
  </div>
);

const StarshipDeckSvgPreview: React.FC<{ installed: StarshipDeckModuleId[] }> = ({ installed }) => {
  const has = (id: StarshipDeckModuleId) => installed.includes(id);
  return (
    <div className="rounded-xl border border-[#1E2C3E] bg-[#060A11] p-3">
      <svg viewBox="0 0 420 120" className="w-full h-28 block" role="img" aria-label="Starship Deck Cutaway Blueprint">
        {/* Freighter Hull Silhouette */}
        <path
          d="M36 60 L110 22 L310 18 L384 48 L384 72 L310 102 L110 98 Z"
          fill="#0D1624"
          stroke="#38BDF8"
          strokeWidth="1.4"
          strokeOpacity="0.65"
        />
        {/* Cockpit / Stealth Transponder */}
        <rect
          x="306"
          y="42"
          width="66"
          height="36"
          rx="6"
          fill={has('stealth_transponder_suite') ? '#0E2D3D' : '#111A29'}
          stroke={has('stealth_transponder_suite') ? '#38BDF8' : '#334155'}
          strokeWidth="1.5"
        />
        <text x="339" y="63" textAnchor="middle" fill={has('stealth_transponder_suite') ? '#7DD3FC' : '#64748B'} fontSize="8" fontFamily="monospace">
          COMMS
        </text>
        {/* Gunnery Well */}
        <circle
          cx="256"
          cy="60"
          r="20"
          fill={has('quad_turbolaser_bay') ? '#2C181C' : '#111A29'}
          stroke={has('quad_turbolaser_bay') ? '#F87171' : '#334155'}
          strokeWidth="1.5"
        />
        <text x="256" y="63" textAnchor="middle" fill={has('quad_turbolaser_bay') ? '#FCA5A5' : '#64748B'} fontSize="7.5" fontFamily="monospace">
          TURRET
        </text>
        {/* Cargo Hold */}
        <rect
          x="156"
          y="26"
          width="74"
          height="30"
          rx="5"
          fill={has('hidden_smuggling_hold') ? '#261F10' : '#111A29'}
          stroke={has('hidden_smuggling_hold') ? '#E0A43E' : '#334155'}
          strokeWidth="1.5"
        />
        <text x="193" y="44" textAnchor="middle" fill={has('hidden_smuggling_hold') ? '#FDE68A' : '#64748B'} fontSize="7.5" fontFamily="monospace">
          CARGO BAY
        </text>
        {/* Medbay */}
        <rect
          x="156"
          y="64"
          width="74"
          height="30"
          rx="5"
          fill={has('automated_bacta_medbay') ? '#0F2A22' : '#111A29'}
          stroke={has('automated_bacta_medbay') ? '#4EBA87' : '#334155'}
          strokeWidth="1.5"
        />
        <text x="193" y="82" textAnchor="middle" fill={has('automated_bacta_medbay') ? '#86EFAC' : '#64748B'} fontSize="7.5" fontFamily="monospace">
          MEDBAY
        </text>
        {/* Hyperdrive Core */}
        <rect
          x="66"
          y="38"
          width="74"
          height="44"
          rx="6"
          fill={has('class_05_hyperdrive') ? '#1D1838' : '#111A29'}
          stroke={has('class_05_hyperdrive') ? '#A78BFA' : '#334155'}
          strokeWidth="1.5"
        />
        <text x="103" y="63" textAnchor="middle" fill={has('class_05_hyperdrive') ? '#DDD6FE' : '#64748B'} fontSize="7.5" fontFamily="monospace">
          HYPERDRIVE
        </text>
      </svg>
    </div>
  );
};

export const LightsaberForgeModal: React.FC<LightsaberForgeModalProps> = ({
  open,
  state,
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const [tab, setTab] = useState<'lightsaber' | 'beskar' | 'starship' | 'gear' | 'arsenal'>('lightsaber');
  const [kyberId, setKyberId] = useState(EXPANSION_CATALOG.forgeCatalog.kyberCrystals[0].id);
  const [hiltFormId, setHiltFormId] = useState(EXPANSION_CATALOG.forgeCatalog.hiltForms[0].id);
  const [emitterId, setEmitterId] = useState(EXPANSION_CATALOG.forgeCatalog.emitters[0].id);
  const [powerCellId, setPowerCellId] = useState(EXPANSION_CATALOG.forgeCatalog.powerCells[0].id);
  const [customName, setCustomName] = useState('');
  const [gearName, setGearName] = useState('');
  const [beskarAlloyId, setBeskarAlloyId] = useState(BESKAR_ALLOYS[0].id);
  const [beskarSignetId, setBeskarSignetId] = useState(CLAN_SIGNETS[0].id);
  const [beskarModId, setBeskarModId] = useState(BESKAR_TACTICAL_MODULES[0].id);
  const [beskarName, setBeskarName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const exp = useMemo(() => ensureGalacticExpansionState(state), [state]);
  const forgeGate = useMemo(() => checkGearForgeAccess(state), [state]);

  useEffect(() => {
    if (!open) {
      setNotice(null);
    }
  }, [open, state.id]);

  if (!open) return null;

  const kyber =
    EXPANSION_CATALOG.forgeCatalog.kyberCrystals.find((k) => k.id === kyberId) ??
    EXPANSION_CATALOG.forgeCatalog.kyberCrystals[0];
  const hilt =
    EXPANSION_CATALOG.forgeCatalog.hiltForms.find((h) => h.id === hiltFormId) ??
    EXPANSION_CATALOG.forgeCatalog.hiltForms[0];
  const emitter =
    EXPANSION_CATALOG.forgeCatalog.emitters.find((e) => e.id === emitterId) ??
    EXPANSION_CATALOG.forgeCatalog.emitters[0];
  const cell =
    EXPANSION_CATALOG.forgeCatalog.powerCells.find((p) => p.id === powerCellId) ??
    EXPANSION_CATALOG.forgeCatalog.powerCells[0];

  const forgeRumor = exp.activeRumors.find((r) => r.category === 'forge' && !r.consumed);
  const rawCost = kyber.cost + hilt.cost + emitter.cost + cell.cost;
  const finalCost = forgeRumor
    ? Math.round(rawCost * (1 - forgeRumor.discountPct / 100))
    : rawCost;
  const totalDuel = kyber.duelBonus + hilt.duelBonus + emitter.duelBonus + cell.duelBonus;
  const totalCombat = kyber.combatBonus + hilt.combatBonus + emitter.combatBonus + cell.combatBonus;

  const handleForgeLightsaber = () => {
    const res = forgeLightsaber(state, {
      customName,
      kyberId,
      hiltFormId,
      emitterId,
      powerCellId,
    });
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('victory');
      setCustomName('');
      onCommitState(res.state, res.message);
      setTab('arsenal');
    } else {
      playDatapadTone('alert');
    }
  };

  const handleForgeGear = (bpId: string) => {
    const res = forgeNonForceGear(state, bpId, gearName);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('victory');
      setGearName('');
      onCommitState(res.state, res.message);
      setTab('arsenal');
    } else {
      playDatapadTone('alert');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Lightsaber and Gear Forging Workbench"
      data-testid="lightsaber-forge-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[93dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden">
        {breadcrumbBar}
        {/* Header */}
        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              Masterwork Workbench · {state.credits.toLocaleString()} cr · {exp.forgedArsenal.length} Forged
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-white truncate">
              Lightsaber &amp; Beskar Gear Forge
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Forging Workbench"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Sub-Tabs */}
        <div className="shrink-0 px-4 py-3 sm:px-5 border-b border-[#182230] flex flex-wrap items-center gap-2">
          {[
            { id: 'lightsaber' as const, label: 'Lightsaber' },
            { id: 'beskar' as const, label: 'Beskar Armor' },
            { id: 'starship' as const, label: `Ship Deck (${(state.starshipDeckModules ?? []).length}/5)` },
            { id: 'gear' as const, label: 'Blasters & Gear' },
            { id: 'arsenal' as const, label: `Arsenal (${exp.forgedArsenal.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              data-testid={`forge-tab-${t.id}`}
              onClick={() => {
                playDatapadTone('nav');
                setTab(t.id);
              }}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#E0A43E] text-[#0B0F14]'
                  : 'border border-[#233246] bg-[#101824] text-[#9FB0C3] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 max-h-[calc(93dvh-9rem)] overflow-y-auto overscroll-y-contain touch-pan-y px-4 py-4 sm:px-5 space-y-4">
          {notice && (
            <div className="rounded-lg border border-[#2B435E] bg-[#101C2B] px-3.5 py-2.5 text-xs text-[#CBD5E1]">
              {notice}
            </div>
          )}

          {!forgeGate.allowed && tab !== 'arsenal' && (
            <div
              data-testid="forge-locked-banner"
              className="rounded-lg border border-[#7F2929] bg-[#211116] px-3.5 py-2.5 text-xs text-[#FCA5A5] flex items-start gap-2"
            >
              <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{forgeGate.reason}</span>
            </div>
          )}

          {tab === 'lightsaber' && (
            <div className="space-y-4">
              <LightsaberSvgPreview
                bladeHex={kyber.hex}
                glowHex={kyber.glowHex}
                hiltFormId={hilt.id}
                weaponName={customName || `${kyber.name} ${hilt.name}`}
              />

              {/* Live Forge Telemetry Strip */}
              <div className="rounded-xl border border-[#1E2C3E] bg-[#0F1622] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#CBD5E1]">
                  <span>
                    Duel <strong className="text-[#38BDF8]">+{totalDuel}</strong>
                  </span>
                  <span>·</span>
                  <span>
                    Combat <strong className="text-[#86EFAC]">+{totalCombat}</strong>
                  </span>
                  <span>·</span>
                  <span className="text-[#94A3B8]">{kyber.originPlanet}</span>
                </div>
                <div className="font-bold text-[#E0A43E]">
                  {finalCost.toLocaleString()} cr
                  {forgeRumor ? ` (-${forgeRumor.discountPct}% Rumor)` : ''}
                </div>
              </div>

              {/* Kyber Crystal Picker */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-white">1. Kyber Crystal Attunement</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {EXPANSION_CATALOG.forgeCatalog.kyberCrystals.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      data-testid={`kyber-opt-${c.id}`}
                      onClick={() => setKyberId(c.id)}
                      className={`min-h-[54px] p-2.5 rounded-xl border text-left transition-colors ${
                        kyberId === c.id
                          ? 'border-[#E0A43E] bg-[#1A1A14]'
                          : 'border-[#1E2C3E] bg-[#101824] hover:border-[#344A64]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span className="text-[11px] font-semibold text-white truncate">
                          {c.name}
                        </span>
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#94A3B8] mt-1">
                        {c.cost.toLocaleString()} cr · +{c.duelBonus} Duel
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Hilt Form Picker */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-white">2. Hilt Form Architecture</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {EXPANSION_CATALOG.forgeCatalog.hiltForms.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      data-testid={`hilt-opt-${h.id}`}
                      onClick={() => setHiltFormId(h.id)}
                      className={`min-h-[54px] p-2.5 rounded-xl border text-left transition-colors ${
                        hiltFormId === h.id
                          ? 'border-[#38BDF8] bg-[#0F1E2E]'
                          : 'border-[#1E2C3E] bg-[#101824] hover:border-[#344A64]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{h.name}</span>
                        <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                          {h.cost} cr
                        </span>
                      </div>
                      <div className="text-[11px] text-[#94A3B8] mt-0.5">{h.summary}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Emitter & Power Cell */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-white block" htmlFor="forge-emitter">
                    3. Emitter Matrix
                  </label>
                  <select
                    id="forge-emitter"
                    value={emitterId}
                    onChange={(e) => setEmitterId(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-[#243449] bg-[#101824] px-3 text-xs text-white"
                  >
                    {EXPANSION_CATALOG.forgeCatalog.emitters.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name} ({e.cost} cr · +{e.duelBonus} Duel)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-white block" htmlFor="forge-cell">
                    4. Power Cell Core
                  </label>
                  <select
                    id="forge-cell"
                    value={powerCellId}
                    onChange={(e) => setPowerCellId(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-[#243449] bg-[#101824] px-3 text-xs text-white"
                  >
                    {EXPANSION_CATALOG.forgeCatalog.powerCells.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.cost} cr · +{p.combatBonus} Combat)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Custom Blade Name + Forge CTA */}
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <input
                  type="text"
                  data-testid="forge-saber-name-input"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Name your signature lightsaber (e.g. Dawn of Ilum)"
                  className="flex-1 min-h-[46px] rounded-xl border border-[#243449] bg-[#101824] px-3.5 text-xs sm:text-sm text-white placeholder-[#64748B]"
                />
                <button
                  type="button"
                  data-testid="forge-lightsaber-submit"
                  disabled={!forgeGate.allowed || state.credits < finalCost}
                  onClick={handleForgeLightsaber}
                  className="min-h-[46px] px-5 rounded-xl bg-[#E0A43E] text-[#0B0F14] text-xs sm:text-sm font-bold hover:bg-[#EBBA61] disabled:bg-[#192330] disabled:text-[#64748B] disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {forgeGate.allowed ? (
                    <Hammer className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Lock className="w-4 h-4" aria-hidden="true" />
                  )}
                  {forgeGate.allowed
                    ? `Forge & Equip (${finalCost.toLocaleString()} cr)`
                    : `Requires Age ${forgeGate.minAge ?? 14}+`}
                </button>
              </div>
            </div>
          )}

          {tab === 'gear' && (
            <div className="space-y-3.5">
              <input
                type="text"
                value={gearName}
                onChange={(e) => setGearName(e.target.value)}
                placeholder="Optional custom inscription name for Beskar / Blaster / Ship Mod"
                className="w-full min-h-[44px] rounded-xl border border-[#243449] bg-[#101824] px-3.5 text-xs text-white placeholder-[#64748B]"
              />
              <div className="grid grid-cols-1 gap-3">
                {EXPANSION_CATALOG.forgeCatalog.nonForceBlueprints.map((bp) => {
                  const canAfford = state.credits >= bp.cost;
                  return (
                    <div
                      key={bp.id}
                      className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-white">{bp.name}</div>
                        <div className="font-mono-tabular text-[11px] text-[#86EFAC]">
                          +{bp.combatBonus} Combat · +{bp.duelBonus} Duel · +{bp.intimidation} Intimidation
                        </div>
                        <p className="text-xs text-[#9FB0C3]">{bp.summary}</p>
                      </div>
                      <button
                        type="button"
                        data-testid={`forge-gear-${bp.id}`}
                        disabled={!forgeGate.allowed || !canAfford}
                        onClick={() => handleForgeGear(bp.id)}
                        className="min-h-[44px] px-4 rounded-xl bg-[#E0A43E] text-[#0B0F14] text-xs font-bold hover:bg-[#EBBA61] disabled:bg-[#192330] disabled:text-[#64748B] disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        {forgeGate.allowed
                          ? `Commission (${bp.cost.toLocaleString()} cr)`
                          : `Requires Age ${forgeGate.minAge ?? 14}+`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'arsenal' && (
            <div className="space-y-3">
              {exp.forgedArsenal.length === 0 ? (
                <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-6 text-center space-y-2">
                  <Sparkles className="w-6 h-6 text-[#E0A43E] mx-auto" aria-hidden="true" />
                  <div className="text-sm font-semibold text-white">No Custom Forged Gear Yet</div>
                  <p className="text-xs text-[#94A3B8]">
                    Craft a custom Kyber lightsaber, pure Beskar armor, or starship hardpoint to boost combat and pass down through the Dynasty Vault.
                  </p>
                </div>
              ) : (
                exp.forgedArsenal.map((item) => (
                  <div
                    key={item.id}
                    data-testid={`arsenal-item-${item.id}`}
                    className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: item.accentHex }}
                        />
                        <span className="text-sm font-semibold text-white truncate">
                          {item.customName}
                        </span>
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {item.kyberName ? `${item.kyberName} · ${item.hiltFormName}` : item.category.replace('_', ' ')} · Forged by {item.forgedByName}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#86EFAC]">
                        +{item.combatBonus} Combat · +{item.duelBonus} Duel · +{item.intimidationBonus} Intimidation
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const res = equipForgedGear(state, item.id);
                          playDatapadTone('confirm');
                          onCommitState(res.state, res.message);
                        }}
                        className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                          item.equipped
                            ? 'bg-[#12261E] border border-[#2E6F52] text-[#86EFAC]'
                            : 'border border-[#243449] bg-[#0D1420] text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        {item.equipped ? <Check className="w-3.5 h-3.5" /> : <Shield className="w-3.5 h-3.5" />}
                        {item.equipped ? 'Equipped' : 'Equip'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const res = toggleVaultHeirloom(state, item.id);
                          playDatapadTone('nav');
                          onCommitState(res.state, res.message);
                        }}
                        className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                          item.vaultedAsHeirloom
                            ? 'bg-[#211A0D] border border-[#E0A43E]/60 text-[#FDE68A]'
                            : 'border border-[#243449] bg-[#0D1420] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        <Vault className="w-3.5 h-3.5" aria-hidden="true" />
                        {item.vaultedAsHeirloom ? 'In Dynasty Vault' : 'Vault Heirloom'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'beskar' && (() => {
            const alloy = BESKAR_ALLOYS.find((a) => a.id === beskarAlloyId) ?? BESKAR_ALLOYS[0];
            const signet = CLAN_SIGNETS.find((s) => s.id === beskarSignetId) ?? CLAN_SIGNETS[0];
            const mod = BESKAR_TACTICAL_MODULES.find((m) => m.id === beskarModId) ?? BESKAR_TACTICAL_MODULES[0];
            const beskarCost = alloy.cost + signet.cost + mod.cost;
            return (
              <div className="space-y-4" data-testid="beskar-armor-forge">
                <BeskarCuirassSvgPreview
                  plateHex={alloy.plateHex}
                  sheenHex={alloy.sheenHex}
                  accentHex={signet.accentHex}
                  signetName={signet.name}
                />

                {state.beskarArmorForge && (
                  <div className="rounded-xl border border-[#4EBA87]/40 bg-[#0D1F1A] px-3.5 py-2.5 text-xs text-[#A7F3D0]">
                    Active Armor: <strong>{state.beskarArmorForge.customName}</strong> ({state.beskarArmorForge.alloyName} · {state.beskarArmorForge.signetName} · +{state.beskarArmorForge.showdownBonus} Showdown Edge)
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-white">1. Beskar Alloy Purity</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {BESKAR_ALLOYS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setBeskarAlloyId(a.id)}
                        className={`min-h-[54px] p-2.5 rounded-xl border text-left ${
                          beskarAlloyId === a.id
                            ? 'border-[#E0A43E] bg-[#1A1A14]'
                            : 'border-[#1E2C3E] bg-[#101824]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-white">
                          <span>{a.name}</span>
                          <span className="font-mono-tabular text-[#E0A43E]">{a.cost.toLocaleString()} cr</span>
                        </div>
                        <div className="text-[11px] text-[#94A3B8] mt-0.5">
                          +{a.combatBonus} Combat · +{a.defenseBonus} Defense
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-white">2. Clan &amp; Syndicate Signet</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {CLAN_SIGNETS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setBeskarSignetId(s.id)}
                        className={`min-h-[52px] p-2.5 rounded-xl border text-left ${
                          beskarSignetId === s.id
                            ? 'border-[#E0A43E] bg-[#1A1A14]'
                            : 'border-[#1E2C3E] bg-[#101824]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-white">
                          <span>{s.name}</span>
                          <span className="font-mono-tabular text-[#E0A43E]">{s.cost.toLocaleString()} cr</span>
                        </div>
                        <div className="text-[11px] text-[#94A3B8] mt-0.5">+{s.charismaBonus} Charisma Presence</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-white">3. Vambrace &amp; Jetpack Tactical Module</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {BESKAR_TACTICAL_MODULES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setBeskarModId(m.id)}
                        className={`min-h-[52px] p-2.5 rounded-xl border text-left ${
                          beskarModId === m.id
                            ? 'border-[#E0A43E] bg-[#1A1A14]'
                            : 'border-[#1E2C3E] bg-[#101824]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-white">
                          <span>{m.name}</span>
                          <span className="font-mono-tabular text-[#E0A43E]">{m.cost.toLocaleString()} cr</span>
                        </div>
                        <div className="text-[11px] text-[#94A3B8] mt-0.5">+{m.showdownBonus} Tactical Showdown Edge</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={beskarName}
                    onChange={(e) => setBeskarName(e.target.value)}
                    placeholder="Custom Armor Name (optional)..."
                    className="flex-1 min-h-[44px] rounded-xl border border-[#243449] bg-[#0B121D] px-3 text-xs text-white"
                  />
                  <button
                    type="button"
                    data-testid="forge-beskar-submit"
                    disabled={state.credits < beskarCost || !state.alive}
                    onClick={() => {
                      const res = forgeBeskarArmorSet(state, {
                        alloyId: alloy.id,
                        signetId: signet.id,
                        moduleId: mod.id,
                        customName: beskarName,
                      });
                      setNotice(res.message);
                      if (res.success) {
                        playDatapadTone('beskar');
                        setBeskarName('');
                        onCommitState(res.state, res.message);
                      } else {
                        playDatapadTone('alert');
                      }
                    }}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E0A43E] px-5 text-xs font-bold text-[#090D12] disabled:opacity-45"
                  >
                    <Hammer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Forge Beskar ({beskarCost.toLocaleString()} cr)</span>
                  </button>
                </div>
              </div>
            );
          })()}

          {tab === 'starship' && (() => {
            const deck = getStarshipDeckBonuses(state);
            const hasShip = (state.ownedStarshipIds ?? []).length > 0;
            return (
              <div className="space-y-4" data-testid="starship-deck-forge">
                <StarshipDeckSvgPreview installed={deck.installedIds} />

                <div className="rounded-xl border border-[#1E2C3E] bg-[#0F1622] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
                  <span className="text-[#CBD5E1]">
                    Smuggling Yield <strong className="text-[#6EE7B7]">+{deck.smugglingYieldBonusPct}%</strong> · Customs Heat <strong className="text-[#7DD3FC]">-{deck.heatReduction}</strong>
                  </span>
                  <span className="text-[#E0A43E] font-bold">
                    Blockade/Showdown +{deck.showdownBonus}
                  </span>
                </div>

                {!hasShip && (
                  <div className="rounded-xl border border-[#7F2929] bg-[#211116] px-3.5 py-2.5 text-xs text-[#FCA5A5]">
                    Acquire a personal starship in the Shipyard first to install custom deck modules.
                  </div>
                )}

                <div className="space-y-2.5">
                  {STARSHIP_DECK_MODULES.map((mod) => {
                    const installed = deck.installedIds.includes(mod.id);
                    return (
                      <div
                        key={mod.id}
                        data-testid={`ship-mod-${mod.id}`}
                        className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                          installed
                            ? 'border-[#4EBA87]/55 bg-[#0D1E19]'
                            : 'border-[#202F42] bg-[#0F1724]'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="font-mono-tabular text-[10px] uppercase text-[#7DD3FC]">
                            {mod.deckZone} · Smuggling +{mod.smugglingYieldBonusPct}% · Heat -{mod.heatReduction} · Showdown +{mod.showdownBonus}
                          </div>
                          <div className="text-sm font-bold text-white">{mod.name}</div>
                          <div className="text-xs text-[#94A3B8]">{mod.summary}</div>
                        </div>
                        <button
                          type="button"
                          disabled={installed || !hasShip || state.credits < mod.cost || !state.alive}
                          onClick={() => {
                            const res = installStarshipDeckModule(state, mod.id);
                            setNotice(res.message);
                            if (res.success) {
                              playDatapadTone('forge');
                              onCommitState(res.state, res.message);
                            } else {
                              playDatapadTone('alert');
                            }
                          }}
                          className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-lg px-4 text-xs font-bold shrink-0 ${
                            installed
                              ? 'border border-[#4EBA87]/40 bg-[#122B22] text-[#6EE7B7]'
                              : 'bg-[#E0A43E] text-[#090D12] disabled:opacity-40'
                          }`}
                        >
                          {installed ? <Check className="w-3.5 h-3.5" /> : <Rocket className="w-3.5 h-3.5" />}
                          <span>{installed ? 'Installed' : `Install (${mod.cost.toLocaleString()} cr)`}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
