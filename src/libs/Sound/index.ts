import Log from '@libs/Log';

import type {ValueOf} from 'type-fest';

import {Howl, Howler} from 'howler';

import {getIsMuted, SOUNDS, withMinimalExecutionTime} from './BaseSound';

const config = {prefix: '/sounds/'};

const soundCache = new Map<ValueOf<typeof SOUNDS>, Howl>();
const pendingSoundLoads = new Map<ValueOf<typeof SOUNDS>, Promise<Howl | undefined>>();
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

function createAndPlaySound(soundFile: ValueOf<typeof SOUNDS>, src: string, blobUrl?: string): Howl | undefined {
    const soundRef: {current?: Howl} = {};
    let didFailToLoad = false;

    if (blobUrl) {
        activeBlobUrls.set(soundFile, blobUrl);
    }

    const sound = new Howl({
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
            didFailToLoad = true;
            Log.alert('[sound] Load error:', {message: getErrorMessage(error)});
            revokeSoundBlobUrl(soundFile, blobUrl);
            if (soundRef.current && soundCache.get(soundFile) === soundRef.current) {
                soundCache.delete(soundFile);
            }
            soundRef.current?.unload();
        },
        onplayerror: (_id: number, error: unknown) => {
            Log.alert('[sound] Play error:', {message: getErrorMessage(error)});
        },
    });
    soundRef.current = sound;

    if (didFailToLoad) {
        sound.unload();
        return undefined;
    }

    soundCache.set(soundFile, sound);
    sound.play();
    return sound;
}

async function loadAndPlaySound(soundFile: ValueOf<typeof SOUNDS>, soundSrc: string, generation: number): Promise<Howl | undefined> {
    let soundBlob: Blob | undefined;
    try {
        const cache = await caches.open('sound-assets');
        const response = await cache.match(soundSrc);
        soundBlob = response ? await response.blob() : undefined;
    } catch {
        // If the Cache API read fails, fall back to loading the sound from the network below.
        soundBlob = undefined;
    }

    if (generation !== cacheGeneration || getIsMuted()) {
        return undefined;
    }

    if (soundBlob) {
        const soundUrl = URL.createObjectURL(soundBlob);
        return createAndPlaySound(soundFile, soundUrl, soundUrl);
    }

    return createAndPlaySound(soundFile, soundSrc);
}

const playSound = (soundFile: ValueOf<typeof SOUNDS>) => {
    if (getIsMuted()) {
        return;
    }

    const cachedSound = soundCache.get(soundFile);
    if (cachedSound) {
        cachedSound.play();
        return;
    }

    const soundSrc = `${config.prefix}${soundFile}.mp3`;

    if (!('caches' in window)) {
        // Fallback to fetching from network if not in cache
        createAndPlaySound(soundFile, soundSrc);
        return;
    }

    const generation = cacheGeneration;
    const existingLoad = pendingSoundLoads.get(soundFile);
    if (existingLoad) {
        existingLoad.then((loadedSound) => {
            if (!loadedSound || getIsMuted() || generation !== cacheGeneration || soundCache.get(soundFile) !== loadedSound) {
                return;
            }
            loadedSound.play();
        });
        return;
    }

    const loadPromise = loadAndPlaySound(soundFile, soundSrc, generation).finally(() => {
        if (pendingSoundLoads.get(soundFile) !== loadPromise) {
            return;
        }
        pendingSoundLoads.delete(soundFile);
    });

    pendingSoundLoads.set(soundFile, loadPromise);
};

function clearSoundAssetsCache() {
    cacheGeneration++;
    pendingSoundLoads.clear();

    for (const sound of soundCache.values()) {
        sound.unload();
    }
    soundCache.clear();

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
