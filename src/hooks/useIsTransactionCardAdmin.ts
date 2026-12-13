/** A Search snapshot can omit the workspace that owns an unreported expense's card feed, so check the live policies. */
import {isTransactionCardAdmin} from '@libs/ReportUtils';
import {isExpensifyCardTransaction, isManagedCardTransaction} from '@libs/TransactionUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import {groupByPolicyAccountIDPoliciesSelector} from '@src/selectors/Policy';
import type {Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import useLoadSearchCardData from './useLoadSearchCardData';
import useOnyxState from './useOnyxState';

function useIsTransactionCardAdmin(transaction: OnyxEntry<Transaction>): boolean {
    const shouldCheckCard = !!transaction?.cardID && isManagedCardTransaction(transaction) && !isExpensifyCardTransaction(transaction);
    useLoadSearchCardData(shouldCheckCard);
    return useOnyxState(
        (state) => {
            if (!shouldCheckCard) {
                return false;
            }
            return isTransactionCardAdmin(
                transaction,
                state[ONYXKEYS.DERIVED.NON_PERSONAL_AND_WORKSPACE_CARD_LIST],
                groupByPolicyAccountIDPoliciesSelector(state[ONYXKEYS.COLLECTION.POLICY]),
            );
        },
        {shouldUseLiveData: true},
    );
}

export default useIsTransactionCardAdmin;
