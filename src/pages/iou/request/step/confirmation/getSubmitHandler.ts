const SUBMIT_HANDLER = {
    SEARCH_PRE_INSERT: 'searchPreInsert',
    REPORT_PRE_INSERT: 'reportPreInsert',
    DISMISS_MODAL: 'dismissModal',
    DISMISS_TO_REPORT: 'dismissToReport',
    REPORT_IN_RHP_DISMISS: 'reportInRHPDismiss',
    SEARCH_DISMISS: 'searchDismiss',
    DEFAULT: 'default',
} as const;

type SubmitHandler = (typeof SUBMIT_HANDLER)[keyof typeof SUBMIT_HANDLER];

type SubmitNavigationSnapshot = {
    isInvoice: boolean;
    /** Whether search list already has the optimistic item pre-inserted. */
    isPreInserted: boolean;
    /** Whether the destination report already has the optimistic item pre-inserted. */
    isReportPreInserted: boolean;
    /** Whether the expense was initiated from the global FAB (no pre-existing report context). */
    isFromGlobalCreate: boolean;
    /** Whether the current navigation state allows dismissing to Search. */
    canDismissFromSearch: boolean;
    /** Whether the flow navigates to a specific destination report (e.g. SPLIT, TRACK). */
    navigatesToDestinationReport: boolean;
    /** The report ID that will display the submitted expense. */
    destinationReportID: string | undefined;
    /** Whether the report is rendered in the Right Hand Panel. */
    isReportInRHP: boolean;
    /** Whether a report split navigator is topmost in the navigation stack. */
    isReportTopmostSplit: boolean;
    /** Whether Search is the topmost full-screen route. */
    isSearchTopmostFullScreen: boolean;
    /** Whether the destination report is already loaded in Onyx. */
    isDestinationReportLoaded: boolean;
    /** Whether the user onboarded as "Something else" (LOOKING_AROUND) - they have no workspace. */
    isLookingAroundUser: boolean;
    /** Whether the sole destination for this expense is the current user's self-DM (Personal Space). */
    isSelfDMDestination: boolean;
};

function canUseDismissModalFastPath(snapshot: SubmitNavigationSnapshot): boolean {
    // Global create without a report split navigator should go to Search, not dismiss to a report.
    if (snapshot.isFromGlobalCreate && !snapshot.isReportTopmostSplit) {
        return false;
    }

    // Report in RHP needs the dedicated RHP dismiss handler (handleReportInRHPDismiss).
    if (snapshot.isReportInRHP) {
        return false;
    }

    // No Search on top and no destination report - nowhere meaningful to dismiss to.
    if (!snapshot.isSearchTopmostFullScreen && !snapshot.destinationReportID) {
        return false;
    }

    // Destination report isn't loaded in Onyx yet - can't pre-render it, fall through to default.
    if (snapshot.destinationReportID && !snapshot.isDestinationReportLoaded) {
        return false;
    }

    return true;
}

/**
 * Pure decision function: given a snapshot of the current navigation/app state,
 * returns which submit handler should run. No side effects, no Navigation calls.
 *
 * Decision tree (evaluated top to bottom):
 *   Invoice opening a chat uses DEFAULT so submission can resolve the invoice chat.
 *   isPreInserted && !isReportPreInserted                                       -> SEARCH_PRE_INSERT
 *   isReportPreInserted                                                         -> REPORT_PRE_INSERT
 *   isFromGlobalCreate && isLookingAroundUser && isSelfDMDestination && canDismissFromSearch -> SEARCH_DISMISS
 *   canUseDismissModalFastPath()                                                -> DISMISS_MODAL
 *   isFromGlobalCreate && canDismissFromSearch && isSearchTopmostFullScreen      -> SEARCH_DISMISS
 *   isReportInRHP && destinationReportID                                        -> REPORT_IN_RHP_DISMISS
 *   isFromGlobalCreate && navigatesToDestinationReport && isSearchTopmostFullScreen -> DISMISS_MODAL
 *   isFromGlobalCreate && navigatesToDestinationReport && destinationReportID && isDestinationReportLoaded -> DISMISS_TO_REPORT
 *   isFromGlobalCreate && canDismissFromSearch && !navigatesToDestinationReport && !isSearchTopmostFullScreen && !isReportTopmostSplit -> SEARCH_DISMISS
 *   else                                                                        -> DEFAULT
 */
function getSubmitHandler(snapshot: SubmitNavigationSnapshot): SubmitHandler {
    // Invoice submission resolves its own chat destination. Outside Inbox, keep the fast paths that end in Search.
    if (snapshot.isInvoice && !snapshot.isSearchTopmostFullScreen && (!snapshot.isFromGlobalCreate || snapshot.isReportTopmostSplit)) {
        return SUBMIT_HANDLER.DEFAULT;
    }

    if (snapshot.isPreInserted && !snapshot.isReportPreInserted) {
        return SUBMIT_HANDLER.SEARCH_PRE_INSERT;
    }
    if (snapshot.isReportPreInserted) {
        return SUBMIT_HANDLER.REPORT_PRE_INSERT;
    }
    // "Something else" (LOOKING_AROUND) users have no workspace, so a global-create expense that lands in their self-DM
    // would otherwise dismiss into that self-DM report (the Inbox). Route them to Spend > Expenses (Search) instead. This
    // must run before canUseDismissModalFastPath, which would pick DISMISS_MODAL when a report split is topmost (e.g. Home).
    // Scoped to isSelfDMDestination so a LOOKING_AROUND user who later has a workspace and submits to a real report/friend
    // (e.g. their workspace chat, or a PAY/SPLIT recipient) still dismisses to that report rather than being sent to Search.
    if (snapshot.isFromGlobalCreate && snapshot.isLookingAroundUser && snapshot.isSelfDMDestination && snapshot.canDismissFromSearch) {
        return SUBMIT_HANDLER.SEARCH_DISMISS;
    }
    if (canUseDismissModalFastPath(snapshot)) {
        return SUBMIT_HANDLER.DISMISS_MODAL;
    }
    if (snapshot.isFromGlobalCreate && snapshot.canDismissFromSearch && snapshot.isSearchTopmostFullScreen) {
        return SUBMIT_HANDLER.SEARCH_DISMISS;
    }
    if (snapshot.isReportInRHP && snapshot.destinationReportID) {
        return SUBMIT_HANDLER.REPORT_IN_RHP_DISMISS;
    }
    // Covers SPLIT from global create on Spend/Search (canDismissFromSearch is false for SPLIT).
    if (snapshot.isFromGlobalCreate && snapshot.navigatesToDestinationReport && snapshot.isSearchTopmostFullScreen) {
        return SUBMIT_HANDLER.DISMISS_MODAL;
    }
    // Only global-create flows use DISMISS_TO_REPORT: non-global flows (e.g.
    // split from within a report) handle navigation internally and fall through
    // to DEFAULT, which is correct because their submit functions include the
    // dismissModalAndOpenReportInInboxTab call.
    if (snapshot.isFromGlobalCreate && snapshot.navigatesToDestinationReport && snapshot.destinationReportID && snapshot.isDestinationReportLoaded) {
        return SUBMIT_HANDLER.DISMISS_TO_REPORT;
    }
    // Global create from tabs where neither Search nor Report is topmost (Home, Settings,
    // Workspaces). The handler dismisses the modal and navigates to Search, avoiding the
    // slow DEFAULT path that runs createTransaction before navigation.
    // Destination-report flows (TRACK, SPLIT) are excluded via navigatesToDestinationReport
    // because their report may not be loaded yet and they need shouldHandleNavigation=true.
    if (snapshot.isFromGlobalCreate && snapshot.canDismissFromSearch && !snapshot.navigatesToDestinationReport && !snapshot.isSearchTopmostFullScreen && !snapshot.isReportTopmostSplit) {
        return SUBMIT_HANDLER.SEARCH_DISMISS;
    }
    return SUBMIT_HANDLER.DEFAULT;
}

export {SUBMIT_HANDLER, getSubmitHandler, canUseDismissModalFastPath};
export type {SubmitHandler, SubmitNavigationSnapshot};
