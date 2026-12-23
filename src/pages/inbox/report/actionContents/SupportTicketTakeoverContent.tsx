/**
 * System message in a support ticket saying a Support Manager took the ticket over from its rep.
 */
import RenderHTML from '@components/RenderHTML';

import useLocalize from '@hooks/useLocalize';
import {usePersonalDetail} from '@hooks/usePersonalDetails';

import {getOriginalMessage, getSupportTicketTakeoverMessage} from '@libs/ReportActionsUtils';

import ReportActionItemBasicMessage from '@pages/inbox/report/ReportActionItemBasicMessage';

import type CONST from '@src/CONST';
import type {ReportAction} from '@src/types/onyx';

import {Str} from 'expensify-common';
import React from 'react';

type SupportTicketTakeoverContentProps = {
    action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUPPORT_TICKET_TAKEOVER>;
};

function SupportTicketTakeoverContent({action}: SupportTicketTakeoverContentProps) {
    const {translate} = useLocalize();
    const [previousRepDetails] = usePersonalDetail(getOriginalMessage(action)?.previousAssigneeAccountID);

    return (
        <ReportActionItemBasicMessage>
            <RenderHTML html={`<comment><muted-text>${Str.htmlEncode(getSupportTicketTakeoverMessage(translate, previousRepDetails))}</muted-text></comment>`} />
        </ReportActionItemBasicMessage>
    );
}

export default SupportTicketTakeoverContent;
