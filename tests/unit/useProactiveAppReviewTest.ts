import {renderHook, waitFor} from '@testing-library/react-native';

import DateUtils from '@libs/DateUtils';

import CONST from '@src/CONST';
import useProactiveAppReview from '@src/hooks/useProactiveAppReview';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

describe('useProactiveAppReview', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        Onyx.clear();
        return waitForBatchedUpdates();
    });

    it('returns shouldShowModal true when a trigger is set for a normal session', async () => {
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit'});
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useProactiveAppReview());

        await waitFor(() => {
            expect(result.current.shouldShowModal).toBe(true);
        });
    });

    it('returns shouldShowModal false during a supportal session even when a trigger is set', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT});
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit'});
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useProactiveAppReview());

        await waitFor(() => {
            expect(result.current.shouldShowModal).toBe(false);
        });
    });

    it('returns shouldShowModal false when acting as a copilot even when a trigger is set', async () => {
        await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'copilot@expensify.com'}});
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit'});
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useProactiveAppReview());

        await waitFor(() => {
            expect(result.current.shouldShowModal).toBe(false);
        });
    });
    it('returns shouldShowModal false when a negative response is recorded but the server NVP carries no lastPrompt', async () => {
        // This is the authoritative payload observed on the wire for #99564
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit', response: 'negative'});
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useProactiveAppReview());

        await waitFor(() => {
            expect(result.current.shouldShowModal).toBe(false);
        });
    });

    it('returns shouldShowModal false when a skip response is recorded but the server NVP carries no lastPrompt', async () => {
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit', response: 'skip'});
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useProactiveAppReview());

        await waitFor(() => {
            expect(result.current.shouldShowModal).toBe(false);
        });
    });

    it('returns shouldShowModal false when the server lastPrompt is stale but this client prompted recently (deploy blocker #94824 shape)', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit', response: 'skip', lastPrompt: '2026-01-29 17:16:19.172'});
        await Onyx.set(ONYXKEYS.APP_REVIEW_LAST_PROMPT, {accountID: 1, lastPrompt: DateUtils.getDBTime()});
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useProactiveAppReview());

        await waitFor(() => {
            expect(result.current.shouldShowModal).toBe(false);
        });
    });

    it('returns shouldShowModal false when 2FA is required, even if a trigger is set', async () => {
        // Given a user who has 2FA required, but not yet set up, and a proactive app review trigger is set
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit', response: 'skip', lastPrompt: '2026-01-29 17:16:19.172'});
        await Onyx.merge(ONYXKEYS.ACCOUNT, {
            needsTwoFactorAuthSetup: true,
            requiresTwoFactorAuth: false,
        });
        await waitForBatchedUpdates();

        // When the hook is rendered
        const {result} = renderHook(() => useProactiveAppReview());

        // Then the modal should not be shown
        await waitFor(() => {
            expect(result.current.shouldShowModal).toBe(false);
        });
    });

    it.each(['positive', 'negative'] as const)('never re-prompts after a %s response, even with an old prompt record', async (response) => {
        // Given an answer recorded more than a year ago on the server and this device
        const lastPrompt = DateUtils.getDBTime(Date.now() - 366 * 24 * 60 * 60 * 1000);
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit', response, lastPrompt});
        await Onyx.set(ONYXKEYS.APP_REVIEW_LAST_PROMPT, {accountID: 1, lastPrompt});
        await waitForBatchedUpdates();

        // When the account loads again
        const {result} = renderHook(() => useProactiveAppReview());

        // Then completed reviews remain suppressed regardless of elapsed time
        await waitFor(() => expect(result.current.shouldShowModal).toBe(false));
    });

    it.each([
        {elapsed: 31 * 24 * 60 * 60 * 1000, shouldShowModal: false},
        {elapsed: 60 * 24 * 60 * 60 * 1000 - 1, shouldShowModal: false},
        {elapsed: 60 * 24 * 60 * 60 * 1000, shouldShowModal: true},
        {elapsed: 60 * 24 * 60 * 60 * 1000 + 1, shouldShowModal: true},
    ])('sets shouldShowModal to $shouldShowModal $elapsed ms after a skip', async ({elapsed, shouldShowModal}) => {
        // Given a skipped prompt at a known time, with the clock fixed at the eligibility boundary
        const now = Date.now();
        const dateNow = jest.spyOn(Date, 'now').mockReturnValue(now);
        try {
            await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit', response: 'skip', lastPrompt: DateUtils.getDBTime(now - elapsed)});
            await waitForBatchedUpdates();

            // When eligibility is evaluated
            const {result} = renderHook(() => useProactiveAppReview());

            // Then retries begin at exactly 60 days
            await waitFor(() => expect(result.current.shouldShowModal).toBe(shouldShowModal));
        } finally {
            dateNow.mockRestore();
        }
    });

    it.each(['server', 'device'] as const)('uses the newer %s timestamp for the skip interval', async (newerTimestamp) => {
        // Given one prompt record older than 60 days and one only 40 days old
        const oldPrompt = DateUtils.getDBTime(Date.now() - 61 * 24 * 60 * 60 * 1000);
        const recentPrompt = DateUtils.getDBTime(Date.now() - 40 * 24 * 60 * 60 * 1000);
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit', response: 'skip', lastPrompt: newerTimestamp === 'server' ? recentPrompt : oldPrompt});
        await Onyx.set(ONYXKEYS.APP_REVIEW_LAST_PROMPT, {accountID: 1, lastPrompt: newerTimestamp === 'device' ? recentPrompt : oldPrompt});
        await waitForBatchedUpdates();

        // When eligibility is evaluated with both records
        const {result} = renderHook(() => useProactiveAppReview());

        // Then the newer record prevents an early retry
        await waitFor(() => expect(result.current.shouldShowModal).toBe(false));
    });

    it('re-prompts after a skip using only the local timestamp', async () => {
        // Given a legacy skip with no server timestamp and a local prompt older than 60 days
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit', response: 'skip'});
        await Onyx.set(ONYXKEYS.APP_REVIEW_LAST_PROMPT, {accountID: 1, lastPrompt: DateUtils.getDBTime(Date.now() - 61 * 24 * 60 * 60 * 1000)});
        await waitForBatchedUpdates();

        // When the account loads on the same device
        const {result} = renderHook(() => useProactiveAppReview());

        // Then the local record is enough to establish eligibility
        await waitFor(() => expect(result.current.shouldShowModal).toBe(true));
    });

    it('keeps a skip suppressed when neither timestamp is valid', async () => {
        // Given an answered prompt whose time cannot be determined
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit', response: 'skip', lastPrompt: 'invalid'});
        await Onyx.set(ONYXKEYS.APP_REVIEW_LAST_PROMPT, {accountID: 1, lastPrompt: 'invalid'});
        await waitForBatchedUpdates();

        // When eligibility is evaluated
        const {result} = renderHook(() => useProactiveAppReview());

        // Then a missing prompt time cannot cause repeated prompts
        await waitFor(() => expect(result.current.shouldShowModal).toBe(false));
    });

    it('does not prompt without an eligibility trigger', async () => {
        // Given an account that has not qualified for its first review prompt
        await waitForBatchedUpdates();

        // When the account loads
        const {result} = renderHook(() => useProactiveAppReview());

        // Then the first-prompt requirement still applies
        await waitFor(() => expect(result.current.shouldShowModal).toBe(false));
    });

    it('ignores a prompt record left behind by a different account on this device', async () => {
        const fortyDaysAgo = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 2});
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit', lastPrompt: DateUtils.getDBTime(fortyDaysAgo.valueOf())});
        // Account 1 answered on this device; account 2 is signed in now and must not inherit that record.
        await Onyx.set(ONYXKEYS.APP_REVIEW_LAST_PROMPT, {accountID: 1, lastPrompt: DateUtils.getDBTime()});
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useProactiveAppReview());

        await waitFor(() => {
            expect(result.current.shouldShowModal).toBe(true);
        });
    });

    it('stays closed on the next sign-in when the server lastPrompt is still the one that triggered the prompt (#99564)', async () => {
        // The exact account state reproduced on web: prompted and answered 40 days ago per the server,
        // answered again since, and the server copy never moved.
        const fortyDaysAgo = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit', response: 'skip', lastPrompt: DateUtils.getDBTime(fortyDaysAgo.valueOf())});
        await Onyx.set(ONYXKEYS.APP_REVIEW_LAST_PROMPT, {accountID: 1, lastPrompt: DateUtils.getDBTime()});
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useProactiveAppReview());

        await waitFor(() => {
            expect(result.current.shouldShowModal).toBe(false);
        });
    });

    it('still re-prompts a positive responder never', async () => {
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit', response: 'positive'});
        await waitForBatchedUpdates();

        const {result} = renderHook(() => useProactiveAppReview());

        await waitFor(() => {
            expect(result.current.shouldShowModal).toBe(false);
        });
    });
});
