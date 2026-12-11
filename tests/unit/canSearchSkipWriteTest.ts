import {WRITE_COMMANDS} from '@libs/API/types';
import canSearchSkipWrite from '@libs/canSearchSkipWrite';

import CONST from '@src/CONST';

const CHAT_AND_RECONNECT_WRITES = [WRITE_COMMANDS.READ_NEWEST_ACTION, WRITE_COMMANDS.ADD_COMMENT, WRITE_COMMANDS.ADD_EMOJI_REACTION, WRITE_COMMANDS.RECONNECT_APP];

describe('canSearchSkipWrite', () => {
    it.each(CHAT_AND_RECONNECT_WRITES)('lets an expense search skip %s', (command) => {
        // Given a chat or reconnect write, which adds, removes or edits no expense row
        // When an expense search checks it
        // Then it can skip it
        expect(canSearchSkipWrite(CONST.SEARCH.DATA_TYPES.EXPENSE, command)).toBe(true);
    });

    it.each(CHAT_AND_RECONNECT_WRITES)('never lets a chat search skip %s', (command) => {
        // Given a write that can change chat results
        // When a chat search checks it
        // Then it waits for it, because the chat search shows these messages and reactions
        expect(canSearchSkipWrite(CONST.SEARCH.DATA_TYPES.CHAT, command)).toBe(false);
    });

    it.each([CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, CONST.SEARCH.DATA_TYPES.INVOICE, CONST.SEARCH.DATA_TYPES.TASK, CONST.SEARCH.DATA_TYPES.TRIP])(
        'does not let a %s search skip any write',
        (searchType) => {
            // Given the chat and reconnect writes, which nobody has checked against this type's results (a task is a chat thread)
            // When a search of this type checks them
            // Then it waits for every one
            for (const command of CHAT_AND_RECONNECT_WRITES) {
                expect(canSearchSkipWrite(searchType, command)).toBe(false);
            }
        },
    );

    it.each([WRITE_COMMANDS.ADD_ATTACHMENT, WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT])('does not let an expense search skip %s', (command) => {
        // Given a file added to a chat, which makes the expense of that thread match has:attachment
        // When an expense search checks it
        // Then it waits for it
        expect(canSearchSkipWrite(CONST.SEARCH.DATA_TYPES.EXPENSE, command)).toBe(false);
    });

    it('does not let an expense search skip an expense write or a command it does not list', () => {
        // Given an expense write and a command added to the app later
        // When an expense search checks them
        // Then it waits for both, so a new command never gets skipped by default
        expect(canSearchSkipWrite(CONST.SEARCH.DATA_TYPES.EXPENSE, WRITE_COMMANDS.REQUEST_MONEY)).toBe(false);
        expect(canSearchSkipWrite(CONST.SEARCH.DATA_TYPES.EXPENSE, 'SomeFutureCommand')).toBe(false);
    });
});
