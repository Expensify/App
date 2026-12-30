/** Bills and their invoices name the vendor and receiver rather than describing an expense report submission. */
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';

import {getBillPayHistoryMessage, getBillPayHistoryParticipantAccountID, getBillPayHistoryParticipantName} from '@libs/BillPayReportActionUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import ReportActionItemBasicMessage from '@pages/inbox/report/ReportActionItemBasicMessage';

import ONYXKEYS from '@src/ONYXKEYS';
import {billPayParticipantsSelector} from '@src/selectors/Report';
import {getBillPayHistoryParticipantSelector} from '@src/selectors/ReportAction';
import type {PersonalDetails} from '@src/types/onyx';

import React from 'react';

type BillPayHistoryContentProps = {
    reportID: string | undefined;
    reportActionID: string;
};

function BillPayHistoryContent({reportID, reportActionID}: BillPayHistoryContentProps) {
    const {translate, formatPhoneNumber} = useLocalize();
    const [participants] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`, {selector: billPayParticipantsSelector});
    const [historyParticipant] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(reportID)}`, {
        selector: (reportActions) => getBillPayHistoryParticipantSelector(reportActions, reportActions?.[reportActionID]),
    });

    const participantNameSelector = (personalDetails: PersonalDetails | undefined) => getBillPayHistoryParticipantName(personalDetails, historyParticipant, translate, formatPhoneNumber);
    const [participant = ''] = usePersonalDetail(getBillPayHistoryParticipantAccountID(participants, historyParticipant), participantNameSelector);

    return <ReportActionItemBasicMessage message={getBillPayHistoryMessage(translate, !!participants?.isInvoice, !!historyParticipant?.isCreatedAction, participant)} />;
}

export default BillPayHistoryContent;
