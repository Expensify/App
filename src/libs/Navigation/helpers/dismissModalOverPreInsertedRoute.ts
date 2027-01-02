import getPlatform from '@libs/getPlatform';
import Navigation from '@libs/Navigation/Navigation';
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import CONST from '@src/CONST';

import runAfterClosingScreenUnmount from './runAfterClosingScreenUnmount';

/**
 * Closes the RHP over the route that was pre-inserted under it. The pre-insert turned the RHP slide off, and the web stack fires no
 * transition events without a slide, so `afterTransition` and every armed write barrier would wait out `MAX_TRANSITION_START_WAIT_MS`.
 * On web this reports the dismiss as a transition that ends once the revealed screen is painted. Native fires the events itself.
 */
function dismissModalOverPreInsertedRoute(afterTransition?: () => void) {
    Navigation.clearFullscreenPreInsertedFlag();

    if (getPlatform() !== CONST.PLATFORM.WEB) {
        Navigation.dismissModal({afterTransition});
        return;
    }

    const transition = TransitionTracker.startTransition('navigation');
    Navigation.dismissModal({afterTransition});

    // The low priority task can run between React's commit and the paint, so the heavy work waits for one more frame.
    runAfterClosingScreenUnmount(() => requestAnimationFrame(() => setTimeout(() => TransitionTracker.endTransition(transition), 0)));
}

export default dismissModalOverPreInsertedRoute;
