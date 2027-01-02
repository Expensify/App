/**
 * Subscribes to whether a payment of the report waits for the payee to add a bank account.
 */
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isReportWaitingOnBankAccount} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchReport} from '@src/types/onyx/SearchResults';

import useOnyxState, {useSearchSnapshotKey} from './useOnyxState';

function hasSnapshotWaitingFlag(report: SearchReport | undefined): boolean {
    return !!report?.isWaitingOnBankAccount;
}

function useReportIsWaitingOnBankAccount(reportID: string | undefined): boolean {
    const snapshotKey = useSearchSnapshotKey();
    const onyxID = getNonEmptyStringOnyxID(reportID);
    return useOnyxState((state) => {
        if (!onyxID) {
            return false;
        }

        if (isReportWaitingOnBankAccount(state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${onyxID}`])) {
            return true;
        }

        // Search snapshots send this flag on the report instead of in its name value pairs, so read it there while on Search
        return !!snapshotKey && hasSnapshotWaitingFlag(state[`${ONYXKEYS.COLLECTION.REPORT}${onyxID}`]);
    });
}

export default useReportIsWaitingOnBankAccount;
