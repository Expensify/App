import LoadingIndicator from '@components/LoadingIndicator';

import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import getAPIAuthorizationHeader from '@libs/Network/getAPIAuthorizationHeader';

import ONYXKEYS from '@src/ONYXKEYS';
import type {FileObject} from '@src/types/utils/Attachment';

import type {PDFDocumentProxy, PDFWorker} from 'pdfjs-dist';

import {authTokenSelector} from '@selectors/Session';
import pdfWorkerSource from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs';
import React, {useEffect, useState} from 'react';
import {View} from 'react-native';
import {Document, pdfjs, Thumbnail} from 'react-pdf';

import type PDFThumbnailProps from './types';

import PDF_DOCUMENT_OPTIONS from './pdfDocumentOptions';
import PDFThumbnailError from './PDFThumbnailError';

pdfjs.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([pdfWorkerSource], {type: 'text/javascript'}));

// Check local PDFs without mounting a React document per file. The existing validator
// handles password prompts, unreadable files and browsers where the worker fails to start.
async function validatePDFBatch(files: FileObject[], signal: AbortSignal): Promise<boolean> {
    if (signal.aborted || !files.every((file): file is FileObject & Pick<File, 'arrayBuffer'> => 'arrayBuffer' in file && typeof file.arrayBuffer === 'function')) {
        return false;
    }

    let worker: PDFWorker | undefined;
    // Destroying a PDF.js loading task does not settle its promise.
    const cancelled = Promise.withResolvers<void>();
    const cancel = () => cancelled.resolve();
    signal.addEventListener('abort', cancel, {once: true});
    try {
        worker = new pdfjs.PDFWorker();
        await Promise.race([worker.promise, cancelled.promise]);
        for (const file of files) {
            if (signal.aborted) {
                return false;
            }

            // eslint-disable-next-line no-await-in-loop -- Only hold one receipt in memory at a time.
            const data = await Promise.race([file.arrayBuffer(), cancelled.promise]);
            if (!data || signal.aborted) {
                return false;
            }

            const task = pdfjs.getDocument({...PDF_DOCUMENT_OPTIONS, worker, data});
            try {
                // eslint-disable-next-line no-await-in-loop -- Finish this PDF before reading the next one.
                await Promise.race([task.promise, cancelled.promise]);
            } finally {
                // eslint-disable-next-line no-await-in-loop -- Release this document before opening the next.
                await task.destroy();
            }
        }
        return !signal.aborted;
    } catch {
        return false;
    } finally {
        signal.removeEventListener('abort', cancel);
        worker?.destroy();
    }
}

// The hook advances one file at a time. Keep the worker alive across documents until the batch ends.
function PDFBatchValidation({previewSourceURL, style, onPassword, onLoadError, onLoadSuccess}: PDFThumbnailProps) {
    const [options, setOptions] = useState<(typeof PDF_DOCUMENT_OPTIONS & {worker?: PDFWorker}) | undefined>();

    useEffect(() => {
        const worker = new pdfjs.PDFWorker();
        async function prepareWorker() {
            try {
                await worker.promise;
                if (!worker.destroyed) {
                    setOptions({...PDF_DOCUMENT_OPTIONS, worker});
                }
            } catch {
                if (worker.destroyed) {
                    return;
                }
                // Release the failed worker before each Document starts its own.
                worker.destroy();
                setOptions(PDF_DOCUMENT_OPTIONS);
            }
        }

        prepareWorker();
        return () => {
            if (worker.destroyed) {
                return;
            }
            worker.destroy();
        };
    }, []);

    if (!options) {
        return null;
    }

    return (
        <View style={style}>
            <Document
                key={previewSourceURL}
                file={previewSourceURL}
                options={options}
                loading={null}
                error={null}
                onPassword={onPassword}
                onLoadError={onLoadError}
                onLoadSuccess={(pdf: PDFDocumentProxy) => onLoadSuccess?.(pdf.numPages)}
            />
        </View>
    );
}

function PDFThumbnail({previewSourceURL, style, enabled = true, onPassword, onLoadError, onLoadSuccess}: PDFThumbnailProps) {
    const styles = useThemeStyles();
    const [failedToLoad, setFailedToLoad] = useState(false);
    const [authToken] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenSelector});
    const httpHeaders = getAPIAuthorizationHeader(previewSourceURL, authToken);

    const thumbnail = (
        <Document
            loading={<LoadingIndicator />}
            file={previewSourceURL}
            options={httpHeaders ? {...PDF_DOCUMENT_OPTIONS, httpHeaders} : PDF_DOCUMENT_OPTIONS}
            externalLinkTarget="_blank"
            onPassword={onPassword}
            onLoad={() => {
                setFailedToLoad(false);
            }}
            onLoadSuccess={(pdf: PDFDocumentProxy) => {
                if (!onLoadSuccess) {
                    return;
                }
                onLoadSuccess(pdf.numPages);
            }}
            onLoadError={() => {
                if (onLoadError) {
                    onLoadError();
                }
                setFailedToLoad(true);
            }}
            error={() => null}
        >
            <View pointerEvents="none">
                <Thumbnail pageIndex={0} />
            </View>
        </Document>
    );

    return (
        <View style={[style, styles.overflowHidden, failedToLoad && styles.h100]}>
            <View
                style={[
                    styles.w100,
                    styles.h100,
                    !failedToLoad && {
                        ...styles.alignItemsCenter,
                        ...styles.justifyContentCenter,
                    },
                ]}
            >
                {enabled && !failedToLoad && thumbnail}
                {failedToLoad && <PDFThumbnailError />}
            </View>
        </View>
    );
}

PDFThumbnail.displayName = 'PDFThumbnail';

export default PDFThumbnail;

// Re-exported so other PDF-rendering components reuse this file's worker setup
// instead of importing pdfjs-dist/react-pdf directly.
export {Document, Thumbnail, PDF_DOCUMENT_OPTIONS, PDFBatchValidation, validatePDFBatch};
export type {PDFDocumentProxy};
