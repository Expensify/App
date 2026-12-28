import {renderHook} from '@testing-library/react-native';

import useDeleteSeededMyExpensesSearch from '@hooks/useDeleteSeededMyExpensesSearch';

import {deleteSavedSearch, getMyExpensesSeedQuery, getMyExpensesSeedSavedSearchID} from '@libs/actions/Search';
import type * as SearchActions from '@libs/actions/Search';
import {isSubmitterAndApprover} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, SaveSearch} from '@src/types/onyx';

import {act} from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/actions/Search', () => ({
    ...jest.requireActual<typeof SearchActions>('@libs/actions/Search'),
    deleteSavedSearch: jest.fn(),
}));

jest.mock('@libs/PolicyUtils', () => {
    const actual = jest.requireActual<{isSubmitterAndApprover: typeof isSubmitterAndApprover}>('@libs/PolicyUtils');
    return {...actual, isSubmitterAndApprover: jest.fn(actual.isSubmitterAndApprover)};
});

const ACCOUNT_ID = 12345;
const OTHER_ACCOUNT_ID = 67890;
const EMAIL = 'approver@test.com';
const SEED_ID = getMyExpensesSeedSavedSearchID(ACCOUNT_ID) ?? '';
const OTHER_SAVED_SEARCH_ID = 'otherSearch';

function createDualRolePolicy(): Policy {
    return {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC, approver: EMAIL};
}

function createSubmitOnlyPolicy(): Policy {
    return {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL, approver: undefined};
}

async function setupOnyx({
    policy = createDualRolePolicy(),
    savedSearches,
    hasSeeded = true,
    accountID = ACCOUNT_ID,
}: {policy?: Policy; savedSearches?: SaveSearch; hasSeeded?: boolean; accountID?: number} = {}) {
    await Onyx.set(ONYXKEYS.SESSION, {accountID, email: EMAIL});
    await Onyx.set(ONYXKEYS.NVP_HAS_SEEDED_MY_EXPENSES_SEARCH, hasSeeded);
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
    await Onyx.set(ONYXKEYS.SAVED_SEARCHES, savedSearches ?? {[getMyExpensesSeedSavedSearchID(accountID) ?? '']: {name: 'My expenses', query: getMyExpensesSeedQuery(accountID)}});
    await waitForBatchedUpdates();
}

describe('useDeleteSeededMyExpensesSearch', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('deletes the seeded search once for a user who has the fixed My expenses item', async () => {
        // Given a dual-role user whose seeded saved search is untouched
        await setupOnyx();

        // When the cleanup is enabled, as it is once fresh app data has arrived with the beta on
        renderHook(() => useDeleteSeededMyExpensesSearch(true));
        await waitForBatchedUpdates();

        // Then the seeded search is deleted under its own ID
        expect(deleteSavedSearch).toHaveBeenCalledTimes(1);
        expect(deleteSavedSearch).toHaveBeenCalledWith(SEED_ID);
    });

    it('does not delete while it is disabled', async () => {
        // Given a dual-role user with the seeded search, before fresh app data has arrived or without the beta
        await setupOnyx();

        // When the cleanup is disabled
        renderHook(() => useDeleteSeededMyExpensesSearch(false));
        await waitForBatchedUpdates();

        // Then nothing is deleted
        expect(deleteSavedSearch).not.toHaveBeenCalled();
    });

    it('deletes once the cleanup is enabled after being disabled', async () => {
        // Given a dual-role user with the seeded search and a cleanup that starts disabled, as it does while the app loads
        await setupOnyx();
        const {rerender} = renderHook((isEnabled: boolean) => useDeleteSeededMyExpensesSearch(isEnabled), {initialProps: false});
        await waitForBatchedUpdates();
        expect(deleteSavedSearch).not.toHaveBeenCalled();

        // When the app finishes loading and it gets enabled
        rerender(true);
        await waitForBatchedUpdates();

        // Then the search is deleted
        expect(deleteSavedSearch).toHaveBeenCalledWith(SEED_ID);
    });

    it('keeps the saved search of a user who does not have the fixed item', async () => {
        // Given a user who only submits, so flat nav shows no My expenses to replace the saved search
        await setupOnyx({policy: createSubmitOnlyPolicy()});

        // When the cleanup runs
        renderHook(() => useDeleteSeededMyExpensesSearch(true));
        await waitForBatchedUpdates();

        // Then the saved search stays as their only My expenses
        expect(deleteSavedSearch).not.toHaveBeenCalled();
    });

    it('keeps a saved search with the same query that the user saved themselves', async () => {
        // Given a dual-role user who saved the same query under their own name, so the app never seeded one
        await setupOnyx({hasSeeded: false, savedSearches: {[SEED_ID]: {name: 'Mine', query: getMyExpensesSeedQuery(ACCOUNT_ID)}}});

        // When the cleanup runs
        renderHook(() => useDeleteSeededMyExpensesSearch(true));
        await waitForBatchedUpdates();

        // Then the user's own search stays, because the decision covers only the search the app seeded
        expect(deleteSavedSearch).not.toHaveBeenCalled();
    });

    it('keeps a saved search the user edited to other filters', async () => {
        // Given a dual-role user who changed the seeded search, which keeps its ID, to also filter by merchant
        await setupOnyx({savedSearches: {[SEED_ID]: {name: 'My expenses', query: `${getMyExpensesSeedQuery(ACCOUNT_ID)} merchant:Amazon`}}});

        // When the cleanup runs
        renderHook(() => useDeleteSeededMyExpensesSearch(true));
        await waitForBatchedUpdates();

        // Then the search is theirs now and is left alone
        expect(deleteSavedSearch).not.toHaveBeenCalled();
    });

    it('deletes a seeded search the user renamed', async () => {
        // Given a dual-role user who renamed the seeded search but left its query as it was
        await setupOnyx({savedSearches: {[SEED_ID]: {name: 'Mine', query: getMyExpensesSeedQuery(ACCOUNT_ID)}}});

        // When the cleanup runs
        renderHook(() => useDeleteSeededMyExpensesSearch(true));
        await waitForBatchedUpdates();

        // Then it is still the same search as the fixed item, so it is deleted
        expect(deleteSavedSearch).toHaveBeenCalledWith(SEED_ID);
    });

    it('does not delete a search that is already pending delete', async () => {
        // Given a seeded search whose delete is already on its way, such as one made offline
        await setupOnyx({savedSearches: {[SEED_ID]: {name: 'My expenses', query: getMyExpensesSeedQuery(ACCOUNT_ID), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}});

        // When the cleanup runs
        renderHook(() => useDeleteSeededMyExpensesSearch(true));
        await waitForBatchedUpdates();

        // Then it does not delete it a second time
        expect(deleteSavedSearch).not.toHaveBeenCalled();
    });

    it('does nothing when there is no seeded search', async () => {
        // Given a dual-role user with other saved searches only
        await setupOnyx({savedSearches: {[OTHER_SAVED_SEARCH_ID]: {name: 'Other', query: 'type:expense merchant:Amazon'}}});

        // When the cleanup runs
        renderHook(() => useDeleteSeededMyExpensesSearch(true));
        await waitForBatchedUpdates();

        // Then nothing is deleted
        expect(deleteSavedSearch).not.toHaveBeenCalled();
    });

    it('deletes only once when the data changes afterwards', async () => {
        // Given a dual-role user whose seeded search has just been deleted by the hook
        await setupOnyx();
        const {rerender} = renderHook(() => useDeleteSeededMyExpensesSearch(true));
        await waitForBatchedUpdates();
        expect(deleteSavedSearch).toHaveBeenCalledTimes(1);

        // When an unrelated saved search is added, which makes the hook run again with the seeded one still there
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SAVED_SEARCHES, {[OTHER_SAVED_SEARCH_ID]: {name: 'Other', query: 'type:expense merchant:Amazon'}});
        });
        rerender({});
        await waitForBatchedUpdates();

        // Then it does not send a second delete
        expect(deleteSavedSearch).toHaveBeenCalledTimes(1);
    });

    it('deletes the seeded search of another account it switches to while staying mounted', async () => {
        // Given the seeded search of the first account was already deleted by the hook
        await setupOnyx();
        const {rerender} = renderHook(() => useDeleteSeededMyExpensesSearch(true));
        await waitForBatchedUpdates();
        expect(deleteSavedSearch).toHaveBeenCalledWith(SEED_ID);

        // When the user switches to a delegator account with its own untouched seeded search, which keeps the hook mounted
        await act(async () => {
            await setupOnyx({accountID: OTHER_ACCOUNT_ID});
        });
        rerender({});
        await waitForBatchedUpdates();

        // Then that account's seeded search is deleted too, so it doesn't show next to the fixed My expenses item
        expect(deleteSavedSearch).toHaveBeenCalledTimes(2);
        expect(deleteSavedSearch).toHaveBeenLastCalledWith(getMyExpensesSeedSavedSearchID(OTHER_ACCOUNT_ID));
    });

    it('does not scan the workspaces while it is disabled', async () => {
        // Given a seeded search that could be deleted, but fresh data has not arrived yet
        await setupOnyx();

        // When the always-mounted hook runs disabled
        renderHook(() => useDeleteSeededMyExpensesSearch(false));
        await waitForBatchedUpdates();

        // Then the role check, which grows with workspaces and members, never runs
        expect(isSubmitterAndApprover).not.toHaveBeenCalled();
    });

    it('does not scan the workspaces when the seeded flag is missing', async () => {
        // Given a user the app never seeded a search for
        await setupOnyx({hasSeeded: false});

        // When the cleanup runs
        renderHook(() => useDeleteSeededMyExpensesSearch(true));
        await waitForBatchedUpdates();

        // Then there is nothing to delete, so the role check is skipped
        expect(isSubmitterAndApprover).not.toHaveBeenCalled();
    });

    it('does not scan the workspaces when there is no untouched seeded search', async () => {
        // Given a user with other saved searches only
        await setupOnyx({savedSearches: {[OTHER_SAVED_SEARCH_ID]: {name: 'Other', query: 'type:expense merchant:Amazon'}}});

        // When the cleanup runs
        renderHook(() => useDeleteSeededMyExpensesSearch(true));
        await waitForBatchedUpdates();

        // Then there is nothing to delete, so the role check is skipped, including on later policy updates
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {name: 'Renamed'});
        });
        expect(isSubmitterAndApprover).not.toHaveBeenCalled();
    });

    it('scans the workspaces and deletes when every condition holds', async () => {
        // Given a dual-role user whose seeded search is untouched
        await setupOnyx();

        // When the cleanup runs enabled
        renderHook(() => useDeleteSeededMyExpensesSearch(true));
        await waitForBatchedUpdates();

        // Then the role check ran, because there was something to delete, and the delete went out
        expect(isSubmitterAndApprover).toHaveBeenCalled();
        expect(deleteSavedSearch).toHaveBeenCalledWith(SEED_ID);
    });
});
