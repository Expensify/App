/**
 * Lets a flight booking card answer Concierge with a normal comment, under the rules that keep a booking safe:
 * only the newest message in the chat can reply, never while offline, and only once.
 */
import {addComment} from '@libs/actions/Report';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import {useState} from 'react';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDelegateAccountID from './useDelegateAccountID';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

type FlightBookingReply = {
    /** Whether the card's buttons can send a reply right now */
    canReply: boolean;

    /** Posts the text as the traveler's reply to Concierge, unless the card can no longer reply */
    sendReply: (text: string) => void;
};

/**
 * @param action - the Concierge comment that carries the card
 * @param reportID - the report the comment is shown in
 * @param originalReportID - the report that owns the comment, when it is shown somewhere else
 */
function useFlightBookingReply(action: ReportAction, reportID: string | undefined, originalReportID: string | undefined): FlightBookingReply {
    const {isOffline} = useNetwork();
    const personalDetail = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [originalReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(originalReportID)}`);
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`);
    const actionOwnerReport = originalReport ?? report;

    // A press disables the buttons at once, so a double tap can't send a second reply before the first one shows in the chat
    const [hasReplied, setHasReplied] = useState(false);

    // Concierge acts on the reply to its newest message, so an older card would answer a question it no longer asks.
    // Sending a comment moves lastVisibleActionCreated to it right away, which also makes the card read-only after a reply.
    const isNewestMessage = !!actionOwnerReport && actionOwnerReport.lastVisibleActionCreated === action.created;

    // Offline, the reply would wait in the queue, and a queued "yes" could book a flight long after its price changed
    const canReply = isNewestMessage && !isOffline && !hasReplied;

    const sendReply = (text: string) => {
        if (!canReply || !actionOwnerReport) {
            return;
        }
        setHasReplied(true);
        addComment({
            report: actionOwnerReport,
            notifyReportID: reportID ?? actionOwnerReport.reportID,
            ancestors: [],
            text,
            timezoneParam: personalDetail.timezone ?? CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID: personalDetail.accountID,
            delegateAccountID,
            conciergeReportID,
        });
    };

    return {canReply, sendReply};
}

export default useFlightBookingReply;
export type {FlightBookingReply};
