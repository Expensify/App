import {ALL_WRITE_COMMANDS, isEveryWriteCommand} from '@libs/API/skipWaitForWriteCommands';
import {WRITE_COMMANDS} from '@libs/API/types';

describe('skipWaitForWriteCommands', () => {
    it('lists every write command', () => {
        // Given the write commands the app knows
        const writeCommands = Object.values(WRITE_COMMANDS);

        // When a read skips ALL_WRITE_COMMANDS
        // Then it skips each of them, so no write can hold it
        expect([...ALL_WRITE_COMMANDS].sort()).toEqual([...writeCommands].sort());
    });

    it('recognizes a list holding every write command, in any array', () => {
        // Given the full list and a rebuilt copy in another order
        const rebuiltList = [...ALL_WRITE_COMMANDS].reverse();

        // When each is checked
        // Then both skip every write, so callers can take the no-wait path
        expect(isEveryWriteCommand(ALL_WRITE_COMMANDS)).toBe(true);
        expect(isEveryWriteCommand(rebuiltList)).toBe(true);
    });

    it('does not treat a partial, empty or missing list as every write command', () => {
        // Given lists that leave at least one write out
        const allButOne = ALL_WRITE_COMMANDS.filter((command) => command !== WRITE_COMMANDS.REQUEST_MONEY);

        // When each is checked
        // Then none of them skips every write, so the read still waits for the ones left out
        expect(isEveryWriteCommand(allButOne)).toBe(false);
        expect(isEveryWriteCommand([WRITE_COMMANDS.ADD_COMMENT])).toBe(false);
        expect(isEveryWriteCommand([])).toBe(false);
        expect(isEveryWriteCommand(undefined)).toBe(false);
    });
});
