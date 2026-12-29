import {useSession} from '@components/OnyxListItemProvider';

import useIsAttachmentDownloading from '@hooks/useIsAttachmentDownloading';
import useLocalize from '@hooks/useLocalize';

import addEncryptedAuthTokenToURL from '@libs/addEncryptedAuthTokenToURL';

import {startAttachmentDownload} from '@userActions/Download';

import CONST from '@src/CONST';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import type {VideoPlayer} from 'expo-video';

import React, {use, useEffect, useRef, useState} from 'react';

import type {PlaybackSpeed, VideoPopoverMenuActionsContextType, VideoPopoverMenuStateContextType} from './types';

import {usePlaybackStateContext} from './PlaybackContext';

const VideoPopoverMenuStateContext = React.createContext<VideoPopoverMenuStateContextType | null>(null);
const VideoPopoverMenuActionsContext = React.createContext<VideoPopoverMenuActionsContextType | null>(null);

function VideoPopoverMenuContextProvider({children}: ChildrenProps) {
    const {translate} = useLocalize();
    const {currentVideoPlayerRef, originalParent} = usePlaybackStateContext();
    const [source, setSource] = useState('');
    const [sourceFileName, setSourceFileName] = useState<string | undefined>(undefined);
    const [currentPlaybackSpeed, setCurrentPlaybackSpeed] = useState<PlaybackSpeed>(CONST.VIDEO_PLAYER.PLAYBACK_SPEEDS[3]);
    const isLocalFile = !!source && CONST.ATTACHMENT_LOCAL_URL_PREFIX.some((prefix) => source.startsWith(prefix));
    const videoPopoverMenuPlayerRef = useRef<VideoPlayer>(null);
    const session = useSession();
    const encryptedAuthToken = session?.encryptedAuthToken ?? '';
    // Shared with the other download buttons of a chat attachment, so a download started from any of them shows here
    const isDownloading = useIsAttachmentDownloading(source);

    const updatePlaybackSpeed = (speed: PlaybackSpeed) => {
        setCurrentPlaybackSpeed(speed);

        // Setting the playback rate on iOS can resume playback if it was paused, so skip when already set.
        if (!videoPopoverMenuPlayerRef.current || videoPopoverMenuPlayerRef.current.playbackRate === speed) {
            return;
        }
        videoPopoverMenuPlayerRef.current.playbackRate = speed;
    };

    // Apply stored playback speed when the active player changes (e.g. navigating from parent to thread).
    // Same pattern as VolumeContext which re-applies volume on originalParent change.
    useEffect(() => {
        if (!originalParent || !currentVideoPlayerRef.current) {
            return;
        }

        if (currentVideoPlayerRef.current.playbackRate !== currentPlaybackSpeed) {
            currentVideoPlayerRef.current.playbackRate = currentPlaybackSpeed;
        }
    }, [originalParent, currentPlaybackSpeed, currentVideoPlayerRef]);

    const updateVideoPopoverMenuPlayerRef = (videoPlayer: VideoPlayer | null) => {
        videoPopoverMenuPlayerRef.current = videoPlayer;
    };

    const updateSource = (newSource: string, newFileName?: string) => {
        setSource(newSource);
        setSourceFileName(newFileName);
    };

    const downloadAttachment = () => {
        if (typeof source === 'number' || !source || isDownloading) {
            return;
        }
        // Without the original file name the download falls back to the last segment of the URL, which is the
        // raw storage key and carries no extension, so the saved file opens as a generic document.
        startAttachmentDownload(translate, addEncryptedAuthTokenToURL(source, encryptedAuthToken), sourceFileName ?? '');
    };

    const stateValue = {currentPlaybackSpeed, isLocalFile, isDownloading};
    const actionsValue = {
        updateVideoPopoverMenuPlayerRef,
        updatePlaybackSpeed,
        updateSource,
        downloadAttachment,
    };

    return (
        <VideoPopoverMenuStateContext.Provider value={stateValue}>
            <VideoPopoverMenuActionsContext.Provider value={actionsValue}>{children}</VideoPopoverMenuActionsContext.Provider>
        </VideoPopoverMenuStateContext.Provider>
    );
}

function useVideoPopoverMenuState() {
    const context = use(VideoPopoverMenuStateContext);
    if (!context) {
        throw new Error('useVideoPopoverMenuState must be used within a VideoPopoverMenuContextProvider');
    }
    return context;
}

function useVideoPopoverMenuActions() {
    const context = use(VideoPopoverMenuActionsContext);
    if (!context) {
        throw new Error('useVideoPopoverMenuActions must be used within a VideoPopoverMenuContextProvider');
    }
    return context;
}

export {VideoPopoverMenuContextProvider, useVideoPopoverMenuState, useVideoPopoverMenuActions};
