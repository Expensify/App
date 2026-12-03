import {WRITE_COMMANDS} from '@libs/API/types';
import canSearchSkipWrite from '@libs/canSearchSkipWrite';

import CONST from '@src/CONST';

describe('canSearchSkipWrite', () => {
    it.each([WRITE_COMMANDS.READ_NEWEST_ACTION, WRITE_COMMANDS.ADD_COMMENT, WRITE_COMMANDS.RECONNECT_APP])('lets an expense search skip %s', (command) => {
        // Given a chat or reconnect write, which never adds, removes or edits an expense row
        // When an expense search checks whether it has to wait for it
        // Then it does not
        expect(canSearchSkipWrite(CONST.SEARCH.DATA_TYPES.EXPENSE, command)).toBe(true);
    });

    it.each([WRITE_COMMANDS.TRACK_EXPENSE, WRITE_COMMANDS.REQUEST_MONEY, WRITE_COMMANDS.OPEN_APP, WRITE_COMMANDS.APPROVE_MONEY_REQUEST, WRITE_COMMANDS.OPEN_REPORT])(
        'makes an expense search wait for %s',
        (command) => {
            // Given a write that can change rows (OpenReport can create onboarding tasks or an expense thread), or OpenApp, which brings the data the query is built from
            // When an expense search checks whether it has to wait for it
            // Then it waits, so its results include the write
            expect(canSearchSkipWrite(CONST.SEARCH.DATA_TYPES.EXPENSE, command)).toBe(false);
        },
    );

    it.each([WRITE_COMMANDS.ADD_COMMENT, WRITE_COMMANDS.READ_NEWEST_ACTION])('makes a chat search wait for %s', (command) => {
        // Given a chat write, which changes the messages a chat search lists
        // When a chat search checks whether it has to wait for it
        // Then it waits
        expect(canSearchSkipWrite(CONST.SEARCH.DATA_TYPES.CHAT, command)).toBe(false);
    });

    it('makes a search wait for a command it does not know', () => {
        // Given a command missing from the list of writes known not to change search results
        // When a search checks whether it has to wait for it
        // Then it waits, since an unknown write can change any row
        expect(canSearchSkipWrite(CONST.SEARCH.DATA_TYPES.EXPENSE, 'SomeFutureWrite')).toBe(false);
    });
});
