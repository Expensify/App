import getEnvironment from '@libs/Environment/getEnvironment';
import type {Fullstory} from '@libs/Fullstory/types';

import CONST from '@src/CONST';
import type {UserMetadata} from '@src/types/onyx';

import {FullStory, isInitialized} from '@fullstory/browser';
import Onyx from 'react-native-onyx';

jest.mock('@fullstory/browser', () => ({FullStory: jest.fn(), init: jest.fn(), isInitialized: jest.fn()}));
jest.mock('@libs/Environment/getEnvironment', () => ({__esModule: true, default: jest.fn()}));

const accountA: UserMetadata = {accountID: 1, email: 'fullstory-a@example.com'};
const accountB: UserMetadata = {accountID: 2, email: 'fullstory-b@example.com'};

describe('Fullstory browser identification', () => {
    let FS: Fullstory;

    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(isInitialized).mockReturnValue(true);
        jest.mocked(getEnvironment).mockResolvedValue(CONST.ENVIRONMENT.PRODUCTION);
        // Load the browser implementation rather than the global Fullstory mock, with fresh tab state for each test.
        jest.spyOn(Onyx, 'connectWithoutView').mockReturnValue({unsubscribe: jest.fn()});
        jest.isolateModules(() => {
            FS = jest.requireActual<{default: Fullstory}>('../../src/libs/Fullstory/index.ts').default;
        });
        jest.spyOn(FS, 'shouldInitialize').mockReturnValue(true);
        jest.spyOn(FS, 'onReady').mockResolvedValue(undefined);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    async function identify(metadata: UserMetadata) {
        FS.consentAndIdentify({...metadata}, {});
        await Promise.resolve();
        await Promise.resolve();
    }

    test('shuts down before restarting and identifying another account, but not for the same account', async () => {
        // Given an account already identified in this tab.
        await identify(accountA);
        jest.mocked(FullStory).mockClear();

        // When the same account updates and then a different account signs in.
        await identify(accountA);
        expect(FullStory).not.toHaveBeenCalledWith(CONST.FULLSTORY.OPERATION.SHUTDOWN);
        jest.mocked(FullStory).mockClear();
        await identify(accountB);

        // Then the old session ends before the new identity is dispatched.
        expect(jest.mocked(FullStory).mock.calls).toEqual([
            [CONST.FULLSTORY.OPERATION.SHUTDOWN],
            [CONST.FULLSTORY.OPERATION.RESTART],
            [CONST.FULLSTORY.OPERATION.SET_IDENTITY, {consent: true}],
            [CONST.FULLSTORY.OPERATION.SET_IDENTITY, {uid: '2', properties: {...accountB, environment: CONST.ENVIRONMENT.PRODUCTION}}],
        ]);
    });

    test('shuts down only once for repeated account updates while readiness is pending', async () => {
        // Given A is identified and the recorder will not become ready until all B updates arrive.
        await identify(accountA);
        let resolveReady: (() => void) | undefined;
        const ready = new Promise<void>((resolve) => {
            resolveReady = resolve;
        });
        jest.spyOn(FS, 'onReady').mockReturnValue(ready);
        jest.mocked(FullStory).mockClear();

        // When B receives multiple metadata updates before readiness.
        await identify(accountB);
        await identify({...accountB, paidMember: false});
        await identify({...accountB, paidMember: true});

        // Then the previous session ends only once and only the latest metadata is identified.
        const shutdowns = jest.mocked(FullStory).mock.calls.filter(([operation]) => operation === CONST.FULLSTORY.OPERATION.SHUTDOWN);
        expect(shutdowns).toHaveLength(1);
        expect(FullStory).not.toHaveBeenCalledWith(CONST.FULLSTORY.OPERATION.SET_IDENTITY, expect.anything());
        resolveReady?.();
        await Promise.resolve();
        const identities = jest.mocked(FullStory).mock.calls.filter(([, options]) => typeof options === 'object' && options !== null && 'uid' in options);
        expect(identities).toEqual([[CONST.FULLSTORY.OPERATION.SET_IDENTITY, {uid: '2', properties: {...accountB, paidMember: true, environment: CONST.ENVIRONMENT.PRODUCTION}}]]);
    });

    test('returning to the identified account cancels a pending switch without another shutdown', async () => {
        // Given A is identified and a switch to B is waiting for readiness.
        await identify(accountA);
        let resolveReady: (() => void) | undefined;
        jest.spyOn(FS, 'onReady').mockReturnValueOnce(
            new Promise<void>((resolve) => {
                resolveReady = resolve;
            }),
        );
        await identify(accountB);
        jest.mocked(FullStory).mockClear();

        // When A returns before B becomes ready.
        await identify(accountA);
        resolveReady?.();
        await Promise.resolve();

        // Then B is never identified and returning to A does not end another session.
        expect(FullStory).not.toHaveBeenCalledWith(CONST.FULLSTORY.OPERATION.SHUTDOWN);
        const identities = jest.mocked(FullStory).mock.calls.filter(([, options]) => typeof options === 'object' && options !== null && 'uid' in options);
        expect(identities).toEqual([[CONST.FULLSTORY.OPERATION.SET_IDENTITY, {uid: '1', properties: {...accountA, environment: CONST.ENVIRONMENT.PRODUCTION}}]]);
    });

    test('does not identify a superseded account after readiness resolves', async () => {
        // Given account A is waiting for the recorder.
        let resolveReady: (() => void) | undefined;
        jest.spyOn(FS, 'onReady').mockReturnValueOnce(
            new Promise<void>((resolve) => {
                resolveReady = resolve;
            }),
        );
        FS.consentAndIdentify({...accountA}, {});
        await Promise.resolve();

        // When B replaces A before that recorder becomes ready.
        await identify(accountB);
        resolveReady?.();
        await Promise.resolve();

        // Then only B is identified.
        const identities = jest.mocked(FullStory).mock.calls.filter(([, options]) => typeof options === 'object' && options !== null && 'uid' in options);
        expect(identities).toEqual([[CONST.FULLSTORY.OPERATION.SET_IDENTITY, {uid: '2', properties: {...accountB, environment: CONST.ENVIRONMENT.PRODUCTION}}]]);
    });

    test('missing metadata cancels a pending identification', async () => {
        // Given A is waiting for readiness.
        let resolveReady: (() => void) | undefined;
        jest.spyOn(FS, 'onReady').mockReturnValueOnce(
            new Promise<void>((resolve) => {
                resolveReady = resolve;
            }),
        );
        FS.consentAndIdentify({...accountA}, {});
        await Promise.resolve();
        jest.mocked(FullStory).mockClear();

        // When the metadata disappears before readiness.
        FS.consentAndIdentify(undefined, {});
        resolveReady?.();
        await Promise.resolve();

        // Then neither consent nor identity is dispatched.
        expect(FullStory).not.toHaveBeenCalled();
    });

    test('superseded environment resolution cannot restart or shut down the newer session', async () => {
        // Given A is still waiting for environment detection.
        let resolveEnvironment: ((environment: Awaited<ReturnType<typeof getEnvironment>>) => void) | undefined;
        jest.mocked(getEnvironment).mockReturnValueOnce(
            new Promise<Awaited<ReturnType<typeof getEnvironment>>>((resolve) => {
                resolveEnvironment = resolve;
            }),
        );
        FS.consentAndIdentify({...accountA}, {});

        // When B completes first, then A resumes.
        await identify(accountB);
        jest.mocked(FullStory).mockClear();
        resolveEnvironment?.(CONST.ENVIRONMENT.PRODUCTION);
        await Promise.resolve();
        await Promise.resolve();

        // Then the obsolete request has no recorder side effects.
        expect(FullStory).not.toHaveBeenCalled();
    });

    test('remembers the identified account across an ineligible shutdown', async () => {
        // Given A was identified before recording became ineligible.
        await identify(accountA);
        jest.spyOn(FS, 'shouldInitialize').mockReturnValueOnce(false);
        await identify(accountA);
        jest.mocked(FullStory).mockClear();

        // When B later becomes eligible.
        await identify(accountB);

        // Then switching still ends the remembered account session first.
        expect(FullStory).toHaveBeenNthCalledWith(1, CONST.FULLSTORY.OPERATION.SHUTDOWN);
        expect(FullStory).toHaveBeenNthCalledWith(2, CONST.FULLSTORY.OPERATION.RESTART);
    });

    test('does not remember an identity whose dispatch threw synchronously', async () => {
        // Given A is identified, and the next identity dispatch will throw.
        await identify(accountA);
        const ready = Promise.resolve();
        const thenSpy = jest.spyOn(ready, 'then');
        jest.spyOn(FS, 'onReady').mockReturnValueOnce(ready);
        jest.spyOn(FS, 'identify').mockImplementationOnce(() => {
            throw new Error('SDK identification failed');
        });

        // When B fails, observe the existing rejected chain so the test does not leave an unhandled rejection.
        FS.consentAndIdentify({...accountB}, {});
        await Promise.resolve();
        await expect(thenSpy.mock.results.at(0)?.value).rejects.toThrow('SDK identification failed');
        jest.mocked(FullStory).mockClear();
        await identify(accountB);

        // Then retrying B still detects a switch from A.
        expect(FullStory).toHaveBeenNthCalledWith(1, CONST.FULLSTORY.OPERATION.SHUTDOWN);
        expect(FullStory).toHaveBeenNthCalledWith(2, CONST.FULLSTORY.OPERATION.RESTART);
    });
});
