import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {useGameState} from '../context/GameStateContext';
import { registerSW } from 'virtual:pwa-register';
import {
  activateUpdateAfterSave,UPDATE_SAVE_BLOCKED,waitForSaveCheck,
  compareUpdateEligibility,
  downloadAndApplyNativeOta,
  fetchLatestGitHubRelease,
  getActiveNativeBundleState,
  getLocalBuildInfo,
  isNativeCapacitorApp,
  loadUpdaterPrefs,
  normalizeGitHubRepoSlug,
  resetNativeOtaToBuiltin,
  resolveEffectiveUpdateRepo,
  saveUpdaterPrefs,
  type ActiveNativeBundleState,
  type AppUpdateSource,
  type AppUpdateStatus,
  type LocalBuildInfo,
  type RemoteReleaseInfo,
  type UpdaterPreferences,
} from '../engine/appUpdater';

const AUTO_CHECK_COOLDOWN_MS = 5 * 60 * 1000;

export interface AppUpdaterController {
  status: AppUpdateStatus;
  source: AppUpdateSource;
  isNativeApp: boolean;
  localBuild: LocalBuildInfo;
  activeNativeBundle: ActiveNativeBundleState | null;
  remoteRelease: RemoteReleaseInfo | null;
  downloadProgress: number;
  errorMessage: string | null;
  prefs: UpdaterPreferences;
  effectiveRepo: string;
  showBanner: boolean;
  applyBlocked:boolean;
  applyingSaveGuard:boolean;
  checkForUpdates: (manual?: boolean) => Promise<void>;
  applyUpdate: () => Promise<void>;
  dismissBanner: () => void;
  saveCustomRepo: (rawInput: string) => { ok: boolean; error?: string };
  revertToBuiltin: () => Promise<void>;
}

export function useAppUpdater(canReload:()=>boolean=()=>true): AppUpdaterController {
  const {saveInventoryStatus,flushPendingSave,prepareUpdateReload,releaseUpdateReload,updateReloadLocked}=useGameState();
  const canReloadRef=useRef(canReload);canReloadRef.current=canReload;
  const applyInFlight=useRef(false);
  const [applyBlocked,setApplyBlocked]=useState(false);
  const localBuild = useMemo(() => getLocalBuildInfo(), []);
  const isNativeApp = useMemo(() => isNativeCapacitorApp(), []);

  const [prefs, setPrefs] = useState<UpdaterPreferences>(() => loadUpdaterPrefs());
  const [status, setStatus] = useState<AppUpdateStatus>('idle');
  const [source, setSource] = useState<AppUpdateSource>('none');
  const [activeNativeBundle, setActiveNativeBundle] =
    useState<ActiveNativeBundleState | null>(null);
  const [remoteRelease, setRemoteRelease] = useState<RemoteReleaseInfo | null>(null);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pwaDismissed, setPwaDismissed] = useState(false);

  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);
  const updateSwRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const lastAutoCheckRef = useRef<number>(0);
  const checkingRef = useRef(false);

  const effectiveRepo = useMemo(
    () => resolveEffectiveUpdateRepo(localBuild, prefs),
    [localBuild, prefs]
  );

  // Register PWA Service Worker in prompt mode when running in browser / installed PWA
  useEffect(() => {
    if (isNativeApp || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    try {
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          setSource('pwa');
          setStatus('available');
          setPwaDismissed(false);
          setErrorMessage(null);
        },
        onRegisteredSW(_swUrl, registration) {
          if (registration) {
            swRegRef.current = registration;
          }
        },
        onRegisterError() {
          // Silently ignore SW registration errors in dev or restricted WebViews
        },
      });
      updateSwRef.current = updateSW;
    } catch {
      // Ignore if virtual SW registration is unavailable in dev mode
    }
  }, [isNativeApp]);

  // Load currently active native Capacitor bundle info on mount
  useEffect(() => {
    if (!isNativeApp) return;
    let active = true;
    void getActiveNativeBundleState().then((info) => {
      if (active) setActiveNativeBundle(info);
    });
    return () => {
      active = false;
    };
  }, [isNativeApp]);

  const checkForUpdates = useCallback(
    async (manual = false) => {
      if (checkingRef.current||applyInFlight.current||updateReloadLocked) return;
      if (!manual && Date.now() - lastAutoCheckRef.current < AUTO_CHECK_COOLDOWN_MS) {
        return;
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (manual) {
          setStatus('error');
          setErrorMessage('You are offline. Connect to the internet to check for updates.');
        }
        return;
      }

      checkingRef.current = true;
      lastAutoCheckRef.current = Date.now();
      if (manual) {
        setStatus('checking');
        setErrorMessage(null);
      }

      try {
        // Track 1: Check PWA Service Worker update when in Web/PWA mode
        if (!isNativeApp && swRegRef.current) {
          try {
            await swRegRef.current.update();
            if (swRegRef.current.waiting) {
              setSource('pwa');
              setStatus('available');
              setPwaDismissed(false);
              setPrefs(saveUpdaterPrefs({ lastCheckedAt: new Date().toISOString() }));
              return;
            }
          } catch {
            // Continue to GitHub check if configured
          }
        }

        // Track 2: Check GitHub Releases OTA manifest (mandatory on Android APK; informational on web if configured)
        if (effectiveRepo) {
          const currentBundle = isNativeApp ? await getActiveNativeBundleState() : null;
          if (isNativeApp) {
            setActiveNativeBundle(currentBundle);
          }

          const { release, error } = await fetchLatestGitHubRelease(effectiveRepo);
          const checkedAt = new Date().toISOString();
          setPrefs(saveUpdaterPrefs({ lastCheckedAt: checkedAt }));

          if (error || !release) {
            if (manual) {
              setStatus('error');
              setErrorMessage(error ?? 'Could not check GitHub for updates.');
            }
            return;
          }

          setRemoteRelease(release);
          const eligibility = compareUpdateEligibility(localBuild, release, currentBundle);

          if (eligibility === 'native_required') {
            setSource('capacitor_ota');
            setStatus('native_required');
            setErrorMessage(null);
            return;
          }

          if (eligibility === 'ota_available' && isNativeApp && release.bundleUrl) {
            setSource('capacitor_ota');
            setStatus('available');
            setErrorMessage(null);
            return;
          }

          if (manual) {
            setStatus('up_to_date');
            setErrorMessage(null);
          }
          return;
        }

        // No repo configured (e.g. local preview): report PWA status cleanly on manual check
        setPrefs(saveUpdaterPrefs({ lastCheckedAt: new Date().toISOString() }));
        if (manual) {
          setStatus('up_to_date');
          setErrorMessage(null);
        }
      } finally {
        checkingRef.current = false;
      }
    },
    [effectiveRepo, isNativeApp, localBuild,updateReloadLocked]
  );

  // Automatic quiet check shortly after mount and when returning to foreground
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void checkForUpdates(false);
    }, 1800);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdates(false);
      }
    };
    const onOnline = () => {
      void checkForUpdates(false);
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('online', onOnline);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', onOnline);
    };
  }, [checkForUpdates]);

  const reloadGuard=useMemo(()=>({prepare:async()=>canReloadRef.current()&&await prepareUpdateReload(),release:releaseUpdateReload}),[prepareUpdateReload,releaseUpdateReload]);
  const applyUpdate = useCallback(async () => {
    if(applyInFlight.current||updateReloadLocked||source==='none')return;
    if(source==='pwa'&&!updateSwRef.current||source==='capacitor_ota'&&!remoteRelease)return;
    applyInFlight.current=true;setErrorMessage(null);setApplyBlocked(false);
    try{
      // Before a potentially long download, ensure the currently displayed
      // life is saved. Native activation rechecks after download, since another
      // action may have happened while the bundle was arriving.
      if(saveInventoryStatus!=='ready'||!canReloadRef.current()||!await waitForSaveCheck(flushPendingSave(),false))throw new Error(UPDATE_SAVE_BLOCKED);
      if(source==='pwa'&&updateSwRef.current){setStatus('applying');const apply=updateSwRef.current;await activateUpdateAfterSave(reloadGuard,()=>apply(true));}
      else if(source==='capacitor_ota'&&remoteRelease){setStatus('downloading');setDownloadProgress(0);await downloadAndApplyNativeOta(remoteRelease,pct=>{setDownloadProgress(pct);if(pct>=100)setStatus('applying');},reloadGuard);setStatus('applying');}
    }catch(error){setStatus('error');setApplyBlocked(true);setErrorMessage(error instanceof Error?error.message:'Could not apply the update. No save was intentionally replaced; retry.');}
    finally{applyInFlight.current=false;}
  },[remoteRelease,source,saveInventoryStatus,flushPendingSave,reloadGuard,updateReloadLocked]);

  const dismissBanner = useCallback(() => {
    if (source === 'pwa') {
      setPwaDismissed(true);
    }
    if (remoteRelease?.buildKey) {
      setPrefs(saveUpdaterPrefs({ dismissedBuildKey: remoteRelease.buildKey }));
    }
  }, [remoteRelease, source]);

  const saveCustomRepo = useCallback((rawInput: string): { ok: boolean; error?: string } => {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      setPrefs(saveUpdaterPrefs({ customRepo: '' }));
      return { ok: true };
    }
    const normalized = normalizeGitHubRepoSlug(trimmed);
    if (!normalized) {
      return {
        ok: false,
        error: 'Use owner/repo format (for example: yourname/galactic-chronicle).',
      };
    }
    setPrefs(saveUpdaterPrefs({ customRepo: normalized }));
    return { ok: true };
  }, []);

  const revertToBuiltin = useCallback(async () => {
    if(!isNativeApp||applyInFlight.current||updateReloadLocked)return;
    applyInFlight.current=true;setErrorMessage(null);setApplyBlocked(false);
    try{
      if(saveInventoryStatus!=='ready'||!canReloadRef.current()||!await waitForSaveCheck(flushPendingSave(),false))throw new Error(UPDATE_SAVE_BLOCKED);
      setStatus('applying');await resetNativeOtaToBuiltin(reloadGuard);
    }catch(error){setStatus('error');setErrorMessage(error instanceof Error?error.message:'Could not revert to the built-in app version.');}
    finally{applyInFlight.current=false;}
  },[isNativeApp,saveInventoryStatus,flushPendingSave,reloadGuard,updateReloadLocked]);

  const isDismissed =
    (source === 'pwa' && pwaDismissed) ||
    (source === 'capacitor_ota' &&
      Boolean(remoteRelease?.buildKey) &&
      prefs.dismissedBuildKey === remoteRelease?.buildKey);

  const showBanner =
    !isDismissed &&
    (status === 'available' ||
      status === 'downloading' ||
      status === 'applying' ||
      status === 'native_required'||status==='error'&&applyBlocked);

  return {
    status,
    source,
    isNativeApp,
    localBuild,
    activeNativeBundle,
    remoteRelease,
    downloadProgress,
    errorMessage,
    prefs,
    effectiveRepo,
    showBanner,applyBlocked,applyingSaveGuard:updateReloadLocked,
    checkForUpdates,
    applyUpdate,
    dismissBanner,
    saveCustomRepo,
    revertToBuiltin,
  };
}
