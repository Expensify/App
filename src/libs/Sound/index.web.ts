import {isMobile} from '@libs/Browser';
import Log from '@libs/Log';

import type {ValueOf} from 'type-fest';

import {Howl, Howler} from 'howler';

import {getIsMuted, SOUNDS, withMinimalExecutionTime} from './BaseSound';

const config = {prefix: '/sounds/'};

const isDesktopChromium = !isMobile() && navigator.userAgent.includes('Chrome/');

// One load per sound. Its Howl is reused for every later play, so the file is read and decoded only once.
const soundLoads = new Map<ValueOf<typeof SOUNDS>, Promise<Howl | undefined>>();
const activeBlobUrls = new Map<ValueOf<typeof SOUNDS>, string>();
let cacheGeneration = 0;

// Blob URLs of the sounds that are played through an audio element instead of Howler.
const soundUrls = new Map<ValueOf<typeof SOUNDS>, Promise<string>>();

function getErrorMessage(error: unknown) {
    if (error !== null && (typeof error === 'object' || typeof error === 'function') && 'message' in error) {
        return error.message;
    }
    return undefined;
}

function revokeSoundBlobUrl(soundFile: ValueOf<typeof SOUNDS>, blobUrl?: string) {
    if (!blobUrl || activeBlobUrls.get(soundFile) !== blobUrl) {
        return;
    }

    activeBlobUrls.delete(soundFile);
    URL.revokeObjectURL(blobUrl);
}

function cacheSoundAssets() {
    // Exit early if the Cache API is not available in the current browser.
    if (!('caches' in window)) {
        return;
    }

    caches.open('sound-assets').then((cache) => {
        const soundFiles = Object.values(SOUNDS).map((sound) => `${config.prefix}${sound}.mp3`);

        // Cache each sound file if it's not already cached.
        const cachePromises = soundFiles.map((soundFile) => {
            return cache.match(soundFile).then((response) => {
                if (response) {
                    return;
                }
                return cache.add(soundFile);
            });
        });

        return Promise.all(cachePromises);
    });
}

function createSound(soundFile: ValueOf<typeof SOUNDS>, src: string, generation: number, blobUrl?: string): Howl {
    if (blobUrl) {
        activeBlobUrls.set(soundFile, blobUrl);
    }

    const sound: Howl = new Howl({
        src: [src],
        format: ['mp3'],
        onload: () => {
            // In Web Audio mode, Howler has already decoded and stored the AudioBuffer before onload fires.
            if (!Howler.usingWebAudio) {
                return;
            }
            revokeSoundBlobUrl(soundFile, blobUrl);
        },
        onloaderror: (_id: number, error: unknown) => {
            Log.alert('[sound] Load error:', {message: getErrorMessage(error)});
            revokeSoundBlobUrl(soundFile, blobUrl);

            // Forget the failed load so the next play retries, unless the cache was cleared since it started.
            if (generation === cacheGeneration) {
                soundLoads.delete(soundFile);
            }
            sound.unload();
        },
        onplayerror: (_id: number, error: unknown) => {
            Log.alert('[sound] Play error:', {message: getErrorMessage(error)});
        },
    });
    return sound;
}

async function readCachedSound(soundSrc: string): Promise<Blob | undefined> {
    try {
        const cache = await caches.open('sound-assets');
        const response = await cache.match(soundSrc);
        return response ? await response.blob() : undefined;
    } catch {
        // If the Cache API read fails, the caller loads the sound from the network instead.
        return undefined;
    }
}

async function loadSound(soundFile: ValueOf<typeof SOUNDS>, generation: number): Promise<Howl | undefined> {
    const soundSrc = `${config.prefix}${soundFile}.mp3`;

    // Fallback to fetching from network if the Cache API is not available
    if (!('caches' in window)) {
        return createSound(soundFile, soundSrc, generation);
    }

    const soundBlob = await readCachedSound(soundSrc);

    if (generation !== cacheGeneration) {
        return undefined;
    }

    if (soundBlob) {
        const soundUrl = URL.createObjectURL(soundBlob);
        return createSound(soundFile, soundUrl, generation, soundUrl);
    }

    return createSound(soundFile, soundSrc, generation);
}

async function unloadSound(soundLoad: Promise<Howl | undefined>) {
    const sound = await soundLoad;
    sound?.unload();
}

async function loadSoundUrl(soundFile: ValueOf<typeof SOUNDS>): Promise<string> {
    const soundSrc = `${config.prefix}${soundFile}.mp3`;
    const cachedSound = await readCachedSound(soundSrc);
    if (cachedSound) {
        return URL.createObjectURL(cachedSound);
    }

    // Our Content-Security-Policy only lets audio elements load blob URLs, so the file can't be passed to them by its path.
    const response = await fetch(soundSrc);
    if (!response.ok) {
        throw new Error(`Failed to download the sound, status ${response.status}`);
    }
    return URL.createObjectURL(await response.blob());
}

async function revokeSoundUrl(soundUrlLoad: Promise<string>) {
    try {
        URL.revokeObjectURL(await soundUrlLoad);
    } catch {
        // The sound never loaded, so there is no URL to revoke. The play that waited for it logs the error.
    }
}

/** Lets the next play load the sound again, unless the cache was cleared since this load started. */
function forgetSoundUrl(soundFile: ValueOf<typeof SOUNDS>, soundUrlLoad: Promise<string>) {
    if (soundUrls.get(soundFile) !== soundUrlLoad) {
        return;
    }
    soundUrls.delete(soundFile);
    revokeSoundUrl(soundUrlLoad);
}

async function playWithAudioElement(soundFile: ValueOf<typeof SOUNDS>) {
    let soundUrlLoad = soundUrls.get(soundFile);
    if (!soundUrlLoad) {
        soundUrlLoad = loadSoundUrl(soundFile);
        soundUrls.set(soundFile, soundUrlLoad);
    }

    let soundUrl: string;
    try {
        soundUrl = await soundUrlLoad;
    } catch (error) {
        Log.alert('[sound] Load error:', {message: getErrorMessage(error)});
        forgetSoundUrl(soundFile, soundUrlLoad);
        return;
    }

    // Skip the play if sounds were muted or cleared while we waited for the file.
    if (getIsMuted() || soundUrls.get(soundFile) !== soundUrlLoad) {
        return;
    }

    try {
        await new Audio(soundUrl).play();
    } catch (error) {
        // Browsers refuse to play sounds until the user interacts with the page, for example when a message arrives right after a reload.
        if (error instanceof DOMException && error.name === 'NotAllowedError') {
            return;
        }
        Log.alert('[sound] Play error:', {message: getErrorMessage(error)});
        forgetSoundUrl(soundFile, soundUrlLoad);
    }
}

const playSound = async (soundFile: ValueOf<typeof SOUNDS>) => {
    if (getIsMuted()) {
        return;
    }

    // Howler creates an AudioContext with the first sound, and desktop Chromium freezes the page until its audio process has started. Audio elements don't wait for it.
    // Hidden tabs keep using Howler because Chromium may not load an audio element until the tab is visible, and nobody notices a freeze there.
    if (isDesktopChromium && !document.hidden) {
        await playWithAudioElement(soundFile);
        return;
    }

    let soundLoad = soundLoads.get(soundFile);
    if (!soundLoad) {
        soundLoad = loadSound(soundFile, cacheGeneration);
        soundLoads.set(soundFile, soundLoad);
    }

    const sound = await soundLoad;

    // Skip the play if sounds were muted, or the load failed or was cleared while we waited for it.
    if (!sound || getIsMuted() || soundLoads.get(soundFile) !== soundLoad) {
        return;
    }
    sound.play();
};

function clearSoundAssetsCache() {
    cacheGeneration++;

    for (const soundLoad of soundLoads.values()) {
        unloadSound(soundLoad);
    }
    soundLoads.clear();

    for (const blobUrl of activeBlobUrls.values()) {
        URL.revokeObjectURL(blobUrl);
    }
    activeBlobUrls.clear();

    for (const soundUrlLoad of soundUrls.values()) {
        revokeSoundUrl(soundUrlLoad);
    }
    soundUrls.clear();

    // Exit early if the Cache API is not available in the current browser.
    if (!('caches' in window)) {
        return;
    }

    caches
        .delete('sound-assets')
        .then((success) => {
            if (success) {
                return;
            }
            Log.alert('[sound] Failed to clear sound assets cache.');
        })
        .catch((error) => {
            Log.alert('[sound] Error clearing sound assets cache:', {message: getErrorMessage(error)});
        });
}

// Cache sound assets on load
cacheSoundAssets();

export {SOUNDS, clearSoundAssetsCache};
export default withMinimalExecutionTime(playSound, 300);
