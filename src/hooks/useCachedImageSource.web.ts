import {getErrorMessage} from '@libs/ErrorUtils';
import Log from '@libs/Log';

import CONST from '@src/CONST';

import type {ImageSource} from 'expo-image';

import {useEffect, useSyncExternalStore} from 'react';

/**
 * Blob URLs for images that need the auth token, shared by every image that shows the same URI.
 *
 * Each image used to read its file from the Cache API and make its own blob URL whenever it mounted or a recycled list cell
 * got a new URI. That left it blank until the read finished, and the new blob URL meant the browser decoded the file again.
 * Sharing one blob URL per URI lets a remounted or recycled image show on its first render, from the browser's decoded copy.
 *
 * Images that no longer show are kept, most recently released last, within MAX_RELEASED_ENTRIES and MAX_RELEASED_BYTES,
 * so scrolling back or returning to a report finds them. Older ones are dropped, and their URLs revoked a little later.
 */
type Entry = {
    /** The blob URL, once the file has been read. */
    objectURL?: string;

    /** Size of the file behind objectURL, counted against MAX_RELEASED_BYTES. */
    size: number;

    /** Whether a read of the file is in progress. */
    isLoading: boolean;

    /** Whether the last read failed, so images fall back to the original source. */
    hasError: boolean;

    /** How many mounted images use this URI. */
    refCount: number;
};

const MAX_RELEASED_ENTRIES = 150;

const MAX_RELEASED_BYTES = 50 * 1024 * 1024;

/**
 * How long a dropped URL stays valid. An image can render a kept URL just before the URL is dropped and only retain it in
 * its effect afterwards, so revoking right away could show it a dead URL. With the delay its effect reads the file again first.
 */
const REVOKE_DELAY_MS = 10 * 1000;

/** Returned to images whose file could not be read, so they fall back to the original source. */
const LOAD_FAILED: unique symbol = Symbol('LOAD_FAILED');

type Snapshot = string | typeof LOAD_FAILED | undefined;

const entries = new Map<string, Entry>();

const listeners = new Map<string, Set<() => void>>();

let isTrimScheduled = false;

/** Increased on sign-out, so a read that started before it never shows its file afterwards. */
let generation = 0;

function notify(uri: string) {
    for (const listener of listeners.get(uri) ?? []) {
        listener();
    }
}

function subscribe(uri: string | undefined, onChange: () => void): () => void {
    if (!uri) {
        return () => {};
    }
    const uriListeners = listeners.get(uri) ?? new Set();
    uriListeners.add(onChange);
    listeners.set(uri, uriListeners);
    return () => {
        uriListeners.delete(onChange);
        if (uriListeners.size === 0) {
            listeners.delete(uri);
        }
    };
}

function getSnapshot(uri: string | undefined): Snapshot {
    if (!uri) {
        return undefined;
    }
    const entry = entries.get(uri);
    if (entry?.hasError) {
        return LOAD_FAILED;
    }
    return entry?.objectURL;
}

function revokeLater(objectURLs: string[]) {
    if (objectURLs.length === 0) {
        return;
    }
    setTimeout(() => {
        for (const objectURL of objectURLs) {
            URL.revokeObjectURL(objectURL);
        }
    }, REVOKE_DELAY_MS);
}

function trimReleasedEntries() {
    isTrimScheduled = false;
    let releasedCount = 0;
    let releasedBytes = 0;
    for (const entry of entries.values()) {
        if (entry.refCount === 0 && entry.objectURL) {
            releasedCount++;
            releasedBytes += entry.size;
        }
    }

    // Map keeps insertion order, and release() moves an entry to the end, so the first ones were released longest ago
    const droppedURLs: string[] = [];
    for (const [uri, entry] of entries) {
        if (releasedCount <= MAX_RELEASED_ENTRIES && releasedBytes <= MAX_RELEASED_BYTES) {
            break;
        }
        if (entry.refCount !== 0 || !entry.objectURL) {
            continue;
        }
        droppedURLs.push(entry.objectURL);
        entries.delete(uri);
        releasedCount--;
        releasedBytes -= entry.size;
    }
    revokeLater(droppedURLs);
}

function scheduleTrim() {
    if (isTrimScheduled) {
        return;
    }
    isTrimScheduled = true;

    // React runs a commit's effect cleanups and setups in one pass, so trimming after it lets an image that rendered
    // a kept URL retain it again before it can be dropped
    queueMicrotask(trimReleasedEntries);
}

function retain(uri: string) {
    const entry = entries.get(uri) ?? {size: 0, isLoading: false, hasError: false, refCount: 0};
    entry.refCount++;
    entries.set(uri, entry);
}

function release(uri: string) {
    const entry = entries.get(uri);
    if (!entry) {
        return;
    }
    entry.refCount--;
    if (entry.refCount > 0) {
        return;
    }

    // An entry without a file, or with a failed read, has nothing worth keeping. A read in progress keeps its entry until it ends.
    if (!entry.objectURL && !entry.isLoading) {
        entries.delete(uri);
        return;
    }

    // Moving it to the end makes trimReleasedEntries drop the images released longest ago first
    entries.delete(uri);
    entries.set(uri, entry);
    scheduleTrim();
}

const clearAuthImagesCache = async () => {
    if (!('caches' in window)) {
        return;
    }

    try {
        await caches.delete(CONST.CACHE_NAME.AUTH_IMAGES);
    } catch (error) {
        Log.alert('[AuthImageCache] Error clearing auth image cache:', {message: getErrorMessage(error)});
    }
};

async function readBlob(uri: string, headers: Record<string, string> | undefined, readGeneration: number): Promise<Blob> {
    const cache = await caches.open(CONST.CACHE_NAME.AUTH_IMAGES);
    const cachedResponse = await cache.match(uri);
    if (cachedResponse) {
        return cachedResponse.blob();
    }

    const response = await fetch(uri, {headers});
    if (!response.ok) {
        throw new Error(`Image request failed with status ${response.status}`);
    }

    // Store in cache before consuming, unless the user signed out during the download and the cache was cleared
    if (readGeneration === generation) {
        await cache.put(uri, response.clone());
    }
    return response.blob();
}

/** Reads the file of a retained URI into a blob URL, once however many images ask for it while it is read. */
async function loadObjectURL(uri: string, headers: Record<string, string> | undefined) {
    const entry = entries.get(uri);
    if (!entry || entry.objectURL || entry.isLoading) {
        return;
    }
    entry.isLoading = true;
    const readGeneration = generation;

    try {
        const blob = await readBlob(uri, headers, readGeneration);

        // The images that asked for it may all have unmounted and the entry been dropped, or the user signed out
        if (entries.get(uri) !== entry || readGeneration !== generation) {
            return;
        }
        entry.objectURL = URL.createObjectURL(blob);
        entry.size = blob.size;

        // Images showing the fallback for an earlier failed read keep it during the retry, and switch to the file now
        entry.hasError = false;
    } catch (error) {
        if (error instanceof DOMException && error.name === 'QuotaExceededError') {
            await clearAuthImagesCache();
        }
        if (entries.get(uri) !== entry || readGeneration !== generation) {
            return;
        }
        entry.hasError = true;
    } finally {
        // After a sign-out a newer read may own the entry, so only this read's own state is reset
        if (readGeneration === generation) {
            entry.isLoading = false;
        }
    }

    if (readGeneration !== generation) {
        return;
    }

    if (entry.refCount === 0) {
        // Every image that asked for it unmounted during the read: keep the file like any released one, or drop the failure
        if (entry.hasError) {
            entries.delete(uri);
        } else {
            scheduleTrim();
        }
    }
    notify(uri);
}

/**
 * Revokes every blob URL on sign-out, so the next user can't be shown a file from memory, and ignores reads still in progress.
 * Images still mounted keep their count, so the screens they are on can unmount normally, and show nothing until then.
 */
function clearAuthImageObjectURLs() {
    generation++;
    for (const [uri, entry] of entries) {
        if (entry.objectURL) {
            URL.revokeObjectURL(entry.objectURL);
        }
        if (entry.refCount === 0) {
            entries.delete(uri);
            continue;
        }
        entry.objectURL = undefined;
        entry.size = 0;
        entry.isLoading = false;
        entry.hasError = false;
    }
    for (const uri of listeners.keys()) {
        notify(uri);
    }
}

function useCachedImageSource(source: ImageSource | undefined): ImageSource | null | undefined {
    const uri = typeof source === 'object' ? source.uri : undefined;
    const hasHeaders = typeof source === 'object' && !!source.headers;
    const cachedURI = hasHeaders ? uri : undefined;

    // A blob URL that this or another image already made for this URI shows right away
    const snapshot = useSyncExternalStore(
        (onChange) => subscribe(cachedURI, onChange),
        () => getSnapshot(cachedURI),
    );

    useEffect(() => {
        if (!cachedURI) {
            return;
        }
        retain(cachedURI);
        loadObjectURL(cachedURI, source?.headers);
        return () => {
            release(cachedURI);
        };
    }, [cachedURI, source?.headers]);

    // Images without headers are cached natively by the browser,
    // so pass them through as-is — no Cache API needed
    if (!cachedURI) {
        return source;
    }

    // If caching failed, fall back to the original source so expo-image
    // handles it normally (including error reporting via onError)
    if (snapshot === LOAD_FAILED) {
        return source;
    }

    // The file is still being read — return null so expo-image doesn't
    // render the image with headers (which would bypass our cache)
    if (!snapshot) {
        return null;
    }

    return {uri: snapshot};
}

export default useCachedImageSource;
export {clearAuthImagesCache, clearAuthImageObjectURLs, MAX_RELEASED_ENTRIES, REVOKE_DELAY_MS};
