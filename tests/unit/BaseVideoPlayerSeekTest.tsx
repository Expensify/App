/** Covers asynchronous seeking across playback lifecycle changes. */
import {act, render} from '@testing-library/react-native';

import BaseVideoPlayer from '@components/VideoPlayer/BaseVideoPlayer';
import VideoPlayerControls from '@components/VideoPlayer/VideoPlayerControls';
import {usePlaybackActionsContext, usePlaybackStateContext} from '@components/VideoPlayerContexts/PlaybackContext';
import {useVolumeState} from '@components/VideoPlayerContexts/VolumeContext';

import type {VideoPlayer} from 'expo-video';
import type {ReactNode} from 'react';

import {useEvent, useEventListener} from 'expo';
import {useVideoPlayer} from 'expo-video';
import React from 'react';

import createMock from '../utils/createMock';

jest.mock('expo', () => ({useEvent: jest.fn(), useEventListener: jest.fn()}));
jest.mock('expo-video', () => ({useVideoPlayer: jest.fn(), VideoView: 'VideoView'}));
jest.mock('@components/VideoPlayer/VideoPlayerControls', () => jest.fn(() => null));
jest.mock('@components/VideoPlayerContexts/PlaybackContext', () => ({usePlaybackActionsContext: jest.fn(), usePlaybackStateContext: jest.fn()}));
jest.mock('@components/VideoPlayerContexts/VolumeContext', () => ({useVolumeActions: () => ({updateVolume: jest.fn()}), useVolumeState: jest.fn()}));
jest.mock('@components/VideoPlayerContexts/FullScreenContextProvider', () => ({
    useFullScreenActions: () => ({setIsFullScreen: jest.fn()}),
    useFullScreenState: () => ({isFullScreen: false, isFullScreenRef: {current: false}}),
}));
jest.mock('@components/OnyxListItemProvider', () => ({useSession: () => ({})}));
jest.mock('@components/PopoverMenu/v2', () => ({useIsPopoverVisible: () => false}));
jest.mock(
    '@components/Hoverable',
    () =>
        ({children}: {children: (isHovered: boolean) => ReactNode}) =>
            children(true),
);
jest.mock('@components/Pressable/PressableWithoutFeedback', () => 'View');
jest.mock('@components/VideoPopoverMenu', () => () => null);
jest.mock('@components/AttachmentOfflineIndicator', () => () => null);
jest.mock('@components/LoadingIndicator', () => () => null);
jest.mock('@components/VideoPlayer/VideoErrorIndicator', () => () => null);
jest.mock('@components/VideoPlayer/useHandleNativeVideoControls', () => jest.fn());
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useReportOrReportDraft', () => () => undefined);
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@libs/Browser', () => ({isSafari: () => false, isMobileWebKit: () => false}));
jest.mock('@libs/DeviceCapabilities', () => ({canUseTouchScreen: () => false}));

const mockControls = jest.mocked(VideoPlayerControls);
const mockUseEvent = jest.mocked(useEvent);
const mockUseEventListener = jest.mocked(useEventListener);
const replayVideo = jest.fn();
const playVideo = jest.fn();
let player: VideoPlayer;

function reportTime(currentTime: number) {
    const listener = mockUseEventListener.mock.calls.findLast((call) => call[1] === 'timeUpdate')?.[2];
    act(() => {
        listener?.({currentTime, bufferedPosition: 0, currentLiveTimestamp: null, currentOffsetFromLive: null});
    });
}

function getControls() {
    const props = mockControls.mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('Missing video controls');
    }
    return props;
}

describe('BaseVideoPlayer seek and replay', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        player = createMock<VideoPlayer>({playing: false, duration: 60, currentTime: 60});
        jest.mocked(useVideoPlayer).mockReturnValue(player);
        mockUseEvent.mockImplementation((_player, eventName) => {
            if (eventName === 'timeUpdate') {
                return {currentTime: 60};
            }
            if (eventName === 'playingChange') {
                return {isPlaying: false};
            }
            return {status: 'readyToPlay'};
        });
        jest.mocked(usePlaybackStateContext).mockReturnValue(
            createMock<ReturnType<typeof usePlaybackStateContext>>({
                currentlyPlayingURL: 'https://example.com/video.mp4',
                currentVideoPlayerRef: {current: null},
                currentVideoViewRef: {current: null},
                mountedVideoPlayersRef: {current: []},
                playerStatus: {current: 'readyToPlay'},
            }),
        );
        jest.mocked(usePlaybackActionsContext).mockReturnValue(
            createMock<ReturnType<typeof usePlaybackActionsContext>>({
                playVideo,
                replayVideo,
                shareVideoPlayerElements: jest.fn(),
                updatePlayerStatus: jest.fn(),
                setCurrentlyPlayingURL: jest.fn(),
            }),
        );
        jest.mocked(useVolumeState).mockReturnValue(createMock<ReturnType<typeof useVolumeState>>({}));
    });

    it('plays from the dropped position after seeking backward from the end', () => {
        // Given a finished video, paused at the end, whose last reported time is the end
        render(
            <BaseVideoPlayer
                url="https://example.com/video.mp4"
                reportID="1"
                videoDuration={60}
            />,
        );
        reportTime(60);

        // When the bar is dropped at 35s, which moves the player before a paused player reports any update
        player.currentTime = 35;
        act(() => getControls().onSeek?.(35));

        // Then the controls show the dropped position at once
        expect(getControls().position).toBe(35);

        // When Play is pressed
        act(() => getControls().togglePlayCurrentVideo());

        // Then playback continues from the dropped position instead of replaying from zero
        expect(playVideo).toHaveBeenCalledTimes(1);
        expect(replayVideo).not.toHaveBeenCalled();

        // And every player update replaces the dropped position, so the controls follow playback
        for (const currentTime of [35, 35.1, 36]) {
            reportTime(currentTime);
            expect(getControls().position).toBe(currentTime);
        }
    });
});
