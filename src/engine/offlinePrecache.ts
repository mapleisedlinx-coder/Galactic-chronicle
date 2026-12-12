import type { EraData } from './types';

export const OFFLINE_CACHE_STATUS_KEY = 'gc_offline_eras_cached_v1';

export interface OfflinePackStatus {
  cached: boolean;
  cachedAt: string | null;
  eraCount: number;
  assetCount: number;
}

export interface OfflinePrecacheProgress {
  completed: number;
  total: number;
  failed: number;
  currentLabel: string;
}

const SHARED_DATA_FILES = [
  './data/planets.json',
  './data/starships.json',
  './data/activities.json',
  './data/career_milestones.json',
];

export function buildOfflineAssetManifest(eras: EraData[]): Array<{ url: string; label: string }> {
  const entries: Array<{ url: string; label: string }> = SHARED_DATA_FILES.map((url) => ({
    url,
    label: url.split('/').pop() ?? url,
  }));

  const seen = new Set(entries.map((e) => e.url));
  for (const era of eras) {
    const eraUrls = [
      { url: `./data/jobs_${era.id}.json`, label: `${era.name} careers` },
      { url: `./data/events_${era.id}.json`, label: `${era.name} events` },
    ];
    if (era.bannerImage) {
      eraUrls.push({ url: era.bannerImage, label: `${era.name} banner` });
    }
    for (const item of eraUrls) {
      if (!seen.has(item.url)) {
        seen.add(item.url);
        entries.push(item);
      }
    }
  }
  return entries;
}

export function getOfflinePackStatus(): OfflinePackStatus {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { cached: false, cachedAt: null, eraCount: 0, assetCount: 0 };
    }
    const raw = window.localStorage.getItem(OFFLINE_CACHE_STATUS_KEY);
    if (!raw) return { cached: false, cachedAt: null, eraCount: 0, assetCount: 0 };
    const parsed = JSON.parse(raw) as Partial<OfflinePackStatus>;
    return {
      cached: Boolean(parsed.cached),
      cachedAt: typeof parsed.cachedAt === 'string' ? parsed.cachedAt : null,
      eraCount: typeof parsed.eraCount === 'number' ? parsed.eraCount : 0,
      assetCount: typeof parsed.assetCount === 'number' ? parsed.assetCount : 0,
    };
  } catch {
    return { cached: false, cachedAt: null, eraCount: 0, assetCount: 0 };
  }
}

function saveOfflinePackStatus(status: OfflinePackStatus): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(OFFLINE_CACHE_STATUS_KEY, JSON.stringify(status));
  } catch {
    // Ignore restricted storage environments
  }
}

/**
 * Fetches and caches all 15 era job/event JSON catalogs, shared planetary/starship data,
 * and era artwork into the browser Cache API (and Workbox runtime caches) for true
 * airplane-mode / offline Android WebView play.
 */
export async function precacheAllErasForOffline(
  eras: EraData[],
  onProgress?: (progress: OfflinePrecacheProgress) => void
): Promise<{
  success: boolean;
  completed: number;
  failed: number;
  total: number;
  status: OfflinePackStatus;
}> {
  const manifest = buildOfflineAssetManifest(eras);
  const total = manifest.length;
  let completed = 0;
  let failed = 0;

  let dataCache: Cache | null = null;
  let artCache: Cache | null = null;
  if (typeof caches !== 'undefined') {
    try {
      dataCache = await caches.open('galactic-chronicle-data-cache');
      artCache = await caches.open('galactic-chronicle-art-cache');
    } catch {
      dataCache = null;
      artCache = null;
    }
  }

  // Batch in groups of 4 so mobile connections stay responsive
  const BATCH_SIZE = 4;
  for (let i = 0; i < manifest.length; i += BATCH_SIZE) {
    const batch = manifest.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (item) => {
        try {
          const resp = await fetch(item.url, { cache: 'force-cache' });
          if (resp.ok) {
            const targetCache = item.url.endsWith('.json') ? dataCache : artCache;
            if (targetCache) {
              try {
                await targetCache.put(item.url, resp.clone());
              } catch {
                // Ignore individual Cache API quota issues
              }
            }
            completed += 1;
          } else {
            failed += 1;
          }
        } catch {
          failed += 1;
        }
        onProgress?.({
          completed: completed + failed,
          total,
          failed,
          currentLabel: item.label,
        });
      })
    );
  }

  const success = completed > 0 && failed === 0;
  const status: OfflinePackStatus = {
    cached: success || completed >= Math.floor(total * 0.9),
    cachedAt: new Date().toISOString(),
    eraCount: eras.length,
    assetCount: completed,
  };
  if (status.cached) {
    saveOfflinePackStatus(status);
  }

  return { success, completed, failed, total, status };
}
