import type * as SoundModule from '@libs/Sound';

import type {AudioStatus} from 'expo-audio';

type StatusListener = (status: Partial<AudioStatus>) => void;

type MockPlayer = {source: unknown; play: jest.Mock; remove: jest.Mock; removeListener: jest.Mock; emitStatus: StatusListener};

const mockPlayers: MockPlayer[] = [];
const mockCreateAudioPlayer = jest.fn((source: unknown, options: unknown) => {
    const listeners: StatusListener[] = [];
    const player = {
        source,
        options,
        play: jest.fn(),
        remove: jest.fn(),
        removeListener: jest.fn(),
        emitStatus: (status: Partial<AudioStatus>) => {
            for (const listener of listeners) {
                listener(status);
            }
        },
    };
    mockPlayers.push(player);
    return {
        ...player,
        addListener: (_event: string, listener: StatusListener) => {
            listeners.push(listener);
            return {remove: player.removeListener};
        },
    };
});
const mockClearPreloadedSource = jest.fn<void, [string]>();
const mockGetIsMuted = jest.fn(() => false);
const mockInfo = jest.fn<void, unknown[]>();

jest.mock('expo-audio', () => ({
    createAudioPlayer: (source: unknown, options: unknown) => mockCreateAudioPlayer(source, options),
    clearPreloadedSource: (source: string) => mockClearPreloadedSource(source),
}));
jest.mock('@libs/Sound/BaseSound', () => ({
    SOUNDS: {DONE: 'done', SUCCESS: 'success', ATTENTION: 'attention', RECEIVE: 'receive'},
    getIsMuted: () => mockGetIsMuted(),
    withMinimalExecutionTime: (play: (sound: string) => void) => play,
}));
jest.mock('@libs/Log', () => ({info: (...args: unknown[]) => mockInfo(...args)}));

const FINISHED: Partial<AudioStatus> = {playing: false, didJustFinish: true, error: null};

function getPlayers(source: string) {
    return mockPlayers.filter((player) => player.source === source);
}

describe('Sound', () => {
    let playSound: typeof SoundModule.default;
    let SOUNDS: typeof SoundModule.SOUNDS;

    beforeEach(() => {
        jest.clearAllMocks();
        mockPlayers.length = 0;
        mockGetIsMuted.mockReturnValue(false);

        // Every test starts from a new page load, because the module prepares its players when it loads
        jest.isolateModules(() => {
            ({default: playSound, SOUNDS} = jest.requireActual<typeof SoundModule>('@libs/Sound/index.web.ts'));
        });
    });

    it('loads a player for every sound when the page loads', () => {
        // Given a page that has just loaded
        // When no sound has played yet
        // Then every sound already has a player, because Chromium can't load the first one after the user has left the tab.
        // They all use downloadFirst, because the Content-Security-Policy blocks loading the files by their path.
        expect(mockCreateAudioPlayer.mock.calls).toEqual([
            ['/sounds/done.mp3', {downloadFirst: true}],
            ['/sounds/success.mp3', {downloadFirst: true}],
            ['/sounds/attention.mp3', {downloadFirst: true}],
            ['/sounds/receive.mp3', {downloadFirst: true}],
        ]);
    });

    it('plays the loaded player first and another one when the same sound is still playing', () => {
        // Given a sound that is playing
        playSound(SOUNDS.DONE);
        expect(getPlayers('/sounds/done.mp3').map((player) => player.play.mock.calls.length)).toEqual([1]);

        // When the same sound plays again before the first one has finished
        playSound(SOUNDS.DONE);

        // Then it gets its own player, because reusing the first one would cut it off
        expect(getPlayers('/sounds/done.mp3').map((player) => player.play.mock.calls.length)).toEqual([1, 1]);
    });

    it('does not play when sounds are muted', () => {
        // Given the user muted sounds
        mockGetIsMuted.mockReturnValue(true);

        // When a sound plays
        playSound(SOUNDS.SUCCESS);

        // Then nothing is heard
        expect(getPlayers('/sounds/success.mp3').map((player) => player.play.mock.calls.length)).toEqual([0]);
    });

    it('releases a player only when its sound has finished and keeps one ready for the next play', () => {
        // Given two overlapping plays of the same sound
        playSound(SOUNDS.RECEIVE);
        playSound(SOUNDS.RECEIVE);
        const [first, second] = getPlayers('/sounds/receive.mp3');

        // When the first one reports progress
        first?.emitStatus({playing: true, didJustFinish: false, error: null});

        // Then it is kept, because removing it would cut the sound off
        expect(first?.remove).not.toHaveBeenCalled();

        // When both finish
        first?.emitStatus(FINISHED);
        second?.emitStatus(FINISHED);

        // Then both are released and only one new player is loaded, so players don't pile up in memory
        expect(first?.remove).toHaveBeenCalledTimes(1);
        expect(first?.removeListener).toHaveBeenCalledTimes(1);
        expect(second?.remove).toHaveBeenCalledTimes(1);
        expect(getPlayers('/sounds/receive.mp3')).toHaveLength(3);
        expect(mockClearPreloadedSource).not.toHaveBeenCalled();
    });

    it('downloads the sound again after a play fails', () => {
        // Given a sound whose downloaded file is broken
        playSound(SOUNDS.ATTENTION);
        const [player] = getPlayers('/sounds/attention.mp3');

        // When the play fails
        player?.emitStatus({playing: false, didJustFinish: false, error: 'Playback error (code 4)'});

        // Then the broken copy is dropped before the next player loads, because otherwise the sound would stay silent until the page is reloaded
        expect(player?.remove).toHaveBeenCalledTimes(1);
        expect(mockClearPreloadedSource).toHaveBeenCalledWith('/sounds/attention.mp3');
        expect(mockClearPreloadedSource.mock.invocationCallOrder.at(0)).toBeLessThan(mockCreateAudioPlayer.mock.invocationCallOrder.at(-1) ?? 0);
        expect(getPlayers('/sounds/attention.mp3')).toHaveLength(2);
        expect(mockInfo).toHaveBeenCalledWith('[sound] Play error:', false, {message: 'Playback error (code 4)'});
    });

    describe('on iPhones', () => {
        const audioSession: NonNullable<Navigator['audioSession']> = {type: 'auto'};
        const video = document.createElement('video');

        beforeEach(() => {
            audioSession.type = 'auto';
            Object.defineProperty(navigator, 'audioSession', {configurable: true, value: audioSession});
            document.body.appendChild(video);
        });

        afterEach(() => {
            Reflect.deleteProperty(navigator, 'audioSession');
            video.remove();
            jest.restoreAllMocks();
        });

        it('marks sounds as notifications until a video plays', () => {
            // Given a page where no video is playing
            // When a sound plays
            playSound(SOUNDS.RECEIVE);

            // Then it's marked as a notification, because otherwise it stops the user's music and is heard in silent mode
            expect(audioSession.type).toBe('transient');

            // When the user starts a video
            video.dispatchEvent(new Event('play'));

            // Then the page goes back to the default type, because a video should be heard in silent mode
            expect(audioSession.type).toBe('auto');
        });

        it('leaves the type alone while a video is playing', () => {
            // Given a video that is playing
            jest.spyOn(video, 'paused', 'get').mockReturnValue(false);

            // When a sound plays
            playSound(SOUNDS.RECEIVE);

            // Then the type stays the same, because it applies to the whole page and would mute the video in silent mode
            expect(audioSession.type).toBe('auto');
            expect(getPlayers('/sounds/receive.mp3').at(0)?.play).toHaveBeenCalledTimes(1);
        });
    });
});
