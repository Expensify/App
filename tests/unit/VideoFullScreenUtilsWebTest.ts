import {addFullScreenChangeListener, isVideoFullScreen} from '@components/VideoPlayer/FullScreenUtils/index.web';

import type {VideoView} from 'expo-video';

const mockFullscreenElement = jest.fn<Element | null, []>(() => null);

function createVideoView(video: HTMLVideoElement): VideoView {
    return {
        enterFullscreen: jest.fn(),
        exitFullscreen: jest.fn(),
        startPictureInPicture: jest.fn(),
        stopPictureInPicture: jest.fn(),
        nativeRef: {current: video},
    };
}

describe('FullScreenUtils on web', () => {
    beforeAll(() => {
        // jsdom doesn't implement the Fullscreen API
        Object.defineProperty(document, 'fullscreenElement', {configurable: true, get: () => mockFullscreenElement()});
    });

    beforeEach(() => {
        mockFullscreenElement.mockReturnValue(null);
    });

    afterAll(() => {
        Reflect.deleteProperty(document, 'fullscreenElement');
    });

    it('trusts the browser over the fullscreen state of the app', () => {
        // Given an app that still thinks the video is in fullscreen, after the user left it with Escape
        const videoView = createVideoView(document.createElement('video'));

        // When checking the video
        // Then it's not in fullscreen, so the next press plays or pauses it instead of being ignored
        expect(isVideoFullScreen({videoView, isFullScreen: true})).toBe(false);

        // Given a browser that shows an element in fullscreen before the app state is updated
        mockFullscreenElement.mockReturnValue(document.createElement('video'));

        // When checking the video
        // Then it's in fullscreen, because the app state only catches up after the browser's event
        expect(isVideoFullScreen({videoView, isFullScreen: false})).toBe(true);
    });

    it('detects the iOS Safari player, which has no fullscreenElement', () => {
        // Given a video iOS Safari shows in its own fullscreen player
        const video = document.createElement('video');
        Object.defineProperty(video, 'webkitDisplayingFullscreen', {value: true});

        // When checking the video
        // Then it counts as fullscreen, even though the document has no fullscreen element
        expect(isVideoFullScreen({videoView: createVideoView(video), isFullScreen: false})).toBe(true);
    });

    it.each(['fullscreenchange', 'webkitfullscreenchange'])('calls the listener on %s until it is removed', (eventName) => {
        // Given a player that listens for fullscreen changes
        const listener = jest.fn();
        const removeListener = addFullScreenChangeListener(listener);

        // When the browser enters or leaves fullscreen
        document.dispatchEvent(new Event(eventName));

        // Then the player is told, so it can sync its state
        expect(listener).toHaveBeenCalledTimes(1);

        // When the player unmounts and fullscreen changes again
        removeListener();
        document.dispatchEvent(new Event(eventName));

        // Then the unmounted player is not called
        expect(listener).toHaveBeenCalledTimes(1);
    });
});
