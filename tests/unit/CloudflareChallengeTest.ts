import {
    getRequestCredentials,
    rejectCloudflareChallenge,
    requestCloudflareChallengeResolution,
    resolveCloudflareChallenge,
    setIsChallengeModalMounted,
} from '@libs/actions/CloudflareChallenge';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {runSessionCleanupCallbacks} from '@libs/SessionCleanup';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockGetPlatform = jest.fn<string, []>(() => CONST.PLATFORM.WEB);

jest.mock('@libs/getPlatform', () => ({
    __esModule: true,
    default: () => mockGetPlatform(),
}));

beforeAll(() => {
    Onyx.init({
        keys: ONYXKEYS,
    });
});

beforeEach(async () => {
    mockGetPlatform.mockReturnValue(CONST.PLATFORM.WEB);
    setIsChallengeModalMounted(true);
    runSessionCleanupCallbacks();
    await waitForBatchedUpdates();
});

afterEach(async () => {
    runSessionCleanupCallbacks();
    setIsChallengeModalMounted(false);
    await waitForBatchedUpdates();
});

describe('CloudflareChallenge', () => {
    it('opens the modal, shares one promise across waiting requests, and enables include credentials only for BeginSignIn', async () => {
        // Given a web session with the challenge modal mounted and no prior clearance
        expect(getRequestCredentials(READ_COMMANDS.BEGIN_SIGNIN)).toBe('omit');
        expect(getRequestCredentials(WRITE_COMMANDS.ADD_COMMENT)).toBe('omit');

        // When two requests wait on the Cloudflare challenge concurrently and the user completes it
        const firstRequest = requestCloudflareChallengeResolution();
        const secondRequest = requestCloudflareChallengeResolution();
        await waitForBatchedUpdates();

        const isModalOpen = await Onyx.get(ONYXKEYS.RAM_ONLY_IS_CLOUDFLARE_CHALLENGE_MODAL_OPEN);
        expect(isModalOpen).toBe(true);

        resolveCloudflareChallenge();
        await Promise.all([firstRequest, secondRequest]);

        // Then only BeginSignIn uses include credentials so other commands do not send cookies
        expect(getRequestCredentials(READ_COMMANDS.BEGIN_SIGNIN)).toBe('include');
        expect(getRequestCredentials(WRITE_COMMANDS.ADD_COMMENT)).toBe('omit');
    });

    it('rejects immediately on native platforms', async () => {
        // Given a native platform where the Turnstile browser widget cannot run
        mockGetPlatform.mockReturnValue(CONST.PLATFORM.IOS);

        // When a request asks for challenge resolution
        // Then it rejects with the standard service interrupted error
        await expect(requestCloudflareChallengeResolution()).rejects.toMatchObject({
            message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED,
            status: CONST.HTTP_STATUS.FORBIDDEN.toString(),
        });
    });

    it('rejects immediately when the modal is not mounted', async () => {
        // Given the challenge modal has not mounted yet
        setIsChallengeModalMounted(false);

        // When a request asks for challenge resolution
        // Then it rejects instead of waiting forever
        await expect(requestCloudflareChallengeResolution()).rejects.toMatchObject({
            message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED,
            status: CONST.HTTP_STATUS.FORBIDDEN.toString(),
        });
    });

    it('rejects pending requests when the challenge is dismissed', async () => {
        // Given a pending Cloudflare challenge
        const pendingChallenge = requestCloudflareChallengeResolution();

        // When the user closes the modal
        rejectCloudflareChallenge();

        // Then the waiting request rejects and credentials stay omitted
        await expect(pendingChallenge).rejects.toMatchObject({
            message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED,
            status: CONST.HTTP_STATUS.FORBIDDEN.toString(),
        });
        expect(getRequestCredentials(READ_COMMANDS.BEGIN_SIGNIN)).toBe('omit');
    });

    it('resets clearance state and rejects pending challenges on sign-out', async () => {
        // Given a session that previously cleared a challenge and has a new pending challenge
        const firstChallenge = requestCloudflareChallengeResolution();
        resolveCloudflareChallenge();
        await firstChallenge;
        expect(getRequestCredentials(READ_COMMANDS.BEGIN_SIGNIN)).toBe('include');

        const pendingChallenge = requestCloudflareChallengeResolution();

        // When session cleanup runs on sign-out
        runSessionCleanupCallbacks();

        // Then the pending challenge rejects and BeginSignIn returns to omit credentials
        await expect(pendingChallenge).rejects.toMatchObject({
            message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED,
            status: CONST.HTTP_STATUS.FORBIDDEN.toString(),
        });
        expect(getRequestCredentials(READ_COMMANDS.BEGIN_SIGNIN)).toBe('omit');
    });
});
