import type {WisePaymentAmounts} from '@components/WisePaymentSummary/types';

import {getOriginalMessage, isActionOfType} from '@libs/ReportActionsUtils';

import CONST from '@src/CONST';
import type {OnyxInputOrEntry, ReportAction, ReportActions} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

/** The final amounts of a Wise payment, which the backend adds to the pay action once Wise creates the transfer */
function getPaidWisePaymentAmounts(reportAction: OnyxInputOrEntry<ReportAction>): WisePaymentAmounts | undefined {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.IOU)) {
        return undefined;
    }
    const originalMessage = getOriginalMessage(reportAction);
    if (originalMessage?.type !== CONST.IOU.REPORT_ACTION_TYPE.PAY) {
        return undefined;
    }
    const {fee, rate, debitedAmount, creditedAmount, currency, creditedCurrency, tax, isFloatingRate} = originalMessage;
    if (fee === undefined || rate === undefined || debitedAmount === undefined || creditedAmount === undefined || !currency || !creditedCurrency) {
        return undefined;
    }
    return {fee, rate, debitedAmount, creditedAmount, currency, paymentCurrency: creditedCurrency, tax, isFloatingRate};
}

function getLatestMatchingAction<TAction extends ReportAction>(
    reportActions: OnyxEntry<ReportActions>,
    isMatch: (reportAction: ReportAction) => reportAction is TAction,
): TAction | undefined {
    return Object.values(reportActions ?? {})
        .filter(isMatch)
        .reduce<TAction | undefined>((latest, reportAction) => (!latest || reportAction.created > latest.created ? reportAction : latest), undefined);
}

/** The report's latest Wise payment action, so a report paid again after a cancel shows the payment that stands */
function getLatestPaidWiseAction(reportActions: OnyxEntry<ReportActions>): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> | undefined {
    return getLatestMatchingAction(
        reportActions,
        (reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> =>
            isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.IOU) && !!getPaidWisePaymentAmounts(reportAction),
    );
}

function getLatestPaidWisePaymentAmounts(reportActions: OnyxEntry<ReportActions>): WisePaymentAmounts | undefined {
    return getPaidWisePaymentAmounts(getLatestPaidWiseAction(reportActions));
}

/** Only the latest payment counts, because the receipt of a canceled transfer is not the payment that stands */
function isLatestWiseReceiptAvailable(reportActions: OnyxEntry<ReportActions>): boolean {
    return !!getOriginalMessage(getLatestPaidWiseAction(reportActions))?.isWiseReceiptAvailable;
}

/** Whoever paid the report through Wise, who may download the receipt of the transfer they sent */
function getLatestWisePayerAccountID(reportActions: OnyxEntry<ReportActions>): number | undefined {
    return getLatestPaidWiseAction(reportActions)?.actorAccountID;
}

/** The workspace whose admins and payments admins may download the latest Wise payment's receipt */
function getLatestWisePaymentPolicyID(reportActions: OnyxEntry<ReportActions>): string | undefined {
    return getOriginalMessage(getLatestPaidWiseAction(reportActions))?.paymentPolicyID;
}

/** Wise's transfer state of the report's latest payment when it went through the Wise sandbox, and undefined for any other payment */
function getLatestWiseSandboxTransferState(reportActions: OnyxEntry<ReportActions>): string | undefined {
    const originalMessage = getOriginalMessage(getLatestPaidWiseAction(reportActions));
    if (!originalMessage?.isWiseSandbox) {
        return undefined;
    }
    return originalMessage.wiseTransferState ?? CONST.WISE.TRANSFER_STATE.INCOMING_PAYMENT_WAITING;
}

/** Whether the failed deposit of the report's latest payment already says why the bank returned it */
function isLatestWiseDepositFailureReasonKnown(reportActions: OnyxEntry<ReportActions>): boolean {
    const entryID = getOriginalMessage(getLatestPaidWiseAction(reportActions))?.entryID;
    const failedDeposit = getLatestMatchingAction(
        reportActions,
        (reportAction): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEPOSIT_FAILED> =>
            isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEPOSIT_FAILED) && !!entryID && getOriginalMessage(reportAction)?.entryID === entryID,
    );
    return !!getOriginalMessage(failedDeposit)?.reason;
}

export default getPaidWisePaymentAmounts;
export {
    getLatestPaidWisePaymentAmounts,
    getLatestWisePayerAccountID,
    getLatestWisePaymentPolicyID,
    getLatestWiseSandboxTransferState,
    isLatestWiseDepositFailureReasonKnown,
    isLatestWiseReceiptAvailable,
};
