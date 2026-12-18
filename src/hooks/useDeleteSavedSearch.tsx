import {ModalActions} from '@components/Modal/Global/ModalContext';
import {useSearchQueryContext} from '@components/Search/SearchContext';

import {deleteSavedSearch} from '@libs/actions/Search';
import {isSavedSearchOpenable} from '@libs/Navigation/FlatNav/FlatNavUtils';
import Navigation from '@libs/Navigation/Navigation';
import {searchKeyToSavedSearchID} from '@libs/SearchKeyUtils';
import {buildCannedSearchQuery} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {lastExpensesSearchQuerySelector} from '@src/selectors/SearchFilters';
import type {SaveSearch} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import useConfirmModal from './useConfirmModal';
import useLocalize from './useLocalize';
import usePermissions from './usePermissions';

/**
 * Reads the saved searches once the writes to them already started have applied. `API.write` applies its optimistic data without
 * waiting for it, so a plain read right after `deleteSavedSearch` still finds the search without its pending delete. Onyx holds a
 * new subscriber's first callback until the writes to its key that are in flight have applied (`PendingWrites`, see
 * `scheduleInitialSubscriberNotification`), which is why this is a one-time `connectWithoutView`: `Onyx.get` and `Onyx.multiGet`
 * read the cache right away and would not wait.
 */
function getSavedSearchesAfterPendingWrites(savedSearchID: string): Promise<OnyxEntry<SaveSearch>> {
    return new Promise((resolve) => {
        const connection = Onyx.connectWithoutView({
            key: ONYXKEYS.SAVED_SEARCHES,
            callback: (savedSearches) => {
                if (isSavedSearchOpenable(savedSearches?.[savedSearchID])) {
                    return;
                }

                connection.unsubscribe();
                resolve(savedSearches);
            },
        });
    });
}

export default function useDeleteSavedSearch() {
    const {translate} = useLocalize();
    const {currentSearchKey} = useSearchQueryContext();
    const {showConfirmModal} = useConfirmModal();
    const {isBetaEnabledOrUnknown} = usePermissions();

    const handleDeleteSavedSearch = (savedSearchID: string) => {
        showConfirmModal({
            title: translate('search.deleteSavedSearch'),
            prompt: translate('search.deleteSavedSearchConfirm'),
            confirmText: translate('common.delete'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        }).then(async (result) => {
            if (result.action !== ModalActions.CONFIRM) {
                return;
            }

            deleteSavedSearch(savedSearchID);

            if (savedSearchID !== searchKeyToSavedSearchID(currentSearchKey)) {
                return;
            }

            // Saved's empty state opens a saved search that can still be opened, so it must see this one pending delete first
            const [savedSearches, searchFilters] = await Promise.all([getSavedSearchesAfterPendingWrites(savedSearchID), Onyx.get(ONYXKEYS.SEARCH_FILTERS)]);
            // With no saved search left to open, flat nav keeps Saved visible and shows its empty state instead of sending the user to
            // Expenses. Without flat nav, the Spend menu hides Saved when it is empty, so the user goes to Expenses as before.
            const hasSavedSearchLeft = Object.entries(savedSearches ?? {}).some(([id, savedSearch]) => id !== savedSearchID && isSavedSearchOpenable(savedSearch));
            // Same check as the empty state, so the two never disagree while betas are still loading
            if (!hasSavedSearchLeft && isBetaEnabledOrUnknown(CONST.BETAS.FLAT_NAV) !== false) {
                // Replacing, so Back does not return to the search that no longer exists
                Navigation.navigate(ROUTES.SEARCH_SAVED, {forceReplace: true});
                return;
            }
            const query = lastExpensesSearchQuerySelector(searchFilters) ?? buildCannedSearchQuery();
            Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}), {forceReplace: true});
        });
    };

    return {showDeleteModal: handleDeleteSavedSearch};
}
