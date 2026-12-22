import ActivityIndicator from '@components/ActivityIndicator';
import AttachmentOfflineIndicator from '@components/AttachmentOfflineIndicator';
import {useAttachmentCarouselPagerActions, useAttachmentCarouselPagerState} from '@components/Attachments/AttachmentCarousel/Pager/AttachmentCarouselPagerContext';
import type {Attachment} from '@components/Attachments/types';
import Image from '@components/Image';
import type {ImageOnLoadEvent} from '@components/Image/types';
import ImageLoadEventContext from '@components/ImageLoadEventContext';
import ImageLoadTimeoutNotice from '@components/ImageLoadTimeoutNotice';
import MultiGestureCanvas, {DEFAULT_ZOOM_RANGE} from '@components/MultiGestureCanvas';
import type {OnScaleChangedCallback, ZoomRange, ZoomRequest} from '@components/MultiGestureCanvas/types';
import {getCanvasFitScale} from '@components/MultiGestureCanvas/utils';

import useCanvasSize from '@hooks/useCanvasSize';
import useImageLoadStall from '@hooks/useImageLoadStall';
import type {ImageLoadStallReason} from '@hooks/useImageLoadStall';
import useNetwork from '@hooks/useNetwork';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {isLocalFile} from '@libs/fileDownload/FileUtils';

import CONST from '@src/CONST';
import type {Dimensions} from '@src/types/utils/Layout';

import type {LayoutChangeEvent, StyleProp, ViewStyle} from 'react-native';

import React, {useContext, useRef, useState} from 'react';
import {PixelRatio, StyleSheet, View} from 'react-native';
import {useSharedValue} from 'react-native-reanimated';

import NUMBER_OF_CONCURRENT_LIGHTBOXES from './numberOfConcurrentLightboxes';

const FALLBACK_OFFSET = 2;
const PAGER_ZOOMED_SCALE = 2;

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

    /** Triggers whenever the zoom scale changes */
    onScaleChanged?: OnScaleChangedCallback;

    /** Handles errors while displaying the image */
    onError?: () => void;

    style?: StyleProp<ViewStyle>;

    /** Range of zoom that can be applied to the content by pinching or double tapping. */
    zoomRange?: Partial<ZoomRange>;
    zoomRequest?: ZoomRequest;
    /** Web can retain its initial fitted CSS dimensions until explicit Fit. */
    fitCanvasSize?: Dimensions;
};

/**
 * On the native layer, we use a image library to handle zoom functionality
 */
function Lightbox({
    attachmentID,
    isAuthTokenRequired = false,
    uri,
    onScaleChanged: onScaleChangedProp,
    onError,
    style,
    zoomRange = DEFAULT_ZOOM_RANGE,
    zoomRequest,
    fitCanvasSize,
}: LightboxProps) {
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

    const isFallbackVisible = !hasSiblingCarouselItems ? !isLightboxVisible : !(isActive && isLightboxVisible && isLightboxImageLoaded);
    const [isFallbackImageLoaded, setFallbackImageLoaded] = useState(false);

    let fallbackSize: Dimensions | undefined;
    if (!hasSiblingCarouselItems || !contentSize || isCanvasLoading) {
        fallbackSize = undefined;
    } else {
        const {minScale} = getCanvasFitScale({canvasSize: fitCanvasSize ?? canvasSize, contentSize});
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

    const currentScaleRef = useRef(1);
    const getPagerScale = (scale: number, size: Dimensions | undefined) => {
        if (!fitCanvasSize || !contentSize || !size?.width || !size.height) {
            return scale;
        }
        const {minScale} = getCanvasFitScale({canvasSize: fitCanvasSize, contentSize});
        const hasOverflow = contentSize.width * minScale * scale > size.width + 1 || contentSize.height * minScale * scale > size.height + 1;
        return hasOverflow ? Math.max(scale, PAGER_ZOOMED_SCALE) : scale;
    };
    const scaleChange = (scale: number) => {
        currentScaleRef.current = scale;
        onScaleChangedProp?.(scale);
        onScaleChangedContext?.(getPagerScale(scale, canvasSize));
    };
    const handleCanvasLayout = (event: LayoutChangeEvent) => {
        updateCanvasSize(event);
        if (!fitCanvasSize) {
            return;
        }
        onScaleChangedContext?.(getPagerScale(currentScaleRef.current, event.nativeEvent.layout));
    };

    const imagePriority = getImagePriority(isActive, isLightboxVisible);

    const isALocalFile = isLocalFile(uri);
    const shouldShowOfflineIndicator = isOffline && !isLoading && !isALocalFile;
    const shouldShowLoadingIndicator = !isImageLoaded && !shouldShowOfflineIndicator && !hasLoadFailed && !hasLoadTimedOut;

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

    const reportLoadActivity = useImageLoadStall(!isOffline && shouldShowLoadingIndicator, handleLoadTimeout);

    return (
        <View
            testID="lightbox-wrapper"
            style={[StyleSheet.absoluteFill, style]}
            onLayout={handleCanvasLayout}
        >
            {!isCanvasLoading && (
                <>
                    {isLightboxVisible && (
                        <View style={[StyleUtils.getFullscreenCenteredContentStyles(), StyleUtils.getOpacityStyle(Number(shouldShowLightbox))]}>
                            <MultiGestureCanvas
                                isActive={isActive}
                                canvasSize={canvasSize}
                                contentSize={contentSize}
                                zoomRange={zoomRange}
                                zoomRequest={zoomRequest}
                                fitCanvasSize={fitCanvasSize}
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
