/** Inbox previews, thread titles and Copy message show the same text as the Bill Pay history row. */
import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import {billPayParticipantsSelector} from '@src/selectors/Report';
import {getBillPayHistoryParticipantSelector} from '@src/selectors/ReportAction';
import type {PersonalDetailsList, Report, ReportAction, ReportActions} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';

import {getBillPayHistoryMessage, getBillPayHistoryParticipantAccountID, getBillPayHistoryParticipantName} from './BillPayReportActionUtils';

function getBillPayHistoryParticipant(report: OnyxEntry<Report>, action: OnyxEntry<ReportAction>, reportActions: OnyxEntry<ReportActions>) {
    const participants = billPayParticipantsSelector(report);
    const historyParticipant = getBillPayHistoryParticipantSelector(reportActions, action);
    return {participants, historyParticipant, accountID: getBillPayHistoryParticipantAccountID(participants, historyParticipant)};
}

type BillPayHistoryParticipantInfo = ReturnType<typeof getBillPayHistoryParticipant>;

function getBillPayHistoryText(
    {participants, historyParticipant, accountID}: BillPayHistoryParticipantInfo,
    personalDetailsList: OnyxEntry<PersonalDetailsList>,
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
): string {
    const name = getBillPayHistoryParticipantName(accountID ? personalDetailsList?.[accountID] : undefined, historyParticipant, translate, formatPhoneNumber);
    // Display names arrive HTML encoded, and every surface shows this as plain text.
    return Str.htmlDecode(getBillPayHistoryMessage(translate, participants.isInvoice, historyParticipant.isCreatedAction, name));
}

export default getBillPayHistoryText;
export {getBillPayHistoryParticipant};
export type {BillPayHistoryParticipantInfo};
