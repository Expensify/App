import LoadingIndicator from '@components/LoadingIndicator';

import useOnyx from '@hooks/useOnyx';
import usePDFWorker from '@hooks/usePDFWorker';
import useThemeStyles from '@hooks/useThemeStyles';

import getAPIAuthorizationHeader from '@libs/Network/getAPIAuthorizationHeader';

import ONYXKEYS from '@src/ONYXKEYS';

import type {PDFDocumentProxy} from 'pdfjs-dist';

import {authTokenSelector} from '@selectors/Session';
import React, {useState} from 'react';
import {View} from 'react-native';
import {Document, Thumbnail} from 'react-pdf';

import type PDFThumbnailProps from './types';

import PDF_DOCUMENT_OPTIONS from './pdfDocumentOptions';
import PDFThumbnailError from './PDFThumbnailError';

function PDFThumbnail({previewSourceURL, style, enabled = true, onPassword, onLoadError, onLoadSuccess}: PDFThumbnailProps) {
    const styles = useThemeStyles();
    const [failedToLoad, setFailedToLoad] = useState(false);
    const [authToken] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenSelector});
    const httpHeaders = getAPIAuthorizationHeader(previewSourceURL, authToken);

    const reportLoadFailure = (reason: 'document' | 'worker') => {
        onLoadError?.(reason);
        setFailedToLoad(true);
    };
    const pdfWorkerStatus = usePDFWorker(previewSourceURL, () => reportLoadFailure('worker'));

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
            onLoadError={() => reportLoadFailure('document')}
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
                {enabled && !failedToLoad && (pdfWorkerStatus === 'ready' ? thumbnail : <LoadingIndicator />)}
                {failedToLoad && <PDFThumbnailError />}
            </View>
        </View>
    );
}

PDFThumbnail.displayName = 'PDFThumbnail';

export default PDFThumbnail;

// Render these only once usePDFWorker returns `ready`.
export {Document, Thumbnail, PDF_DOCUMENT_OPTIONS};
export type {PDFDocumentProxy};
