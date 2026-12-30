import type {Dimensions} from '@src/types/utils/Layout';

import {useEffect, useState} from 'react';

import type UseVideoDimensions from './types';

const useVideoDimensions: UseVideoDimensions = ({sourceURL, videoDimensions}) => {
    const [measuredDimensions, setMeasuredDimensions] = useState<Dimensions | null>(null);

    useEffect(() => {
        if (!sourceURL) {
            return;
        }
        const video = document.createElement('video');
        video.onloadedmetadata = () => {
            if (video.videoWidth === videoDimensions.width && video.videoHeight === videoDimensions.height) {
                return;
            }
            setMeasuredDimensions({
                width: video.videoWidth,
                height: video.videoHeight,
            });
        };
        video.src = sourceURL;
        video.load();
        return () => {
            video.src = '';
        };
    }, [sourceURL, videoDimensions.width, videoDimensions.height]);

    return {
        dimensions: sourceURL && measuredDimensions ? measuredDimensions : videoDimensions,
        onSourceLoaded: (event) => {
            const track = event.availableVideoTracks.at(0);

            if (!track) {
                return;
            }

            setMeasuredDimensions({width: track.size.width, height: track.size.height});
        },
    };
};

export default useVideoDimensions;
