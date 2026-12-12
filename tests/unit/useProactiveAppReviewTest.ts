import {renderHook, waitFor} from '@testing-library/react-native';

import DateUtils from '@libs/DateUtils';

import CONST from '@src/CONST';
import useProactiveAppReview from '@src/hooks/useProactiveAppReview';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const DAY_IN_MS = 24 * 60 * 60 * 1000;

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

    it.each([
        {response: 'positive', label: 'with a prompt record over a year old', ageInDays: 366},
        {response: 'negative', label: 'with a prompt record over a year old', ageInDays: 366},
        {response: 'positive', label: 'when no prompt time was saved', ageInDays: undefined},
        // The negative payload without lastPrompt is the one observed on the wire for #99564
        {response: 'negative', label: 'when no prompt time was saved', ageInDays: undefined},
    ] as const)('never re-prompts after a $response response $label', async ({response, ageInDays}) => {
        // Given a completed review, with or without a prompt time saved on the server and this device
        const lastPrompt = ageInDays === undefined ? undefined : DateUtils.getDBTime(Date.now() - ageInDays * DAY_IN_MS);
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit', response, lastPrompt});
        if (lastPrompt) {
            await Onyx.set(ONYXKEYS.APP_REVIEW_LAST_PROMPT, {accountID: 1, lastPrompt});
        }
        await waitForBatchedUpdates();

        // When the account loads again
        const {result} = renderHook(() => useProactiveAppReview());

        // Then completed reviews remain suppressed regardless of elapsed time or a missing timestamp
        await waitFor(() => expect(result.current.shouldShowModal).toBe(false));
    });

    it.each([
        {label: '31 days', elapsed: 31 * DAY_IN_MS, shouldShowModal: false},
        {label: '60 days minus 1ms', elapsed: 60 * DAY_IN_MS - 1, shouldShowModal: false},
        {label: 'exactly 60 days', elapsed: 60 * DAY_IN_MS, shouldShowModal: true},
        {label: '60 days plus 1ms', elapsed: 60 * DAY_IN_MS + 1, shouldShowModal: true},
    ])('sets shouldShowModal to $shouldShowModal $label after a skip', async ({elapsed, shouldShowModal}) => {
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

    it.each([
        {label: '29 days', elapsedInDays: 29, shouldShowModal: false},
        {label: '31 days', elapsedInDays: 31, shouldShowModal: true},
    ])('sets shouldShowModal to $shouldShowModal $label after a prompt whose response was rolled back', async ({elapsedInDays, shouldShowModal}) => {
        // Given a prompt time on this device but no saved response, which is what a failed respond request leaves after its rollback
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit'});
        await Onyx.set(ONYXKEYS.APP_REVIEW_LAST_PROMPT, {accountID: 1, lastPrompt: DateUtils.getDBTime(Date.now() - elapsedInDays * DAY_IN_MS)});
        await waitForBatchedUpdates();

        // When eligibility is evaluated
        const {result} = renderHook(() => useProactiveAppReview());

        // Then the 30-day cool-down applies, since there is no skip to wait 60 days for
        await waitFor(() => expect(result.current.shouldShowModal).toBe(shouldShowModal));
    });

    it.each(['server', 'device'] as const)('uses the newer %s timestamp for the skip interval', async (newerTimestamp) => {
        // Given one prompt record older than 60 days and one only 40 days old
        const oldPrompt = DateUtils.getDBTime(Date.now() - 61 * DAY_IN_MS);
        const recentPrompt = DateUtils.getDBTime(Date.now() - 40 * DAY_IN_MS);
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
        await Onyx.set(ONYXKEYS.APP_REVIEW_LAST_PROMPT, {accountID: 1, lastPrompt: DateUtils.getDBTime(Date.now() - 61 * DAY_IN_MS)});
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
        const fortyDaysAgo = new Date(Date.now() - 40 * DAY_IN_MS);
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
        // Given a skip the server saved 70 days ago and a newer skip on this device that the server has not saved yet,
        // so the server copy alone would make the account eligible again
        const seventyDaysAgo = new Date(Date.now() - 70 * DAY_IN_MS);
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1});
        await Onyx.merge(ONYXKEYS.NVP_APP_REVIEW, {trigger: 'submit', response: 'skip', lastPrompt: DateUtils.getDBTime(seventyDaysAgo.valueOf())});
        await Onyx.set(ONYXKEYS.APP_REVIEW_LAST_PROMPT, {accountID: 1, lastPrompt: DateUtils.getDBTime()});
        await waitForBatchedUpdates();

        // When the account signs in again on this device
        const {result} = renderHook(() => useProactiveAppReview());

        // Then the device record keeps the prompt the user just answered from showing again
        await waitFor(() => {
            expect(result.current.shouldShowModal).toBe(false);
        });
    });
});
