import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
// Dismiss-first submit orchestration for skip-confirmation paths (QAB amount, scan/distance). Confirmation-step flows use SubmitExpenseOrchestrator instead.
import {markPendingSearchWrite} from '@libs/pendingSearchWrite';
import {getReportOrDraftReport} from '@libs/ReportUtils';
import {setFastPath, setPendingSubmitFollowUpAction, startTracking} from '@libs/telemetry/submitFollowUpAction';
import type {SubmitExpenseContext} from '@libs/telemetry/submitFollowUpAction';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import type {FlowNavigation} from './closeFlowOnReturn';

import closeFlowOnReturn from './closeFlowOnReturn';
import getTopmostReportParams from './getTopmostReportParams';
import isReportTopmostSplitNavigator from './isReportTopmostSplitNavigator';
import isSearchTopmostFullScreenRoute from './isSearchTopmostFullScreenRoute';
import isSidePanelOpen from './isSidePanelOpen';

type WriteOverrides = {
    shouldHandleNavigation: boolean;
};

type SubmitWithDismissFirstParams = {
    /** The pure write to fire when the orchestrator decides the modal/route timing is right. */
    executeWrite: (overrides: WriteOverrides) => void;
    /** Report the orchestrator will reveal/dismiss to before the write fires. */
    destinationReportID: string | undefined;
    /** Telemetry metadata for the submit-expense performance span. */
    telemetryContext: SubmitExpenseContext;
    /** Whether the expense was initiated from the global FAB (no pre-existing report context). */
    isFromGlobalCreate?: boolean;
    /** Whether the user onboarded as "Something else" (LOOKING_AROUND) - they have no workspace. */
    isLookingAroundUser?: boolean;
    /** Whether the sole destination for this expense is the current user's self-DM (Personal Space). */
    isSelfDMDestination?: boolean;
    /** Navigation of the whole flow, for a submit that starts after the press. The user can have closed or covered the flow by then. */
    flowNavigation?: FlowNavigation;
};

function startDismissFirstTracking(
    telemetryContext: SubmitExpenseContext,
    followUpAction: typeof CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.DISMISS_MODAL_AND_OPEN_REPORT | typeof CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.DISMISS_MODAL_ONLY,
    pendingReportID?: string,
) {
    startTracking(telemetryContext, {skipSubmitExpenseSpan: true});
    setFastPath(
        followUpAction === CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.DISMISS_MODAL_AND_OPEN_REPORT
            ? CONST.TELEMETRY.FAST_PATH_HANDLER.DISMISS_TO_REPORT
            : CONST.TELEMETRY.FAST_PATH_HANDLER.DISMISS_MODAL,
        CONST.TELEMETRY.SUBMIT_OPTIMIZATION.DISMISS_FIRST,
    );
    setPendingSubmitFollowUpAction(followUpAction, pendingReportID);
}

/**
 * View-layer dismiss-first submit orchestrator. Picks one of five nav strategies, then fires `executeWrite`
 * at the matching moment (after dismiss / after reveal / synchronously):
 *
 *   1. Search topmost            -> dismiss modal, defer write for Search skeleton
 *   2. Route pre-inserted        -> dismiss modal, write after transition (route already staged)
 *   3. Looking-Around self-DM    -> write owns navigation (routes to Search via navigateAfterExpenseCreate)
 *   4. Destination already shown -> dismiss modal, write after transition
 *   5. Destination loaded        -> reveal destination then dismiss, write after transition
 *   6. Destination not loaded    -> write immediately, then reveal-and-dismiss
 *   7. Fallback                  -> start tracking with default fast path, write with defaults
 *
 * With `flowNavigation`, none of them runs when the open panel no longer belongs to the flow, only the write.
 *
 * Must not be called from `src/libs/actions/` — view-layer only.
 */
function submitWithDismissFirst({
    executeWrite,
    destinationReportID,
    telemetryContext,
    isFromGlobalCreate = false,
    isLookingAroundUser = false,
    isSelfDMDestination = false,
    flowNavigation,
}: SubmitWithDismissFirstParams): void {
    // If the side panel is still open after the user has left the flow, it shows something else, and dismissing would close that
    if (flowNavigation?.isFocused() === false && isSidePanelOpen()) {
        executeWrite({shouldHandleNavigation: false});
        closeFlowOnReturn(flowNavigation);
        return;
    }

    const shouldStayOnSearch = isSearchTopmostFullScreenRoute();

    if (shouldStayOnSearch) {
        markPendingSearchWrite();
        startDismissFirstTracking(telemetryContext, CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.DISMISS_MODAL_ONLY);
        Navigation.dismissModal({
            afterTransition: () => executeWrite({shouldHandleNavigation: false}),
        });
        return;
    }

    // A wide pre-mount is only shown by a reveal, so it goes through the destination branch below instead of a plain dismiss.
    if (Navigation.getIsFullscreenPreInsertedUnderRHP() && !Navigation.getPreMountedFullscreenRouteKey()) {
        Navigation.clearFullscreenPreInsertedFlag();
        startDismissFirstTracking(telemetryContext, CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.DISMISS_MODAL_AND_OPEN_REPORT, destinationReportID);
        Navigation.dismissModal({
            afterTransition: () => executeWrite({shouldHandleNavigation: false}),
        });
        return;
    }

    // LOOKING_AROUND self-DM create must route to Spend > Expenses, so hand navigation to the write (like the fallback below)
    // and let navigateAfterExpenseCreate own the Search routing.
    if (isFromGlobalCreate && isLookingAroundUser && isSelfDMDestination) {
        startTracking(telemetryContext, {skipSubmitExpenseSpan: true});
        setFastPath(CONST.TELEMETRY.FAST_PATH_HANDLER.DEFAULT);
        // Narrow layout: navigateAfterExpenseCreate only switches the tab beneath the RHP and never closes the Create Expense
        // modal, so dismiss it first (like the confirmation flow) then hand navigation to the write. Wide layout keeps the
        // direct write, where navigateAfterExpenseCreate reveals Search and dismisses the modal itself.
        if (getIsNarrowLayout()) {
            Navigation.dismissModal({
                afterTransition: () => executeWrite({shouldHandleNavigation: true}),
            });
            return;
        }
        executeWrite({shouldHandleNavigation: true});
        return;
    }

    if (destinationReportID) {
        const isDestinationLoaded = !!getReportOrDraftReport({reportID: destinationReportID})?.reportID;
        const isNarrow = getIsNarrowLayout();
        const isReportVisible = !isNarrow && isReportTopmostSplitNavigator();
        const currentReportID = isReportVisible ? getTopmostReportParams(navigationRef.getRootState())?.reportID : undefined;
        const isAlreadyOnDestination = currentReportID === destinationReportID;

        if (isAlreadyOnDestination) {
            startDismissFirstTracking(telemetryContext, CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.DISMISS_MODAL_ONLY, destinationReportID);
            Navigation.dismissModal({
                afterTransition: () => executeWrite({shouldHandleNavigation: false}),
            });
            return;
        }

        startDismissFirstTracking(telemetryContext, CONST.TELEMETRY.SUBMIT_FOLLOW_UP_ACTION.DISMISS_MODAL_AND_OPEN_REPORT, destinationReportID);
        if (!isDestinationLoaded) {
            executeWrite({shouldHandleNavigation: false});
            Navigation.revealRouteBeforeDismissingModal(ROUTES.REPORT_WITH_ID.getRoute(destinationReportID));
            return;
        }
        Navigation.revealRouteBeforeDismissingModal(ROUTES.REPORT_WITH_ID.getRoute(destinationReportID), {
            afterTransition: () => executeWrite({shouldHandleNavigation: false}),
        });
        return;
    }

    // Fallback: no fast-path nav applies — start tracking so telemetry isn't silently skipped.
    startTracking(telemetryContext, {skipSubmitExpenseSpan: true});
    setFastPath(CONST.TELEMETRY.FAST_PATH_HANDLER.DEFAULT);
    executeWrite({shouldHandleNavigation: true});
}

export {submitWithDismissFirst};
export type {WriteOverrides};
