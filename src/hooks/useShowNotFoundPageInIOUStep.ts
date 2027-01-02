import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {canEditFieldOfMoneyRequest, canEditMoneyRequest, getReportNameValuePairsCollection} from '@libs/ReportUtils';
import type {EditRequestField} from '@libs/ReportUtils';
import {areRequiredFieldsEmpty} from '@libs/TransactionUtils';

import type {IOUAction, IOUType} from '@src/CONST';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxInputOrEntry, Report, ReportAction, ReportActions, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import useOnyx from './useOnyx';

/**
 * Shows not found page when:
 * - Split bill: User is not the original actor OR transaction is incomplete
 * - Split expense: Transaction doesn't exist
 * - Money request: Action is not a money request OR user cannot edit it. A step that names the field it edits also opens when the user may edit that field,
 *   as a card admin may move an unreported card expense that only its cardholder may edit.
 */

const useShowNotFoundPageInIOUStep = (
    action: IOUAction,
    iouType: IOUType,
    reportActionID: string | undefined,
    report: OnyxInputOrEntry<Report>,
    transaction: OnyxEntry<Transaction>,
    fieldToEdit?: EditRequestField,
) => {
    const isEditing = action === CONST.IOU.ACTION.EDIT;
    const isSplitBill = iouType === CONST.IOU.TYPE.SPLIT;
    const isSplitExpense = iouType === CONST.IOU.TYPE.SPLIT_EXPENSE;

    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
    const [iouReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transaction?.reportID)}`);
    const [iouReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(transaction?.reportID)}`);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const [iouReportNameValuePairs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(transaction?.reportID)}`, {
        selector: (nameValuePairs) => getReportNameValuePairsCollection(transaction?.reportID, nameValuePairs),
    });

    let actionsReportID;
    if (isEditing) {
        actionsReportID = iouType === CONST.IOU.TYPE.SPLIT ? report?.reportID : report?.parentReportID;
    }
    const reportActionsReportID = actionsReportID;

    const [reportAction] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportActionsReportID}`, {
        selector: (reportActions: OnyxEntry<ReportActions>): OnyxEntry<ReportAction> => {
            return reportActions?.[`${report?.parentReportActionID || reportActionID}`];
        },
    });

    let shouldShowNotFoundPage = false;
    const canEditSplitBill = isSplitBill && reportAction && session?.accountID === reportAction.actorAccountID && areRequiredFieldsEmpty(transaction, iouReport);
    const canEditSplitExpense = isSplitExpense && !!transaction;

    if (isEditing) {
        if (isSplitBill) {
            shouldShowNotFoundPage = !canEditSplitBill;
        } else if (isSplitExpense) {
            shouldShowNotFoundPage = !canEditSplitExpense;
        } else {
            shouldShowNotFoundPage =
                !isMoneyRequestAction(reportAction) ||
                !(
                    canEditMoneyRequest(reportAction, transaction, rules, false, iouReport, policy, iouReportActions, false, iouReportNameValuePairs, cardList) ||
                    (!!fieldToEdit &&
                        canEditFieldOfMoneyRequest({
                            rules,
                            reportAction,
                            fieldToEdit,
                            transaction,
                            report: iouReport,
                            policy,
                            reportNameValuePairs: iouReportNameValuePairs,
                            reportActions: iouReportActions,
                            cardList,
                        }))
                );
        }
    }

    return shouldShowNotFoundPage;
};

export default useShowNotFoundPageInIOUStep;
