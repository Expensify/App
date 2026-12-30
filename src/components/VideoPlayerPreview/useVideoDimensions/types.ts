import type VideoPlayerProps from '@components/VideoPlayer/types';

import type {Dimensions} from '@src/types/utils/Layout';

type UseVideoDimensionsParams = {
    /** Empty while the video has no URL, and then nothing is measured */
    sourceURL: string;

    /** The dimensions sent with the message, used until the video itself is measured */
    videoDimensions: Dimensions;
};

type UseVideoDimensionsResult = {
    dimensions: Dimensions;

    /** Corrects the dimensions from the track the player loaded */
    onSourceLoaded: NonNullable<VideoPlayerProps['onSourceLoaded']>;
};

/** Returns the dimensions to size a video preview with. Web measures the video, native always uses the dimensions it's given. */
type UseVideoDimensions = (params: UseVideoDimensionsParams) => UseVideoDimensionsResult;

export default UseVideoDimensions;
