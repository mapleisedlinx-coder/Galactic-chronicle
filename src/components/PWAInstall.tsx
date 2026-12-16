import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, ExternalLink, Smartphone, WifiOff, X } from 'lucide-react';
import {
  BASE_CATALOG,
  TOTAL_CHARTED_WORLDS,
  TOTAL_MINIGAME_TYPES,
  TOTAL_PLAYABLE_EVENTS,
  TOTAL_PLAYABLE_JOBS,
} from '../engine/catalog';
import {
  getGitHubReleasesUrl,
  getLatestApkDownloadUrl,
  getLocalBuildInfo,
  loadUpdaterPrefs,
  resolveEffectiveUpdateRepo,
} from '../engine/appUpdater';
import type { AppUpdaterController } from '../hooks/useAppUpdater';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export const PWAInstallButton: React.FC<{
  compact?: boolean;
  updater?: AppUpdaterController;
}> = ({ compact = false, updater }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showAndroidModal, setShowAndroidModal] = useState(false);
  const hasServiceWorker =
    typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const effectiveRepo =
    updater?.effectiveRepo || resolveEffectiveUpdateRepo(getLocalBuildInfo(), loadUpdaterPrefs());
  const apkDownloadUrl =
    updater?.remoteRelease?.apkUrl ||
    (effectiveRepo ? getLatestApkDownloadUrl(effectiveRepo) : null);
  const releasesPageUrl =
    updater?.remoteRelease?.releasePageUrl ||
    (effectiveRepo ? getGitHubReleasesUrl(effectiveRepo) : null);

  return (
    <div className="flex items-center gap-2">
      {isInstallable && (
        <button
          type="button"
          onClick={install}
          className={`inline-flex items-center justify-center gap-2 rounded-lg bg-[#E0A43E] text-[#0B0F14] font-semibold transition-colors hover:bg-[#EBBA61] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] whitespace-nowrap shrink-0 ${
            compact ? 'min-h-[44px] px-3 text-xs' : 'min-h-[44px] px-4 py-2 text-sm'
          }`}
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          Install PWA
        </button>
      )}

      {isIOS ? (
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-lg border border-[#2C3A4F] bg-[#131A23] px-3 text-xs font-medium text-[#E6EDF5] hover:bg-[#19222E] whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          iOS Guide
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowAndroidModal(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-lg border border-[#E0A43E]/50 bg-[#1D2633] text-[#E0A43E] font-medium transition-colors hover:bg-[#253244] whitespace-nowrap shrink-0 ${
            compact ? 'min-h-[44px] px-3 text-xs' : 'min-h-[44px] px-4 py-2 text-sm'
          }`}
          title="Android App & Offline PWA Setup"
        >
          <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
          {isInstalled ? 'App Installed' : 'Android & Offline'}
        </button>
      )}

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto overscroll-y-contain touch-pan-y rounded-xl border border-[#253142] bg-[#131A23] p-5 text-[#E6EDF5] shadow-2xl">
            <div className="flex items-center justify-between gap-4">
              <h3 id="ios-install-title" className="font-display text-xl font-bold tracking-wide">
                Install on iPhone or iPad
              </h3>
              <button
                type="button"
                aria-label="Close install instructions"
                onClick={() => setShowIOSGuide(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ol className="mt-3 space-y-2 text-sm text-[#CBD5E1] list-decimal list-inside leading-relaxed">
              <li>Tap the Share button in Safari.</li>
              <li>Scroll down and choose Add to Home Screen.</li>
              <li>Tap Add to launch Galactic Chronicle offline.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-lg bg-[#1F2A38] text-sm font-medium text-[#E6EDF5] hover:bg-[#273547]"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {showAndroidModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="android-apk-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-y-contain touch-pan-y rounded-xl border border-[#253142] bg-[#131A23] p-6 text-[#E6EDF5] shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 id="android-apk-title" className="font-display text-xl font-bold tracking-wide text-[#E0A43E]">
                Android &amp; Offline Datapad
              </h3>
              <button
                type="button"
                aria-label="Close Android modal"
                onClick={() => setShowAndroidModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              Play completely offline with all {BASE_CATALOG.eras.length} eras, {TOTAL_CHARTED_WORLDS} worlds,{' '}
              {TOTAL_PLAYABLE_JOBS.toLocaleString()} careers, {TOTAL_PLAYABLE_EVENTS} events,{' '}
              {TOTAL_MINIGAME_TYPES} minigames, {BASE_CATALOG.crimes.length} crimes, and{' '}
              {BASE_CATALOG.life.assets.length} shop assets stored locally in your device cache.
            </p>

            <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] p-3 text-xs text-[#94A3B8] space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-[#4EBA87]">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {hasServiceWorker
                    ? 'Offline Service Worker & LocalStorage Auto-Save Ready'
                    : 'LocalStorage Auto-Save Active'}
                </span>
              </div>
              <p className="leading-relaxed">
                Install the Android APK once from GitHub Releases (<code className="text-[#CBD5E1]">ota-latest</code>)—future gameplay, lore, and UI updates download automatically inside the app without redownloading the APK.
              </p>
              {effectiveRepo && (
                <p className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                  Connected Source: {effectiveRepo}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2.5">
              {apkDownloadUrl && (
                <a
                  href={apkDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="pwa-modal-apk-link"
                  className="flex items-center justify-center gap-2 min-h-[48px] rounded-lg border border-[#E0A43E]/60 bg-[#1E1A11] px-4 text-sm font-semibold text-[#F4D18C] hover:bg-[#2A2315]"
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Download Android APK (GitHub)
                </a>
              )}
              {releasesPageUrl && (
                <a
                  href={releasesPageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="pwa-modal-releases-link"
                  className="flex items-center justify-center gap-2 min-h-[44px] rounded-lg border border-[#2C3A4F] bg-[#131C27] px-4 text-xs font-medium text-[#CBD5E1] hover:text-white"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Open GitHub Releases (ota-latest)
                </a>
              )}
              {isInstallable ? (
                <button
                  type="button"
                  onClick={async () => {
                    await install();
                    setShowAndroidModal(false);
                  }}
                  className="flex items-center justify-center gap-2 min-h-[48px] rounded-lg bg-[#E0A43E] px-4 text-sm font-semibold text-[#0B0F14] hover:bg-[#EBBA61]"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  Install App on This Device
                </button>
              ) : (
                <div className="rounded-lg border border-[#2C3A4F] bg-[#16202C] px-4 py-3 text-xs text-[#CBD5E1] leading-relaxed">
                  In Chrome or Edge on Android, tap the browser menu (<strong>⋮</strong>) and choose{' '}
                  <strong>Install app</strong> / <strong>Add to Home screen</strong> for full-screen standalone play.
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowAndroidModal(false)}
              className="w-full min-h-[44px] rounded-lg bg-[#1F2A38] text-xs font-medium text-[#E6EDF5] hover:bg-[#273547] text-center"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-lg border border-[#E0A43E]/40 bg-[#1B1710] px-3 py-2 text-xs font-medium text-[#F4D18C] shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Offline Mode · Saved data remains playable</span>
    </div>
  );
};
