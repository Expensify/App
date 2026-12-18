/**
 * Opens a page of a violation fixer card's expense that reads the expense's thread, creating the thread first when the
 * expense has none yet.
 */
import Navigation from '@libs/Navigation/Navigation';

import type {Route} from '@src/ROUTES';

function navigateWithViolationFixerThread(ensureThread: () => string | undefined, getRoute: (threadReportID: string) => Route) {
    const threadReportID = ensureThread();
    if (!threadReportID) {
        return;
    }
    // Navigated on the microtask queue so an optimistic thread is in Onyx before the page reads it.
    Navigation.setNavigationActionToMicrotaskQueue(() => Navigation.navigate(getRoute(threadReportID)));
}

export default navigateWithViolationFixerThread;
