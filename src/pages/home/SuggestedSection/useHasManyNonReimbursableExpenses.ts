import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useShowSearchSnapshots from '@hooks/useShowSearchSnapshots';
import useTabFocusedRefresh from '@hooks/useTabFocusedRefresh';

import {search} from '@libs/actions/Search';
import {buildQueryStringFromFilterFormValues, buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import FILTER_KEYS from '@src/types/form/SearchAdvancedFiltersForm';

import {CARD_SUGGESTION_EXPENSE_THRESHOLD, countExpenses} from './expenseCounts';

function buildNonReimbursableCashQueryJSON(policyID: string) {
    const query = buildQueryStringFromFilterFormValues({
        type: CONST.SEARCH.DATA_TYPES.EXPENSE,
        [FILTER_KEYS.POLICY_ID]: [policyID],
        [FILTER_KEYS.REIMBURSABLE]: CONST.SEARCH.BOOLEAN.NO,
        [FILTER_KEYS.EXPENSE_TYPE]: [CONST.SEARCH.TRANSACTION_TYPE.CASH],
    });
    return buildSearchQueryJSON(query);
}

function useHasManyNonReimbursableExpenses(policyID: string | undefined): boolean {
    const {isOffline} = useNetwork();
    const queryJSON = policyID ? buildNonReimbursableCashQueryJSON(policyID) : undefined;
    const hash = queryJSON?.hash;
    const [expenseCount = 0] = useOnyx(`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`, {selector: (snapshot) => countExpenses(snapshot)});
    useShowSearchSnapshots(hash === undefined ? undefined : [hash]);

    useTabFocusedRefresh(SCREENS.HOME, [hash, isOffline].join('|'), () => {
        if (isOffline || !queryJSON) {
            return;
        }
        search({queryJSON, searchKey: undefined, offset: 0, isLoading: false});
    });

    return !!policyID && expenseCount > CARD_SUGGESTION_EXPENSE_THRESHOLD;
}

export default useHasManyNonReimbursableExpenses;
export {buildNonReimbursableCashQueryJSON};
