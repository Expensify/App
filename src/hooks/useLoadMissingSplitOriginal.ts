import {openReport} from '@libs/actions/Report';
import {getReportActionsFromSearchSnapshot} from '@libs/actions/Search';
import {getIOUActionForTransactionID} from '@libs/ReportActionsUtils';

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

type UseLoadMissingSplitOriginalParams = {
    /** The only selected expense, or undefined when several are selected */
    selectedTransaction: OnyxEntry<Transaction>;

    /** The original of the selected expense, when it is already known from Onyx or the search results */
    originalTransaction: OnyxEntry<Transaction>;

    /** Whether the known children of the original add up to it, meaning the whole split is loaded */
    areAllSplitsLoaded: boolean;

    /** The current search results, which hold the IOU action that points at the expense's transaction thread */
    searchResultsData: SearchResults['data'] | undefined;
};

/**
 * Spend lists the children of a split that match the search, but never their original, which is what Edit splits needs for the total.
 * Opening the child's transaction thread loads the original and opening its expense report loads the siblings that share it,
 * so both are opened, without marking anything read, once a lone split child is selected.
 */
function useLoadMissingSplitOriginal({selectedTransaction, originalTransaction, areAllSplitsLoaded, searchResultsData}: UseLoadMissingSplitOriginalParams) {
    const {isOffline} = useNetwork();
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const [liveReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selectedTransaction?.reportID}`);
    const requestedReportIDs = useRef(new Set<string>());

    const isSplitChild = selectedTransaction?.comment?.source === CONST.IOU.TYPE.SPLIT && !!selectedTransaction.comment.originalTransactionID;
    const shouldLoadSplit = isSplitChild && !areAllSplitsLoaded && !isOffline;

    // The search results hold the IOU action of every listed expense, the live actions only exist for reports that were opened
    const reportActions = getReportActionsFromSearchSnapshot(
        selectedTransaction?.reportID,
        searchResultsData,
        {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selectedTransaction?.reportID}`]: liveReportActions},
        true,
    );
    const iouAction = selectedTransaction ? getIOUActionForTransactionID(Object.values(reportActions ?? {}), selectedTransaction.transactionID) : undefined;
    const transactionThreadReportID = iouAction?.childReportID;

    const expenseReportID = selectedTransaction?.reportID;
    const isExpenseReportOpenable = !!expenseReportID && expenseReportID !== CONST.REPORT.UNREPORTED_REPORT_ID && expenseReportID !== CONST.REPORT.SPLIT_REPORT_ID;
    const hasTransactionThread = !!transactionThreadReportID && transactionThreadReportID !== CONST.FAKE_REPORT_ID;
    const threadReportIDToOpen = !originalTransaction && hasTransactionThread ? transactionThreadReportID : undefined;
    const expenseReportIDToOpen = isExpenseReportOpenable ? expenseReportID : undefined;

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
