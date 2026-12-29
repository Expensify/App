/* eslint-disable no-underscore-dangle -- These tests must use FullStory's external recorder option name. */
import FS from '@libs/Fullstory/index.web';

import {init, isInitialized} from '@fullstory/browser';

jest.mock('@fullstory/browser', () => ({
    FullStory: jest.fn(),
    init: jest.fn(),
    isInitialized: jest.fn(),
}));

jest.mock('@userActions/Session', () => ({isSupportAuthToken: jest.fn()}));

describe('Fullstory web initialization', () => {
    const originalWorkerOption = window._fs_use_webworker;

    afterEach(() => {
        if (originalWorkerOption === undefined) {
            delete window._fs_use_webworker;
        } else {
            window._fs_use_webworker = originalWorkerOption;
        }
        jest.clearAllMocks();
        jest.clearAllTimers();
    });

    test.each([undefined, true])('disables the feasibility probe before initialization when the existing option is %s', async (workerOption) => {
        // Given a fresh recorder, including one explicitly configured to run the optional probe.
        window._fs_use_webworker = workerOption;
        jest.mocked(isInitialized).mockReturnValue(false);
        jest.mocked(init).mockImplementation((_options, readyCallback) => {
            // Then the recorder sees the override as it initializes, not after reading its options.
            expect(window._fs_use_webworker).toBe(false);
            readyCallback?.({sessionUrl: 'https://example.com/session', settings: {}});
        });

        // When the App waits for FullStory readiness.
        await FS.onReady();

        // Then initialization and its readiness callback still complete normally.
        expect(init).toHaveBeenCalledTimes(1);
    });
});
