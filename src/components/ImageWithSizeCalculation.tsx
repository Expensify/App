import useThemeStyles from '@hooks/useThemeStyles';

import getImageRecyclingKey from '@libs/getImageRecyclingKey';
import Log from '@libs/Log';

import CONST from '@src/CONST';
import type {SingleImageSource} from '@src/types/utils/ReactNativeCompat';

import type {ImageProps, StyleProp, ViewStyle} from 'react-native';

import React from 'react';

import type {FullScreenLoadingIndicatorIconSize} from './FullscreenLoadingIndicator';
import type {ImageObjectPosition} from './Image/types';

import RESIZE_MODES from './Image/resizeModes';
import ImageWithLoading from './ImageWithLoading';

type OnMeasure = (args: {width: number; height: number}) => void;

type OnLoadNativeEvent = {
    nativeEvent: {
        width: number;
        height: number;
    };
};

type ImageWithSizeCalculationProps = {
    url: string | SingleImageSource;
    altText?: string;
    style?: StyleProp<ViewStyle>;

    /** Callback fired when the image has been measured. */
    onMeasure: OnMeasure;

    onLoadFailure?: () => void;

    /** Whether the image requires an authToken */
    isAuthTokenRequired: boolean;

    objectPosition?: ImageObjectPosition;
    loadingIconSize?: FullScreenLoadingIndicatorIconSize;
    loadingIndicatorStyles?: StyleProp<ViewStyle>;

    /** Callback to be called when the image loads */
    onLoad?: (event: {nativeEvent: {width: number; height: number}}) => void;

    resizeMode?: ImageProps['resizeMode'];

    /** Low-resolution URI shown as a placeholder while the full image loads */
    previewUri?: string;

    /** Identity of the picture for the native image view, see BaseImageProps */
    recyclingKey?: string;
};

/**
 * Preloads an image by getting the size and passing dimensions via callback.
 * Image size must be provided by parent via width and height props. Useful for
 * performing some calculation on a network image after fetching dimensions so
 * it can be appropriately resized.
 */
function ImageWithSizeCalculation({
    url,
    altText,
    style,
    onMeasure,
    onLoadFailure,
    isAuthTokenRequired,
    objectPosition = CONST.IMAGE_OBJECT_POSITION.INITIAL,
    loadingIconSize,
    loadingIndicatorStyles,
    onLoad,
    resizeMode,
    previewUri,
    recyclingKey,
}: ImageWithSizeCalculationProps) {
    const styles = useThemeStyles();

    const source = typeof url === 'string' ? {uri: url} : url;

    const onError = () => {
        Log.hmmm('Unable to fetch image to calculate size');
        onLoadFailure?.();
    };

    return (
        // Thumbnails are sized for the image alone, so the Retry notice would be clipped inside them.
        <ImageWithLoading
            // Remount on a new picture so a recycled row doesn't inherit the old stall state. Native blanks the view on a
            // remount, so a new URI for the same picture (chat upload, upgraded scan) keeps the same key
            key={recyclingKey ?? getImageRecyclingKey(source)}
            containerStyles={[styles.w100, styles.h100, style]}
            style={[styles.w100, styles.h100]}
            source={source}
            aria-label={altText}
            isAuthTokenRequired={isAuthTokenRequired}
            resizeMode={resizeMode ?? RESIZE_MODES.cover}
            onError={onError}
            onLoad={(event: OnLoadNativeEvent) => {
                onMeasure({
                    width: event.nativeEvent.width,
                    height: event.nativeEvent.height,
                });
                onLoad?.(event);
            }}
            objectPosition={objectPosition}
            loadingIconSize={loadingIconSize}
            loadingIndicatorStyles={loadingIndicatorStyles}
            previewUri={previewUri}
            recyclingKey={recyclingKey}
            enforceEarlyResizing
            shouldShowTimeoutNotice={false}
        />
    );
}

ImageWithSizeCalculation.displayName = 'ImageWithSizeCalculation';

export default ImageWithSizeCalculation;
