import {Document, Thumbnail} from '@components/PDFThumbnail';
import type {SharedReceiptDocument} from '@components/PDFView/sharedReceiptPDF';
import {shareReceiptPDF} from '@components/PDFView/sharedReceiptPDF';
import useStoredPDFSource from '@components/PDFView/useStoredPDFSource';

import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import addEncryptedAuthTokenToURL from '@libs/addEncryptedAuthTokenToURL';

import {useReportActionItemState} from '@pages/inbox/report/ReportActionIndexContext';

import {retrieveMaxCanvasArea, retrieveMaxCanvasHeight, retrieveMaxCanvasWidth} from '@userActions/CanvasSize';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

import type ReceiptPDFOverlayProps from './types';

const oversamplePercent = `${CONST.RECEIPT.HOVER_ZOOM_SCALE * 100}%`;
const oversampleContainerStyle: React.CSSProperties = {
    position: 'absolute',
    top: 0,
    left: 0,
    width: oversamplePercent,
    height: oversamplePercent,
    transform: `scale(${1 / CONST.RECEIPT.HOVER_ZOOM_SCALE})`,
    transformOrigin: 'top left',
};

const pageContainerStyle: React.CSSProperties = {
    position: 'absolute',
    left: 0,
};

/**
 * Where the page sits in the frame. PDFPreviewer centers a single page shorter than its frame and pads every page by
 * its border, so the overlay does the same to stay aligned with how the receipt was framed before.
 */
function getPageTop(width: number, aspectRatio: number | undefined, centeringHeight: number | undefined) {
    if (!aspectRatio || !centeringHeight) {
        return CONST.RECEIPT.PDF_PAGE_BORDER;
    }
    const framedPageHeight = width * aspectRatio + CONST.RECEIPT.PDF_PAGE_BORDER * 2;
    return Math.max(0, (centeringHeight - framedPageHeight) / 2) + CONST.RECEIPT.PDF_PAGE_BORDER;
}

type CanvasLimits = {
    maxCanvasWidth?: number;
    maxCanvasHeight?: number;
    maxCanvasArea?: number;
};

/**
 * Lowers the render resolution when the default one would exceed the browser's canvas limits, which otherwise
 * leaves the canvas blank on very tall pages. Mirrors PDFPreviewer's calculation.
 */
function getDevicePixelRatio(width: number, height: number, {maxCanvasWidth, maxCanvasHeight, maxCanvasArea}: CanvasLimits): number | undefined {
    if (!maxCanvasWidth || !maxCanvasHeight || !maxCanvasArea || !width || !height) {
        return undefined;
    }
    const ratio = Math.min(maxCanvasHeight / height, maxCanvasWidth / width, Math.sqrt(maxCanvasArea / (width * height)));
    return ratio > window.devicePixelRatio ? undefined : ratio;
}

type ReceiptPDFPageProps = CanvasLimits & {
    /** 1-indexed page to render */
    pageNumber: number;

    /** Width to render the page at */
    width: number;

    /** Height of the frame to center the page in, when the document has a single page */
    centeringHeight?: number;

    /** Called once the page has been drawn */
    onRenderSuccess?: () => void;

    /** Called when the page fails to load or draw */
    onError: () => void;
};

function ReceiptPDFPage({pageNumber, width, centeringHeight, onRenderSuccess, onError, ...canvasLimits}: ReceiptPDFPageProps) {
    const [aspectRatio, setAspectRatio] = useState<number>();
    const devicePixelRatio = aspectRatio ? getDevicePixelRatio(width, width * aspectRatio, canvasLimits) : undefined;

    const containerStyle = {...pageContainerStyle, top: getPageTop(width, aspectRatio, centeringHeight)};

    return (
        <div style={containerStyle}>
            <Thumbnail
                pageNumber={pageNumber}
                width={width}
                devicePixelRatio={devicePixelRatio}
                loading={null}
                error={null}
                onLoadSuccess={({originalWidth, originalHeight}) => setAspectRatio(originalHeight / originalWidth)}
                onRenderSuccess={onRenderSuccess}
                onLoadError={onError}
                onRenderError={onError}
            />
        </div>
    );
}

function ReceiptPDFOverlay({sourceURL, isAuthTokenRequired = true, onLoadFailure, onLoadSuccess, page = CONST.RECEIPT.FIRST_PDF_PAGE}: ReceiptPDFOverlayProps) {
    const styles = useThemeStyles();
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [maxCanvasArea] = useOnyx(ONYXKEYS.MAX_CANVAS_AREA);
    const [maxCanvasHeight] = useOnyx(ONYXKEYS.MAX_CANVAS_HEIGHT);
    const [maxCanvasWidth] = useOnyx(ONYXKEYS.MAX_CANVAS_WIDTH);
    const [oversampleSize, setOversampleSize] = useState({width: 0, height: 0});
    const oversampleWidth = oversampleSize.width;

    // A ResizeObserver reports the size as soon as it starts observing, unlike onLayout added after mount
    const observeOversampleWidth = (container: HTMLDivElement | null) => {
        if (!container) {
            return undefined;
        }
        const observer = new ResizeObserver(([entry]) => setOversampleSize({width: entry.contentRect.width, height: entry.contentRect.height}));
        observer.observe(container);
        return () => observer.disconnect();
    };

    useEffect(() => {
        // Verify the per-browser canvas limits have been calculated, mirroring PDFView.
        if (!maxCanvasArea) {
            retrieveMaxCanvasArea();
        }
        if (!maxCanvasHeight) {
            retrieveMaxCanvasHeight();
        }
        if (!maxCanvasWidth) {
            retrieveMaxCanvasWidth();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- Run once on mount; canvas limits are one-time browser measurements that don't change
    }, []);

    const signedURL = isAuthTokenRequired ? addEncryptedAuthTokenToURL(sourceURL, session?.encryptedAuthToken ?? '') : sourceURL;
    const {file, options} = useStoredPDFSource(signedURL);
    // A renewed session changes the signed URL, but not the file that is already open
    const fileURL = file ?? signedURL;

    // Track which URL failed so hasFailed resets automatically when fileURL changes (e.g. after auth token refresh),
    // mirroring the pattern in ThumbnailImage. No useEffect needed — the comparison runs synchronously during render.
    const [failedURL, setFailedURL] = useReportActionItemState<string | null>(null);
    const hasFailed = failedURL !== null && failedURL === fileURL;

    // The page last drawn stays on screen while the next one renders, so the thumbnail underneath never flashes
    // through. Keyed to the URL so a replaced receipt doesn't briefly show the old page number from the new file.
    const [renderedPageState, setRenderedPageState] = useState({fileURL, page});
    const renderedPage = renderedPageState.fileURL === fileURL ? renderedPageState.page : undefined;

    const [loadedReceipt, setLoadedReceipt] = useState<{
        fileURL: string;
        document: SharedReceiptDocument;
        numPages: number;
    }>();
    const currentReceipt = !hasFailed && loadedReceipt?.fileURL === fileURL ? loadedReceipt : undefined;
    const loadedDocument = currentReceipt?.document;
    const centeringHeight = currentReceipt?.numPages === 1 ? oversampleSize.height : undefined;

    // Lets the full-screen viewer reuse this download instead of fetching the same receipt again.
    useEffect(() => {
        if (!loadedDocument) {
            return;
        }
        return shareReceiptPDF(signedURL, loadedDocument);
    }, [signedURL, loadedDocument]);

    // If the PDF can't be rendered, fall back to the thumbnail underneath by rendering nothing.
    if (hasFailed) {
        return null;
    }

    const handleLoadError = () => {
        setFailedURL(fileURL);
        onLoadFailure?.();
    };

    // Matches PDFPreviewer's page width on small screens: the full width of the oversized container plus its border
    const pageWidth = oversampleWidth + CONST.RECEIPT.PDF_PAGE_BORDER * 2;
    const canvasLimits = {maxCanvasWidth, maxCanvasHeight, maxCanvasArea};

    return (
        <View
            style={[styles.w100, styles.h100, styles.overflowHidden]}
            pointerEvents="none"
        >
            {/* <div> is required here because `transformOrigin` is a CSS-only property unsupported by React Native's
                View. The oversample-then-scale technique relies on it to anchor the downscale to the top-left corner. */}
            <div
                ref={observeOversampleWidth}
                style={oversampleContainerStyle}
                // react-pdf's Thumbnail is an unnamed `<a href="#">`; this preview is decorative, so keep it out of the tab order
                inert
            >
                {/* Only the visible page is drawn. PDFPreviewer measures every page before showing any, which takes
                    tens of seconds on long PDFs and isn't needed when one page is shown at a time. */}
                {oversampleWidth > 0 && (
                    <Document
                        file={fileURL}
                        options={options}
                        loading={null}
                        error={null}
                        onLoadSuccess={(document: SharedReceiptDocument & {numPages: number}) => {
                            setLoadedReceipt({fileURL, document, numPages: document.numPages});
                            onLoadSuccess?.();
                        }}
                        onLoadError={handleLoadError}
                        // The full-screen viewer asks for the password. Here the thumbnail stays instead of a browser prompt.
                        onPassword={handleLoadError}
                    >
                        {renderedPage !== undefined && (
                            <ReceiptPDFPage
                                key={renderedPage}
                                pageNumber={renderedPage}
                                width={pageWidth}
                                centeringHeight={centeringHeight}
                                onError={handleLoadError}
                                {...canvasLimits}
                            />
                        )}
                        {page !== renderedPage && (
                            <ReceiptPDFPage
                                key={page}
                                pageNumber={page}
                                width={pageWidth}
                                centeringHeight={centeringHeight}
                                onRenderSuccess={() => setRenderedPageState({fileURL, page})}
                                onError={handleLoadError}
                                {...canvasLimits}
                            />
                        )}
                    </Document>
                )}
            </div>
        </View>
    );
}

export default ReceiptPDFOverlay;
