import {render, waitFor} from '@testing-library/react-native';

import SplashScreenHider from '@components/SplashScreenHider';

import CONST from '@src/CONST';
import type * as SplashScreenStateContext from '@src/SplashScreenStateContext';

import type {ValueOf} from 'type-fest';

import BootSplash from '@expensify/react-native-bootsplash';
import React from 'react';

type SplashScreenState = ReturnType<typeof SplashScreenStateContext.useSplashScreenState>['splashScreenState'];

const mockSetSplashScreenState = jest.fn();
let mockSplashScreenState: SplashScreenState;
let mockPreferredLocale: ValueOf<typeof CONST.LOCALES> | undefined;

jest.mock('@expensify/react-native-bootsplash', () => ({
    __esModule: true,
    default: {hide: jest.fn(() => Promise.resolve())},
}));
jest.mock('@hooks/useLocalize', () => () => ({preferredLocale: mockPreferredLocale}));
jest.mock('@libs/telemetry/databaseSizeTracker', () => ({scheduleInitialDatabaseSizeMeasurement: jest.fn()}));
jest.mock('@src/CONFIG', () => ({
    __esModule: true,
    default: {IS_HYBRID_APP: true},
}));
jest.mock('@src/SplashScreenStateContext', () => ({
    useSplashScreenState: () => ({splashScreenState: mockSplashScreenState}),
    useSplashScreenActions: () => ({setSplashScreenState: mockSetSplashScreenState}),
}));

const mockHide = jest.mocked(BootSplash.hide);

async function flushScheduledTasks() {
    await new Promise((resolve) => {
        setTimeout(resolve, 50);
    });
}

describe('SplashScreenHider', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockSplashScreenState = CONST.BOOT_SPLASH_STATE.READY_TO_BE_HIDDEN;
        mockPreferredLocale = CONST.LOCALES.EN;
    });

    it('hides the splash and marks it hidden once the native exit ends', async () => {
        // Given a native splash whose exit animation has not finished yet
        let finishExit = () => {};
        mockHide.mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    finishExit = resolve;
                }),
        );

        // When the first screen mounts with every startup condition already met
        render(<SplashScreenHider />);
        await waitFor(() => expect(mockHide).toHaveBeenCalledTimes(1));

        // Then the state stays unchanged until the exit ends, because work that waits for HIDDEN must not start under the animation
        expect(mockSetSplashScreenState).not.toHaveBeenCalled();
        finishExit();
        await waitFor(() => expect(mockSetSplashScreenState).toHaveBeenCalledWith(CONST.BOOT_SPLASH_STATE.HIDDEN));
    });

    it('keeps the splash until OldDot has handed over', async () => {
        // Given a HybridApp start where the OldDot settings are not applied yet, so the user could still change
        mockSplashScreenState = CONST.BOOT_SPLASH_STATE.VISIBLE;

        // When the first screen mounts
        const {rerender} = render(<SplashScreenHider />);
        await flushScheduledTasks();

        // Then the splash stays, because the screen under it may belong to the wrong session
        expect(mockHide).not.toHaveBeenCalled();

        // When the handover finishes
        mockSplashScreenState = CONST.BOOT_SPLASH_STATE.READY_TO_BE_HIDDEN;
        rerender(<SplashScreenHider />);

        // Then the splash is hidden, because nothing else is left to wait for
        await waitFor(() => expect(mockHide).toHaveBeenCalledTimes(1));
    });

    it('keeps the splash while the locale is unknown', async () => {
        // Given a start where the locale has not loaded
        mockPreferredLocale = undefined;

        // When the first screen mounts
        render(<SplashScreenHider />);
        await flushScheduledTasks();

        // Then the splash stays, because the screen under it has no translated text yet
        expect(mockHide).not.toHaveBeenCalled();
    });
});
