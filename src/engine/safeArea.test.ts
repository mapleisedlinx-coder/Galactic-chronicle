import test from 'node:test';
import assert from 'node:assert/strict';
import { computeNativeInsetFallbacks } from './safeArea';

test('desktop and regular mobile browsers receive 0px fallback insets', () => {
  const result = computeNativeInsetFallbacks({
    isNativeAndroid: false,
    isAndroidStandalonePwa: false,
    measuredEnvTop: 0,
    measuredEnvBottom: 0,
    screenHeightCss: 900,
    innerHeight: 900,
    isLandscape: false,
  });
  assert.deepEqual(result, { topPx: 0, bottomPx: 0 });
});

test('Android 15 edge-to-edge Capacitor WebView with env(safe-area-inset-top)=0 receives non-zero status bar clearance', () => {
  const portrait = computeNativeInsetFallbacks({
    isNativeAndroid: true,
    isAndroidStandalonePwa: false,
    measuredEnvTop: 0,
    measuredEnvBottom: 0,
    screenHeightCss: 915,
    innerHeight: 915,
    isLandscape: false,
  });
  assert.equal(portrait.topPx, 36);
  assert.equal(portrait.bottomPx, 14);

  const landscape = computeNativeInsetFallbacks({
    isNativeAndroid: true,
    isAndroidStandalonePwa: false,
    measuredEnvTop: 0,
    measuredEnvBottom: 0,
    screenHeightCss: 412,
    innerHeight: 412,
    isLandscape: true,
  });
  assert.equal(landscape.topPx, 24);
});

test('Capacitor Android does not double-pad when env(safe-area-inset-top) or native margins already apply', () => {
  const withEnvInset = computeNativeInsetFallbacks({
    isNativeAndroid: true,
    isAndroidStandalonePwa: false,
    measuredEnvTop: 32,
    measuredEnvBottom: 24,
    screenHeightCss: 915,
    innerHeight: 915,
    isLandscape: false,
  });
  assert.deepEqual(withEnvInset, { topPx: 0, bottomPx: 0 });

  const withNativeMargins = computeNativeInsetFallbacks({
    isNativeAndroid: true,
    isAndroidStandalonePwa: false,
    measuredEnvTop: 0,
    measuredEnvBottom: 0,
    screenHeightCss: 915,
    innerHeight: 830,
    isLandscape: false,
  });
  assert.deepEqual(withNativeMargins, { topPx: 0, bottomPx: 0 });
});
