import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  compareUpdateEligibility,
  extractBuildNumberFromVersionKey,
  formatBuildKey,
  isTrustedGitHubAssetUrl,
  normalizeGitHubRepoSlug,
  parseGitHubReleaseResponse,
  type LocalBuildInfo,
} from './appUpdater';

describe('appUpdater', () => {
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
    assert.ok(parsed.apkUrl?.endsWith('galactic-chronicle-debug.apk'));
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
