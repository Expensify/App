import type ReceiptStorage from './types';

/**
 * Web has no filesystem to move receipts into. A blob:/file: object URL is only valid for this
 * document. Onyx may still restore the string after a reload, but the Blob is gone. Track the
 * URIs this document created so resolve() can refuse stale ones and callers fall back to the
 * server receipt.
 *
 * Prefer a blob:/file: prefix check over isLocalFile(): that helper also matches root-relative
 * remote URLs like `/staging/chat-attachments/...`.
 */
const sessionLocalSources = new Set<string>();

/** Local sources the server has a copy of, still on screen. */
const uploadedSources = new Set<string>();

/** How many mounted receipt images show each local source. */
const shownCounts = new Map<string, number>();

function isSessionLocalUri(source: string): boolean {
    return source.startsWith('blob:') || source.startsWith('file:');
}

const retain: ReceiptStorage['retain'] = (source) => {
    if (!isSessionLocalUri(source)) {
        return;
    }
    sessionLocalSources.add(source);
};

const resolve: ReceiptStorage['resolve'] = (source) => {
    if (typeof source !== 'string') {
        return undefined;
    }
    if (isSessionLocalUri(source)) {
        return sessionLocalSources.has(source) ? source : undefined;
    }
    return source;
};

/** Frees the bytes behind an object URL once the server has the file and no screen shows the local copy. */
function freeIfUnused(source: string) {
    if (!uploadedSources.has(source) || shownCounts.has(source)) {
        return;
    }
    uploadedSources.delete(source);
    sessionLocalSources.delete(source);
    URL.revokeObjectURL(source);
}

const holdWhileShown: ReceiptStorage['holdWhileShown'] = (source) => {
    if (!source || !sessionLocalSources.has(source)) {
        return;
    }
    shownCounts.set(source, (shownCounts.get(source) ?? 0) + 1);
    return () => {
        const count = (shownCounts.get(source) ?? 1) - 1;
        if (count > 0) {
            shownCounts.set(source, count);
            return;
        }
        shownCounts.delete(source);
        // An image of the same receipt can mount in the same commit, after this cleanup. Wait a tick so it can hold the file first.
        setTimeout(() => freeIfUnused(source), 0);
    };
};

const markUploaded: ReceiptStorage['markUploaded'] = (source) => {
    if (!source.startsWith('blob:')) {
        return;
    }
    uploadedSources.add(source);
    freeIfUnused(source);
};

const receiptStorage: ReceiptStorage = {
    adopt: (uriOrPath) => Promise.resolve(uriOrPath),
    overwrite: (durableName) => Promise.resolve(durableName),
    discard: () => Promise.resolve(),
    locate: (source) => Promise.resolve(resolve(source)),
    settle: () => Promise.resolve(),
    recheckAfterSwap: () => Promise.resolve(false),
    toLocalUri: (durableName) => durableName,
    retain,
    resolve,
    holdWhileShown,
    markUploaded,
    sweepLeftovers: () => Promise.resolve(),
};

export default receiptStorage;
