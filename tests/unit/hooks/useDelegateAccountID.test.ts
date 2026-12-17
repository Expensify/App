import {renderHook, waitFor} from '@testing-library/react-native';

import useDelegateAccountID from '@hooks/useDelegateAccountID';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

const ACCOUNT_ID_ALICE = 1;
const ACCOUNT_ID_BOB = 2;
const ACCOUNT_ID_CAROL = 3;

describe('useDelegateAccountID', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
    });

    it('returns the accountID of the delegate when both account and personal details are set', async () => {
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [ACCOUNT_ID_ALICE]: {accountID: ACCOUNT_ID_ALICE, login: 'alice@test.com'},
            [ACCOUNT_ID_BOB]: {accountID: ACCOUNT_ID_BOB, login: 'bob@test.com'},
        });
        await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'bob@test.com'}});

        const {result} = renderHook(() => useDelegateAccountID());

        await waitFor(() => {
            expect(result.current).toBe(ACCOUNT_ID_BOB);
        });
    });

    it('matches the delegate email case-insensitively', async () => {
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [ACCOUNT_ID_ALICE]: {accountID: ACCOUNT_ID_ALICE, login: 'alice@test.com'},
        });
        await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'ALICE@TEST.COM'}});

        const {result} = renderHook(() => useDelegateAccountID());

        await waitFor(() => {
            expect(result.current).toBe(ACCOUNT_ID_ALICE);
        });
    });

    it('returns undefined when there is no delegate set on the account', async () => {
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [ACCOUNT_ID_ALICE]: {accountID: ACCOUNT_ID_ALICE, login: 'alice@test.com'},
        });

        const {result} = renderHook(() => useDelegateAccountID());

        await waitFor(() => {
            expect(result.current).toBeUndefined();
        });
    });

    it('returns undefined when the delegate email does not match any personal detail', async () => {
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [ACCOUNT_ID_ALICE]: {accountID: ACCOUNT_ID_ALICE, login: 'alice@test.com'},
        });
        await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'unknown@test.com'}});

        const {result} = renderHook(() => useDelegateAccountID());

        await waitFor(() => {
            expect(result.current).toBeUndefined();
        });
    });

    it('returns undefined when personal details list is not set', async () => {
        await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'bob@test.com'}});

        const {result} = renderHook(() => useDelegateAccountID());

        await waitFor(() => {
            expect(result.current).toBeUndefined();
        });
    });

    it('updates when the delegate email changes', async () => {
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [ACCOUNT_ID_ALICE]: {accountID: ACCOUNT_ID_ALICE, login: 'alice@test.com'},
            [ACCOUNT_ID_BOB]: {accountID: ACCOUNT_ID_BOB, login: 'bob@test.com'},
        });
        await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'alice@test.com'}});

        const {result} = renderHook(() => useDelegateAccountID());

        await waitFor(() => {
            expect(result.current).toBe(ACCOUNT_ID_ALICE);
        });

        await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'bob@test.com'}});

        await waitFor(() => {
            expect(result.current).toBe(ACCOUNT_ID_BOB);
        });
    });

    it('updates when the matching personal detail is added later', async () => {
        await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'carol@test.com'}});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [ACCOUNT_ID_ALICE]: {accountID: ACCOUNT_ID_ALICE, login: 'alice@test.com'},
        });

        const {result} = renderHook(() => useDelegateAccountID());

        await waitFor(() => {
            expect(result.current).toBeUndefined();
        });

        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [ACCOUNT_ID_CAROL]: {accountID: ACCOUNT_ID_CAROL, login: 'carol@test.com'},
        });

        await waitFor(() => {
            expect(result.current).toBe(ACCOUNT_ID_CAROL);
        });
    });

    it('prefers the live account over an optimistic placeholder with the same login', async () => {
        // Given an optimistic placeholder for the copilot's login that sorts before the live account
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [ACCOUNT_ID_ALICE]: {accountID: ACCOUNT_ID_ALICE, login: 'bob@test.com', isOptimisticPersonalDetail: true},
            [ACCOUNT_ID_BOB]: {accountID: ACCOUNT_ID_BOB, login: 'bob@test.com'},
        });
        await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'bob@test.com'}});

        // When the hook resolves the copilot
        const {result} = renderHook(() => useDelegateAccountID());

        // Then it returns the live account, the same one getPersonalDetailByEmail picks for non-React callers
        await waitFor(() => {
            expect(result.current).toBe(ACCOUNT_ID_BOB);
        });
    });

    it('prefers the live account over a closed account with the same login', async () => {
        // Given a closed account that held the copilot's login before the live account
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [ACCOUNT_ID_ALICE]: {accountID: ACCOUNT_ID_ALICE, login: 'bob@test.com', isClosed: true},
            [ACCOUNT_ID_BOB]: {accountID: ACCOUNT_ID_BOB, login: 'bob@test.com'},
        });
        await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'bob@test.com'}});

        // When the hook resolves the copilot
        const {result} = renderHook(() => useDelegateAccountID());

        // Then it returns the live account
        await waitFor(() => {
            expect(result.current).toBe(ACCOUNT_ID_BOB);
        });
    });

    it('keeps the live account when a closed account with the same login comes after it', async () => {
        // Given the live account sorts before a closed account that also holds the copilot's login
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [ACCOUNT_ID_ALICE]: {accountID: ACCOUNT_ID_ALICE, login: 'bob@test.com'},
            [ACCOUNT_ID_BOB]: {accountID: ACCOUNT_ID_BOB, login: 'bob@test.com', isClosed: true},
        });
        await Onyx.merge(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: 'bob@test.com'}});

        // When the hook resolves the copilot
        const {result} = renderHook(() => useDelegateAccountID());

        // Then it stops at the live account, so the later closed account can't replace it
        await waitFor(() => {
            expect(result.current).toBe(ACCOUNT_ID_ALICE);
        });
    });
});
