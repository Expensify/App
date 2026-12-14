import {ModalActions} from '@components/Modal/Global/ModalContext';
import {useSearchQueryContext} from '@components/Search/SearchContext';

import {deleteSavedSearch} from '@libs/actions/Search';
import Navigation from '@libs/Navigation/Navigation';
import {searchKeyToSavedSearchID} from '@libs/SearchKeyUtils';
import {buildCannedSearchQuery} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {lastExpensesSearchQuerySelector} from '@src/selectors/SearchFilters';

import Onyx from 'react-native-onyx';

import useConfirmModal from './useConfirmModal';
import useLocalize from './useLocalize';
import usePermissions from './usePermissions';

export default function useDeleteSavedSearch() {
    const {translate} = useLocalize();
    const {currentSearchKey} = useSearchQueryContext();
    const {showConfirmModal} = useConfirmModal();
    const {isBetaEnabled} = usePermissions();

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

            const [savedSearches, searchFilters] = await Onyx.multiGet([ONYXKEYS.SAVED_SEARCHES, ONYXKEYS.SEARCH_FILTERS]);
            // With no saved search left to open, flat nav keeps Saved visible and shows its empty state instead of sending the user to
            // Expenses. Without flat nav, the Spend menu hides Saved when it is empty, so the user goes to Expenses as before.
            const hasSavedSearchLeft = Object.entries(savedSearches ?? {}).some(
                ([id, savedSearch]) => id !== savedSearchID && savedSearch?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            );
            if (!hasSavedSearchLeft && isBetaEnabled(CONST.BETAS.FLAT_NAV)) {
                Navigation.navigate(ROUTES.SEARCH_SAVED);
                return;
            }
            const query = lastExpensesSearchQuerySelector(searchFilters) ?? buildCannedSearchQuery();
            Navigation.navigate(ROUTES.SEARCH_ROOT.getRoute({query, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}));
        });
    };

    return {showDeleteModal: handleDeleteSavedSearch};
}
