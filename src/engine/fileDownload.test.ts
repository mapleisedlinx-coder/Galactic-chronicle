import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLifeStoryFilename,
  buildTextDownloadDataUrl,
  downloadTextFile,
  isEmbeddedIframe,
} from './fileDownload';

test('buildLifeStoryFilename sanitizes character names and generation cleanly', () => {
  assert.equal(buildLifeStoryFilename('Cassian Drell', 1), 'life_story_cassian_drell_gen1.txt');
  assert.equal(buildLifeStoryFilename('  "Darth-Kaelen"!! ', 3), 'life_story_darth_kaelen_gen3.txt');
  assert.equal(buildLifeStoryFilename('***', 0), 'life_story_wanderer_gen1.txt');
});

test('buildTextDownloadDataUrl produces UTF-8 safe base64 attachment data URL', () => {
  const sample = 'A long time ago — in a galaxy far, far away…';
  const url = buildTextDownloadDataUrl(sample);
  assert.ok(url.startsWith('data:application/octet-stream;base64,'));
  const encoded = url.replace('data:application/octet-stream;base64,', '');
  const decoded = Buffer.from(encoded, 'base64').toString('utf8');
  assert.equal(decoded, sample);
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
    assert.ok(result.dataUrl.startsWith('data:application/octet-stream;base64,'));
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});

test('downloadTextFile triggers octet-stream blob download without rel=noopener and defers revokeObjectURL', async () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevDocument = (globalThis as { document?: unknown }).document;
  const prevCreateObjectURL = URL.createObjectURL;
  const prevRevokeObjectURL = URL.revokeObjectURL;

  const clickedLinks: Array<{ href: string; download: string; rel: string }> = [];
  const revokedUrls: string[] = [];
  const blobTypes: string[] = [];
  const scheduledTimeouts: Array<{ ms: number; fn: () => void }> = [];

  URL.createObjectURL = (blob: Blob) => {
    blobTypes.push(blob.type);
    return 'blob:http://localhost:3000/mock-story-id';
  };
  URL.revokeObjectURL = (url: string) => {
    revokedUrls.push(url);
  };

  const mockWin = {
    setTimeout: (fn: () => void, ms: number) => {
      scheduledTimeouts.push({ ms, fn });
      return scheduledTimeouts.length;
    },
  } as Record<string, unknown>;
  mockWin.self = mockWin;
  mockWin.top = mockWin;
  (globalThis as { window?: unknown }).window = mockWin;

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
          clickedLinks.push({ href: el.href, download: el.download, rel: el.rel });
        },
      };
      return el;
    },
  };

  try {
    assert.equal(isEmbeddedIframe(), false);
    const result = await downloadTextFile('life_story_test_gen2.txt', 'Chronicle text');
    assert.equal(result.success, true);
    assert.equal(result.method, 'blob-download');
    assert.equal(result.inIframe, false);
    assert.equal(blobTypes[0], 'application/octet-stream');
    assert.equal(clickedLinks.length, 1);
    assert.equal(clickedLinks[0].download, 'life_story_test_gen2.txt');
    assert.equal(clickedLinks[0].rel, '');
    // Must NOT revoke synchronously right after click (would cancel mobile/Safari downloads)
    assert.equal(revokedUrls.length, 0);
    assert.ok(scheduledTimeouts.some((t) => t.ms >= 10000));
    for (const t of scheduledTimeouts) t.fn();
    assert.deepEqual(revokedUrls, ['blob:http://localhost:3000/mock-story-id']);
  } finally {
    URL.createObjectURL = prevCreateObjectURL;
    URL.revokeObjectURL = prevRevokeObjectURL;
    (globalThis as { window?: unknown }).window = prevWindow;
    (globalThis as { document?: unknown }).document = prevDocument;
  }
});

test('downloadTextFile flags embedded iframes and includes fallback guidance + dataUrl', async () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevDocument = (globalThis as { document?: unknown }).document;
  const prevCreateObjectURL = URL.createObjectURL;

  URL.createObjectURL = () => 'blob:http://localhost:3000/iframe-story';
  const mockTop = {};
  const mockWin = {
    top: mockTop,
    setTimeout: () => 1,
  } as Record<string, unknown>;
  mockWin.self = mockWin;
  (globalThis as { window?: unknown }).window = mockWin;

  const mockBody = { appendChild: () => undefined, removeChild: () => undefined };
  (globalThis as { document?: unknown }).document = {
    body: mockBody,
    createElement: () => ({
      href: '',
      download: '',
      rel: '',
      style: { display: '' },
      parentNode: mockBody,
      click: () => undefined,
    }),
  };

  try {
    assert.equal(isEmbeddedIframe(), true);
    const result = await downloadTextFile('life_story_iframe_gen1.txt', 'Story inside iframe');
    assert.equal(result.inIframe, true);
    assert.match(result.locationHint, /Save in New Tab/);
    assert.ok(result.dataUrl.startsWith('data:application/octet-stream;base64,'));
  } finally {
    URL.createObjectURL = prevCreateObjectURL;
    (globalThis as { window?: unknown }).window = prevWindow;
    (globalThis as { document?: unknown }).document = prevDocument;
  }
});
