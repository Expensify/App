import {seedMyExpensesSearch} from '@libs/actions/Search';

import ONYXKEYS from '@src/ONYXKEYS';
import {createIsSubmitterAndApproverSelector} from '@src/selectors/Policy';
import {accountIDSelector, emailSelector} from '@src/selectors/Session';

import {useEffect, useRef} from 'react';

import useLocalize from './useLocalize';
import useOnyx from './useOnyx';

/** Seeds the default saved search for users who both submit and approve. `isEnabled` is false when flat nav shows it as a fixed Expenses item instead. */
function useSeedMyExpensesSearch(isEnabled = true) {
    const {translate} = useLocalize();
    const [hasSeededMyExpensesSearch] = useOnyx(ONYXKEYS.NVP_HAS_SEEDED_MY_EXPENSES_SEARCH);
    const [savedSearches] = useOnyx(ONYXKEYS.SAVED_SEARCHES);
    const [currentUserAccountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const [currentUserEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const isSubmitterAndApproverSelector = createIsSubmitterAndApproverSelector(currentUserEmail);
    const [isSubmitterAndApproverUser] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: isSubmitterAndApproverSelector});
    const hasSeededRef = useRef(false);

    useEffect(() => {
        if (!isEnabled || hasSeededRef.current || hasSeededMyExpensesSearch || !currentUserAccountID || !currentUserEmail || isSubmitterAndApproverUser === undefined) {
            return;
        }

        if (isSubmitterAndApproverUser) {
            hasSeededRef.current = true;
            seedMyExpensesSearch(currentUserAccountID, translate('search.mySavedSearch'), savedSearches);
        }
    }, [isEnabled, hasSeededMyExpensesSearch, currentUserAccountID, currentUserEmail, isSubmitterAndApproverUser, translate, savedSearches]);
}

export default useSeedMyExpensesSearch;
