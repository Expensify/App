/**
 * Personal details of the rep a Support Manager took a support ticket over from, so a takeover can name them.
 */
import {getOriginalMessage, isActionOfType} from '@libs/ReportActionsUtils';

import CONST from '@src/CONST';
import type {PersonalDetails, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {usePersonalDetail} from './usePersonalDetails';

/** Returns nothing for any other action, so a message row reads no extra personal details unless it shows a takeover */
function useSupportTicketTakeoverPreviousRep(action: OnyxEntry<ReportAction>): OnyxEntry<PersonalDetails> {
    const previousRepAccountID = isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.SUPPORT_TICKET_TAKEOVER) ? getOriginalMessage(action)?.previousAssigneeAccountID : undefined;
    const [previousRepDetails] = usePersonalDetail(previousRepAccountID);
    return previousRepDetails;
}

export default useSupportTicketTakeoverPreviousRep;
