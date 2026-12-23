/**
 * Reads what one violation fixer card shows: what every to-do card shows about the expense, and the fixes its
 * violations call for. The expense's own data is read by member key, so writes to other reports don't re-render the
 * card.
 */
import useNetwork from '@hooks/useNetwork';
import useOnyxState from '@hooks/useOnyxState';

import {getTagLists} from '@libs/PolicyUtils';
import {isMarkAsCashActionForTransaction} from '@libs/ReportPrimaryActionUtils';
import {canHoldUnholdReportAction} from '@libs/ReportUtils';

import {getSubmitterReviewableViolations} from '@pages/home/ForYouSection/useReviewFlaggedExpenses';
import type {TodoCardData} from '@pages/TodoStack/useTodoCardData';
import useTodoCardData from '@pages/TodoStack/useTodoCardData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {hasOnceLoadedReportActionsSelector} from '@selectors/ReportMetaData';

import type {ViolationFix} from './getViolationFixes';

import getViolationFixes from './getViolationFixes';

type ViolationFixerCardData = TodoCardData & {
    fixes: ViolationFix[];
};

function useViolationFixerCardData(transactionID: string, reportID: string): ViolationFixerCardData {
    const cardData = useTodoCardData(transactionID, reportID);
    const {transaction, expenseReport, iouAction, isIOUActionLoading, transactionThreadReportID, policy, canEditField} = cardData;
    // Offline the actions can't load, so the hold row doesn't wait for them.
    const {isOffline} = useNetwork();
    const canEditCategory = canEditField(CONST.EDIT_REQUEST_FIELD.CATEGORY);
    const canEditTag = canEditField(CONST.EDIT_REQUEST_FIELD.TAG);

    // The rest of what the fixes need is read only to work them out, so the card re-renders only when its fixes change.
    const fixes = useOnyxState((state) => {
        const session = state[ONYXKEYS.SESSION];
        const currentUserEmail = session?.email ?? '';
        const currentUserAccountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
        const violations = state[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`];

        // The hold action on the thread records who placed the hold, which decides who may remove it. Only an expense on
        // hold reads its thread's actions, so comments on any other expense don't run this again.
        const holdReportActionID = transaction?.comment?.hold;
        let holdReportAction: OnyxEntry<ReportAction>;
        let isHoldActionLoading = false;
        if (holdReportActionID && transactionThreadReportID) {
            holdReportAction = state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`]?.[holdReportActionID];
            const hasLoadedThreadActions = hasOnceLoadedReportActionsSelector(state[`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${transactionThreadReportID}`]);
            isHoldActionLoading = !holdReportAction && !hasLoadedThreadActions && !isOffline;
        }

        const tagListNames = expenseReport?.policyID ? getTagLists(state[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${expenseReport.policyID}`]).map(({name}) => name) : [];
        const reviewableViolations = getSubmitterReviewableViolations(transaction, violations, expenseReport, policy, session);
        // The rules, logins and report actions only decide whether the expense can be held, so they are left out.
        const {canUnholdRequest} = canHoldUnholdReportAction(expenseReport, iouAction, holdReportAction, transaction, policy, currentUserAccountID, undefined, undefined, undefined, []);
        const canMarkAsCash = !!expenseReport && isMarkAsCashActionForTransaction(currentUserEmail, currentUserAccountID, expenseReport, violations ?? [], policy);

        // Until the hold action and the IOU action load, the hold row waits for them instead of showing as one the user can't remove.
        return getViolationFixes(reviewableViolations, tagListNames, {
            canRemoveHold: canUnholdRequest || isHoldActionLoading || isIOUActionLoading,
            canMarkAsCash,
            canEditCategory,
            canEditTag,
        });
    });

    return {...cardData, fixes};
}

export default useViolationFixerCardData;
export type {ViolationFixerCardData};
