import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Settings2,
  X,
} from 'lucide-react';
import { getGitHubReleasesUrl, getLatestApkDownloadUrl } from '../engine/appUpdater';
import type { AppUpdaterController } from '../hooks/useAppUpdater';

function formatShortCheckedTime(iso: string | null): string {
  if (!iso) return 'Not checked yet';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return 'Recently';
    return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'Recently';
  }
}

export const AppUpdateBanner: React.FC<{
  updater: AppUpdaterController;
  className?: string;
}> = ({ updater, className = '' }) => {
  if (!updater.showBanner) return null;

  const isBusy = updater.applyingSaveGuard||updater.status === 'downloading' || updater.status === 'applying';
  const isNativeRequired = updater.status === 'native_required';
  const versionLabel = updater.remoteRelease
    ? `v${updater.remoteRelease.version}${updater.remoteRelease.buildNumber > 0 ? ` · Build ${updater.remoteRelease.buildNumber}` : ''}`
    : 'New Web Build';

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="app-update-banner"
      className={`rounded-2xl border holo-glass px-4 py-3 text-[#E6EDF5] shadow-lg ${className}`}
      style={{ borderColor: 'rgba(var(--theme-accent-rgb, 224, 164, 62), 0.48)' }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <Download
              className="w-4 h-4 shrink-0"
              style={{ color: 'var(--theme-accent, #E0A43E)' }}
              aria-hidden="true"
            />
            <span className="text-sm font-semibold text-white">
              {isNativeRequired
                ? 'New Android APK Required'
                : updater.status === 'downloading'
                  ? `Downloading Update (${updater.downloadProgress}%)`
                  : updater.status === 'applying'
                    ? 'Applying Update...'
                    : updater.applyBlocked?'Update paused':'Update Ready'}
            </span>
            <span className="font-mono-tabular text-xs text-[#9FB0C3]">
              {versionLabel}
            </span>
          </div>

          <p className="text-xs text-[#CBD5E1] leading-snug">
            {isNativeRequired
              ? 'This release requires a new Android APK. Export a backup first, install over the existing app, and do not uninstall your current game.'
              : updater.remoteRelease?.notes ||
                'A newer version of Galactic Chronicle is ready. The app verifies saved progress before restarting.'}
          </p>

          {updater.applyBlocked&&updater.errorMessage&&<p role="alert" data-testid="update-save-blocked" className="text-xs text-[#F2A0A5]">{updater.errorMessage}</p>}
          {updater.status === 'downloading' && (
            <div className="pt-1">
              <div className="h-1.5 w-full rounded-full bg-[#0A1019] overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-200"
                  style={{
                    width: `${Math.max(4, updater.downloadProgress)}%`,
                    backgroundColor: 'var(--theme-accent, #E0A43E)',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isNativeRequired && updater.remoteRelease?.apkUrl ? (
            <a
              href={updater.remoteRelease.apkUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="update-banner-apk-link"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl px-4 text-xs font-bold text-[#0B0F14] whitespace-nowrap transition-opacity hover:opacity-95"
              style={{ backgroundColor: 'var(--theme-accent, #E0A43E)' }}
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Download APK
            </a>
          ) : (
            <button
              type="button"
              data-testid="update-banner-apply-btn"
              disabled={isBusy}
              onClick={() => void updater.applyUpdate()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl px-4 text-xs font-bold text-[#0B0F14] whitespace-nowrap transition-opacity hover:opacity-95 disabled:opacity-60"
              style={{ backgroundColor: 'var(--theme-accent, #E0A43E)' }}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${isBusy ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {updater.status === 'downloading'
                ? `${updater.downloadProgress}%`
                : updater.status === 'applying'
                  ? 'Restarting...'
                  : updater.applyBlocked?'Retry update':'Update Now'}
            </button>
          )}

          {!isBusy && (
            <button
              type="button"
              data-testid="update-banner-dismiss-btn"
              onClick={updater.dismissBanner}
              aria-label="Dismiss update banner for now"
              className="inline-flex items-center justify-center gap-1 min-h-[44px] rounded-xl border border-white/12 bg-[#0A1019]/75 px-3 text-xs font-medium text-[#CBD5E1] hover:border-white/25 hover:text-white whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5 shrink-0 sm:hidden" aria-hidden="true" />
              <span>Later</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const AppUpdatesSettingsPanel: React.FC<{
  updater: AppUpdaterController;
}> = ({ updater }) => {
  const [showRepoEditor, setShowRepoEditor] = useState(
    () => updater.isNativeApp && !updater.effectiveRepo
  );
  const [repoInput, setRepoInput] = useState(updater.prefs.customRepo || updater.effectiveRepo);
  const [repoFeedback, setRepoFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setRepoInput(updater.prefs.customRepo || updater.effectiveRepo);
  }, [updater.prefs.customRepo, updater.effectiveRepo]);

  const isChecking = updater.status === 'checking';
  const isDownloading = updater.status === 'downloading';
  const isApplying = updater.status === 'applying';
  const isBusy = isChecking || isDownloading || isApplying;
  const hasOtaBundleActive = Boolean(
    updater.isNativeApp && updater.activeNativeBundle && !updater.activeNativeBundle.isBuiltin
  );

  const installedBuildText = updater.localBuild.buildNumber > 0
    ? `v${updater.localBuild.appVersion} · Build ${updater.localBuild.buildNumber}`
    : `v${updater.localBuild.appVersion} · Local Build`;
  const githubReleaseUrl =
    updater.remoteRelease?.releasePageUrl ||
    (updater.effectiveRepo ? getGitHubReleasesUrl(updater.effectiveRepo) : null);
  const directApkUrl =
    updater.remoteRelease?.apkUrl ||
    (updater.effectiveRepo ? getLatestApkDownloadUrl(updater.effectiveRepo) : null);

  const handleSaveRepo = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updater.saveCustomRepo(repoInput);
    if (!res.ok) {
      setRepoFeedback({ ok: false, text: res.error ?? 'Invalid repository format.' });
      return;
    }
    setRepoFeedback({
      ok: true,
      text: repoInput.trim()
        ? 'Update source saved. Tap Check for Updates to fetch the latest release.'
        : 'Reset to default build repository.',
    });
  };

  return (
    <div className="p-3.5 space-y-3 text-xs" data-testid="app-updates-panel">
      {/* Version & Runtime Metadata */}
      <div className="space-y-1.5 text-[#9FB0C3]">
        <div className="flex items-center justify-between gap-2">
          <span>Installed Version</span>
          <span className="font-mono-tabular text-white font-medium text-right">
            {hasOtaBundleActive
              ? `${updater.activeNativeBundle?.version} (OTA)`
              : installedBuildText}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>Delivery Mode</span>
          <span className="text-[#CBD5E1] font-medium text-right">
            {updater.isNativeApp ? 'Android Over-the-Air' : 'Web / Installed PWA'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>Last Checked</span>
          <span className="font-mono-tabular text-[#CBD5E1]">
            {formatShortCheckedTime(updater.prefs.lastCheckedAt)}
          </span>
        </div>
      </div>

      {/* Live Status Callout */}
      {updater.status === 'up_to_date' && (
        <div
          data-testid="update-status-up-to-date"
          className="flex items-center gap-2 rounded-xl border border-[#244E3D] bg-[#0E1F19] px-3 py-2.5 text-[#67D69F]"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>You are running the latest version.</span>
        </div>
      )}

      {(updater.status === 'available' || isDownloading || isApplying) && (
        <div
          data-testid="update-status-available"
          className="rounded-xl border px-3 py-2.5 space-y-2 bg-[#0D1522]/85"
          style={{ borderColor: 'rgba(var(--theme-accent-rgb, 224, 164, 62), 0.45)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-white">
              {isDownloading
                ? `Downloading Update (${updater.downloadProgress}%)`
                : isApplying
                  ? 'Applying Update...'
                  : 'New Version Available'}
            </span>
            {updater.remoteRelease && (
              <span
                className="font-mono-tabular font-semibold"
                style={{ color: 'var(--theme-accent, #E0A43E)' }}
              >
                {updater.remoteRelease.buildKey}
              </span>
            )}
          </div>
          {updater.remoteRelease?.notes && (
            <p className="text-[#CBD5E1] leading-snug">{updater.remoteRelease.notes}</p>
          )}
          {isDownloading && (
            <div className="h-1.5 w-full rounded-full bg-[#090E16] overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-200"
                style={{
                  width: `${Math.max(4, updater.downloadProgress)}%`,
                  backgroundColor: 'var(--theme-accent, #E0A43E)',
                }}
              />
            </div>
          )}
        </div>
      )}

      {updater.status === 'native_required' && updater.remoteRelease?.apkUrl && (
        <div className="rounded-xl border border-[#6E4D1F] bg-[#1E160B] px-3 py-2.5 space-y-2 text-[#F4D18C]">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>One-Time APK Update Required</span>
          </div>
          <p className="text-[#E6EDF5]/90 leading-snug">
            Native Android plugins were updated in {updater.remoteRelease.buildKey}. Download and
            install the new APK once—future updates will resume over-the-air automatically.
          </p>
          <a
            href={updater.remoteRelease.apkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg font-bold text-[#0B0F14]"
            style={{ backgroundColor: 'var(--theme-accent, #E0A43E)' }}
          >
            <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
            Download Updated APK
          </a>
        </div>
      )}

      {updater.status === 'error' && updater.errorMessage && (
        <div
          data-testid="update-status-error"
          className="flex items-start gap-2 rounded-xl border border-[#4D262A] bg-[#211317] px-3 py-2.5 text-[#F2A0A5]"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="leading-snug">{updater.errorMessage}</span>
        </div>
      )}

      {/* Primary Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-2">
        {(updater.status === 'available'||updater.applyBlocked) && (
          <button
            type="button"
            data-testid="menu-apply-update-btn"
            disabled={isBusy}
            onClick={() => void updater.applyUpdate()}
            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg px-4 text-xs font-bold text-[#0B0F14] whitespace-nowrap transition-opacity hover:opacity-95 disabled:opacity-60"
            style={{ backgroundColor: 'var(--theme-accent, #E0A43E)' }}
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            {updater.applyBlocked?'Retry update':'Update Now'}
          </button>
        )}

        <button
          type="button"
          data-testid="menu-check-updates-btn"
          disabled={isBusy}
          onClick={() => void updater.checkForUpdates(true)}
          className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-white/12 bg-[#0A1019]/75 px-4 text-xs font-semibold text-[#E6EDF5] hover:border-[var(--theme-accent,#E0A43E)] hover:text-white whitespace-nowrap disabled:opacity-60 transition-colors"
        >
          <RefreshCw
            className={`w-4 h-4 shrink-0 ${isChecking ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {isChecking ? 'Checking...' : 'Check for Updates'}
        </button>
      </div>

      {/* Optional GitHub Repo Source Configuration */}
      <div className="border-t border-white/[0.08] pt-2.5 space-y-2">
        <button
          type="button"
          data-testid="toggle-update-source-btn"
          onClick={() => {
            setShowRepoEditor((v) => !v);
            setRepoFeedback(null);
          }}
          className="w-full min-h-[44px] flex items-center justify-between gap-2 text-left text-[#9FB0C3] hover:text-white"
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Settings2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>GitHub Release Source</span>
          </span>
          <span className="font-mono-tabular text-[11px] text-[#7B8BA0] truncate max-w-[165px]">
            {updater.effectiveRepo || 'Auto (on GitHub build)'}
          </span>
        </button>

        {(directApkUrl || githubReleaseUrl) && updater.status !== 'native_required' && (
          <div className="flex flex-col sm:flex-row gap-2">
            {directApkUrl && (
              <a
                href={directApkUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="update-direct-apk-link"
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-[#0A1019]/75 px-3 text-xs font-medium text-[#E6EDF5] hover:border-[var(--theme-accent,#E0A43E)] hover:text-white whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Android APK
              </a>
            )}
            {githubReleaseUrl && (
              <a
                href={githubReleaseUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="update-github-release-link"
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-[#0A1019]/75 px-3 text-xs font-medium text-[#CBD5E1] hover:border-[var(--theme-accent,#E0A43E)] hover:text-white whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                GitHub Release
              </a>
            )}
          </div>
        )}

        {showRepoEditor && (
          <form onSubmit={handleSaveRepo} className="space-y-2 pt-0.5">
            <label htmlFor="ota-repo-input" className="block text-[11px] text-[#94A6BA]">
              GitHub Repository (<span className="font-mono-tabular">owner/repo</span>)
            </label>
            <div className="flex gap-2">
              <input
                id="ota-repo-input"
                data-testid="ota-repo-input"
                type="text"
                value={repoInput}
                onChange={(e) => {
                  setRepoInput(e.target.value);
                  setRepoFeedback(null);
                }}
                placeholder="username/galactic-chronicle"
                className="min-w-0 flex-1 min-h-[44px] rounded-lg border border-white/15 bg-[#080D14] px-3 text-xs text-white placeholder:text-[#64748B] focus:border-[var(--theme-accent,#E0A43E)] focus:outline-none"
              />
              <button
                type="submit"
                data-testid="ota-repo-save-btn"
                className="min-h-[44px] rounded-lg border border-white/15 bg-[#141F2E] px-3.5 text-xs font-semibold text-white hover:border-[var(--theme-accent,#E0A43E)] whitespace-nowrap shrink-0"
              >
                Save
              </button>
            </div>
            {repoFeedback && (
              <p
                className={`text-[11px] leading-snug ${
                  repoFeedback.ok ? 'text-[#67D69F]' : 'text-[#F2A0A5]'
                }`}
              >
                {repoFeedback.text}
              </p>
            )}
          </form>
        )}

        {hasOtaBundleActive && (
          <button
            type="button"
            data-testid="revert-ota-builtin-btn"
            disabled={isBusy}
            onClick={() => void updater.revertToBuiltin()}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-[#0A1019]/75 text-xs font-medium text-[#CBD5E1] hover:border-[#F2A0A5]/50 hover:text-white disabled:opacity-60"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Revert to Built-In App Version
          </button>
        )}
      </div>
    </div>
  );
};
