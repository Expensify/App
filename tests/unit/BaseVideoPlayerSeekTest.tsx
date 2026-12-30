/** Covers asynchronous seeking across playback lifecycle changes. */
import {act, render} from '@testing-library/react-native';

import BaseVideoPlayer from '@components/VideoPlayer/BaseVideoPlayer';
import VideoPlayerControls from '@components/VideoPlayer/VideoPlayerControls';
import {usePlaybackActionsContext, usePlaybackStateContext} from '@components/VideoPlayerContexts/PlaybackContext';
import {useVolumeState} from '@components/VideoPlayerContexts/VolumeContext';

import CONST from '@src/CONST';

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
        jest.mocked(useVideoPlayer).mockReturnValue(createMock<VideoPlayer>({playing: false, duration: 60}));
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

    it('returns to the end after releasing a seek, then follows replay from zero', () => {
        // Given a finished video followed by an unacknowledged paused seek
        const view = render(
            <BaseVideoPlayer
                url="https://example.com/video.mp4"
                reportID="1"
                videoDuration={60}
            />,
        );
        const endListener = mockUseEventListener.mock.calls.findLast((call) => call[1] === 'playToEnd')?.[2];
        act(() => {
            endListener?.();
        });
        // When the user releases a backward drag before the player reports the seek
        act(() => getControls().onSeekStart?.());
        act(() => getControls().onSeek?.(35));
        act(() => getControls().onSeekEnd?.(false));

        // Then the controls return to the end before Play, matching the pending replay
        expect(getControls().position).toBe(60);

        // When Play restarts the finished video before the seek is acknowledged
        act(() => getControls().togglePlayCurrentVideo());
        expect(replayVideo).toHaveBeenCalledTimes(1);
        expect(playVideo).not.toHaveBeenCalled();

        // Then the old seek cannot freeze the controls while the replay advances from zero
        for (const currentTime of [0, 0.1, 1]) {
            mockUseEvent.mockImplementation((_player, eventName) => {
                if (eventName === 'timeUpdate') {
                    return {currentTime};
                }
                return eventName === 'playingChange' ? {isPlaying: true} : {status: 'readyToPlay'};
            });
            view.rerender(
                <BaseVideoPlayer
                    url="https://example.com/video.mp4"
                    reportID="1"
                    videoDuration={60}
                />,
            );
            expect(getControls().position).toBe(currentTime);
        }

        // When the user seeks again after replay has advanced
        act(() => getControls().onSeekStart?.());
        act(() => getControls().onSeek?.(35));
        act(() => getControls().onSeekEnd?.(false));

        // Then ordinary seeks still retain their target while awaiting a player update
        expect(getControls().position).toBe(35);
    });

    it.each([
        {duration: 0, currentTime: 0, expectedPosition: 35},
        {duration: 60, currentTime: 20, expectedPosition: 35},
        {duration: 60, currentTime: 60 - CONST.VIDEO_PLAYER.REPLAY_END_THRESHOLD_SECONDS - 0.01, expectedPosition: 35},
        {duration: 60, currentTime: 60 - CONST.VIDEO_PLAYER.REPLAY_END_THRESHOLD_SECONDS, expectedPosition: 60 - CONST.VIDEO_PLAYER.REPLAY_END_THRESHOLD_SECONDS},
    ])('uses replay eligibility for a paused seek at $currentTime with duration $duration', ({duration, currentTime, expectedPosition}) => {
        // Given a paused player without a playToEnd event
        jest.mocked(useVideoPlayer).mockReturnValue(createMock<VideoPlayer>({playing: false, duration}));
        mockUseEvent.mockImplementation((_player, eventName) => {
            if (eventName === 'timeUpdate') {
                return {currentTime};
            }
            return eventName === 'playingChange' ? {isPlaying: false} : {status: 'readyToPlay'};
        });
        render(
            <BaseVideoPlayer
                url="https://example.com/video.mp4"
                reportID="1"
                videoDuration={duration}
            />,
        );

        // When a paused drag ends before the player acknowledges the target
        act(() => getControls().onSeekStart?.());
        act(() => getControls().onSeek?.(35));
        act(() => getControls().onSeekEnd?.(false));

        // Then only a position eligible for replay suppresses the optimistic seek
        expect(getControls().position).toBe(expectedPosition);
    });

    it('allows ordinary seeks after a completed player reports a backward seek', () => {
        // Given a completed player whose ended flag has not been cleared by playback
        const view = render(
            <BaseVideoPlayer
                url="https://example.com/video.mp4"
                reportID="1"
                videoDuration={60}
            />,
        );
        const endListener = mockUseEventListener.mock.calls.findLast((call) => call[1] === 'playToEnd')?.[2];
        act(() => {
            endListener?.();
        });
        act(() => getControls().onSeek?.(35));

        // When the player acknowledges the backward seek while still paused
        mockUseEvent.mockImplementation((_player, eventName) => {
            if (eventName === 'timeUpdate') {
                return {currentTime: 35};
            }
            return eventName === 'playingChange' ? {isPlaying: false} : {status: 'readyToPlay'};
        });
        view.rerender(
            <BaseVideoPlayer
                url="https://example.com/video.mp4"
                reportID="1"
                videoDuration={60}
            />,
        );

        // Then the controls follow the acknowledged position and Play does not replay
        expect(getControls().position).toBe(35);
        act(() => getControls().togglePlayCurrentVideo());
        expect(playVideo).toHaveBeenCalledTimes(1);
        expect(replayVideo).not.toHaveBeenCalled();

        // When another paused drag ends before its target is acknowledged
        act(() => getControls().onSeekStart?.());
        act(() => getControls().onSeek?.(45));
        act(() => getControls().onSeekEnd?.(false));

        // Then the stale ended flag does not prevent an ordinary optimistic seek
        expect(getControls().position).toBe(45);
    });
});
