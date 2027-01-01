import AttachmentOfflineIndicator from '@components/AttachmentOfflineIndicator';
import Image from '@components/Image';
import RESIZE_MODES from '@components/Image/resizeModes';
import type {ImageOnLoadEvent} from '@components/Image/types';
import ImageLoadEventContext from '@components/ImageLoadEventContext';
import ImageLoadTimeoutNotice from '@components/ImageLoadTimeoutNotice';
import Lightbox from '@components/Lightbox';
import LoadingIndicator from '@components/LoadingIndicator';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';

import useClickZoomPan from '@hooks/useClickZoomPan';
import useImageLoadStall from '@hooks/useImageLoadStall';
import type {ImageLoadStallReason} from '@hooks/useImageLoadStall';
import useIsFSLabelMasked from '@hooks/useIsFSLabelMasked';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {getPreviewContentSize, getStableThumbnailSize} from '@libs/AttachmentThumbnailUtils';
import {canUseTouchScreen as canUseTouchScreenUtil} from '@libs/DeviceCapabilities';
import {isLocalFile} from '@libs/fileDownload/FileUtils';

import CONST from '@src/CONST';
import type {Dimensions} from '@src/types/utils/Layout';

import type {ComponentRef} from 'react';
import type {LayoutChangeEvent} from 'react-native';

import React, {useContext, useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import type ImageViewProps from './types';

function calculateZoomScale(containerSize: Dimensions, imageSize: Dimensions) {
    if (!containerSize.width || !containerSize.height || !imageSize.width || !imageSize.height) {
        return 0;
    }

    return Math.min(containerSize.width / imageSize.width, containerSize.height / imageSize.height);
}

const LOADING_CONTEXT = {context: 'ImageView'};

function ImageView({isAuthTokenRequired = false, url, preview, fileName, onError}: ImageViewProps) {
    // On the web, file names from a masked chat stay out of the label, which FullStory would record. The image has no text inside, so it keeps a generic name
    const isFileNameMasked = useIsFSLabelMasked();
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {isOffline} = useNetwork();
    const scrollableRef = useRef<ComponentRef<typeof View> & HTMLDivElement>(null);
    const canUseTouchScreen = canUseTouchScreenUtil();
    const reportImageLoadEvent = useContext(ImageLoadEventContext);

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
    const [isFullImageDisplayed, setIsFullImageDisplayed] = useState(false);
    const [isPreviewRemoved, setIsPreviewRemoved] = useState(false);
    const [containerSize, setContainerSize] = useState<Dimensions>({width: 0, height: 0});
    const [imageSize, setImageSize] = useState<Dimensions>({width: 0, height: 0});

    const zoomScale = calculateZoomScale(containerSize, imageSize);

    // The image is displayed at `zoomScale` of its natural size, so a displayed point maps into
    // the zoomed (natural-size) render by the inverse of that scale.
    const {isZoomed, isDragging, onContainerPressIn, onContainerPress, resetZoom} = useClickZoomPan({
        scrollableRef,
        containerSize,
        zoomFactor: zoomScale > 0 ? 1 / zoomScale : 0,
    });

    const onContainerLayoutChanged = (e: LayoutChangeEvent) => {
        setContainerSize(e.nativeEvent.layout);
    };

    const isImageLoaded = imageSize.width > 0 && imageSize.height > 0;
    const imageLoadingStart = () => {
        if (isImageLoaded) {
            return;
        }

        setImageSize({width: 0, height: 0});
        setIsLoading(true);
        setHasLoadFailed(false);
        updateLoadTimedOut(false);
        resetZoom();
    };

    const handleError = () => {
        reportImageLoadEvent?.({type: 'error', afterTimeout: hasLoadTimedOutRef.current, component: 'ImageView', source: url});
        // A stalled load that later errors is still a slow load, so keep the timeout notice instead of "not found".
        if (hasLoadTimedOutRef.current) {
            return;
        }
        setHasLoadFailed(true);
        onError?.();
    };

    /** The transport went silent, so stop the spinner and offer a retry while the image stays mounted. */
    const handleLoadTimeout = (reason: ImageLoadStallReason) => {
        reportImageLoadEvent?.({type: 'stall', reason, component: 'ImageView', source: url});
        updateLoadTimedOut(true);
        setIsLoading(false);
    };

    const retryLoad = () => {
        reportImageLoadEvent?.({type: 'retry', component: 'ImageView', source: url});
        updateLoadTimedOut(false);
        setIsLoading(true);
        setIsFullImageDisplayed(false);
        setIsPreviewRemoved(false);
        setReloadKey((key) => key + 1);
    };

    const imageLoad = ({nativeEvent: size}: ImageOnLoadEvent) => {
        // Loading after a stall or a retry counts as a recovery
        if (hasLoadTimedOutRef.current || reloadKey > 0) {
            reportImageLoadEvent?.({type: 'recovered', component: 'ImageView', source: url});
        }
        setImageSize(size);
        updateLoadTimedOut(false);
    };

    const imageLoadingEnd = () => {
        setIsLoading(false);
    };

    // isLocalToUserDeviceFile means the file is located on the user device,
    // not loaded on the server yet (the user is offline when loading this file in fact)
    let isLocalToUserDeviceFile = isLocalFile(url);
    if (isLocalToUserDeviceFile && typeof url === 'string' && url.startsWith('/chat-attachments')) {
        isLocalToUserDeviceFile = false;
    }

    const shouldShowOfflineIndicator = isOffline && !isLoading && !isLocalToUserDeviceFile;
    const isWaitingForImage = !isImageLoaded && !shouldShowOfflineIndicator && !hasLoadFailed && !hasLoadTimedOut;
    // The browser can draw a large image a frame or more after onLoad, so the thumbnail stays under it for a moment
    const isFullImageShown = isImageLoaded && isFullImageDisplayed;
    useEffect(() => {
        if (!isFullImageShown) {
            return;
        }
        const timeout = setTimeout(() => setIsPreviewRemoved(true), CONST.TIMING.ATTACHMENT_PREVIEW_REMOVAL_DELAY);
        return () => clearTimeout(timeout);
    }, [isFullImageShown]);
    const shouldShowPreview = !!preview && !isPreviewRemoved && !hasLoadFailed && !hasLoadTimedOut;
    const shouldShowLoadingIndicator = isWaitingForImage && !(shouldShowPreview && !!previewThumbnailSize);
    const previewContentSize = preview && previewThumbnailSize ? getPreviewContentSize(previewThumbnailSize, preview.fullImageLongerSide) : undefined;
    // Built once per preview, not on every render: a new source makes the web load the thumbnail again and blank it meanwhile.
    // Its size and visibility come from the wrapping view, so the image itself never needs new props.
    const previewSource = preview ? {uri: preview.uri} : undefined;

    // The stall watch only runs under the spinner: a visible thumbnail is never replaced by the timeout notice
    const reportLoadActivity = useImageLoadStall(shouldShowLoadingIndicator && !isOffline && !canUseTouchScreen, handleLoadTimeout);

    if (canUseTouchScreen) {
        return (
            <Lightbox
                key={url}
                uri={url}
                preview={preview}
                isAuthTokenRequired={isAuthTokenRequired}
                onError={onError}
            />
        );
    }

    return (
        <View
            ref={scrollableRef}
            onLayout={onContainerLayoutChanged}
            style={[styles.imageViewContainer, styles.overflowAuto, styles.pRelative]}
        >
            {!!previewSource && shouldShowPreview && (
                // The thumbnail is already cached from the chat, so it fills the wait for the full-size download.
                // It is sized and placed with the full image's dimensions, so the swap doesn't move or resize the image.
                <View
                    style={
                        previewContentSize
                            ? [
                                  styles.pAbsolute,
                                  StyleUtils.getZoomSizingStyle({
                                      imageSize: previewContentSize,
                                      containerSize,
                                      isZoomed: false,
                                      zoomScale: calculateZoomScale(containerSize, previewContentSize),
                                      isLoading: false,
                                  }),
                              ]
                            : [styles.pAbsolute, styles.invisibleImage]
                    }
                    pointerEvents="none"
                >
                    {/* eslint-disable-next-line react-native-a11y/has-valid-accessibility-ignores-invert-colors -- Custom Image wrapper does not support this prop. */}
                    <Image
                        source={previewSource}
                        isAuthTokenRequired={isAuthTokenRequired}
                        style={[styles.h100, styles.w100]}
                        resizeMode={RESIZE_MODES.contain}
                        onLoad={({nativeEvent}) => setPreviewThumbnailSize((size) => getStableThumbnailSize(size, {width: nativeEvent.width, height: nativeEvent.height}))}
                        // An expired session is handled by the full image, so the thumbnail draws no spinner of its own
                        waitForSession={() => {}}
                    />
                </View>
            )}
            <PressableWithoutFeedback
                style={{
                    ...StyleUtils.getZoomSizingStyle({imageSize, containerSize, isZoomed, zoomScale, isLoading: !isImageLoaded}),
                    ...StyleUtils.getZoomCursorStyle(isZoomed, isDragging),
                    ...(isZoomed && zoomScale >= 1 ? styles.pRelative : styles.pAbsolute),
                    ...styles.flex1,
                }}
                onPressIn={onContainerPressIn}
                onPress={onContainerPress}
                role={CONST.ROLE.IMG}
                accessibilityLabel={isFileNameMasked ? translate('common.attachment') : fileName}
                sentryLabel={CONST.SENTRY_LABEL.ATTACHMENT_MODAL.IMAGE_ZOOM}
            >
                {/* eslint-disable-next-line react-native-a11y/has-valid-accessibility-ignores-invert-colors -- Custom Image wrapper does not support this prop. */}
                <Image
                    key={reloadKey}
                    source={typeof url === 'string' ? {uri: url} : url}
                    isAuthTokenRequired={isAuthTokenRequired}
                    style={[styles.h100, styles.w100]}
                    resizeMode={RESIZE_MODES.contain}
                    onLoadStart={imageLoadingStart}
                    onProgress={reportLoadActivity}
                    onLoad={imageLoad}
                    onLoadEnd={imageLoadingEnd}
                    waitForSession={() => {
                        setImageSize({width: 0, height: 0});
                        setIsLoading(true);
                        setHasLoadFailed(false);
                        setIsFullImageDisplayed(false);
                        setIsPreviewRemoved(false);
                        resetZoom();
                    }}
                    onError={handleError}
                    onDisplay={() => setIsFullImageDisplayed(true)}
                />
            </PressableWithoutFeedback>

            {shouldShowLoadingIndicator && (
                <LoadingIndicator
                    style={[styles.opacity1, styles.bgTransparent]}
                    extraLoadingContext={LOADING_CONTEXT}
                />
            )}
            {hasLoadTimedOut && !isOffline && <ImageLoadTimeoutNotice onRetry={retryLoad} />}
            {!isImageLoaded && shouldShowOfflineIndicator && <AttachmentOfflineIndicator />}
        </View>
    );
}

export default ImageView;
