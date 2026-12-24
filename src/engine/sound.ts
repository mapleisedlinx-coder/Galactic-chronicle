import { triggerDatapadHaptic, type DatapadHapticKind } from './haptics';

let audioCtx: AudioContext | null = null;
const MUTE_STORAGE_KEY = 'galactic_chronicle_muted';

function readInitialMute(): boolean {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      return window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    }
  } catch {
    // Ignore storage access errors in restricted frames/tests
  }
  return false;
}

let muted = readInitialMute();
let lastSoundAtMs = 0;
type MuteListener = (muted: boolean) => void;
const muteListeners = new Set<MuteListener>();

function nowTimestamp(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function getAudioContextCtor(): typeof AudioContext | undefined {
  if (typeof window !== 'undefined') {
    return (
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    );
  }
  const g = globalThis as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return g.AudioContext || g.webkitAudioContext;
}

function getContext(): AudioContext | null {
  if (muted) return null;
  const Ctor = getAudioContextCtor();
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function resetAudioContextForTests(): void {
  audioCtx = null;
  lastSoundAtMs = 0;
}

export function getLastSoundTimestamp(): number {
  return lastSoundAtMs;
}

export function isSoundMuted(): boolean {
  return muted;
}

export function setSoundMuted(next: boolean): void {
  muted = next;
  if (next) {
    stopPlanetaryAmbience();
  }
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      window.localStorage.setItem(MUTE_STORAGE_KEY, next ? '1' : '0');
    }
  } catch {
    // Ignore storage access errors
  }
  for (const listener of muteListeners) {
    try {
      listener(next);
    } catch {
      // Ignore subscriber callback errors
    }
  }
}

export function subscribeSoundMute(listener: MuteListener): () => void {
  muteListeners.add(listener);
  return () => {
    muteListeners.delete(listener);
  };
}

export type DatapadToneKind =
  | 'tap'
  | 'nav'
  | 'confirm'
  | 'credits'
  | 'hyperspace'
  | 'force'
  | 'train'
  | 'crime'
  | 'forge'
  | 'duel'
  | 'heal'
  | 'hazard'
  | 'age'
  | 'promote'
  | 'alert'
  | 'defect'
  | 'laser'
  | 'hit'
  | 'sabacc'
  | 'holonet'
  | 'beskar'
  | 'victory'
  | 'jackpot'
  | 'streak_up'
  | 'tycoon_deal'
  | 'betrayal';

interface ToneLayer {
  type: OscillatorType;
  startFreq: number;
  endFreq?: number;
  steps?: Array<{ freq: number; at: number }>;
  delay?: number;
  duration: number;
  gainPeak: number;
}

function scheduleTone(ctx: AudioContext, baseTime: number, layer: ToneLayer): void {
  const startTime = baseTime + (layer.delay ?? 0);
  const stopTime = startTime + layer.duration;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = layer.type;
  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.frequency.setValueAtTime(Math.max(20, layer.startFreq), startTime);
  if (layer.steps) {
    for (const s of layer.steps) {
      osc.frequency.setValueAtTime(Math.max(20, s.freq), startTime + s.at);
    }
  } else if (typeof layer.endFreq === 'number') {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, layer.endFreq), stopTime - 0.005);
  }

  gain.gain.setValueAtTime(0.0008, startTime);
  gain.gain.exponentialRampToValueAtTime(layer.gainPeak, startTime + Math.min(0.014, layer.duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0008, stopTime);

  osc.onended = () => {
    try {
      gain.disconnect();
      osc.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  };
  osc.start(startTime);
  osc.stop(stopTime + 0.008);
}

const TONE_TO_HAPTIC: Partial<Record<DatapadHapticKind | DatapadToneKind, DatapadHapticKind>> = {
  tap: 'tap',
  nav: 'nav',
  confirm: 'confirm',
  credits: 'confirm',
  hyperspace: 'age',
  force: 'confirm',
  train: 'tap',
  crime: 'tap',
  forge: 'heavy',
  duel: 'hit',
  heal: 'confirm',
  hazard: 'alert',
  age: 'age',
  promote: 'promote',
  alert: 'alert',
  defect: 'heavy',
  laser: 'tap',
  hit: 'hit',
  sabacc: 'tap',
  holonet: 'confirm',
  beskar: 'heavy',
  victory: 'victory',
  jackpot: 'victory',
  streak_up: 'promote',
  tycoon_deal: 'confirm',
  betrayal: 'alert',
};

export function playDatapadTone(kind: DatapadToneKind): void {
  const hapticKind = TONE_TO_HAPTIC[kind];
  if (hapticKind) {
    triggerDatapadHaptic(hapticKind);
  }
  if (muted) return;
  lastSoundAtMs = nowTimestamp();

  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  switch (kind) {
    case 'tap':
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 540,
        endFreq: 350,
        duration: 0.05,
        gainPeak: 0.036,
      });
      break;

    case 'nav':
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 680,
        endFreq: 860,
        duration: 0.055,
        gainPeak: 0.032,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 1020,
        endFreq: 1180,
        delay: 0.015,
        duration: 0.04,
        gainPeak: 0.016,
      });
      break;

    case 'confirm':
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 480,
        steps: [{ freq: 720, at: 0.045 }],
        duration: 0.11,
        gainPeak: 0.042,
      });
      break;

    case 'credits':
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 988,
        steps: [
          { freq: 1318, at: 0.045 },
          { freq: 1568, at: 0.09 },
        ],
        duration: 0.17,
        gainPeak: 0.045,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 1976,
        endFreq: 2349,
        delay: 0.045,
        duration: 0.12,
        gainPeak: 0.018,
      });
      break;

    case 'hyperspace':
      scheduleTone(ctx, now, {
        type: 'sawtooth',
        startFreq: 110,
        endFreq: 620,
        duration: 0.28,
        gainPeak: 0.034,
      });
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 220,
        endFreq: 990,
        delay: 0.03,
        duration: 0.27,
        gainPeak: 0.04,
      });
      break;

    case 'force':
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 392,
        endFreq: 587,
        duration: 0.28,
        gainPeak: 0.04,
      });
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 587,
        endFreq: 880,
        delay: 0.04,
        duration: 0.28,
        gainPeak: 0.028,
      });
      break;

    case 'train':
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 420,
        steps: [{ freq: 560, at: 0.055 }],
        duration: 0.13,
        gainPeak: 0.042,
      });
      break;

    case 'crime':
      scheduleTone(ctx, now, {
        type: 'sawtooth',
        startFreq: 185,
        endFreq: 115,
        duration: 0.16,
        gainPeak: 0.032,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 277,
        endFreq: 196,
        delay: 0.03,
        duration: 0.13,
        gainPeak: 0.024,
      });
      break;

    case 'forge':
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 1046,
        endFreq: 784,
        duration: 0.22,
        gainPeak: 0.05,
      });
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 1568,
        endFreq: 1320,
        duration: 0.24,
        gainPeak: 0.03,
      });
      scheduleTone(ctx, now, {
        type: 'square',
        startFreq: 210,
        endFreq: 95,
        duration: 0.07,
        gainPeak: 0.03,
      });
      break;

    case 'duel':
      scheduleTone(ctx, now, {
        type: 'sawtooth',
        startFreq: 310,
        endFreq: 145,
        duration: 0.15,
        gainPeak: 0.04,
      });
      scheduleTone(ctx, now, {
        type: 'square',
        startFreq: 880,
        endFreq: 260,
        duration: 0.09,
        gainPeak: 0.026,
      });
      break;

    case 'heal':
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 440,
        steps: [
          { freq: 554, at: 0.06 },
          { freq: 659, at: 0.12 },
        ],
        duration: 0.22,
        gainPeak: 0.042,
      });
      break;

    case 'hazard':
      scheduleTone(ctx, now, {
        type: 'square',
        startFreq: 340,
        steps: [
          { freq: 240, at: 0.06 },
          { freq: 340, at: 0.12 },
          { freq: 210, at: 0.18 },
        ],
        duration: 0.25,
        gainPeak: 0.038,
      });
      break;

    case 'laser':
      scheduleTone(ctx, now, {
        type: 'sawtooth',
        startFreq: 1040,
        endFreq: 195,
        duration: 0.1,
        gainPeak: 0.036,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 720,
        endFreq: 140,
        duration: 0.09,
        gainPeak: 0.022,
      });
      break;

    case 'hit':
      scheduleTone(ctx, now, {
        type: 'square',
        startFreq: 205,
        endFreq: 68,
        duration: 0.13,
        gainPeak: 0.046,
      });
      scheduleTone(ctx, now, {
        type: 'sawtooth',
        startFreq: 130,
        endFreq: 52,
        duration: 0.14,
        gainPeak: 0.03,
      });
      break;

    case 'sabacc':
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 640,
        steps: [{ freq: 820, at: 0.042 }],
        duration: 0.11,
        gainPeak: 0.04,
      });
      break;

    case 'age':
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 360,
        endFreq: 540,
        duration: 0.15,
        gainPeak: 0.05,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 540,
        endFreq: 720,
        delay: 0.05,
        duration: 0.11,
        gainPeak: 0.022,
      });
      break;

    case 'promote':
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 440,
        steps: [
          { freq: 554, at: 0.065 },
          { freq: 659, at: 0.13 },
        ],
        duration: 0.25,
        gainPeak: 0.056,
      });
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 880,
        endFreq: 1108,
        delay: 0.13,
        duration: 0.14,
        gainPeak: 0.026,
      });
      break;

    case 'victory':
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 440,
        steps: [
          { freq: 554, at: 0.065 },
          { freq: 659, at: 0.13 },
          { freq: 880, at: 0.2 },
        ],
        duration: 0.34,
        gainPeak: 0.06,
      });
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 880,
        steps: [{ freq: 1318, at: 0.19 }],
        delay: 0.065,
        duration: 0.28,
        gainPeak: 0.028,
      });
      break;

    case 'alert':
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 640,
        steps: [{ freq: 450, at: 0.075 }],
        duration: 0.18,
        gainPeak: 0.048,
      });
      break;

    case 'holonet':
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 784,
        steps: [
          { freq: 1046, at: 0.06 },
          { freq: 1318, at: 0.12 },
          { freq: 1046, at: 0.2 },
        ],
        duration: 0.3,
        gainPeak: 0.045,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 392,
        endFreq: 523,
        duration: 0.26,
        gainPeak: 0.022,
      });
      break;

    case 'beskar':
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 1320,
        endFreq: 988,
        duration: 0.32,
        gainPeak: 0.055,
      });
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 2217,
        endFreq: 1760,
        delay: 0.015,
        duration: 0.34,
        gainPeak: 0.03,
      });
      scheduleTone(ctx, now, {
        type: 'square',
        startFreq: 165,
        endFreq: 72,
        duration: 0.09,
        gainPeak: 0.035,
      });
      break;

    case 'defect':
      scheduleTone(ctx, now, {
        type: 'sawtooth',
        startFreq: 260,
        endFreq: 150,
        duration: 0.22,
        gainPeak: 0.038,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 390,
        endFreq: 230,
        delay: 0.04,
        duration: 0.19,
        gainPeak: 0.024,
      });
      break;

    case 'jackpot':
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 523,
        steps: [
          { freq: 659, at: 0.055 },
          { freq: 784, at: 0.11 },
          { freq: 1046, at: 0.17 },
          { freq: 1318, at: 0.24 },
        ],
        duration: 0.38,
        gainPeak: 0.062,
      });
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 1046,
        steps: [
          { freq: 1568, at: 0.12 },
          { freq: 2093, at: 0.24 },
        ],
        delay: 0.04,
        duration: 0.34,
        gainPeak: 0.034,
      });
      break;

    case 'streak_up':
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 587,
        steps: [
          { freq: 740, at: 0.05 },
          { freq: 880, at: 0.1 },
          { freq: 1175, at: 0.15 },
        ],
        duration: 0.24,
        gainPeak: 0.048,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 1175,
        endFreq: 1480,
        delay: 0.1,
        duration: 0.15,
        gainPeak: 0.024,
      });
      break;

    case 'tycoon_deal':
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 440,
        steps: [
          { freq: 659, at: 0.055 },
          { freq: 880, at: 0.115 },
        ],
        duration: 0.23,
        gainPeak: 0.05,
      });
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 1318,
        endFreq: 1760,
        delay: 0.09,
        duration: 0.17,
        gainPeak: 0.026,
      });
      break;

    case 'betrayal':
      scheduleTone(ctx, now, {
        type: 'sawtooth',
        startFreq: 311,
        steps: [
          { freq: 233, at: 0.08 },
          { freq: 174, at: 0.16 },
        ],
        duration: 0.28,
        gainPeak: 0.044,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 466,
        endFreq: 220,
        delay: 0.03,
        duration: 0.25,
        gainPeak: 0.026,
      });
      break;
  }
}

export type PlanetaryAmbienceBiome =
  | 'core'
  | 'desert'
  | 'ice'
  | 'forest'
  | 'volcanic'
  | 'unknown'
  | 'bridge'
  | 'cantina';

const AMBIENCE_STORAGE_KEY = 'galactic_chronicle_ambience';
let ambienceEnabled = (() => {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      return window.localStorage.getItem(AMBIENCE_STORAGE_KEY) === '1';
    }
  } catch {
    // ignore
  }
  return false;
})();
let activeAmbienceBiome: PlanetaryAmbienceBiome | null = null;
let ambienceOscA: OscillatorNode | null = null;
let ambienceOscB: OscillatorNode | null = null;
let ambienceGain: GainNode | null = null;

const BIOME_DRONE_FREQ: Record<PlanetaryAmbienceBiome, [number, number]> = {
  core: [92, 138],
  desert: [110, 165],
  ice: [146, 220],
  forest: [130, 196],
  volcanic: [65, 98],
  unknown: [123, 185],
  bridge: [73, 110],
  cantina: [138, 207],
};

export function isAmbienceEnabled(): boolean {
  return ambienceEnabled;
}

export function stopPlanetaryAmbience(): void {
  try {
    ambienceOscA?.stop();
    ambienceOscB?.stop();
    ambienceOscA?.disconnect();
    ambienceOscB?.disconnect();
    ambienceGain?.disconnect();
  } catch {
    // ignore
  }
  ambienceOscA = null;
  ambienceOscB = null;
  ambienceGain = null;
}

export function setPlanetaryAmbience(biome: PlanetaryAmbienceBiome): void {
  activeAmbienceBiome = biome;
  if (!ambienceEnabled || muted) {
    stopPlanetaryAmbience();
    return;
  }
  const ctx = getContext();
  if (!ctx) return;

  stopPlanetaryAmbience();
  try {
    const [f1, f2] = BIOME_DRONE_FREQ[biome] ?? BIOME_DRONE_FREQ.core;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0005, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.012, ctx.currentTime + 0.8);
    gain.connect(ctx.destination);

    const oscA = ctx.createOscillator();
    oscA.type = biome === 'bridge' || biome === 'volcanic' ? 'triangle' : 'sine';
    oscA.frequency.setValueAtTime(f1, ctx.currentTime);
    oscA.connect(gain);

    const oscB = ctx.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.setValueAtTime(f2, ctx.currentTime);
    oscB.connect(gain);

    oscA.start();
    oscB.start();
    ambienceOscA = oscA;
    ambienceOscB = oscB;
    ambienceGain = gain;
  } catch {
    stopPlanetaryAmbience();
  }
}

export function setAmbienceEnabled(next: boolean): void {
  ambienceEnabled = next;
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      window.localStorage.setItem(AMBIENCE_STORAGE_KEY, next ? '1' : '0');
    }
  } catch {
    // ignore
  }
  if (!next) {
    stopPlanetaryAmbience();
  } else if (activeAmbienceBiome) {
    setPlanetaryAmbience(activeAmbienceBiome);
  }
}

/**
 * Installs a document-level fallback listener so every interactive control
 * (buttons, tabs, radios, checkboxes, selects, sliders, collapsible summaries)
 * makes an appropriate datapad sound if its specific React handler did not
 * already emit a tailored tone within the last ~45ms.
 */
export function installGlobalActionSounds(): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }

  let lastRangeSoundAt = 0;

  const onClick = (event: MouseEvent) => {
    if (muted) return;
    const now = nowTimestamp();
    if (now - lastSoundAtMs <= 45) return;

    const rawTarget = event.target;
    if (!(rawTarget instanceof Element)) return;

    const control = rawTarget.closest(
      'button, [role="button"], [role="tab"], [role="radio"], a[href], summary, input[type="button"], input[type="submit"], input[type="checkbox"], input[type="radio"]'
    );
    if (!control) return;
    if (
      control.hasAttribute('data-no-global-sound') ||
      rawTarget.closest('[data-no-global-sound="true"]')
    ) {
      return;
    }

    const isDisabled =
      control.hasAttribute('disabled') ||
      control.getAttribute('aria-disabled') === 'true';
    if (isDisabled) return;

    const role = control.getAttribute('role');
    const tag = control.tagName;
    const isNavControl =
      role === 'tab' ||
      role === 'radio' ||
      tag === 'SUMMARY' ||
      control.hasAttribute('aria-expanded') ||
      (tag === 'INPUT' &&
        ((control as HTMLInputElement).type === 'checkbox' ||
          (control as HTMLInputElement).type === 'radio'));

    playDatapadTone(isNavControl ? 'nav' : 'tap');
  };

  const onChange = (event: Event) => {
    if (muted) return;
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const now = nowTimestamp();
    if (now - lastSoundAtMs <= 45) return;

    if (target instanceof HTMLSelectElement) {
      playDatapadTone('nav');
    } else if (target instanceof HTMLInputElement) {
      if (target.type === 'range') {
        if (now - lastRangeSoundAt < 75) return;
        lastRangeSoundAt = now;
        playDatapadTone('nav');
      } else if (target.type === 'checkbox' || target.type === 'radio') {
        playDatapadTone('nav');
      }
    }
  };

  document.addEventListener('click', onClick, false);
  document.addEventListener('change', onChange, false);

  return () => {
    document.removeEventListener('click', onClick, false);
    document.removeEventListener('change', onChange, false);
  };
}

export type EraCombatSfxKind =
  | 'saber_ignite'
  | 'saber_clash'
  | 'saber_lock'
  | 'blaster'
  | 'turbolaser'
  | 'force_surge'
  | 'crit_finisher'
  | 'hazard_blast'
  | 'timing_perfect'
  | 'loot_drop';

/**
 * Era-matched procedural Star Wars combat Web Audio synthesizer.
 * Zero external MP3 dependencies (100% offline-ready in PWA/APK) and honors mute state.
 */
const COMBAT_SFX_TO_HAPTIC: Record<EraCombatSfxKind, DatapadHapticKind> = {
  saber_ignite: 'confirm',
  saber_clash: 'hit',
  saber_lock: 'heavy',
  blaster: 'tap',
  turbolaser: 'heavy',
  force_surge: 'age',
  crit_finisher: 'victory',
  hazard_blast: 'alert',
  timing_perfect: 'promote',
  loot_drop: 'promote',
};

export function playEraCombatSfx(kind: EraCombatSfxKind, eraId = 'clone_wars'): void {
  triggerDatapadHaptic(COMBAT_SFX_TO_HAPTIC[kind] ?? 'hit');
  if (muted) return;
  lastSoundAtMs = nowTimestamp();

  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const isImperial =
    eraId.includes('empire') ||
    eraId.includes('civil_war') ||
    eraId.includes('first_order');
  const isAncientSith =
    eraId.includes('old_republic') || eraId.includes('sith') || eraId.includes('dawn');

  switch (kind) {
    case 'saber_ignite': {
      const humBase = isAncientSith ? 86 : isImperial ? 96 : 112;
      scheduleTone(ctx, now, {
        type: 'sawtooth',
        startFreq: 520,
        endFreq: humBase,
        duration: 0.24,
        gainPeak: 0.048,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: humBase * 2.1,
        endFreq: humBase * 1.5,
        delay: 0.04,
        duration: 0.26,
        gainPeak: 0.035,
      });
      break;
    }

    case 'saber_clash': {
      scheduleTone(ctx, now, {
        type: 'sawtooth',
        startFreq: isAncientSith ? 180 : 240,
        steps: [
          { freq: 980, at: 0.02 },
          { freq: 310, at: 0.07 },
          { freq: 145, at: 0.14 },
        ],
        duration: 0.2,
        gainPeak: 0.06,
      });
      scheduleTone(ctx, now, {
        type: 'square',
        startFreq: 1320,
        endFreq: 420,
        duration: 0.085,
        gainPeak: 0.032,
      });
      break;
    }

    case 'saber_lock': {
      scheduleTone(ctx, now, {
        type: 'sawtooth',
        startFreq: 118,
        steps: [
          { freq: 148, at: 0.06 },
          { freq: 122, at: 0.12 },
          { freq: 162, at: 0.18 },
        ],
        duration: 0.24,
        gainPeak: 0.046,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 420,
        endFreq: 580,
        duration: 0.22,
        gainPeak: 0.028,
      });
      break;
    }

    case 'blaster': {
      // Era-tuned blaster signature: crisp DC-15 clone pulse vs sharp E-11 imperial vs heavy ancient bolt
      const startFreq = isImperial ? 1680 : isAncientSith ? 1120 : 1420;
      const endFreq = isImperial ? 240 : isAncientSith ? 160 : 210;
      scheduleTone(ctx, now, {
        type: isImperial ? 'sawtooth' : 'square',
        startFreq,
        endFreq,
        duration: 0.11,
        gainPeak: 0.048,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: startFreq * 0.65,
        endFreq: endFreq * 0.7,
        delay: 0.015,
        duration: 0.095,
        gainPeak: 0.03,
      });
      break;
    }

    case 'turbolaser': {
      scheduleTone(ctx, now, {
        type: 'sawtooth',
        startFreq: isImperial ? 390 : 340,
        endFreq: 58,
        duration: 0.26,
        gainPeak: 0.062,
      });
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 165,
        endFreq: 42,
        delay: 0.02,
        duration: 0.28,
        gainPeak: 0.055,
      });
      break;
    }

    case 'force_surge': {
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 95,
        endFreq: 48,
        duration: 0.34,
        gainPeak: 0.06,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: isAncientSith ? 290 : 440,
        steps: [
          { freq: isAncientSith ? 349 : 554, at: 0.08 },
          { freq: isAncientSith ? 440 : 659, at: 0.17 },
        ],
        duration: 0.3,
        gainPeak: 0.038,
      });
      break;
    }

    case 'crit_finisher': {
      // Dramatic hitstop bass boom + bright heroic slash chime
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 140,
        endFreq: 38,
        duration: 0.36,
        gainPeak: 0.075,
      });
      scheduleTone(ctx, now, {
        type: 'sawtooth',
        startFreq: 680,
        endFreq: 190,
        delay: 0.02,
        duration: 0.2,
        gainPeak: 0.044,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 880,
        steps: [
          { freq: 1175, at: 0.07 },
          { freq: 1760, at: 0.14 },
        ],
        delay: 0.05,
        duration: 0.26,
        gainPeak: 0.04,
      });
      break;
    }

    case 'hazard_blast': {
      scheduleTone(ctx, now, {
        type: 'sawtooth',
        startFreq: 210,
        endFreq: 36,
        duration: 0.32,
        gainPeak: 0.068,
      });
      scheduleTone(ctx, now, {
        type: 'square',
        startFreq: 620,
        steps: [
          { freq: 290, at: 0.04 },
          { freq: 110, at: 0.11 },
        ],
        duration: 0.22,
        gainPeak: 0.04,
      });
      break;
    }

    case 'timing_perfect': {
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 1046,
        steps: [{ freq: 1568, at: 0.045 }],
        duration: 0.15,
        gainPeak: 0.05,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 2093,
        endFreq: 2349,
        delay: 0.04,
        duration: 0.12,
        gainPeak: 0.025,
      });
      break;
    }

    case 'loot_drop': {
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 523,
        steps: [
          { freq: 659, at: 0.06 },
          { freq: 784, at: 0.12 },
          { freq: 1046, at: 0.19 },
        ],
        duration: 0.34,
        gainPeak: 0.052,
      });
      scheduleTone(ctx, now, {
        type: 'sine',
        startFreq: 1046,
        endFreq: 1568,
        delay: 0.18,
        duration: 0.22,
        gainPeak: 0.032,
      });
      break;
    }
  }
}

