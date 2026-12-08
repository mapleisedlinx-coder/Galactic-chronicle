import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLifeStoryFilename, downloadTextFile } from './fileDownload';

test('buildLifeStoryFilename sanitizes character names and generation cleanly', () => {
  assert.equal(buildLifeStoryFilename('Cassian Drell', 1), 'life_story_cassian_drell_gen1.txt');
  assert.equal(buildLifeStoryFilename('  "Darth-Kaelen"!! ', 3), 'life_story_darth_kaelen_gen3.txt');
  assert.equal(buildLifeStoryFilename('***', 0), 'life_story_wanderer_gen1.txt');
});

test('downloadTextFile uses Capacitor Download directory when native Filesystem plugin is available', async () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const writes: Array<{ path: string; directory?: string; data: string }> = [];

  (globalThis as { window?: unknown }).window = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: {
        Filesystem: {
          writeFile: async (opts: { path: string; directory?: string; data: string }) => {
            writes.push(opts);
          },
        },
      },
    },
    setTimeout: globalThis.setTimeout,
  };

  try {
    const result = await downloadTextFile('life_story_cassian_gen1.txt', 'A long time ago...');
    assert.equal(result.success, true);
    assert.equal(result.method, 'capacitor-downloads');
    assert.equal(writes.length, 1);
    assert.equal(writes[0].path, 'Download/life_story_cassian_gen1.txt');
    assert.equal(writes[0].directory, 'EXTERNAL_STORAGE');
    assert.match(result.locationHint, /Downloads/);
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test('downloadTextFile triggers blob download and defers URL.revokeObjectURL instead of cancelling synchronously', async () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevDocument = (globalThis as { document?: unknown }).document;
  const prevCreateObjectURL = URL.createObjectURL;
  const prevRevokeObjectURL = URL.revokeObjectURL;

  const clickedLinks: Array<{ href: string; download: string }> = [];
  const revokedUrls: string[] = [];
  const scheduledTimeouts: Array<{ ms: number; fn: () => void }> = [];

  URL.createObjectURL = () => 'blob:http://localhost:3000/mock-story-id';
  URL.revokeObjectURL = (url: string) => {
    revokedUrls.push(url);
  };

  (globalThis as { window?: unknown }).window = {
    setTimeout: (fn: () => void, ms: number) => {
      scheduledTimeouts.push({ ms, fn });
      return scheduledTimeouts.length;
    },
  };

  const mockBody = {
    appendChild: () => undefined,
    removeChild: () => undefined,
  };

  (globalThis as { document?: unknown }).document = {
    body: mockBody,
    createElement: () => {
      const el = {
        href: '',
        download: '',
        rel: '',
        style: { display: '' },
        parentNode: mockBody,
        click: () => {
          clickedLinks.push({ href: el.href, download: el.download });
        },
      };
      return el;
    },
  };

  try {
    const result = await downloadTextFile('life_story_test_gen2.txt', 'Chronicle text');
    assert.equal(result.success, true);
    assert.equal(result.method, 'blob-download');
    assert.equal(clickedLinks.length, 1);
    assert.equal(clickedLinks[0].download, 'life_story_test_gen2.txt');
    // Must NOT revoke synchronously right after click (would cancel mobile/Safari downloads)
    assert.equal(revokedUrls.length, 0);
    assert.ok(scheduledTimeouts.some((t) => t.ms >= 10000));
    // Trigger deferred timers
    for (const t of scheduledTimeouts) t.fn();
    assert.deepEqual(revokedUrls, ['blob:http://localhost:3000/mock-story-id']);
  } finally {
    URL.createObjectURL = prevCreateObjectURL;
    URL.revokeObjectURL = prevRevokeObjectURL;
    (globalThis as { window?: unknown }).window = prevWindow;
    (globalThis as { document?: unknown }).document = prevDocument;
  }
});
