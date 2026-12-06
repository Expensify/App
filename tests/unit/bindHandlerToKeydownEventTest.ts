import type {EventHandler} from '@libs/KeyboardShortcut';
import type * as BindHandlerToKeydownEventWebModule from '@libs/KeyboardShortcut/bindHandlerToKeydownEvent/index';

// Jest resolves the native build, which has no notion of focused elements, so the web one is loaded by its file name.
const {default: bindHandlerToKeydownEvent} = jest.requireActual<typeof BindHandlerToKeydownEventWebModule>('@libs/KeyboardShortcut/bindHandlerToKeydownEvent/index.ts');

const getDisplayName = (key: string) => key;

function createHandler(captureOnInputs: boolean): EventHandler {
    return {
        id: `handler-${String(captureOnInputs)}`,
        callback: jest.fn(),
        captureOnInputs,
        shouldPreventDefault: false,
        shouldBubble: true,
        excludedNodes: [],
        shouldStopPropagation: false,
    };
}

function createInput(type: string) {
    const input = document.createElement('input');
    input.type = type;
    document.body.appendChild(input);
    return input;
}

/** Dispatches a keydown on the target and runs the shortcut binder on it, the way react-native-key-command does in the capture phase. */
function pressKey(target: HTMLElement, key: string, handlers: EventHandler[], modifiers: KeyboardEventInit = {}) {
    // Bound while the event is dispatched, since its target is only set until then
    const runShortcuts = (event: KeyboardEvent) => bindHandlerToKeydownEvent(getDisplayName, {[key]: handlers}, {input: key}, event);
    document.addEventListener('keydown', runShortcuts, {capture: true, once: true});
    target.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true, ...modifiers}));
}

describe('bindHandlerToKeydownEvent', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('leaves the arrow keys to a focused slider, even for shortcuts that capture on inputs', () => {
        // Given a range input, e.g. a resize handle, and two arrow shortcuts, one of which also runs while a text field has focus
        const slider = createInput('range');
        const capturingHandler = createHandler(true);
        const nonCapturingHandler = createHandler(false);

        // When the arrow keys and Home are pressed on the slider
        for (const key of ['ArrowLeft', 'ArrowDown', 'Home']) {
            pressKey(slider, key, [capturingHandler, nonCapturingHandler]);
        }

        // Then neither shortcut runs, since those keys move the slider's own value, so a list's arrow keys don't also move the
        // list's focus and an expense's arrow keys don't also open the next expense
        expect(capturingHandler.callback).not.toHaveBeenCalled();
        expect(nonCapturingHandler.callback).not.toHaveBeenCalled();
    });

    it('still runs modified arrow shortcuts on a focused slider', () => {
        // Given a range input and a shortcut on a modified arrow
        const slider = createInput('range');
        const handler = createHandler(true);

        // When the arrow is pressed with Shift
        pressKey(slider, 'ArrowDown', [handler], {shiftKey: true});

        // Then the shortcut runs, since a slider only takes the plain keys
        expect(handler.callback).toHaveBeenCalledTimes(1);
    });

    it('runs shortcuts that skip text fields on a focused slider for the keys it leaves alone', () => {
        // Given a range input and an Escape shortcut that doesn't run while the user types, e.g. the one clearing selected rows
        const slider = createInput('range');
        const handler = createHandler(false);

        // When Escape is pressed on the slider
        pressKey(slider, 'Escape', [handler]);

        // Then the shortcut runs, since nothing is typed into a slider, the same as on any other non-text element
        expect(handler.callback).toHaveBeenCalledTimes(1);
    });

    it('keeps skipping shortcuts that skip text fields while a text field has focus', () => {
        // Given a text input and a textarea, and a shortcut that doesn't run while the user types
        const textInput = createInput('text');
        const textarea = document.createElement('textarea');
        document.body.appendChild(textarea);
        const handler = createHandler(false);

        // When the arrow keys are pressed in them
        pressKey(textInput, 'ArrowLeft', [handler]);
        pressKey(textarea, 'ArrowLeft', [handler]);

        // Then the shortcut stays out of the way, so the arrows keep moving the caret
        expect(handler.callback).not.toHaveBeenCalled();
    });
});
