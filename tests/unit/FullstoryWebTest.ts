/* eslint-disable no-underscore-dangle -- fs.js reads its worker option from this exact global name. */
import FS from '@libs/Fullstory/index.web';

import {init, isInitialized} from '@fullstory/browser';

jest.mock('@fullstory/browser', () => ({
    FullStory: jest.fn(),
    init: jest.fn(),
    isInitialized: jest.fn(),
}));

jest.mock('@userActions/Session', () => ({isSupportAuthToken: jest.fn()}));

describe('Fullstory web initialization', () => {
    afterEach(() => {
        delete window._fs_use_webworker;
        jest.clearAllMocks();
    });

    it('turns off the worker feasibility probe before FullStory starts', async () => {
        // Given FullStory hasn't started yet, so onReady calls init, which injects fs.js
        jest.mocked(isInitialized).mockReturnValue(false);
        let workerOptionWhenInitIsCalled: boolean | undefined;
        jest.mocked(init).mockImplementation((_options, readyCallback) => {
            workerOptionWhenInitIsCalled = window._fs_use_webworker;
            readyCallback?.({sessionUrl: 'https://example.com/session', settings: {}});
        });

        // When the App waits for FullStory to be ready
        await FS.onReady();

        // Then the option was already off when init ran, because fs.js can read it as soon as init injects it, and it decides whether the probe behind APP-4QK starts
        expect(init).toHaveBeenCalledTimes(1);
        expect(workerOptionWhenInitIsCalled).toBe(false);
    });
});
