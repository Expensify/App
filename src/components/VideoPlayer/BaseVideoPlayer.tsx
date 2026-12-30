import AttachmentOfflineIndicator from '@components/AttachmentOfflineIndicator';
import Hoverable from '@components/Hoverable';
import LoadingIndicator from '@components/LoadingIndicator';
import {useSession} from '@components/OnyxListItemProvider';
import {useIsPopoverVisible} from '@components/PopoverMenu/v2';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import {useFullScreenActions, useFullScreenState} from '@components/VideoPlayerContexts/FullScreenContextProvider';
import {usePlaybackActionsContext, usePlaybackStateContext} from '@components/VideoPlayerContexts/PlaybackContext';
import {useVolumeActions, useVolumeState} from '@components/VideoPlayerContexts/VolumeContext';
import VideoPopoverMenu from '@components/VideoPopoverMenu';

import useNetwork from '@hooks/useNetwork';
import useReportOrReportDraft from '@hooks/useReportOrReportDraft';
import useThemeStyles from '@hooks/useThemeStyles';

import {isSafari} from '@libs/Browser';
import {canUseTouchScreen as canUseTouchScreenLib} from '@libs/DeviceCapabilities';

import CONST from '@src/CONST';
import type {WebElement, WebWheelEvent} from '@src/types/utils/PlatformTypes';

import type {MutedChangeEventPayload, PlayingChangeEventPayload, StatusChangeEventPayload, VideoPlayer} from 'expo-video';
import type {ComponentRef} from 'react';

import {useEvent, useEventListener} from 'expo';
import {useVideoPlayer, VideoView} from 'expo-video';
import debounce from 'lodash/debounce';
import React, {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {View} from 'react-native';
import {cancelAnimation, useAnimatedStyle, useSharedValue, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import type VideoPlayerProps from './types';

import useHandleNativeVideoControls from './useHandleNativeVideoControls';
import useVideoPlayerPosition from './useVideoPlayerPosition';
import {buildVideoSourceURL} from './utils';
import VideoErrorIndicator from './VideoErrorIndicator';
import VideoPlayerControls from './VideoPlayerControls';

type BaseVideoPlayerProps = VideoPlayerProps & {reportID: string};

function BaseVideoPlayer(props: BaseVideoPlayerProps) {
    const {
        url,
        fileName,
        onSourceLoaded,
        isLooping = false,
        style,
        videoPlayerStyle,
        videoControlsStyle,
        videoDuration = 0,
        shouldUseSharedVideoElement = false,
        shouldUseSmallVideoControls = false,
        // TODO: investigate what is the root cause of the bug with unexpected video switching
        // isVideoHovered caused a bug with unexpected video switching. We are investigating the root cause of the issue,
        // but current workaround is just not to use it here for now. This causes not displaying the video controls when
        // user hovers the mouse over the carousel arrows, but this UI bug feels much less troublesome for now.
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        isVideoHovered = false,
        controlsStatus = CONST.VIDEO_PLAYER.CONTROLS_STATUS.SHOW,
        shouldPlay,
        isPreview,
        reportID,
        onTap,
    } = props;
    const styles = useThemeStyles();
    const {currentlyPlayingURL, sharedElement, originalParent, currentVideoPlayerRef, currentVideoViewRef, mountedVideoPlayersRef, playerStatus, shareVersion} = usePlaybackStateContext();
    const {pauseVideo, playVideo, replayVideo, shareVideoPlayerElements, updateCurrentURLAndReportID, setCurrentlyPlayingURL, updatePlayerStatus, requestDonorReRegistration} =
        usePlaybackActionsContext();
    const {isFullScreen, isFullScreenRef} = useFullScreenState();
    const {setIsFullScreen} = useFullScreenActions();
    const report = useReportOrReportDraft(reportID);

    const isOffline = useNetwork().isOffline;
    // A player mounted while already offline should not auto-play content retained in the browser cache.
    const [isVideoOffline, setIsVideoOffline] = useState(() => isOffline);
    const session = useSession();
    const encryptedAuthToken = session?.encryptedAuthToken ?? '';
    const [duration, setDuration] = useState(videoDuration);
    const [isEnded, setIsEnded] = useState(false);
    const [isFirstLoad, setIsFirstLoad] = useState(true);
    const [sourceURL] = useState(() => buildVideoSourceURL(url, encryptedAuthToken));
    const isPopoverVisible = useIsPopoverVisible();
    const [controlStatusState, setControlStatusState] = useState(controlsStatus);
    const controlsOpacity = useSharedValue(1);
    const controlsAnimatedStyle = useAnimatedStyle(() => ({
        opacity: controlsOpacity.get(),
    }));
    const [isSeeking, setIsSeeking] = useState(false);
    const allowSharedAutoPlayRef = useRef(true);

    /* eslint-disable no-param-reassign */
    // According to the library docs, the player is configured by mutating the provided instance
    const videoPlayerRef = useRef<VideoPlayer>(
        useVideoPlayer(sourceURL, (player) => {
            player.loop = isLooping;
            player.muted = true;
            player.timeUpdateEventInterval = 0;
        }),
    );
    /* eslint-enable no-param-reassign */

    // `useEvent` — direct `.playing` read wouldn't re-render when play state changes.
    const {isPlaying} = useEvent(videoPlayerRef.current, 'playingChange', {isPlaying: videoPlayerRef.current.playing, oldIsPlaying: false});

    const {currentTime, position, setSeekTargetPosition} = useVideoPlayerPosition(videoPlayerRef.current);
    const {status} = useEvent(videoPlayerRef.current, 'statusChange', {status: shouldUseSharedVideoElement ? playerStatus.current : 'loading'});
    const isAtReplayEnd = duration > 0 && currentTime >= duration - CONST.VIDEO_PLAYER.REPLAY_END_THRESHOLD_SECONDS;

    const isLoading = useMemo(() => {
        return status === 'loading';
    }, [status]);

    const hasError = useMemo(() => {
        return status === 'error';
    }, [status]);

    const [hasErrorIconVisible, setHasErrorIconVisible] = useState(false);

    useNetwork({
        onReconnect: () => {
            if (!(currentTime <= 0 && hasError)) {
                return;
            }
            videoPlayerRef.current.replaceAsync(sourceURL);
        },
    });

    useEffect(() => {
        if (!isOffline) {
            setIsVideoOffline(false);
            return;
        }

        const timer = setTimeout(() => {
            setIsVideoOffline(true);
        }, CONST.VIDEO_PLAYER.OFFLINE_THRESHOLD);

        return () => clearTimeout(timer);
    }, [isOffline]);

    useEffect(() => {
        if (!(isVideoOffline && isLoading && isOffline)) {
            return;
        }
        videoPlayerRef.current.replaceAsync('');
    }, [isLoading, isVideoOffline, isOffline]);

    const videoViewRef = useRef<VideoView | null>(null);
    const videoPlayerElementParentRef = useRef<ComponentRef<typeof View> | WebElement<HTMLDivElement> | null>(null);
    const videoPlayerElementRef = useRef<ComponentRef<typeof View> | HTMLVideoElement | null>(null);
    const sharedVideoPlayerParentRef = useRef<ComponentRef<typeof View> | WebElement<HTMLDivElement> | null>(null);
    const isReadyForDisplayRef = useRef(false);
    const savedCurrentTimeRef = useRef(0);
    const shouldUseSharedVideoElementRef = useRef(shouldUseSharedVideoElement);
    // This needs to be updated synchronously during render (not in an effect) so that
    // cleanup functions of useLayoutEffect always read the latest value.
    // eslint-disable-next-line react-hooks/refs
    shouldUseSharedVideoElementRef.current = shouldUseSharedVideoElement;
    const canUseTouchScreen = canUseTouchScreenLib();
    const isCurrentlyURLSet = currentlyPlayingURL === url;
    const isUploading = CONST.ATTACHMENT_LOCAL_URL_PREFIX.some((prefix) => url.startsWith(prefix));
    const shouldShowErrorIndicator = useMemo(() => {
        // No need to set hasError while confirmed offline, since the offline indicator is already shown.
        // Once the user reconnects, if the video is unsupported, the error will be triggered again.
        return hasError && !isVideoOffline;
    }, [hasError, isVideoOffline]);
    const shouldShowLoadingIndicator = useMemo(() => {
        // We want to show LoadingIndicator when video's loading and paused, except when it's loading
        // for the first time, then playing/loading may vary. Video should not be confirmed offline and without errors.
        return isLoading && (!isPlaying || currentTime <= 0) && !isVideoOffline && !hasError;
    }, [currentTime, hasError, isLoading, isVideoOffline, isPlaying]);
    const shouldShowOfflineIndicator = useMemo(() => {
        return isVideoOffline && !isPlaying;
    }, [isPlaying, isVideoOffline]);

    const {updateVolume} = useVolumeActions();
    const {lastNonZeroVolume} = useVolumeState();
    useHandleNativeVideoControls({
        videoViewRef,
        isOffline,
        isLocalFile: isUploading,
    });

    const togglePlayCurrentVideo = useCallback(() => {
        if (isOffline) {
            return;
        }

        if (!isCurrentlyURLSet) {
            updateCurrentURLAndReportID(url, report, reportID);
            return;
        }

        const player = videoPlayerRef.current;
        if (isLoading || !player) {
            return;
        }

        if (player.playing) {
            pauseVideo();
            return;
        }

        // This branch only runs when the player is paused (the check above returns early while playing),
        // so a playback position within REPLAY_END_THRESHOLD_SECONDS of the end unambiguously means the video is
        // finished and should be replayed. We rely on the position rather than the `isEnded` flag because
        // changing the playback speed can spuriously clear `isEnded` on iOS (the playbackRate write briefly
        // resumes playback and fires `playingChange`), which would otherwise make Play a no-op at the end.
        if (isAtReplayEnd) {
            allowSharedAutoPlayRef.current = true;
            // Replay starts a new timeline, so a seek made after the video ended must not hide its updates.
            setSeekTargetPosition(null);
            replayVideo();
            return;
        }

        allowSharedAutoPlayRef.current = true;
        playVideo();
    }, [isOffline, isCurrentlyURLSet, isLoading, isAtReplayEnd, playVideo, updateCurrentURLAndReportID, url, report, reportID, pauseVideo, replayVideo, setSeekTargetPosition]);

    const hideControl = useCallback(() => {
        if (isEnded || isSeeking) {
            return;
        }

        controlsOpacity.set(
            withTiming(0, {duration: 500}, (finished) => {
                if (!finished) {
                    return;
                }
                scheduleOnRN(setControlStatusState, CONST.VIDEO_PLAYER.CONTROLS_STATUS.HIDE);
            }),
        );
    }, [controlsOpacity, isEnded, isSeeking]);
    const debouncedHideControl = useMemo(() => debounce(hideControl, 1500), [hideControl]);

    useEffect(() => {
        if (canUseTouchScreen) {
            return;
        }
        // If the device cannot use touch screen, always set the control status as 'show'.
        // Then if user hover over the video, controls is shown.
        setControlStatusState(CONST.VIDEO_PLAYER.CONTROLS_STATUS.SHOW);
    }, [canUseTouchScreen]);

    useEffect(() => {
        // We only auto hide the control if the device can use touch screen.
        if (!canUseTouchScreen) {
            return;
        }
        if (controlStatusState !== CONST.VIDEO_PLAYER.CONTROLS_STATUS.SHOW) {
            return;
        }
        if (!isPlaying || isPopoverVisible || isSeeking) {
            debouncedHideControl.cancel();
            return;
        }

        debouncedHideControl();
    }, [isPlaying, debouncedHideControl, controlStatusState, isPopoverVisible, canUseTouchScreen, isSeeking]);

    useEffect(() => {
        if (!onTap || !controlStatusState) {
            return;
        }
        const shouldShowArrows = controlStatusState === CONST.VIDEO_PLAYER.CONTROLS_STATUS.SHOW || controlStatusState === CONST.VIDEO_PLAYER.CONTROLS_STATUS.VOLUME_ONLY;
        onTap(shouldShowArrows);
    }, [controlStatusState, onTap]);

    const restartAutoHide = useCallback(() => {
        debouncedHideControl.cancel();
        if (!canUseTouchScreen || !isPlaying || isPopoverVisible || controlStatusState !== CONST.VIDEO_PLAYER.CONTROLS_STATUS.SHOW) {
            return;
        }
        debouncedHideControl();
    }, [canUseTouchScreen, controlStatusState, debouncedHideControl, isPlaying, isPopoverVisible]);

    const stopWheelPropagation = useCallback((ev: WebWheelEvent) => ev.stopPropagation(), []);

    const toggleControl = useCallback(() => {
        if (controlStatusState === CONST.VIDEO_PLAYER.CONTROLS_STATUS.SHOW) {
            hideControl();
            return;
        }
        setControlStatusState(CONST.VIDEO_PLAYER.CONTROLS_STATUS.SHOW);
        controlsOpacity.set(1);
    }, [controlStatusState, controlsOpacity, hideControl]);

    useEventListener(videoPlayerRef.current, 'mutedChange', (payload: MutedChangeEventPayload) => {
        if (payload.muted || !payload.oldMuted) {
            return;
        }
        updateVolume(lastNonZeroVolume.get());
    });

    useEventListener(videoPlayerRef.current, 'playingChange', (payload: PlayingChangeEventPayload) => {
        const isVideoPlaying = payload.isPlaying;
        // Toggled in the listener (not a `useEffect`) — the web setter synchronously emits `timeUpdate`, which would re-enter `useEvent` from render.
        videoPlayerRef.current.timeUpdateEventInterval = isVideoPlaying ? 0.1 : 0;
        if (isVideoPlaying && isEnded) {
            setIsEnded(false);
        }
    });

    useEventListener(videoPlayerRef.current, 'statusChange', (payload: StatusChangeEventPayload) => {
        if (payload.status === 'error') {
            setHasErrorIconVisible(true);
        } else {
            updatePlayerStatus(payload.status);
        }
        if (payload.status !== 'readyToPlay') {
            return;
        }
        isReadyForDisplayRef.current = true;
        setHasErrorIconVisible(false);
        if (isFirstLoad) {
            setIsFirstLoad(false);
            if (videoPlayerRef.current === currentVideoPlayerRef.current && !isUploading && !isOffline) {
                playVideo();
            }
        }
    });

    useEventListener(videoPlayerRef.current, 'playToEnd', () => {
        setIsEnded(true);
        setControlStatusState(CONST.VIDEO_PLAYER.CONTROLS_STATUS.SHOW);
        controlsOpacity.set(1);
    });

    useEventListener(videoPlayerRef.current, 'sourceLoad', (event) => {
        onSourceLoaded?.(event);
    });

    useEffect(() => {
        if (currentTime <= 0) {
            return;
        }
        savedCurrentTimeRef.current = currentTime;
    }, [currentTime]);

    useEffect(() => {
        if (!videoPlayerRef.current.duration) {
            return;
        }
        setDuration(videoPlayerRef.current.duration);
    }, [videoPlayerRef.current.duration]);

    const isActuallyFullScreen = useCallback(() => {
        if (typeof document === 'undefined') {
            return isFullScreen;
        }

        if (document.fullscreenElement) {
            return true;
        }

        if (videoViewRef.current?.nativeRef?.current instanceof HTMLVideoElement) {
            return Reflect.get(videoViewRef.current.nativeRef.current, 'webkitDisplayingFullscreen') === true;
        }
        return false;
    }, [isFullScreen, videoViewRef]);

    useEffect(() => {
        if (typeof document === 'undefined') {
            return;
        }

        const syncFullScreenState = () => {
            if (isActuallyFullScreen()) {
                return;
            }
            setIsFullScreen(false);
        };

        document.addEventListener('fullscreenchange', syncFullScreenState);
        document.addEventListener('webkitfullscreenchange', syncFullScreenState);

        return () => {
            document.removeEventListener('fullscreenchange', syncFullScreenState);
            document.removeEventListener('webkitfullscreenchange', syncFullScreenState);
        };
    }, [isActuallyFullScreen, setIsFullScreen]);

    useEffect(() => {
        mountedVideoPlayersRef.current.push(url);
        return () => {
            const mountedVideoPlayersCurrentRef = mountedVideoPlayersRef;
            const urlIndex = mountedVideoPlayersCurrentRef.current.indexOf(url);
            mountedVideoPlayersCurrentRef.current.splice(urlIndex, 1);
        };
    }, [mountedVideoPlayersRef, url]);

    // use `useLayoutEffect` instead of `useEffect` because ref is null when unmount in `useEffect` hook
    // ref url: https://reactjs.org/blog/2020/08/10/react-v17-rc.html#effect-cleanup-timing
    useLayoutEffect(
        () => () => {
            // Use ref to read the latest value of shouldUseSharedVideoElement, preventing
            // destructive cleanup when this value changes during viewport resize.
            // Without the ref, the cleanup captures the stale (old) closure value and
            // incorrectly destroys the player when transitioning between shared/non-shared modes.
            if (shouldUseSharedVideoElementRef.current || videoPlayerRef.current !== currentVideoPlayerRef.current) {
                return;
            }
            if (currentVideoPlayerRef.current) {
                currentVideoPlayerRef.current.pause();
                currentVideoPlayerRef.current.currentTime = 0;
                currentVideoPlayerRef.current = null;
            }
        },

        [currentVideoPlayerRef, mountedVideoPlayersRef, url],
    );

    useEffect(() => {
        if (!isUploading || !videoPlayerRef.current) {
            return;
        }

        // If we are uploading a new video, we want to pause previous playing video and immediately set the video player ref.
        if (currentVideoPlayerRef.current) {
            pauseVideo();
        }

        currentVideoPlayerRef.current = videoPlayerRef.current;
        currentVideoViewRef.current = videoViewRef.current;
    }, [url, currentVideoPlayerRef, isUploading, pauseVideo, currentVideoViewRef]);

    const isCurrentlyURLSetRef = useRef<boolean | undefined>(undefined);
    isCurrentlyURLSetRef.current = isCurrentlyURLSet;

    useEffect(
        () => () => {
            // Use ref to read the latest value of shouldUseSharedVideoElement, preventing
            // premature URL clearing when this value changes during viewport resize.
            if (shouldUseSharedVideoElementRef.current || !isCurrentlyURLSetRef.current) {
                return;
            }

            setCurrentlyPlayingURL(null);
        },

        [setCurrentlyPlayingURL],
    );

    // When transitioning from non-shared to shared mode (e.g. narrow → wide viewport), the stale
    // non-shared player refs remain in the context. Request all donors to re-register so the real
    // donor (e.g. the chat player) reclaims the context refs.
    const prevShouldUseSharedVideoElementRef = useRef(shouldUseSharedVideoElement);
    useEffect(() => {
        const wasShared = prevShouldUseSharedVideoElementRef.current;
        if (shouldUseSharedVideoElement && !wasShared) {
            requestDonorReRegistration();
        }
        prevShouldUseSharedVideoElementRef.current = shouldUseSharedVideoElement;
    }, [shouldUseSharedVideoElement, requestDonorReRegistration, url]);

    // update shared video elements
    useEffect(() => {
        // On mobile safari, we need to auto-play when sharing video element here
        if (status !== 'error') {
            updatePlayerStatus(status);
        }
        shareVideoPlayerElements(
            videoPlayerRef.current,
            videoViewRef.current,
            videoPlayerElementParentRef.current,
            videoPlayerElementRef.current,
            (isUploading && !isCurrentlyURLSet) || isFullScreenRef.current || !isReadyForDisplayRef.current || hasError || isSeeking || !allowSharedAutoPlayRef.current,
            {shouldUseSharedVideoElement, url, reportID},
        );
    }, [
        currentlyPlayingURL,
        shouldUseSharedVideoElement,
        shareVideoPlayerElements,
        shareVersion,
        url,
        isUploading,
        reportID,
        videoPlayerRef,
        isFullScreenRef,
        hasError,
        isCurrentlyURLSet,
        isSeeking,
        status,
        updatePlayerStatus,
    ]);

    // append shared video element to new parent (used for example in attachment modal)
    useEffect(() => {
        // Read via ref so fullscreen toggle does NOT re-run this effect and trigger cleanup,
        // which would move the shared element away from the attachment modal mid-fullscreen.
        if (url !== currentlyPlayingURL || !sharedElement || isFullScreenRef.current) {
            return;
        }

        const newParentRef = sharedVideoPlayerParentRef.current;

        if (!shouldUseSharedVideoElement) {
            if (newParentRef && 'childNodes' in newParentRef && newParentRef.childNodes[0]) {
                const child = newParentRef.childNodes[0];
                if (child && 'remove' in child) {
                    child.remove();
                }
            }
            return;
        }
        if (currentVideoPlayerRef.current) {
            videoPlayerRef.current = currentVideoPlayerRef.current;
            videoViewRef.current = currentVideoViewRef.current;
        }
        // Native players never share their element, so this branch runs only on web, where the DOM classes exist.
        if (currentlyPlayingURL === url && newParentRef && 'appendChild' in newParentRef && sharedElement instanceof HTMLVideoElement) {
            if (newParentRef.hasChildNodes()) {
                newParentRef.firstElementChild?.replaceWith(sharedElement);
            } else {
                newParentRef.appendChild(sharedElement);
            }
        }
        // Restore the playback position after moving the video element in the DOM.
        // Moving elements can reset currentTime to 0 in some browsers/video implementations.
        if (videoPlayerRef.current && savedCurrentTimeRef.current > 0 && videoPlayerRef.current.currentTime === 0) {
            videoPlayerRef.current.currentTime = savedCurrentTimeRef.current;
        }
        return () => {
            if (!originalParent || !('appendChild' in originalParent) || !(sharedElement instanceof HTMLVideoElement)) {
                return;
            }
            originalParent.appendChild(sharedElement);

            if (!newParentRef || !('childNodes' in newParentRef)) {
                return;
            }
            const mountedVideoPlayersCurrentRef = mountedVideoPlayersRef;
            if (mountedVideoPlayersCurrentRef.current.includes(url)) {
                return;
            }
            const child = newParentRef.childNodes[0];
            if (child && 'remove' in child) {
                child.remove();
            }
        };
    }, [currentVideoPlayerRef, currentVideoViewRef, currentlyPlayingURL, isFullScreenRef, mountedVideoPlayersRef, originalParent, reportID, sharedElement, shouldUseSharedVideoElement, url]);

    useEffect(() => {
        if (!shouldPlay) {
            return;
        }
        updateCurrentURLAndReportID(url, report, reportID);
    }, [report, reportID, shouldPlay, updateCurrentURLAndReportID, url]);

    // ensure that video loads after page refresh on iOS Safari
    useEffect(() => {
        const videoElement: unknown = videoViewRef.current?.nativeRef?.current;
        // `isSafari()` is false on native, so the DOM class is only read on web.
        if (hasError || !isSafari() || sharedElement || !(videoElement instanceof HTMLVideoElement)) {
            return;
        }
        videoElement.load();
    }, [hasError, sharedElement]);

    return (
        <>
            {/* We need to wrap the video component in a component that will catch unhandled pointer events. Otherwise, these
            events will bubble up the tree, and it will cause unexpected press behavior. */}
            <PressableWithoutFeedback
                sentryLabel={CONST.SENTRY_LABEL.VIDEO_PLAYER.CONTAINER}
                accessible={false}
                style={[styles.cursorDefault, style]}
            >
                <Hoverable shouldFreezeCapture={isPopoverVisible}>
                    {(isHovered) => (
                        <View style={[styles.w100, styles.h100]}>
                            <PressableWithoutFeedback
                                accessibilityRole="button"
                                accessible={false}
                                onPress={() => {
                                    const currentlyFullScreen = isActuallyFullScreen();

                                    if (isFullScreen && !currentlyFullScreen) {
                                        setIsFullScreen(false);
                                    }

                                    if (currentlyFullScreen) {
                                        return;
                                    }
                                    if (!canUseTouchScreen) {
                                        togglePlayCurrentVideo();
                                        return;
                                    }
                                    toggleControl();
                                }}
                                style={[styles.flex1, styles.noSelect]}
                                sentryLabel={CONST.SENTRY_LABEL.VIDEO_PLAYER.VIDEO}
                            >
                                {shouldUseSharedVideoElement ? (
                                    <>
                                        <View
                                            ref={(element) => {
                                                sharedVideoPlayerParentRef.current = element;
                                            }}
                                            style={[styles.flex1]}
                                        />
                                        {/* We are adding transparent absolute View between appended video component and control buttons to enable
                                    catching onMouse events from Attachment Carousel. Due to late appending React doesn't handle
                                    element's events properly. */}
                                        <View style={[styles.w100, styles.h100, styles.pAbsolute]} />
                                    </>
                                ) : (
                                    <View
                                        fsClass={CONST.FULLSTORY.CLASS.EXCLUDE}
                                        style={styles.flex1}
                                        ref={(el) => {
                                            if (!el) {
                                                return;
                                            }
                                            // DOM classes exist only on web, where the View is a div that holds Expo's video element.
                                            if (typeof HTMLDivElement !== 'undefined' && el instanceof HTMLDivElement) {
                                                const child = el.childNodes[0];
                                                if (child instanceof HTMLVideoElement) {
                                                    videoPlayerElementRef.current = child;
                                                }
                                            }
                                            videoPlayerElementParentRef.current = el;
                                        }}
                                    >
                                        <VideoView
                                            fullscreenOptions={{enable: true}}
                                            player={videoPlayerRef.current}
                                            style={[styles.w100, styles.h100, videoPlayerStyle, hasErrorIconVisible && {opacity: 0}]}
                                            nativeControls={isFullScreen}
                                            playsInline
                                            testID={CONST.VIDEO_PLAYER_TEST_ID}
                                            ref={videoViewRef}
                                            contentFit="contain"
                                            onFullscreenEnter={() => {
                                                setSeekTargetPosition(null);
                                                setIsFullScreen(true);
                                                if (typeof HTMLDivElement === 'undefined' || !(videoPlayerElementParentRef.current instanceof HTMLDivElement)) {
                                                    return;
                                                }
                                                // When the video is in fullscreen, we don't want the scroll to be captured by the InvertedFlashList of report screen.
                                                // This will also allow the user to scroll the video playback speed.
                                                videoPlayerElementParentRef.current.addEventListener('wheel', stopWheelPropagation);
                                            }}
                                            onFullscreenExit={() => {
                                                setIsFullScreen(false);
                                                if (typeof HTMLDivElement !== 'undefined' && videoPlayerElementParentRef.current instanceof HTMLDivElement) {
                                                    videoPlayerElementParentRef.current.removeEventListener('wheel', stopWheelPropagation);
                                                }
                                                updateVolume(videoPlayerRef.current.muted ? 0 : videoPlayerRef.current.volume || 1);
                                            }}
                                        />
                                    </View>
                                )}
                            </PressableWithoutFeedback>
                            {shouldShowErrorIndicator && <VideoErrorIndicator isPreview={isPreview} />}
                            {shouldShowLoadingIndicator && <LoadingIndicator style={[styles.opacity1, styles.bgTransparent]} />}
                            {shouldShowOfflineIndicator && <AttachmentOfflineIndicator isPreview={isPreview} />}
                            {controlStatusState !== CONST.VIDEO_PLAYER.CONTROLS_STATUS.HIDE &&
                                !shouldShowOfflineIndicator &&
                                !shouldShowErrorIndicator &&
                                (isPopoverVisible || isHovered || canUseTouchScreen || isEnded) && (
                                    <VideoPlayerControls
                                        duration={duration || 0}
                                        position={position}
                                        url={url}
                                        fileName={fileName}
                                        videoPlayerRef={videoPlayerRef}
                                        videoViewRef={videoViewRef}
                                        isPlaying={isPlaying}
                                        small={shouldUseSmallVideoControls}
                                        style={[videoControlsStyle, controlsAnimatedStyle]}
                                        togglePlayCurrentVideo={togglePlayCurrentVideo}
                                        controlsStatus={controlStatusState}
                                        reportID={reportID}
                                        onSeek={(seekPosition) => {
                                            // Play still replays from zero until the player reports a position away from the end.
                                            setSeekTargetPosition(isAtReplayEnd ? null : seekPosition);
                                        }}
                                        onEnterFullScreen={() => setSeekTargetPosition(null)}
                                        onSeekStart={() => {
                                            allowSharedAutoPlayRef.current = false;
                                            debouncedHideControl.cancel();
                                            cancelAnimation(controlsOpacity);
                                            controlsOpacity.set(1);
                                            setIsSeeking(true);
                                        }}
                                        onSeekEnd={(shouldResumeAfterSeek) => {
                                            setIsSeeking(false);
                                            if (shouldResumeAfterSeek) {
                                                allowSharedAutoPlayRef.current = true;
                                                playVideo();
                                            }
                                            restartAutoHide();
                                        }}
                                    />
                                )}
                        </View>
                    )}
                </Hoverable>
            </PressableWithoutFeedback>
            <VideoPopoverMenu />
        </>
    );
}

export default BaseVideoPlayer;
