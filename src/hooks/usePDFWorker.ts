/** Loads the PDF.js worker before react-pdf and react-fast-pdf render. */
import Log from '@libs/Log';

// eslint-disable-next-line import/extensions -- pdfjs-dist ships the worker only as .mjs
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs';
import {useEffect, useEffectEvent, useState} from 'react';
import {pdfjs} from 'react-pdf';

type PDFWorkerStatus = 'loading' | 'ready' | 'failed';

/** Caps the whole download: long enough for the ~320 KB worker on a 2G link, but a stalled one still fails instead of blocking every PDF. */
const WORKER_DOWNLOAD_TIMEOUT_MS = 120 * 1000;

let isWorkerLoaded = false;
let pendingLoad: Promise<void> | undefined;

async function downloadPDFWorker(): Promise<void> {
    const response = await fetch(pdfWorkerUrl, {signal: AbortSignal.timeout(WORKER_DOWNLOAD_TIMEOUT_MS)});
    if (!response.ok) {
        throw new Error(`Status ${response.status}`);
    }
    const blob = await response.blob();
    // A module worker needs a JavaScript MIME type, whatever the response sent.
    pdfjs.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([blob], {type: 'text/javascript'}));
    isWorkerLoaded = true;
}

/**
 * PDF.js turns workers off for the session after one failed start, so it gets the worker only once the file is in
 * memory. Failed downloads are not cached; the next PDF retries.
 */
function loadPDFWorker(): Promise<void> {
    if (isWorkerLoaded) {
        return Promise.resolve();
    }
    pendingLoad ??= downloadPDFWorker()
        .catch((error: unknown) => {
            Log.warn('[usePDFWorker] Could not download the PDF.js worker', {message: error instanceof Error ? error.message : String(error)});
            throw error;
        })
        .finally(() => {
            pendingLoad = undefined;
        });
    return pendingLoad;
}

/** Whether PDF.js can render `source` yet. A failure applies to that source only, so a recycled list row retries. */
function usePDFWorker(source: string, onLoadError?: () => void): PDFWorkerStatus {
    const [isReady, setIsReady] = useState(isWorkerLoaded);
    const [failedSource, setFailedSource] = useState<string>();
    const reportLoadError = useEffectEvent(() => onLoadError?.());

    let status: PDFWorkerStatus = 'loading';
    if (isReady) {
        status = 'ready';
    } else if (failedSource === source) {
        status = 'failed';
    }

    useEffect(() => {
        if (status !== 'loading') {
            return;
        }
        let isCancelled = false;
        loadPDFWorker().then(
            () => {
                if (isCancelled) {
                    return;
                }
                setIsReady(true);
            },
            () => {
                if (isCancelled) {
                    return;
                }
                setFailedSource(source);
                reportLoadError();
            },
        );
        return () => {
            isCancelled = true;
        };
    }, [status, source]);

    return status;
}

export default usePDFWorker;
