import type * as SoundModule from '@libs/Sound';

import type {AudioStatus} from 'expo-audio';

type StatusListener = (status: Partial<AudioStatus>) => void;

type MockPlayer = {
    source: unknown;
    playing: boolean;
    muted: boolean;

    /** Whether the player was muted and how the page was marked at the moment of every play */
    playedWith: Array<{muted: boolean; sessionType?: string}>;
    play: jest.Mock;
    pause: jest.Mock;
    seekTo: jest.Mock;
    remove: jest.Mock;
    emitStatus: StatusListener;
};

const mockPlayers: MockPlayer[] = [];
const mockCreateAudioPlayer = jest.fn<MockPlayer, [unknown, unknown]>((source) => {
    const listeners: StatusListener[] = [];
    const player: MockPlayer = {
        source,
        playing: false,
        muted: false,
        playedWith: [],
        play: jest.fn(() => {
            player.playedWith.push({muted: player.muted, sessionType: navigator.audioSession?.type});
        }),
        pause: jest.fn(),
        seekTo: jest.fn(),
        remove: jest.fn(),
        emitStatus: (status: Partial<AudioStatus>) => {
            const currentListeners = listeners.slice();
            for (const listener of currentListeners) {
                listener(status);
            }
        },
    };
    mockPlayers.push(player);
    return Object.assign(player, {
        addListener: (_event: string, listener: StatusListener) => {
            listeners.push(listener);
            return {remove: () => listeners.splice(listeners.indexOf(listener), 1)};
        },
    });
});
const mockClearPreloadedSource = jest.fn<void, [string]>();
const mockGetPreloadedSources = jest.fn<string[], []>();
const mockGetIsMuted = jest.fn(() => false);
const mockInfo = jest.fn<void, unknown[]>();

jest.mock('expo-audio', () => ({
    createAudioPlayer: (source: unknown, options: unknown) => mockCreateAudioPlayer(source, options),
    clearPreloadedSource: (source: string) => mockClearPreloadedSource(source),
    getPreloadedSources: () => mockGetPreloadedSources(),
}));
jest.mock('@libs/Sound/BaseSound', () => ({
    SOUNDS: {DONE: 'done', SUCCESS: 'success', ATTENTION: 'attention', RECEIVE: 'receive'},
    getIsMuted: () => mockGetIsMuted(),
    withMinimalExecutionTime: (play: (sound: string) => void) => play,
}));
jest.mock('@libs/Log', () => ({info: (...args: unknown[]) => mockInfo(...args)}));

const FINISHED: Partial<AudioStatus> = {playing: false, didJustFinish: true, error: null};

const SOUND_PATHS = ['/sounds/done.mp3', '/sounds/success.mp3', '/sounds/attention.mp3', '/sounds/receive.mp3'];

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
        mockGetPreloadedSources.mockReturnValue(SOUND_PATHS);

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

    it('uses the same player for every play of a sound', () => {
        // Given a sound that has played to its end
        playSound(SOUNDS.RECEIVE);
        const [player] = getPlayers('/sounds/receive.mp3');
        player?.emitStatus(FINISHED);

        // When it plays again
        playSound(SOUNDS.RECEIVE);

        // Then the same player is used, because Safari on iPhones refuses to play a new one outside a tap
        expect(getPlayers('/sounds/receive.mp3')).toHaveLength(1);
        expect(player?.play).toHaveBeenCalledTimes(2);
        expect(player?.remove).not.toHaveBeenCalled();
    });

    it('starts a sound again when it is still playing', () => {
        // Given a sound that is playing
        playSound(SOUNDS.SUCCESS);
        const [player] = getPlayers('/sounds/success.mp3');
        expect(player?.seekTo).not.toHaveBeenCalled();
        if (player) {
            player.playing = true;
        }

        // When the same sound plays again
        playSound(SOUNDS.SUCCESS);

        // Then it starts from the beginning, because playing a player that is already playing does nothing
        expect(player?.seekTo).toHaveBeenCalledWith(0);
        expect(player?.play).toHaveBeenCalledTimes(2);
    });

    it('does not play when sounds are muted', () => {
        // Given the user muted sounds
        mockGetIsMuted.mockReturnValue(true);

        // When a sound plays
        playSound(SOUNDS.SUCCESS);

        // Then nothing is heard
        expect(getPlayers('/sounds/success.mp3').map((player) => player.play.mock.calls.length)).toEqual([0]);
    });

    it('stops a sound that starts after the user muted sounds', () => {
        // Given a sound that was played while it was still downloading
        playSound(SOUNDS.RECEIVE);
        const [player] = getPlayers('/sounds/receive.mp3');

        // When the user mutes sounds and the sound starts because its download has finished
        mockGetIsMuted.mockReturnValue(true);
        player?.emitStatus({playing: true, didJustFinish: false, error: null});

        // Then it's stopped at the beginning, because the user must not hear it now and should hear all of it the next time
        expect(player?.pause).toHaveBeenCalledTimes(1);
        expect(player?.seekTo).toHaveBeenCalledWith(0);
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

    it('loads one new player when two plays of the same sound fail', () => {
        // Given two plays of the same sound before the user has interacted with the page
        playSound(SOUNDS.DONE);
        playSound(SOUNDS.DONE);
        const [player] = getPlayers('/sounds/done.mp3');

        // When the browser refuses them
        player?.emitStatus({playing: false, didJustFinish: false, error: 'NotAllowedError'});

        // Then the player is replaced once, so players don't pile up in memory
        expect(player?.remove).toHaveBeenCalledTimes(1);
        expect(getPlayers('/sounds/done.mp3')).toHaveLength(2);
    });

    it('does not touch the players on a click in browsers other than Safari', () => {
        // Given a browser without an audio session
        // When the user clicks
        document.body.click();

        // Then no player is played, because these browsers let every sound play after the first click
        expect(mockPlayers.every((player) => player.play.mock.calls.length === 0)).toBe(true);
    });

    describe('in Safari', () => {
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

            // Then it's marked as a notification before it starts, because otherwise it stops the user's music and is heard in silent mode
            expect(getPlayers('/sounds/receive.mp3').at(0)?.playedWith).toEqual([{muted: false, sessionType: 'transient'}]);

            // When the user starts a video
            jest.spyOn(video, 'paused', 'get').mockReturnValue(false);
            video.dispatchEvent(new Event('play'));

            // Then the page goes back to the default type, because a video should be heard in silent mode
            expect(audioSession.type).toBe('auto');
        });

        it('leaves the type alone while the user is listening to a video', () => {
            // Given a video that is playing with sound
            jest.spyOn(video, 'paused', 'get').mockReturnValue(false);

            // When a sound plays
            playSound(SOUNDS.RECEIVE);

            // Then the type stays the same, because it applies to the whole page and would mute the video in silent mode
            expect(audioSession.type).toBe('auto');
            expect(getPlayers('/sounds/receive.mp3').at(0)?.play).toHaveBeenCalledTimes(1);
        });

        it('ignores a muted video until the user turns its sound on', () => {
            // Given a video that is playing without sound, which is how videos start in the app
            jest.spyOn(video, 'paused', 'get').mockReturnValue(false);
            video.muted = true;
            video.dispatchEvent(new Event('play'));

            // When a sound plays
            playSound(SOUNDS.RECEIVE);

            // Then it's still marked as a notification, because there is no video sound to protect
            expect(audioSession.type).toBe('transient');

            // When the user turns the sound of the video on
            video.muted = false;
            video.dispatchEvent(new Event('volumechange'));

            // Then the page goes back to the default type, because the video should be heard in silent mode
            expect(audioSession.type).toBe('auto');
        });

        it('unlocks every player once during a click', () => {
            // Given a page the user has not clicked yet
            // When the user clicks twice
            document.body.click();
            document.body.click();

            // Then every player was played once and stopped right away, because Safari on iPhones only plays the sound
            // of a received message when its audio element was already played during a tap
            expect(mockPlayers).toHaveLength(4);
            for (const player of mockPlayers) {
                expect(player.pause).toHaveBeenCalledTimes(1);

                // It happens without sound, and on a page marked as a notification, because otherwise the click itself could stop the user's music
                expect(player.playedWith).toEqual([{muted: true, sessionType: 'transient'}]);
                expect(player.muted).toBe(false);
            }
        });

        it('does not unlock a player that is playing', () => {
            // Given a sound that is playing when the user clicks for the first time
            const [player] = getPlayers('/sounds/receive.mp3');
            if (player) {
                player.playing = true;
            }

            // When the user clicks
            document.body.click();

            // Then the sound goes on, because unlocking the player would cut it off
            expect(player?.pause).not.toHaveBeenCalled();

            // When the user clicks again after the sound has ended
            if (player) {
                player.playing = false;
            }
            document.body.click();

            // Then the player is unlocked
            expect(player?.playedWith).toEqual([{muted: true, sessionType: 'transient'}]);
        });

        it('unlocks a player that was not downloaded at the first click', () => {
            // Given a sound that is still downloading when the user clicks
            mockGetPreloadedSources.mockReturnValue([]);
            document.body.click();
            const [player] = getPlayers('/sounds/receive.mp3');
            expect(player?.play).not.toHaveBeenCalled();

            // When the user clicks again after the download has finished
            mockGetPreloadedSources.mockReturnValue(SOUND_PATHS);
            document.body.click();

            // Then the player is unlocked, because it only got its final audio element when the download finished
            expect(player?.play).toHaveBeenCalledTimes(1);
        });

        it('unlocks the new player after a play fails', () => {
            // Given a sound that failed after the first click, so its player was replaced
            document.body.click();
            playSound(SOUNDS.RECEIVE);
            getPlayers('/sounds/receive.mp3').at(0)?.emitStatus({playing: false, didJustFinish: false, error: 'NotAllowedError'});

            // When the user clicks again
            document.body.click();

            // Then the new player is unlocked too, because otherwise received messages would stay silent
            expect(getPlayers('/sounds/receive.mp3').at(1)?.play).toHaveBeenCalledTimes(1);
        });
    });
});
