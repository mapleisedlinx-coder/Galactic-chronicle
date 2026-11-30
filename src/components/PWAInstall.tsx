import React, { useEffect, useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';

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

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showAndroidModal, setShowAndroidModal] = useState(false);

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
          title="Download Android APK & PWA Package"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          Download Android APK
        </button>
      )}

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-sm rounded-xl border border-[#253142] bg-[#131A23] p-5 text-[#E6EDF5] shadow-2xl">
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
          <div className="w-full max-w-md rounded-xl border border-[#253142] bg-[#131A23] p-6 text-[#E6EDF5] shadow-2xl">
            <div className="flex items-center justify-between gap-4">
              <h3 id="android-apk-title" className="font-display text-xl font-bold tracking-wide text-[#E0A43E]">
                Download Android APK & PWA Package
              </h3>
              <button
                type="button"
                aria-label="Close Android APK modal"
                onClick={() => setShowAndroidModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="mt-3 text-sm text-[#CBD5E1] leading-relaxed">
              Get the latest compiled Android APK and offline Capacitor bundle containing all 10 eras, 791 careers, expanded procedural lore engine, promotion investitures, and 20 minigames.
            </p>
            <div className="mt-5 flex flex-col gap-3">
              <a
                href="/Galactic-chronicle-expanded.zip"
                download="Galactic-Chronicle-v2-Android-APK-Bundle.zip"
                className="flex items-center justify-center gap-2 min-h-[48px] rounded-lg bg-[#E0A43E] px-4 text-sm font-semibold text-[#0B0F14] hover:bg-[#EBBA61]"
              >
                <Download className="w-4 h-4 shrink-0" />
                Download Full APK & Source Archive (.zip)
              </a>
              <button
                type="button"
                onClick={() => {
                  if (isInstallable && install) {
                    install();
                  } else {
                    alert('To install on Android, tap your browser menu (3 dots) and select "Add to Home Screen" or "Install App".');
                  }
                  setShowAndroidModal(false);
                }}
                className="flex items-center justify-center gap-2 min-h-[44px] rounded-lg border border-[#2C3A4F] bg-[#1B2430] px-4 text-sm font-medium text-[#E6EDF5] hover:bg-[#222D3B]"
              >
                Install Direct PWA on Device
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowAndroidModal(false)}
              className="mt-4 w-full min-h-[40px] text-xs text-[#94A3B8] hover:text-white text-center"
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
