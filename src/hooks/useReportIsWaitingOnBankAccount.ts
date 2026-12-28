/**
 * Subscribes to whether a payment of the report waits for the payee to add a bank account.
 */
import {useIsOnSearch} from '@components/Search/SearchScopeProvider';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isReportWaitingOnBankAccount} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchReport} from '@src/types/onyx/SearchResults';

import useOnyx from './useOnyx';

const isWaitingOnBankAccountSelector = isReportWaitingOnBankAccount;

const isSearchReportWaitingOnBankAccountSelector = (report: SearchReport | undefined) => !!report?.isWaitingOnBankAccount;

function useReportIsWaitingOnBankAccount(reportID: string | undefined): boolean {
    const isOnSearch = useIsOnSearch();
    const [isWaitingFromNameValuePairs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(reportID)}`, {
        selector: isWaitingOnBankAccountSelector,
    });

    // Search snapshots send this flag on the report instead of in its name value pairs, so read it there while on Search
    const [isWaitingFromSearchReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(isOnSearch ? reportID : undefined)}`, {
        selector: isSearchReportWaitingOnBankAccountSelector,
    });
    return !!isWaitingFromNameValuePairs || !!isWaitingFromSearchReport;
}

export default useReportIsWaitingOnBankAccount;
