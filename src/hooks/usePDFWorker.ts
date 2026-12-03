/**
 * Loads the PDF.js web worker that react-pdf and react-fast-pdf render with. The build emits the worker as its own file
 * (see the `pdf.worker.min.mjs` rule in rsbuild.common.ts), so it has to be downloaded before the first PDF can render.
 */
import Log from '@libs/Log';

// eslint-disable-next-line import/extensions
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs';
import {useEffect, useEffectEvent, useState} from 'react';
import {pdfjs} from 'react-pdf';

type PDFWorkerStatus = 'loading' | 'ready' | 'failed';

let isWorkerLoaded = false;
let pendingLoad: Promise<void> | undefined;

/**
 * Downloads the worker and gives PDF.js a blob URL of it. If PDF.js fails to start a worker once, it stops using
 * workers for the rest of the session and every later PDF fails as well, even after the device is back online. So
 * PDF.js only gets the worker once the whole file is in memory, and a failed download is not cached: the next PDF
 * downloads it again.
 */
function loadPDFWorker(): Promise<void> {
    if (isWorkerLoaded) {
        return Promise.resolve();
    }
    pendingLoad ??= fetch(pdfWorkerUrl)
        .then((response) => {
            if (!response.ok) {
                throw new Error(`Status ${response.status}`);
            }
            return response.blob();
        })
        .then((blob) => {
            // A module worker only starts from a JavaScript MIME type, so it is set here instead of relying on the
            // Content-Type the response happened to carry.
            pdfjs.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([blob], {type: 'text/javascript'}));
            isWorkerLoaded = true;
        })
        .catch((error: unknown) => {
            Log.warn('[usePDFWorker] Could not download the PDF.js worker', {message: error instanceof Error ? error.message : String(error)});
            throw error;
        })
        .finally(() => {
            pendingLoad = undefined;
        });
    return pendingLoad;
}

/**
 * Returns whether PDF.js can render the PDF at `source` yet. Render react-pdf and react-fast-pdf components only once
 * it returns `ready`. When the worker can't be downloaded, for example because the device is offline, it returns
 * `failed` and calls `onLoadError`, so the component shows the same error as for a PDF that can't be loaded.
 *
 * A failure only applies to the source it happened for. Report list rows are reused for other actions, so when the
 * same component gets a new source, it downloads the worker again instead of staying failed.
 */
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
