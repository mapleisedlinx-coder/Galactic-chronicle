import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export type DownloadTextFileMethod =
  | 'capacitor-documents'
  | 'capacitor-downloads'
  | 'capacitor-share'
  | 'blob-download'
  | 'data-uri-download'
  | 'webview-manual'
  | 'failed';

export interface DownloadTextFileResult {
  success: boolean;
  filename: string;
  method: DownloadTextFileMethod;
  locationHint: string;
  inIframe: boolean;
  dataUrl: string;
  savedUri?: string;
}

export interface ShareTextFileResult {
  shared: boolean;
  method: 'capacitor-share-file' | 'capacitor-share-text' | 'web-share-file' | 'web-share-text' | 'unavailable' | 'cancelled';
  message: string;
}

interface CapacitorFilesystemLike {
  writeFile?: (opts: {
    path: string;
    data: string;
    directory?: string;
    encoding?: string;
    recursive?: boolean;
  }) => Promise<{ uri?: string } | unknown>;
  getUri?: (opts: { path: string; directory?: string }) => Promise<{ uri: string }>;
}

interface CapacitorShareLike {
  share?: (opts: {
    title?: string;
    text?: string;
    url?: string;
    files?: string[];
    dialogTitle?: string;
  }) => Promise<unknown>;
}

interface CapacitorWindowLike {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    isPluginAvailable?: (name: string) => boolean;
    Plugins?: {
      Filesystem?: CapacitorFilesystemLike;
      Share?: CapacitorShareLike;
    };
  };
}

function getWindowCapacitor(): CapacitorWindowLike['Capacitor'] | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as CapacitorWindowLike).Capacitor;
}

export function isNativeCapacitorApp(): boolean {
  const winCap = getWindowCapacitor();
  if (winCap && typeof winCap.isNativePlatform === 'function') {
    try {
      return Boolean(winCap.isNativePlatform());
    } catch {
      return false;
    }
  }
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function resolveNativeFilesystem(): CapacitorFilesystemLike | null {
  if (!isNativeCapacitorApp()) return null;
  const winCap = getWindowCapacitor();
  if (winCap?.Plugins?.Filesystem?.writeFile) {
    return winCap.Plugins.Filesystem;
  }
  try {
    const pluginAvailable =
      typeof winCap?.isPluginAvailable === 'function'
        ? winCap.isPluginAvailable('Filesystem')
        : Capacitor.isPluginAvailable('Filesystem');
    if (pluginAvailable) {
      return {
        writeFile: (opts) =>
          Filesystem.writeFile({
            path: opts.path,
            data: opts.data,
            directory: (opts.directory as Directory | undefined) ?? Directory.Documents,
            encoding: (opts.encoding as Encoding | undefined) ?? Encoding.UTF8,
            recursive: opts.recursive ?? true,
          }),
        getUri: (opts) =>
          Filesystem.getUri({
            path: opts.path,
            directory: (opts.directory as Directory | undefined) ?? Directory.Cache,
          }),
      };
    }
  } catch {
    // Native Filesystem bridge unavailable (e.g., pre-rebuild OTA APK)
  }
  return null;
}

function resolveNativeShare(): CapacitorShareLike | null {
  if (!isNativeCapacitorApp()) return null;
  const winCap = getWindowCapacitor();
  if (winCap?.Plugins?.Share?.share) {
    return winCap.Plugins.Share;
  }
  try {
    const pluginAvailable =
      typeof winCap?.isPluginAvailable === 'function'
        ? winCap.isPluginAvailable('Share')
        : Capacitor.isPluginAvailable('Share');
    if (pluginAvailable) {
      return {
        share: (opts) => Share.share(opts),
      };
    }
  } catch {
    // Native Share bridge unavailable
  }
  return null;
}

export function buildLifeStoryFilename(characterName: string, generation: number): string {
  const safeName =
    String(characterName || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'wanderer';
  const gen = Number.isFinite(generation) && generation > 0 ? Math.floor(generation) : 1;
  return `life_story_${safeName}_gen${gen}.txt`;
}

export function isEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function buildTextDownloadDataUrl(
  content: string,
  mimeType = 'application/octet-stream'
): string {
  const baseMime = mimeType.split(';')[0]?.trim() || 'application/octet-stream';
  try {
    if (typeof TextEncoder !== 'undefined' && typeof btoa === 'function') {
      const bytes = new TextEncoder().encode(content);
      let binary = '';
      const chunkSize = 0x8000;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.subarray(i, i + chunkSize);
        binary += String.fromCharCode(...chunk);
      }
      return `data:${baseMime};base64,${btoa(binary)}`;
    }
  } catch {
    // Fallback to URI encoding below
  }
  return `data:${baseMime};charset=utf-8,${encodeURIComponent(content)}`;
}

export function isAndroidWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (!/Android/i.test(ua)) return false;
  return (
    /; wv\)/i.test(ua) ||
    (/Version\/[\d.]+/i.test(ua) && !/SamsungBrowser/i.test(ua))
  );
}

function triggerAnchorDownload(href: string, filename: string): boolean {
  if (typeof document === 'undefined') return false;
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    if (link.parentNode) {
      link.parentNode.removeChild(link);
    }
  }, 400);
  return true;
}

/**
 * Reliable clipboard copy that works on desktop browsers, mobile Chrome,
 * iframes, and Android Capacitor WebViews even when navigator.clipboard is restricted.
 */
export async function copyTextToClipboard(content: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(content);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }
  if (typeof document === 'undefined' || !document.body) return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = content;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, content.length);
    const copied = typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
    document.body.removeChild(textarea);
    return Boolean(copied);
  } catch {
    return false;
  }
}

/**
 * Saves a UTF-8 text file to the device cleanly across Android Capacitor APKs,
 * mobile browsers/PWAs, and desktop browsers.
 *
 * On Android 11-15 Capacitor APKs:
 * 1. Writes directly to Scoped-Storage-safe Documents/<filename> via @capacitor/filesystem.
 * 2. Falls back to legacy Download/<filename> on older Android APIs.
 * 3. Falls back to Cache/<filename> + native Android Share sheet so the player can drop
 *    the real .txt file into Downloads, Files, or Drive with one tap.
 * 4. If running inside an Android APK/WebView that does NOT have the native Filesystem
 *    plugin compiled in yet (e.g., an older APK updated via OTA), honestly reports
 *    'webview-manual' instead of pretending an ignored <a download> succeeded.
 */
export async function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8'
): Promise<DownloadTextFileResult> {
  const cleanFilename = filename.replace(/[\\/:*?"<>|]+/g, '_') || 'galactic_chronicle.txt';
  const inIframe = isEmbeddedIframe();
  const isJson = cleanFilename.toLowerCase().endsWith('.json') || mimeType.includes('json');
  const attachmentMime = isJson ? 'application/json' : 'application/octet-stream';
  const fallbackDataUrl = buildTextDownloadDataUrl(content, attachmentMime);

  const isNative = isNativeCapacitorApp();
  const nativeFs = resolveNativeFilesystem();
  const nativeShare = resolveNativeShare();

  // 1. Native Capacitor Android/iOS Filesystem (Scoped-Storage-safe Documents -> legacy Download -> Cache + Share)
  if (isNative && nativeFs?.writeFile) {
    // 1a. Android 11-15 Scoped-Storage-safe Documents directory
    try {
      const writeRes = (await nativeFs.writeFile({
        path: cleanFilename,
        data: content,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
        recursive: true,
      })) as { uri?: string } | undefined;

      let savedUri = writeRes?.uri;
      if (!savedUri && nativeFs.getUri) {
        try {
          const uriRes = await nativeFs.getUri({
            path: cleanFilename,
            directory: Directory.Documents,
          });
          savedUri = uriRes?.uri;
        } catch {
          // Optional URI lookup
        }
      }

      return {
        success: true,
        filename: cleanFilename,
        method: 'capacitor-documents',
        locationHint: `Saved to your device Documents folder as ${cleanFilename} (Files → Documents).`,
        inIframe,
        dataUrl: fallbackDataUrl,
        savedUri,
      };
    } catch {
      // 1b. Legacy Android 9-10 Download/ fallback
      try {
        const writeRes = (await nativeFs.writeFile({
          path: `Download/${cleanFilename}`,
          data: content,
          directory: Directory.ExternalStorage,
          encoding: Encoding.UTF8,
          recursive: true,
        })) as { uri?: string } | undefined;

        return {
          success: true,
          filename: cleanFilename,
          method: 'capacitor-downloads',
          locationHint: `Saved to Android Downloads/${cleanFilename}.`,
          inIframe,
          dataUrl: fallbackDataUrl,
          savedUri: writeRes?.uri,
        };
      } catch {
        // 1c. Guaranteed zero-permission Cache write + native Android Share sheet
        try {
          const cacheRes = (await nativeFs.writeFile({
            path: cleanFilename,
            data: content,
            directory: Directory.Cache,
            encoding: Encoding.UTF8,
            recursive: true,
          })) as { uri?: string } | undefined;

          let cacheUri = cacheRes?.uri;
          if (!cacheUri && nativeFs.getUri) {
            const uriRes = await nativeFs.getUri({
              path: cleanFilename,
              directory: Directory.Cache,
            });
            cacheUri = uriRes?.uri;
          }

          if (cacheUri && nativeShare?.share) {
            await nativeShare.share({
              title: cleanFilename,
              url: cacheUri,
              files: [cacheUri],
              dialogTitle: `Save or Share ${cleanFilename}`,
            });
            return {
              success: true,
              filename: cleanFilename,
              method: 'capacitor-share',
              locationHint: `Opened Android Share with ${cleanFilename} — choose Files, Downloads, or Drive to store it.`,
              inIframe,
              dataUrl: fallbackDataUrl,
              savedUri: cacheUri,
            };
          }
        } catch {
          // Fall through to honest native manual guidance
        }
      }
    }
  }

  // 2. Native Capacitor APK or Android WebView WITHOUT native Filesystem plugin compiled in:
  //    Android WebView silently ignores <a download> links — do NOT claim the file was saved!
  if (isNative || isAndroidWebView()) {
    return {
      success: false,
      filename: cleanFilename,
      method: 'webview-manual',
      locationHint: isNative
        ? 'Direct file saving activates after reinstalling the updated Android APK. Tap Share File or Copy Story below to save your chronicle right now.'
        : 'Android WebView blocks direct background downloads. Tap Share File or Copy Story below to save your full .txt chronicle.',
      inIframe,
      dataUrl: fallbackDataUrl,
    };
  }

  // 3. Standard Desktop / Mobile Browser / PWA: attachment Blob + <a download> with delayed revokeObjectURL
  try {
    const blob = new Blob([content], { type: attachmentMime });
    const url = URL.createObjectURL(blob);
    triggerAnchorDownload(url, cleanFilename);
    // Defer revoking so Chrome Android, Safari, and Firefox finish reading the blob into Downloads
    window.setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore revoke cleanup errors
      }
    }, 15000);

    return {
      success: true,
      filename: cleanFilename,
      method: 'blob-download',
      locationHint: inIframe
        ? `Download triggered (${cleanFilename}). If your preview frame blocks Downloads, use Share File or Copy Story below.`
        : `Saved ${cleanFilename} — check your device Downloads folder (or browser Downloads bar).`,
      inIframe,
      dataUrl: fallbackDataUrl,
    };
  } catch {
    try {
      triggerAnchorDownload(fallbackDataUrl, cleanFilename);
      return {
        success: true,
        filename: cleanFilename,
        method: 'data-uri-download',
        locationHint: inIframe
          ? `Download triggered (${cleanFilename}). If blocked here, tap Share File or Copy Story below.`
          : `Saved ${cleanFilename} — check your device Downloads folder.`,
        inIframe,
        dataUrl: fallbackDataUrl,
      };
    } catch {
      return {
        success: false,
        filename: cleanFilename,
        method: 'failed',
        locationHint: 'Automatic download was blocked here. Tap Share File or Copy Story below.',
        inIframe,
        dataUrl: fallbackDataUrl,
      };
    }
  }
}

export function canShareTextFile(): boolean {
  if (resolveNativeShare()?.share) return true;
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function shareTextFileDetailed(
  filename: string,
  content: string,
  title: string
): Promise<ShareTextFileResult> {
  const cleanFilename = filename.replace(/[\\/:*?"<>|]+/g, '_') || 'galactic_chronicle.txt';
  const nativeFs = resolveNativeFilesystem();
  const nativeShare = resolveNativeShare();

  // 1. Native Capacitor Share with real cached .txt file URI attached
  if (nativeShare?.share) {
    if (nativeFs?.writeFile) {
      try {
        const writeRes = (await nativeFs.writeFile({
          path: cleanFilename,
          data: content,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
          recursive: true,
        })) as { uri?: string } | undefined;

        let fileUri = writeRes?.uri;
        if (!fileUri && nativeFs.getUri) {
          const uriRes = await nativeFs.getUri({
            path: cleanFilename,
            directory: Directory.Cache,
          });
          fileUri = uriRes?.uri;
        }

        if (fileUri) {
          await nativeShare.share({
            title,
            url: fileUri,
            files: [fileUri],
            dialogTitle: `Save or Share ${cleanFilename}`,
          });
          return {
            shared: true,
            method: 'capacitor-share-file',
            message: `Shared ${cleanFilename} via Android — choose Files, Downloads, or Drive to store your story.`,
          };
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (/cancel/i.test(msg)) {
          return {
            shared: false,
            method: 'cancelled',
            message: 'Share sheet dismissed.',
          };
        }
        // Fall through to text share
      }
    }

    try {
      await nativeShare.share({
        title,
        text: content,
        dialogTitle: `Share ${cleanFilename}`,
      });
      return {
        shared: true,
        method: 'capacitor-share-text',
        message: `Shared full story text (${cleanFilename}) via Android.`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/cancel/i.test(msg)) {
        return {
          shared: false,
          method: 'cancelled',
          message: 'Share sheet dismissed.',
        };
      }
    }
  }

  // 2. Web Share API (Mobile Chrome, Safari, PWA, modern Android WebView)
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      if (typeof File !== 'undefined' && typeof navigator.canShare === 'function') {
        const file = new File([content], cleanFilename, { type: 'text/plain;charset=utf-8' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ title, files: [file] });
          return {
            shared: true,
            method: 'web-share-file',
            message: `Shared ${cleanFilename} — pick Files, Downloads, or Drive to save.`,
          };
        }
      }
      await navigator.share({ title, text: content });
      return {
        shared: true,
        method: 'web-share-text',
        message: `Shared full chronicle text (${cleanFilename}).`,
      };
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'AbortError') {
        return {
          shared: false,
          method: 'cancelled',
          message: 'Share dialog closed.',
        };
      }
    }
  }

  return {
    shared: false,
    method: 'unavailable',
    message: 'System Share is not available in this browser — use Save .txt or Copy Story.',
  };
}

export async function shareTextFile(
  filename: string,
  content: string,
  title: string
): Promise<boolean> {
  const result = await shareTextFileDetailed(filename, content, title);
  return result.shared;
}
