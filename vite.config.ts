import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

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

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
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
          cacheId: 'galactic-chronicle-v410',
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          // Precache only the lean boot shell, icons, and core gameplay runtime;
          // lazy modals, 3D maps, minigame packs, and scene art cache offline on first visit.
          globPatterns: [
            'index.html',
            'manifest.webmanifest',
            'icon.svg',
            'pwa-*.png',
            'apple-touch-icon.png',
            'assets/index-*.{js,css}',
            'assets/vendor-react-*.js',
            'assets/vendor-icons-*.js',
            'assets/vendor-capacitor-*.js',
            'assets/TitleScreen-*.js',
            'assets/LifePanel-*.js',
            'assets/CharacterAvatar-*.js',
            'assets/VitalsSidebar-*.js',
            'assets/TacticalVitalsRibbon-*.js',
            'assets/engine-*.js',
            'assets/catalog-factions-eras-*.js',
            'assets/catalog-life-*.js',
          ],
          globIgnores: [
            '**/vendor-three-*',
            '**/GalaxyHolomap3DModal-*',
            '**/engine-minigames-*',
          ],
          runtimeCaching: [
            {
              urlPattern: /\/assets\/.*\.(?:js|css)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'galactic-chronicle-lazy-chunks-v1',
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
                cacheName: 'galactic-chronicle-art-webp-v1',
                expiration: {
                  maxEntries: 360,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                  purgeOnQuotaError: true,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /\/(?:src\/)?assets\/.*\.(?:png|jpg|jpeg|svg|webp)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'galactic-chronicle-starbound-art',
                expiration: {
                  maxEntries: 96,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                  purgeOnQuotaError: true,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /\/data\/.*\.json$/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'galactic-chronicle-data-cache-v2',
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
