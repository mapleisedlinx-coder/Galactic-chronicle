import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Exercise the production loader against the same JSON files served by the game.
// Leave caching to the loader so tests can observe every fetch it requests.
export function createLocalFileFetcher(recordCalls?: string[]) {
  return async (url: string): Promise<unknown> => {
    recordCalls?.push(url);
    const relative = url.replace(/^(?:\.\/|\/)+/, '');
    return JSON.parse(await readFile(path.resolve('public', relative), 'utf8'));
  };
}
