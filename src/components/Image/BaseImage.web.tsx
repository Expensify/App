import useCachedImageSource from '@hooks/useCachedImageSource';

import getImageRecyclingKey from '@libs/getImageRecyclingKey';

import {AttachmentStateContext} from '@pages/media/AttachmentModalScreen/AttachmentModalBaseContent/AttachmentStateContextProvider';

import type {ImageLoadEventData} from 'expo-image';

import {Image as ExpoImage} from 'expo-image';
import React, {useContext, useEffect} from 'react';

import type {BaseImageProps} from './types';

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

    useEffect(() => {
        if (!source) {
            return;
        }
        // expo-image doesn't support onLoadStart on web, so we call it manually when the source changes, matching react-native-web's Image behavior
        onLoadStart?.();
    }, [source, onLoadStart]);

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
            recyclingKey={getImageRecyclingKey(source)}
            style={style}
            {...props}
        />
    );
}

export default BaseImage;
