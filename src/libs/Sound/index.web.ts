import Log from '@libs/Log';

import type {AudioPlayer} from 'expo-audio';
import type {ValueOf} from 'type-fest';

import {clearPreloadedSource, createAudioPlayer, getPreloadedSources} from 'expo-audio';

import {getIsMuted, SOUNDS, withMinimalExecutionTime} from './BaseSound';

type SoundFile = ValueOf<typeof SOUNDS>;

/**
 * One loaded player per sound, used again for every play. Chromium doesn't load the first audio of a page while its tab is hidden, so it has to be ready before the user leaves the tab.
 * Safari on iPhones only plays a sound outside a tap, like the one for a received message, when the same audio element was already played during a tap.
 */
const players = new Map<SoundFile, AudioPlayer>();

// Sounds whose player hasn't been played during a tap yet
const lockedSounds = new Set<SoundFile>();

function getSoundPath(soundFile: SoundFile) {
    return `/sounds/${soundFile}.mp3`;
}

function loadPlayer(soundFile: SoundFile) {
    // Our Content-Security-Policy doesn't let audio elements load a file by its path. With downloadFirst they get a downloaded copy instead.
    const player = createAudioPlayer(getSoundPath(soundFile), {downloadFirst: true});
    players.set(soundFile, player);
    lockedSounds.add(soundFile);
    return player;
}

function isAudibleVideoPlaying() {
    return Array.from(document.querySelectorAll('video')).some((video) => !video.paused && !video.muted);
}

/**
 * By default iPhones treat an audio element as music, so it stops the user's own music and ignores the silent switch.
 * The transient type marks our sounds as short notification sounds. It applies to the whole page, so it's not set while the user is listening to a video.
 */
function markAsNotificationSound() {
    if (!navigator.audioSession || isAudibleVideoPlaying()) {
        return;
    }
    navigator.audioSession.type = 'transient';
}

function resetAudioSessionType() {
    if (!navigator.audioSession || !isAudibleVideoPlaying()) {
        return;
    }
    navigator.audioSession.type = 'auto';
}

/** Plays every player for a moment without sound during a click, so that Safari lets them play later without one. */
function unlockPlayers() {
    // Only Safari has an audio session. Other browsers let every sound play after the first click, so they don't need this.
    if (!navigator.audioSession || lockedSounds.size === 0) {
        return;
    }

    // It's typed as a promise because it is one on native, but on web it returns the list right away. Waiting for a promise here could end the click.
    const downloadedSounds: unknown = getPreloadedSources();
    if (!Array.isArray(downloadedSounds)) {
        return;
    }

    // Without this the first click could already stop the user's own music
    markAsNotificationSound();
    for (const soundFile of lockedSounds) {
        const player = players.get(soundFile);

        // The player gets a new audio element when its download finishes, so unlocking it earlier has no effect.
        if (!player || player.playing || !downloadedSounds.includes(getSoundPath(soundFile))) {
            continue;
        }

        player.muted = true;
        player.play();
        player.pause();
        player.muted = false;
        lockedSounds.delete(soundFile);
    }
}

function playSound(soundFile: SoundFile) {
    if (getIsMuted()) {
        return;
    }

    const player = players.get(soundFile) ?? loadPlayer(soundFile);
    const subscription = player.addListener('playbackStatusUpdate', (status) => {
        // A sound played during its download only starts when the download finishes, and the user may have muted sounds in the meantime
        if (status.playing && getIsMuted()) {
            subscription.remove();
            player.pause();
            player.seekTo(0);
            return;
        }

        if (!status.didJustFinish && !status.error) {
            return;
        }

        subscription.remove();
        if (!status.error || players.get(soundFile) !== player) {
            return;
        }

        // Browsers refuse to play sounds until the user interacts with the page, so an error here is expected. It can also mean the file is broken, so the next player downloads it again.
        Log.info('[sound] Play error:', false, {message: status.error});
        player.remove();
        clearPreloadedSource(getSoundPath(soundFile));
        loadPlayer(soundFile);
    });

    markAsNotificationSound();
    if (player.playing) {
        player.seekTo(0);
    }
    player.play();
}

for (const soundFile of Object.values(SOUNDS)) {
    loadPlayer(soundFile);
}

document.addEventListener('click', unlockPlayers, {capture: true});

// Videos should still be heard when the silent switch is on. They often start muted, so this also has to run when the user turns their sound on.
document.addEventListener('play', resetAudioSessionType, {capture: true});
document.addEventListener('volumechange', resetAudioSessionType, {capture: true});

export {SOUNDS};
export default withMinimalExecutionTime(playSound, 300);
