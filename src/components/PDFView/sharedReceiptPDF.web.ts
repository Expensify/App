// Receipts are served with `Cache-Control: no-store`, so opening the full-screen viewer would download a PDF the
// inline receipt preview already holds. The preview lends its loaded document here while it stays mounted, and the
// viewer copies the bytes into a temporary file instead of downloading them again.
import {useEffect, useState} from 'react';

// The part of a loaded PDF.js document the viewer needs
type SharedReceiptDocument = {getData: () => Promise<Uint8Array>};

type SharedReceipt = {
    document: SharedReceiptDocument;

    /** Called when the preview unmounts, so a viewer still reading its bytes stops waiting for a worker that is gone */
    withdrawListeners: Set<() => void>;
    isWithdrawn: boolean;
};

// Keyed by the complete signed URL, so a different receipt, version or session never matches. Every mounted preview of
// a URL is kept, so one unmounting doesn't hide another that is still on screen.
const loadedReceipts = new Map<string, SharedReceipt[]>();

/** Lends a loaded receipt to the full-screen viewer. Returns the function that withdraws it. */
function shareReceiptPDF(sourceURL: string, document: SharedReceiptDocument) {
    const receipt: SharedReceipt = {document, withdrawListeners: new Set(), isWithdrawn: false};
    loadedReceipts.set(sourceURL, [...(loadedReceipts.get(sourceURL) ?? []), receipt]);

    return () => {
        receipt.isWithdrawn = true;
        for (const stopWaiting of receipt.withdrawListeners) {
            stopWaiting();
        }
        const remaining = (loadedReceipts.get(sourceURL) ?? []).filter((loadedReceipt) => loadedReceipt !== receipt);
        if (remaining.length) {
            loadedReceipts.set(sourceURL, remaining);
            return;
        }
        loadedReceipts.delete(sourceURL);
    };
}

/** Picks the loaded receipt the viewer can reuse, if any, when it opens. */
function createReceiptRequest(sourceURL: string, canUseSharedReceipt: boolean) {
    return {sourceURL, canUseSharedReceipt, sharedReceipt: canUseSharedReceipt ? loadedReceipts.get(sourceURL)?.at(-1) : undefined};
}

/** Copies the preview's bytes into a file, or returns nothing if the preview unmounts first. */
async function copySharedReceipt(receipt: SharedReceipt) {
    let stopWaiting = () => {};
    const withdrawn = new Promise<undefined>((resolve) => {
        stopWaiting = () => resolve(undefined);
        receipt.withdrawListeners.add(stopWaiting);
    });
    let bytes: Uint8Array | undefined;
    try {
        bytes = await Promise.race([receipt.document.getData(), withdrawn]);
    } finally {
        // A listener left on the receipt would keep this read's bytes alive until the preview unmounts.
        receipt.withdrawListeners.delete(stopWaiting);
    }
    if (!bytes || receipt.isWithdrawn) {
        return undefined;
    }
    // PDF.js types its bytes as a view over any buffer, which Response doesn't accept, so they're copied into a plain one.
    return new Response(new Uint8Array(bytes)).blob();
}

/**
 * Returns the URL the full-screen viewer should load: a temporary file with the preview's bytes when the same receipt
 * is already loaded, or `sourceURL` otherwise. Returns undefined while the bytes are being copied.
 */
function useSharedReceiptPDFSource(sourceURL: string, canUseSharedReceipt: boolean) {
    // Decided once per opening, so a preview that finishes loading later doesn't restart a viewer that is already downloading.
    const [request, setRequest] = useState(() => createReceiptRequest(sourceURL, canUseSharedReceipt));
    if (request.sourceURL !== sourceURL || request.canUseSharedReceipt !== canUseSharedReceipt) {
        setRequest(createReceiptRequest(sourceURL, canUseSharedReceipt));
    }
    const [result, setResult] = useState<{
        request: typeof request;
        url: string;
    }>();

    useEffect(() => {
        const {sharedReceipt} = request;
        if (!sharedReceipt) {
            return;
        }
        let isCancelled = false;
        let objectURL: string | undefined;

        // The viewer gets its own copy because PDF.js ties a document to the preview's worker, and closing the preview
        // would otherwise destroy the viewer's pages.
        const loadSharedReceipt = async () => {
            let copy: Blob | undefined;
            try {
                copy = await copySharedReceipt(sharedReceipt);
            } catch {
                // The preview's worker can fail while its bytes are read. Download the receipt as usual.
                copy = undefined;
            }
            if (isCancelled) {
                return;
            }
            if (copy) {
                objectURL = URL.createObjectURL(copy);
            }
            setResult({request, url: objectURL ?? sourceURL});
        };
        loadSharedReceipt();

        return () => {
            isCancelled = true;
            if (objectURL) {
                URL.revokeObjectURL(objectURL);
            }
        };
    }, [request, sourceURL]);

    if (!request.sharedReceipt) {
        return sourceURL;
    }
    return result?.request === request ? result.url : undefined;
}

export {shareReceiptPDF, useSharedReceiptPDFSource};
export type {SharedReceiptDocument};
