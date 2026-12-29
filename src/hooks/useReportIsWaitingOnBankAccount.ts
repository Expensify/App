/**
 * Subscribes to whether a payment of the report waits for the payee to add a bank account.
 */
import {useIsOnSearch} from '@components/Search/SearchScopeProvider';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isReportWaitingOnBankAccount} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchReport} from '@src/types/onyx/SearchResults';

import useOnyxState from './useOnyxState';

function isSearchReportWaitingOnBankAccount(report: SearchReport | undefined): boolean {
    return !!report?.isWaitingOnBankAccount;
}

function useReportIsWaitingOnBankAccount(reportID: string | undefined): boolean {
    const isOnSearch = useIsOnSearch();
    const onyxID = getNonEmptyStringOnyxID(reportID);
    return useOnyxState((state) => {
        if (isReportWaitingOnBankAccount(state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${onyxID}`])) {
            return true;
        }

        // Search snapshots send this flag on the report instead of in its name value pairs, so read it there while on Search
        return isOnSearch && isSearchReportWaitingOnBankAccount(state[`${ONYXKEYS.COLLECTION.REPORT}${onyxID}`]);
    });
}

export default useReportIsWaitingOnBankAccount;
