/** Keeps the controls at the requested seek position until the player reports it. */
import {useVideoSeekTargetActions, useVideoSeekTargetState} from '@components/VideoPlayerContexts/PlaybackContext/VideoSeekTargetContext';

import type {VideoPlayer} from 'expo-video';

import {useEvent, useEventListener} from 'expo';

const SEEK_POSITION_TOLERANCE_SECONDS = 0.5;

function useVideoPlayerPosition(player: VideoPlayer) {
    // The chat preview and the attachment modal can drive one player, so the pending seek is kept per player, not per view.
    const seekTargetPositions = useVideoSeekTargetState();
    const {updateSeekTargetPosition} = useVideoSeekTargetActions();
    const seekTargetPosition = seekTargetPositions.get(player) ?? null;
    const {currentTime} = useEvent(player, 'timeUpdate', {currentTime: 0, bufferedPosition: 0, currentLiveTimestamp: null, currentOffsetFromLive: null});

    useEventListener(player, 'timeUpdate', (event) => {
        // A delayed pre-seek update must not restore the old position when the drag ends.
        updateSeekTargetPosition(player, (target) => (target !== null && Math.abs(event.currentTime - target) <= SEEK_POSITION_TOLERANCE_SECONDS ? null : target));
    });

    useEventListener(player, 'playToEnd', () => {
        updateSeekTargetPosition(player, null);
    });

    useEventListener(player, 'sourceLoad', () => {
        updateSeekTargetPosition(player, null);
    });

    const setSeekTargetPosition = (position: number | null) => {
        updateSeekTargetPosition(player, position);
    };

    return {currentTime, position: seekTargetPosition ?? currentTime, setSeekTargetPosition};
}

export default useVideoPlayerPosition;
