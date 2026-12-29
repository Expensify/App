import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getReportOwnerAccountIDAsAttendee, getReportOwnerAsAttendee} from '@libs/TransactionUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxInputOrEntry, Transaction} from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';

import {getReportOwnerAccountID} from '@selectors/Report';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useNonPersonalAndWorkspaceCardList from './useNonPersonalAndWorkspaceCardList';
import useOnyx from './useOnyx';
import {usePersonalDetail} from './usePersonalDetails';

function useReportOwnerAsAttendee(transaction: OnyxInputOrEntry<Transaction>): Attendee | undefined {
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    // Subscribed rather than read once, so an expense moved to a report that is still being written, like one just
    // created from the report picker, picks up the owner as soon as the report lands.
    const reportID = getNonEmptyStringOnyxID(transaction?.reportID);
    const [reportOwnerAccountID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {selector: getReportOwnerAccountID});
    const [draftReportOwnerAccountID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${reportID}`, {selector: getReportOwnerAccountID});
    // Include workspace cards so admins viewing members' unreported card expenses get the card holder, not themselves
    const cardID = transaction?.cardID;
    const cardHolderAccountID = useNonPersonalAndWorkspaceCardList((cards) => (cardID ? cards[cardID]?.accountID : undefined));
    const reportOwnerAccountIDAsAttendee = getReportOwnerAccountIDAsAttendee(
        transaction,
        currentUserPersonalDetails.accountID,
        reportOwnerAccountID ?? draftReportOwnerAccountID,
        cardHolderAccountID,
    );
    const [reportOwnerAsAttendee] = usePersonalDetail(reportOwnerAccountIDAsAttendee, getReportOwnerAsAttendee);
    return reportOwnerAsAttendee;
}

export default useReportOwnerAsAttendee;
