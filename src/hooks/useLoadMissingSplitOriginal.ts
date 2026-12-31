import {openReport} from '@libs/actions/Report';
import {getReportActionsFromSearchSnapshot} from '@libs/actions/Search';
import {getIOUActionForTransactionID} from '@libs/ReportActionsUtils';
import {isThread} from '@libs/ReportTypeAndStatus';
import {isSelfDM} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SearchResults from '@src/types/onyx/SearchResults';
import type Transaction from '@src/types/onyx/Transaction';

import type {OnyxEntry} from 'react-native-onyx';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {useEffect, useRef} from 'react';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import useSelfDMReportID from './useSelfDMReportID';

function getSelfDMReportIDFromSearchData(searchResultsData: SearchResults['data'] | undefined): string | undefined {
    if (!searchResultsData) {
        return undefined;
    }
    const reportKeys = Object.keys(searchResultsData).filter((key): key is `${typeof ONYXKEYS.COLLECTION.REPORT}${string}` => key.startsWith(ONYXKEYS.COLLECTION.REPORT));
    for (const key of reportKeys) {
        const value = searchResultsData[key];
        if (value && isSelfDM(value) && !isThread(value)) {
            return value.reportID;
        }
    }
    return undefined;
}

type UseLoadMissingSplitOriginalParams = {
    /** The only selected expense, or undefined when several are selected */
    selectedTransaction: OnyxEntry<Transaction>;

    /** The original of the selected expense, when it is already known from Onyx or the search results */
    originalTransaction: OnyxEntry<Transaction>;

    /** The current search results, which hold the IOU action that points at the expense's transaction thread */
    searchResultsData: SearchResults['data'] | undefined;
};

/**
 * Spend lists the children of a split that match the search, but never their original, which is what Edit splits needs for the total.
 * Opening the child's transaction thread loads the original when missing, and opening its expense report always runs while online
 * so omitted siblings on the same report (even ones whose amounts cancel out) are fetched without marking anything read.
 */
function useLoadMissingSplitOriginal({selectedTransaction, originalTransaction, searchResultsData}: UseLoadMissingSplitOriginalParams) {
    const {isOffline} = useNetwork();
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const isUnreported = selectedTransaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
    const selfDMReportID = useSelfDMReportID();
    const snapshotSelfDMReportID = isUnreported && !selfDMReportID ? getSelfDMReportIDFromSearchData(searchResultsData) : undefined;
    const resolvedReportID = isUnreported ? (selfDMReportID ?? snapshotSelfDMReportID) : selectedTransaction?.reportID;
    const [liveReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${resolvedReportID}`);
    const requestedReportIDs = useRef(new Set<string>());

    const isSplitChild = selectedTransaction?.comment?.source === CONST.IOU.TYPE.SPLIT && !!selectedTransaction.comment.originalTransactionID;
    // Always load the expense report while online because matching child totals cannot detect omitted cancelling shares (e.g. +$40 and -$40).
    const shouldLoadSplit = isSplitChild && !isOffline;

    // The search results hold the IOU action of every listed expense, the live actions only exist for reports that were opened
    const reportActions = getReportActionsFromSearchSnapshot(resolvedReportID, searchResultsData, {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${resolvedReportID}`]: liveReportActions}, true);
    const iouAction = selectedTransaction ? getIOUActionForTransactionID(Object.values(reportActions ?? {}), selectedTransaction.transactionID) : undefined;
    const transactionThreadReportID = iouAction?.childReportID;

    const isExpenseReportOpenable = !!resolvedReportID && resolvedReportID !== CONST.REPORT.UNREPORTED_REPORT_ID && resolvedReportID !== CONST.REPORT.SPLIT_REPORT_ID;
    const hasTransactionThread = !!transactionThreadReportID && transactionThreadReportID !== CONST.FAKE_REPORT_ID;
    const threadReportIDToOpen = !originalTransaction && hasTransactionThread ? transactionThreadReportID : undefined;
    const expenseReportIDToOpen = isExpenseReportOpenable ? resolvedReportID : undefined;

    useEffect(() => {
        if (!shouldLoadSplit) {
            // Forgetting the requests here lets a later selection of the same split try again
            requestedReportIDs.current.clear();
            return;
        }
        for (const reportID of [threadReportIDToOpen, expenseReportIDToOpen]) {
            if (!reportID || requestedReportIDs.current.has(reportID)) {
                continue;
            }
            requestedReportIDs.current.add(reportID);
            openReport({
                reportID,
                introSelected,
                conciergeChat,
                hasReportActions: true,
                shouldMarkAsRead: false,
                shouldKeepManualUnreadMarker: true,
                currentUserAccountID,
                isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
                hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
            });
        }
    }, [
        shouldLoadSplit,
        threadReportIDToOpen,
        expenseReportIDToOpen,
        introSelected,
        conciergeChat,
        currentUserAccountID,
        guidedSetupAndTourStatus?.isSelfTourViewed,
        guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
    ]);
}

export default useLoadMissingSplitOriginal;
