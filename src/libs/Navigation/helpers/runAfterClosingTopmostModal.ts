/**
 * Runs `action` after closing the modal on top, or drops it if the user keeps a form with unsaved changes.
 */
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';

import {waitForDiscardPrompt} from './discardPromptState';

function isRootRouteOpen(routeKey: string | undefined) {
    return !!routeKey && !!navigationRef.getRootState()?.routes.some((route) => route.key === routeKey);
}

/**
 * @returns whether the modal closed, or false when the user kept the form in it
 */
async function closeModal(modalKey: string | undefined): Promise<boolean> {
    const dismissal = new Promise<void>((resolve) => {
        Navigation.dismissModal({afterTransition: resolve});
    });
    // Read first, because the user can answer the prompt during the transition
    const discardAnswer = waitForDiscardPrompt();
    await dismissal;
    if (!isRootRouteOpen(modalKey)) {
        return true;
    }

    const didDiscard = await discardAnswer;
    if (!didDiscard) {
        return false;
    }

    // Discard on a prompt opened by going back closes only one step
    if (isRootRouteOpen(modalKey)) {
        return closeModal(modalKey);
    }
    await new Promise<void>((resolve) => {
        Navigation.runAfterUpcomingTransition(resolve);
    });
    return true;
}

/**
 * @returns whether the action ran, or false when the user kept the form
 */
async function runAfterClosingTopmostModal(action: () => void | Promise<void>): Promise<boolean> {
    if (!Navigation.isTopmostRouteModalScreen()) {
        await action();
        return true;
    }

    const isClosed = await closeModal(navigationRef.getRootState()?.routes.at(-1)?.key);
    if (!isClosed) {
        return false;
    }
    await action();
    return true;
}

export default runAfterClosingTopmostModal;
