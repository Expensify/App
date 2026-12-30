import ONYXKEYS from '@src/ONYXKEYS';

import {getOneOnOneChatReportID} from '@selectors/OneOnOneChatReportID';

import useOnyxState from './useOnyxState';

/** Returns the reportID of the 1:1 or system chat with exactly these participants. Without a key it reads nothing, so it subscribes to nothing. */
function useOneOnOneChatReportID(participantsChatKey: string | undefined): string | undefined {
    return useOnyxState(
        (state) => (participantsChatKey ? getOneOnOneChatReportID(state[ONYXKEYS.COLLECTION.REPORT], state[ONYXKEYS.SESSION]?.accountID, participantsChatKey) : undefined),
        // The expense can be created from an RHP over Search, whose snapshot may not hold the chat, so read live data to find the real DM on every screen
        {shouldUseLiveData: true},
    );
}

export default useOneOnOneChatReportID;
