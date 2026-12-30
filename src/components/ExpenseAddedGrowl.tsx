import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useReportTransactions from '@hooks/useReportTransactions';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';

import {close} from '@libs/actions/Modal';
import {createTransactionThreadReport, setOptimisticTransactionThread} from '@libs/actions/Report';
import {mergeExpenseAddedGrowlTransactionIDs} from '@libs/actions/Transaction';
import {getLatestStringErrorMessage} from '@libs/ErrorUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Log from '@libs/Log';
import {canUseSingleExpenseTableView} from '@libs/MoneyRequestReportUtils';
import navigateToCreatedExpense from '@libs/Navigation/helpers/navigateToCreatedExpense';
import Navigation from '@libs/Navigation/Navigation';
import {getIOUActionForTransactionID} from '@libs/ReportActionsUtils';
import {findSelfDMReportID, isInvoiceReport, isMoneyRequestReport, isOneTransactionReport} from '@libs/ReportUtils';
import {isTransactionPendingDelete} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {Dispatch, SetStateAction} from 'react';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {fullPolicySnapshotLastModifiedSelector} from '@selectors/Policy';
import {useEffect, useRef, useState} from 'react';

import GrowlNotificationContent from './GrowlNotification/GrowlNotificationContent';

type ActiveGrowl = {
    /** ID of the transaction the growl was raised for */
    transactionID: string;

    /** Search data type the growl belongs to (expense, invoice, etc.) */
    dataType: SearchDataTypes;

    /** Identifies each growl instance so a stale slide-out dismissal can't clear a newer growl */
    nonce: number;
};

type ExpenseAddedGrowlContentProps = {
    /** Transaction to read for the growl: the active growl's transaction, or the latest pending signal ID */
    transactionID: string;

    /** Pending expense-added notifications, keyed by transaction ID with its search data type as the value */
    signal: Record<string, SearchDataTypes> | undefined;

    /** Currently displayed growl */
    active: ActiveGrowl | null;

    /** Setter for the active growl */
    setActive: Dispatch<SetStateAction<ActiveGrowl | null>>;
};

/**
 * Watches the "an expense was just added" Onyx signal and, once the server answers, shows a growl with a "View" action:
 * "Expense added" when the create succeeds, or an error when the server rejects it. Offline it shows "Expense added" right away.
 */
function ExpenseAddedGrowl() {
    const [active, setActive] = useState<ActiveGrowl | null>(null);
    const [signal] = useOnyx(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS);
    const transactionID = active?.transactionID ?? Object.keys(signal ?? {}).at(-1);

    if (!transactionID) {
        return null;
    }

    return (
        <ExpenseAddedGrowlContent
            transactionID={transactionID}
            signal={signal}
            active={active}
            setActive={setActive}
        />
    );
}

function ExpenseAddedGrowlContent({transactionID, signal, active, setActive}: ExpenseAddedGrowlContentProps) {
    const nonceRef = useRef(0);

    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
    const reportID = transaction?.reportID;
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);

    // A tracked expense's IOU action lives on the self-DM report, not on transaction.reportID, so read actions
    // from the report that actually hosts it so "View" can resolve the real transaction thread.
    const isUnreportedExpense = !reportID || reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
    const selfDMReportID = isUnreportedExpense ? findSelfDMReportID() : undefined;
    const hostReportID = isUnreportedExpense ? selfDMReportID : reportID;
    const [reportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${hostReportID}`);
    const iouAction = getIOUActionForTransactionID(Object.values(reportActions ?? {}), transactionID);
    const [personalDetails] = usePersonalDetailsByIDs([currentUserPersonalDetails?.accountID, iouAction?.actorAccountID]);

    // A tracked expense lives in a chat, not an expense report. Leaving iouReportID undefined tells
    // navigateToCreatedExpense to open the transaction thread directly instead of an expense report RHP.
    const iouReport = isMoneyRequestReport(report) || isInvoiceReport(report) ? report : undefined;
    const iouReportID = iouReport?.reportID;
    const reportTransactions = useReportTransactions(iouReportID);
    const {shouldUseSingleExpenseTableView} = useSingleExpenseReportView();
    const [fullPolicySnapshotLastModified] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}${getNonEmptyStringOnyxID(iouReport?.policyID)}`, {
        selector: fullPolicySnapshotLastModifiedSelector,
    });

    useEffect(() => {
        if (active) {
            return;
        }
        const pendingTransactionIDs = Object.keys(signal ?? {});

        // The last key is the last-created transaction: IDs are large (rand64), so they exceed the array-index
        // range and JS preserves insertion order rather than sorting them numerically ascending.
        const latestTransactionID = pendingTransactionIDs.at(-1);
        const dataType = latestTransactionID ? signal?.[latestTransactionID] : undefined;
        if (!latestTransactionID || !dataType || !transaction) {
            return;
        }

        // Wait for the server's answer, so a single growl says whether the expense was added. A rejected create is
        // dropped from Spend by the next Search refetch, so the growl is the only place on screen that shows the failure.
        // Offline, nothing answers until the queue syncs and the expense already counts as added, so the growl shows now.
        const isCreatePending = transaction.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD && isEmptyObject(transaction.errors);
        if (isCreatePending && !isOffline) {
            return;
        }

        // Clear every pending ID but surface only the latest: rapid creations that pile up before this runs
        // collapse into a single growl for the newest expense.
        mergeExpenseAddedGrowlTransactionIDs(Object.fromEntries(pendingTransactionIDs.map((id) => [id, null])));

        // Suppress the growl when the user is already viewing the expense's money-request report
        if (Navigation.getFocusedReportId() === transaction.reportID) {
            return;
        }
        nonceRef.current += 1;
        setActive({transactionID: latestTransactionID, dataType, nonce: nonceRef.current});
    }, [signal, active, transaction, isOffline, setActive]);

    if (!active) {
        return null;
    }

    const isInvoice = active.dataType === CONST.SEARCH.DATA_TYPES.INVOICE;

    // Build the thread on press rather than when the growl shows, so it is only created if the user taps
    // "View" and is built against the freshest Onyx data.
    const navigateToExpense = () => {
        // The expense was deleted while the growl was up, so there is nothing left to open.
        if (!transaction || isTransactionPendingDelete(transaction)) {
            return;
        }
        let threadReportID = transaction?.transactionThreadReportID ?? iouAction?.childReportID;
        if (threadReportID) {
            setOptimisticTransactionThread(threadReportID, iouReport?.reportID, iouAction?.reportActionID, iouReport?.policyID);
        } else {
            const optimisticThread = createTransactionThreadReport({
                introSelected,
                conciergeChat,
                currentUserLogin: currentUserPersonalDetails?.login ?? '',
                currentUserAccountID: currentUserPersonalDetails?.accountID ?? CONST.DEFAULT_NUMBER_ID,
                iouReport,
                iouReportAction: iouAction,
                transaction,
                personalDetails,
                isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
                hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
                fullPolicySnapshotLastModified,
            });
            threadReportID = optimisticThread?.reportID;
        }
        if (!threadReportID) {
            Log.warn('[ExpenseAddedGrowl] Unable to resolve transaction thread reportID on View press.');
            return;
        }
        // Invoices and sent-money reports keep showing their only expense in the table view. Whether this expense is the
        // report's only one is checked when navigating, from the report's count.
        const isSingleExpenseTableView = shouldUseSingleExpenseTableView && canUseSingleExpenseTableView(iouReport, [transaction], Object.values(reportActions ?? {}));
        // The growl sits above popovers, so close any open one first, the same as tapping a notification.
        close(() =>
            navigateToCreatedExpense({
                threadReportID,
                transactionID: active.transactionID,
                iouReportID,
                reportTransactions,
                isOneTransactionIOUReport: isOneTransactionReport(iouReport),
                isSingleExpenseTableView,
            }),
        );
    };

    const hasCreateFailed = !isEmptyObject(transaction?.errors);
    let bodyText = translate(isInvoice ? 'iou.invoiceSent' : 'iou.expenseAdded');
    if (hasCreateFailed) {
        // Show the error the expense itself carries, so the growl matches what "View" opens: a rejected split says the
        // split failed, and a server rejection gives its reason. Receipt errors are objects, not text, so those fall back.
        bodyText = getLatestStringErrorMessage(transaction?.errors) ?? translate(isInvoice ? 'iou.error.genericCreateInvoiceFailureMessage' : 'iou.error.genericCreateFailureMessage');
    }

    return (
        <GrowlNotificationContent
            key={active.nonce}
            nonce={active.nonce}
            type={hasCreateFailed ? CONST.GROWL.ERROR : CONST.GROWL.SUCCESS}
            duration={CONST.GROWL.DURATION_WITH_ACTION}
            bodyText={bodyText}
            action={{label: translate('common.view'), onPress: navigateToExpense}}
            onDismissed={(dismissedNonce) => setActive((prev) => (prev?.nonce === dismissedNonce ? null : prev))}
        />
    );
}

export default ExpenseAddedGrowl;
