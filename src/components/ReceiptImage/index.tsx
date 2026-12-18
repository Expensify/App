import DeferredImageWithLoading from '@components/DeferredImageWithLoading';
import EReceiptStaticThumbnail from '@components/EReceiptStaticThumbnail';
import EReceiptThumbnail from '@components/EReceiptThumbnail';
import type {IconSize} from '@components/EReceiptThumbnail';
import EReceiptWithSizeCalculation from '@components/EReceiptWithSizeCalculation';
import type {FullScreenLoadingIndicatorIconSize} from '@components/FullscreenLoadingIndicator';
import type {ExpoImageStyle} from '@components/Image/types';
import ReceiptEmptyState from '@components/ReceiptEmptyState';
import LocalPDFReceiptPreview from '@components/ReportActionItem/LocalPDFReceiptPreview';
import type {TransactionListItemType} from '@components/Search/SearchList/ListItem/types';
import ThumbnailImage from '@components/ThumbnailImage';

import useThemeStyles from '@hooks/useThemeStyles';

import getImageRecyclingKey from '@libs/getImageRecyclingKey';

import CONST from '@src/CONST';
import type {Transaction} from '@src/types/onyx';
import type {ReceiptSource} from '@src/types/onyx/Transaction';
import type IconAsset from '@src/types/utils/IconAsset';

import type {ImageProps, StyleProp, ViewStyle} from 'react-native';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

import shouldUseAspectRatioForEReceipts from './shouldUseAspectRatioForEReceipts';

// It is used to avoid updating the image width in a loop.
const MIN_UPDATE_WIDTH_DIFF = 1000;

type ReceiptImageProps = (
    | {
          /** Transaction ID of the transaction the receipt belongs to */
          transactionID: string;

          isEReceipt: boolean;

          /** Whether it is receipt preview thumbnail we are displaying */
          isThumbnail?: boolean;

          /** Url of the receipt image */
          source?: ReceiptSource;

          isPDFThumbnail?: false;
      }
    | {
          transactionID?: string;
          isEReceipt?: boolean;
          isThumbnail: boolean;
          source?: ReceiptSource;
          isPDFThumbnail?: false;
      }
    | {
          transactionID?: string;
          isEReceipt?: boolean;
          isThumbnail?: boolean;
          source: ReceiptSource;
          isPDFThumbnail?: false;
      }
    | {
          transactionID?: string;
          isEReceipt?: boolean;
          isThumbnail?: boolean;
          source: ReceiptSource;
          isPDFThumbnail?: false;
      }
    | {
          transactionID?: string;
          isEReceipt?: boolean;
          isThumbnail?: boolean;
          source?: string;
          isPDFThumbnail: true;
      }
) & {
    /** Whether we should display the receipt with ThumbnailImage component */
    shouldUseThumbnailImage?: boolean;

    /** Whether we should display the receipt with initial object position */
    shouldUseInitialObjectPosition?: boolean;

    /** Whether the receipt image requires an authToken */
    isAuthTokenRequired?: boolean;

    fileExtension?: string;

    /** number of images displayed in the same parent container */
    iconSize?: IconSize;

    loadingIconSize?: FullScreenLoadingIndicatorIconSize;
    loadingIndicatorStyles?: StyleProp<ViewStyle>;
    thumbnailContainerStyles?: StyleProp<ViewStyle>;

    /** If the image fails to load – show the provided fallback icon */
    fallbackIcon?: IconAsset;

    fallbackIconSize?: number;
    fallbackIconColor?: string;

    /** The background color of fallback icon */
    fallbackIconBackground?: string;

    isEmptyReceipt?: boolean;

    isPerDiemRequest?: boolean;

    /** The transaction data in search */
    transactionItem?: TransactionListItemType | Transaction;

    /** Whether the receipt empty state should extend to the full height of the container. */
    shouldUseFullHeight?: boolean;

    /** Callback to be called when the image loads */
    onLoad?: (event?: {nativeEvent: {width: number; height: number}}) => void;

    /** Callback to be called when the image fails to load */
    onLoadFailure?: () => void;

    resizeMode?: ImageProps['resizeMode'];
    style?: StyleProp<ViewStyle & ExpoImageStyle>;

    /** Low-resolution URI shown as a placeholder while the full image loads */
    previewUri?: string;
};

function ReceiptImage({
    transactionID,
    isPDFThumbnail,
    isThumbnail = false,
    shouldUseThumbnailImage = false,
    isEReceipt = false,
    source,
    isAuthTokenRequired,
    fileExtension,
    iconSize,
    loadingIconSize,
    fallbackIcon,
    fallbackIconSize,
    shouldUseInitialObjectPosition = false,
    fallbackIconColor,
    fallbackIconBackground,
    isEmptyReceipt = false,
    transactionItem,
    isPerDiemRequest,
    shouldUseFullHeight,
    loadingIndicatorStyles,
    thumbnailContainerStyles,
    onLoad,
    onLoadFailure,
    resizeMode,
    style,
    previewUri,
}: ReceiptImageProps) {
    const styles = useThemeStyles();
    const [receiptImageWidth, setReceiptImageWidth] = useState<number | undefined>(undefined);
    const lastUpdateWidthTimestampRef = useRef(new Date().getTime());

    if (isEmptyReceipt) {
        return (
            <ReceiptEmptyState
                isThumbnail
                disabled
                shouldUseFullHeight={shouldUseFullHeight}
                onLoad={onLoad}
            />
        );
    }

    if (isPDFThumbnail) {
        return (
            <LocalPDFReceiptPreview
                sourceURL={source ?? ''}
                shouldUseFullHeight={shouldUseFullHeight}
                onLoadSuccess={() => onLoad?.()}
                onLoadFailure={onLoadFailure}
            />
        );
    }

    if (isEReceipt && !isPerDiemRequest) {
        if (shouldUseThumbnailImage && transactionItem) {
            return (
                <EReceiptStaticThumbnail
                    transactionItem={transactionItem}
                    style={style}
                />
            );
        }
        return (
            <EReceiptWithSizeCalculation
                transactionID={transactionID}
                transactionItem={transactionItem}
                shouldUseAspectRatio={shouldUseFullHeight && shouldUseAspectRatioForEReceipts}
                onLoad={onLoad}
            />
        );
    }

    if (isThumbnail || (isEReceipt && isPerDiemRequest)) {
        const props = isThumbnail && {fileExtension, isReceiptThumbnail: true};
        return (
            <View style={style ?? [styles.w100, styles.h100]}>
                <EReceiptThumbnail
                    transactionID={transactionID}
                    iconSize={iconSize}
                    {...props}
                />
            </View>
        );
    }

    if (shouldUseThumbnailImage) {
        return (
            <ThumbnailImage
                previewSourceURL={source ?? ''}
                previewUri={previewUri}
                style={[styles.w100, styles.h100, style, thumbnailContainerStyles]}
                isAuthTokenRequired={isAuthTokenRequired ?? false}
                shouldDynamicallyResize={false}
                loadingIconSize={loadingIconSize}
                loadingIndicatorStyles={loadingIndicatorStyles}
                fallbackIcon={fallbackIcon}
                fallbackIconSize={fallbackIconSize}
                fallbackIconColor={fallbackIconColor}
                fallbackIconBackground={fallbackIconBackground}
                objectPosition={shouldUseInitialObjectPosition ? CONST.IMAGE_OBJECT_POSITION.INITIAL : CONST.IMAGE_OBJECT_POSITION.TOP}
                onLoad={onLoad}
                onLoadFailure={onLoadFailure}
                resizeMode={resizeMode}
            />
        );
    }

    const imageSource = typeof source === 'string' ? {uri: source} : source;

    return (
        <DeferredImageWithLoading
            // Remount on a new source so the next receipt in the same pane doesn't inherit the old load state
            key={getImageRecyclingKey(imageSource)}
            onLayout={(e) => {
                if (e.nativeEvent.layout.width !== receiptImageWidth && e.timeStamp - lastUpdateWidthTimestampRef.current > MIN_UPDATE_WIDTH_DIFF) {
                    setReceiptImageWidth(e.nativeEvent.layout.width);
                }
                lastUpdateWidthTimestampRef.current = e.timeStamp;
            }}
            source={imageSource}
            style={[style, styles.overflowHidden]}
            isAuthTokenRequired={!!isAuthTokenRequired}
            loadingIconSize={loadingIconSize}
            loadingIndicatorStyles={loadingIndicatorStyles}
            shouldShowOfflineIndicator={false}
            objectPosition={shouldUseInitialObjectPosition ? CONST.IMAGE_OBJECT_POSITION.INITIAL : CONST.IMAGE_OBJECT_POSITION.TOP}
            onLoad={onLoad}
            shouldCalculateAspectRatioForWideImage={shouldUseFullHeight}
            imageWidthToCalculateHeight={receiptImageWidth}
            onError={onLoadFailure}
            resizeMode={resizeMode}
            previewUri={previewUri}
        />
    );
}

export type {ReceiptImageProps};
export default ReceiptImage;
