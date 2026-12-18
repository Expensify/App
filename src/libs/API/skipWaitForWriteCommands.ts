import type {WriteCommand} from './types';

import {WRITE_COMMANDS} from './types';

/** Passed by a read that does not need to wait for any write */
const ALL_WRITE_COMMANDS: readonly WriteCommand[] = Object.values(WRITE_COMMANDS);

/** Whether a read skipping these commands skips every write */
function isEveryWriteCommand(commands: readonly WriteCommand[] | undefined): boolean {
    if (!commands) {
        return false;
    }
    if (commands === ALL_WRITE_COMMANDS) {
        return true;
    }
    const commandSet = new Set(commands);
    return ALL_WRITE_COMMANDS.every((command) => commandSet.has(command));
}

export {ALL_WRITE_COMMANDS, isEveryWriteCommand};
