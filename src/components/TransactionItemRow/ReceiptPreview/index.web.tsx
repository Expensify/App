import ActivityIndicator from '@components/ActivityIndicator';
import DistanceEReceipt from '@components/DistanceEReceipt';
import EReceiptWithSizeCalculation from '@components/EReceiptWithSizeCalculation';
import type {ImageOnLoadEvent} from '@components/Image/types';

import useCachedAuthImage from '@hooks/useCachedAuthImage';
import useDebouncedState from '@hooks/useDebouncedState';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import {hasReceiptSource, isDistanceRequest, isManualDistanceRequest, isPerDiemRequest} from '@libs/TransactionUtils';

import variables from '@styles/variables';

import Image from '@src/components/Image';
import CONST from '@src/CONST';

import type {LayoutChangeEvent} from 'react-native';

import React, {useEffect, useRef, useState} from 'react';
import ReactDOM from 'react-dom';
import {PixelRatio, StyleSheet, View} from 'react-native';
import Animated, {FadeIn, FadeOut} from 'react-native-reanimated';

import type ReceiptPreviewProps from './types';

import getAnchoredPreviewPosition from './getAnchoredPreviewPosition';

/** The server's thumbnail fits the receipt in 1024px on its longest side, so a long receipt gets a narrow thumbnail */
const THUMBNAIL_LONGEST_SIDE = 1024;

type PlaceholderLoadResult = {
    /** Small image that finished loading or failed */
    source: ReceiptPreviewProps['placeholderSource'];

    /** Its width divided by its height, when it loaded */
    aspectRatio?: number;
};

function ReceiptPreview({source, placeholderSource, fallbackSource, hovered, isEReceipt = false, transactionItem, anchorPosition}: ReceiptPreviewProps) {
    const isDistanceEReceipt = isDistanceRequest(transactionItem) && !isManualDistanceRequest(transactionItem);
    const isPerDiemEReceipt = isPerDiemRequest(transactionItem) && !hasReceiptSource(transactionItem) && !!transactionItem.transactionID;
    const styles = useThemeStyles();
    const [eReceiptScaleFactor, setEReceiptScaleFactor] = useState(0);
    const [imageAspectRatio, setImageAspectRatio] = useState<string | number | undefined>(undefined);
    const [distanceEReceiptAspectRatio, setDistanceEReceiptAspectRatio] = useState<string | number | undefined>(undefined);
    const [shouldShow, debounceShouldShow, setShouldShow] = useDebouncedState(false, CONST.TIMING.SHOW_HOVER_PREVIEW_DELAY);
    // Not shouldUseNarrowLayout, so rows in a narrow RHP get the preview too.
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();
    const hasMeasured = useRef(false);
    const {windowWidth, windowHeight} = useWindowDimensions();
    const [isLoading, setIsLoading] = useState(true);
    const [failedSource, setFailedSource] = useState<ReceiptPreviewProps['source']>();
    const [placeholderLoadResult, setPlaceholderLoadResult] = useState<PlaceholderLoadResult>();
    // Measured preview height, used to clamp the vertical position so a tall receipt never runs off the bottom edge.
    const [previewHeight, setPreviewHeight] = useState(0);

    const handleDistanceEReceiptLayout = (e: LayoutChangeEvent) => {
        if (hasMeasured.current) {
            return;
        }
        hasMeasured.current = true;

        const {height, width} = e.nativeEvent.layout;
        if (height === 0) {
            // on the initial layout, measured height is 0, so we want to set everything on the second one
            hasMeasured.current = false;
            return;
        }
        if (height * eReceiptScaleFactor > windowHeight - CONST.RECEIPT_PREVIEW_TOP_BOTTOM_MARGIN) {
            setDistanceEReceiptAspectRatio(variables.eReceiptBGHWidth / (windowHeight - CONST.RECEIPT_PREVIEW_TOP_BOTTOM_MARGIN));
            return;
        }
        setDistanceEReceiptAspectRatio(variables.eReceiptBGHWidth / height);
        setEReceiptScaleFactor(width / variables.eReceiptBGHWidth);
    };

    const updateImageAspectRatio = (width: number, height: number) => {
        if (!source) {
            return;
        }

        setImageAspectRatio(height ? width / height : 'auto');
    };

    const shouldShowImage = !!source && !(isEReceipt || isDistanceEReceipt || isPerDiemEReceipt);
    const hasSeparateFullPhoto = !!fallbackSource && fallbackSource !== source;

    // Opening a receipt leaves its full photo in the browser cache, and that copy is sharper than any thumbnail, so the preview uses it instead of downloading one.
    // The lookup starts with the hover, so it is normally done before the preview opens.
    const fullPhotoURI = hasSeparateFullPhoto && typeof fallbackSource === 'string' ? fallbackSource : undefined;
    const {cachedUri, isChecking: isCheckingCache} = useCachedAuthImage(fullPhotoURI, shouldShow && shouldShowImage && !isSmallScreenWidth);
    const cachedFullPhoto = cachedUri !== failedSource ? cachedUri : undefined;

    // The small image has the receipt's shape, so the preview waits for it to choose between the 1024px thumbnail and the full photo.
    const canChooseByShape = !!placeholderSource && hasSeparateFullPhoto;
    const hasPlaceholderSettled = placeholderLoadResult?.source === placeholderSource;
    const isWaitingForPlaceholder = canChooseByShape && !cachedFullPhoto && !hasPlaceholderSettled;
    const placeholderAspectRatio = hasPlaceholderSettled ? placeholderLoadResult?.aspectRatio : undefined;
    // A long receipt's thumbnail is narrower than the preview on this screen, so it would be stretched and look blurry. Those load the full photo.
    const isThumbnailTooNarrow =
        canChooseByShape && !!placeholderAspectRatio && THUMBNAIL_LONGEST_SIDE * Math.min(placeholderAspectRatio, 1) < variables.receiptPreviewWidth * PixelRatio.get();

    // Once the 1024px thumbnail has failed, the preview loads the full photo and doesn't go back to the thumbnail, even if the full photo fails too.
    // A long receipt never tries the thumbnail, so its full photo counts as the fallback here as well.
    const hasThumbnailFailed = failedSource === source || (!!fallbackSource && failedSource === fallbackSource);
    const serverSource = (hasThumbnailFailed || isThumbnailTooNarrow) && fallbackSource ? fallbackSource : source;
    const imageSource = cachedFullPhoto ?? serverSource;
    const willLoadFallback = !!cachedFullPhoto || (imageSource === source && hasSeparateFullPhoto);

    const handleLoad = (e: ImageOnLoadEvent) => {
        const {width, height} = e.nativeEvent;
        updateImageAspectRatio(width, height);
        setIsLoading(false);
        // An image that failed can load later, e.g. back online. It is no longer failed, but the full photo stays the one shown.
        // The image keeps the handlers from when it mounted, so this reads the current failure instead of `failedSource`.
        setFailedSource((currentFailedSource) => {
            if (currentFailedSource !== imageSource) {
                return currentFailedSource;
            }
            return imageSource === source ? undefined : source;
        });
    };

    const savePlaceholderShape = (e: ImageOnLoadEvent) => {
        const {width, height} = e.nativeEvent;
        updateImageAspectRatio(width, height);
        setPlaceholderLoadResult({
            source: placeholderSource,
            aspectRatio: height ? width / height : undefined,
        });
    };

    const handleError = () => {
        setFailedSource(imageSource);
        // Another image starts loading next, so the spinner and the small image stay until it has loaded.
        if (willLoadFallback) {
            return;
        }
        setIsLoading(false);
    };

    useEffect(() => {
        setShouldShow(hovered);
    }, [hovered, setShouldShow]);

    if (isSmallScreenWidth || !debounceShouldShow || !shouldShow || (!source && !isEReceipt && !isDistanceEReceipt && !isPerDiemEReceipt)) {
        return null;
    }

    const shouldShowDistanceEReceipt = isDistanceEReceipt && !isEReceipt && !isPerDiemEReceipt;
    const sourceObject = typeof imageSource === 'string' ? {uri: imageSource} : imageSource;
    // The small image also stays when the shown image failed, so the user still sees the receipt. It never covers for a cached full photo, which is ready at once.
    const shouldShowPlaceholder = !!placeholderSource && !isCheckingCache && !cachedFullPhoto && (isLoading || failedSource === imageSource || isWaitingForPlaceholder);
    const placeholderObject = typeof placeholderSource === 'string' ? {uri: placeholderSource} : placeholderSource;

    let imageKey = imageSource === source ? 'source' : 'fallback';
    if (cachedFullPhoto) {
        imageKey = 'cached';
    }

    const anchoredPositionStyle = getAnchoredPreviewPosition(anchorPosition, windowWidth, windowHeight, previewHeight);

    return ReactDOM.createPortal(
        <Animated.View
            entering={FadeIn.duration(CONST.TIMING.SHOW_HOVER_PREVIEW_ANIMATION_DURATION)}
            exiting={FadeOut.duration(CONST.TIMING.SHOW_HOVER_PREVIEW_ANIMATION_DURATION)}
            onLayout={(e) => setPreviewHeight(e.nativeEvent.layout.height)}
            style={[styles.receiptPreview, styles.flexColumn, styles.alignItemsCenter, styles.justifyContentStart, anchoredPositionStyle]}
        >
            {shouldShowImage ? (
                <View style={[styles.w100]}>
                    {shouldShowPlaceholder && (
                        <Image
                            source={placeholderObject}
                            style={[styles.pAbsolute, styles.w100, styles.h100]}
                            onLoad={savePlaceholderShape}
                            // Without the small image's shape the preview loads the 1024px thumbnail, and the full photo if that fails.
                            // A shape read on an earlier hover is kept, so a later failure doesn't switch a long receipt to the thumbnail.
                            onError={() => setPlaceholderLoadResult((currentResult) => (currentResult?.source === placeholderSource ? currentResult : {source: placeholderSource}))}
                            isAuthTokenRequired
                            accessibilityIgnoresInvertColors
                        />
                    )}
                    {(isLoading || isCheckingCache) && (
                        <View style={[StyleSheet.absoluteFill, styles.justifyContentCenter, styles.alignItemsCenter]}>
                            <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                        </View>
                    )}

                    <View style={[styles.w100, {aspectRatio: imageAspectRatio ?? 1}]}>
                        {!isCheckingCache && !isWaitingForPlaceholder && (
                            <Image
                                // A new image for the fallback, because the failed one would download the photo twice.
                                key={imageKey}
                                source={sourceObject}
                                style={[styles.w100, styles.h100]}
                                onLoadStart={() => {
                                    if (isLoading) {
                                        return;
                                    }
                                    setIsLoading(true);
                                }}
                                onError={handleError}
                                onLoad={handleLoad}
                                isAuthTokenRequired
                                accessibilityIgnoresInvertColors
                            />
                        )}
                    </View>
                </View>
            ) : (
                <View style={styles.receiptPreviewEReceiptsContainer}>
                    {shouldShowDistanceEReceipt && (
                        <View
                            onLayout={handleDistanceEReceiptLayout}
                            style={[
                                {
                                    transformOrigin: 'center',
                                    scale: eReceiptScaleFactor,
                                    aspectRatio: distanceEReceiptAspectRatio,
                                },
                            ]}
                        >
                            <DistanceEReceipt
                                transaction={transactionItem}
                                hoverPreview
                            />
                        </View>
                    )}
                    {!shouldShowDistanceEReceipt && isPerDiemEReceipt && (
                        <EReceiptWithSizeCalculation
                            transactionID={transactionItem.transactionID}
                            shouldUseAspectRatio
                            receiptType="perDiem"
                        />
                    )}
                    {!shouldShowDistanceEReceipt && !isPerDiemEReceipt && (
                        <EReceiptWithSizeCalculation
                            transactionID={transactionItem.transactionID}
                            transactionItem={transactionItem}
                            shouldUseAspectRatio
                        />
                    )}
                </View>
            )}
        </Animated.View>,
        document.body,
    );
}

export default ReceiptPreview;
