import {cloudflareChallengeModalRef, getRequestCredentials, requestCloudflareChallengeResolution} from '@libs/actions/CloudflareChallenge';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {runSessionCleanupCallbacks} from '@libs/SessionCleanup';

import CONST from '@src/CONST';

let completeChallenge: (isSolved: boolean) => void;
const show = jest.fn(() => {
    const {promise, resolve} = Promise.withResolvers<boolean>();
    completeChallenge = resolve;
    return promise;
});

beforeEach(() => {
    runSessionCleanupCallbacks();
    show.mockClear();
    cloudflareChallengeModalRef.current = {show, dismiss: () => completeChallenge(false)};
});

afterEach(() => {
    cloudflareChallengeModalRef.current = null;
    runSessionCleanupCallbacks();
});

describe('CloudflareChallenge', () => {
    it('opens one modal for concurrent requests and enables credentials only for BeginSignIn', async () => {
        // Given no prior clearance
        expect(getRequestCredentials(READ_COMMANDS.BEGIN_SIGNIN)).toBe('omit');

        // When two requests are challenged and the user completes the modal
        const firstRequest = requestCloudflareChallengeResolution();
        const secondRequest = requestCloudflareChallengeResolution();
        completeChallenge(true);
        await Promise.all([firstRequest, secondRequest]);

        // Then both requests share one modal, and only BeginSignIn can send the clearance cookie
        expect(show).toHaveBeenCalledTimes(1);
        expect(secondRequest).toBe(firstRequest);
        expect(getRequestCredentials(READ_COMMANDS.BEGIN_SIGNIN)).toBe('include');
        expect(getRequestCredentials(WRITE_COMMANDS.ADD_COMMENT)).toBe('omit');
    });

    it('rejects immediately when the modal is unavailable', async () => {
        // Given that there is no modal to show, as on native or before the browser modal mounts
        cloudflareChallengeModalRef.current = null;

        // When a request asks for challenge resolution
        const request = requestCloudflareChallengeResolution();

        // Then it fails rather than waiting for the modal
        await expect(request).rejects.toMatchObject({
            message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED,
            status: CONST.HTTP_STATUS.FORBIDDEN.toString(),
        });
    });

    it('rejects pending requests when the challenge is dismissed', async () => {
        // Given a pending Cloudflare challenge
        const request = requestCloudflareChallengeResolution();

        // When the user closes the modal
        completeChallenge(false);

        // Then the waiting request fails and credentials stay omitted
        await expect(request).rejects.toMatchObject({message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED});
        expect(getRequestCredentials(READ_COMMANDS.BEGIN_SIGNIN)).toBe('omit');
    });

    it('resets clearance and dismisses any pending challenge on sign-out', async () => {
        // Given a session that previously cleared a challenge and has a new one pending
        const firstRequest = requestCloudflareChallengeResolution();
        completeChallenge(true);
        await firstRequest;
        expect(getRequestCredentials(READ_COMMANDS.BEGIN_SIGNIN)).toBe('include');
        const request = requestCloudflareChallengeResolution();

        // When the user signs out
        runSessionCleanupCallbacks();

        // Then the pending request fails and the next session starts without clearance
        await expect(request).rejects.toMatchObject({message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED});
        expect(getRequestCredentials(READ_COMMANDS.BEGIN_SIGNIN)).toBe('omit');
    });

    it('ignores a success result that has not been handled when the user signs out', async () => {
        // Given a challenge that has just been solved
        const request = requestCloudflareChallengeResolution();
        completeChallenge(true);

        // When the user signs out before the request observes the modal result
        runSessionCleanupCallbacks();

        // Then the previous session's success cannot restore clearance
        await expect(request).rejects.toMatchObject({message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED});
        expect(getRequestCredentials(READ_COMMANDS.BEGIN_SIGNIN)).toBe('omit');
    });
});
