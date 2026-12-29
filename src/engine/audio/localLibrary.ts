/** Audio the user has imported on this device. IndexedDB stores the original
 * Blob, never an object URL or a network URL. No external service is used. */
export interface StoredLocalMusicTrack {
  id: string;
  name: string;
  signature: string;
  file: Blob;
}

const STORE = 'tracks';
let database: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  return database ??= new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('Local storage unavailable')); return; }
    const request = indexedDB.open('galactic_chronicle_soundtrack_library', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Cannot open soundtrack library'));
    request.onblocked = () => reject(new Error('Soundtrack library is busy'));
  });
}

export async function loadStoredLocalMusic(): Promise<StoredLocalMusicTrack[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function write(operation: (store: IDBObjectStore) => void): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('Soundtrack storage transaction failed'));
    tx.onerror = () => reject(tx.error ?? new Error('Soundtrack storage failed'));
    operation(tx.objectStore(STORE));
  });
}

export function saveStoredLocalMusic(track: StoredLocalMusicTrack): Promise<void> {
  return write(store => { store.put(track); });
}

export function deleteStoredLocalMusic(id: string): Promise<void> {
  return write(store => { store.delete(id); });
}
