import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'fs';
import path from 'path';
import {defineConfig,type Plugin} from 'vite';
import {createHash} from 'node:crypto';
import {createOfflineAssetManifest} from './scripts/offline-asset-manifest.mjs';
import {installedCacheName,offlineShellCacheId,OFFLINE_SHELL_MANIFEST_PATH,OFFLINE_SHELL_WORKER_PATH,type OfflineShellFile,type OfflineShellManifest} from './src/engine/offlineCatalogContract';

const ENGINE_SYSTEMS_CHUNK = new Set([
  'acePerksEngine',
  'actionPoints',
  'ageAndRoleGates',
  'bactaRecovery',
  'canonDivergence',
  'catalog',
  'catalogIndex',
  'chronicleIds',
  'commandHierarchy',
  'creditSinks',
  'dailyLife',
  'deepLifeEngine',
  'diplomaticSummit',
  'divergenceEngine',
  'doctrineChamber',
  'economyModifiers',
  'elections',
  'enginePrimitives',
  'everydayLife',
  'expandedSystems',
  'forceAndSenate',
  'galacticCrises',
  'livingCompanions',
  'livingGalaxyOverhaul',
  'livingHistory',
  'localLoreMaster',
  'origins',
  'proceduralLoreEngine',
  'safeStorage',
  'sagaExpansionEngine',
  'sandboxFeatures',
  'saveSlots',
  'statGrowth',
  'types',
  'underworldRackets',
  'visualCatalog',
  'weeklyChallenge',
  'worldStoryEngine',
  'youthEngine',
]);

// Only ordinary UI/gameplay chunks and their real static dependency closure
// are core. Explicit heavy optional roots remain lazy unless some ordinary
// module actually needs them as a static import.
const isOptionalShellRoot=(file:string)=>/\/(?:vendor-three|GalaxyHolomap3DModal|engine-minigames|MinigameModal|Practice)-/i.test(file);
function offlineCoreShellPlugin(id:string):Plugin{
 return {
  name:'galactic-offline-core-shell',
  apply:'build',
  enforce:'post',
  generateBundle(_opts,bundle){
   const required=new Set<string>();
   const visit=(file:string)=>{
    if(required.has(file))return;
    const entry=bundle[file];if(!entry)throw Error('Missing required offline shell dependency '+file);
    required.add(file);
    if(entry.type==='chunk'){
     entry.imports.forEach(visit);
     const metadata=(entry as typeof entry&{viteMetadata?:{importedCss?:Set<string>}}).viteMetadata;
     metadata?.importedCss?.forEach(visit);
    }
   };
   for(const entry of Object.values(bundle)){
    if(entry.type==='chunk'&&(entry.isEntry||!isOptionalShellRoot('/'+entry.fileName)))visit(entry.fileName);
    else if(entry.type==='asset'&&(/\.css$/i.test(entry.fileName)||entry.fileName==='index.html'))visit(entry.fileName);
   }
   if(!required.has('index.html'))throw Error('The exact core shell HTML was not emitted.');
   const files:OfflineShellFile[]=[...required].sort().map(file=>{
    const item=bundle[file];
    const raw=item.type==='chunk'?item.code:item.source;
    const bytes=typeof raw==='string'?Buffer.from(raw,'utf8'):Buffer.from(raw);
    const sha256=createHash('sha256').update(bytes).digest('hex');
    return {path:file,sha256,bytes:bytes.length};
   });
   const manifest:OfflineShellManifest={schema:1,id,files};
   this.emitFile({type:'asset',fileName:OFFLINE_SHELL_MANIFEST_PATH,source:JSON.stringify(manifest)});
   // Imported by generated Workbox SW; exact active controller can identify
   // itself without inspecting an unstable Workbox cache name from another build.
   this.emitFile({type:'asset',fileName:OFFLINE_SHELL_WORKER_PATH,source:'self.addEventListener("message",function(event){if(event.data&&event.data.type==="GC_OFFLINE_SHELL_ID"&&event.ports&&event.ports[0])event.ports[0].postMessage({type:"GC_OFFLINE_SHELL_ID",id:'+JSON.stringify(id)+'});});'});
  },
 };
}

export default defineConfig(() => {
  const offlineManifest=createOfflineAssetManifest(import.meta.dirname);
  const installedCache=installedCacheName(offlineManifest.id);
  const scopedRuntime=(name:string)=>'galactic-chronicle-'+name+'-'+offlineManifest.id;
  return {
    define:{__GC_OFFLINE_MANIFEST__:JSON.stringify(offlineManifest)},
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      offlineCoreShellPlugin(offlineManifest.id),
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
        manifest: {
          id: './',
          name: 'Galactic Chronicle',
          short_name: 'Chronicle',
          description: 'A mobile-first, data-driven Star Wars life simulator datapad spanning 15 galactic eras with expanded military careers, five-pillar upgrades, and offline scene art.',
          theme_color: '#0B0F14',
          background_color: '#0B0F14',
          display: 'standalone',
          orientation: 'any',
          start_url: './',
          scope: './',
          icons: [
            {
              src: './pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: './pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: './pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cacheId: offlineShellCacheId(offlineManifest.id),
          importScripts:[OFFLINE_SHELL_WORKER_PATH],
          // Workbox's default cleanup removes every prior scoped shell
          // during activate. Retain rollback version until actual playReady.
          cleanupOutdatedCaches: false,
          clientsClaim: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          // Build output determines the exact ordinary core shell. Workbox
          // receives the generated closure list, plus installation icons.
          globPatterns: [
            'index.html','manifest.webmanifest','icon.svg','pwa-*.png','apple-touch-icon.png',
            OFFLINE_SHELL_MANIFEST_PATH,OFFLINE_SHELL_WORKER_PATH,'assets/*.js','assets/*.css',
          ],
          manifestTransforms:[async entries=>{
            const dist=path.resolve(import.meta.dirname,'dist'),shellPath=path.join(dist,OFFLINE_SHELL_MANIFEST_PATH);
            const shell=JSON.parse(fs.readFileSync(shellPath,'utf8')) as OfflineShellManifest;
            // Vite's late import-analysis/preload transforms can alter chunk
            // bytes after our dependency closure was gathered. Hash actual
            // emitted files here, before Workbox serializes its revision list.
            const finalShell={...shell,files:shell.files.map(file=>{
               const bytes=fs.readFileSync(path.join(dist,file.path));
               return {path:file.path,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length};
            })};
            const finalBytes=JSON.stringify(finalShell);
            fs.writeFileSync(shellPath,finalBytes);
            const core=new Set(shell.files.map(f=>f.path));
            const all=new Set(entries.map(e=>e.url.replace(/^\.\//,'')));
            if([...core].some(p=>!all.has(p))||!all.has(OFFLINE_SHELL_MANIFEST_PATH))throw Error('Workbox must precache every required core shell file.');
            const revision=createHash('sha256').update(finalBytes).digest('hex');
            const filtered=entries.filter(e=>{const name=e.url.replace(/^\.\//,'');return !name.startsWith('assets/')||core.has(name);}).map(e=>e.url.replace(/^\.\//,'')===OFFLINE_SHELL_MANIFEST_PATH?{...e,revision}:e);
            return {manifest:filtered,warnings:[]};
          }],
          runtimeCaching: [
            {
              urlPattern: /\/assets\/.*\.(?:js|css)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: scopedRuntime('lazy-chunks'),
                expiration: {
                  maxEntries: 180,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                  purgeOnQuotaError: true,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /\/art\/.*\.webp$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: scopedRuntime('art-webp'),
                expiration: {
                  maxEntries: 360,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                  purgeOnQuotaError: true,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            // Exact versioned catalog requests and stamped authored banners
            // use the same durable namespace as the manual installer. No
            // age/entry/quota purge policy silently evicts an installed pack.
            // Installer fetches explicitly bypass both this and runtime
            // routes, and verifies bytes before writing canonical keys.
            {
              urlPattern: ({url,sameOrigin})=>sameOrigin&&!url.searchParams.has('__gc_install')&&(
                /\/data\/[^/]+\.json$/i.test(url.pathname)&&url.searchParams.has('gc')||
                /\/src\/assets\/images\/era_[a-z0-9_]+\.jpg$/i.test(url.pathname)
              ),
              handler:'CacheFirst',
              options:{cacheName:installedCache,cacheableResponse:{statuses:[200]}},
            },
            {
              urlPattern: ({url,sameOrigin})=>sameOrigin&&!url.searchParams.has('__gc_install')&&/\/(?:src\/)?assets\/.*\.(?:png|jpg|jpeg|svg|webp)$/i.test(url.pathname),
              handler: 'CacheFirst',
              options: {
                cacheName: scopedRuntime('starbound-art'),
                expiration: {
                  maxEntries: 96,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                  purgeOnQuotaError: true,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: ({url,sameOrigin})=>sameOrigin&&!url.searchParams.has('__gc_install')&&/\/data\/.*\.json$/i.test(url.pathname),
              handler: 'NetworkFirst',
              options: {
                cacheName: scopedRuntime('legacy-data'),
                networkTimeoutSeconds: 5,
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                  purgeOnQuotaError: true,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: {
          // vite-plugin-pwa dev SW registration relies on import.meta.hot.send,
          // which throws when Vite HMR is disabled (DISABLE_HMR=true).
          enabled: process.env.DISABLE_HMR !== 'true',
          type: 'module',
        },
      }),
      // Copies unbundled runtime-referenced src/assets (era banners, title backdrop,
      // tutorial & shared scene banners) into dist/ and minifies dist/data/*.json
      // to shrink OTA bundles and speed up mobile JSON parsing.
      {
        name: 'optimize-dist-assets-and-data',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {
              recursive: true,
              force: true,
              filter: (srcPath: string) => {
                if (fs.statSync(srcPath).isDirectory()) return true;
                const fileName = path.basename(srcPath);
                return /^(era_|title_bg_|scene_holocron_tutorial_)/.test(fileName);
              },
            });
          }

          // Minify copied public/data/*.json inside dist/data/ without modifying source files
          const distDataDir = path.resolve(distDir, 'data');
          if (fs.existsSync(distDataDir)) {
            for (const entry of fs.readdirSync(distDataDir)) {
              if (!entry.endsWith('.json')) continue;
              const fullPath = path.join(distDataDir, entry);
              if (!fs.statSync(fullPath).isFile()) continue;
              try {
                const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
                fs.writeFileSync(fullPath, JSON.stringify(parsed));
              } catch {
                // Keep original file if non-standard JSON
              }
            }
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      chunkSizeWarningLimit: 550,
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
              return 'vendor-react';
            }
            if (id.includes('node_modules/three/')) {
              return 'vendor-three';
            }
            if (id.includes('node_modules/motion/') || id.includes('node_modules/framer-motion/')) {
              return 'vendor-motion';
            }
            if (id.includes('node_modules/lucide-react/')) {
              return 'vendor-icons';
            }
            if (
              id.includes('node_modules/@capacitor/') ||
              id.includes('node_modules/@capgo/') ||
              id.includes('node_modules/workbox-window/')
            ) {
              return 'vendor-capacitor';
            }
            if (id.includes('/src/data/lore.json')) {
              return 'catalog-lore';
            }
            if (id.includes('/src/data/life.json') || id.includes('/src/data/daily_life.json')) {
              return 'catalog-life';
            }
            if (
              id.includes('/src/data/eras.json') ||
              id.includes('/src/data/factions.json') ||
              id.includes('/src/data/faction_dossiers.json') ||
              id.includes('/src/data/decree_doctrines.json')
            ) {
              return 'catalog-factions-eras';
            }
            if (id.includes('/src/data/galactic_modules_lore.json')) {
              return 'catalog-modules-lore';
            }
            if (id.includes('/src/data/world_stories_')) {
              return 'catalog-world-stories';
            }
            if (
              id.includes('/src/data/deep_life_systems.json') ||
              id.includes('/src/data/frontier_content.json') ||
              id.includes('/src/data/saga_expansion.json')
            ) {
              return 'catalog-expansions';
            }
            if (id.includes('/src/data/release_notes.json')) {
              return 'catalog-release-notes';
            }
            if (id.includes('/src/data/origins.json') || id.includes('/src/data/expansion_packs.json') || id.includes('/src/data/story_engine.json')) {
              return 'catalog-narrative';
            }
            if (id.includes('/src/data/') && id.endsWith('.json')) {
              return 'catalog-world';
            }
            if (id.includes('/src/engine/')) {
              const engineFile = id.split('/src/engine/')[1]?.split('?')[0] ?? '';
              const baseName = engineFile.replace(/\.tsx?$/, '');
              if (
                baseName.startsWith('spaceBattle/') ||
                baseName.startsWith('squad/') ||
                baseName.startsWith('minigames/') ||
                baseName === 'spaceRtsEngine' ||
                baseName === 'xcomSquadEngine' ||
                baseName === 'minigameLogic' ||
                baseName === 'combatMaps' ||
                baseName === 'combatEchelons'
              ) {
                return 'engine-minigames';
              }
              if (baseName.startsWith('audio/') || baseName === 'music' || baseName === 'sound' || baseName === 'haptics') {
                return 'engine-audio';
              }
              if (
                ENGINE_SYSTEMS_CHUNK.has(baseName) ||
                /^(governance|saga|sandbox|institutions|daily|personal|divergence|elections|household|saves|worldStory)\//.test(baseName)
              ) {
                return 'engine-systems';
              }
              if (/^(frontier|settlements|people|storyDirector|lifeSaga)\//.test(baseName)) {
                return 'engine-world';
              }
            }
            return undefined;
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
