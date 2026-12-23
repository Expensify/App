/** Bill intake records creation and submission under the vendor or receiver rather than the person who created the bill. */
import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {PersonalDetails, Report, ReportAction, ReportActions} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {isBillReport} from './BillUtils';
import {temporaryGetDisplayNameOrDefault} from './PersonalDetailsUtils';
import {getOriginalMessage} from './ReportActionMessageUtils';
import {isActionOfType} from './ReportActionTypeGuards';

type BillPayParticipants = {isInvoice: boolean; senderAccountID: number | undefined; receiverAccountID: number | undefined};

type BillPayHistoryParticipant = {isCreatedAction: boolean; senderLogin: string | undefined; receiverLogin: string | undefined; receiverAccountID: number | undefined};

function isBillPayReport(report: OnyxEntry<Report>, isInvoiceLinkedToBill: boolean): boolean {
    return isBillReport(report) || (report?.type === CONST.REPORT.TYPE.INVOICE && isInvoiceLinkedToBill);
}

function isBillPayHistoryActionType(action: OnyxEntry<ReportAction>): boolean {
    return (
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.CREATED) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.SUBMITTED) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED)
    );
}

function isBillPayHistoryAction(action: OnyxEntry<ReportAction>, report: OnyxEntry<Report>, isInvoiceLinkedToBill: boolean): boolean {
    return isBillPayHistoryActionType(action) && isBillPayReport(report, isInvoiceLinkedToBill);
}

// The bill's history is credited to its processor, or to Concierge for email intake, which names none. Neither is known until the creation action loads.
function getBillPayHistoryActorAccountID(reportActions: OnyxEntry<ReportActions>): number | undefined {
    const createdAction = Object.values(reportActions ?? {}).find((action) => isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.CREATED));
    return createdAction ? getOriginalMessage(createdAction)?.processor || CONST.ACCOUNT_ID.CONCIERGE : undefined;
}

// Bill Pay history replaces the stored creation and submission actors.
// Keep separate actor headers for these actions and the actions immediately before and after them.
function shouldKeepBillPayActorHeader(action: OnyxEntry<ReportAction>, previousAction: OnyxEntry<ReportAction>, report: OnyxEntry<Report>, isInvoiceLinkedToBill: boolean): boolean {
    return isBillPayHistoryAction(action, report, isInvoiceLinkedToBill) || isBillPayHistoryAction(previousAction, report, isInvoiceLinkedToBill);
}

// A Bill Pay history row names the sender on creation and the receiver on submission.
function getBillPayHistoryParticipantAccountID(participants: BillPayParticipants | undefined, historyParticipant: BillPayHistoryParticipant | undefined): number | undefined {
    return historyParticipant?.isCreatedAction ? participants?.senderAccountID : (historyParticipant?.receiverAccountID ?? participants?.receiverAccountID);
}

// The API can omit names and logins from personal details for the other company. The submission already includes both emails.
function getBillPayHistoryParticipantName(
    personalDetails: PersonalDetails | null | undefined,
    historyParticipant: BillPayHistoryParticipant | undefined,
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
): string {
    return temporaryGetDisplayNameOrDefault({
        passedPersonalDetails: personalDetails,
        defaultValue: formatPhoneNumber((historyParticipant?.isCreatedAction ? historyParticipant?.senderLogin : historyParticipant?.receiverLogin) ?? ''),
        translate,
        formatPhoneNumber,
    });
}

function getBillPayHistoryMessage(translate: LocalizedTranslate, isInvoice: boolean, isCreatedAction: boolean, participant: string): string {
    if (isCreatedAction) {
        return isInvoice ? translate('billPay.invoiceCreated', {sender: participant}) : translate('billPay.billCreated', {sender: participant});
    }
    return isInvoice ? translate('billPay.invoiceSubmitted', {receiver: participant}) : translate('billPay.billSubmitted', {receiver: participant});
}

export {
    getBillPayHistoryActorAccountID,
    getBillPayHistoryMessage,
    getBillPayHistoryParticipantAccountID,
    getBillPayHistoryParticipantName,
    isBillPayHistoryAction,
    isBillPayHistoryActionType,
    isBillPayReport,
    shouldKeepBillPayActorHeader,
};
export type {BillPayParticipants};
