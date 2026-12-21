import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { CharacterState, GameCatalog, HallOfFameEntry } from './types';
import { formatGalacticYear } from './enginePrimitives';
import { getCharacterCareerTier, getFactionById } from './catalogIndex';
import { getLegacyPosterSummary } from './frontier/legacyPoster';
import { getLegacyScore } from './legacyAndCharity';

export interface HoloEpitaphData {
  id: string;
  characterName: string;
  dynastyLine: string;
  eraName: string;
  factionId: string;
  factionName: string;
  speciesName: string;
  lifespanLabel: string;
  outcomeLabel: string;
  apexRankTitle: string;
  rankTier: number;
  legacyScore: number;
  peakCredits: number;
  flagshipName: string;
  heirCount: number;
  bondsCount: number;
  forceLabel: string;
  epitaphQuote: string;
  accentHex: string;
}

function resolveFactionAccentHex(factionIdOrName: string): string {
  const id = factionIdOrName.toLowerCase();
  if (id.includes('jedi') || (id.includes('republic') && !id.includes('new'))) {
    return '#38BDF8';
  }
  if (id.includes('sith') || id.includes('empire') || id.includes('imperial') || id.includes('first_order') || id.includes('first order')) {
    return '#F87171';
  }
  if (id.includes('rebel') || id.includes('resistance') || id.includes('new_republic') || id.includes('new republic')) {
    return '#34D399';
  }
  if (id.includes('mandalor')) {
    return '#94A3B8';
  }
  return '#E0A43E';
}

function pickEpitaphQuote(state: CharacterState, apexRankTitle: string): string {
  if (state.causeOfDeath && state.causeOfDeath.trim().length > 10) {
    return state.causeOfDeath.trim();
  }
  if (state.forceSensitive) {
    if ((state.forceAlignment ?? 0) >= 35) {
      return 'Luminous beings are we—their name echoes calmly across the Force.';
    }
    if ((state.forceAlignment ?? 0) <= -35) {
      return 'Through passion and dominion, their shadow bent entire starlanes.';
    }
  }
  if (state.retirement) {
    return `Stepped down with honor as ${apexRankTitle}, leaving a fortified bloodline.`;
  }
  return `Walked the stars as ${apexRankTitle} and carved a permanent mark in galactic memory.`;
}

export function buildHoloEpitaphFromCharacter(
  state: CharacterState,
  catalog: GameCatalog
): HoloEpitaphData {
  const summary = getLegacyPosterSummary(state, catalog);
  const rankTier = Math.max(1, getCharacterCareerTier(state, catalog));
  const faction = getFactionById(catalog, state.factionId);
  const birthYear = state.currentYear - state.age;
  const legacyScore = getLegacyScore(state, catalog);
  const heirCount = (state.relationships ?? []).filter((r) => r.alive !== false && r.isChild).length;
  const surname = state.name.trim().split(/\s+/).slice(-1)[0] || state.name;
  const dynastyName = state.dynastyName?.trim() || `House ${surname}`;

  const outcomeLabel = !state.alive
    ? 'FINAL TRANSMISSION · FALLEN LEGEND'
    : state.retirement
      ? 'HONORED RETIREMENT RECORD'
      : 'ACTIVE CHRONICLE RECORD';

  return {
    id: `epitaph_${state.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${state.age}`,
    characterName: state.name,
    dynastyLine: `${dynastyName} · Generation ${state.generation ?? 1}`,
    eraName: summary.eraName,
    factionId: state.factionId,
    factionName: faction?.name ?? summary.factionName,
    speciesName: summary.speciesName,
    lifespanLabel: `${formatGalacticYear(birthYear)} – ${formatGalacticYear(state.currentYear)} · Age ${state.age}`,
    outcomeLabel,
    apexRankTitle: summary.topCareerTitle,
    rankTier,
    legacyScore,
    peakCredits: Math.max(state.peakCredits, state.credits),
    flagshipName: summary.flagshipName,
    heirCount,
    bondsCount: (state.relationships ?? []).filter((r) => r.alive !== false).length,
    forceLabel: state.forceSensitive ? `Force ${state.forceLevel}/100` : 'Non-Force Sensitive',
    epitaphQuote: pickEpitaphQuote(state, summary.topCareerTitle),
    accentHex: resolveFactionAccentHex(state.factionId),
  };
}

export function buildHoloEpitaphFromHallEntry(entry: HallOfFameEntry): HoloEpitaphData {
  const birthYear = entry.finalYear - entry.ageReached;
  const surname = entry.name.trim().split(/\s+/).slice(-1)[0] || entry.name;
  const dynastyName = entry.dynastyName?.trim() || `House ${surname}`;

  return {
    id: entry.id,
    characterName: entry.name,
    dynastyLine: `${dynastyName} · Generation ${entry.generation ?? 1}`,
    eraName: entry.eraName,
    factionId: entry.factionName,
    factionName: entry.factionName,
    speciesName: entry.speciesName,
    lifespanLabel: `${formatGalacticYear(birthYear)} – ${formatGalacticYear(entry.finalYear)} · Age ${entry.ageReached}`,
    outcomeLabel:
      entry.outcome === 'ascended'
        ? 'ASCENDED GALACTIC LEGEND'
        : entry.outcome === 'retired'
          ? 'HONORED RETIREMENT'
          : 'CHRONICLE CONCLUDED',
    apexRankTitle: entry.highestJobTitle,
    rankTier: Math.max(1, entry.highestRankTier),
    legacyScore: entry.legacyScore,
    peakCredits: entry.peakCredits,
    flagshipName: entry.completedArcsCount > 0 ? `${entry.completedArcsCount} Sagas Completed` : 'Galactic Veteran',
    heirCount: entry.divergenceCount,
    bondsCount: entry.ribbonsCount,
    forceLabel: entry.archetypeName ?? 'Archival Record',
    epitaphQuote:
      `Served ${entry.factionName} during ${entry.eraName}, attaining ${entry.highestJobTitle}.`,
    accentHex: resolveFactionAccentHex(entry.factionName),
  };
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

/**
 * Renders a crisp 9:16 portrait Star Wars Holo-Epitaph commemorative card
 * onto an HTMLCanvasElement (defaults to 1080x1920 for PNG export).
 */
export function renderHoloEpitaphCanvas(
  canvas: HTMLCanvasElement,
  data: HoloEpitaphData,
  width = 1080,
  height = 1920
): void {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const accent = data.accentHex;

  // 1. Obsidian void background + subtle atmospheric gradient
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#070A0F');
  bg.addColorStop(0.45, '#0D131D');
  bg.addColorStop(1, '#080B10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle top holo radial glow
  const glow = ctx.createRadialGradient(width * 0.5, height * 0.19, 30, width * 0.5, height * 0.19, 520);
  glow.addColorStop(0, `${accent}33`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height * 0.55);

  // Fine tactical grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 1;
  for (let x = 60; x < width; x += 72) {
    ctx.beginPath();
    ctx.moveTo(x, 48);
    ctx.lineTo(x, height - 48);
    ctx.stroke();
  }
  for (let y = 60; y < height; y += 72) {
    ctx.beginPath();
    ctx.moveTo(48, y);
    ctx.lineTo(width - 48, y);
    ctx.stroke();
  }

  // Outer datapad frame + corner brackets
  const pad = 48;
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 3;
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  const br = 44;
  // TL
  ctx.beginPath();
  ctx.moveTo(pad, pad + br);
  ctx.lineTo(pad, pad);
  ctx.lineTo(pad + br, pad);
  ctx.stroke();
  // TR
  ctx.beginPath();
  ctx.moveTo(width - pad - br, pad);
  ctx.lineTo(width - pad, pad);
  ctx.lineTo(width - pad, pad + br);
  ctx.stroke();
  // BL
  ctx.beginPath();
  ctx.moveTo(pad, height - pad - br);
  ctx.lineTo(pad, height - pad);
  ctx.lineTo(pad + br, height - pad);
  ctx.stroke();
  // BR
  ctx.beginPath();
  ctx.moveTo(width - pad - br, height - pad);
  ctx.lineTo(width - pad, height - pad);
  ctx.lineTo(width - pad, height - pad - br);
  ctx.stroke();

  // Header classification bar
  ctx.fillStyle = accent;
  ctx.font = '700 26px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('GALACTIC CHRONICLE · HOLO-EPITAPH ARCHIVE', width / 2, 132);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillText(data.outcomeLabel, width / 2, 174);

  // Central Holo Crest Medallion
  const cx = width / 2;
  const cy = 345;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.fillStyle = '#111824';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 96, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.stroke();

  // Starburst crest lines
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const r1 = i % 2 === 0 ? 34 : 46;
    const r2 = i % 2 === 0 ? 80 : 66;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
    ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
    ctx.stroke();
  }
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 44px "Barlow Condensed", sans-serif';
  ctx.fillText(`TIER ${data.rankTier}`, cx, cy + 16);
  ctx.restore();

  // Character Name & Dynasty
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 76px "Barlow Condensed", "DM Sans", sans-serif';
  const nameLines = wrapTextLines(ctx, data.characterName.toUpperCase(), width - 160, 2);
  let yCursor = 550;
  for (const line of nameLines) {
    ctx.fillText(line, width / 2, yCursor);
    yCursor += 76;
  }

  ctx.fillStyle = accent;
  ctx.font = '700 32px "DM Sans", sans-serif';
  ctx.fillText(data.dynastyLine, width / 2, yCursor + 12);
  yCursor += 64;

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 28px "DM Sans", sans-serif';
  ctx.fillText(`${data.speciesName} · ${data.factionName}`, width / 2, yCursor);
  yCursor += 44;

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 26px "IBM Plex Mono", monospace';
  ctx.fillText(data.lifespanLabel, width / 2, yCursor);
  yCursor += 44;

  ctx.fillStyle = '#7DD3FC';
  ctx.font = '600 24px "IBM Plex Mono", monospace';
  ctx.fillText(data.eraName.toUpperCase(), width / 2, yCursor);

  // Telemetry 2x2 Grid
  const gridTop = Math.max(yCursor + 60, 860);
  const cardW = 456;
  const cardH = 192;
  const gap = 32;
  const leftX = (width - cardW * 2 - gap) / 2;

  const metrics: Array<{ label: string; value: string; sub: string; color: string }> = [
    {
      label: 'APEX RANK',
      value: data.apexRankTitle,
      sub: `Command Tier ${data.rankTier}`,
      color: '#F8FAFC',
    },
    {
      label: 'LEGACY SCORE',
      value: data.legacyScore.toLocaleString(),
      sub: 'Galactic Renown Index',
      color: accent,
    },
    {
      label: 'PEAK FORTUNE',
      value: `${data.peakCredits.toLocaleString()} CR`,
      sub: data.flagshipName,
      color: '#34D399',
    },
    {
      label: 'BLOODLINE & FORCE',
      value: `${data.heirCount} Heir${data.heirCount === 1 ? '' : 's'} · ${data.bondsCount} Ties`,
      sub: data.forceLabel,
      color: '#7DD3FC',
    },
  ];

  metrics.forEach((m, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = leftX + col * (cardW + gap);
    const y = gridTop + row * (cardH + gap);

    ctx.fillStyle = '#111722';
    ctx.fillRect(x, y, cardW, cardH);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, cardW, cardH);

    // Left accent rule
    ctx.fillStyle = accent;
    ctx.fillRect(x, y, 6, cardH);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8FA0B5';
    ctx.font = '700 21px "IBM Plex Mono", monospace';
    ctx.fillText(m.label, x + 26, y + 48);

    ctx.fillStyle = m.color;
    ctx.font = '700 32px "DM Sans", sans-serif';
    const valLines = wrapTextLines(ctx, m.value, cardW - 52, 2);
    if (valLines.length > 1) {
      ctx.font = '700 26px "DM Sans", sans-serif';
      const fittedLines = wrapTextLines(ctx, m.value, cardW - 52, 2);
      ctx.fillText(fittedLines[0] ?? m.value, x + 26, y + 90);
      if (fittedLines[1]) {
        ctx.fillText(fittedLines[1], x + 26, y + 122);
      }
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 21px "DM Sans", sans-serif';
      const subLines = wrapTextLines(ctx, m.sub, cardW - 52, 1);
      ctx.fillText(subLines[0] ?? '', x + 26, y + 162);
    } else {
      ctx.fillText(valLines[0] ?? m.value, x + 26, y + 102);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 22px "DM Sans", sans-serif';
      const subLines = wrapTextLines(ctx, m.sub, cardW - 52, 1);
      ctx.fillText(subLines[0] ?? '', x + 26, y + 154);
    }
  });

  // Epitaph Quote Card
  const quoteY = gridTop + 2 * (cardH + gap) + 32;
  const quoteW = cardW * 2 + gap;
  const quoteH = 270;
  ctx.fillStyle = '#0E141D';
  ctx.fillRect(leftX, quoteY, quoteW, quoteH);
  ctx.strokeStyle = `${accent}66`;
  ctx.lineWidth = 2;
  ctx.strokeRect(leftX, quoteY, quoteW, quoteH);

  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '700 22px "IBM Plex Mono", monospace';
  ctx.fillText('ARCHIVAL EPITAPH', width / 2, quoteY + 52);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '500 32px "DM Sans", sans-serif';
  const qLines = wrapTextLines(ctx, `"${data.epitaphQuote}"`, quoteW - 96, 4);
  let qy = quoteY + 112;
  for (const ql of qLines) {
    ctx.fillText(ql, width / 2, qy);
    qy += 44;
  }

  // Footer signature
  ctx.fillStyle = '#64748B';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillText('GALACTIC CHRONICLE · DATAPAD ARCHIVE RECORD', width / 2, height - 102);
}

export async function exportHoloEpitaphPng(
  canvas: HTMLCanvasElement,
  filenameBase: string,
  shareMode = false
): Promise<{ success: boolean; message: string }> {
  const cleanName =
    `${filenameBase.replace(/[^a-z0-9_-]+/gi, '_').toLowerCase() || 'holo_epitaph'}.png`;
  const dataUrl = canvas.toDataURL('image/png');
  const base64 = dataUrl.split(',')[1] ?? '';

  let isNative = false;
  try {
    isNative = Capacitor.isNativePlatform();
  } catch {
    isNative = false;
  }

  if (isNative && base64) {
    try {
      const targetDir = shareMode ? Directory.Cache : Directory.Documents;
      const writeRes = await Filesystem.writeFile({
        path: cleanName,
        data: base64,
        directory: targetDir,
        recursive: true,
      });
      if (shareMode && writeRes.uri) {
        await Share.share({
          title: 'Galactic Chronicle Holo-Epitaph',
          url: writeRes.uri,
          files: [writeRes.uri],
          dialogTitle: 'Share Holo-Epitaph Card',
        });
        return { success: true, message: `Opened Share sheet with ${cleanName}.` };
      }
      return { success: true, message: `Saved ${cleanName} to Documents.` };
    } catch {
      // Fall through to web download/share
    }
  }

  try {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (shareMode && blob && typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
      const file = new File([blob], cleanName, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'Galactic Chronicle Holo-Epitaph',
          files: [file],
        });
        return { success: true, message: `Shared ${cleanName}.` };
      }
    }

    const href = blob ? URL.createObjectURL(blob) : dataUrl;
    const link = document.createElement('a');
    link.href = href;
    link.download = cleanName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      link.remove();
      if (blob) URL.revokeObjectURL(href);
    }, 10000);
    return { success: true, message: `Downloaded ${cleanName}.` };
  } catch {
    return { success: false, message: 'Could not export Holo-Epitaph PNG image.' };
  }
}
