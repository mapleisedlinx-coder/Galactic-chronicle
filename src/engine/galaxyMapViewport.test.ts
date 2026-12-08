import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  applyPinchGesture,
  buildCurvedHyperlaneArc,
  buildViewBoxString,
  clampMapViewport,
  clientToSvgPoint,
  DEFAULT_MAP_VIEWPORT,
  focusViewportOnPoint,
  HYPERLANE_LINKS,
  MAP_HEIGHT,
  MAP_WIDTH,
  matchesGalaxyMapFilter,
  MAX_MAP_ZOOM,
  MIN_MAP_ZOOM,
  panViewportByClientDelta,
  zoomViewportAtClientPoint,
  type MapRect,
} from './galaxyMapViewport';
import type { QuickTravelPlanetEntry } from './types';

test('clampMapViewport resets pan at 1x zoom and clamps scale and edges cleanly', () => {
  assert.deepEqual(clampMapViewport({ scale: 0.4, panX: 120, panY: -80 }), DEFAULT_MAP_VIEWPORT);

  const overZoomed = clampMapViewport({ scale: 9, panX: 9999, panY: 9999 });
  assert.equal(overZoomed.scale, MAX_MAP_ZOOM);
  assert.ok(overZoomed.panX <= MAP_WIDTH - MAP_WIDTH / MAX_MAP_ZOOM + 64);
  assert.ok(overZoomed.panY <= MAP_HEIGHT - MAP_HEIGHT / MAX_MAP_ZOOM + 42);

  const minFloor = clampMapViewport({ scale: MIN_MAP_ZOOM, panX: 50, panY: 50 });
  assert.deepEqual(minFloor, DEFAULT_MAP_VIEWPORT);
});

test('zoomViewportAtClientPoint keeps the hovered galactic point pinned under the cursor', () => {
  const rect: MapRect = { left: 100, top: 50, width: 500, height: 280 };
  const clientX = 350; // exact horizontal midpoint
  const clientY = 190; // exact vertical midpoint
  const beforeSvg = clientToSvgPoint(clientX, clientY, rect, DEFAULT_MAP_VIEWPORT);

  const zoomed = zoomViewportAtClientPoint(DEFAULT_MAP_VIEWPORT, 2.5, clientX, clientY, rect);
  assert.equal(zoomed.scale, 2.5);

  const afterSvg = clientToSvgPoint(clientX, clientY, rect, zoomed);
  assert.ok(Math.abs(beforeSvg.x - afterSvg.x) < 0.2);
  assert.ok(Math.abs(beforeSvg.y - afterSvg.y) < 0.2);
});

test('panViewportByClientDelta moves zoomed viewport accurately across inline and portrait aspect ratios', () => {
  // Portrait fullscreen container (375x600) using xMidYMid meet
  const portraitRect: MapRect = { left: 0, top: 80, width: 375, height: 600 };
  const zoomed = focusViewportOnPoint(520, 272, 2);
  const panned = panViewportByClientDelta(zoomed, -75, 0, portraitRect);

  assert.equal(panned.scale, 2);
  // Dragging pointer left (-dx) pans the camera right (+panX)
  assert.ok(panned.panX > zoomed.panX);
  assert.equal(panned.panY, zoomed.panY);

  // Dragging at 1x overview stays anchored
  assert.deepEqual(
    panViewportByClientDelta(DEFAULT_MAP_VIEWPORT, 50, -30, portraitRect),
    DEFAULT_MAP_VIEWPORT
  );
});

test('applyPinchGesture scales by pointer distance ratio and anchors midpoint', () => {
  const rect: MapRect = { left: 0, top: 0, width: 400, height: 224 };
  const prevP1 = { x: 150, y: 112 };
  const prevP2 = { x: 250, y: 112 }; // distance = 100px
  const nextP1 = { x: 100, y: 112 };
  const nextP2 = { x: 300, y: 112 }; // distance = 200px (2x pinch out)

  const pinched = applyPinchGesture(DEFAULT_MAP_VIEWPORT, prevP1, prevP2, nextP1, nextP2, rect);
  assert.equal(pinched.scale, 2);
  assert.equal(buildViewBoxString(pinched), `${pinched.panX.toFixed(2)} ${pinched.panY.toFixed(2)} 500.00 280.00`);
});

test('all HYPERLANE_LINKS resolve to charted planets with coordinates and curved arcs build cleanly', async () => {
  const planetsRaw = await fs.readFile(
    path.resolve(process.cwd(), 'public/data/planets.json'),
    'utf8'
  );
  const planets = JSON.parse(planetsRaw) as Array<{
    id: string;
    mapX?: number;
    mapY?: number;
  }>;
  const planetIds = new Set(planets.map((p) => p.id));

  for (const [a, b] of HYPERLANE_LINKS) {
    assert.ok(planetIds.has(a), `Missing hyperlane source planet: ${a}`);
    assert.ok(planetIds.has(b), `Missing hyperlane target planet: ${b}`);
  }

  const arc = buildCurvedHyperlaneArc(490, 260, 740, 390);
  assert.match(arc, /^M 490 260 Q [\d.-]+ [\d.-]+ 740 390$/);
});

test('matchesGalaxyMapFilter evaluates region, Force Nexus, siege, and flipped states', () => {
  const mkEntry = (id: string, region: string, forceNexus: boolean): QuickTravelPlanetEntry => ({
    planet: {
      id,
      name: id,
      region,
      controlling_faction_by_era: {},
      cost_of_living: 1000,
      crime_rate: 20,
      force_nexus: forceNexus,
      available_services: [],
      description: '',
    },
    controllerId: 'galactic_republic',
    controllerName: 'Republic',
    status: 'ship_direct',
    fare: 150,
    isHomeBase: false,
    reachableByFleet: true,
    canJumpNow: true,
    lockReason: null,
    travelModeLabel: 'Personal Starship',
  });

  const coruscant = mkEntry('coruscant', 'Core Worlds', false);
  const fondor = mkEntry('fondor', 'Colonies', false);
  const mimban = mkEntry('mimban', 'Expansion Region', false);
  const tython = mkEntry('tython', 'Deep Core', true);
  const csilla = mkEntry('csilla', 'Unknown Regions', false);
  const tatooine = mkEntry('tatooine', 'Outer Rim', false);

  const flipped = { tatooine: 'rebel_alliance' };
  const besieged = new Set(['coruscant']);

  assert.equal(matchesGalaxyMapFilter(coruscant, 'core', flipped, besieged), true);
  assert.equal(matchesGalaxyMapFilter(fondor, 'core', flipped, besieged), true);
  assert.equal(matchesGalaxyMapFilter(tython, 'core', flipped, besieged), true);
  assert.equal(matchesGalaxyMapFilter(mimban, 'mid', flipped, besieged), true);
  assert.equal(matchesGalaxyMapFilter(tython, 'force_nexus', flipped, besieged), true);
  assert.equal(matchesGalaxyMapFilter(csilla, 'unknown', flipped, besieged), true);
  assert.equal(matchesGalaxyMapFilter(tatooine, 'outer', flipped, besieged), true);
  assert.equal(matchesGalaxyMapFilter(tatooine, 'flipped', flipped, besieged), true);
  assert.equal(matchesGalaxyMapFilter(coruscant, 'besieged', flipped, besieged), true);
  assert.equal(matchesGalaxyMapFilter(csilla, 'besieged', flipped, besieged), false);
});
