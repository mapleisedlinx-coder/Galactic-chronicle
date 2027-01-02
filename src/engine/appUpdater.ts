import { version } from '../../package.json';
import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater, type BundleInfo } from '@capgo/capacitor-updater';

export const APP_VERSION = version;
export const APP_NATIVE_VERSION = 1;
export const OTA_RELEASE_TAG = 'ota-latest';
const UPDATER_PREFS_STORAGE_KEY = 'gc_updater_prefs_v1';

const ALLOWED_GITHUB_ASSET_HOSTS = new Set([
  'github.com',
  'api.github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
]);

export interface LocalBuildInfo {
  appVersion: string;
  buildNumber: number;
  nativeVersion: number;
  defaultUpdateRepo: string;
  commitSha: string;
}

export interface RemoteReleaseInfo {
  version: string;
  buildNumber: number;
  buildKey: string;
  minNativeVersion: number;
  publishedAt: string;
  notes: string;
  bundleUrl: string | null;
  bundleChecksum: string | null;
  apkUrl: string | null;
  releasePageUrl: string;
}

export interface ActiveNativeBundleState {
  id: string;
  version: string;
  isBuiltin: boolean;
}

export interface UpdaterPreferences {
  customRepo: string;
  lastCheckedAt: string | null;
  dismissedBuildKey: string | null;
}

export type UpdateEligibility = 'up_to_date' | 'ota_available' | 'native_required';

export type AppUpdateStatus =
  | 'idle'
  | 'checking'
  | 'up_to_date'
  | 'available'
  | 'downloading'
  | 'applying'
  | 'native_required'
  | 'error';

export type AppUpdateSource = 'none' | 'pwa' | 'capacitor_ota';

const DEFAULT_UPDATER_PREFS: UpdaterPreferences = {
  customRepo: '',
  lastCheckedAt: null,
  dismissedBuildKey: null,
};

function getEnvString(key: string): string {
  try {
    const env = (import.meta as unknown as { env?: Record<string, unknown> })?.env;
    const val = env?.[key];
    return typeof val === 'string' ? val.trim() : '';
  } catch {
    return '';
  }
}

export function getLocalBuildInfo(): LocalBuildInfo {
  const appVersion = getEnvString('VITE_APP_VERSION') || APP_VERSION;
  const rawBuild = Number.parseInt(getEnvString('VITE_BUILD_NUMBER'), 10);
  const buildNumber = Number.isFinite(rawBuild) && rawBuild > 0 ? rawBuild : 0;
  const defaultUpdateRepo = normalizeGitHubRepoSlug(getEnvString('VITE_UPDATE_REPO')) ?? '';
  const commitSha = getEnvString('VITE_COMMIT_SHA').slice(0, 7);

  return {
    appVersion,
    buildNumber,
    nativeVersion: APP_NATIVE_VERSION,
    defaultUpdateRepo,
    commitSha,
  };
}

export function isNativeCapacitorApp(): boolean {
  try {
    return typeof window !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function normalizeGitHubRepoSlug(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let candidate = trimmed;
  const urlMatch = trimmed.match(/^https?:\/\/(?:www\.)?github\.com\/([^/\s#?]+\/[^/\s#?]+)/i);
  if (urlMatch) {
    candidate = urlMatch[1];
  }
  candidate = candidate.replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');

  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(candidate)) {
    return null;
  }
  return candidate;
}

export function isTrustedGitHubAssetUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return ALLOWED_GITHUB_ASSET_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function getGitHubReleasesUrl(repoSlug: string): string | null {
  const cleanRepo = normalizeGitHubRepoSlug(repoSlug);
  if (!cleanRepo) return null;
  return `https://github.com/${cleanRepo}/releases/tag/${OTA_RELEASE_TAG}`;
}

export function getLatestApkDownloadUrl(repoSlug: string): string | null {
  const cleanRepo = normalizeGitHubRepoSlug(repoSlug);
  if (!cleanRepo) return null;
  return `https://github.com/${cleanRepo}/releases/download/${OTA_RELEASE_TAG}/galactic-chronicle-debug.apk`;
}

export function normalizeSha256Checksum(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^sha256:/i, '').trim().toLowerCase();
  return /^[0-9a-f]{64}$/.test(cleaned) ? cleaned : null;
}

export function extractBuildNumberFromVersionKey(versionKey: string | null | undefined): number {
  if (!versionKey) return 0;
  const match = versionKey.match(/(?:-b|build[.\-_ ]?)(\d+)/i);
  if (!match) return 0;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function formatBuildKey(version: string, buildNumber: number): string {
  const cleanVer = version.trim() || APP_VERSION;
  return buildNumber > 0 ? `${cleanVer}-b${buildNumber}` : cleanVer;
}

function compareSemver(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => {
        const parsed = Number.parseInt(n, 10);
        return Number.isFinite(parsed) ? parsed : 0;
      });
  const pa = parse(a);
  const pb = parse(b);
  const maxLen = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < maxLen; i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function parseGitHubReleaseResponse(payload: unknown): RemoteReleaseInfo | null {
  if (!payload || typeof payload !== 'object') return null;
  const rec = payload as Record<string, unknown>;
  const body = typeof rec.body === 'string' ? rec.body : '';
  const publishedAt =
    typeof rec.published_at === 'string'
      ? rec.published_at
      : typeof rec.created_at === 'string'
        ? rec.created_at
        : '';
  const releasePageUrl =
    typeof rec.html_url === 'string' && isTrustedGitHubAssetUrl(rec.html_url)
      ? rec.html_url
      : '';

  // Parse embedded JSON manifest block inside release body (CORS-safe via GitHub API)
  let embedded: Record<string, unknown> = {};
  const manifestMatch = body.match(/<!--\s*OTA_MANIFEST_START\s*([\s\S]*?)\s*OTA_MANIFEST_END\s*-->/);
  if (manifestMatch?.[1]) {
    try {
      const parsed = JSON.parse(manifestMatch[1].trim());
      if (parsed && typeof parsed === 'object') {
        embedded = parsed as Record<string, unknown>;
      }
    } catch {
      // Fall back to release fields below
    }
  }

  const version =
    typeof embedded.version === 'string' && embedded.version.trim()
      ? embedded.version.trim()
      : typeof rec.name === 'string' && rec.name.match(/\d+\.\d+\.\d+/)
        ? rec.name.match(/\d+\.\d+\.\d+/)![0]
        : APP_VERSION;

  const rawBuild =
    typeof embedded.buildNumber === 'number'
      ? embedded.buildNumber
      : typeof embedded.buildNumber === 'string'
        ? Number.parseInt(embedded.buildNumber, 10)
        : extractBuildNumberFromVersionKey(typeof rec.name === 'string' ? rec.name : '');
  const buildNumber = Number.isFinite(rawBuild) && rawBuild > 0 ? Math.floor(rawBuild) : 0;

  const rawMinNative =
    typeof embedded.minNativeVersion === 'number'
      ? embedded.minNativeVersion
      : typeof embedded.minNativeVersion === 'string'
        ? Number.parseInt(embedded.minNativeVersion, 10)
        : 1;
  const minNativeVersion =
    Number.isFinite(rawMinNative) && rawMinNative >= 1 ? Math.floor(rawMinNative) : 1;

  const notes =
    typeof embedded.notes === 'string' && embedded.notes.trim()
      ? embedded.notes.trim()
      : body.replace(/<!--\s*OTA_MANIFEST_START[\s\S]*?OTA_MANIFEST_END\s*-->/g, '').trim().slice(0, 180) ||
        'Latest gameplay, lore, and interface improvements.';

  const assets = Array.isArray(rec.assets) ? rec.assets : [];
  let bundleUrl: string | null = null;
  let bundleChecksum: string | null = null;
  let apkUrl: string | null = null;

  for (const item of assets) {
    if (!item || typeof item !== 'object') continue;
    const asset = item as Record<string, unknown>;
    const name = typeof asset.name === 'string' ? asset.name.toLowerCase() : '';
    const dl = typeof asset.browser_download_url === 'string' ? asset.browser_download_url : '';
    if (!isTrustedGitHubAssetUrl(dl)) continue;
    if (!bundleUrl && (name === 'galactic-chronicle-bundle.zip' || name.endsWith('.zip'))) {
      bundleUrl = dl;
      bundleChecksum = normalizeSha256Checksum(asset.digest);
    }
    if (!apkUrl && name.endsWith('.apk')) {
      apkUrl = dl;
    }
  }

  if (!bundleChecksum) {
    bundleChecksum =
      normalizeSha256Checksum(embedded.bundleChecksum) ??
      normalizeSha256Checksum(embedded.checksum);
  }

  if (!bundleUrl && !apkUrl) {
    return null;
  }

  return {
    version,
    buildNumber,
    buildKey: formatBuildKey(version, buildNumber),
    minNativeVersion,
    publishedAt,
    notes,
    bundleUrl,
    bundleChecksum,
    apkUrl,
    releasePageUrl,
  };
}

export function compareUpdateEligibility(
  local: LocalBuildInfo,
  remote: RemoteReleaseInfo,
  activeNativeBundle?: ActiveNativeBundleState | null
): UpdateEligibility {
  if (remote.minNativeVersion > local.nativeVersion) {
    return 'native_required';
  }

  const activeOtaBuild =
    activeNativeBundle && !activeNativeBundle.isBuiltin
      ? extractBuildNumberFromVersionKey(activeNativeBundle.version)
      : 0;
  const currentEffectiveBuild = Math.max(local.buildNumber, activeOtaBuild);

  if (remote.buildNumber > 0 && currentEffectiveBuild > 0) {
    return remote.buildNumber > currentEffectiveBuild ? 'ota_available' : 'up_to_date';
  }

  if (remote.buildNumber > 0 && currentEffectiveBuild === 0) {
    // Local build without CI run number: still offer OTA if active OTA key doesn't already match
    if (activeNativeBundle && !activeNativeBundle.isBuiltin && activeNativeBundle.version === remote.buildKey) {
      return 'up_to_date';
    }
    return 'ota_available';
  }

  return compareSemver(remote.version, local.appVersion) > 0 ? 'ota_available' : 'up_to_date';
}

export function loadUpdaterPrefs(): UpdaterPreferences {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_UPDATER_PREFS };
    }
    const raw = window.localStorage.getItem(UPDATER_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_UPDATER_PREFS };
    const parsed = JSON.parse(raw) as Partial<UpdaterPreferences>;
    return {
      customRepo:
        typeof parsed.customRepo === 'string'
          ? normalizeGitHubRepoSlug(parsed.customRepo) ?? ''
          : '',
      lastCheckedAt: typeof parsed.lastCheckedAt === 'string' ? parsed.lastCheckedAt : null,
      dismissedBuildKey:
        typeof parsed.dismissedBuildKey === 'string' ? parsed.dismissedBuildKey : null,
    };
  } catch {
    return { ...DEFAULT_UPDATER_PREFS };
  }
}

export function saveUpdaterPrefs(patch: Partial<UpdaterPreferences>): UpdaterPreferences {
  const current = loadUpdaterPrefs();
  const next: UpdaterPreferences = {
    customRepo:
      patch.customRepo !== undefined
        ? normalizeGitHubRepoSlug(patch.customRepo) ?? ''
        : current.customRepo,
    lastCheckedAt:
      patch.lastCheckedAt !== undefined ? patch.lastCheckedAt : current.lastCheckedAt,
    dismissedBuildKey:
      patch.dismissedBuildKey !== undefined ? patch.dismissedBuildKey : current.dismissedBuildKey,
  };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(UPDATER_PREFS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function resolveEffectiveUpdateRepo(
  local: LocalBuildInfo,
  prefs: UpdaterPreferences
): string {
  return prefs.customRepo || local.defaultUpdateRepo || '';
}

export async function fetchLatestGitHubRelease(repoSlug: string): Promise<{
  release: RemoteReleaseInfo | null;
  error: string | null;
}> {
  const cleanRepo = normalizeGitHubRepoSlug(repoSlug);
  if (!cleanRepo) {
    return {
      release: null,
      error: 'Enter your GitHub repository (owner/repo) to check for OTA releases.',
    };
  }

  const endpoint = `https://api.github.com/repos/${cleanRepo}/releases/tags/${OTA_RELEASE_TAG}`;
  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
      },
    });

    if (response.status === 404) {
      return {
        release: null,
        error: 'No OTA release published yet. Push to main on GitHub to publish your first update.',
      };
    }
    if (response.status === 403) {
      return {
        release: null,
        error: 'GitHub rate limit reached. Try checking again in a few minutes.',
      };
    }
    if (!response.ok) {
      return {
        release: null,
        error: `Update server returned HTTP ${response.status}.`,
      };
    }

    const payload = await response.json();
    const release = parseGitHubReleaseResponse(payload);
    if (!release) {
      return {
        release: null,
        error: 'Latest GitHub release is missing an update bundle.',
      };
    }
    return { release, error: null };
  } catch {
    return {
      release: null,
      error:
        typeof navigator !== 'undefined' && !navigator.onLine
          ? 'You are offline. Connect to the internet to check for updates.'
          : 'Unable to reach GitHub right now. Try again shortly.',
    };
  }
}

export async function notifyNativeAppReady(): Promise<void> {
  if (!isNativeCapacitorApp()) return;
  try {
    await CapacitorUpdater.notifyAppReady();
  } catch {
    // Non-fatal outside native runtime
  }
}

export async function getActiveNativeBundleState(): Promise<ActiveNativeBundleState | null> {
  if (!isNativeCapacitorApp()) return null;
  try {
    const current = await CapacitorUpdater.current();
    const bundle: BundleInfo | undefined = current?.bundle;
    if (!bundle) return null;
    const isBuiltin = bundle.id === 'builtin' || !bundle.id;
    return {
      id: bundle.id || 'builtin',
      version: bundle.version || 'builtin',
      isBuiltin,
    };
  } catch {
    return null;
  }
}

export const UPDATE_SAVE_BLOCKED='Update paused: your saved lives or current progress could not be durably verified. Nothing was restarted. Retry after storage is available or export a backup first.';
/** Time-bounded readiness check. The actual durable operation is never
 * cancelled: a late completion can be retried, but cannot trigger a reload. */
export async function waitForSaveCheck<T>(task:Promise<T>,fallback:T,ms=8000):Promise<T>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{return await Promise.race([task,new Promise<T>(resolve=>{timer=setTimeout(()=>resolve(fallback),ms);})]);}
 finally{if(timer!==undefined)clearTimeout(timer);}
}
export interface UpdateReloadGuard{prepare:()=>Promise<boolean>;release:()=>void}
/** Acquire a final durable save barrier immediately before any reload. A
 * failed or interrupted activation must release the UI lock; a successful
 * activation retains it until the running document is replaced. */
export async function activateUpdateAfterSave(guard:UpdateReloadGuard,activate:()=>Promise<unknown>):Promise<void>{
 let prepared=false;
 try{prepared=await guard.prepare();if(!prepared)throw new Error(UPDATE_SAVE_BLOCKED);await activate();}
 catch(error){if(prepared)guard.release();throw error;}
}
export async function downloadAndApplyNativeOta(
  remote: RemoteReleaseInfo,
  onProgress: ((percent: number) => void)|undefined,
  guard:UpdateReloadGuard
): Promise<void> {
  if (!isNativeCapacitorApp()) {
    throw new Error('Native OTA updates are only available inside the installed Android app.');
  }
  if (!remote.bundleUrl || !isTrustedGitHubAssetUrl(remote.bundleUrl)) {
    throw new Error('Update bundle URL is missing or untrusted.');
  }
  const checksum = normalizeSha256Checksum(remote.bundleChecksum);
  if (!checksum) {
    throw new Error('Update bundle SHA-256 checksum is missing from this release.');
  }

  let listenerHandle: { remove: () => Promise<void> } | null = null;
  try {
    if (onProgress) {
      listenerHandle = await CapacitorUpdater.addListener('download', (event) => {
        const pct = Math.max(0, Math.min(100, Math.round(event.percent ?? 0)));
        onProgress(pct);
      });
    }

    const bundle = await CapacitorUpdater.download({
      url: remote.bundleUrl,
      version: remote.buildKey,
      checksum,
    });

    onProgress?.(100);
    await activateUpdateAfterSave(guard,()=>CapacitorUpdater.set({ id: bundle.id }));
  } finally {
    if (listenerHandle) {
      await listenerHandle.remove().catch(() => {});
    }
  }
}

export async function resetNativeOtaToBuiltin(guard:UpdateReloadGuard): Promise<void> {
  if (!isNativeCapacitorApp()) return;
  await activateUpdateAfterSave(guard,()=>CapacitorUpdater.reset());
}
