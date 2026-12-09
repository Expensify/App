import CONST from '@src/CONST';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';

import type {WriteCommand} from './API/types';

import {WRITE_COMMANDS} from './API/types';

// None of them changes on the server what an expense search returns.
// Attachments are left out, because a file in an expense's thread makes that expense match has:attachment.
const EXPENSE_SEARCH_SKIPPABLE_WRITES: ReadonlySet<string> = new Set<WriteCommand>([
    WRITE_COMMANDS.READ_NEWEST_ACTION,
    WRITE_COMMANDS.ADD_COMMENT,
    WRITE_COMMANDS.ADD_EMOJI_REACTION,
    WRITE_COMMANDS.RECONNECT_APP,
]);

/** Whether a Search of this type can be sent while this write is still queued */
function canSearchSkipWrite(searchType: SearchDataTypes, command: string): boolean {
    if (searchType !== CONST.SEARCH.DATA_TYPES.EXPENSE) {
        return false;
    }
    return EXPENSE_SEARCH_SKIPPABLE_WRITES.has(command);
}

export default canSearchSkipWrite;
