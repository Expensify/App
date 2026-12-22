import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';

import {openReport} from '@libs/actions/Report';
import {createBackupTransaction, removeBackupTransaction, restoreOriginalTransactionFromBackup} from '@libs/actions/TransactionEdit';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {hasRoute} from '@libs/TransactionUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {IntroSelected, Report, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {fullPolicySnapshotLastModifiedSelector} from '@selectors/Policy';
import {getReportPolicyID} from '@selectors/Report';
import {useEffect, useLayoutEffect, useRef} from 'react';

type UseDistanceTransactionBackupParams = {
    /** The transaction the editor is operating on. */
    transaction: OnyxEntry<Transaction>;

    /** True when the user is creating a brand-new expense (no backup needed). */
    isCreatingNewRequest: boolean;

    /** True when editing a split expense (those flows own their own backup state). */
    isEditingSplit: boolean;

    /** True when the transaction is held in the draft Onyx key rather than the real key. */
    isDraft: boolean;

    /** The current user's onboarding selection — used by the offline-recovery `openReport` call. */
    introSelected: OnyxEntry<IntroSelected>;

    /** The Concierge chat report */
    conciergeChat: OnyxEntry<Report>;

    /** Whether the user has seen the self tour. Used by the offline-recovery `openReport` call. */
    isSelfTourViewed: boolean | undefined;

    /** Whether the user has completed the guided setup flow. Used by the offline-recovery `openReport` call. */
    hasCompletedGuidedSetupFlow: boolean | undefined;

    /** Caller-owned ref. Set `.current = true` once the user has confirmed a save so the cleanup drops the backup instead of restoring it. */
    transactionWasSavedRef: React.RefObject<boolean>;
};

function useDistanceTransactionBackup({
    transaction,
    isCreatingNewRequest,
    isEditingSplit,
    isDraft,
    introSelected,
    conciergeChat,
    isSelfTourViewed,
    hasCompletedGuidedSetupFlow,
    transactionWasSavedRef,
}: UseDistanceTransactionBackupParams): void {
    const transactionRef = useRef(transaction);
    useLayoutEffect(() => {
        transactionRef.current = transaction;
    }, [transaction]);

    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const [reportPolicyID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transaction?.reportID)}`, {selector: getReportPolicyID});
    const [fullPolicySnapshotLastModified] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}${getNonEmptyStringOnyxID(reportPolicyID)}`, {
        selector: fullPolicySnapshotLastModifiedSelector,
    });
    // This effect runs when the component is mounted and unmounted. It's purpose is to be able to properly
    // discard changes if the user cancels out of making any changes. This is accomplished by backing up the
    // original transaction, letting the user modify the current transaction, and then if the user ever
    // cancels out of the modal without saving changes, the original transaction is restored from the backup.
    useEffect(() => {
        if (isCreatingNewRequest || isEditingSplit) {
            return () => {};
        }
        // Recovery and cancellation must use move state from after mount without recreating the editor backup.
        const getCurrentTransaction = () => transactionRef.current;
        createBackupTransaction(transaction, isDraft, false, getCurrentTransaction);

        return () => {
            // If the user cancels out of the modal without saving changes, then the original transaction
            // needs to be restored from the backup so that all changes are removed.
            // eslint-disable-next-line react-hooks/exhaustive-deps -- ref reads are stable; we intentionally read the latest `.current` at unmount
            if (transactionWasSavedRef.current) {
                removeBackupTransaction(transaction?.transactionID);
                return;
            }
            restoreOriginalTransactionFromBackup(transaction?.transactionID, isDraft, getCurrentTransaction);

            // If the user opens IOURequestStepDistance in offline mode and then goes online, re-open the report to fill in missing fields from the transaction backup
            if (!transaction?.reportID || hasRoute(transaction, true)) {
                return;
            }
            openReport({
                reportID: transaction?.reportID,
                introSelected,
                conciergeChat,
                hasReportActions: true,
                currentUserAccountID,
                isSelfTourViewed,
                hasCompletedGuidedSetupFlow,
                fullPolicySnapshot: reportPolicyID && fullPolicySnapshotLastModified ? {policyID: reportPolicyID, lastModified: fullPolicySnapshotLastModified} : undefined,
            });
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- mount/unmount-only effect: backup on mount, restore-or-drop on unmount, never re-runs
    }, []);
}

export default useDistanceTransactionBackup;
