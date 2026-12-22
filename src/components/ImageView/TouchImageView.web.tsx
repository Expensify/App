/** Connect web controls to the existing pinch/pan canvas without a second transform. */
import AttachmentZoomControls from '@components/AttachmentZoomControls';
import {clampZoom, MAX_ZOOM, MIN_ZOOM} from '@components/AttachmentZoomControls/constants';
import Lightbox from '@components/Lightbox';
import type {ZoomRequest} from '@components/MultiGestureCanvas/types';

import useThemeStyles from '@hooks/useThemeStyles';

import type {Dimensions} from '@src/types/utils/Layout';

import type {LayoutChangeEvent} from 'react-native';

import React, {useState} from 'react';
import {View} from 'react-native';

import type ImageViewProps from './types';

const ZOOM_RANGE = {min: MIN_ZOOM, max: MAX_ZOOM};

function TouchImageView({attachmentID, url, isFocused, isAuthTokenRequired, onError}: ImageViewProps) {
    const styles = useThemeStyles();
    const [zoom, setZoom] = useState(MIN_ZOOM);
    const [zoomRequest, setZoomRequest] = useState<ZoomRequest>();
    const [canvasSize, setCanvasSize] = useState<Dimensions>();
    const [fitCanvasSize, setFitCanvasSize] = useState<Dimensions>();
    const updateCanvasSize = ({nativeEvent: {layout}}: LayoutChangeEvent) => {
        if (!layout.width || !layout.height) {
            return;
        }
        setCanvasSize(layout);
        setFitCanvasSize((size) => size ?? layout);
    };
    const changeZoom = (value: number) => {
        const scale = clampZoom(value);
        setZoom(scale);
        setZoomRequest((request) => ({scale, revision: (request?.revision ?? 0) + 1}));
    };
    return (
        <View
            style={[styles.flex1, styles.w100, styles.h100, styles.pRelative]}
            onLayout={updateCanvasSize}
        >
            <Lightbox
                attachmentID={attachmentID}
                uri={url}
                isAuthTokenRequired={isAuthTokenRequired}
                onError={onError}
                onScaleChanged={setZoom}
                zoomRequest={zoomRequest}
                fitCanvasSize={fitCanvasSize}
                zoomRange={ZOOM_RANGE}
            />
            {isFocused !== false && !!canvasSize && (
                <AttachmentZoomControls
                    zoom={zoom}
                    onZoomChange={changeZoom}
                    onReset={() => {
                        setFitCanvasSize(canvasSize);
                        changeZoom(MIN_ZOOM);
                    }}
                />
            )}
        </View>
    );
}

export default TouchImageView;
