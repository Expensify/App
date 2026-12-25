import {isCancellingDndKeyboardDrag} from '@libs/cancelDndKeyboardDrag';
import {isTextEntryElement} from '@libs/FormElementUtils';
import isHTMLElement from '@libs/isHTMLElement';
import getKeyEventModifiers from '@libs/KeyboardShortcut/getKeyEventModifiers';
import isEnterWhileComposition from '@libs/KeyboardShortcut/isEnterWhileComposition';
import {isRangeInput, isRangeInputKey} from '@libs/RangeInputUtils';

import type BindHandlerToKeydownEvent from './types';

/**
 * Checks if an event for that key is configured and if so, runs it.
 */
const bindHandlerToKeydownEvent: BindHandlerToKeydownEvent = (getDisplayName, eventHandlers, keyCommandEvent, event) => {
    if (!(event instanceof KeyboardEvent) || isEnterWhileComposition(event)) {
        return;
    }

    // A synthetic Escape dispatched by cancelDndKeyboardDrag is only meant for
    // the dnd-kit KeyboardSensor. Skip the entire shortcut system so no handler
    // (EscapeHandler, SidePanelModal, etc.) triggers navigation side-effects.
    if (isCancellingDndKeyboardDrag()) {
        return;
    }

    // A focused slider moves its own value with these keys, as a text field moves its caret, so no shortcut takes them from it.
    // Shortcuts can't wait for the slider to handle the key first: they run in the capture phase, before it.
    if (isRangeInput(event.target) && isRangeInputKey(event)) {
        return;
    }

    const eventModifiers = getKeyEventModifiers(keyCommandEvent);
    const displayName = getDisplayName(keyCommandEvent.input, eventModifiers);

    // If we didn't register any event handlers for a key we ignore it
    if (!eventHandlers[displayName]) {
        return;
    }

    // Loop over all the callbacks
    Object.values(eventHandlers[displayName]).every((callback) => {
        if (callback.shouldHandleEvent && !callback.shouldHandleEvent(event)) {
            return true;
        }
        const nodeName = isHTMLElement(event.target) ? event.target.nodeName : '';

        // Early return for excludedNodes
        if (callback.excludedNodes.includes(nodeName)) {
            return true;
        }

        // If configured to do so, prevent input text control to trigger this event
        if (!callback.captureOnInputs && isTextEntryElement(event.target)) {
            return true;
        }

        // Determine if the event should bubble before executing the callback (which may have side-effects)
        let shouldBubble: boolean | (() => void) | void = callback.shouldBubble || false;
        if (typeof callback.shouldBubble === 'function') {
            shouldBubble = callback.shouldBubble();
        }

        if (typeof callback.callback === 'function') {
            callback.callback(event);
        }

        if (callback.shouldPreventDefault) {
            event.preventDefault();
        }
        if (callback.shouldStopPropagation) {
            event.stopPropagation();
        }
        // If the event should not bubble, short-circuit the loop
        return shouldBubble;
    });
};

export default bindHandlerToKeydownEvent;
