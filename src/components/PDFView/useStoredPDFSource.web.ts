// Receipts and attachments are served with `Cache-Control: no-store`, so the browser would download a PDF again every time
// it is opened. The app already keeps the protected images it has shown in its own cache until sign-out, and this keeps
// the protected PDFs there too.
import PDF_DOCUMENT_OPTIONS from '@components/PDFThumbnail/pdfDocumentOptions';

import {clearAuthImagesCache} from '@hooks/useCachedImageSource';

import {getErrorMessage} from '@libs/ErrorUtils';
import Log from '@libs/Log';

import CONST from '@src/CONST';

import {useEffect, useState} from 'react';
import {pdfjs} from 'react-pdf';

const TOKEN_PARAMETER = 'encryptedAuthToken';

// PDF viewers accept a file whose header is anywhere in the first kilobyte
const PDF_HEADER = '%PDF-';
const PDF_HEADER_SEARCH_LENGTH = 1024;

/** Hands PDF.js a file the app loads itself, so the viewer and its worker can start while the file is still on its way. */
class StoredPDFTransport extends pdfjs.PDFDataRangeTransport {
    private bytes: ArrayBuffer | undefined;

    private isReady = false;

    constructor() {
        // The length isn't known yet. PDF.js takes it from the file when it has all of it.
        super(0, null);
    }

    hasPDF() {
        return !!this.bytes;
    }

    setPDF(bytes: ArrayBuffer) {
        this.bytes = bytes;
        if (this.isReady) {
            this.sendPDF();
        }
    }

    /** PDF.js calls this every time a viewer opens the document, which happens again when a viewer is hidden and shown. */
    transportReady() {
        super.transportReady();
        this.isReady = true;
        this.sendPDF();
    }

    private sendPDF() {
        if (!this.bytes) {
            return;
        }
        // PDF.js moves the bytes it gets to its worker, so it gets a copy
        this.onDataProgressiveRead(new Uint8Array(this.bytes.slice(0)));
        this.onDataProgressiveDone();
    }
}

/**
 * Returns the URL a protected PDF is stored under, or undefined for any other file, such as a local one. The token
 * changes with the session and must not be saved, so it is left out.
 */
function getStorageKey(sourceURL: string | undefined) {
    if (!sourceURL?.includes(`${TOKEN_PARAMETER}=`)) {
        return undefined;
    }
    const url = new URL(sourceURL, window.location.origin);
    url.searchParams.delete(TOKEN_PARAMETER);
    return url.toString();
}

async function findStoredPDF(key: string) {
    try {
        const cache = await caches.open(CONST.CACHE_NAME.AUTH_IMAGES);
        const response = await cache.match(key);
        return await response?.arrayBuffer();
    } catch (error) {
        Log.hmmm('[StoredPDF] Could not read a stored PDF', {message: getErrorMessage(error)});
        return undefined;
    }
}

function isPDF(bytes: ArrayBuffer) {
    return String.fromCharCode(...new Uint8Array(bytes.slice(0, PDF_HEADER_SEARCH_LENGTH))).includes(PDF_HEADER);
}

async function downloadPDF(sourceURL: string, signal: AbortSignal) {
    try {
        const response = await fetch(sourceURL, {signal});
        const bytes = response.ok ? await response.arrayBuffer() : undefined;
        // The server can also answer with an error page and a success status, for example when the token has expired
        return bytes && isPDF(bytes) ? bytes : undefined;
    } catch {
        // The viewer downloads the PDF itself then, and reports the error if that fails too
        return undefined;
    }
}

/** Saves a downloaded PDF. When that fails, it is downloaded again the next time it is opened. */
async function storePDF(key: string, bytes: ArrayBuffer) {
    try {
        const cache = await caches.open(CONST.CACHE_NAME.AUTH_IMAGES);
        // Only the file is stored, because a response also keeps the URL it came from, which holds the token
        await cache.put(key, new Response(bytes));
    } catch (error) {
        if (error instanceof DOMException && error.name === 'QuotaExceededError') {
            await clearAuthImagesCache();
        }
    }
}

function createRequest(sourceURL: string | undefined, storageKey: string | undefined) {
    if (!sourceURL || !storageKey) {
        return {storageKey};
    }
    const transport = new StoredPDFTransport();
    // The whole file is handed over at once, so PDF.js must not ask for parts of it
    return {storageKey, stored: {file: sourceURL, transport, options: {...PDF_DOCUMENT_OPTIONS, range: transport, disableRange: true}}};
}

/**
 * Returns the `file` and `options` the PDF viewer should load. A protected PDF is read from the cache, or downloaded and
 * then stored. The viewer downloads any other file itself, and also a protected one when `canStore` is false or when the
 * app couldn't load it.
 */
function useStoredPDFSource(sourceURL: string | undefined, canStore = true) {
    const storageKey = canStore ? getStorageKey(sourceURL) : undefined;

    // A renewed session only changes the token in the URL. The open PDF stays as it is then, so the reader keeps their page.
    const [request, setRequest] = useState(() => createRequest(sourceURL, storageKey));
    if (request.storageKey !== storageKey) {
        setRequest(createRequest(sourceURL, storageKey));
    }
    const [failedRequest, setFailedRequest] = useState<typeof request>();

    useEffect(() => {
        const {storageKey: requestKey, stored} = request;
        if (!requestKey || !stored || stored.transport.hasPDF()) {
            return;
        }
        const abortController = new AbortController();
        const {signal} = abortController;

        const loadPDF = async () => {
            const storedBytes = await findStoredPDF(requestKey);
            if (signal.aborted) {
                return;
            }
            const bytes = storedBytes ?? (await downloadPDF(stored.file, signal));
            if (signal.aborted) {
                return;
            }
            if (!bytes) {
                setFailedRequest(request);
                return;
            }
            stored.transport.setPDF(bytes);
            if (!storedBytes) {
                await storePDF(requestKey, bytes);
            }
        };
        loadPDF();

        return () => abortController.abort();
    }, [request]);

    if (!storageKey || !request.stored || failedRequest === request) {
        return {file: sourceURL, options: PDF_DOCUMENT_OPTIONS};
    }
    return {file: request.stored.file, options: request.stored.options};
}

export default useStoredPDFSource;
