import {act, renderHook} from '@testing-library/react-native';

import useMobileSelectionMode from '@hooks/useMobileSelectionMode';

import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';

import ONYXKEYS from '@src/ONYXKEYS';

import type React from 'react';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Focus of the screen that holds the hook under test; the mocked useFocusEffect reads it on every render
let mockIsScreenFocused = true;

jest.mock('@react-navigation/native', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actualNavigation = jest.requireActual('@react-navigation/native');
    const {useEffect} = jest.requireActual<typeof React>('react');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actualNavigation,
        __esModule: true,
        // Runs the effect while the screen is focused and again each time it becomes focused, like the real hook
        useFocusEffect: (effect: () => void | (() => void)) => {
            const isScreenFocused = mockIsScreenFocused;
            useEffect(() => {
                if (!isScreenFocused) {
                    return;
                }
                return effect();
            }, [isScreenFocused, effect]);
        },
    };
});

jest.mock('@libs/actions/MobileSelectionMode', () => ({
    __esModule: true,
    turnOnMobileSelectionMode: jest.fn(),
    turnOffMobileSelectionMode: jest.fn(),
}));

const mockedTurnOffMobileSelectionMode = jest.mocked(turnOffMobileSelectionMode);

describe('useMobileSelectionMode', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsScreenFocused = true;
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('does not clear selection mode when a subscriber mounts unfocused while selection is already on', async () => {
        // Given selection mode is already on, turned on by another (focused) screen
        await act(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_MOBILE_SELECTION_MODE, true);
        });
        mockIsScreenFocused = false;

        // When a subscriber mounts on a still-mounted background screen
        renderHook(() => useMobileSelectionMode());
        await waitForBatchedUpdates();

        // Then it must not wipe the selection mode the focused screen owns
        expect(mockedTurnOffMobileSelectionMode).not.toHaveBeenCalled();
    });

    it('clears stale selection mode when a subscriber mounts focused while selection is already on', async () => {
        // Given selection mode was left on from a previous screen
        await act(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_MOBILE_SELECTION_MODE, true);
        });
        mockIsScreenFocused = true;

        // When the subscriber mounts on the focused screen
        renderHook(() => useMobileSelectionMode());
        await waitForBatchedUpdates();

        // Then the stale selection mode is cleared
        expect(mockedTurnOffMobileSelectionMode).toHaveBeenCalled();
    });

    it('defers the stale-selection cleanup until the screen becomes focused', async () => {
        // Given selection mode was left on from a previous screen and the subscriber mounts on a background screen
        await act(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_MOBILE_SELECTION_MODE, true);
        });
        mockIsScreenFocused = false;

        const {rerender} = renderHook(() => useMobileSelectionMode());
        await waitForBatchedUpdates();

        // Then nothing is cleared while the screen is in the background
        expect(mockedTurnOffMobileSelectionMode).not.toHaveBeenCalled();

        // When the screen becomes focused, the deferred cleanup runs
        mockIsScreenFocused = true;
        rerender({});
        await waitForBatchedUpdates();

        // Then the stale selection mode is cleared once the screen is focused
        expect(mockedTurnOffMobileSelectionMode).toHaveBeenCalled();
    });

    it('does not clear selection mode when it was already off at mount', async () => {
        // Given selection mode is off and the screen is focused
        mockIsScreenFocused = true;

        // When the subscriber mounts
        renderHook(() => useMobileSelectionMode());
        await waitForBatchedUpdates();

        // Then there is nothing stale to clear, so turning the mode off is skipped
        expect(mockedTurnOffMobileSelectionMode).not.toHaveBeenCalled();
    });
});
