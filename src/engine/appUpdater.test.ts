import { version } from '../../package.json';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  APP_VERSION,activateUpdateAfterSave,waitForSaveCheck,UPDATE_SAVE_BLOCKED,
  compareUpdateEligibility,
  extractBuildNumberFromVersionKey,
  formatBuildKey,
  getGitHubReleasesUrl,
  getLatestApkDownloadUrl,
  isTrustedGitHubAssetUrl,
  normalizeGitHubRepoSlug,
  normalizeSha256Checksum,
  parseGitHubReleaseResponse,
  type LocalBuildInfo,
} from './appUpdater';

describe('appUpdater', () => {
  it('uses the same version as the Android build and release package', () => {
    assert.equal(APP_VERSION, version);
  });

  it('normalizes valid GitHub repo slugs and full URLs while rejecting invalid input', () => {
    assert.equal(normalizeGitHubRepoSlug('MapleisedLinx/galactic-chronicle'), 'MapleisedLinx/galactic-chronicle');
    assert.equal(
      normalizeGitHubRepoSlug('https://github.com/MapleisedLinx/galactic-chronicle.git'),
      'MapleisedLinx/galactic-chronicle'
    );
    assert.equal(normalizeGitHubRepoSlug('http://evil.example.com/a/b'), null);
    assert.equal(normalizeGitHubRepoSlug('just-one-word'), null);
    assert.equal(normalizeGitHubRepoSlug('owner/repo/extra'), null);
    assert.equal(normalizeGitHubRepoSlug(''), null);
  });

  it('builds trusted GitHub Releases and direct APK download URLs from repo slugs', () => {
    assert.equal(
      getGitHubReleasesUrl('https://github.com/MapleisedLinx/galactic-chronicle.git'),
      'https://github.com/MapleisedLinx/galactic-chronicle/releases/tag/ota-latest'
    );
    assert.equal(
      getLatestApkDownloadUrl('MapleisedLinx/galactic-chronicle'),
      'https://github.com/MapleisedLinx/galactic-chronicle/releases/download/ota-latest/galactic-chronicle-debug.apk'
    );
    assert.equal(getGitHubReleasesUrl('invalid-slug'), null);
    assert.equal(getLatestApkDownloadUrl(''), null);
  });

  it('strictly allowlists HTTPS GitHub asset hosts', () => {
    assert.equal(
      isTrustedGitHubAssetUrl('https://github.com/owner/repo/releases/download/ota-latest/galactic-chronicle-bundle.zip'),
      true
    );
    assert.equal(
      isTrustedGitHubAssetUrl('https://objects.githubusercontent.com/some-asset.zip'),
      true
    );
    assert.equal(isTrustedGitHubAssetUrl('http://github.com/owner/repo/bundle.zip'), false);
    assert.equal(isTrustedGitHubAssetUrl('https://attacker.example.com/bundle.zip'), false);
    assert.equal(isTrustedGitHubAssetUrl('javascript:alert(1)'), false);
  });

  it('parses CORS-safe GitHub Release payload with embedded OTA manifest and zip/apk assets', () => {
    const payload = {
      tag_name: 'ota-latest',
      name: 'Galactic Chronicle v2.0.0 (Build 42)',
      html_url: 'https://github.com/user/sw-sim/releases/tag/ota-latest',
      published_at: '2026-12-08T16:00:00Z',
      body: [
        'Latest over-the-air update.',
        '<!-- OTA_MANIFEST_START',
        JSON.stringify({
          version: '2.0.0',
          buildNumber: 42,
          minNativeVersion: 1,
          notes: 'Added collapsible menus and 8 faction color schemes.',
        }),
        'OTA_MANIFEST_END -->',
      ].join('\n'),
      assets: [
        {
          name: 'galactic-chronicle-bundle.zip',
          digest: 'sha256:D981EDF76D221BB3651C7DC4F1EAAEBF05FB401C8271632074968CD0BE494487',
          browser_download_url:
            'https://github.com/user/sw-sim/releases/download/ota-latest/galactic-chronicle-bundle.zip',
        },
        {
          name: 'galactic-chronicle-debug.apk',
          browser_download_url:
            'https://github.com/user/sw-sim/releases/download/ota-latest/galactic-chronicle-debug.apk',
        },
      ],
    };

    const parsed = parseGitHubReleaseResponse(payload);
    assert.ok(parsed);
    assert.equal(parsed.version, '2.0.0');
    assert.equal(parsed.buildNumber, 42);
    assert.equal(parsed.buildKey, '2.0.0-b42');
    assert.equal(parsed.minNativeVersion, 1);
    assert.equal(parsed.notes, 'Added collapsible menus and 8 faction color schemes.');
    assert.ok(parsed.bundleUrl?.endsWith('galactic-chronicle-bundle.zip'));
    assert.equal(
      parsed.bundleChecksum,
      'd981edf76d221bb3651c7dc4f1eaaebf05fb401c8271632074968cd0be494487'
    );
    assert.ok(parsed.apkUrl?.endsWith('galactic-chronicle-debug.apk'));
  });

  it('falls back to APP_VERSION when release metadata omits an explicit semver', () => {
    const parsed = parseGitHubReleaseResponse({
      name: 'Rolling OTA Release',
      assets: [
        {
          name: 'galactic-chronicle-debug.apk',
          browser_download_url:
            'https://github.com/user/sw-sim/releases/download/ota-latest/galactic-chronicle-debug.apk',
        },
      ],
    });
    assert.ok(parsed);
    assert.equal(parsed.version, APP_VERSION);
  });

  it('normalizes SHA-256 checksums and falls back to embedded manifest checksum when asset digest is absent', () => {
    const sampleHash = 'a'.repeat(64);
    assert.equal(normalizeSha256Checksum(`sha256:${sampleHash.toUpperCase()}`), sampleHash);
    assert.equal(normalizeSha256Checksum(sampleHash), sampleHash);
    assert.equal(normalizeSha256Checksum('deadbeef'), null);
    assert.equal(normalizeSha256Checksum('not-a-hash'), null);

    const parsed = parseGitHubReleaseResponse({
      name: 'Galactic Chronicle v2.0.0 (Build 65)',
      body: `<!-- OTA_MANIFEST_START\n${JSON.stringify({
        version: '2.0.0',
        buildNumber: 65,
        bundleChecksum: sampleHash.toUpperCase(),
      })}\nOTA_MANIFEST_END -->`,
      assets: [
        {
          name: 'galactic-chronicle-bundle.zip',
          browser_download_url:
            'https://github.com/user/sw-sim/releases/download/ota-latest/galactic-chronicle-bundle.zip',
        },
      ],
    });
    assert.ok(parsed);
    assert.equal(parsed.bundleChecksum, sampleHash);
  });

  it('rejects untrusted asset URLs inside malformed release payloads', () => {
    const parsed = parseGitHubReleaseResponse({
      name: 'v2.1.0',
      assets: [
        {
          name: 'galactic-chronicle-bundle.zip',
          browser_download_url: 'https://untrusted.example.org/malware.zip',
        },
      ],
    });
    assert.equal(parsed, null);
  });

  it('compares local build, active OTA bundle, and remote release accurately', () => {
    const local: LocalBuildInfo = {
      appVersion: '2.0.0',
      buildNumber: 40,
      nativeVersion: 1,
      defaultUpdateRepo: 'user/sw-sim',
      commitSha: 'abc1234',
    };

    const newerRemote = {
      version: '2.0.0',
      buildNumber: 42,
      buildKey: formatBuildKey('2.0.0', 42),
      minNativeVersion: 1,
      publishedAt: '2026-12-08T16:00:00Z',
      notes: 'Update',
      bundleUrl: 'https://github.com/user/sw-sim/releases/download/ota-latest/galactic-chronicle-bundle.zip',
      bundleChecksum: 'a'.repeat(64),
      apkUrl: null,
      releasePageUrl: 'https://github.com/user/sw-sim/releases/tag/ota-latest',
    };

    // Built-in build 40 vs remote 42 => OTA available
    assert.equal(compareUpdateEligibility(local, newerRemote, null), 'ota_available');

    // Already running OTA build 42 => up to date
    assert.equal(
      compareUpdateEligibility(local, newerRemote, {
        id: 'bundle-42',
        version: '2.0.0-b42',
        isBuiltin: false,
      }),
      'up_to_date'
    );

    // Higher native version required => native_required
    assert.equal(
      compareUpdateEligibility(local, { ...newerRemote, minNativeVersion: 2 }, null),
      'native_required'
    );

    assert.equal(extractBuildNumberFromVersionKey('2.0.0-b42'), 42);
  });
});


describe('save-safe update activation',()=>{
 it('never restarts on unavailable, rejected or interrupted save verification; a late durable completion does not activate',async()=>{
  let activated=0,released=0;const activate=async()=>{activated++;};
  await assert.rejects(activateUpdateAfterSave({prepare:async()=>false,release:()=>{released++;}},activate),{message:UPDATE_SAVE_BLOCKED});
  await assert.rejects(activateUpdateAfterSave({prepare:async()=>{throw Error('storage failure');},release:()=>{released++;}},activate),/storage failure/);
  let finish!:(ok:boolean)=>void;const pending=new Promise<boolean>(resolve=>{finish=resolve;});
  await assert.rejects(activateUpdateAfterSave({prepare:()=>waitForSaveCheck(pending,false,5),release:()=>{released++;}},activate),{message:UPDATE_SAVE_BLOCKED});
  finish(true);await pending;assert.equal(activated,0);assert.equal(released,0);
 });
 it('activates only after occupied-slot save check, releases a failed activation, and holds successful barrier until reload',async()=>{
  const calls:string[]=[];const guard={prepare:async()=>{calls.push('saved');return true;},release:()=>calls.push('release')};
  await assert.rejects(activateUpdateAfterSave(guard,async()=>{calls.push('activate');throw Error('failed');}),/failed/);
  assert.deepEqual(calls,['saved','activate','release']);calls.length=0;
  await activateUpdateAfterSave(guard,async()=>{calls.push('activate');});assert.deepEqual(calls,['saved','activate']);
 });
});
