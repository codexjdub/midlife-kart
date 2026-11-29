import { APP_VERSION } from '../data/version';

const DB_NAME = 'midlife_kart_studio_cache';
const STORE_NAME = 'previews';
const DB_VERSION = 1;

interface CacheEntry {
  key: string;
  version: string;
  dataUrl: string;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;
const memoryCache = new Map<string, string>();

function openDB(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') {
    dbPromise = Promise.resolve(null);
    return dbPromise;
  }

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

function makeKey(kind: 'bust' | 'kart' | 'track', id: string): string {
  return `${APP_VERSION}:${kind}:${id}`;
}

export async function getCachedPreview(
  kind: 'bust' | 'kart' | 'track',
  id: string,
): Promise<string | null> {
  const key = makeKey(kind, id);
  const mem = memoryCache.get(key);
  if (mem) return mem;

  const db = await openDB();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const entry = req.result as CacheEntry | undefined;
        if (entry && entry.version === APP_VERSION && entry.dataUrl) {
          memoryCache.set(key, entry.dataUrl);
          resolve(entry.dataUrl);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function setCachedPreview(
  kind: 'bust' | 'kart' | 'track',
  id: string,
  dataUrl: string,
): Promise<void> {
  const key = makeKey(kind, id);
  memoryCache.set(key, dataUrl);

  const db = await openDB();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const entry: CacheEntry = { key, version: APP_VERSION, dataUrl };
      store.put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
