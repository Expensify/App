import ActivityIndicator from '@components/ActivityIndicator';
import AttachmentOfflineIndicator from '@components/AttachmentOfflineIndicator';
import {useAttachmentCarouselPagerActions, useAttachmentCarouselPagerState} from '@components/Attachments/AttachmentCarousel/Pager/AttachmentCarouselPagerContext';
import type {Attachment} from '@components/Attachments/types';
import Image from '@components/Image';
import RESIZE_MODES from '@components/Image/resizeModes';
import type {ImageOnLoadEvent} from '@components/Image/types';
import ImageLoadEventContext from '@components/ImageLoadEventContext';
import ImageLoadTimeoutNotice from '@components/ImageLoadTimeoutNotice';
import MultiGestureCanvas, {DEFAULT_ZOOM_RANGE} from '@components/MultiGestureCanvas';
import type {OnScaleChangedCallback, ZoomRange} from '@components/MultiGestureCanvas/types';
import {getCanvasFitScale} from '@components/MultiGestureCanvas/utils';

import useCanvasSize from '@hooks/useCanvasSize';
import useImageLoadStall from '@hooks/useImageLoadStall';
import type {ImageLoadStallReason} from '@hooks/useImageLoadStall';
import useNetwork from '@hooks/useNetwork';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {getPreviewContentSize} from '@libs/AttachmentThumbnailUtils';
import type {AttachmentPreview} from '@libs/AttachmentThumbnailUtils';
import {isLocalFile} from '@libs/fileDownload/FileUtils';

import CONST from '@src/CONST';
import type {Dimensions} from '@src/types/utils/Layout';

import type {StyleProp, ViewStyle} from 'react-native';

import React, {useContext, useEffect, useRef, useState} from 'react';
import {PixelRatio, StyleSheet, View} from 'react-native';
import {useSharedValue} from 'react-native-reanimated';

import NUMBER_OF_CONCURRENT_LIGHTBOXES from './numberOfConcurrentLightboxes';

const FALLBACK_OFFSET = 2;

// How long the thumbnail stays under the full image after the swap, so no blank frame shows while the full image is drawn
const PREVIEW_REMOVAL_DELAY_MS = 300;

const LOADING_CONTEXT = {context: 'Lightbox'};

const cachedImageDimensions = new Map<string | number, Dimensions | undefined>();

function getImagePriority(isActive: boolean, isLightboxVisible: boolean) {
    if (isActive) {
        return CONST.IMAGE_LOADING_PRIORITY.HIGH;
    }
    if (isLightboxVisible) {
        return CONST.IMAGE_LOADING_PRIORITY.NORMAL;
    }
    return CONST.IMAGE_LOADING_PRIORITY.LOW;
}

type LightboxProps = Pick<Attachment, 'attachmentID'> & {
    /** Whether source url requires authentication */
    isAuthTokenRequired?: boolean;

    /** URI to full-sized attachment, or a static image asset on native */
    uri: string | number;

    /** Already cached thumbnail of the same image, shown instead of a spinner until the full image loads */
    preview?: AttachmentPreview;

    /** Triggers whenever the zoom scale changes */
    onScaleChanged?: OnScaleChangedCallback;

    /** Handles errors while displaying the image */
    onError?: () => void;

    style?: StyleProp<ViewStyle>;

    /** Range of zoom that can be applied to the content by pinching or double tapping. */
    zoomRange?: Partial<ZoomRange>;
};

/**
 * On the native layer, we use a image library to handle zoom functionality
 */
function Lightbox({attachmentID, isAuthTokenRequired = false, uri, preview, onScaleChanged: onScaleChangedProp, onError, style, zoomRange = DEFAULT_ZOOM_RANGE}: LightboxProps) {
    const StyleUtils = useStyleUtils();
    const styles = useThemeStyles();

    /**
     * React hooks must be used in the render function of the component at top-level and unconditionally.
     * Therefore, in order to provide a default value for "isPagerScrolling" if the "AttachmentCarouselPagerContext" is not available,
     * we need to create a shared value that can be used in the render function.
     */
    const isPagerScrollingFallback = useSharedValue(false);
    const isScrollingEnabledFallback = useSharedValue(false);
    const {isOffline} = useNetwork();
    const reportImageLoadEvent = useContext(ImageLoadEventContext);

    const state = useAttachmentCarouselPagerState();
    const actions = useAttachmentCarouselPagerActions();
    let carouselContext;
    if (state === null || actions === null) {
        carouselContext = {
            isUsedInCarousel: false,
            isSingleCarouselItem: true,
            isPagerScrolling: isPagerScrollingFallback,
            isScrollEnabled: isScrollingEnabledFallback,
            page: 0,
            activePage: 0,
            onTap: () => {},
            onScaleChanged: () => {},
            onSwipeDown: () => {},
            pagerRef: undefined,
            pagerGesture: undefined,
            externalGestureHandler: undefined,
        };
    } else {
        const identifier = attachmentID ?? uri;
        const foundPage = state.pagerItems.findIndex((item) => (item.attachmentID ?? item.source) === identifier);
        carouselContext = {
            ...state,
            ...actions,
            isUsedInCarousel: !!state.pagerRef,
            isSingleCarouselItem: state.pagerItems.length === 1,
            page: foundPage === -1 ? 0 : foundPage,
        };
    }
    const {
        isUsedInCarousel,
        isSingleCarouselItem,
        isPagerScrolling,
        page,
        activePage,
        onTap,
        onScaleChanged: onScaleChangedContext,
        onSwipeDown,
        pagerGesture,
        isScrollEnabled,
        externalGestureHandler,
    } = carouselContext;

    /** Whether the Lightbox is used within an attachment carousel and there are more than one page in the carousel */
    const hasSiblingCarouselItems = isUsedInCarousel && !isSingleCarouselItem;
    const isActive = page === activePage;

    const {canvasSize, updateCanvasSize, isCanvasLoading} = useCanvasSize();

    const [contentSize, setInternalContentSize] = useState<Dimensions | undefined>(() => cachedImageDimensions.get(uri));
    const setContentSize = (newDimensions: Dimensions | undefined) => {
        setInternalContentSize(newDimensions);
        cachedImageDimensions.set(uri, newDimensions);
    };
    const updateContentSize = ({nativeEvent: {width, height}}: ImageOnLoadEvent) => {
        if (contentSize !== undefined) {
            return;
        }

        setContentSize({width, height});
    };

    const indexCanvasOffset = Math.floor((NUMBER_OF_CONCURRENT_LIGHTBOXES - 1) / 2) || 0;
    const isPageInRange = page >= activePage - indexCanvasOffset && page <= activePage + indexCanvasOffset;
    const isLightboxVisible = !hasSiblingCarouselItems || isPageInRange;

    const isFallbackInRange = !hasSiblingCarouselItems || Math.abs(page - activePage) <= FALLBACK_OFFSET;

    const [isLightboxImageLoaded, setLightboxImageLoaded] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [hasLoadFailed, setHasLoadFailed] = useState(false);
    const [hasLoadTimedOut, setHasLoadTimedOut] = useState(false);
    // On web the image keeps the onError it was first given, so handleError reads this ref, not the stale state.
    const hasLoadTimedOutRef = useRef(false);
    const updateLoadTimedOut = (value: boolean) => {
        hasLoadTimedOutRef.current = value;
        setHasLoadTimedOut(value);
    };
    const [reloadKey, setReloadKey] = useState(0);
    // Natural size of the loaded thumbnail, which gives the full image's orientation before it loads
    const [previewThumbnailSize, setPreviewThumbnailSize] = useState<Dimensions>();
    const [isLightboxImageDisplayed, setIsLightboxImageDisplayed] = useState(false);

    const isFallbackVisible = !hasSiblingCarouselItems ? !isLightboxVisible : !(isActive && isLightboxVisible && isLightboxImageLoaded);
    const [isFallbackImageLoaded, setFallbackImageLoaded] = useState(false);

    let fallbackSize: Dimensions | undefined;
    if (!hasSiblingCarouselItems || !contentSize || isCanvasLoading) {
        fallbackSize = undefined;
    } else {
        const {minScale} = getCanvasFitScale({canvasSize, contentSize});
        fallbackSize = {
            width: PixelRatio.roundToNearestPixel(contentSize.width * minScale),
            height: PixelRatio.roundToNearestPixel(contentSize.height * minScale),
        };
    }

    // If the fallback image is currently visible, we want to hide the Lightbox by setting the opacity to 0,
    // until the fallback gets hidden so that we don't see two overlapping images at the same time.
    // If there the Lightbox is not used within a carousel, we don't need to hide the Lightbox,
    // because it's only going to be rendered after the fallback image is hidden.
    const shouldShowLightbox = isLightboxImageLoaded && !isFallbackVisible;

    const isFallbackStillLoading = isFallbackVisible && !isFallbackImageLoaded;
    const isLightboxStillLoading = isLightboxVisible && !isLightboxImageLoaded;
    const isImageLoaded = !(isActive && (isCanvasLoading || isFallbackStillLoading || isLightboxStillLoading));

    const [prevLightboxVisible, setPrevLightboxVisible] = useState(isLightboxVisible);
    if (prevLightboxVisible !== isLightboxVisible) {
        setPrevLightboxVisible(isLightboxVisible);
        if (!isLightboxVisible) {
            setLightboxImageLoaded(false);
            setIsLightboxImageDisplayed(false);
            setInternalContentSize(undefined);
            cachedImageDimensions.set(uri, undefined);
        }
    }

    // Reset isFallbackImageLoaded when fallback becomes invisible (so it's false when we show fallback again)
    const [prevFallbackVisible, setPrevFallbackVisible] = useState(isFallbackVisible);
    if (prevFallbackVisible !== isFallbackVisible) {
        setPrevFallbackVisible(isFallbackVisible);
        if (!isFallbackVisible) {
            setFallbackImageLoaded(false);
        }
    }

    const scaleChange = (scale: number) => {
        onScaleChangedProp?.(scale);
        onScaleChangedContext?.(scale);
    };

    const imagePriority = getImagePriority(isActive, isLightboxVisible);

    const isALocalFile = isLocalFile(uri);
    const shouldShowOfflineIndicator = isOffline && !isLoading && !isALocalFile;
    // The thumbnail stays under the full image for a moment after it is drawn: iOS draws a large image a few frames
    // after onLoad, and Android needs a frame after the full image becomes opaque
    const isFullImageShown = shouldShowLightbox && isLightboxImageDisplayed;
    const [isPreviewRemoved, setIsPreviewRemoved] = useState(false);
    // A neighbor page draws its full image before it becomes active, so there is no wait left to cover
    if (isActive && isLightboxImageDisplayed && !previewThumbnailSize && !isPreviewRemoved) {
        setIsPreviewRemoved(true);
    }
    useEffect(() => {
        if (!isFullImageShown) {
            return;
        }
        const timeout = setTimeout(() => setIsPreviewRemoved(true), PREVIEW_REMOVAL_DELAY_MS);
        return () => clearTimeout(timeout);
    }, [isFullImageShown]);
    const isWaitingForImage = !isImageLoaded && !shouldShowOfflineIndicator && !hasLoadFailed && !hasLoadTimedOut;
    // Only the active page shows the thumbnail, so neighbors keep preloading the full image.
    // The timeout notice has no background, so it replaces the thumbnail the same way it replaces the spinner.
    const shouldShowPreview = !!preview && isActive && !isPreviewRemoved && !hasLoadFailed && !hasLoadTimedOut;
    const shouldShowLoadingIndicator = isWaitingForImage && !(shouldShowPreview && !!previewThumbnailSize);

    // The thumbnail takes the size the canvas will give the full image, so the swap doesn't move or resize the image
    let previewSize: Dimensions | undefined;
    if (preview && previewThumbnailSize && !isCanvasLoading) {
        const previewContentSize = getPreviewContentSize(previewThumbnailSize, preview.fullImageLongerSide);
        const {minScale} = getCanvasFitScale({canvasSize, contentSize: previewContentSize});
        previewSize = {
            width: PixelRatio.roundToNearestPixel(previewContentSize.width * minScale),
            height: PixelRatio.roundToNearestPixel(previewContentSize.height * minScale),
        };
    }

    const handleError = () => {
        reportImageLoadEvent?.({type: 'error', afterTimeout: hasLoadTimedOutRef.current, component: 'Lightbox', source: uri});
        // A stalled load that later errors is still a slow load, so keep the timeout notice instead of "not found".
        if (hasLoadTimedOutRef.current) {
            return;
        }
        setHasLoadFailed(true);
        onError?.();
    };

    /** The transport went silent, so stop the spinner and offer a retry while the image stays mounted. */
    const handleLoadTimeout = (reason: ImageLoadStallReason) => {
        reportImageLoadEvent?.({type: 'stall', reason, component: 'Lightbox', source: uri});
        updateLoadTimedOut(true);
        setIsLoading(false);
    };

    const retryLoad = () => {
        reportImageLoadEvent?.({type: 'retry', component: 'Lightbox', source: uri});
        updateLoadTimedOut(false);
        setIsLoading(true);
        setReloadKey((key) => key + 1);
    };

    // The stall watch keeps running under the thumbnail, so a stuck download still offers a retry
    const reportLoadActivity = useImageLoadStall(!isOffline && isWaitingForImage, handleLoadTimeout);

    return (
        <View
            testID="lightbox-wrapper"
            style={[StyleSheet.absoluteFill, style]}
            onLayout={updateCanvasSize}
        >
            {!isCanvasLoading && (
                <>
                    {!!preview && shouldShowPreview && (
                        // The thumbnail is already cached from the chat, so it fills the wait for the full-size download
                        <View
                            style={StyleUtils.getFullscreenCenteredContentStyles()}
                            pointerEvents="none"
                        >
                            {/* eslint-disable-next-line react-native-a11y/has-valid-accessibility-ignores-invert-colors -- Custom Image wrapper does not support this prop. */}
                            <Image
                                source={{uri: preview.uri}}
                                isAuthTokenRequired={isAuthTokenRequired}
                                style={previewSize ?? styles.invisibleImage}
                                resizeMode={RESIZE_MODES.contain}
                                onLoad={({nativeEvent}) => setPreviewThumbnailSize({width: nativeEvent.width, height: nativeEvent.height})}
                            />
                        </View>
                    )}
                    {isLightboxVisible && (
                        <View style={[StyleUtils.getFullscreenCenteredContentStyles(), StyleUtils.getOpacityStyle(Number(shouldShowLightbox))]}>
                            <MultiGestureCanvas
                                isActive={isActive}
                                canvasSize={canvasSize}
                                contentSize={contentSize}
                                zoomRange={zoomRange}
                                pagerGesture={pagerGesture}
                                isUsedInCarousel={isUsedInCarousel}
                                shouldDisableTransformationGestures={isPagerScrolling}
                                isPagerScrollEnabled={isScrollEnabled}
                                onTap={onTap}
                                onScaleChanged={scaleChange}
                                onSwipeDown={onSwipeDown}
                                externalGestureHandler={externalGestureHandler}
                            >
                                {/* eslint-disable-next-line react-native-a11y/has-valid-accessibility-ignores-invert-colors -- Custom Image wrapper does not support this prop. */}
                                <Image
                                    key={reloadKey}
                                    source={typeof uri === 'string' ? {uri} : uri}
                                    style={[contentSize ?? styles.invisibleImage]}
                                    isAuthTokenRequired={isAuthTokenRequired}
                                    priority={imagePriority}
                                    onError={handleError}
                                    onProgress={reportLoadActivity}
                                    onLoad={(e) => {
                                        // Loading after a stall or a retry counts as a recovery
                                        if (hasLoadTimedOutRef.current || reloadKey > 0) {
                                            reportImageLoadEvent?.({type: 'recovered', component: 'Lightbox', source: uri});
                                        }
                                        updateContentSize(e);
                                        setLightboxImageLoaded(true);
                                        updateLoadTimedOut(false);
                                    }}
                                    waitForSession={() => {
                                        // only active lightbox should call this function
                                        if (!isActive || isFallbackVisible || !isLightboxVisible) {
                                            return;
                                        }
                                        setContentSize(cachedImageDimensions.get(uri));
                                        setLightboxImageLoaded(false);
                                        setHasLoadFailed(false);
                                    }}
                                    onLoadEnd={() => {
                                        setIsLoading(false);
                                    }}
                                    onDisplay={() => setIsLightboxImageDisplayed(true)}
                                />
                            </MultiGestureCanvas>
                        </View>
                    )}

                    {/* Keep rendering the image without gestures as fallback if the carousel item is not active and while the lightbox is loading the image */}
                    {isFallbackVisible && isFallbackInRange && (
                        <View style={StyleUtils.getFullscreenCenteredContentStyles()}>
                            {/* eslint-disable-next-line react-native-a11y/has-valid-accessibility-ignores-invert-colors -- Custom Image wrapper does not support this prop. */}
                            <Image
                                source={typeof uri === 'string' ? {uri} : uri}
                                resizeMode="contain"
                                style={[fallbackSize ?? styles.invisibleImage]}
                                isAuthTokenRequired={isAuthTokenRequired}
                                priority={imagePriority}
                                onLoad={(e) => {
                                    updateContentSize(e);
                                    setFallbackImageLoaded(true);
                                }}
                            />
                        </View>
                    )}

                    {/* Show activity indicator while the lightbox is still loading the image. */}
                    {shouldShowLoadingIndicator && (
                        <ActivityIndicator
                            size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                            style={StyleSheet.absoluteFill}
                            extraLoadingContext={LOADING_CONTEXT}
                        />
                    )}
                    {hasLoadTimedOut && !isOffline && <ImageLoadTimeoutNotice onRetry={retryLoad} />}
                    {!isImageLoaded && shouldShowOfflineIndicator && <AttachmentOfflineIndicator />}
                </>
            )}
        </View>
    );
}

export default Lightbox;
