/** Turns key presses on a focused resize handle into what they do to the pane or column it sizes. */
import CONST from '@src/CONST';

/**
 * The arrows move the edge, so which way widens depends on the side the edge is on. Up and down move it the way right and
 * left do, the same as they change a range input's value, so they match a screen reader's increase and decrease commands.
 * Enter and Space stand in for a click.
 */
type KeyboardResizeAction = {type: 'moveEdge'; travel: number} | {type: 'activate'};

/** `undefined` for keys a handle leaves alone. */
function getKeyboardResizeAction({key, altKey, ctrlKey, metaKey, shiftKey}: Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>): KeyboardResizeAction | undefined {
    // Modified keys belong to the browser, the OS and global shortcuts.
    if (altKey || ctrlKey || metaKey || shiftKey) {
        return undefined;
    }

    if (key === CONST.KEYBOARD_SHORTCUTS.ARROW_LEFT.shortcutKey || key === CONST.KEYBOARD_SHORTCUTS.ARROW_DOWN.shortcutKey) {
        return {type: 'moveEdge', travel: -CONST.RESIZE_HANDLE.KEYBOARD_STEP};
    }

    if (key === CONST.KEYBOARD_SHORTCUTS.ARROW_RIGHT.shortcutKey || key === CONST.KEYBOARD_SHORTCUTS.ARROW_UP.shortcutKey) {
        return {type: 'moveEdge', travel: CONST.RESIZE_HANDLE.KEYBOARD_STEP};
    }

    if (key === CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey || key === CONST.KEYBOARD_SHORTCUTS.SPACE.trigger.DEFAULT.input) {
        return {type: 'activate'};
    }

    return undefined;
}

export default getKeyboardResizeAction;
