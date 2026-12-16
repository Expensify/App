/** The conversations the Concierge page lists, from what the device already has, most recent activity first. */
import type {ConciergeConversation} from '@libs/ConciergeConversationUtils';
import {getConciergeDMConversations, getConciergeThreadConversations, sortConciergeConversations} from '@libs/ConciergeConversationUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import ONYXKEYS from '@src/ONYXKEYS';

import useOnyx from './useOnyx';

function useConciergeConversations(): ConciergeConversation[] {
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeThreads] = useOnyx(ONYXKEYS.DERIVED.RAM_ONLY_CONCIERGE_THREADS);
    const [conciergeReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(conciergeReportID)}`);

    const {messageConversations, emptyThreadMessageTimes, deletedThreadReportIDs} = getConciergeDMConversations(conciergeReportActions);
    // Opening a Concierge message creates its thread, so a thread without replies keeps the message's place in the list
    const threadConversations = getConciergeThreadConversations(conciergeThreads)
        .filter((conversation) => !deletedThreadReportIDs.has(conversation.reportID))
        .map((conversation) => {
            const messageTime = emptyThreadMessageTimes[conversation.reportID];
            return messageTime ? {...conversation, lastActivity: messageTime} : conversation;
        });

    return sortConciergeConversations([...threadConversations, ...messageConversations]);
}

export default useConciergeConversations;
