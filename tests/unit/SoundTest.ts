import {waitFor} from '@testing-library/react-native';

import Log from '@libs/Log';
import type * as SoundModule from '@libs/Sound';

import {Howl, Howler} from 'howler';

const {default: playSound, clearSoundAssetsCache, SOUNDS} = jest.requireActual<typeof SoundModule>('@libs/Sound/index.web.ts');

type MockHowlInstance = {
    play: jest.Mock;
    unload: jest.Mock;
};

const mockHowlInstances: MockHowlInstance[] = [];
const mockGetIsMuted = jest.fn(() => false);
jest.mock('@libs/Sound/BaseSound', () => ({
    SOUNDS: {DONE: 'done', SUCCESS: 'success', ATTENTION: 'attention', RECEIVE: 'receive'},
    getIsMuted: () => mockGetIsMuted(),
    withMinimalExecutionTime: (play: (sound: string) => void) => play,
}));
jest.mock('howler', () => ({
    Howl: jest.fn().mockImplementation(() => {
        const instance: MockHowlInstance = {play: jest.fn(), unload: jest.fn()};
        mockHowlInstances.push(instance);
        return instance;
    }),
    Howler: {usingWebAudio: true},
}));
jest.mock('@libs/Log', () => ({alert: jest.fn()}));

const mockHowl = jest.mocked(Howl);
const mockAlert = jest.spyOn(Log, 'alert');

function setupCacheAPI(matchImpl: jest.Mock, deleteImpl: jest.Mock = jest.fn().mockResolvedValue(true)) {
    const cache = {match: matchImpl, add: jest.fn()};
    const open = jest.fn().mockResolvedValue(cache);
    const cacheAPI = {open, delete: deleteImpl};
    Object.defineProperty(window, 'caches', {configurable: true, value: cacheAPI});
    Object.defineProperty(globalThis, 'caches', {configurable: true, value: cacheAPI});
    return {cache, open, deleteCache: deleteImpl};
}

describe('Sound', () => {
    const createObjectURL = jest.fn(() => 'blob:sound');
    const revokeObjectURL = jest.fn();

    beforeEach(() => {
        Reflect.deleteProperty(window, 'caches');
        Reflect.deleteProperty(globalThis, 'caches');
        Object.defineProperty(URL, 'createObjectURL', {configurable: true, value: createObjectURL});
        Object.defineProperty(URL, 'revokeObjectURL', {configurable: true, value: revokeObjectURL});
        Howler.usingWebAudio = true;
        clearSoundAssetsCache();
        mockHowlInstances.length = 0;
        jest.clearAllMocks();
        createObjectURL.mockImplementation(() => 'blob:sound');
        mockGetIsMuted.mockReturnValue(false);
    });

    it('plays through the network fallback and preserves load and play error messages', () => {
        // Given no Cache API, so the sound has to load from the network
        // When the sound plays and then fails to load and to play
        playSound(SOUNDS.DONE);
        const options = mockHowl.mock.calls.at(-1)?.[0];
        expect(options?.src).toEqual(['/sounds/done.mp3']);
        expect(options?.onloaderror).toBeDefined();
        if (!options) {
            throw new Error('Expected network Howl options');
        }
        options.onloaderror?.(0, {message: 'load failed'});
        options.onplayerror?.(0, new Error('play failed'));

        // Then both error messages are logged, because the errors are no longer assumed to be Error objects
        expect(mockAlert).toHaveBeenCalledWith('[sound] Load error:', {message: 'load failed'});
        expect(mockAlert).toHaveBeenCalledWith('[sound] Play error:', {message: 'play failed'});
    });

    it('does not start playback when muted', () => {
        // Given the device is muted
        mockGetIsMuted.mockReturnValue(true);

        // When a sound is played
        playSound(SOUNDS.SUCCESS);

        // Then no sound is created, so nothing plays while muted
        expect(mockHowl).not.toHaveBeenCalled();
    });

    it('uses a cached blob URL and handles cache deletion failures', async () => {
        // Given the sound is already in the cache, and deleting the cache fails
        const blob = new Blob(['sound']);
        const match = jest.fn().mockResolvedValue({blob: () => Promise.resolve(blob)});
        setupCacheAPI(match, jest.fn().mockResolvedValue(false));

        // When the sound plays
        playSound(SOUNDS.ATTENTION);

        // Then it plays from the cached file instead of loading it again
        await waitFor(() => {
            expect(match).toHaveBeenCalledWith('/sounds/attention.mp3');
            expect(createObjectURL).toHaveBeenCalledWith(blob);
            expect(mockHowl.mock.calls.at(-1)?.[0].src).toEqual(['blob:sound']);
        });

        // When the cache is cleared
        clearSoundAssetsCache();

        // Then the failed deletion is logged
        await waitFor(() => {
            expect(mockAlert).toHaveBeenCalledWith('[sound] Failed to clear sound assets cache.');
        });
    });

    it('logs an absent message for a rejected cache deletion', async () => {
        // Given deleting the cache fails with a plain string instead of an Error
        const cacheAPI = {delete: jest.fn().mockRejectedValue('failure')};
        Object.defineProperty(window, 'caches', {configurable: true, value: cacheAPI});
        Object.defineProperty(globalThis, 'caches', {configurable: true, value: cacheAPI});

        // When the cache is cleared
        clearSoundAssetsCache();

        // Then the error is logged without a message, because a string has no message to read
        await waitFor(() => {
            expect(mockAlert).toHaveBeenCalledWith('[sound] Error clearing sound assets cache:', {message: undefined});
        });
    });

    it('reuses a single Howl instance per sound and revokes the blob URL once loaded in Web Audio mode', async () => {
        // Given a cached sound asset and Web Audio mode enabled
        const blob = new Blob(['sound']);
        const match = jest.fn().mockResolvedValue({blob: () => Promise.resolve(blob)});
        const {open} = setupCacheAPI(match);

        // When the same sound is played multiple times
        playSound(SOUNDS.RECEIVE);

        await waitFor(() => {
            expect(mockHowl).toHaveBeenCalledTimes(1);
        });

        const firstInstance = mockHowlInstances.at(0);
        const options = mockHowl.mock.calls.at(0)?.[0];
        options?.onload?.(0);

        playSound(SOUNDS.RECEIVE);
        playSound(SOUNDS.RECEIVE);

        // Then only one Howl and one blob URL are created, the blob URL is revoked on load, and the cached Howl is reused
        await waitFor(() => {
            expect(firstInstance?.play).toHaveBeenCalledTimes(3);
        });
        expect(mockHowl).toHaveBeenCalledTimes(1);
        expect(createObjectURL).toHaveBeenCalledTimes(1);
        expect(open).toHaveBeenCalledTimes(1);
        expect(revokeObjectURL).toHaveBeenCalledTimes(1);
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:sound');

        // When the cache is cleared later, the Howl is unloaded and the already-revoked blob URL is not revoked again
        clearSoundAssetsCache();
        await waitFor(() => {
            expect(firstInstance?.unload).toHaveBeenCalledTimes(1);
        });
        expect(revokeObjectURL).toHaveBeenCalledTimes(1);
    });

    it('keeps the blob URL alive in HTML5 Audio fallback mode until the cache is cleared', async () => {
        // Given HTML5 Audio fallback mode without Web Audio
        Howler.usingWebAudio = false;
        const blob = new Blob(['sound']);
        const match = jest.fn().mockResolvedValue({blob: () => Promise.resolve(blob)});
        setupCacheAPI(match);

        // When the sound loads and replays
        playSound(SOUNDS.DONE);
        await waitFor(() => {
            expect(mockHowl).toHaveBeenCalledTimes(1);
        });

        const options = mockHowl.mock.calls[0]?.[0];
        options?.onload?.(0);
        playSound(SOUNDS.DONE);

        // Then the same Howl replays and the blob URL stays alive for HTML5 Audio playback until clearSoundAssetsCache is called
        await waitFor(() => {
            expect(mockHowlInstances.at(0)?.play).toHaveBeenCalledTimes(2);
        });
        expect(revokeObjectURL).not.toHaveBeenCalled();

        clearSoundAssetsCache();
        expect(revokeObjectURL).toHaveBeenCalledTimes(1);
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:sound');
    });

    it('revokes the blob URL, unloads, evicts, and retries after onloaderror', async () => {
        // Given a cached sound whose first load fails
        const blob = new Blob(['sound']);
        const match = jest.fn().mockResolvedValue({blob: () => Promise.resolve(blob)});
        setupCacheAPI(match);
        let urlCounter = 0;
        createObjectURL.mockImplementation(() => `blob:sound-${++urlCounter}`);

        // When the first play triggers onloaderror
        playSound(SOUNDS.SUCCESS);
        await waitFor(() => {
            expect(mockHowl).toHaveBeenCalledTimes(1);
        });

        const firstInstance = mockHowlInstances.at(0);
        mockHowl.mock.calls.at(0)?.[0].onloaderror?.(0, new Error('decode failed'));

        // Then the failed Howl is unloaded and its blob URL is revoked
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:sound-1');
        expect(firstInstance?.unload).toHaveBeenCalledTimes(1);

        // When the same sound is played again
        playSound(SOUNDS.SUCCESS);

        // Then a fresh Howl is created and played
        await waitFor(() => {
            expect(mockHowl).toHaveBeenCalledTimes(2);
            expect(mockHowl.mock.calls[1]?.[0].src).toEqual(['blob:sound-2']);
            expect(mockHowlInstances.at(1)?.play).toHaveBeenCalledTimes(1);
        });
    });

    it('deduplicates concurrent in-flight loads for the same sound', async () => {
        // Given a Cache API lookup that stays pending across two back-to-back calls
        const blob = new Blob(['sound']);
        let resolveBlob: (value: Blob) => void = () => {};
        const blobPromise = new Promise<Blob>((resolve) => {
            resolveBlob = resolve;
        });
        const match = jest.fn().mockResolvedValue({blob: () => blobPromise});
        const {open} = setupCacheAPI(match);

        // When playSound is called twice before the cache lookup resolves
        playSound(SOUNDS.DONE);
        playSound(SOUNDS.DONE);
        resolveBlob(blob);

        // Then only one Howl and one blob URL are created, and both plays run on the shared instance
        await waitFor(() => {
            expect(mockHowl).toHaveBeenCalledTimes(1);
            expect(mockHowlInstances.at(0)?.play).toHaveBeenCalledTimes(2);
        });
        expect(open).toHaveBeenCalledTimes(1);
        expect(createObjectURL).toHaveBeenCalledTimes(1);
    });

    it('unloads cached Howls and discards in-flight loads when clearSoundAssetsCache is called', async () => {
        // Given a cached sound and an in-flight load for another sound
        const blob = new Blob(['sound']);
        let resolvePendingBlob: (value: Blob) => void = () => {};
        const pendingBlobPromise = new Promise<Blob>((resolve) => {
            resolvePendingBlob = resolve;
        });
        const match = jest.fn((src: string) => {
            if (src.includes('receive')) {
                return Promise.resolve({blob: () => pendingBlobPromise});
            }
            return Promise.resolve({blob: () => Promise.resolve(blob)});
        });
        setupCacheAPI(match);

        playSound(SOUNDS.DONE);
        await waitFor(() => {
            expect(mockHowl).toHaveBeenCalledTimes(1);
        });
        const doneInstance = mockHowlInstances.at(0);

        playSound(SOUNDS.RECEIVE);

        // When clearSoundAssetsCache runs before the in-flight load resolves
        clearSoundAssetsCache();
        resolvePendingBlob(blob);

        // Then the cached Howl is unloaded and the stale in-flight load does not create a Howl or leak a blob URL
        await waitFor(() => {
            expect(doneInstance?.unload).toHaveBeenCalledTimes(1);
        });
        // Let the stale load finish before checking that it created nothing
        await new Promise((resolve) => {
            setTimeout(resolve, 0);
        });
        expect(mockHowl).toHaveBeenCalledTimes(1);
        expect(createObjectURL).toHaveBeenCalledTimes(1);

        // When the sound plays again after clearing, a fresh Howl is created
        playSound(SOUNDS.DONE);
        await waitFor(() => {
            expect(mockHowl).toHaveBeenCalledTimes(2);
        });
    });
});
