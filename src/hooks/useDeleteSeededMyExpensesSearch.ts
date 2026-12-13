/**
 * Flat nav shows "My expenses" as a fixed item under Expenses, so the saved search that was seeded under that name would
 * appear twice. This deletes it once for the users who see the fixed item.
 */
import {deleteSavedSearch, getMyExpensesSeedSavedSearchID} from '@libs/actions/Search';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {createIsSubmitterAndApproverSelector} from '@src/selectors/Policy';
import {accountIDSelector, emailSelector} from '@src/selectors/Session';
import type {SaveSearch} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect, useRef} from 'react';

import useOnyx from './useOnyx';

/** Creates a selector for whether the seeded saved search is still there, untouched and not already being deleted. */
const createHasUntouchedSeededSearchSelector = (seedSavedSearchID: string | undefined) => (savedSearches: OnyxEntry<SaveSearch>) => {
    const savedSearch = seedSavedSearchID ? savedSearches?.[seedSavedSearchID] : undefined;
    if (!savedSearch || savedSearch.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
        return false;
    }
    // The ID is the hash of the seeded query, so a search the user edited to other filters no longer has the same hash. A rename keeps it.
    return String(buildSearchQueryJSON(savedSearch.query)?.hash) === seedSavedSearchID;
};

/** Stands in for the role selector while the cleanup has nothing to delete, so the policies aren't scanned. */
const selectNoRole = () => false;

/**
 * `isEnabled` is true once the server has sent this session's data and the user has the flat nav beta. The delete must be decided on that data,
 * because a cached copy may predate an edit made on another device.
 */
function useDeleteSeededMyExpensesSearch(isEnabled: boolean) {
    const [currentUserAccountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const [currentUserEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const seedSavedSearchID = currentUserAccountID ? getMyExpensesSeedSavedSearchID(currentUserAccountID) : undefined;
    const [hasUntouchedSeededSearch] = useOnyx(ONYXKEYS.SAVED_SEARCHES, {selector: createHasUntouchedSeededSearchSelector(seedSavedSearchID)});
    // A search with the same query that the user saved themselves has the same ID, but then the app never seeded one
    const [hasSeededMyExpensesSearch] = useOnyx(ONYXKEYS.NVP_HAS_SEEDED_MY_EXPENSES_SEARCH);
    // This hook is always mounted and the role check scans every workspace and its members on each policy update, so it runs only while there is a seeded search to delete
    const shouldCheckRole = isEnabled && !!hasSeededMyExpensesSearch && !!hasUntouchedSeededSearch;
    // The fixed item is shown only to these users, so for everyone else the saved search stays their only "My expenses"
    const [isSubmitterAndApproverUser] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: shouldCheckRole ? createIsSubmitterAndApproverSelector(currentUserEmail) : selectNoRole});
    // The ID and not a flag, because switching to a delegator account keeps this mounted, and that account has its own seeded search
    const deletedSeedSavedSearchIDRef = useRef<string | undefined>(undefined);

    useEffect(() => {
        if (
            !isEnabled ||
            !seedSavedSearchID ||
            deletedSeedSavedSearchIDRef.current === seedSavedSearchID ||
            !hasSeededMyExpensesSearch ||
            !hasUntouchedSeededSearch ||
            !isSubmitterAndApproverUser
        ) {
            return;
        }
        deletedSeedSavedSearchIDRef.current = seedSavedSearchID;
        deleteSavedSearch(seedSavedSearchID);
    }, [isEnabled, seedSavedSearchID, hasSeededMyExpensesSearch, hasUntouchedSeededSearch, isSubmitterAndApproverUser]);
}

export default useDeleteSeededMyExpensesSearch;
