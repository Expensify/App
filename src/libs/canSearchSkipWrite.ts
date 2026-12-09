import CONST from '@src/CONST';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';

import {WRITE_COMMANDS} from './API/types';

// Chat activity and reconnecting. None of them adds, removes or edits a row in any search except a chat search.
// Attachments are left out, because a file in an expense's thread makes that expense match has:attachment.
const WRITES_OUTSIDE_NON_CHAT_RESULTS = new Set<string>([WRITE_COMMANDS.READ_NEWEST_ACTION, WRITE_COMMANDS.ADD_COMMENT, WRITE_COMMANDS.ADD_EMOJI_REACTION, WRITE_COMMANDS.RECONNECT_APP]);

/** Whether a Search of this type could be sent while this write is still queued, because the write cannot change its results. */
function canSearchSkipWrite(searchType: SearchDataTypes, command: string): boolean {
    if (searchType === CONST.SEARCH.DATA_TYPES.CHAT) {
        return false;
    }
    return WRITES_OUTSIDE_NON_CHAT_RESULTS.has(command);
}

export default canSearchSkipWrite;
