import ActivityIndicator from '@components/ActivityIndicator';
import Badge from '@components/Badge';
import PressableWithoutFocus from '@components/Pressable/PressableWithoutFocus';
import ReceiptImage from '@components/ReceiptImage';
import LocalPDFReceiptPreview, {PreparePDFViewer} from '@components/ReportActionItem/LocalPDFReceiptPreview';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import type {IOUAction, IOUType} from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {ReceiptSource} from '@src/types/onyx/Transaction';

import type {LayoutChangeEvent, StyleProp, ViewStyle} from 'react-native';

import {Str} from 'expensify-common';
import React, {useState} from 'react';
import {View} from 'react-native';

type ConfirmationReceiptThumbnailProps = {
    /** ID of the transaction whose receipt is being previewed */
    transactionID: string | undefined;

    /** ID of the report the transaction belongs to */
    reportID: string;

    /** Action being performed on the transaction (drives navigation target) */
    action: IOUAction;

    /** Type of IOU being confirmed (drives navigation target) */
    iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;

    /** Whether the receipt is editable; switches navigation between preview and view-only routes */
    isReceiptEditable: boolean;

    /** Whether the receipt should be displayable (false suppresses navigation on press) */
    shouldDisplayReceipt: boolean;

    /** Whether the receipt is currently being stitched / loaded */
    isLoadingReceipt: boolean;

    /** Whether compact mode is active (drives container styling and onLayout wiring) */
    isCompactMode: boolean;

    /** Whether the receipt source is a local file (vs. a remote URI) */
    isLocalFile: boolean | undefined;

    /** Whether the resolved source is a thumbnail (suppresses press for non-PDF case) */
    isThumbnail: boolean | undefined;

    /** Extension of the receipt file (drives image rendering hints) */
    fileExtension: string | undefined;

    /** Filename of the receipt (used to detect PDF) */
    receiptFilename: string;

    /** Resolved thumbnail URL/path (used as the auth-required hint when present) */
    receiptThumbnail: string | undefined;

    /** Resolved receipt image URL (used as the PDF preview source) */
    resolvedReceiptImage: string | undefined;

    /** Stable image source captured for non-flashing display (from useReceiptThumbnailSource) */
    effectiveReceiptSource: ReceiptSource;

    /** Page count of the receipt, used to show a "Page 1 of N" badge on multi-page PDFs */
    receiptPageCount: number;

    /** How many photos a receipt taken over several pages has, used for the same badge */
    receiptPhotoPageCount?: number;

    /** Whether the active transaction is an odometer-driven distance request */
    isOdometerDistanceRequest: boolean;

    /** Whether the active transaction is a distance request (drives object-position behaviour) */
    isDistanceRequest: boolean;

    /** Generated map receipts are drawn as an e-receipt card, so their stored PDF page count is never shown */
    isMapDistanceRequest: boolean;

    /** Compact-mode container style (undefined when not in compact mode) */
    compactReceiptContainerStyle: StyleProp<ViewStyle> | undefined;

    onPDFLoadError?: () => void;

    /** Callback when the PDF requests a password */
    onPDFPassword?: () => void;

    /** Callback when the PDF thumbnail finishes rendering, used to end the receipt-load span */
    onPDFLoadSuccess?: () => void;

    /** Layout callback used in compact mode to capture container width */
    onCompactReceiptContainerLayout: (event: LayoutChangeEvent) => void;

    /** Image-load callback that captures aspect ratio and ends the receipt-load span */
    onReceiptLoad: (event?: {nativeEvent: {width: number; height: number}}) => void;

    /** Controls drawn over the receipt, e.g. the Add page button */
    children?: React.ReactNode;
};

function ConfirmationReceiptThumbnail({
    transactionID,
    reportID,
    action,
    iouType,
    isReceiptEditable,
    shouldDisplayReceipt,
    isLoadingReceipt,
    isCompactMode,
    isLocalFile,
    isThumbnail,
    fileExtension,
    receiptFilename,
    receiptThumbnail,
    resolvedReceiptImage,
    effectiveReceiptSource,
    receiptPageCount,
    receiptPhotoPageCount = 0,
    isOdometerDistanceRequest,
    isDistanceRequest,
    isMapDistanceRequest,
    compactReceiptContainerStyle,
    onPDFLoadError,
    onPDFPassword,
    onPDFLoadSuccess,
    onCompactReceiptContainerLayout,
    onReceiptLoad,
    children,
}: ConfirmationReceiptThumbnailProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [isReceiptLoaded, setIsReceiptLoaded] = useState(false);

    // A local PDF has no server pageCount until it is uploaded, so we read it from the rendered document.
    // The count is stamped with the source it was measured from, so a replaced receipt never inherits it.
    const [detectedPDF, setDetectedPDF] = useState<{source: string | undefined; pageCount: number}>({source: undefined, pageCount: 0});
    if (detectedPDF.source !== resolvedReceiptImage) {
        setDetectedPDF({source: resolvedReceiptImage, pageCount: 0});
    }

    // Stitching replaces the receipt, so drop the loaded flag and detected count or the badge sits on the spinner.
    if (isLoadingReceipt && (isReceiptLoaded || detectedPDF.pageCount > 0)) {
        setIsReceiptLoaded(false);
        setDetectedPDF({source: resolvedReceiptImage, pageCount: 0});
    }

    const receiptContainerStyle = isCompactMode && compactReceiptContainerStyle ? compactReceiptContainerStyle : styles.expenseViewImageSmall;
    const receiptThumbnailStyle = [styles.h100, styles.flex1];
    const isPDF = isLocalFile && Str.isPDF(receiptFilename);
    const isPhotoPageReceipt = receiptPhotoPageCount > 1;
    const pdfPageCount = receiptPageCount || (detectedPDF.source === resolvedReceiptImage ? detectedPDF.pageCount : 0);
    const effectiveReceiptPageCount = isPhotoPageReceipt ? receiptPhotoPageCount : pdfPageCount;
    const shouldShowReceiptPageCount = effectiveReceiptPageCount > 1 && (isPhotoPageReceipt || Str.isPDF(receiptFilename)) && !isLoadingReceipt && isReceiptLoaded && !isMapDistanceRequest;

    const resetDetectedPDF = () => {
        setIsReceiptLoaded(false);
        setDetectedPDF({source: resolvedReceiptImage, pageCount: 0});
    };

    const navigateToReceipt = () => {
        if (!transactionID) {
            return;
        }
        Navigation.navigate(
            isReceiptEditable ? ROUTES.MONEY_REQUEST_RECEIPT_PREVIEW.getRoute(reportID, transactionID, action, iouType) : ROUTES.TRANSACTION_RECEIPT.getRoute(reportID, transactionID),
        );
    };

    return (
        <View
            style={[styles.moneyRequestImage, receiptContainerStyle, isLoadingReceipt && [styles.justifyContentCenter, styles.alignItemsCenter]]}
            onLayout={isCompactMode ? onCompactReceiptContainerLayout : undefined}
        >
            {isLoadingReceipt && <ActivityIndicator />}
            {!isLoadingReceipt &&
                (isPDF ? (
                    <PressableWithoutFocus
                        onPress={navigateToReceipt}
                        accessibilityRole={CONST.ROLE.BUTTON}
                        accessibilityLabel={translate('accessibilityHints.viewAttachment')}
                        sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.PDF_RECEIPT_THUMBNAIL}
                        disabled={!shouldDisplayReceipt}
                        disabledStyle={styles.cursorDefault}
                        style={styles.h100}
                    >
                        <LocalPDFReceiptPreview
                            // Remount per source so a renderer still loading the replaced file can't report through the new file's callbacks.
                            key={resolvedReceiptImage}
                            // eslint-disable-next-line @typescript-eslint/non-nullable-type-assertion-style -- resolvedReceiptImage is guaranteed string when isLocalFile + PDF
                            sourceURL={resolvedReceiptImage as string}
                            onLoadFailure={() => {
                                resetDetectedPDF();
                                onPDFLoadError?.();
                            }}
                            onPassword={() => {
                                resetDetectedPDF();
                                onPDFPassword?.();
                            }}
                            onLoadSuccess={(pageCount) => {
                                setIsReceiptLoaded(true);
                                setDetectedPDF({source: resolvedReceiptImage, pageCount: pageCount ?? 0});
                                onPDFLoadSuccess?.();
                            }}
                        >
                            {shouldDisplayReceipt && <PreparePDFViewer />}
                        </LocalPDFReceiptPreview>
                    </PressableWithoutFocus>
                ) : (
                    <PressableWithoutFocus
                        onPress={navigateToReceipt}
                        disabled={!shouldDisplayReceipt || isThumbnail}
                        accessibilityRole={CONST.ROLE.BUTTON}
                        accessibilityLabel={translate('accessibilityHints.viewAttachment')}
                        sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.RECEIPT_THUMBNAIL}
                        disabledStyle={styles.cursorDefault}
                        style={receiptThumbnailStyle}
                    >
                        <ReceiptImage
                            isThumbnail={isThumbnail}
                            source={effectiveReceiptSource}
                            isAuthTokenRequired={!!receiptThumbnail && !isLocalFile}
                            fileExtension={fileExtension}
                            shouldUseThumbnailImage
                            shouldUseInitialObjectPosition={isDistanceRequest}
                            shouldUseFullHeight={isCompactMode}
                            onLoad={(event) => {
                                setIsReceiptLoaded(true);
                                onReceiptLoad(event);
                            }}
                            resizeMode={isOdometerDistanceRequest ? 'contain' : undefined}
                        />
                    </PressableWithoutFocus>
                ))}
            {shouldShowReceiptPageCount && (
                <Badge
                    text={
                        isPhotoPageReceipt
                            ? translate('common.currentOfTotal', {current: CONST.RECEIPT.FIRST_PDF_PAGE, total: effectiveReceiptPageCount})
                            : translate('receipt.pageCount', {page: CONST.RECEIPT.FIRST_PDF_PAGE, pageCount: effectiveReceiptPageCount})
                    }
                    badgeStyles={[styles.receiptPageCountBadge, styles.pointerEventsNone]}
                />
            )}
            {!isLoadingReceipt && children}
        </View>
    );
}

export default ConfirmationReceiptThumbnail;
