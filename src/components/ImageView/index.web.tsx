import AttachmentOfflineIndicator from '@components/AttachmentOfflineIndicator';
import AttachmentZoomControls from '@components/AttachmentZoomControls';
import {MIN_ZOOM} from '@components/AttachmentZoomControls/constants';
import Image from '@components/Image';
import RESIZE_MODES from '@components/Image/resizeModes';
import type {ImageOnLoadEvent} from '@components/Image/types';
import ImageLoadEventContext from '@components/ImageLoadEventContext';
import ImageLoadTimeoutNotice from '@components/ImageLoadTimeoutNotice';
import LoadingIndicator from '@components/LoadingIndicator';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';

import useImageLoadStall from '@hooks/useImageLoadStall';
import type {ImageLoadStallReason} from '@hooks/useImageLoadStall';
import useIsFSLabelMasked from '@hooks/useIsFSLabelMasked';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useReceiptZoomPan from '@hooks/useReceiptZoomPan';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {canUseTouchScreen as canUseTouchScreenUtil} from '@libs/DeviceCapabilities';
import {isLocalFile} from '@libs/fileDownload/FileUtils';

import CONST from '@src/CONST';
import type {Dimensions} from '@src/types/utils/Layout';

import type {ComponentRef} from 'react';
import type {LayoutChangeEvent} from 'react-native';

import React, {useContext, useRef, useState} from 'react';
import {View} from 'react-native';

import type ImageViewProps from './types';

import TouchImageView from './TouchImageView';

function calculateZoomScale(containerSize: Dimensions, imageSize: Dimensions) {
    if (!containerSize.width || !containerSize.height || !imageSize.width || !imageSize.height) {
        return 0;
    }

    return Math.min(containerSize.width / imageSize.width, containerSize.height / imageSize.height);
}

const LOADING_CONTEXT = {context: 'ImageView'};

function ImageView({attachmentID, isFocused, isAuthTokenRequired = false, url, fileName, onError}: ImageViewProps) {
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
    const [containerSize, setContainerSize] = useState<Dimensions>({width: 0, height: 0});
    const [fitContainerSize, setFitContainerSize] = useState<Dimensions>({width: 0, height: 0});
    const [imageSize, setImageSize] = useState<Dimensions>({width: 0, height: 0});

    const zoomScale = Math.min(1, calculateZoomScale(fitContainerSize, imageSize));

    // Retain fitted CSS dimensions so browser zoom does not immediately shrink the receipt again.
    const {zoom, changeZoom, isDragging, startPan, toggleZoom, resetZoom, width, height} = useReceiptZoomPan({
        scrollableRef,
        imageSize,
        fitScale: zoomScale,
    });

    const onContainerLayoutChanged = (e: LayoutChangeEvent) => {
        setContainerSize(e.nativeEvent.layout);
        if (!fitContainerSize.width && e.nativeEvent.layout.width && e.nativeEvent.layout.height) {
            setFitContainerSize(e.nativeEvent.layout);
        }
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
    const shouldShowLoadingIndicator = !isImageLoaded && !shouldShowOfflineIndicator && !hasLoadFailed && !hasLoadTimedOut;

    const reportLoadActivity = useImageLoadStall(shouldShowLoadingIndicator && !isOffline && !canUseTouchScreen, handleLoadTimeout);

    if (canUseTouchScreen) {
        return (
            <TouchImageView
                key={url}
                attachmentID={attachmentID}
                isFocused={isFocused}
                url={url}
                fileName={fileName}
                isAuthTokenRequired={isAuthTokenRequired}
                onError={onError}
            />
        );
    }

    return (
        <View style={[styles.flex1, styles.w100, styles.h100, styles.pRelative]}>
            <View
                ref={scrollableRef}
                testID="receipt-image-scroll"
                onLayout={onContainerLayoutChanged}
                style={[styles.imageViewContainer, styles.overflowAuto, styles.pRelative, styles.alignItemsStart, styles.justifyContentStart]}
            >
                <PressableWithoutFeedback
                    style={[
                        StyleUtils.getWidthAndHeightStyle(width, height),
                        {marginLeft: Math.max(0, (containerSize.width - width) / 2), marginTop: Math.max(0, (containerSize.height - height) / 2)},
                        StyleUtils.getZoomCursorStyle(zoom > MIN_ZOOM, isDragging),
                        styles.flexShrink0,
                    ]}
                    onPressIn={startPan}
                    onPress={toggleZoom}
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
                            resetZoom();
                        }}
                        onError={handleError}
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
            {isImageLoaded && !hasLoadFailed && isFocused !== false && (
                <AttachmentZoomControls
                    zoom={zoom}
                    onZoomChange={changeZoom}
                    onReset={() => {
                        setFitContainerSize(containerSize);
                        resetZoom();
                    }}
                />
            )}
        </View>
    );
}

export default ImageView;
