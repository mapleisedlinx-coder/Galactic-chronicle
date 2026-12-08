export interface DownloadTextFileResult {
  success: boolean;
  filename: string;
  method: 'capacitor-downloads' | 'blob-download' | 'data-uri-download' | 'failed';
  locationHint: string;
}

interface CapacitorFilesystemLike {
  writeFile?: (opts: {
    path: string;
    data: string;
    directory?: string;
    encoding?: string;
    recursive?: boolean;
  }) => Promise<unknown>;
}

interface CapacitorWindowLike {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      Filesystem?: CapacitorFilesystemLike;
    };
  };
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

function isAndroidWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Android/i.test(ua) && /; wv\)/i.test(ua);
}

function triggerAnchorDownload(href: string, filename: string): boolean {
  if (typeof document === 'undefined') return false;
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    if (link.parentNode) {
      link.parentNode.removeChild(link);
    }
  }, 250);
  return true;
}

/**
 * Triggers a direct file download into the device's Downloads folder.
 * Uses Capacitor Filesystem -> Download/ on native Android builds when present,
 * data URI fallback for Android WebViews that cannot fetch blob: URLs,
 * and standard Blob + <a download> with delayed revokeObjectURL for desktop & mobile browsers.
 */
export async function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8'
): Promise<DownloadTextFileResult> {
  const cleanFilename = filename.replace(/[\\/:*?"<>|]+/g, '_') || 'galactic_chronicle.txt';

  // 1. Native Capacitor Android/iOS bridge if Filesystem plugin is installed in shell
  if (typeof window !== 'undefined') {
    const cap = (window as unknown as CapacitorWindowLike).Capacitor;
    const fsPlugin = cap?.Plugins?.Filesystem;
    if (cap?.isNativePlatform?.() && fsPlugin?.writeFile) {
      try {
        await fsPlugin.writeFile({
          path: `Download/${cleanFilename}`,
          data: content,
          directory: 'EXTERNAL_STORAGE',
          encoding: 'utf8',
          recursive: true,
        });
        return {
          success: true,
          filename: cleanFilename,
          method: 'capacitor-downloads',
          locationHint: `Saved to Android Downloads/${cleanFilename}.`,
        };
      } catch {
        try {
          await fsPlugin.writeFile({
            path: cleanFilename,
            data: content,
            directory: 'DOCUMENTS',
            encoding: 'utf8',
            recursive: true,
          });
          return {
            success: true,
            filename: cleanFilename,
            method: 'capacitor-downloads',
            locationHint: `Saved to Documents/${cleanFilename}.`,
          };
        } catch {
          // Fall through to browser download
        }
      }
    }
  }

  // 2. Android WebView (without Capacitor Filesystem): data URI avoids DownloadManager blob: failure
  if (isAndroidWebView()) {
    try {
      const baseMime = mimeType.split(';')[0] || 'text/plain';
      const dataUrl = `data:${baseMime};charset=utf-8,${encodeURIComponent(content)}`;
      triggerAnchorDownload(dataUrl, cleanFilename);
      return {
        success: true,
        filename: cleanFilename,
        method: 'data-uri-download',
        locationHint: `Saved as ${cleanFilename} in your device's Downloads folder (Files → Downloads).`,
      };
    } catch {
      // Fall through to Blob download
    }
  }

  // 3. Standard Desktop / Mobile Browser / PWA: Blob + <a download> with delayed revokeObjectURL
  try {
    const blob = new Blob([content], { type: mimeType });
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
      locationHint: `Saved as ${cleanFilename} in your device's Downloads folder.`,
    };
  } catch {
    try {
      const baseMime = mimeType.split(';')[0] || 'text/plain';
      const dataUrl = `data:${baseMime};charset=utf-8,${encodeURIComponent(content)}`;
      triggerAnchorDownload(dataUrl, cleanFilename);
      return {
        success: true,
        filename: cleanFilename,
        method: 'data-uri-download',
        locationHint: `Saved as ${cleanFilename} in your device's Downloads folder.`,
      };
    } catch {
      return {
        success: false,
        filename: cleanFilename,
        method: 'failed',
        locationHint: 'Your browser blocked automatic file downloads. Use Copy Life Story (.txt) instead.',
      };
    }
  }
}

export function canShareTextFile(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function shareTextFile(
  filename: string,
  content: string,
  title: string
): Promise<boolean> {
  if (!canShareTextFile()) return false;
  try {
    if (typeof File !== 'undefined' && typeof navigator.canShare === 'function') {
      const file = new File([content], filename, { type: 'text/plain;charset=utf-8' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ title, files: [file] });
        return true;
      }
    }
    await navigator.share({ title, text: content });
    return true;
  } catch {
    return false;
  }
}
