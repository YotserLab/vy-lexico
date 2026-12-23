/**
 * Repositório persistente de áudios MP3 sintetizados em IndexedDB.
 * Permite reprodução instantânea (~0 ms) e 100% offline para palavras já ouvidas,
 * evitando novas chamadas ao Edge TTS / Cloudflare Worker.
 */

export interface AudioCacheStats {
  readonly count: number;
  readonly totalBytes: number;
}

interface StoredAudioEntry {
  readonly key: string;
  readonly audio: ArrayBuffer;
  readonly byteLength: number;
  readonly lastUsedAt: number;
}

export interface ITtsAudioCacheStore {
  get(key: string): Promise<ArrayBuffer | null>;
  put(key: string, audio: ArrayBuffer): Promise<void>;
  clear(): Promise<void>;
  getStats(): Promise<AudioCacheStats>;
}

const DB_NAME = 'lexico-tts-audio-cache-v1';
const STORE_NAME = 'audio_clips';
const DB_VERSION = 1;
const MAX_CACHED_CLIPS = 3000;

class IndexedDbTtsAudioCacheStore implements ITtsAudioCacheStore {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private memoryFallback = new Map<string, ArrayBuffer>();

  private get isIndexedDbAvailable(): boolean {
    return typeof window !== 'undefined' && 'indexedDB' in window;
  }

  private openDb(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      const pending = new Promise<IDBDatabase>((resolve, reject) => {
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
            store.createIndex('by_last_used', 'lastUsedAt', { unique: false });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () =>
          reject(request.error ?? new Error('Falha ao abrir cache de áudio IndexedDB.'));
      });
      // AUD-R01: falha na abertura libera nova tentativa em vez de travar o cache para sempre
      pending.catch(() => {
        if (this.dbPromise === pending) this.dbPromise = null;
      });
      this.dbPromise = pending;
    }
    return this.dbPromise;
  }

  public async get(key: string): Promise<ArrayBuffer | null> {
    const memHit = this.memoryFallback.get(key);
    if (memHit) return memHit;

    if (!this.isIndexedDbAvailable) return null;

    try {
      const db = await this.openDb();
      const entry = await new Promise<StoredAudioEntry | undefined>(
        (resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.get(key);
          req.onsuccess = () => resolve(req.result as StoredAudioEntry | undefined);
          req.onerror = () => reject(req.error);
        },
      );

      if (!entry || !(entry.audio instanceof ArrayBuffer)) {
        return null;
      }

      // Atualiza timestamp de último acesso em segundo plano (LRU)
      void this.touch(db, entry);
      this.memoryFallback.set(key, entry.audio);
      return entry.audio;
    } catch {
      return null;
    }
  }

  private async touch(db: IDBDatabase, entry: StoredAudioEntry): Promise<void> {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({
        ...entry,
        lastUsedAt: Date.now(),
      });
    } catch {
      // noop
    }
  }

  public async put(key: string, audio: ArrayBuffer): Promise<void> {
    if (audio.byteLength === 0) return;
    const copy = audio.slice(0);
    this.memoryFallback.set(key, copy);

    if (!this.isIndexedDbAvailable) return;

    try {
      const db = await this.openDb();
      const entry: StoredAudioEntry = {
        key,
        audio: copy,
        byteLength: copy.byteLength,
        lastUsedAt: Date.now(),
      };

      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(entry);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });

      void this.pruneIfNeeded(db);
    } catch {
      // Se cota de armazenamento estiver cheia, mantém fallback em memória
    }
  }

  // AUD-R02: cache LRU limitado a 3000 clipes por último acesso
  private async pruneIfNeeded(db: IDBDatabase): Promise<void> {
    try {
      const count = await new Promise<number>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).count();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });

      if (count <= MAX_CACHED_CLIPS) return;
      const toRemove = count - MAX_CACHED_CLIPS;

      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const index = tx.objectStore(STORE_NAME).index('by_last_used');
        const cursorReq = index.openCursor();
        let removed = 0;

        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (!cursor || removed >= toRemove) return;
          cursor.delete();
          removed += 1;
          cursor.continue();
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // noop
    }
  }

  // AUD-R11: limpeza esvazia IndexedDB e memória sem afetar progresso
  public async clear(): Promise<void> {
    this.memoryFallback.clear();
    if (!this.isIndexedDbAvailable) return;

    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // noop
    }
  }

  public async getStats(): Promise<AudioCacheStats> {
    if (!this.isIndexedDbAvailable) {
      let totalBytes = 0;
      for (const buf of this.memoryFallback.values()) {
        totalBytes += buf.byteLength;
      }
      return { count: this.memoryFallback.size, totalBytes };
    }

    try {
      const db = await this.openDb();
      return await new Promise<AudioCacheStats>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.openCursor();
        let count = 0;
        let totalBytes = 0;

        req.onsuccess = () => {
          const cursor = req.result;
          if (!cursor) {
            resolve({ count, totalBytes });
            return;
          }
          const value = cursor.value as StoredAudioEntry;
          count += 1;
          totalBytes += value.byteLength ?? value.audio?.byteLength ?? 0;
          cursor.continue();
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return { count: 0, totalBytes: 0 };
    }
  }
}

export const ttsAudioCacheStore: ITtsAudioCacheStore =
  new IndexedDbTtsAudioCacheStore();
