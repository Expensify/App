import Navigation from '@libs/Navigation/Navigation';

/**
 * Runs `action` once the modal on top, if there is one, has closed. A create flow opened while a right-hand pane is
 * still on screen would be stacked on that pane's navigator. Resolves after the action has run, so callers that open
 * several flows in a row keep their order.
 */
function runAfterClosingTopmostModal(action: () => void | Promise<void>): Promise<void> {
    if (!Navigation.isTopmostRouteModalScreen()) {
        return Promise.resolve(action());
    }

    return new Promise((resolve) => {
        Navigation.dismissModal({afterTransition: () => resolve(action())});
    });
}

export default runAfterClosingTopmostModal;
