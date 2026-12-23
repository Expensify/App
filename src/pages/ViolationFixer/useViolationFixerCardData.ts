/**
 * Reads what one violation fixer card shows: what every to-do card shows about the expense, and the fixes its
 * violations call for. The expense's own data is read by member key, so writes to other reports don't re-render the
 * card. A distance rate missing from the expense's workspace is looked up across all workspaces.
 */
import useDistanceRateOriginalPolicy from '@hooks/useDistanceRateOriginalPolicy';
import useNetwork from '@hooks/useNetwork';
import useOnyxState from '@hooks/useOnyxState';

import {getDistanceRateCustomUnitRate, getTagLists, isPolicyAccessible} from '@libs/PolicyUtils';
import {isMarkAsCashActionForTransaction} from '@libs/ReportPrimaryActionUtils';
import {canHoldUnholdReportAction} from '@libs/ReportUtils';
import {isDistanceRequest, isGPSDistanceRequest, isSplitChildTransaction} from '@libs/TransactionUtils';

import {getSubmitterReviewableViolations} from '@pages/home/ForYouSection/useReviewFlaggedExpenses';
import type {TodoCardData} from '@pages/TodoStack/useTodoCardData';
import useTodoCardData from '@pages/TodoStack/useTodoCardData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {hasOnceLoadedReportActionsSelector} from '@selectors/ReportMetaData';

import type {ViolationFix} from './getViolationFixes';

import getViolationFixes from './getViolationFixes';

type ViolationFixerCardData = TodoCardData & {
    /** The workspace that has the expense's distance rate, when the expense moved away from it and kept the rate */
    distanceRateOriginalPolicy: OnyxEntry<Policy>;

    fixes: ViolationFix[];

    /** Whether the hold action or the IOU action, which decide who may remove the hold, are still loading */
    isHoldActionLoading: boolean;

    /** Whether the user may change the amount, which a managed card, distance or split expense doesn't allow */
    canEditAmount: boolean;

    canEditCurrency: boolean;

    /** Whether the user may pick a tax rate, which a distance or split expense doesn't allow */
    canPickTax: boolean;

    /** Whether the user may attach a receipt, which a per diem or GPS expense, or one being scanned, doesn't allow */
    canEditReceipt: boolean;
};

function useViolationFixerCardData(transactionID: string, reportID: string): ViolationFixerCardData {
    const cardData = useTodoCardData(transactionID, reportID);
    const {transaction, expenseReport, iouAction, isIOUActionLoading, transactionThreadReportID, policy, canEditField} = cardData;
    // Offline the actions can't load, so the hold row doesn't wait for them.
    const {isOffline} = useNetwork();
    // A rate from another workspace, kept after the expense moved, is checked against the workspace that has it, as on the full expense.
    const customUnitRateID = isDistanceRequest(transaction) ? transaction?.comment?.customUnit?.customUnitRateID : undefined;
    const distanceRateOriginalPolicy = useDistanceRateOriginalPolicy(customUnitRateID, !!customUnitRateID && !getDistanceRateCustomUnitRate(policy, customUnitRateID));
    const canEditCategory = canEditField(CONST.EDIT_REQUEST_FIELD.CATEGORY);
    const canEditTag = canEditField(CONST.EDIT_REQUEST_FIELD.TAG);
    const canEditDistanceRate = canEditField(CONST.EDIT_REQUEST_FIELD.DISTANCE_RATE);
    const canEditDescription = canEditField(CONST.EDIT_REQUEST_FIELD.DESCRIPTION);
    const canEditDate = canEditField(CONST.EDIT_REQUEST_FIELD.DATE);
    const canEditAttendees = canEditField(CONST.EDIT_REQUEST_FIELD.ATTENDEES);
    // A split's amount, currency and tax stay in step with the other parts of the split, so the batched edit leaves them
    // as they are. A GPS trip's amount comes from the distance it recorded, as on the full expense.
    const isSplitChild = isSplitChildTransaction(transaction);
    const canEditAmount = !isSplitChild && !isGPSDistanceRequest(transaction) && canEditField(CONST.EDIT_REQUEST_FIELD.AMOUNT);
    // A distance expense's tax comes from its rate, so as on the full expense only a tax it may no longer have can be
    // deleted. The deletion is its own update, which a split allows.
    const canDeleteTax = canEditField(CONST.EDIT_REQUEST_FIELD.TAX_RATE);
    const canPickTax = !isDistanceRequest(transaction) && !isSplitChild && canDeleteTax;
    const canEditReceipt = canEditField(CONST.EDIT_REQUEST_FIELD.RECEIPT);

    // The rest of what the fixes need is read only to work them out, so the card re-renders only when its fixes change.
    const {fixes, isHoldActionLoading} = useOnyxState((state) => {
        const session = state[ONYXKEYS.SESSION];
        const currentUserEmail = session?.email ?? '';
        const currentUserAccountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
        const violations = state[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`];

        // The hold action on the thread records who placed the hold, which decides who may remove it. Only an expense on
        // hold reads its thread's actions, so comments on any other expense don't run this again.
        const holdReportActionID = transaction?.comment?.hold;
        let holdReportAction: OnyxEntry<ReportAction>;
        let isHoldReportActionLoading = false;
        if (holdReportActionID && transactionThreadReportID) {
            holdReportAction = state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`]?.[holdReportActionID];
            const hasLoadedThreadActions = hasOnceLoadedReportActionsSelector(state[`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${transactionThreadReportID}`]);
            isHoldReportActionLoading = !holdReportAction && !hasLoadedThreadActions && !isOffline;
        }

        const tagListNames = expenseReport?.policyID ? getTagLists(state[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${expenseReport.policyID}`]).map(({name}) => name) : [];
        const reviewableViolations = getSubmitterReviewableViolations(transaction, violations, expenseReport, policy, session, distanceRateOriginalPolicy);
        // The rules, logins and report actions only decide whether the expense can be held, so they are left out.
        const {canUnholdRequest} = canHoldUnholdReportAction(expenseReport, iouAction, holdReportAction, transaction, policy, currentUserAccountID, undefined, undefined, undefined, []);
        const canMarkAsCash = !!expenseReport && isMarkAsCashActionForTransaction(currentUserEmail, currentUserAccountID, expenseReport, violations ?? [], policy);
        // The same checks as the full expense's rate row, for a workspace expense.
        const canPickDistanceRate = isDistanceRequest(transaction) && isPolicyAccessible(policy, currentUserEmail) && canEditDistanceRate;
        const isLoading = isHoldReportActionLoading || isIOUActionLoading;

        return {
            // Until the hold action and the IOU action load, the hold row waits for them instead of showing as one the user can't remove.
            fixes: getViolationFixes(reviewableViolations, tagListNames, {
                canRemoveHold: canUnholdRequest || isLoading,
                canMarkAsCash,
                canPickDistanceRate,
                canEditAmount,
                canPickTax,
                canDeleteTax,
                canEditCategory,
                canEditTag,
                canEditDescription,
                canEditDate,
                canEditAttendees,
                canEditReceipt,
            }),
            isHoldActionLoading: isLoading,
        };
    });

    return {
        ...cardData,
        distanceRateOriginalPolicy,
        fixes,
        isHoldActionLoading,
        canEditAmount,
        canPickTax,
        canEditReceipt,
        canEditCurrency: !isSplitChild && canEditField(CONST.EDIT_REQUEST_FIELD.CURRENCY),
    };
}

export default useViolationFixerCardData;
export type {ViolationFixerCardData};
