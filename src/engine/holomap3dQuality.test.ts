import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_GRAPHICS_PREFS, sanitizeGraphicsPrefs } from './graphicsPreferences';
import { classifyShipHullFor3D, projectPlanetsTo3D, resolveFactionHoloColor } from './holomap3dUtils';
import type { QuickTravelPlanetEntry } from './types';

test('graphicsPreferences persists and sanitizes manual holomap3dQuality low/high toggle', () => {
  assert.equal(DEFAULT_GRAPHICS_PREFS.holomap3dQuality, 'high');
  assert.equal(sanitizeGraphicsPrefs({ holomap3dQuality: 'low' }).holomap3dQuality, 'low');
  assert.equal(sanitizeGraphicsPrefs({ holomap3dQuality: 'high' }).holomap3dQuality, 'high');
  assert.equal(sanitizeGraphicsPrefs({ holomap3dQuality: 'ultra' }).holomap3dQuality, 'high');
  assert.equal(sanitizeGraphicsPrefs(null).holomap3dQuality, 'high');
});

test('projectPlanetsTo3D maps planets into grounded 3D space with live state highlights', () => {
  const entries = [
    {
      planet: {
        id: 'coruscant',
        name: 'Coruscant',
        region: 'Core Worlds',
        mapX: 500,
        mapY: 360,
        force_nexus: false,
      },
      status: 'home_base',
      isHomeBase: true,
      reachableByFleet: true,
      canJumpNow: false,
      fare: 0,
      controllerId: 'republic',
      controllerName: 'Galactic Republic',
      travelModeLabel: 'Current',
      lockReason: null,
    },
    {
      planet: {
        id: 'tatooine',
        name: 'Tatooine',
        region: 'Outer Rim',
        mapX: 720,
        mapY: 510,
        force_nexus: true,
      },
      status: 'commercial',
      isHomeBase: false,
      reachableByFleet: false,
      canJumpNow: true,
      fare: 300,
      controllerId: 'hutt_cartel',
      controllerName: 'Hutt Cartel',
      travelModeLabel: 'Commercial',
      lockReason: null,
    },
  ] as unknown as QuickTravelPlanetEntry[];

  const projected = projectPlanetsTo3D(entries, new Set(['tatooine']), 'coruscant');
  assert.equal(projected.length, 2);
  assert.equal(projected[0].isCurrent, true);
  assert.equal(projected[0].colorHex, '#F6C453');
  assert.ok(projected[0].y > 0.8);
  assert.equal(projected[1].isUnderSiege, true);
  assert.equal(projected[1].colorHex, '#F87171');
  assert.notEqual(resolveFactionHoloColor('empire'), resolveFactionHoloColor('republic'));
});

test('classifyShipHullFor3D maps ship classes cleanly', () => {
  assert.equal(classifyShipHullFor3D('Starfighter'), 'starfighter');
  assert.equal(classifyShipHullFor3D('Interceptor'), 'starfighter');
  assert.equal(classifyShipHullFor3D('Light Freighter'), 'freighter');
  assert.equal(classifyShipHullFor3D('Star Destroyer'), 'capital');
});
