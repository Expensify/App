import {act, renderHook} from '@testing-library/react-native';

import useVideoDimensions from '@components/VideoPlayerPreview/useVideoDimensions/index.web';

const SOURCE_URL = 'https://example.com/video.mp4';
const VIDEO_DIMENSIONS = {width: 640, height: 480};

/** Spies on the `<video>` the hook creates, which jsdom can't load, and gives it the size its metadata would have. */
function mockMeasuringVideo(width: number, height: number) {
    const video = document.createElement('video');
    Object.defineProperty(video, 'videoWidth', {value: width});
    Object.defineProperty(video, 'videoHeight', {value: height});
    jest.spyOn(video, 'load').mockImplementation(() => {});
    const createElement = jest.spyOn(document, 'createElement').mockReturnValue(video);
    return {video, createElement};
}

describe('useVideoDimensions on web', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('uses the size of the video once its metadata loads', () => {
        // Given a portrait video that was sent with the wrong dimensions
        const {video} = mockMeasuringVideo(480, 640);
        const {result, unmount} = renderHook(() => useVideoDimensions({sourceURL: SOURCE_URL, videoDimensions: VIDEO_DIMENSIONS}));

        // When the metadata hasn't loaded yet
        // Then the preview uses the dimensions from the message, so it has a size right away
        expect(video.src).toBe(SOURCE_URL);
        expect(result.current.dimensions).toEqual(VIDEO_DIMENSIONS);

        // When the metadata loads
        act(() => {
            video.dispatchEvent(new Event('loadedmetadata'));
        });

        // Then the preview gets the real shape of the video
        expect(result.current.dimensions).toEqual({width: 480, height: 640});

        // When the preview unmounts
        unmount();

        // Then the download stops, because nothing needs the video anymore
        expect(video.src).not.toBe(SOURCE_URL);
    });

    it('does not measure a video without a source', () => {
        // Given a message whose video has no URL yet
        const {createElement} = mockMeasuringVideo(480, 640);

        // When the preview renders
        const {result} = renderHook(() => useVideoDimensions({sourceURL: '', videoDimensions: VIDEO_DIMENSIONS}));

        // Then no video is created and the dimensions from the message stay
        expect(createElement).not.toHaveBeenCalledWith('video');
        expect(result.current.dimensions).toEqual(VIDEO_DIMENSIONS);
    });
});
