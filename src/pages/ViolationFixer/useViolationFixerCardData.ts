/**
 * Reads what one violation fixer card shows: the expense, its report and policy, and the fixes its violations call
 * for. Every read is a single member key, so writes to other reports don't re-render the card.
 */
import useDistanceRateOriginalPolicy from '@hooks/useDistanceRateOriginalPolicy';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useReportIsArchived from '@hooks/useReportIsArchived';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getDistanceRateCustomUnitRate, getTagLists, isPolicyAccessible} from '@libs/PolicyUtils';
import {getIOUActionForTransactionID} from '@libs/ReportActionsUtils';
import {isMarkAsCashActionForTransaction} from '@libs/ReportPrimaryActionUtils';
import {canEditFieldOfMoneyRequest, canHoldUnholdReportAction, canUserPerformWriteAction, isArchivedReport} from '@libs/ReportUtils';
import {isDistanceRequest, isGPSDistanceRequest, isSplitChildTransaction} from '@libs/TransactionUtils';

import {getSubmitterReviewableViolations} from '@pages/home/ForYouSection/useReviewFlaggedExpenses';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, Transaction} from '@src/types/onyx';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import type {ViolationFix} from './getViolationFixes';

import getViolationFixes from './getViolationFixes';
import useEnsureViolationFixerThread from './useEnsureViolationFixerThread';

type ViolationFixerCardData = {
    transaction: OnyxEntry<Transaction>;
    expenseReport: OnyxEntry<Report>;
    transactionThreadReport: OnyxEntry<Report>;

    /** The expense report's action for the expense, which its thread hangs off */
    iouAction: OnyxEntry<ReportAction>;

    /** The thread's ID, which can be known before the thread report itself has loaded */
    transactionThreadReportID: string | undefined;

    policy: OnyxEntry<Policy>;

    /** The workspace that has the expense's distance rate, when the expense moved away from it and kept the rate */
    distanceRateOriginalPolicy: OnyxEntry<Policy>;

    fixes: ViolationFix[];

    /** Whether the thread's actions, which hold the action that decides who may remove the hold, are still loading */
    isHoldActionLoading: boolean;

    /** Whether the user may change the amount, which a managed card, distance or split expense doesn't allow */
    canEditAmount: boolean;

    canEditCurrency: boolean;

    /** Whether the user may pick a tax rate, which a distance or split expense doesn't allow */
    canPickTax: boolean;

    /** Whether the user may attach a receipt, which a per diem or GPS expense, or one being scanned, doesn't allow */
    canEditReceipt: boolean;

    /** Gives the expense's thread ID, creating the thread optimistically when the expense has none yet */
    ensureThread: () => string | undefined;
};

function useViolationFixerCardData(transactionID: string, reportID: string): ViolationFixerCardData {
    const [session] = useOnyx(ONYXKEYS.SESSION, {
        selector: (value) => ({accountID: value?.accountID, email: value?.email}),
    });
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
    const [violations] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
    const [expenseReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    // All of the report's actions, since whether the report was forwarded decides which fields the user may still change.
    const [expenseReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
    const iouAction = getIOUActionForTransactionID(Object.values(expenseReportActions ?? {}), transactionID);
    // The thread is the child report of the expense's IOU action. The transaction only records it when it came from a search snapshot.
    const transactionThreadReportID = iouAction?.childReportID ?? transaction?.transactionThreadReportID;
    const [transactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transactionThreadReportID)}`);
    // The hold action on the thread records who placed the hold, which decides who may remove it.
    const holdReportActionID = transaction?.comment?.hold;
    const [holdReportAction] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(transactionThreadReportID)}`, {
        selector: (reportActions) => (holdReportActionID ? reportActions?.[holdReportActionID] : undefined),
    });
    const [hasLoadedThreadActions] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${getNonEmptyStringOnyxID(transactionThreadReportID)}`, {
        selector: (loadingState) => !!loadingState?.hasOnceLoadedReportActions,
    });
    // Offline the actions can't load, so the hold row doesn't wait for them.
    const {isOffline} = useNetwork();
    const isHoldActionLoading = !!holdReportActionID && !holdReportAction && !!transactionThreadReportID && !hasLoadedThreadActions && !isOffline;
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(expenseReport?.policyID)}`);
    const [tagListNames = getEmptyArray<string>()] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(expenseReport?.policyID)}`, {
        selector: (policyTags) => getTagLists(policyTags).map(({name}) => name),
    });

    // Whether the expense report is archived, and the expense rules, decide whether its rate can still be changed.
    const expenseReportNameValuePairsKey = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(reportID)}` as const;
    const [expenseReportNameValuePairs] = useOnyx(expenseReportNameValuePairsKey);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const isChatReportArchived = useReportIsArchived(expenseReport?.chatReportID);
    // A rate from another workspace, kept after the expense moved, is checked against the workspace that has it, as on the full expense.
    const customUnitRateID = isDistanceRequest(transaction) ? transaction?.comment?.customUnit?.customUnitRateID : undefined;
    const distanceRateOriginalPolicy = useDistanceRateOriginalPolicy(customUnitRateID, !!customUnitRateID && !getDistanceRateCustomUnitRate(policy, customUnitRateID));

    const ensureThread = useEnsureViolationFixerThread({transaction, expenseReport, transactionThreadReport, transactionThreadReportID});

    const currentUserEmail = session?.email ?? '';
    const currentUserAccountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const reviewableViolations = getSubmitterReviewableViolations(transaction, violations, expenseReport, policy, session, distanceRateOriginalPolicy);
    // The rules, logins and report actions only decide whether the expense can be held, so they are left out.
    const {canUnholdRequest} = canHoldUnholdReportAction(expenseReport, iouAction, holdReportAction, transaction, policy, currentUserAccountID, undefined, undefined, undefined, []);
    const canMarkAsCash = !!expenseReport && isMarkAsCashActionForTransaction(currentUserEmail, currentUserAccountID, expenseReport, violations ?? [], policy);
    // As on the full expense, every field needs write access to the expense. Its thread may not be loaded yet, and the
    // expense report it belongs to has the same write access.
    const canWrite = !!canUserPerformWriteAction(transactionThreadReport ?? expenseReport, isArchivedReport(expenseReportNameValuePairs));
    // The same check the full expense and the batched edit make for each field, so the card only offers a change that gets saved.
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
    // The same checks as the full expense's rate row, for a workspace expense.
    const canPickDistanceRate = isDistanceRequest(transaction) && isPolicyAccessible(policy, currentUserEmail) && canEditField(CONST.EDIT_REQUEST_FIELD.DISTANCE_RATE);
    // A split's amount, currency and tax stay in step with the other parts of the split, so the batched edit leaves them
    // as they are. A GPS trip's amount comes from the distance it recorded, as on the full expense.
    const isSplitChild = isSplitChildTransaction(transaction);
    const canEditAmount = !isSplitChild && !isGPSDistanceRequest(transaction) && canEditField(CONST.EDIT_REQUEST_FIELD.AMOUNT);
    // A distance expense's tax comes from its rate, so as on the full expense only a tax it may no longer have can be
    // deleted. The deletion is its own update, which a split allows.
    const canDeleteTax = canEditField(CONST.EDIT_REQUEST_FIELD.TAX_RATE);
    const canPickTax = !isDistanceRequest(transaction) && !isSplitChild && canDeleteTax;
    const canEditReceipt = canEditField(CONST.EDIT_REQUEST_FIELD.RECEIPT);

    return {
        transaction,
        expenseReport,
        transactionThreadReport,
        iouAction,
        transactionThreadReportID,
        policy,
        distanceRateOriginalPolicy,
        // Until the hold action loads, the hold row waits for it instead of showing as one the user can't remove.
        fixes: getViolationFixes(reviewableViolations, tagListNames, {
            canRemoveHold: canUnholdRequest || isHoldActionLoading,
            canMarkAsCash,
            canPickDistanceRate,
            canEditAmount,
            canPickTax,
            canDeleteTax,
            canEditCategory: canEditField(CONST.EDIT_REQUEST_FIELD.CATEGORY),
            canEditTag: canEditField(CONST.EDIT_REQUEST_FIELD.TAG),
            canEditDescription: canEditField(CONST.EDIT_REQUEST_FIELD.DESCRIPTION),
            canEditDate: canEditField(CONST.EDIT_REQUEST_FIELD.DATE),
            canEditAttendees: canEditField(CONST.EDIT_REQUEST_FIELD.ATTENDEES),
            canEditReceipt,
        }),
        isHoldActionLoading,
        canEditAmount,
        canPickTax,
        canEditReceipt,
        canEditCurrency: !isSplitChild && canEditField(CONST.EDIT_REQUEST_FIELD.CURRENCY),
        ensureThread,
    };
}

export default useViolationFixerCardData;
export type {ViolationFixerCardData};
