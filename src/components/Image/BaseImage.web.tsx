import useCachedImageSource from '@hooks/useCachedImageSource';

import getImageRecyclingKey from '@libs/getImageRecyclingKey';

import {AttachmentStateContext} from '@pages/media/AttachmentModalScreen/AttachmentModalBaseContent/AttachmentStateContextProvider';

import type {ImageLoadEventData, ImageSource} from 'expo-image';

import {Image as ExpoImage} from 'expo-image';
import React, {useContext, useEffect} from 'react';

import type {BaseImageProps} from './types';

/**
 * What the view shows. For an auth image this is its blob URL, which stays the same when only the source object is
 * rebuilt, for example with new headers when the app goes offline or back online. It is null while the blob loads.
 * Any other image is identified by its source, as before.
 */
function getShownImage(source: BaseImageProps['source'], cachedSource: ImageSource | null | undefined) {
    if (cachedSource === null) {
        return null;
    }
    if (cachedSource && cachedSource !== source) {
        return cachedSource.uri;
    }
    return source;
}

// `recyclingKey` is pulled out so it never reaches the spread below: web keeps the key derived from the source.
function BaseImage({onLoad, onLoadStart, source, cachedUri, style, recyclingKey, ...props}: BaseImageProps) {
    const cachedSource = useCachedImageSource(!cachedUri && typeof source === 'object' && !Array.isArray(source) ? source : undefined);
    const loadableSource = cachedSource !== undefined ? cachedSource : source;
    const resolvedSource = cachedUri ? {uri: cachedUri} : loadableSource;

    const {setAttachmentLoaded, isAttachmentLoaded} = useContext(AttachmentStateContext);
    useEffect(() => {
        if (isAttachmentLoaded?.(source)) {
            return;
        }

        setAttachmentLoaded?.(source, false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const shownImage = cachedUri ?? getShownImage(source, cachedSource);
    useEffect(() => {
        if (!shownImage) {
            return;
        }
        // expo-image doesn't support onLoadStart on web, so we call it manually when the shown file changes, matching
        // react-native-web's Image behavior. A new source object for the same file doesn't load again, so no onLoad
        // would follow to end the loading state the caller starts here.
        onLoadStart?.();
    }, [shownImage, onLoadStart]);

    const imageLoadedSuccessfully = (event: ImageLoadEventData) => {
        setAttachmentLoaded?.(source, true);
        if (!onLoad) {
            return;
        }

        // We override `onLoad`, so both web and native have the same signature
        const {width, height} = event.source;
        onLoad({nativeEvent: {width, height}});
    };

    return (
        <ExpoImage
            // Only subscribe to onLoad when a handler is provided to avoid unnecessary event registrations, optimizing performance.
            onLoad={onLoad ? imageLoadedSuccessfully : undefined}
            source={resolvedSource}
            recyclingKey={recyclingKey ?? getImageRecyclingKey(source)}
            style={style}
            {...props}
        />
    );
}

export default BaseImage;
