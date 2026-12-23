import Log from '@libs/Log';

import type {AudioPlayer} from 'expo-audio';
import type {ValueOf} from 'type-fest';

import {clearPreloadedSource, createAudioPlayer} from 'expo-audio';

import {getIsMuted, SOUNDS, withMinimalExecutionTime} from './BaseSound';

// One loaded player per sound. Chromium doesn't load the first audio of a page while its tab is hidden, so it has to be ready before the user leaves the tab.
const readyPlayers = new Map<ValueOf<typeof SOUNDS>, AudioPlayer>();

function getSoundPath(soundFile: ValueOf<typeof SOUNDS>) {
    return `/sounds/${soundFile}.mp3`;
}

function createPlayer(soundFile: ValueOf<typeof SOUNDS>) {
    // Our Content-Security-Policy doesn't let audio elements load a file by its path. With downloadFirst they get a downloaded copy instead, which is shared by all players of the sound.
    return createAudioPlayer(getSoundPath(soundFile), {downloadFirst: true});
}

/**
 * By default iPhones treat an audio element as music, so it stops the user's own music and ignores the silent switch.
 * The transient type marks our sounds as short notification sounds. It applies to the whole page, so it's not set while a video is playing.
 */
function markAsNotificationSound() {
    if (!navigator.audioSession) {
        return;
    }
    const isVideoPlaying = Array.from(document.querySelectorAll('video')).some((video) => !video.paused);
    if (isVideoPlaying) {
        return;
    }
    navigator.audioSession.type = 'transient';
}

function resetAudioSessionType() {
    if (!navigator.audioSession) {
        return;
    }
    navigator.audioSession.type = 'auto';
}

function playSound(soundFile: ValueOf<typeof SOUNDS>) {
    if (getIsMuted()) {
        return;
    }

    const player = readyPlayers.get(soundFile) ?? createPlayer(soundFile);
    readyPlayers.delete(soundFile);

    const subscription = player.addListener('playbackStatusUpdate', (status) => {
        if (!status.didJustFinish && !status.error) {
            return;
        }

        subscription.remove();
        player.remove();

        // Browsers refuse to play sounds until the user interacts with the page, so an error here is expected. It can also mean the file is broken, so the next player downloads it again.
        if (status.error) {
            Log.info('[sound] Play error:', false, {message: status.error});
            clearPreloadedSource(getSoundPath(soundFile));
        }

        if (!readyPlayers.has(soundFile)) {
            readyPlayers.set(soundFile, createPlayer(soundFile));
        }
    });
    markAsNotificationSound();
    player.play();
}

for (const soundFile of Object.values(SOUNDS)) {
    readyPlayers.set(soundFile, createPlayer(soundFile));
}

// Videos should still be heard when the silent switch is on. Our own sounds don't end up here because their audio elements are not in the document.
document.addEventListener('play', resetAudioSessionType, {capture: true});

export {SOUNDS};
export default withMinimalExecutionTime(playSound, 300);
