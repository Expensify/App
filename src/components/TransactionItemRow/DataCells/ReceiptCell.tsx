import ImageLoadEventContext from '@components/ImageLoadEventContext';
import ReceiptImage from '@components/ReceiptImage';
import ReceiptPreview from '@components/TransactionItemRow/ReceiptPreview';
import type {AnchorPosition} from '@components/TransactionItemRow/types';

import useHover from '@hooks/useHover';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalReceiptThumbnail from '@hooks/useLocalReceiptThumbnail';
import useOnyxState from '@hooks/useOnyxState';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {isLocalFile} from '@libs/fileDownload/FileUtils';
import ReceiptStorage from '@libs/ReceiptStorage';
import {getLastReceiptError, getThumbnailAndImageURIs} from '@libs/ReceiptUtils';
import {createReceiptImageLoadReporter} from '@libs/telemetry/ReceiptImageLoadLog';
import {hasReceiptSource, isPerDiemRequest, isReceiptBeingScanned} from '@libs/TransactionUtils';
import tryResolveUrlFromApiRoot from '@libs/tryResolveUrlFromApiRoot';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import type {ComponentRef} from 'react';
import type {ViewStyle} from 'react-native';

import {Str} from 'expensify-common';
import React, {useRef, useState} from 'react';
import {View} from 'react-native';

function ReceiptCell({
    transactionItem,
    isSelected,
    style,
    shouldUseNarrowLayout,
    shouldShowPreview = true,
}: {
    transactionItem: Transaction;
    isSelected: boolean;
    style?: ViewStyle;
    shouldUseNarrowLayout?: boolean;
    /** Whether the hovered receipt preview may be shown. Set to false to dismiss it (e.g. when the screen is no longer focused). */
    shouldShowPreview?: boolean;
}) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const isLargeScreenWidth = !shouldUseNarrowLayout;
    const icons = useMemoizedLazyExpensifyIcons(['Receipt']);
    const backgroundStyles = isSelected ? StyleUtils.getBackgroundColorStyle(theme.buttonHoveredBG) : StyleUtils.getBackgroundColorStyle(theme.border);
    const {hovered, bind} = useHover();
    // Lazily mount ReceiptPreview on first hover and keep it mounted afterward.
    // ReceiptPreview handles its own visibility via debounced state, so keeping it
    // mounted avoids re-creating the portal and reloading images on subsequent hovers.
    const [shouldMountPreview, setShouldMountPreview] = useState(false);
    const cellRef = useRef<ComponentRef<typeof View>>(null);
    // The preview is a document.body portal, so it needs the hovered cell's window position to
    // anchor itself beside the row instead of sitting fixed in the upper-left corner.
    const [previewAnchor, setPreviewAnchor] = useState<AnchorPosition>();
    const [failedLocalPreview, setFailedLocalPreview] = useState<{transactionID: string; localUri: string; thumbnail: string}>();
    // Search snapshots do not contain this device-only field, even after a receipt has uploaded.
    const liveLocalSource = useOnyxState((state) => state[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionItem.transactionID}`]?.receipt?.localSource, {shouldUseLiveData: true});

    const handleMouseEnter = () => {
        if (!shouldMountPreview) {
            setShouldMountPreview(true);
        }
        cellRef.current?.measureInWindow((left, top, width, height) => setPreviewAnchor({left, top, width, height}));
        bind.onMouseEnter();
    };

    const isMissingReceiptSource = !hasReceiptSource(transactionItem);
    const isEReceipt = transactionItem.hasEReceipt && isMissingReceiptSource;
    const isPerDiem = isPerDiemRequest(transactionItem) && isMissingReceiptSource;
    const receiptURIs = getThumbnailAndImageURIs(transactionItem, null, null);
    const filename = receiptURIs.filename ?? '';

    // Use 320px thumbnail for the receipt cell image
    const serverThumbnail = receiptURIs.thumbnail320 ?? receiptURIs.thumbnail;
    const localImageUri = typeof receiptURIs.image === 'string' ? receiptURIs.image : undefined;
    // The server thumbnail may not be ready during a scan, so the photo on this device wins then. After the scan it may be out of date,
    // ie when the receipt was replaced on another device. A receipt error has its own file to show instead.
    const preservedLocalUri =
        isReceiptBeingScanned(transactionItem) && !isMissingReceiptSource && !getLastReceiptError(transactionItem) ? ReceiptStorage.resolve(liveLocalSource) : undefined;
    let localPreviewUri = receiptURIs.isLocalFile ? localImageUri : undefined;
    if (preservedLocalUri && isLocalFile(preservedLocalUri)) {
        localPreviewUri = preservedLocalUri;
    }
    const isLocalReceipt = !!(localPreviewUri && Str.isImage(filename));
    const {thumbnailUri: localThumbnail, isGenerating} = useLocalReceiptThumbnail(isLocalReceipt ? localPreviewUri : undefined, isLocalReceipt);
    // The failure belongs to one image, so a reused row or a new receipt tries its own local thumbnail again
    const hasLocalPreviewFailed =
        failedLocalPreview?.transactionID === transactionItem.transactionID && failedLocalPreview?.localUri === localPreviewUri && failedLocalPreview?.thumbnail === localThumbnail;
    const shouldUseLocalThumbnail = isLocalReceipt && !!localThumbnail && !hasLocalPreviewFailed;
    let source = tryResolveUrlFromApiRoot(serverThumbnail ?? receiptURIs.image ?? '');
    if (shouldUseLocalThumbnail) {
        source = localThumbnail;
    } else if (isLocalReceipt && isGenerating) {
        // A local receipt is either not uploaded or still being scanned, so the server has nothing to show yet.
        source = '';
    }

    const markLocalPreviewAsFailed = () => {
        if (!shouldUseLocalThumbnail || !localPreviewUri || !localThumbnail) {
            return;
        }
        setFailedLocalPreview({transactionID: transactionItem.transactionID, localUri: localPreviewUri, thumbnail: localThumbnail});
    };

    // The hovered preview is 380px wide, so the 1024px thumbnail is enough unless the receipt is long. A receipt that hasn't been uploaded yet only has its local file.
    const previewImageURI = receiptURIs.isLocalFile && Str.isImage(filename) ? receiptURIs.image : receiptURIs.thumbnail;
    const previewSource = tryResolveUrlFromApiRoot(previewImageURI ?? '');
    const previewFallbackSource = Str.isImage(filename) ? tryResolveUrlFromApiRoot(receiptURIs.image ?? '') : undefined;

    return (
        <View
            ref={cellRef}
            style={[
                StyleUtils.getWidthAndHeightStyle(isLargeScreenWidth ? variables.w28 : variables.h36, isLargeScreenWidth ? variables.h32 : variables.w40),
                StyleUtils.getBorderRadiusStyle(variables.componentBorderRadiusSmall),
                styles.overflowHidden,
                backgroundStyles,
                styles.userSelectNone,
                style,
            ]}
            dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={bind.onMouseLeave}
        >
            <ImageLoadEventContext.Provider value={createReceiptImageLoadReporter(transactionItem, 'list')}>
                <ReceiptImage
                    source={source}
                    isEReceipt={isEReceipt}
                    transactionID={transactionItem.transactionID}
                    shouldUseThumbnailImage
                    thumbnailContainerStyles={styles.bgTransparent}
                    isAuthTokenRequired
                    fallbackIcon={icons.Receipt}
                    fallbackIconSize={20}
                    fallbackIconColor={theme.icon}
                    fallbackIconBackground={isSelected ? theme.buttonHoveredBG : undefined}
                    iconSize="x-small"
                    loadingIconSize="small"
                    loadingIndicatorStyles={styles.receiptCellLoadingContainer}
                    transactionItem={transactionItem}
                    shouldUseInitialObjectPosition
                    isPerDiemRequest={isPerDiem}
                    onLoadFailure={markLocalPreviewAsFailed}
                />
            </ImageLoadEventContext.Provider>
            {shouldMountPreview && (
                <ReceiptPreview
                    source={previewSource}
                    placeholderSource={source}
                    fallbackSource={previewFallbackSource}
                    hovered={hovered && shouldShowPreview}
                    isEReceipt={!!isEReceipt}
                    transactionItem={transactionItem}
                    anchorPosition={previewAnchor}
                />
            )}
        </View>
    );
}

export default ReceiptCell;
