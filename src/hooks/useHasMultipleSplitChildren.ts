import {useIsOnSearch} from '@components/Search/SearchScopeProvider';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import useOnyxState from './useOnyxState';

function isCountedSplitChild(transaction: OnyxEntry<Transaction>, originalTransactionID: string, getReport: (reportID: string | undefined) => OnyxEntry<Report>): boolean {
    if (
        transaction?.comment?.originalTransactionID !== originalTransactionID ||
        transaction?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE ||
        transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID
    ) {
        return false;
    }
    return transaction?.comment?.source === CONST.IOU.TYPE.SPLIT || !!getReport(transaction?.reportID);
}

function hasMultipleCountedSplitChildren(
    transactions: Iterable<OnyxEntry<Transaction>>,
    originalTransactionID: string,
    getReport: (reportID: string | undefined) => OnyxEntry<Report>,
): boolean {
    let count = 0;
    for (const transaction of transactions) {
        if (isCountedSplitChild(transaction, originalTransactionID, getReport)) {
            count++;
            if (count > 1) {
                return true;
            }
        }
    }
    return false;
}

/**
 * Whether more than one split of the original transaction is still around. The split IDs come from the Onyx index, so
 * the consumer only reads those splits and their reports, and re-renders only when the boolean changes.
 */
function useHasMultipleSplitChildren(originalTransactionID: string | undefined): boolean {
    const isOnSearch = useIsOnSearch();

    return useOnyxState((state) => {
        if (!originalTransactionID) {
            return false;
        }
        // On Search the splits and their reports have to come from the Search snapshot, which the index is not built from
        if (isOnSearch) {
            const reports = state[ONYXKEYS.COLLECTION.REPORT];
            return hasMultipleCountedSplitChildren(
                Object.values(state[ONYXKEYS.COLLECTION.TRANSACTION] ?? {}),
                originalTransactionID,
                (reportID) => reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`],
            );
        }
        const childTransactionIDs = state[`${ONYXKEYS.INDEXES.TRANSACTION_IDS_BY_ORIGINAL_TRANSACTION_ID}${originalTransactionID}`] ?? [];
        return hasMultipleCountedSplitChildren(
            childTransactionIDs.map((childTransactionID) => state[`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID}`]),
            originalTransactionID,
            (reportID) => (reportID ? state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] : undefined),
        );
    });
}

export default useHasMultipleSplitChildren;
