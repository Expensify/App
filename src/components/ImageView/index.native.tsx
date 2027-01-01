import Lightbox from '@components/Lightbox';
import {DEFAULT_ZOOM_RANGE} from '@components/MultiGestureCanvas';

import React from 'react';

import type ImageViewProps from './types';

function ImageView({attachmentID, isAuthTokenRequired = false, url, preview, style, zoomRange = DEFAULT_ZOOM_RANGE, onError}: ImageViewProps) {
    return (
        <Lightbox
            key={url}
            attachmentID={attachmentID}
            uri={url}
            preview={preview}
            zoomRange={zoomRange}
            isAuthTokenRequired={isAuthTokenRequired}
            onError={onError}
            style={style}
        />
    );
}

export default ImageView;
