/** Serializes concurrent tab Applies before announcing the committed revision. */
import Log from '@libs/Log';

import type {AppliedSearchCommit, AppliedSearchQuery} from './types';

const DATABASE_NAME = 'ExpensifyAppliedSearch';
const STORE_NAME = 'queries';
const CHANNEL_NAME = 'ExpensifyAppliedSearchChanged';
const RESET_MESSAGE = 'reset';
let database: Promise<IDBDatabase> | undefined;

function parseCommit(value: unknown): AppliedSearchCommit | undefined {
    if (value === undefined) {
        return undefined;
    }
    if (
        value &&
        typeof value === 'object' &&
        'scope' in value &&
        typeof value.scope === 'string' &&
        'q' in value &&
        typeof value.q === 'string' &&
        'revision' in value &&
        typeof value.revision === 'number' &&
        Number.isSafeInteger(value.revision) &&
        value.revision > 0 &&
        (!('rawQuery' in value) || value.rawQuery === undefined || typeof value.rawQuery === 'string') &&
        (!('searchKey' in value) || value.searchKey === undefined || typeof value.searchKey === 'string') &&
        (!('isDeleted' in value) || value.isDeleted === undefined || typeof value.isDeleted === 'boolean')
    ) {
        return {
            scope: value.scope,
            q: value.q,
            revision: value.revision,
            rawQuery: 'rawQuery' in value && typeof value.rawQuery === 'string' ? value.rawQuery : undefined,
            searchKey: 'searchKey' in value && typeof value.searchKey === 'string' ? value.searchKey : undefined,
            isDeleted: 'isDeleted' in value && value.isDeleted === true ? true : undefined,
        };
    }
    throw new Error('Invalid persisted applied Search query');
}

function openDatabase(): Promise<IDBDatabase> {
    database ??= new Promise((resolve, reject) => {
        const request = indexedDB.open(DATABASE_NAME, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME, {keyPath: 'scope'});
        request.onsuccess = () => {
            request.result.onversionchange = () => {
                request.result.close();
                database = undefined;
            };
            resolve(request.result);
        };
        request.onerror = () => {
            database = undefined;
            reject(request.error);
        };
    });
    return database;
}

async function read(scope: string): Promise<AppliedSearchCommit | undefined> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readonly');
        const request = transaction.objectStore(STORE_NAME).get(scope);
        transaction.oncomplete = () => {
            try {
                resolve(parseCommit(request.result));
            } catch (error) {
                reject(error);
            }
        };
        transaction.onabort = () => reject(transaction.error);
    });
}

async function write(scope: string, query: AppliedSearchQuery): Promise<AppliedSearchCommit> {
    const db = await openDatabase();
    const commit = await new Promise<AppliedSearchCommit>((resolve, reject) => {
        // The read and replacement must share a transaction: Onyx set/merge cannot allocate a cross-tab revision atomically.
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.get(scope);
        let next: AppliedSearchCommit;
        request.onsuccess = () => {
            try {
                const previous = parseCommit(request.result);
                next = {...query, scope, revision: (previous?.revision ?? 0) + 1};
                store.put(next);
            } catch (error) {
                transaction.abort();
                reject(error);
            }
        };
        transaction.oncomplete = () => resolve(next);
        transaction.onabort = () => reject(transaction.error);
    });
    announce(scope);
    return commit;
}

/** Notifications contain no query data and are only hints; readers consult the durable winner. */
function announce(scope?: string) {
    try {
        if (typeof BroadcastChannel !== 'undefined') {
            const channel = new BroadcastChannel(CHANNEL_NAME);
            try {
                channel.postMessage(scope ?? null);
            } finally {
                channel.close();
            }
        } else {
            localStorage.setItem(CHANNEL_NAME, scope ?? RESET_MESSAGE);
            localStorage.removeItem(CHANNEL_NAME);
        }
    } catch (error) {
        // Persistence succeeded; a foreground reconciliation can still recover a missed notification.
        Log.warn('Unable to announce applied Search query', {error: String(error)});
    }
}

function subscribe(notify: (scope?: string) => void): () => void {
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : undefined;
    if (channel) {
        channel.onmessage = (event: MessageEvent<unknown>) => {
            if (event.data === null) {
                notify();
                return;
            }
            if (typeof event.data !== 'string') {
                return;
            }
            notify(event.data);
        };
    }
    const refresh = () => notify();
    const receiveStorage = (event: StorageEvent) => {
        if (event.key !== CHANNEL_NAME || !event.newValue) {
            return;
        }
        notify(event.newValue === RESET_MESSAGE ? undefined : event.newValue);
    };
    window.addEventListener('storage', receiveStorage);
    window.addEventListener('pageshow', refresh);
    window.addEventListener('focus', refresh);
    return () => {
        channel?.close();
        window.removeEventListener('storage', receiveStorage);
        window.removeEventListener('pageshow', refresh);
        window.removeEventListener('focus', refresh);
    };
}

async function clear(): Promise<void> {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        const request = transaction.objectStore(STORE_NAME).openCursor();
        request.onsuccess = () => {
            const cursor = request.result;
            if (!cursor) {
                return;
            }
            try {
                const previous = parseCommit(cursor.value);
                if (previous) {
                    // Keep an ordered, data-free tombstone so other tabs cannot reject post-clear revisions as old.
                    cursor.update({scope: previous.scope, q: '', revision: previous.revision + 1, isDeleted: true});
                }
                cursor.continue();
            } catch (error) {
                transaction.abort();
                reject(error);
            }
        };
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error);
    });
    announce();
}

export default {read, write, subscribe, clear};
