import playSound, {SOUNDS} from '@libs/Sound/index.native';

import {emitAppState} from '../utils/ReactNativeMockUtils';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockPlay = jest.fn();
const mockReleasePlayer = jest.fn();
const mockRemoveSubscription = jest.fn();
const mockCreateAudioPlayer = jest.fn(() => ({
    play: mockPlay,
    release: mockReleasePlayer,
    addListener: () => ({remove: mockRemoveSubscription}),
}));

jest.mock('@libs/Log');
jest.mock('expo-audio', () => ({
    createAudioPlayer: () => mockCreateAudioPlayer(),
    setAudioModeAsync: () => Promise.resolve(),
}));

describe('Sound/index.native', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        emitAppState('active');
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('releases the player when iOS refuses to activate the audio session', async () => {
        // Given expo-audio throws from play() the way it does when AVAudioSession.setActive(true) fails
        mockPlay.mockImplementationOnce(() => {
            throw new Error('UnexpectedException: Session activation failed');
        });

        // When a sound is played
        await playSound(SOUNDS.RECEIVE);
        await waitForBatchedUpdates();

        // Then the failure is contained and the native player is freed
        expect(mockPlay).toHaveBeenCalledTimes(1);
        expect(mockRemoveSubscription).toHaveBeenCalledTimes(1);
        expect(mockReleasePlayer).toHaveBeenCalledTimes(1);
    });

    it('releases the player when playback never finishes', async () => {
        // Given an Android phone on silent, where play() does nothing and no finished event arrives
        jest.useFakeTimers();

        // When a sound is played
        await playSound(SOUNDS.DONE);
        await jest.advanceTimersByTimeAsync(4000);

        // Then the player is kept while a sound could still be playing
        expect(mockPlay).toHaveBeenCalledTimes(1);
        expect(mockReleasePlayer).not.toHaveBeenCalled();

        // And it is freed afterwards
        await jest.advanceTimersByTimeAsync(2000);
        expect(mockRemoveSubscription).toHaveBeenCalledTimes(1);
        expect(mockReleasePlayer).toHaveBeenCalledTimes(1);
    });

    it('does not start playback while the app is in the background', async () => {
        // Given the app went to the background after the sound was queued, where iOS will not activate a session
        emitAppState('background');

        // When a sound is played
        await playSound(SOUNDS.ATTENTION);
        await waitForBatchedUpdates();

        // Then no native player is created at all
        expect(mockCreateAudioPlayer).not.toHaveBeenCalled();
    });
});
