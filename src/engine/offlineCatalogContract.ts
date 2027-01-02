/** Build and runtime share these exact namespace and request keys. */
export const OFFLINE_INSTALLED_CACHE_PREFIX='galactic-chronicle-installed-';
export const OFFLINE_VERSION_QUERY='gc';
export const OFFLINE_INSTALL_QUERY='__gc_install';
export const OFFLINE_MARKER_PATH='__gc-offline-pack-status.json';
export const OFFLINE_REQUIRED_ASSET_COUNT=51;
export const OFFLINE_SHARED_DATA_FILES=['planets','starships','activities','career_milestones','transitions','force_powers'] as const;
export type OfflineManifestEntry={path:string;label:string;kind:'json'|'image';sha256:string;bytes:number};
export type OfflineAssetManifest={schema:2;id:string;build:{appVersion:string;buildNumber:string;source:string};eraIds:string[];entries:OfflineManifestEntry[]};
export const installedCacheName=(id:string)=>OFFLINE_INSTALLED_CACHE_PREFIX+id;

export const OFFLINE_SHELL_MANIFEST_PATH='offline-shell-manifest.json';
export const OFFLINE_SHELL_WORKER_PATH='offline-shell-worker.js';
export const offlineShellCacheId=(id:string)=>'galactic-chronicle-shell-'+id;
export const offlineShellCacheName=(id:string,scope:string)=>offlineShellCacheId(id)+'-precache-v2-'+scope;
export type OfflineShellFile={path:string;sha256:string;bytes:number};
export type OfflineShellManifest={schema:1;id:string;files:OfflineShellFile[]};
