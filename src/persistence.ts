import type { BrandProfile, ClientProfile, Proposal, SavedProposal, ServicePreset } from './domain';

export type AppState = {
  proposal: Proposal;
  history: SavedProposal[];
  clients: ClientProfile[];
  services: ServicePreset[];
  brand: BrandProfile;
  usedNumbers: string[];
};

export type StorageFailureReason = 'unavailable' | 'quota' | 'conflict' | 'serialization' | 'corrupt';
export type CommitResult =
  | { ok: true; revision: number; durable: boolean }
  | { ok: false; reason: StorageFailureReason; message?: string };

export type LegacyReadResult<T> = {
  state: T;
  warnings: string[];
  blocked: boolean;
  raw: Record<string, string | null>;
};

export type RepositoryLoadResult<T> = LegacyReadResult<T> & {
  revision: number;
  source: 'indexeddb' | 'legacy' | 'memory';
  migrated: boolean;
};

export type AppRepository<T> = {
  load(legacyReader: () => LegacyReadResult<T>): Promise<RepositoryLoadResult<T>>;
  commit(state: T, expectedRevision: number): Promise<CommitResult>;
  subscribe(callback: () => void): () => void;
};

export type RepositoryOptions<T> = {
  validate?: (state: T) => boolean;
  normalize?: (state: T) => T;
};

export const APP_DB_NAME = 'clariume-proposta-clara';
export const APP_DB_VERSION = 1;
export const APP_STORE_NAME = 'snapshots';
export const APP_STATE_KEY = 'app-state';

type StoredRecord<T> = { key: string; schemaVersion: number; revision: number; state: T };

function hasIndexedDb(): boolean { return typeof indexedDB !== 'undefined'; }
function hasBroadcastChannel(): boolean { return typeof BroadcastChannel !== 'undefined'; }

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionComplete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB transaction failed'));
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
  });
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(APP_DB_NAME, APP_DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(APP_STORE_NAME)) database.createObjectStore(APP_STORE_NAME, { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB unavailable'));
    request.onblocked = () => reject(new Error('IndexedDB blocked by another tab'));
  });
}

function serializeState<T>(state: T): T {
  try { return JSON.parse(JSON.stringify(state)) as T; } catch { throw new Error('state serialization failed'); }
}

function messageForFailure(reason: StorageFailureReason): string {
  switch (reason) {
    case 'conflict': return 'Outra aba alterou os dados. Recarregue para evitar sobrescrever informações.';
    case 'quota': return 'O armazenamento do navegador está cheio. Exporte um backup antes de continuar.';
    case 'corrupt': return 'Os dados persistidos não passaram na validação. Eles não foram sobrescritos.';
    case 'serialization': return 'Não foi possível preparar os dados para gravação. Exporte o conteúdo em memória.';
    default: return 'O armazenamento não está disponível. Seus dados continuam em memória; exporte um backup antes de fechar.';
  }
}

function createMemoryRepository<T>(initial: T, options: RepositoryOptions<T>): AppRepository<T> {
  let record: StoredRecord<T> | null = null;
  const listeners = new Set<() => void>();
  return {
    async load(legacyReader) {
      if (record) return { state: serializeState(record.state), warnings: [messageForFailure('unavailable')], blocked: false, raw: {}, revision: record.revision, source: 'memory', migrated: false };
      const legacy = legacyReader();
      const state = options.normalize ? options.normalize(legacy.state) : legacy.state;
      record = { key: APP_STATE_KEY, schemaVersion: 1, revision: 0, state: serializeState(state) };
      return { ...legacy, state, revision: 0, source: 'memory', migrated: false, blocked: legacy.blocked, warnings: [...legacy.warnings, messageForFailure('unavailable')] };
    },
    async commit(state, expectedRevision) {
      if (!record && expectedRevision === 0) record = { key: APP_STATE_KEY, schemaVersion: 1, revision: 0, state: serializeState(initial) };
      if (!record || record.revision !== expectedRevision) return { ok: false, reason: 'conflict', message: messageForFailure('conflict') };
      if (options.validate && !options.validate(state)) return { ok: false, reason: 'corrupt', message: messageForFailure('corrupt') };
      try { record = { key: APP_STATE_KEY, schemaVersion: 1, revision: expectedRevision + 1, state: serializeState(state) }; }
      catch { return { ok: false, reason: 'serialization', message: messageForFailure('serialization') }; }
      listeners.forEach((listener) => listener());
      return { ok: true, revision: record.revision, durable: false };
    },
    subscribe(callback) { listeners.add(callback); return () => listeners.delete(callback); },
  };
}

function createIndexedDbRepository<T>(fallback: T, options: RepositoryOptions<T>): AppRepository<T> {
  const channel = hasBroadcastChannel() ? new BroadcastChannel(`${APP_DB_NAME}:changes`) : null;
  const listeners = new Set<() => void>();
  if (channel) channel.onmessage = () => listeners.forEach((listener) => listener());

  return {
    async load(legacyReader) {
      let database: IDBDatabase;
      try { database = await openDatabase(); }
      catch {
        const legacy = legacyReader();
        return { ...legacy, state: legacy.state ?? fallback, revision: 0, source: 'memory', migrated: false, blocked: legacy.blocked, warnings: [...legacy.warnings, messageForFailure('unavailable')] };
      }
      try {
        const transaction = database.transaction(APP_STORE_NAME, 'readonly');
        const record = await requestResult(transaction.objectStore(APP_STORE_NAME).get(APP_STATE_KEY)) as StoredRecord<T> | undefined;
        await transactionComplete(transaction);
        if (record) {
          const normalized = options.normalize ? options.normalize(record.state) : record.state;
          if (options.validate && !options.validate(normalized)) return { state: serializeState(fallback), warnings: [messageForFailure('corrupt')], blocked: true, raw: { 'indexeddb-state': safeRaw(record.state) }, revision: record.revision, source: 'indexeddb', migrated: false };
          return { state: serializeState(normalized), warnings: [], blocked: false, raw: {} as Record<string, string | null>, revision: record.revision, source: 'indexeddb', migrated: false };
        }

        const legacy = legacyReader();
        if (legacy.blocked) return { ...legacy, revision: 0, source: 'legacy', migrated: false };
        const migration = await this.commit(legacy.state, 0);
        if (!migration.ok) return { ...legacy, revision: 0, source: 'legacy', migrated: false, blocked: true, warnings: [...legacy.warnings, migration.message ?? messageForFailure(migration.reason)] };
        return { ...legacy, revision: migration.revision, source: 'legacy', migrated: true };
      } catch {
        const legacy = legacyReader();
        return { ...legacy, revision: 0, source: 'legacy', migrated: false, blocked: true, warnings: [...legacy.warnings, messageForFailure('unavailable')] };
      } finally { database.close(); }
    },
    async commit(state, expectedRevision) {
      let database: IDBDatabase;
      try { database = await openDatabase(); } catch { return { ok: false, reason: 'unavailable', message: messageForFailure('unavailable') }; }
      try {
        const transaction = database.transaction(APP_STORE_NAME, 'readwrite');
        const store = transaction.objectStore(APP_STORE_NAME);
        const current = await requestResult(store.get(APP_STATE_KEY)) as StoredRecord<T> | undefined;
        const currentRevision = current?.revision ?? 0;
        if (currentRevision !== expectedRevision) {
          transaction.abort();
          return { ok: false, reason: 'conflict', message: messageForFailure('conflict') };
        }
        const serialized = serializeState(state);
        const nextRevision = expectedRevision + 1;
        store.put({ key: APP_STATE_KEY, schemaVersion: 1, revision: nextRevision, state: serialized } satisfies StoredRecord<T>);
        await transactionComplete(transaction);
        channel?.postMessage({ revision: nextRevision });
        return { ok: true, revision: nextRevision, durable: true };
      } catch (error) {
        const name = error instanceof DOMException ? error.name : '';
        const reason: StorageFailureReason = name === 'QuotaExceededError' ? 'quota' : name === 'DataCloneError' ? 'serialization' : 'unavailable';
        return { ok: false, reason, message: messageForFailure(reason) };
      } finally { database.close(); }
    },
    subscribe(callback) { listeners.add(callback); return () => listeners.delete(callback); },
  };
}

function safeRaw(value: unknown): string {
  try { return JSON.stringify(value); } catch { return '[estado IndexedDB não serializável]'; }
}

export function createAppRepository<T>(fallback: T, options: RepositoryOptions<T> = {}): AppRepository<T> { return hasIndexedDb() ? createIndexedDbRepository(fallback, options) : createMemoryRepository(fallback, options); }
export function storageErrorMessage(reason: StorageFailureReason): string { return messageForFailure(reason); }

// Read-only compatibility helpers used only by the one-time localStorage migration and tests.
export type StorageReadStatus = 'missing' | 'ok' | 'invalid' | 'unavailable';
export type StorageReadResult<T> = { value: T; status: StorageReadStatus; raw: string | null };

function getLegacyStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
    if (typeof globalThis.localStorage !== 'undefined') return globalThis.localStorage;
    return null;
  } catch { return null; }
}

export function readStored<T>(key: string, fallback: T): StorageReadResult<T> {
  const storage = getLegacyStorage();
  if (!storage) return { value: fallback, status: 'unavailable', raw: null };
  try {
    const raw = storage.getItem(key);
    if (raw === null) return { value: fallback, status: 'missing', raw };
    try { return { value: JSON.parse(raw) as T, status: 'ok', raw }; } catch { return { value: fallback, status: 'invalid', raw }; }
  } catch { return { value: fallback, status: 'unavailable', raw: null }; }
}

export function watchStorageChanges(keys: string[], callback: (key: string) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const keySet = new Set(keys);
  const handler = (event: StorageEvent) => { if (event.storageArea === window.localStorage && event.key && keySet.has(event.key)) callback(event.key); };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}
