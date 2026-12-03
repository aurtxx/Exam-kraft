const DB_NAME = 'exam-kraft-cbt-cache';
const DB_VERSION = 1;
const STORE_NAME = 'exam_cache';
const PBKDF2_ITERATIONS = 100_000;

interface EncryptedEnvelope {
  v: 1;
  salt: string;
  iv: string;
  ct: string;
}

interface LockRecord {
  locked: boolean;
  updatedAt: number;
  proof: string;
}

const memoryFallbackStore = new Map<string, unknown>();

function getSubtleCrypto(): SubtleCrypto {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    return globalThis.crypto.subtle;
  }
  throw new Error('Web Crypto API (crypto.subtle) is not available');
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(
  secret: string,
  salt: Uint8Array,
  usage: KeyUsage[]
): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(secret),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    usage
  );
}

/**
 * Encrypts a JSON-serializable payload with AES-GCM using a PBKDF2/SHA-256 derived key.
 */
export async function encryptPayload(data: unknown, secret: string): Promise<string> {
  const subtle = getSubtleCrypto();
  const encoder = new TextEncoder();
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(secret, salt, ['encrypt']);
  const plaintext = encoder.encode(JSON.stringify(data));
  const cipherBuffer = await subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    plaintext
  );
  const envelope: EncryptedEnvelope = {
    v: 1,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ct: toBase64(new Uint8Array(cipherBuffer)),
  };
  return JSON.stringify(envelope);
}

/**
 * Decrypts an AES-GCM envelope produced by `encryptPayload`.
 */
export async function decryptPayload<T>(ciphertext: string, secret: string): Promise<T> {
  const subtle = getSubtleCrypto();
  const envelope = JSON.parse(ciphertext) as EncryptedEnvelope;
  if (!envelope || envelope.v !== 1 || !envelope.salt || !envelope.iv || !envelope.ct) {
    throw new Error('Invalid encrypted payload envelope');
  }
  const salt = fromBase64(envelope.salt);
  const iv = fromBase64(envelope.iv);
  const ct = fromBase64(envelope.ct);
  const key = await deriveAesKey(secret, salt, ['decrypt']);
  const plainBuffer = await subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ct as BufferSource
  );
  const decoder = new TextDecoder();
  return JSON.parse(decoder.decode(plainBuffer)) as T;
}

function isIndexedDBAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openCacheDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  if (!isIndexedDBAvailable()) {
    memoryFallbackStore.set(key, value);
    return;
  }
  try {
    const db = await openCacheDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('IndexedDB write failed'));
      };
    });
  } catch {
    memoryFallbackStore.set(key, value);
  }
}

async function idbGet<T>(key: string): Promise<T | null> {
  if (!isIndexedDBAvailable()) {
    return (memoryFallbackStore.get(key) as T | undefined) ?? null;
  }
  try {
    const db = await openCacheDB();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as T | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('IndexedDB read failed'));
      };
    });
  } catch {
    return (memoryFallbackStore.get(key) as T | undefined) ?? null;
  }
}

async function idbDelete(key: string): Promise<void> {
  memoryFallbackStore.delete(key);
  if (!isIndexedDBAvailable()) {
    return;
  }
  try {
    const db = await openCacheDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('IndexedDB delete failed'));
      };
    });
  } catch {
    // Fallback already deleted from memoryFallbackStore
  }
}

const progressKey = (attemptId: string) => `progress:${attemptId}`;
const examKey = (attemptId: string) => `exam:${attemptId}`;
const lockKey = (attemptId: string) => `lock:${attemptId}`;
export const getAssetCacheName = (attemptId: string) => `exam-kraft-assets-${attemptId}`;

export const ExamCryptoCache = {
  async saveEncryptedProgress(attemptId: string, data: unknown, secret: string): Promise<void> {
    const ciphertext = await encryptPayload(data, secret);
    await idbSet(progressKey(attemptId), ciphertext);
  },

  async loadEncryptedProgress<T>(attemptId: string, secret: string): Promise<T | null> {
    const ciphertext = await idbGet<string>(progressKey(attemptId));
    if (!ciphertext) return null;
    try {
      return await decryptPayload<T>(ciphertext, secret);
    } catch {
      return null;
    }
  },

  async cachePreloadedExam(attemptId: string, examPayload: unknown, secret: string): Promise<void> {
    const ciphertext = await encryptPayload(examPayload, secret);
    await idbSet(examKey(attemptId), ciphertext);
  },

  async loadPreloadedExam<T>(attemptId: string, secret: string): Promise<T | null> {
    const ciphertext = await idbGet<string>(examKey(attemptId));
    if (!ciphertext) return null;
    try {
      return await decryptPayload<T>(ciphertext, secret);
    } catch {
      return null;
    }
  },

  async setUploadPendingLock(attemptId: string, pending: boolean, secret: string): Promise<void> {
    if (!pending) {
      await idbDelete(lockKey(attemptId));
      return;
    }
    const proof = await encryptPayload({ attemptId, locked: true }, secret);
    const record: LockRecord = {
      locked: true,
      updatedAt: Date.now(),
      proof,
    };
    await idbSet(lockKey(attemptId), record);
  },

  async isUploadPendingLocked(attemptId: string, secret?: string): Promise<boolean> {
    const record = await idbGet<LockRecord>(lockKey(attemptId));
    if (!record || record.locked !== true) {
      return false;
    }
    if (typeof record.proof !== 'string' || record.proof.length === 0) {
      return false;
    }
    if (secret !== undefined) {
      try {
        const payload = await decryptPayload<{ locked: boolean }>(record.proof, secret);
        return Boolean(record.locked && payload?.locked);
      } catch {
        return false;
      }
    }
    return true;
  },

  async purgeExamCache(attemptId: string): Promise<void> {
    await Promise.all([
      idbDelete(progressKey(attemptId)),
      idbDelete(examKey(attemptId)),
      idbDelete(lockKey(attemptId)),
    ]);

    if (typeof caches !== 'undefined') {
      try {
        await caches.delete(getAssetCacheName(attemptId));
      } catch {
        // Best-effort Cache Storage cleanup
      }
    }
  },
};

export default ExamCryptoCache;
