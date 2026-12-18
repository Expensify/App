/**
 * Returns a function that gives the ID of a violation fixer card's expense thread, as the duplicate review does: a thread
 * that hasn't been fetched yet is set optimistically, and an expense without a thread gets one created optimistically.
 */
import {usePersonalDetails} from '@components/OnyxListItemProvider';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getExpenseCreationIOUActionForTransactionID} from '@libs/ReportActionsUtils';
import {getOrCreateTransactionThreadReportID} from '@libs/TransactionThreadNavigationUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {fullPolicySnapshotLastModifiedByPolicyIDSelector} from '@selectors/Policy';

type ViolationFixerThreadSource = {
    transaction: OnyxEntry<Transaction>;
    expenseReport: OnyxEntry<Report>;
    transactionThreadReport: OnyxEntry<Report>;
    transactionThreadReportID: string | undefined;
};

function useEnsureViolationFixerThread({transaction, expenseReport, transactionThreadReport, transactionThreadReportID}: ViolationFixerThreadSource) {
    const currentUserDetails = useCurrentUserPersonalDetails();
    const personalDetails = usePersonalDetails();
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(conciergeReportID)}`);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const transactionID = transaction?.transactionID;
    // The action that created the expense, which the thread hangs off.
    const [iouAction] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(expenseReport?.reportID)}`, {
        selector: (reportActions) => (transactionID ? getExpenseCreationIOUActionForTransactionID(Object.values(reportActions ?? {}), transactionID) : undefined),
    });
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

export default useEnsureViolationFixerThread;
