import {waitFor} from '@testing-library/react-native';

import type * as BrowserModule from '@libs/Browser';
import Log from '@libs/Log';
import type * as SoundModule from '@libs/Sound';

import {Howl, Howler} from 'howler';

import createMock from '../utils/createMock';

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
jest.mock('@libs/Browser', () => jest.requireActual<typeof BrowserModule>('@libs/Browser/index.web.ts'));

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

describe('Sound on desktop Chromium', () => {
    const CHROME_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
    const SAFARI_USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
    const ANDROID_CHROME_USER_AGENT = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36';

    const mockAudioPlay = jest.fn<Promise<void>, []>();
    const mockAudio = jest.fn<HTMLAudioElement, [string]>(() => createMock<HTMLAudioElement>({play: mockAudioPlay}));
    const mockFetch = jest.fn<Promise<Response>, Parameters<typeof fetch>>();
    const createObjectURL = jest.fn(() => 'blob:sound');
    const revokeObjectURL = jest.fn();
    const blob = new Blob(['sound']);
    const originalAudio = global.Audio;
    const originalFetch = global.fetch;

    /** Loads a fresh copy of the sound module, because it reads the user agent once, when it loads. */
    function loadSoundModule(userAgent: string) {
        jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
        let soundModule: typeof SoundModule | undefined;
        let alert = mockAlert;
        jest.isolateModules(() => {
            soundModule = jest.requireActual<typeof SoundModule>('@libs/Sound/index.web.ts');
            alert = jest.mocked(jest.requireMock<{alert: typeof Log.alert}>('@libs/Log').alert);
        });
        if (!soundModule) {
            throw new Error('Expected the sound module to load');
        }
        return {playSoundFile: soundModule.default, clearCache: soundModule.clearSoundAssetsCache, alert};
    }

    beforeEach(() => {
        jest.clearAllMocks();
        mockHowlInstances.length = 0;
        mockGetIsMuted.mockReturnValue(false);
        mockAudioPlay.mockResolvedValue(undefined);
        Object.defineProperty(global, 'Audio', {configurable: true, value: mockAudio});
        global.fetch = mockFetch;
        Object.defineProperty(URL, 'createObjectURL', {configurable: true, value: createObjectURL});
        Object.defineProperty(URL, 'revokeObjectURL', {configurable: true, value: revokeObjectURL});
        setupCacheAPI(jest.fn().mockResolvedValue({blob: () => Promise.resolve(blob)}));
    });

    afterEach(() => {
        jest.restoreAllMocks();
        Object.defineProperty(global, 'Audio', {configurable: true, value: originalAudio});
        global.fetch = originalFetch;
    });

    it('plays through an audio element and loads the file once', async () => {
        // Given a visible page in desktop Chrome with the sound in the cache
        const {playSoundFile} = loadSoundModule(CHROME_USER_AGENT);

        // When the same sound plays twice
        await playSoundFile(SOUNDS.DONE);
        await playSoundFile(SOUNDS.DONE);

        // Then no Howl is created, because the AudioContext of the first Howl is what freezes the page, and both plays share one blob URL
        expect(mockAudio.mock.calls).toEqual([['blob:sound'], ['blob:sound']]);
        expect(mockAudioPlay).toHaveBeenCalledTimes(2);
        expect(createObjectURL).toHaveBeenCalledTimes(1);
        expect(mockHowlInstances).toHaveLength(0);
    });

    it.each([
        ['Safari', SAFARI_USER_AGENT, false],
        ['Chrome on Android', ANDROID_CHROME_USER_AGENT, false],
        ['a hidden tab in desktop Chrome', CHROME_USER_AGENT, true],
    ])('keeps using Howler in %s', async (_name, userAgent, isHidden) => {
        // Given a browser where the freeze doesn't happen, or a hidden tab, where Chrome may not load an audio element
        jest.spyOn(document, 'hidden', 'get').mockReturnValue(isHidden);
        const {playSoundFile} = loadSoundModule(userAgent);

        // When a sound plays
        await playSoundFile(SOUNDS.RECEIVE);

        // Then Howler plays it, so a message that arrives in the background is still heard on time
        expect(mockHowlInstances.at(0)?.play).toHaveBeenCalledTimes(1);
        expect(mockAudio).not.toHaveBeenCalled();
    });

    it.each([
        ['the cache is empty', () => setupCacheAPI(jest.fn().mockResolvedValue(undefined))],
        ['the cache cannot be read', () => setupCacheAPI(jest.fn().mockRejectedValue(new Error('read failed')))],
    ])('downloads the sound and plays it from a blob URL when %s', async (_name, setupCache) => {
        // Given a sound that the cache can no longer provide after the page has loaded, for example after signing out
        const {playSoundFile} = loadSoundModule(CHROME_USER_AGENT);
        setupCache();
        mockFetch.mockResolvedValue(createMock<Response>({ok: true, blob: () => Promise.resolve(blob)}));

        // When the sound plays
        await playSoundFile(SOUNDS.SUCCESS);

        // Then the audio element gets a blob URL, because the Content-Security-Policy blocks loading the file by its path
        expect(mockFetch).toHaveBeenCalledWith('/sounds/success.mp3');
        expect(createObjectURL).toHaveBeenCalledWith(blob);
        expect(mockAudio).toHaveBeenCalledWith('blob:sound');
    });

    it('logs a failed download and tries again on the next play', async () => {
        // Given an empty cache and a server that fails once
        setupCacheAPI(jest.fn().mockResolvedValue(undefined));
        mockFetch.mockResolvedValueOnce(createMock<Response>({ok: false, status: 500}));
        mockFetch.mockResolvedValueOnce(createMock<Response>({ok: true, blob: () => Promise.resolve(blob)}));
        const {playSoundFile, alert} = loadSoundModule(CHROME_USER_AGENT);

        // When the sound plays twice
        await playSoundFile(SOUNDS.DONE);
        expect(alert).toHaveBeenCalledWith('[sound] Load error:', {message: 'Failed to download the sound, status 500'});
        await playSoundFile(SOUNDS.DONE);

        // Then only the second play is heard, because a failed load must not mute the sound until the next reload
        expect(mockAudioPlay).toHaveBeenCalledTimes(1);
        expect(alert).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['does not log a play the browser refused before any interaction', 'NotAllowedError', 0, 1],
        ['logs any other failed play and loads the file again', 'NotSupportedError', 1, 2],
    ])('%s', async (_name, errorName, alertCount, loadCount) => {
        // Given an audio element that fails to play
        mockAudioPlay.mockRejectedValueOnce(new DOMException('play failed', errorName));
        const {playSoundFile, alert} = loadSoundModule(CHROME_USER_AGENT);

        // When the sound plays twice
        await playSoundFile(SOUNDS.RECEIVE);
        await playSoundFile(SOUNDS.RECEIVE);

        // Then a refusal is neither logged nor loaded again, because the browser refuses every sound on purpose until the user interacts with the page
        expect(alert).toHaveBeenCalledTimes(alertCount);
        expect(createObjectURL).toHaveBeenCalledTimes(loadCount);
    });

    it('stays silent when sounds are muted while the file is loading', async () => {
        // Given a sound that is still loading
        let resolvePendingBlob: (value: Blob) => void = () => {};
        const pendingBlob = new Promise<Blob>((resolve) => {
            resolvePendingBlob = resolve;
        });
        setupCacheAPI(jest.fn().mockResolvedValue({blob: () => pendingBlob}));
        const {playSoundFile} = loadSoundModule(CHROME_USER_AGENT);
        const pendingPlay = playSoundFile(SOUNDS.DONE);

        // When the user mutes sounds before the file has loaded
        mockGetIsMuted.mockReturnValue(true);
        resolvePendingBlob(blob);
        await pendingPlay;

        // Then nothing plays, because the mute setting has to apply right away
        expect(mockAudio).not.toHaveBeenCalled();
    });

    it('revokes the blob URL and skips a sound that is still loading when the cache is cleared', async () => {
        // Given one sound that already played and another one that is still loading
        let resolvePendingBlob: (value: Blob) => void = () => {};
        const pendingBlob = new Promise<Blob>((resolve) => {
            resolvePendingBlob = resolve;
        });
        setupCacheAPI(jest.fn((src: string) => Promise.resolve({blob: () => (src.includes('receive') ? pendingBlob : Promise.resolve(blob))})));
        createObjectURL.mockReturnValueOnce('blob:done').mockReturnValueOnce('blob:receive');
        const {playSoundFile, clearCache} = loadSoundModule(CHROME_USER_AGENT);
        await playSoundFile(SOUNDS.DONE);
        const pendingPlay = playSoundFile(SOUNDS.RECEIVE);

        // When the user signs out, which clears the cache, before the second sound has loaded
        clearCache();
        resolvePendingBlob(blob);
        await pendingPlay;

        // Then the second sound stays silent, and neither blob URL is left behind in memory
        expect(mockAudioPlay).toHaveBeenCalledTimes(1);
        await waitFor(() => {
            expect(revokeObjectURL.mock.calls).toEqual([['blob:done'], ['blob:receive']]);
        });
    });
});
