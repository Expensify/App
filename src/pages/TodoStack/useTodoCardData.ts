/**
 * Reads what every to-do card about one expense shows: the expense, its report, thread and policy, and which of the
 * expense's fields the user may change. The expense's own data is read by member key, so writes to other reports don't
 * re-render the card. The expense rules are read whole, since they decide which fields can still be changed.
 */
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useReportIsArchived from '@hooks/useReportIsArchived';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getExpenseCreationIOUActionForTransactionID} from '@libs/ReportActionsUtils';
import {canEditFieldOfMoneyRequest, canUserPerformWriteAction, isArchivedReport} from '@libs/ReportUtils';

import type CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {isBlockedFromChatSelector} from '@selectors/BlockedFromChat';
import {hasOnceLoadedReportActionsSelector} from '@selectors/ReportMetaData';

import useEnsureTransactionThread from './useEnsureTransactionThread';

type TodoCardData = {
    transaction: OnyxEntry<Transaction>;
    expenseReport: OnyxEntry<Report>;
    transactionThreadReport: OnyxEntry<Report>;

    /** The expense report's action that created the expense, which its thread hangs off */
    iouAction: OnyxEntry<ReportAction>;

    /** Whether the IOU action may still arrive, because the expense report's actions haven't loaded since the app started */
    isIOUActionLoading: boolean;

    /** The thread's ID, which can be known before the thread report itself has loaded */
    transactionThreadReportID: string | undefined;

    policy: OnyxEntry<Policy>;

    /** Whether the user may comment on the expense, by the same checks that show the composer on the full expense */
    canComment: boolean;

    /** Whether the user may change the given field of the expense, by the same check the full expense makes */
    canEditField: (fieldToEdit: ValueOf<typeof CONST.EDIT_REQUEST_FIELD>) => boolean;

    /** Gives the expense's thread ID, creating the thread optimistically when the expense has none yet */
    ensureThread: () => string | undefined;
};

function useTodoCardData(transactionID: string, reportID: string): TodoCardData {
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
    // The expense can move to another report after its card was queued, so the card reads the report the expense is on now.
    const expenseReportID = transaction?.reportID ?? reportID;
    const [expenseReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`);
    // All of the report's actions, since whether the report was forwarded decides which fields the user may still change.
    const [expenseReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}`);
    // The action that created the expense, since the expense's approval, rejection or payment can carry its ID too.
    const iouAction = getExpenseCreationIOUActionForTransactionID(Object.values(expenseReportActions ?? {}), transactionID);
    // The thread is the child report of the expense's IOU action. The transaction only records it when it came from a search snapshot.
    const transactionThreadReportID = iouAction?.childReportID ?? transaction?.transactionThreadReportID;
    const [hasLoadedExpenseReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${expenseReportID}`, {selector: hasOnceLoadedReportActionsSelector});
    // Offline the actions can't load, so nothing waits for them.
    const {isOffline} = useNetwork();
    const isIOUActionLoading = !iouAction && !hasLoadedExpenseReportActions && !isOffline;
    const [transactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transactionThreadReportID)}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(expenseReport?.policyID)}`);

    // Whether the expense report is archived, and the expense rules, decide which fields can still be changed.
    const expenseReportNameValuePairsKey = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(expenseReportID)}` as const;
    const [expenseReportNameValuePairs] = useOnyx(expenseReportNameValuePairsKey);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const isChatReportArchived = useReportIsArchived(expenseReport?.chatReportID);
    const [isBlockedFromChat = false] = useOnyx(ONYXKEYS.NVP_BLOCKED_FROM_CHAT, {selector: isBlockedFromChatSelector});

    const ensureThread = useEnsureTransactionThread({transaction, expenseReport, iouAction, transactionThreadReport, transactionThreadReportID});

    // As on the full expense, every field needs write access to the expense. Its thread may not be loaded yet, and the
    // expense report it belongs to has the same write access.
    const canWrite = !!canUserPerformWriteAction(transactionThreadReport ?? expenseReport, isArchivedReport(expenseReportNameValuePairs));
    // A user blocked from chat can't comment anywhere, so the full expense hides its composer too.
    const canComment = canWrite && !isBlockedFromChat;
    // The same check the full expense and the batched edit make for each field, so a card only offers a change that gets saved.
    const canEditField = (fieldToEdit: ValueOf<typeof CONST.EDIT_REQUEST_FIELD>) =>
        canWrite &&
        canEditFieldOfMoneyRequest({
            reportAction: iouAction,
            reportActions: expenseReportActions,
            fieldToEdit,
            isChatReportArchived,
            transaction,
            report: expenseReport,
            policy,
            reportNameValuePairs: {[expenseReportNameValuePairsKey]: expenseReportNameValuePairs},
            rules,
        });

    return {
        transaction,
        expenseReport,
        transactionThreadReport,
        iouAction,
        isIOUActionLoading,
        transactionThreadReportID,
        policy,
        canComment,
        canEditField,
        ensureThread,
    };
}

export default useTodoCardData;
export type {TodoCardData};
