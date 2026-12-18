import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';

import {waitForDiscardPrompt} from './discardPromptState';

function isRootRouteOpen(routeKey: string | undefined) {
    return !!routeKey && !!navigationRef.getRootState()?.routes.some((route) => route.key === routeKey);
}

/**
 * Dismisses the root modal with the given key.
 *
 * @returns whether the modal closed, or false when the user kept the form in it
 */
async function closeModal(modalKey: string | undefined): Promise<boolean> {
    const dismissal = new Promise<void>((resolve) => {
        Navigation.dismissModal({afterTransition: resolve});
    });
    // Read before waiting for the transition, because the user can answer the prompt while it runs
    const discardAnswer = waitForDiscardPrompt();
    await dismissal;
    if (!isRootRouteOpen(modalKey)) {
        return true;
    }

    const didDiscard = await discardAnswer;
    if (!didDiscard) {
        return false;
    }

    // A prompt that was already open for going back one step closes only that step on Discard, so the rest still has to be dismissed
    if (isRootRouteOpen(modalKey)) {
        return closeModal(modalKey);
    }
    await new Promise<void>((resolve) => {
        Navigation.runAfterUpcomingTransition(resolve);
    });
    return true;
}

/**
 * Runs `action` once the modal on top, if there is one, has closed. A create flow opened while a right-hand pane is
 * still on screen would be stacked on that pane's navigator. Resolves after the action has run, so callers that open
 * several flows in a row keep their order.
 *
 * A form with unsaved changes stays open and asks the user first. The action then waits for the answer, and is dropped
 * when the user keeps the form, because running it would replace the draft they chose to keep.
 */
async function runAfterClosingTopmostModal(action: () => void | Promise<void>): Promise<void> {
    if (!Navigation.isTopmostRouteModalScreen()) {
        await action();
        return;
    }

    const isClosed = await closeModal(navigationRef.getRootState()?.routes.at(-1)?.key);
    if (!isClosed) {
        return;
    }
    await action();
}

export default runAfterClosingTopmostModal;
