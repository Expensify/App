import useOnyx from '@hooks/useOnyx';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getChatReportFromMoneyRequestReport, getParticipantsChatKey} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';

import type {OnyxEntry} from 'react-native-onyx';

/**
 * Reads the report actions of the chats a new expense can be added to, so the money request builder finds the report preview
 * there. The builder picks the chat at submit time: the chat of `report` when it belongs to the participant, otherwise the
 * participant's workspace chat or their 1:1 chat (the one getChatByParticipants finds). That's why the actions of both are read.
 * The participant's chat ID is returned too, because the 1:1 chat comes from an index that can pick another DM with the same
 * participants, and the builder only uses those actions when it adds the expense to that same chat.
 */
function useSubmissionChatReportActions(report: OnyxEntry<Report>, participant: Participant | undefined, currentUserAccountID: number) {
    // Same lookup the builders use for `parentChatReport`, so both read the same chat
    const parentChatReportID = getChatReportFromMoneyRequestReport(report)?.reportID;
    const [participantOneOnOneChatReportID] = useOnyx(ONYXKEYS.DERIVED.ONE_ON_ONE_CHAT_REPORT_IDS, {
        selector: (chatReportIDs) =>
            participant && !participant.isPolicyExpenseChat
                ? chatReportIDs?.reportIDs?.[getParticipantsChatKey([participant.accountID ?? CONST.DEFAULT_NUMBER_ID, currentUserAccountID])]
                : undefined,
    });
    const participantChatReportID = participant?.isPolicyExpenseChat ? participant.reportID : participantOneOnOneChatReportID;
    const [parentChatReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(parentChatReportID)}`);
    const [participantChatReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(participantChatReportID)}`);

    return {parentChatReportActions, participantChatReportActions, participantChatReportID};
}

export default useSubmissionChatReportActions;
