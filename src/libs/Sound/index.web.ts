import Log from '@libs/Log';

import type {ValueOf} from 'type-fest';

import {Howl, Howler} from 'howler';

import {getIsMuted, SOUNDS, withMinimalExecutionTime} from './BaseSound';

const config = {prefix: '/sounds/'};

// One load per sound. Its Howl is reused for every later play, so the file is read and decoded only once.
const soundLoads = new Map<ValueOf<typeof SOUNDS>, Promise<Howl | undefined>>();
const activeBlobUrls = new Map<ValueOf<typeof SOUNDS>, string>();
let cacheGeneration = 0;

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

async function loadSound(soundFile: ValueOf<typeof SOUNDS>, generation: number): Promise<Howl | undefined> {
    const soundSrc = `${config.prefix}${soundFile}.mp3`;

    // Fallback to fetching from network if the Cache API is not available
    if (!('caches' in window)) {
        return createSound(soundFile, soundSrc, generation);
    }

    let soundBlob: Blob | undefined;
    try {
        const cache = await caches.open('sound-assets');
        const response = await cache.match(soundSrc);
        soundBlob = response ? await response.blob() : undefined;
    } catch {
        // If the Cache API read fails, fall back to loading the sound from the network below.
    }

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

const playSound = async (soundFile: ValueOf<typeof SOUNDS>) => {
    if (getIsMuted()) {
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
