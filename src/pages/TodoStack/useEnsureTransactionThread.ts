/**
 * Returns a function that gives the ID of a to-do card's expense thread, as the duplicate review does: a thread
 * that hasn't been fetched yet is set optimistically, and an expense without a thread gets one created optimistically.
 */
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getOrCreateTransactionThreadReportID} from '@libs/TransactionThreadNavigationUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {fullPolicySnapshotLastModifiedByPolicyIDSelector} from '@selectors/Policy';
import {expenseCreationIOUActionSelector} from '@selectors/ReportAction';

type TransactionThreadSource = {
    transaction: OnyxEntry<Transaction>;
    expenseReport: OnyxEntry<Report>;
    transactionThreadReport: OnyxEntry<Report>;
    transactionThreadReportID: string | undefined;
};

function useEnsureTransactionThread({transaction, expenseReport, transactionThreadReport, transactionThreadReportID}: TransactionThreadSource) {
    const currentUserDetails = useCurrentUserPersonalDetails();
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(conciergeReportID)}`);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const transactionID = transaction?.transactionID;
    const [iouAction] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(expenseReport?.reportID)}`, {selector: expenseCreationIOUActionSelector(transactionID)});
    // Only the people the thread is built for, so a write to anyone else's details doesn't re-render the cards
    const [personalDetails] = usePersonalDetailsByIDs([currentUserDetails.accountID, expenseReport?.ownerAccountID, expenseReport?.managerID, iouAction?.actorAccountID]);
    const [fullPolicySnapshotLastModifiedByPolicyID] = useOnyx(ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT, {selector: fullPolicySnapshotLastModifiedByPolicyIDSelector});

    return (): string | undefined => {
        if (!transactionThreadReportID && !transactionID) {
            return undefined;
        }
        return getOrCreateTransactionThreadReportID(
            {
                threadReportID: transactionThreadReportID,
                threadReportExists: !!transactionThreadReport,
                iouReport: expenseReport,
                iouReportAction: iouAction,
                transaction,
            },
            {
                introSelected,
                conciergeChat,
                isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
                hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
                currentUserEmail: currentUserDetails.email,
                currentUserAccountID: currentUserDetails.accountID,
                personalDetails,
                fullPolicySnapshotLastModifiedByPolicyID,
            },
        );
    };
}

export default useEnsureTransactionThread;
